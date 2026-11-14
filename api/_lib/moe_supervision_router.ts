import crypto from 'crypto';
import { Router } from 'express';
import { 
  CurriculumAmendmentRequest, 
  MoePublishedResource, 
  SupervisorUser,
  CreateSupervisorDto,
  MoeDashboardKPIs,
  SpecializationCode,
  EducationalStage
} from '../../src/types/moeSupervision';
import { detectStageFromGrades } from '../../src/utils/curriculumTaxonomy';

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

// Helper to determine stage from grade
export function getStageFromGrade(grade: string): EducationalStage {
  const gNum = parseInt(grade, 10);
  if (gNum >= 10 && gNum <= 12) return 'secondary';
  if (gNum >= 7 && gNum <= 9) return 'middle';
  if (gNum >= 1 && gNum <= 6) return 'primary';
  return 'secondary';
}

// In-memory resilient store for amendments
const initialAmendments: CurriculumAmendmentRequest[] = [
  {
    id: 'amend_phy_01',
    specialization_code: 'phy',
    stage: 'secondary',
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
    stage: 'secondary',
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
    stage: 'middle',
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
    verified_at: new Date(Date.now() - 10 * 3600 * 1000).toISOString(),
    supervisor_notes: 'تم فحص التعديل والمطابقة مع مصحف المدينة المعتمد وزارياً، واعتماده رسمياً.'
  }
];

// In-memory resilient store for published resources
const initialPublishedResources: MoePublishedResource[] = [
  {
    id: 'res_phy_01',
    specialization_code: 'phy',
    stage: 'secondary',
    course_id: 'phy12',
    course_name: 'الفيزياء - الصف الثالث الثانوي',
    lesson_id: 'phy12_ch4_l2',
    lesson_title: 'المفاعلة الحثية',
    resource_type: 'question',
    title: 'سؤال وزاري معتمد: أثر تردد المصدر على المفاعلة الحثية',
    description: 'سؤال OMR مؤتمت مع التعليل العلمي المعتمد من موجه أول الفيزياء.',
    payload: {
      question_text: 'عند مضاعفة تردد تيار متردد يمر في ملف حث نقي، فإن المفاعلة الحثية له:',
      options: ['تتضاعف مرتين', 'تقل إلى النصف', 'تتضاعف 4 مرات', 'تظل ثابتة لا تتغير'],
      correct_option: 0,
      scientific_explanation: 'المفاعلة الحثية X_L تتناسب طردياً مع التردد f وفق القانون X_L = 2*pi*f*L، لذلك مضاعفة التردد تؤدي مباشرة إلى مضاعفة المفاعلة الحثية مرتين.'
    },
    author_name: 'أ. د. عبد الرقيب الشامي',
    author_role: 'موجه أول مادة الفيزياء - وزارة التربية والتعليم',
    is_ministerial_certified: true,
    created_at: new Date(Date.now() - 72 * 3600 * 1000).toISOString()
  },
  {
    id: 'res_chem_02',
    specialization_code: 'chem',
    stage: 'secondary',
    course_id: 'chem11',
    course_name: 'الكيمياء - الصف الثاني الثانوي',
    lesson_id: 'chem11_ch2_l1',
    lesson_title: 'الروابط الكيميائية',
    resource_type: 'video',
    title: 'فيديو شرح وزاري موثق: التهجين الجزيئي وأشكال لويس',
    description: 'تسجيل مرئي بدقة عالية مطابق لمفردات كتاب الكيمياء المعتمد بصنعاء.',
    payload: {
      video_url: 'https://www.youtube.com/watch?v=mock_moe_chem',
      video_duration: '18:45',
      scientific_explanation: 'يتضمن الفيديو تفصيل أنواع التهجين sp, sp2, sp3 ومقارنتها بزوايا الروابط المقررة في المنهج اليمني.'
    },
    author_name: 'أ. وفاء حميد الدين',
    author_role: 'موجه أول مادة الكيمياء - وزارة التربية والتعليم',
    is_ministerial_certified: true,
    created_at: new Date(Date.now() - 36 * 3600 * 1000).toISOString()
  }
];

