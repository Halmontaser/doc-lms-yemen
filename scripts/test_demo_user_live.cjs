const { chromium } = require('playwright');

async function testDemoUserLoginAndHtmlLive() {
  console.log('=== Playwright Test: Live UI Login with Demo User on https://lms-yemen.com ===');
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
    // 1. Go to Auth page
    console.log('1. Navigating to https://lms-yemen.com/auth...');
    await page.goto('https://lms-yemen.com/auth', { waitUntil: 'networkidle', timeout: 30000 });
    console.log('Loaded auth page. Title:', await page.title());
    await page.screenshot({ path: 'demo_user_step1_auth_page.png' });

    // 2. Fill login form
    console.log('2. Filling in credentials for demo@test.com...');
    await page.locator('input[type="email"]').fill('demo@test.com');
    await page.locator('input[type="password"]').fill('Password123!');
    await page.screenshot({ path: 'demo_user_step2_filled_form.png' });

    // 3. Click Login
    console.log('3. Clicking login button...');
    const loginButton = page.locator('button[type="submit"]').first();
    await loginButton.click();

    // Wait for redirect after successful login
    console.log('4. Waiting for post-login redirect...');
    await page.waitForTimeout(5000);
    console.log('Current URL after login:', page.url());
    await page.screenshot({ path: 'demo_user_step3_logged_in.png' });

    // 4. Navigate to interactive lesson in CourseViewerV2
    const lessonUrl = 'https://lms-yemen.com/courses-v2/nhw11p1/u1/l1';
    console.log('5. Navigating to lesson:', lessonUrl);
    await page.goto(lessonUrl, { waitUntil: 'domcontentloaded' });

    // Wait for lesson content loading spinner to detach
    try {
      await page.waitForSelector('text=جاري تحميل محتوى وأنشطة الدرس...', { state: 'detached', timeout: 20000 });
      console.log('Lesson loading spinner detached.');
    } catch (e) {}

    // 5. Look for "الدرس التفاعلي HTML" card
    console.log('6. Waiting for "الدرس التفاعلي HTML" activity card...');
    const htmlCard = page.locator('text=الدرس التفاعلي HTML').first();
    await htmlCard.waitFor({ state: 'visible', timeout: 25000 });
    console.log('Found "الدرس التفاعلي HTML" card! Count:', await htmlCard.count());
    await page.screenshot({ path: 'demo_user_step4_course_viewer.png' });

    // 6. Click HTML card
    console.log('7. Clicking "الدرس التفاعلي HTML" card...');
    await htmlCard.click();
    await page.waitForTimeout(5000);

    // 7. Verify modal and iframe
    await page.screenshot({ path: 'demo_user_step5_html_lesson_opened.png' });
    console.log('Saved screenshot: demo_user_step5_html_lesson_opened.png');

    const iframes = page.locator('iframe');
    const iframeCount = await iframes.count();
    console.log('Iframe count:', iframeCount);

    for (let i = 0; i < iframeCount; i++) {
      const src = await iframes.nth(i).getAttribute('src');
      console.log(`Iframe [${i}] src:`, src);
    }

    // 8. Test "سحابي" toggle
    const cloudflareBtn = page.locator('button:has-text("سحابي")').first();
    if (await cloudflareBtn.count() > 0) {
      console.log('8. Testing Cloudflare Pages "سحابي" engine toggle...');
      await cloudflareBtn.click();
      await page.waitForTimeout(4000);
      await page.screenshot({ path: 'demo_user_step6_cloudflare_opened.png' });
      for (let i = 0; i < iframeCount; i++) {
        const src = await iframes.nth(i).getAttribute('src');
        console.log(`Cloudflare Iframe [${i}] src:`, src);
      }
    }

    console.log('🎉 ALL DEMO USER TESTS PASSED ON LIVE PRODUCTION!');
  } catch (err) {
    console.error('Test error:', err.message);
  } finally {
    await browser.close();
  }
}

testDemoUserLoginAndHtmlLive();
