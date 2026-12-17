import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

dotenv.config();
if (!process.env.SUPABASE_SERVICE_ROLE_KEY || (!process.env.SUPABASE_URL && !process.env.VITE_SUPABASE_URL)) {
  const rootEnv = path.resolve(process.cwd(), '..', '..', '.env');
  if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });
}

async function main() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');

  const admin = createClient(url, key);
  const voucherCode = (process.argv.find((a) => a.startsWith('--code='))?.slice(7) || 'DEMO-AI-100').trim().toUpperCase();
  const credits = Number(process.argv.find((a) => a.startsWith('--credits='))?.slice(10) || 100);

  const { error } = await admin
    .from('ai_credit_vouchers')
    .upsert(
      {
        code: voucherCode,
        credits,
        is_redeemed: false,
        redeemed_by: null,
        redeemed_at: null,
      },
      { onConflict: 'code' }
    );

  if (error) throw error;
  console.log(JSON.stringify({ ok: true, code: voucherCode, credits, is_redeemed: false }));
}

main().catch((e) => {
  console.error('[seed-ai-demo-voucher]', e);
  process.exit(1);
});
