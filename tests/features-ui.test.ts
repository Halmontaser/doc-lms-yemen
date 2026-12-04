// Setup window & DOM mock for Node environment
const mockStorage: Record<string, string> = {};
(globalThis as any).window = {
  localStorage: {
    getItem: (key: string) => mockStorage[key] !== undefined ? mockStorage[key] : null,
    setItem: (key: string, val: string) => { mockStorage[key] = String(val); },
    removeItem: (key: string) => { delete mockStorage[key]; },
    clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
  },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

import test from 'node:test';
import assert from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { FeatureGuard } from '../src/features/core/FeatureGuard';
import { setFeatureEnabled } from '../src/features/core/featureManager';
import { StudyParty } from '../src/features/study-party';
import { SocialHub } from '../src/features/social-hub';
import { LobbyView } from '../src/features/study-party/components/LobbyView';
import * as apiOrigin from '../src/lib/apiOrigin';
import * as mobileBridgeMod from '../src/lib/mobileBridge';
import { openExternalUrl } from '../src/lib/mobileBridge';
import * as StudyPartyMod from '../src/features/study-party/StudyParty';
import * as ClassSessionMod from '../src/components/ClassSession/ClassSessionRoom';

test('UI: FeatureGuard renders children when feature is enabled', () => {
  setFeatureEnabled('study-party', true);

  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(
        FeatureGuard,
        { feature: 'study-party' },
        React.createElement('div', { id: 'study-party-content' }, 'Study Party Active')
      )
    )
  );

  assert.ok(markup.includes('study-party-content'), 'Children should be rendered');
  assert.ok(markup.includes('Study Party Active'), 'Inner text should be present');
});

test('UI: FeatureGuard renders Arabic disabled notice and fallback button when feature is disabled', () => {
  setFeatureEnabled('study-party', false);

  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(
        FeatureGuard,
        { feature: 'study-party' },
        React.createElement('div', { id: 'study-party-content' }, 'Study Party Active')
      )
    )
  );

  assert.strictEqual(markup.includes('study-party-content'), false, 'Children should NOT be rendered');
  assert.ok(markup.includes('غير مفع'), 'Should render Arabic disabled notice');
  assert.ok(markup.includes('لوحة التحكم الرئيسية'), 'Should render dashboard button');
});

test('UI: FeatureGuard supports custom fallback when disabled', () => {
  setFeatureEnabled('social-hub', false);

  const customFallback = React.createElement('div', { id: 'custom-disabled' }, 'Social Hub Disabled Custom');

  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(
        FeatureGuard,
        { feature: 'social-hub', fallback: customFallback },
        React.createElement('div', { id: 'social-hub-content' }, 'Social Hub Active')
      )
    )
  );

  assert.strictEqual(markup.includes('social-hub-content'), false);
  assert.ok(markup.includes('Social Hub Disabled Custom'), 'Custom fallback rendered');
});

test('UI: LobbyView renders mobile responsive elements without crashing', () => {
  const markup = renderToStaticMarkup(
    React.createElement(LobbyView, {
      isCreatingMeet: false,
      onStartMeet: () => {},
      networkProfile: '2g_voice',
      setNetworkProfile: () => {},
      customMeetInput: '',
      setCustomMeetInput: () => {},
      onJoinCustomMeet: () => {},
      onShareWhatsApp: () => {}
    })
  );

  assert.ok(markup.includes('جلسة تركيز فردية'), 'LobbyView rendered Solo Focus card');
  assert.ok(markup.includes('غرفة صوتية خفيفة'), 'LobbyView rendered Native Voice Room card');
  assert.ok(markup.includes('وضع الشبكة:'), 'LobbyView rendered compact network mode strip');
  assert.ok(markup.includes('خطة مذاكرتك اليوم'), 'LobbyView rendered dynamic study checklist');
  assert.ok(markup.includes('دعوة واتساب'), 'LobbyView rendered WhatsApp invite button visible on mobile');
});

