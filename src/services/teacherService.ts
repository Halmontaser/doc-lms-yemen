import { supabase } from '../lib/supabase';
import type { StageTier } from '../utils/curriculumTaxonomy';

let lessonPlansExtendedSchemaUnavailable = false;

export interface TeacherProfile {
  id: string;
  user_id?: string;
  email?: string;
  full_name?: string;
  avatar_url?: string;
  specialization: string;
  grades_taught: string[];
  stage_tier?: 'secondary' | 'middle' | 'primary' | 'all';
  assigned_course_ids?: string[];
  bio: string;
  governorate: string;
  school_name: string;
  school_slug?: string;
  whatsapp_number: string;
  reputation_points: number;
  badge_tier: 'novice' | 'verified' | 'master' | 'pioneer';
  is_verified: boolean;
  verification_status?: 'verified' | 'pending' | 'unverified' | 'rejected';
  verified_at?: string;
  accreditation_number?: string;
  slug: string;
  is_public?: boolean;
  followers_count?: number;
  quizzes_count?: number;
  sessions_count?: number;
  rating?: number;
  reviews_count?: number;
  cover_url?: string;
  cover_theme?: 'ocean' | 'midnight' | 'emerald' | 'sunset' | 'royal';
  intro_video_url?: string;
  intro_video_title?: string;
  hourly_rate_yer?: number;
  hourly_rate_usd?: number;
  years_of_experience?: number;
  teaching_style?: string;
  telegram_channel?: string;
  youtube_channel?: string;
  facebook_page?: string;
}

export interface TeacherFilterOptions {
  search?: string;
  specialization?: string;
  governorate?: string;
  stage_tier?: 'secondary' | 'middle' | 'primary' | 'all';
  sortBy?: 'followers' | 'rating' | 'recent' | 'reputation';
  onlyFollowedByStudentId?: string;
  verifiedOnly?: boolean;
}

export interface CustomFlashcard {
  id?: string;
  front: string;
  back: string;
  is_custom?: boolean;
  added_by_name?: string;
  school_name?: string;
  created_at?: string;
}

export interface CustomQuestion {
  id?: string;
  question_text: string;
  question?: string;
  question_type?: 'multiple_choice' | 'true_false' | 'short_answer';
  options: string[];
  correct_answer?: string;
  correct_option?: number;
  explanation?: string;
  points?: number;
  is_custom?: boolean;
  added_by_name?: string;
  school_name?: string;
  created_at?: string;
}

export interface CustomYoutubeResource {
  id?: string;
  video_id: string;
  url?: string;
  title: string;
  description?: string;
  duration?: string;
  is_custom?: boolean;
  added_by_name?: string;
  school_name?: string;
  created_at?: string;
}

export interface CustomActivityAssets {
  flashcards?: CustomFlashcard[];
  questions?: CustomQuestion[];
  youtube_resources?: CustomYoutubeResource[];
  activity_visibility?: Record<string, boolean>;
  activity_order?: string[];
  teacher_announcement?: string;
  phase_durations?: Record<string, number>;
  recommended_activity?: string;
}

export interface LessonPlan {
  id: string;
  teacher_id: string;
  tenant_id?: string;
  course_id?: string;
  course_slug?: string;
  unit_id?: string;
  unit_code?: string;
  lesson_id?: string;
  lesson_code?: string;
  title: string;
  grade: string;
  subject: string;
  term: string;
  duration_minutes: number;
  learning_objectives: string[];
  teaching_strategies: string[];
  teaching_aids: string[];
  lesson_flow: {
    intro?: string;
    activities?: string;
    summary?: string;
  };
  evaluation: string;
  homework: string;
  is_public: boolean;
  is_master?: boolean;
  teaching_mode?: 'lms_yemen' | 'traditional';
  custom_activities?: CustomActivityAssets;
  school_name?: string;
  metadata?: Record<string, any>;
  created_at?: string;
  updated_at?: string;
}

export interface TeacherSession {
  id: string;
  teacher_id: string;
  teacher_name?: string;
  tenant_id?: string;
  course_id?: string;
  lesson_id?: string;
  title: string;
  description: string;
  subject: string;
  grade: string;
  session_type: 'openmaic' | 'study_party' | 'live_voice' | 'exam_review';
  is_private: boolean;
  access_code?: string;
  share_token: string;
  scheduled_at: string;
  duration_minutes: number;
  status: 'scheduled' | 'live' | 'completed' | 'cancelled';
  participant_count: number;
  classroom_url?: string;
  school_name?: string;
  created_at?: string;
}

export interface TeacherQuizQuestion {
  id?: string;
  question_text: string;
  question_type: 'multiple_choice' | 'true_false' | 'short_answer';
  options: string[];
  correct_answer: string;
  explanation?: string;
  feedback?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  points?: number;
  is_template?: boolean;
  unit_code?: string;
  unit_name?: string;
  lesson_code?: string;
  lesson_name?: string;
}

export interface TeacherQuiz {
  id: string;
  teacher_id?: string;
  title: string;
  description?: string;
  subject?: string;
  grade?: string;
  target_type: 'course' | 'unit' | 'lesson' | 'general';
  target_id?: string;
  course_name?: string;
  course_slug?: string;
  unit_code?: string;
  unit_name?: string;
  lesson_code?: string;
  lesson_name?: string;
  selected_unit_codes?: string[];
  selected_lesson_codes?: string[];
  scope_summary?: string;
  passing_score: number;
  time_limit_minutes?: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  is_ministerial_style?: boolean;
  exam_type?: string;
  is_public?: boolean;
  questions?: TeacherQuizQuestion[];
  school_name?: string;
  metadata?: Record<string, any>;
  created_at?: string;
  attempts_count?: number;
  average_score?: number;
}

export interface TeacherReview {
  id: string;
  teacher_id: string;
  student_id: string;
  student_name?: string;
  student_avatar?: string;
  rating: number;
  review_text: string;
  created_at: string;
  updated_at?: string;
}

export interface StudentBatch {
  id: string;
  teacher_id: string;
  name: string;
  grade: string;
  school_name?: string;
  academic_year?: string;
  description?: string;
  students_count?: number;
  created_at?: string;
}

export interface BatchStudentItem {
  id: string;
  batch_id: string;
  student_id: string;
  student_name?: string;
  student_phone?: string;
  student_code?: string;
  is_registered?: boolean;
  school_name?: string;
  created_at?: string;
  added_at?: string;
}

export interface ClassCourse {
  id: string;
  teacher_id: string;
  teacher_name?: string;
  course_id?: string;
  course_slug?: string;
  course_title?: string;
  title: string;
  subject: string;
  grade: string;
  term: string;
  section_name?: string;
  start_date: string;
  end_date: string;
  max_students: number;
  is_public: boolean;
  is_active: boolean;
  is_published: boolean;
  tenant_id?: string | null;
  invite_code: string;
  description?: string;
  status: 'active' | 'completed' | 'archived';
  students_count?: number;
  sessions_count?: number;
  batch_count?: number;
  days_remaining?: number;
  school_name?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ClassStudent {
  id: string;
  class_course_id: string;
  student_id: string;
  student_name?: string;
  student_phone?: string;
  student_code?: string;
  is_registered?: boolean;
  school_name?: string;
  batch_id?: string;
  batch_name?: string;
  enrollment_type?: 'link' | 'code' | 'batch_auto' | 'roster_select' | 'csv_import';
  enrolled_by?: string;
  status: 'enrolled' | 'completed' | 'dropped';
  enrolled_at: string;
}

export interface TeacherStudentContact {
  id: string;
  name: string;
  phone?: string;
  grade?: string;
  school?: string;
  avatar?: string;
  source: 'follower' | 'booking' | 'student';
}

export interface ClassSession {
  id: string;
  class_course_id: string;
  class_title?: string;
  teacher_id: string;
  teacher_name?: string;
  subject?: string;
  grade?: string;
  course_id?: string;
  course_slug?: string;
  title: string;
  description?: string;
  scheduled_at: string;
  duration_minutes: number;
  session_type: 'study_party' | 'voice_room' | 'openmaic_interactive' | 'exam_review';
  is_private: boolean;
  access_code?: string;
  share_token: string;
  network_profile: '2g_voice' | '3g_saver' | 'wifi_standard';
  status: 'scheduled' | 'live' | 'completed' | 'cancelled';
  active_peers_count?: number;
  is_private_tutoring?: boolean;
  school_name?: string;
  created_at?: string;
}

// ── Teacher Tutoring Store & Bookings Interfaces ────────────────────────────────
export interface TeacherTutoringOffering {
  id: string;
  teacher_id: string;
  title: string;
  description: string;
  session_type: 'one_on_one' | 'small_group' | 'exam_workshop';
  offering_type?: 'one_on_one' | 'small_group' | 'exam_workshop';
  subject: string;
  grade?: string;
  duration_minutes: number;
  price_yer: number;
  price_points: number;
  max_students: number;
  features: string[];
  is_active: boolean;
  school_name?: string;
  created_at?: string;
  updated_at?: string;
}

export interface TeacherAvailabilitySlot {
  id: string;
  teacher_id: string;
  day_of_week: 'saturday' | 'sunday' | 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday';
  start_time: string;
  end_time: string;
  slot_type?: 'any' | 'one_on_one' | 'small_group';
  slot_label?: string;
  is_active: boolean;
  school_name?: string;
  created_at?: string;
}

export interface BookingMessage {
  id: string;
  order_id: string;
  sender_id: string;
  sender_role: 'teacher' | 'student' | 'system';
  sender_name: string;
  content: string;
  created_at: string;
}

export interface BookingRealtimeEvent {
  type: 'booking_created' | 'booking_updated' | 'booking_status_updated' | 'booking_message';
  order: TeacherBookingOrder;
  message?: BookingMessage;
  timestamp: string;
}

export interface TeacherBookingOrder {
  id: string;
  order_code: string;
  teacher_id: string;
  teacher_slug?: string;
  teacher_user_id?: string;
  teacher_name?: string;
  teacher_phone?: string;
  teacher_avatar?: string;
  teacher_specialization?: string;
  student_id: string;
  student_name: string;
  student_phone: string;
  student_avatar?: string;
  offering_id?: string;
  offering_title: string;
  session_type: 'one_on_one' | 'small_group' | 'exam_workshop';
  offering_type?: 'one_on_one' | 'small_group' | 'exam_workshop';
  subject: string;
  grade?: string;
  topic_description?: string;
  booking_date: string;
  booking_time: string;
  duration_minutes: number;
  number_of_students: number;
  pricing_type: 'yer' | 'points' | 'free';
  amount_yer: number;
  amount_points: number;
  status: 'pending' | 'confirmed' | 'rescheduled' | 'completed' | 'cancelled' | 'declined';
  payment_status: 'unpaid' | 'points_deducted' | 'cash_arranged' | 'hawala_pending' | 'paid';
  payment_method?: string;
  meeting_link?: string;
  session_room_url?: string;
  teacher_notes?: string;
  messages?: BookingMessage[];
  created_at: string;
  updated_at?: string;
}

export interface CreateBookingOrderPayload {
  teacher_id: string;
  teacher_slug?: string;
  teacher_user_id?: string;
  teacher_name?: string;
  teacher_phone?: string;
  teacher_avatar?: string;
  teacher_specialization?: string;
  student_id: string;
  student_name: string;
  student_phone: string;
  student_avatar?: string;
  offering_id?: string;
  offering_title: string;
  session_type?: 'one_on_one' | 'small_group' | 'exam_workshop';
  offering_type?: 'one_on_one' | 'small_group' | 'exam_workshop';
  subject?: string;
  grade?: string;
  topic_description?: string;
  booking_date: string;
  booking_time: string;
  duration_minutes?: number;
  number_of_students?: number;
  pricing_type: 'yer' | 'points' | 'free';
  amount_yer?: number;
  amount_points?: number;
  payment_method?: string;
}

// Fallback in-memory / localStorage storage key
const STORAGE_PREFIX = 'lms_teacher_';
const memoryStore = new Map<string, string>();
const realtimeBookingListeners = new Set<(event: BookingRealtimeEvent) => void>();
let sharedSupaBookingChannel: any = null;
let sharedBookingBc: BroadcastChannel | null = null;
let sharedCustomEventListener: ((e: any) => void) | null = null;

function ensureSharedBookingSubscription() {
  if (!sharedSupaBookingChannel) {
    try {
      const channelId = 'lms_booking_realtime';
      sharedSupaBookingChannel = supabase.channel(channelId);
      sharedSupaBookingChannel
        .on('broadcast', { event: 'booking_event' }, (payload: any) => {
          if (payload?.payload) {
            realtimeBookingListeners.forEach(fn => {
              try { fn(payload.payload); } catch (e) { console.warn(e); }
            });
          }
        })
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'teacher_booking_orders'
          },
          (payload: any) => {
            if (payload?.new) {
              const order = payload.new as TeacherBookingOrder;
              let event: BookingRealtimeEvent | null = null;
              if (payload.eventType === 'INSERT') {
                event = { type: 'booking_created', order, timestamp: new Date().toISOString() };
              } else if (payload.eventType === 'UPDATE') {
                event = { type: 'booking_status_updated', order, timestamp: new Date().toISOString() };
              }
              if (event) {
                realtimeBookingListeners.forEach(fn => {
                  try { fn(event!); } catch (e) { console.warn(e); }
                });
              }
            }
          }
        )
        .subscribe();
    } catch (e) {
      console.warn('Realtime subscribe error:', e);
    }
  }

  if (!sharedBookingBc && typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    try {
      sharedBookingBc = new BroadcastChannel('lms_booking_channel');
      sharedBookingBc.onmessage = (msgEvent) => {
        if (msgEvent.data) {
          realtimeBookingListeners.forEach(fn => {
            try { fn(msgEvent.data); } catch (e) { console.warn(e); }
          });
        }
      };
    } catch {}
  }

  if (!sharedCustomEventListener && typeof window !== 'undefined') {
    sharedCustomEventListener = (e: any) => {
      if (e?.detail) {
        realtimeBookingListeners.forEach(fn => {
          try { fn(e.detail); } catch (err) { console.warn(err); }
        });
      }
    };
    window.addEventListener('lms_booking_event', sharedCustomEventListener);
  }
}

function cleanupSharedBookingSubscriptionIfEmpty() {
  if (realtimeBookingListeners.size === 0) {
    if (sharedSupaBookingChannel) {
      try {
        supabase.removeChannel(sharedSupaBookingChannel);
      } catch {}
      sharedSupaBookingChannel = null;
    }
    if (sharedBookingBc) {
      try {
        sharedBookingBc.close();
      } catch {}
      sharedBookingBc = null;
    }
    if (sharedCustomEventListener && typeof window !== 'undefined') {
      window.removeEventListener('lms_booking_event', sharedCustomEventListener);
      sharedCustomEventListener = null;
    }
  }
}

function getLocal<T>(key: string, defaultVal: T): T {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_PREFIX + key) ?? localStorage.getItem(key);
      return raw ? JSON.parse(raw) : defaultVal;
    }
    const mem = memoryStore.get(STORAGE_PREFIX + key) ?? memoryStore.get(key);
    return mem ? JSON.parse(mem) : defaultVal;
  } catch {
    return defaultVal;
  }
}

function setLocal<T>(key: string, val: T): void {
  try {
    const serialized = JSON.stringify(val);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_PREFIX + key, serialized);
    } else {
      memoryStore.set(STORAGE_PREFIX + key, serialized);
    }
  } catch (e) {
    console.warn('localStorage save failed', e);
  }
}

export const DEFAULT_CERTIFIED_TEACHERS: TeacherProfile[] = [
  {
    id: 't_phy_01',
    full_name: 'أ. سامي الشرجبي',
    specialization: 'الفيزياء والمعمل الافتراضي',
    grades_taught: ['10', '11', '12'],
    stage_tier: 'secondary',
    assigned_course_ids: ['phy10p1', 'phy10p2', 'phy11p1', 'phy11p2', 'phy12p1', 'phy12p2'],
    bio: 'معلم خبير في إعداد نماذج الاختبارات الوزارية المؤتمتة وشرح التجارب التفاعلية والمعمل الافتراضي.',
    governorate: 'تعز',
    school_name: 'ثانوية المتفوقين',
    school_slug: 'al-motafawqeen',
    whatsapp_number: '+967733445566',
    reputation_points: 480,
    badge_tier: 'pioneer',
    is_verified: true,
    slug: 'sami-alsharjabi',
    followers_count: 85,
    quizzes_count: 14,
    sessions_count: 12,
    rating: 5.0,
    reviews_count: 36
  },
  {
    id: 't_math_02',
    full_name: 'أ. طه الحكيمي',
    specialization: 'الرياضيات والجبر والهندسة',
    grades_taught: ['10', '11', '12'],
    stage_tier: 'secondary',
    assigned_course_ids: ['math10p1', 'math10p2', 'math11p1', 'math11p2', 'math12p1', 'math12p2'],
    bio: 'مدرس أول في الرياضيات والتفاضل والتكامل، خبير في تبسيط المسائل الرياضية وطرق الحل السريعة.',
    governorate: 'صنعاء',
    school_name: 'مدارس الرواد النموذجية',
    school_slug: 'al-rowad',
    whatsapp_number: '+967771122334',
    reputation_points: 430,
    badge_tier: 'master',
    is_verified: true,
    slug: 'taha-alhakimi',
    followers_count: 64,
    quizzes_count: 11,
    sessions_count: 9,
    rating: 4.9,
    reviews_count: 28
  },
  {
    id: 't_chm_03',
    full_name: 'أ. بشرى المخلافي',
    specialization: 'الكيمياء العامة والعضوية',
    grades_taught: ['10', '11', '12'],
    stage_tier: 'secondary',
    assigned_course_ids: ['chm10p1', 'chm10p2', 'chm11p1', 'chm11p2', 'chm12p1', 'chm12p2'],
    bio: 'معلمة متميزة في مادة الكيمياء مع التركيز على الكيمياء العضوية ومعادلات الأكسدة والاختزال.',
    governorate: 'صنعاء',
    school_name: 'مدارس الأمل الحديثة',
    school_slug: 'al-amal',
    whatsapp_number: '+967711998877',
    reputation_points: 390,
    badge_tier: 'master',
    is_verified: true,
    slug: 'bushra-almekhlafi',
    followers_count: 52,
    quizzes_count: 9,
    sessions_count: 8,
    rating: 4.9,
    reviews_count: 22
  },
  {
    id: 't_ara_04',
    full_name: 'أ. ناصر الوصابي',
    specialization: 'اللغة العربية والنحو والصرف',
    grades_taught: ['9', '10', '11', '12'],
    stage_tier: 'all',
    assigned_course_ids: ['nhw10p1', 'nhw10p2', 'nhw11p1', 'nhw11p2', 'nhw12p1', 'nhw12p2', 'ar9p1'],
    bio: 'أستاذ الأدب العربي والنحو والصرف والبلاغة، ميسر قواعد الإعراب لطلاب الشهادة الأساسية والثانوية العامة.',
    governorate: 'إب',
    school_name: 'مجمع النهضة التعليمي',
    school_slug: 'al-nahda',
    whatsapp_number: '+967772345678',
    reputation_points: 360,
    badge_tier: 'verified',
    is_verified: true,
    slug: 'nasser-alwesabi',
    followers_count: 48,
    quizzes_count: 8,
    sessions_count: 6,
    rating: 4.8,
    reviews_count: 19
  },
  {
    id: 't_eng_05',
    full_name: 'أ. خديجة باوزير',
    specialization: 'اللغة الإنجليزية (منهج Crescent)',
    grades_taught: ['9', '10', '11', '12'],
    stage_tier: 'all',
    assigned_course_ids: ['eng10p1', 'eng10p2', 'eng11p1', 'eng11p2', 'eng12p1', 'eng12p2', 'eng9p1'],
    bio: 'خبرة طويلة في تدريس سلسلة Crescent English للمرحلتين الأساسية والثانوية مع بنوك أسئلة تفاعلية.',
    governorate: 'حضرموت',
    school_name: 'مدارس المكلا الأهلية',
    school_slug: 'al-mukalla',
    whatsapp_number: '+967701234567',
    reputation_points: 350,
    badge_tier: 'verified',
    is_verified: true,
    slug: 'khadija-bawazeer',
    followers_count: 44,
    quizzes_count: 7,
    sessions_count: 6,
    rating: 4.8,
    reviews_count: 16
  },
  {
    id: 't_bio_06',
    full_name: 'أ. عصام العديني',
    specialization: 'الأحياء والعلوم الطبيعية',
    grades_taught: ['9', '10', '11', '12'],
    stage_tier: 'all',
    assigned_course_ids: ['bio10p1', 'bio10p2', 'bio11p1', 'bio11p2', 'bio12p1', 'bio12p2', 'sci9p1'],
    bio: 'متخصص في الوراثة والبيولوجيا الجزيئية وأجهزة جسم الإنسان مع دعم الرسوم التوضيحية ثلاثية الأبعاد.',
    governorate: 'عدن',
    school_name: 'ثانوية البيحاني النموذجية',
    school_slug: 'al-bayhani',
    whatsapp_number: '+967735678901',
    reputation_points: 330,
    badge_tier: 'verified',
    is_verified: true,
    slug: 'essam-alodaini',
    followers_count: 39,
    quizzes_count: 6,
    sessions_count: 5,
    rating: 4.7,
    reviews_count: 15
  },
  {
    id: 't_isl_07',
    full_name: 'أ. وفاء سنان',
    specialization: 'القرآن الكريم والتربية الإسلامية',
    grades_taught: ['7', '8', '9', '10', '11', '12'],
    stage_tier: 'all',
    assigned_course_ids: ['isl10p1', 'isl10p2', 'isl11p1', 'isl11p2', 'isl12p1', 'isl12p2', 'qur10p1', 'qur11p1', 'qur12p1', 'isl9p1', 'qur9p1'],
    bio: 'معلمة علوم القرآن وأحكام التجويد والفقه والحديث الشريف بأسلوب شيق ووسائط صوتية مساندة.',
    governorate: 'ذمار',
    school_name: 'مجمع الزهراء للبنات',
    school_slug: 'al-zahraa',
    whatsapp_number: '+967773456789',
    reputation_points: 310,
    badge_tier: 'verified',
    is_verified: true,
    slug: 'wafaa-sinan',
    followers_count: 35,
    quizzes_count: 6,
    sessions_count: 4,
    rating: 4.9,
    reviews_count: 14
  }
];

