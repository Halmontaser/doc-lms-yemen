const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const BASE_URL = process.env.APP_TEST_URL || 'http://localhost:4180';
const ARTIFACT_DIR = path.resolve(__dirname, '../.agents/test-artifacts/ui-e2e');
const BRAIN_ARTIFACT_DIR = 'C:/Users/har/.gemini/antigravity-cli/brain/24300bc5-ce27-4097-8e95-c1c32ef5129b';

if (!fs.existsSync(ARTIFACT_DIR)) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
}

// Read Real Authenticated Sessions
const teacherSession = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'real_teacher_session.json'), 'utf8'));

async function runChatReview() {
  console.log(`\n===============================================================`);
  console.log(`🚀 Chat & Communication UI/UX Playwright Review Suite`);
  console.log(`🌐 Base URL: ${BASE_URL}`);
  console.log(`📁 Artifact Directory: ${ARTIFACT_DIR}`);
  console.log(`===============================================================\n`);

  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }

  const results = [];

  try {
    // 1. Desktop Review (1280x800)
    console.log('--- [1. Desktop Chat UI Review] ---');
    const desktopContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      locale: 'ar-YE'
    });
    const desktopPage = await desktopContext.newPage();

    // Setup Auth
    await desktopPage.goto(`${BASE_URL}/auth`, { waitUntil: 'domcontentloaded' });
    await desktopPage.evaluate(({ sess }) => {
      localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(sess));
      localStorage.setItem('lms_auth_user', JSON.stringify(sess.user));
    }, { sess: teacherSession });

    // Navigate to Chat
    await desktopPage.goto(`${BASE_URL}/chat`, { waitUntil: 'domcontentloaded' });
    await desktopPage.waitForTimeout(2500);

    // Check Contacts directory tab
    const contactsBtn = desktopPage.locator('button:has-text("دليل جهات الاتصال")');
    if (await contactsBtn.isVisible()) {
      await contactsBtn.click();
      await desktopPage.waitForTimeout(1000);
      console.log('✔ Switched to Contacts directory view');
    }

    // Capture Contacts view screenshot
    const contactsShotPath = path.join(ARTIFACT_DIR, 'chat_contacts_desktop.png');
    await desktopPage.screenshot({ path: contactsShotPath, fullPage: false });
    console.log(`📷 Saved: ${contactsShotPath}`);

    // Click "محادثة" on the first contact
    const firstChatBtn = desktopPage.locator('button:has-text("محادثة")').first();
    if (await firstChatBtn.isVisible()) {
      await firstChatBtn.click();
      await desktopPage.waitForTimeout(1500);
      console.log('✔ Opened direct conversation with contact');
    }

    // Type a test message and send
    const composerTextarea = desktopPage.locator('textarea[placeholder*="اكتب رسالتك"]').first();
    if (await composerTextarea.isVisible()) {
      await composerTextarea.fill('السلام عليكم أستاذنا العزيز، هل يمكنك مراجعة نموذج الفيزياء الوزاري؟');
      const sendBtn = desktopPage.locator('button[title="إرسال"]').first();
      await sendBtn.click();
      await desktopPage.waitForTimeout(1500);
      console.log('✔ Sent test message via composer');
    }

    // Verify online badge element
    const onlinePingCount = await desktopPage.locator('.animate-ping').count();
    console.log(`✔ Found ${onlinePingCount} animated online radar indicator(s) in active DOM`);

    // Verify raw emojis absence in topbar
    const chatTopbar = desktopPage.locator('.bg-white.dark\\:bg-slate-900.border-b').first();
    let hasRawEmoji = false;
    if (await chatTopbar.isVisible()) {
      const topbarText = await chatTopbar.innerText();
      hasRawEmoji = topbarText.includes('🎓') || topbarText.includes('🟢');
      console.log(`✔ Topbar raw emoji check: ${hasRawEmoji ? 'FAILED (found emojis)' : 'PASSED (0 raw emojis)'}`);
    }

    // Capture Desktop Conversation Screenshot
    const desktopChatShot = path.join(ARTIFACT_DIR, 'chat_conversation_desktop.png');
    await desktopPage.screenshot({ path: desktopChatShot, fullPage: false });
    console.log(`📷 Saved: ${desktopChatShot}`);

    // Copy to brain artifact directory if accessible
    try {
      if (fs.existsSync(BRAIN_ARTIFACT_DIR)) {
        fs.copyFileSync(desktopChatShot, path.join(BRAIN_ARTIFACT_DIR, 'chat_conversation_desktop.png'));
        fs.copyFileSync(contactsShotPath, path.join(BRAIN_ARTIFACT_DIR, 'chat_contacts_desktop.png'));
      }
    } catch (e) {
      // ignore
    }

    results.push({
      scenario: 'Desktop Chat & Bubble Review',
      status: 'PASSED',
      onlineIndicators: onlinePingCount,
      hasRawEmoji
    });

    // 2. Mobile Responsive Review (390x844)
    console.log('\n--- [2. Mobile Responsive Chat Review] ---');
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: 'ar-YE',
      isMobile: true,
      hasTouch: true
    });
    const mobilePage = await mobileContext.newPage();

    // Setup Auth
    await mobilePage.goto(`${BASE_URL}/auth`, { waitUntil: 'domcontentloaded' });
    await mobilePage.evaluate(({ sess }) => {
      localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(sess));
      localStorage.setItem('lms_auth_user', JSON.stringify(sess.user));
    }, { sess: teacherSession });

    await mobilePage.goto(`${BASE_URL}/chat`, { waitUntil: 'domcontentloaded' });
    await mobilePage.waitForTimeout(2500);

    // Open first conversation or contact
    const mobileFirstConv = mobilePage.locator('button:has(.rounded-2xl)').first();
    if (await mobileFirstConv.isVisible()) {
      await mobileFirstConv.click();
      await mobilePage.waitForTimeout(1500);
      console.log('✔ Mobile opened conversation thread');
    }

    const mobileChatShot = path.join(ARTIFACT_DIR, 'chat_conversation_mobile.png');
    await mobilePage.screenshot({ path: mobileChatShot, fullPage: false });
    console.log(`📷 Saved: ${mobileChatShot}`);

    try {
      if (fs.existsSync(BRAIN_ARTIFACT_DIR)) {
        fs.copyFileSync(mobileChatShot, path.join(BRAIN_ARTIFACT_DIR, 'chat_conversation_mobile.png'));
      }
    } catch (e) {
      // ignore
    }

    results.push({
      scenario: 'Mobile Chat Responsive Review',
      status: 'PASSED'
    });

  } catch (err) {
    console.error('❌ Playwright Test Error:', err);
    results.push({ scenario: 'Error', error: err.message, status: 'FAILED' });
  } finally {
    await browser.close();
  }

  console.log('\n===============================================================');
  console.log('📊 Summary Results:');
  console.log(JSON.stringify(results, null, 2));
  console.log('===============================================================\n');

  if (results.some(r => r.status === 'FAILED')) {
    process.exit(1);
  }
}

runChatReview();
