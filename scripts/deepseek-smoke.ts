import dotenv from 'dotenv';
dotenv.config();
dotenv.config({ path: '../../.env', override: false });

import { executeChatWithFailover } from '../api/_lib/ai/provider-adapter';

async function main() {
  const startedAt = Date.now();
  const res = await executeChatWithFailover({
    task: 'summarize',
    jsonMode: false,
    messages: [
      { role: 'system', content: 'أنت معلم ذكي. أجب بالعربية الفصحى.' },
      { role: 'user', content: 'اشرح قانون نيوتن الأول في جملتين.' },
    ],
  });
  const latencyMs = Date.now() - startedAt;
  console.log(JSON.stringify({
    provider: res.provider,
    model: res.model,
    fallbackUsed: res.fallbackUsed,
    tokensIn: res.tokensIn,
    tokensOut: res.tokensOut,
    latencyMs,
    textPreview: res.text.slice(0, 300),
  }, null, 2));
  if (res.fallbackUsed) {
    console.log('WARNING: fallback used — set DEEPSEEK_API_KEY in .env to test DeepSeek.');
    process.exit(2);
  }
  if (res.provider !== 'deepseek') {
    console.log('NOTE: routed to ' + res.provider + ' — DeepSeek key missing or failed.');
  }
  if (!res.text || res.text.trim().length < 5) {
    console.log('FAILED: empty/short response.');
    process.exit(1);
  }
  console.log('SMOKE OK');
}

main().catch((e: any) => { console.error('SMOKE FAILED:', e?.message || e); process.exit(1); });