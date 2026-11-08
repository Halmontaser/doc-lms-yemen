import crypto from 'crypto';
import { Router } from 'express';
import { 
  CurriculumAmendmentRequest, 
  MoePublishedResource, 
  PilotSchoolItem, 
  NineComponentsHealthItem, 
  MoeDashboardKPIs,
  SpecializationCode 
} from '../../src/types/moeSupervision';

/**
 * Calculates deadline based on 4 official Yemeni working days (excluding Friday & Saturday)
 */
export function calculate4DaySlaDeadline(startDate: Date = new Date()): string {
  const d = new Date(startDate);
  let addedDays = 0;
  while (addedDays < 4) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 5 && day !== 6) { // 5: Friday, 6: Saturday
      addedDays++;
    }
  }
  return d.toISOString();
}

export function isDeadlineBreached(deadlineIso: string): boolean {
  return new Date().getTime() > new Date(deadlineIso).getTime();
}

// In-memory resilient store for amendments
const initialAmendments: CurriculumAmendmentRequest[] = [
  {
    id: 'amend_phy_01',
    specialization_code: 'phy',
    type: 'question_correction',
    grade: '12',
    course_id: 'phy12',
    course_name: 'الفيزياء - الصف الثالث الثانوي العلمي',
    lesson_id: 'phy12_ch4_l2',
    lesson_title: 'المفاعلة الحثية ودائرة تيار متردد بها ملف حث عديم المقاومة',
    target_element_id: 'q_omr_1094',
    issue_description: 'تعديل صياغة الخيار (ب) وتدقيق التعليل العلمي النموذجي لتأكيد العلاقة الطردية بين التردد والمفاعلة الحثية.',
    suggested_amendment: 'التعليل المعتمد: المفاعلة الحثية تتناسب طردياً مع التردد ومعامل الحث الذاتي وفق القانون X_L = 2*pi*f*L، لذلك عند مضاعفة التردد تتضاعف المفاعلة الحثية.',
    official_reference: 'كتاب فيزياء 3ث - الجزء الثاني - صفحة 114 (طبعة 2025/2026)',
    priority: 'high',
    status: 'in_review',
    sla_business_days: 4,
    sla_deadline: calculate4DaySlaDeadline(new Date(Date.now() - 24 * 3600 * 1000)),
    is_sla_breached: false,
    supervisor_name: 'أ. د. عبد الرقيب الشامي',
    supervisor_specialization: 'الفيزياء',
    created_at: new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  },
  {
    id: 'amend_chem_02',
    specialization_code: 'chem',
    type: 'yt_video_correction',
    grade: '11',
    course_id: 'chem11',
    course_name: 'الكيمياء - الصف الثاني الثانوي',
    lesson_id: 'chem11_ch2_l1',
    lesson_title: 'الروابط الكيميائية ونظرية رابطة التكافؤ',
    target_element_id: 'vid_yt_chem_08',
    issue_description: 'فيديو الشرح الحالي غير متطابق مع المنهاج اليمني ويشرح تهجين d2sp3 بتسمية مغايرة لطبعة الوزارة.',
    suggested_amendment: 'استبدال الرابط بفيديو الشرح النموذجي المسجل لمعلمي صنعاء المعتمدين مع التركيز على أمثلة كتاب الوزارة.',
    official_reference: 'كتاب الكيمياء 2ث - صفحة 45',
    priority: 'normal',
    status: 'applied',
    sla_business_days: 4,
    sla_deadline: calculate4DaySlaDeadline(new Date(Date.now() - 48 * 3600 * 1000)),
    is_sla_breached: false,
    supervisor_name: 'أ. وفاء حميد الدين',
    supervisor_specialization: 'الكيمياء',
    created_at: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    applied_at: new Date(Date.now() - 12 * 3600 * 1000).toISOString()
  },
  {
    id: 'amend_qrn_03',
    specialization_code: 'qrn',
    type: 'html_content_amendment',
    grade: '9',
    course_id: 'quran9p1',
    course_name: 'القرآن الكريم - التاسع الأساسي',
    lesson_id: 'quran9_surah_hajj',
    lesson_title: 'سورة الحج - تلاوة وتفسير وأحكام التجويد',
    target_element_id: 'html_sec_p32',
    issue_description: 'تصحيح علامة الإقلاب في الآية الكريمة، وضبط رسم المصحف العثماني في صفحة الـ HTML.',
    suggested_amendment: 'تحديث النص العثماني وتلوين ميم الإقلاب بلون أخضر توضيحي لتعليم الطلاب حكم التجويد.',
    official_reference: 'مصحف مجمع الملك فهد / كتاب التلاوة والتجويد ص 18',
    priority: 'critical',
    status: 'verified',
    sla_business_days: 4,
    sla_deadline: calculate4DaySlaDeadline(new Date(Date.now() - 96 * 3600 * 1000)),
    is_sla_breached: false,
    supervisor_name: 'الشيخ / يحيى الكبسي',
    supervisor_specialization: 'القرآن الكريم والدراسات الإسلامية',
    created_at: new Date(Date.now() - 96 * 3600 * 1000).toISOString(),
    applied_at: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    verified_at: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
    supervisor_notes: 'تم فحص التعديل والمطابقة مع مصحف المدينة المعتمد وزارياً، واعتماده رسمياً.'
  }
];

