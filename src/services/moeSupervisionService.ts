import { supabase } from '../lib/supabase';
import { 
  CurriculumAmendmentRequest, 
  MoePublishedResource, 
  SupervisorUser,
  CreateSupervisorDto,
  MoeDashboardKPIs,
  SpecializationCode,
  EducationalStage,
  AmendmentStatus
} from '../types/moeSupervision';
import { 
  CURRICULUM_TAXONOMY, 
  isCourseMatchingSpecialization, 
  filterCoursesByStageAndSpecialization,
  STAGE_TIERS,
  getGradesForStage,
  StageTier,
  normalizeArabicText 
} from '../utils/curriculumTaxonomy';
import { teacherService, TeacherProfile } from './teacherService';
import { superAdminService, NationalSchoolItem } from './superAdminService';

const STORAGE_PREFIX = 'lms_moe_supervision_';
const memoryCache: Record<string, any> = {};

function getLocal<T>(key: string, defaultVal: T): T {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(STORAGE_PREFIX + key);
      return raw ? JSON.parse(raw) : defaultVal;
    }
    return key in memoryCache ? memoryCache[key] : defaultVal;
  } catch {
    return defaultVal;
  }
}

function setLocal<T>(key: string, val: T): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(val));
    }
    memoryCache[key] = val;
  } catch (e) {
    console.warn('MOE Supervision cache note:', e);
  }
}

export const getApiBase = (): string => {
  if (typeof window !== 'undefined' && window.location) {
    return '';
  }
  return (typeof process !== 'undefined' && process.env?.TEST_API_URL) || 'http://127.0.0.1:3000';
};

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

/**
 * Evaluates remaining SLA time and status
 */
export function getSlaRemainingInfo(deadlineIso: string): {
  remainingHours: number;
  status: 'on_schedule' | 'warning' | 'breached';
  label: string;
} {
  const diffMs = new Date(deadlineIso).getTime() - new Date().getTime();
  const remainingHours = Math.round(diffMs / (1000 * 3600));

  if (diffMs <= 0) {
    const overdueHours = Math.abs(remainingHours);
    return {
      remainingHours,
      status: 'breached',
      label: `تجاوز مهلة الـ 4 أيام عمل (متأخر بـ ${overdueHours} ساعة)`
    };
  } else if (remainingHours <= 24) {
    return {
      remainingHours,
      status: 'warning',
      label: `مهلة حرجة (متبقي ${remainingHours} ساعة)`
    };
  } else {
    return {
      remainingHours,
      status: 'on_schedule',
      label: `ضمن المهلة الرسمية (متبقي ${remainingHours} ساعة)`
    };
  }
}

