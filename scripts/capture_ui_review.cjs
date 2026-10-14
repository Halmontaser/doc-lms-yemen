const { chromium } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

async function main() {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
  } catch (e) {
    try {
      browser = await chromium.launch({ channel: 'chrome', headless: true });
    } catch (e2) {
      console.log('Falling back to default chromium or skipping launch');
      throw e2;
    }
  }
  
  // 1. Mobile View (iPhone 12/13/14 size: 390x844 or 375x812)
  const mobileContext = await browser.newContext({
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  
  const mobilePage = await mobileContext.newPage();
  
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
        specialization: "فيزياء"
      }
    }
  };

  // Mock teacher profile in localStorage
  await mobilePage.addInitScript((auth) => {
    localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(auth));
    localStorage.setItem('teacher_portal_assigned_courses', JSON.stringify(['ph10p1', 'ph11p1', 'ph12p1']));
  }, mockAuthData);

  console.log('Navigating to /teacher-dashboard on mobile...');
  await mobilePage.goto('http://localhost:4000/teacher-dashboard', { waitUntil: 'networkidle', timeout: 30000 });
  await mobilePage.waitForTimeout(2000);
  await mobilePage.screenshot({ path: 'review_mobile_teacher_topbar.png', fullPage: false });
  console.log('Saved review_mobile_teacher_topbar.png');

  // Test courses tab on mobile
  await mobilePage.goto('http://localhost:4000/teacher-dashboard?tab=courses', { waitUntil: 'networkidle', timeout: 30000 });
  await mobilePage.waitForTimeout(1500);
  await mobilePage.screenshot({ path: 'review_mobile_teacher_courses.png', fullPage: false });
  console.log('Saved review_mobile_teacher_courses.png');

  // Test lesson-planner tab on mobile
  await mobilePage.goto('http://localhost:4000/teacher-dashboard?tab=lesson-planner', { waitUntil: 'networkidle', timeout: 30000 });
  await mobilePage.waitForTimeout(1500);
  await mobilePage.screenshot({ path: 'review_mobile_teacher_planner.png', fullPage: false });
  console.log('Saved review_mobile_teacher_planner.png');

  // Test quiz-studio tab on mobile
  await mobilePage.goto('http://localhost:4000/teacher-dashboard?tab=quiz-studio', { waitUntil: 'networkidle', timeout: 30000 });
  await mobilePage.waitForTimeout(1500);
  await mobilePage.screenshot({ path: 'review_mobile_teacher_quiz_studio.png', fullPage: false });
  console.log('Saved review_mobile_teacher_quiz_studio.png');

  // 2. Desktop View (1280x800)
  const desktopContext = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  const desktopPage = await desktopContext.newPage();
  await desktopPage.addInitScript((auth) => {
    localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(auth));
    localStorage.setItem('teacher_portal_assigned_courses', JSON.stringify(['ph10p1', 'ph11p1', 'ph12p1']));
  }, mockAuthData);

  console.log('Navigating to /teacher-dashboard on desktop...');
  await desktopPage.goto('http://localhost:4000/teacher-dashboard?tab=quiz-studio', { waitUntil: 'networkidle', timeout: 30000 });
  await desktopPage.waitForTimeout(1500);
  await desktopPage.screenshot({ path: 'review_desktop_teacher_quiz_studio.png', fullPage: false });
  console.log('Saved review_desktop_teacher_quiz_studio.png');

  // Desktop lesson planner
  await desktopPage.goto('http://localhost:4000/teacher-dashboard?tab=lesson-planner', { waitUntil: 'networkidle', timeout: 30000 });
  await desktopPage.waitForTimeout(1500);
  await desktopPage.screenshot({ path: 'review_desktop_teacher_planner.png', fullPage: false });
  console.log('Saved review_desktop_teacher_planner.png');

  // 3. Test Dashboard (main student / user dashboard) on mobile & desktop
  console.log('Navigating to /dashboard on mobile...');
  await mobilePage.goto('http://localhost:4000/dashboard', { waitUntil: 'networkidle', timeout: 30000 });
  await mobilePage.waitForTimeout(1500);
  await mobilePage.screenshot({ path: 'review_mobile_dashboard_topbar.png', fullPage: false });
  console.log('Saved review_mobile_dashboard_topbar.png');

  await browser.close();
  console.log('UI review screenshots complete!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
