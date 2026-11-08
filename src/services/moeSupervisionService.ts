import { supabase } from '../lib/supabase';
import { 
  CurriculumAmendmentRequest, 
  MoePublishedResource, 
  PilotSchoolItem, 
  NineComponentsHealthItem, 
  MoeDashboardKPIs,
  SpecializationCode,
  AmendmentStatus
} from '../types/moeSupervision';
import { 
  CURRICULUM_TAXONOMY, 
  isCourseMatchingSpecialization, 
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
  async getOverview(specialization?: SpecializationCode): Promise<{
    kpis: MoeDashboardKPIs;
    dossierNumber: string;
    componentsCount: number;
    activeSpecialization: string;
  }> {
    const defaultKpis: MoeDashboardKPIs = {
      totalAmendments: 18,
      pendingAmendments: 4,
      appliedAmendments: 5,
      verifiedAmendments: 9,
      slaBreachedCount: 1,
      totalPublishedResources: 24,
      pilotSchoolsCount: 100,
      pilotSchoolsAvgPacing: 92,
      freeTrialDaysRemaining: 98
    };

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const specParam = specialization ? `?specialization=${specialization}` : '';
      const res = await fetch(`${getApiBase()}/api/moe-supervision/overview${specParam}`, {
        headers: { 'Authorization': `Bearer ${session?.access_token || ''}` }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.kpis) {
          setLocal(`kpis_${specialization || 'all'}`, json);
          return json;
        }
      }
    } catch (_) {}

    return getLocal(`kpis_${specialization || 'all'}`, {
      kpis: defaultKpis,
      dossierNumber: 'MOE-ITD-LMS-YE-2026/089',
      componentsCount: 9,
      activeSpecialization: specialization || 'all'
    });
  },

  // ── 2. Nine Components Health ────────────────────────────────────────────
  async getNineComponents(): Promise<NineComponentsHealthItem[]> {
    const defaultComponents: NineComponentsHealthItem[] = [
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

    try {
      const res = await fetch(`${getApiBase()}/api/moe-supervision/nine-components`);
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.components)) {
          setLocal('nine_components', json.components);
          return json.components;
        }
      }
    } catch (_) {}

    return getLocal<NineComponentsHealthItem[]>('nine_components', defaultComponents);
  },

  // ── 3. Amendments Tracker ────────────────────────────────────────────────
  async getAmendmentRequests(filter?: {
    specialization?: string;
    status?: string;
    type?: string;
    slaOverdue?: boolean;
    search?: string;
  }): Promise<CurriculumAmendmentRequest[]> {
    const defaultAmendments: CurriculumAmendmentRequest[] = [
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

    let list = getLocal<CurriculumAmendmentRequest[]>('amendments_list', defaultAmendments);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const params = new URLSearchParams();
      if (filter?.specialization) params.append('specialization', filter.specialization);
      if (filter?.status) params.append('status', filter.status);
      if (filter?.type) params.append('type', filter.type);
      if (filter?.slaOverdue) params.append('slaOverdue', 'true');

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

    // In-memory / cache filtering
    if (filter) {
      if (filter.specialization && filter.specialization !== 'all') {
        list = list.filter(a => a.specialization_code === filter.specialization);
      }
      if (filter.status && filter.status !== 'all') {
        list = list.filter(a => a.status === filter.status);
      }
      if (filter.type && filter.type !== 'all') {
        list = list.filter(a => a.type === filter.type);
      }
      if (filter.slaOverdue) {
        list = list.filter(a => new Date().getTime() > new Date(a.sla_deadline).getTime() && a.status !== 'verified');
      }
      if (filter.search && filter.search.trim()) {
        const q = filter.search.toLowerCase().trim();
        list = list.filter(a => 
          a.course_name.toLowerCase().includes(q) ||
          a.lesson_title.toLowerCase().includes(q) ||
          a.issue_description.toLowerCase().includes(q) ||
          a.suggested_amendment.toLowerCase().includes(q) ||
          a.supervisor_name.toLowerCase().includes(q)
        );
      }
    }

    return list;
  },

  async createAmendmentRequest(
    data: Partial<CurriculumAmendmentRequest>,
    supervisorSpecialization: SpecializationCode = 'phy'
  ): Promise<CurriculumAmendmentRequest> {
    const now = new Date();
    const newAmendment: CurriculumAmendmentRequest = {
      id: `amend_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      specialization_code: data.specialization_code || supervisorSpecialization,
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
  ): Promise<CurriculumAmendmentRequest> {
    const list = await this.getAmendmentRequests();
    const idx = list.findIndex(a => a.id === id);
    if (idx === -1) {
      throw new Error('Amendment request not found');
    }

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

    return list[idx];
  },

  // ── 4. Published Official MoE Resources Studio ───────────────────────────
  async getPublishedResources(specialization?: string, lessonId?: string): Promise<MoePublishedResource[]> {
    const defaultResources: MoePublishedResource[] = [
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

    let list = getLocal<MoePublishedResource[]>('resources_list', defaultResources);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const params = new URLSearchParams();
      if (specialization) params.append('specialization', specialization);
      if (lessonId) params.append('lessonId', lessonId);

      const res = await fetch(`${getApiBase()}/api/moe-supervision/resources?${params.toString()}`, {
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
    if (lessonId) {
      list = list.filter(r => r.lesson_id === lessonId);
    }

    return list;
  },

  async publishResource(
    resource: Partial<MoePublishedResource>,
    supervisorSpecialization: SpecializationCode = 'phy'
  ): Promise<MoePublishedResource> {
    const newResource: MoePublishedResource = {
      id: `res_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      specialization_code: resource.specialization_code || supervisorSpecialization,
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

  // ── 5. 100 Pilot Schools Tracker ─────────────────────────────────────────
  async getPilotSchools(governorate?: string): Promise<PilotSchoolItem[]> {
    const defaultSchools: PilotSchoolItem[] = [
      { id: 'pilot_01', name: 'ثانوية جمال عبد الناصر للمتفوقين', governorate: 'أمانة العاصمة / صنعاء', city: 'التحرير', manager_name: 'أ. محمد القاضي', type: 'public', students_count: 520, teachers_count: 36, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 96, license_number: 'MOE-PILOT-SAN-001', status: 'active' },
      { id: 'pilot_02', name: 'مدارس الرواد الحديثة النموذجية', governorate: 'أمانة العاصمة / صنعاء', city: 'حدة', manager_name: 'د. خالد عبد الله المنصوري', type: 'private', students_count: 480, teachers_count: 32, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 94, license_number: 'MOE-PILOT-SAN-002', status: 'active' },
      { id: 'pilot_03', name: 'ثانوية البيحاني النموذجية', governorate: 'عدن', city: 'صيرة', manager_name: 'أ. رمزي اليافعي', type: 'public', students_count: 390, teachers_count: 26, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 91, license_number: 'MOE-PILOT-ADN-003', status: 'active' },
      { id: 'pilot_04', name: 'مدارس الأمل الأهلية الحديثة', governorate: 'أمانة العاصمة / صنعاء', city: 'السبعين', manager_name: 'أ. عبد الرحمن الشامي', type: 'private', students_count: 310, teachers_count: 24, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 89, license_number: 'MOE-PILOT-SAN-004', status: 'active' },
      { id: 'pilot_05', name: 'ثانوية ناصر النموذجية بنين', governorate: 'تعز', city: 'المظفر', manager_name: 'أ. وليد الشرعبي', type: 'public', students_count: 440, teachers_count: 29, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 88, license_number: 'MOE-PILOT-TAZ-005', status: 'active' },
      { id: 'pilot_06', name: 'مجمع السعيد التربوي للبنات', governorate: 'إب', city: 'الظهار', manager_name: 'أ. أروى المليكي', type: 'public', students_count: 510, teachers_count: 34, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 92, license_number: 'MOE-PILOT-IBB-006', status: 'active' },
      { id: 'pilot_07', name: 'ثانوية المكلا النموذجية للبنين', governorate: 'حضرموت', city: 'المكلا', manager_name: 'أ. فؤاد باعباد', type: 'public', students_count: 380, teachers_count: 25, phet_labs_active: true, omr_quizzes_active: true, curriculum_pacing_percent: 95, license_number: 'MOE-PILOT-HAD-007', status: 'active' },
      { id: 'pilot_08', name: 'مدرسة الثورة الأساسية الثانوية', governorate: 'الحديدة', city: 'الحوك', manager_name: 'أ. سالم حكمي', type: 'public', students_count: 290, teachers_count: 18, phet_labs_active: false, omr_quizzes_active: true, curriculum_pacing_percent: 82, license_number: 'MOE-PILOT-HOD-008', status: 'attention_needed' }
    ];

    let list = getLocal<PilotSchoolItem[]>('pilot_schools', defaultSchools);

    try {
      const params = governorate ? `?governorate=${governorate}` : '';
      const res = await fetch(`${getApiBase()}/api/moe-supervision/pilot-schools${params}`);
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.schools)) {
          list = json.schools;
          setLocal('pilot_schools', list);
        }
      }
    } catch (_) {}

    if (governorate && governorate !== 'all') {
      list = list.filter(s => s.governorate.includes(governorate));
    }

    return list;
  },

  // ── 6. Scoped Curriculum Explorer ────────────────────────────────────────
  async getScopedCurriculumCourses(specialization?: string, gradeFilter?: string): Promise<any[]> {
    const rawCourses = [
      { id: 'phy12', title: 'الفيزياء - الثالث الثانوي', grade: '12', subject: 'الفيزياء', subject_code: 'phy12', units_count: 6, lessons_count: 32, phet_count: 14, questions_count: 420 },
      { id: 'phy11', title: 'الفيزياء - الثاني الثانوي', grade: '11', subject: 'الفيزياء', subject_code: 'phy11', units_count: 5, lessons_count: 28, phet_count: 10, questions_count: 310 },
      { id: 'phy10', title: 'الفيزياء - الأول الثانوي', grade: '10', subject: 'الفيزياء', subject_code: 'phy10', units_count: 4, lessons_count: 24, phet_count: 8, questions_count: 260 },
      { id: 'chm12', title: 'الكيمياء - الثالث الثانوي', grade: '12', subject: 'الكيمياء', subject_code: 'chm12', units_count: 5, lessons_count: 30, phet_count: 12, questions_count: 390 },
      { id: 'chm11', title: 'الكيمياء - الثاني الثانوي', grade: '11', subject: 'الكيمياء', subject_code: 'chm11', units_count: 5, lessons_count: 26, phet_count: 9, questions_count: 280 },
      { id: 'bio12', title: 'الأحياء والجيولوجيا - الثالث الثانوي', grade: '12', subject: 'الأحياء', subject_code: 'bio12', units_count: 6, lessons_count: 34, phet_count: 6, questions_count: 350 },
      { id: 'math12', title: 'الرياضيات - الثالث الثانوي العلمي', grade: '12', subject: 'الرياضيات', subject_code: 'math12', units_count: 7, lessons_count: 42, phet_count: 4, questions_count: 560 },
      { id: 'qrn12', title: 'القرآن الكريم وعلومه - الثالث الثانوي', grade: '12', subject: 'القرآن الكريم', subject_code: 'qrn12', units_count: 4, lessons_count: 20, phet_count: 0, questions_count: 290 },
      { id: 'iman12', title: 'التربية الإسلامية - الثالث الثانوي', grade: '12', subject: 'التربية الإسلامية', subject_code: 'iman12', units_count: 5, lessons_count: 25, phet_count: 0, questions_count: 310 },
      { id: 'ar9', title: 'اللغة العربية (نحو وقراءة) - التاسع الأساسي', grade: '9', subject: 'اللغة العربية', subject_code: 'ar9', units_count: 6, lessons_count: 30, phet_count: 0, questions_count: 340 },
      { id: 'eng12', title: 'English Crescent - Grade 12', grade: '12', subject: 'اللغة الإنجليزية', subject_code: 'eng12', units_count: 8, lessons_count: 36, phet_count: 0, questions_count: 380 },
      { id: 'sci9', title: 'العلوم العامة - التاسع الأساسي', grade: '9', subject: 'العلوم العامة', subject_code: 'sci9', units_count: 6, lessons_count: 32, phet_count: 8, questions_count: 360 }
    ];

    let filtered = [...rawCourses];

    // Filter by Specialization using curriculumTaxonomy matcher
    if (specialization && specialization !== 'all') {
      filtered = filtered.filter(course => 
        isCourseMatchingSpecialization(course, specialization)
      );
    }

    // Filter by Grade
    if (gradeFilter && gradeFilter !== 'all') {
      filtered = filtered.filter(c => c.grade === gradeFilter);
    }

    return filtered;
  },

  // ── 7. Teacher Verification Integration ──────────────────────────────────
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
        whatsapp_number: '967771239874',
        reputation_points: 340,
        badge_tier: 'verified',
        is_verified: false,
        verification_status: 'pending',
        slug: 'hani-al-mikhlafi'
      },
      {
        id: 't_req_02',
        full_name: 'أ. دلال عبد الله باوزير',
        specialization: 'الكيمياء',
        grades_taught: ['11', '12'],
        stage_tier: 'secondary',
        bio: 'معلمة كيمياء متميزة، مشاركة في إعداد نماذج الأتمتة الوزارية في محافظة حضرموت.',
        governorate: 'حضرموت',
        school_name: 'ثانوية المكلا النموذجية للبنات',
        whatsapp_number: '967735443322',
        reputation_points: 410,
        badge_tier: 'master',
        is_verified: false,
        verification_status: 'pending',
        slug: 'dalal-bawazir'
      },
      {
        id: 't_req_03',
        full_name: 'الشيخ / عادل غالب الحبيشي',
        specialization: 'القرآن الكريم والدراسات الإسلامية',
        grades_taught: ['7', '8', '9', '10', '11', '12'],
        stage_tier: 'all',
        bio: 'مجاز بالقراءات العشر، موجه مادة القرآن الكريم بمديرية الظهار بإب.',
        governorate: 'إب',
        school_name: 'مجمع السعيد التربوي',
        whatsapp_number: '967770998877',
        reputation_points: 520,
        badge_tier: 'pioneer',
        is_verified: false,
        verification_status: 'pending',
        slug: 'adel-al-hubaishi'
      }
    ];

    let list = getLocal<TeacherProfile[]>('teacher_verification_list', defaultTeachers);

    // Apply specialization filter
    if (specialization && specialization !== 'all') {
      list = list.filter(t => {
        const catIds = CURRICULUM_TAXONOMY.find(c => c.id === specialization);
        if (!catIds) return true;
        const normalizedSpec = normalizeArabicText(t.specialization);
        return catIds.names.some(n => normalizedSpec.includes(normalizeArabicText(n)));
      });
    }

    if (status && status !== 'all') {
      list = list.filter(t => (t.verification_status || 'pending') === status);
    }

    return list;
  },

  async approveTeacherVerification(
    teacherId: string,
    tier: 'verified' | 'master' | 'pioneer' = 'verified'
  ): Promise<TeacherProfile> {
    const list = await this.getTeacherVerificationRequests();
    const idx = list.findIndex(t => t.id === teacherId);
    const code = `MOE-YE-2026-${teacherId.slice(0, 8).toUpperCase()}`;

    if (idx !== -1) {
      list[idx].is_verified = true;
      list[idx].verification_status = 'verified';
      list[idx].badge_tier = tier;
      list[idx].verified_at = new Date().toISOString();
      list[idx].accreditation_number = code;
      setLocal('teacher_verification_list', list);
    }

    // Connect to core teacherService for unified consistency
    try {
      await teacherService.verifyTeacher(teacherId, true, tier);
    } catch (_) {}

    return list[idx];
  },

  async rejectTeacherVerification(
    teacherId: string,
    reason: string
  ): Promise<TeacherProfile> {
    const list = await this.getTeacherVerificationRequests();
    const idx = list.findIndex(t => t.id === teacherId);

    if (idx !== -1) {
      list[idx].is_verified = false;
      list[idx].verification_status = 'unverified';
      setLocal('teacher_verification_list', list);
    }

    return list[idx];
  },

  // ── 8. Schools Oversight Integration ─────────────────────────────────────
  async getSchoolsOversight(governorate?: string, status?: string): Promise<NationalSchoolItem[]> {
    return superAdminService.getSchools({ governorate, status });
  },

  async certifySchool(schoolId: string, status: 'certified' | 'suspended'): Promise<NationalSchoolItem> {
    return superAdminService.verifySchool(schoolId, status);
  }
};
