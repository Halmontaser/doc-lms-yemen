-- ============================================================================
-- Migration: Payments for selling AI credits / points in Yemen.
-- Provider-agnostic: wallets (Cash Plus / YouCan Pay), local gateways (Hasad Pay),
-- or manual/offline confirmation. A successful payment grants credits/points
-- through the services-account ledger (ai_service_credit_ledger).
-- ============================================================================

create table if not exists public.credit_packages (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null check (kind in ('credit','point')),
  name             text not null,
  amount           integer not null check (amount > 0),       -- credits or points
  price_usd_micros bigint not null check (price_usd_micros >= 0),
  currency         text not null default 'YER' check (currency in ('YER','USD')),
  is_active        boolean not null default true,
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now()
);

create table if not exists public.payment_providers (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,   -- 'cashplus' | 'hasad' | 'manual'
  name         text not null,
  enabled      boolean not null default false,
  is_sandbox   boolean not null default true,
  config       jsonb not null default '{}'::jsonb,  -- encrypted secrets live under config.secret_cipher
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.payment_orders (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  package_id       uuid references public.credit_packages(id) on delete set null,
  kind             text not null check (kind in ('credit','point')),
  amount           integer not null check (amount > 0),
  price_usd_micros bigint not null check (price_usd_micros >= 0),
  currency         text not null default 'YER',
  provider_code    text not null,
  status           text not null default 'pending' check (status in ('pending','paid','failed','cancelled')),
  provider_ref     text,
  created_at       timestamptz not null default now(),
  paid_at          timestamptz
);

create index if not exists idx_payment_orders_user on public.payment_orders (user_id, created_at desc);