const inMemoryAmendments: CurriculumAmendmentRequest[] = [...initialAmendments];

// In-memory resilient store for published official MoE resources
const inMemoryPublishedResources: MoePublishedResource[] = [
  {
    id: 'res_phy_01',
    specialization_code: 'phy',
    course_id: 'phy12',
    course_name: 'الفيزياء - الثالث الثانوي',
    lesson_id: 'phy12_ch4_l2',
    lesson_title: 'المفاعلة الحثية ودائرة تيار متردد',
    resource_type: 'question',
    title: 'سؤال وزاري نموذجي مؤتمت 2026: حساب المفاعلة الحثية عند تغير التردد',
    description: 'نموذج سؤال وزاري مكرر في اختبارات الأتمتة مع خطوات الحل والتعليل العلمي المعتمد.',
    payload: {
      question_text: 'ملف حث عديم المقاومة معامل حثه الذاتي (0.1 H) متصل بمصدر تيار متردد تردده (50 Hz). إذا زاد التردد إلى (100 Hz)، فإن مفاعلته الحثية:',
      options: ['تقل إلى النصف', 'تتضاعف', 'تزداد إلى أربعة أمثالها', 'تظل ثابتة'],
      correct_option: 1,
      scientific_explanation: 'وفق القانون X_L = 2*pi*f*L، العلاقة بين المفاعلة الحثية والتردد طردية بثبوت معامل الحث؛ لذلك عند مضاعفة التردد تتضاعف المفاعلة الحثية.'
    },
    author_name: 'أ. د. عبد الرقيب الشامي',
    author_role: 'رئيس فريق التوجيه التربوي لمادة الفيزياء',
    is_ministerial_certified: true,
    created_at: '2026-03-01T10:00:00Z'
  },
  {
    id: 'res_chem_02',
    specialization_code: 'chem',
    course_id: 'chem12',
    course_name: 'الكيمياء - الثالث الثانوي',
    lesson_id: 'chem12_ch1_l3',
    lesson_title: 'الخلايا الجلفانية وجهد القطب القياسي',
    resource_type: 'video',
    title: 'شرح معتمد لمعمل PhET: تجربة الخلايا الكهروكيميائية وحساب القوة الدافعة',
    description: 'فيديو تعليمي تفاعلي يربط تجربة معمل PhET الافتراضي بالمعادلات الوزارية المقررة.',
    payload: {
      video_url: 'https://www.youtube.com/watch?v=mock_chem_galvanic_ye',
      video_duration: '14:20'
    },
    author_name: 'أ. وفاء حميد الدين',
    author_role: 'موجه أول مادة الكيمياء - أمانة العاصمة',
    is_ministerial_certified: true,
    created_at: '2026-03-02T11:30:00Z'
  }
];

