const { chromium } = require('playwright');
const fs = require('fs');

async function debug() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();

  page.on('console', msg => {
    console.log('BROWSER LOG:', msg.type(), msg.text());
  });
  page.on('pageerror', err => {
    console.log('BROWSER ERROR:', err.message);
  });

  // 1. Authenticate with real student session
  await page.goto('http://localhost:4000/auth', { waitUntil: 'domcontentloaded' });
  const studentSession = JSON.parse(fs.readFileSync('scripts/real_student_session.json', 'utf8'));

  // Put mock orders into localStorage
  const mockOrders = [
    {
      id: 'ord-101',
      order_code: 'ORD-YE-2026-TEST1',
      teacher_id: '75094046-fb3b-44d8-920c-b095bdfbd574',
      teacher_name: 'Hossam Hammed',
      teacher_phone: '967771234567',
      student_id: studentSession.user.id,
      student_name: 'Test Student',
      offering_title: 'جلسة كيمياء مراجعة الاختبار الوزاري',
      subject: 'الكيمياء',
      grade: '12',
      booking_date: '2026-10-25',
      booking_time: '18:00',
      duration_minutes: 60,
      status: 'pending',
      pricing_type: 'yer',
      amount_yer: 4500,
      payment_status: 'unpaid',
      created_at: new Date().toISOString()
    },
    {
      id: 'ord-102',
      order_code: 'ORD-YE-2026-TEST2',
      teacher_id: '75094046-fb3b-44d8-920c-b095bdfbd574',
      teacher_name: 'Hossam Hammed',
      teacher_phone: '967771234567',
      student_id: studentSession.user.id,
      student_name: 'Test Student',
      offering_title: 'ورشة حل مسائل العضوية',
      subject: 'الكيمياء',
      grade: '12',
      booking_date: '2026-10-26',
      booking_time: '20:00',
      duration_minutes: 60,
      status: 'confirmed',
      meeting_link: '/session/tutor-ord-102',
      pricing_type: 'yer',
      amount_yer: 4500,
      payment_status: 'paid',
      created_at: new Date().toISOString()
    }
  ];

  await page.evaluate(({ sess, orders }) => {
    localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(sess));
    localStorage.setItem('lms_auth_user', JSON.stringify(sess.user));
    localStorage.setItem('all_booking_orders', JSON.stringify(orders));
    localStorage.setItem('lms_booking_orders', JSON.stringify(orders));
  }, { sess: studentSession, orders: mockOrders });

  // 2. Navigate to /my-bookings
  console.log('Navigating to http://localhost:4000/my-bookings...');
  await page.goto('http://localhost:4000/my-bookings', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);

  // Monitor DOM mutations / class changes on booking list container over 5 seconds
  const blinkDetections = await page.evaluate(async () => {
    return new Promise((resolve) => {
      let renderCount = 0;
      let spinnerToggles = 0;
      let orderListChanges = 0;

      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === 'childList') {
            orderListChanges++;
          }
        }
      });

      const root = document.getElementById('root');
      if (root) {
        observer.observe(root, { childList: true, subtree: true, attributes: true });
      }

      setTimeout(() => {
        observer.disconnect();
        resolve({
          orderListChanges,
          cardsCount: document.querySelectorAll('.rounded-3xl').length
        });
      }, 4000);
    });
  });

  console.log('Mutation stats in 4 seconds:', blinkDetections);
  await page.screenshot({ path: 'test_my_bookings_rendered.png', fullPage: true });
  console.log('Saved test_my_bookings_rendered.png');

  await browser.close();
}

debug().catch(console.error);
