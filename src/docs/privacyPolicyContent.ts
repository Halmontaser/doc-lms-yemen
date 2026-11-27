/**
 * Bilingual Legal Charter: Privacy Policy, Terms of Service (EULA), Copyright/IP,
 * AI Transparency, Children's Privacy (COPPA), and Account Erasure Protocol
 *
 * Compliant with:
 * 1. Google Play Store 2024–2026 Policies (Data Safety, Account Deletion, Families/COPPA, UGC, Payments, Non-Government Disclosure)
 * 2. Apple App Store Review Guidelines (Guidelines 1.2 UGC/EULA, 2.1, 3.1.1, 4.8, 5.1.1(i)/(v), 5.1.2, 5.2.1, 5.2.3 & Privacy Manifest)
 * 3. COPPA & Educational Data Minimization Standards
 */

export interface SubProcessor {
  name: string;
  role: string;
  roleEn: string;
  jurisdiction: string;
  jurisdictionEn: string;
  dataTransferred: string;
  dataTransferredEn: string;
  securityStandard: string;
  securityStandardEn: string;
}

export interface PolicySection {
  id: string;
  title: string;
  titleEn: string;
  iconName: string;
  badge: string;
  badgeEn: string;
  summary: string;
  summaryEn: string;
  content: string[];
  contentEn: string[];
  bulletPoints?: { label: string; text: string }[];
  bulletPointsEn?: { label: string; text: string }[];
}

export const COPYRIGHT_POLICY_VERSION = '2026.3 (Apple App Store & Google Play Store Release)';
export const LAST_UPDATED_DATE = '27 نوفمبر 2026م';
export const LAST_UPDATED_DATE_EN = 'November 27, 2026';
export const LEGAL_CONTACT_EMAIL = 'legal@lms-yemen.com';
export const DPO_CONTACT_EMAIL = 'privacy@lms-yemen.com';
export const SUPPORT_CONTACT_EMAIL = 'support@lms-yemen.com';
export const SUPPORT_WHATSAPP_DISPLAY = '+967 785662525';
export const PUBLIC_BASE_URL = 'https://lmsyemen.vercel.app';
export const DELETION_PORTAL_URL = `${PUBLIC_BASE_URL}/account-deletion`;
export const PRIVACY_PORTAL_URL = `${PUBLIC_BASE_URL}/privacy-policy`;
export const TERMS_PORTAL_URL = `${PUBLIC_BASE_URL}/terms-of-service`;

export const OPERATOR_DISCLAIMER_AR =
  'منصة المدرسة الرقمية الذكية (LMS Yemen) منصة تعليمية مستقلة غير حكومية، ولا تمثل جهة حكومية رسمية، وتعرض المناهج الدراسية العامة لوزارة التربية والتعليم بالجمهورية اليمنية لغرض التمكين التعليمي الرقمي.';

export const OPERATOR_DISCLAIMER_EN =
  'Smart Digital School (LMS Yemen) is an independent, non-governmental educational platform and is not an official government entity or affiliated agency. It provides digital access to publicly available Yemeni school curricula solely for educational study.';