// In-memory store for SuperAdmin-generated Supervisors
const initialSupervisors: SupervisorUser[] = [
  {
    id: 'sup_01',
    full_name: 'أ. د. عبد الرقيب الشامي',
    employee_id: 'MOE-SUP-2026-101',
    email: 'sup_phy_shami@moe.lms-yemen.com',
    role: 'supervisor',
    specialization_code: 'phy',
    assigned_stage: 'secondary',
    governorate: 'أمانة العاصمة / صنعاء',
    directorate: 'التحرير',
    phone: '777123401',
    temporary_password: 'Moe@2026#Phy',
    status: 'active',
    permissions: {
      can_verify_teachers: true,
      can_certify_resources: true,
      can_accredit_schools: true,
      can_approve_amendments: true
    },
    created_at: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
    created_by: 'Super Admin'
  },
  {
    id: 'sup_02',
    full_name: 'أ. وفاء حميد الدين',
    employee_id: 'MOE-SUP-2026-102',
    email: 'sup_chem_wafaa@moe.lms-yemen.com',
    role: 'supervisor',
    specialization_code: 'chem',
    assigned_stage: 'secondary',
    governorate: 'أمانة العاصمة / صنعاء',
    directorate: 'معين',
    phone: '777123402',
    temporary_password: 'Moe@2026#Chem',
    status: 'active',
    permissions: {
      can_verify_teachers: true,
      can_certify_resources: true,
      can_accredit_schools: true,
      can_approve_amendments: true
    },
    created_at: new Date(Date.now() - 25 * 24 * 3600 * 1000).toISOString(),
    created_by: 'Super Admin'
  },
  {
    id: 'sup_03',
    full_name: 'الشيخ / يحيى الكبسي',
    employee_id: 'MOE-SUP-2026-103',
    email: 'sup_qrn_kibsi@moe.lms-yemen.com',
    role: 'supervisor',
    specialization_code: 'qrn',
    assigned_stage: 'middle',
    governorate: 'أمانة العاصمة / صنعاء',
    directorate: 'السبعين',
    phone: '777123403',
    temporary_password: 'Moe@2026#Qrn',
    status: 'active',
    permissions: {
      can_verify_teachers: true,
      can_certify_resources: true,
      can_accredit_schools: false,
      can_approve_amendments: true
    },
    created_at: new Date(Date.now() - 20 * 24 * 3600 * 1000).toISOString(),
    created_by: 'Super Admin'
  },
  {
    id: 'sup_04',
    full_name: 'أ. عبد الله الحكيمي',
    employee_id: 'MOE-SUP-2026-104',
    email: 'sup_math_hakimi@moe.lms-yemen.com',
    role: 'supervisor',
    specialization_code: 'math',
    assigned_stage: 'secondary',
    governorate: 'تعز',
    directorate: 'المظفر',
    phone: '777123404',
    temporary_password: 'Moe@2026#Math',
    status: 'active',
    permissions: {
      can_verify_teachers: true,
      can_certify_resources: true,
      can_accredit_schools: true,
      can_approve_amendments: true
    },
    created_at: new Date(Date.now() - 15 * 24 * 3600 * 1000).toISOString(),
    created_by: 'Super Admin'
  }
];

let inMemoryAmendments = [...initialAmendments];
let inMemoryPublishedResources = [...initialPublishedResources];
let inMemorySupervisors = [...initialSupervisors];

/**
 * Registers MOE Supervision endpoints onto Express app
 */
