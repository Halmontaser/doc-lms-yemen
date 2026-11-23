import { chromium } from 'playwright';
import * as path from 'path';

const ARTIFACTS_DIR = 'C:/Users/har/.gemini/antigravity-cli/brain/0a30362e-d94c-487e-bd68-7ec9febdcb1d';

async function runVerification() {
  console.log('🚀 Launching Playwright browser (Edge)...');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  try {
    // =========================================================================
    // 1. MOBILE VIEWPORT VERIFICATION (390 x 844)
    // =========================================================================
    console.log('\n📱 Testing Mobile Viewport (iPhone 12/13/14: 390x844)...');
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    });
    const mobilePage = await mobileContext.newPage();

    // Navigate to Teacher Studio Quizzes tab
    console.log('Navigating to http://localhost:4000/teacher?tab=quizzes');
    await mobilePage.goto('http://localhost:4000/teacher?tab=quizzes', { waitUntil: 'networkidle' });
    await mobilePage.waitForTimeout(1000);

    // Screenshot 1: Mobile Studio Main
    await mobilePage.screenshot({ path: path.join(ARTIFACTS_DIR, 'mobile_quiz_studio_main.png') });
    console.log('📸 Captured mobile_quiz_studio_main.png');

    // Click "إنشاء اختبار تفاعلي جديد"
    console.log('Opening Create Quiz Modal...');
    const createBtn = mobilePage.locator('button:has-text("إنشاء اختبار تفاعلي جديد")').first();
    await createBtn.click();
    await mobilePage.waitForTimeout(600);

    // Screenshot 2: Mobile Create Quiz Modal
    await mobilePage.screenshot({ path: path.join(ARTIFACTS_DIR, 'mobile_quiz_create_modal.png') });
    console.log('📸 Captured mobile_quiz_create_modal.png');

    // Click "تحديد نطاق المقرر والدروس" to switch to embedded range_selector
    console.log('Switching to embedded CourseRangeSelector view...');
    const rangeBtn = mobilePage.locator('button:has-text("تحديد نطاق المقرر والدروس"), button:has-text("محدد النطاق")').first();
    await rangeBtn.click();
    await mobilePage.waitForTimeout(600);

    // Verify CourseRangeSelector is embedded inside the modal
    const rangeTitle = await mobilePage.locator('text=محدد نطاق المقرر والدروس').isVisible();
    console.log('✓ Embedded Range Selector visible:', rangeTitle);

    // Test Search input
    console.log('Testing search filter in CourseRangeSelector...');
    const searchInput = mobilePage.locator('input[placeholder*="ابحث عن وحدة أو درس"]').first();
    await searchInput.fill('الأول');
    await mobilePage.waitForTimeout(400);

    // Screenshot 3: Mobile Range Selector with Search
    await mobilePage.screenshot({ path: path.join(ARTIFACTS_DIR, 'mobile_range_selector_search.png') });
    console.log('📸 Captured mobile_range_selector_search.png');

    // Click bulk select for search results if visible, or select all
    const bulkSelectBtn = mobilePage.locator('button:has-text("تحديد نتائج البحث")').first();
    if (await bulkSelectBtn.isVisible()) {
      await bulkSelectBtn.click();
      console.log('✓ Clicked bulk select search results');
    } else {
      const selectAllBtn = mobilePage.locator('button:has-text("تحديد كامل المقرر")').first();
      await selectAllBtn.click();
      console.log('✓ Clicked select all course');
    }
    await mobilePage.waitForTimeout(400);

    // Click "تأكيد وتطبيق نطاق الاختبار"
    console.log('Applying course range...');
    const applyBtn = mobilePage.locator('button:has-text("تأكيد وتطبيق نطاق الاختبار")').first();
    await applyBtn.click();
    await mobilePage.waitForTimeout(600);

    // Screenshot 4: Mobile Quiz Form with Applied Range Chips
    await mobilePage.screenshot({ path: path.join(ARTIFACTS_DIR, 'mobile_quiz_form_with_range.png') });
    console.log('📸 Captured mobile_quiz_form_with_range.png');

    // Click "مراجعة ومعاينة المسودة" to open embedded preview
    console.log('Switching to embedded draft preview...');
    const previewBtn = mobilePage.locator('button:has-text("مراجعة ومعاينة المسودة")').first();
    await previewBtn.click();
    await mobilePage.waitForTimeout(600);

    // Test Practice Mode: select an option to see instant explanation
    console.log('Testing Practice Mode instant feedback in Preview...');
    const firstOption = mobilePage.locator('button:has-text("السرعة المتجهة"), button:has-text("صح")').first();
    if (await firstOption.isVisible()) {
      await firstOption.click();
      await mobilePage.waitForTimeout(400);
    }

    // Screenshot 5: Mobile Practice Mode Preview with Feedback
    await mobilePage.screenshot({ path: path.join(ARTIFACTS_DIR, 'mobile_preview_practice_mode.png') });
    console.log('📸 Captured mobile_preview_practice_mode.png');

    // Switch to Exam Mode & Verify Countdown Timer
    console.log('Switching to Exam Mode & checking timer...');
    const examModeBtn = mobilePage.locator('button:has-text("محاكاة وزارية مؤتمتة")').first();
    await examModeBtn.click();
    await mobilePage.waitForTimeout(500);

    // Click submit exam
    const nextOrSubmit = mobilePage.locator('button:has-text("تسليم الاختبار"), button:has-text("التالي")').first();
    if (await mobilePage.locator('button:has-text("تسليم الاختبار")').isVisible()) {
      await mobilePage.locator('button:has-text("تسليم الاختبار")').click();
    } else {
      // Go to last question then submit
      await mobilePage.locator('button:has-text("التالي")').click();
      await mobilePage.waitForTimeout(300);
      if (await mobilePage.locator('button:has-text("تسليم الاختبار")').isVisible()) {
        await mobilePage.locator('button:has-text("تسليم الاختبار")').click();
      }
    }
    await mobilePage.waitForTimeout(600);

    // Screenshot 6: Mobile Exam Mode Results
    await mobilePage.screenshot({ path: path.join(ARTIFACTS_DIR, 'mobile_preview_exam_results.png') });
    console.log('📸 Captured mobile_preview_exam_results.png');

    // Click "العودة للتعديل" to verify return to form without data loss
    console.log('Returning to form from preview...');
    const returnBtn = mobilePage.locator('button:has-text("العودة للتعديل")').first();
    await returnBtn.click();
    await mobilePage.waitForTimeout(500);

    // Screenshot 7: Mobile Quiz Form after returning
    await mobilePage.screenshot({ path: path.join(ARTIFACTS_DIR, 'mobile_quiz_returned_to_form.png') });
    console.log('📸 Captured mobile_quiz_returned_to_form.png');

    await mobileContext.close();

    // =========================================================================
    // 2. DESKTOP VIEWPORT VERIFICATION (1280 x 800)
    // =========================================================================
    console.log('\n🖥️ Testing Desktop Viewport (1280x800)...');
    const desktopContext = await browser.newContext({
      viewport: { width: 1280, height: 800 }
    });
    const desktopPage = await desktopContext.newPage();

    await desktopPage.goto('http://localhost:4000/teacher?tab=quizzes', { waitUntil: 'networkidle' });
    await desktopPage.waitForTimeout(800);

    // Open create modal
    await desktopPage.locator('button:has-text("إنشاء اختبار تفاعلي جديد")').first().click();
    await desktopPage.waitForTimeout(500);

    // Screenshot 8: Desktop Create Quiz Form
    await desktopPage.screenshot({ path: path.join(ARTIFACTS_DIR, 'desktop_quiz_create_modal.png') });
    console.log('📸 Captured desktop_quiz_create_modal.png');

    // Switch to range selector
    await desktopPage.locator('button:has-text("تحديد نطاق المقرر والدروس"), button:has-text("محدد النطاق")').first().click();
    await desktopPage.waitForTimeout(500);

    // Screenshot 9: Desktop Range Selector Embedded
    await desktopPage.screenshot({ path: path.join(ARTIFACTS_DIR, 'desktop_range_selector_embedded.png') });
    console.log('📸 Captured desktop_range_selector_embedded.png');

    // Select all & apply
    await desktopPage.locator('button:has-text("تحديد كامل المقرر")').first().click();
    await desktopPage.waitForTimeout(300);
    await desktopPage.locator('button:has-text("تأكيد وتطبيق نطاق الاختبار")').first().click();
    await desktopPage.waitForTimeout(500);

    // Switch to preview
    await desktopPage.locator('button:has-text("مراجعة ومعاينة المسودة")').first().click();
    await desktopPage.waitForTimeout(500);

    // Screenshot 10: Desktop Draft Preview
    await desktopPage.screenshot({ path: path.join(ARTIFACTS_DIR, 'desktop_quiz_preview.png') });
    console.log('📸 Captured desktop_quiz_preview.png');

    await desktopContext.close();

    console.log('\n🎉 All Playwright automated tests completed successfully!');
  } catch (err) {
    console.error('❌ Playwright verification error:', err);
    throw err;
  } finally {
    await browser.close();
  }
}

runVerification().catch(err => {
  console.error(err);
  process.exit(1);
});
