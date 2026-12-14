export type UserRole =
  | 'superadmin'
  | 'admin'
  | 'headteacher'
  | 'deputy_headteacher'
  | 'senior_teacher'
  | 'teacher'
  | 'student'
  | 'parent';

export type RolePresetKey = 'bursar' | 'librarian' | 'matron' | 'transport_coordinator';

export interface UserPrivileges {
  role_preset?: RolePresetKey;
  can_manage_all_schools?: boolean; // Superadmin only: manage all schools/campuses across system
  can_assign_privileges?: boolean; // Superadmin only: assign permissions to all other users
  can_manage_hostel?: boolean; // Hostel & Boarding administration
  can_manage_meal_cards?: boolean; // Cafeteria & Meal Cards management
  can_manage_users?: boolean;
  can_manage_classes?: boolean;
  can_manage_attendance?: boolean;
  can_enter_marks?: boolean;
  can_configure_exams?: boolean;
  can_manage_report_rows?: boolean; // Add or remove report card test/subject/summary rows per period
  can_manage_finance?: boolean;
  can_manage_transport?: boolean;
  can_graduate_learners?: boolean;
  can_view_reports?: boolean;
  can_manage_sections?: boolean;
  can_manage_timetable?: boolean;
  can_manage_online_exams?: boolean;
  can_manage_materials?: boolean;
  can_manage_syllabus?: boolean; // Teachers and Admins can configure focus topics and study notes
  can_manage_live_lessons?: boolean; // Teachers and Admins can schedule & host live video lessons
  can_use_ai?: boolean; // Admin-only by default; authorizes user to access AI generation & web research features
  // Specific User & Learner Access Authorizations configured by Admin:
  can_take_online_exams?: boolean; // Students can sit and submit online CBT exams
  can_join_live_lessons?: boolean; // Students can join live video lessons
  can_view_grades?: boolean; // Can view subject scores & terminal grades
  can_view_attendance?: boolean; // Can view attendance history
  can_view_timetable?: boolean; // Can view weekly period timetable
  can_view_materials?: boolean; // Can view homework & study notes
  can_view_syllabus?: boolean; // Can view syllabus focus topics, study notes, and write topic tests
  can_view_notices?: boolean; // Can view school notices & announcements
  can_view_fees?: boolean; // Can view fee invoices & payment receipts
  can_print_reports?: boolean; // Can print official terminal report cards
  can_view_roster?: boolean; // Can view class roster directory and learner biodata profiles
  can_bulk_upload?: boolean; // Can access and execute bulk upload of marks and pupils
  can_add_students?: boolean; // Can enroll and add new pupils to class (Administration & People)
  can_manage_pupils?: boolean; // Can manage and edit learner records (Administration & People)
  can_access_discipline?: boolean; // Extra module: Conduct & Discipline management
  can_access_library?: boolean; // Extra module: School Library & book loans
  can_access_communication?: boolean; // Extra module: Notices, SMS, Email, Messages, Polls & Tasks
  can_access_bible?: boolean; // Access to Bible Reader (NKJV, ICB, NIrV)
  can_view_profile?: boolean; // Learners: View personal student profile & biodata
  can_view_calendar?: boolean; // Learners: View School Calendar
  can_view_moe_books?: boolean; // Learners: View Ministry of Education Zambia curricula & books
  can_view_phonics?: boolean; // Learners: Access Jolly Phonics & Reading Games
  can_access_hr_portal?: boolean; // Admin/People: Staff HR Self-Service (Profile, Leave & Attendance)
  can_view_payslips?: boolean; // Accounts-reserved: View salary payslips & payroll summaries
  only_assigned_classes?: boolean; // Restrict view & grading strictly to classes/subjects assigned to this teacher
  password_changed?: boolean; // Tracks whether the user has changed from initial/starter password
  first_login_acknowledged?: boolean; // Tracks whether user responded to the first-time login password prompt
  full_name?: string; // Optional display name for parent/guardian or user accounts
  phone?: string; // Optional phone number for parent/guardian or user accounts
  created_by_student_id?: number; // Tracks student record when guardian user was created from student portal
}

export type RolePermissionsConfig = Record<UserRole, Record<string, boolean>>;

