import { CREDIT_COST_TABLE } from './config';

export interface CreditReserveSuccess {
  ok: true;
  holdId: string;
  idempotent?: boolean;
  balance?: number;
  /** Failure-branch fields, optional here so callers can read them after `ok` checks (strictNullChecks is off). */
  status?: 402 | 429 | 500;
  errorCode?: string;
  error?: string;
}

export interface CreditReserveFailure {
  ok: false;
  status: 402 | 429 | 500;
  errorCode: string;
  error: string;
  balance?: number;
}

export type CreditReserveResult = CreditReserveSuccess | CreditReserveFailure;

export function computeCreditsForUsage(model: string, tokensIn: number, tokensOut: number): number {
  const rate = CREDIT_COST_TABLE[model] || CREDIT_COST_TABLE['deepseek-chat'];
  if (rate.inputPer1k === 0 && rate.outputPer1k === 0) return 0;
  const raw = (Math.max(0, tokensIn) / 1000) * rate.inputPer1k + (Math.max(0, tokensOut) / 1000) * rate.outputPer1k;
  return Math.max(rate.minCharge, Math.ceil(raw));
}

export function estimateMaxTurnCredits(model: string, inputChars: number, maxOutputTokens = 1500): number {
  const approxIn = Math.ceil(Math.max(0, inputChars) / 4);
  return computeCreditsForUsage(model, approxIn, maxOutputTokens);
}

export async function getCreditBalance(admin: any, userId: string): Promise<{ balance: number; dailySpent: number }> {
  if (!admin || typeof admin.from !== 'function') {
    return { balance: 0, dailySpent: 0 };
  }
  const { data } = await admin
    .from('ai_credit_balances')
    .select('balance, daily_spent')
    .eq('user_id', userId)
    .maybeSingle();
  return {
    balance: Number(data?.balance ?? 0),
    dailySpent: Number(data?.daily_spent ?? 0),
  };
}

export async function ensureStarterCredits(
  admin: any,
  userId: string,
  starterAmount = 20
): Promise<{ balance: number; dailySpent: number; granted: boolean }> {
  if (admin && typeof admin.rpc === 'function' && userId) {
    try {
      const { data, error } = await admin.rpc('ensure_starter_ai_credits', {
        p_user_id: userId,
        p_amount: starterAmount,
      });
      if (!error && data?.ok) {
        return {
          balance: Number(data.balance ?? 0),
          dailySpent: Number(data.daily_spent ?? 0),
          granted: Boolean(data.granted),
        };
      }
    } catch {
      // Fall back to read-only balance lookup when mock store does not implement starter RPC
    }
  }
  const current = await getCreditBalance(admin, userId);
  return { ...current, granted: false };
}

export async function previewCreditVoucher(
  admin: any,
  code: string
): Promise<{ found: boolean; code?: string; credits?: number; isRedeemed?: boolean }> {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean || !admin || typeof admin.rpc !== 'function') {
    return { found: false };
  }
  try {
    const { data, error } = await admin.rpc('preview_ai_credit_voucher', {
      p_code: clean,
    });
    if (error || !data?.found) return { found: false };
    return {
      found: true,
      code: String(data.code || clean),
      credits: Number(data.credits ?? 0),
      isRedeemed: Boolean(data.is_redeemed),
    };
  } catch {
    return { found: false };
  }
}

