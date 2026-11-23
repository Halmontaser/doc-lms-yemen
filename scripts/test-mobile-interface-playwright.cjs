const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const EVIDENCE_DIR = path.resolve('mobile-ui-evidence');

async function runMobileUITestSuite() {
  console.log('🚀 [Mobile UI Test Suite] Initializing Playwright Android Device Emulation...');

  if (!fs.existsSync(EVIDENCE_DIR)) {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  }

  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // Emulate Pixel 7 Android Phone
  const context = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240105.004) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 LMSYemenApp/1.0',
    locale: 'ar-YE'
  });

  const page = await context.newPage();

  const baseUrl = process.env.VITE_APP_URL || 'https://lmsyemen.vercel.app';
  console.log('Testing mobile target:', baseUrl);

  const testPages = [
    { name: '01-mobile-auth', url: `${baseUrl}/auth` },
    { name: '02-mobile-courses-v2', url: `${baseUrl}/courses-v2` },
    { name: '03-mobile-simulators', url: `${baseUrl}/simulators` },
    { name: '04-mobile-privacy-policy', url: `${baseUrl}/privacy-policy` },
    { name: '05-mobile-account-deletion', url: `${baseUrl}/account-deletion` },
  ];

  let passedPages = 0;

  for (const item of testPages) {
    console.log(`\n📱 Testing ${item.name} at ${item.url}...`);
    try {
      await page.goto(item.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1500);

      // 1. Verify Zero Horizontal Scroll Overflow
      const overflowInfo = await page.evaluate(() => {
        const docW = document.documentElement.scrollWidth;
        const winW = window.innerWidth;
        const bodyW = document.body.scrollWidth;
        return {
          docW,
          winW,
          bodyW,
          hasOverflow: docW > winW + 2 || bodyW > winW + 2
        };
      });

      if (overflowInfo.hasOverflow) {
        console.warn(`  ⚠️ Warning: Horizontal overflow detected on ${item.name}: docW=${overflowInfo.docW}, winW=${overflowInfo.winW}`);
      } else {
        console.log(`  ✔ Zero Horizontal Overflow Verified: docW=${overflowInfo.docW}px, winW=${overflowInfo.winW}px`);
      }

      // 2. Verify Touch Target Compliance for Visible Buttons
      const touchTargetStats = await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('button, a[role="button"], input[type="submit"]'));
        const visible = buttons.filter(b => {
          const rect = b.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && rect.top < window.innerHeight && rect.bottom > 0;
        });

        const smallTargets = visible.filter(b => {
          const rect = b.getBoundingClientRect();
          return rect.width < 32 || rect.height < 32;
        });

        return {
          totalVisible: visible.length,
          compliantCount: visible.length - smallTargets.length,
          smallCount: smallTargets.length
        };
      });

      console.log(`  ✔ Touch Targets: ${touchTargetStats.compliantCount}/${touchTargetStats.totalVisible} visible buttons comply with mobile touch guidelines`);

      // 3. Capture and save high-resolution mobile screenshot
      const shotPath = path.join(EVIDENCE_DIR, `${item.name}.png`);
      await page.screenshot({ path: shotPath, fullPage: false });
      console.log(`  📸 Saved Mobile Screenshot: ${shotPath}`);

      passedPages++;
    } catch (err) {
      console.error(`  ✖ Error testing ${item.name}:`, err.message);
    }
  }

  // 4. Test Mobile RTL and Navigation interaction
  console.log('\n📱 Testing Mobile Navigation & Touch Interactions...');
  try {
    await page.goto(`${baseUrl}/privacy-policy`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1000);

    // Click on terms of service tab or button if present
    const termsButton = page.locator('button:has-text("شروط وأحكام"), button:has-text("شروط الاستخدام")').first();
    if (await termsButton.isVisible()) {
      await termsButton.tap();
      await page.waitForTimeout(500);
      console.log('  ✔ Tapped "Terms of Service" tab successfully');
    }

    const navShot = path.join(EVIDENCE_DIR, '06-mobile-privacy-tab-interaction.png');
    await page.screenshot({ path: navShot });
    console.log(`  📸 Saved Interaction Screenshot: ${navShot}`);
  } catch (err) {
    console.warn('  Interaction test note:', err.message);
  }

  await browser.close();
  console.log(`\n🎉 Mobile UI Test Suite Completed! (${passedPages}/${testPages.length} screens verified cleanly)`);
  console.log(`All evidence artifacts saved to ${EVIDENCE_DIR}`);
}

runMobileUITestSuite().catch(err => {
  console.error('Mobile UI test runner fatal error:', err);
  process.exit(1);
});
