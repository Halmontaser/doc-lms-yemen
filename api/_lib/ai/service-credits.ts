/**
 * AI credit services accounts — buy credits from a provider (DeepSeek/OpenAI)
 * and sell them to platform users. Provider keys are encrypted at rest; every
 * buy/sell row carries a SHA-256 integrity hash and an encrypted payload.
 */
import { decryptSecret, encryptSecret, integrityHash, keyHint } from './credit-crypto';

export interface ServiceAccountRow {
  id: string;
  name: string;
  provider: 'deepseek' | 'openai';
  status: string;
  balance_credits: number;
  cost_usd_micros: number;
  revenue_usd_micros: number;
  created_at: string;
}

export async function createServiceAccount(
  admin: any,
  input: { name: string; provider?: 'deepseek' | 'openai' }
): Promise<ServiceAccountRow> {
  const provider = input.provider === 'openai' ? 'openai' : 'deepseek';
  const { data, error } = await admin
    .from('ai_service_accounts')
    .insert({ name: input.name, provider })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listServiceAccounts(admin: any): Promise<ServiceAccountRow[]> {
  const { data, error } = await admin
    .from('ai_service_accounts')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function setProviderKey(
  admin: any,
  input: { serviceAccountId: string; provider: 'deepseek' | 'openai'; apiKey: string }
): Promise<{ ok: true; keyHint: string }> {
  const ciphertext = encryptSecret(input.apiKey);
  const { error } = await admin.from('ai_provider_api_keys').upsert(
    {
      service_account_id: input.serviceAccountId,
      provider: input.provider,
      key_ciphertext: ciphertext,
      key_hint: keyHint(input.apiKey),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'service_account_id,provider' }
  );
  if (error) throw new Error(error.message);
  return { ok: true, keyHint: keyHint(input.apiKey) };
}

export async function getProviderKey(admin: any, serviceAccountId: string, provider: string): Promise<string | null> {
  const { data, error } = await admin
    .from('ai_provider_api_keys')
    .select('key_ciphertext')
    .eq('service_account_id', serviceAccountId)
    .eq('provider', provider)
    .maybeSingle();
  if (error || !data?.key_ciphertext) return null;
  try { return decryptSecret(data.key_ciphertext); } catch { return null; }
}

async function appendLedgerRow(admin: any, row: {
  serviceAccountId: string;
  direction: 'buy' | 'sell';
  unit: 'credit' | 'point';
  credits: number;
  amountUsdMicros: number;
  counterParty: string;
  userId?: string | null;
  meta: Record<string, unknown>;
}): Promise<void> {
  const metaCipher = encryptSecret(JSON.stringify(row.meta));
  const txHash = integrityHash([
    row.serviceAccountId, row.direction, row.credits, row.amountUsdMicros, row.counterParty, metaCipher,
  ]);
  const { error } = await admin.from('ai_service_credit_ledger').insert({
    service_account_id: row.serviceAccountId,
    direction: row.direction,
    unit: row.unit,
    credits: row.credits,
    amount_usd_micros: row.amountUsdMicros,
    counter_party: row.counterParty,
    user_id: row.userId || null,
    meta_ciphertext: metaCipher,
    tx_hash: txHash,
  });
  if (error) throw new Error(error.message);
}

/** Buy credits from the provider: add to the service account pool, record cost. */
export async function buyCredits(
  admin: any,
  input: { serviceAccountId: string; credits: number; amountUsdMicros: number; provider?: string }
): Promise<{ balance_credits: number }> {
  if (!(input.credits > 0) || input.amountUsdMicros < 0) throw new Error('INVALID_BUY_INPUT');
  const { data: acc, error } = await admin
    .from('ai_service_accounts')
    .select('*')
    .eq('id', input.serviceAccountId)
    .single();
  if (error || !acc) throw new Error('SERVICE_ACCOUNT_NOT_FOUND');

  const newBalance = Number(acc.balance_credits) + Number(input.credits);
  const newCost = Number(acc.cost_usd_micros) + Number(input.amountUsdMicros);
  const { error: updErr } = await admin
    .from('ai_service_accounts')
    .update({ balance_credits: newBalance, cost_usd_micros: newCost, updated_at: new Date().toISOString() })
    .eq('id', input.serviceAccountId);
  if (updErr) throw new Error(updErr.message);

  await appendLedgerRow(admin, {
    serviceAccountId: input.serviceAccountId,
    direction: 'buy',
    unit: 'credit',
    credits: input.credits,
    amountUsdMicros: input.amountUsdMicros,
    counterParty: 'provider:' + (input.provider || acc.provider),
    meta: { provider: input.provider || acc.provider },
  });
  return { balance_credits: newBalance };
}

/** Sell credits to a platform user: move from the pool into their ai_credit_balances. */
export async function sellCredits(
  admin: any,
  input: { serviceAccountId: string; userId: string; credits: number; amountUsdMicros: number }
): Promise<{ balance_credits: number; userBalance: number }> {
  if (!(input.credits > 0) || input.amountUsdMicros < 0 || !input.userId) throw new Error('INVALID_SELL_INPUT');
  const { data: acc, error } = await admin
    .from('ai_service_accounts')
    .select('*')
    .eq('id', input.serviceAccountId)
    .single();
  if (error || !acc) throw new Error('SERVICE_ACCOUNT_NOT_FOUND');
  if (Number(acc.balance_credits) < Number(input.credits)) throw new Error('INSUFFICIENT_POOL');

  const newBalance = Number(acc.balance_credits) - Number(input.credits);
  const newRevenue = Number(acc.revenue_usd_micros) + Number(input.amountUsdMicros);
  const { error: poolErr } = await admin
    .from('ai_service_accounts')
    .update({ balance_credits: newBalance, revenue_usd_micros: newRevenue, updated_at: new Date().toISOString() })
    .eq('id', input.serviceAccountId);
  if (poolErr) throw new Error(poolErr.message);

  const { data: bal } = await admin.from('ai_credit_balances').select('balance').eq('user_id', input.userId).maybeSingle();
  const userBalance = Number(bal?.balance || 0) + Number(input.credits);
  const { error: balErr } = await admin
    .from('ai_credit_balances')
    .upsert({ user_id: input.userId, balance: userBalance, daily_spent: bal?.daily_spent ?? 0, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (balErr) throw new Error(balErr.message);

  const { error: txErr } = await admin.from('ai_credit_transactions').insert({
    user_id: input.userId,
    tx_type: 'admin_grant',
    amount: input.credits,
    balance_after: userBalance,
    metadata: { source: 'service_account', service_account_id: input.serviceAccountId },
  });
  if (txErr) throw new Error(txErr.message);

  await appendLedgerRow(admin, {
    serviceAccountId: input.serviceAccountId,
    direction: 'sell',
    unit: 'credit',
    credits: input.credits,
    amountUsdMicros: input.amountUsdMicros,
    counterParty: input.userId,
    userId: input.userId,
    meta: { userId: input.userId },
  });
  return { balance_credits: newBalance, userBalance };
}

/** Buy points (gems) from the provider: add to the service account point pool, record cost. */
export async function buyPoints(
  admin: any,
  input: { serviceAccountId: string; points: number; amountUsdMicros: number }
): Promise<{ balance_points: number }> {
  if (!(input.points > 0) || input.amountUsdMicros < 0) throw new Error('INVALID_BUY_INPUT');
  const { data: acc, error } = await admin.from('ai_service_accounts').select('*').eq('id', input.serviceAccountId).single();
  if (error || !acc) throw new Error('SERVICE_ACCOUNT_NOT_FOUND');
  const newPoints = Number(acc.balance_points) + Number(input.points);
  const newCost = Number(acc.cost_usd_micros) + Number(input.amountUsdMicros);
  const { error: updErr } = await admin
    .from('ai_service_accounts')
    .update({ balance_points: newPoints, cost_usd_micros: newCost, updated_at: new Date().toISOString() })
    .eq('id', input.serviceAccountId);
  if (updErr) throw new Error(updErr.message);
  await appendLedgerRow(admin, {
    serviceAccountId: input.serviceAccountId,
    direction: 'buy',
    unit: 'point',
    credits: input.points,
    amountUsdMicros: input.amountUsdMicros,
    counterParty: 'provider:' + acc.provider,
    meta: { provider: acc.provider },
  });
  return { balance_points: newPoints };
}

/** Sell points (gems) to a user: move from the pool into user_stats.gems. */
export async function sellPoints(
  admin: any,
  input: { serviceAccountId: string; userId: string; points: number; amountUsdMicros: number }
): Promise<{ balance_points: number; userGems: number }> {
  if (!(input.points > 0) || input.amountUsdMicros < 0 || !input.userId) throw new Error('INVALID_SELL_INPUT');
  const { data: acc, error } = await admin.from('ai_service_accounts').select('*').eq('id', input.serviceAccountId).single();
  if (error || !acc) throw new Error('SERVICE_ACCOUNT_NOT_FOUND');
  if (Number(acc.balance_points) < Number(input.points)) throw new Error('INSUFFICIENT_POINT_POOL');
  const newPoints = Number(acc.balance_points) - Number(input.points);
  const newRevenue = Number(acc.revenue_usd_micros) + Number(input.amountUsdMicros);
  const { error: poolErr } = await admin
    .from('ai_service_accounts')
    .update({ balance_points: newPoints, revenue_usd_micros: newRevenue, updated_at: new Date().toISOString() })
    .eq('id', input.serviceAccountId);
  if (poolErr) throw new Error(poolErr.message);

  const { data: stats } = await admin.from('user_stats').select('*').eq('user_id', input.userId).maybeSingle();
  const userGems = Number(stats?.gems || 0) + Number(input.points);
  const { error: gemsErr } = await admin
    .from('user_stats')
    .upsert({
      user_id: input.userId,
      gems: userGems,
      total_xp: stats?.total_xp ?? 0,
      level: stats?.level ?? 1,
      current_streak: stats?.current_streak ?? 0,
      longest_streak: stats?.longest_streak ?? 0,
      hearts: stats?.hearts ?? 5,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
  if (gemsErr) throw new Error(gemsErr.message);

  await appendLedgerRow(admin, {
    serviceAccountId: input.serviceAccountId,
    direction: 'sell',
    unit: 'point',
    credits: input.points,
    amountUsdMicros: input.amountUsdMicros,
    counterParty: input.userId,
    userId: input.userId,
    meta: { userId: input.userId },
  });
  return { balance_points: newPoints, userGems };
}

export async function listLedger(admin: any, serviceAccountId: string): Promise<any[]> {
  const { data, error } = await admin
    .from('ai_service_credit_ledger')
    .select('id, direction, unit, credits, amount_usd_micros, counter_party, user_id, tx_hash, created_at')
    .eq('service_account_id', serviceAccountId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return data || [];
}