export interface User {
  id: number;
  username: string;
  password_hash: string;
  role: UserRole;
  email: string;
  campus_id?: string;
  privileges?: UserPrivileges;
  first_login?: boolean;
  password_changed?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Student {
  student_id: number;
  user_id: number;
  first_name: string;
  last_name: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  class_id: number | null;
  parent_id: number | null;
  admission_no: string;
  blood_group?: string;
  address?: string;
  campus_id?: string;
  passport_photo_url?: string;
  status?: 'active' | 'graduated' | 'promoted' | 'retained' | 'transferred' | 'withdrawn';
  graduation_year?: string;
  graduated_at?: string;
  graduation_honors?: string;
  created_at?: string;
  // Hydrated joins & recovery metadata
  class_name?: string;
  section?: string;
  last_class_id?: number | null;
  last_class_name?: string;
  last_section?: string;
  email?: string;
  parent_name?: string;
  parent_phone?: string;
  co_guardian_name?: string;
  co_guardian_phone?: string;
  co_guardian_email?: string;
  co_guardian_relation?: string;
  medical_notes?: string;
  allergies?: string;
  immunization_notes?: string;
  rfid_card_uid?: string;
}

export type SectionDivision = 'ECE' | 'PRIMARY' | 'SECONDARY' | 'COLLEGE';

export interface Teacher {
  teacher_id: number;
  user_id: number;
  first_name: string;
  last_name: string;
  phone: string;
  subject: string;
  qualification?: string;
  hire_date?: string;
  email?: string;
  campus_id?: string;
  section_division?: SectionDivision | 'ALL';
}

export type CurriculumSystem = 'National_9_Point' | 'Cambridge_IGCSE' | 'GPA_4_Scale' | 'CBC_Competency';

export interface SchoolCampus {
  campus_id: string; // e.g. "campus_sec", "campus_pri", "campus_ece", "campus_college"
  name: string; // e.g. "RYN Academy Main Campus", "Lusaka Institute of Technology"
  code: string; // e.g. "RYN-MAIN", "LIT-COL"
  campus_type: 'Secondary' | 'Primary' | 'ECE' | 'College' | 'Technical / Vocational' | 'International';
  curriculum_system: CurriculumSystem;
  principal_name: string;
  phone: string;
  email: string;
  address: string;
  total_capacity: number;
  status: 'active' | 'inactive';
  description: string;
  motto?: string;
  logo_url?: string;
  logo_removed?: boolean;
  center_no?: string;
  website?: string;
  principal_title?: string;
  exam_officer_name?: string;
  currency_symbol?: string;
  currency_code?: string;
  has_boarding_service?: boolean; // Admin can decide if school has boarding service
  has_meal_card_service?: boolean; // Admin can decide if school has meal card service
  has_transport_service?: boolean;
  // Per-school / per-college isolated workspace settings & calendars
  academic_year?: string;
  current_term?: string;
  next_term_begins?: string;
  report_font_scale?: number;
  report_layout_config?: ReportCardLayoutConfig;
  class_report_layouts?: Record<number, ReportCardLayoutConfig>;
  marks_calculation_criteria?: MarksCalculationCriteria;
  class_marks_calculation_criteria?: Record<number, MarksCalculationCriteria>;
  grading_policies?: GradingPolicyRule[];
  grading_scales?: GradingScaleRule[];
  assessment_columns?: AssessmentColumn[];
  term_assessment_columns?: Record<string, AssessmentColumn[]>;
  term_report_columns?: Record<string, ReportCardColumnConfig[]>;
  class_term_report_columns?: Record<string, Record<string, ReportCardColumnConfig[]>>;
  term_secondary_columns?: Record<string, SecondaryReportColumnConfig[]>;
  class_term_secondary_columns?: Record<string, Record<string, SecondaryReportColumnConfig[]>>;
  term_report_rows_config?: Record<string, TermReportRowsConfig>;
  class_term_report_rows_config?: Record<string, Record<string, TermReportRowsConfig>>;
  result_lock?: ResultLockConfig;
  finance_settings?: FinanceGatewaySettings;
  timetable_slots?: TimetablePeriodSlot[];
  class_timetable_slots?: Record<number, TimetablePeriodSlot[]>;
  shared_whiteboard?: SharedWhiteboardConfig;
  auto_sms_rules?: { on_absent?: boolean; on_fee_receipt?: boolean };
  subscription_plan?: 'standard' | 'pro' | 'enterprise' | string;
  owner_user_id?: number;
  onboarded_at?: string;
}

export interface SchoolClass {
  class_id: number;
  class_name: string;
  section: string;
  room_number?: string;
  capacity: number;
  total_students?: number;
  batch_name?: string; // e.g. "Batch 2025-2026", "Cohort Alpha"
  academic_year?: string; // e.g. "2025-2026"
  shift?: 'Morning' | 'Afternoon' | 'Full Day';
  section_division?: 'ECE' | 'PRIMARY' | 'SECONDARY' | string; // ECE, Primary, Secondary division
  class_teacher_id?: number;
  class_teacher_name?: string;
  campus_id?: string;
  curriculum_system?: CurriculumSystem;
  status?: 'active' | 'archived' | 'upcoming';
  description?: string;
}

export interface DeletedClassArchiveRecord {
  archive_id: string;
  class_id: number;
  class_name: string;
  section: string;
  room_number?: string;
  capacity: number;
  batch_name?: string;
  academic_year?: string;
  shift?: 'Morning' | 'Afternoon' | 'Full Day';
  section_division?: 'ECE' | 'PRIMARY' | 'SECONDARY' | string;
  class_teacher_id?: number;
  class_teacher_name?: string;
  campus_id?: string;
  curriculum_system?: CurriculumSystem;
  status?: 'active' | 'archived' | 'upcoming';
  description?: string;
  deleted_at: string;
  former_student_ids: number[];
  former_students_preview?: Array<{
    student_id: number;
    first_name: string;
    last_name: string;
    admission_no: string;
  }>;
  former_subject_assignments?: SubjectAssignment[];
  former_batch_names?: string[];
}

export interface RecoverableClassCandidate {
  key: string;
  source: 'archive' | 'database_scan';
  archive_id?: string;
  class_id: number | null;
  class_name: string;
  section: string;
  room_number?: string;
  capacity: number;
  batch_name?: string;
  academic_year?: string;
  shift?: 'Morning' | 'Afternoon' | 'Full Day';
  section_division?: SectionDivision | string;
  class_teacher_id?: number;
  class_teacher_name?: string;
  campus_id?: string;
  description?: string;
  deleted_at?: string;
  evidence_sources: string[];
  matched_student_ids: number[];
  matched_students: Array<{
    student_id: number;
    first_name: string;
    last_name: string;
    admission_no: string;
    currently_unassigned: boolean;
    current_class_label: string;
  }>;
  former_subject_assignments?: SubjectAssignment[];
}

export interface AcademicYear {
  year_id: string; // e.g. "ay_2025_2026"
  year_name: string; // e.g. "2025-2026"
  start_date: string;
  end_date: string;
  current_term: string; // e.g. "Term 1", "Term 2", "Term 3"
  is_active: boolean;
  status: 'active' | 'upcoming' | 'completed' | 'archived';
  description?: string;
  campus_id?: string;
  created_at?: string;
}

export interface AcademicBatch {
  batch_id: string; // e.g. "batch-2025-2026", "batch-alpha"
  batch_name: string; // e.g. "Batch 2025-2026"
  academic_year: string; // "2025-2026"
  start_date?: string;
  end_date?: string;
  shift: 'Morning' | 'Afternoon' | 'Full Day';
  status: 'active' | 'graduated' | 'upcoming';
  teacher_in_charge_id?: number;
  teacher_name?: string;
  description?: string;
  class_ids?: number[];
  total_students?: number;
  campus_id?: string;
}

export interface AcademicPathway {
  pathway_id: string;
  name: string;
  code: string;
  division: 'SECONDARY' | 'PRIMARY' | 'COLLEGE' | 'ALL';
  description?: string;
  career_tracks?: string[];
  combination_ids: string[];
  is_default?: boolean;
  campus_id?: string;
  created_at?: string;
}

export interface SubjectCombinationBatch {
  combination_id: string; // e.g. "comb_pure_science", "comb_arts_humanities"
  pathway_id?: string; // Parent Academic Pathway this combination belongs to
  education_division?: 'SECONDARY' | 'PRIMARY' | 'ECE' | 'COLLEGE';
  name: string; // e.g. "Pure Science Combination"
  code: string; // e.g. "SCI-01"
  stream: 'Sciences' | 'Arts & Humanities' | 'Commercial & Business' | 'Technical & Applied' | 'General';
  description?: string;
  compulsory_subjects: string[]; // Subject names e.g. ["MATHEMATICS", "ENGLISH LANGUAGE", "PHYSICS", "CHEMISTRY", "BIOLOGY"]
  elective_options: string[]; // Elective subject names e.g. ["COMPUTER STUDIES", "AGRICULTURAL SCIENCE", "FRENCH"]
  target_class_ids?: number[]; // Classes assigned to this subject combination
  created_by?: string;
  academic_year?: string;
  campus_id?: string;
  created_at?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface AttendanceRecord {
  attendance_id: number;
  student_id: number;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  remarks?: string;
  term?: string;
  academic_year?: string;
  campus_id?: string;
  first_name?: string;
  last_name?: string;
  admission_no?: string;
}

export interface MarkRecord {
  mark_id: number;
  student_id: number;
  subject: string;
  score: number;
  term: string;
  max_score: number;
  grade: string;
  teacher_comment?: string;
  campus_id?: string;
  first_name?: string;
  last_name?: string;
}

export type FeeStatus = 'paid' | 'partial' | 'unpaid';

export interface FeeRecord {
  fee_id: number;
  student_id: number;
  title: string;
  total_amount: number;
  paid_amount: number;
  due_date: string;
  status: FeeStatus;
  term?: string;
  academic_year?: string;
  campus_id?: string;
  receipt_no?: string;
  payment_channel?: PaymentChannel;
  reference_no?: string;
  notes?: string;
  first_name?: string;
  last_name?: string;
  admission_no?: string;
  class_name?: string;
  section?: string;
}

export interface SubjectAssignment {
  assignment_id: number;
  teacher_id: number;
  class_id: number;
  subject_name: string;
  academic_year: string;
  is_elective?: boolean;
  campus_id?: string;
  teacher_name?: string;
  class_name?: string;
  section?: string;
}

export type ExamType = 'Midterm' | 'Final' | 'Quiz' | 'Unit Assessment' | 'Mock' | 'Continuous Assessment';

export interface Exam {
  exam_id: number;
  title: string;
  exam_type: ExamType;
  class_id: number;
  subject: string;
  total_marks: number;
  passing_marks: number;
  exam_date: string;
  start_time: string;
  end_time: string;
  term: string;
  academic_year: string;
  campus_id?: string;
  venue?: string; // e.g. "Main Assembly Hall", "Science Lab 2"
  invigilator_name?: string; // Invigilator Teacher
  status?: 'Scheduled' | 'In Progress' | 'Completed' | 'Graded' | 'Published';
  curriculum_system?: CurriculumSystem;
  created_at?: string;
  // Hydrated joins
  class_name?: string;
  section?: string;
}

export interface ExamMark {
  exam_mark_id: number;
  exam_id: number;
  student_id: number;
  marks_obtained: number;
  grade?: string; // 1 to 9 or letter
  points?: number; // 1 to 9
  standard?: string; // Distinction, Merit, Credit, Satisfactory, Unsatisfactory
  remarks?: string;
  campus_id?: string;
  // Hydrated joins
  first_name?: string;
  last_name?: string;
  admission_no?: string;
}

export interface GradingScaleRule {
  grade: string; // '1', '2', ..., '9'
  min_score: number;
  max_score: number;
  points: number;
  standard: string; // 'DISTINCTION', 'MERIT', 'CREDIT', 'SATISFACTORY', 'UNSATISFACTORY'
}

export interface StudentExamReportItem {
  subject: string;
  end_of_term_marks: number;
  marks_100: number;
  class_average: number;
  grade: string;
  points: number;
  standard: string;
}

export interface AssessmentColumn {
  id: string;
  label: string;
  max_marks: number;
  category?: 'ca' | 'end_of_term';
  weight_pct?: number;
}

export type CaCalculationMode = 'weighted_sum' | 'equal_average' | 'best_n' | 'custom_weights';
export type FinalMarkFormula = 'weighted_ca_eot' | 'direct_sum' | 'end_of_term_only';
export type ReportTotalBasis = 'best_n' | 'all_subjects';
export type ScoreScaleMode = 'auto' | 'percent_to_150' | '150_to_percent' | 'raw' | 'custom_scale';
export type EczStandardPreset = 'ecz_primary_150' | 'ecz_secondary_100' | 'ecz_raw_exact' | 'custom_conversion';

export interface MarksCalculationCriteria {
  ca_mode: CaCalculationMode;
  ca_best_n: number;
  final_formula: FinalMarkFormula;
  ca_weight_pct: number;
  eot_weight_pct: number;
  total_basis: ReportTotalBasis;
  best_subjects_count: number;
  show_assessment_rows_on_report: boolean;
  include_eot_in_report_rows: boolean;
  score_scale_mode?: ScoreScaleMode;
  entered_max_marks?: number;
  report_max_marks?: number;
  ecz_standard_preset?: EczStandardPreset;
}

export type EczDivisionBand =
  | 'ecz_ece'
  | 'ecz_lower_primary'
  | 'ecz_upper_primary_150'
  | 'ecz_junior_secondary'
  | 'ecz_senior_secondary'
  | 'custom';

export interface GradingPolicyRule {
  policy_id: string;
  name: string;
  description?: string;
  grade_range_label?: string;
  range_from_class_id?: number;
  range_to_class_id?: number;
  class_ids: number[];
  ecz_standard_level: EczDivisionBand;
  apply_scope: 'global' | 'local';
  is_active: boolean;
  criteria: MarksCalculationCriteria;
  updated_at: string;
  updated_by?: string;
}

export interface SubjectScoreRecord {
  id: string;
  student_id: number;
  subject_name: string;
  term: string;
  academic_year: string;
  campus_id?: string;
  did_not_sit: boolean;
  assessment_dns?: Record<string, boolean>; // Per-test Did Not Sit flags (e.g. { test_1: true })
  assessment_scores: Record<string, number | null>;
  final_score: number;
  class_average?: number;
  grade?: string;
  points?: number;
  standard?: string;
  teacher_comment?: string;
}

export type StudentLockCategory = 'fee_balance' | 'disciplinary' | 'clearance' | 'academic' | 'other';

export interface StudentResultLock {
  student_id: number;
  locked: boolean;
  reason: string;
  category?: StudentLockCategory;
  term?: string; // 'ALL' or normalized term name
  locked_by?: string;
  locked_at?: string;
}

export interface TermResultLockState {
  locked_for_teachers: boolean;
  locked_for_learners: boolean;
  locked_reason?: string;
  authorized_by?: string;
  authorized_at?: string;
}

export interface ResultLockConfig {
  locked_for_teachers: boolean;
  locked_for_learners: boolean;
  locked_reason?: string;
  authorized_by?: string;
  authorized_at?: string;
  updated_at?: string;
  term_locks?: Record<string, TermResultLockState>;
  student_locks?: Record<number, StudentResultLock>;
  term_student_locks?: Record<string, Record<number, StudentResultLock>>;
}

export interface SubjectDefinition {
  id: string;
  name: string;
  code: string;
  is_elective: boolean;
  department: string;
  education_level?: 'ECE' | 'PRIMARY' | 'JUNIOR_SECONDARY' | 'SENIOR_SECONDARY' | 'COLLEGE' | 'ALL';
  grade_levels?: string[];
  ecz_code?: string;
  is_compulsory?: boolean;
  campus_id?: string;
}

export interface StudentElectiveAssignment {
  student_id: number;
  subject_name: string;
  campus_id?: string;
}

export type TimetableSlotType = 'lesson' | 'break' | 'lunch';

export interface TimetablePeriodSlot {
  period: number;
  label: string;
  start: string;
  end: string;
  slot_type: TimetableSlotType;
}

export interface TimetableEntry {
  timetable_id: number;
  class_id: number;
  day_of_week: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';
  period_number: number;
  start_time: string;
  end_time: string;
  subject: string;
  slot_type?: TimetableSlotType;
  room?: string;
  teacher_id?: number;
  teacher_name?: string;
  class_name?: string;
  section?: string;
  campus_id?: string;
}

export interface SchoolSection {
  section_id: string; // e.g. "sec_ece", "sec_primary", "sec_secondary"
  name: string; // e.g. "Early Childhood Education (ECE)", "Primary School Section", "Secondary School Section"
  code: 'ECE' | 'PRIMARY' | 'SECONDARY' | 'COLLEGE' | string;
  head_teacher_id?: number;
  head_teacher_name?: string;
  head_title?: string;
  phone?: string;
  office_location?: string;
  description?: string;
  grade_levels?: string[];
  class_ids?: number[];
  student_count?: number;
  total_students?: number;
  campus_id?: string;
  created_at?: string;
}

export interface GraduationBatchRecord {
  record_id: string;
  academic_year: string;
  from_class_id?: number;
  from_class_name: string;
  action_type: 'promoted' | 'graduated' | 'retained';
  target_class_id?: number;
  target_class_name?: string;
  students_count: number;
  student_names: string[];
  performed_by: string;
  timestamp: string;
  notes?: string;
  campus_id?: string;
}

export interface SchoolFacilities {
  has_transport: boolean;
  has_meals: boolean;
  has_boarding: boolean;
}

export interface ReportCardLayoutConfig {
  logoSizePx: number;
  schoolNamePx: number;
  addressContactPx: number;
  sectionTitlePx: number;
  reportTitlePx: number;
  metaFontPx: number;
  tableWidthPct: number;
  tableHeaderPx: number;
  subjectFontPt: number;
  scoreFontPt: number;
  tableRowPadTopPx: number;
  tableRowPadBottomPx: number;
  tableLineHeight: number;
  commentsFontPx: number;
  pointsFontPx: number;
  gradingTitlePx: number;
  gradingTableWidthPx: number;
  gradingFontPt: number;
  gradingRowPadTopPx: number;
  gradingRowPadBottomPx: number;
  noteFontPx: number;
  pageMarginMm: number;
}

export interface ReportCardColumnConfig {
  id: string; // '__ca__', '__eot__', or AssessmentColumn.id (e.g. 'test_1', 'test_2')
  label: string;
  kind: 'ca_summary' | 'assessment' | 'eot_summary';
  col_id?: string; // Links to AssessmentColumn.id when kind === 'assessment'
}

export type SecondaryReportColumnId = 'marks100' | 'classAvg' | 'grade' | 'standard' | 'teacherComment';

export interface SecondaryReportColumnConfig {
  id: SecondaryReportColumnId;
  label: string;
}

export interface TermReportRowsConfig {
  excluded_subjects?: string[];
  extra_subjects?: string[];
  show_total_row?: boolean;
}

export interface SystemInfo {
  school_name: string;
  motto: string;
  address: string;
  phone: string;
  email: string;
  website?: string;
  center_no: string;
  academic_year: string;
  current_term: string;
  next_term_begins: string;
  principal_name: string;
  principal_title: string;
  exam_officer_name: string;
  logo_url: string;
  logo_removed?: boolean;
  currency_symbol?: string; // Default 'K' (Zambian Kwacha)
  currency_code?: string; // Default 'ZMW'
  report_font_scale?: number; // Admin-configurable report card font multiplier (default 1.0)
  report_layout_config?: ReportCardLayoutConfig; // Global school-default font sizes and table dimensions
  class_report_layouts?: Record<number, ReportCardLayoutConfig>; // Optional per-class report card layout overrides
  marks_calculation_criteria?: MarksCalculationCriteria; // School-wide default assessment breakdown and mark calculation rules
  class_marks_calculation_criteria?: Record<number, MarksCalculationCriteria>; // Optional per-class mark calculation rule overrides
  grading_policies?: GradingPolicyRule[]; // Admin-defined ECZ Grading Policies for class ranges (global or local report presets)
  term_assessment_columns?: Record<string, AssessmentColumn[]>; // Per-period assessment rows (Test 1, Test 2, End of Term...)
  term_report_columns?: Record<string, ReportCardColumnConfig[]>; // Per-period global default report card columns
  class_term_report_columns?: Record<string, Record<string, ReportCardColumnConfig[]>>; // Optional per-class per-term report card columns
  term_secondary_columns?: Record<string, SecondaryReportColumnConfig[]>; // Per-period global default Secondary summary table columns order
  class_term_secondary_columns?: Record<string, Record<string, SecondaryReportColumnConfig[]>>; // Optional per-class per-term secondary summary columns
  term_report_rows_config?: Record<string, TermReportRowsConfig>; // Per-period global default subject & total row overrides
  class_term_report_rows_config?: Record<string, Record<string, TermReportRowsConfig>>; // Optional per-class per-term report rows overrides
  timetable_slots?: TimetablePeriodSlot[]; // School-wide timetable period, break, and lunch slots
  class_timetable_slots?: Record<number, TimetablePeriodSlot[]>; // Optional per-class timetable slot overrides
  facilities?: SchoolFacilities;
}

export interface TransportVehicle {
  vehicle_id: string;
  plate_number: string;
  model: string;
  driver_name: string;
  driver_phone: string;
  driver_license?: string;
  capacity: number;
  assigned_route_id?: string;
  status: 'active' | 'maintenance' | 'idle';
  notes?: string;
  campus_id?: string;
}

export interface TransportStop {
  stop_id: string;
  name: string;
  pickup_time: string; // e.g. "06:45 AM"
  dropoff_time: string; // e.g. "16:15 PM"
  landmark?: string;
}

export interface TransportRoute {
  route_id: string;
  route_name: string;
  start_point: string;
  end_point: string;
  term_fee: number;
  stops: TransportStop[];
  assigned_vehicle_id?: string;
  active: boolean;
  campus_id?: string;
}

export interface StudentTransportAssignment {
  assignment_id: string;
  student_id: number;
  route_id: string;
  stop_name: string;
  pickup_point?: string;
  pickup_time?: string; // e.g. "06:45 AM"
  dropoff_time?: string; // e.g. "16:15 PM"
  pickup_shift: 'both' | 'morning_only' | 'afternoon_only';
  emergency_contact: string;
  status: 'active' | 'suspended' | 'cancelled';
  paid: boolean;
  notes?: string;
  campus_id?: string;
  // Hydrated joins
  student_name?: string;
  admission_no?: string;
  class_name?: string;
  route_name?: string;
}

// --- MEAL CARDS & DINING HALL ---
export type MealPlanType =
  | 'Full Boarding (3 Meals)'
  | 'Day Scholar Lunch Only'
  | 'Day Scholar Breakfast + Lunch'
  | 'Staff / Special Dining';

export type DietaryType =
  | 'Standard'
  | 'Vegetarian'
  | 'Halal'
  | 'Gluten-Free'
  | 'Diabetic'
  | 'Nut Allergy'
  | 'Lactose Intolerant';

export interface MealCard {
  card_id: string; // e.g. "MC-2026-001"
  card_number: string; // RFID / Barcode e.g. "CARD-883902"
  student_id: number;
  student_name: string;
  admission_no: string;
  class_name: string;
  campus_id: string;
  meal_plan: MealPlanType;
  dietary_requirements: DietaryType;
  medical_notes?: string;
  status: 'active' | 'suspended' | 'lost' | 'expired';
  payment_status?: 'paid' | 'unpaid' | 'partial'; // Meal fee payment status for paid learners
  paid_through_date?: string;
  balance_meals?: number; // For finite passes or unlimited if undefined
  issued_date: string;
  expiry_date: string;
}

export interface WeeklyMealMarkingRecord {
  record_id: string;
  week_start: string; // YYYY-MM-DD (Monday)
  card_id: string;
  student_id: number;
  days: {
    mon: boolean;
    tue: boolean;
    wed: boolean;
    thu: boolean;
    fri: boolean;
    sat?: boolean;
    sun?: boolean;
  };
  marked_by?: string;
  updated_at?: string;
  campus_id?: string;
}

export interface MealLog {
  log_id: string;
  card_id: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  meal_type: 'Breakfast' | 'Lunch' | 'Dinner' | 'Tea / Snack';
  timestamp: string;
  campus_id: string;
  status: 'served' | 'flagged' | 'dietary_alert';
  dietary_alert?: string;
  server_name: string;
}

// --- HOSTEL & BOARDING HOUSES ---
export interface HostelBed {
  bed_number: string; // e.g. "B-01", "B-02"
  status: 'occupied' | 'vacant' | 'maintenance';
  student_id?: number;
  student_name?: string;
  admission_no?: string;
  class_name?: string;
}

export interface HostelRoom {
  room_id: string;
  block_id: string;
  room_number: string; // e.g. "Room 101", "Dorm A-2"
  floor: string; // e.g. "Ground Floor", "1st Floor"
  capacity: number;
  beds: HostelBed[];
  campus_id?: string;
}

export interface HostelBlock {
  block_id: string; // e.g. "HB-01"
  name: string; // e.g. "Nelson Mandela Senior Boys Hall"
  code: string; // e.g. "NMH-B"
  campus_id: string;
  gender: 'Boys' | 'Girls' | 'Junior Boys' | 'Junior Girls' | 'Mixed';
  total_rooms: number;
  total_capacity: number;
  warden_name: string;
  warden_phone: string;
  status: 'operational' | 'maintenance';
  description?: string;
}

export interface HostelAllocation {
  allocation_id: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  gender: 'Male' | 'Female' | 'Other';
  class_name: string;
  block_id: string;
  block_name: string;
  room_number: string;
  bed_number: string;
  campus_id: string;
  allocated_date: string;
  status: 'active' | 'checked_out' | 'exeat_leave';
  emergency_contact: string;
  notes?: string;
}

export interface ExeatPermit {
  exeat_id: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  class_name: string;
  block_name: string;
  room_number: string;
  reason: string;
  departure_date: string;
  return_date: string;
  status: 'approved' | 'departed' | 'returned' | 'overdue';
  approved_by: string;
  parent_contact: string;
  campus_id?: string;
  created_at: string;
}

// --- SCHOOL & NATIONAL CALENDAR ---
export type CalendarEventType =
  | 'national_holiday'
  | 'term_dates'
  | 'exam_period'
  | 'midterm_break'
  | 'school_event'
  | 'sports_cultural'
  | 'teacher_conference';

export interface SchoolCalendarEvent {
  event_id: string;
  title: string;
  description: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  event_type: CalendarEventType;
  is_national: boolean;
  term_label?: string;
  location?: string;
  audience: 'all' | 'teachers' | 'students' | 'parents';
  synced_with_national: boolean;
  color?: string;
  campus_id?: string;
  created_by?: string;
  updated_at?: string;
}

// --- NOTICE BOARD (SCHOOL-WIDE & CLASS-SPECIFIC) ---
export type NoticeCategory =
  | 'academic'
  | 'administrative'
  | 'sports_extracurricular'
  | 'examination'
  | 'fees_financial'
  | 'emergency_alert';

export type NoticePriority = 'urgent' | 'high' | 'normal';

export interface SchoolNotice {
  notice_id: string;
  title: string;
  content: string;
  category: NoticeCategory;
  priority: NoticePriority;
  target_type: 'everyone' | 'class' | 'parent';
  target_class_id?: number | null; // null for everyone, or specific class_id
  target_class_name?: string;
  target_parent_id?: number | null; // Specific parent user id when target_type === 'parent'
  target_parent_name?: string;
  target_student_id?: number | null; // Optional child student_id linked to that parent
  target_student_name?: string;
  author_name: string;
  author_role: string;
  is_pinned: boolean;
  attachment_name?: string;
  term?: string;
  academic_year?: string;
  campus_id?: string;
  created_at: string;
  expires_at?: string;
}

// --- HOMEWORK, NOTES, BOOKS & LEARNING RESOURCES ---
export type LearningMaterialType = 'homework' | 'notes' | 'document' | 'past_paper' | 'book' | 'syllabus' | 'study_module';

export interface LearningMaterial {
  material_id: string;
  title: string;
  description: string;
  type: LearningMaterialType;
  subject: string;
  class_id: number;
  class_name?: string;
  teacher_id: number;
  teacher_name: string;
  due_date?: string; // YYYY-MM-DD for homework
  max_points?: number; // e.g. 20 or 100
  attachment_name?: string; // e.g. "Algebra_Revision_Notes.pdf"
  attachment_size?: string; // e.g. "1.8 MB"
  attachment_data?: string; // text content or data url for download/preview
  attachment_type?: string; // 'application/pdf', 'application/msword', 'image/png'
  moe_zambia_curriculum_code?: string; // e.g. "ECZ-MAT-4024"
  moe_zambia_textbook_ref?: string; // e.g. "ZEPH Progress in Mathematics Grade 11, Ch. 4"
  linked_topic_id?: string; // Distance learning study topic ID
  linked_exam_id?: string; // End-of-module proctored CBT exam ID
  require_study_before_exam?: boolean; // Require learner to study module before unlocking end-of-module exam
  extracted_text?: string; // Readable text extracted from uploaded document for study view
  module_sections?: SyllabusNoteSection[]; // Structured study sections generated from module
  campus_id?: string;
  created_at: string;
  academic_year?: string;
  term?: string;
}

export interface CourseworkFeedbackComment {
  comment_id: string;
  author_user_id?: number;
  author_name: string;
  author_role: string;
  text: string;
  created_at: string;
}

export interface StudentHomeworkSubmission {
  submission_id: string;
  material_id: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  submitted_at: string;
  submission_text?: string;
  attachment_name?: string;
  attachment_size?: string;
  attachment_data?: string;
  status: 'submitted' | 'graded' | 'needs_revision' | 'resubmitted';
  grade?: string;
  score?: number;
  teacher_feedback?: string;
  feedback_comments?: CourseworkFeedbackComment[];
  revision_count?: number;
  campus_id?: string;
}

// --- ONLINE COMPUTER-BASED EXAM (CBT) & MARKING ---
export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer';

export interface OnlineExamQuestion {
  question_id: string;
  question_text: string;
  question_type: QuestionType;
  points: number;
  options?: string[]; // e.g. ["A", "B", "C", "D"]
  correct_answer: string; // "A" / "B" / "True" / "False" / model answer
  auto_mark_short_answer?: boolean; // Whether one-word / short answers auto-mark against correct_answer
  explanation?: string;
  syllabus_unit?: string; // Interpreted syllabus unit/topic this question tests
  learning_outcome?: string; // Specific syllabus learning outcome assessed
}

export interface SyllabusInterpretedUnit {
  unit_title: string;
  sub_topics: string[];
  learning_outcomes: string[];
  core_competencies: string[];
  key_terms: string[];
  cognitive_focus: 'recall' | 'understanding' | 'application' | 'analysis';
  suggested_question_count: number;
}

export interface SyllabusInterpretation {
  detected_title: string;
  detected_subject: string;
  detected_grade_level: string;
  curriculum_code?: string;
  executive_summary: string;
  extracted_text_digest?: string;
  units: SyllabusInterpretedUnit[];
  recommended_assessment: {
    suggested_test_title: string;
    suggested_duration_minutes: number;
    recommended_mix: 'mixed' | 'mcq_only' | 'objective_and_theory';
    recommended_difficulty: 'foundation' | 'standard' | 'ecz_exam';
    teaching_notes: string;
  };
  source_label: string;
}

export type RedoRequestStatus = 'none' | 'pending' | 'approved' | 'rejected';

export type CheatingViolationType =
  | 'tab_switch'
  | 'window_blur'
  | 'window_minimized'
  | 'fullscreen_exit'
  | 'camera_off'
  | 'camera_blocked'
  | 'virtual_camera'
  | 'no_face_detected'
  | 'multiple_faces_detected'
  | 'static_camera_feed'
  | 'microphone_off'
  | 'microphone_noise'
  | 'copy_paste_attempt'
  | 'ai_paste_injection'
  | 'context_menu'
  | 'devtools_shortcut'
  | 'devtools_open'
  | 'multi_tab_session'
  | 'multiple_monitors'
  | 'print_or_capture_attempt'
  | 'tampering_detected';

export interface ExamCheatingIncident {
  incident_id: string;
  type: CheatingViolationType;
  severity?: 'critical' | 'high' | 'medium';
  timestamp: string;
  question_index?: number;
  question_number?: number;
  question_id?: string;
  question_changed_to?: string;
  snapshot_data_url?: string;
  details: string;
}

export interface OnlineExam {
  exam_id: string;
  title: string;
  subject: string;
  class_id: number;
  class_name?: string;
  duration_minutes: number;
  total_marks: number;
  passing_percentage: number;
  instructions: string;
  status: 'draft' | 'published' | 'closed';
  allow_retake?: boolean; // Whether learners can re-do / retake the test online (defaults to true)
  require_redo_approval?: boolean; // Whether learner redo requires teacher approval (defaults to true)
  shuffle_questions?: boolean; // Randomize question sequence per learner/attempt
  shuffle_options?: boolean; // Randomize multiple-choice option order per learner/attempt
  show_results_immediately?: boolean; // Show instant scorecard on submission (defaults to true)
  proctoring_enabled?: boolean; // Enable anti-cheating monitor during live sitting (defaults to true)
  require_camera_proctoring?: boolean; // Require live webcam monitoring during exam (defaults to true when proctoring is enabled)
  require_microphone_proctoring?: boolean; // Require open microphone audio monitoring during exam (defaults to true when proctoring is enabled)
  enforce_fullscreen?: boolean; // Lock exam in fullscreen and block minimizing/resizing (defaults to true when proctoring is enabled)
  change_question_on_red_flag?: boolean; // Automatically swap/change active question whenever any red flag triggers (defaults to true)
  max_cheating_warnings?: number; // Number of warnings allowed before auto-submission/flagging (defaults to 3)
  auto_submit_on_cheating?: boolean; // Auto-submit test if learner exceeds max_cheating_warnings (defaults to true)
  start_date?: string;
  end_date?: string;
  created_by: string;
  created_at: string;
  term?: string;
  topic_id?: string; // Linked syllabus focus topic
  topic_title?: string;
  campus_id?: string;
  questions: OnlineExamQuestion[];
  reserve_questions?: OnlineExamQuestion[]; // Extra reserve questions used when swapping on red flags
}

export interface QuestionGradingDetail {
  score: number;
  max_score: number;
  auto_marked: boolean;
  teacher_feedback?: string;
}

export interface OnlineExamSubmission {
  submission_id: string;
  exam_id: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  class_id: number;
  class_name?: string;
  campus_id?: string;
  started_at: string;
  submitted_at: string;
  time_spent_seconds: number;
  attempt_number?: number;
  answers: Record<string, string>; // question_id -> student answer
  question_scores: Record<string, QuestionGradingDetail>;
  presented_questions?: OnlineExamQuestion[]; // Actual questions taken by student (tracks red-flag swaps)
  question_swaps_count?: number;
  camera_verified?: boolean;
  microphone_verified?: boolean;
  auto_score: number;
  manual_score: number;
  total_score: number;
  percentage: number;
  status: 'submitted' | 'marked';
  marked_by?: string;
  marked_at?: string;
  teacher_general_feedback?: string;
  redo_request_status?: RedoRequestStatus;
  redo_request_reason?: string;
  redo_requested_at?: string;
  redo_reviewed_by?: string;
  redo_reviewed_at?: string;
  redo_teacher_note?: string;
  integrity_status?: 'clean' | 'warning' | 'flagged';
  integrity_risk_score?: number;
  critical_violations_count?: number;
  cheating_violations_count?: number;
  tab_switch_count?: number;
  copy_paste_attempts?: number;
  cheating_incidents?: ExamCheatingIncident[];
  auto_submitted_for_cheating?: boolean;
}

// --- SYLLABUS TOPICS, STUDY NOTES & LEARNER TEST PIPELINE ---
export interface SyllabusNoteSection {
  section_id: string;
  title: string;
  content: string;
  key_points?: string[];
  examples?: { problem: string; solution: string }[];
}

export interface SyllabusNoteData {
  overview: string;
  sections: SyllabusNoteSection[];
  key_formulas?: string[];
  important_definitions?: { term: string; definition: string }[];
  summary_takeaways?: string[];
  study_tips?: string;
  last_updated?: string;
}

export type TopicFocusStatus = 'current_focus' | 'upcoming' | 'completed';

export interface SyllabusFocusTopic {
  topic_id: string;
  subject: string;
  class_id: number;
  class_name: string;
  title: string;
  syllabus_code: string; // e.g. "ECZ-MAT-F2-04" or "CAM-0580-03"
  term: string;
  academic_year: string;
  teacher_id: number;
  teacher_name: string;
  focus_status: TopicFocusStatus;
  focus_start_date: string;
  focus_end_date: string;
  target_test_date: string;
  learning_objectives: string[];
  key_competencies: string[];
  summary: string;
  notes: SyllabusNoteData;
  linked_exam_id?: string; // ID of the Online CBT Test that learners write after studying!
  linked_material_id?: string; // Distance learning uploaded module ID
  attachment_name?: string;
  attachment_size?: string;
  attachment_data?: string;
  attachment_type?: string;
  extracted_text?: string; // Extracted full readable text of the uploaded module
  require_study_before_exam?: boolean; // Require learners to complete module study before launching end-of-module exam
  moe_zambia_resource_id?: string; // Link to Ministry of Education Zambia publication/syllabus
  moe_zambia_curriculum_code?: string; // e.g. "ECZ-MAT-4024", "CDC-ZECF-G11"
  moe_zambia_textbook_ref?: string; // e.g. "ZEPH Progress in Mathematics Grade 11, Ch. 4, pp. 78-95"
  campus_id?: string;
  created_at: string;
  updated_at: string;
}

export interface StudentTopicProgress {
  progress_id: string;
  student_id: number;
  topic_id: string;
  status: 'not_started' | 'studying' | 'studied' | 'tested';
  completed_sections?: string[];
  notes_read_at?: string;
  last_studied_at?: string;
  test_score?: number;
  test_percentage?: number;
  test_status?: 'pending' | 'passed' | 'needs_revision';
  test_submission_id?: string;
  marked_at?: string;
  campus_id?: string;
}

export interface SyllabusCatalogItem {
  catalog_id: string;
  subject: string;
  division: 'ECE' | 'PRIMARY' | 'SECONDARY';
  grade_levels: string[]; // e.g. ["Form 1", "Form 2", "Grade 8", "Grade 9"]
  syllabus_code: string;
  unit_name: string;
  topic_title: string;
  learning_objectives: string[];
  key_competencies: string[];
  sample_notes: SyllabusNoteData;
  sample_questions: OnlineExamQuestion[];
  moe_zambia_resource_id?: string;
  moe_zambia_textbook_ref?: string;
}

// --- MINISTRY OF EDUCATION ZAMBIA: PUBLICATIONS, BOOKS, JOURNALS & CURRICULA ---
export type ZambiaResourceType =
  | 'syllabus'               // CDC Official Syllabus (e.g., Mathematics 4024, Biology 5090)
  | 'curriculum_framework'  // ZECF Framework (ECE, Primary, Junior, Senior Secondary)
  | 'approved_book'         // Ministry / ZEPH Approved Textbook
  | 'academic_journal'      // Zambia Journal of Education (ZAJE) / Educational Research
  | 'policy_document'       // MoE Strategic Plans, Educating Our Future, CA Guidelines
  | 'ecz_past_paper'        // ECZ Exam Papers & Marking Schemes
  | 'teachers_guide';       // Official CDC Teacher's Implementation Guide

export type ZambiaEducationLevel =
  | 'early_childhood'   // ECE (Nursery & Reception)
  | 'primary'           // Grades 1 - 7
  | 'junior_secondary'  // Grades 8 - 9 (JSSLE)
  | 'senior_secondary'  // Grades 10 - 12 (School Certificate / GCE)
  | 'tertiary_teacher'  // Teacher Education / Technical (TEVETA / Colleges)
  | 'all_levels';

export interface ZambiaPublicationItem {
  id: string;
  title: string;
  resource_type: ZambiaResourceType;
  education_level: ZambiaEducationLevel;
  subject: string;
  grade_levels: string[]; // e.g. ["Grade 10", "Grade 11", "Grade 12"]
  publication_year: number;
  publisher: string; // "Ministry of Education Zambia", "Curriculum Development Centre (CDC)", "Examinations Council of Zambia (ECZ)", "Zambia Educational Publishing House (ZEPH)", etc.
  official_code?: string; // e.g. "ECZ-4024", "CDC-ZECF-2023", "ZAJE-VOL24-ISS2", "ISBN 9982-01-445-8"
  author_or_institution: string; // e.g. "Curriculum Development Centre, Lusaka", "Examinations Council of Zambia"
  edition?: string; // e.g. "Revised Competency Edition", "Vol. 24 No. 2"
  isbn_or_issn?: string;
  status: 'official_approved' | 'prescribed' | 'supplementary' | 'reference_only';
  description: string;
  table_of_contents?: string[];
  sample_extract?: {
    chapter_or_article: string;
    content: string;
    key_takeaways: string[];
    curriculum_relevance?: string;
    pedagogical_guidance?: string;
  };
  key_competencies_covered?: string[];
  recommended_for_teachers?: boolean;
  recommended_for_pupils?: boolean;
  ecz_examination_link?: string; // e.g. "ECZ School Certificate Papers 1 & 2"
  file_format: 'PDF Document' | 'Curriculum Syllabus Book' | 'Journal Publication' | 'Specimen Paper';
  file_size?: string;
  attachment_name?: string;
  attachment_size?: string;
  attachment_data?: string;
  external_url?: string;
}

// --- VIDEO CONFERENCING & LIVE ONLINE LESSONS ---
export type LiveLessonProvider = 'built_in_webrtc' | 'jitsi_meet' | 'external_link';
export type LiveLessonStatus = 'scheduled' | 'live' | 'ended';
export type LiveMeetingType = 'class_lesson' | 'staff_meeting' | 'parent_meeting' | 'all_school';

export interface LiveLesson {
  lesson_id: string;
  meeting_type?: LiveMeetingType;
  title: string;
  subject: string;
  class_id: number;
  class_name?: string;
  teacher_id?: number;
  host_user_id?: number;
  teacher_name: string;
  scheduled_date: string; // YYYY-MM-DD
  start_time: string; // HH:mm
  duration_minutes: number;
  status: LiveLessonStatus;
  provider: LiveLessonProvider;
  room_code: string;
  external_url?: string;
  notes?: string;
  allow_student_camera?: boolean;
  allow_student_mic?: boolean;
  allow_student_screen_share?: boolean;
  allow_student_whiteboard?: boolean;
  allow_whiteboard_view?: boolean;
  allow_chat?: boolean;
  require_join_approval?: boolean;
  started_at?: string;
  ended_at?: string;
  term?: string;
  academic_year?: string;
  campus_id?: string;
  created_at: string;
}

export interface LiveLessonJoinRequest {
  request_key: string; // `${lesson_id}::${user_id}`
  request_id?: string;
  lesson_id: string;
  user_id: number;
  student_id?: number;
  requester_name: string;
  student_name?: string;
  requester_role: string;
  admission_no?: string;
  class_id?: number;
  class_name?: string;
  status: 'pending' | 'approved' | 'rejected';
  requested_at: string;
  reviewed_at?: string;
  reviewed_by?: string;
  campus_id?: string;
}

export interface LiveLessonAttendance {
  attendance_key: string; // `${lesson_id}::${student_id}`
  lesson_id: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  class_id: number;
  joined_at: string;
  last_seen_at?: string;
  campus_id?: string;
}

export interface PasswordResetRequest {
  request_id: string;
  user_id?: number;
  username: string;
  email?: string;
  role: UserRole | string;
  source?: 'login_portal' | 'parent_portal';
  requested_by_user_id?: number;
  requested_by_name?: string;
  target_student_id?: number;
  target_student_name?: string;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  requested_at: string;
  resolved_at?: string;
  resolved_by?: string;
  admin_note?: string;
  campus_id?: string;
}

export interface GradeResourceAttachment {
  attachment_id: string;
  resource_id: string;
  source_kind: 'zambia_publication' | 'learning_material';
  title: string;
  subject: string;
  resource_type: string;
  official_code?: string;
  class_id: number | 'all';
  class_name: string;
  attached_by: string;
  attached_at: string;
  notes?: string;
  campus_id?: string;
}

export type WhiteboardTool =
  | 'pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'text'
  | 'eraser';

export type WhiteboardBackground = 'blank' | 'grid' | 'lined' | 'chalkboard';

export interface WhiteboardItem {
  id: string;
  kind: 'stroke' | 'shape' | 'text';
  tool: WhiteboardTool;
  color: string;
  strokeWidth: number;
  opacity?: number;
  points?: number[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  radius?: number;
  text?: string;
  fontSize?: number;
  authorId?: number;
  authorName?: string;
  createdAt?: string;
}

export interface WhiteboardSnapshot {
  isOpen: boolean;
  allowPupilDraw: boolean;
  background: WhiteboardBackground;
  items: WhiteboardItem[];
}

export interface SharedWhiteboardConfig {
  authorized_for_students: boolean;
  allow_student_draw: boolean;
  authorized_by?: string;
  background: WhiteboardBackground;
  items: WhiteboardItem[];
  updated_at?: string;
}

export interface LoginAuditEntry {
  log_id: string;
  user_id?: number;
  username: string;
  display_name?: string;
  role: string;
  status: 'success' | 'failed';
  portal: 'node' | 'php' | 'offline';
  ip_address?: string;
  user_agent?: string;
  campus_id?: string;
  timestamp: string;
}

export type ResultDownloadActionType =
  | 'single_pdf'
  | 'class_folder_zip'
  | 'batch_pdf'
  | 'print_slip'
  | 'csv_spreadsheet'
  | 'cbt_csv';

export interface ResultDownloadLogEntry {
  log_id: string;
  downloaded_by_user_id?: number;
  downloaded_by_username: string;
  downloaded_by_name?: string;
  downloaded_by_role: string;
  action_type: ResultDownloadActionType;
  target_student_id?: number;
  target_student_name?: string;
  target_admission_no?: string;
  target_class_name?: string;
  student_count?: number;
  term: string;
  details?: string;
  campus_id?: string;
  timestamp: string;
}

// --- JOLLY PHONICS STEP-BY-STEP READING PLAN ---
export interface JollyPhonicsSoundItem {
  grapheme: string;
  phoneme_cue: string;
  speech_text: string;
  anchor_word?: string;
  story_cue: string;
  action_guide: string;
  formation_tip: string;
  example_words: string[];
  practice_words?: JollyPhonicsBlendWord[];
  short_sentences?: string[];
}

export interface JollyPhonicsBlendWord {
  word: string;
  segments: string[];
  meaning_cue: string;
}

export interface JollyPhonicsQuickCheckItem {
  question_id: string;
  prompt: string;
  speak_word: string;
  speak_phoneme?: string;
  options: string[];
  correct_option: string;
}

export interface JollyPhonicsStep {
  step_number: number;
  mastery_stage: 1 | 2 | 3 | 4;
  group_label: string;
  title: string;
  objective: string;
  sounds: JollyPhonicsSoundItem[];
  blending_words: JollyPhonicsBlendWord[];
  tricky_words: string[];
  decodable_sentences: string[];
  quick_checks: JollyPhonicsQuickCheckItem[];
}

export interface MasteryReadingComprehensionQuestion {
  question_id: string;
  prompt: string;
  options: string[];
  correct_option: string;
}

export interface MasteryReadingStage {
  stage_number: 1 | 2 | 3 | 4;
  title: string;
  badge_title: string;
  step_range: [number, number];
  summary: string;
  focus_skills: string[];
  target_wpm: number;
  passage_title: string;
  passage_paragraphs: string[];
  key_vocabulary: string[];
  comprehension_questions: MasteryReadingComprehensionQuestion[];
}

export interface JollyPhonicsLearnerPlan {
  plan_id: string;
  student_id: number;
  class_id: number;
  unlocked: boolean;
  unlocked_up_to_step: number;
  current_step: number;
  completed_steps: number[];
  mastered_sounds: string[];
  step_check_scores?: Record<number, number>;
  mastered_reading_stages?: number[];
  stage_check_scores?: Record<number, number>;
  word_builder_words?: string[];
  teacher_note?: string;
  unlocked_by_teacher_id?: number;
  unlocked_by_name?: string;
  unlocked_at?: string;
  last_practiced_at?: string;
  campus_id?: string;
}

export type AdmissionStatus = 'pending' | 'reviewed' | 'accepted' | 'enrolled' | 'waitlisted' | 'rejected';

export interface StudentAdmission {
  admission_id: string;
  application_no: string;
  first_name: string;
  last_name: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  applying_class_id: number;
  applying_class_name?: string;
  campus_id?: string;
  guardian_name: string;
  guardian_phone: string;
  guardian_email?: string;
  previous_school?: string;
  address?: string;
  blood_group?: string;
  medical_notes?: string;
  application_date: string;
  status: AdmissionStatus;
  review_notes?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  enrolled_student_id?: number;
  enrolled_admission_no?: string;
  entrance_exam_status?: 'pending' | 'completed';
  entrance_exam_band?: string;
  entrance_exam_band_label?: string;
  entrance_exam_score?: number;
  entrance_exam_total?: number;
  entrance_exam_percentage?: number;
  entrance_exam_reading_score?: number;
  entrance_exam_reading_total?: number;
  entrance_exam_reading_percentage?: number;
  entrance_exam_calculation_score?: number;
  entrance_exam_calculation_total?: number;
  entrance_exam_calculation_percentage?: number;
  entrance_exam_passed?: boolean;
  entrance_exam_recommendation?: string;
  entrance_exam_completed_at?: string;
  entrance_exam_answers?: Array<{
    question_id: string;
    section: 'reading' | 'calculation';
    answer: string;
    is_correct: boolean;
    points_earned: number;
    points_possible: number;
  }>;
}

export type PaymentChannel =
  | 'Cash'
  | 'MTN Mobile Money'
  | 'Airtel Money'
  | 'Zamtel Kwacha'
  | 'Bank Transfer / EFT'
  | 'Online Card Checkout'
  | 'Cheque';

export interface FeeStructureItem {
  item_name: string;
  amount: number;
}

export interface FeeStructure {
  structure_id: string;
  name: string;
  class_id: number | 'all';
  class_name?: string;
  section_division?: SectionDivision | 'ALL';
  term: string;
  academic_year: string;
  due_date: string;
  items: FeeStructureItem[];
  total_amount: number;
  currency_code: string;
  status: 'active' | 'archived';
  campus_id?: string;
  created_at: string;
}

export interface FeeTransaction {
  transaction_id: string;
  fee_id: number;
  student_id: number;
  student_name: string;
  admission_no: string;
  class_name?: string;
  invoice_title: string;
  term: string;
  amount: number;
  currency_code: string;
  payment_channel: PaymentChannel;
  reference_no: string;
  payer_phone_or_account?: string;
  recorded_by: string;
  notes?: string;
  campus_id?: string;
  timestamp: string;
  qb_synced?: boolean;
  is_voided?: boolean;
  void_reason?: string;
  voided_by?: string;
  voided_at?: string;
}

export interface FeeReminderRecord {
  reminder_id: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  class_name?: string;
  parent_id?: number | null;
  parent_name?: string;
  parent_contact?: string;
  outstanding_amount: number;
  channel: 'Portal Notice' | 'SMS' | 'WhatsApp' | 'Email';
  message: string;
  sent_by: string;
  sent_at: string;
  term: string;
  campus_id?: string;
}

export interface StaffPayrollProfile {
  profile_id: string;
  employee_id?: string;
  teacher_id?: number;
  user_id?: number;
  employee_name: string;
  employee_code: string;
  role_title: string;
  department_name?: string;
  nrc_number?: string;
  tpin_number?: string;
  napsa_number?: string;
  nhima_number?: string;
  payment_method: 'Bank Transfer' | 'MTN Mobile Money' | 'Airtel Money' | 'Zamtel Kwacha' | 'Cash';
  account_or_mobile: string;
  bank_name?: string;
  basic_salary: number;
  housing_allowance: number;
  transport_allowance: number;
  responsibility_allowance: number;
  napsa_deduction: number;
  nhima_deduction: number;
  paye_tax: number;
  other_deductions: number;
  campus_id?: string;
  updated_at: string;
}

export interface PayslipRecord {
  payslip_id: string;
  profile_id: string;
  employee_id?: string;
  user_id?: number;
  teacher_id?: number;
  employee_name: string;
  employee_code: string;
  role_title: string;
  department_name?: string;
  pay_period: string;
  basic_salary: number;
  housing_allowance: number;
  transport_allowance: number;
  responsibility_allowance: number;
  gross_pay: number;
  napsa_deduction: number;
  nhima_deduction: number;
  paye_tax: number;
  other_deductions: number;
  total_deductions: number;
  net_pay: number;
  payment_method: string;
  account_or_mobile: string;
  reference_no?: string;
  status: 'draft' | 'processed' | 'paid';
  paid_at?: string;
  processed_by: string;
  campus_id?: string;
  created_at: string;
  qb_synced?: boolean;
}

export interface FinanceGatewaySettings {
  currency_code: string;
  currency_symbol: string;
  mtn_momo_enabled: boolean;
  mtn_momo_merchant_code: string;
  mtn_momo_account_name: string;
  airtel_money_enabled: boolean;
  airtel_money_merchant_code: string;
  airtel_money_account_name: string;
  zamtel_kwacha_enabled: boolean;
  zamtel_kwacha_merchant_code: string;
  online_card_enabled: boolean;
  online_checkout_label: string;
  bank_name: string;
  bank_account_number: string;
  bank_branch: string;
  quickbooks_company_name: string;
  quickbooks_edition: 'QuickBooks Online' | 'QuickBooks Desktop (IIF)';
  quickbooks_tuition_income_account: string;
  quickbooks_cash_bank_account: string;
  quickbooks_mobile_money_account: string;
  quickbooks_payroll_expense_account: string;
  quickbooks_napsa_liability_account: string;
  last_qb_sync_at?: string;
  zra_enabled?: boolean;
  zra_tpin?: string;
  zra_branch_id?: string;
  zra_device_serial?: string;
  zra_auto_fiscalize_pos?: boolean;
  quickbooks_connected_realm_id?: string;
  quickbooks_oauth_connected_at?: string;
}

export interface QuickBooksSyncLog {
  sync_id: string;
  format: 'QuickBooks Online CSV' | 'QuickBooks Desktop IIF' | 'QuickBooks Journal Sync';
  transactions_count: number;
  payslips_count: number;
  total_amount_zmw: number;
  synced_by: string;
  campus_id?: string;
  timestamp: string;
  notes?: string;
}

export type SchoolExpenseCategory =
  | 'Salaries & Allowances'
  | 'Utilities & Internet'
  | 'Maintenance & Repairs'
  | 'Stationery & Exam Printing'
  | 'Fuel & Transport'
  | 'Feeding & Boarding'
  | 'ICT & Lab Supplies'
  | 'Petty Cash & General';

export interface SchoolExpenseRecord {
  expense_id: string;
  title: string;
  category: SchoolExpenseCategory;
  amount: number;
  expense_date: string;
  payment_method: 'Cash' | 'Petty Cash' | 'Bank Transfer / EFT' | 'MTN Mobile Money' | 'Airtel Money' | 'Zamtel Kwacha' | 'Cheque';
  vendor_name?: string;
  reference_no?: string;
  term: string;
  academic_year: string;
  recorded_by: string;
  notes?: string;
  campus_id?: string;
  created_at: string;
}

export interface MobileMoneyVerification {
  verification_id: string;
  fee_id: number;
  student_id: number;
  student_name: string;
  channel: 'MTN Mobile Money' | 'Airtel Money' | 'Zamtel Kwacha';
  reference_no: string;
  payer_phone: string;
  amount: number;
  status: 'pending_verification' | 'verified' | 'rejected';
  auto_unlocked_results?: boolean;
  verified_by: string;
  campus_id?: string;
  verified_at: string;
}

export interface TermRolloverLog {
  rollover_id: string;
  from_academic_year: string;
  from_term: string;
  to_academic_year: string;
  to_term: string;
  locked_completed_term: boolean;
  promoted_count: number;
  graduated_count: number;
  arrears_carried_count: number;
  arrears_carried_zmw?: number;
  invoices_generated_count: number;
  performed_by: string;
  campus_id?: string;
  performed_at: string;
  notes?: string;
}

// ---------------------------------------------------------------------------
// 2. COMMUNICATION AND COLLABORATION SUITE
// ---------------------------------------------------------------------------

export type CommunicationModuleKey =
  | 'sms_management'
  | 'email_notifications'
  | 'internal_messaging'
  | 'parent_communication'
  | 'news_management'
  | 'discussion_groups'
  | 'polls'
  | 'calendar'
  | 'reminders'
  | 'documents'
  | 'tasks';

export type CommunicationAudienceScope =
  | 'everyone'
  | 'staff'
  | 'teachers'
  | 'parents'
  | 'students'
  | 'class'
  | 'defaulters'
  | 'custom';

export interface SmsCampaignRecord {
  campaign_id: string;
  title: string;
  message: string;
  audience_scope: CommunicationAudienceScope;
  target_class_id?: number | null;
  target_class_name?: string;
  recipient_phones: string[];
  recipient_labels: string[];
  recipient_count: number;
  sms_segments: number;
  provider_status: 'sent' | 'partial' | 'logged_locally' | 'failed';
  provider_detail?: string;
  sent_by_user_id: number;
  sent_by_name: string;
  campus_id?: string;
  sent_at: string;
}

export interface EmailAlertRecord {
  alert_id: string;
  subject: string;
  body: string;
  category: 'General Alert' | 'Academic Update' | 'Fee Notice' | 'Emergency' | 'Event Invitation';
  audience_scope: CommunicationAudienceScope;
  target_class_id?: number | null;
  target_class_name?: string;
  recipient_emails: string[];
  recipient_count: number;
  delivery_status: 'sent' | 'partial' | 'logged_locally' | 'failed';
  delivery_detail?: string;
  sent_by_user_id: number;
  sent_by_name: string;
  campus_id?: string;
  sent_at: string;
}

export interface InternalMessage {
  message_id: string;
  thread_id: string;
  subject: string;
  body: string;
  sender_user_id: number;
  sender_name: string;
  sender_role: UserRole;
  recipient_user_ids: number[];
  recipient_names: string[];
  read_by_user_ids: number[];
  priority?: 'normal' | 'important';
  campus_id?: string;
  created_at: string;
}

export interface ParentTeacherMessage {
  message_id: string;
  student_id: number;
  student_name: string;
  class_name?: string;
  parent_user_id: number | null;
  parent_name: string;
  teacher_user_id?: number | null;
  teacher_name?: string;
  sender_user_id: number;
  sender_name: string;
  sender_role: UserRole;
  subject: string;
  body: string;
  read_by_user_ids: number[];
  campus_id?: string;
  created_at: string;
}

export type SchoolNewsCategory = 'Academic' | 'Sports' | 'Events' | 'Administration' | 'Community';

export interface SchoolNewsArticle {
  news_id: string;
  title: string;
  summary: string;
  content: string;
  category: SchoolNewsCategory;
  audience: 'everyone' | 'staff' | 'parents' | 'students';
  cover_image_url?: string;
  is_pinned: boolean;
  status: 'published' | 'draft';
  author_user_id: number;
  author_name: string;
  author_role: string;
  campus_id?: string;
  published_at: string;
  updated_at?: string;
}

export interface DiscussionGroup {
  group_id: string;
  name: string;
  description: string;
  audience: 'everyone' | 'staff' | 'teachers' | 'parents' | 'students' | 'class';
  target_class_id?: number | null;
  target_class_name?: string;
  created_by_user_id: number;
  created_by_name: string;
  member_user_ids?: number[];
  is_archived?: boolean;
  campus_id?: string;
  created_at: string;
}

export interface DiscussionPost {
  post_id: string;
  group_id: string;
  author_user_id: number;
  author_name: string;
  author_role: UserRole;
  content: string;
  parent_post_id?: string | null;
  is_pinned?: boolean;
  campus_id?: string;
  created_at: string;
}

export interface PollOption {
  option_id: string;
  label: string;
}

export interface PollVoteRecord {
  user_id: number;
  voter_name: string;
  voter_role: UserRole;
  option_ids: string[];
  voted_at: string;
}

export interface SchoolPoll {
  poll_id: string;
  question: string;
  description?: string;
  audience: 'everyone' | 'staff' | 'teachers' | 'parents' | 'students' | 'class';
  target_class_id?: number | null;
  allow_multiple: boolean;
  options: PollOption[];
  votes: PollVoteRecord[];
  status: 'open' | 'closed';
  closes_at?: string;
  created_by_user_id: number;
  created_by_name: string;
  campus_id?: string;
  created_at: string;
}

export interface EventReminder {
  reminder_id: string;
  title: string;
  notes?: string;
  remind_date: string;
  remind_time?: string;
  priority: 'normal' | 'high' | 'urgent';
  audience: 'personal' | 'everyone' | 'staff' | 'teachers' | 'parents' | 'students' | 'class';
  target_class_id?: number | null;
  linked_event_id?: string | null;
  linked_event_title?: string;
  created_by_user_id: number;
  created_by_name: string;
  completed_by_user_ids: number[];
  campus_id?: string;
  created_at: string;
}

export type SharedDocumentCategory = 'Policy' | 'Circular' | 'Form' | 'Academic' | 'Minutes' | 'Newsletter';

export interface SharedDocument {
  document_id: string;
  title: string;
  description?: string;
  category: SharedDocumentCategory;
  audience: 'everyone' | 'staff' | 'teachers' | 'parents' | 'students' | 'class';
  target_class_id?: number | null;
  target_class_name?: string;
  file_name: string;
  file_type: string;
  file_size_label: string;
  file_url: string;
  uploaded_by_user_id: number;
  uploaded_by_name: string;
  campus_id?: string;
  uploaded_at: string;
}

export type SchoolTaskStatus = 'todo' | 'in_progress' | 'completed';
export type SchoolTaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface SchoolTaskComment {
  comment_id: string;
  author_user_id: number;
  author_name: string;
  text: string;
  created_at: string;
}

export interface SchoolTask {
  task_id: string;
  title: string;
  description: string;
  priority: SchoolTaskPriority;
  status: SchoolTaskStatus;
  progress_pct: number;
  due_date: string;
  assignee_scope: 'user' | 'role' | 'class';
  assignee_user_ids: number[];
  assignee_names: string[];
  assignee_role?: UserRole;
  target_class_id?: number | null;
  target_class_name?: string;
  created_by_user_id: number;
  created_by_name: string;
  comments: SchoolTaskComment[];
  campus_id?: string;
  created_at: string;
  updated_at: string;
}

export interface CommunicationContact {
  user_id: number;
  display_name: string;
  username: string;
  role: UserRole;
  subtitle?: string;
  campus_id?: string;
}

// ---------------------------------------------------------------------------
// D. HUMAN RESOURCE MANAGEMENT SUITE
// ---------------------------------------------------------------------------

export type HrModuleKey =
  | 'hr_registration'
  | 'hr_profiles'
  | 'hr_attendance'
  | 'hr_leave'
  | 'hr_payroll'
  | 'hr_payslips'
  | 'hr_departments'
  | 'hr_subject_association'
  | 'hr_former_employees';

export type HrStaffCategory = 'Teaching' | 'Administrative' | 'Support';
export type HrEmploymentType = 'Full-Time' | 'Part-Time' | 'Contract' | 'Probation';
export type HrAttendanceStatus = 'present' | 'absent' | 'late' | 'on_leave' | 'half_day';
export type HrLeaveType =
  | 'Annual Leave'
  | 'Sick Leave'
  | 'Maternity / Paternity'
  | 'Study Leave'
  | 'Compassionate'
  | 'Unpaid Leave';
export type HrLeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type HrExitReason = 'Resigned' | 'Retired' | 'Contract Ended' | 'Transferred' | 'Terminated';

export interface HrDepartment {
  department_id: string;
  name: string;
  code: string;
  category: 'Academic' | 'Administrative' | 'Support';
  head_employee_id?: string;
  head_name?: string;
  office_location?: string;
  budget_code?: string;
  description?: string;
  campus_id?: string;
  created_at: string;
}

export interface HrEmployee {
  employee_id: string;
  employee_code: string;
  teacher_id?: number;
  user_id?: number;
  first_name: string;
  last_name: string;
  staff_category: HrStaffCategory;
  role_title: string;
  department_id?: string;
  department_name?: string;
  employment_type: HrEmploymentType;
  section_division?: SectionDivision | 'ALL';
  primary_subject?: string;
  qualification?: string;
  gender?: 'Male' | 'Female' | 'Other';
  dob?: string;
  nrc_number?: string;
  tpin_number?: string;
  napsa_number?: string;
  nhima_number?: string;
  phone: string;
  email: string;
  address?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  hire_date: string;
  bank_name?: string;
  account_or_mobile?: string;
  employment_status: 'active' | 'former';
  exit_date?: string;
  exit_reason?: HrExitReason;
  clearance_status?: 'Cleared' | 'Pending Handover';
  exit_notes?: string;
  former_teacher_snapshot?: Teacher;
  campus_id?: string;
  created_at: string;
  updated_at: string;
}

export interface HrAttendanceRecord {
  record_id: string;
  employee_id: string;
  user_id?: number;
  employee_code: string;
  employee_name: string;
  department_name?: string;
  date: string;
  status: HrAttendanceStatus;
  check_in_time?: string;
  check_out_time?: string;
  remarks?: string;
  recorded_by: string;
  campus_id?: string;
  updated_at: string;
}

export interface HrLeaveRequest {
  leave_id: string;
  employee_id: string;
  user_id?: number;
  employee_code: string;
  employee_name: string;
  department_name?: string;
  leave_type: HrLeaveType;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
  status: HrLeaveStatus;
  reviewed_by?: string;
  reviewer_notes?: string;
  reviewed_at?: string;
  campus_id?: string;
  created_at: string;
}

// ---------------------------------------------------------------------------
// E. STUDENT SERVICES, FEE REFUNDS & OTHER SERVICES SUITE
// ---------------------------------------------------------------------------

export interface FeeRefundRecord {
  refund_id: string;
  fee_id: number;
  student_id: number;
  student_name: string;
  admission_no: string;
  amount: number;
  reason: string;
  method: PaymentChannel | 'Bank Transfer' | 'Cashier Office';
  reference: string;
  status: 'processed' | 'pending' | 'cancelled';
  term: string;
  refunded_by: string;
  campus_id?: string;
  refunded_at: string;
}

export type DisciplineCategory =
  | 'Conduct'
  | 'Attendance'
  | 'Academic Integrity'
  | 'Uniform & Dress Code'
  | 'Merit / Commendation';

export type DisciplineSeverity = 'Low' | 'Moderate' | 'High' | 'Commendation';

export interface DisciplineRecord {
  discipline_id: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  class_id: number;
  class_name: string;
  incident_date: string;
  category: DisciplineCategory;
  severity: DisciplineSeverity;
  title: string;
  description: string;
  action_taken: string;
  parent_notified: boolean;
  status: 'open' | 'resolved';
  recorded_by_user_id: number;
  recorded_by_name: string;
  campus_id?: string;
  created_at: string;
}

export interface LibraryBook {
  book_id: string;
  isbn: string;
  title: string;
  author: string;
  category: string;
  shelf_code: string;
  division?: SectionDivision | 'ALL';
  total_copies: number;
  available_copies: number;
  campus_id?: string;
  created_at: string;
}

export interface LibraryLoan {
  loan_id: string;
  book_id: string;
  book_title: string;
  isbn: string;
  borrower_type: 'student' | 'staff';
  student_id?: number;
  user_id?: number;
  borrower_name: string;
  borrower_code: string;
  issue_date: string;
  due_date: string;
  return_date?: string;
  status: 'borrowed' | 'returned' | 'overdue';
  fine_zmw?: number;
  issued_by: string;
  campus_id?: string;
}

export interface PlacementRecord {
  placement_id: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  graduation_year: string;
  pathway: 'University' | 'College / TVET' | 'Vocational' | 'A-Level / Bridging' | 'Employment';
  institution_name: string;
  program_name: string;
  scholarship_status: 'Full Scholarship' | 'Partial Aid' | 'Bursary' | 'Self-Sponsored';
  status: 'Confirmed' | 'Pending Offer' | 'Enrolled';
  counselor_notes?: string;
  campus_id?: string;
  created_at: string;
}

export interface InventoryItem {
  item_id: string;
  asset_code: string;
  name: string;
  category:
    | 'IT & ICT'
    | 'Science Lab'
    | 'Furniture'
    | 'Sports'
    | 'Textbooks'
    | 'Facilities'
    | 'Uniforms'
    | 'Stationery & Bookshop'
    | 'Tuckshop & Canteen'
    | 'Medical & Clinic';
  location: string;
  quantity: number;
  min_threshold: number;
  unit_cost_zmw: number;
  selling_price_zmw?: number;
  pos_enabled?: boolean;
  tax_category?: 'exempt' | 'standard_vat' | 'zero_rated';
  sku_barcode?: string;
  condition: 'Good' | 'Needs Repair' | 'Damaged' | 'Retired';
  custodian_name?: string;
  campus_id?: string;
  updated_at: string;
}

export interface GalleryPhoto {
  photo_id: string;
  caption: string;
  data_url?: string;
  accent_tone?: string;
  added_at: string;
}

export interface GalleryAlbum {
  album_id: string;
  title: string;
  category: 'Events' | 'Academics' | 'Sports' | 'Campus Life' | 'Graduation';
  event_date: string;
  description: string;
  audience: 'everyone' | 'parents' | 'students' | 'staff';
  status: 'published' | 'draft';
  photos: GalleryPhoto[];
  created_by_name: string;
  campus_id?: string;
  created_at: string;
}

export type FeeAdjustmentKind =
  | 'scholarship'
  | 'bursary'
  | 'waiver'
  | 'sibling_discount'
  | 'opening_balance'
  | 'credit_note';

export interface FeeAdjustmentRecord {
  adjustment_id: string;
  fee_id?: number;
  student_id: number;
  student_name: string;
  kind: FeeAdjustmentKind;
  amount: number;
  percentage?: number;
  reason: string;
  term: string;
  campus_id?: string;
  applied_by: string;
  applied_at: string;
}

export interface FeeInstallmentTranche {
  tranche_id: string;
  label: string;
  due_date: string;
  amount: number;
  paid_amount: number;
  status: 'pending' | 'partial' | 'paid';
}

export interface FeeInstallmentPlan {
  plan_id: string;
  fee_id: number;
  student_id: number;
  student_name: string;
  total_amount: number;
  frequency: 'Weekly' | 'Monthly' | 'Mid-Term Split' | 'Custom';
  tranches: FeeInstallmentTranche[];
  campus_id?: string;
  created_by: string;
  created_at: string;
}

export interface BankStatementLine {
  line_id: string;
  date: string;
  description: string;
  reference: string;
  amount: number;
  matched_transaction_id?: string;
  matched_student_name?: string;
  status: 'matched' | 'unmatched';
  campus_id?: string;
}

export interface PtmSlot {
  slot_id: string;
  teacher_id?: number;
  teacher_user_id?: number;
  teacher_name: string;
  date: string;
  start_time: string;
  end_time: string;
  venue: string;
  campus_id?: string;
  booked_by_parent_id?: number | null;
  booked_by_parent_name?: string;
  student_id?: number | null;
  student_name?: string;
  notes?: string;
  status: 'available' | 'booked' | 'completed' | 'cancelled';
}

export interface LessonRecording {
  recording_id: string;
  lesson_id: string;
  title: string;
  subject: string;
  class_id?: number;
  class_name?: string;
  teacher_name: string;
  video_url: string;
  mime_type?: string;
  duration_seconds: number;
  recorded_by_user_id: number;
  recorded_at: string;
  campus_id?: string;
}

// --- CLINIC / SICKBAY & HEALTH ---
export interface ClinicMedicationItem {
  medication_id: string;
  name: string;
  dosage_form: 'Tablet' | 'Syrup' | 'Ointment' | 'Bandage / Dressing' | 'Inhaler / Emergency' | 'Drops';
  unit: string;
  stock_quantity: number;
  reorder_level: number;
  expiry_date?: string;
  notes?: string;
  campus_id?: string;
  updated_at: string;
}

export interface ClinicVisitRecord {
  visit_id: string;
  pass_number: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  class_name: string;
  visit_date: string;
  check_in_time: string;
  check_out_time?: string;
  symptoms: string;
  temperature_c?: number;
  blood_pressure?: string;
  diagnosis?: string;
  medication_id?: string;
  medication_name?: string;
  quantity_dispensed?: number;
  dosage_instructions?: string;
  disposition: 'Treated & Returned to Class' | 'Resting in Sickbay' | 'Sent Home (Guardian Pickup)' | 'Referred to Hospital / Clinic';
  parent_notified: boolean;
  parent_notified_channel?: string;
  attended_by: string;
  notes?: string;
  campus_id?: string;
  updated_at: string;
}

// --- STORE POS & PROCUREMENT ---
export interface PosSaleItem {
  item_id: string;
  name: string;
  category: InventoryItem['category'];
  quantity: number;
  unit_price_zmw: number;
  tax_category: 'exempt' | 'standard_vat' | 'zero_rated';
  vat_amount_zmw: number;
  line_total_zmw: number;
}

export interface PosSaleRecord {
  sale_id: string;
  receipt_no: string;
  sold_at: string;
  store_desk: 'Uniform Store' | 'Bookshop' | 'Tuckshop' | 'General POS';
  student_id?: number | null;
  buyer_name: string;
  admission_no?: string;
  items: PosSaleItem[];
  subtotal_zmw: number;
  vat_total_zmw: number;
  total_zmw: number;
  payment_method: 'Cash' | 'MTN Mobile Money' | 'Airtel Money' | 'Zamtel Kwacha' | 'Student Fee Ledger';
  reference_no?: string;
  billed_fee_id?: number;
  zra_invoice_id?: string;
  zra_receipt_no?: string;
  served_by: string;
  campus_id?: string;
  updated_at: string;
}

export interface ProcurementSupplier {
  supplier_id: string;
  name: string;
  category: string;
  tpin?: string;
  contact_person: string;
  phone: string;
  email?: string;
  address?: string;
  payment_terms?: string;
  status: 'active' | 'inactive';
  campus_id?: string;
  updated_at: string;
}

export interface PurchaseOrderItem {
  inventory_item_id?: string;
  item_name: string;
  category: InventoryItem['category'];
  quantity_ordered: number;
  unit_cost_zmw: number;
  line_total_zmw: number;
}

export interface PurchaseOrderRecord {
  po_id: string;
  po_number: string;
  supplier_id: string;
  supplier_name: string;
  order_date: string;
  expected_date?: string;
  received_date?: string;
  items: PurchaseOrderItem[];
  total_amount_zmw: number;
  status: 'Draft' | 'Submitted' | 'Approved' | 'Received' | 'Cancelled';
  expense_recorded?: boolean;
  requested_by: string;
  approved_by?: string;
  notes?: string;
  campus_id?: string;
  updated_at: string;
}

// --- GATE VISITOR, GUARDIAN PICKUP, HARDWARE ATTENDANCE & GPS TELEMATICS ---
export interface VisitorLogRecord {
  visitor_id: string;
  badge_no: string;
  full_name: string;
  nrc_or_id_no: string;
  phone: string;
  purpose: 'Parent Consultation' | 'Fee Payment / Bursary' | 'Supplier / Delivery' | 'Ministry / Inspector' | 'Contractor' | 'Other';
  host_person?: string;
  student_id?: number;
  student_name?: string;
  vehicle_reg?: string;
  time_in: string;
  time_out?: string;
  status: 'checked_in' | 'checked_out';
  logged_by: string;
  notes?: string;
  campus_id?: string;
  updated_at: string;
}

export interface GuardianPickupLog {
  pickup_id: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  class_name: string;
  pickup_person_name: string;
  pickup_person_phone: string;
  relationship: 'Primary Parent / Guardian' | 'Co-Guardian' | 'Authorized Escort' | 'School Bus';
  verification_method: 'Guardian Registry Match' | 'NRC & Phone Verified' | 'Passcode / QR Match' | 'Admin Override';
  authorized_match: boolean;
  picked_up_at: string;
  verified_by: string;
  notes?: string;
  campus_id?: string;
  updated_at: string;
}

export interface HardwareAttendanceEvent {
  event_id: string;
  source: 'USB RFID Reader' | 'QR Gate Pass' | 'Biometric Terminal' | 'Mobile Scanner';
  device_id: string;
  identifier: string;
  student_id?: number;
  student_name?: string;
  admission_no?: string;
  status_recorded: AttendanceStatus;
  matched: boolean;
  timestamp: string;
  campus_id?: string;
  updated_at: string;
}

export interface TransportGpsPing {
  ping_id: string;
  vehicle_id: string;
  registration_number: string;
  route_name?: string;
  latitude: number;
  longitude: number;
  speed_kmh: number;
  status: 'En Route' | 'At School Gate' | 'Stopped / Boarding' | 'Idle';
  driver_note?: string;
  recorded_at: string;
  campus_id?: string;
  updated_at: string;
}

// --- ZRA SMART INVOICE, WHATSAPP, AUTO ALERTS & USSD ---
export interface ZraFiscalInvoiceRecord {
  fiscal_id: string;
  source_type: 'fee_transaction' | 'pos_sale' | 'manual_invoice';
  source_id: string;
  customer_name: string;
  customer_tpin?: string;
  tpin: string;
  branch_id: string;
  device_serial: string;
  zra_receipt_no: string;
  fiscal_signature: string;
  qr_verification_url: string;
  subtotal_zmw: number;
  vat_amount_zmw: number;
  total_zmw: number;
  tax_summary: Array<{ tax_category: 'exempt' | 'standard_vat' | 'zero_rated'; taxable_zmw: number; vat_zmw: number }>;
  transmission_mode: 'live_vsdc' | 'sandbox_preview';
  status: 'fiscalized' | 'queued' | 'failed';
  issued_at: string;
  issued_by: string;
  campus_id?: string;
  updated_at: string;
}

export interface WhatsAppCampaignRecord {
  campaign_id: string;
  title: string;
  recipient_group: string;
  recipient_phones: string[];
  recipient_count: number;
  message_body: string;
  template_name?: string;
  provider_mode: 'meta_cloud_api' | 'preview_queue';
  status: 'sent' | 'queued' | 'partial_failed';
  delivered_count: number;
  sent_by: string;
  sent_at: string;
  campus_id?: string;
  updated_at: string;
}

export interface AutoAlertLogRecord {
  alert_id: string;
  trigger: 'on_absent' | 'on_fee_receipt' | 'clinic_visit';
  student_id: number;
  student_name: string;
  recipient_name: string;
  recipient_phone: string;
  channel: 'SMS / Internal Alert' | 'WhatsApp + SMS' | 'Internal Parent Inbox';
  message: string;
  status: 'dispatched' | 'logged_locally';
  created_at: string;
  campus_id?: string;
  updated_at: string;
}

export interface UssdSessionLogRecord {
  session_id: string;
  phone_number: string;
  service_code: string;
  input_text: string;
  response_text: string;
  student_admission_no?: string;
  campus_id?: string;
  created_at: string;
}


