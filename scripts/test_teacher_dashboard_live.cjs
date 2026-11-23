const { chromium } = require('playwright');

async function testTeacherDashboardLive() {
  console.log('=== Testing Teacher Dashboard Live on http://localhost:4000 ===');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  const teacherSession = {
    access_token: 'dummy-token',
    token_type: 'bearer',
    expires_in: 9999999,
    expires_at: 9999999999,
    user: {
      id: 'teacher-demo-id-123',
      aud: 'authenticated',
      role: 'authenticated',
      email: 'teacher@lms-yemen.com',
      user_metadata: {
        role: 'teacher',
        full_name: 'أ. حسام الدين اليماني',
        specialization: 'الفيزياء',
        school_name: 'ثانوية الرواد النموذجية'
      }
    }
  };

  // 1. DESKTOP VIEWPORT (1366 x 768)
  const desktopContext = await browser.newContext({
    viewport: { width: 1366, height: 768 }
  });
  const desktopPage = await desktopContext.newPage();

  desktopPage.on('console', msg => {
    if (msg.type() === 'error') {
      console.error('[DESKTOP ERROR]:', msg.text());
    }
  });
  desktopPage.on('pageerror', err => console.error('[DESKTOP PAGE ERROR]:', err.message));

  console.log('1. Injecting teacher auth session...');
  await desktopPage.goto('http://localhost:4000/auth', { waitUntil: 'domcontentloaded' });
  await desktopPage.evaluate((session) => {
    localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(session));
  }, teacherSession);

  // A. Desktop Overview / Courses
  console.log('2. Navigating to Teacher Dashboard (Overview / Courses)...');
  await desktopPage.goto('http://localhost:4000/teacher-dashboard?tab=courses', { waitUntil: 'networkidle', timeout: 25000 });
  await desktopPage.waitForTimeout(2000);
  await desktopPage.screenshot({ path: 'teacher_desktop_courses.png', fullPage: false });
  console.log('Saved: teacher_desktop_courses.png');

  // B. Desktop Lesson Planner
  console.log('3. Navigating to Lesson Planner tab...');
  await desktopPage.goto('http://localhost:4000/teacher-dashboard?tab=preparation', { waitUntil: 'networkidle', timeout: 25000 });
  await desktopPage.waitForTimeout(2000);
  await desktopPage.screenshot({ path: 'teacher_desktop_prep.png', fullPage: false });
  console.log('Saved: teacher_desktop_prep.png');

  // C. Desktop Quiz Studio
  console.log('4. Navigating to Quiz Studio tab...');
  await desktopPage.goto('http://localhost:4000/teacher-dashboard?tab=exams', { waitUntil: 'networkidle', timeout: 25000 });
  await desktopPage.waitForTimeout(2000);
  await desktopPage.screenshot({ path: 'teacher_desktop_exams.png', fullPage: false });
  console.log('Saved: teacher_desktop_exams.png');

  // D. Desktop Classes & Students
  console.log('5. Navigating to Classes & Students...');
  await desktopPage.goto('http://localhost:4000/teacher-dashboard?tab=classes', { waitUntil: 'networkidle', timeout: 25000 });
  await desktopPage.waitForTimeout(1500);
  await desktopPage.screenshot({ path: 'teacher_desktop_classes.png', fullPage: false });
  console.log('Saved: teacher_desktop_classes.png');

  await desktopContext.close();

  // 2. MOBILE VIEWPORT (375 x 812 - iPhone X/12)
  console.log('6. Testing Mobile Viewport...');
  const mobileContext = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true
  });
  const mobilePage = await mobileContext.newPage();

  mobilePage.on('console', msg => {
    if (msg.type() === 'error') {
      console.error('[MOBILE ERROR]:', msg.text());
    }
  });
  mobilePage.on('pageerror', err => console.error('[MOBILE PAGE ERROR]:', err.message));

  await mobilePage.goto('http://localhost:4000/auth', { waitUntil: 'domcontentloaded' });
  await mobilePage.evaluate((session) => {
    localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(session));
  }, teacherSession);

  // A. Mobile Overview
  await mobilePage.goto('http://localhost:4000/teacher-dashboard?tab=courses', { waitUntil: 'networkidle', timeout: 25000 });
  await mobilePage.waitForTimeout(2000);
  await mobilePage.screenshot({ path: 'teacher_mobile_courses.png', fullPage: false });
  console.log('Saved: teacher_mobile_courses.png');

  // B. Mobile Exams
  await mobilePage.goto('http://localhost:4000/teacher-dashboard?tab=exams', { waitUntil: 'networkidle', timeout: 25000 });
  await mobilePage.waitForTimeout(2000);
  await mobilePage.screenshot({ path: 'teacher_mobile_exams.png', fullPage: false });
  console.log('Saved: teacher_mobile_exams.png');

  await mobileContext.close();
  await browser.close();
  console.log('=== All Live UI Tests & Screenshots Completed Successfully ===');
}

testTeacherDashboardLive().catch(console.error);