test('apiOrigin: resolveShareOrigin falls back to PUBLIC_WEB_ORIGIN on file:// or null origins and trims trailing slashes', () => {
  const resolveShareOrigin = (apiOrigin as { resolveShareOrigin?: () => string }).resolveShareOrigin;
  assert.strictEqual(typeof resolveShareOrigin, 'function', 'resolveShareOrigin must be exported from src/lib/apiOrigin');

  const win = (globalThis as any).window;
  const origLocation = win.location;
  try {
    win.location = { origin: 'file://' };
    assert.strictEqual(resolveShareOrigin!(), apiOrigin.PUBLIC_WEB_ORIGIN);

    win.location = { origin: 'null' };
    assert.strictEqual(resolveShareOrigin!(), apiOrigin.PUBLIC_WEB_ORIGIN);

    win.location = { origin: 'https://lms-yemen.com/' };
    assert.strictEqual(resolveShareOrigin!(), 'https://lms-yemen.com');

    win.location = { origin: 'http://localhost:5173/' };
    assert.strictEqual(resolveShareOrigin!(), 'http://localhost:5173');
  } finally {
    win.location = origLocation;
  }
});

test('mobileBridge: openExternalUrl uses synthetic anchor instead of mutating window.location.href when popup is blocked', () => {
  const win = (globalThis as any).window;
  const origOpen = win.open;
  const origLocation = win.location;
  const origDocument = (globalThis as any).document;

  let clickedHref = '';
  let clickedTarget = '';
  let clickedRel = '';
  let appendedChild: any = null;
  let removedChild: any = null;

  try {
    win.location = { href: 'https://lms-yemen.com/study-party' };
    win.open = () => null;
    (globalThis as any).document = {
      body: {
        appendChild: (node: any) => { appendedChild = node; },
        removeChild: (node: any) => { removedChild = node; }
      },
      createElement: () => ({
        href: '',
        target: '',
        rel: '',
        click() {
          clickedHref = this.href;
          clickedTarget = this.target;
          clickedRel = this.rel;
        }
      })
    };

    openExternalUrl('https://wa.me/?text=hello');

    assert.strictEqual(win.location.href, 'https://lms-yemen.com/study-party', 'Must not overwrite SPA window.location.href');
    assert.strictEqual(clickedHref, 'https://wa.me/?text=hello');
    assert.strictEqual(clickedTarget, '_blank');
    assert.strictEqual(clickedRel, 'noopener noreferrer');
    assert.ok(appendedChild && removedChild === appendedChild, 'Synthetic anchor must be appended then removed');
  } finally {
    win.open = origOpen;
    win.location = origLocation;
    (globalThis as any).document = origDocument;
  }
});

test('StudyParty: resolveGroupSwitchAction blocks guests and avoids shared yem-study-lms room collision', () => {
  const resolveGroupSwitchAction = (StudyPartyMod as any).resolveGroupSwitchAction;
  assert.strictEqual(typeof resolveGroupSwitchAction, 'function', 'resolveGroupSwitchAction must be exported from StudyParty');

  assert.deepStrictEqual(
    resolveGroupSwitchAction({ nextProvider: 'native_voice', isGuest: true, meetCode: 'yem-study-lms' }),
    { kind: 'guest_lock' }
  );
  assert.deepStrictEqual(
    resolveGroupSwitchAction({ nextProvider: 'native_voice', isGuest: false, meetCode: 'yem-study-lms' }),
    { kind: 'launch_room' }
  );
  assert.deepStrictEqual(
    resolveGroupSwitchAction({ nextProvider: 'in_app', isGuest: false, meetCode: 'yem-ab12-cd3' }),
    { kind: 'set_provider' }
  );
  assert.deepStrictEqual(
    resolveGroupSwitchAction({ nextProvider: 'solo', isGuest: true, meetCode: 'yem-study-lms' }),
    { kind: 'set_provider' }
  );
});

test('ClassSessionRoom: resolveSessionFallbackRoute never returns -1 when opened without prior history', () => {
  const resolveSessionFallbackRoute = (ClassSessionMod as any).resolveSessionFallbackRoute;
  assert.strictEqual(typeof resolveSessionFallbackRoute, 'function', 'resolveSessionFallbackRoute must be exported from ClassSessionRoom');

  assert.strictEqual(resolveSessionFallbackRoute(1, 'student'), '/courses-v2');
  assert.strictEqual(resolveSessionFallbackRoute(1, 'teacher'), '/teacher-dashboard?tab=classes');
  assert.strictEqual(resolveSessionFallbackRoute(3, 'student'), -1);
});

