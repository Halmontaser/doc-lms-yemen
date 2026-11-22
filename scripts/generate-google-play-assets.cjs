const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function generateAssets() {
  const outDir = path.resolve('google-play-assets');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  
  // Read existing icon
  const iconPath = path.resolve('lms-yemen-expo/assets/icon.png');
  const iconBase64 = fs.readFileSync(iconPath).toString('base64');
  const iconDataUrl = 'data:image/png;base64,' + iconBase64;

  // 1. App Icon 512x512
  console.log('Generating 512x512 Google Play Icon...');
  const iconPage = await browser.newPage({ viewport: { width: 512, height: 512 } });
  await iconPage.setContent(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 0; padding: 0;
            width: 512px; height: 512px;
            background: #020617;
            display: flex; align-items: center; justify-content: center;
          }
          img {
            width: 512px; height: 512px;
            object-fit: contain;
          }
        </style>
      </head>
      <body>
        <img src="${iconDataUrl}" />
      </body>
    </html>
  `);
  const iconDest = path.join(outDir, 'google-play-icon-512x512.png');
  await iconPage.screenshot({ path: iconDest, type: 'png' });
  console.log('✅ Generated:', iconDest);

  // 2. Feature Graphic 1024x500
  console.log('Generating 1024x500 Google Play Feature Graphic...');
  const bannerPage = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await bannerPage.setContent(`
    <!DOCTYPE html>
    <html dir="rtl">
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
            background: linear-gradient(to left, #ffffff, #cbd5e1);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
          }
          p {
            font-size: 19px;
            color: #94a3b8;
            margin: 0 0 24px 0;
            line-height: 1.5;
          }
          .pills {
            display: flex;
            gap: 10px;
          }
          .pill {
            background: rgba(30, 41, 59, 0.8);
            border: 1px solid rgba(148, 163, 184, 0.2);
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
          <div class="badge">🇾🇪 منصة التعليم الذكية الرسمية</div>
          <h1>المدرسة الرقمية الذكية</h1>
          <p>مناهج دراسية تفاعلية، بنك اختبارات وزارية، محاكيات علمية، ومزامنة ذكية للدراسة دون إنترنت.</p>
          <div class="pills">
            <div class="pill">⚡ إقلاع فوري</div>
            <div class="pill">📶 دراسة بدون نت</div>
            <div class="pill">🧪 معامل تفاعلية</div>
            <div class="pill">🎯 اختبارات وزارية</div>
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

  // 3. Generate Screenshots using live portal render
  // Google Play Requirement: Maximum dimension can be AT MOST 2x minimum dimension.
  // 1080 x 1920 satisfies this perfectly (1920 / 1080 = 1.77 < 2.0).
  const previewPage = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  console.log('Generating compliant 1080x1920 phone screenshots...');
  
  try {
    await previewPage.goto('https://lmsyemen.vercel.app/courses-v2', { waitUntil: 'networkidle', timeout: 25000 });
    const shot1 = path.join(outDir, 'screenshot-1-courses.png');
    await previewPage.screenshot({ path: shot1 });
    console.log('✅ Generated:', shot1);

    await previewPage.goto('https://lmsyemen.vercel.app/simulators', { waitUntil: 'networkidle', timeout: 25000 });
    const shot2 = path.join(outDir, 'screenshot-2-simulators.png');
    await previewPage.screenshot({ path: shot2 });
    console.log('✅ Generated:', shot2);

    await previewPage.goto('https://lmsyemen.vercel.app/auth', { waitUntil: 'networkidle', timeout: 25000 });
    const shot3 = path.join(outDir, 'screenshot-3-auth.png');
    await previewPage.screenshot({ path: shot3 });
    console.log('✅ Generated:', shot3);
  } catch (err) {
    console.warn('Live screenshots note:', err.message);
  }

  await browser.close();
  console.log('🎉 All Google Play assets successfully generated in google-play-assets/');
}

generateAssets().catch(err => {
  console.error('Asset generation failed:', err);
  process.exit(1);
});
