const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SCREENSHOT_SCENES = [
  {
    filename: 'screenshot-1-home-courses.png',
    badge: 'المناهج اليمنية التفاعلية',
    headline: 'كل المواد الدراسية في جيبك',
    subtitle: 'من الصف الأول الأساسي حتى الثالث الثانوي — دروس منظمة بالوحدات مع دعم التصفح دون إنترنت.',
    accent: '#0ea5e9',
    accentSoft: 'rgba(14, 165, 233, 0.16)',
    cards: [
      { tag: 'الثالث الثانوي · علمي', title: 'الفيزياء الحديثة والتيار المتردد', meta: '14 درساً تفاعلياً · متاح بدون نت' },
      { tag: 'الثالث الثانوي · علمي', title: 'الكيمياء العضوية والاتزان الكيميائي', meta: '12 درساً · نماذج وزارية مدمجة' },
      { tag: 'الثالث الثانوي · علمي', title: 'التفاضل والتكامل والهندسة التحليلية', meta: '16 درساً · تدريبات متدرجة' },
      { tag: 'التاسع الأساسي', title: 'العلوم والرياضيات للمرحلة الأساسية', meta: 'بنك أسئلة تفاعلي وبطاقات مراجعة' },
    ],
  },
  {
    filename: 'screenshot-2-interactive-lesson.png',
    badge: 'الفصل الذكي والتعلم البصري',
    headline: 'افهم الدرس خطوة بخطوة',
    subtitle: 'شروحات مرئية، خرائط مفاهيم، ومعادلات علمية واضحة مصممة للقراءة المريحة على الهاتف.',
    accent: '#10b981',
    accentSoft: 'rgba(16, 185, 129, 0.16)',
    cards: [
      { tag: 'الدرس 03', title: 'قانون فاراداي للحث الكهرومغناطيسي', meta: 'ملخص تفاعلي + أسئلة تحقق فوري' },
      { tag: 'الخطوة الأولى', title: 'استنتاج القوة الدافعة الكهربائية المستحثة', meta: 'رسوم توضيحية ثنائية الأبعاد' },
      { tag: 'مراجعة سريعة', title: 'بطاقات الحفظ والاسترجاع الذكي', meta: 'تثبيت القوانين الأساسية في 5 دقائق' },
      { tag: 'العمل بدون نت', title: 'الدرس محفوظ محلياً على جهازك', meta: 'استمر في المذاكرة في أي وقت' },
    ],
  },
  {
    filename: 'screenshot-3-exam-studio.png',
    badge: 'بنك الأسئلة والاختبارات الوزارية',
    headline: 'اختبر نفسك بثقة قبل الامتحان',
    subtitle: 'أسئلة وزارية مصنفة حسب الوحدة والدرس مع تصحيح فوري وشرح مفصل لكل إجابة.',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.16)',
    cards: [
      { tag: 'نموذج وزاري · 20 دقيقة', title: 'اختبار نهاية الوحدة الثانية — الأحياء', meta: '20 سؤال اختيار من متعدد وصح/خطأ' },
      { tag: 'تصحيح فوري', title: 'عرض الحل النموذجي مع سبب الاختيار', meta: 'تحديد نقاط القوة والجوانب التي تحتاج مراجعة' },
      { tag: 'تصفية ذكية', title: 'اختر الدروس المستهدفة للامتحان', meta: 'أسئلة متنوعة الصعوبة (سهل · متوسط · متقدم)' },
      { tag: 'سجل الأداء', title: 'نسبة الإتقان الحالية: 92%', meta: 'تحسن ملحوظ في آخر 5 اختبارات' },
    ],
  },
  {
    filename: 'screenshot-4-science-labs.png',
    badge: 'المعامل والمحاكيات العلمية',
    headline: 'جرّب القوانين العلمية بيدك',
    subtitle: 'محاكيات تفاعلية للفيزياء والكيمياء والرياضيات تساعدك على رؤية الظواهر العلمية مباشرة.',
    accent: '#8b5cf6',
    accentSoft: 'rgba(139, 92, 246, 0.16)',
    cards: [
      { tag: 'معمل الفيزياء', title: 'تجربة البندول البسيط والتذبذبات', meta: 'غيّر الطول والجاذبية وشاهد الزمن الدوري' },
      { tag: 'معمل الكيمياء', title: 'المعايرة الحمضية القاعدية ومؤشر pH', meta: 'تجربة آمنة بالكامل بدون أدوات مادية' },
      { tag: 'معمل الكهرباء', title: 'توصيل الدوائر على التوالي والتوازي', meta: 'قياس التيار والجهد والمقاومة لحظياً' },
      { tag: 'معمل الرياضيات', title: 'تمثيل الدوال والمشتقات هندسياً', meta: 'استكشاف الميل ونقاط الانعطاف بصرياً' },
    ],
  },
  {
    filename: 'screenshot-5-teacher-studio.png',
    badge: 'بوابة المعلم الذكية',
    headline: 'تحضير الدروس والاختبارات بسهولة',
    subtitle: 'أداة متكاملة للمعلم لإعداد خطط الدروس، اختيار أسئلة بنك المنهاج، وطباعة النماذج المعتمدة.',
    accent: '#06b6d4',
    accentSoft: 'rgba(6, 182, 212, 0.16)',
    cards: [
      { tag: 'خطوة 1 ← 2 ← 3', title: 'معالج إعداد الاختبار الوزاري السريع', meta: 'تحديد النطاق ← انتقاء الأسئلة ← معاينة وطباعة A4' },
      { tag: 'تحضير الدروس', title: 'خطة درس متكاملة بالوسائل والأهداف', meta: 'متوافق مع مناهج المدرسة الرقمية أو الصف التقليدي' },
      { tag: 'ترويسة مدرسية', title: 'تخصيص اسم المدرسة والشعار تلقائياً', meta: 'جاهز للطباعة والحفظ كملف PDF من الهاتف' },
      { tag: 'إدارة الفصول', title: 'متابعة واجبات وتقدم طلاب الفصل', meta: 'تنبيهات لحظية دون تعقيد' },
    ],
  },
  {
    filename: 'screenshot-6-offline-parent.png',
    badge: 'دعم ولي الأمر والدراسة دون إنترنت',
    headline: 'متابعة واضحة وعمل مستمر بلا انقطاع',
    subtitle: 'تقارير دقيقة لولي الأمر مع حفظ التقدم والملفات التعليمية محلياً للعمل عند انقطاع الاتصال.',
    accent: '#22c55e',
    accentSoft: 'rgba(34, 197, 94, 0.16)',
    cards: [
      { tag: 'بوابة ولي الأمر', title: 'ملخص التحصيل والحضور الأسبوعي', meta: 'متابعة الأبناء في المراحل الأساسية والثانوية' },
      { tag: 'التخزين دون نت', title: 'تحديث تلقائي عند عودة الإنترنت', meta: 'حفظ درجات الاختبارات وساعات المذاكرة محلياً' },
      { tag: 'مجانية وآمنة', title: 'تجربة تعليمية خالية تماماً من الإعلانات', meta: 'خصوصية كاملة وحسابات محمية' },
      { tag: 'دليل وإرشاد', title: 'توثيق كامل متاح عبر docs.lms-yemen.com', meta: 'دعم مباشر للطلاب والمعلمين وأولياء الأمور' },
    ],
  },
];

