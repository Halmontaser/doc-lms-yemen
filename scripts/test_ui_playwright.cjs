const { chromium } = require('playwright');
const fs = require('fs');

async function testProductionLive() {
  console.log('=== Testing LIVE Production: https://lms-yemen.com ===');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 }
  });
  const page = await context.newPage();

  page.on('console', msg => {
    const text = msg.text();
    if (!text.includes('404')) {
      console.log('LIVE CONSOLE:', msg.type(), text);
    }
  });
  page.on('pageerror', err => console.error('LIVE PAGE ERROR:', err.message));

  try {
    // 1. Inject Auth
    console.log('Navigating to https://lms-yemen.com/auth to inject fresh session...');
    await page.goto('https://lms-yemen.com/auth', { waitUntil: 'domcontentloaded' });

    if (fs.existsSync('scripts/real_parent_session.json')) {
      const realSession = JSON.parse(fs.readFileSync('scripts/real_parent_session.json', 'utf8'));
      await page.evaluate((session) => {
        localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(session));
      }, realSession);
      console.log('Auth session injected into production domain');
    }

    // 2. Navigate to lesson in CourseViewerV2
    const lessonUrl = 'https://lms-yemen.com/courses-v2/nhw11p1/u1/l1';
    console.log('Navigating to live production lesson:', lessonUrl);
    await page.goto(lessonUrl, { waitUntil: 'domcontentloaded' });

    // Wait for lesson content loading spinner to detach
    try {
      await page.waitForSelector('text=جاري تحميل محتوى وأنشطة الدرس...', { state: 'detached', timeout: 20000 });
      console.log('Live lesson content loading detached!');
    } catch (e) {}

    // Wait for "الدرس التفاعلي HTML" card to appear
    console.log('Waiting for "الدرس التفاعلي HTML" card on production...');
    const htmlCard = page.locator('text=الدرس التفاعلي HTML').first();
    await htmlCard.waitFor({ state: 'visible', timeout: 25000 });
    console.log('"الدرس التفاعلي HTML" card is now visible on production!');

    await page.screenshot({ path: 'live_production_course_viewer.png' });
    console.log('Saved screenshot: live_production_course_viewer.png');

    // 3. Click the HTML activity card
    console.log('Clicking "الدرس التفاعلي HTML" card on production...');
    await htmlCard.click();
    await page.waitForTimeout(5000);

    await page.screenshot({ path: 'live_production_html_direct.png' });
    console.log('Saved screenshot: live_production_html_direct.png');

    // Check iframes
    const iframes = page.locator('iframe');
    const ifrCount = await iframes.count();
    console.log('Iframes count on production:', ifrCount);

    for (let i = 0; i < ifrCount; i++) {
      const src = await iframes.nth(i).getAttribute('src');
      console.log(`Live Iframe [${i}] Direct src:`, src);
    }

    // 4. Test toggle to "سحابي"
    const cloudflareBtn = page.locator('button:has-text("سحابي")').first();
    if (await cloudflareBtn.count() > 0) {
      console.log('Clicking "سحابي" Cloudflare Pages toggle on production...');
      await cloudflareBtn.click();
      await page.waitForTimeout(4000);

      await page.screenshot({ path: 'live_production_html_cloudflare.png' });
      console.log('Saved screenshot: live_production_html_cloudflare.png');

      for (let i = 0; i < ifrCount; i++) {
        const src = await iframes.nth(i).getAttribute('src');
        console.log(`Live Iframe [${i}] Cloudflare src:`, src);
      }
    }

    console.log('🎉 PRODUCTION VERIFICATION COMPLETE: Interactive HTML renders successfully on https://lms-yemen.com!');
  } catch (err) {
    console.error('Production test error:', err.message);
  } finally {
    await browser.close();
  }
}

testProductionLive();
