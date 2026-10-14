import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  
  const destDir = 'C:/Users/har/.gemini/antigravity-cli/brain/ac2a4380-72ae-4f78-bcec-b52b80353f4f';

  // 1. Desktop Viewport (1366x850)
  console.log('Capturing Desktop Courses V2 with Animated Motivation Cards...');
  const desktopContext = await browser.newContext({ viewport: { width: 1366, height: 850 } });
  const desktopPage = await desktopContext.newPage();

  // Login as 1-click guest to see full catalog and motivation cards
  await desktopPage.goto('http://localhost:4000/auth', { waitUntil: 'networkidle' });
  await desktopPage.waitForTimeout(500);

  const guestBtn = desktopPage.locator('button:has-text("الدخول كـ طالب زائر")');
  await guestBtn.click();
  await desktopPage.waitForTimeout(2000);

  await desktopPage.screenshot({ path: `${destDir}/desktop_motivation_cards.png` });
  console.log('Saved desktop_motivation_cards.png');
  await desktopContext.close();

  // 2. Mobile Viewport (390x844 - iPhone 14 style)
  console.log('Capturing Mobile View of Courses V2...');
  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const mobilePage = await mobileContext.newPage();

  await mobilePage.goto('http://localhost:4000/auth', { waitUntil: 'networkidle' });
  await mobilePage.waitForTimeout(500);
  const mobileGuestBtn = mobilePage.locator('button:has-text("الدخول كـ طالب زائر")');
  await mobileGuestBtn.click();
  await mobilePage.waitForTimeout(2000);

  await mobilePage.screenshot({ path: `${destDir}/mobile_motivation_cards.png` });
  console.log('Saved mobile_motivation_cards.png');
  await mobileContext.close();

  await browser.close();
  console.log('All screenshots captured successfully!');
}

main().catch(console.error);
