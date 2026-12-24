-- ============================================================================
-- Migration: AI Credit Services Accounts (reseller/operator) — secure credit
-- buying (from DeepSeek/OpenAI) and selling (to platform users).
--   * Provider API keys are AES-256-GCM encrypted at rest (application layer).
--   * Buy/sell transactions carry a SHA-256 integrity hash to detect tampering.
-- ============================================================================

create table if not exists public.ai_service_accounts (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  provider           text not null default 'deepseek' check (provider in ('deepseek','openai')),
  status             text not null default 'active' check (status in ('active','suspended')),
  balance_credits    integer not null default 0 check (balance_credits >= 0),
  balance_points     integer not null default 0 check (balance_points >= 0),
  cost_usd_micros    bigint not null default 0 check (cost_usd_micros >= 0),
  revenue_usd_micros bigint not null default 0 check (revenue_usd_micros >= 0),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.ai_provider_api_keys (
  id                uuid primary key default gen_random_uuid(),
  service_account_id uuid not null references public.ai_service_accounts(id) on delete cascade,
  provider          text not null check (provider in ('deepseek','openai')),
  key_ciphertext    text not null,   -- base64(iv || tag || ciphertext) AES-256-GCM
  key_hint          text not null,   -- last 4 chars only
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (service_account_id, provider)
);

create table if not exists public.ai_service_credit_ledger (
  id                 uuid primary key default gen_random_uuid(),
  service_account_id uuid not null references public.ai_service_accounts(id) on delete cascade,
  direction          text not null check (direction in ('buy','sell')),
  unit               text not null default 'credit' check (unit in ('credit','point')),
  credits            integer not null check (credits > 0),
  amount_usd_micros  bigint not null check (amount_usd_micros >= 0),
  counter_party      text,            -- 'provider:deepseek' on buy; user id on sell
  user_id            uuid references auth.users(id) on delete set null,
  meta_ciphertext    text,            -- encrypted JSON of sensitive transaction detail
  tx_hash            text not null,   -- SHA-256 integrity hash over the row fields
  created_at         timestamptz not null default now()
);

create index if not exists idx_ai_service_ledger_account
  on public.ai_service_credit_ledger (service_account_id, created_at desc);
