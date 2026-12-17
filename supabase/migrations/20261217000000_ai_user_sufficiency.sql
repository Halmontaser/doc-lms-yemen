-- ============================================================================
-- Migration: AI Platform — Normal-User Sufficiency (Starter Grant & Voucher Preview)
-- Idempotent one-time starter AI credits + safe service-role voucher preview RPC
-- ============================================================================

create or replace function public.ensure_starter_ai_credits(
  p_user_id uuid,
  p_amount integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(auth.role(), '');
  v_caller_uid uuid := auth.uid();
  v_grant integer := greatest(0, least(coalesce(p_amount, 20), 200));
  v_inserted_balance integer;
  v_bal public.ai_credit_balances%rowtype;
begin
  if not (v_jwt_role = 'service_role' or (v_jwt_role = '' and v_caller_uid is null and current_user in ('postgres', 'supabase_admin'))) then
    return jsonb_build_object('ok', false, 'error_code', 'UNAUTHORIZED');
  end if;

  if p_user_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_USER');
  end if;

  insert into public.ai_credit_balances (user_id, balance, daily_spent, daily_reset_at)
  values (p_user_id, v_grant, 0, now())
  on conflict (user_id) do nothing
  returning balance into v_inserted_balance;

  if v_inserted_balance is not null and v_grant > 0 then
    insert into public.ai_credit_transactions (user_id, tx_type, amount, balance_after, metadata)
    values (p_user_id, 'admin_grant', v_grant, v_inserted_balance, jsonb_build_object('reason', 'starter_trial_grant'));
    return jsonb_build_object('ok', true, 'granted', true, 'credits', v_grant, 'balance', v_inserted_balance, 'daily_spent', 0);
  end if;

  select * into v_bal from public.ai_credit_balances where user_id = p_user_id;
  return jsonb_build_object(
    'ok', true,
    'granted', false,
    'credits', 0,
    'balance', coalesce(v_bal.balance, 0),
    'daily_spent', coalesce(v_bal.daily_spent, 0)
  );
end;
$$;

create or replace function public.preview_ai_credit_voucher(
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
  v_clean_code text := upper(btrim(coalesce(p_code, '')));
  v_row public.ai_credit_vouchers%rowtype;
begin
  if not (v_jwt_role = 'service_role' or (v_jwt_role = '' and v_caller_uid is null and current_user in ('postgres', 'supabase_admin'))) then
    return jsonb_build_object('found', false, 'error_code', 'UNAUTHORIZED');
  end if;

  if v_clean_code = '' then
    return jsonb_build_object('found', false);
  end if;

  select * into v_row
  from public.ai_credit_vouchers
  where upper(btrim(code)) = v_clean_code
  limit 1;

  if not found then
    return jsonb_build_object('found', false);
  end if;

  return jsonb_build_object(
    'found', true,
    'code', v_row.code,
    'credits', v_row.credits,
    'is_redeemed', v_row.is_redeemed
  );
end;
$$;

revoke all on function public.ensure_starter_ai_credits(uuid, integer) from public;
grant execute on function public.ensure_starter_ai_credits(uuid, integer) to service_role;

revoke all on function public.preview_ai_credit_voucher(text) from public;
grant execute on function public.preview_ai_credit_voucher(text) to service_role;