// 100 Pilot Schools representation (sample breakdown)
const inMemoryPilotSchools: PilotSchoolItem[] = [
  { id: 'pilot_01', name: 'ثانوية جمال عبد الناصر للمتفوقين', governorate: 'أمانة العاصمة / صنعاء', city: 'التحرير', manager_name: 'أ. محمد القاضي', type: 'public', students_count: 520, teachers_count: 36, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 96, license_number: 'MOE-PILOT-SAN-001', status: 'active' },
  { id: 'pilot_02', name: 'مدارس الرواد الحديثة النموذجية', governorate: 'أمانة العاصمة / صنعاء', city: 'حدة', manager_name: 'د. خالد عبد الله المنصوري', type: 'private', students_count: 480, teachers_count: 32, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 94, license_number: 'MOE-PILOT-SAN-002', status: 'active' },
  { id: 'pilot_03', name: 'ثانوية البيحاني النموذجية', governorate: 'عدن', city: 'صيرة', manager_name: 'أ. رمزي اليافعي', type: 'public', students_count: 390, teachers_count: 26, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 91, license_number: 'MOE-PILOT-ADN-003', status: 'active' },
  { id: 'pilot_04', name: 'مدارس الأمل الأهلية الحديثة', governorate: 'أمانة العاصمة / صنعاء', city: 'السبعين', manager_name: 'أ. عبد الرحمن الشامي', type: 'private', students_count: 310, teachers_count: 24, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 89, license_number: 'MOE-PILOT-SAN-004', status: 'active' },
  { id: 'pilot_05', name: 'ثانوية ناصر النموذجية بنين', governorate: 'تعز', city: 'المظفر', manager_name: 'أ. وليد الشرعبي', type: 'public', students_count: 440, teachers_count: 29, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 88, license_number: 'MOE-PILOT-TAZ-005', status: 'active' },
  { id: 'pilot_06', name: 'مجمع السعيد التربوي للبنات', governorate: 'إب', city: 'الظهار', manager_name: 'أ. أروى المليكي', type: 'public', students_count: 510, teachers_count: 34, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 92, license_number: 'MOE-PILOT-IBB-006', status: 'active' },
  { id: 'pilot_07', name: 'ثانوية المكلا النموذجية للبنين', governorate: 'حضرموت', city: 'المكلا', manager_name: 'أ. فؤاد باعباد', type: 'public', students_count: 380, teachers_count: 25, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 95, license_number: 'MOE-PILOT-HAD-007', status: 'active' },
  { id: 'pilot_08', name: 'مدرسة الثورة الأساسية الثانوية', governorate: 'الحديدة', city: 'الحوك', manager_name: 'أ. سالم حكمي', type: 'public', students_count: 290, teachers_count: 18, phet_labs_active: false, omr_quizzes_active: true, curriculum_pacing_percent: 82, license_number: 'MOE-PILOT-HOD-008', status: 'attention_needed' }
];

// Nine Components status
const inMemoryNineComponents: NineComponentsHealthItem[] = [
  { id: 'comp_1', name: 'عارض المناهج الرقمية HD', name_en: 'HD Digital Curriculum Viewer', status: 'operational', uptime_percent: 99.9, description: 'تحويل الكتب لنصوص تفاعلية خفيفة مقسمة لـ 7 مسارات تعلم لكل درس.' },
  { id: 'comp_2', name: 'معامل PhET STEM الذكية', name_en: 'Interactive STEM & PhET Labs', status: 'operational', uptime_percent: 99.8, description: 'مختبرات تفاعلية 3D في الفيزياء والكيمياء تعمل بلمس الشاشة دون استهلاك شبكة.' },
  { id: 'comp_3', name: 'محاكي الأتمتة الوزارية OMR', name_en: 'OMR Ministerial Exam Simulator', status: 'operational', uptime_percent: 100, description: 'ورقة التظليل الرسمية وبنك الأسئلة المقنن من 2018 حتى 2026 مع شروحات نموذجية.' },
  { id: 'comp_4', name: 'استوديو المعلم والطباعة A4', name_en: 'Teacher Studio & A4 Print Engine', status: 'operational', uptime_percent: 100, description: 'توليد دفاتر التحضير والاختبارات وطباعتها ورقياً بالترويسة الوزارية المتناظرة.' },
  { id: 'comp_5', name: 'محرك التنافس والمسابقات المنهجية', name_en: 'Live Inter-Class Quiz Arena', status: 'operational', uptime_percent: 99.7, description: 'منافسات علمية مباشرة لتعزيز الشغف بالعلوم والرياضيات بين الطلاب.' },
  { id: 'comp_6', name: 'معمل اللغات الصوتي التفاعلي', name_en: 'English Crescent Audio Lab', status: 'operational', uptime_percent: 99.6, description: 'تمارين الاستماع وتدريب النطق لمنهاج اللغة الإنجليزية المعتمد.' },
  { id: 'comp_7', name: 'ذكاء DeepTutor السقراطي', name_en: 'Socratic DeepTutor AI', status: 'operational', uptime_percent: 99.9, description: 'مساعد ذكي محكوم بنصوص المنهج اليمني لمنع الغش وترسيخ التفكير النقدي.' },
  { id: 'comp_8', name: 'بوابة التوجيه والرقابة الوزارية', name_en: 'MOE Supervision & Editorial Portal', status: 'operational', uptime_percent: 100, description: 'لوحة القيادة التوجيهية لموجهي الوزارة للرقابة المنهجية وتدقيق المدارس والمعلمين.' },
  { id: 'comp_9', name: 'محرك الأوفلاين والكاش PWA', name_en: 'Offline PWA & Ultra-Low Bandwidth Engine', status: 'operational', uptime_percent: 100, description: 'تخزين محلي IndexedDB بحجم < 150KB للدرس لضمان التعلم دون كهرباء أو إنترنت.' }
];

