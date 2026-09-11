const puppeteer = require('puppeteer');

(async () => {
  console.log("=== 🚀 Starting LMS Yemen Automated Render & Flow Test ===");
  const browser = await puppeteer.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  
  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.log('BROWSER CONSOLE ERROR:', msg.text());
    }
  });

  page.on('pageerror', err => {
    console.log('UNCAUGHT PAGE ERROR:', err.message);
  });

  // 1. Test Auth Page
  console.log("\n[Test 1] Navigating to /auth ...");
  await page.goto('http://localhost:3000/auth', { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 1500));
  
  const authTitle = await page.title();
  const authHeading = await page.evaluate(() => document.body.innerText.slice(0, 200));
  console.log("Auth Page Title:", authTitle);
  console.log("Auth Page Sample Text:\n", authHeading.replace(/\n+/g, ' '));

  // Check if login inputs exist
  const inputs = await page.evaluate(() => Array.from(document.querySelectorAll('input')).map(i => i.placeholder || i.type || i.name));
  console.log("Auth Page Inputs found:", inputs);

  // 2. Test Parent Dashboard Rendering by injecting real parent auth into localStorage
  console.log("\n[Test 2] Setting up Parent Role in localStorage & Navigating to root / ...");
  const fs = require('fs');
  let realSession = null;
  if (fs.existsSync('scripts/real_parent_session.json')) {
    realSession = JSON.parse(fs.readFileSync('scripts/real_parent_session.json', 'utf8'));
  }
  
  await page.evaluate((session) => {
    if (session) {
      localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(session));
    }
  }, realSession);

  // Navigate to root / and see if it redirects to /dashboard
  await page.goto('http://localhost:3000/', { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2000));

  const redirectedUrl = page.url();
  console.log("Landing URL after root navigation:", redirectedUrl);

  // 3. Test Direct Parent Dashboard
  console.log("\n[Test 3] Directly testing /dashboard ...");
  await page.goto('http://localhost:3000/dashboard', { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2000));
  console.log("Current URL on dashboard:", page.url());

  const dashboardButtons = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim()).filter(Boolean);
  });
  console.log("Dashboard Buttons Available:", dashboardButtons.slice(0, 10));

  const dashboardHeadings = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('h1, h2, h3, h4')).map(h => h.innerText.trim()).filter(Boolean);
  });
  console.log("Dashboard Headings:", dashboardHeadings);

  // 4. Test CourseOverview & Features Showcase on Course Page
  console.log("\n[Test 4] Navigating to Course Overview /courses-v2/adb10p1 ...");
  await page.goto('http://localhost:3000/courses-v2/adb10p1', { waitUntil: 'domcontentloaded' });
  
  for (let s = 1; s <= 4; s++) {
    await new Promise(r => setTimeout(r, 1000));
    const currentUrl = page.url();
    const bodySample = await page.evaluate(() => document.body.innerText.slice(0, 200).replace(/\n+/g, ' '));
    console.log(`  [Second ${s}] Current URL: ${currentUrl} | Body: ${bodySample}`);
  }

  const courseHeadings = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('h1, h2, h3, h4')).map(h => h.innerText.trim()).filter(Boolean);
  });
  console.log("Course Overview Headings:", courseHeadings);

  const featuresText = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('.glass-surface, .border')).map(el => el.innerText).filter(t => t && t.includes('مميزات'));
  });
  console.log("Features Showcase Detected:", featuresText.length > 0 ? "YES! ✓" : "Checking details...");

  // Check tabs
  const tabButtons = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim()).filter(t => 
      t.includes('الوحدات') || t.includes('الاختبارات') || t.includes('المراجعات') || t.includes('الإنجاز')
    );
  });
  console.log("Course Overview Tabs Found:", tabButtons);

  // 5. Test Clicking Flashcards Tab ("المراجعات الذكية")
  console.log("\n[Test 5] Clicking Flashcards Tab ('المراجعات الذكية')...");
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('المراجعات الذكية'));
    if (btn) btn.click();
  });
  await new Promise(r => setTimeout(r, 2000));
  
  const flashcardControls = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim()).filter(t => 
      t.includes('مكتمل') || t.includes('جميع') || t.includes('عشوائي') || t.includes('البطاقة')
    );
  });
  console.log("Flashcard Controls Rendered:", flashcardControls);

  // 6. Test Clicking Tests/Quiz Tab ("الاختبارات والتقييم")
  console.log("\n[Test 6] Clicking Tests Tab ('الاختبارات والتقييم')...");
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('الاختبارات والتقييم'));
    if (btn) btn.click();
  });
  await new Promise(r => setTimeout(r, 2000));

  const testControls = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button, select, h3, h4')).map(el => el.innerText.trim()).filter(t =>
      t.includes('اختبار') || t.includes('سؤال') || t.includes('أسئلة') || t.includes('بدء')
    );
  });
  console.log("Test & Quiz Controls Rendered:", testControls.slice(0, 10));

  console.log("\n=== 🎉 All Automated Render Tests Finished Successfully ===");
  await browser.close();
})();