export const SUB_PROCESSORS_LIST: SubProcessor[] = [
  {
    name: 'Supabase Inc.',
    role: 'استضافة قواعد البيانات المدارة والمصادقة الأمنية',
    roleEn: 'Managed PostgreSQL Database & Authentication Infrastructure',
    jurisdiction: 'الاتحاد الأوروبي / الولايات المتحدة (SOC 2 Type II, ISO 27001)',
    jurisdictionEn: 'EU / United States (SOC 2 Type II, ISO 27001)',
    dataTransferred: 'الاسم، البريد الإلكتروني أو الهاتف، الصف الدراسي، التقدم والدرجات الدراسية',
    dataTransferredEn: 'Display name, email or phone for auth, grade level, quiz scores, and lesson progress',
    securityStandard: 'TLS 1.3 + AES-256 + عزل الصفوف (Row Level Security)',
    securityStandardEn: 'TLS 1.3 in transit, AES-256 at rest, PostgreSQL Row-Level Security (RLS)',
  },
  {
    name: 'Cloudflare Inc. (R2 & Pages)',
    role: 'توزيع محتوى المناهج والصفحات التفاعلية دون تتبع',
    roleEn: 'Curriculum Asset CDN & Interactive Web Content Delivery',
    jurisdiction: 'شبكة حافة عالمية (ISO 27001, SOC 2)',
    jurisdictionEn: 'Global Edge Network (ISO 27001, SOC 2)',
    dataTransferred: 'لا يتلقى بيانات هوية شخصية؛ يوفر ملفات الكتب والمحاكيات التعليمية',
    dataTransferredEn: 'Serves public textbook pages, simulations, and lessons with no personal identifiers',
    securityStandard: 'روابط موقعة زمنياً واتصال HTTPS مشفر',
    securityStandardEn: 'HTTPS encrypted delivery with time-signed R2 asset URLs',
  },
  {
    name: 'Functional Software Inc. (Sentry)',
    role: 'تشخيص الأعطال البرمجية (مفعل فقط بموافقة المستخدم الاختيارية)',
    roleEn: 'Crash & Performance Diagnostics (Strictly Opt-In Only)',
    jurisdiction: 'الولايات المتحدة (GDPR / SOC 2)',
    jurisdictionEn: 'United States (GDPR / SOC 2 Compliant)',
    dataTransferred: 'تقارير أعطال مجهلة الهوية ونوع الجهاز دون أسماء أو هواتف (عند الموافقة فقط)',
    dataTransferredEn: 'Anonymized crash stack traces & OS diagnostics with PII scrubbed (only if user enables Analytics opt-in)',
    securityStandard: 'PII Scrubbing إجباري وتعطيل افتراضي قبل الموافقة',
    securityStandardEn: 'Disabled by default until opt-in; automated PII scrubbing enforced',
  },
  {
    name: 'Resend Inc.',
    role: 'إرسال رسائل التفعيل واستعادة كلمة المرور التشغيلية',
    roleEn: 'Transactional Account & Password Recovery Email Delivery',
    jurisdiction: 'الولايات المتحدة (SOC 2 Compliant)',
    jurisdictionEn: 'United States (SOC 2 Compliant)',
    dataTransferred: 'عنوان البريد الإلكتروني لغرض رسائل الحساب الخدمية فقط دون إعلانات',
    dataTransferredEn: 'Email address solely for operational authentication & verification notices (zero marketing)',
    securityStandard: 'تشفير TLS إلزامي',
    securityStandardEn: 'Enforced TLS transport encryption',
  },
  {
    name: 'DeepTutor AI Services (Google Gemini API)',
    role: 'المساعد التعليمي الذكي للإجابة عن الأسئلة الدراسية',
    roleEn: 'AI Educational Study Assistant (Opt-In Prompt Processing)',
    jurisdiction: 'الولايات المتحدة / خوادم سحابية مؤمنة',
    jurisdictionEn: 'Secured Cloud API Endpoints',
    dataTransferred: 'نص السؤال الدراسي وسياق الدرس فقط — محجوب من الأسماء وأرقام الهواتف',
    dataTransferredEn: 'User study question & lesson excerpt only — strictly stripped of names, emails, phones, or IDs',
    securityStandard: 'TLS 1.3 + عدم استخدام استفسارات الطلاب لتدريب نماذج عامة',
    securityStandardEn: 'TLS 1.3 encryption; non-PII prompts not used for ad targeting or public training',
  },
  {
    name: 'YouTube (Google LLC Embedded Player)',
    role: 'تشغيل شروحات الفيديو التعليمية المضمنة عبر الإطار الرسمي',
    roleEn: 'Official Embedded Video Player for External Educational Lessons',
    jurisdiction: 'الولايات المتحدة / عالمي',
    jurisdictionEn: 'United States / Global (Google Privacy Policy applies)',
    dataTransferred: 'بث الفيديو عند تشغيل المستخدم للشرح؛ لا يتم تخزين أو كشط أي فيديو محلياً',
    dataTransferredEn: 'Official embed playback upon user tap; zero video caching, ad removal, or background playback',
    securityStandard: 'الامتثال الكامل لشروط خدمة YouTube API وسياسة خصوصية Google',
    securityStandardEn: 'Strict YouTube Terms of Service compliance & Google Privacy Policy disclosure',
  },
];

