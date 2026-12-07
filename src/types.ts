export type UserRole = 'calon' | 'panitia' | 'pengurus' | 'anggota';

export interface User {
  id: string;
  nim: string | null;
  email: string;
  full_name: string;
  role: UserRole;
  angkatan: number | null;
  semester: number | null;
  ipk: number | null;
  phone: string | null;
  homebase_lab_id: number | null;
  created_at: string;
}

export interface Lab {
  id: number;
  code: string;
  name: string;
  room: string;
  coordinator_name: string | null;
}

export interface DocumentRequirement {
  key: string;
  label: string;
  description: string;
  allowed_ext: string[];
  max_mb: number;
  required: boolean;
}

export interface RubricCriterion {
  key: string;
  label: string;
  max: number;
  weight: number;
}

export interface RubricDayConfig {
  title: string;
  weight: number;
  criteria: RubricCriterion[];
}

export interface RubricConfig {
  day1: RubricDayConfig;
  day2: RubricDayConfig;
  day3: RubricDayConfig;
}

export interface RecruitmentPeriod {
  id: number;
  name: string;
  academic_year: string;
  semester_label: string;
  status: 'DRAFT' | 'OPEN' | 'SELEKSI' | 'VERIFIKASI' | 'ESKALASI_0_LOLOS' | 'CLOSED';
  registration_start: string;
  registration_end: string;
  min_ipk: number;
  min_semester: number;
  quota_target: number;
  passing_score: number;
  selection_group_prefix: string;
  group_channel_url: string;
  day1_date: string;
  day2_date: string;
  day3_date: string;
  day1_location: string;
  day2_location: string;
  day3_location: string;
  document_requirements: DocumentRequirement[];
  rubric_config: RubricConfig;
  mk_selection_open: boolean;
  meetup_schedule: string | null;
  meetup_location: string | null;
  pembekalan_schedule: string | null;
  pembekalan_location: string | null;
}

export interface ApplicationDocument {
  id: number;
  application_id: number;
  user_id: string;
  doc_key: string;
  doc_label: string;
  original_filename: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  is_valid: boolean;
  validation_message: string | null;
  uploaded_at: string;
}

export interface ValidationResult {
  passed: boolean;
  checked_at: string;
  ipk_ok: boolean;
  semester_ok: boolean;
  missing_docs: string[];
  missing_labels?: string[];
  invalid_docs: Array<{ key: string; label: string; reason: string }>;
  summary: string;
}

export interface TestScheduleSlot {
  date: string;
  time: string;
  location: string;
}

export interface TestSchedule {
  group: string;
  channel: string;
  day1: TestScheduleSlot;
  day2: TestScheduleSlot;
  day3: TestScheduleSlot;
}

export interface Application {
  id: number;
  period_id: number;
  user_id: string;
  nim: string;
  full_name: string;
  email: string;
  phone: string;
  angkatan: number;
  semester: number;
  ipk: number;
  preferred_lab_id: number | null;
  preferred_lab: Lab | null;
  motivation: string;
  skills: string[];
  bpmn_state: string;
  validation_result: ValidationResult | null;
  revision_count: number;
  selection_group: string | null;
  test_schedule: TestSchedule | null;
  day1_attended: boolean | null;
  day1_score: number | null;
  day1_rubric: Record<string, number> | null;
  day1_notes: string | null;
  day2_attended: boolean | null;
  day2_score: number | null;
  day2_rubric: Record<string, number> | null;
  day2_notes: string | null;
  day3_attended: boolean | null;
  day3_score: number | null;
  day3_rubric: Record<string, number> | null;
  day3_notes: string | null;
  total_score: number | null;
  rank_position: number | null;
  final_decision: 'PENDING' | 'LOLOS' | 'TIDAK_LOLOS';
  final_notes: string | null;
  verified_at: string | null;
  assigned_homebase_lab_id: number | null;
  assigned_homebase_lab: Lab | null;
  meetup_confirmed: boolean;
  meetup_confirmed_at: string | null;
  submitted_at: string | null;
  updated_at: string;
  documents: ApplicationDocument[];
}

