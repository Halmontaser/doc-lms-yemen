const { chromium } = require('playwright');
const path = require('path');

async function runVisualEvaluation() {
  console.log('=== Starting Dual-Theme Visual Contrast Evaluation ===');
  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
  } catch (e) {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
  }

  const mockAuthData = {
    access_token: "mock-valid-token",
    refresh_token: "mock-refresh-token",
    expires_in: 3600000,
    expires_at: 9999999999,
    token_type: "bearer",
    user: {
      id: "mock-teacher-id",
      aud: "authenticated",
      role: "authenticated",
      email: "teacher@yemen.edu",
      user_metadata: {
        full_name: "أ. محمد عبد الله المنتصر",
        role: "teacher",
        specialization: "الفيزياء"
      }
    }
  };

  const themes = ['dark', 'light'];
  const tabs = [
    { url: '/teacher-dashboard?tab=courses', name: 'courses' },
    { url: '/teacher-dashboard?tab=lesson-planner', name: 'preparation' },
    { url: '/teacher-dashboard?tab=quiz-studio', name: 'exams' },
    { url: '/teacher-dashboard?tab=classes', name: 'classes' }
  ];

  for (const theme of themes) {
    console.log(`\n--- Testing ${theme.toUpperCase()} MODE ---`);
    const context = await browser.newContext({
      viewport: { width: 1366, height: 850 },
      deviceScaleFactor: 1
    });
    const page = await context.newPage();

    page.on('console', msg => {
      if (msg.type() === 'error' && !msg.text().includes('WebSocket') && !msg.text().includes('401')) {
        console.error(`[${theme.toUpperCase()} CONSOLE ERROR]:`, msg.text());
      }
    });

    await page.addInitScript(({ auth, currentTheme }) => {
      localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(auth));
      localStorage.setItem('teacher_portal_assigned_courses', JSON.stringify(['ph10p1', 'ph11p1', 'ph12p1', 'ch10p1']));
      localStorage.setItem('themeMode', currentTheme);
      if (currentTheme === 'light') {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        document.documentElement.setAttribute('data-theme', 'light');
      } else {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
        document.documentElement.setAttribute('data-theme', 'dark');
      }
    }, { auth: mockAuthData, currentTheme: theme });

    for (const tab of tabs) {
      console.log(`Navigating to ${tab.name} (${theme})...`);
      await page.goto(`http://localhost:4000${tab.url}`, {
        waitUntil: 'domcontentloaded',
        timeout: 20000
      });
      
      // Enforce theme class on document element according to the test mode
      await page.evaluate((currentTheme) => {
        localStorage.setItem('themeMode', currentTheme);
        if (currentTheme === 'light') {
          document.documentElement.classList.remove('dark');
          document.documentElement.classList.add('light');
          document.documentElement.setAttribute('data-theme', 'light');
        } else {
          document.documentElement.classList.add('dark');
          document.documentElement.classList.remove('light');
          document.documentElement.setAttribute('data-theme', 'dark');
        }
      }, theme);
      
      await page.waitForTimeout(2000);

      const screenshotName = `teacher_${theme}_${tab.name}.png`;
      await page.screenshot({ path: screenshotName, fullPage: false });
      console.log(`Saved screenshot: ${screenshotName}`);
    }

    await context.close();
  }

  await browser.close();
  console.log('\n=== Dual-Theme Visual Contrast Evaluation Completed Successfully ===');
}

runVisualEvaluation().catch(console.error);
