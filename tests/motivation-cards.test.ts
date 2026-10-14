import test from 'node:test';
import assert from 'node:assert/strict';

// Helper function to extract and generate card data (pure logic matching AnimatedMotivationCards)
function generateMotivationCardsData(options: {
  isGuest: boolean;
  fullName?: string | null;
  selectedGrade?: string;
  gemsBalance?: number;
  isGracePeriodActive?: boolean;
}) {
  const { isGuest, fullName, selectedGrade = '10', gemsBalance = 0, isGracePeriodActive = true } = options;
  const displayName = fullName?.trim() || (isGuest ? 'بطل المستقبل' : 'طالب متميز');

  return [
    {
      id: 'learner-identity',
      category: 'المنصة الوطنية للتعليم التفاعلي الذكي 🇾🇪',
      title: isGuest ? `أهلاً بك يا ${displayName} 🌟` : `مرحباً بك مجدداً يا ${displayName} 🌟`,
      description: isGuest
        ? 'طالب زائر • استمتع بالمعاينة المجانية المفتوحة للدرس الأول من كل مقرر دراسي. انضم الآن لتفعيل كامل المحفظة!'
        : `أنت في مسار الصف ${selectedGrade} • واصل رحلة التعلم التفاعلي والوصول إلى القمة الدراسية بثقة.`,
      actionText: isGuest ? 'انضم واحصل على +500 نقطة' : 'لوحة تقدمي الدراسي',
      statLabel: isGuest ? 'هدية التسجيل' : 'رصيد النقاط',
      statValue: isGuest ? '500 نقطة 💎' : `${gemsBalance} نقطة 💎`
    },
    {
      id: 'launch-offer',
      category: 'عرض الإطلاق الترويجي الذهبي 🎁',
      title: 'انطلاقة المدرسة الرقمية الذكية',
      badgeText: 'أول 4 أشهر مجاناً 100%',
      description: 'كافة المناهج المطورة والكتب التفاعلية مفتوحة مجاناً لكافة طلاب اليمن مع حفظ نقاط الإنجاز دائماً في محفظتك!',
      actionText: 'استكشف محفظة النقاط ومزايا الرواد',
      isGraceActive: isGracePeriodActive
    },
    {
      id: 'daily-motivation',
      category: 'حافز اليوم والعزيمة 🚀',
      badgeText: 'طموحك يبني مستقبل اليمن 🇾🇪',
      title: 'كل درس تنجزه يقربك خطوة نحو حلمك',
      actionText: 'تحدي اليوم: أكمل درساً وحقق 100%'
    },
    {
      id: 'ai-and-labs',
      category: 'المعامل التفاعلية والذكاء الاصطناعي 🔬',
      badgeText: 'PhET Simulations & DeepTutor',
      title: 'محاكاة علمية وشرح فوري بالذكاء الاصطناعي'
    },
    {
      id: 'ministerial-exams',
      category: 'الشهادات العامة والأساسية 📚',
      badgeText: 'الصف التاسع والثالث الثانوي',
      title: 'أتمتة بنوك الأسئلة الوزارية الرسمية'
    }
  ];
}

test('Motivation cards: Guest profile receives welcoming CTA and registration gift', () => {
  const cards = generateMotivationCardsData({
    isGuest: true,
    fullName: null,
    selectedGrade: '10'
  });

  assert.strictEqual(cards.length, 5, 'Must generate exactly 5 motivation cards');
  
  const identityCard = cards[0];
  assert.strictEqual(identityCard.category, 'المنصة الوطنية للتعليم التفاعلي الذكي 🇾🇪');
  assert.ok(identityCard.title.includes('بطل المستقبل'));
  assert.strictEqual(identityCard.actionText, 'انضم واحصل على +500 نقطة');
  assert.strictEqual(identityCard.statValue, '500 نقطة 💎');
});

test('Motivation cards: Authenticated student shows name, grade, and real gems balance', () => {
  const cards = generateMotivationCardsData({
    isGuest: false,
    fullName: 'حمزة المنتصر',
    selectedGrade: '12',
    gemsBalance: 850
  });

  const identityCard = cards[0];
  assert.strictEqual(identityCard.category, 'المنصة الوطنية للتعليم التفاعلي الذكي 🇾🇪');
  assert.ok(identityCard.title.includes('حمزة المنتصر'));
  assert.ok(identityCard.description.includes('الصف 12'));
  assert.strictEqual(identityCard.statValue, '850 نقطة 💎');
  assert.strictEqual(identityCard.actionText, 'لوحة تقدمي الدراسي');
});

test('Motivation cards: Promotional launch card highlights 4 months free', () => {
  const cards = generateMotivationCardsData({ isGuest: false });
  const promoCard = cards[1];

  assert.strictEqual(promoCard.id, 'launch-offer');
  assert.strictEqual(promoCard.badgeText, 'أول 4 أشهر مجاناً 100%');
  assert.ok(promoCard.description.includes('مجاناً لكافة طلاب اليمن'));
  assert.strictEqual(promoCard.actionText, 'استكشف محفظة النقاط ومزايا الرواد');
});

test('Motivation cards: Daily inspiration and Yemeni educational empowerment', () => {
  const cards = generateMotivationCardsData({ isGuest: false });
  const motivationCard = cards[2];

  assert.strictEqual(motivationCard.id, 'daily-motivation');
  assert.strictEqual(motivationCard.badgeText, 'طموحك يبني مستقبل اليمن 🇾🇪');
  assert.ok(motivationCard.title.includes('حلمك'));
});

test('Motivation cards: Science labs, AI tutor, and ministerial exams coverage', () => {
  const cards = generateMotivationCardsData({ isGuest: false });
  const labsCard = cards[3];
  const ministerialCard = cards[4];

  assert.strictEqual(labsCard.id, 'ai-and-labs');
  assert.ok(labsCard.category.includes('المعامل التفاعلية'));
  assert.ok(labsCard.badgeText.includes('PhET'));

  assert.strictEqual(ministerialCard.id, 'ministerial-exams');
  assert.ok(ministerialCard.badgeText.includes('الصف التاسع والثالث الثانوي'));
  assert.ok(ministerialCard.title.includes('الأسئلة الوزارية'));
});