export function registerMoeSupervisionRoutes(app: any, getSupabaseAdmin?: () => any, authenticateUser?: any) {
  const router = Router();
  const auth = authenticateUser || ((req: any, res: any, next: any) => {
    if (!req.user) req.user = { id: 'default-moe-supervisor', user_metadata: { role: 'moe_supervisor' } };
    next();
  });

  // 1. Overview KPIs
  router.get('/api/moe-supervision/overview', auth, async (req: any, res: any) => {
    try {
      const spec = req.query.specialization as SpecializationCode | undefined;
      let amendments = [...inMemoryAmendments];
      let resources = [...inMemoryPublishedResources];

      if (spec && spec !== 'all') {
        amendments = amendments.filter(a => a.specialization_code === spec);
        resources = resources.filter(r => r.specialization_code === spec);
      }

      const totalAmendments = amendments.length;
      const pendingAmendments = amendments.filter(a => a.status === 'pending' || a.status === 'in_review').length;
      const appliedAmendments = amendments.filter(a => a.status === 'applied').length;
      const verifiedAmendments = amendments.filter(a => a.status === 'verified').length;
      const slaBreachedCount = amendments.filter(a => isDeadlineBreached(a.sla_deadline) && a.status !== 'verified').length;

      const kpis: MoeDashboardKPIs = {
        totalAmendments,
        pendingAmendments,
        appliedAmendments,
        verifiedAmendments,
        slaBreachedCount,
        totalPublishedResources: resources.length,
        pilotSchoolsCount: 100,
        pilotSchoolsAvgPacing: 92,
        freeTrialDaysRemaining: 98 // From 120 days (4 months)
      };

      res.json({
        success: true,
        kpis,
        dossierNumber: 'MOE-ITD-LMS-YE-2026/089',
        componentsCount: 9,
        activeSpecialization: spec || 'all'
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 2. Amendments List & Filtering
  router.get('/api/moe-supervision/amendments', auth, async (req: any, res: any) => {
    try {
      const { specialization, status, type, slaOverdue } = req.query;
      let list = [...inMemoryAmendments];

      if (specialization && specialization !== 'all') {
        list = list.filter(a => a.specialization_code === specialization);
      }
      if (status && status !== 'all') {
        list = list.filter(a => a.status === status);
      }
      if (type && type !== 'all') {
        list = list.filter(a => a.type === type);
      }
      if (slaOverdue === 'true') {
        list = list.filter(a => isDeadlineBreached(a.sla_deadline) && a.status !== 'verified');
      }

      // Update is_sla_breached dynamic state
      list = list.map(item => ({
        ...item,
        is_sla_breached: isDeadlineBreached(item.sla_deadline) && item.status !== 'verified'
      }));

      res.json({ success: true, amendments: list, total: list.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 3. Create Amendment Request (Automatically calculates 4 working days SLA)
  router.post('/api/moe-supervision/amendments', auth, async (req: any, res: any) => {
    try {
      const data = req.body;
      const id = `amend_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const now = new Date();
      const sla_deadline = calculate4DaySlaDeadline(now);

      const newAmendment: CurriculumAmendmentRequest = {
        id,
        specialization_code: data.specialization_code || 'phy',
        type: data.type || 'lesson_update',
        grade: String(data.grade || '12'),
        course_id: data.course_id || 'course_default',
        course_name: data.course_name || 'المقرر الدراسي',
        lesson_id: data.lesson_id || 'lesson_default',
        lesson_title: data.lesson_title || 'عنوان الدرس',
        target_element_id: data.target_element_id || '',
        issue_description: data.issue_description || '',
        suggested_amendment: data.suggested_amendment || '',
        official_reference: data.official_reference || '',
        priority: data.priority || 'normal',
        status: 'pending',
        sla_business_days: 4,
        sla_deadline,
        is_sla_breached: false,
        supervisor_name: data.supervisor_name || req.user?.user_metadata?.full_name || 'موجه المادة',
        supervisor_specialization: data.supervisor_specialization || 'الفيزياء',
        created_at: now.toISOString()
      };

      inMemoryAmendments.unshift(newAmendment);
      res.status(201).json({ success: true, amendment: newAmendment });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 4. Update Amendment Status (Verify / Review / Reject)
  router.patch('/api/moe-supervision/amendments/:id/status', auth, async (req: any, res: any) => {
    try {
      const { id } = req.params;
      const { status, supervisor_notes } = req.body;
      const idx = inMemoryAmendments.findIndex(a => a.id === id);

      if (idx === -1) {
        return res.status(404).json({ error: 'Amendment request not found' });
      }

      inMemoryAmendments[idx].status = status;
      if (supervisor_notes) {
        inMemoryAmendments[idx].supervisor_notes = supervisor_notes;
      }
      if (status === 'applied') {
        inMemoryAmendments[idx].applied_at = new Date().toISOString();
      }
      if (status === 'verified') {
        inMemoryAmendments[idx].verified_at = new Date().toISOString();
      }

      res.json({ success: true, amendment: inMemoryAmendments[idx] });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 5. Published Resources List
  router.get('/api/moe-supervision/resources', auth, async (req: any, res: any) => {
    try {
      const { specialization, lessonId } = req.query;
      let list = [...inMemoryPublishedResources];

      if (specialization && specialization !== 'all') {
        list = list.filter(r => r.specialization_code === specialization);
      }
      if (lessonId) {
        list = list.filter(r => r.lesson_id === lessonId);
      }

      res.json({ success: true, resources: list, total: list.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 6. Publish Official MoE Resource
  router.post('/api/moe-supervision/resources', auth, async (req: any, res: any) => {
    try {
      const data = req.body;
      const id = `res_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

      const newResource: MoePublishedResource = {
        id,
        specialization_code: data.specialization_code || 'phy',
        course_id: data.course_id || 'course_default',
        course_name: data.course_name || 'المقرر الدراسي',
        lesson_id: data.lesson_id || 'lesson_default',
        lesson_title: data.lesson_title || 'عنوان الدرس',
        resource_type: data.resource_type || 'question',
        title: data.title || 'مورد وزاري إثرائي معتمد',
        description: data.description || '',
        payload: data.payload || {},
        author_name: data.author_name || req.user?.user_metadata?.full_name || 'موجه المادة',
        author_role: data.author_role || 'موجه أول المادة بوزارة التربية والتعليم',
        is_ministerial_certified: true,
        created_at: new Date().toISOString()
      };

      inMemoryPublishedResources.unshift(newResource);
      res.status(201).json({ success: true, resource: newResource });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 7. Delete MoE Resource
  router.delete('/api/moe-supervision/resources/:id', auth, async (req: any, res: any) => {
    try {
      const { id } = req.params;
      const idx = inMemoryPublishedResources.findIndex(r => r.id === id);
      if (idx !== -1) {
        inMemoryPublishedResources.splice(idx, 1);
      }
      res.json({ success: true, deletedId: id });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 8. 100 Pilot Schools
  router.get('/api/moe-supervision/pilot-schools', auth, async (req: any, res: any) => {
    try {
      const { governorate } = req.query;
      let list = [...inMemoryPilotSchools];
      if (governorate && governorate !== 'all') {
        list = list.filter(s => s.governorate.includes(governorate as string));
      }
      res.json({ success: true, schools: list, totalCount: 100, loadedCount: list.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 9. Nine Components Health
  router.get('/api/moe-supervision/nine-components', auth, async (req: any, res: any) => {
    try {
      res.json({ success: true, components: inMemoryNineComponents });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.use(router);
}