test('Expo WebView externalUrlGuard: blocks untrusted WebMessage origins and intent:// URLs', async () => {
  const guardMod: any = await import('../lms-yemen-expo/externalUrlGuard');
  assert.strictEqual(typeof guardMod.isTrustedWebMessageOrigin, 'function');
  assert.strictEqual(typeof guardMod.isAllowedExternalUrl, 'function');

  assert.strictEqual(guardMod.isTrustedWebMessageOrigin('https://evil.example.com/attack.html'), false);
  assert.strictEqual(guardMod.isTrustedWebMessageOrigin(undefined), false);
  assert.strictEqual(guardMod.isTrustedWebMessageOrigin('file:///android_asset/web/index.html#/study-party'), true);
  assert.strictEqual(guardMod.isTrustedWebMessageOrigin('https://lms-yemen.com/study-party'), true);

  assert.strictEqual(guardMod.isAllowedExternalUrl('intent://scan/#Intent;end'), false);
  assert.strictEqual(guardMod.isAllowedExternalUrl('javascript:alert(1)'), false);
  assert.strictEqual(guardMod.isAllowedExternalUrl('https://wa.me/?text=hi'), true);
  assert.strictEqual(guardMod.isAllowedExternalUrl('whatsapp://send?text=hi'), true);
});

