const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

(async () => {
  console.log("=== Testing Engyup and Almotahib UI Render ===");
  const browser = await puppeteer.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  page.on('console', msg => console.log('BROWSER:', msg.text()));

  // Inject fetch mocker before page loads
  await page.evaluateOnNewDocument(() => {
    const originalFetch = window.fetch;
    window.fetch = async function() {
      const url = arguments[0];
      const response = await originalFetch.apply(this, arguments);
      if (typeof url === 'string' && url.includes('/rest/v1/lessons')) {
        console.log("Intercepted lessons fetch!");
        const clone = response.clone();
        return clone.json().then(data => {
          if (Array.isArray(data)) {
            data.forEach(lesson => {
              if (lesson.metadata) {
                if (!lesson.metadata.activity_data) lesson.metadata.activity_data = {};
                lesson.metadata.activity_data.engyup = { mock: true };
                lesson.metadata.activity_data.almotahib = { mock: true };
              }
            });
          }
          return new Response(JSON.stringify(data), {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers
          });
        });
      }
      return response;
    };
  });

  // Setup Auth
  console.log("Setting up Auth...");
  await page.goto('http://localhost:3000/', { waitUntil: 'domcontentloaded' });
  let realSession = null;
  if (fs.existsSync('scripts/real_parent_session.json')) {
    realSession = JSON.parse(fs.readFileSync('scripts/real_parent_session.json', 'utf8'));
    await page.evaluate((session) => {
      if (session) localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(session));
    }, realSession);
  }

  console.log("Navigating to course /courses-v2/adb10p1...");
  await page.goto('http://localhost:3000/courses-v2/adb10p1', { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 3000)); // wait for animations

  console.log("Opening first lesson...");
  // Click the first lesson play button
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const playBtn = buttons.find(b => b.innerText.includes('ابدأ الدرس') || b.querySelector('svg'));
    if (playBtn) playBtn.click();
  });
  
  await new Promise(r => setTimeout(r, 2000));
  
  // Screenshot the Practice Phase (Engyup)
  console.log("Clicking Practice phase...");
  await page.evaluate(() => {
    const tabs = Array.from(document.querySelectorAll('button'));
    const practiceTab = tabs.find(b => b.innerText.includes('التدريب'));
    if (practiceTab) practiceTab.click();
  });
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: 'scripts/practice_phase.png' });
  console.log("Saved scripts/practice_phase.png");

  // Screenshot the Apply Phase (Almotahib)
  console.log("Clicking Apply phase...");
  await page.evaluate(() => {
    const tabs = Array.from(document.querySelectorAll('button'));
    const applyTab = tabs.find(b => b.innerText.includes('التقييم'));
    if (applyTab) applyTab.click();
  });
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: 'scripts/apply_phase.png' });
  console.log("Saved scripts/apply_phase.png");

  console.log("Done!");
  await browser.close();
})();
