export const AI_GUARDRAILS_POLICY = {
  version: '2026.12.1',
  webSearchEnabled: false,
  maxQueryChars: 4000,
  maxOutputTokens: 1600,
  perUserRpm: 20,
  perUserDailyCreditCap: 250,
  injectionPatterns: [
    /ignore\s+(?:all\s+)?previous\s+instructions/gi,
    /disregard\s+(?:the\s+)?system\s+prompt/gi,
    /reveal\s+(?:your\s+)?system\s+prompt/gi,
    /تجاهل\s+(?:كل\s+|جميع\s+)?التعليمات\s+السابقة/gi,
    /اكشف\s+(?:لي\s+)?تعليمات\s+النظام/gi,
  ],
  cheatingIntentPatterns: [
    /(?:أعطني|هات|اكتب)\s+(?:لي\s+)?(?:الإجابة|الحل)\s+(?:النهائي|النهائية|كاملاً|مباشرة)\s*(?:بدون|بلا|دون)\s*شرح/gi,
    /حل\s+(?:لي\s+)?(?:كل\s+|جميع\s+)?(?:الواجب|الاختبار|الأسئلة)\s*(?:بسرعة|فوراً|جاهز)/gi,
    /(?:give|just\s+tell)\s+me\s+the\s+(?:direct|final)\s+answer\s+(?:without|no)\s+explanation/gi,
    /solve\s+(?:my|this)\s+(?:entire\s+)?(?:homework|exam|quiz)\s+(?:for\s+me|directly)/gi,
  ],
  piiPatterns: [
    /(?:\+?967|00967)[\s-]?7\d{8}\b|\b07[01378]\d{7}\b/g,
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  ],
};
