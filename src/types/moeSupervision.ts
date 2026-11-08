export type SpecializationCode = 
  | 'phy' 
  | 'chem' 
  | 'bio' 
  | 'math' 
  | 'qrn' 
  | 'islm' 
  | 'ar' 
  | 'eng' 
  | 'soc' 
  | 'sci' 
  | 'all';

export type AmendmentType = 
  | 'lesson_update' 
  | 'yt_video_correction' 
  | 'question_correction' 
  | 'classroom_comment' 
  | 'html_content_amendment';

export type AmendmentStatus = 
  | 'pending' 
  | 'in_review' 
  | 'applied' 
  | 'verified' 
  | 'rejected';

export type SlaStatus = 'on_schedule' | 'warning' | 'breached';

export interface CurriculumAmendmentRequest {
  id: string;
  specialization_code: SpecializationCode;
  type: AmendmentType;
  grade: string;
  course_id: string;
  course_name: string;
  lesson_id: string;
  lesson_title: string;
  target_element_id?: string;
  issue_description: string;
  suggested_amendment: string;
  official_reference?: string;
  priority: 'critical' | 'high' | 'normal';
  status: AmendmentStatus;
  sla_business_days: number; // 4 working days
  sla_deadline: string; // ISO timestamp
  is_sla_breached: boolean;
  supervisor_name: string;
  supervisor_specialization: string;
  supervisor_notes?: string;
  created_at: string;
  applied_at?: string;
  verified_at?: string;
}

export interface MoePublishedResource {
  id: string;
  specialization_code: SpecializationCode;
  course_id: string;
  course_name: string;
  lesson_id: string;
  lesson_title: string;
  resource_type: 'video' | 'question' | 'document' | 'flashcard';
  title: string;
  description: string;
  payload: {
    video_url?: string;
    video_duration?: string;
    question_text?: string;
    options?: string[];
    correct_option?: number;
    scientific_explanation?: string; // تعليل علمي معتمد من موجه المادة
    document_url?: string;
    flashcard_front?: string;
    flashcard_back?: string;
  };
  author_name: string;
  author_role: string;
  is_ministerial_certified: boolean;
  created_at: string;
}

export interface PilotSchoolItem {
  id: string;
  name: string;
  governorate: string;
  city?: string;
  manager_name: string;
  type: 'public' | 'private';
  students_count: number;
  teachers_count: number;
  phet_labs_active: boolean;
  omr_quizzes_active: boolean;
  curriculum_pacing_percent: number;
  license_number: string;
  status: 'active' | 'attention_needed';
}

export interface NineComponentsHealthItem {
  id: string;
  name: string;
  name_en: string;
  status: 'operational' | 'degraded';
  uptime_percent: number;
  description: string;
}

export interface MoeDashboardKPIs {
  totalAmendments: number;
  pendingAmendments: number;
  appliedAmendments: number;
  verifiedAmendments: number;
  slaBreachedCount: number;
  totalPublishedResources: number;
  pilotSchoolsCount: number;
  pilotSchoolsAvgPacing: number;
  freeTrialDaysRemaining: number;
}
