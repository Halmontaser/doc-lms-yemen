const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const appDir = __dirname;
const htmlFile = path.join(appDir, 'template-preview.html');
const shotDir = path.join(appDir, 'preview-screens');
fs.mkdirSync(shotDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 640 }, deviceScaleFactor: 1 });
  const failures = [];
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  // Keep the test fast and offline: block Google Fonts requests.
  await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://www.youtube.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>YouTube player stub</body></html>' }));
  await page.route('https://phet.colorado.edu/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>PhET simulation stub</body></html>' }));
  await page.route('https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>HTML lesson stub</body></html>' }));

  await page.goto('file:///' + htmlFile.replace(/\\/g, '/'), { waitUntil: 'load', timeout: 30000 });
  await page.waitForSelector('.phone', { timeout: 15000 });

  const check = (cond, label) => { if (cond) { console.log('PASS', label); } else { failures.push(label); console.log('FAIL', label); } };

  // Student defaults
  check(await page.locator('#screen-home').evaluate((el) => el.classList.contains('active')), 'Student home is active by default');
  check((await page.locator('#bottomnav .nav-item').count()) === 4, 'Student bottom nav has 4 items');
  check(await page.locator('#bottomnav').isVisible(), 'Student bottom nav is visible');

  // No horizontal page overflow
  const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(pageOverflow <= 2, 'Page has no horizontal overflow (delta=' + pageOverflow + ')');

  // Screenshot: student home
  await page.screenshot({ path: path.join(shotDir, '01-student-home.png') });

  // ── Course flow: course detail → lesson → activity ──
  await page.click('.course-card');
  await page.waitForTimeout(300);
  check(await page.locator('#screen-course').evaluate((el) => el.classList.contains('active')), 'Course detail screen opens from course card');
  check(await page.locator('#phone').evaluate((el) => el.classList.contains('immersive')), 'Bottom nav enters immersive mode in course detail');
  await page.screenshot({ path: path.join(shotDir, '09-course-detail.png') });

  await page.click('.lesson-row:not(.locked)');
  await page.waitForTimeout(300);
  check(await page.locator('#screen-lesson').evaluate((el) => el.classList.contains('active')), 'Lesson screen opens from lesson row');
  await page.screenshot({ path: path.join(shotDir, '10-lesson.png') });

  await page.click('#phase-learn .activity-card');
  await page.waitForTimeout(300);
  check(await page.locator('#screen-activity').evaluate((el) => el.classList.contains('active')), 'Activity viewer opens from activity card');
  await page.screenshot({ path: path.join(shotDir, '11-activity-video.png') });

  await page.click('#screen-activity .back-btn');
  await page.waitForTimeout(250);
  check(await page.locator('#screen-lesson').evaluate((el) => el.classList.contains('active')), 'Back returns to lesson');

  await page.click('#screen-lesson .phase-btn:nth-child(2)');
  await page.waitForTimeout(200);
  check(await page.locator('#phase-practice').isVisible(), 'Practice phase shows its activity');
  await page.click('#phase-practice .activity-card');
  await page.waitForTimeout(300);
  check(await page.locator('#screen-activity').evaluate((el) => el.classList.contains('active')), 'Flashcards activity opens');
  await page.click('.flashcard');
  await page.waitForTimeout(200);
  check(await page.locator('.flashcard').evaluate((el) => el.classList.contains('flipped')), 'Flashcard flips on tap');
  await page.screenshot({ path: path.join(shotDir, '12-activity-flashcards.png') });

  await page.click('#screen-activity .back-btn');
  await page.waitForTimeout(200);

  // ── Render every activity type for the course ──
  const phases = [ { key: 'learn', idx: 1 }, { key: 'practice', idx: 2 }, { key: 'apply', idx: 3 } ];
  const shotNames = { 'learn-1': '13-classroom', 'learn-2': '14-pages', 'learn-3': '15-html-lesson', 'learn-4': '16-slides', 'practice-1': '17-simulation', 'practice-2': '18-game', 'practice-3': '19-exercises', 'apply-0': '20-quiz', 'apply-1': '21-challenge', 'apply-2': '22-solutions', 'apply-3': '23-exam' };
  for (const ph of phases) {
    await page.click('#screen-lesson .phase-btn:nth-child(' + ph.idx + ')');
    await page.waitForTimeout(150);
    const cards = page.locator('#phase-' + ph.key + ' .activity-card');
    const count = await cards.count();
    check(count > 0, 'Phase ' + ph.key + ' has activity cards (' + count + ')');
    for (let i = 0; i < count; i++) {
      await cards.nth(i).click();
      await page.waitForTimeout(220);
      check(await page.locator('#screen-activity').evaluate((el) => el.classList.contains('active')), 'Activity renders: ' + ph.key + '[' + i + ']');
      const childCount = await page.locator('#activityBody').evaluate((el) => el.children.length);
      check(childCount > 0, 'Activity body not empty: ' + ph.key + '[' + i + ']');
      const shotKey = ph.key + '-' + i;
      if (shotNames[shotKey]) await page.screenshot({ path: path.join(shotDir, shotNames[shotKey] + '.png') });
      if (shotKey === 'apply-0') {
        for (let q = 0; q < 5; q++) {
          await page.click('.quiz-choice');
          await page.waitForTimeout(120);
          await page.click('#quizNextBtn');
          await page.waitForTimeout(120);
        }
        const quizText = await page.locator('#activityBody').innerText();
        check(quizText.includes('نتيجتك'), 'Quiz completes 5 questions and shows score');
      }
      if (shotKey === 'learn-2') {
        const imgOk = await page.locator('#bookPageImg').evaluate((img) => img.complete && img.naturalWidth > 0);
        check(imgOk, 'Real printed book page image loads');
        const before = await page.locator('#pageNum').innerText();
        await page.click('.page-nav .mini-btn:last-child');
        await page.waitForTimeout(300);
        const after = await page.locator('#pageNum').innerText();
        const srcAfter = await page.locator('#bookPageImg').getAttribute('src');
        check(before !== after && srcAfter.includes('page-37'), 'Real page image and counter advance to page 37');
      }
      if (shotKey === 'practice-1') {
        check((await page.locator('.phet-frame').count()) === 1, 'PhET simulation iframe rendered');
      }
      if (shotKey === 'learn-1') {
        await page.click('#activityBody .cta');
        await page.waitForTimeout(180);
        check((await page.locator('#activityBody .live-grid').count()) === 1, 'Classroom join opens live classroom');
        await page.screenshot({ path: path.join(shotDir, '13b-classroom-joined.png') });
        await page.click('#activityBody .live-controls button:first-child');
        await page.waitForTimeout(120);
        check((await page.locator('#activityBody .live-controls button').first().innerText()).includes('🔇'), 'Classroom mic toggles');
        await page.click('#classLeaveBtn');
        await page.waitForTimeout(120);
        check((await page.locator('#activityBody .cta').count()) === 1, 'Classroom leave returns to join screen');
      }
      if (shotKey === 'practice-2') {
        const before = await page.locator('#gameScore').innerText();
        await page.click('#activityBody .game-btns .cta');
        await page.waitForTimeout(150);
        const after = await page.locator('#gameScore').innerText();
        check(before !== after, 'Game updates score on answer');
      }
      if (shotKey === 'practice-3') {
        await page.click('#activityBody .exercise .mini-btn');
        await page.waitForTimeout(120);
        check(await page.locator('#activityBody .exercise .sol').first().isVisible(), 'Exercise solution reveals');
      }
      if (shotKey === 'apply-1') {
        await page.click('#activityBody .game-box .cta');
        await page.waitForTimeout(250);
        check((await page.locator('#activityBody .quiz-q').count()) === 1, 'Challenge starts and shows question');
        await page.click('#activityBody .quiz-choice');
        await page.waitForTimeout(1050);
        check((await page.locator('#activityBody').innerText()).includes('النقاط'), 'Challenge tracks score');
      }
      if (shotKey === 'apply-2') {
        await page.click('#activityBody .exercise .mini-btn');
        await page.waitForTimeout(120);
        check(await page.locator('#activityBody .exercise .sol').first().isVisible(), 'Book solution reveals');
      }
      if (shotKey === 'apply-3') {
        await page.click('#activityBody .exam-box .cta');
        await page.waitForTimeout(200);
        check((await page.locator('#activityBody .quiz-q').count()) === 1, 'Exam starts and shows first question');
        await page.click('#activityBody .quiz-choice');
        await page.waitForTimeout(160);
        check(await page.locator('#examNextBtn').isVisible(), 'Exam shows next button after answer');
        await page.click('#examNextBtn');
        await page.waitForTimeout(160);
        check((await page.locator('#activityBody').innerText()).includes('السؤال 2'), 'Exam advances to next question');
      }
      await page.click('#screen-activity .back-btn');
      await page.waitForTimeout(180);
    }
  }

  // Support tools: tutor, notes, party, offline
  const supportCount = await page.locator('.support-chip').count();
  check(supportCount === 4, 'Four support tools are rendered');
  const supportShots = ['24-tutor', '25-notes', '26-party', '27-offline'];
  for (let i = 0; i < supportCount; i++) {
    await page.locator('.support-chip').nth(i).click();
    await page.waitForTimeout(220);
    check(await page.locator('#screen-activity').evaluate((el) => el.classList.contains('active')), 'Support tool renders: ' + i);
    const supportChildren = await page.locator('#activityBody').evaluate((el) => el.children.length);
    check(supportChildren > 0, 'Support tool body not empty: ' + i);
    if (i === 0) {
      const beforeCount = await page.locator('#activityBody .bubble').count();
      await page.fill('#tutorInput', 'اشرح قانون السرعة');
      await page.click('#activityBody .chat-input .mini-btn');
      await page.waitForTimeout(220);
      const afterCount = await page.locator('#activityBody .bubble').count();
      const tutorText = await page.locator('#activityBody').innerText();
      check(afterCount > beforeCount && tutorText.includes('قانون السرعة'), 'DeepTutor replies to a real question');
    }
    if (i === 2) {
      await page.click('#activityBody .party-box .cta');
      await page.waitForTimeout(220);
      check((await page.locator('.party-people').count()) > 0, 'Study Party joins room');
      await page.click('.party-controls .mini-btn');
      await page.waitForTimeout(160);
      const micText = await page.locator('.party-controls .mini-btn').first().innerText();
      check(micText.includes('مكتوم'), 'Study Party mic toggles');
      await page.fill('#partyInput', 'جاهز للمراجعة');
      await page.click('#activityBody .chat-input .mini-btn');
      await page.waitForTimeout(220);
      const partyText = await page.locator('#activityBody').innerText();
      check(partyText.includes('جاهز للمراجعة'), 'Study Party chat sends messages');
    }
    if (i === 1) {
      await page.click('#activityBody .notes-box .mini-btn');
      await page.waitForTimeout(140);
      check((await page.locator('#noteSaved .success-banner').count()) === 1, 'Notes save shows confirmation');
    }
    if (i === 3) {
      await page.click('#offlineBtn');
      await page.waitForTimeout(140);
      check((await page.locator('#offlineText').innerText()).includes('100%'), 'Offline download completes to 100%');
    }
    await page.screenshot({ path: path.join(shotDir, supportShots[i] + '.png') });
    await page.click('#screen-activity .back-btn');
    await page.waitForTimeout(180);
  }

  await page.click('#screen-lesson .back-btn');
  await page.waitForTimeout(200);
  check(await page.locator('#screen-course').evaluate((el) => el.classList.contains('active')), 'Back returns to course detail');
  await page.click('#screen-course .back-btn');
  await page.waitForTimeout(200);
  check(await page.locator('#screen-home').evaluate((el) => el.classList.contains('active')), 'Back returns to student home');
  check(await page.locator('#phone').evaluate((el) => !el.classList.contains('immersive')), 'Bottom nav returns after leaving course flow');

  // Switch to teacher role
  await page.click('#roleTeacher');
  await page.waitForTimeout(300);
  check(await page.locator('#screen-thome').evaluate((el) => el.classList.contains('active')), 'Teacher home is active after role switch');
  check((await page.locator('#bottomnavTeacher .nav-item').count()) === 5, 'Teacher bottom nav has 5 items');
  check(await page.locator('#bottomnavTeacher').isVisible(), 'Teacher bottom nav is visible');
  check(!(await page.locator('#bottomnav').isVisible()), 'Student bottom nav is hidden for teacher');
  await page.screenshot({ path: path.join(shotDir, '02-teacher-home.png') });

  // Teacher classes
  await page.click('#bottomnavTeacher .nav-item[data-screen="classes"]');
  await page.waitForTimeout(200);
  check(await page.locator('#screen-tclasses').evaluate((el) => el.classList.contains('active')), 'Teacher classes screen opens');
  await page.screenshot({ path: path.join(shotDir, '03-teacher-classes.png') });

  // Teacher prep
  await page.click('#bottomnavTeacher .nav-item[data-screen="prep"]');
  await page.waitForTimeout(200);
  check(await page.locator('#screen-tprep').evaluate((el) => el.classList.contains('active')), 'Teacher prep screen opens');
  await page.screenshot({ path: path.join(shotDir, '04-teacher-prep.png') });

  // Teacher quizzes
  await page.click('#bottomnavTeacher .nav-item[data-screen="quizzes"]');
  await page.waitForTimeout(200);
  check(await page.locator('#screen-tquizzes').evaluate((el) => el.classList.contains('active')), 'Teacher quizzes screen opens');
  await page.screenshot({ path: path.join(shotDir, '05-teacher-quizzes.png') });

  // More sheet
  await page.click('#bottomnavTeacher .nav-item[data-screen="more"]');
  await page.waitForTimeout(350);
  check(await page.locator('#sheet').evaluate((el) => el.classList.contains('show')), 'More sheet opens');
  check(await page.locator('#backdrop').evaluate((el) => el.classList.contains('show')), 'Backdrop visible behind sheet');
  await page.screenshot({ path: path.join(shotDir, '06-teacher-more-sheet.png') });
  await page.click('#backdrop', { position: { x: 40, y: 40 } });
  await page.waitForTimeout(350);
  check(!(await page.locator('#sheet').evaluate((el) => el.classList.contains('show'))), 'More sheet closes on backdrop tap');

  // Enterprise UI states screen
  await page.click('#bottomnavTeacher .nav-item[data-screen="more"]');
  await page.waitForTimeout(300);
  await page.click('#sheet .list-row[onclick="openStates()"]');
  await page.waitForTimeout(300);
  check(await page.locator('#screen-states').evaluate((el) => el.classList.contains('active')), 'UI states screen opens from More sheet');
  check((await page.locator('#screen-states .skeleton').count()) > 0, 'Skeleton state rendered');
  check((await page.locator('#screen-states .empty-state').count()) === 1, 'Empty state rendered');
  check((await page.locator('#screen-states .error-state').count()) === 1, 'Error state rendered');
  check((await page.locator('#screen-states .offline-banner').count()) === 1, 'Offline state rendered');
  check((await page.locator('#screen-states .success-banner').count()) === 1, 'Success state rendered');
  await page.screenshot({ path: path.join(shotDir, '28-ui-states.png') });
  await page.click('#screen-states .back-btn');
  await page.waitForTimeout(250);
  check(await page.locator('#screen-tquizzes').evaluate((el) => el.classList.contains('active')), 'Back from states returns to previous screen');

  // Points & feature management
  await page.click('#bottomnavTeacher .nav-item[data-screen="more"]');
  await page.waitForTimeout(250);
  await page.click('#sheet .list-row[onclick="openPoints()"]');
  await page.waitForTimeout(250);
  check(await page.locator('#screen-points').evaluate((el) => el.classList.contains('active')), 'Points & features screen opens');
  check((await page.locator('#screen-points .points-card').count()) === 1, 'Points card renders');
  check((await page.locator('#screen-points .mini-item').count()) >= 9, 'Points economy rules render');
  await page.screenshot({ path: path.join(shotDir, '34-points-features.png') });
  await page.click('#screen-points .back-btn');
  await page.waitForTimeout(200);

  // Platform capabilities: feature management, lock/hide, tracking, notifications, announcements
  await page.click('#bottomnavTeacher .nav-item[data-screen="more"]');
  await page.waitForTimeout(250);
  await page.click('#sheet .list-row[onclick="openPlatform()"]');
  await page.waitForTimeout(250);
  check(await page.locator('#screen-platform').evaluate((el) => el.classList.contains('active')), 'Platform capabilities screen opens');
  check((await page.locator('#screen-platform .list-row').count()) >= 10, 'Platform capability rows render');
  check((await page.locator('#screen-platform .announce-card').count()) === 1, 'Announcement card renders');
  await page.screenshot({ path: path.join(shotDir, '35-platform-features.png') });
  await page.click('#screen-platform .back-btn');
  await page.waitForTimeout(200);

  // ── Teacher studios: Lesson Plan, Quiz Studio, Live Classes ──
  await page.click('#bottomnavTeacher .nav-item[data-screen="home"]');
  await page.waitForTimeout(200);

  // Lesson Plan Studio
  await page.click('.quick[data-action="lessonplan"]');
  await page.waitForTimeout(250);
  check(await page.locator('#screen-tlessonplan').evaluate((el) => el.classList.contains('active')), 'Teacher lesson plan studio opens');
  await page.click('#screen-tlessonplan .studio-actions .mini-btn');
  await page.waitForTimeout(200);
  check((await page.locator('#lpPreview .print-preview').count()) === 1, 'Lesson plan A4 preview renders');
  await page.click('#screen-tlessonplan .studio-actions .cta');
  await page.waitForTimeout(150);
  check((await page.locator('#lpFeedback .success-banner').count()) === 1, 'Lesson plan saves');
  await page.screenshot({ path: path.join(shotDir, '29-teacher-lesson-plan.png') });
  await page.click('#screen-tlessonplan .back-btn');
  await page.waitForTimeout(200);

  // Quiz Studio
  await page.click('.quick[data-action="quizstudio"]');
  await page.waitForTimeout(250);
  check(await page.locator('#screen-tquizstudio').evaluate((el) => el.classList.contains('active')), 'Teacher quiz studio opens');
  const initialQs = await page.locator('#qsList .question-item').count();
  check(initialQs >= 2, 'Quiz studio lists existing questions');
  await page.fill('#qsQuestion', 'ما هي وحدة قياس التسارع؟');
  await page.fill('#qsOpt0', 'م/ث²');
  await page.fill('#qsOpt1', 'نيوتن');
  await page.fill('#qsOpt2', 'جول');
  await page.fill('#qsOpt3', 'واط');
  await page.check('input[name="qsCorrect"][value="0"]');
  await page.click('#screen-tquizstudio .studio-actions .cta');
  await page.waitForTimeout(200);
  check((await page.locator('#qsList .question-item').count()) === initialQs + 1, 'Quiz studio adds a new question');
  await page.click('#screen-tquizstudio .studio-actions .mini-btn');
  await page.waitForTimeout(200);
  check((await page.locator('#qsFeedback .success-banner').count()) === 1, 'Quiz studio publishes');
  await page.screenshot({ path: path.join(shotDir, '30-teacher-quiz-studio.png') });
  await page.click('#screen-tquizstudio .back-btn');
  await page.waitForTimeout(200);

  // Live Classes
  await page.click('.quick[data-action="live"]');
  await page.waitForTimeout(250);
  check(await page.locator('#screen-tlive').evaluate((el) => el.classList.contains('active')), 'Teacher live classes screen opens');
  await page.click('#liveList .cta');
  await page.waitForTimeout(1250);
  check(await page.locator('#liveRoom').isVisible(), 'Live room starts');
  check((await page.locator('#liveTimer').innerText()) !== '00:00', 'Live timer runs');
  await page.click('#liveMicBtn');
  await page.waitForTimeout(140);
  check((await page.locator('#liveMicBtn').innerText()).includes('🔇'), 'Live mic toggles');
  await page.click('.live-controls button:nth-child(3)');
  await page.waitForTimeout(140);
  check((await page.locator('#liveChat').innerText()).includes('مشاركة'), 'Live screen share action works');
  await page.screenshot({ path: path.join(shotDir, '31-teacher-live-room.png') });
  await page.click('#liveEndBtn');
  await page.waitForTimeout(200);
  check((await page.locator('#liveSummary .success-banner').count()) === 1, 'Live class ends with attendance summary');
  await page.screenshot({ path: path.join(shotDir, '32-teacher-live-ended.png') });
  await page.click('#screen-tlive .back-btn');
  await page.waitForTimeout(200);

  // Reports center
  await page.click('#bottomnavTeacher .nav-item[data-screen="more"]');
  await page.waitForTimeout(250);
  await page.click('#sheet .list-row[onclick="openTeacherReports()"]');
  await page.waitForTimeout(250);
  check(await page.locator('#screen-treports').evaluate((el) => el.classList.contains('active')), 'Teacher reports center opens');
  check((await page.locator('#reportList .class-card').count()) === 4, 'Reports list renders students');
  await page.click('#screen-treports .chips-row .chip:nth-child(2)');
  await page.waitForTimeout(150);
  check((await page.locator('#reportClassName').innerText()).includes('شعبة ب'), 'Report class filter switches');
  await page.click('#screen-treports .studio-actions .cta');
  await page.waitForTimeout(200);
  check((await page.locator('#reportFeedback .success-banner').count()) === 1, 'Reports CSV export shows confirmation');
  await page.screenshot({ path: path.join(shotDir, '33-teacher-reports.png') });
  await page.click('#screen-treports .back-btn');
  await page.waitForTimeout(200);

  // Autohide chrome on scroll down / return on scroll up (use the tallest screen: student home)
  await page.click('#roleStudent');
  await page.waitForTimeout(250);
  check(await page.locator('#screen-home').evaluate((el) => el.classList.contains('active')), 'Back to student home');
  await page.evaluate(() => { const sc = document.getElementById('appScroll'); sc.scrollTop = 0; });
  await page.waitForTimeout(250);
  const scrollInfo = await page.evaluate(() => { const sc = document.getElementById('appScroll'); return { scrollHeight: sc.scrollHeight, clientHeight: sc.clientHeight }; });
  console.log('scrollInfo', JSON.stringify(scrollInfo));
  await page.evaluate(() => { const sc = document.getElementById('appScroll'); sc.scrollTop = 400; });
  await page.waitForTimeout(400);
  check(await page.locator('#phone').evaluate((el) => el.classList.contains('chrome-hidden')), 'Chrome hides after scrolling down');
  await page.screenshot({ path: path.join(shotDir, '07-autohide-scroll-down.png') });
  await page.evaluate(() => { const sc = document.getElementById('appScroll'); sc.scrollTop = 0; });
  await page.waitForTimeout(400);
  check(!(await page.locator('#phone').evaluate((el) => el.classList.contains('chrome-hidden'))), 'Chrome returns after scrolling up');
  await page.screenshot({ path: path.join(shotDir, '08-student-home-return.png') });

  check(consoleErrors.length === 0, 'No console errors (count=' + consoleErrors.length + (consoleErrors[0] ? ', first=' + consoleErrors[0].slice(0,120) : '') + ')');
  check(pageErrors.length === 0, 'No page errors (count=' + pageErrors.length + (pageErrors[0] ? ', first=' + pageErrors[0].slice(0,120) : '') + ')');

  console.log('--- SCREENSHOTS ---');
  for (const f of fs.readdirSync(shotDir)) console.log(path.join(shotDir, f));
  console.log('--- RESULT ---');
  if (failures.length) { console.log('FAILURES:', failures.length); for (const f of failures) console.log(' -', f); process.exit(1); }
  console.log('ALL VISUAL CHECKS PASSED');
  await browser.close();
})().catch((e) => { console.error('TEST ERROR:', e); process.exit(2); });
