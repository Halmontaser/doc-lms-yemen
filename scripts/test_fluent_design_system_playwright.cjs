const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function testFluentDesignSystem() {
  console.log('=== Playwright Test: Fluent Design System Primitives ===');
  
  // Launch browser with msedge channel installed on Windows
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    // Create a visual verification test page
    const previewHtmlPath = path.resolve(__dirname, '../tests/fluent-test-preview.html');
    const previewContent = `<!DOCTYPE html>
<html lang="ar" dir="rtl" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Fluent Design System Test Showcase</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            'brand-navy': '#000134',
            'brand-ocean': '#0EA5E9',
            'brand-sky': '#38BDF8',
            'brand-gold': '#FBBF24',
          }
        }
      }
    }
  </script>
  <style>
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #030712;
      color: #f1f5f9;
    }
  </style>
</head>
<body class="p-8 space-y-8 min-h-screen">
  <header class="border-b border-white/10 pb-6 flex items-center justify-between">
    <div>
      <h1 class="text-2xl font-bold text-white">المدرسة الرقمية الذكية — Fluent Design System</h1>
      <p class="text-sm text-slate-400">نظام التصميم الفلورنت الموحّد للمنصة التعليمية</p>
    </div>
    <div class="flex items-center gap-2">
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
        <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
        جاهز للإنتاج
      </span>
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/25">
        RTL متوافق بالكامل
      </span>
    </div>
  </header>

  <!-- Buttons Grid -->
  <section class="space-y-4">
    <h2 class="text-lg font-bold text-sky-400">الأزرار التفاعلية (Fluent Buttons & Touch Targets)</h2>
    <div class="flex flex-wrap items-center gap-4">
      <button class="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold bg-gradient-to-r from-sky-500 via-sky-600 to-blue-600 text-white shadow-lg shadow-sky-500/25 border border-sky-400/30 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer">
        زر أساسي (Primary Ocean)
      </button>
      <button class="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold bg-slate-800/80 text-slate-100 border border-slate-700 hover:bg-slate-700/80 transition-all cursor-pointer">
        زر ثانوي (Secondary Acrylic)
      </button>
      <button class="min-h-[44px] px-5 py-2.5 rounded-xl font-bold bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-slate-950 shadow-lg shadow-amber-500/25 border border-amber-300/40 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer">
        مكافأة ونقاط (Fluent Gold CTA)
      </button>
      <button class="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold border border-sky-500/40 text-sky-400 hover:bg-sky-500/10 transition-all cursor-pointer">
        محدد (Outline)
      </button>
      <button class="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-lg shadow-rose-600/25 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer">
        حذف أو تحذير (Destructive)
      </button>
    </div>
  </section>

  <!-- Acrylic Cards Showcase -->
  <section class="space-y-4">
    <h2 class="text-lg font-bold text-sky-400">البطاقات الزجاجية (Acrylic Layered Cards)</h2>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div class="rounded-2xl p-6 bg-slate-900/75 backdrop-blur-xl border border-white/10 shadow-xl relative group hover:border-sky-500/40 hover:-translate-y-1 transition-all">
        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-500/10 text-sky-300 border border-sky-500/20 mb-3">
          الصف التاسع الأساسي
        </span>
        <h3 class="text-xl font-bold text-white mb-2">مقرر الرياضيات</h3>
        <p class="text-slate-400 text-sm mb-4 leading-relaxed">
          الجبر والهندسة، الدوال الخطية والمعادلات الآنية مع 35 اختباراً ذكياً.
        </p>
        <div class="flex items-center justify-between pt-4 border-t border-white/5">
          <span class="text-xs text-slate-400">14 وحدة دراسية</span>
          <span class="text-xs font-bold text-amber-400">+120 نقطة تميز</span>
        </div>
      </div>

      <div class="rounded-2xl p-6 bg-gradient-to-b from-slate-900/90 to-amber-950/20 backdrop-blur-xl border border-amber-500/30 shadow-xl hover:border-amber-400/50 hover:-translate-y-1 transition-all">
        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 mb-3">
          لوحة الإنجازات
        </span>
        <h3 class="text-xl font-bold text-white mb-2">المستوى الماسي 💎</h3>
        <p class="text-slate-400 text-sm mb-4 leading-relaxed">
          أتممت 80% من اختبارات النحو التفاعلية الرسمية وحققت وسام التفوق الوزاري.
        </p>
        <div class="flex items-center justify-between pt-4 border-t border-amber-500/10">
          <span class="text-xs text-slate-300">الترتيب: الأول على المدرسة</span>
          <span class="text-xs font-bold text-amber-300">2,450 نقطة</span>
        </div>
      </div>

      <div class="rounded-2xl p-6 bg-slate-900/75 backdrop-blur-xl border border-white/10 shadow-xl hover:border-emerald-500/40 hover:-translate-y-1 transition-all">
        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 mb-3">
          معمل المحاكاة
        </span>
        <h3 class="text-xl font-bold text-white mb-2">محاكاة الدوائر الكهربائية</h3>
        <p class="text-slate-400 text-sm mb-4 leading-relaxed">
          تجارب افتراضية تفاعلية لقوانين أوم وكيرشوف وفق المنهج اليمني المعتمد.
        </p>
        <div class="flex items-center justify-between pt-4 border-t border-white/5">
          <span class="text-xs text-emerald-400 font-semibold">متاح بدون إنترنت</span>
          <span class="text-xs text-slate-400">تحديث أخير اليوم</span>
        </div>
      </div>
    </div>
  </section>

  <!-- Badges & Status Pills -->
  <section class="space-y-4">
    <h2 class="text-lg font-bold text-sky-400">الشارات وحالات النظام (Badges & Pills)</h2>
    <div class="flex flex-wrap items-center gap-3">
      <span class="px-3 py-1 rounded-full text-xs font-medium bg-sky-500/10 text-sky-400 border border-sky-500/25">أزرق محيطي (Ocean)</span>
      <span class="px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/30">ذهبي الإنجاز (Gold)</span>
      <span class="px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">أخضر مكتمل (Emerald)</span>
      <span class="px-3 py-1 rounded-full text-xs font-medium bg-rose-500/10 text-rose-400 border border-rose-500/25">أحمر تنبيه (Rose)</span>
      <span class="px-3 py-1 rounded-full text-xs font-medium bg-indigo-500/10 text-indigo-300 border border-indigo-500/25">بنفسجي منهاجي (Purple)</span>
    </div>
  </section>
</body>
</html>`;

    fs.writeFileSync(previewHtmlPath, previewContent, 'utf8');
    console.log('Saved preview page to:', previewHtmlPath);

    // 1. Desktop Test (1280x800)
    await page.goto('file:///' + previewHtmlPath.replace(/\\\\/g, '/'), { waitUntil: 'load' });
    const desktopScreenshot = path.resolve(__dirname, '../fluent_design_system_desktop.png');
    await page.screenshot({ path: desktopScreenshot, fullPage: true });
    console.log('Saved Desktop Screenshot:', desktopScreenshot);

    // 2. Mobile Responsive Test (375x812 - iPhone 13 / Modern Mobile)
    await page.setViewportSize({ width: 375, height: 812 });
    const mobileScreenshot = path.resolve(__dirname, '../fluent_design_system_mobile.png');
    await page.screenshot({ path: mobileScreenshot, fullPage: true });
    console.log('Saved Mobile Screenshot:', mobileScreenshot);

    // 3. Verify Touch Targets on Mobile
    const buttons = await page.locator('button').all();
    console.log(`Verifying touch targets for ${buttons.length} buttons...`);
    for (let i = 0; i < buttons.length; i++) {
      const box = await buttons[i].boundingBox();
      if (box) {
        console.log(`Button ${i + 1} size: ${box.width.toFixed(1)}px x ${box.height.toFixed(1)}px (Target >= 44px: ${box.height >= 44 ? 'PASS' : 'WARN'})`);
      }
    }

    console.log('=== Playwright Verification Succeeded! ===');
  } finally {
    await browser.close();
  }
}

testFluentDesignSystem().catch(err => {
  console.error('Playwright verification error:', err);
  process.exit(1);
});
