-- ============================================================================
-- Migration: AI Platform — Trust-Hardened Core Schema
-- Hybrid BM25+RRF RAG, question_bank dedup, atomic credit holds/vouchers,
-- BKT skill mastery, conversation history, async jobs, and draft artifacts.
-- ============================================================================

-- 1. Upgrade shared curriculum chunks with unit/lesson codes + Arabic/simple BM25 tsvector
alter table public.ai_curriculum_chunks
  add column if not exists unit_code text,
  add column if not exists lesson_code text,
  add column if not exists content_tsv tsvector
    generated always as (to_tsvector('simple', content)) stored;

create index if not exists idx_ai_curriculum_chunks_tsv
  on public.ai_curriculum_chunks using gin (content_tsv);

create index if not exists idx_ai_curriculum_chunks_unit_scope
  on public.ai_curriculum_chunks (course_slug, unit_code, lesson_code, source_kind);

-- Scoped Hybrid Retrieval RPC: Dense pgvector + BM25 tsvector fused via RRF (k=60).
-- Scope filters run INSIDE both CTEs before ranking to prevent curriculum leakage.
create or replace function public.match_curriculum_chunks_hybrid(
  p_embedding vector(1536),
  p_query_text text default '',
  p_match_threshold float default 0.35,
  p_match_count int default 8,
  p_course_slug text default null,
  p_unit_code text default null,
  p_lesson_id uuid default null,
  p_source_kind text default null
)
returns table (
  id uuid,
  course_slug text,
  unit_code text,
  lesson_code text,
  lesson_id uuid,
  source_kind text,
  chunk_index integer,
  content text,
  content_version text,
  similarity float,
  bm25_rank float,
  rrf_score float
)
language sql stable
as $$
  with params as (
    select
      greatest(1, least(coalesce(p_match_count, 8), 32)) as k_limit,
      nullif(btrim(coalesce(p_query_text, '')), '') as clean_query,
      (
        select to_tsquery(
          'simple',
          string_agg(tok || ':*', ' | ')
        )
        from (
          select regexp_replace(t, '[^\w\u0600-\u06FF]+', '', 'g') as tok
          from unnest(regexp_split_to_array(coalesce(p_query_text, ''), '\s+')) as t
          limit 12
        ) words
        where length(tok) >= 2
      ) as relaxed_query
  ),
  dense_hits as (
    select
      c.id,
      c.course_slug,
      c.unit_code,
      c.lesson_code,
      c.lesson_id,
      c.source_kind,
      c.chunk_index,
      c.content,
      c.content_version,
      (1 - (c.embedding <=> p_embedding))::float as similarity,
      row_number() over (order by c.embedding <=> p_embedding)::int as r_dense
    from public.ai_curriculum_chunks c
    where c.embedding is not null
      and (1 - (c.embedding <=> p_embedding)) >= coalesce(p_match_threshold, 0.35)
      and (p_course_slug is null or c.course_slug = p_course_slug)
      and (p_unit_code is null or c.unit_code = p_unit_code)
      and (p_lesson_id is null or c.lesson_id = p_lesson_id)
      and (p_source_kind is null or c.source_kind = p_source_kind)
    order by c.embedding <=> p_embedding
    limit (select k_limit * 3 from params)
  ),
  bm25_hits as (
    select
      c.id,
      c.course_slug,
      c.unit_code,
      c.lesson_code,
      c.lesson_id,
      c.source_kind,
      c.chunk_index,
      c.content,
      c.content_version,
      ts_rank_cd(
        c.content_tsv,
        coalesce(p.relaxed_query, websearch_to_tsquery('simple', p.clean_query))
      )::float as bm25_rank,
      row_number() over (
        order by ts_rank_cd(
          c.content_tsv,
          coalesce(p.relaxed_query, websearch_to_tsquery('simple', p.clean_query))
        ) desc
      )::int as r_bm25
    from public.ai_curriculum_chunks c
    cross join params p
    where p.clean_query is not null
      and (
        c.content_tsv @@ websearch_to_tsquery('simple', p.clean_query)
        or (p.relaxed_query is not null and c.content_tsv @@ p.relaxed_query)
      )
      and (p_course_slug is null or c.course_slug = p_course_slug)
      and (p_unit_code is null or c.unit_code = p_unit_code)
      and (p_lesson_id is null or c.lesson_id = p_lesson_id)
      and (p_source_kind is null or c.source_kind = p_source_kind)
    order by bm25_rank desc
    limit (select k_limit * 3 from params)
  ),
  fused as (
    select
      coalesce(d.id, b.id) as id,
      coalesce(d.course_slug, b.course_slug) as course_slug,
      coalesce(d.unit_code, b.unit_code) as unit_code,
      coalesce(d.lesson_code, b.lesson_code) as lesson_code,
      coalesce(d.lesson_id, b.lesson_id) as lesson_id,
      coalesce(d.source_kind, b.source_kind) as source_kind,
      coalesce(d.chunk_index, b.chunk_index) as chunk_index,
      coalesce(d.content, b.content) as content,
      coalesce(d.content_version, b.content_version) as content_version,
      coalesce(d.similarity, 0.0)::float as similarity,
      coalesce(b.bm25_rank, 0.0)::float as bm25_rank,
      (
        coalesce(1.0 / (60 + d.r_dense), 0.0) +
        coalesce(1.0 / (60 + b.r_bm25), 0.0)
      )::float as rrf_score
    from dense_hits d
    full outer join bm25_hits b on b.id = d.id
  )
  select
    f.id, f.course_slug, f.unit_code, f.lesson_code, f.lesson_id,
    f.source_kind, f.chunk_index, f.content, f.content_version,
    f.similarity, f.bm25_rank, f.rrf_score
  from fused f
  order by f.rrf_score desc, f.similarity desc
  limit (select k_limit from params);