test('mobileBridge: isSafeExternalUrl blocks dangerous schemes and accepts safe schemes', () => {
  const isSafeExternalUrl = (mobileBridgeMod as any).isSafeExternalUrl;
  assert.strictEqual(typeof isSafeExternalUrl, 'function', 'isSafeExternalUrl must be exported from mobileBridge');

  assert.strictEqual(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.strictEqual(isSafeExternalUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.strictEqual(isSafeExternalUrl('intent://scan/#Intent;end'), false);
  assert.strictEqual(isSafeExternalUrl('file:///etc/passwd'), false);

  assert.strictEqual(isSafeExternalUrl('https://wa.me/?text=hi'), true);
  assert.strictEqual(isSafeExternalUrl('whatsapp://send?text=hi'), true);
  assert.strictEqual(isSafeExternalUrl('mailto:info@lms-yemen.com'), true);
  assert.strictEqual(isSafeExternalUrl('tel:+967770000000'), true);
});

test('Expo WebView externalUrlGuard: isWhatsAppExternalUrl checks exact WhatsApp hostnames/protocol', async () => {
  const guardMod: any = await import('../lms-yemen-expo/externalUrlGuard');
  assert.strictEqual(typeof guardMod.isWhatsAppExternalUrl, 'function', 'isWhatsAppExternalUrl must be exported from externalUrlGuard');

  assert.strictEqual(guardMod.isWhatsAppExternalUrl('https://wa.me/967770000000?text=hi'), true);
  assert.strictEqual(guardMod.isWhatsAppExternalUrl('https://api.whatsapp.com/send?text=hi'), true);
  assert.strictEqual(guardMod.isWhatsAppExternalUrl('whatsapp://send?text=hi'), true);

  assert.strictEqual(guardMod.isWhatsAppExternalUrl('https://evil.example/?redirect=wa.me'), false);
  assert.strictEqual(guardMod.isWhatsAppExternalUrl('https://wa.me.evil.example/send'), false);
  assert.strictEqual(guardMod.isWhatsAppExternalUrl('javascript:wa.me'), false);
});

test('ClassSessionRoom: pickActiveSimulation returns null when filtered simulations are empty', () => {
  const pickActiveSimulation = (ClassSessionMod as any).pickActiveSimulation;
  assert.strictEqual(typeof pickActiveSimulation, 'function', 'pickActiveSimulation must be exported from ClassSessionRoom');

  assert.strictEqual(pickActiveSimulation([], 0), null);
  assert.deepStrictEqual(pickActiveSimulation([{ id: 's1' }, { id: 's2' }], 1), { id: 's2' });
  assert.deepStrictEqual(pickActiveSimulation([{ id: 's1' }], 5), { id: 's1' });
});

test('Expo WebView externalUrlGuard: rejects spoofed origin domains, userinfo bypass, and query-param hosts', async () => {
  const guardMod: any = await import('../lms-yemen-expo/externalUrlGuard');

  // Domain suffix & userinfo bypass vectors
  assert.strictEqual(guardMod.isTrustedWebMessageOrigin('https://lms-yemen.com.evil.com/phish'), false);
  assert.strictEqual(guardMod.isTrustedWebMessageOrigin('https://lms-yemen.com@evil.com/phish'), false);
  assert.strictEqual(guardMod.isTrustedWebMessageOrigin('http://localhost.evil.com:8080/'), false);
  assert.strictEqual(guardMod.isTrustedWebMessageOrigin('https://lms-yemen.com\u0000/study-party'), false);

  assert.strictEqual(typeof guardMod.isTrustedInAppNavigationUrl, 'function', 'isTrustedInAppNavigationUrl must be exported');
  assert.strictEqual(guardMod.isTrustedInAppNavigationUrl('https://lms-yemen.com.evil.com/'), false);
  assert.strictEqual(guardMod.isTrustedInAppNavigationUrl('https://evil.com/?q=.pages.dev'), false);
  assert.strictEqual(guardMod.isTrustedInAppNavigationUrl('https://courseviewer.pages.dev/index.html'), false);
  assert.strictEqual(guardMod.isTrustedInAppNavigationUrl('https://lms-yemen.com/courses-v2'), true);

  assert.strictEqual(typeof guardMod.isExternalSocialNavigationUrl, 'function', 'isExternalSocialNavigationUrl must be exported');
  assert.strictEqual(guardMod.isExternalSocialNavigationUrl('https://evil.com/?ref=wa.me', true), false);
  assert.strictEqual(guardMod.isExternalSocialNavigationUrl('https://evil.com/t.me/channel', true), false);
  assert.strictEqual(guardMod.isExternalSocialNavigationUrl('https://t.me/lms_yemen', true), true);
  assert.strictEqual(guardMod.isExternalSocialNavigationUrl('https://youtu.be/abc123', true), true);
  assert.strictEqual(guardMod.isExternalSocialNavigationUrl('https://www.youtube.com/embed/abc123', true), false);
});

test('StudyParty: buildStudyPartyInviteUrl encodes room, provider, and canonical target lesson params', () => {
  const buildStudyPartyInviteUrl = (StudyPartyMod as any).buildStudyPartyInviteUrl;
  assert.strictEqual(typeof buildStudyPartyInviteUrl, 'function', 'buildStudyPartyInviteUrl must be exported from StudyParty');

  const url = buildStudyPartyInviteUrl({
    origin: 'https://lms-yemen.com/',
    roomCode: 'yem-ab12-xy9',
    provider: 'native_voice',
    courseSlug: 'phy10p1',
    unitCode: 'ch2',
    lessonCode: 'u2l3'
  });

  assert.strictEqual(
    url,
    'https://lms-yemen.com/study-party?room=yem-ab12-xy9&provider=native_voice&course=phy10p1&unit=u2&lesson=l3'
  );
});

test('LobbyView: omits grade subject selector and external Google Meet card while rendering target lesson panel', () => {
  const markup = renderToStaticMarkup(
    React.createElement(LobbyView, {
      isCreatingMeet: false,
      onStartMeet: () => {},
      networkProfile: '2g_voice',
      setNetworkProfile: () => {},
      customMeetInput: '',
      setCustomMeetInput: () => {},
      onJoinCustomMeet: () => {},
      onShareWhatsApp: () => {},
      targetCourseTitle: 'الفيزياء للصف العاشر',
      targetLessonTitle: 'الحركة المنتظمة'
    } as any)
  );

  assert.strictEqual(markup.includes('اختر مادة المذاكرة الآن'), false, 'Grade subject strip should be removed');
  assert.strictEqual(markup.includes('رابط اجتماع خارجي'), false, 'External Meet card should be removed');
  assert.strictEqual(markup.includes('Google Meet'), false, 'Google Meet label should be removed');
  assert.ok(markup.includes('الدرس المستهدف'), 'Target lesson selector section should render');
});

test('StudyParty: summarizeLessonResources strictly gates HTML by verified metadata and detects all resource types', async () => {
  const mod: any = await import('../src/features/study-party/hooks/useTargetLessonResources');
  assert.strictEqual(typeof mod.summarizeLessonResources, 'function', 'summarizeLessonResources must be exported');

  const unverified = mod.summarizeLessonResources({
    lesson_code: 'l1',
    lesson_name: 'Lesson 1',
    subject_code: 'phy10p1',
    unit_code: 'u1',
    html_file_enabled: false,
    lesson_html: null,
    start_page: 4,
    end_page: 8,
    flashcards: [{ front: 'F', back: 'Q' }],
    youtube_resources: [{ url: 'https://youtube.com/watch?v=123', title: 'Vid' }],
    simulations: [{ title: 'Sim', url: 'https://phet.colorado.edu/...' }],
    practices: [{ question: 'Q1' }]
  });

  assert.strictEqual(unverified.availableKinds.includes('html_view'), false, 'Unverified HTML must be hidden');
  assert.strictEqual(unverified.availableKinds.includes('printed'), true);
  assert.strictEqual(unverified.availableKinds.includes('flashcards'), true);
  assert.strictEqual(unverified.availableKinds.includes('videos'), true);
  assert.strictEqual(unverified.availableKinds.includes('simulations'), true);
  assert.strictEqual(unverified.availableKinds.includes('practices'), true);

  const verified = mod.summarizeLessonResources({
    lesson_code: 'l1',
    lesson_name: 'Lesson 1',
    subject_code: 'phy10p1',
    unit_code: 'u1',
    html_file_enabled: true,
    lesson_html: 'phy10/phy10_u1l1.html'
  });
  assert.strictEqual(verified.availableKinds.includes('html_view'), true, 'Verified HTML must be available');
});

test('CourseOverview: buildCourseDeepTutorContexts builds canonical u/l unit contexts', async () => {
  const mod: any = await import('../src/lib/courseStudyContext');
  assert.strictEqual(typeof mod.buildCourseDeepTutorContexts, 'function', 'buildCourseDeepTutorContexts must be exported');

  const contexts = mod.buildCourseDeepTutorContexts(
    { id: 'c1', slug: 'phy10p1', title: 'الفيزياء', subject: 'الفيزياء', subject_code: 'phy10p1', units: [] },
    [
      {
        id: 'u-1',
        unit_code: 'ch1',
        unit_name: 'الوحدة الأولى',
        lessons: [{ id: 'les-1', lesson_code: 'c1l2', lesson_name: 'الدرس الثاني' }]
      }
    ],
    'phy10p1'
  );

  assert.strictEqual(contexts.length, 1);
  assert.strictEqual(contexts[0].unit_code, 'u1');
  assert.strictEqual(contexts[0].lessons[0].lesson_code, 'l2');
});

test('ClassSession: sessionContextFilter filters simulations by course, teacher courses, and grade — returning empty for non-STEM', async () => {
  const mod: any = await import('../src/lib/sessionContextFilter');
  assert.strictEqual(typeof mod.resolveSessionContext, 'function', 'resolveSessionContext must be exported');
  assert.strictEqual(typeof mod.filterSimulationsByContext, 'function', 'filterSimulationsByContext must be exported');

  const sampleSims = [
    { id: '1', sim_key: 'ohms', title: 'Ohms', subject: 'physics', grade_low: 9, grade_high: 12, url: '', description: '', category: 'physics' },
    { id: '2', sim_key: 'frac', title: 'Fraction', subject: 'math', grade_low: 5, grade_high: 9, url: '', description: '', category: 'math' },
    { id: '3', sim_key: 'wave', title: 'Wave', subject: 'physics', grade_low: 11, grade_high: 12, url: '', description: '', category: 'physics' },
    { id: '4', sim_key: 'ph', title: 'pH', subject: 'chemistry', grade_low: 9, grade_high: 12, url: '', description: '', category: 'chemistry' },
    { id: '5', sim_key: 'gas', title: 'Gas', subject: 'science', grade_low: 8, grade_high: 12, url: '', description: '', category: 'science' }
  ];

  // 1. Grade 10 Physics session -> only Grade 10 Physics (excludes Wave 11-12, Chemistry, Math)
  const phyCtx = mod.resolveSessionContext({
    session: { id: 's1', class_course_id: 'cc1', teacher_id: 't1', subject: 'الفيزياء', grade: '10', course_slug: 'phy10p1' },
    teacherCourses: [{ id: 'cc1', course_slug: 'phy10p1', title: 'فيزياء 10', subject: 'الفيزياء', grade: '10' }]
  });
  assert.deepStrictEqual(phyCtx.allowedCategories, ['physics']);
  const phySims = mod.filterSimulationsByContext(sampleSims, phyCtx, 'all');
  assert.deepStrictEqual(phySims.map((s: any) => s.id), ['1']);

  // 2. Arabic / Humanities session -> empty allowedCategories & 0 sims
  const arabCtx = mod.resolveSessionContext({
    session: { id: 's2', class_course_id: 'cc2', teacher_id: 't2', subject: 'النحو والصرف', grade: '12', course_slug: 'nhw12p1' },
    teacherCourses: []
  });
  assert.deepStrictEqual(arabCtx.allowedCategories, []);
  assert.strictEqual(mod.filterSimulationsByContext(sampleSims, arabCtx, 'all').length, 0);

  // 3. Grade 8 Science session -> STEM categories compatible with Grade 8, excluding Grade 9-12 & 11-12 labs
  const sciCtx = mod.resolveSessionContext({
    session: { id: 's3', class_course_id: 'cc3', teacher_id: 't3', subject: 'العلوم', grade: '8', course_slug: 'sci8p1' },
    teacherCourses: []
  });
  const sciSims = mod.filterSimulationsByContext(sampleSims, sciCtx, 'all');
  assert.deepStrictEqual(sciSims.map((s: any) => s.id), ['5']);
});

test('ClassSession: resolveSessionSubcourses and resolveSessionPrintedPagesData work for any lesson & subcourse', async () => {
  const mod: any = await import('../src/lib/sessionContextFilter');
  assert.strictEqual(typeof mod.resolveSessionSubcourses, 'function', 'resolveSessionSubcourses must be exported');
  assert.strictEqual(typeof mod.resolveSessionPrintedPagesData, 'function', 'resolveSessionPrintedPagesData must be exported');

  const courseStructure = {
    id: '00000000-0000-0000-0000-000000000123',
    slug: 'arb10',
    subject_code: 'adb10p1',
    units: [],
    raw_subcourses: [
      {
        id: 'sc-nhw',
        slug: 'nahw10p1',
        title: 'النحو والصرف',
        subject_code: 'nhw10p1',
        units: [
          {
            id: 'u2',
            unit_code: 'c2',
            unit_name: 'الوحدة الثانية',
            lessons: [
              { id: 'les-3', lesson_code: 'c2l3', lesson_name: 'الدرس الثالث', start_page: 24, end_page: 31 }
            ]
          }
        ]
      },
      {
        id: 'sc-adb',
        slug: 'adab10',
        title: 'الأدب',
        subject_code: 'adb10p1',
        units: []
      }
    ]
  };

  const subcourses = mod.resolveSessionSubcourses(courseStructure);
  assert.strictEqual(subcourses.length, 2);
  assert.strictEqual(subcourses[0].subject_code, 'nhw10p1');

  const sub = subcourses[0];
  const unit = sub.units[0];
  const lesson = unit.lessons[0];

  // Resolves exact printed pages payload from active lesson & subcourse (never raw UUID)
  const payload = mod.resolveSessionPrintedPagesData({
    courseStructure,
    activeSubcourse: sub,
    activeUnit: unit,
    activeLesson: lesson,
    lessonData: {
      id: 'les-3',
      subject_code: '00000000-0000-0000-0000-000000000123', // malformed UUID fallback test
      lesson_code: 'l3',
      unit_code: 'u2',
      lesson_name: 'الدرس الثالث',
      start_page: 25,
      end_page: 32
    },
    fallbackCourseSlug: '00000000-0000-0000-0000-000000000123',
    unitCode: 'u2',
    lessonCode: 'l3'
  });

  assert.strictEqual(payload.subject_code, 'nhw10p1');
  assert.strictEqual(payload.unit_code, 'u2');
  assert.strictEqual(payload.lesson_code, 'l3');
  assert.strictEqual(payload.start_page, 25);
  assert.strictEqual(payload.end_page, 32);
  assert.strictEqual(payload.total_pages, 8);

  // Manual start page jump preserves positive total >= 1 and end >= start
  const jumped = mod.resolveSessionPrintedPagesData({
    courseStructure,
    activeSubcourse: sub,
    activeUnit: unit,
    activeLesson: lesson,
    lessonData: null,
    fallbackCourseSlug: 'nahw10p1',
    unitCode: 'u2',
    lessonCode: 'l3',
    startPageOverride: 40,
    endPageOverride: 10
  });
  assert.strictEqual(jumped.start_page, 40);
  assert.ok(jumped.end_page >= 40);
  assert.strictEqual(jumped.total_pages, jumped.end_page - jumped.start_page + 1);
});
