const { chromium } = require('playwright');
const fs = require('fs');

async function testLocalPreview() {
  console.log('=== Testing Local Preview (Vite Preview with Adapted Viewers) ===');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 }
  });
  const page = await context.newPage();

  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
  page.on('pageerror', err => console.error('BROWSER PAGE ERROR:', err.message));

  try {
    // 1. Inject auth session
    console.log('Navigating to http://localhost:4173/auth...');
    await page.goto('http://localhost:4173/auth', { waitUntil: 'domcontentloaded' });

    if (fs.existsSync('scripts/real_parent_session.json')) {
      const realSession = JSON.parse(fs.readFileSync('scripts/real_parent_session.json', 'utf8'));
      await page.evaluate((session) => {
        localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(session));
      }, realSession);
      console.log('Auth session injected successfully');
    }

    // 2. Navigate to lesson in CourseViewerV2
    const lessonUrl = 'http://localhost:4173/courses-v2/nhw11p1/u1/l1';
    console.log('Navigating to lesson:', lessonUrl);
    await page.goto(lessonUrl, { waitUntil: 'domcontentloaded' });

    console.log('Waiting for "جاري تحميل هيكل المنهج..." to finish...');
    try {
      await page.waitForSelector('text=جاري تحميل هيكل المنهج...', { state: 'detached', timeout: 20000 });
      console.log('Curriculum loading finished!');
    } catch (e) {
      console.log('Loading spinner did not detach within 20s or was not present');
    }

    await page.waitForTimeout(3000);
    console.log('Current URL:', page.url());

    await page.screenshot({ path: 'preview_course_viewer_loaded.png' });
    console.log('Saved screenshot: preview_course_viewer_loaded.png');

    // 3. Look for "الدرس التفاعلي HTML" card
    const htmlCard = page.locator('text=الدرس التفاعلي HTML').first();
    const count = await htmlCard.count();
    console.log('Found "الدرس التفاعلي HTML" count:', count);

    if (count > 0) {
      console.log('Clicking "الدرس التفاعلي HTML" card...');
      await htmlCard.click();
      await page.waitForTimeout(3000);

      await page.screenshot({ path: 'preview_html_opened_direct.png' });
      console.log('Saved screenshot: preview_html_opened_direct.png');

      // Check iframes
      const iframes = page.locator('iframe');
      const ifrCount = await iframes.count();
      console.log('Iframes count:', ifrCount);

      for (let i = 0; i < ifrCount; i++) {
        const src = await iframes.nth(i).getAttribute('src');
        console.log(`Iframe [${i}] Direct src:`, src);
      }

      // 4. Test switching to Cloudflare Pages "سحابي" engine toggle
      const cloudflareBtn = page.locator('button:has-text("سحابي")').first();
      if (await cloudflareBtn.count() > 0) {
        console.log('Clicking "سحابي" Cloudflare Pages toggle...');
        await cloudflareBtn.click();
        await page.waitForTimeout(3000);

        await page.screenshot({ path: 'preview_html_opened_cloudflare.png' });
        console.log('Saved screenshot: preview_html_opened_cloudflare.png');

        for (let i = 0; i < ifrCount; i++) {
          const src = await iframes.nth(i).getAttribute('src');
          console.log(`Iframe [${i}] Cloudflare src:`, src);
        }
      }
    } else {
      // Print text on page to see what is visible
      const bodyText = await page.innerText('body');
      console.log('Page visible snippet:', bodyText.slice(0, 300));
    }
  } catch (err) {
    console.error('Test error:', err);
  } finally {
    await browser.close();
    console.log('=== Playwright Test Complete ===');
  }
}

testLocalPreview();