export async function reserveCredits(
  admin: any,
  userId: string,
  requestId: string,
  estimatedCredits: number,
  meta: Record<string, any> = {}
): Promise<CreditReserveResult> {
  if (!admin || typeof admin.rpc !== 'function') {
    return {
      ok: false,
      status: 500,
      errorCode: 'CREDIT_LEDGER_UNAVAILABLE',
      error: 'تعذر الوصول إلى دفتر رصيد الذكاء الاصطناعي حالياً.',
    };
  }

  let reserveArgs = {
    p_user_id: userId,
    p_request_id: requestId,
    p_amount: Math.max(0, Math.floor(estimatedCredits)),
    p_metadata: meta,
  };
  let { data, error } = await admin.rpc('reserve_ai_credits', reserveArgs);

  // First-time users may not have visited GET /api/ai/credits yet (the only place that
  // used to grant the one-time starter credits). Grant them on demand here and retry once.
  if (!error && data && !data.ok && String(data.error_code || '') === 'INSUFFICIENT_CREDITS') {
    try {
      const starter = await ensureStarterCredits(admin, userId, 20);
      if (starter.granted) {
        const retry = await admin.rpc('reserve_ai_credits', reserveArgs);
        data = retry.data;
        error = retry.error;
      }
    } catch {
      // starter grant is best-effort; fall through to the original insufficient-credits response
    }
  }

  if (error) {
    return {
      ok: false,
      status: 500,
      errorCode: 'RESERVE_FAILED',
      error: 'تعذر حجز رصيد الطلب حالياً؛ حاول مرة أخرى.',
    };
  }

  if (!data?.ok) {
    const code = String(data?.error_code || 'INSUFFICIENT_CREDITS');
    const status: 402 | 429 | 500 = code === 'DAILY_CAP_EXCEEDED' ? 429 : 402;
    return {
      ok: false,
      status,
      errorCode: code,
      error: String(data?.error || 'رصيد نقاط الذكاء الاصطناعي غير كافٍ.'),
      balance: typeof data?.balance === 'number' ? data.balance : undefined,
    };
  }

  return {
    ok: true,
    holdId: String(data.hold_id),
    idempotent: Boolean(data.idempotent),
    balance: typeof data.balance === 'number' ? data.balance : undefined,
  };
}

export async function settleCredits(
  admin: any,
  userId: string,
  requestId: string,
  actualCredits: number,
  status: 'settled' | 'refunded' | 'partial',
  meta: Record<string, any> = {}
): Promise<{ ok: boolean; error?: string }> {
  if (!admin || typeof admin.rpc !== 'function') return { ok: true };
  const args = {
    p_user_id: userId,
    p_request_id: requestId,
    p_actual_amount: Math.max(0, Math.floor(actualCredits)),
    p_status: status,
    p_metadata: meta,
  };
  let { error } = await admin.rpc('settle_ai_credits', args);
  if (error) {
    // One idempotent retry on transient DB/network errors so holds don't stay stuck 'reserved'.
    const retry = await admin.rpc('settle_ai_credits', args);
    error = retry?.error;
  }
  if (error) {
    console.error('[AI Credits] settle_ai_credits failed:', error?.message || error);
    return { ok: false, error: String(error?.message || error) };
  }
  return { ok: true };
}

export async function redeemCreditVoucher(
  admin: any,
  userId: string,
  code: string
): Promise<{ ok: true; credits: number; balance: number; errorCode?: string; error?: string } | { ok: false; errorCode: string; error: string }> {
  if (!admin || typeof admin.rpc !== 'function') {
    return { ok: false, errorCode: 'LEDGER_UNAVAILABLE', error: 'خدمة شحن القسائم غير متاحة حالياً.' };
  }
  const { data, error } = await admin.rpc('redeem_ai_credit_voucher', {
    p_user_id: userId,
    p_code: code,
  });
  if (error || !data?.ok) {
    return {
      ok: false,
      errorCode: String(data?.error_code || 'INVALID_VOUCHER'),
      error: String(data?.error || 'تعذر تفعيل قسيمة الذكاء الاصطناعي.'),
    };
  }
  return {
    ok: true,
    credits: Number(data.credits ?? 0),
    balance: Number(data.balance ?? 0),
  };
}

/**
 * Deterministic in-memory credit ledger backing RPC calls in unit/integration tests.
 */
