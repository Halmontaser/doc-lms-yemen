import { StageTier } from '../utils/curriculumTaxonomy';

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

export type EducationalStage = StageTier; // 'secondary' | 'middle' | 'primary' | 'all'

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
  stage?: EducationalStage;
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
  stage?: EducationalStage;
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

export interface SupervisorUser {
  id: string;
  full_name: string;
  employee_id: string; // e.g. MOE-SUP-2026-042
  email: string;
  role: 'supervisor';
  specialization_code: SpecializationCode;
  assigned_stage: EducationalStage;
  governorate: string;
  directorate?: string;
  phone?: string;
  temporary_password?: string;
  status: 'active' | 'suspended';
  permissions: {
    can_verify_teachers: boolean;
    can_certify_resources: boolean;
    can_accredit_schools: boolean;
    can_approve_amendments: boolean;
  };
  created_at: string;
  created_by?: string;
}

export interface CreateSupervisorDto {
  full_name: string;
  employee_id?: string;
  specialization_code: SpecializationCode;
  assigned_stage: EducationalStage;
  governorate: string;
  directorate?: string;
  phone?: string;
  email?: string;
  password?: string;
  permissions?: Partial<SupervisorUser['permissions']>;
}

export interface MoeDashboardKPIs {
  totalAmendments: number;
  pendingAmendments: number;
  appliedAmendments: number;
  verifiedAmendments: number;
  slaBreachedCount: number;
  totalPublishedResources: number;
  totalSupervisorsCount: number;
  activeSupervisorsCount: number;
  verifiedTeachersCount: number;
  accreditedSchoolsCount: number;
}
