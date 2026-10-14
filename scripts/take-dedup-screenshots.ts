import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({ viewport: { width: 1366, height: 850 } });
  const page = await context.newPage();

  const destDir = 'C:/Users/har/.gemini/antigravity-cli/brain/ac2a4380-72ae-4f78-bcec-b52b80353f4f';

  // 1. Capture Course Cards Catalog via 1-click guest
  console.log('Navigating to /auth...');
  await page.goto('http://localhost:4000/auth', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  const guestBtn = page.locator('button:has-text("الدخول كـ طالب زائر")');
  await guestBtn.click();
  await page.waitForTimeout(2000);

  await page.screenshot({ path: `${destDir}/dedup_course_cards.png` });
  console.log('Saved dedup_course_cards.png');

  // 2. Open first course & first lesson to capture clean lesson view
  console.log('Navigating to lesson...');
  await page.goto('http://localhost:4000/courses-v2/nhw11p2/u1/l1', { waitUntil: 'networkidle' });
  try {
    await page.waitForSelector('text=الاستكشاف والتعلم', { timeout: 20000 });
  } catch (_) {
    await page.waitForTimeout(4000);
  }

  await page.screenshot({ path: `${destDir}/dedup_lesson_view.png` });
  console.log('Saved dedup_lesson_view.png');

  await browser.close();
  console.log('Screenshots captured successfully!');
}

main().catch(console.error);
