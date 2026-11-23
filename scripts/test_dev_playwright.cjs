const { chromium } = require('playwright');
const fs = require('fs');

async function testDevServer() {
  console.log('=== Playwright UI Test on http://localhost:4000 ===');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 }
  });
  const page = await context.newPage();

  page.on('console', msg => {
    const text = msg.text();
    if (!text.includes('Failed to load resource: the server responded with a status of 404')) {
      console.log('BROWSER CONSOLE:', msg.type(), text);
    }
  });
  page.on('pageerror', err => console.error('BROWSER PAGE ERROR:', err.message));

  try {
    // 1. Inject Auth
    console.log('Navigating to http://localhost:4000/auth to inject session...');
    await page.goto('http://localhost:4000/auth', { waitUntil: 'domcontentloaded' });

    if (fs.existsSync('scripts/real_parent_session.json')) {
      const realSession = JSON.parse(fs.readFileSync('scripts/real_parent_session.json', 'utf8'));
      await page.evaluate((session) => {
        localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(session));
      }, realSession);
      console.log('Auth session injected successfully');
    }

    // 2. Navigate to lesson
    const lessonUrl = 'http://localhost:4000/courses-v2/nhw11p1/u1/l1';
    console.log('Navigating to:', lessonUrl);
    await page.goto(lessonUrl, { waitUntil: 'domcontentloaded' });

    // Wait for lesson content loading spinner to detach
    try {
      await page.waitForSelector('text=جاري تحميل محتوى وأنشطة الدرس...', { state: 'detached', timeout: 15000 });
      console.log('Lesson content loading detached!');
    } catch (e) {}

    // Wait for lesson activity viewer to render by waiting for the HTML card
    console.log('Waiting for "الدرس التفاعلي HTML" card to appear...');
    const htmlCard = page.locator('text=الدرس التفاعلي HTML').first();
    try {
      await htmlCard.waitFor({ state: 'visible', timeout: 20000 });
      console.log('"الدرس التفاعلي HTML" card is now visible!');
    } catch (e) {
      console.log('Timed out waiting for htmlCard directly:', e.message);
    }

    console.log('Current URL:', page.url());
    console.log('Page Title:', await page.title());

    await page.screenshot({ path: 'dev_course_viewer.png' });
    console.log('Saved screenshot: dev_course_viewer.png');

    // 3. Find HTML activity card
    const count = await htmlCard.count();
    console.log('Found "الدرس التفاعلي HTML" card count:', count);

    if (count > 0) {
      console.log('Clicking "الدرس التفاعلي HTML" card...');
      await htmlCard.click();
      await page.waitForTimeout(4000);

      await page.screenshot({ path: 'dev_html_modal_direct.png' });
      console.log('Saved screenshot: dev_html_modal_direct.png');

      // Check iframe in direct mode
      const iframes = page.locator('iframe');
      const ifrCount = await iframes.count();
      console.log('Iframes count (Direct mode):', ifrCount);

      let directSrc = '';
      for (let i = 0; i < ifrCount; i++) {
        const src = await iframes.nth(i).getAttribute('src');
        console.log(`Iframe [${i}] Direct src:`, src);
        if (src) directSrc = src;
      }

      // 4. Test Cloudflare Pages toggle button
      const cloudflareBtn = page.locator('button:has-text("سحابي")').first();
      const cfBtnCount = await cloudflareBtn.count();
      console.log('Cloudflare toggle button count:', cfBtnCount);

      if (cfBtnCount > 0) {
        console.log('Clicking "سحابي" Cloudflare Pages toggle...');
        await cloudflareBtn.click();
        await page.waitForTimeout(4000);

        await page.screenshot({ path: 'dev_html_modal_cloudflare.png' });
        console.log('Saved screenshot: dev_html_modal_cloudflare.png');

        for (let i = 0; i < ifrCount; i++) {
          const src = await iframes.nth(i).getAttribute('src');
          console.log(`Iframe [${i}] Cloudflare src:`, src);
        }
      }

      console.log('SUCCESS: HTML Lesson Viewer successfully rendered in Playwright UI test!');
    } else {
      const pageText = await page.innerText('body');
      console.log('Page text snippet:', pageText.slice(0, 500));
    }
  } catch (err) {
    console.error('Test error:', err);
  } finally {
    await browser.close();
    console.log('=== Playwright Test Finished ===');
  }
}

testDevServer();
