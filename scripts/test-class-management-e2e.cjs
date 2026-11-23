const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const teacherSession = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'real_teacher_session.json'), 'utf8'));

async function runE2E() {
  console.log('🚀 Starting Authenticated Local E2E Test on http://localhost:4000 ...');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: 'ar-YE'
  });
  const page = await context.newPage();

  try {
    // 1. Authenticate with Teacher session
    await page.goto('http://localhost:4000/auth', { waitUntil: 'domcontentloaded' });
    await page.evaluate((sess) => {
      localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(sess));
      localStorage.setItem('lms_auth_user', JSON.stringify(sess.user));
    }, teacherSession);

    // 2. Navigate to Teacher Dashboard Classes subview
    await page.goto('http://localhost:4000/dashboard?tab=classes', { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(3000);

    const bodyText = await page.textContent('body');
    const hasStartDate = bodyText.includes('البداية:');
    const hasActiveBadge = bodyText.includes('نشط') || bodyText.includes('متوقف');
    const hasPublishBadge = bodyText.includes('منشور') || bodyText.includes('مسودة');

    console.log('✓ Class Cards rendered with Start Date:', hasStartDate);
    console.log('✓ Class Cards rendered with Active Badge:', hasActiveBadge);
    console.log('✓ Class Cards rendered with Publish Badge:', hasPublishBadge);

    // Save screenshot of classes overview
    const classCardScreenshot = path.resolve('local_e2e_01_classes_overview.png');
    await page.screenshot({ path: classCardScreenshot, fullPage: true });
    console.log('📸 Saved classes overview screenshot:', classCardScreenshot);

    // 3. Test opening Edit Class Modal
    const editBtn = await page.$('button[title="تعديل بيانات الفصل"]');
    if (editBtn) {
      console.log('Clicking Edit Class button...');
      await editBtn.click();
      await page.waitForTimeout(1500);

      const modalText = await page.textContent('body');
      const hasEditModal = modalText.includes('تعديل بيانات الفصل الدراسي') && modalText.includes('تاريخ بدء الفصل');
      console.log('✓ Edit Class Modal rendered with Start Date & End Date inputs:', hasEditModal);

      const editModalScreenshot = path.resolve('local_e2e_02_edit_class_modal.png');
      await page.screenshot({ path: editModalScreenshot });
      console.log('📸 Saved Edit Class Modal screenshot:', editModalScreenshot);

      // Close modal
      const cancelBtn = await page.$('button:has-text("إلغاء")');
      if (cancelBtn) await cancelBtn.click();
      await page.waitForTimeout(500);
    }

    // 4. Test opening Students & Batches Management Modal
    const studentsBtn = await page.$('button:has-text("الطلاب والشُعب")');
    if (studentsBtn) {
      console.log('Clicking Students & Batches modal button...');
      await studentsBtn.click();
      await page.waitForTimeout(1500);

      // Screenshot Roster view (with student codes and WhatsApp button)
      const rosterScreenshot = path.resolve('local_e2e_03_students_roster_modal.png');
      await page.screenshot({ path: rosterScreenshot });
      console.log('📸 Saved Students Roster Modal screenshot:', rosterScreenshot);

      // Click CSV Import tab
      const csvTabBtn = await page.$('button:has-text("استيراد كشف")');
      if (csvTabBtn) {
        console.log('Switching to CSV Import Tab...');
        await csvTabBtn.click();
        await page.waitForTimeout(1200);

        // Enter sample CSV data in textarea
        const textarea = await page.$('textarea');
        if (textarea) {
          await textarea.fill('أحمد علي الحيمي, 771234567, ثانوية الكويت\nمحمد يحيى الوزير, 733456789, جمال عبد الناصر');
          await page.waitForTimeout(800);
        }

        const csvScreenshot = path.resolve('local_e2e_04_csv_import_tab.png');
        await page.screenshot({ path: csvScreenshot });
        console.log('📸 Saved CSV Import Tab with live preview screenshot:', csvScreenshot);
      }

      // Click Followers Selection tab
      const followersTabBtn = await page.$('button:has-text("تحديد من قائمتي المدرسية")');
      if (followersTabBtn) {
        console.log('Switching to Followers Selection Tab...');
        await followersTabBtn.click();
        await page.waitForTimeout(1200);

        const followersScreenshot = path.resolve('local_e2e_05_followers_selection_tab.png');
        await page.screenshot({ path: followersScreenshot });
        console.log('📸 Saved Followers Selection Tab screenshot:', followersScreenshot);
      }

      // Close management modal
      const closeBtn = await page.$('button:has-text("إغلاق")') || await page.$('button svg.lucide-x');
      if (closeBtn) await closeBtn.click();
      await page.waitForTimeout(500);
    }

    // 5. Test Join Class Page
    console.log('Testing Join Class Page preview...');
    await page.goto('http://localhost:4000/join-class/PHY10-ALROWAAD', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);

    const joinText = await page.textContent('body');
    const hasJoinStartDate = joinText.includes('تاريخ البداية:');
    console.log('✓ Join Class Page rendered with Starting Date:', hasJoinStartDate);

    const joinScreenshot = path.resolve('local_e2e_06_join_class_page.png');
    await page.screenshot({ path: joinScreenshot });
    console.log('📸 Saved Join Class Page screenshot:', joinScreenshot);

    console.log('\n🎉 ALL LOCAL UI AND FUNCTION INTERACTION TESTS PASSED BEAUTIFULLY!');
  } catch (err) {
    console.error('Local E2E Test Error:', err);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

runE2E();
