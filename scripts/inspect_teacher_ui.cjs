const { chromium } = require('playwright');
const fs = require('fs');

async function inspectTeacherUI() {
  console.log('=== Inspecting Teacher Dashboard on http://localhost:4000/teacher-dashboard ===');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  
  // 1. Desktop View
  const desktopContext = await browser.newContext({
    viewport: { width: 1366, height: 768 }
  });
  const desktopPage = await desktopContext.newPage();

  desktopPage.on('console', msg => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      console.log(`[DESKTOP CONSOLE ${msg.type().toUpperCase()}]:`, msg.text());
    }
  });
  desktopPage.on('pageerror', err => console.error('[DESKTOP PAGE ERROR]:', err.message));

  try {
    await desktopPage.goto('http://localhost:4000/teacher-dashboard', { waitUntil: 'networkidle', timeout: 20000 });
  } catch (e) {
    console.log('Navigated with:', e.message);
  }

  await desktopPage.waitForTimeout(2000);
  await desktopPage.screenshot({ path: 'teacher_dashboard_desktop_live.png', fullPage: false });
  console.log('Saved: teacher_dashboard_desktop_live.png');

  // Navigate to exams tab
  try {
    await desktopPage.goto('http://localhost:4000/teacher-dashboard?tab=exams', { waitUntil: 'networkidle', timeout: 20000 });
    await desktopPage.waitForTimeout(2000);
    await desktopPage.screenshot({ path: 'teacher_dashboard_exams_live.png', fullPage: false });
    console.log('Saved: teacher_dashboard_exams_live.png');
  } catch (e) {
    console.log('Exams navigation error:', e.message);
  }

  // Navigate to preparation tab
  try {
    await desktopPage.goto('http://localhost:4000/teacher-dashboard?tab=preparation', { waitUntil: 'networkidle', timeout: 20000 });
    await desktopPage.waitForTimeout(2000);
    await desktopPage.screenshot({ path: 'teacher_dashboard_prep_live.png', fullPage: false });
    console.log('Saved: teacher_dashboard_prep_live.png');
  } catch (e) {
    console.log('Prep navigation error:', e.message);
  }

  await desktopContext.close();

  // 2. Mobile View
  const mobileContext = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true
  });
  const mobilePage = await mobileContext.newPage();

  mobilePage.on('console', msg => {
    if (msg.type() === 'error') {
      console.log(`[MOBILE CONSOLE ERROR]:`, msg.text());
    }
  });
  mobilePage.on('pageerror', err => console.error('[MOBILE PAGE ERROR]:', err.message));

  try {
    await mobilePage.goto('http://localhost:4000/teacher-dashboard', { waitUntil: 'networkidle', timeout: 20000 });
  } catch (e) {
    console.log('Mobile navigated with:', e.message);
  }

  await mobilePage.waitForTimeout(2000);
  await mobilePage.screenshot({ path: 'teacher_dashboard_mobile_live.png', fullPage: false });
  console.log('Saved: teacher_dashboard_mobile_live.png');

  await mobileContext.close();
  await browser.close();
  console.log('=== Inspection Complete ===');
}

inspectTeacherUI().catch(console.error);
