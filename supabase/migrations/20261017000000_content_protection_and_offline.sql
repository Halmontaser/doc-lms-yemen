-- ═══════════════════════════════════════════════════════════════════════
-- Content Protection & Encrypted Offline Unit Downloads
-- Anti-scraping / copy / redistribution layers + device-bound offline licensing.
--
-- Design notes:
--   * content_devices            — a student device with an ECDH P-256 public
--                                 key used to wrap per-unit content keys.
--   * unit_download_licenses     — one row per granted unit download; stores
--                                 the device-bound (wrapped) content key, NOT
--                                 the key itself. The plaintext key only ever
--                                 exists in the server's memory during minting
--                                 and in the device's non-extractable WebCrypto
--                                 key at decrypt time.
--   * content_download_quota     — authoritative weekly quota ledger (default:
--                                 1 unit / ISO week / student).
--   * content_access_audit       — append-only access log for anomaly detection.
--
-- All tables are service-role-only (RLS enabled, no public policies): the client
-- talks to the Express/Vercel backend, never PostgREST, for this subsystem.
-- ═══════════════════════════════════════════════════════════════════════

-- ── 1. Devices ────────────────────────────────────────────────────────
create table if not exists public.content_devices (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  device_id        text not null,              -- opaque client-generated id
  label            text,                        -- friendly name ("Chrome / Android")
  platform         text,                        -- 'web' | 'ios' | 'android'
  fingerprint_hash text,
  public_key_jwk   jsonb not null,              -- ECDH P-256 public key (JWK)
  key_alg          text not null default 'ECDH-P256-AES256GCM',
  app_version      text,
  first_seen_at    timestamptz not null default now(),
  last_seen_at     timestamptz not null default now(),
  revoked_at       timestamptz,
  unique (user_id, device_id)
);

create index if not exists content_devices_user_idx
  on public.content_devices (user_id);

-- ── 2. Unit download licenses ─────────────────────────────────────────
create table if not exists public.unit_download_licenses (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  device_id        uuid not null references public.content_devices(id) on delete cascade,
  course_id        uuid,
  module_id        uuid,
  academic_year    integer,
  unit_code        text not null,
  bundle_key       text,                        -- R2 object key when pre-packaged
  bundle_sha256    text,
  content_key_kid  text not null,               -- deterministic id of content key
  epk_jwk          jsonb not null,              -- server ephemeral ECDH public JWK
  wrapped_key      text not null,               -- AES-256-GCM(contentKey) under HKDF(ECDH)
  wrap_iv          text not null,               -- AES-GCM IV for the key wrap (base64)
  wrap_info        text not null default 'lms-yemen/unit-content-key/v1',
  status           text not null default 'active' check (status in ('active','expired','revoked')),
  issued_at        timestamptz not null default now(),
  expires_at       timestamptz,
  revalidated_at   timestamptz,
  revoked_at       timestamptz
);

create index if not exists unit_download_licenses_user_idx
  on public.unit_download_licenses (user_id, status);
create index if not exists unit_download_licenses_issued_idx
  on public.unit_download_licenses (user_id, issued_at desc);

-- ── 3. Weekly quota ledger ────────────────────────────────────────────
create table if not exists public.content_download_quota (
  user_id          uuid not null references auth.users(id) on delete cascade,
  week_start       date not null,               -- Monday of the ISO week
  units_downloaded integer not null default 0,
  primary key (user_id, week_start)
);

-- ── 4. Access audit ───────────────────────────────────────────────────
create table if not exists public.content_access_audit (
  id             bigserial primary key,
  user_id        uuid,
  device_id      text,
  resource_kind  text,                          -- 'page-image' | 'html' | 'classroom' | 'lesson' | 'license'
  resource_id    text,
  action         text,                          -- 'view' | 'sign' | 'download' | 'revalidate' | 'revoke'
  ip_hash        text,
  ua_hash        text,
  meta           jsonb,
  created_at     timestamptz not null default now()
);

create index if not exists content_access_audit_user_idx
  on public.content_access_audit (user_id, created_at desc);
create index if not exists content_access_audit_created_idx
  on public.content_access_audit (created_at desc);

-- ── 5. Quota RPC (atomic, service-role invoked) ───────────────────────
-- Returns true when the weekly download is allowed and consumed, false when
-- the limit is already reached. Runs in one serialized transaction per user.
create or replace function public.content_try_consume_download_quota(
  p_user_id   uuid,
  p_week_start date,
  p_max       integer
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v integer;
begin
  select units_downloaded into v
    from public.content_download_quota
   where user_id = p_user_id and week_start = p_week_start
   for update;

  if v is null then
    insert into public.content_download_quota (user_id, week_start, units_downloaded)
    values (p_user_id, p_week_start, 1);
    return true;
  end if;

  if v >= p_max then
    return false;
  end if;

  update public.content_download_quota
     set units_downloaded = v + 1
   where user_id = p_user_id and week_start = p_week_start;

  return true;
end;
$$;

-- ── 6. RLS (default deny; backend uses service role) ──────────────────
alter table public.content_devices          enable row level security;
alter table public.unit_download_licenses   enable row level security;
alter table public.content_download_quota   enable row level security;
alter table public.content_access_audit     enable row level security;