function renderPhoneScreenshotHtml(scene, iconDataUrl) {
  const cardsHtml = scene.cards
    .map(
      (c, idx) => `
      <div class="card" style="border-color: ${idx === 0 ? scene.accent : 'rgba(148,163,184,0.18)'};">
        <div class="card-top">
          <span class="card-tag" style="background: ${scene.accentSoft}; color: ${scene.accent};">${c.tag}</span>
          <span class="card-num">0${idx + 1}</span>
        </div>
        <div class="card-title">${c.title}</div>
        <div class="card-meta">${c.meta}</div>
      </div>`
    )
    .join('\n');

  return `<!DOCTYPE html>
  <html dir="rtl" lang="ar">
    <head>
      <meta charset="utf-8" />
      <style>
        * { box-sizing: border-box; }
        body {
          margin: 0;
          width: 1080px;
          height: 1920px;
          background: radial-gradient(circle at 80% 8%, ${scene.accentSoft} 0%, #0f172a 42%, #020617 100%);
          color: #f8fafc;
          font-family: 'Segoe UI', Tahoma, system-ui, sans-serif;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 72px 58px 64px;
        }
        .brand-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: rgba(15, 23, 42, 0.78);
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 26px;
          padding: 18px 24px;
        }
        .brand-left { display: flex; align-items: center; gap: 16px; }
        .brand-logo { width: 64px; height: 64px; border-radius: 16px; }
        .brand-name { font-size: 26px; font-weight: 800; color: #f8fafc; }
        .brand-sub { font-size: 18px; color: #94a3b8; margin-top: 2px; }
        .scene-pill {
          background: ${scene.accentSoft};
          border: 1px solid ${scene.accent};
          color: ${scene.accent};
          font-size: 22px;
          font-weight: 800;
          padding: 10px 22px;
          border-radius: 999px;
          display: inline-block;
          margin-top: 38px;
          margin-bottom: 18px;
        }
        h1 {
          margin: 0 0 18px;
          font-size: 56px;
          line-height: 1.24;
          font-weight: 900;
          color: #ffffff;
        }
        .subtitle {
          margin: 0 0 36px;
          font-size: 28px;
          line-height: 1.6;
          color: #cbd5e1;
        }
        .phone-frame {
          background: rgba(15, 23, 42, 0.92);
          border: 2px solid rgba(148, 163, 184, 0.24);
          border-radius: 40px;
          padding: 32px;
          display: flex;
          flex-direction: column;
          gap: 20px;
          box-shadow: 0 28px 60px rgba(0, 0, 0, 0.55);
        }
        .frame-notch {
          width: 160px;
          height: 10px;
          border-radius: 999px;
          background: rgba(148, 163, 184, 0.35);
          margin: 0 auto 10px;
        }
        .card {
          background: rgba(30, 41, 59, 0.72);
          border: 1.5px solid rgba(148, 163, 184, 0.2);
          border-radius: 26px;
          padding: 26px 28px;
        }
        .card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 12px;
        }
        .card-tag {
          font-size: 20px;
          font-weight: 800;
          padding: 6px 16px;
          border-radius: 999px;
        }
        .card-num {
          font-size: 20px;
          font-weight: 800;
          color: #64748b;
        }
        .card-title {
          font-size: 31px;
          font-weight: 800;
          color: #f8fafc;
          margin-bottom: 8px;
        }
        .card-meta {
          font-size: 23px;
          color: #94a3b8;
          line-height: 1.45;
        }
        .footer-note {
          text-align: center;
          font-size: 22px;
          color: #94a3b8;
          margin-top: 20px;
        }
      </style>
    </head>
    <body>
      <div>
        <div class="brand-bar">
          <div class="brand-left">
            <img class="brand-logo" src="${iconDataUrl}" />
            <div>
              <div class="brand-name">المدرسة الرقمية الذكية</div>
              <div class="brand-sub">lms-yemen.com</div>
            </div>
          </div>
          <div style="font-size:20px;color:#38bdf8;font-weight:700;">إصدار Android</div>
        </div>

        <div class="scene-pill">${scene.badge}</div>
        <h1>${scene.headline}</h1>
        <p class="subtitle">${scene.subtitle}</p>

        <div class="phone-frame">
          <div class="frame-notch"></div>
          ${cardsHtml}
        </div>
      </div>

      <div class="footer-note">منصة تعليمية مجانية للمنهج اليمني · بدون إعلانات</div>
    </body>
  </html>`;
}

