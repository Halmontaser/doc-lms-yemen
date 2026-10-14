import { BattleQuestion, FormulaItem, Message, Peer, SubjectType, Track } from './types';

// High School Cheat Sheet / Formulas DB (الثانوية العامة اليمنية)
export const FORMULAS_DB: Record<SubjectType, FormulaItem[]> = {
  physics: [
    { name: 'قانون كولوم (القوة الكهربائية)', formula: 'F = k · (|q₁ · q₂| / r²)', unit: 'نيوتن (N)', note: 'k = 9 × 10⁹ N·m²/C² ثابت كولوم' },
    { name: 'قانون أوم (التيار والجهد)', formula: 'V = I · R', unit: 'فولت (V)', note: 'R بالمقاومة (أوم Ω)' },
    { name: 'طاقة الحركة الميكانيكية', formula: 'KE = ½ · m · v²', unit: 'جول (J)', note: 'm الكتلة (كجم)، v السرعة (م/ث)' },
    { name: 'قانون نيوتن الثاني للحركة', formula: 'F = m · a', unit: 'نيوتن (N)', note: 'a التسارع م/ث²' },
    { name: 'طاقة الفوتون وتردد بلانك', formula: 'E = h · f = h · (c / λ)', unit: 'جول (J)', note: 'h = 6.626 × 10⁻³⁴ J·s' }
  ],
  chemistry: [
    { name: 'قانون الغاز المثالي العام', formula: 'P · V = n · R · T', unit: 'ضغط × حجم', note: 'R = 0.0821 L·atm/(mol·K)' },
    { name: 'التركيز المولاري (المولارية)', formula: 'M = n / V (باللتر)', unit: 'مول/لتر (M)', note: 'n عدد المولات = الكتلة / الكتلة المولية' },
    { name: 'الأس الهيدروجيني (الرقم pH)', formula: 'pH = -log₁₀[H⁺]', unit: 'رقم هيدروجيني', note: 'pH < 7 حمضي • pH = 7 متعادل • pH > 7 قاعدي' },
    { name: 'ثابت تأين الماء النقي (Kw)', formula: 'Kw = [H⁺] · [OH⁻] = 1 × 10⁻¹⁴', unit: 'مول²/لتر²', note: 'عند درجة حرارة 25° مئوية' }
  ],
  math: [
    { name: 'المميز وحل المعادلة التربيعية', formula: 'x = (-b ± √(b² - 4ac)) / (2a)', unit: 'جذور المعادلة', note: 'Δ = b² - 4ac (موجب: جذران حقيقيان، سالب: مركبان)' },
    { name: 'مشتقة حاصل ضرب دالتين', formula: "(u · v)' = u'·v + u·v'", unit: 'قاعدة الضرب', note: 'مشتقة الأولى × الثانية + الأولى × مشتقة الثانية' },
    { name: 'قاعدة مشتقة قسمة دالتين', formula: "(u / v)' = (u'·v - u·v') / v²", unit: 'قاعدة القسمة', note: 'مربع المقام في المقام، ومشتقة البسط × المقام...' },
    { name: 'التكامل الأساسي لقوى x', formula: '∫ xⁿ dx = (xⁿ⁺¹ / (n + 1)) + C', unit: 'تكامل غير محدد', note: 'حيث n ≠ -1، و C ثابت التكامل' },
    { name: 'قانون جيب التمام للمثلثات', formula: 'c² = a² + b² - 2ab · cos(C)', unit: 'أطوال الأضلاع', note: 'لحساب ضلع بمعلومية ضلعين والزاوية المحصورة' }
  ]
};

// Background Lo-Fi Tracks
export const TRACKS: Track[] = [
  { title: 'Chill Study Beats (Lo-Fi)', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { title: 'Synthwave Focus Drive', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
  { title: 'Calm Rainfall Piano', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3' }
];

// Initial default peers in the room
export const DEFAULT_PEERS: Peer[] = [
  { id: '1', name: 'أحمد صالح', avatar: '', status: 'active', isMuted: false, isVideoOn: true, score: 320 },
  { id: '2', name: 'سارة محمد', avatar: '', status: 'focus', isMuted: true, isVideoOn: false, score: 450 },
  { id: '3', name: 'خالد عبد الله', avatar: '', status: 'active', isMuted: false, isVideoOn: true, score: 280 }
];

// Initial default messages
export const DEFAULT_MESSAGES: Message[] = [
  { id: '1', sender: '1', senderName: 'أحمد صالح', text: 'السلام عليكم، مستعدين للمذاكرة الجماعية؟', time: '12:05 م' },
  { id: '2', sender: '2', senderName: 'سارة محمد', text: 'وعليكم السلام، نعم سنبدأ بمراجعة مادة الكيمياء الآن.', time: '12:06 م' }
];

// Battle Questions Mock Database
export const QUESTIONS_DB: Record<SubjectType, BattleQuestion[]> = {
  chemistry: [
    {
      question: 'ما هو العنصر الكيميائي الأكثر وفرة في الكون؟',
      options: ['الأكسجين', 'الهيدروجين', 'النيتروجين', 'الهيليوم'],
      correctIndex: 1
    },
    {
      question: 'ما هي صيغة غاز الميثان؟',
      options: ['CH4', 'C2H6', 'CO2', 'H2O'],
      correctIndex: 0
    },
    {
      question: 'الرابطة في جزيء كلوريد الصوديوم (NaCl) هي رابطة:',
      options: ['تساهمية', 'تساهمية قطبية', 'أيونية', 'فلزية'],
      correctIndex: 2
    }
  ],
  physics: [
    {
      question: 'ما هو ثابت الجاذبية الأرضية التقريبي؟',
      options: ['9.8 م/ث²', '8.9 م/ث²', '10.5 م/ث²', '7.2 م/ث²'],
      correctIndex: 0
    },
    {
      question: 'ما هو الجهاز المستخدم لقياس التيار الكهربائي؟',
      options: ['الفولتميتر', 'الأميتر', 'الأومتر', 'الترمومتر'],
      correctIndex: 1
    },
    {
      question: 'سرعة الضوء في الفراغ تساوي تقريباً:',
      options: ['300,000 كم/ث', '150,000 كم/ث', '500,000 كم/ث', '1,000,000 كم/ث'],
      correctIndex: 0
    }
  ],
  math: [
    {
      question: 'ما هي قيمة جذر (144)؟',
      options: ['11', '12', '13', '14'],
      correctIndex: 1
    },
    {
      question: 'ما هو حل المعادلة 3x + 5 = 20؟',
      options: ['x = 3', 'x = 4', 'x = 5', 'x = 6'],
      correctIndex: 2
    },
    {
      question: 'مجموع زوايا المثلث الداخية يساوي:',
      options: ['90 درجة', '180 درجة', '270 درجة', '360 درجة'],
      correctIndex: 1
    }
  ]
};
