import { test, describe } from 'node:test';
import assert from 'node:assert';
import { 
  teacherService, 
  TeacherBookingOrder, 
  CreateBookingOrderPayload 
} from '../src/services/teacherService';

describe('Teacher Tutoring Real-time Booking & State Sync Suite', () => {
  const teacherId = 'teacher-realtime-test-01';
  const studentId = 'student-realtime-test-01';

  test('1. createBookingOrder populates teacher details and creates pending order', async () => {
    const payload: CreateBookingOrderPayload = {
      teacher_id: teacherId,
      teacher_name: 'أستاذ الكيمياء المعتمد',
      teacher_phone: '967771234567',
      teacher_specialization: 'الكيمياء',
      student_id: studentId,
      student_name: 'معتز اليماني',
      student_phone: '967712345678',
      offering_title: 'ورشة حل نماذج الأتمتة في الكيمياء',
      booking_date: '2026-10-25',
      booking_time: '18:00',
      duration_minutes: 60,
      pricing_type: 'yer',
      amount_yer: 5000
    };

    const order = await teacherService.createBookingOrder(payload);

    assert.ok(order.id, 'Order must have a generated ID');
    assert.ok(order.order_code.startsWith('ORD-YE-2026-'), 'Order code must follow Yemeni standard');
    assert.strictEqual(order.status, 'pending', 'Initial status must be pending');
    assert.strictEqual(order.teacher_name, 'أستاذ الكيمياء المعتمد', 'Teacher name must be populated');
    assert.strictEqual(order.teacher_phone, '967771234567', 'Teacher phone must be populated');
    assert.strictEqual(order.subject, 'الكيمياء', 'Subject must match');
  });

  test('2. subscribeToBookingOrders receives realtime booking_created and booking_updated events', async () => {
    const createdOrders: TeacherBookingOrder[] = [];
    const updatedOrders: TeacherBookingOrder[] = [];

    const unsubscribe = teacherService.subscribeToBookingOrders({
      teacherId,
      onOrderCreated: (ord) => {
        createdOrders.push(ord);
      },
      onOrderUpdated: (ord) => {
        updatedOrders.push(ord);
      }
    });

    assert.strictEqual(typeof unsubscribe, 'function', 'Subscription must return an unsubscribe function');

    // Create an order for this teacher
    const newOrder = await teacherService.createBookingOrder({
      teacher_id: teacherId,
      teacher_name: 'أستاذ الكيمياء المعتمد',
      teacher_phone: '967771234567',
      student_id: studentId,
      student_name: 'عصام أحمد',
      student_phone: '967733333333',
      offering_title: 'جلسة تقوية فردية',
      booking_date: '2026-10-26',
      booking_time: '19:00',
      pricing_type: 'points',
      amount_points: 60
    });

    // Check creation broadcast
    assert.ok(createdOrders.some(o => o.order_code === newOrder.order_code), 'Teacher subscription must receive created order');

    // Teacher confirms order
    const confirmedOrder = await teacherService.updateBookingOrderStatus(newOrder.id, 'confirmed', {
      meetingLink: '/session/live-chemistry-test',
      teacherNotes: 'يرجى تحضير مسائل الاتزان الكيميائي'
    });

    assert.strictEqual(confirmedOrder.status, 'confirmed');
    assert.strictEqual(confirmedOrder.meeting_link, '/session/live-chemistry-test');
    assert.ok(updatedOrders.some(o => o.order_code === newOrder.order_code && o.status === 'confirmed'), 'Teacher subscription must receive updated order');

    // Clean up
    unsubscribe();
  });

  test('3. updateBookingPaymentStatus preserves confirmed status and does not regress to pending', async () => {
    const order = await teacherService.createBookingOrder({
      teacher_id: teacherId,
      student_id: studentId,
      student_name: 'يحيى عبد الله',
      student_phone: '967775555555',
      offering_title: 'مراجعة وزارية',
      booking_date: '2026-10-27',
      booking_time: '16:00',
      pricing_type: 'yer',
      amount_yer: 4000
    });

    // Confirm order first
    await teacherService.updateBookingOrderStatus(order.id, 'confirmed');

    // Update payment status
    const paidOrder = await teacherService.updateBookingPaymentStatus(order.id, 'paid', 'cash_arranged');

    assert.strictEqual(paidOrder.payment_status, 'paid', 'Payment status must be updated to paid');
    assert.strictEqual(paidOrder.status, 'confirmed', 'Status must remain confirmed and NOT regress to pending');
  });

  test('4. In-booking messaging thread delivers messages and broadcasts', async () => {
    const receivedMsgs: any[] = [];
    const unsubscribe = teacherService.subscribeToBookingOrders({
      teacherId,
      onMessageReceived: (msg) => {
        receivedMsgs.push(msg);
      }
    });

    const order = await teacherService.createBookingOrder({
      teacher_id: teacherId,
      student_id: studentId,
      student_name: 'معتز اليماني',
      student_phone: '967712345678',
      offering_title: 'استفسار أتمتة',
      booking_date: '2026-10-28',
      booking_time: '17:00',
      pricing_type: 'points',
      amount_points: 50
    });

    const msg = await teacherService.sendBookingMessage(
      order.id,
      studentId,
      'student',
      'معتز اليماني',
      'أستاذ هل يمكن إرسال بنك الأسئلة قبل موعد الجلسة؟'
    );

    assert.ok(msg.id.startsWith('msg-'));
    assert.strictEqual(msg.content, 'أستاذ هل يمكن إرسال بنك الأسئلة قبل موعد الجلسة؟');

    const stored = teacherService.getBookingMessages(order.id);
    assert.ok(stored.some(m => m.id === msg.id), 'Message must be retrievable from order history');
    assert.ok(receivedMsgs.some(m => m.id === msg.id), 'Message must be broadcasted over subscription');

    unsubscribe();
  });
});
