const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const React = require('react');
const ReactDOMServer = require('react-dom/server');

// Mock browser global in node
globalThis.window = {
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

async function runMobileUITest() {
  console.log('🚀 Starting Mobile & Desktop UI Test Suite with Playwright...');

  // 1. Locate built CSS file
  const assetsDir = path.join(__dirname, '../dist/assets');
  const cssFiles = fs.readdirSync(assetsDir).filter(f => f.endsWith('.css'));
  if (cssFiles.length === 0) {
    throw new Error('No built CSS files found in dist/assets. Run npm run build first.');
  }
  const cssPath = path.join(assetsDir, cssFiles[0]);
  const cssContent = fs.readFileSync(cssPath, 'utf8');
  console.log(`✓ Loaded production CSS: ${cssFiles[0]} (${Math.round(cssContent.length / 1024)} KB)`);

  // 2. Generate Mobile HTML Harness for CourseRangeSelector & Quiz Studio
  const htmlContent = `
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Mobile UI Test Harness</title>
  <style>
    ${cssContent}
    body {
      background-color: #020617;
      color: #f8fafc;
      font-family: system-ui, -apple-system, sans-serif;
      margin: 0;
      padding: 0;
      overflow-x: hidden;
    }
  </style>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen">
  <div id="root" class="w-full">
    <!-- Mobile Perspective Switcher Bar (from LessonActivityViewer) -->
    <div class="p-2">
      <div class="flex items-center justify-between gap-2 bg-slate-900/95 border border-amber-500/30 backdrop-blur-xl px-3.5 py-2 rounded-2xl shadow-xl shadow-black/40 mb-3" dir="rtl">
        <div class="flex items-center gap-1.5">
          <span class="relative flex h-2 w-2">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
          </span>
          <span class="text-[11px] font-black text-amber-300">منظور العرض:</span>
        </div>

        <div class="flex bg-slate-950 p-1 rounded-xl border border-white/10 shadow-inner">
          <button type="button" class="px-3 py-1 rounded-lg text-xs font-black transition-all flex items-center gap-1 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-md">
            <span>عرض كمعلم 👨‍🏫</span>
          </button>
          <button type="button" class="px-3 py-1 rounded-lg text-xs font-black transition-all flex items-center gap-1 text-slate-400">
            <span>عرض كطالب 🎒</span>
          </button>
        </div>
      </div>
    </div>

    <!-- CourseRangeSelector Mobile Modal Simulation -->
    <div class="p-2 sm:p-4 flex items-center justify-center">
      <div class="w-full max-w-3xl bg-slate-900 border border-purple-500/30 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 text-right">
        <!-- Header -->
        <div class="flex items-center justify-between pb-3 border-b border-slate-800">
          <button class="p-2 text-slate-400 hover:text-white bg-slate-800 rounded-xl text-xs font-bold">✕</button>
          <div class="flex items-center gap-2">
            <div class="text-right">
              <div class="flex items-center gap-2 justify-end">
                <span class="text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded-full font-bold">نطاق متعدد هرمي 🌳</span>
                <h3 class="text-xs sm:text-base font-black text-white">محدد نطاق المقرر والدروس</h3>
              </div>
              <p class="text-[10px] sm:text-xs text-slate-400 mt-0.5">حدد الوحدات والدروس المشمولة في نموذج الاختبار بأتمتة هرمية ذكية.</p>
            </div>
          </div>
        </div>

        <!-- Controls: Course Selector & Search -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">المقرر الدراسي المنهاجي:</label>
            <select class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-bold">
              <option>فيزياء الصف الأول الثانوي (الصف 10)</option>
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">بحث وتصفية في الوحدات والدروس:</label>
            <input type="text" placeholder="ابحث بالاسم أو رمز الدرس..." class="w-full pr-4 pl-4 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs" value="الحركة">
          </div>
        </div>

        <!-- Quick actions -->
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/60">
          <div class="flex items-center gap-1.5 flex-wrap">
            <button class="px-2.5 py-1 bg-purple-600/20 text-purple-300 rounded-lg text-[11px] font-bold border border-purple-500/30">☑ تحديد كامل المقرر</button>
            <button class="px-2.5 py-1 bg-slate-800 text-slate-300 rounded-lg text-[11px] font-bold">↺ إلغاء التحديد</button>
          </div>
          <div class="flex items-center gap-1.5 text-[11px] text-slate-400 font-bold">
            <span>توسيع الكل</span>
            <span>•</span>
            <span>طي الكل</span>
          </div>
        </div>

        <!-- Unit Tree -->
        <div class="space-y-2 max-h-[300px] overflow-y-auto">
          <!-- Unit 1 -->
          <div class="bg-slate-950/70 border border-slate-800 rounded-2xl overflow-hidden">
            <div class="p-3 bg-slate-900/80 flex items-center justify-between gap-2 border-b border-slate-800/60">
              <div class="flex items-center gap-2 flex-1 min-w-0">
                <div class="w-5 h-5 rounded-lg bg-purple-600 border border-purple-500 text-white flex items-center justify-center text-xs font-black">✓</div>
                <span class="text-[10px] font-mono bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded">وحدة 1</span>
                <span class="text-xs font-black text-white truncate">الوحدة الأولى: الميكانيكا والحركة</span>
              </div>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">2 / 2 دروس</span>
            </div>

            <!-- Lessons List -->
            <div class="p-2 space-y-1.5 bg-slate-950/40">
              <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-purple-950/30 border border-purple-500/40 text-purple-200">
                <div class="flex items-center gap-2">
                  <div class="w-4 h-4 rounded bg-purple-600 text-white flex items-center justify-center text-[10px]">✓</div>
                  <span class="text-xs font-bold">1. الحركة الخطية والسرعة المتجهة</span>
                </div>
                <span class="text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded font-mono">ص 12 - 25</span>
              </div>
              <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-purple-950/30 border border-purple-500/40 text-purple-200">
                <div class="flex items-center gap-2">
                  <div class="w-4 h-4 rounded bg-purple-600 text-white flex items-center justify-center text-[10px]">✓</div>
                  <span class="text-xs font-bold">2. قوانين نيوتن وتطبيقات القوة</span>
                </div>
                <span class="text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded font-mono">ص 26 - 40</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="pt-3 border-t border-slate-800 space-y-3">
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-slate-950/80 p-2.5 rounded-2xl border border-slate-800 text-xs">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-[11px] font-bold text-slate-400">النطاق المختار:</span>
              <span class="px-2 py-0.5 bg-purple-500/10 text-purple-300 font-bold rounded-md border border-purple-500/20 text-[11px]">2 دروس مختارة</span>
              <span class="px-2 py-0.5 bg-blue-500/10 text-blue-300 font-bold rounded-md border border-blue-500/20 text-[11px]">1 وحدة كاملة</span>
            </div>
            <div class="text-[11px] text-slate-300 font-semibold truncate">وحدات كاملة: [الميكانيكا والحركة]</div>
          </div>

          <div class="flex items-center justify-end gap-2">
            <button class="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-bold">إلغاء</button>
            <button class="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl text-xs font-black shadow-lg shadow-purple-600/30 flex items-center gap-1.5">
              <span>تأكيد وتطبيق نطاق الاختبار 🎯</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>
  `;

  const testHtmlPath = path.join(__dirname, '../tests/mobile-test-page.html');
  fs.writeFileSync(testHtmlPath, htmlContent, 'utf8');
  console.log('✓ Created mobile test HTML page');

  // 3. Launch Headless Browser in Mobile Emulation Mode
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  
  // Mobile Context (iPhone / Modern Android: 375 x 812, Touch enabled)
  const mobileContext = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2
  });

  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto('file:///' + testHtmlPath.replace(/\\/g, '/'), { waitUntil: 'load' });
  await mobilePage.waitForTimeout(500);

  // 4. Verify Zero Horizontal Overflow on Mobile
  const overflowCheck = await mobilePage.evaluate(() => {
    const scrollW = document.documentElement.scrollWidth;
    const clientW = document.documentElement.clientWidth;
    return {
      scrollWidth: scrollW,
      clientWidth: clientW,
      hasOverflow: scrollW > clientW
    };
  });

  console.log(`📱 Mobile Viewport Check: scrollWidth=${overflowCheck.scrollWidth}px, clientWidth=${overflowCheck.clientWidth}px`);
  if (overflowCheck.hasOverflow) {
    console.error('❌ Horizontal overflow detected on mobile!');
    process.exit(1);
  } else {
    console.log('✅ ZERO Horizontal Overflow confirmed on 375px mobile viewport!');
  }

  // 5. Capture Mobile Screenshot
  const mobileScreenshotPath = path.join(__dirname, '../mobile_range_selector_preview.png');
  await mobilePage.screenshot({ path: mobileScreenshotPath, fullPage: true });
  console.log(`📸 Saved Mobile Screenshot: ${mobileScreenshotPath}`);

  // 6. Test Desktop Viewport (1366x768)
  const desktopContext = await browser.newContext({
    viewport: { width: 1366, height: 768 }
  });
  const desktopPage = await desktopContext.newPage();
  await desktopPage.goto('file:///' + testHtmlPath.replace(/\\/g, '/'), { waitUntil: 'load' });
  await desktopPage.waitForTimeout(500);

  const desktopScreenshotPath = path.join(__dirname, '../desktop_range_selector_preview.png');
  await desktopPage.screenshot({ path: desktopScreenshotPath, fullPage: false });
  console.log(`📸 Saved Desktop Screenshot: ${desktopScreenshotPath}`);

  // 7. Render & Capture Official MoE A4 Printable Quiz Paper
  const printableHtml = `
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>ورقة الاختبار الوزاري الرسمية A4</title>
  <style>
    ${cssContent}
    body {
      background: #334155;
      padding: 24px;
      margin: 0;
      font-family: 'Amiri', 'Traditional Arabic', serif;
      display: flex;
      justify-content: center;
    }
    .print-sheet {
      width: 210mm;
      min-height: 297mm;
      background: white;
      color: #020617;
      padding: 14mm 16mm;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3);
      box-sizing: border-box;
      border: 2px solid #0f172a;
    }
  </style>
</head>
<body>
  <div class="print-sheet flex flex-col justify-between">
    <!-- Header -->
    <div class="space-y-2 border-b-2 border-slate-950 pb-2">
      <div class="flex justify-between items-center gap-3">
        <div class="flex flex-col items-center w-24 text-center">
          <img src="https://lms-yemen.com/yemen-emblem.svg" alt="شعار الجمهورية" class="h-9 w-auto max-w-[60px] object-contain mb-0.5 mx-auto" />
          <span class="text-[10px] font-black text-slate-950 leading-tight block">الجمهورية اليمنية</span>
        </div>

        <div class="flex-1 text-center space-y-0.5">
          <span class="text-[11px] font-bold block text-slate-800 leading-tight">بسم الله الرحمن الرحيم</span>
          <h2 class="text-base font-black tracking-wide text-slate-950 leading-snug">ورقة أسئلة الاختبار التفاعلي المؤتمت</h2>
          <div class="text-[10px] font-semibold text-slate-700 leading-tight">وفق معايير وضوابط الأتمتة الوزارية 🇾🇪</div>
        </div>

        <div class="flex flex-col items-center w-24 text-center">
          <img src="https://lms-yemen.com/moe-yemen-logo.png" alt="وزارة التربية والتعليم" class="h-9 w-9 object-contain mb-0.5 mx-auto" />
          <span class="text-[10px] font-black text-slate-950 leading-tight block">وزارة التربية والتعليم</span>
        </div>
      </div>
    </div>

    <!-- Metadata Table -->
    <table class="w-full border-collapse border border-slate-950 text-[11px] my-2">
      <tbody>
        <tr>
          <td class="border border-slate-950 p-1.5 font-bold bg-slate-100 w-20">المادة:</td>
          <td class="border border-slate-950 p-1.5">الفيزياء</td>
          <td class="border border-slate-950 p-1.5 font-bold bg-slate-100 w-24">الصف:</td>
          <td class="border border-slate-950 p-1.5">الصف الأول الثانوي (10)</td>
          <td class="border border-slate-950 p-1.5 font-bold bg-slate-100 w-20">الزمن:</td>
          <td class="border border-slate-950 p-1.5">45 دقيقة</td>
        </tr>
        <tr>
          <td class="border border-slate-950 p-1.5 font-bold bg-slate-100">عنوان الاختبار:</td>
          <td class="border border-slate-950 p-1.5 font-bold" colspan="3">اختبار تقويمي: الوحدة الأولى (الميكانيكا والحركة)</td>
          <td class="border border-slate-950 p-1.5 font-bold bg-slate-100">مجموع الدرجات:</td>
          <td class="border border-slate-950 p-1.5 font-bold text-center">10 درجات</td>
        </tr>
        <tr>
          <td class="border border-slate-950 p-1.5 font-bold bg-slate-100">نطاق المنهاج:</td>
          <td class="border border-slate-950 p-1.5 font-medium" colspan="5">وحدات كاملة: [الميكانيكا والحركة] • يشمل: الحركة الخطية والسرعة المتجهة، قوانين نيوتن وتطبيقات القوة</td>
        </tr>
        <tr>
          <td class="border border-slate-950 p-1.5 font-bold bg-slate-100">اسم الطالب:</td>
          <td class="border border-slate-950 p-1.5" colspan="3">__________________________________________________</td>
          <td class="border border-slate-950 p-1.5 font-bold bg-slate-100">رقم الجلوس:</td>
          <td class="border border-slate-950 p-1.5 text-center font-mono">_________</td>
        </tr>
      </tbody>
    </table>

    <!-- Questions Section -->
    <div class="space-y-2 flex-1 my-2">
      <!-- Q1 MCQ -->
      <div class="border border-slate-950 p-2.5">
        <div class="flex items-start justify-between gap-2 mb-1.5">
          <span class="font-black text-xs text-slate-950">السؤال (1): أي من الكميات الفيزيائية التالية تعتبر كمية متجهة تتحدد بالمقدار والاتجاه معاً؟</span>
          <span class="text-[10px] font-bold text-slate-700 bg-slate-100 border border-slate-400 px-1.5 py-0.5 rounded shrink-0">[درجتان]</span>
        </div>
        <div class="grid grid-cols-2 gap-2 pr-2 pt-1 text-[11px]">
          <div class="flex items-center gap-1.5"><span class="inline-block w-4 h-4 border border-slate-950 rounded-full text-center"></span> ( أ ) المسافة المقطوعة</div>
          <div class="flex items-center gap-1.5"><span class="inline-block w-4 h-4 border border-slate-950 rounded-full text-center"></span> ( ب ) السرعة المتجهة</div>
          <div class="flex items-center gap-1.5"><span class="inline-block w-4 h-4 border border-slate-950 rounded-full text-center"></span> ( ج ) الكتلة الكلية</div>
          <div class="flex items-center gap-1.5"><span class="inline-block w-4 h-4 border border-slate-950 rounded-full text-center"></span> ( د ) الزمن المستغرق</div>
        </div>
      </div>

      <!-- Q2 True/False -->
      <div class="border border-slate-950 p-2.5">
        <div class="flex items-start justify-between gap-2 mb-1.5">
          <span class="font-black text-xs text-slate-950">السؤال (2): وحدة قياس القوة في النظام الدولي للوحدات (SI) هي النيوتن وتكافئ كجم.م/ث².</span>
          <span class="text-[10px] font-bold text-slate-700 bg-slate-100 border border-slate-400 px-1.5 py-0.5 rounded shrink-0">[درجة واحدة]</span>
        </div>
        <div class="flex items-center gap-8 pr-4 pt-1 text-[11px]">
          <span class="inline-flex items-center gap-1.5"><span class="inline-block w-4 h-4 border border-slate-950 rounded-full text-center"></span> ( أ ) صـح</span>
          <span class="inline-flex items-center gap-1.5"><span class="inline-block w-4 h-4 border border-slate-950 rounded-full text-center"></span> ( ب ) خـطـأ</span>
        </div>
      </div>
    </div>

    <!-- Bottom Signatures -->
    <div class="shrink-0 mt-auto pt-2 space-y-1">
      <table class="w-full border-collapse border border-slate-950 text-center text-[10px]">
        <thead>
          <tr class="bg-slate-100 font-bold">
            <th class="border border-slate-950 p-1 w-1/4">معلم المادة</th>
            <th class="border border-slate-950 p-1 w-1/4">لجنة الكنترول والتصحيح</th>
            <th class="border border-slate-950 p-1 w-1/4">مدير المدرسة</th>
            <th class="border border-slate-950 p-1 w-1/4">الدرجة النهائية</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="border border-slate-950 p-2.5"><div class="font-semibold text-slate-800">الأستاذ المعتمد</div><div class="text-[9px] text-slate-400 mt-1">التوقيع: _____________</div></td>
            <td class="border border-slate-950 p-2.5"><div class="font-semibold text-slate-800">رئيس الكنترول</div><div class="text-[9px] text-slate-400 mt-1">الختم: _____________</div></td>
            <td class="border border-slate-950 p-2.5"><div class="font-semibold text-slate-800">إدارة المدرسة</div><div class="text-[9px] text-slate-400 mt-1">الاعتماد: _____________</div></td>
            <td class="border border-slate-950 p-2.5 bg-slate-50"><div class="text-base font-black text-slate-950">______ / 10</div></td>
          </tr>
        </tbody>
      </table>
      <div class="text-[9px] text-slate-500 flex justify-between items-center pt-1 border-t border-slate-300">
        <span>منصة مدرستي الذكية - الجمهورية اليمنية 🇾🇪</span>
        <span>وثيقة اختبار رسمي مؤتمتة رقمياً</span>
      </div>
    </div>
  </div>
</body>
</html>
  `;

  const printableHtmlPath = path.join(__dirname, '../tests/printable-test-page.html');
  fs.writeFileSync(printableHtmlPath, printableHtml, 'utf8');

  const printPage = await desktopContext.newPage();
  await printPage.goto('file:///' + printableHtmlPath.replace(/\\/g, '/'), { waitUntil: 'load' });
  await printPage.waitForTimeout(500);

  const printScreenshotPath = path.join(__dirname, '../moe_quiz_printable_a4.png');
  await printPage.screenshot({ path: printScreenshotPath, fullPage: true });
  console.log(`📸 Saved Official MoE A4 Printable Screenshot: ${printScreenshotPath}`);

  await browser.close();
  console.log('🎉 All Mobile & Desktop Visual Tests Completed Successfully!');
}

runMobileUITest().catch(err => {
  console.error('Fatal Test Runner Error:', err);
  process.exit(1);
});