export interface StudentGrade {
  course_id: number;
  grade: string;
  code: string;
  name: string;
  min_grade: string;
}

export interface CourseSchedule {
  id: number;
  period_id: number;
  course_id: number;
  course_code: string;
  course_name: string;
  semester_paket?: number;
  lab_name?: string | null;
  class_name: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string;
  quota: number;
  filled: number;
  remaining?: number;
  required_grade?: string;
  student_grade?: string;
  grade_ok?: boolean;
  already_selected?: boolean;
  conflict_with?: string | null;
  min_grade_override?: string | null;
  course_min_grade?: string;
}

export interface AssistantSelection {
  id: number;
  period_id: number;
  application_id: number;
  user_id: string;
  schedule_id: number;
  course_code: string;
  course_name: string;
  class_name: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string;
  status: 'VALID_MENUNGGU_PEMBEKALAN' | 'SIAP_BERTUGAS' | 'AKTIF_BERTUGAS' | 'DIBATALKAN';
  pembekalan_completed: boolean;
  pembekalan_completed_at: string | null;
  validation_summary: Record<string, unknown>;
  created_at: string;
}

export interface AssignmentHistoryRecord {
  id: number;
  sk_number: string;
  period_id: number;
  period_name: string;
  academic_year: string;
  semester_label: string;
  user_id: string;
  nim: string;
  assistant_name: string;
  homebase_lab_name: string;
  course_code: string;
  course_name: string;
  class_name: string;
  schedule_text: string;
  room: string;
  status: string;
  recorded_at: string;
  notes: string | null;
}

export interface NotificationItem {
  id: number;
  user_id: string;
  application_id: number | null;
  bpmn_task_id: string;
  title: string;
  message: string;
  category: 'INFO' | 'WARNING' | 'SUCCESS' | 'ERROR';
  is_read: boolean;
  created_at: string;
}

export interface SpecialEscalation {
  id: number;
  period_id: number;
  period_name: string;
  registration_end: string;
  passing_score: number;
  triggered_by_name: string | null;
  resolved_by_name: string | null;
  reason: string;
  status: 'OPEN' | 'RESOLVED';
  resolution_action: string | null;
  new_registration_end: string | null;
  resolution_notes: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface KpiRow {
  dimension: string;
  kpi: string;
  baselineAsIs: string;
  targetToBe: string;
  actualToBe: string;
  status: string;
}

export interface PastApplicantRecord {
  id: number;
  period_id: number;
  period_name: string;
  academic_year: string;
  semester_label: string;
  period_status: RecruitmentPeriod['status'];
  period_quota: number;
  nim: string;
  full_name: string;
  email: string;
  angkatan: number;
  semester: number;
  ipk: number;
  bpmn_state: string;
  selection_group: string | null;
  day1_attended: boolean | null;
  day1_score: number | null;
  day2_attended: boolean | null;
  day2_score: number | null;
  day3_attended: boolean | null;
  day3_score: number | null;
  total_score: number | null;
  rank_position: number | null;
  final_decision: 'PENDING' | 'LOLOS' | 'TIDAK_LOLOS';
  final_notes: string | null;
  preferred_lab_name: string | null;
  homebase_lab_name: string | null;
  submitted_at: string | null;
}

export interface AcceptedPastApplicant {
  id: number;
  period_id: number;
  period_name: string;
  academic_year: string;
  semester_label: string;
  period_quota: number;
  nim: string;
  full_name: string;
  angkatan: number;
  day1_score: number | null;
  day2_score: number | null;
  day3_score: number | null;
  total_score: number | null;
  rank_position: number | null;
  homebase_lab_name: string;
  bpmn_state: string;
}