export const moeSupervisionService = {
  // ── 1. Overview & KPIs ───────────────────────────────────────────────────
  async getOverview(specialization?: SpecializationCode, stage?: EducationalStage): Promise<{
    kpis: MoeDashboardKPIs;
    dossierNumber: string;
    activeSpecialization: string;
    activeStage: string;
  }> {
    const defaultKpis: MoeDashboardKPIs = {
      totalAmendments: 18,
      pendingAmendments: 4,
      appliedAmendments: 5,
      verifiedAmendments: 9,
      slaBreachedCount: 1,
      totalPublishedResources: 24,
      totalSupervisorsCount: 4,
      activeSupervisorsCount: 4,
      verifiedTeachersCount: 28,
      accreditedSchoolsCount: 64
    };

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const params = new URLSearchParams();
      if (specialization) params.set('specialization', specialization);
      if (stage) params.set('stage', stage);

      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${getApiBase()}/api/moe-supervision/overview${qs}`, {
        headers: { 'Authorization': `Bearer ${session?.access_token || ''}` }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.kpis) {
          setLocal(`kpis_${specialization || 'all'}_${stage || 'all'}`, json);
          return json;
        }
      }
    } catch (_) {}

    return getLocal(`kpis_${specialization || 'all'}_${stage || 'all'}`, {
      kpis: defaultKpis,
      dossierNumber: 'MOE-ITD-LMS-YE-2026/089',
      activeSpecialization: specialization || 'all',
      activeStage: stage || 'all'
    });
  },

  // ── 2. Amendments Tracker (with Stage & Specialization) ────────────────────
  async getAmendmentRequests(filter?: {
    specialization?: string;
    stage?: string;
    status?: string;
    type?: string;
    slaOverdue?: boolean;
    search?: string;
  }): Promise<CurriculumAmendmentRequest[]> {
    const defaultAmendments: CurriculumAmendmentRequest[] = [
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

    let list = getLocal<CurriculumAmendmentRequest[]>('amendments_list', defaultAmendments);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const params = new URLSearchParams();
      if (filter?.specialization && filter.specialization !== 'all') params.set('specialization', filter.specialization);
      if (filter?.stage && filter.stage !== 'all') params.set('stage', filter.stage);
      if (filter?.status && filter.status !== 'all') params.set('status', filter.status);
      if (filter?.type && filter.type !== 'all') params.set('type', filter.type);
      if (filter?.slaOverdue) params.set('slaOverdue', 'true');

      const res = await fetch(`${getApiBase()}/api/moe-supervision/amendments?${params.toString()}`, {
        headers: { 'Authorization': `Bearer ${session?.access_token || ''}` }
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.amendments)) {
          list = json.amendments;
          setLocal('amendments_list', list);
        }
      }
    } catch (_) {}

    // Apply Client Filters
    if (filter?.specialization && filter.specialization !== 'all') {
      list = list.filter(a => a.specialization_code === filter.specialization);
    }
    if (filter?.stage && filter.stage !== 'all') {
      list = list.filter(a => a.stage === filter.stage);
    }
    if (filter?.status && filter.status !== 'all') {
      list = list.filter(a => a.status === filter.status);
    }
    if (filter?.type && filter.type !== 'all') {
      list = list.filter(a => a.type === filter.type);
    }
    if (filter?.slaOverdue) {
      list = list.filter(a => new Date().getTime() > new Date(a.sla_deadline).getTime() && a.status !== 'verified');
    }
    if (filter?.search) {
      const q = filter.search.toLowerCase();
      list = list.filter(a => 
        a.course_name.toLowerCase().includes(q) ||
        a.lesson_title.toLowerCase().includes(q) ||
        a.issue_description.toLowerCase().includes(q) ||
        a.supervisor_name.toLowerCase().includes(q)
      );
    }

    return list;
  },

  async createAmendmentRequest(
    data: Partial<CurriculumAmendmentRequest>,
    supervisorSpecialization: SpecializationCode = 'phy',
    stage?: EducationalStage
  ): Promise<CurriculumAmendmentRequest> {
    const now = new Date();
    const id = `amend_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const grade = String(data.grade || '12');
    const computedStage: EducationalStage = stage || data.stage || (() => {
      const g = parseInt(grade, 10);
      if (g >= 10 && g <= 12) return 'secondary';
      if (g >= 7 && g <= 9) return 'middle';
      if (g >= 1 && g <= 6) return 'primary';
      return 'secondary';
    })();

    const newAmendment: CurriculumAmendmentRequest = {
      id,
      specialization_code: data.specialization_code || supervisorSpecialization,
      stage: computedStage,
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
      sla_deadline: calculate4DaySlaDeadline(now),
      is_sla_breached: false,
      supervisor_name: data.supervisor_name || 'موجه المادة',
      supervisor_specialization: data.supervisor_specialization || 'الفيزياء',
      created_at: now.toISOString()
    };

    const current = await this.getAmendmentRequests();
    current.unshift(newAmendment);
    setLocal('amendments_list', current);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`${getApiBase()}/api/moe-supervision/amendments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || ''}`
        },
        body: JSON.stringify(newAmendment)
      });
    } catch (_) {}

    return newAmendment;
  },

  async updateAmendmentStatus(
    id: string, 
    status: AmendmentStatus,
    supervisorNotes?: string
  ): Promise<boolean> {
    const list = await this.getAmendmentRequests();
    const idx = list.findIndex(a => a.id === id);
    if (idx !== -1) {
      list[idx].status = status;
      if (supervisorNotes) {
        list[idx].supervisor_notes = supervisorNotes;
      }
      if (status === 'applied') {
        list[idx].applied_at = new Date().toISOString();
      }
      if (status === 'verified') {
        list[idx].verified_at = new Date().toISOString();
      }
      setLocal('amendments_list', list);
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`${getApiBase()}/api/moe-supervision/amendments/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || ''}`
        },
        body: JSON.stringify({ status, supervisor_notes: supervisorNotes })
      });
    } catch (_) {}

    return true;
  },

  // ── 3. Published Resources Studio ─────────────────────────────────────────
  async getPublishedResources(specialization?: string, stage?: string): Promise<MoePublishedResource[]> {
    const defaultResources: MoePublishedResource[] = [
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

    let list = getLocal<MoePublishedResource[]>('resources_list', defaultResources);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const params = new URLSearchParams();
      if (specialization && specialization !== 'all') params.set('specialization', specialization);
      if (stage && stage !== 'all') params.set('stage', stage);

      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${getApiBase()}/api/moe-supervision/resources${qs}`, {
        headers: { 'Authorization': `Bearer ${session?.access_token || ''}` }
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.resources)) {
          list = json.resources;
          setLocal('resources_list', list);
        }
      }
    } catch (_) {}

    if (specialization && specialization !== 'all') {
      list = list.filter(r => r.specialization_code === specialization);
    }
    if (stage && stage !== 'all') {
      list = list.filter(r => r.stage === stage);
    }

    return list;
  },

  async publishResource(
    resource: Partial<MoePublishedResource>,
    supervisorSpecialization: SpecializationCode = 'phy',
    stage?: EducationalStage
  ): Promise<MoePublishedResource> {
    const newResource: MoePublishedResource = {
      id: `res_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      specialization_code: resource.specialization_code || supervisorSpecialization,
      stage: stage || resource.stage || 'secondary',
      course_id: resource.course_id || 'course_default',
      course_name: resource.course_name || 'المقرر الدراسي',
      lesson_id: resource.lesson_id || 'lesson_default',
      lesson_title: resource.lesson_title || 'عنوان الدرس',
      resource_type: resource.resource_type || 'question',
      title: resource.title || 'مورد وزاري إثرائي معتمد',
      description: resource.description || '',
      payload: resource.payload || {},
      author_name: resource.author_name || 'موجه المادة',
      author_role: resource.author_role || 'موجه أول المادة بوزارة التربية والتعليم',
      is_ministerial_certified: true,
      created_at: new Date().toISOString()
    };

    const current = await this.getPublishedResources();
    current.unshift(newResource);
    setLocal('resources_list', current);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`${getApiBase()}/api/moe-supervision/resources`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || ''}`
        },
        body: JSON.stringify(newResource)
      });
    } catch (_) {}

    return newResource;
  },

  async deleteResource(id: string): Promise<boolean> {
    const list = await this.getPublishedResources();
    const filtered = list.filter(r => r.id !== id);
    setLocal('resources_list', filtered);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`${getApiBase()}/api/moe-supervision/resources/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${session?.access_token || ''}` }
      });
    } catch (_) {}

    return true;
  },

  // ── 4. Scoped Curriculum Explorer (Stage & Specialization) ─────────────────
  async getScopedCurriculumCourses(
    specialization?: string, 
    gradeFilter?: string,
    stageTier: StageTier = 'secondary'
  ): Promise<any[]> {
    const rawCourses = [
      // الثانوية (Secondary: 10 - 12)
      { id: 'phy12', title: 'الفيزياء - الثالث الثانوي', grade: '12', subject: 'الفيزياء', subject_code: 'phy12', units_count: 6, lessons_count: 32, phet_count: 14, questions_count: 420 },
      { id: 'phy11', title: 'الفيزياء - الثاني الثانوي', grade: '11', subject: 'الفيزياء', subject_code: 'phy11', units_count: 5, lessons_count: 28, phet_count: 10, questions_count: 310 },
      { id: 'phy10', title: 'الفيزياء - الأول الثانوي', grade: '10', subject: 'الفيزياء', subject_code: 'phy10', units_count: 4, lessons_count: 24, phet_count: 8, questions_count: 260 },
      { id: 'chm12', title: 'الكيمياء - الثالث الثانوي', grade: '12', subject: 'الكيمياء', subject_code: 'chm12', units_count: 5, lessons_count: 30, phet_count: 12, questions_count: 390 },
      { id: 'chm11', title: 'الكيمياء - الثاني الثانوي', grade: '11', subject: 'الكيمياء', subject_code: 'chm11', units_count: 5, lessons_count: 26, phet_count: 9, questions_count: 280 },
      { id: 'bio12', title: 'الأحياء والجيولوجيا - الثالث الثانوي', grade: '12', subject: 'الأحياء', subject_code: 'bio12', units_count: 6, lessons_count: 34, phet_count: 6, questions_count: 350 },
      { id: 'math12', title: 'الرياضيات - الثالث الثانوي العلمي', grade: '12', subject: 'الرياضيات', subject_code: 'math12', units_count: 7, lessons_count: 42, phet_count: 4, questions_count: 560 },
      { id: 'qrn12', title: 'القرآن الكريم وعلومه - الثالث الثانوي', grade: '12', subject: 'القرآن الكريم', subject_code: 'qrn12', units_count: 4, lessons_count: 20, phet_count: 0, questions_count: 290 },
      { id: 'iman12', title: 'التربية الإسلامية - الثالث الثانوي', grade: '12', subject: 'التربية الإسلامية', subject_code: 'iman12', units_count: 5, lessons_count: 25, phet_count: 0, questions_count: 310 },
      { id: 'eng12', title: 'English Crescent - Grade 12', grade: '12', subject: 'اللغة الإنجليزية', subject_code: 'eng12', units_count: 8, lessons_count: 36, phet_count: 0, questions_count: 380 },

      // الإعدادية / الأساسية العليا (Middle: 7 - 9)
      { id: 'sci9', title: 'العلوم العامة - التاسع الأساسي', grade: '9', subject: 'العلوم العامة', subject_code: 'sci9', units_count: 6, lessons_count: 32, phet_count: 8, questions_count: 360 },
      { id: 'sci8', title: 'العلوم العامة - الثامن الأساسي', grade: '8', subject: 'العلوم العامة', subject_code: 'sci8', units_count: 5, lessons_count: 26, phet_count: 6, questions_count: 280 },
      { id: 'sci7', title: 'العلوم العامة - السابع الأساسي', grade: '7', subject: 'العلوم العامة', subject_code: 'sci7', units_count: 5, lessons_count: 24, phet_count: 5, questions_count: 250 },
      { id: 'math9', title: 'الرياضيات - التاسع الأساسي', grade: '9', subject: 'الرياضيات', subject_code: 'math9', units_count: 6, lessons_count: 36, phet_count: 2, questions_count: 380 },
      { id: 'ar9', title: 'اللغة العربية - التاسع الأساسي', grade: '9', subject: 'اللغة العربية', subject_code: 'ar9', units_count: 6, lessons_count: 30, phet_count: 0, questions_count: 340 },
      { id: 'qrn9', title: 'القرآن الكريم - التاسع الأساسي', grade: '9', subject: 'القرآن الكريم', subject_code: 'qrn9', units_count: 4, lessons_count: 22, phet_count: 0, questions_count: 290 },

      // الابتدائية / الأساسية الأولى (Primary: 1 - 6)
      { id: 'sci6', title: 'العلوم - السادس الأساسي', grade: '6', subject: 'العلوم العامة', subject_code: 'sci6', units_count: 4, lessons_count: 20, phet_count: 4, questions_count: 210 },
      { id: 'math6', title: 'الرياضيات - السادس الأساسي', grade: '6', subject: 'الرياضيات', subject_code: 'math6', units_count: 5, lessons_count: 24, phet_count: 2, questions_count: 240 },
      { id: 'ar6', title: 'اللغة العربية - السادس الأساسي', grade: '6', subject: 'اللغة العربية', subject_code: 'ar6', units_count: 5, lessons_count: 22, phet_count: 0, questions_count: 220 }
    ];

    // Filter using curriculumTaxonomy stage & specialization matcher
    let filtered = filterCoursesByStageAndSpecialization(
      rawCourses,
      specialization || 'all',
      stageTier
    );

    // Filter by specific grade button if chosen
    if (gradeFilter && gradeFilter !== 'all') {
      filtered = filtered.filter(c => c.grade === gradeFilter);
    }

    return filtered;
  },

  // ── 5. SuperAdmin-Only Supervisors Accounts Management ────────────────────
  async getSupervisors(filters?: {
    specialization?: string;
    stage?: string;
    status?: string;
    search?: string;
  }): Promise<SupervisorUser[]> {
    const defaultSupervisors: SupervisorUser[] = [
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

    let list = getLocal<SupervisorUser[]>('supervisors_list', defaultSupervisors);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const params = new URLSearchParams();
      if (filters?.specialization && filters.specialization !== 'all') params.set('specialization', filters.specialization);
      if (filters?.stage && filters.stage !== 'all') params.set('stage', filters.stage);
      if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
      if (filters?.search) params.set('search', filters.search);

      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${getApiBase()}/api/moe-supervision/supervisors${qs}`, {
        headers: { 'Authorization': `Bearer ${session?.access_token || ''}` }
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.supervisors)) {
          list = json.supervisors;
          setLocal('supervisors_list', list);
        }
      }
    } catch (_) {}

    if (filters?.specialization && filters.specialization !== 'all') {
      list = list.filter(s => s.specialization_code === filters.specialization);
    }
    if (filters?.stage && filters.stage !== 'all') {
      list = list.filter(s => s.assigned_stage === filters.stage || s.assigned_stage === 'all');
    }
    if (filters?.status && filters.status !== 'all') {
      list = list.filter(s => s.status === filters.status);
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(s =>
        s.full_name.toLowerCase().includes(q) ||
        s.employee_id.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    }

    return list;
  },

  async createSupervisor(data: CreateSupervisorDto): Promise<SupervisorUser> {
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const employee_id = data.employee_id?.trim() || `MOE-SUP-2026-${randomSuffix}`;
    const email = data.email?.trim() || `sup_${data.specialization_code}_${randomSuffix}@moe.lms-yemen.com`;
    const temporary_password = data.password?.trim() || `Moe@2026#${data.specialization_code.toUpperCase()}`;

    const newSupervisor: SupervisorUser = {
      id: `sup_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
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
      created_by: 'Super Admin'
    };

    const current = await this.getSupervisors();
    current.unshift(newSupervisor);
    setLocal('supervisors_list', current);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`${getApiBase()}/api/moe-supervision/supervisors`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || ''}`
        },
        body: JSON.stringify(data)
      });
    } catch (_) {}

    return newSupervisor;
  },

  async updateSupervisor(id: string, updates: Partial<SupervisorUser>): Promise<SupervisorUser> {
    const list = await this.getSupervisors();
    const idx = list.findIndex(s => s.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates };
      setLocal('supervisors_list', list);
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`${getApiBase()}/api/moe-supervision/supervisors/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || ''}`
        },
        body: JSON.stringify(updates)
      });
    } catch (_) {}

    return list[idx];
  },

  async deleteSupervisor(id: string): Promise<boolean> {
    const list = await this.getSupervisors();
    const filtered = list.filter(s => s.id !== id);
    setLocal('supervisors_list', filtered);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`${getApiBase()}/api/moe-supervision/supervisors/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${session?.access_token || ''}` }
      });
    } catch (_) {}

    return true;
  },

  // ── 6. Teacher Verification Integration ──────────────────────────────────
  async getTeacherVerificationRequests(specialization?: string, status: string = 'all'): Promise<TeacherProfile[]> {
    const defaultTeachers: TeacherProfile[] = [
      {
        id: 't_req_01',
        full_name: 'أ. هاني سيف المخلافي',
        specialization: 'الفيزياء',
        grades_taught: ['10', '11', '12'],
        stage_tier: 'secondary',
        bio: 'معلم أول فيزياء، حاصل على دبلوم تدريس العلوم التفاعلية، مدرب معتمد لتجارب PhET.',
        governorate: 'أمانة العاصمة / صنعاء',
        school_name: 'ثانوية عبد الناصر للمتفوقين',
        whatsapp_number: '777654321',
        is_verified: true,
        reputation_points: 180,
        badge_tier: 'verified',
        slug: 'hani-mikhlafi'
      },
      {
        id: 't_req_02',
        full_name: 'أ. مروة نبيل القدسي',
        specialization: 'الكيمياء',
        grades_taught: ['10', '11'],
        stage_tier: 'secondary',
        bio: 'معلمة كيمياء، خبيرة في تصميم بنوك الأسئلة المؤتمتة والشروحات المرئية للمنهج اليمني.',
        governorate: 'تعز',
        school_name: 'مجمع ناصر التربوي',
        whatsapp_number: '777890123',
        is_verified: true,
        reputation_points: 240,
        badge_tier: 'master',
        slug: 'marwa-qudsi'
      },
      {
        id: 't_req_03',
        full_name: 'أ. طارق عبد الوهاب الشرعبي',
        specialization: 'الرياضيات',
        grades_taught: ['7', '8', '9'],
        stage_tier: 'middle',
        bio: 'معلم أول رياضيات للمرحلة الأساسية، حائز على وسام التميز الرقمي في تبسيط الهندسة والجبر.',
        governorate: 'إب',
        school_name: 'مدرسة الثورة الأساسية',
        whatsapp_number: '771234888',
        is_verified: false,
        reputation_points: 90,
        badge_tier: 'novice',
        slug: 'tariq-sharaabi'
      }
    ];

    let teachers = getLocal<TeacherProfile[]>('teacher_verification_list', defaultTeachers);

    try {
      const dbTeachers = await teacherService.getPublicTeachersList({
        subject: specialization === 'all' ? undefined : specialization
      });
      if (dbTeachers.length > 0) {
        teachers = dbTeachers;
        setLocal('teacher_verification_list', teachers);
      }
    } catch (_) {}

    if (specialization && specialization !== 'all') {
      teachers = teachers.filter(t => 
        isCourseMatchingSpecialization({ subject: t.specialization, title: t.specialization }, specialization)
      );
    }

    if (status === 'verified') {
      teachers = teachers.filter(t => t.is_verified);
    } else if (status === 'pending') {
      teachers = teachers.filter(t => !t.is_verified);
    }

    return teachers;
  },

  async verifyTeacher(
    teacherId: string, 
    badgeTier: 'verified' | 'master' | 'pioneer' | 'novice' = 'verified',
    reputationBonus: number = 100
  ): Promise<boolean> {
    const list = await this.getTeacherVerificationRequests();
    const idx = list.findIndex(t => t.id === teacherId);
    if (idx !== -1) {
      list[idx].is_verified = true;
      list[idx].badge_tier = badgeTier;
      list[idx].reputation_points = (list[idx].reputation_points || 0) + reputationBonus;
      setLocal('teacher_verification_list', list);
    }

    try {
      await teacherService.updateTeacherProfile(teacherId, {
        is_verified: true,
        badge_tier: badgeTier
      });
    } catch (_) {}

    return true;
  },

  async approveTeacherVerification(teacherId: string, badgeTier: 'verified' | 'master' | 'pioneer' = 'verified'): Promise<any> {
    await this.verifyTeacher(teacherId, badgeTier);
    return {
      id: teacherId,
      is_verified: true,
      badge_tier: badgeTier,
      accreditation_number: `MOE-YE-2026-${Math.floor(1000 + Math.random() * 9000)}`
    };
  },

  async rejectTeacherVerification(teacherId: string, _reason?: string): Promise<boolean> {
    const list = await this.getTeacherVerificationRequests();
    const idx = list.findIndex(t => t.id === teacherId);
    if (idx !== -1) {
      list[idx].is_verified = false;
      setLocal('teacher_verification_list', list);
    }
    return true;
  },

  // ── 7. Schools Accreditation Integration ──────────────────────────────────
  async getAccreditedSchools(governorate?: string, status: string = 'all'): Promise<NationalSchoolItem[]> {
    return superAdminService.getSchools({
      governorate: governorate === 'all' ? undefined : governorate,
      status: status === 'all' ? undefined : status
    });
  },

  async getSchoolsOversight(governorate?: string, status: string = 'all'): Promise<NationalSchoolItem[]> {
    return this.getAccreditedSchools(governorate, status);
  },

  async updateSchoolAccreditation(
    schoolId: string, 
    status: 'certified' | 'pending' | 'suspended',
    _licenseNumber?: string
  ): Promise<boolean> {
    await superAdminService.verifySchool(schoolId, status);
    return true;
  },

  async certifySchool(schoolId: string, status: 'certified' | 'pending' | 'suspended'): Promise<any> {
    await this.updateSchoolAccreditation(schoolId, status);
    return { id: schoolId, accreditation_status: status };
  }
};
