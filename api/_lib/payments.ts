/**
 * Payments: sell AI credits / points in Yemen (Cash Plus via YouCan Pay, Hasad Pay,
 * or manual/offline). A confirmed payment grants credits/points to the buyer through
 * the services-account ledger (encrypted + integrity-hashed).
 */
import crypto from 'node:crypto';
import { decryptSecret, encryptSecret, keyHint } from './ai/credit-crypto';
import { sellCredits, sellPoints } from './ai/service-credits';

export async function listPackages(admin: any) {
  const { data, error } = await admin.from('credit_packages').select('*').eq('is_active', true).order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function savePackage(admin: any, input: { id?: string; kind: 'credit' | 'point'; name: string; amount: number; priceUsdMicros: number; currency?: string; isActive?: boolean; sortOrder?: number }) {
  if (!(input.amount > 0) || input.priceUsdMicros < 0) throw new Error('INVALID_PACKAGE');
  const row: any = { kind: input.kind, name: input.name, amount: input.amount, price_usd_micros: input.priceUsdMicros, currency: input.currency || 'YER', is_active: input.isActive !== false, sort_order: input.sortOrder ?? 0 };
  if (input.id) row.id = input.id;
  const { data, error } = await admin.from('credit_packages').upsert(row, { onConflict: 'id' }).select('*').single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listProviders(admin: any) {
  const { data, error } = await admin.from('payment_providers').select('id, code, name, enabled, is_sandbox, config');
  if (error) throw new Error(error.message);
  return (data || []).map((p: any) => ({ id: p.id, code: p.code, name: p.name, enabled: p.enabled, is_sandbox: p.is_sandbox, hasSecret: !!p.config?.secret_cipher, secretHint: p.config?.secret_hint || null }));
}

export async function saveProviderSettings(admin: any, input: { code: string; name?: string; enabled: boolean; isSandbox: boolean; secret?: string }) {
  const existing = await admin.from('payment_providers').select('config').eq('code', input.code).maybeSingle();
  const cfg: any = { ...(existing?.data?.config || {}) };
  if (input.secret) { cfg.secret_cipher = encryptSecret(input.secret); cfg.secret_hint = keyHint(input.secret); }
  const { data, error } = await admin.from('payment_providers').upsert(
    { code: input.code, name: input.name || input.code, enabled: input.enabled, is_sandbox: input.isSandbox, config: cfg, updated_at: new Date().toISOString() },
    { onConflict: 'code' }
  ).select('id, code').single();
  if (error) throw new Error(error.message);
  return data;
}

export async function createOrder(admin: any, input: { userId: string; packageId: string }) {
  const { data: pkg, error } = await admin.from('credit_packages').select('*').eq('id', input.packageId).eq('is_active', true).single();
  if (error || !pkg) throw new Error('PACKAGE_NOT_FOUND');
  const { data: providers } = await admin.from('payment_providers').select('code').eq('enabled', true).limit(1);
  const providerCode = providers?.[0]?.code || 'manual';
  const { data: order, error: insErr } = await admin.from('payment_orders').insert({
    user_id: input.userId, package_id: pkg.id, kind: pkg.kind, amount: pkg.amount, price_usd_micros: pkg.price_usd_micros, currency: pkg.currency, provider_code: providerCode, status: 'pending',
  }).select('*').single();
  if (insErr) throw new Error(insErr.message);
  return { order, checkout: { provider: providerCode, instructions: 'لإتمام الدفع: حوّل المبلغ عبر كاش بلس / حوالة ثم أكّد من لوحة الإدارة أو عبر رابط التأكيد.' } };
}

async function getDefaultServiceAccount(admin: any) {
  const { data } = await admin.from('ai_service_accounts').select('id').eq('status', 'active').order('created_at', { ascending: true }).limit(1);
  return data?.[0]?.id || null;
}

/** Grant the order's credits/points to the buyer once (idempotent) via the services-account ledger. */
export async function grantPaidOrder(admin: any, orderId: string): Promise<{ ok: boolean; reason?: string }> {
  const { data: order, error } = await admin.from('payment_orders').select('*').eq('id', orderId).single();
  if (error || !order) throw new Error('ORDER_NOT_FOUND');
  if (order.status === 'paid') return { ok: true, reason: 'already_paid' };
  const accountId = await getDefaultServiceAccount(admin);
  if (!accountId) return { ok: false, reason: 'NO_SERVICE_ACCOUNT' };
  if (order.kind === 'credit') {
    await sellCredits(admin, { serviceAccountId: accountId, userId: order.user_id, credits: order.amount, amountUsdMicros: order.price_usd_micros });
  } else {
    await sellPoints(admin, { serviceAccountId: accountId, userId: order.user_id, points: order.amount, amountUsdMicros: order.price_usd_micros });
  }
  await admin.from('payment_orders').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', orderId);
  return { ok: true };
}

export async function listPaymentOrders(admin: any, status?: string) {
  let q = admin.from('payment_orders').select('*').order('created_at', { ascending: false }).limit(100);
  if (status) q = q.eq('status', status);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data || [];
}

/** Super-admin manual confirmation (offline Cash Plus / bank transfer). */
export async function confirmManualOrder(admin: any, orderId: string) {
  return grantPaidOrder(admin, orderId);
}

function hmac(secret: string, msg: string): string {
  return crypto.createHmac('sha256', secret).update(msg).digest('hex');
}

/** Provider webhook (YouCan/CashPlus, Hasad): verify HMAC signature then grant. */
export async function handleProviderWebhook(admin: any, input: { providerCode: string; orderId: string; status: string; signature: string }) {
  const { data: provider } = await admin.from('payment_providers').select('config').eq('code', input.providerCode).maybeSingle();
  const secret = provider?.config?.secret_cipher ? decryptSecret(provider.config.secret_cipher) : '';
  const expected = hmac(secret || 'no-secret', input.orderId + ':' + input.status);
  if (!secret || input.signature !== expected) throw new Error('INVALID_SIGNATURE');
  if (input.status === 'paid') return grantPaidOrder(admin, input.orderId);
  await admin.from('payment_orders').update({ status: input.status }).eq('id', input.orderId);
  return { ok: true };
}