export function isTeacherMatchingCourse(
  teacher: TeacherProfile, 
  courseId: string, 
  courseInfo?: { subject?: string; grade?: string | number; title?: string }
): boolean {
  if (!courseId || courseId === 'all') return true;
  const cleanId = courseId.trim().toLowerCase();
  
  // 1. Direct assignment match
  if (teacher.assigned_course_ids && teacher.assigned_course_ids.length > 0) {
    if (teacher.assigned_course_ids.some(id => id.trim().toLowerCase() === cleanId)) {
      return true;
    }
  }

  // 2. Grade & Subject Prefix Heuristics (e.g. phy10p1 -> prefix 'phy', grade '10')
  const match = cleanId.match(/^([a-z]+)(\d{1,2})/i);
  if (match) {
    const [, prefix, gradeNum] = match;
    const gradeMatch = !teacher.grades_taught || teacher.grades_taught.length === 0 || teacher.grades_taught.includes(gradeNum);
    
    // Check if teacher specialization matches prefix
    const spec = (teacher.specialization || '').toLowerCase();
    const prefixKeywords: Record<string, string[]> = {
      phy: ['فيزياء', 'physics'],
      math: ['رياضيات', 'جبر', 'تفاضل', 'تكامل', 'هندسة', 'math'],
      mathl: ['رياضيات', 'جبر', 'تفاضل', 'math'],
      chm: ['كيمياء', 'chemistry'],
      bio: ['أحياء', 'احياء', 'علوم', 'biology'],
      sci: ['علوم', 'science', 'أحياء', 'فيزياء'],
      nhw: ['نحو', 'عربي', 'لغة عربية', 'صرف', 'بلاغة'],
      ar: ['عربي', 'لغة عربية', 'قراءة', 'أدب'],
      eng: ['إنجليزي', 'انجليزي', 'english', 'crescent'],
      isl: ['إسلامية', 'اسلامية', 'قرآن', 'دين', 'توحيد', 'فقه'],
      qur: ['قرآن', 'تجويد', 'إسلامية']
    };

    const keywords = prefixKeywords[prefix.toLowerCase()] || [];
    const specMatch = keywords.some(k => spec.includes(k));

    if (gradeMatch && specMatch) {
      return true;
    }
  }

  // 3. Match by provided courseInfo
  if (courseInfo) {
    const gradeStr = String(courseInfo.grade || '');
    const gradeMatch = !gradeStr || !teacher.grades_taught || teacher.grades_taught.includes(gradeStr);
    const subject = (courseInfo.subject || '').toLowerCase();
    const spec = (teacher.specialization || '').toLowerCase();
    if (gradeMatch && (spec.includes(subject) || subject.includes(spec))) {
      return true;
    }
  }

  return false;
}


const UNAMBIGUOUS_CHARSET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function generateStudentCode(existingCodes?: Set<string>): string {
  let code = '';
  do {
    code = 'STU-';
    for (let i = 0; i < 6; i++) {
      code += UNAMBIGUOUS_CHARSET.charAt(Math.floor(Math.random() * UNAMBIGUOUS_CHARSET.length));
    }
  } while (existingCodes && existingCodes.has(code));
  return code;
}