async function generateAssets() {
  const outDir = path.resolve('google-play-assets');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  // Clean previous screenshot-1..6 files so set remains exactly 6 distinct assets
  for (const existing of fs.readdirSync(outDir)) {
    if (/^screenshot-[1-6]-.+\.png$/.test(existing)) {
      fs.unlinkSync(path.join(outDir, existing));
    }
  }

  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  const iconPath = path.resolve('lms-yemen-expo/assets/icon.png');
  const iconBase64 = fs.readFileSync(iconPath).toString('base64');
  const iconDataUrl = 'data:image/png;base64,' + iconBase64;

  // 1. App Icon 512x512 (32-bit RGBA PNG with alpha channel - colorType 6)
  console.log('Generating 512x512 32-bit RGBA Google Play Icon...');
  const iconPage = await browser.newPage({ viewport: { width: 512, height: 512 } });
  await iconPage.setContent(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          * { box-sizing: border-box; }
          html, body {
            margin: 0; padding: 0;
            width: 512px; height: 512px;
            background: transparent;
            display: flex; align-items: center; justify-content: center;
          }
          .frame {
            width: 512px; height: 512px;
            border-radius: 108px;
            overflow: hidden;
            background: #020617;
            display: flex; align-items: center; justify-content: center;
          }
          img {
            width: 512px; height: 512px;
            object-fit: cover;
          }
        </style>
      </head>
      <body>
        <div class="frame">
          <img src="${iconDataUrl}" />
        </div>
      </body>
    </html>
  `);
  const iconDest = path.join(outDir, 'google-play-icon-512x512.png');
  await iconPage.screenshot({ path: iconDest, type: 'png', omitBackground: true });
  const iconHeader = fs.readFileSync(iconDest);
  console.log('✅ Generated icon:', iconDest, `(${iconHeader.readUInt32BE(16)}x${iconHeader.readUInt32BE(20)}, colorType=${iconHeader[25]})`);

  // 2. Feature Graphic 1024x500 (clean neutral educational copy — zero misleading claims or raw flag glyphs)
  console.log('Generating 1024x500 Google Play Feature Graphic...');
  const bannerPage = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await bannerPage.setContent(`
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8">
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 0; padding: 0;
            width: 1024px; height: 500px;
            background: radial-gradient(circle at 80% 20%, #1e293b 0%, #0f172a 50%, #020617 100%);
            color: #ffffff;
            font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            display: flex; align-items: center; justify-content: space-between;
            padding: 40px 60px;
            position: relative;
            overflow: hidden;
          }
          .ambient-glow {
            position: absolute;
            width: 500px; height: 500px;
            border-radius: 50%;
            background: radial-gradient(circle, rgba(16, 185, 129, 0.2) 0%, rgba(2, 6, 23, 0) 70%);
            top: -150px; right: 200px;
            pointer-events: none;
          }
          .content {
            max-width: 560px;
            z-index: 2;
          }
          .badge {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            background: rgba(16, 185, 129, 0.15);
            border: 1px solid rgba(16, 185, 129, 0.4);
            color: #34d399;
            font-weight: 700;
            font-size: 15px;
            padding: 6px 16px;
            border-radius: 9999px;
            margin-bottom: 16px;
          }
          h1 {
            font-size: 42px;
            font-weight: 800;
            margin: 0 0 12px 0;
            line-height: 1.2;
            color: #f8fafc;
          }
          p {
            font-size: 19px;
            color: #cbd5e1;
            margin: 0 0 24px 0;
            line-height: 1.5;
          }
          .pills {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
          }
          .pill {
            background: rgba(30, 41, 59, 0.85);
            border: 1px solid rgba(148, 163, 184, 0.24);
            padding: 8px 16px;
            border-radius: 12px;
            font-size: 14px;
            color: #e2e8f0;
            display: flex;
            align-items: center;
            gap: 6px;
          }
          .icon-wrapper {
            z-index: 2;
            width: 280px; height: 280px;
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 36px;
            display: flex; align-items: center; justify-content: center;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.6);
          }
          .icon-wrapper img {
            width: 220px; height: 220px;
            border-radius: 28px;
          }
        </style>
      </head>
      <body>
        <div class="ambient-glow"></div>
        <div class="content">
          <div class="badge">منصة تعليمية تفاعلية لطلبة اليمن</div>
          <h1>المدرسة الرقمية الذكية</h1>
          <p>مناهج دراسية منظمة، بنك اختبارات تدريبية، معامل علمية افتراضية، وإمكانية المذاكرة دون إنترنت.</p>
          <div class="pills">
            <div class="pill">دروس تفاعلية</div>
            <div class="pill">دراسة بدون نت</div>
            <div class="pill">معامل علمية</div>
            <div class="pill">بنك اختبارات</div>
          </div>
        </div>
        <div class="icon-wrapper">
          <img src="${iconDataUrl}" />
        </div>
      </body>
    </html>
  `);
  const bannerDest = path.join(outDir, 'google-play-feature-graphic-1024x500.png');
  await bannerPage.screenshot({ path: bannerDest, type: 'png' });
  console.log('✅ Generated:', bannerDest);

  // 3. Generate 6 distinct 1080x1920 phone screenshots showcasing core educational workflows
  const shotPage = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const scene of SCREENSHOT_SCENES) {
    await shotPage.setContent(renderPhoneScreenshotHtml(scene, iconDataUrl), { waitUntil: 'load' });
    const dest = path.join(outDir, scene.filename);
    await shotPage.screenshot({ path: dest, type: 'png' });
    console.log('✅ Generated:', dest);
  }

  await browser.close();
  console.log('🎉 All Google Play assets successfully generated in google-play-assets/');
}

generateAssets().catch(err => {
  console.error('Asset generation failed:', err);
  process.exit(1);
});