$$;

grant execute on function public.match_curriculum_chunks_hybrid(vector, text, float, int, text, text, uuid, text)
  to authenticated, service_role;

-- 2. Question Bank table bootstrap + canonical dedup support (does not duplicate storage into chunks)
create table if not exists public.question_bank (
  id uuid primary key default gen_random_uuid(),
  grade integer,
  subject_code text not null default 'general',
  subject_name text,
  unit_code text,
  unit_name text,
  lesson_code text,
  lesson_name text,
  question_text text not null,
  question_type text not null default 'mcq' check (question_type in ('mcq', 'true_false', 'short_answer')),
  options jsonb not null default '[]'::jsonb,
  correct_answer text not null,
  explanation text,
  hint text,
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  source text not null default 'deeptutor' check (source in ('official', 'book', 'teacher', 'deeptutor')),
  author_id uuid references auth.users(id) on delete set null,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.question_bank
  add column if not exists lesson_id uuid references public.lessons(id) on delete set null,
  add column if not exists normalized_hash text,
  add column if not exists dedup_scope_key text generated always as (coalesce(lesson_id::text, 'general')) stored;

drop index if exists public.uq_question_bank_lesson_hash;
create unique index if not exists uq_question_bank_lesson_hash
  on public.question_bank (dedup_scope_key, normalized_hash);

alter table public.question_bank enable row level security;
drop policy if exists "Read published or own question_bank" on public.question_bank;
create policy "Read published or own question_bank"
  on public.question_bank for select to authenticated
  using (is_published = true or auth.uid() = author_id);
drop policy if exists "Teachers manage own question_bank" on public.question_bank;
create policy "Teachers manage own question_bank"
  on public.question_bank for all to authenticated
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

-- 3. AI Credits Ledger & Hold State Machine (separate from gamification gems)
create table if not exists public.ai_credit_balances (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  balance        integer not null default 0 check (balance >= 0),
  daily_spent    integer not null default 0 check (daily_spent >= 0),
  daily_reset_at timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.ai_credit_holds (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  request_id      text not null unique,
  reserved_amount integer not null check (reserved_amount >= 0),
  settled_amount  integer not null default 0 check (settled_amount >= 0),
  status          text not null default 'reserved'
    check (status in ('reserved', 'settled', 'refunded', 'partial')),
  metadata        jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_ai_credit_holds_user_created
  on public.ai_credit_holds (user_id, created_at desc);

create table if not exists public.ai_credit_transactions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  hold_id    uuid references public.ai_credit_holds(id) on delete set null,
  request_id text,
  tx_type    text not null check (tx_type in ('voucher_topup', 'usage_debit', 'refund', 'admin_grant')),
  amount     integer not null,
  balance_after integer not null,
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_credit_tx_user_created
  on public.ai_credit_transactions (user_id, created_at desc);

create table if not exists public.ai_credit_vouchers (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  credits     integer not null check (credits > 0),
  is_redeemed boolean not null default false,
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  created_at  timestamptz not null default now()
);

-- Atomic RESERVE credit hold (idempotent by request_id)
create or replace function public.reserve_ai_credits(
  p_user_id uuid,
  p_request_id text,
  p_amount integer,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(auth.role(), '');
  v_caller_uid uuid := auth.uid();
  v_existing public.ai_credit_holds%rowtype;
  v_bal public.ai_credit_balances%rowtype;
  v_daily_cap integer := null;
  v_hold_id uuid;
  v_new_balance integer;
  v_daily_spent integer;
begin
  if not (v_jwt_role = 'service_role' or (v_jwt_role = '' and v_caller_uid is null and current_user in ('postgres', 'supabase_admin'))) then
    return jsonb_build_object('ok', false, 'error_code', 'UNAUTHORIZED', 'error', 'غير مصرح بتنفيذ حجز الرصيد.');
  end if;

  if p_user_id is null or nullif(btrim(coalesce(p_request_id, '')), '') is null or p_amount < 0 then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_REQUEST', 'error', 'بيانات طلب حجز الرصيد غير صالحة.');
  end if;

  select * into v_existing
  from public.ai_credit_holds
  where request_id = p_request_id
  for update;

  if found then
    if v_existing.user_id <> p_user_id then
      return jsonb_build_object('ok', false, 'error_code', 'UNAUTHORIZED', 'error', 'غير مصرح باستخدام معرف هذا الطلب.');
    end if;
    if v_existing.reserved_amount <> p_amount then
      return jsonb_build_object('ok', false, 'error_code', 'DUPLICATE_REQUEST_MISMATCH', 'error', 'تعارض مبلغ الحجز لنفس معرف الطلب.');
    end if;
    select balance into v_new_balance from public.ai_credit_balances where user_id = p_user_id;
    if v_existing.status = 'reserved' then
      return jsonb_build_object('ok', true, 'hold_id', v_existing.id, 'idempotent', true, 'balance', coalesce(v_new_balance, 0));
    end if;
    return jsonb_build_object('ok', false, 'error_code', 'DUPLICATE_REQUEST_COMPLETED', 'error', 'تمت معالجة هذا الطلب مسبقاً.');
  end if;

  insert into public.ai_credit_balances (user_id, balance, daily_spent, daily_reset_at)
  values (p_user_id, 0, 0, now())
  on conflict (user_id) do nothing;

  select * into v_bal
  from public.ai_credit_balances
  where user_id = p_user_id
  for update;

  if v_bal.daily_reset_at < date_trunc('day', now()) then
    v_daily_spent := 0;
  else
    v_daily_spent := v_bal.daily_spent;
  end if;

  if (p_metadata ? 'daily_cap') and (p_metadata->>'daily_cap') ~ '^\d+$' then
    v_daily_cap := (p_metadata->>'daily_cap')::integer;
    if v_daily_spent + p_amount > v_daily_cap then
      return jsonb_build_object(
        'ok', false,
        'error_code', 'DAILY_CAP_EXCEEDED',
        'balance', v_bal.balance,
        'error', 'تم تجاوز الحد اليومي المسموح لاستخدام الذكاء الاصطناعي.'
      );
    end if;
  end if;

  if v_bal.balance < p_amount then
    return jsonb_build_object(
      'ok', false,
      'error_code', 'INSUFFICIENT_CREDITS',
      'balance', v_bal.balance,
      'error', 'رصيد نقاط الذكاء الاصطناعي غير كافٍ؛ يرجى شحن قسيمة لإكمال الاستخدام.'
    );
  end if;

  v_new_balance := v_bal.balance - p_amount;
  update public.ai_credit_balances
  set balance = v_new_balance,
      daily_spent = v_daily_spent + p_amount,
      daily_reset_at = case when v_bal.daily_reset_at < date_trunc('day', now()) then now() else v_bal.daily_reset_at end,
      updated_at = now()
  where user_id = p_user_id;

  insert into public.ai_credit_holds (user_id, request_id, reserved_amount, settled_amount, status, metadata)
  values (p_user_id, p_request_id, p_amount, 0, 'reserved', coalesce(p_metadata, '{}'::jsonb))
  returning id into v_hold_id;

  return jsonb_build_object('ok', true, 'hold_id', v_hold_id, 'idempotent', false, 'balance', v_new_balance);
end;
$$;

-- Atomic SETTLE / REFUND / PARTIAL credit hold
create or replace function public.settle_ai_credits(
  p_user_id uuid,
  p_request_id text,
  p_actual_amount integer,
  p_status text default 'settled',
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(auth.role(), '');
  v_caller_uid uuid := auth.uid();
  v_hold public.ai_credit_holds%rowtype;
  v_bal public.ai_credit_balances%rowtype;
  v_target_status text := coalesce(nullif(btrim(p_status), ''), 'settled');
  v_actual integer;
  v_refund integer;
  v_new_balance integer;
begin
  if not (v_jwt_role = 'service_role' or (v_jwt_role = '' and v_caller_uid is null and current_user in ('postgres', 'supabase_admin'))) then
    return jsonb_build_object('ok', false, 'error_code', 'UNAUTHORIZED', 'error', 'غير مصرح بتسوية الرصيد.');
  end if;

  if v_target_status not in ('settled', 'refunded', 'partial') then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_STATUS', 'error', 'حالة التسوية غير صالحة.');
  end if;

  select * into v_hold
  from public.ai_credit_holds
  where request_id = p_request_id and user_id = p_user_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error_code', 'HOLD_NOT_FOUND', 'error', 'تعذر العثور على الحجز المالي للطلب.');
  end if;

  if v_hold.status <> 'reserved' then
    select balance into v_new_balance from public.ai_credit_balances where user_id = p_user_id;
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'hold_id', v_hold.id,
      'settled_amount', v_hold.settled_amount,
      'refunded_amount', greatest(0, v_hold.reserved_amount - v_hold.settled_amount),
      'balance', coalesce(v_new_balance, 0)
    );
  end if;

  v_actual := case
    when v_target_status = 'refunded' then 0
    else greatest(0, least(coalesce(p_actual_amount, 0), v_hold.reserved_amount))
  end;
  v_refund := greatest(0, v_hold.reserved_amount - v_actual);

  select * into v_bal
  from public.ai_credit_balances
  where user_id = p_user_id
  for update;

  v_new_balance := coalesce(v_bal.balance, 0) + v_refund;
  update public.ai_credit_balances
  set balance = v_new_balance,
      daily_spent = case
        when v_hold.created_at >= date_trunc('day', now())
          then greatest(0, coalesce(v_bal.daily_spent, 0) - v_refund)
        else coalesce(v_bal.daily_spent, 0)
      end,
      updated_at = now()
  where user_id = p_user_id;

  update public.ai_credit_holds
  set status = v_target_status,
      settled_amount = v_actual,
      metadata = v_hold.metadata || coalesce(p_metadata, '{}'::jsonb),
      updated_at = now()
  where id = v_hold.id;

  if v_actual > 0 then
    insert into public.ai_credit_transactions (user_id, hold_id, request_id, tx_type, amount, balance_after, metadata)
    values (p_user_id, v_hold.id, p_request_id, 'usage_debit', -v_actual, v_new_balance, coalesce(p_metadata, '{}'::jsonb));
  end if;

  if v_refund > 0 and v_target_status in ('refunded', 'partial') then
    insert into public.ai_credit_transactions (user_id, hold_id, request_id, tx_type, amount, balance_after, metadata)
    values (p_user_id, v_hold.id, p_request_id, 'refund', v_refund, v_new_balance, coalesce(p_metadata, '{}'::jsonb));
  end if;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'hold_id', v_hold.id,
    'settled_amount', v_actual,
    'refunded_amount', v_refund,
    'balance', v_new_balance
  );
end;
$$;

-- Atomic AI Credit Voucher Redemption
create or replace function public.redeem_ai_credit_voucher(
  p_user_id uuid,
  p_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(auth.role(), '');
  v_caller_uid uuid := auth.uid();
  v_effective_uid uuid := null;
  v_clean_code text := upper(btrim(coalesce(p_code, '')));
  v_credits integer;
  v_existing_redeemed boolean;
  v_new_balance integer;
begin
  if v_jwt_role = 'service_role' or (v_jwt_role = '' and v_caller_uid is null and current_user in ('postgres', 'supabase_admin')) then
    v_effective_uid := p_user_id;
  elsif v_caller_uid is not null and (p_user_id is null or p_user_id = v_caller_uid) then
    v_effective_uid := v_caller_uid;
  else
    return jsonb_build_object('ok', false, 'error_code', 'UNAUTHORIZED', 'error', 'غير مصرح بشحن القسيمة.');
  end if;

  if v_effective_uid is null or v_clean_code = '' then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_VOUCHER', 'error', 'رمز القسيمة غير صالح.');
  end if;

  update public.ai_credit_vouchers
  set is_redeemed = true,
      redeemed_by = v_effective_uid,
      redeemed_at = now()
  where upper(btrim(code)) = v_clean_code
    and is_redeemed = false
  returning credits into v_credits;

  if v_credits is null then
    select is_redeemed into v_existing_redeemed
    from public.ai_credit_vouchers
    where upper(btrim(code)) = v_clean_code
    limit 1;

    if v_existing_redeemed is true then
      return jsonb_build_object('ok', false, 'error_code', 'VOUCHER_ALREADY_REDEEMED', 'error', 'تم استخدام هذه القسيمة مسبقاً.');
    end if;
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_VOUCHER', 'error', 'رمز قسيمة الذكاء الاصطناعي غير صحيح.');
  end if;

  insert into public.ai_credit_balances (user_id, balance, daily_spent, daily_reset_at)
  values (v_effective_uid, v_credits, 0, now())
  on conflict (user_id) do update
    set balance = public.ai_credit_balances.balance + v_credits,
        updated_at = now()
  returning balance into v_new_balance;

  insert into public.ai_credit_transactions (user_id, tx_type, amount, balance_after, metadata)
  values (v_effective_uid, 'voucher_topup', v_credits, v_new_balance, jsonb_build_object('code', v_clean_code));

  return jsonb_build_object('ok', true, 'credits', v_credits, 'balance', v_new_balance);
end;
$$;

revoke all on function public.reserve_ai_credits(uuid, text, integer, jsonb) from public;
grant execute on function public.reserve_ai_credits(uuid, text, integer, jsonb) to service_role;

revoke all on function public.settle_ai_credits(uuid, text, integer, text, jsonb) from public;
grant execute on function public.settle_ai_credits(uuid, text, integer, text, jsonb) to service_role;

revoke all on function public.redeem_ai_credit_voucher(uuid, text) from public;
grant execute on function public.redeem_ai_credit_voucher(uuid, text) to service_role;

-- 4. Conversations, Messages, BKT Mastery, Async Jobs & Teacher-Reviewed Drafts
create table if not exists public.ai_conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  course_slug text,
  lesson_id   uuid references public.lessons(id) on delete set null,
  lesson_code text,
  persona     text not null default 'socratic',
  title       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_ai_conversations_user_updated
  on public.ai_conversations (user_id, updated_at desc);

create table if not exists public.ai_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  client_msg_id   text,
  role            text not null check (role in ('user', 'assistant', 'system')),
  content         text not null,
  citations       jsonb not null default '[]'::jsonb,
  model           text,
  tokens_in       integer not null default 0,
  tokens_out      integer not null default 0,
  credits_charged integer not null default 0,
  created_at      timestamptz not null default now(),
  constraint uq_ai_messages_client_id unique (user_id, client_msg_id)
);

create index if not exists idx_ai_messages_conv_created
  on public.ai_messages (conversation_id, created_at asc);

create table if not exists public.ai_skill_mastery (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  course_slug        text not null,
  skill_code         text not null,
  p_mastery          double precision not null default 0.15 check (p_mastery >= 0.0 and p_mastery <= 1.0),
  p_learn            double precision not null default 0.25 check (p_learn >= 0.0 and p_learn <= 1.0),
  p_guess            double precision not null default 0.25 check (p_guess >= 0.0 and p_guess <= 1.0),
  p_slip             double precision not null default 0.10 check (p_slip >= 0.0 and p_slip <= 1.0),
  attempts           integer not null default 0 check (attempts >= 0),
  misconception_tags jsonb not null default '{}'::jsonb,
  updated_at         timestamptz not null default now(),
  constraint uq_ai_skill_mastery unique (user_id, course_slug, skill_code)
);

create table if not exists public.ai_jobs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  job_type    text not null check (job_type in ('exam', 'classroom', 'lesson_plan', 'class_mgmt')),
  status      text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  input       jsonb not null default '{}'::jsonb,
  result      jsonb,
  usage       jsonb not null default '{}'::jsonb,
  error       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_ai_jobs_user_created
  on public.ai_jobs (user_id, created_at desc);

create table if not exists public.ai_exam_papers (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references auth.users(id) on delete cascade,
  course_slug text not null,
  title       text not null,
  question_ids jsonb not null default '[]'::jsonb,
  payload     jsonb not null default '{}'::jsonb,
  status      text not null default 'draft' check (status in ('draft', 'approved', 'published', 'archived')),
  published_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.ai_classroom_drafts (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references auth.users(id) on delete cascade,
  course_slug text not null,
  lesson_code text,
  title       text not null,
  dsl_payload jsonb not null default '{}'::jsonb,
  status      text not null default 'draft' check (status in ('draft', 'approved', 'published', 'archived')),
  published_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table if exists public.lesson_plans
  add column if not exists generated_by_ai boolean not null default false;

-- 5. RLS Policies (Owner-only reads/writes; credit ledger & vouchers mutated via service_role RPCs)
alter table public.ai_credit_balances enable row level security;
drop policy if exists "Users read own ai_credit_balances" on public.ai_credit_balances;
create policy "Users read own ai_credit_balances"
  on public.ai_credit_balances for select to authenticated
  using (auth.uid() = user_id);

alter table public.ai_credit_holds enable row level security;
drop policy if exists "Users read own ai_credit_holds" on public.ai_credit_holds;
create policy "Users read own ai_credit_holds"
  on public.ai_credit_holds for select to authenticated
  using (auth.uid() = user_id);

alter table public.ai_credit_transactions enable row level security;
drop policy if exists "Users read own ai_credit_transactions" on public.ai_credit_transactions;
create policy "Users read own ai_credit_transactions"
  on public.ai_credit_transactions for select to authenticated
  using (auth.uid() = user_id);

alter table public.ai_credit_vouchers enable row level security;

alter table public.ai_conversations enable row level security;
drop policy if exists "Users manage own ai_conversations" on public.ai_conversations;
create policy "Users manage own ai_conversations"
  on public.ai_conversations for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

alter table public.ai_messages enable row level security;
drop policy if exists "Users manage own ai_messages" on public.ai_messages;
create policy "Users manage own ai_messages"
  on public.ai_messages for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

alter table public.ai_skill_mastery enable row level security;
drop policy if exists "Users manage own ai_skill_mastery" on public.ai_skill_mastery;
create policy "Users manage own ai_skill_mastery"
  on public.ai_skill_mastery for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

alter table public.ai_jobs enable row level security;
drop policy if exists "Users read own ai_jobs" on public.ai_jobs;
create policy "Users read own ai_jobs"
  on public.ai_jobs for select to authenticated
  using (auth.uid() = user_id);

alter table public.ai_exam_papers enable row level security;
drop policy if exists "Teachers manage own ai_exam_papers" on public.ai_exam_papers;
create policy "Teachers manage own ai_exam_papers"
  on public.ai_exam_papers for all to authenticated
  using (auth.uid() = teacher_id)
  with check (auth.uid() = teacher_id);

alter table public.ai_classroom_drafts enable row level security;
drop policy if exists "Teachers manage own ai_classroom_drafts" on public.ai_classroom_drafts;
create policy "Teachers manage own ai_classroom_drafts"
  on public.ai_classroom_drafts for all to authenticated
  using (auth.uid() = teacher_id)
  with check (auth.uid() = teacher_id);