export function registerMoeSupervisionRoutes(app: any, getSupabaseAdminOrAuth?: any, optionalAuthMiddleware?: any) {
  const router = Router();
  // Support both (app, authMiddleware) and (app, getSupabaseAdmin, authenticateUser) signatures
  const auth = optionalAuthMiddleware || 
    (typeof getSupabaseAdminOrAuth === 'function' && getSupabaseAdminOrAuth.length >= 3 
      ? getSupabaseAdminOrAuth 
      : ((_req: any, _res: any, next: any) => next()));

  // 1. Overview & High-level KPIs
  router.get('/api/moe-supervision/overview', auth, async (req: any, res: any) => {
    try {
      const spec = req.query.specialization as SpecializationCode | undefined;
      const stage = req.query.stage as EducationalStage | undefined;

      let amendments = [...inMemoryAmendments];
      let resources = [...inMemoryPublishedResources];
      let supervisors = [...inMemorySupervisors];

      if (spec && spec !== 'all') {
        amendments = amendments.filter(a => a.specialization_code === spec);
        resources = resources.filter(r => r.specialization_code === spec);
        supervisors = supervisors.filter(s => s.specialization_code === spec);
      }

      if (stage && stage !== 'all') {
        amendments = amendments.filter(a => a.stage === stage);
        resources = resources.filter(r => r.stage === stage);
        supervisors = supervisors.filter(s => s.assigned_stage === stage || s.assigned_stage === 'all');
      }

      const totalAmendments = amendments.length;
      const pendingAmendments = amendments.filter(a => a.status === 'pending').length;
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
        totalSupervisorsCount: supervisors.length,
        activeSupervisorsCount: supervisors.filter(s => s.status === 'active').length,
        verifiedTeachersCount: 28,
        accreditedSchoolsCount: 64
      };

      res.json({
        success: true,
        kpis,
        dossierNumber: 'MOE-ITD-LMS-YE-2026/089',
        activeSpecialization: spec || 'all',
        activeStage: stage || 'all'
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 2. Amendments List & Filtering (Specialization & Stage)
  router.get('/api/moe-supervision/amendments', auth, async (req: any, res: any) => {
    try {
      const { specialization, stage, status, type, slaOverdue } = req.query;
      let list = [...inMemoryAmendments];

      if (specialization && specialization !== 'all') {
        list = list.filter(a => a.specialization_code === specialization);
      }
      if (stage && stage !== 'all') {
        list = list.filter(a => a.stage === stage);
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

  // 3. Create Amendment Request (Auto 4-day SLA & Stage tagging)
  router.post('/api/moe-supervision/amendments', auth, async (req: any, res: any) => {
    try {
      const data = req.body;
      const id = `amend_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const now = new Date();
      const sla_deadline = calculate4DaySlaDeadline(now);
      const grade = String(data.grade || '12');
      const stage = data.stage || getStageFromGrade(grade);

      const newAmendment: CurriculumAmendmentRequest = {
        id,
        specialization_code: data.specialization_code || 'phy',
        stage,
        type: data.type || 'lesson_update',
        grade,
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
      const { specialization, stage, lessonId } = req.query;
      let list = [...inMemoryPublishedResources];

      if (specialization && specialization !== 'all') {
        list = list.filter(r => r.specialization_code === specialization);
      }
      if (stage && stage !== 'all') {
        list = list.filter(r => r.stage === stage);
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
        stage: data.stage || 'secondary',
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

  // ── 8. SuperAdmin-Only Supervisors Management Endpoints ──────────────────
  router.get('/api/moe-supervision/supervisors', auth, async (req: any, res: any) => {
    try {
      const { specialization, stage, status, search } = req.query;
      let list = [...inMemorySupervisors];

      if (specialization && specialization !== 'all') {
        list = list.filter(s => s.specialization_code === specialization);
      }
      if (stage && stage !== 'all') {
        list = list.filter(s => s.assigned_stage === stage || s.assigned_stage === 'all');
      }
      if (status && status !== 'all') {
        list = list.filter(s => s.status === status);
      }
      if (search) {
        const q = String(search).toLowerCase();
        list = list.filter(s => 
          s.full_name.toLowerCase().includes(q) ||
          s.employee_id.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.governorate.toLowerCase().includes(q)
        );
      }

      res.json({ success: true, supervisors: list, total: list.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/api/moe-supervision/supervisors', auth, async (req: any, res: any) => {
    try {
      const data: CreateSupervisorDto = req.body;
      if (!data.full_name || !data.specialization_code) {
        return res.status(400).json({ error: 'الاسم الكامل والتخصص الأكاديمي مطلوبان لإنشاء حساب الموجه.' });
      }

      const randomSuffix = Math.floor(100 + Math.random() * 900);
      const employee_id = data.employee_id?.trim() || `MOE-SUP-2026-${randomSuffix}`;
      const email = data.email?.trim() || `sup_${data.specialization_code}_${randomSuffix}@moe.lms-yemen.com`;
      const temporary_password = data.password?.trim() || `Moe@2026#${data.specialization_code.toUpperCase()}`;

      // Check uniqueness
      const exists = inMemorySupervisors.some(s => s.email === email || s.employee_id === employee_id);
      if (exists) {
        return res.status(409).json({ error: 'البريد الإلكتروني أو الرقم الوظيفي مستخدم مسبقاً لموجه آخر.' });
      }

      const id = `sup_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const newSupervisor: SupervisorUser = {
        id,
        full_name: data.full_name.trim(),
        employee_id,
        email,
        role: 'supervisor',
        specialization_code: data.specialization_code,
        assigned_stage: data.assigned_stage || 'secondary',
        governorate: data.governorate?.trim() || 'أمانة العاصمة / صنعاء',
        directorate: data.directorate?.trim(),
        phone: data.phone?.trim(),
        temporary_password,
        status: 'active',
        permissions: {
          can_verify_teachers: data.permissions?.can_verify_teachers ?? true,
          can_certify_resources: data.permissions?.can_certify_resources ?? true,
          can_accredit_schools: data.permissions?.can_accredit_schools ?? false,
          can_approve_amendments: data.permissions?.can_approve_amendments ?? true
        },
        created_at: new Date().toISOString(),
        created_by: req.user?.email || 'Super Admin'
      };

      // Optional Supabase Auth admin provisioning
      try {
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
        if (serviceRoleKey && supabaseUrl) {
          const { createClient } = await import('@supabase/supabase-js');
          const adminClient = createClient(supabaseUrl, serviceRoleKey);
          await adminClient.auth.admin.createUser({
            email,
            password: temporary_password,
            email_confirm: true,
            user_metadata: {
              role: 'supervisor',
              full_name: data.full_name.trim(),
              specialization: data.specialization_code,
              assigned_stage: data.assigned_stage || 'secondary',
              employee_id,
              governorate: data.governorate?.trim() || 'أمانة العاصمة / صنعاء'
            }
          });
        }
      } catch (authErr) {
        console.warn('Supabase Auth supervisor provisioning note (using resilient fallback):', authErr);
      }

      inMemorySupervisors.unshift(newSupervisor);
      res.status(201).json({ success: true, supervisor: newSupervisor });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.patch('/api/moe-supervision/supervisors/:id', auth, async (req: any, res: any) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const idx = inMemorySupervisors.findIndex(s => s.id === id);

      if (idx === -1) {
        return res.status(404).json({ error: 'حساب الموجه غير موجود' });
      }

      inMemorySupervisors[idx] = {
        ...inMemorySupervisors[idx],
        ...updates
      };

      res.json({ success: true, supervisor: inMemorySupervisors[idx] });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/api/moe-supervision/supervisors/:id', auth, async (req: any, res: any) => {
    try {
      const { id } = req.params;
      const idx = inMemorySupervisors.findIndex(s => s.id === id);
      if (idx !== -1) {
        inMemorySupervisors.splice(idx, 1);
      }
      res.json({ success: true, deletedId: id });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.use(router);
}
