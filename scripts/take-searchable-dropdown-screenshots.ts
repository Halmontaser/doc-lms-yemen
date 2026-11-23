import { chromium } from 'playwright';
import * as path from 'path';

const ARTIFACTS_DIR = 'C:/Users/har/.gemini/antigravity-cli/brain/ac2a4380-72ae-4f78-bcec-b52b80353f4f';

async function capture() {
  console.log('🚀 Launching Playwright browser...');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  try {
    // 1. DESKTOP VIEWPORT
    console.log('\n🖥️ Testing Desktop (1280x800)...');
    const desktopContext = await browser.newContext({
      viewport: { width: 1280, height: 800 }
    });
    const desktopPage = await desktopContext.newPage();

    console.log('Navigating to http://localhost:4000/teacher?tab=quizzes');
    await desktopPage.goto('http://localhost:4000/teacher?tab=quizzes', { waitUntil: 'networkidle' });
    await desktopPage.waitForTimeout(1000);

    // Click "إنشاء اختبار تفاعلي جديد"
    console.log('Opening Create Quiz Modal...');
    const createBtn = desktopPage.locator('button:has-text("إنشاء اختبار تفاعلي جديد")').first();
    if (await createBtn.isVisible()) {
      await createBtn.click();
      await desktopPage.waitForTimeout(800);
    }

    // Find and click the Course SearchableDropdown
    console.log('Interacting with Course SearchableDropdown...');
    const courseDropdownBtn = desktopPage.locator('button[aria-haspopup="listbox"]').first();
    await courseDropdownBtn.click();
    await desktopPage.waitForTimeout(400);

    // Type "فيزياء" in the search input
    const searchInput = desktopPage.locator('input[placeholder*="ابحث باسم المادة أو الصف"]').first();
    if (await searchInput.isVisible()) {
      await searchInput.fill('فيزياء');
      await desktopPage.waitForTimeout(500);
    }

    // Capture Desktop Dropdown with live search
    await desktopPage.screenshot({
      path: path.join(ARTIFACTS_DIR, 'desktop_searchable_dropdown_course.png'),
      fullPage: false
    });
    console.log('📸 Captured desktop_searchable_dropdown_course.png');

    // Click on the first filtered course option
    const firstOption = desktopPage.locator('[role="listbox"] button').first();
    if (await firstOption.isVisible()) {
      await firstOption.click();
      await desktopPage.waitForTimeout(800);
    }

    // Scroll down to Question 1 to inspect the Per-Question Curriculum Linker
    const questionLinker = desktopPage.locator('text=ربط السؤال بدرس منهجي محدد').first();
    if (await questionLinker.isVisible()) {
      await questionLinker.scrollIntoViewIfNeeded();
      await desktopPage.waitForTimeout(400);
    }

    // Capture Question Curriculum Linker
    await desktopPage.screenshot({
      path: path.join(ARTIFACTS_DIR, 'desktop_question_curriculum_linker.png'),
      fullPage: false
    });
    console.log('📸 Captured desktop_question_curriculum_linker.png');

    // Click "مراجعة ومعاينة المسودة"
    console.log('Opening In-Memory Preview Mode...');
    const previewBtn = desktopPage.locator('button:has-text("مراجعة ومعاينة المسودة")').first();
    if (await previewBtn.isVisible()) {
      await previewBtn.click();
      await desktopPage.waitForTimeout(800);

      // Capture In-Memory Preview
      await desktopPage.screenshot({
        path: path.join(ARTIFACTS_DIR, 'desktop_quiz_preview_badges.png'),
        fullPage: false
      });
      console.log('📸 Captured desktop_quiz_preview_badges.png');
    }

    await desktopContext.close();

    // 2. MOBILE VIEWPORT (390 x 844)
    console.log('\n📱 Testing Mobile (iPhone: 390x844)...');
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    });
    const mobilePage = await mobileContext.newPage();

    await mobilePage.goto('http://localhost:4000/teacher?tab=quizzes', { waitUntil: 'networkidle' });
    await mobilePage.waitForTimeout(800);

    const mobileCreateBtn = mobilePage.locator('button:has-text("إنشاء اختبار تفاعلي جديد")').first();
    if (await mobileCreateBtn.isVisible()) {
      await mobileCreateBtn.click();
      await mobilePage.waitForTimeout(600);
    }

    // Open first searchable dropdown
    const mobileDropdownBtn = mobilePage.locator('button[aria-haspopup="listbox"]').first();
    if (await mobileDropdownBtn.isVisible()) {
      await mobileDropdownBtn.click();
      await mobilePage.waitForTimeout(400);

      const mobileSearchInput = mobilePage.locator('input[placeholder*="ابحث باسم المادة أو الصف"]').first();
      if (await mobileSearchInput.isVisible()) {
        await mobileSearchInput.fill('كيمياء');
        await mobilePage.waitForTimeout(400);
      }
    }

    // Capture Mobile Dropdown
    await mobilePage.screenshot({
      path: path.join(ARTIFACTS_DIR, 'mobile_searchable_dropdown.png'),
      fullPage: false
    });
    console.log('📸 Captured mobile_searchable_dropdown.png');

    await mobileContext.close();
    console.log('\n✅ All screenshots captured successfully!');
  } catch (err) {
    console.error('Screenshot capture failed:', err);
  } finally {
    await browser.close();
  }
}

capture();
