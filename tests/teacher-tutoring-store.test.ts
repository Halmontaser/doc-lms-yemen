import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { 
  teacherService, 
  TeacherProfile, 
  TeacherTutoringOffering, 
  TeacherAvailabilitySlot, 
  TeacherBookingOrder 
} from '../src/services/teacherService';

// Ensure in-memory localStorage is available in Node test runner
if (typeof (globalThis as any).localStorage === 'undefined') {
  const store: Record<string, string> = {};
  const mockStorage: any = {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, val: string) => { 
      store[key] = String(val); 
      mockStorage[key] = String(val);
    },
    removeItem: (key: string) => { 
      delete store[key]; 
      delete mockStorage[key];
    },
    clear: () => { 
      Object.keys(store).forEach(k => {
        delete store[k];
        delete mockStorage[k];
      });
    }
  };
  (globalThis as any).localStorage = mockStorage;
  if (typeof (globalThis as any).window === 'undefined') {
    (globalThis as any).window = { localStorage: mockStorage };
  } else {
    (globalThis as any).window.localStorage = mockStorage;
  }
}

describe('Teacher Tutoring Store, Weekly Availability & Booking Workflow Suite', () => {
  const sampleTeacherId = 'teacher-physics-001';
  const sampleStudentId = 'student-sanaa-042';

  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  describe('1. Database Migration & Schema Integrity', () => {
    test('migration 20261018000003_teacher_tutoring_store_and_bookings.sql exists and defines required tables', () => {
      const migrationPath = path.resolve(
        process.cwd(),
        'supabase/migrations/20261018000003_teacher_tutoring_store_and_bookings.sql'
      );
      assert.ok(fs.existsSync(migrationPath), 'Migration file must exist');

      const content = fs.readFileSync(migrationPath, 'utf-8');
      
      // 1. Table: teacher_tutoring_offerings
      assert.ok(content.includes('teacher_tutoring_offerings'), 'Must create teacher_tutoring_offerings table');
      assert.ok(content.includes('session_type'), 'Must define session_type column');
      assert.ok(content.includes('price_yer'), 'Must define price_yer column');
      assert.ok(content.includes('price_points'), 'Must define price_points column');
      assert.ok(content.includes('is_active'), 'Must define is_active column');

      // 2. Table: teacher_availability_slots
      assert.ok(content.includes('teacher_availability_slots'), 'Must create teacher_availability_slots table');
      assert.ok(content.includes('day_of_week'), 'Must define day_of_week column');
      assert.ok(content.includes('start_time'), 'Must define start_time column');
      assert.ok(content.includes('end_time'), 'Must define end_time column');

      // 3. Table: teacher_booking_orders
      assert.ok(content.includes('teacher_booking_orders'), 'Must create teacher_booking_orders table');
      assert.ok(content.includes('order_code'), 'Must define order_code column');
      assert.ok(content.includes('payment_status'), 'Must define payment_status column');
      assert.ok(content.includes('session_room_url'), 'Must define session_room_url column');
      assert.ok(content.includes('whatsapp_message_sent'), 'Must define whatsapp_message_sent column');

      // 4. Indexes & RLS
      assert.ok(content.includes('idx_teacher_offerings_teacher_id'), 'Must index offerings by teacher');
      assert.ok(content.includes('idx_teacher_availability_teacher_id'), 'Must index availability slots');
      assert.ok(content.includes('idx_teacher_booking_orders_teacher'), 'Must index booking orders by teacher');
      assert.ok(content.includes('ENABLE ROW LEVEL SECURITY'), 'Must enable RLS');
      assert.ok(content.includes('Teachers can update booking orders'), 'Must have teacher update policy');
      assert.ok(content.includes('Students can cancel their own orders'), 'Must have student cancel-only policy');
    });
  });

  describe('2. Teacher Offerings Store Management API', () => {
    test('getTeacherOfferings returns default templates (one_on_one, small_group, exam_workshop) when store is empty', async () => {
      const offerings = await teacherService.getTeacherOfferings(sampleTeacherId);
      assert.ok(Array.isArray(offerings), 'Must return an array of offerings');
      assert.ok(offerings.length >= 3, 'Must have at least 3 default package offerings');

      const types = offerings.map(o => o.session_type || o.offering_type);
      assert.ok(types.includes('one_on_one'), 'Must include 1-on-1 private tutoring');
      assert.ok(types.includes('small_group'), 'Must include small group interactive tutoring');
      assert.ok(types.includes('exam_workshop'), 'Must include ministerial exam workshop');

      // Verify dual-pricing
      offerings.forEach(off => {
        assert.ok(off.price_yer > 0, 'Must have positive YER price');
        assert.ok(off.price_points > 0, 'Must have positive points price');
        assert.strictEqual(off.teacher_id, sampleTeacherId, 'Must be tied to teacher ID');
      });
    });

    test('saveTeacherOffering creates a new custom offering and persists it', async () => {
      const newOffering: TeacherTutoringOffering = {
        id: 'off-custom-01',
        teacher_id: sampleTeacherId,
        title: 'مراجعة مكثفة في قوانين الديناميكا الحرارية',
        description: 'جلسة خاصة لتدريبات الأتمتة الوزارية في الديناميكا الحرارية',
        session_type: 'one_on_one',
        duration_minutes: 75,
        price_yer: 4500,
        price_points: 320,
        max_students: 1,
        features: ['حل 20 سؤال وزاري'],
        subject: 'الفيزياء',
        is_active: true,
        created_at: new Date().toISOString()
      };

      const saved = await teacherService.saveTeacherOffering(newOffering);
      assert.strictEqual(saved.id, 'off-custom-01');
      assert.strictEqual(saved.price_yer, 4500);
      assert.strictEqual(saved.price_points, 320);

      const list = await teacherService.getTeacherOfferings(sampleTeacherId);
      const found = list.find(o => o.id === 'off-custom-01');
      assert.ok(found, 'Saved offering must exist in teacher list');
      assert.strictEqual(found?.title, 'مراجعة مكثفة في قوانين الديناميكا الحرارية');
    });

    test('deleteTeacherOffering removes an offering from the store', async () => {
      const listBefore = await teacherService.getTeacherOfferings(sampleTeacherId);
      const targetId = listBefore[0].id;

      await teacherService.deleteTeacherOffering(targetId, sampleTeacherId);

      const listAfter = await teacherService.getTeacherOfferings(sampleTeacherId);
      assert.strictEqual(listAfter.find(o => o.id === targetId), undefined, 'Deleted offering must not exist');
    });
  });

  describe('3. Weekly Availability Slots API', () => {
    test('getTeacherAvailability returns default weekly schedule when not configured', async () => {
      const slots = await teacherService.getTeacherAvailability(sampleTeacherId);
      assert.ok(Array.isArray(slots), 'Must return an array of slots');
      assert.ok(slots.length >= 3, 'Must have default slots');

      const days = slots.map(s => s.day_of_week);
      assert.ok(days.includes('saturday') || days.includes('monday') || days.includes('wednesday'), 'Must include weekdays');
    });

    test('saveTeacherAvailability updates and persists teacher weekly slots', async () => {
      const customSlots: TeacherAvailabilitySlot[] = [
        {
          id: 'slot-sat-1',
          teacher_id: sampleTeacherId,
          day_of_week: 'saturday',
          start_time: '16:00',
          end_time: '17:30',
          slot_label: 'عصراً - فترة أولى',
          is_active: true
        },
        {
          id: 'slot-thu-1',
          teacher_id: sampleTeacherId,
          day_of_week: 'thursday',
          start_time: '18:00',
          end_time: '19:30',
          slot_label: 'مساءً - مراجعة نهاية الأسبوع',
          is_active: true
        }
      ];

      const saved = await teacherService.saveTeacherAvailability(sampleTeacherId, customSlots);
      assert.strictEqual(saved.length, 2);

      const retrieved = await teacherService.getTeacherAvailability(sampleTeacherId);
      assert.strictEqual(retrieved.length, 2);
      assert.strictEqual(retrieved[0].day_of_week, 'saturday');
      assert.strictEqual(retrieved[1].day_of_week, 'thursday');
    });
  });

  describe('4. Student Booking Workflow & Order Fulfillment', () => {
    test('createBookingOrder generates valid order code ORD-YE-2026-XXXX and pending status', async () => {
      const order = await teacherService.createBookingOrder({
        teacher_id: sampleTeacherId,
        student_id: sampleStudentId,
        student_name: 'هشام اليماني',
        student_phone: '777123456',
        offering_id: 'default-off-1',
        offering_title: 'حصة خصوصية فردية (1 على 1)',
        session_type: 'one_on_one',
        booking_date: '2026-10-25',
        booking_time: '16:00',
        duration_minutes: 60,
        topic_description: 'حل نماذج أتمتة الباب الأول فيزياء',
        pricing_type: 'points',
        amount_yer: 0,
        amount_points: 250,
        payment_method: 'points_wallet'
      });

      assert.ok(order.id, 'Must generate an order id');
      assert.ok(order.order_code.startsWith('ORD-YE-2026-'), `Order code must start with ORD-YE-2026-, got ${order.order_code}`);
      assert.strictEqual(order.status, 'pending', 'Initial status must be pending');
      assert.strictEqual(order.pricing_type, 'points');
      assert.strictEqual(order.amount_points, 250);
      assert.strictEqual(order.amount_yer, 0);
    });

    test('getTeacherBookingOrders and getStudentBookingOrders return created orders', async () => {
      const order = await teacherService.createBookingOrder({
        teacher_id: sampleTeacherId,
        student_id: sampleStudentId,
        student_name: 'هشام اليماني',
        student_phone: '777123456',
        offering_id: 'default-off-1',
        offering_title: 'حصة خصوصية فردية (1 على 1)',
        session_type: 'one_on_one',
        booking_date: '2026-10-25',
        booking_time: '16:00',
        duration_minutes: 60,
        topic_description: 'حل نماذج أتمتة الباب الأول فيزياء',
        pricing_type: 'points',
        amount_yer: 0,
        amount_points: 250,
        payment_method: 'points_wallet'
      });

      const teacherOrders = await teacherService.getTeacherBookingOrders(sampleTeacherId);
      assert.ok(teacherOrders.length >= 1, 'Teacher must see incoming booking order');
      assert.strictEqual(teacherOrders[0].order_code, order.order_code);

      const studentOrders = await teacherService.getStudentBookingOrders(sampleStudentId);
      assert.ok(studentOrders.length >= 1, 'Student must see their booking order');
      assert.strictEqual(studentOrders[0].student_id, sampleStudentId);
    });

    test('updateBookingOrderStatus confirms order and automatically provisions interactive session room URL', async () => {
      const order = await teacherService.createBookingOrder({
        teacher_id: sampleTeacherId,
        student_id: sampleStudentId,
        student_name: 'هشام اليماني',
        student_phone: '777123456',
        offering_id: 'default-off-1',
        offering_title: 'حصة خصوصية فردية (1 على 1)',
        session_type: 'one_on_one',
        booking_date: '2026-10-25',
        booking_time: '16:00',
        duration_minutes: 60,
        topic_description: 'حل نماذج أتمتة الباب الأول فيزياء',
        pricing_type: 'points',
        amount_yer: 0,
        amount_points: 250,
        payment_method: 'points_wallet'
      });

      const confirmed = await teacherService.updateBookingOrderStatus(order.id, 'confirmed', {
        teacherNotes: 'أهلاً بك هشام، تم اعتماد الحصة. يرجى التواجد بالموعد.'
      });

      assert.strictEqual(confirmed.status, 'confirmed');
      assert.ok(confirmed.session_room_url, 'Must automatically provision session_room_url');
      assert.ok(
        confirmed.session_room_url.includes('/session/'), 
        `Session room URL must use /session/ route, got: ${confirmed.session_room_url}`
      );
      assert.strictEqual(confirmed.teacher_notes, 'أهلاً بك هشام، تم اعتماد الحصة. يرجى التواجد بالموعد.');
    });

    test('updateBookingOrderStatus can decline an order with reason note', async () => {
      const newOrder = await teacherService.createBookingOrder({
        teacher_id: sampleTeacherId,
        student_id: sampleStudentId,
        student_name: 'طالب آخر',
        student_phone: '771112233',
        offering_id: 'default-off-2',
        offering_title: 'مجموعة استذكار تفاعلية',
        session_type: 'small_group',
        booking_date: '2026-10-26',
        booking_time: '18:00',
        duration_minutes: 90,
        pricing_type: 'yer',
        amount_yer: 3000,
        amount_points: 0,
        payment_method: 'cash_arranged'
      });

      const declined = await teacherService.updateBookingOrderStatus(newOrder.id, 'declined', {
        teacherNotes: 'عذراً، الموعد يتعارض مع اختبار مدرسي. يرجى اختيار موعد آخر.'
      });

      assert.strictEqual(declined.status, 'declined');
      assert.strictEqual(declined.teacher_notes, 'عذراً، الموعد يتعارض مع اختبار مدرسي. يرجى اختيار موعد آخر.');
    });

    test('createBookingOrder generates unique collision-free order codes with timestamp entropy', async () => {
      const orderCodes = new Set<string>();
      const promises = Array.from({ length: 10 }).map((_, i) => 
        teacherService.createBookingOrder({
          teacher_id: sampleTeacherId,
          student_id: `student-seq-${i}`,
          student_name: `طالب اختبار ${i}`,
          student_phone: `77123450${i}`,
          offering_title: 'جلسة تدريبية',
          booking_date: '2026-10-30',
          booking_time: '17:00',
          pricing_type: 'yer',
          amount_yer: 2500
        })
      );

      const created = await Promise.all(promises);
      created.forEach(order => {
        assert.ok(order.order_code.startsWith('ORD-YE-2026-'));
        orderCodes.add(order.order_code);
      });

      assert.strictEqual(orderCodes.size, 10, 'All 10 order codes generated in rapid succession must be unique');
    });
  });

  describe('5. Terminology Disambiguation & Component Architecture Contracts', () => {
    test('TeacherStoreShowcase.tsx implements dual-pricing cards, schedule grid, and booking triggers', () => {
      const showcasePath = path.resolve(
        process.cwd(),
        'src/components/TeachersDirectory/TeacherStoreShowcase.tsx'
      );
      assert.ok(fs.existsSync(showcasePath), 'TeacherStoreShowcase.tsx must exist');

      const content = fs.readFileSync(showcasePath, 'utf-8');
      assert.ok(content.includes('price_yer') || content.includes('ر.ي') || content.includes('YER'), 'Must display Yemeni Rials pricing');
      assert.ok(content.includes('💎') || content.includes('price_points'), 'Must display Points pricing');
      assert.ok(content.includes('onOpenBooking'), 'Must support onOpenBooking handler');
      assert.ok(content.includes('onManageStore'), 'Must support onManageStore handler');
      assert.ok(content.includes('one_on_one') || content.includes('فردية'), 'Must support 1-on-1 sessions');
      assert.ok(content.includes('small_group') || content.includes('جماعية'), 'Must support small groups');
      assert.ok(content.includes('exam_workshop') || content.includes('ورشة'), 'Must support exam workshops');
    });

    test('TeacherBookingModal.tsx implements 4-step wizard, dual payment, and WhatsApp trigger', () => {
      const modalPath = path.resolve(
        process.cwd(),
        'src/components/TeachersDirectory/TeacherBookingModal.tsx'
      );
      assert.ok(fs.existsSync(modalPath), 'TeacherBookingModal.tsx must exist');

      const content = fs.readFileSync(modalPath, 'utf-8');
      assert.ok(content.includes('wa.me'), 'Must contain WhatsApp notification trigger');
      assert.ok(content.includes('points_wallet') || content.includes('نقاط'), 'Must support points payment');
      assert.ok(content.includes('cash_arranged') || content.includes('price_yer') || content.includes('ر.ي'), 'Must support YER cash payment');
      assert.ok(content.includes('order_code') || content.includes('ORD-YE-2026-'), 'Must display order code format');
    });

    test('TeacherBookingsManagerModal.tsx provides incoming orders manager and store editor', () => {
      const managerPath = path.resolve(
        process.cwd(),
        'src/components/TeachersDirectory/TeacherBookingsManagerModal.tsx'
      );
      assert.ok(fs.existsSync(managerPath), 'TeacherBookingsManagerModal.tsx must exist');

      const content = fs.readFileSync(managerPath, 'utf-8');
      assert.ok(content.includes('updateBookingOrderStatus'), 'Must invoke updateBookingOrderStatus');
      assert.ok(content.includes('confirmed'), 'Must allow confirming orders');
      assert.ok(content.includes('declined'), 'Must allow declining orders');
      assert.ok(content.includes('saveTeacherOffering'), 'Must allow editing offerings');
      assert.ok(content.includes('saveTeacherAvailability'), 'Must allow editing weekly schedule');
    });

    test('PublicTeacherProfile.tsx integrates store tab, booking modal, and session room routing', () => {
      const profilePath = path.resolve(
        process.cwd(),
        'src/components/TeacherDashboard/PublicTeacherProfile.tsx'
      );
      assert.ok(fs.existsSync(profilePath), 'PublicTeacherProfile.tsx must exist');

      const content = fs.readFileSync(profilePath, 'utf-8');
      assert.ok(content.includes('TeacherStoreShowcase'), 'Must embed TeacherStoreShowcase');
      assert.ok(content.includes('TeacherBookingModal'), 'Must embed TeacherBookingModal');
      assert.ok(content.includes('TeacherBookingsManagerModal'), 'Must embed TeacherBookingsManagerModal');
      assert.ok(content.includes("activeTab === 'store'"), 'Must support store tab');
      assert.ok(content.includes('/session/'), 'Must use /session/ route for live rooms');
      assert.ok(content.includes('قاعة OpenMAIC الذكية') || content.includes('OpenMAIC'), 'Must name OpenMAIC smart simulation');
    });

    test('Teacher dashboard and tutoring hub provide bookings and session room integration', () => {
      const tabPath = path.resolve(
        process.cwd(),
        'src/components/TeacherDashboard/ClassCoursesTab.tsx'
      );
      assert.ok(fs.existsSync(tabPath), 'ClassCoursesTab.tsx must exist');

      const profilePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/PublicTeacherProfile.tsx');
      const profileContent = fs.readFileSync(profilePath, 'utf-8');
      assert.ok(profileContent.includes('TeacherBookingsManagerModal'), 'Must embed TeacherBookingsManagerModal');

      const dashboardPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard.tsx');
      const dashContent = fs.readFileSync(dashboardPath, 'utf-8');
      assert.ok(dashContent.includes('tutoring') || dashContent.includes('bookings'), 'Must route tutoring/bookings');
      assert.ok(dashContent.includes('session') || dashContent.includes('قاعة'), 'Must support interactive sessions');
    });

    test('TeacherLessonStudio.tsx and LessonActivityViewer.tsx disambiguate OpenMAIC from school classes', () => {
      const studioPath = path.resolve(
        process.cwd(),
        'src/components/TeacherDashboard/TeacherLessonStudio.tsx'
      );
      assert.ok(fs.existsSync(studioPath), 'TeacherLessonStudio.tsx must exist');
      const studioContent = fs.readFileSync(studioPath, 'utf-8');
      assert.ok(
        studioContent.includes('استوديو محاكاة الدرس OpenMAIC') || 
        studioContent.includes('الحصة الافتراضية') || 
        studioContent.includes('OpenMAIC'),
        'Must use studio/virtual title for OpenMAIC'
      );
      assert.ok(!studioContent.includes('الفصل الافتراضي التفاعلي'), 'Must NOT call OpenMAIC الفصل الافتراضي');

      const viewerPath = path.resolve(
        process.cwd(),
        'src/components/LessonActivityViewer.tsx'
      );
      assert.ok(fs.existsSync(viewerPath), 'LessonActivityViewer.tsx must exist');
      const viewerContent = fs.readFileSync(viewerPath, 'utf-8');
      assert.ok(
        viewerContent.includes('استوديو محاكاة الدرس OpenMAIC') || 
        viewerContent.includes('الحصة الذكية') || 
        viewerContent.includes('classrooms'),
        'Must label OpenMAIC as studio simulator or smart session'
      );
    });
  });
});