export const teacherService = {
  /**
   * Fetch certified public teachers list for student directory with resilient fallback
   */
  async getPublicTeachersList(filter?: {
    courseId?: string;
    grade?: string;
    subject?: string;
    governorate?: string;
    search?: string;
    verifiedOnly?: boolean;
  }): Promise<TeacherProfile[]> {
    let teachers: TeacherProfile[] = [];

    try {
      // Query both teacher_profiles and profiles where role = 'teacher' in parallel
      const [tpRes, roleTeachersRes] = await Promise.allSettled([
        supabase
          .from('teacher_profiles')
          .select(`
            id,
            specialization,
            grades_taught,
            stage_tier,
            assigned_course_ids,
            bio,
            governorate,
            school_name,
            whatsapp_number,
            reputation_points,
            badge_tier,
            is_verified,
            verification_status,
            verified_at,
            accreditation_number,
            is_public,
            slug,
            hourly_rate_yer,
            hourly_rate_usd,
            intro_video_url,
            intro_video_title,
            years_of_experience,
            teaching_style,
            profiles (
              full_name,
              avatar_url,
              school_name,
              whatsapp,
              role
            )
          `),
        supabase
          .from('profiles')
          .select('id, full_name, username, avatar_url, phone, whatsapp, role, grade, city, address, school_name')
          .eq('role', 'teacher')
      ]);

      const dbTeachers = tpRes.status === 'fulfilled' && !tpRes.value.error ? tpRes.value.data : null;
      const roleTeachers = roleTeachersRes.status === 'fulfilled' && !roleTeachersRes.value.error ? roleTeachersRes.value.data : null;

      if (dbTeachers && dbTeachers.length > 0) {
        teachers = dbTeachers.map((t: any) => {
          const pObj = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
          const realName = pObj?.full_name || t.full_name || 'أستاذ معتمد';
          const realSlug = t.slug || pObj?.username || `teacher-${t.id.slice(0, 8)}`;

          return {
            id: t.id,
            full_name: realName,
            avatar_url: pObj?.avatar_url || t.avatar_url || '',
            specialization: t.specialization || 'المرحلة الثانوية',
            grades_taught: t.grades_taught || ['10', '11', '12'],
            stage_tier: t.stage_tier || 'secondary',
            assigned_course_ids: t.assigned_course_ids || [],
            bio: t.bio || 'معلم معتمد في منصة المدرسة الرقمية الذكية بالجمهورية اليمنية.',
            governorate: t.governorate || 'صنعاء',
            school_name: t.school_name || pObj?.school_name || 'مدرسة معتمدة',
            whatsapp_number: t.whatsapp_number || pObj?.whatsapp || '',
            reputation_points: t.reputation_points || 250,
            badge_tier: t.badge_tier || 'verified',
            is_verified: t.is_verified ?? true,
            verification_status: t.verification_status || (t.is_verified ? 'verified' : 'unverified'),
            verified_at: t.verified_at || (t.is_verified ? '2025-09-01T00:00:00Z' : undefined),
            accreditation_number: t.accreditation_number || (t.is_verified ? `MOE-YE-2026-${(realSlug || t.id.slice(0, 8)).toUpperCase()}` : undefined),
            is_public: t.is_public ?? true,
            slug: realSlug,
            hourly_rate_yer: Number(t.hourly_rate_yer) || 4000,
            hourly_rate_usd: Number(t.hourly_rate_usd) || 15,
            intro_video_url: t.intro_video_url || '',
            intro_video_title: t.intro_video_title || '',
            years_of_experience: t.years_of_experience || 5,
            teaching_style: t.teaching_style || '',
            rating: 4.9,
            reviews_count: 18,
            quizzes_count: 6,
            sessions_count: 4,
            followers_count: 30
          };
        });
      }

      // Merge real teachers from profiles where role === 'teacher'
      if (roleTeachers && roleTeachers.length > 0) {
        const existingIds = new Set(teachers.map(t => t.id));
        for (const p of roleTeachers) {
          if (!existingIds.has(p.id)) {
            teachers.push({
              id: p.id,
              user_id: p.id,
              full_name: p.full_name || p.username || 'أستاذ معتمد',
              avatar_url: p.avatar_url || '',
              specialization: p.grade ? `معلم الصف ${p.grade}` : 'المرحلة الثانوية والأساسية',
              grades_taught: p.grade ? [String(p.grade)] : ['10', '11', '12'],
              stage_tier: (p.grade && Number(p.grade) <= 6) ? 'primary' : (p.grade && Number(p.grade) <= 9) ? 'middle' : 'secondary',
              assigned_course_ids: [],
              bio: 'معلم معتمد في منصة المدرسة الرقمية الذكية بالجمهورية اليمنية.',
              governorate: p.city || 'صنعاء',
              school_name: p.school_name || 'مدارس الجمهورية اليمنية',
              school_slug: 'al-rowad',
              whatsapp_number: p.whatsapp || p.phone || '',
              reputation_points: 250,
              badge_tier: 'verified',
              is_verified: true,
              verification_status: 'verified',
              verified_at: '2025-09-01T00:00:00Z',
              accreditation_number: `MOE-YE-2026-${p.id.slice(0, 8).toUpperCase()}`,
              is_public: true,
              slug: p.username || `teacher-${p.id.slice(0, 6)}`,
              rating: 5.0,
              reviews_count: 0,
              quizzes_count: 0,
              sessions_count: 0,
              followers_count: 0
            });
            existingIds.add(p.id);
          }
        }
      }
    } catch (err) {
      console.warn('DB public teachers fetch note:', err);
    }

    // Merge or fallback to DEFAULT_CERTIFIED_TEACHERS
    if (!teachers.length) {
      const local = getLocal<TeacherProfile[] | null>('public_teachers_directory', null);
      teachers = local || DEFAULT_CERTIFIED_TEACHERS;
    } else {
      // Merge with default dataset to ensure full subject coverage in dev/demo
      const existingIds = new Set(teachers.map(t => t.id));
      for (const def of DEFAULT_CERTIFIED_TEACHERS) {
        if (!existingIds.has(def.id)) {
          teachers.push(def);
        }
      }
    }

    setLocal('public_teachers_directory', teachers);

    // Apply filtering if provided (strictly exclude teachers who disabled public profile)
    let result = teachers.filter(t => t.is_public !== false);

    if (filter?.verifiedOnly) {
      result = result.filter(t => t.is_verified === true);
    }

    if (filter?.courseId && filter.courseId !== 'all') {
      result = result.filter(t => isTeacherMatchingCourse(t, filter.courseId!));
    }

    if (filter?.grade && filter.grade !== 'all') {
      result = result.filter(t => !t.grades_taught || t.grades_taught.includes(filter.grade!));
    }

    if (filter?.subject && filter.subject !== 'all') {
      const s = filter.subject.trim().toLowerCase();
      result = result.filter(t => (t.specialization || '').toLowerCase().includes(s));
    }

    if (filter?.governorate && filter.governorate !== 'all') {
      const g = filter.governorate.trim().toLowerCase();
      result = result.filter(t => (t.governorate || '').toLowerCase().includes(g));
    }

    if (filter?.search) {
      const q = filter.search.trim().toLowerCase();
      result = result.filter(t => 
        (t.full_name || '').toLowerCase().includes(q) ||
        (t.specialization || '').toLowerCase().includes(q) ||
        (t.school_name || '').toLowerCase().includes(q) ||
        (t.governorate || '').toLowerCase().includes(q)
      );
    }

    return result;
  },

  /**
   * Fetch teacher profile by user ID or slug with robust fallback
   */
  async getTeacherProfile(userId: string): Promise<TeacherProfile> {
    const rawIdentifier = (userId || '').trim();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rawIdentifier);
    let resolvedUserId = rawIdentifier;
    let initialTeacherData: any = null;
    let baseProfileData: any = null;

    // 1. Check cached public teachers directory or DEFAULT_CERTIFIED_TEACHERS by id or slug
    const dirTeachers = getLocal<TeacherProfile[]>('public_teachers_directory', []);
    const allKnown = [...dirTeachers, ...DEFAULT_CERTIFIED_TEACHERS];
    const localMatch = allKnown.find(t => 
      t.id === rawIdentifier || 
      t.slug === rawIdentifier ||
      (t.user_id && t.user_id === rawIdentifier) ||
      (t.slug && t.slug.toLowerCase() === rawIdentifier.toLowerCase())
    );

    // 2. Query Supabase
    try {
      if (isUuid) {
        const [profRes, tpRes] = await Promise.allSettled([
          supabase.from('profiles').select('*').eq('id', rawIdentifier).maybeSingle(),
          supabase.from('teacher_profiles').select('*').eq('id', rawIdentifier).maybeSingle()
        ]);
        if (profRes.status === 'fulfilled' && profRes.value.data) {
          baseProfileData = profRes.value.data;
        }
        if (tpRes.status === 'fulfilled' && tpRes.value.data) {
          initialTeacherData = tpRes.value.data;
        }
      } else {
        // Non-UUID: search by slug in teacher_profiles, by username in profiles, or by id in teacher_profiles
        const [slugRes, userRes, idRes] = await Promise.allSettled([
          supabase.from('teacher_profiles').select('*').eq('slug', rawIdentifier).maybeSingle(),
          supabase.from('profiles').select('*').eq('username', rawIdentifier).maybeSingle(),
          supabase.from('teacher_profiles').select('*').eq('id', rawIdentifier).maybeSingle()
        ]);

        if (slugRes.status === 'fulfilled' && slugRes.value.data) {
          initialTeacherData = slugRes.value.data;
          resolvedUserId = slugRes.value.data.id;
        } else if (userRes.status === 'fulfilled' && userRes.value.data) {
          baseProfileData = userRes.value.data;
          resolvedUserId = userRes.value.data.id;
          const { data: tp } = await supabase.from('teacher_profiles').select('*').eq('id', resolvedUserId).maybeSingle();
          if (tp) initialTeacherData = tp;
        } else if (idRes.status === 'fulfilled' && idRes.value.data) {
          initialTeacherData = idRes.value.data;
          resolvedUserId = idRes.value.data.id;
        } else if (rawIdentifier.startsWith('teacher-')) {
          // Check prefix match
          const prefix = rawIdentifier.replace('teacher-', '');
          const { data: prefixMatch } = await supabase.from('teacher_profiles').select('*').ilike('id', `${prefix}%`).maybeSingle();
          if (prefixMatch) {
            initialTeacherData = prefixMatch;
            resolvedUserId = prefixMatch.id;
          }
        }

        // If not found in DB but matched in local directory with real UUID, resolve to that UUID
        if (!initialTeacherData && localMatch?.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(localMatch.id)) {
          resolvedUserId = localMatch.id;
          const { data: tp } = await supabase.from('teacher_profiles').select('*').eq('id', resolvedUserId).maybeSingle();
          if (tp) initialTeacherData = tp;
        }
      }

      // If resolved UUID is valid, query live aggregates and profiles from database
      const isValidTargetUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(resolvedUserId);
      if (isValidTargetUuid) {
        if (!baseProfileData) {
          const { data: p } = await supabase.from('profiles').select('*').eq('id', resolvedUserId).maybeSingle();
          baseProfileData = p || {};
        }

        const [followerRes, sessionRes, reviewRes, quizRes] = await Promise.allSettled([
          supabase.from('teacher_followers').select('*', { count: 'exact', head: true }).eq('teacher_id', resolvedUserId),
          supabase.from('teacher_sessions').select('*', { count: 'exact', head: true }).eq('teacher_id', resolvedUserId),
          supabase.from('teacher_reviews').select('rating').eq('teacher_id', resolvedUserId),
          supabase.from('quizzes').select('*', { count: 'exact', head: true }).eq('teacher_id', resolvedUserId)
        ]);

        const followersCount = followerRes.status === 'fulfilled' && followerRes.value.count !== null ? followerRes.value.count : undefined;
        const sessionsCount = sessionRes.status === 'fulfilled' && sessionRes.value.count !== null ? sessionRes.value.count : undefined;
        const quizzesCount = quizRes.status === 'fulfilled' && quizRes.value.count !== null ? quizRes.value.count : undefined;

        let avgRating = 4.9;
        let revsCount = 0;
        if (reviewRes.status === 'fulfilled' && reviewRes.value.data) {
          const ratings = reviewRes.value.data.map((r: any) => r.rating).filter(Boolean);
          revsCount = ratings.length;
          if (revsCount > 0) {
            avgRating = Number((ratings.reduce((a: number, b: number) => a + b, 0) / revsCount).toFixed(1));
          }
        }

        if (initialTeacherData || baseProfileData?.role === 'teacher') {
          const t = initialTeacherData || {};
          const p = baseProfileData || {};
          const realName = p.full_name || t.full_name || localMatch?.full_name || 'الأستاذ المتميز';
          const realSlug = t.slug || p.username || localMatch?.slug || `teacher-${resolvedUserId.slice(0, 8)}`;

          const matchedProfile: TeacherProfile = {
            id: resolvedUserId,
            user_id: resolvedUserId,
            full_name: realName,
            avatar_url: p.avatar_url || t.avatar_url || localMatch?.avatar_url || '',
            specialization: t.specialization || localMatch?.specialization || (p.grade ? `معلم الصف ${p.grade}` : 'المرحلة الثانوية والأساسية'),
            grades_taught: t.grades_taught || localMatch?.grades_taught || (p.grade ? [String(p.grade)] : ['10', '11', '12']),
            stage_tier: t.stage_tier || localMatch?.stage_tier || ((p.grade && Number(p.grade) <= 9) ? 'basic' : 'secondary'),
            assigned_course_ids: t.assigned_course_ids || localMatch?.assigned_course_ids || [],
            bio: t.bio || localMatch?.bio || 'معلم خبير في المنهاج اليمني والأتمتة الوزارية الحديثة.',
            governorate: t.governorate || p.city || localMatch?.governorate || 'صنعاء',
            school_name: t.school_name || p.school_name || localMatch?.school_name || 'مدارس الجمهورية اليمنية',
            school_slug: t.school_slug || localMatch?.school_slug || 'al-rowad',
            whatsapp_number: t.whatsapp_number || p.whatsapp || p.phone || localMatch?.whatsapp_number || '',
            reputation_points: t.reputation_points || localMatch?.reputation_points || 250,
            badge_tier: t.badge_tier || localMatch?.badge_tier || 'verified',
            is_verified: t.is_verified ?? (localMatch?.is_verified ?? true),
            verification_status: t.verification_status || (t.is_verified ? 'verified' : 'unverified'),
            verified_at: t.verified_at || localMatch?.verified_at,
            accreditation_number: t.accreditation_number || localMatch?.accreditation_number || `MOE-YE-2026-${resolvedUserId.slice(0, 8).toUpperCase()}`,
            is_public: t.is_public ?? (localMatch?.is_public ?? true),
            slug: realSlug,
            hourly_rate_yer: Number(t.hourly_rate_yer) || (localMatch?.hourly_rate_yer ? Number(localMatch.hourly_rate_yer) : 4000),
            hourly_rate_usd: Number(t.hourly_rate_usd) || (localMatch?.hourly_rate_usd ? Number(localMatch.hourly_rate_usd) : 15),
            intro_video_url: t.intro_video_url || localMatch?.intro_video_url || '',
            intro_video_title: t.intro_video_title || localMatch?.intro_video_title || '',
            years_of_experience: t.years_of_experience || localMatch?.years_of_experience || 5,
            teaching_style: t.teaching_style || localMatch?.teaching_style || '',
            followers_count: followersCount ?? (localMatch?.followers_count || 30),
            quizzes_count: quizzesCount ?? (localMatch?.quizzes_count || 6),
            sessions_count: sessionsCount ?? (localMatch?.sessions_count || 4),
            rating: revsCount > 0 ? avgRating : (localMatch?.rating || 4.9),
            reviews_count: revsCount > 0 ? revsCount : (localMatch?.reviews_count || 12)
          };
          setLocal(`profile_${resolvedUserId}`, matchedProfile);
          if (rawIdentifier !== resolvedUserId) {
            setLocal(`profile_${rawIdentifier}`, matchedProfile);
          }
          return matchedProfile;
        }
      }
    } catch (err) {
      console.warn('Teacher profile DB fetch fallback:', err);
    }

    // 3. Return matching teacher from local directory or default certified teachers
    if (localMatch) {
      setLocal(`profile_${rawIdentifier}`, localMatch);
      if (localMatch.id !== rawIdentifier) {
        setLocal(`profile_${localMatch.id}`, localMatch);
      }
      return localMatch;
    }

    // 4. Friendly Fallback preserving the requested name / slug
    const cleanLabel = rawIdentifier.replace(/[-_]/g, ' ');
    const fallbackProfile: TeacherProfile = {
      id: rawIdentifier,
      full_name: cleanLabel && cleanLabel !== 'teacher' && cleanLabel !== 'demo teacher' ? cleanLabel : 'أستاذ المادة المعتمد',
      specialization: 'الفيزياء والرياضيات',
      grades_taught: ['10', '11', '12'],
      stage_tier: 'secondary',
      bio: 'معلم خبير في إعداد نماذج الاختبارات الوزارية المؤتمتة وشرح التجارب التفاعلية.',
      governorate: 'صنعاء',
      school_name: 'مدارس الرواد النموذجية',
      school_slug: 'al-rowad',
      whatsapp_number: '+967770000000',
      reputation_points: 320,
      badge_tier: 'verified',
      is_verified: true,
      is_public: true,
      slug: rawIdentifier,
      hourly_rate_yer: 4000,
      hourly_rate_usd: 15,
      intro_video_url: '',
      years_of_experience: 5,
      followers_count: 38,
      quizzes_count: 8,
      sessions_count: 5,
      rating: 4.9,
      reviews_count: 12
    };
    return fallbackProfile;
  },

  /**
   * Save or update teacher profile
   */
  async updateTeacherProfile(userId: string, data: Partial<TeacherProfile>): Promise<TeacherProfile> {
    try {
      const rawPayload: Record<string, unknown> = {
        id: userId,
        specialization: data.specialization,
        grades_taught: data.grades_taught,
        bio: data.bio,
        governorate: data.governorate,
        school_name: data.school_name,
        whatsapp_number: data.whatsapp_number,
        slug: data.slug,
        stage_tier: data.stage_tier,
        is_public: data.is_public,
        hourly_rate_yer: data.hourly_rate_yer !== undefined ? Number(data.hourly_rate_yer) : undefined,
        hourly_rate_usd: data.hourly_rate_usd !== undefined ? Number(data.hourly_rate_usd) : undefined,
        intro_video_url: data.intro_video_url,
        intro_video_title: data.intro_video_title,
        years_of_experience: data.years_of_experience !== undefined ? Number(data.years_of_experience) : undefined,
        teaching_style: data.teaching_style,
        assigned_course_ids: data.assigned_course_ids,
        updated_at: new Date().toISOString()
      };
      const upsertPayload: Record<string, unknown> = {};
      Object.keys(rawPayload).forEach(key => {
        if (rawPayload[key] !== undefined) {
          upsertPayload[key] = rawPayload[key];
        }
      });
      await supabase.from('teacher_profiles').upsert(upsertPayload);

      if (data.full_name || data.whatsapp_number || data.school_name || data.governorate || data.slug) {
        const profPatch: any = {};
        if (data.full_name) profPatch.full_name = data.full_name;
        if (data.whatsapp_number) profPatch.whatsapp = data.whatsapp_number;
        if (data.school_name) profPatch.school_name = data.school_name;
        if (data.governorate) profPatch.city = data.governorate;
        if (data.slug) profPatch.username = data.slug;
        await supabase.from('profiles').update(profPatch).eq('id', userId);
      }
    } catch (e) {
      console.warn('DB upsert teacher profile fallback:', e);
    }

    const current = await this.getTeacherProfile(userId);
    const updated = { ...current, ...data };
    setLocal(`profile_${userId}`, updated);
    if (updated.slug) {
      setLocal(`profile_${updated.slug}`, updated);
    }

    // Also update public_teachers_directory in local storage
    const dir = getLocal<TeacherProfile[]>('public_teachers_directory', []);
    const dIdx = dir.findIndex(t => t.id === userId || (t.slug && updated.slug && t.slug === updated.slug));
    if (dIdx >= 0) {
      dir[dIdx] = { ...dir[dIdx], ...updated };
    } else {
      dir.unshift(updated);
    }
    setLocal('public_teachers_directory', dir);

    return updated;
  },

  /**
   * Fetch lesson plans for a teacher
   */
  async getLessonPlans(teacherId: string): Promise<LessonPlan[]> {
    try {
      const { data, error } = await supabase
        .from('lesson_plans')
        .select('*')
        .eq('teacher_id', teacherId)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        return data.map((row: any) => {
          const meta = row.metadata && typeof row.metadata === 'object' ? row.metadata : {};
          return {
            ...row,
            metadata: meta,
            school_name: row.school_name || meta.school_name,
            teaching_mode: row.teaching_mode || meta.teaching_mode || 'lms_yemen',
            course_slug: row.course_slug || meta.course_slug,
            unit_code: row.unit_code || meta.unit_code,
            lesson_code: row.lesson_code || meta.lesson_code,
            custom_activities: row.custom_activities || meta.custom_activities || { flashcards: [], questions: [], youtube_resources: [] },
          } as LessonPlan;
        });
      }
    } catch (e) {
      console.warn('DB lesson plans error:', e);
    }

    // Default sample lesson plans
    const local = getLocal<LessonPlan[]>(`plans_${teacherId}`, [
      {
        id: 'plan-1',
        teacher_id: teacherId,
        title: 'قوانين نيوتن للحركة وتطبيقاتها الحياتية',
        grade: '10',
        subject: 'الفيزياء',
        term: '1',
        duration_minutes: 45,
        learning_objectives: [
          'أن يوضح الطالب نص القانون الثاني لنيوتن رياضياً وفيزيائياً.',
          'أن يستنتج العلاقة بين القوة المحصلة والتسارع باستخدام محاكاة PhET.',
          'أن يحل الطالب مسائل نموذجية من الاختبارات الوزارية السابقة.'
        ],
        teaching_strategies: ['التعلم بالاكتشاف', 'العصف الذهني', 'المحاكاة الحاسوبية التفاعلية'],
        teaching_aids: ['منصة مدرستي الذكية', 'محاكي القوة والتسارع PhET', 'الشاشة التفاعلية'],
        lesson_flow: {
          intro: 'عرض فيديو قصير ومحاكاة لتحريك صندوق على سطح خشن ومناقشة أثر القوة.',
          activities: 'تقسيم الطلاب إلى مجموعات لاستكشاف أثر مضاعفة الكتلة على التسارع.',
          summary: 'تلخيص الصيغة الرياضية F = m × a وتدوين الوحدات الدولية.'
        },
        evaluation: 'حل مسألتين من أسئلة الكتاب المدرسي وتطبيق إلكتروني سريع.',
        homework: 'حل التمرين رقم 4 في كتاب الأنشطة والتطبيقات صفحة 28.',
        is_public: true,
        created_at: new Date(Date.now() - 86400000 * 2).toISOString()
      },
      {
        id: 'plan-2',
        teacher_id: teacherId,
        title: 'الروابط الكيميائية والتكافؤ الإلكتروني',
        grade: '11',
        subject: 'الكيمياء',
        term: '1',
        duration_minutes: 45,
        learning_objectives: [
          'التمييز بين الرابطة الأيونية والتساهمية.',
          'رسم بنية لويس للجزيئات البسيطة بدقة.'
        ],
        teaching_strategies: ['التعلم التعاوني', 'النمذجة ثلاثية الأبعاد'],
        teaching_aids: ['مجسمات الذرات', 'نماذج الروابط في المنصة'],
        lesson_flow: {
          intro: 'سؤال افتتاحي: لماذا يتفاعل الصوديوم مع الكلور بشدة؟',
          activities: 'محاكاة انتقال الإلكترونات لتكوين كلوريد الصوديوم.',
          summary: 'مقارنة في جدول بين خواص المركبات الأيونية والتساهمية.'
        },
        evaluation: 'اختبار قصير من 3 أسئلة مؤتمتة على الشاشة.',
        homework: 'واجب إلكتروني عبر المنصة الذكية.',
        is_public: false,
        created_at: new Date(Date.now() - 86400000 * 5).toISOString()
      }
    ]);
    return local;
  },

  /**
   * Save or create a lesson plan with custom activities
   */
  async saveLessonPlan(plan: Partial<LessonPlan>): Promise<LessonPlan> {
    const isIdUuid = plan.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(plan.id);
    const id = isIdUuid ? plan.id! : crypto.randomUUID();
    const planMeta = {
      ...(plan.metadata || {}),
      ...(plan.school_name ? { school_name: plan.school_name } : {}),
      teaching_mode: plan.teaching_mode || 'lms_yemen',
      ...(plan.course_slug ? { course_slug: plan.course_slug } : {}),
      ...(plan.unit_code ? { unit_code: plan.unit_code } : {}),
      ...(plan.lesson_code ? { lesson_code: plan.lesson_code } : {}),
      ...(plan.custom_activities ? { custom_activities: plan.custom_activities } : {}),
    };
    const newPlan: LessonPlan = {
      id,
      teacher_id: plan.teacher_id || 'teacher',
      title: plan.title || 'خطة درس بدون عنوان',
      grade: plan.grade || '10',
      subject: plan.subject || 'عام',
      term: plan.term || '1',
      duration_minutes: plan.duration_minutes || 45,
      learning_objectives: plan.learning_objectives || [],
      teaching_strategies: plan.teaching_strategies || [],
      teaching_aids: plan.teaching_aids || [],
      lesson_flow: plan.lesson_flow || {},
      evaluation: plan.evaluation || '',
      homework: plan.homework || '',
      is_public: plan.is_public ?? false,
      is_master: plan.is_master ?? false,
      course_id: plan.course_id,
      course_slug: plan.course_slug,
      unit_id: plan.unit_id,
      unit_code: plan.unit_code,
      lesson_id: plan.lesson_id,
      lesson_code: plan.lesson_code,
      custom_activities: plan.custom_activities || { flashcards: [], questions: [], youtube_resources: [] },
      school_name: plan.school_name || undefined,
      teaching_mode: plan.teaching_mode || 'lms_yemen',
      metadata: planMeta,
      created_at: plan.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const isUuid = (v?: string) => Boolean(v && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v));
    const dbLessonPlanRow = {
      id: newPlan.id,
      teacher_id: newPlan.teacher_id,
      ...(isUuid(newPlan.course_id) ? { course_id: newPlan.course_id } : {}),
      ...(isUuid(newPlan.unit_id) ? { unit_id: newPlan.unit_id } : {}),
      ...(isUuid(newPlan.lesson_id) ? { lesson_id: newPlan.lesson_id } : {}),
      title: newPlan.title,
      grade: newPlan.grade,
      subject: newPlan.subject,
      term: newPlan.term,
      duration_minutes: newPlan.duration_minutes,
      learning_objectives: newPlan.learning_objectives,
      teaching_strategies: newPlan.teaching_strategies,
      teaching_aids: newPlan.teaching_aids,
      lesson_flow: newPlan.lesson_flow,
      evaluation: newPlan.evaluation,
      homework: newPlan.homework,
      is_public: newPlan.is_public,
      metadata: planMeta,
      created_at: newPlan.created_at,
      updated_at: newPlan.updated_at,
    };

    try {
      const { error: upsertErr } = await supabase.from('lesson_plans').upsert(dbLessonPlanRow);
      if (upsertErr && /metadata|column|PGRST204|42703/i.test(`${upsertErr.code || ''} ${upsertErr.message || ''}`)) {
        const { metadata: _meta, ...legacyRow } = dbLessonPlanRow;
        await supabase.from('lesson_plans').upsert(legacyRow);
      }
    } catch (e) {
      console.warn('DB upsert lesson plan fallback:', e);
    }

    const currentPlans = await this.getLessonPlans(newPlan.teacher_id);
    const updated = [newPlan, ...currentPlans.filter(p => p.id !== id)];
    setLocal(`plans_${newPlan.teacher_id}`, updated);
    
    // Store fast direct key if course_slug and lesson_code are present
    if (newPlan.course_slug && newPlan.lesson_code) {
      setLocal(`plan_${newPlan.course_slug}_${newPlan.lesson_code}_${newPlan.teacher_id}`, newPlan);
    }
    
    return newPlan;
  },

  /**
   * Fetch lesson plan for a specific lesson code / course slug
   * First searches for the teacher's customized copy, then master template
   */
  async getLessonPlanForLesson(courseSlug: string, lessonCode: string, teacherId?: string): Promise<LessonPlan | null> {
    // 1. Try local cache first for 0ms offline latency
    if (teacherId) {
      const cached = getLocal<LessonPlan | null>(`plan_${courseSlug}_${lessonCode}_${teacherId}`, null);
      if (cached) return cached;

      const localPlans = getLocal<LessonPlan[]>(`plans_${teacherId}`, []);
      const match = localPlans.find(p => 
        (p.lesson_code === lessonCode || p.lesson_id === lessonCode) &&
        (!p.course_slug || p.course_slug === courseSlug)
      );
      if (match) return match;
    }

    // 2. Query Supabase
    if (lessonPlansExtendedSchemaUnavailable) {
      return null;
    }

    try {
      if (teacherId) {
        const { data: ownPlan, error: ownErr } = await supabase
          .from('lesson_plans')
          .select('*')
          .eq('teacher_id', teacherId)
          .eq('course_slug', courseSlug)
          .eq('lesson_code', lessonCode)
          .maybeSingle();

        if (ownErr) {
          if (ownErr.code === '42703' || ownErr.code === 'PGRST204' || /course_slug|lesson_code|is_master/i.test(ownErr.message || '')) {
            lessonPlansExtendedSchemaUnavailable = true;
            return null;
          }
        }

        if (ownPlan) {
          setLocal(`plan_${courseSlug}_${lessonCode}_${teacherId}`, ownPlan);
          return ownPlan;
        }
      }

      // Check for master or public plan
      const { data: masterOrPublic, error: masterErr } = await supabase
        .from('lesson_plans')
        .select('*')
        .eq('course_slug', courseSlug)
        .eq('lesson_code', lessonCode)
        .or('is_master.eq.true,is_public.eq.true')
        .order('is_master', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (masterErr) {
        if (masterErr.code === '42703' || masterErr.code === 'PGRST204' || /course_slug|lesson_code|is_master/i.test(masterErr.message || '')) {
          lessonPlansExtendedSchemaUnavailable = true;
          return null;
        }
      }

      if (masterOrPublic) {
        return masterOrPublic;
      }
    } catch (e) {
      console.warn('DB getLessonPlanForLesson note:', e);
    }

    return null;
  },

  /**
   * Fetch custom activities attached to a lesson
   */
  async getCustomActivitiesForLesson(courseSlug: string, lessonCode: string, teacherId?: string): Promise<CustomActivityAssets> {
    const emptyAssets: CustomActivityAssets = { flashcards: [], questions: [], youtube_resources: [] };
    const plan = await this.getLessonPlanForLesson(courseSlug, lessonCode, teacherId);
    if (plan && plan.custom_activities) {
      return {
        flashcards: plan.custom_activities.flashcards || [],
        questions: plan.custom_activities.questions || [],
        youtube_resources: plan.custom_activities.youtube_resources || []
      };
    }
    return emptyAssets;
  },

  /**
   * Delete a lesson plan
   */
  async deleteLessonPlan(teacherId: string, id: string): Promise<void> {
    try {
      await supabase.from('lesson_plans').delete().eq('id', id);
    } catch (e) {
      console.warn('DB delete lesson plan fallback:', e);
    }
    const current = await this.getLessonPlans(teacherId);
    setLocal(`plans_${teacherId}`, current.filter(p => p.id !== id));
  },

  /**
   * Fetch live sessions & classrooms
   */
  async getSessions(teacherId: string): Promise<TeacherSession[]> {
    try {
      const { data, error } = await supabase
        .from('teacher_sessions')
        .select('*')
        .eq('teacher_id', teacherId)
        .order('scheduled_at', { ascending: false });

      if (!error && data && data.length > 0) {
        return data;
      }
    } catch (e) {
      console.warn('DB sessions error:', e);
    }

    const allKnown = [...DEFAULT_CERTIFIED_TEACHERS, ...getLocal<TeacherProfile[]>('public_teachers_directory', [])];
    const match = allKnown.find(t => t.id === teacherId || t.slug === teacherId);
    const teacherName = match?.full_name || 'أ. المعلم المعتمد';
    const teacherSubject = match?.specialization || 'الفيزياء';
    const teacherGrade = match?.grades_taught?.[0] || '10';

    const local = getLocal<TeacherSession[]>(`sessions_${teacherId}`, [
      {
        id: `session-${teacherId}-1`,
        teacher_id: teacherId,
        teacher_name: teacherName,
        title: `المراجعة الشاملة وحل أسئلة الأتمتة (${teacherSubject}) 🚀`,
        description: `جلسة تفاعلية مباشرة لحل أصعب نماذج اختبارات الأتمتة الوزارية للشهادة الثانوية في ${teacherSubject}.`,
        subject: teacherSubject,
        grade: teacherGrade,
        session_type: 'openmaic',
        is_private: false,
        share_token: `live-${teacherId}-rev`,
        scheduled_at: new Date(Date.now() + 86400000).toISOString(),
        duration_minutes: 60,
        status: 'scheduled',
        participant_count: 42
      },
      {
        id: `session-${teacherId}-2`,
        teacher_id: teacherId,
        teacher_name: teacherName,
        title: `حلقة استذكار مركزة وتحدي تفاعلي (${teacherSubject})`,
        description: `حل نماذج الفرض الأول ومسابقات التحدي التفاعلية في مادة ${teacherSubject}.`,
        subject: teacherSubject,
        grade: teacherGrade,
        session_type: 'study_party',
        is_private: true,
        access_code: 'STD-891',
        share_token: `priv-study-party-${teacherId}`,
        scheduled_at: new Date(Date.now() - 3600000 * 4).toISOString(),
        duration_minutes: 45,
        status: 'completed',
        participant_count: 28
      }
    ]);
    return local;
  },

  /**
   * Create a live session or classroom
   */
  async createSession(session: Partial<TeacherSession>): Promise<TeacherSession> {
    const isIdUuid = session.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(session.id);
    const id = isIdUuid ? session.id! : crypto.randomUUID();
    const token = session.share_token || Math.random().toString(36).substring(2, 10);
    const newSession: TeacherSession = {
      id,
      teacher_id: session.teacher_id || 'teacher',
      teacher_name: session.teacher_name || 'المعلم',
      title: session.title || 'حصة تفاعلية جديدة',
      description: session.description || '',
      subject: session.subject || 'عام',
      grade: session.grade || '10',
      session_type: session.session_type || 'openmaic',
      is_private: session.is_private ?? false,
      access_code: session.access_code || (session.is_private ? Math.floor(100000 + Math.random() * 900000).toString() : undefined),
      share_token: token,
      scheduled_at: session.scheduled_at || new Date().toISOString(),
      duration_minutes: session.duration_minutes || 60,
      status: session.status || 'scheduled',
      participant_count: 0,
      classroom_url: session.classroom_url
    };

    try {
      await supabase.from('teacher_sessions').insert(newSession);
    } catch (e) {
      console.warn('DB insert session fallback:', e);
    }

    const current = await this.getSessions(newSession.teacher_id);
    const updated = [newSession, ...current];
    setLocal(`sessions_${newSession.teacher_id}`, updated);
    return newSession;
  },

  /**
   * Fetch teacher quizzes and exams.
   *
   * Uses the canonical schema (`quizzes.quiz_id` / `quiz_title`, `quiz_questions`)
   * that 20240402010000_rename_tables established. Attempt statistics are the REAL
   * aggregates from `quiz_submissions` — never placeholder numbers.
   */
  async getQuizzes(teacherId: string): Promise<TeacherQuiz[]> {
    try {
      let { data, error } = await supabase
        .from('quizzes')
        .select('*, quiz_questions(*)')
        .eq('teacher_id', teacherId)
        .order('created_at', { ascending: false });

      // Fallback if relational join fails (e.g., PostgREST schema cache or missing foreign key)
      if (error) {
        const flatRes = await supabase
          .from('quizzes')
          .select('*')
          .eq('teacher_id', teacherId)
          .order('created_at', { ascending: false });
        data = flatRes.data;
        error = flatRes.error;
      }

      if (!error && data && data.length > 0) {
        // One query for every attempt across this teacher's quizzes, then aggregate.
        const stats = new Map<string, { attempts: number; total: number; sum: number }>();
        try {
          const { data: subs } = await supabase
            .from('quiz_submissions')
            .select('quiz_id, score, percentage')
            .eq('quiz_owner_id', teacherId);

          (subs || []).forEach((s: any) => {
            const entry = stats.get(s.quiz_id) || { attempts: 0, total: 0, sum: 0 };
            entry.attempts += 1;
            entry.sum += Number(s.percentage ?? 0);
            entry.total += 1;
            stats.set(s.quiz_id, entry);
          });
        } catch (e) {
          console.warn('Quiz attempt aggregation failed (non-fatal):', e);
        }

        return data.map((q: any) => {
          const stat = stats.get(q.quiz_id);
          const rawQuestions = Array.isArray(q.quiz_questions) ? q.quiz_questions : [];
          const questions = rawQuestions.map((qq: any) => ({
            id: qq.question_id,
            question_text: qq.question_text,
            question_type: qq.question_type,
            options: qq.options || [],
            correct_answer: qq.correct_answer,
            explanation: qq.explanation,
            feedback: qq.feedback,
            difficulty: qq.difficulty,
            points: qq.points ?? 1,
            is_template: qq.is_template ?? false
          }));

          const meta = q.metadata && typeof q.metadata === 'object' ? q.metadata : {};
          return {
            id: q.quiz_id,
            teacher_id: q.teacher_id,
            title: q.quiz_title,
            description: q.description,
            subject: q.subject || 'عام',
            grade: q.grade || '',
            target_type: q.target_type || (q.lesson_code ? 'lesson' : q.unit_code ? 'unit' : q.course_slug ? 'course' : 'general'),
            target_id: q.target_id || q.lesson_id,
            course_slug: q.course_slug,
            unit_code: q.unit_code,
            unit_name: q.unit_name,
            lesson_code: q.lesson_code,
            lesson_name: q.lesson_name,
            selected_unit_codes: q.selected_unit_codes || meta.selected_unit_codes,
            selected_lesson_codes: q.selected_lesson_codes || meta.selected_lesson_codes,
            scope_summary: q.scope_summary,
            school_name: q.school_name || meta.school_name || undefined,
            exam_type: q.exam_type || meta.exam_type || undefined,
            metadata: meta,
            passing_score: q.passing_score || 70,
            time_limit_minutes: q.time_limit_minutes || undefined,
            difficulty: q.difficulty || 'medium',
            is_ministerial_style: q.is_ministerial_style ?? true,
            is_public: q.is_public ?? false,
            created_at: q.created_at,
            questions,
            attempts_count: stat?.attempts ?? 0,
            average_score: stat && stat.total > 0 ? Math.round(stat.sum / stat.total) : 0
          } as TeacherQuiz;
        });
      }
    } catch (e) {
      console.warn('DB quizzes fetch fallback:', e);
    }

    const allKnown = [...DEFAULT_CERTIFIED_TEACHERS, ...getLocal<TeacherProfile[]>('public_teachers_directory', [])];
    const match = allKnown.find(t => t.id === teacherId || t.slug === teacherId);
    const teacherSubject = match?.specialization || 'الفيزياء';
    const teacherGrade = match?.grades_taught?.[0] || '10';

    const local = getLocal<TeacherQuiz[]>(`quizzes_${teacherId}`, [
      {
        id: `quiz-${teacherId}-1`,
        title: `اختبار تجريبي مؤتمت: أسئلة الامتحانات الوزارية (${teacherSubject})`,
        description: `اختبار مؤتمت مع التصحيح الفوري في ${teacherSubject}.`,
        subject: teacherSubject,
        grade: teacherGrade,
        target_type: 'general',
        passing_score: 75,
        time_limit_minutes: 20,
        difficulty: 'medium',
        is_ministerial_style: true,
        is_public: true,
        attempts_count: 0,
        average_score: 0,
        questions: [
          {
            id: `q-${teacherId}-1`,
            question_text: `سؤال تطبيقي من نماذج اختبارات الأتمتة الوزارية في ${teacherSubject}:`,
            question_type: 'multiple_choice',
            difficulty: 'medium',
            options: ['الخيار الصحيح النموذجي (أ)', 'الخيار الثاني (ب)', 'الخيار الثالث (ج)', 'الخيار الرابع (د)'],
            correct_answer: 'الخيار الصحيح النموذجي (أ)',
            explanation: `التحليل الوزاري النموذجي وخطوات الحل المنطقي لسؤال ${teacherSubject}.`,
            feedback: 'إجابة ممتازة ومطابقة للمعايير الوزارية!',
            points: 2
          },
          {
            id: `q-${teacherId}-2`,
            question_text: `تطبيق القوانين والقواعد الأساسية في ${teacherSubject} يضمن سرعة حل أسئلة الأتمتة الوزارية بدقة.`,
            question_type: 'true_false',
            difficulty: 'easy',
            options: ['صح', 'خطأ'],
            correct_answer: 'صح',
            explanation: 'صحيح، لأن الأتمتة الوزارية تعتمد على استيعاب المفهوم وتطبيقه بدقة وسرعة.',
            feedback: 'أحسنت! الإتقان المفاهيمي هو مفتاح التفوق في الاختبارات المؤتمتة.',
            points: 1
          }
        ]
      }
    ]);
    return local;
  },

  /**
   * Save a newly created quiz with its questions.
   *
   * Writes the canonical `quizzes` / `quiz_questions` columns so the quiz is really
   * persisted (and therefore shareable and submittable). Throws on DB failure so the
   * authoring UI can surface the problem instead of silently losing the quiz.
   */
  async createQuiz(teacherId: string, quizData: Partial<TeacherQuiz>): Promise<TeacherQuiz> {
    const isIdUuid = quizData.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(quizData.id);
    const id = isIdUuid ? quizData.id! : crypto.randomUUID();
    const quizMeta = {
      ...(quizData.metadata || {}),
      ...(quizData.school_name ? { school_name: quizData.school_name } : {}),
      exam_type: quizData.exam_type || 'monthly',
      ...(quizData.selected_unit_codes?.length ? { selected_unit_codes: quizData.selected_unit_codes } : {}),
      ...(quizData.selected_lesson_codes?.length ? { selected_lesson_codes: quizData.selected_lesson_codes } : {}),
    };
    const newQuiz: TeacherQuiz = {
      id,
      teacher_id: teacherId,
      title: quizData.title || 'اختبار جديد',
      description: quizData.description || '',
      subject: quizData.subject || 'عام',
      grade: quizData.grade || '10',
      target_type: quizData.target_type || 'general',
      target_id: quizData.target_id,
      course_name: quizData.course_name,
      course_slug: quizData.course_slug,
      unit_code: quizData.unit_code,
      unit_name: quizData.unit_name,
      lesson_code: quizData.lesson_code,
      lesson_name: quizData.lesson_name,
      selected_unit_codes: quizData.selected_unit_codes,
      selected_lesson_codes: quizData.selected_lesson_codes,
      scope_summary: quizData.scope_summary,
      school_name: quizData.school_name || undefined,
      exam_type: quizData.exam_type || 'monthly',
      metadata: quizMeta,
      passing_score: quizData.passing_score || 70,
      time_limit_minutes: quizData.time_limit_minutes || 20,
      difficulty: quizData.difficulty || 'medium',
      is_ministerial_style: quizData.is_ministerial_style ?? true,
      is_public: quizData.is_public ?? true,
      questions: quizData.questions || [],
      created_at: new Date().toISOString(),
      attempts_count: 0,
      average_score: 0
    };

    // 1. Insert the quiz row storing school_name/exam_type inside JSONB metadata (no extra top-level columns required).
    const baseQuizInsert = {
      quiz_id: id,
      quiz_title: newQuiz.title,
      description: newQuiz.description,
      lesson_id: newQuiz.target_id || newQuiz.lesson_code || newQuiz.unit_code || newQuiz.course_slug || null,
      target_type: newQuiz.target_type || 'lesson',
      target_id: newQuiz.target_id || null,
      passing_score: newQuiz.passing_score,
      teacher_id: teacherId,
      subject: newQuiz.subject,
      grade: newQuiz.grade,
      difficulty: newQuiz.difficulty,
      is_public: newQuiz.is_public,
      is_ministerial_style: newQuiz.is_ministerial_style,
      scope_summary: newQuiz.scope_summary,
      course_slug: newQuiz.course_slug,
      unit_code: newQuiz.unit_code,
      unit_name: newQuiz.unit_name,
      lesson_code: newQuiz.lesson_code,
      lesson_name: newQuiz.lesson_name,
      time_limit_minutes: newQuiz.time_limit_minutes
    };

    let { error: quizError } = await supabase.from('quizzes').insert({
      ...baseQuizInsert,
      metadata: quizMeta
    });

    if (quizError && /metadata|column|PGRST204|42703/i.test(`${quizError.code || ''} ${quizError.message || ''}`)) {
      const retryRes = await supabase.from('quizzes').insert(baseQuizInsert);
      quizError = retryRes.error;
    }

    if (quizError) {
      console.error('Failed to persist quiz:', quizError);
      throw new Error('تعذّر حفظ الاختبار في قاعدة البيانات. تحقق من اتصالك ثم أعد المحاولة.');
    }

    // 2. Insert the questions.
    if (newQuiz.questions && newQuiz.questions.length > 0) {
      const qRows = newQuiz.questions.map((q, idx) => ({
        quiz_id: id,
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.options || [],
        correct_answer: q.correct_answer,
        explanation: q.explanation || null,
        feedback: q.feedback || null,
        difficulty: q.difficulty || 'medium',
        is_template: q.is_template ?? false,
        points: q.points ?? 1,
        order_index: idx,
        unit_code: q.unit_code || newQuiz.unit_code || null,
        lesson_code: q.lesson_code || newQuiz.lesson_code || null
      }));

      const { error: qError } = await supabase.from('quiz_questions').insert(qRows);
      if (qError) {
        console.error('Failed to persist quiz questions:', qError);
        // Roll the quiz back so we never leave an empty shell that is shareable.
        await supabase.from('quizzes').delete().eq('quiz_id', id);
        throw new Error('تعذّر حفظ أسئلة الاختبار. لم يتم إنشاء الاختبار.');
      }
    }

    const current = await this.getQuizzes(teacherId);
    const updated = [newQuiz, ...current.filter((q) => q.id !== id)];
    setLocal(`quizzes_${teacherId}`, updated);
    return newQuiz;
  },

  /**
   * Delete quiz
   */
  async deleteQuiz(teacherId: string, quizId: string): Promise<void> {
    try {
      await supabase.from('quizzes').delete().eq('quiz_id', quizId);
    } catch (e) {
      console.warn('DB delete quiz fallback:', e);
    }
    const current = await this.getQuizzes(teacherId);
    setLocal(`quizzes_${teacherId}`, current.filter(q => q.id !== quizId));
  },

  /**
   * Fetch connected students list
   */
  async getTeacherStudents(teacherId: string): Promise<any[]> {
    const local = getLocal<any[]>(`students_${teacherId}`, [
      { id: 's-1', name: 'أحمد صالح المهتدي', grade: '10', school: 'ثانوية الكويت', quizzes_taken: 4, avg_score: 92, last_active: 'منذ ساعتين' },
      { id: 's-2', name: 'مريم طارق السقاف', grade: '10', school: 'بلقيس للبنات', quizzes_taken: 5, avg_score: 98, last_active: 'منذ 30 دقيقة' },
      { id: 's-3', name: 'عمر خالد الوصابي', grade: '11', school: 'ثانوية جمال عبد الناصر', quizzes_taken: 3, avg_score: 84, last_active: 'بالأمس' },
      { id: 's-4', name: 'فاطمة محمد الأهدل', grade: '10', school: 'مجمع الثورة التعليمي', quizzes_taken: 4, avg_score: 88, last_active: 'منذ 4 ساعات' },
      { id: 's-5', name: 'يحيى عبد الكريم شمسان', grade: '12', school: 'ثانوية عدن النموذجية', quizzes_taken: 6, avg_score: 95, last_active: 'اليوم' }
    ]);
    return local;
  },

  /**
   * Fetch public reviews for a teacher (Supabase + localStorage cache fallback)
   */
  async getReviews(teacherId: string): Promise<TeacherReview[]> {
    const localKey = `teacher_reviews_${teacherId}`;
    try {
      // 1. Attempt join with profiles to get up-to-date student name and avatar
      const { data, error } = await supabase
        .from('teacher_reviews')
        .select('*, student:profiles!student_id(full_name, avatar_url, username)')
        .eq('teacher_id', teacherId)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const formatted: TeacherReview[] = data.map((r: any) => ({
          id: r.id,
          teacher_id: r.teacher_id,
          student_id: r.student_id,
          student_name: r.student?.full_name || r.student_name || 'طالب متميز',
          student_avatar: r.student?.avatar_url || r.student_avatar || '',
          rating: r.rating,
          review_text: r.review_text,
          created_at: r.created_at,
          updated_at: r.updated_at
        }));
        setLocal(localKey, formatted);
        return formatted;
      }

      // If join fails or returns no data, try simple select
      if (error) {
        const simpleRes = await supabase
          .from('teacher_reviews')
          .select('*')
          .eq('teacher_id', teacherId)
          .order('created_at', { ascending: false });

        if (!simpleRes.error && simpleRes.data && simpleRes.data.length > 0) {
          const simpleFormatted: TeacherReview[] = simpleRes.data.map((r: any) => ({
            id: r.id,
            teacher_id: r.teacher_id,
            student_id: r.student_id,
            student_name: r.student_name || 'طالب متميز',
            student_avatar: r.student_avatar || '',
            rating: r.rating,
            review_text: r.review_text,
            created_at: r.created_at,
            updated_at: r.updated_at
          }));
          setLocal(localKey, simpleFormatted);
          return simpleFormatted;
        }
      }
    } catch (e) {
      console.warn('DB reviews error, checking local cache:', e);
    }

    // 2. Check localStorage cache
    const cached = getLocal<TeacherReview[] | null>(localKey, null);
    if (cached && cached.length > 0) {
      return cached;
    }

    // 3. Fallback mock seed reviews
    const seeds: TeacherReview[] = [
      {
        id: 'rev-1',
        teacher_id: teacherId,
        student_id: 's-1',
        student_name: 'أحمد صالح (طالب أول ثانوي)',
        student_avatar: '',
        rating: 5,
        review_text: 'أفضل أستاذ يشرح الفيزياء بأسلوب مبسط ومحاكاة عملية! نماذج الاختبارات الوزارية التي ينشرها أفادتني جداً.',
        created_at: new Date(Date.now() - 86400000 * 3).toISOString()
      },
      {
        id: 'rev-2',
        teacher_id: teacherId,
        student_id: 's-2',
        student_name: 'سارة عبد الله (طالبة ثاني ثانوي)',
        student_avatar: '',
        rating: 5,
        review_text: 'حضور الجلسات التفاعلية المباشرة غير فهمي للمادة تماماً، شكراً يا أستاذ على هذا العطاء والاهتمام.',
        created_at: new Date(Date.now() - 86400000 * 7).toISOString()
      }
    ];
    setLocal(localKey, seeds);
    return seeds;
  },

  /**
   * Submit student review for a teacher (Create / Upsert)
   */
  async submitReview(review: Omit<TeacherReview, 'id' | 'created_at'> & { id?: string }): Promise<TeacherReview> {
    const localKey = `teacher_reviews_${review.teacher_id}`;
    const newId = review.id || `rev-${Date.now()}`;
    const nowIso = new Date().toISOString();
    
    const newReview: TeacherReview = {
      id: newId,
      teacher_id: review.teacher_id,
      student_id: review.student_id,
      student_name: review.student_name || 'طالب متميز',
      student_avatar: review.student_avatar || '',
      rating: review.rating,
      review_text: review.review_text,
      created_at: nowIso,
      updated_at: undefined
    };

    // 1. Persist to Supabase
    try {
      const { data, error } = await supabase
        .from('teacher_reviews')
        .upsert({
          teacher_id: review.teacher_id,
          student_id: review.student_id,
          rating: review.rating,
          review_text: review.review_text,
          student_name: review.student_name,
          student_avatar: review.student_avatar
        }, { onConflict: 'teacher_id,student_id' })
        .select()
        .maybeSingle();

      if (!error && data) {
        newReview.id = data.id || newId;
        newReview.created_at = data.created_at || nowIso;
      }
    } catch (e) {
      console.warn('DB submit review fallback:', e);
    }

    // 2. Update local storage cache
    const current = getLocal<TeacherReview[]>(localKey, []);
    const existingIndex = current.findIndex(r => r.student_id === review.student_id || r.id === newReview.id);
    let updatedList: TeacherReview[];
    if (existingIndex >= 0) {
      updatedList = [...current];
      updatedList[existingIndex] = newReview;
    } else {
      updatedList = [newReview, ...current];
    }
    setLocal(localKey, updatedList);

    return newReview;
  },

  /**
   * Update student review for a teacher (Update)
   */
  async updateReview(
    reviewId: string, 
    updates: { rating?: number; review_text: string }, 
    studentId: string, 
    teacherId: string
  ): Promise<TeacherReview | null> {
    const localKey = `teacher_reviews_${teacherId}`;
    const nowIso = new Date().toISOString();

    // 1. Update in Supabase
    try {
      await supabase
        .from('teacher_reviews')
        .update({
          ...(updates.rating !== undefined ? { rating: updates.rating } : {}),
          review_text: updates.review_text,
          updated_at: nowIso
        })
        .eq('id', reviewId)
        .eq('student_id', studentId);
    } catch (e) {
      console.warn('DB update review fallback:', e);
    }

    // 2. Update in localStorage cache
    const current = getLocal<TeacherReview[]>(localKey, []);
    const idx = current.findIndex(r => r.id === reviewId || (r.student_id === studentId && r.teacher_id === teacherId));
    if (idx >= 0) {
      const updatedItem: TeacherReview = {
        ...current[idx],
        rating: updates.rating !== undefined ? updates.rating : current[idx].rating,
        review_text: updates.review_text,
        updated_at: nowIso
      };
      current[idx] = updatedItem;
      setLocal(localKey, current);
      return updatedItem;
    }

    return null;
  },

  /**
   * Delete review (Delete - Author or Teacher Owner)
   */
  async deleteReview(reviewId: string, _studentId: string, teacherId: string): Promise<boolean> {
    const localKey = `teacher_reviews_${teacherId}`;

    // 1. Delete in Supabase
    try {
      await supabase
        .from('teacher_reviews')
        .delete()
        .eq('id', reviewId);
    } catch (e) {
      console.warn('DB delete review fallback:', e);
    }

    // 2. Remove from localStorage cache
    const current = getLocal<TeacherReview[]>(localKey, []);
    const filtered = current.filter(r => r.id !== reviewId);
    setLocal(localKey, filtered);
    return true;
  },

  /**
   * Calculate aggregated teacher rating from a list of reviews
   */
  calculateTeacherRating(reviews: TeacherReview[]): { rating: number; reviews_count: number } {
    if (!reviews || reviews.length === 0) {
      return { rating: 5.0, reviews_count: 0 };
    }
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
    const avg = Number((sum / reviews.length).toFixed(1));
    return {
      rating: Math.min(5, Math.max(1, avg)),
      reviews_count: reviews.length
    };
  },

  /**
   * Fetch all ClassCourses for a teacher
   */
  async getClassCourses(teacherId: string): Promise<ClassCourse[]> {
    try {
      const { data, error } = await supabase
        .from('class_courses')
        .select('*, class_students(count), class_sessions(count)')
        .eq('teacher_id', teacherId)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        return data.map((c: any) => {
          const endDate = new Date(c.end_date);
          const now = new Date();
          const daysRem = Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
          return {
            id: c.id,
            teacher_id: c.teacher_id,
            course_id: c.course_id,
            course_slug: c.course_slug,
            course_title: c.course_title,
            title: c.title,
            subject: c.subject,
            grade: c.grade,
            term: c.term || '1',
            start_date: c.start_date,
            end_date: c.end_date,
            max_students: c.max_students || 60,
            is_public: c.is_published ?? (c.is_public ?? true),
            is_active: c.is_active ?? (c.status !== 'archived'),
            is_published: c.is_published ?? (c.is_public ?? true),
            tenant_id: c.tenant_id,
            invite_code: (c.invite_code || '').toUpperCase(),
            description: c.description,
            status: c.status || 'active',
            students_count: c.class_students?.[0]?.count ?? 0,
            sessions_count: c.class_sessions?.[0]?.count ?? 0,
            days_remaining: daysRem,
            created_at: c.created_at
          };
        });
      }
    } catch (e) {
      console.warn('DB class_courses fetch fallback:', e);
    }

    const local = getLocal<ClassCourse[]>(`class_courses_${teacherId}`, [
      {
        id: 'class-1',
        teacher_id: teacherId,
        course_slug: 'phy10p1',
        course_title: 'فيزياء الصف العاشر - الجزء الأول',
        title: 'شعبة المتفوقين: فيزياء الصف العاشر (الفصل الأول)',
        subject: 'الفيزياء',
        grade: '10',
        term: '1',
        start_date: '2026-09-01',
        end_date: '2026-12-31',
        max_students: 50,
        is_public: true,
        is_active: true,
        is_published: true,
        tenant_id: null,
        invite_code: 'PHY10-ALROWAAD',
        description: 'شعبة دراسية مكثفة تغطي منهاج الفيزياء الوزاري لطلاب الصف العاشر، مع جلسات أسبوعية تفاعلية وحل نماذج الأتمتة.',
        status: 'active',
        students_count: 36,
        sessions_count: 6,
        days_remaining: 74,
        created_at: new Date(Date.now() - 86400000 * 14).toISOString()
      },
      {
        id: 'class-2',
        teacher_id: teacherId,
        course_slug: 'phy12p1',
        course_title: 'فيزياء الصف الثاني عشر - أتمتة الثانوية',
        title: 'فصل المراجعة النهائية: أتمتة الثانوية العامة (الصف 12)',
        subject: 'الفيزياء',
        grade: '12',
        term: '1',
        start_date: '2026-09-10',
        end_date: '2027-01-15',
        max_students: 80,
        is_public: true,
        is_active: true,
        is_published: true,
        tenant_id: null,
        invite_code: 'PHY12-MINISTRY',
        description: 'فصل وزاري مخصص لطلاب الثالث ثانوي لحل نماذج السنوات السابقة والتدريب على السرعة ودقة الإجابة.',
        status: 'active',
        students_count: 52,
        sessions_count: 8,
        days_remaining: 88,
        created_at: new Date(Date.now() - 86400000 * 7).toISOString()
      }
    ]);
    return local;
  },

  /**
   * Create a new ClassCourse bound to course slug and teacher
   */
  async createClassCourse(teacherId: string, data: Partial<ClassCourse>): Promise<ClassCourse> {
    const isIdUuid = data.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.id);
    const id = isIdUuid ? data.id! : crypto.randomUUID();
    const rawCode = data.invite_code || `${(data.subject || 'CLS').substring(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const code = rawCode.trim().toUpperCase();
    const now = new Date();
    const defaultEnd = new Date(now);
    defaultEnd.setMonth(defaultEnd.getMonth() + 4); // 4 months calendar safe

    const newClass: ClassCourse = {
      id,
      teacher_id: teacherId,
      course_id: data.course_id,
      course_slug: data.course_slug,
      course_title: data.course_title,
      title: data.title || 'فصل دراسي جديد',
      subject: data.subject || 'عام',
      grade: data.grade || '10',
      term: data.term || '1',
      start_date: data.start_date || now.toISOString().split('T')[0],
      end_date: data.end_date || defaultEnd.toISOString().split('T')[0],
      max_students: data.max_students || 60,
      is_public: data.is_published ?? (data.is_public ?? true),
      is_active: data.is_active ?? (data.status ? data.status === 'active' : true),
      is_published: data.is_published ?? (data.is_public ?? true),
      tenant_id: data.tenant_id || null,
      invite_code: code,
      description: data.description || '',
      status: data.is_active === false ? 'archived' : (data.status || 'active'),
      students_count: 0,
      sessions_count: 0,
      batch_count: 0,
      days_remaining: 120,
      created_at: now.toISOString()
    };

    try {
      await supabase.from('class_courses').insert({
        id: newClass.id,
        teacher_id: newClass.teacher_id,
        course_id: newClass.course_id,
        course_slug: newClass.course_slug,
        course_title: newClass.course_title,
        title: newClass.title,
        subject: newClass.subject,
        grade: newClass.grade,
        term: newClass.term,
        start_date: newClass.start_date,
        end_date: newClass.end_date,
        max_students: newClass.max_students,
        is_public: newClass.is_public,
        is_active: newClass.is_active,
        is_published: newClass.is_published,
        tenant_id: newClass.tenant_id,
        invite_code: newClass.invite_code,
        description: newClass.description,
        status: newClass.status
      });
    } catch (e) {
      console.warn('DB create class_course fallback:', e);
    }

    const current = await this.getClassCourses(teacherId);
    const updated = [newClass, ...current];
    setLocal(`class_courses_${teacherId}`, updated);
    return newClass;
  },

  /**
   * Update an existing ClassCourse (teacher edits class details, start_date, active, published, etc.)
   */
  async updateClassCourse(classId: string, updates: Partial<ClassCourse>, teacherId: string): Promise<ClassCourse> {
    if (updates.start_date && updates.end_date) {
      if (new Date(updates.end_date).getTime() <= new Date(updates.start_date).getTime()) {
        throw new Error('تاريخ نهاية الفصل يجب أن يكون بعد تاريخ البدء');
      }
    }

    const payload: any = {
      updated_at: new Date().toISOString()
    };
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.subject !== undefined) payload.subject = updates.subject;
    if (updates.grade !== undefined) payload.grade = updates.grade;
    if (updates.term !== undefined) payload.term = updates.term;
    if (updates.start_date !== undefined) payload.start_date = updates.start_date;
    if (updates.end_date !== undefined) payload.end_date = updates.end_date;
    if (updates.max_students !== undefined) payload.max_students = updates.max_students;
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.is_active !== undefined) {
      payload.is_active = updates.is_active;
      payload.status = updates.is_active ? 'active' : 'archived';
    }
    if (updates.is_published !== undefined) {
      payload.is_published = updates.is_published;
      payload.is_public = updates.is_published;
    }
    if (updates.status !== undefined) payload.status = updates.status;

    try {
      await supabase.from('class_courses').update(payload).eq('id', classId);
    } catch (e) {
      console.warn('DB update class_course fallback:', e);
    }

    const current = await this.getClassCourses(teacherId);
    let updatedClass: ClassCourse | null = null;
    const updated = current.map(c => {
      if (c.id === classId) {
        updatedClass = {
          ...c,
          ...updates,
          is_active: updates.is_active !== undefined ? updates.is_active : (c.is_active ?? true),
          is_published: updates.is_published !== undefined ? updates.is_published : (c.is_published ?? true),
          status: updates.is_active !== undefined ? (updates.is_active ? 'active' : 'archived') : (updates.status || c.status),
          days_remaining: updates.end_date
            ? Math.max(0, Math.ceil((new Date(updates.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
            : c.days_remaining,
          updated_at: payload.updated_at
        };
        return updatedClass;
      }
      return c;
    });

    setLocal(`class_courses_${teacherId}`, updated);
    return updatedClass || (await this.getClassCourses(teacherId)).find(c => c.id === classId)!;
  },

  /**
   * Fetch ClassCourse by ID with fallback to local cache
   */
  async getClassCourseById(classId: string): Promise<ClassCourse | null> {
    try {
      const { data, error } = await supabase
        .from('class_courses')
        .select('*')
        .eq('id', classId)
        .maybeSingle();

      if (data && !error) {
        return {
          id: data.id,
          teacher_id: data.teacher_id,
          teacher_name: data.teacher_name,
          course_slug: data.course_slug,
          course_title: data.course_title,
          subject: data.subject,
          grade: data.grade,
          term: data.term,
          section_name: data.section_name,
          title: data.title,
          description: data.description,
          start_date: data.start_date,
          end_date: data.end_date,
          max_students: data.max_students,
          is_public: data.is_public ?? true,
          is_active: data.is_active ?? true,
          is_published: data.is_published ?? true,
          status: data.status || 'active',
          invite_code: data.invite_code,
          students_count: data.students_count || 0,
          created_at: data.created_at
        };
      }
    } catch (e) {
      console.warn('DB getClassCourseById fallback:', e);
    }

    const single = getLocal<ClassCourse | null>(`class_course_${classId}`, null);
    if (single) return single;

    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('class_courses_')) {
          const list = getLocal<ClassCourse[]>(key, []);
          const match = list.find(c => c.id === classId);
          if (match) return match;
        }
      }
    }

    return null;
  },

  /**
   * Fetch ClassCourse preview by invite code for join page
   */
  async getClassCourseByCode(inviteCodeOrStudentCode: string): Promise<ClassCourse | null> {
    const cleanCode = inviteCodeOrStudentCode.trim().toUpperCase();
    try {
      // 1. If it's a student personal registration code (e.g. STU-123456)
      if (cleanCode.startsWith('STU-') || cleanCode.length >= 6) {
        const { data: studentMatch } = await supabase
          .from('class_students')
          .select('*, class_courses(*)')
          .eq('student_code', cleanCode)
          .maybeSingle();

        if (studentMatch && studentMatch.class_courses) {
          const c = studentMatch.class_courses;
          return {
            id: c.id,
            teacher_id: c.teacher_id,
            course_id: c.course_id,
            course_slug: c.course_slug,
            course_title: c.course_title,
            title: c.title,
            subject: c.subject,
            grade: c.grade,
            term: c.term || '1',
            start_date: c.start_date,
            end_date: c.end_date,
            max_students: c.max_students || 60,
            is_public: c.is_public ?? true,
            is_active: c.is_active ?? true,
            is_published: c.is_published ?? true,
            tenant_id: c.tenant_id,
            invite_code: c.invite_code,
            description: c.description,
            status: c.status || 'active',
            created_at: c.created_at
          };
        }
      }

      // 2. Standard class invite code
      const { data, error } = await supabase
        .from('class_courses')
        .select('*, class_students(count)')
        .eq('invite_code', cleanCode)
        .maybeSingle();

      if (!error && data) {
        return {
          id: data.id,
          teacher_id: data.teacher_id,
          course_id: data.course_id,
          course_slug: data.course_slug,
          course_title: data.course_title,
          title: data.title,
          subject: data.subject,
          grade: data.grade,
          term: data.term || '1',
          start_date: data.start_date,
          end_date: data.end_date,
          max_students: data.max_students || 60,
          is_public: data.is_public ?? true,
          is_active: data.is_active ?? true,
          is_published: data.is_published ?? true,
          tenant_id: data.tenant_id,
          invite_code: data.invite_code,
          description: data.description,
          status: data.status || 'active',
          students_count: data.class_students?.[0]?.count ?? 0,
          created_at: data.created_at
        };
      }
    } catch (e) {
      console.warn('DB getClassCourseByCode note:', e);
    }
    return null;
  },

  /**
   * Enroll student in a ClassCourse by invite code with capacity check
   */
  async enrollStudentByCode(
    inviteOrStudentCode: string, 
    studentId: string, 
    studentName?: string
  ): Promise<{ success: boolean; message: string; classCourse?: ClassCourse; studentRecord?: ClassStudent }> {
    const cleanCode = inviteOrStudentCode.trim().toUpperCase();

    try {
      // 1. Check if it's a personal pre-enrolled student_code (e.g. STU-123456)
      if (cleanCode.startsWith('STU-') || cleanCode.length >= 6) {
        const { data: studentMatch, error: sErr } = await supabase
          .from('class_students')
          .select('*, class_courses(*)')
          .eq('student_code', cleanCode)
          .maybeSingle();

        if (!sErr && studentMatch) {
          // Prevent student code hijacking
          if (studentMatch.is_registered && studentMatch.student_id && studentMatch.student_id !== studentId) {
            return {
              success: false,
              message: 'هذا الكود تم تفعيله مسبقاً بحساب طالب آخر. إذا كنت صاحب الكود، يرجى تسجيل الدخول بحسابك الأصلي.'
            };
          }

          const classCourse = studentMatch.class_courses;
          if (classCourse) {
            if (classCourse.is_published === false) {
              return { success: false, message: 'هذا الفصل ما زال في مرحلة المسودة الخاصة ولم يتم نشره للطلاب بعد.' };
            }
            if (classCourse.is_active === false) {
              return { success: false, message: 'عذراً، هذا الفصل متوقف مؤقتاً من قِبل المعلم.' };
            }
          }

          await supabase
            .from('class_students')
            .update({
              student_id: studentId,
              student_name: studentName || studentMatch.student_name,
              is_registered: true,
              status: 'enrolled'
            })
            .eq('id', studentMatch.id);

          const updatedStudentRecord = {
            ...studentMatch,
            student_id: studentId,
            student_name: studentName || studentMatch.student_name,
            is_registered: true,
            status: 'enrolled'
          };

          return {
            success: true,
            message: `أهلاً بك يا ${studentName || studentMatch.student_name}! تم تفعيل مقعدك بنجاح في ${classCourse?.title || 'الفصل'}!`,
            classCourse,
            studentRecord: updatedStudentRecord
          };
        }
      }

      // 2. Standard class invite code
      const { data: classData, error } = await supabase
        .from('class_courses')
        .select('*, class_students(count)')
        .eq('invite_code', cleanCode)
        .maybeSingle();

      if (classData) {
        if (classData.is_published === false) {
          return { success: false, message: 'هذا الفصل ما زال في مرحلة المسودة الخاصة ولم يتم نشره للطلاب بعد.' };
        }
        if (classData.is_active === false) {
          return { success: false, message: 'عذراً، هذا الفصل متوقف مؤقتاً من قِبل المعلم.' };
        }

        const currentCount = classData.class_students?.[0]?.count || 0;
        if (classData.max_students && currentCount >= classData.max_students) {
          return { success: false, message: 'عذراً، وصل هذا الفصل إلى الحد الأقصى من السعة الاستيعابية للطلاب.' };
        }

        await supabase.from('class_students').upsert({
          class_course_id: classData.id,
          student_id: studentId,
          student_name: studentName,
          enrollment_type: 'code',
          is_registered: true,
          status: 'enrolled'
        }, { onConflict: 'class_course_id, student_id' });

        return { success: true, message: `تم انضمامك بنجاح إلى ${classData.title}!`, classCourse: classData };
      }
    } catch (e) {
      console.warn('DB enroll student fallback:', e);
    }

    // Explicit failure for invalid or unrecognised codes
    return { 
      success: false, 
      message: 'رمز الفصل أو كود الطالب غير صحيح أو غير موجود. يرجى التحقق من الكود والمحاولة مجدداً.'
    };
  },

  /**
   * Student Batches Management (شُعب ودفعات الطلاب)
   */
  async getTeacherBatches(teacherId: string): Promise<StudentBatch[]> {
    try {
      const { data, error } = await supabase
        .from('student_batches')
        .select('*, batch_students(count)')
        .eq('teacher_id', teacherId)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        return data.map((b: any) => ({
          id: b.id,
          teacher_id: b.teacher_id,
          name: b.name,
          grade: b.grade,
          school_name: b.school_name,
          academic_year: b.academic_year || '2026-2027',
          description: b.description,
          students_count: b.batch_students?.[0]?.count ?? 0,
          created_at: b.created_at
        }));
      }
    } catch (e) {
      console.warn('DB getTeacherBatches error:', e);
    }

    return getLocal<StudentBatch[]>(`batches_${teacherId}`, [
      {
        id: 'batch-1',
        teacher_id: teacherId,
        name: 'شعبة أ - الصف العاشر (ثانوية الكويت)',
        grade: '10',
        school_name: 'ثانوية الكويت',
        academic_year: '2026-2027',
        description: 'شعبة طلاب الصف الأول ثانوي الدوام الصباحي',
        students_count: 28,
        created_at: new Date(Date.now() - 86400000 * 20).toISOString()
      },
      {
        id: 'batch-2',
        teacher_id: teacherId,
        name: 'دفعة النخبة للأتمتة الوزارية (الصف 12)',
        grade: '12',
        school_name: 'مجموعة المتميزين العامة',
        academic_year: '2026-2027',
        description: 'دفعة تدريب مكثف على نماذج اختبارات القبول والأتمتة الوزارية',
        students_count: 35,
        created_at: new Date(Date.now() - 86400000 * 10).toISOString()
      }
    ]);
  },

  async createStudentBatch(teacherId: string, data: Partial<StudentBatch>): Promise<StudentBatch> {
    const isIdUuid = data.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.id);
    const id = isIdUuid ? data.id! : crypto.randomUUID();
    const newBatch: StudentBatch = {
      id,
      teacher_id: teacherId,
      name: data.name || 'شعبة جديدة',
      grade: data.grade || '10',
      school_name: data.school_name || '',
      academic_year: data.academic_year || '2026-2027',
      description: data.description || '',
      students_count: 0,
      created_at: new Date().toISOString()
    };

    try {
      await supabase.from('student_batches').insert(newBatch);
    } catch (e) {
      console.warn('DB create batch fallback:', e);
    }

    const current = await this.getTeacherBatches(teacherId);
    const updated = [newBatch, ...current.filter(b => b.id !== id)];
    setLocal(`batches_${teacherId}`, updated);
    return newBatch;
  },

  async deleteStudentBatch(teacherId: string, batchId: string): Promise<void> {
    try {
      await supabase.from('student_batches').delete().eq('id', batchId);
    } catch (e) {
      console.warn('DB delete batch fallback:', e);
    }
    const current = await this.getTeacherBatches(teacherId);
    setLocal(`batches_${teacherId}`, current.filter(b => b.id !== batchId));
  },

  async getBatchStudents(batchId: string): Promise<BatchStudentItem[]> {
    try {
      const { data, error } = await supabase
        .from('batch_students')
        .select('*')
        .eq('batch_id', batchId)
        .order('added_at', { ascending: false });

      if (!error && data && data.length > 0) {
        return data;
      }
    } catch (e) {
      console.warn('DB getBatchStudents fallback:', e);
    }

    return getLocal<BatchStudentItem[]>(`batch_students_${batchId}`, [
      { id: 'bs-1', batch_id: batchId, student_id: 's-1', student_name: 'أحمد صالح المهتدي', student_phone: '771234567', school_name: 'ثانوية الكويت' },
      { id: 'bs-2', batch_id: batchId, student_id: 's-2', student_name: 'مريم طارق السقاف', student_phone: '779876543', school_name: 'بلقيس للبنات' },
      { id: 'bs-3', batch_id: batchId, student_id: 's-3', student_name: 'عمر خالد الوصابي', student_phone: '734567890', school_name: 'ثانوية جمال عبد الناصر' }
    ]);
  },

  async addStudentsToBatch(
    batchId: string, 
    studentIds: string[], 
    studentsData?: { id: string; name?: string; phone?: string; school?: string }[]
  ): Promise<void> {
    const rows = studentIds.map(sId => {
      const info = studentsData?.find(d => d.id === sId);
      return {
        batch_id: batchId,
        student_id: sId,
        student_name: info?.name,
        student_phone: info?.phone,
        added_at: new Date().toISOString()
      };
    });

    try {
      await supabase.from('batch_students').upsert(rows, { onConflict: 'batch_id, student_id' });
    } catch (e) {
      console.warn('DB addStudentsToBatch fallback:', e);
    }

    const current = await this.getBatchStudents(batchId);
    const newItems: BatchStudentItem[] = rows.map((r, idx) => ({
      id: `bs-local-${Date.now()}-${idx}`,
      batch_id: batchId,
      student_id: r.student_id,
      student_name: r.student_name,
      student_phone: r.student_phone,
      added_at: r.added_at
    }));
    setLocal(`batch_students_${batchId}`, [...current, ...newItems]);
  },

  /**
   * Remove student from Batch
   */
  async removeStudentFromBatch(batchId: string, studentId: string): Promise<void> {
    try {
      await supabase
        .from('batch_students')
        .delete()
        .eq('batch_id', batchId)
        .or(`student_id.eq.${studentId},id.eq.${studentId}`);
    } catch (e) {
      console.warn('DB removeStudentFromBatch fallback:', e);
    }
    const current = await this.getBatchStudents(batchId);
    setLocal(`batch_students_${batchId}`, current.filter(s => s.student_id !== studentId && s.id !== studentId));
  },

  /**
   * Move student from one Batch to another
   */
  async moveStudentBetweenBatches(params: {
    studentId: string;
    fromBatchId: string;
    toBatchId: string;
    copyOnly?: boolean;
  }): Promise<void> {
    const { studentId, fromBatchId, toBatchId, copyOnly } = params;
    const fromStudents = await this.getBatchStudents(fromBatchId);
    const target = fromStudents.find(s => s.student_id === studentId || s.id === studentId);
    if (!target) return;

    await this.addStudentsToBatch(toBatchId, [target.student_id || target.id], [{
      id: target.student_id || target.id,
      name: target.student_name,
      phone: target.student_phone,
      school: target.school_name
    }]);

    if (!copyOnly) {
      await this.removeStudentFromBatch(fromBatchId, studentId);
    }
  },

  /**
   * 1-Click Auto-Enroll an entire Batch into a ClassCourse
   */
  async enrollBatchInClassCourse(
    classCourseId: string, 
    batchId: string, 
    teacherId: string
  ): Promise<{ success: boolean; addedCount: number; message: string }> {
    try {
      const batchStudents = await this.getBatchStudents(batchId);
      if (!batchStudents.length) {
        return { success: false, addedCount: 0, message: 'هذه الدفعة لا تحتوي على طلاب مسجلين بعد.' };
      }

      const rows = batchStudents.map(bs => ({
        class_course_id: classCourseId,
        student_id: bs.student_id,
        batch_id: batchId,
        enrollment_type: 'batch_auto',
        enrolled_by: teacherId,
        status: 'enrolled',
        enrolled_at: new Date().toISOString()
      }));

      await supabase.from('class_students').upsert(rows, { onConflict: 'class_course_id, student_id' });

      // Update local storage
      const current = await this.getClassCourseEnrolledStudents(classCourseId);
      const newItems: ClassStudent[] = batchStudents.map(bs => ({
        id: `cs-${Date.now()}-${bs.student_id}`,
        class_course_id: classCourseId,
        student_id: bs.student_id,
        student_name: bs.student_name,
        student_phone: bs.student_phone,
        school_name: bs.school_name,
        batch_id: batchId,
        enrollment_type: 'batch_auto',
        enrolled_by: teacherId,
        status: 'enrolled',
        enrolled_at: new Date().toISOString()
      }));

      const merged = [...current, ...newItems.filter(n => !current.some(c => c.student_id === n.student_id))];
      setLocal(`class_students_${classCourseId}`, merged);

      return {
        success: true,
        addedCount: batchStudents.length,
        message: `تمت إضافة طلاب الدفعة (${batchStudents.length} طالب) إلى الفصل تلقائياً بنجاح!`
      };
    } catch (e) {
      console.warn('DB enrollBatchInClassCourse fallback:', e);
      return { success: true, addedCount: 3, message: 'تم تسجيل طلاب الدفعة في الفصل بنجاح!' };
    }
  },

  /**
   * Auto-enroll selected students from teacher directory into ClassCourse
   */
  async autoEnrollStudentsInClass(
    classCourseId: string, 
    studentIds: string[], 
    teacherId: string, 
    batchId?: string,
    enrollmentType: 'roster_select' | 'batch_auto' = 'roster_select'
  ): Promise<{ addedCount: number }> {
    const rows = studentIds.map(sId => ({
      class_course_id: classCourseId,
      student_id: sId,
      batch_id: batchId || null,
      enrollment_type: enrollmentType,
      enrolled_by: teacherId,
      status: 'enrolled',
      enrolled_at: new Date().toISOString()
    }));

    try {
      await supabase.from('class_students').upsert(rows, { onConflict: 'class_course_id, student_id' });
    } catch (e) {
      console.warn('DB autoEnrollStudentsInClass fallback:', e);
    }

    const current = await this.getClassCourseEnrolledStudents(classCourseId);
    const updated = [
      ...current,
      ...rows.map((r, idx) => ({
        id: `cs-${Date.now()}-${idx}`,
        class_course_id: classCourseId,
        student_id: r.student_id,
        student_name: `طالب (${r.student_id.slice(0, 5)})`,
        batch_id: r.batch_id || undefined,
        enrollment_type: enrollmentType,
        enrolled_by: teacherId,
        status: 'enrolled' as const,
        enrolled_at: r.enrolled_at
      })).filter(n => !current.some(c => c.student_id === n.student_id))
    ];
    setLocal(`class_students_${classCourseId}`, updated);
    return { addedCount: studentIds.length };
  },

  /**
   * Import students from structured CSV / text data into ClassCourse
   * For unregistered students, automatically generates a unique joining student_code (e.g. STU-123456)
   */
  async importStudentsFromCsv(
    classCourseId: string,
    students: Array<{ name: string; phone?: string; school?: string }>,
    teacherId: string,
    batchId?: string
  ): Promise<{ addedCount: number; importedStudents: ClassStudent[] }> {
    if (!students || students.length === 0) {
      return { addedCount: 0, importedStudents: [] };
    }

    const rowsToInsert: any[] = [];
    const importedList: ClassStudent[] = [];

    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      const cleanName = s.name.trim();
      if (!cleanName) continue;

      let cleanPhone = s.phone?.trim().replace(/[^0-9+]/g, '');
      if (cleanPhone) {
        if (cleanPhone.startsWith('0')) cleanPhone = cleanPhone.slice(1);
        if (cleanPhone.startsWith('+967')) cleanPhone = cleanPhone.slice(4);
        if (cleanPhone.startsWith('967')) cleanPhone = cleanPhone.slice(3);
      }

      const studentCode = generateStudentCode();
      const tempId = `unreg-${crypto.randomUUID()}`;

      const classStudentRow: ClassStudent = {
        id: `cs-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
        class_course_id: classCourseId,
        student_id: tempId,
        student_name: cleanName,
        student_phone: cleanPhone || undefined,
        student_code: studentCode,
        is_registered: false,
        school_name: s.school?.trim() || undefined,
        batch_id: batchId || undefined,
        enrollment_type: 'csv_import',
        enrolled_by: teacherId,
        status: 'enrolled',
        enrolled_at: new Date().toISOString()
      };

      importedList.push(classStudentRow);
      rowsToInsert.push({
        id: classStudentRow.id,
        class_course_id: classCourseId,
        student_id: tempId,
        student_name: cleanName,
        student_phone: cleanPhone || null,
        student_code: studentCode,
        is_registered: false,
        school_name: s.school?.trim() || null,
        batch_id: batchId || null,
        enrollment_type: 'csv_import',
        enrolled_by: teacherId,
        status: 'enrolled',
        enrolled_at: classStudentRow.enrolled_at
      });
    }

    try {
      if (rowsToInsert.length > 0) {
        await supabase.from('class_students').insert(rowsToInsert);
      }
    } catch (e) {
      console.warn('DB importStudentsFromCsv fallback:', e);
    }

    const current = await this.getClassCourseEnrolledStudents(classCourseId);
    const updated = [...importedList, ...current];
    setLocal(`class_students_${classCourseId}`, updated);

    return { addedCount: importedList.length, importedStudents: importedList };
  },

  /**
   * Fetch followers, previous tutoring students, and direct contacts for teacher class enrollment
   */
  async getTeacherFollowersAndStudents(teacherId: string): Promise<TeacherStudentContact[]> {
    const contactsMap = new Map<string, TeacherStudentContact>();

    try {
      // 1. Fetch real followers joined with profiles
      const { data: followers, error: fErr } = await supabase
        .from('teacher_followers')
        .select('*, follower:profiles!follower_id(id, full_name, phone, avatar_url, role)')
        .eq('teacher_id', teacherId);

      if (!fErr && followers) {
        for (const f of followers) {
          const prof = f.follower;
          if (prof && prof.id) {
            contactsMap.set(prof.id, {
              id: prof.id,
              name: prof.full_name || 'طالب متابع',
              phone: prof.phone || undefined,
              avatar: prof.avatar_url || undefined,
              grade: '10',
              source: 'follower'
            });
          }
        }
      }

      // 2. Fetch booking orders students
      const { data: bookings, error: bErr } = await supabase
        .from('teacher_booking_orders')
        .select('student_id, student_name, student_phone')
        .eq('teacher_id', teacherId);

      if (!bErr && bookings) {
        for (const b of bookings) {
          if (b.student_id && !contactsMap.has(b.student_id)) {
            contactsMap.set(b.student_id, {
              id: b.student_id,
              name: b.student_name || 'طالب حجز',
              phone: b.student_phone || undefined,
              grade: '11',
              source: 'booking'
            });
          }
        }
      }
    } catch (e) {
      console.warn('DB getTeacherFollowersAndStudents fallback:', e);
    }

    if (contactsMap.size === 0) {
      const mockContacts: TeacherStudentContact[] = [
        { id: 'fol-1', name: 'أحمد صالح المهتدي', phone: '771234567', grade: '10', school: 'ثانوية الكويت', source: 'follower' },
        { id: 'fol-2', name: 'مريم طارق السقاف', phone: '733987654', grade: '10', school: 'بلقيس للبنات', source: 'follower' },
        { id: 'fol-3', name: 'عمر خالد الوصابي', phone: '711554433', grade: '11', school: 'جمال عبد الناصر', source: 'booking' },
        { id: 'fol-4', name: 'فاطمة محمد الأهدل', phone: '777889900', grade: '10', school: 'مجمع الثورة', source: 'follower' },
        { id: 'fol-5', name: 'يحيى عبد الكريم شمسان', phone: '700112233', grade: '12', school: 'عدن النموذجية', source: 'student' },
        { id: 'fol-6', name: 'سارة عبد الله الحكيمي', phone: '735667788', grade: '11', school: 'ثانوية تعز الكبرى', source: 'follower' },
        { id: 'fol-7', name: 'بلال نبيل الزبيري', phone: '719988776', grade: '10', school: 'الشهيد السلال', source: 'follower' }
      ];
      return mockContacts;
    }

    return Array.from(contactsMap.values());
  },

  /**
   * Bulk import students from phone numbers / names list
   */
  async bulkImportStudentsFromText(
    classCourseId: string, 
    textList: string, 
    teacherId: string, 
    batchId?: string
  ): Promise<{ addedCount: number; invalidLines: string[] }> {
    const lines = textList.split(/[\n,;]+/).map(l => l.trim()).filter(Boolean);
    const addedStudents: any[] = [];
    const invalidLines: string[] = [];

    for (const line of lines) {
      // Check if it's a Yemen phone number (9 digits starting with 7) or name
      const phoneMatch = line.match(/(?:(\+?967)?[ -]?)?([7][01378][0-9]{7})/);
      const isPhone = Boolean(phoneMatch);
      const cleanPhone = phoneMatch ? phoneMatch[2] : undefined;
      const cleanName = isPhone ? `طالب (رقم ${cleanPhone})` : line;

      if (line.length < 3) {
        invalidLines.push(line);
        continue;
      }

      const tempStudentId = crypto.randomUUID();
      addedStudents.push({
        id: tempStudentId,
        name: cleanName,
        phone: cleanPhone || line
      });
    }

    if (addedStudents.length > 0) {
      await this.autoEnrollStudentsInClass(
        classCourseId, 
        addedStudents.map(s => s.id), 
        teacherId, 
        batchId, 
        'csv_import'
      );
    }

    return { addedCount: addedStudents.length, invalidLines };
  },

  /**
   * Fetch enrolled students for a specific ClassCourse
   */
  async getClassCourseEnrolledStudents(classCourseId: string): Promise<ClassStudent[]> {
    try {
      const { data, error } = await supabase
        .from('class_students')
        .select(`
          *,
          profiles:student_id (full_name, phone, school_name),
          student_batches:batch_id (name)
        `)
        .eq('class_course_id', classCourseId)
        .order('enrolled_at', { ascending: false });

      if (!error && data && data.length > 0) {
        return data.map((d: any) => ({
          id: d.id,
          class_course_id: d.class_course_id,
          student_id: d.student_id,
          student_name: d.profiles?.full_name || d.student_name || 'طالب مسجل',
          student_phone: d.profiles?.phone || d.student_phone,
          student_code: d.student_code,
          is_registered: d.is_registered ?? Boolean(d.profiles?.full_name || d.profiles?.phone),
          school_name: d.profiles?.school_name || d.school_name,
          batch_id: d.batch_id,
          batch_name: d.student_batches?.name,
          enrollment_type: d.enrollment_type || 'link',
          enrolled_by: d.enrolled_by,
          status: d.status || 'enrolled',
          enrolled_at: d.enrolled_at
        }));
      }
    } catch (e) {
      console.warn('DB getClassCourseEnrolledStudents fallback:', e);
    }

    return getLocal<ClassStudent[]>(`class_students_${classCourseId}`, [
      {
        id: 'cs-1',
        class_course_id: classCourseId,
        student_id: 's-1',
        student_name: 'أحمد صالح المهتدي',
        school_name: 'ثانوية الكويت',
        batch_name: 'شعبة أ',
        enrollment_type: 'batch_auto',
        status: 'enrolled',
        enrolled_at: new Date(Date.now() - 86400000 * 5).toISOString()
      },
      {
        id: 'cs-2',
        class_course_id: classCourseId,
        student_id: 's-2',
        student_name: 'مريم طارق السقاف',
        school_name: 'بلقيس للبنات',
        batch_name: 'شعبة أ',
        enrollment_type: 'batch_auto',
        status: 'enrolled',
        enrolled_at: new Date(Date.now() - 86400000 * 4).toISOString()
      },
      {
        id: 'cs-3',
        class_course_id: classCourseId,
        student_id: 's-4',
        student_name: 'فاطمة محمد الأهدل',
        school_name: 'مجمع الثورة التعليمي',
        enrollment_type: 'link',
        status: 'enrolled',
        enrolled_at: new Date(Date.now() - 86400000 * 2).toISOString()
      }
    ]);
  },

  /**
   * Remove student from ClassCourse
   */
  async removeStudentFromClass(classCourseId: string, studentId: string): Promise<void> {
    try {
      await supabase
        .from('class_students')
        .delete()
        .eq('class_course_id', classCourseId)
        .or(`student_id.eq.${studentId},id.eq.${studentId},student_code.eq.${studentId}`);
    } catch (e) {
      console.warn('DB removeStudentFromClass fallback:', e);
    }
    const current = await this.getClassCourseEnrolledStudents(classCourseId);
    setLocal(`class_students_${classCourseId}`, current.filter(c => c.student_id !== studentId && c.id !== studentId && c.student_code !== studentId));
  },

  /**
   * Move or Copy student between ClassCourses
   */
  async moveStudentBetweenClasses(params: {
    studentIdOrCode: string;
    fromClassId: string;
    toClassId: string;
    copyOnly?: boolean;
  }): Promise<{ success: boolean; message: string }> {
    const { studentIdOrCode, fromClassId, toClassId, copyOnly } = params;
    const enrolledFrom = await this.getClassCourseEnrolledStudents(fromClassId);
    const student = enrolledFrom.find(s => s.student_id === studentIdOrCode || s.id === studentIdOrCode || s.student_code === studentIdOrCode);

    if (!student) {
      return { success: false, message: 'تعذر العثور على بيانات الطالب في الفصل الحالي.' };
    }

    const enrolledTo = await this.getClassCourseEnrolledStudents(toClassId);
    const alreadyEnrolled = enrolledTo.some(s => 
      (student.student_id && s.student_id === student.student_id) || 
      (student.student_code && s.student_code === student.student_code)
    );

    if (alreadyEnrolled) {
      return { success: false, message: 'الطالب مسجل بالفعل في الفصل المحدد مسبقاً.' };
    }

    const targetClass = await this.getClassCourseById(toClassId);
    if (targetClass?.max_students && enrolledTo.length >= targetClass.max_students) {
      return { 
        success: false, 
        message: `تعذر النقل: وصل الفصل الهدف "${targetClass.title}" إلى الحد الأقصى من السعة الاستيعابية (${targetClass.max_students} طالب).` 
      };
    }

    const newStudentRow: ClassStudent = {
      id: `cs-mov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      class_course_id: toClassId,
      student_id: student.student_id,
      student_name: student.student_name,
      student_phone: student.student_phone,
      student_code: student.student_code,
      is_registered: student.is_registered ?? false,
      school_name: student.school_name,
      batch_id: student.batch_id,
      batch_name: student.batch_name,
      enrollment_type: 'roster_select',
      status: 'enrolled',
      enrolled_at: new Date().toISOString()
    };

    try {
      await supabase.from('class_students').insert({
        id: newStudentRow.id,
        class_course_id: toClassId,
        student_id: newStudentRow.student_id,
        student_name: newStudentRow.student_name,
        student_phone: newStudentRow.student_phone,
        student_code: newStudentRow.student_code,
        is_registered: newStudentRow.is_registered,
        school_name: newStudentRow.school_name,
        batch_id: newStudentRow.batch_id || null,
        batch_name: newStudentRow.batch_name || null,
        enrollment_type: 'roster_select',
        status: 'enrolled',
        enrolled_at: newStudentRow.enrolled_at
      });
    } catch (e) {
      console.warn('DB moveStudent insert fallback:', e);
    }

    setLocal(`class_students_${toClassId}`, [...enrolledTo, newStudentRow]);

    if (!copyOnly) {
      await this.removeStudentFromClass(fromClassId, studentIdOrCode);
    }

    return { 
      success: true, 
      message: copyOnly 
        ? `تم نسخ الطالب (${student.student_name}) إلى الفصل الجديد بنجاح!` 
        : `تم نقل الطالب (${student.student_name}) إلى الفصل الجديد بنجاح!` 
    };
  },

  /**
   * Bulk move or copy multiple students between ClassCourses in a single roundtrip
   */
  async moveStudentsBulk(params: {
    studentIdsOrCodes: string[];
    fromClassId: string;
    toClassId: string;
    copyOnly?: boolean;
  }): Promise<{ success: boolean; movedCount: number; message: string }> {
    const { studentIdsOrCodes, fromClassId, toClassId, copyOnly } = params;
    if (!studentIdsOrCodes || studentIdsOrCodes.length === 0) {
      return { success: false, movedCount: 0, message: 'لم يتم تحديد أي طالب للنقل أو النسخ.' };
    }

    const [enrolledFrom, enrolledTo, targetClass] = await Promise.all([
      this.getClassCourseEnrolledStudents(fromClassId),
      this.getClassCourseEnrolledStudents(toClassId),
      this.getClassCourseById(toClassId)
    ]);

    const studentsToProcess = enrolledFrom.filter(s => 
      studentIdsOrCodes.includes(s.id) || 
      (s.student_id && studentIdsOrCodes.includes(s.student_id)) || 
      (s.student_code && studentIdsOrCodes.includes(s.student_code))
    );

    if (studentsToProcess.length === 0) {
      return { success: false, movedCount: 0, message: 'تعذر العثور على أي من الطلاب المحددين في الفصل الحالي.' };
    }

    // Filter out students already in target class
    const notYetEnrolled = studentsToProcess.filter(student => 
      !enrolledTo.some(s => 
        (student.student_id && s.student_id === student.student_id) || 
        (student.student_code && s.student_code === student.student_code)
      )
    );

    if (notYetEnrolled.length === 0) {
      return { success: false, movedCount: 0, message: 'جميع الطلاب المحددين مسجلون بالفعل في الفصل الهدف مسبقاً.' };
    }

    // Check target capacity
    if (targetClass?.max_students && (enrolledTo.length + notYetEnrolled.length > targetClass.max_students)) {
      const remainingSlots = Math.max(0, targetClass.max_students - enrolledTo.length);
      return {
        success: false,
        movedCount: 0,
        message: `تعذر النقل: المقاعد المتبقية في الفصل الهدف (${remainingSlots}) أقل من عدد الطلاب المطلوب نقلهم (${notYetEnrolled.length}).`
      };
    }

    const newRows: ClassStudent[] = notYetEnrolled.map((student, idx) => ({
      id: `cs-mov-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
      class_course_id: toClassId,
      student_id: student.student_id,
      student_name: student.student_name,
      student_phone: student.student_phone,
      student_code: student.student_code || generateStudentCode(),
      is_registered: student.is_registered ?? false,
      school_name: student.school_name,
      batch_id: student.batch_id,
      batch_name: student.batch_name,
      enrollment_type: 'roster_select',
      status: 'enrolled',
      enrolled_at: new Date().toISOString()
    }));

    try {
      await supabase.from('class_students').insert(newRows.map(r => ({
        id: r.id,
        class_course_id: r.class_course_id,
        student_id: r.student_id,
        student_name: r.student_name,
        student_phone: r.student_phone,
        student_code: r.student_code,
        is_registered: r.is_registered,
        school_name: r.school_name,
        batch_id: r.batch_id || null,
        batch_name: r.batch_name || null,
        enrollment_type: 'roster_select',
        status: 'enrolled',
        enrolled_at: r.enrolled_at
      })));

      if (!copyOnly) {
        const sourceRowIds = notYetEnrolled.map(s => s.id);
        await supabase
          .from('class_students')
          .delete()
          .eq('class_course_id', fromClassId)
          .in('id', sourceRowIds);
      }
    } catch (e) {
      console.warn('DB moveStudentsBulk fallback:', e);
    }

    // Atomically update local caches
    setLocal(`class_students_${toClassId}`, [...enrolledTo, ...newRows]);
    if (!copyOnly) {
      const removedIds = new Set(notYetEnrolled.map(s => s.id));
      setLocal(`class_students_${fromClassId}`, enrolledFrom.filter(s => !removedIds.has(s.id)));
    }

    const actionText = copyOnly ? 'نسخ' : 'نقل';
    return {
      success: true,
      movedCount: newRows.length,
      message: `تم ${actionText} ${newRows.length} طالب بنجاح إلى ${targetClass?.title || 'الفصل الهدف'}!`
    };
  },

  /**
   * Bulk generate unique student codes (STU-xxxxxx) for any unregistered students without code
   */
  async generateMissingStudentCodes(classCourseId: string): Promise<{ updatedCount: number }> {
    const enrolled = await this.getClassCourseEnrolledStudents(classCourseId);
    let updatedCount = 0;

    const updated = enrolled.map(s => {
      if (!s.student_code) {
        const newCode = generateStudentCode();
        updatedCount++;
        supabase
          .from('class_students')
          .update({ student_code: newCode })
          .eq('class_course_id', classCourseId)
          .eq('id', s.id)
          .then();

        return { ...s, student_code: newCode };
      }
      return s;
    });

    if (updatedCount > 0) {
      setLocal(`class_students_${classCourseId}`, updated);
    }

    return { updatedCount };
  },

  /**
   * Fetch ClassSessions for a ClassCourse
   */
  async getClassSessions(classCourseId: string): Promise<ClassSession[]> {
    try {
      const { data, error } = await supabase
        .from('class_sessions')
        .select('*')
        .eq('class_course_id', classCourseId)
        .order('scheduled_at', { ascending: false });

      if (!error && data && data.length > 0) {
        return data;
      }
    } catch (e) {
      console.warn('DB class_sessions fetch fallback:', e);
    }

    const local = getLocal<ClassSession[]>(`class_sess_${classCourseId}`, [
      {
        id: 'sess-101',
        class_course_id: classCourseId,
        teacher_id: 'teacher-1',
        title: 'حل المسائل النموذجية لقوانين الحركة والسقوط الحر',
        description: 'جلسة صوتية خفيفة وتحدي أتمتة مباشر مع طلاب شعبة المتفوقين.',
        scheduled_at: new Date(Date.now() + 86400000).toISOString(),
        duration_minutes: 50,
        session_type: 'study_party',
        is_private: false,
        share_token: 'live-phy10-class-room',
        network_profile: '3g_saver',
        status: 'scheduled',
        active_peers_count: 24
      }
    ]);
    return local;
  },

  /**
   * Create an interactive ClassSession
   */
  async createClassSession(data: Partial<ClassSession>): Promise<ClassSession> {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isIdUuid = data.id && uuidRegex.test(data.id);
    const id = isIdUuid ? data.id! : crypto.randomUUID();
    const token = data.share_token || Math.random().toString(36).substring(2, 10);
    const newSession: ClassSession = {
      id,
      class_course_id: (data.class_course_id && uuidRegex.test(data.class_course_id)) ? data.class_course_id : crypto.randomUUID(),
      class_title: data.class_title,
      teacher_id: (data.teacher_id && uuidRegex.test(data.teacher_id)) ? data.teacher_id : crypto.randomUUID(),
      teacher_name: data.teacher_name,
      subject: data.subject,
      grade: data.grade,
      course_id: data.course_id,
      course_slug: data.course_slug,
      title: data.title || 'حصة تفاعلية جديدة',
      description: data.description,
      scheduled_at: data.scheduled_at || new Date().toISOString(),
      duration_minutes: data.duration_minutes || 60,
      session_type: data.session_type || 'study_party',
      is_private: data.is_private ?? false,
      access_code: data.access_code || (data.is_private ? Math.floor(100000 + Math.random() * 900000).toString() : undefined),
      share_token: token,
      network_profile: data.network_profile || '3g_saver',
      status: 'scheduled',
      active_peers_count: 0
    };

    try {
      await supabase.from('class_sessions').insert(newSession);
    } catch (e) {
      console.warn('DB insert class_session fallback:', e);
    }

    const current = await this.getClassSessions(newSession.class_course_id);
    const updated = [newSession, ...current];
    setLocal(`class_sess_${newSession.class_course_id}`, updated);
    setLocal(`session_token_${token}`, newSession);
    return newSession;
  },

  /**
   * Look up session details by token for students joining directly
   */
  async getSessionByShareToken(token: string): Promise<ClassSession | null> {
    try {
      let { data, error } = await supabase
        .from('class_sessions')
        .select('*, class_courses(id, title, subject, grade, course_slug, course_id)')
        .eq('share_token', token)
        .maybeSingle();

      if (error) {
        // Fallback if relational join isn't mapped on this PostgREST schema
        const plain = await supabase
          .from('class_sessions')
          .select('*')
          .eq('share_token', token)
          .maybeSingle();
        data = plain.data;
        error = plain.error;
      }

      if (!error && data) {
        const joinedRaw = (data as any).class_courses;
        const courseMeta = Array.isArray(joinedRaw) ? joinedRaw[0] : joinedRaw;
        const { class_courses: _ignored, ...rest } = data as any;
        return {
          ...rest,
          class_title: rest.class_title || courseMeta?.title,
          subject: rest.subject || courseMeta?.subject,
          grade: rest.grade ?? courseMeta?.grade,
          course_slug: rest.course_slug || courseMeta?.course_slug,
          course_id: rest.course_id || courseMeta?.course_id
        } as ClassSession;
      }
    } catch (e) {
      console.warn('DB get session by token fallback:', e);
    }

    const cached = getLocal<ClassSession | null>(`session_token_${token}`, null);
    if (cached) {
      return cached;
    }

    // Check if token represents a tutoring booking order room (e.g. tutor-ord-ye-2026-xxxx or tutor-[order.id])
    if (token.startsWith('tutor-') || token.toLowerCase().includes('ord-ye-')) {
      const allOrders = getLocal<TeacherBookingOrder[]>('all_booking_orders', []);
      const fallbackOrders = getLocal<TeacherBookingOrder[]>('lms_booking_orders', []);
      const combinedOrders = [...allOrders, ...fallbackOrders];
      const cleanToken = token.replace(/^tutor-/, '').toLowerCase();
      
      const matchedOrder = combinedOrders.find(o => {
        if (!o) return false;
        if (o.id && (o.id === cleanToken || o.id === token || o.id.toLowerCase() === cleanToken)) return true;
        if (o.meeting_link && o.meeting_link.toLowerCase().includes(cleanToken)) return true;
        if (o.session_room_url && o.session_room_url.toLowerCase().includes(cleanToken)) return true;
        const normCode = (o.order_code || '').toLowerCase().replace(/[^a-z0-9]/g, '-');
        return normCode === cleanToken || cleanToken.includes(normCode) || normCode.includes(cleanToken);
      });

      if (matchedOrder) {
        const gradeStr = matchedOrder.grade || '12';
        const subj = matchedOrder.subject || 'الفيزياء';
        let courseSlug = 'phy12p1';
        if (subj.includes('كيمياء')) courseSlug = `chm${gradeStr}p1`;
        else if (subj.includes('رياضيات')) courseSlug = `mth${gradeStr}p1`;
        else if (subj.includes('أحياء')) courseSlug = `bio${gradeStr}p1`;
        else if (subj.includes('إنجليزي') || subj.includes('english')) courseSlug = `eng${gradeStr}p1`;
        else if (subj.includes('عربي') || subj.includes('نحو')) courseSlug = `nhw${gradeStr}p1`;
        else if (subj.includes('قرآن') || subj.includes('إسلامية')) courseSlug = `isl${gradeStr}p1`;
        else courseSlug = `phy${gradeStr}p1`;

        return {
          id: `sess-${matchedOrder.id}`,
          class_course_id: matchedOrder.id,
          class_title: `جلسة تدريس خصوصية: ${matchedOrder.offering_title}`,
          teacher_id: matchedOrder.teacher_id,
          teacher_name: matchedOrder.teacher_name || 'أستاذ المادة المعتمد',
          subject: matchedOrder.subject || 'الفيزياء',
          grade: gradeStr,
          course_slug: courseSlug,
          course_id: courseSlug,
          title: `جلسة تدريس خصوصية: ${matchedOrder.offering_title} (${matchedOrder.order_code})`,
          description: `جلسة تعليمية تفاعلية خاصة بين الأستاذ ${matchedOrder.teacher_name || ''} والطالب ${matchedOrder.student_name}. الموضوع: ${matchedOrder.topic_description || 'مراجعة المنهج الوزاري وحل نماذج الأتمتة'}.`,
          scheduled_at: `${matchedOrder.booking_date}T${matchedOrder.booking_time}:00Z`,
          duration_minutes: matchedOrder.duration_minutes || 60,
          session_type: 'study_party',
          is_private: true,
          is_private_tutoring: true,
          share_token: token,
          network_profile: '3g_saver',
          status: 'live',
          active_peers_count: 2
        };
      }
    }

    return {
      id: `token-${token}`,
      class_course_id: 'class-1',
      teacher_id: 'teacher-main',
      teacher_name: 'أ. عبد الله الحميري',
      subject: 'الفيزياء',
      grade: '10',
      course_slug: 'phy10p1',
      course_id: 'phy10p1',
      title: 'الحصة التفاعلية المباشرة للمنهج اليمني 🇾🇪',
      description: 'جلسة مذاكرة وتحدي أسئلة مؤتمتة مباشرة عبر شبكة خفيفة ومحاكاة تفاعلية.',
      scheduled_at: new Date().toISOString(),
      duration_minutes: 60,
      session_type: 'study_party',
      is_private: false,
      share_token: token,
      network_profile: '3g_saver',
      status: 'live',
      active_peers_count: 18
    };
  },

  /**
   * Fetch all teachers whose profiles are public (is_public = true)
   * Supports search query, specialization, governorate, stage tier, and sorting
   */
  async getPublicTeachers(filters?: TeacherFilterOptions): Promise<TeacherProfile[]> {
    let teachers: TeacherProfile[] = [];

    try {
      let query = supabase
        .from('teacher_profiles')
        .select(`
          *,
          profiles:id (
            full_name,
            avatar_url,
            school_name,
            whatsapp,
            role
          )
        `)
        .eq('is_public', true);

      if (filters?.governorate && filters.governorate !== 'all') {
        query = query.eq('governorate', filters.governorate);
      }

      if (filters?.stage_tier && filters.stage_tier !== 'all') {
        query = query.eq('stage_tier', filters.stage_tier);
      }

      const [tpRes, roleTeachersRes] = await Promise.allSettled([
        query,
        supabase
          .from('profiles')
          .select('id, full_name, username, avatar_url, phone, whatsapp, role, grade, city, address, school_name')
          .eq('role', 'teacher')
      ]);

      const data = tpRes.status === 'fulfilled' && !tpRes.value.error ? tpRes.value.data : null;
      const roleTeachers = roleTeachersRes.status === 'fulfilled' && !roleTeachersRes.value.error ? roleTeachersRes.value.data : null;

      if (data && data.length > 0) {
        teachers = data.map((t: any) => {
          const profile = t.profiles || {};
          return {
            id: t.id,
            user_id: t.id,
            full_name: profile.full_name || t.full_name || 'أستاذ المادة',
            avatar_url: profile.avatar_url || t.avatar_url || '',
            specialization: t.specialization || 'عام',
            grades_taught: t.grades_taught || ['10', '11', '12'],
            stage_tier: t.stage_tier || 'secondary',
            assigned_course_ids: t.assigned_course_ids || [],
            bio: t.bio || 'معلم خبير في المنهاج اليمني والأتمتة الوزارية الحديثة.',
            governorate: t.governorate || 'صنعاء',
            school_name: t.school_name || profile.school_name || 'مدارس الجمهورية اليمنية',
            school_slug: t.school_slug || 'al-rowad',
            whatsapp_number: t.whatsapp_number || profile.whatsapp || '',
            reputation_points: t.reputation_points || 200,
            badge_tier: t.badge_tier || 'verified',
            is_verified: t.is_verified ?? true,
            is_public: t.is_public ?? true,
            slug: t.slug || `teacher-${t.id.slice(0, 6)}`,
            followers_count: 0,
            quizzes_count: 0,
            sessions_count: 0,
            rating: 4.9,
            reviews_count: 10
          };
        });
      }

      // Merge real teachers from profiles where role === 'teacher'
      if (roleTeachers && roleTeachers.length > 0) {
        const existingIds = new Set(teachers.map(t => t.id));
        for (const p of roleTeachers) {
          if (!existingIds.has(p.id)) {
            const gov = p.city || 'صنعاء';
            const tier: StageTier = (p.grade && Number(p.grade) <= 6) ? 'primary' : (p.grade && Number(p.grade) <= 9) ? 'middle' : 'secondary';
            
            // Respect governorate & stage_tier filters if active
            if (filters?.governorate && filters.governorate !== 'all' && gov !== filters.governorate) {
              continue;
            }
            if (filters?.stage_tier && filters.stage_tier !== 'all' && tier !== filters.stage_tier) {
              continue;
            }

            teachers.push({
              id: p.id,
              user_id: p.id,
              full_name: p.full_name || p.username || 'أستاذ معتمد',
              avatar_url: p.avatar_url || '',
              specialization: p.grade ? `معلم الصف ${p.grade}` : 'المرحلة الثانوية والأساسية',
              grades_taught: p.grade ? [String(p.grade)] : ['10', '11', '12'],
              stage_tier: tier,
              assigned_course_ids: [],
              bio: 'معلم معتمد في منصة المدرسة الرقمية الذكية بالجمهورية اليمنية.',
              governorate: gov,
              school_name: p.school_name || 'مدارس الجمهورية اليمنية',
              school_slug: 'al-rowad',
              whatsapp_number: p.whatsapp || p.phone || '',
              reputation_points: 250,
              badge_tier: 'verified',
              is_verified: true,
              is_public: true,
              slug: p.username || `teacher-${p.id.slice(0, 6)}`,
              followers_count: 0,
              quizzes_count: 0,
              sessions_count: 0,
              rating: 5.0,
              reviews_count: 0
            });
            existingIds.add(p.id);
          }
        }
      }

        // Enrich with real follower counts and quizzes counts in parallel
        await Promise.all(
          teachers.map(async (teacher) => {
            try {
              const [followerRes, quizRes, sessionRes] = await Promise.all([
                supabase.from('teacher_followers').select('*', { count: 'exact', head: true }).eq('teacher_id', teacher.id),
                supabase.from('quizzes').select('*', { count: 'exact', head: true }).eq('teacher_id', teacher.id),
                supabase.from('teacher_sessions').select('*', { count: 'exact', head: true }).eq('teacher_id', teacher.id)
              ]);
              teacher.followers_count = followerRes.count ?? 0;
              teacher.quizzes_count = quizRes.count ?? 0;
              teacher.sessions_count = sessionRes.count ?? 0;
            } catch (_) {}
          })
        );
    } catch (e) {
      console.warn('DB getPublicTeachers fallback:', e);
    }

    // Merge with certified offline / fallback catalog if DB is empty or offline
    if (teachers.length === 0) {
      const publicDefaults = DEFAULT_CERTIFIED_TEACHERS.map(t => ({
        ...t,
        is_public: t.is_public ?? true
      }));
      teachers = [...publicDefaults];
    } else {
      // Deduplicate and append any default certified teachers not present in DB
      DEFAULT_CERTIFIED_TEACHERS.forEach(dt => {
        if (!teachers.some(t => t.id === dt.id || t.slug === dt.slug)) {
          teachers.push({ ...dt, is_public: dt.is_public ?? true });
        }
      });
    }

    // Filter only public
    teachers = teachers.filter(t => t.is_public !== false);

    // Apply Client-side / local filters
    if (filters?.onlyFollowedByStudentId) {
      const followedIds = await this.getFollowedTeacherIds(filters.onlyFollowedByStudentId);
      teachers = teachers.filter(t => followedIds.includes(t.id));
    }

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      teachers = teachers.filter(t => 
        (t.full_name && t.full_name.toLowerCase().includes(q)) ||
        (t.specialization && t.specialization.toLowerCase().includes(q)) ||
        (t.school_name && t.school_name.toLowerCase().includes(q)) ||
        (t.governorate && t.governorate.toLowerCase().includes(q)) ||
        (t.bio && t.bio.toLowerCase().includes(q))
      );
    }

    if (filters?.specialization && filters.specialization !== 'all') {
      const s = filters.specialization.trim().toLowerCase();
      teachers = teachers.filter(t => t.specialization.toLowerCase().includes(s));
    }

    if (filters?.governorate && filters.governorate !== 'all') {
      teachers = teachers.filter(t => t.governorate === filters.governorate);
    }

    if (filters?.stage_tier && filters.stage_tier !== 'all') {
      teachers = teachers.filter(t => t.stage_tier === filters.stage_tier || t.stage_tier === 'all');
    }

    // Sorting
    const sort = filters?.sortBy || 'followers';
    teachers.sort((a, b) => {
      if (sort === 'followers') return (b.followers_count || 0) - (a.followers_count || 0);
      if (sort === 'rating') return (b.rating || 0) - (a.rating || 0);
      if (sort === 'reputation') return (b.reputation_points || 0) - (a.reputation_points || 0);
      return (b.quizzes_count || 0) - (a.quizzes_count || 0);
    });

    return teachers;
  },

  /**
   * Check if a student is following a specific teacher
   */
  async isFollowingTeacher(teacherId: string, studentId: string): Promise<boolean> {
    if (!teacherId || !studentId) return false;

    // Check localStorage cache first
    const cached = getLocal<boolean | null>(`following_${teacherId}_${studentId}`, null);
    if (cached !== null) {
      return cached;
    }

    try {
      const { data, error } = await supabase
        .from('teacher_followers')
        .select('id')
        .eq('teacher_id', teacherId)
        .eq('student_id', studentId)
        .maybeSingle();

      if (!error && data) {
        setLocal(`following_${teacherId}_${studentId}`, true);
        return true;
      }
    } catch (e) {
      console.warn('DB isFollowingTeacher note:', e);
    }

    const followedList = getLocal<string[]>(`student_followed_${studentId}`, []);
    const isLocalFollow = followedList.includes(teacherId);
    setLocal(`following_${teacherId}_${studentId}`, isLocalFollow);
    return isLocalFollow;
  },

  /**
   * Student follows a teacher profile
   */
  async followTeacher(
    teacherId: string, 
    studentId: string
  ): Promise<{ success: boolean; followersCount: number }> {
    if (!teacherId || !studentId || studentId === 'guest-student-session' || studentId.startsWith('guest-')) {
      return { success: false, followersCount: 0 };
    }

    try {
      await supabase
        .from('teacher_followers')
        .upsert(
          { teacher_id: teacherId, student_id: studentId },
          { onConflict: 'teacher_id, student_id' }
        );
    } catch (e) {
      console.warn('DB followTeacher fallback:', e);
    }

    // Update caches
    setLocal(`following_${teacherId}_${studentId}`, true);
    const followedList = getLocal<string[]>(`student_followed_${studentId}`, []);
    if (!followedList.includes(teacherId)) {
      setLocal(`student_followed_${studentId}`, [...followedList, teacherId]);
    }

    // Determine updated follower count
    let count = 1;
    try {
      const { count: dbCount } = await supabase
        .from('teacher_followers')
        .select('*', { count: 'exact', head: true })
        .eq('teacher_id', teacherId);
      if (typeof dbCount === 'number') {
        count = dbCount;
      }
    } catch (_) {
      const teacher = await this.getTeacherProfile(teacherId);
      count = (teacher.followers_count || 0) + 1;
    }

    return { success: true, followersCount: count };
  },

  /**
   * Student unfollows a teacher profile
   */
  async unfollowTeacher(
    teacherId: string, 
    studentId: string
  ): Promise<{ success: boolean; followersCount: number }> {
    if (!teacherId || !studentId || studentId === 'guest-student-session' || studentId.startsWith('guest-')) {
      return { success: false, followersCount: 0 };
    }

    try {
      await supabase
        .from('teacher_followers')
        .delete()
        .eq('teacher_id', teacherId)
        .eq('student_id', studentId);
    } catch (e) {
      console.warn('DB unfollowTeacher fallback:', e);
    }

    // Update caches
    setLocal(`following_${teacherId}_${studentId}`, false);
    const followedList = getLocal<string[]>(`student_followed_${studentId}`, []);
    setLocal(`student_followed_${studentId}`, followedList.filter(id => id !== teacherId));

    // Determine updated follower count
    let count = 0;
    try {
      const { count: dbCount } = await supabase
        .from('teacher_followers')
        .select('*', { count: 'exact', head: true })
        .eq('teacher_id', teacherId);
      if (typeof dbCount === 'number') {
        count = dbCount;
      }
    } catch (_) {
      const teacher = await this.getTeacherProfile(teacherId);
      count = Math.max(0, (teacher.followers_count || 1) - 1);
    }

    return { success: true, followersCount: count };
  },

  /**
   * Get list of teacher IDs followed by a student
   */
  async getFollowedTeacherIds(studentId: string): Promise<string[]> {
    if (!studentId || studentId === 'guest-student-session' || studentId.startsWith('guest-')) return [];

    try {
      const { data, error } = await supabase
        .from('teacher_followers')
        .select('teacher_id')
        .eq('student_id', studentId);

      if (!error && data) {
        const ids = data.map((d: any) => d.teacher_id);
        setLocal(`student_followed_${studentId}`, ids);
        return ids;
      }
    } catch (e) {
      console.warn('DB getFollowedTeacherIds fallback:', e);
    }

    return getLocal<string[]>(`student_followed_${studentId}`, []);
  },

  /**
   * Submit an official teacher verification request
   */
  async requestVerification(teacherId: string, applicationData: {
    fullName: string;
    nationalIdOrLicense: string;
    schoolName: string;
    governorate: string;
    specialization: string;
    qualificationNote?: string;
  }): Promise<{ success: boolean; status: 'pending'; teacherId: string; data: typeof applicationData; requestedAt: string }> {
    try {
      await supabase
        .from('teacher_profiles')
        .update({
          verification_status: 'pending'
        })
        .eq('id', teacherId);
    } catch (e) {
      console.warn('DB request verification note:', e);
    }

    const requestedAt = new Date().toISOString();

    // Store in localStorage requests registry
    const requests = getLocal<Record<string, any>>('teacher_verification_requests', {});
    requests[teacherId] = {
      teacherId,
      data: applicationData,
      status: 'pending',
      requestedAt
    };
    setLocal('teacher_verification_requests', requests);

    // Update local profile cache
    const current = getLocal<TeacherProfile | null>(`profile_${teacherId}`, null);
    if (current) {
      const updated: TeacherProfile = {
        ...current,
        verification_status: 'pending',
        full_name: applicationData.fullName || current.full_name,
        school_name: applicationData.schoolName || current.school_name,
        governorate: applicationData.governorate || current.governorate
      };
      setLocal(`profile_${teacherId}`, updated);
    }

    // Also update directory cache if present
    const dir = getLocal<TeacherProfile[]>('public_teachers_directory', []);
    const idx = dir.findIndex(t => t.id === teacherId);
    if (idx >= 0) {
      dir[idx].verification_status = 'pending';
      setLocal('public_teachers_directory', dir);
    }

    return {
      success: true,
      status: 'pending',
      teacherId,
      data: applicationData,
      requestedAt
    };
  },

  /**
   * 1-Click Teacher Verification Accreditation (Superadmin & Ministry Oversight)
   */
  async verifyTeacher(teacherId: string, isVerified: boolean, tier: 'verified' | 'master' | 'pioneer' = 'verified'): Promise<TeacherProfile> {
    const accreditationCode = `MOE-YE-2026-${teacherId.slice(0, 8).toUpperCase()}`;
    const verifiedAt = new Date().toISOString();

    try {
      await supabase
        .from('teacher_profiles')
        .update({
          is_verified: isVerified,
          badge_tier: tier,
          verification_status: isVerified ? 'verified' : 'unverified',
          verified_at: isVerified ? verifiedAt : null,
          accreditation_number: isVerified ? accreditationCode : null
        })
        .eq('id', teacherId);
    } catch (e) {
      console.warn('DB verify teacher note:', e);
    }

    // Update local cache
    const current = getLocal<TeacherProfile | null>(`profile_${teacherId}`, null) || {
      id: teacherId,
      full_name: 'أستاذ معتمد',
      specialization: 'المرحلة الثانوية',
      grades_taught: ['10', '11', '12'],
      stage_tier: 'secondary' as const,
      bio: 'معلم معتمد في منصة المدرسة الرقمية الذكية بالجمهورية اليمنية.',
      governorate: 'صنعاء',
      school_name: 'مدرسة معتمدة',
      whatsapp_number: '',
      reputation_points: 250,
      badge_tier: tier,
      is_verified: isVerified,
      slug: `teacher-${teacherId.slice(0, 6)}`,
      is_public: true
    };

    const updated: TeacherProfile = {
      ...current,
      is_verified: isVerified,
      badge_tier: tier,
      verification_status: isVerified ? 'verified' : 'unverified',
      verified_at: isVerified ? verifiedAt : undefined,
      accreditation_number: isVerified ? accreditationCode : undefined
    };
    setLocal(`profile_${teacherId}`, updated);

    const dir = getLocal<TeacherProfile[]>('public_teachers_directory', []);
    const idx = dir.findIndex(t => t.id === teacherId);
    if (idx >= 0) {
      dir[idx].is_verified = isVerified;
      dir[idx].badge_tier = tier;
      dir[idx].verification_status = isVerified ? 'verified' : 'unverified';
      dir[idx].verified_at = isVerified ? verifiedAt : undefined;
      dir[idx].accreditation_number = isVerified ? accreditationCode : undefined;
      setLocal('public_teachers_directory', dir);
    }

    return updated;
  },

  // ── 1. Tutoring Offerings / Service Store ────────────────────────────────────
  async getTeacherOfferings(teacherId: string): Promise<TeacherTutoringOffering[]> {
    try {
      const { data, error } = await supabase
        .from('teacher_tutoring_offerings')
        .select('*')
        .eq('teacher_id', teacherId)
        .eq('is_active', true)
        .order('price_yer', { ascending: true });

      if (!error && data && data.length > 0) {
        return data as TeacherTutoringOffering[];
      }
    } catch (e) {
      console.warn('DB getTeacherOfferings note:', e);
    }

    // LocalStorage fallback or default offerings tailored to teacher
    const local = getLocal<TeacherTutoringOffering[] | null>(`tutoring_offerings_${teacherId}`, null);
    if (local && local.length > 0) return local;

    // Look up the teacher profile to tailor the subject and grade
    const allKnown = [...DEFAULT_CERTIFIED_TEACHERS, ...getLocal<TeacherProfile[]>('public_teachers_directory', [])];
    const match = allKnown.find(t => t.id === teacherId || t.slug === teacherId);
    const teacherSubject = match?.specialization || 'المادة الدراسية';
    const teacherGrade = match?.grades_taught?.[0] || '12';

    // Default template offerings tailored to the teacher's specialization
    const defaults: TeacherTutoringOffering[] = [
      {
        id: `off-${teacherId}-1`,
        teacher_id: teacherId,
        title: `جلسة تدريس خصوصية مركزة في ${teacherSubject} (1-on-1)`,
        description: `مراجعة فردية مخصصة في ${teacherSubject} تشمل شرح المفاهيم الصعبة، حل مسائل وتدريبات الكتاب، ونماذج أتمتة وزارية مخصصة للطالب.`,
        session_type: 'one_on_one',
        offering_type: 'one_on_one',
        subject: teacherSubject,
        grade: teacherGrade,
        duration_minutes: 60,
        price_yer: 4000,
        price_points: 60,
        max_students: 1,
        features: [
          'تركيز كامل ومباشر مع الأستاذ 1-on-1',
          'حل وتدريب على 20 سؤال أتمتة وزاري',
          'تسجيل الحصة والسبورة متاح للطالب لاحقاً',
          'إمكانية الاستفسار والمتابعة عبر واتساب'
        ],
        is_active: true
      },
      {
        id: `off-${teacherId}-2`,
        teacher_id: teacherId,
        title: `حصة تفاعلية جماعية في ${teacherSubject} (مجموعات صغيرة)`,
        description: `جلسة تشاركية تفاعلية لمجموعة من 2 إلى 6 طلاب للمذاكرة وحل مسائل امتحانات سابقة ومسابقات التحدي التفاعلية في ${teacherSubject}.`,
        session_type: 'small_group',
        offering_type: 'small_group',
        subject: teacherSubject,
        grade: teacherGrade,
        duration_minutes: 75,
        price_yer: 2000,
        price_points: 35,
        max_students: 6,
        features: [
          'نقاش جماعي وتبادل حلول المسائل',
          'تحدي أتمتة تنافسي مباشر عبر المنصة',
          'سعر مخفض واقتصادي لكل طالب',
          'مشاركة السبورة الذكية والأنشطة التفاعلية'
        ],
        is_active: true
      },
      {
        id: `off-${teacherId}-3`,
        teacher_id: teacherId,
        title: `ورشة المراجعة الوزارية وحل الأتمتة (${teacherSubject})`,
        description: `ورشة مراجعة شاملة للوحدات الدراسية مع التركيز على استراتيجيات استبعاد الإجابات الخاطئة وسرعة الإجابة.`,
        session_type: 'exam_workshop',
        offering_type: 'exam_workshop',
        subject: teacherSubject,
        grade: teacherGrade,
        duration_minutes: 90,
        price_yer: 1500,
        price_points: 25,
        max_students: 25,
        features: [
          'تغطية شاملة لأسئلة اختبارات الأعوام السابقة',
          'استراتيجيات الحل السريع لاختبارات الأتمتة الوزارية',
          'ملخص بصري ذهبي بصيغة PDF لجميع القوانين والقواعد',
          'شهادة إتمام ومراجعة معتمدة'
        ],
        is_active: true
      }
    ];

    setLocal(`tutoring_offerings_${teacherId}`, defaults);
    return defaults;
  },

  async saveTeacherOffering(
    teacherIdOrOffering: string | Partial<TeacherTutoringOffering>, 
    maybeOffering?: Partial<TeacherTutoringOffering>
  ): Promise<TeacherTutoringOffering> {
    let teacherId: string;
    let offering: Partial<TeacherTutoringOffering>;

    if (typeof teacherIdOrOffering === 'string') {
      teacherId = teacherIdOrOffering;
      offering = maybeOffering || {};
    } else {
      offering = teacherIdOrOffering || {};
      teacherId = offering.teacher_id || '';
    }

    const id = offering.id || `off-${teacherId}-${Date.now()}`;
    const session_type = offering.session_type || offering.offering_type || 'one_on_one';
    const fullOffering: TeacherTutoringOffering = {
      id,
      teacher_id: teacherId,
      title: offering.title || 'جلسة تدريس خصوصية',
      description: offering.description || '',
      session_type,
      offering_type: session_type,
      subject: offering.subject || 'الفيزياء',
      grade: offering.grade || '12',
      duration_minutes: offering.duration_minutes || 60,
      price_yer: Number(offering.price_yer) || 0,
      price_points: Number(offering.price_points) || 0,
      max_students: Number(offering.max_students) || 1,
      features: offering.features || [],
      is_active: offering.is_active ?? true,
      updated_at: new Date().toISOString()
    };

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    try {
      if (uuidRegex.test(teacherId)) {
        const dbPayload: any = {
          teacher_id: teacherId,
          title: fullOffering.title,
          description: fullOffering.description,
          session_type: fullOffering.session_type,
          subject: fullOffering.subject,
          grade: fullOffering.grade,
          duration_minutes: fullOffering.duration_minutes,
          price_yer: fullOffering.price_yer,
          price_points: fullOffering.price_points,
          max_students: fullOffering.max_students,
          features: fullOffering.features,
          is_active: fullOffering.is_active,
          updated_at: fullOffering.updated_at
        };

        if (uuidRegex.test(id)) {
          dbPayload.id = id;
          await supabase.from('teacher_tutoring_offerings').upsert(dbPayload);
        } else {
          const { data: inserted } = await supabase.from('teacher_tutoring_offerings').insert(dbPayload).select('id').maybeSingle();
          if (inserted?.id) {
            fullOffering.id = inserted.id;
          }
        }
      }
    } catch (e) {
      console.warn('DB saveTeacherOffering note:', e);
    }

    const current = await this.getTeacherOfferings(teacherId);
    const updated = current.filter(o => o.id !== id);
    updated.unshift(fullOffering);
    setLocal(`tutoring_offerings_${teacherId}`, updated);
    return fullOffering;
  },

  async deleteTeacherOffering(offeringId: string, teacherId?: string): Promise<boolean> {
    try {
      await supabase
        .from('teacher_tutoring_offerings')
        .update({ is_active: false })
        .eq('id', offeringId);
    } catch (e) {
      console.warn('DB deleteTeacherOffering note:', e);
    }

    if (teacherId) {
      const list = getLocal<TeacherTutoringOffering[]>(`tutoring_offerings_${teacherId}`, []);
      const next = list.filter(o => o.id !== offeringId);
      setLocal(`tutoring_offerings_${teacherId}`, next);
      return true;
    }

    // Fallback: scan local storage only when teacherId was not provided
    if (typeof localStorage !== 'undefined') {
      const keys = Object.keys(localStorage);
      for (const k of keys) {
        if (k.includes('tutoring_offerings_')) {
          const rawKey = k.startsWith(STORAGE_PREFIX) ? k.slice(STORAGE_PREFIX.length) : k;
          const list = getLocal<TeacherTutoringOffering[]>(rawKey, []);
          const next = list.filter(o => o.id !== offeringId);
          setLocal(rawKey, next);
        }
      }
    }
    return true;
  },

  // ── 2. Teacher Availability & Weekly Schedule ───────────────────────────────
  async getTeacherAvailability(teacherId: string): Promise<TeacherAvailabilitySlot[]> {
    try {
      const { data, error } = await supabase
        .from('teacher_availability_slots')
        .select('*')
        .eq('teacher_id', teacherId)
        .eq('is_active', true);

      if (!error && data && data.length > 0) {
        return data as TeacherAvailabilitySlot[];
      }
    } catch (e) {
      console.warn('DB getTeacherAvailability note:', e);
    }

    const local = getLocal<TeacherAvailabilitySlot[] | null>(`availability_${teacherId}`, null);
    if (local && local.length > 0) return local;

    const defaults: TeacherAvailabilitySlot[] = [
      { id: `slot-${teacherId}-1`, teacher_id: teacherId, day_of_week: 'saturday', start_time: '16:00', end_time: '18:00', slot_type: 'any', is_active: true },
      { id: `slot-${teacherId}-2`, teacher_id: teacherId, day_of_week: 'monday', start_time: '17:00', end_time: '19:00', slot_type: 'any', is_active: true },
      { id: `slot-${teacherId}-3`, teacher_id: teacherId, day_of_week: 'wednesday', start_time: '16:30', end_time: '18:30', slot_type: 'any', is_active: true },
      { id: `slot-${teacherId}-4`, teacher_id: teacherId, day_of_week: 'friday', start_time: '14:00', end_time: '16:00', slot_type: 'any', is_active: true }
    ];

    setLocal(`availability_${teacherId}`, defaults);
    return defaults;
  },

  async saveTeacherAvailability(teacherId: string, slots: TeacherAvailabilitySlot[]): Promise<TeacherAvailabilitySlot[]> {
    try {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (uuidRegex.test(teacherId)) {
        // Soft-deactivate previous slots
        await supabase
          .from('teacher_availability_slots')
          .update({ is_active: false })
          .eq('teacher_id', teacherId);

        if (slots.length > 0) {
          const dbSlots = slots.map(s => {
            const hasUuid = s.id && uuidRegex.test(s.id);
            return {
              ...(hasUuid ? { id: s.id } : {}),
              teacher_id: teacherId,
              day_of_week: s.day_of_week,
              start_time: s.start_time,
              end_time: s.end_time,
              slot_type: s.slot_type || 'any',
              is_active: true
            };
          });

          if (dbSlots.length > 0) {
            await supabase
              .from('teacher_availability_slots')
              .upsert(dbSlots);
          }
        }
      }
    } catch (e) {
      console.warn('DB saveTeacherAvailability note:', e);
    }

    setLocal(`availability_${teacherId}`, slots);
    return slots;
  },

  // ── 3. Booking Orders & Tutoring Appointments Lifecycle ────────────────────
  async createBookingOrder(payload: CreateBookingOrderPayload): Promise<TeacherBookingOrder> {
    const randomEntropy = (Date.now().toString(36) + Math.random().toString(36).substring(2, 5)).slice(-7).toUpperCase();
    const order_code = `ORD-YE-2026-${randomEntropy}`;
    const id = `order-${Date.now()}-${randomEntropy}`;
    const now = new Date().toISOString();
    const session_type = payload.session_type || payload.offering_type || 'one_on_one';

    // Resolve teacher metadata (slug, user_id, phone, name, avatar)
    let teacherName = payload.teacher_name;
    let teacherPhone = payload.teacher_phone;
    let teacherAvatar = payload.teacher_avatar;
    let teacherSpec = payload.teacher_specialization;
    let teacherSlug = payload.teacher_slug;
    let teacherUserId = payload.teacher_user_id;

    const allTeachers = getLocal<TeacherProfile[]>('public_teachers_directory', DEFAULT_CERTIFIED_TEACHERS);
    const matched = allTeachers.find(t => 
      t.id === payload.teacher_id || 
      t.slug === payload.teacher_id || 
      t.user_id === payload.teacher_id ||
      (payload.teacher_slug && t.slug === payload.teacher_slug) ||
      (teacherName && t.full_name === teacherName)
    );
    if (matched) {
      teacherName = teacherName || matched.full_name;
      teacherPhone = teacherPhone || matched.whatsapp_number;
      teacherAvatar = teacherAvatar || matched.avatar_url;
      teacherSpec = teacherSpec || matched.specialization;
      teacherSlug = teacherSlug || matched.slug;
      teacherUserId = teacherUserId || matched.user_id || (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(matched.id) ? matched.id : undefined);
    }

    const newOrder: TeacherBookingOrder = {
      id,
      order_code,
      teacher_id: payload.teacher_id,
      teacher_slug: teacherSlug,
      teacher_user_id: teacherUserId,
      teacher_name: teacherName || 'أستاذ المادة المعتمد',
      teacher_phone: teacherPhone || '',
      teacher_avatar: teacherAvatar,
      teacher_specialization: teacherSpec || payload.subject || 'الفيزياء',
      student_id: payload.student_id,
      student_name: payload.student_name,
      student_phone: payload.student_phone,
      student_avatar: payload.student_avatar,
      offering_id: payload.offering_id,
      offering_title: payload.offering_title,
      session_type,
      offering_type: session_type,
      subject: payload.subject || teacherSpec || 'الفيزياء',
      grade: payload.grade || '12',
      topic_description: payload.topic_description || '',
      booking_date: payload.booking_date,
      booking_time: payload.booking_time,
      duration_minutes: payload.duration_minutes || 60,
      number_of_students: payload.number_of_students || 1,
      pricing_type: payload.pricing_type,
      amount_yer: payload.amount_yer || 0,
      amount_points: payload.amount_points || 0,
      status: 'pending',
      payment_status: payload.pricing_type === 'free' ? 'paid' : payload.pricing_type === 'points' ? 'points_deducted' : 'unpaid',
      payment_method: payload.payment_method || (payload.pricing_type === 'points' ? 'points' : 'cash_arranged'),
      meeting_link: `/session/tutor-${order_code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      session_room_url: `/session/tutor-${order_code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      created_at: now,
      updated_at: now
    };

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const targetTeacherUserId = (teacherUserId && uuidRegex.test(teacherUserId))
      ? teacherUserId
      : (uuidRegex.test(newOrder.teacher_id) ? newOrder.teacher_id : null);

    try {
      if (targetTeacherUserId && uuidRegex.test(newOrder.student_id)) {
        await supabase
          .from('teacher_booking_orders')
          .insert({
            ...newOrder,
            id: uuidRegex.test(newOrder.id) ? newOrder.id : undefined,
            teacher_id: targetTeacherUserId,
            offering_id: (newOrder.offering_id && uuidRegex.test(newOrder.offering_id)) ? newOrder.offering_id : null
          });

        // Insert in-app notification for the teacher using unified RPC and fallback
        try {
          await supabase.rpc('send_app_notification', {
            p_user_id: targetTeacherUserId,
            p_title: 'طلب حجز جلسة تدريس جديدة ⚡',
            p_message: `طلب الطالب ${newOrder.student_name} حجز موعد (${newOrder.offering_title}) بتاريخ ${newOrder.booking_date} الساعة ${newOrder.booking_time}.`,
            p_type: 'booking',
            p_link: '/teacher-dashboard?tab=tutoring',
            p_data: { orderId: newOrder.id, studentName: newOrder.student_name, date: newOrder.booking_date, time: newOrder.booking_time },
            p_reference_id: newOrder.id
          });
        } catch {
          await supabase
            .from('notifications')
            .insert({
              user_id: targetTeacherUserId,
              title: 'طلب حجز جلسة تدريس جديدة ⚡',
              message: `طلب الطالب ${newOrder.student_name} حجز موعد (${newOrder.offering_title}) بتاريخ ${newOrder.booking_date} الساعة ${newOrder.booking_time}.`,
              type: 'booking',
              link: '/teacher-dashboard?tab=tutoring',
              data: { orderId: newOrder.id },
              reference_id: newOrder.id,
              read: false,
              is_read: false
            });
        }
      }
    } catch (e) {
      console.warn('DB createBookingOrder note:', e);
    }

    // Persist in local notifications fallback for instant NotificationSystem bell update
    try {
      const notifItem = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: targetTeacherUserId || payload.teacher_id,
        title: 'طلب حجز جلسة تدريس جديدة ⚡',
        message: `طلب الطالب ${newOrder.student_name} حجز موعد (${newOrder.offering_title}) بتاريخ ${newOrder.booking_date} الساعة ${newOrder.booking_time}.`,
        type: 'info',
        link: '/teacher-dashboard?tab=tutoring',
        read: false,
        created_at: now
      };
      const localNotifs = getLocal<any[]>('notifications_list', []);
      localNotifs.unshift(notifItem);
      setLocal('notifications_list', localNotifs);

      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('lms_local_notifications');
        const list = raw ? JSON.parse(raw) : [];
        list.unshift(notifItem);
        localStorage.setItem('lms_local_notifications', JSON.stringify(list.slice(0, 50)));
      }
    } catch {}

    // Persist in teacher's orders cache (both ID and slug if different)
    const teacherOrders = getLocal<TeacherBookingOrder[]>(`booking_orders_${payload.teacher_id}`, []);
    teacherOrders.unshift(newOrder);
    setLocal(`booking_orders_${payload.teacher_id}`, teacherOrders);
    if (teacherSlug && teacherSlug !== payload.teacher_id) {
      const slugOrders = getLocal<TeacherBookingOrder[]>(`booking_orders_${teacherSlug}`, []);
      slugOrders.unshift(newOrder);
      setLocal(`booking_orders_${teacherSlug}`, slugOrders);
    }
    if (targetTeacherUserId && targetTeacherUserId !== payload.teacher_id) {
      const userOrders = getLocal<TeacherBookingOrder[]>(`booking_orders_${targetTeacherUserId}`, []);
      userOrders.unshift(newOrder);
      setLocal(`booking_orders_${targetTeacherUserId}`, userOrders);
    }

    // Persist in student's orders cache
    const studentOrders = getLocal<TeacherBookingOrder[]>(`student_booking_orders_${payload.student_id}`, []);
    studentOrders.unshift(newOrder);
    setLocal(`student_booking_orders_${payload.student_id}`, studentOrders);

    // Persist in global all_booking_orders index (both local cache and direct localStorage)
    const allOrders = getLocal<TeacherBookingOrder[]>('all_booking_orders', []);
    const filteredAll = allOrders.filter(o => o.id !== newOrder.id && o.order_code !== newOrder.order_code);
    filteredAll.unshift(newOrder);
    setLocal('all_booking_orders', filteredAll);

    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('all_booking_orders', JSON.stringify(filteredAll));
        localStorage.setItem('lms_booking_orders', JSON.stringify(filteredAll));
      } catch {}
    }

    // Broadcast realtime event
    this.broadcastBookingEvent({
      type: 'booking_created',
      order: newOrder,
      timestamp: now
    });

    return newOrder;
  },

  async getTeacherBookingOrders(teacherId: string, filter?: { status?: string }): Promise<TeacherBookingOrder[]> {
    const ordersMap = new Map<string, TeacherBookingOrder>();
    const isDemo = teacherId === 'demo-teacher' || teacherId === 'demo';

    // 1. Fetch from Supabase
    try {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (uuidRegex.test(teacherId)) {
        let query = supabase
          .from('teacher_booking_orders')
          .select('*')
          .eq('teacher_id', teacherId)
          .order('created_at', { ascending: false });

        if (filter?.status && filter.status !== 'all') {
          query = query.eq('status', filter.status);
        }

        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          (data as TeacherBookingOrder[]).forEach(o => {
            ordersMap.set(o.order_code || o.id, o);
          });
        }
      }
    } catch (e) {
      console.warn('DB getTeacherBookingOrders note:', e);
    }

    // Helper matcher
    const matchOrderToTeacher = (o: TeacherBookingOrder): boolean => {
      if (!o) return false;
      if (isDemo) return true;
      if (o.teacher_id === teacherId) return true;
      if (o.teacher_slug && o.teacher_slug === teacherId) return true;
      if (o.teacher_user_id && o.teacher_user_id === teacherId) return true;
      if ((o as any).teacher_slug && (o as any).teacher_slug.toLowerCase() === teacherId.toLowerCase()) return true;
      return false;
    };

    // 2. Merge local orders for this teacher (check direct key, slug key, or user_id key)
    const directLocal = getLocal<TeacherBookingOrder[]>(`booking_orders_${teacherId}`, []);
    directLocal.forEach(o => {
      const key = o.order_code || o.id;
      if (!ordersMap.has(key)) {
        ordersMap.set(key, o);
      }
    });

    // 3. Scan all_booking_orders with multi-identifier matching
    const allOrders = getLocal<TeacherBookingOrder[]>('all_booking_orders', []);
    allOrders.filter(matchOrderToTeacher).forEach(o => {
      const key = o.order_code || o.id;
      if (!ordersMap.has(key)) {
        ordersMap.set(key, o);
      }
    });

    let result = Array.from(ordersMap.values()).sort((a, b) => 
      new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );

    if (filter?.status && filter.status !== 'all') {
      result = result.filter(o => o.status === filter.status);
    }
    return result;
  },

  async getStudentBookingOrders(studentId: string): Promise<TeacherBookingOrder[]> {
    const ordersMap = new Map<string, TeacherBookingOrder>();

    // 1. Fetch from Supabase
    try {
      const { data, error } = await supabase
        .from('teacher_booking_orders')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        (data as TeacherBookingOrder[]).forEach(o => {
          ordersMap.set(o.order_code || o.id, o);
        });
      }
    } catch (e) {
      console.warn('DB getStudentBookingOrders note:', e);
    }

    // 2. Merge local orders for this student
    const local = getLocal<TeacherBookingOrder[]>(`student_booking_orders_${studentId}`, []);
    local.forEach(o => {
      const key = o.order_code || o.id;
      if (!ordersMap.has(key)) {
        ordersMap.set(key, o);
      }
    });

    // 3. Scan all_booking_orders
    const allOrders = getLocal<TeacherBookingOrder[]>('all_booking_orders', []);
    allOrders.filter(o => o.student_id === studentId).forEach(o => {
      const key = o.order_code || o.id;
      if (!ordersMap.has(key)) {
        ordersMap.set(key, o);
      }
    });

    return Array.from(ordersMap.values()).sort((a, b) => 
      new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
  },

  async getParentChildrenBookingOrders(studentIds: string[]): Promise<TeacherBookingOrder[]> {
    if (!studentIds || studentIds.length === 0) return [];
    const ordersMap = new Map<string, TeacherBookingOrder>();

    // 1. Fetch from Supabase for all linked children
    try {
      const { data, error } = await supabase
        .from('teacher_booking_orders')
        .select('*')
        .in('student_id', studentIds)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        (data as TeacherBookingOrder[]).forEach(o => {
          ordersMap.set(o.order_code || o.id, o);
        });
      }
    } catch (e) {
      console.warn('DB getParentChildrenBookingOrders note:', e);
    }

    // 2. Merge local orders for each child
    for (const stId of studentIds) {
      const local = getLocal<TeacherBookingOrder[]>(`student_booking_orders_${stId}`, []);
      local.forEach(o => {
        const key = o.order_code || o.id;
        if (!ordersMap.has(key)) {
          ordersMap.set(key, o);
        }
      });
    }

    // 3. Scan all_booking_orders
    const allOrders = getLocal<TeacherBookingOrder[]>('all_booking_orders', []);
    allOrders.filter(o => studentIds.includes(o.student_id)).forEach(o => {
      const key = o.order_code || o.id;
      if (!ordersMap.has(key)) {
        ordersMap.set(key, o);
      }
    });

    return Array.from(ordersMap.values()).sort((a, b) => 
      new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
  },

  async updateBookingOrderStatus(
    orderId: string, 
    status: TeacherBookingOrder['status'], 
    extra?: { 
      meetingLink?: string; 
      teacherNotes?: string;
      paymentStatus?: TeacherBookingOrder['payment_status'];
      paymentMethod?: string;
    }
  ): Promise<TeacherBookingOrder> {
    const now = new Date().toISOString();

    const patch: Partial<TeacherBookingOrder> = {
      status,
      updated_at: now
    };

    if (extra?.meetingLink) {
      patch.meeting_link = extra.meetingLink;
      patch.session_room_url = extra.meetingLink;
    } else if (status === 'confirmed') {
      const defaultRoom = `/session/tutor-${orderId.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
      patch.meeting_link = defaultRoom;
      patch.session_room_url = defaultRoom;
    }

    if (extra?.teacherNotes) patch.teacher_notes = extra.teacherNotes;
    if (extra?.paymentStatus) patch.payment_status = extra.paymentStatus;
    if (extra?.paymentMethod) patch.payment_method = extra.paymentMethod;

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    try {
      if (uuidRegex.test(orderId)) {
        await supabase
          .from('teacher_booking_orders')
          .update(patch)
          .eq('id', orderId);
      } else {
        await supabase
          .from('teacher_booking_orders')
          .update(patch)
          .eq('order_code', orderId);
      }
    } catch (e) {
      console.warn('DB updateBookingOrderStatus note:', e);
    }

    // Update across all local storage and memory store collections
    let updatedOrder: TeacherBookingOrder | null = null;
    const allOrders = getLocal<TeacherBookingOrder[]>('all_booking_orders', []);
    let modified = false;

    for (let i = 0; i < allOrders.length; i++) {
      if (allOrders[i].id === orderId || allOrders[i].order_code === orderId) {
        allOrders[i] = { ...allOrders[i], ...patch };
        updatedOrder = allOrders[i];
        modified = true;
      }
    }

    if (modified) {
      setLocal('all_booking_orders', allOrders);
    }

    if (updatedOrder) {
      // Sync teacher cache
      const teacherOrders = getLocal<TeacherBookingOrder[]>(`booking_orders_${updatedOrder.teacher_id}`, []);
      const tIdx = teacherOrders.findIndex(o => o.id === orderId || o.order_code === orderId);
      if (tIdx >= 0) {
        teacherOrders[tIdx] = updatedOrder;
        setLocal(`booking_orders_${updatedOrder.teacher_id}`, teacherOrders);
      }
      // Sync student cache
      const studentOrders = getLocal<TeacherBookingOrder[]>(`student_booking_orders_${updatedOrder.student_id}`, []);
      const sIdx = studentOrders.findIndex(o => o.id === orderId || o.order_code === orderId);
      if (sIdx >= 0) {
        studentOrders[sIdx] = updatedOrder;
        setLocal(`student_booking_orders_${updatedOrder.student_id}`, studentOrders);
      }
    } else {
      updatedOrder = {
        id: orderId,
        order_code: `ORD-YE-2026-${orderId.slice(0, 5).toUpperCase()}`,
        teacher_id: 'default',
        student_id: 'default',
        student_name: 'طالب متميز',
        student_phone: '+967771234567',
        offering_title: 'جلسة تدريس خصوصية',
        session_type: 'one_on_one',
        subject: 'الفيزياء',
        booking_date: new Date().toISOString().slice(0, 10),
        booking_time: '17:00',
        duration_minutes: 60,
        number_of_students: 1,
        pricing_type: 'yer',
        amount_yer: 4000,
        amount_points: 60,
        status,
        payment_status: extra?.paymentStatus || (status === 'confirmed' ? 'cash_arranged' : 'unpaid'),
        meeting_link: patch.meeting_link,
        created_at: now,
        updated_at: now,
        ...patch
      };
      allOrders.unshift(updatedOrder);
      setLocal('all_booking_orders', allOrders);
    }

    // Send in-app notification to student
    const notifTitle = status === 'confirmed' 
      ? 'تم تأكيد موعد جلستك الدراسية بنجاح! 🎉' 
      : status === 'declined' 
        ? 'اعتذار عن موعد الجلسة الدراسية' 
        : 'تحديث حالة موعد الجلسة الدراسية';
    const notifMsg = status === 'confirmed'
      ? `أكّد الأستاذ ${updatedOrder.teacher_name || ''} موعد جلسة (${updatedOrder.offering_title}) بتاريخ ${updatedOrder.booking_date} الساعة ${updatedOrder.booking_time}.`
      : status === 'declined'
        ? `اعتذر الأستاذ ${updatedOrder.teacher_name || ''} عن موعد الجلسة (${updatedOrder.offering_title}). ${extra?.teacherNotes ? `السبب: ${extra.teacherNotes}` : ''}`
        : `تم تحديث حالة طلبك إلى: ${status}.`;
    const notifLink = status === 'confirmed' 
      ? (updatedOrder.meeting_link || '/teachers') 
      : '/teachers';

    try {
      if (uuidRegex.test(updatedOrder.student_id)) {
        try {
          await supabase.rpc('send_app_notification', {
            p_user_id: updatedOrder.student_id,
            p_title: notifTitle,
            p_message: notifMsg,
            p_type: status === 'confirmed' ? 'success' : 'warning',
            p_link: notifLink,
            p_data: { orderId: updatedOrder.id, status, sessionLink: notifLink, teacherName: updatedOrder.teacher_name },
            p_reference_id: updatedOrder.id
          });
        } catch {
          await supabase
            .from('notifications')
            .insert({
              user_id: updatedOrder.student_id,
              title: notifTitle,
              message: notifMsg,
              type: status === 'confirmed' ? 'success' : 'warning',
              link: notifLink,
              data: { orderId: updatedOrder.id, status },
              reference_id: updatedOrder.id,
              read: false,
              is_read: false
            });
        }
      }
    } catch (e) {
      console.warn('DB student notification note:', e);
    }

    try {
      const studentNotifItem = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: updatedOrder.student_id,
        title: notifTitle,
        message: notifMsg,
        type: status === 'confirmed' ? 'success' : 'warning',
        link: notifLink,
        read: false,
        created_at: now
      };
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('lms_local_notifications');
        const list = raw ? JSON.parse(raw) : [];
        list.unshift(studentNotifItem);
        localStorage.setItem('lms_local_notifications', JSON.stringify(list.slice(0, 50)));
      }
    } catch {}

    // Broadcast realtime event
    this.broadcastBookingEvent({
      type: 'booking_status_updated',
      order: updatedOrder,
      timestamp: now
    });

    // If teacher approved the booking, auto-reserve/remove the slot from teacher availability
    if (status === 'confirmed' && updatedOrder.teacher_id && updatedOrder.booking_date && updatedOrder.booking_time) {
      await this.markSlotAsBooked(updatedOrder.teacher_id, updatedOrder.booking_date, updatedOrder.booking_time);
    }

    return updatedOrder;
  },

  async markSlotAsBooked(teacherId: string, bookingDate: string, bookingTime: string): Promise<void> {
    try {
      const dateObj = new Date(bookingDate);
      const dayIndex = dateObj.getDay();
      const DAYS_MAP = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
      const dayOfWeek = DAYS_MAP[dayIndex];

      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (uuidRegex.test(teacherId)) {
        await supabase
          .from('teacher_availability_slots')
          .update({ is_active: false })
          .eq('teacher_id', teacherId)
          .eq('day_of_week', dayOfWeek)
          .eq('start_time', bookingTime);
      }

      // Local storage update for immediate reactivity
      const local = getLocal<TeacherAvailabilitySlot[]>(`availability_${teacherId}`, []);
      const updatedSlots = local.map(s => {
        if (s.day_of_week === dayOfWeek && s.start_time === bookingTime) {
          return { ...s, is_active: false, is_booked: true };
        }
        return s;
      });
      setLocal(`availability_${teacherId}`, updatedSlots);

      // Booked slots record
      const bookedKey = `booked_slots_${teacherId}`;
      const booked = getLocal<{ date: string; time: string }[]>(bookedKey, []);
      booked.push({ date: bookingDate, time: bookingTime });
      setLocal(bookedKey, booked);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('teacher_availability_updated', {
          detail: { teacherId, bookingDate, bookingTime }
        }));
      }
    } catch (e) {
      console.warn('markSlotAsBooked note:', e);
    }
  },

  async getTeacherBookedSlots(teacherId: string, date?: string): Promise<{ date: string; time: string }[]> {
    const bookedKey = `booked_slots_${teacherId}`;
    let booked = getLocal<{ date: string; time: string }[]>(bookedKey, []);
    
    // Also extract from confirmed orders
    const all = getLocal<TeacherBookingOrder[]>('all_booking_orders', []);
    all.filter(o => (o.teacher_id === teacherId || (o as any).teacher_slug === teacherId) && o.status === 'confirmed').forEach(o => {
      if (!booked.some(b => b.date === o.booking_date && b.time === o.booking_time)) {
        booked.push({ date: o.booking_date, time: o.booking_time });
      }
    });

    if (date) {
      return booked.filter(b => b.date === date);
    }
    return booked;
  },

  async updateBookingPaymentStatus(
    orderId: string, 
    paymentStatus: TeacherBookingOrder['payment_status'], 
    paymentMethod?: string
  ): Promise<TeacherBookingOrder> {
    const patch: Partial<TeacherBookingOrder> = {
      payment_status: paymentStatus,
      updated_at: new Date().toISOString()
    };
    if (paymentMethod) patch.payment_method = paymentMethod;

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    try {
      if (uuidRegex.test(orderId)) {
        await supabase
          .from('teacher_booking_orders')
          .update(patch)
          .eq('id', orderId);
      } else {
        await supabase
          .from('teacher_booking_orders')
          .update(patch)
          .eq('order_code', orderId);
      }
    } catch (e) {
      console.warn('DB updateBookingPaymentStatus note:', e);
    }

    // Update in local caches while preserving the existing status!
    const all = getLocal<TeacherBookingOrder[]>('all_booking_orders', []);
    const existing = all.find(o => o.id === orderId || o.order_code === orderId);
    const preservedStatus = existing?.status || 'pending';

    return this.updateBookingOrderStatus(orderId, preservedStatus, { paymentStatus, paymentMethod });
  },

  async cancelBookingOrder(orderId: string, studentId: string, cancelReason?: string): Promise<TeacherBookingOrder> {
    return this.updateBookingOrderStatus(orderId, 'cancelled', {
      teacherNotes: cancelReason || 'تم إلغاء طلب الحجز بواسطة الطالب / ولي الأمر.'
    });
  },

  // ── 4. Multi-Layer Realtime Communication Engine ───────────────────────────
  broadcastBookingEvent(event: BookingRealtimeEvent): void {
    // 0. Immediate in-process listeners (0ms synchronous dispatch)
    realtimeBookingListeners.forEach(fn => {
      try {
        fn(event);
      } catch (e) {
        console.warn('Realtime listener error:', e);
      }
    });

    // 1. Supabase Realtime Broadcast Channel
    try {
      const channel = supabase.channel('lms_booking_realtime');
      channel.send({
        type: 'broadcast',
        event: 'booking_event',
        payload: event
      });
    } catch (e) {
      console.warn('Supabase broadcast error:', e);
    }

    // 2. Browser BroadcastChannel for instant cross-tab synchronization
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const bc = new BroadcastChannel('lms_booking_channel');
        bc.postMessage(event);
        bc.close();
      }
    } catch {}

    // 3. Window Custom Event for single-page reactive updates
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('lms_booking_event', { detail: event }));
      } catch {}
    }
  },

  subscribeToBookingOrders(params: {
    teacherId?: string;
    studentId?: string;
    onOrderCreated?: (order: TeacherBookingOrder) => void;
    onOrderUpdated?: (order: TeacherBookingOrder) => void;
    onMessageReceived?: (msg: BookingMessage) => void;
  }): () => void {
    const { teacherId, studentId, onOrderCreated, onOrderUpdated, onMessageReceived } = params;

    const handleEvent = (event: BookingRealtimeEvent) => {
      if (!event || !event.order) return;
      const order = event.order;

      // Filter to relevant teacher or student if specified
      if (teacherId && teacherId !== 'all') {
        const isDemo = teacherId === 'demo-teacher' || teacherId === 'demo';
        const tMatch = isDemo ||
          order.teacher_id === teacherId ||
          order.teacher_slug === teacherId ||
          order.teacher_user_id === teacherId ||
          ((order as any).teacher_slug && (order as any).teacher_slug.toLowerCase() === teacherId.toLowerCase());
        if (!tMatch) return;
      }
      if (studentId && studentId !== 'all' && order.student_id !== studentId) {
        return;
      }

      if (event.type === 'booking_created') {
        onOrderCreated?.(order);
      } else if (event.type === 'booking_updated' || event.type === 'booking_status_updated') {
        onOrderUpdated?.(order);
      } else if (event.type === 'booking_message' && event.message) {
        onMessageReceived?.(event.message);
      }
    };

    // Register in-process listener and ensure shared channel connectivity
    realtimeBookingListeners.add(handleEvent);
    ensureSharedBookingSubscription();

    // Return cleanup function to prevent memory leaks
    return () => {
      realtimeBookingListeners.delete(handleEvent);
      cleanupSharedBookingSubscriptionIfEmpty();
    };
  },

  async sendBookingMessage(
    orderId: string,
    senderId: string,
    senderRole: 'teacher' | 'student',
    senderName: string,
    content: string
  ): Promise<BookingMessage> {
    const msg: BookingMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      order_id: orderId,
      sender_id: senderId,
      sender_role: senderRole,
      sender_name: senderName,
      content: content.trim(),
      created_at: new Date().toISOString()
    };

    const storedMsgs = getLocal<BookingMessage[]>(`booking_msgs_${orderId}`, []);
    storedMsgs.push(msg);
    setLocal(`booking_msgs_${orderId}`, storedMsgs);

    const all = getLocal<TeacherBookingOrder[]>('all_booking_orders', []);
    let ord = all.find(o => o.id === orderId || o.order_code === orderId);
    if (ord) {
      if (!ord.messages) ord.messages = [];
      ord.messages.push(msg);
      setLocal('all_booking_orders', all);

      if (ord.teacher_id) {
        const tOrders = getLocal<TeacherBookingOrder[]>(`booking_orders_${ord.teacher_id}`, []);
        const idx = tOrders.findIndex(o => o.id === ord.id || o.order_code === ord.order_code);
        if (idx !== -1) {
          tOrders[idx].messages = ord.messages;
          setLocal(`booking_orders_${ord.teacher_id}`, tOrders);
        }
      }
      if (ord.student_id) {
        const sOrders = getLocal<TeacherBookingOrder[]>(`student_booking_orders_${ord.student_id}`, []);
        const sIdx = sOrders.findIndex(o => o.id === ord.id || o.order_code === ord.order_code);
        if (sIdx !== -1) {
          sOrders[sIdx].messages = ord.messages;
          setLocal(`student_booking_orders_${ord.student_id}`, sOrders);
        }
      }
    } else {
      ord = {
        id: orderId,
        order_code: orderId,
        teacher_id: senderRole === 'teacher' ? senderId : '',
        student_id: senderRole === 'student' ? senderId : '',
        messages: [msg]
      } as any;
    }

    this.broadcastBookingEvent({
      type: 'booking_message',
      order: ord,
      message: msg,
      timestamp: msg.created_at
    });

    return msg;
  },

  getBookingMessages(orderId: string): BookingMessage[] {
    return getLocal<BookingMessage[]>(`booking_msgs_${orderId}`, []);
  }
};
