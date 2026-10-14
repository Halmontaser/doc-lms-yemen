import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  console.log('Navigating to /auth...');
  await page.goto('http://localhost:4000/auth', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  const destDir = 'C:/Users/har/.gemini/antigravity-cli/brain/ac2a4380-72ae-4f78-bcec-b52b80353f4f';
  await page.screenshot({ path: `${destDir}/clean_yemen_auth_desktop.png` });
  console.log('Saved clean_yemen_auth_desktop.png');

  const signUpBtn = page.locator('button:has-text("إنشاء حساب")');
  await signUpBtn.click();
  await page.waitForTimeout(600);

  await page.screenshot({ path: `${destDir}/clean_student_signup_desktop.png` });
  console.log('Saved clean_student_signup_desktop.png');

  await browser.close();
  console.log('Done!');
}

main().catch(console.error);