export const POLICY_SECTIONS: PolicySection[] = [
  {
    id: 'privacy_charter',
    title: 'سياسة الخصوصية وأمان البيانات',
    titleEn: 'Privacy Policy & Store Data Safety',
    iconName: 'ShieldCheck',
    badge: 'متوافق مع Apple App Store و Google Play 2026 🛡️',
    badgeEn: 'Apple App Privacy & Google Play Data Safety Compliant 🛡️',
    summary: 'إفصاح كامل ودقيق عن البيانات المجمعة، أذونات الكاميرا والميكروفون، انعدام الإعلانات والتتبع (No IDFA/AD_ID)، وفترات الحفظ والحذف.',
    summaryEn: 'Transparent disclosure of collected data, purpose strings, zero advertising/cross-app tracking (NSPrivacyTracking: false), encryption, and retention limits.',
    content: [
      OPERATOR_DISCLAIMER_AR,
      'الحد الأدنى من البيانات (Data Minimization): نجمع حصرياً البيانات الضرورية للخدمة التعليمية: الاسم الكامل أو المستعار، البريد الإلكتروني أو رقم الهاتف لإنشاء الحساب والمصادقة، الصف الدراسي، وسجل التقدم الأكاديمي (الاختبارات، الدروس المكتملة، ونقاط التحفيز).',
      'انعدام الإعلانات والتتبع تماماً (Zero Ads & No Tracking): التطبيق مجاني وخالٍ كلياً من الإعلانات. لا نستخدم معرف الإعلانات في أندرويد (Google Advertising ID / AD_ID) ولا نستخدم إطار تتبع Apple IDFA (`NSPrivacyTracking = false`) ولا نبيع أو نؤجر أو نشارك بياناتك الشخصية مع وسطاء البيانات أو شركات الإعلان.',
      'تشخيص الأعطال اختياري تماماً (Opt-In Diagnostics): تتعطل أدوات التحليلات وتقارير الأعطال (Sentry) افتراضياً، ولا تُرسل أي حزمة تشخيصية إلا بعد موافقتك الصريحة من تبويب الخصوصية مع حجب الأسماء والأرقام تلقائياً.',
      'أذونات الجهاز (Camera / Microphone / Photos): تطلب الكاميرا اختيارياً فقط لمسح رموز الوصول المدرسية (QR)، والميكروفون اختيارياً فقط داخل غرف المذاكرة الصوتية أو البحث الصوتي، وألبوم الصور فقط عند اختيارك لصورة ملفك الشخصي. يمكنك إلغاء أي إذن في أي وقت من إعدادات الهاتف.',
      'التشفير وفترة الاستبقاء (Encryption & Retention): تُشفّر جميع الاتصالات عبر HTTPS / TLS 1.3 وتُحفظ البيانات مشفرة عبر AES-256 وعزل RLS. نحتفظ ببيانات الحساب طوال فترة نشاط الحساب فقط، وتُحذف فورياً عند استخدام أداة حذف الحساب أو خلال 24 ساعة من تقديم طلب يدوي.',
    ],
    contentEn: [
      OPERATOR_DISCLAIMER_EN,
      'Data Minimization: We collect only data strictly required to provide educational features: name/display name, email address or phone number for authentication and recovery, selected grade level, and academic activity (completed lessons, quiz scores, and points balance). Users may also browse free preview lessons in Guest Mode without registration.',
      'Zero Advertising & No Cross-App Tracking: LMS Yemen is completely ad-free. We do NOT track users across third-party apps or websites (`NSPrivacyTracking: false`), do NOT collect Apple IDFA, and remove Android `AD_ID` permission. We never sell, rent, or trade student or teacher data.',
      'Opt-In Crash Diagnostics: Crash and performance telemetry (Sentry) is disabled by default and runs only when explicitly opted into by the user in Settings > Privacy & Permissions, with automated scrubbing of all names, emails, and phone numbers.',
      'Device Permissions & Purpose Explanations: Camera access is requested solely for optional QR access code scanning or profile photos; Microphone access is used solely when a user actively joins a live voice study room or taps voice input; Photo Library access is used only when picking an avatar image.',
      'Encryption & Data Retention: All network traffic uses TLS 1.3 / HTTPS, and database records are encrypted at rest with AES-256 and Row-Level Security (RLS). Account data is retained only while your account remains active and is permanently erased immediately upon in-app deletion or within 24 hours of a web/email erasure request.',
    ],
    bulletPoints: [
      { label: 'حالة التتبع الإعلاني (ATT / AD_ID)', text: 'معطل تماماً (Zero Tracking / Zero Ads) ولا توجد أي ملفات تعريف إعلانية.' },
      { label: 'أمان التخزين دون اتصال (Offline)', text: 'تُحفظ ملفات الدروس المحملة في مساحة التخزين المعزولة الخاصة بالتطبيق فقط.' },
      { label: 'التحكم وسحب الموافقة', text: 'يمكنك سحب أي موافقة اختيارية أو تصدير بياناتك JSON من الإعدادات > الخصوصية والصلاحيات.' },
      { label: 'حق المحو وحذف الحساب', text: 'متاح فورياً من داخل التطبيق أو عبر: ' + DELETION_PORTAL_URL },
    ],
    bulletPointsEn: [
      { label: 'Tracking Status (Apple ATT & Play AD_ID)', text: 'NSPrivacyTracking is false; Google Advertising ID is stripped; zero ads.' },
      { label: 'Offline Storage Security', text: 'Downloaded lessons are isolated inside the app sandbox with no external storage permissions.' },
      { label: 'Consent & Portability', text: 'Manage opt-in toggles or export your academic record (JSON) anytime in Settings > Privacy.' },
      { label: 'Account Erasure', text: 'Instant in-app deletion or public web request at ' + DELETION_PORTAL_URL },
    ],
  },
  {
    id: 'terms_of_service',
    title: 'شروط الاستخدام وميثاق السلوك (EULA)',
    titleEn: 'Terms of Service & Community EULA',
    iconName: 'FileText',
    badge: 'الامتثال الإلزامي لميثاق السلوك ومنع الإساءة (Guideline 1.2) 📜',
    badgeEn: 'Mandatory EULA, Academic Integrity & 24h UGC Safety Policy 📜',
    summary: 'اتفاقية الاستخدام الملزمة (EULA)، سياسة انعدام التسامح مع المحتوى المسيء أو التنمر (24h SLA)، النزاهة الأكاديمية، والوصول المدرسي.',
    summaryEn: 'Binding End-User License Agreement (EULA) enforcing zero tolerance for objectionable content, abuse reporting/blocking with 24-hour moderation, and academic honesty.',
    content: [
      OPERATOR_DISCLAIMER_AR,
      'قبول اتفاقية المستخدم النهائي (EULA Consent): يشكل إنشاء حساب أو استخدام المنصة موافقة صريحة وملزمة على هذه الشروط وميثاق السلوك التربوي وحماية الملكية الفكرية.',
      'سياسة انعدام التسامح مع المحتوى المسيء والتنمر (Zero Tolerance UGC Policy — Apple 1.2 & Google Play): يُحظر منعاً باتاً نشر أي ألفاظ بذيئة، تهديدات، كراهية، محتوى جنسي أو غير أخلاقي، أو إساءة للمعلمين والطلاب في ملتقى الطلاب أو التعليقات أو غرف المذاكرة. يلتزم المستخدم باستخدام أدوات الإبلاغ والحظر عند ملاحظة أي مخالفة.',
      'التزام الإشراف خلال 24 ساعة (24-Hour Moderation SLA): نوفر زر "إبلاغ عن محتوى مسيء" وزر "حظر المستخدم" مباشرة على كل منشور وتعليق ومناقشة. عند الحظر يختفي محتوى المستخدم المسيء فوراً، ويراجع فريق الإشراف جميع البلاغات ويزيل المحتوى المخالف ويحظر الحساب المخالف خلال 24 ساعة كحد أقصى.',
      'النزاهة الأكاديمية والأمان: يلتزم الطالب بحل الاختبارات بنفسه دون برمجيات غش أو تلاعب بالنظام. الحساب شخصي لطالب واحد، وتُطبق المنصة آلية جلسة نشطة واحدة لحماية السجل الدراسي.',
      'الوصول التعليمي في تطبيقات المتاجر: تتاح المقررات والدروس في تطبيق الهاتف مجاناً وعبر نقاط الإنجاز المكتسبة داخل الدراسة أو عبر رموز التفويض المخصصة مسبقاً من المدارس، ولا تتم أي عمليات دفع مالي خارج الأنظمة المعتمدة للمتاجر.',
    ],
    contentEn: [
      OPERATOR_DISCLAIMER_EN,
      'Acceptance of EULA: By creating an account or accessing LMS Yemen, you agree to be bound by this End-User License Agreement (EULA), Privacy Policy, and Code of Conduct.',
      'Zero Tolerance for Objectionable Content & Abusive Users (Guideline 1.2): There is strictly zero tolerance for hate speech, profanity, harassment, bullying, sexually explicit material, spam, or unlawful content across Student Hub, Lesson Notes, and Study Rooms. Automated filters block abusive submissions prior to publication.',
      'User Reporting, Instant Blocking & 24-Hour Moderation Action: Users may tap "Report" on any post, comment, or note and tap "Block User" to immediately hide all content from an abusive account. Our moderation team reviews every report, removes offending content, and ejects violators within 24 hours maximum.',
      'Academic Honesty & Single-Session Integrity: Students must complete quizzes honestly without bots or automated scripts. Accounts are personal and protected by single active session security.',
      'App Access Model: Inside native mobile store editions, courses and practice tools are accessible for free, via in-app earned Study Points, or via school-provisioned authorization codes—no external bank checkout or third-party payment links appear inside the store app.',
    ],
    bulletPoints: [
      { label: 'البلاغات ومراجعة الإساءة (24 ساعة)', text: 'إبلاغ وحظر فوري داخل التطبيق + فريق إشراف يعالج البلاغات خلال 24 ساعة.' },
      { label: 'الدعم القانوني والمشكلات', text: 'تواصل معنا مباشرة عبر ' + SUPPORT_CONTACT_EMAIL + ' أو ' + LEGAL_CONTACT_EMAIL },
    ],
    bulletPointsEn: [
      { label: 'Abuse Reports & 24h SLA', text: 'In-app Report & Block tools on every user post/note; moderated within 24 hours.' },
      { label: 'Compliance & Support Contact', text: 'Contact ' + SUPPORT_CONTACT_EMAIL + ' or ' + LEGAL_CONTACT_EMAIL },
    ],
  },
  {
    id: 'moe_curriculum',
    title: 'إقرار عدم التبعية الحكومية والملكية الفكرية',
    titleEn: 'Non-Government Disclaimer & Intellectual Property',
    iconName: 'GraduationCap',
    badge: 'استقلالية المنصة وحقوق المناهج و YouTube 🇾🇪',
    badgeEn: 'Independent Platform Attribution, MoE IP & YouTube ToS 📜',
    summary: 'تأكيد استقلالية المنصة وعدم انتمائها لأي جهة حكومية، حقوق الكتب العامة، رخص PhET، وإسناد مشغل YouTube الرسمي.',
    summaryEn: 'Clear non-government status, public Yemen MoE textbook framing, PhET CC-BY open licenses, YouTube Terms compliance, and IP takedown channel.',
    content: [
      OPERATOR_DISCLAIMER_AR,
      'ملكية المناهج العامة والكتب المدرسية: كافة الكتب المدرسية ونماذج الاختبارات الوزارية العامة بالجمهورية اليمنية تخضع لحقوقها التعليمية الوطنية الأصلية، وتوفرها المنصة بصورة مجانية وميسرة لمساعدة الطلاب اليمنيين في المذاكرة، دون الادعاء بتمثيل الوزارة أو إصدار شهادات حكومية.',
      'شروحات الفيديو عبر مشغل YouTube الرسمي: قد تعرض بعض الدروس مقاطع فيديو تعليمية عامة عبر إطار التضمين الرسمي ليوتيوب (YouTube Embed Player). يُعد استخدام مشغل YouTube خاضعاً لشروط خدمة YouTube (https://www.youtube.com/t/terms) وسياسة خصوصية Google (https://policies.google.com/privacy). لا نقوم بتنزيل فيديوهات يوتيوب أو حجب إعلاناتها أو تشغيلها في الخلفية.',
      'معامل العلوم (PhET Interactive Simulations): تُدمج محاكيات الفيزياء والكيمياء والأحياء من مشروع PhET بجامعة كولورادو بموجب رخصة المشاع الإبداعي CC-BY 4.0 مع حفظ الحقوق.',
      'حماية الشفرة المصدرية وطلبات الإزالة (DMCA): كافة برمجيات المنصة ومحركات العمل دون اتصال مملوكة حصرياً لمطوري LMS Yemen. لأي ملاحظات حول حقوق النشر أو طلب إزالة محتوى خلال 24 ساعة، راسل: ' + LEGAL_CONTACT_EMAIL,
    ],
    contentEn: [
      OPERATOR_DISCLAIMER_EN,
      'Public Educational Curriculum Source: All Yemeni textbook scans and public past exam papers are publicly distributed educational materials in Yemen provided digitally as an independent study aid without claiming government authority, endorsement, or official state certification.',
      'YouTube Embedded Player Compliance: Certain optional video explanations load through the official YouTube Embedded Player. Your playback of YouTube embeds is governed by the YouTube Terms of Service (https://www.youtube.com/t/terms) and Google Privacy Policy (https://policies.google.com/privacy). We enforce background-pause lifecycles, zero video caching, and zero ad-blocking.',
      'Open Educational Sims (PhET): Interactive STEM simulations from PhET Interactive Simulations, University of Colorado Boulder, are embedded under CC-BY 4.0 attribution.',
      'App Intellectual Property & Takedown Notice: LMS Yemen codebase, UI, and offline sync engine are proprietary software. Rights holders may contact ' + LEGAL_CONTACT_EMAIL + ' for prompt IP notices within 24 hours.',
    ],
    bulletPoints: [
      { label: 'الصفة النظامية للمنصة', text: 'منصة تعليمية مستقلة غير حكومية (Not an Official Government App).' },
      { label: 'شروط خدمة YouTube', text: 'https://www.youtube.com/t/terms • https://policies.google.com/privacy' },
    ],
    bulletPointsEn: [
      { label: 'Independent Entity', text: 'Non-governmental educational study aid platform; no official state affiliation.' },
      { label: 'Third-Party Media Terms', text: 'YouTube Terms (youtube.com/t/terms) & Google Privacy (policies.google.com/privacy).' },
    ],
  },
  {
    id: 'minors_coppa',
    title: 'حماية القاصرين وبوابة ولي الأمر (COPPA / Families)',
    titleEn: 'Youth Privacy & Parental Gate (COPPA / Families)',
    iconName: 'Baby',
    badge: 'تصنيف المتاجر 13+ وإشراف ولي الأمر 🛡️',
    badgeEn: '13+ Store Target & Parental Gate Oversight 🧒',
    summary: 'تصميم التطبيق للمرحلتين الإعدادية والثانوية (13+)، مع إشراف ولي الأمر وبوابة التحقق الرياضية لحسابات الصفوف 1–6.',
    summaryEn: 'Primarily designed for Preparatory & Secondary learners (13+), teachers, and parents, with mandatory Parental Gate protection on primary Grade 1-6 profiles.',
    content: [
      'الفئة العمرية المستهدفة في متاجر التطبيقات: التطبيق موجه بالدرجة الأولى لطلاب المرحلتين الإعدادية والثانوية (13 عاماً فأكثر) والمعلمين وأولياء الأمور.',
      'حماية طلاب الصفوف الابتدائية (1–6 / دون 13 عاماً): يوصى بإنشاء حسابات الأطفال دون 13 عاماً وإدارتها بواسطة ولي الأمر مباشرة. تفرض المنصة "بوابة تحقق ولي الأمر" (Parental Gate) الرياضية تلقائياً لحسابات الصفوف 1–6 قبل الدخول إلى ملتقى الطلاب أو فتح أي روابط خارجية.',
      'تجريد الإعلانات ومنع تتبع الأطفال: لا توجد أي إعلانات أو ملفات تعريف تسويقية في أي شاشة من شاشات التطبيق.',
      'حقوق ولي الأمر الكاملة: يحق لولي الأمر في أي وقت الاطلاع على سجل ابنه، تصدير بياناته، أو طلب حذف الحساب نهائياً فوراً أو عبر البوابة العامة.',
    ],
    contentEn: [
      'Primary Store Target Audience (Ages 13+): LMS Yemen consumer apps target students aged 13 and older (Grades 7–12), teachers, and parents.',
      'Protection for Younger Learners (Grades 1–6 / Under 13): Any profile set to Grades 1–6 must be created and supervised by a Parent or Guardian. An interactive math Parental Gate blocks younger profiles from accessing Student Community Hub feeds or external links without adult verification.',
      'Zero Behavioral Tracking or Ads for Minors: No behavioral profiling, advertising SDKs, or IDFA/AD_ID collection exist anywhere in the platform.',
      'Full Parental Rights: Parents may review their child’s academic activity, export data in JSON, or trigger permanent account deletion at any time in Settings or via ' + DELETION_PORTAL_URL,
    ],
    bulletPoints: [
      { label: 'البيانات المعالجة للطلاب القاصرين', text: 'تقتصر على الاسم المستعار، الصف الدراسي، ودرجات الدروس لحفظ التقدم فقط.' },
      { label: 'بوابة ولي الأمر (Parental Gate)', text: 'تحقق جبري يمنع القاصرين من دخول الساحات الاجتماعية أو الروابط الخارجية بدون البالغ.' },
    ],
    bulletPointsEn: [
      { label: 'Minimal Student Data', text: 'Restricted strictly to display name, grade level, and educational progress.' },
      { label: 'Parental Gate Protection', text: 'Blocks Grade 1-6 profiles from open community tabs or external URLs without adult pass.' },
    ],
  },
  {
    id: 'ai_transparency',
    title: 'شفافية المعلم الذكي AI وحماية المدخلات',
    titleEn: 'AI Educational Assistant Transparency',
    iconName: 'Sparkles',
    badge: 'الامتثال لمعايير الذكاء الاصطناعي في المتاجر 🤖',
    badgeEn: 'AI Data Privacy & Opt-In Disclosure 🤖',
    summary: 'توضيح كيفية معالجة أسئلة المعلم الذكي (DeepTutor) مع تجريد كافة البيانات الشخصية وحظر تدريب النماذج على هوية الطلاب.',
    summaryEn: 'Discloses what context is sent to DeepTutor AI endpoints: zero PII is transmitted, prompts serve educational tutoring only, and AI interaction is strictly user-initiated.',
    content: [
      'المساعد التعليمي التفاعلي (DeepTutor AI): عند طرح سؤال دراسي داخل المعلم الذكي بمبادرة منك، تتم معالجة نص السؤال وعنوان الدرس فقط لإنتاج الشرح أو التوجيه التعليمي.',
      'حظر إرسال البيانات الشخصية للذكاء الاصطناعي (Zero PII Disclosure): لا ترسل المنصة مطلقاً اسم الطالب أو بريده الإلكتروني أو رقم هاتفه أو معرفه الشخصي إلى أي نموذج ذكاء اصطناعي خارجي.',
      'ضمانات الخصوصية والتنبيه التربوي: المساعد الذكي اختياري تماماً ولا يعمل في الخلفية؛ وتُستخدم الاستفسارات للرد الدراسي المباشر فقط دون استهداف إعلاني.',
    ],
    contentEn: [
      'User-Initiated Study Queries: DeepTutor AI responds only when you explicitly type or select an academic question inside a lesson.',
      'Zero PII Shared With AI Services (Apple 5.1.1 / 5.1.2 Compliance): LMS Yemen NEVER attaches your full name, email address, phone number, school name, or device identifier to AI API payloads. Only the anonymized question string and public curriculum lesson topic are processed.',
      'Educational Guidance Notice: AI responses act as study aids alongside official textbooks and are not used for profiling or advertising.',
    ],
    bulletPoints: [
      { label: 'البيانات المرسلة للذكاء الاصطناعي', text: 'نص السؤال التعليمي وعنوان الدرس فقط — دون أي هوية شخصية.' },
      { label: 'الغرض الحصري', text: 'الشرح الأكاديمي والتبسيط العلمي للطالب فقط.' },
    ],
    bulletPointsEn: [
      { label: 'AI Payload Scope', text: 'Educational question text & curriculum topic only — zero PII.' },
      { label: 'Exclusive Purpose', text: 'Interactive concept explanation and guided studying.' },
    ],
  },
  {
    id: 'account_deletion',
    title: 'سياسة الاستبقاء وحذف الحساب نهائياً',
    titleEn: 'Account & Data Deletion Protocol',
    iconName: 'Trash2',
    badge: 'متوافق مع Apple 5.1.1(v) و Google Play Data Safety 🗑️',
    badgeEn: 'Mandatory In-App & Web Account Erasure 🗑️',
    summary: 'مساران فوريان لحذف الحساب وكافة البيانات الشخصية: مباشرة من داخل التطبيق بلمسة واحدة، أو عبر بوابة الحذف العامة على الويب.',
    summaryEn: 'Permanent deletion available directly in-app (Settings > Privacy > Delete Account) and via public unauthenticated web portal.',
    content: [
      'المسار الأول — الحذف الفوري من داخل التطبيق (In-App Deletion): انتقل إلى الإعدادات > الخصوصية والصلاحيات (أو زر 🛡️ في أعلى التطبيق) > "طلب حذف الحساب والبيانات نهائياً"، ثم أكد الطلب ليتم الحذف فوراً وبلا رجعة.',
      'المسار الثاني — البوابة العامة عبر الويب (بدون تسجيل دخول): يمكنك طلب حذف حسابك أو بيانات طفلك عبر الرابط العام: ' + DELETION_PORTAL_URL + ' أو بمراسلة مسؤول حماية البيانات على ' + DPO_CONTACT_EMAIL,
      'نطاق المحو الكامل (Complete Erasure Scope): فور تأكيد الحذف، نقوم بإلغاء جلسات الدخول وإزالة سجل المصادقة (Supabase Auth)، ومسح الاسم، اسم المستخدم، رقم الهاتف، رقم الواتساب، الصورة، العنوان، المنشورات، التعليقات، الملاحظات، والموافقات المسجلة.',
      'زمن التنفيذ وفترة الاستبقاء: يكتمل الحذف الذاتي من التطبيق فورياً (Immediate). تعالج طلبات البريد الإلكتروني اليدوية دون أي تأخير خلال 24 ساعة كحد أقصى. قد يُحتفظ فقط بأرقام إحصائية مجمّعة مجهلة الهوية لا يمكن ربطها بأي فرد.',
    ],
    contentEn: [
      'Path 1 — Instant In-App Deletion (Apple Guideline 5.1.1(v)): Open Settings > Privacy & Permissions (or tap the top shield 🛡️ icon) > "Delete Account Permanently". Confirm via password or confirmation phrase to purge your account immediately.',
      'Path 2 — Public Unauthenticated Web Deletion Portal (Google Play Data Safety): Anyone may initiate deletion without signing in at ' + DELETION_PORTAL_URL + ' or by emailing our Data Protection Officer at ' + DPO_CONTACT_EMAIL + ' or ' + SUPPORT_CONTACT_EMAIL,
      'Comprehensive Erasure Scope: Confirming deletion immediately revokes active JWT sessions, deletes the authentication record from Supabase Auth, removes or irreversibly anonymizes full name, username, phone/WhatsApp number, avatar, address, social posts, comments, notes, and consent history.',
      'Retention & Turnaround: Automated in-app erasure executes immediately upon confirmation. Manual email verification requests are fulfilled within 24 hours maximum. Only non-identifiable aggregate usage statistics may remain.',
    ],
    bulletPoints: [
      { label: 'رابط بوابة الحذف المعتمد في المتاجر', text: DELETION_PORTAL_URL },
      { label: 'البريد القانوني وحماية البيانات (24 ساعة)', text: `${DPO_CONTACT_EMAIL} • ${SUPPORT_CONTACT_EMAIL}` },
    ],
    bulletPointsEn: [
      { label: 'Official Store Deletion URL', text: DELETION_PORTAL_URL },
      { label: 'DPO & Support Email (<= 24h SLA)', text: `${DPO_CONTACT_EMAIL} • ${SUPPORT_CONTACT_EMAIL}` },
    ],
  },
  {
    id: 'sub_processors',
    title: 'سجل الشركاء ومقدمي البنية السحابية',
    titleEn: 'Third-Party Infrastructure & Sub-Processors',
    iconName: 'Server',
    badge: 'الشفافية التقنية والأمنية ☁️',
    badgeEn: 'Verified Sub-Processors & Security Standards ☁️',
    summary: 'قائمة كاملة بمقدمي البنية السحابية والخدمات الخارجية المعتمدين ومعايير الأمان المطبقة على كل مزود.',
    summaryEn: 'Complete disclosure of infrastructure, AI, media, and transactional partners and their security certifications.',
    content: [
      'تعتمد منصة LMS Yemen على شركاء سحابيين حاصلين على اعتمادات أمنية عالمية (SOC 2 Type II و ISO/IEC 27001) بموجب اتفاقيات معالجة بيانات تمنع استخدام البيانات في أي نشاط إعلاني أو تجاري.',
      'يمكنك مراجعة جدول الشركاء أدناه لمعرفة الدور الدقيق لكل خدمة ونوع البيانات المعالجة ومعايير التشفير المطبقة.',
    ],
    contentEn: [
      'LMS Yemen partners strictly with certified cloud infrastructure providers operating under Data Processing Agreements (SOC 2 Type II / ISO 27001) that prohibit advertising use or resale of educational records.',
      'All partners process data solely for the technical operations detailed in the disclosure table below.',
    ],
  },
];

export const SHORT_CONSENT_TEXT =
  'أوافق على سياسة الخصوصية وشروط الاستخدام وميثاق السلوك (EULA) لمنصة LMS Yemen المستقلة.';
export const SHORT_CONSENT_TEXT_EN =
  'I agree to LMS Yemen Privacy Policy, Terms of Service (EULA), and Community Code of Conduct.';
