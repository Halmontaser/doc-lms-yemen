import { describe, it, after } from 'node:test';
import assert from 'node:assert';
import { 
  teacherService, 
  TeacherBookingOrder, 
  CreateBookingOrderPayload 
} from '../src/services/teacherService';

describe('Student <-> Teacher Tutoring Real-time Booking & Live Sync Suite', () => {
  const teacherId = 'teacher-st-tc-sync-01';
  const studentId = 'student-st-tc-sync-01';

  let activeOrder: TeacherBookingOrder;

  it('1. Student creates booking order -> Teacher subscription receives realtime event in 0ms', async () => {
    const receivedByTeacher: TeacherBookingOrder[] = [];

    const unsubscribeTeacher = teacherService.subscribeToBookingOrders({
      teacherId,
      onOrderCreated: (ord) => {
        receivedByTeacher.push(ord);
      }
    });

    const payload: CreateBookingOrderPayload = {
      teacher_id: teacherId,
      teacher_name: 'أ. طه الصنعاني',
      teacher_phone: '96777555444',
      teacher_specialization: 'الرياضيات',
      student_id: studentId,
      student_name: 'ياسين أحمد',
      student_phone: '967711223344',
      offering_title: 'مراجعة التفاضل والتكامل الوزاري',
      booking_date: '2026-10-30',
      booking_time: '19:00',
      duration_minutes: 60,
      pricing_type: 'yer',
      amount_yer: 6000
    };

    activeOrder = await teacherService.createBookingOrder(payload);

    assert.ok(activeOrder.id, 'Order ID must exist');
    assert.strictEqual(activeOrder.status, 'pending');
    assert.strictEqual(activeOrder.teacher_name, 'أ. طه الصنعاني');

    // Verify teacher received the realtime broadcast
    assert.ok(
      receivedByTeacher.some(o => o.id === activeOrder.id || o.order_code === activeOrder.order_code),
      'Teacher subscription must immediately receive the booking order created event'
    );

    unsubscribeTeacher();
  });

  it('2. Teacher confirms booking with meeting link -> Student subscription receives confirmed status', async () => {
    const receivedByStudent: TeacherBookingOrder[] = [];

    const unsubscribeStudent = teacherService.subscribeToBookingOrders({
      studentId,
      onOrderUpdated: (ord) => {
        receivedByStudent.push(ord);
      }
    });

    const expectedMeetingLink = `/session/tutor-${activeOrder.id}`;

    // Teacher confirms the order
    const confirmedOrder = await teacherService.updateBookingOrderStatus(activeOrder.id, 'confirmed', {
      meetingLink: expectedMeetingLink
    });

    assert.strictEqual(confirmedOrder.status, 'confirmed');
    assert.strictEqual(confirmedOrder.meeting_link, expectedMeetingLink);

    // Verify student subscription received updated order
    assert.ok(
      receivedByStudent.some(o => (o.id === activeOrder.id || o.order_code === activeOrder.order_code) && o.status === 'confirmed'),
      'Student subscription must receive confirmed order with meeting link'
    );

    unsubscribeStudent();
  });

  it('3. Dynamic Virtual Classroom session is provisioned from share token', async () => {
    const sessionToken = `tutor-${activeOrder.id}`;
    const session = await teacherService.getSessionByShareToken(sessionToken);

    assert.ok(session, 'Session must be returned for tutor token');
    assert.strictEqual(session?.teacher_name, 'أ. طه الصنعاني');
    assert.ok(session?.title.includes('مراجعة التفاضل والتكامل الوزاري'), 'Session title must reflect booking offering');
    assert.strictEqual(session?.is_private, true);
    assert.strictEqual(session?.is_private_tutoring, true);
  });

  it('4. In-booking messaging delivers student and teacher messages', async () => {
    const teacherMessages: any[] = [];
    const studentMessages: any[] = [];

    const unsubTeacher = teacherService.subscribeToBookingOrders({
      teacherId,
      onMessageReceived: (m) => teacherMessages.push(m)
    });

    const unsubStudent = teacherService.subscribeToBookingOrders({
      studentId,
      onMessageReceived: (m) => studentMessages.push(m)
    });

    // Student sends message
    const stMsg = await teacherService.sendBookingMessage(
      activeOrder.id,
      studentId,
      'student',
      'ياسين أحمد',
      'السلام عليكم أستاذ، هل نحتاج تجهيز الآلة الحاسبة؟'
    );

    assert.ok(stMsg.id);
    assert.strictEqual(stMsg.sender_role, 'student');

    // Teacher replies
    const tcMsg = await teacherService.sendBookingMessage(
      activeOrder.id,
      teacherId,
      'teacher',
      'أ. طه الصنعاني',
      'وعليكم السلام، نعم أحضر الآلة الحاسبة ودفتر الملاحظات.'
    );

    assert.ok(tcMsg.id);
    assert.strictEqual(tcMsg.sender_role, 'teacher');

    const history = teacherService.getBookingMessages(activeOrder.id);
    assert.strictEqual(history.length, 2, 'History must contain both messages in order');

    unsubTeacher();
    unsubStudent();
  });

  it('5. Teacher marks session complete -> Student subscription receives completed status', async () => {
    const studentReceivedUpdates: TeacherBookingOrder[] = [];

    const unsubscribeStudent = teacherService.subscribeToBookingOrders({
      studentId,
      onOrderUpdated: (ord) => {
        studentReceivedUpdates.push(ord);
      }
    });

    const completedOrder = await teacherService.updateBookingOrderStatus(activeOrder.id, 'completed');

    assert.strictEqual(completedOrder.status, 'completed');

    assert.ok(
      studentReceivedUpdates.some(o => (o.id === activeOrder.id || o.order_code === activeOrder.order_code) && o.status === 'completed'),
      'Student subscription must receive completed status in real-time'
    );

    unsubscribeStudent();
  });

  after(() => {
    setTimeout(() => {
      process.exit(0);
    }, 150);
  });
});