export function createInMemoryCreditStore(
  initialBalances: Record<string, number> = {},
  initialVouchers: Record<string, number> = {}
) {
  const balances = new Map<string, number>(Object.entries(initialBalances));
  const dailySpent = new Map<string, number>();
  const holds = new Map<string, { id: string; userId: string; reserved: number; settled: number; status: string }>();
  const vouchers = new Map<string, { credits: number; redeemed: boolean }>(
    Object.entries(initialVouchers).map(([k, v]) => [k.trim().toUpperCase(), { credits: v, redeemed: false }])
  );

  const adminMock = {
    from: (table: string) => ({
      select: () => ({
        eq: (_col: string, userId: string) => ({
          maybeSingle: async () => {
            if (table === 'ai_credit_balances') {
              return {
                data: { balance: balances.get(userId) ?? 0, daily_spent: dailySpent.get(userId) ?? 0 },
                error: null,
              };
            }
            return { data: null, error: null };
          },
        }),
      }),
    }),
    rpc: async (fn: string, args: Record<string, any>) => {
      if (fn === 'reserve_ai_credits') {
        const { p_user_id: uid, p_request_id: reqId, p_amount: amt, p_metadata: meta } = args;
        const existing = holds.get(reqId);
        if (existing) {
          if (existing.status === 'reserved') {
            return { data: { ok: true, hold_id: existing.id, idempotent: true, balance: balances.get(uid) ?? 0 }, error: null };
          }
          return { data: { ok: false, error_code: 'DUPLICATE_REQUEST_COMPLETED', error: 'تمت معالجة الطلب مسبقاً.' }, error: null };
        }
        const bal = balances.get(uid) ?? 0;
        const spent = dailySpent.get(uid) ?? 0;
        const cap = meta?.daily_cap ? Number(meta.daily_cap) : null;
        if (cap !== null && spent + amt > cap) {
          return { data: { ok: false, error_code: 'DAILY_CAP_EXCEEDED', balance: bal, error: 'تم تجاوز الحد اليومي.' }, error: null };
        }
        if (bal < amt) {
          return { data: { ok: false, error_code: 'INSUFFICIENT_CREDITS', balance: bal, error: 'رصيد نقاط الذكاء الاصطناعي غير كافٍ.' }, error: null };
        }
        balances.set(uid, bal - amt);
        dailySpent.set(uid, spent + amt);
        const holdId = `hold-${holds.size + 1}`;
        holds.set(reqId, { id: holdId, userId: uid, reserved: amt, settled: 0, status: 'reserved' });
        return { data: { ok: true, hold_id: holdId, idempotent: false, balance: bal - amt }, error: null };
      }

      if (fn === 'settle_ai_credits') {
        const { p_user_id: uid, p_request_id: reqId, p_actual_amount: actualRaw, p_status: status } = args;
        const hold = holds.get(reqId);
        if (!hold || hold.userId !== uid) {
          return { data: { ok: false, error_code: 'HOLD_NOT_FOUND' }, error: null };
        }
        if (hold.status !== 'reserved') {
          return { data: { ok: true, idempotent: true, settled_amount: hold.settled, balance: balances.get(uid) ?? 0 }, error: null };
        }
        const actual = status === 'refunded' ? 0 : Math.max(0, Math.min(actualRaw, hold.reserved));
        const refund = Math.max(0, hold.reserved - actual);
        hold.status = status;
        hold.settled = actual;
        balances.set(uid, (balances.get(uid) ?? 0) + refund);
        dailySpent.set(uid, Math.max(0, (dailySpent.get(uid) ?? 0) - refund));
        return { data: { ok: true, idempotent: false, settled_amount: actual, refunded_amount: refund, balance: balances.get(uid) }, error: null };
      }

      if (fn === 'redeem_ai_credit_voucher') {
        const uid = args.p_user_id;
        const code = String(args.p_code || '').trim().toUpperCase();
        const v = vouchers.get(code);
        if (!v) return { data: { ok: false, error_code: 'INVALID_VOUCHER', error: 'رمز غير صحيح' }, error: null };
        if (v.redeemed) return { data: { ok: false, error_code: 'VOUCHER_ALREADY_REDEEMED', error: 'تم الاستخدام مسبقاً' }, error: null };
        v.redeemed = true;
        const nextBal = (balances.get(uid) ?? 0) + v.credits;
        balances.set(uid, nextBal);
        return { data: { ok: true, credits: v.credits, balance: nextBal }, error: null };
      }

      if (fn === 'ensure_starter_ai_credits') {
        const uid = args.p_user_id;
        const grant = Math.max(0, Number(args.p_amount ?? 20));
        if (!balances.has(uid)) {
          balances.set(uid, grant);
          return { data: { ok: true, granted: true, credits: grant, balance: grant, daily_spent: 0 }, error: null };
        }
        return { data: { ok: true, granted: false, credits: 0, balance: balances.get(uid) ?? 0, daily_spent: dailySpent.get(uid) ?? 0 }, error: null };
      }

      if (fn === 'preview_ai_credit_voucher') {
        const code = String(args.p_code || '').trim().toUpperCase();
        const v = vouchers.get(code);
        if (!v) return { data: { found: false }, error: null };
        return { data: { found: true, code, credits: v.credits, is_redeemed: v.redeemed }, error: null };
      }

      return { data: null, error: new Error(`Unknown RPC ${fn}`) };
    },
  };

  return {
    adminMock,
    getBalance: (userId: string) => balances.get(userId) ?? 0,
    getHold: (requestId: string) => holds.get(requestId),
  };
}
