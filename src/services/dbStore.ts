import {
  User,
  UserRole,
  Student,
  Teacher,
  SchoolClass,
  AttendanceRecord,
  MarkRecord,
  FeeRecord,
  SubjectAssignment,
  TimetableEntry,
  TimetablePeriodSlot,
  TimetableSlotType,
  AttendanceStatus,
  Exam,
  ExamMark,
  GradingScaleRule,
  AssessmentColumn,
  SubjectScoreRecord,
  ResultLockConfig,
  TermResultLockState,
  StudentResultLock,
  StudentLockCategory,
  SubjectDefinition,
  StudentElectiveAssignment,
  SystemInfo,
  TransportVehicle,
  TransportRoute,
  StudentTransportAssignment,
  AcademicPathway,
  AcademicBatch,
  SubjectCombinationBatch,
  SchoolSection,
  AcademicYear,
  GraduationBatchRecord,
  UserPrivileges,
  SchoolCampus,
  CurriculumSystem,
  MealCard,
  MealLog,
  HostelBlock,
  HostelRoom,
  HostelAllocation,
  ExeatPermit,
  SchoolFacilities,
  SchoolCalendarEvent,
  SchoolNotice,
  WeeklyMealMarkingRecord,
  LearningMaterial,
  StudentHomeworkSubmission,
  OnlineExam,
  OnlineExamQuestion,
  OnlineExamSubmission,
  ExamCheatingIncident,
  QuestionGradingDetail,
  RolePermissionsConfig,
  SyllabusFocusTopic,
  StudentTopicProgress,
  SyllabusCatalogItem,
  TopicFocusStatus,
  ZambiaPublicationItem,
  ZambiaResourceType,
  ZambiaEducationLevel,
  ReportCardLayoutConfig,
  MarksCalculationCriteria,
  TermReportRowsConfig,
  ReportCardColumnConfig,
  SecondaryReportColumnConfig,
  LiveLesson,
  LiveLessonAttendance,
  LiveLessonJoinRequest,
  LiveLessonStatus,
  LiveMeetingType,
  SharedWhiteboardConfig,
  PasswordResetRequest,
  GradeResourceAttachment,
  SectionDivision,
  LoginAuditEntry,
  ResultDownloadLogEntry,
  ResultDownloadActionType,
  GradingPolicyRule,
  JollyPhonicsLearnerPlan,
  StudentAdmission,
  AdmissionStatus,
  PaymentChannel,
  FeeStructure,
  FeeStructureItem,
  FeeTransaction,
  FeeReminderRecord,
  StaffPayrollProfile,
  PayslipRecord,
  FinanceGatewaySettings,
  QuickBooksSyncLog,
  SmsCampaignRecord,
  EmailAlertRecord,
  InternalMessage,
  ParentTeacherMessage,
  SchoolNewsArticle,
  DiscussionGroup,
  DiscussionPost,
  SchoolPoll,
  EventReminder,
  SharedDocument,
  SchoolTask,
  SchoolTaskStatus,
  CommunicationContact,
  HrDepartment,
  HrEmployee,
  HrAttendanceRecord,
  HrLeaveRequest,
  HrAttendanceStatus,
  HrLeaveStatus,
  HrExitReason,
  HrStaffCategory,
  HrEmploymentType,
  FeeRefundRecord,
  DisciplineRecord,
  DisciplineCategory,
  DisciplineSeverity,
  LibraryBook,
  LibraryLoan,
  PlacementRecord,
  InventoryItem,
  GalleryAlbum,
  GalleryPhoto,
  SchoolExpenseCategory,
  SchoolExpenseRecord,
  MobileMoneyVerification,
  TermRolloverLog,
  DeletedClassArchiveRecord,
  RecoverableClassCandidate,
  RolePresetKey,
  FeeAdjustmentRecord,
  FeeAdjustmentKind,
  FeeInstallmentPlan,
  BankStatementLine,
  PtmSlot,
  LessonRecording,
  CourseworkFeedbackComment,
  ClinicMedicationItem,
  ClinicVisitRecord,
  PosSaleItem,
  PosSaleRecord,
  ProcurementSupplier,
  PurchaseOrderItem,
  PurchaseOrderRecord,
  VisitorLogRecord,
  GuardianPickupLog,
  HardwareAttendanceEvent,
  TransportGpsPing,
  ZraFiscalInvoiceRecord,
  WhatsAppCampaignRecord,
  AutoAlertLogRecord,
  UssdSessionLogRecord,
} from '../types';
import {
  resolveEffectiveCampusId,
  filterRecordsByCampus,
  filterRecordsStrictlyByTenant,
  hasCrossCampusAuthority,
  stampTenantOwnership,
  CampusScopedUserLike,
} from '../utils/campusScope';
import {
  mergeStateCollectionsRecordLevel,
  enqueueMutationDeduped,
  OfflineMutation,
} from '../utils/syncMerge';
import {
  computeDoubleEntryLedger,
  parseBankStatementCsv,
  reconcileBankStatementLines,
} from '../utils/financeLedger';
import {
  computeZraTaxBreakdown,
  matchStudentByIdentifier,
} from '../utils/zraAndUssd';
import {
  resolveApplicantGradeBand,
  getFullEntranceExamPaper,
  stripEntranceExamPaper,
  validateCompulsoryExamAnswers,
  gradeEntranceExamSubmission,
  PublicEntranceExamPaper,
  EntranceExamGradeResult,
} from '../utils/entranceExam';
import {
  detectTimetableConflicts,
  autoScheduleClassConflictFree,
  TimetableConflict,
} from '../utils/timetableSolver';
import { DEFAULT_REPORT_CARD_LAYOUT, normalizeReportCardLayout } from './reportSizing';
import {
  DEFAULT_MARKS_CALCULATION_CRITERIA,
  normalizeMarksCalculationCriteria,
  isEndOfTermColumn,
  isEndOfTermDns,
  computeContinuousAssessmentPct,
  computeRawSubjectMarks,
  computeSubjectMarksFromCriteria,
  formatReportTotalNote,
  convertScoreBetweenScales,
  convertPercentTo150,
  resolveUse150Scale,
} from './marksCriteria';
import {
  INITIAL_CAMPUSES,
  INITIAL_USERS,
  INITIAL_CLASSES,
  INITIAL_BATCHES,
  INITIAL_TEACHERS,
  INITIAL_STUDENTS,
  INITIAL_ASSIGNMENTS,
  INITIAL_ATTENDANCE,
  INITIAL_MARKS,
  INITIAL_FEES,
  INITIAL_TIMETABLE,
  INITIAL_EXAMS,
  INITIAL_EXAM_MARKS,
  DEFAULT_GRADING_SCALE,
  DEFAULT_ASSESSMENT_COLUMNS,
  DEFAULT_RESULT_LOCK,
  DEFAULT_SUBJECTS,
  DEFAULT_ELECTIVE_ASSIGNMENTS,
  DEFAULT_SUBJECT_SCORES,
  DEFAULT_SYSTEM_INFO,
  DEFAULT_VEHICLES,
  DEFAULT_ROUTES,
  DEFAULT_TRANSPORT_ASSIGNMENTS,
  DEFAULT_ACADEMIC_PATHWAYS,
  DEFAULT_SUBJECT_COMBINATIONS,
  DEFAULT_SCHOOL_SECTIONS,
  DEFAULT_ACADEMIC_YEARS,
  DEFAULT_GRADUATION_RECORDS,
  SUPERADMIN_DEFAULT_PRIVILEGES,
  ADMIN_DEFAULT_PRIVILEGES,
  HEADTEACHER_DEFAULT_PRIVILEGES,
  DEPUTY_HEADTEACHER_DEFAULT_PRIVILEGES,
  SENIOR_TEACHER_DEFAULT_PRIVILEGES,
  TEACHER_DEFAULT_PRIVILEGES,
  STUDENT_DEFAULT_PRIVILEGES,
  PARENT_DEFAULT_PRIVILEGES,
  OPERATIONAL_ROLE_PRESETS,
  DEFAULT_ROLE_PERMISSIONS,
  INITIAL_MEAL_CARDS,
  INITIAL_MEAL_LOGS,
  INITIAL_HOSTEL_BLOCKS,
  INITIAL_HOSTEL_ROOMS,
  INITIAL_HOSTEL_ALLOCATIONS,
  INITIAL_EXEAT_PERMITS,
  INITIAL_CALENDAR_EVENTS,
  INITIAL_NOTICES,
  INITIAL_WEEKLY_MEAL_MARKING,
  NATIONAL_CALENDAR_EVENTS_TEMPLATE,
  INITIAL_LEARNING_MATERIALS,
  INITIAL_HOMEWORK_SUBMISSIONS,
  DEFAULT_ONLINE_EXAMS,
  DEFAULT_ONLINE_SUBMISSIONS,
} from '../data/initialData';
type SyllabusDataModule = typeof import('../data/syllabusData');
type ZambiaCurriculumModule = typeof import('../data/zambiaCurriculumData');

let cachedSyllabusModule: SyllabusDataModule | null = null;
let syllabusLoadPromise: Promise<SyllabusDataModule> | null = null;
let cachedZambiaModule: ZambiaCurriculumModule | null = null;
let zambiaLoadPromise: Promise<ZambiaCurriculumModule> | null = null;

const normalizeExamText = (val: string | undefined | null): string =>
  String(val ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

export const resolveObjectiveOptionIndex = (
  options: string[] | undefined,
  rawAnswer: string | undefined | null
): number => {
  const cleaned = String(rawAnswer ?? '').trim();
  if (!cleaned || !Array.isArray(options) || options.length === 0) return -1;

  const normAns = normalizeExamText(cleaned);
  // 1. Exact option text match
  const exactIdx = options.findIndex((opt) => normalizeExamText(opt) === normAns && normAns !== '');
  if (exactIdx !== -1) return exactIdx;

  // 2. Match "A", "B", "A.", "A)", "Option A", "Choice A"
  const letterMatch = cleaned.match(/^(?:option|choice)?\s*([a-z])(?:\s*[.):\-])?$/i);
  if (letterMatch) {
    const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length) return idx;
  }

  // 3. Match "A. option text" or "A) option text" prefix
  const prefixedMatch = cleaned.match(/^([a-z])\s*[.):\-]\s*(.+)$/i);
  if (prefixedMatch) {
    const letterIdx = prefixedMatch[1].toUpperCase().charCodeAt(0) - 65;
    const textIdx = options.findIndex((opt) => normalizeExamText(opt) === normalizeExamText(prefixedMatch[2]));
    if (textIdx !== -1) return textIdx;
    if (letterIdx >= 0 && letterIdx < options.length) return letterIdx;
  }

  return -1;
};

export const normalizeQuestionCorrectAnswer = (q: OnlineExamQuestion): OnlineExamQuestion => {
  if (q.question_type === 'multiple_choice' && Array.isArray(q.options)) {
    const trimmedOpts = q.options.map((o) => String(o ?? '').trim());
    const idx = resolveObjectiveOptionIndex(trimmedOpts, q.correct_answer);
    return {
      ...q,
      options: trimmedOpts,
      correct_answer: idx !== -1 && trimmedOpts[idx] ? trimmedOpts[idx] : String(q.correct_answer ?? '').trim(),
    };
  }
  if (q.question_type === 'true_false') {
    const norm = normalizeExamText(q.correct_answer);
    const canonical =
      norm === 'false' || norm === 'f' ? 'False' : norm === 'true' || norm === 't' ? 'True' : String(q.correct_answer ?? 'True').trim();
    return {
      ...q,
      options: ['True', 'False'],
      correct_answer: canonical,
    };
  }
  return q;
};

const normalizeShortAnswerToken = (val: string | undefined | null): string =>
  String(val ?? '')
    .trim()
    .replace(/^(?:answer|ans)\s*[:\-]\s*/i, '')
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .replace(/[.,!?;:]+$/g, '')
    .replace(/[-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const extractShortAnswerVariants = (rawModelAnswer: string | undefined | null): string[] => {
  const raw = String(rawModelAnswer ?? '').trim();
  if (!raw) return [];
  const parts = /[|/;]/.test(raw)
    ? raw.split(/[|/;]/)
    : raw.includes(',') && raw.split(',').every((p) => p.trim().length > 0 && p.trim().length <= 35)
    ? raw.split(',')
    : [raw];
  return parts.map((p) => normalizeShortAnswerToken(p)).filter(Boolean);
};

export const canAutoMarkShortAnswer = (q: OnlineExamQuestion): boolean => {
  if (q.question_type !== 'short_answer') return false;
  if (q.auto_mark_short_answer === false) return false;
  const variants = extractShortAnswerVariants(q.correct_answer);
  if (variants.length === 0) return false;
  if (q.auto_mark_short_answer === true) return true;
  return variants.every((v) => v.length <= 60 && v.split(' ').length <= 6);
};

export const isObjectiveAnswerCorrect = (
  q: OnlineExamQuestion,
  rawStudentAns: string | undefined | null
): boolean => {
  const studentNorm = normalizeExamText(rawStudentAns);
  const correctNorm = normalizeExamText(q.correct_answer);
  if (!studentNorm || !correctNorm) return false;

  if (q.question_type === 'short_answer') {
    const studentToken = normalizeShortAnswerToken(rawStudentAns);
    if (!studentToken) return false;
    const variants = extractShortAnswerVariants(q.correct_answer);
    if (variants.includes(studentToken)) return true;
    if (/^-?\d+(?:\.\d+)?$/.test(studentToken)) {
      const studentNum = Number(studentToken);
      return variants.some((v) => /^-?\d+(?:\.\d+)?$/.test(v) && Number(v) === studentNum);
    }
    return false;
  }

  if (studentNorm === correctNorm) return true;

  if (q.question_type === 'true_false') {
    const mapTf = (v: string) => (v === 't' || v === 'true' ? 'true' : v === 'f' || v === 'false' ? 'false' : v);
    return mapTf(studentNorm) === mapTf(correctNorm);
  }

  if (q.question_type === 'multiple_choice' && Array.isArray(q.options) && q.options.length > 0) {
    const studentIdx = resolveObjectiveOptionIndex(q.options, rawStudentAns);
    const correctIdx = resolveObjectiveOptionIndex(q.options, q.correct_answer);
    if (studentIdx !== -1 && correctIdx !== -1) {
      if (studentIdx === correctIdx) return true;
      const studentOptText = normalizeExamText(q.options[studentIdx]);
      const correctOptText = normalizeExamText(q.options[correctIdx]);
      return studentOptText !== '' && studentOptText === correctOptText;
    }
  }

  return false;
};

export const formatObjectiveAnswerDisplay = (
  q: OnlineExamQuestion,
  rawAns: string | undefined | null
): string => {
  const cleaned = String(rawAns ?? '').trim();
  if (!cleaned) return '(No Answer)';
  if (q.question_type === 'multiple_choice' && Array.isArray(q.options) && q.options.length > 0) {
    const idx = resolveObjectiveOptionIndex(q.options, cleaned);
    if (idx !== -1 && q.options[idx]) {
      const letter = String.fromCharCode(65 + idx);
      return `${letter}. ${q.options[idx]}`;
    }
  }
  return cleaned;
};

export const DEFAULT_TIMETABLE_SLOTS: TimetablePeriodSlot[] = [
  { period: 1, label: 'Period 1', start: '08:00', end: '08:45', slot_type: 'lesson' },
  { period: 2, label: 'Period 2', start: '08:45', end: '09:30', slot_type: 'lesson' },
  { period: 101, label: 'Morning Break', start: '09:30', end: '09:45', slot_type: 'break' },
  { period: 3, label: 'Period 3', start: '09:45', end: '10:30', slot_type: 'lesson' },
  { period: 4, label: 'Period 4', start: '10:30', end: '11:15', slot_type: 'lesson' },
  { period: 5, label: 'Period 5', start: '11:30', end: '12:15', slot_type: 'lesson' },
  { period: 6, label: 'Period 6', start: '12:15', end: '13:00', slot_type: 'lesson' },
  { period: 102, label: 'Lunch Break', start: '13:00', end: '14:00', slot_type: 'lunch' },
  { period: 7, label: 'Period 7', start: '14:00', end: '14:45', slot_type: 'lesson' },
];

interface DbState {
  users: User[];
  campuses: SchoolCampus[];
  campuses_migrated_single?: boolean;
  active_campus_id: string; // 'all' or specific campus_id
  classes: SchoolClass[];
  classes_migrated_v2?: boolean;
  deleted_classes?: DeletedClassArchiveRecord[];
  batches: AcademicBatch[];
  teachers: Teacher[];
  students: Student[];
  academic_years: AcademicYear[];
  subject_assignments: SubjectAssignment[];
  attendance: AttendanceRecord[];
  marks: MarkRecord[];
  fees: FeeRecord[];
  timetable: TimetableEntry[];
  exams: Exam[];
  exam_marks: ExamMark[];
  grading_scales: GradingScaleRule[];
  assessment_columns: AssessmentColumn[];
  assessment_columns_customized?: boolean;
  result_lock: ResultLockConfig;
  subjects: SubjectDefinition[];
  student_electives: StudentElectiveAssignment[];
  subject_scores: SubjectScoreRecord[];
  system_info: SystemInfo;
  vehicles: TransportVehicle[];
  routes: TransportRoute[];
  transport_assignments: StudentTransportAssignment[];
  academic_pathways: AcademicPathway[];
  subject_combinations: SubjectCombinationBatch[];
  school_sections: SchoolSection[];
  graduation_records: GraduationBatchRecord[];
  meal_cards: MealCard[];
  meal_logs: MealLog[];
  weekly_meal_marking: WeeklyMealMarkingRecord[];
  hostel_blocks: HostelBlock[];
  hostel_rooms: HostelRoom[];
  hostel_allocations: HostelAllocation[];
  exeat_permits: ExeatPermit[];
  calendar_events: SchoolCalendarEvent[];
  notices: SchoolNotice[];
  learning_materials: LearningMaterial[];
  homework_submissions: StudentHomeworkSubmission[];
  online_exams: OnlineExam[];
  online_exam_submissions: OnlineExamSubmission[];
  syllabus_topics: SyllabusFocusTopic[];
  student_topic_progress: StudentTopicProgress[];
  role_permissions?: RolePermissionsConfig;
  rbac_strict_academics_v2?: boolean;
  rbac_strict_student_v1?: boolean;
  student_remarks?: Record<string, { teacher_comment?: string; head_comment?: string; days_present?: number; total_days?: number; conduct?: string }>;
  zambia_publications?: ZambiaPublicationItem[];
  grade_resource_attachments?: GradeResourceAttachment[];
  live_lessons?: LiveLesson[];
  live_lesson_attendance?: LiveLessonAttendance[];
  live_lesson_join_requests?: LiveLessonJoinRequest[];
  shared_whiteboard?: SharedWhiteboardConfig;
  password_reset_requests?: PasswordResetRequest[];
  login_audit_logs?: LoginAuditEntry[];
  result_download_logs?: ResultDownloadLogEntry[];
  jolly_phonics_plans?: JollyPhonicsLearnerPlan[];
  student_admissions?: StudentAdmission[];
  fee_structures?: FeeStructure[];
  fee_transactions?: FeeTransaction[];
  fee_reminders?: FeeReminderRecord[];
  staff_payroll_profiles?: StaffPayrollProfile[];
  payslips?: PayslipRecord[];
  finance_settings?: FinanceGatewaySettings;
  quickbooks_sync_logs?: QuickBooksSyncLog[];
  sms_campaigns?: SmsCampaignRecord[];
  email_alerts?: EmailAlertRecord[];
  internal_messages?: InternalMessage[];
  parent_teacher_messages?: ParentTeacherMessage[];
  school_news?: SchoolNewsArticle[];
  discussion_groups?: DiscussionGroup[];
  discussion_posts?: DiscussionPost[];
  polls?: SchoolPoll[];
  event_reminders?: EventReminder[];
  shared_documents?: SharedDocument[];
  school_tasks?: SchoolTask[];
  communication_contacts?: CommunicationContact[];
  hr_departments?: HrDepartment[];
  hr_employees?: HrEmployee[];
  hr_attendance?: HrAttendanceRecord[];
  hr_leave_requests?: HrLeaveRequest[];
  fee_refunds?: FeeRefundRecord[];
  discipline_records?: DisciplineRecord[];
  library_books?: LibraryBook[];
  library_loans?: LibraryLoan[];
  placement_records?: PlacementRecord[];
  inventory_items?: InventoryItem[];
  gallery_albums?: GalleryAlbum[];
  school_expenses?: SchoolExpenseRecord[];
  mobile_money_verifications?: MobileMoneyVerification[];
  term_rollover_logs?: TermRolloverLog[];
  fee_adjustments?: FeeAdjustmentRecord[];
  fee_installment_plans?: FeeInstallmentPlan[];
  bank_reconciliation_lines?: BankStatementLine[];
  ptm_slots?: PtmSlot[];
  lesson_recordings?: LessonRecording[];
  auto_sms_rules?: { on_absent?: boolean; on_fee_receipt?: boolean };
  clinic_medications?: ClinicMedicationItem[];
  clinic_visits?: ClinicVisitRecord[];
  pos_sales?: PosSaleRecord[];
  procurement_suppliers?: ProcurementSupplier[];
  purchase_orders?: PurchaseOrderRecord[];
  visitor_logs?: VisitorLogRecord[];
  guardian_pickup_logs?: GuardianPickupLog[];
  hardware_attendance_events?: HardwareAttendanceEvent[];
  transport_gps_pings?: TransportGpsPing[];
  zra_fiscal_invoices?: ZraFiscalInvoiceRecord[];
  whatsapp_campaigns?: WhatsAppCampaignRecord[];
  auto_alert_logs?: AutoAlertLogRecord[];
  ussd_session_logs?: UssdSessionLogRecord[];
}

const DEFAULT_FINANCE_GATEWAY_SETTINGS: FinanceGatewaySettings = {
  currency_code: 'ZMW',
  currency_symbol: 'K',
  mtn_momo_enabled: true,
  mtn_momo_merchant_code: 'MOMO-RYN-001',
  mtn_momo_account_name: 'School Bursary Collection',
  airtel_money_enabled: true,
  airtel_money_merchant_code: 'AIRTEL-RYN-001',
  airtel_money_account_name: 'School Fees Wallet',
  zamtel_kwacha_enabled: true,
  zamtel_kwacha_merchant_code: 'ZK-RYN-001',
  online_card_enabled: true,
  online_checkout_label: 'Visa / Mastercard / Zanaco Online Checkout',
  bank_name: 'Zanaco Commercial Bank',
  bank_account_number: '0042819900112',
  bank_branch: 'Lusaka Main Branch',
  quickbooks_company_name: 'School Institutional Accounts (ZMW)',
  quickbooks_edition: 'QuickBooks Online',
  quickbooks_tuition_income_account: '4000 · Tuition & School Fees Income',
  quickbooks_cash_bank_account: '1010 · Zanaco Main Bank & Bursary Cash',
  quickbooks_mobile_money_account: '1025 · Mobile Money Clearing (MTN/Airtel/Zamtel)',
  quickbooks_payroll_expense_account: '6100 · Staff Salaries & Allowances',
  quickbooks_napsa_liability_account: '2200 · NAPSA / NHIMA / PAYE Statutory Payable',
  zra_enabled: false,
  zra_tpin: '',
  zra_branch_id: '000',
  zra_device_serial: 'VSDC-RYN-001',
  zra_auto_fiscalize_pos: false,
};

const DEFAULT_HR_DEPARTMENTS: HrDepartment[] = [
  {
    department_id: 'dept_sci_math',
    name: 'Mathematics & Natural Sciences',
    code: 'DEPT-SCI',
    category: 'Academic',
    office_location: 'Science Block Room 2',
    budget_code: 'AC-101',
    description: 'Mathematics, Integrated Science, Biology, Chemistry, Physics & Computer Studies.',
    created_at: '2026-01-05T08:00:00.000Z',
  },
  {
    department_id: 'dept_lang_hum',
    name: 'Languages & Humanities',
    code: 'DEPT-HUM',
    category: 'Academic',
    office_location: 'Staffroom Wing B',
    budget_code: 'AC-102',
    description: 'English, Zambian Languages, Social Studies, Civic Education, History & Geography.',
    created_at: '2026-01-05T08:00:00.000Z',
  },
  {
    department_id: 'dept_ece_pri',
    name: 'Early Childhood & Primary',
    code: 'DEPT-ECE',
    category: 'Academic',
    office_location: 'Primary Pavilion',
    budget_code: 'AC-103',
    description: 'Nursery, Reception & Grades 1-7 foundational literacy, numeracy and Jolly Phonics.',
    created_at: '2026-01-05T08:00:00.000Z',
  },
  {
    department_id: 'dept_admin_fin',
    name: 'Administration & Bursary',
    code: 'DEPT-ADM',
    category: 'Administrative',
    office_location: 'Main Administration Block',
    budget_code: 'AD-201',
    description: 'School Leadership, Admissions, Accounts, Payroll and Registry Operations.',
    created_at: '2026-01-05T08:00:00.000Z',
  },
  {
    department_id: 'dept_support_ops',
    name: 'Campus Operations & Support',
    code: 'DEPT-OPS',
    category: 'Support',
    office_location: 'Estates & Transport Office',
    budget_code: 'OP-301',
    description: 'Transport, Boarding Hostels, Catering, ICT Maintenance and Campus Security.',
    created_at: '2026-01-05T08:00:00.000Z',
  },
];

const DEFAULT_LIBRARY_BOOKS: LibraryBook[] = [
  {
    book_id: 'lib_book_1',
    isbn: '978-9982-30-101-4',
    title: 'Zambia Senior Secondary Mathematics Grade 10–12',
    author: 'Curriculum Development Centre (CDC)',
    category: 'Mathematics',
    shelf_code: 'MAT-101',
    division: 'SECONDARY',
    total_copies: 25,
    available_copies: 25,
    created_at: '2026-01-10T08:00:00.000Z',
  },
  {
    book_id: 'lib_book_2',
    isbn: '978-9982-30-204-2',
    title: 'Integrated Science Pupil Book Grade 7',
    author: 'ZEPH Zambia',
    category: 'Science',
    shelf_code: 'SCI-204',
    division: 'PRIMARY',
    total_copies: 30,
    available_copies: 30,
    created_at: '2026-01-10T08:00:00.000Z',
  },
  {
    book_id: 'lib_book_3',
    isbn: '978-0-19-574102-8',
    title: 'New Comprehensive English Grammar & Composition',
    author: 'E. Banda & M. Phiri',
    category: 'Languages',
    shelf_code: 'ENG-112',
    division: 'ALL',
    total_copies: 18,
    available_copies: 18,
    created_at: '2026-01-10T08:00:00.000Z',
  },
  {
    book_id: 'lib_book_4',
    isbn: '978-9982-30-318-6',
    title: 'Civic Education & Zambian Governance',
    author: 'CDC Lusaka',
    category: 'Social Studies',
    shelf_code: 'CIV-305',
    division: 'SECONDARY',
    total_copies: 20,
    available_copies: 20,
    created_at: '2026-01-10T08:00:00.000Z',
  },
];

const DEFAULT_INVENTORY_ITEMS: InventoryItem[] = [
  {
    item_id: 'inv_1',
    asset_code: 'AST-ICT-001',
    name: 'Student Desktop Workstations (CBT Lab)',
    category: 'IT & ICT',
    location: 'Computer Lab A',
    quantity: 40,
    min_threshold: 10,
    unit_cost_zmw: 8500,
    condition: 'Good',
    custodian_name: 'ICT Department',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
  {
    item_id: 'inv_2',
    asset_code: 'AST-SCI-014',
    name: 'Compound Optical Microscopes',
    category: 'Science Lab',
    location: 'Biology & Chemistry Lab',
    quantity: 16,
    min_threshold: 6,
    unit_cost_zmw: 2950,
    condition: 'Good',
    custodian_name: 'Natural Sciences HOD',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
  {
    item_id: 'inv_3',
    asset_code: 'AST-FRN-088',
    name: 'Classroom Timber Desks & Chairs',
    category: 'Furniture',
    location: 'Classroom Blocks A–C',
    quantity: 320,
    min_threshold: 40,
    unit_cost_zmw: 950,
    condition: 'Good',
    custodian_name: 'Estates Office',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
  {
    item_id: 'inv_4',
    asset_code: 'UNI-BLZ-001',
    name: 'School Blazer with Embroidered Crest (M/L)',
    category: 'Uniforms',
    location: 'School Uniform Store',
    quantity: 45,
    min_threshold: 10,
    unit_cost_zmw: 220,
    selling_price_zmw: 350,
    pos_enabled: true,
    tax_category: 'standard_vat',
    sku_barcode: 'UNI-BLZ-001',
    condition: 'Good',
    custodian_name: 'Storekeeper',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
  {
    item_id: 'inv_5',
    asset_code: 'UNI-TIE-002',
    name: 'Striped House & School Necktie',
    category: 'Uniforms',
    location: 'School Uniform Store',
    quantity: 80,
    min_threshold: 15,
    unit_cost_zmw: 35,
    selling_price_zmw: 65,
    pos_enabled: true,
    tax_category: 'standard_vat',
    sku_barcode: 'UNI-TIE-002',
    condition: 'Good',
    custodian_name: 'Storekeeper',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
  {
    item_id: 'inv_6',
    asset_code: 'BKS-MAT-101',
    name: 'Hardcover A4 Counter Book (192 Pages)',
    category: 'Stationery & Bookshop',
    location: 'School Bookshop',
    quantity: 200,
    min_threshold: 30,
    unit_cost_zmw: 18,
    selling_price_zmw: 30,
    pos_enabled: true,
    tax_category: 'exempt',
    sku_barcode: 'BKS-MAT-101',
    condition: 'Good',
    custodian_name: 'Bookshop Desk',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
  {
    item_id: 'inv_7',
    asset_code: 'TCK-WTR-005',
    name: 'Bottled Mineral Water (500ml)',
    category: 'Tuckshop & Canteen',
    location: 'Campus Tuckshop',
    quantity: 120,
    min_threshold: 24,
    unit_cost_zmw: 4,
    selling_price_zmw: 8,
    pos_enabled: true,
    tax_category: 'standard_vat',
    sku_barcode: 'TCK-WTR-005',
    condition: 'Good',
    custodian_name: 'Tuckshop Cashier',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
];

const DEFAULT_CLINIC_MEDICATIONS: ClinicMedicationItem[] = [
  {
    medication_id: 'med_paracetamol',
    name: 'Paracetamol 500mg',
    dosage_form: 'Tablet',
    unit: 'tablets',
    stock_quantity: 200,
    reorder_level: 40,
    expiry_date: '2027-08-31',
    notes: 'For fever and mild headache; verify weight/age before dosing.',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
  {
    medication_id: 'med_ors',
    name: 'Oral Rehydration Salts (ORS)',
    dosage_form: 'Drops',
    unit: 'sachets',
    stock_quantity: 90,
    reorder_level: 20,
    expiry_date: '2027-11-30',
    notes: 'Dissolve 1 sachet in 1 litre clean boiled/bottled water.',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
  {
    medication_id: 'med_bandage',
    name: 'Sterile Dressing & Antiseptic Pack',
    dosage_form: 'Bandage / Dressing',
    unit: 'packs',
    stock_quantity: 45,
    reorder_level: 10,
    expiry_date: '2028-03-31',
    notes: 'First-aid sports & playground minor wound care.',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
];

const DEFAULT_PROCUREMENT_SUPPLIERS: ProcurementSupplier[] = [
  {
    supplier_id: 'sup_lusaka_textiles',
    name: 'Lusaka Schoolwear & Textiles Ltd',
    category: 'Uniforms & Sports Kits',
    tpin: '1002948102',
    contact_person: 'Chanda Mulenga',
    phone: '+260977112233',
    email: 'orders@lusakaschoolwear.zm',
    address: 'Cairo Road, Lusaka',
    payment_terms: 'Net 14 Days',
    status: 'active',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
  {
    supplier_id: 'sup_zambia_stationery',
    name: 'Copperbelt Academic Stationers',
    category: 'Stationery, Textbooks & Exam Paper',
    tpin: '1004810293',
    contact_person: 'Mutale Phiri',
    phone: '+260966554433',
    email: 'sales@cbstationers.zm',
    address: 'Ndola Light Industrial Area',
    payment_terms: 'Cash on Delivery / EFT',
    status: 'active',
    updated_at: '2026-02-01T08:00:00.000Z',
  },
];

const DEFAULT_GALLERY_ALBUMS: GalleryAlbum[] = [
  {
    album_id: 'gal_term_opening',
    title: 'Academic Term Opening Assembly & Honor Roll',
    category: 'Events',
    event_date: '2026-05-04',
    description: 'Highlights from the school assembly, prefect investiture, and term top-scholar awards.',
    audience: 'everyone',
    status: 'published',
    photos: [
      {
        photo_id: 'gp_1',
        caption: 'Headteacher addressing learners at the Term Opening Assembly',
        accent_tone: 'indigo',
        added_at: '2026-05-04T09:00:00.000Z',
      },
      {
        photo_id: 'gp_2',
        caption: 'Science & Mathematics Olympiad merit certificate winners',
        accent_tone: 'emerald',
        added_at: '2026-05-04T10:30:00.000Z',
      },
    ],
    created_by_name: 'School Administration',
    created_at: '2026-05-04T11:00:00.000Z',
  },
  {
    album_id: 'gal_sports_day',
    title: 'Inter-House Athletics & Netball Invitational',
    category: 'Sports',
    event_date: '2026-06-12',
    description: 'Annual inter-house track, football, and netball competitions on the main sports ground.',
    audience: 'everyone',
    status: 'published',
    photos: [
      {
        photo_id: 'gp_3',
        caption: '4x100m Senior Secondary relay finals',
        accent_tone: 'amber',
        added_at: '2026-06-12T14:00:00.000Z',
      },
    ],
    created_by_name: 'Sports & Co-Curricular Desk',
    created_at: '2026-06-12T16:00:00.000Z',
  },
];

const STORAGE_KEY = 'school_sms_clean_zambia_v13_official';

// Clear legacy cached demo data from older iterations
try {
  localStorage.removeItem('school_sms_clean_v1');
  localStorage.removeItem('school_sms_clean_v2');
  localStorage.removeItem('school_sms_clean_v3');
  localStorage.removeItem('school_sms_clean_v4_system_branding');
  localStorage.removeItem('school_sms_clean_v5_roles_hostel_meals');
  localStorage.removeItem('school_sms_clean_v6_cbt_online_exams');
  localStorage.removeItem('school_management_system_data');
} catch {
  // Ignore in non-browser or sandbox environments
}

const OFFLINE_QUEUE_KEY = 'ryn_offline_queue_v1';

class DatabaseStore {
  private state: DbState;
  private listeners: Set<() => void> = new Set();
  private queueListeners: Set<(count: number) => void> = new Set();
  private suppressAutoSync: boolean = false;
  private autoSyncCallback: (() => void) | null = null;
  private activeUserScope: CampusScopedUserLike | null = null;
  private offlineQueue: OfflineMutation[] = [];

  constructor() {
    this.state = this.loadState();
    this.offlineQueue = this.loadOfflineQueue();
    if (!this.state.campuses || this.state.campuses.length === 0) {
      this.state.campuses = [...INITIAL_CAMPUSES];
      this.persist();
    }
    if (!this.state.online_exams || this.state.online_exams.length === 0) {
      this.state.online_exams = [...DEFAULT_ONLINE_EXAMS];
      this.persist();
    }
    if (!this.state.online_exam_submissions) {
      this.state.online_exam_submissions = [...DEFAULT_ONLINE_SUBMISSIONS];
      this.persist();
    }
    if (!this.state.role_permissions) {
      this.state.role_permissions = JSON.parse(JSON.stringify(DEFAULT_ROLE_PERMISSIONS));
      this.persist();
    }
    if (!this.state.syllabus_topics) {
      this.state.syllabus_topics = [];
    }
    if (!this.state.student_topic_progress) {
      this.state.student_topic_progress = [];
    }
    if (!this.state.zambia_publications) {
      this.state.zambia_publications = [];
    }
    if (!this.state.academic_pathways || this.state.academic_pathways.length === 0) {
      this.state.academic_pathways = [...DEFAULT_ACADEMIC_PATHWAYS];
      this.persist();
    }
    this.ensureHrSeeded(true);
  }

  private ensureSyllabusDataLoaded(): void {
    if (cachedSyllabusModule || syllabusLoadPromise || typeof window === 'undefined') return;
    syllabusLoadPromise = import('../data/syllabusData')
      .then((mod) => {
        cachedSyllabusModule = mod;
        let changed = false;
        if (!this.state.syllabus_topics || this.state.syllabus_topics.length === 0) {
          this.state.syllabus_topics = [...mod.DEFAULT_SYLLABUS_FOCUS_TOPICS];
          changed = true;
        }
        if (!this.state.student_topic_progress || this.state.student_topic_progress.length === 0) {
          this.state.student_topic_progress = [...mod.DEFAULT_STUDENT_TOPIC_PROGRESS];
          changed = true;
        }
        if (this.state.online_exams) {
          mod.DEFAULT_TOPIC_ONLINE_EXAMS.forEach((topExam) => {
            if (!this.state.online_exams.some((e) => e.exam_id === topExam.exam_id)) {
              this.state.online_exams.push(topExam);
              changed = true;
            }
          });
        }
        if (changed) {
          this.persist();
        } else {
          this.notify();
        }
        return mod;
      })
      .finally(() => {
        syllabusLoadPromise = null;
      });
  }

  private ensureZambiaPublicationsLoaded(): void {
    if (cachedZambiaModule || zambiaLoadPromise || typeof window === 'undefined') return;
    zambiaLoadPromise = import('../data/zambiaCurriculumData')
      .then((mod) => {
        cachedZambiaModule = mod;
        if (!this.state.zambia_publications || this.state.zambia_publications.length === 0) {
          this.state.zambia_publications = [...mod.ZAMBIA_MINISTRY_PUBLICATIONS];
          this.persist();
        } else {
          this.notify();
        }
        return mod;
      })
      .finally(() => {
        zambiaLoadPromise = null;
      });
  }

  private loadState(): DbState {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('school_sms_clean_production_v12_no_demo');
      if (saved) {
        const parsed = JSON.parse(saved);
        let loadedUsers: User[] = parsed.users?.length ? parsed.users : INITIAL_USERS;
        // Ensure superadmin and leadership user accounts are present
        if (!loadedUsers.some((u) => u.role === 'superadmin')) {
          loadedUsers = [...INITIAL_USERS.filter((u) => u.role === 'superadmin' || u.role === 'headteacher' || u.role === 'deputy_headteacher' || u.role === 'senior_teacher'), ...loadedUsers];
        }

        // Migrate legacy v1 classes lacking section_division once, without ever wiping custom "Form" or "Cambridge" classes
        const hasLegacyClasses =
          !Array.isArray(parsed.classes) ||
          (!parsed.classes_migrated_v2 &&
            parsed.classes.some(
              (c: any) =>
                !c?.section_division &&
                (c?.class_name === 'FORM 2 Green' || String(c?.class_name || '').toUpperCase().includes('CAMBRIDGE'))
            ));
        const resolvedClasses = hasLegacyClasses ? INITIAL_CLASSES : parsed.classes;

        // Check if subjects contain official ECZ subject codes
        const hasLegacySubjects = !Array.isArray(parsed.subjects) || !parsed.subjects.some((s: any) => s?.ecz_code);
        const resolvedSubjects = hasLegacySubjects ? DEFAULT_SUBJECTS : parsed.subjects;

        // Merge institutional role permissions cleanly and run one-time strict Academics & Exams RBAC migration
        const baseDefaults = JSON.parse(JSON.stringify(DEFAULT_ROLE_PERMISSIONS)) as RolePermissionsConfig;
        const rolePermissions: RolePermissionsConfig =
          parsed.role_permissions && typeof parsed.role_permissions === 'object'
            ? { ...baseDefaults, ...parsed.role_permissions }
            : baseDefaults;
        (Object.keys(baseDefaults) as UserRole[]).forEach((r) => {
          rolePermissions[r] = { ...baseDefaults[r], ...(rolePermissions[r] || {}) };
        });

        const removedSampleCampusIds = new Set(['campus_pri', 'campus_ece', 'campus_stem']);
        const rawCampusesList = Array.isArray(parsed.campuses) && parsed.campuses.length > 0 ? parsed.campuses : INITIAL_CAMPUSES;
        const rawCampuses = rawCampusesList
          .filter((c: any) => c && typeof c === 'object' && c.campus_id)
          .map((c: any) => this.sanitizeLegacyCampus(c));
        const migratedCampuses = parsed.campuses_migrated_single
          ? rawCampuses
          : rawCampuses.filter((c: any) => !removedSampleCampusIds.has(c.campus_id));
        const finalCampuses = migratedCampuses.length > 0 ? migratedCampuses : [...INITIAL_CAMPUSES];
        const fallbackCampusId = finalCampuses[0]?.campus_id || 'campus_sec';
        const migratedClasses = (!parsed.campuses_migrated_single
          ? resolvedClasses.map((cls: any) =>
              cls && removedSampleCampusIds.has(cls.campus_id) ? { ...cls, campus_id: fallbackCampusId } : cls
            )
          : resolvedClasses
        ).map((cls: any) =>
          cls && cls.class_teacher_name === 'Dr. Elena Morrison' ? { ...cls, class_teacher_name: 'Chanda Mulenga' } : cls
        );
        const migratedStudents = !parsed.campuses_migrated_single && Array.isArray(parsed.students)
          ? parsed.students.map((st: any) =>
              st && removedSampleCampusIds.has(st.campus_id) ? { ...st, campus_id: fallbackCampusId } : st
            )
          : (Array.isArray(parsed.students) ? parsed.students : []);
        const migratedExams = !parsed.campuses_migrated_single && Array.isArray(parsed.exams)
          ? parsed.exams.map((ex: any) =>
              ex && removedSampleCampusIds.has(ex.campus_id) ? { ...ex, campus_id: fallbackCampusId } : ex
            )
          : (Array.isArray(parsed.exams) ? parsed.exams : []);
        const resolvedActiveCampusId =
          !parsed.campuses_migrated_single && removedSampleCampusIds.has(parsed.active_campus_id)
            ? 'all'
            : (parsed.active_campus_id || 'all');

        const safeUsers = loadedUsers.filter((u: any) => u && typeof u === 'object' && u.id && u.role);
        let migratedUsers = safeUsers.length > 0 ? safeUsers : INITIAL_USERS;
        if (!parsed.rbac_strict_academics_v2) {
          rolePermissions.teacher = { ...baseDefaults.teacher };
          migratedUsers = migratedUsers.map((u) => {
            if (u.role === 'teacher') {
              return {
                ...u,
                privileges: {
                  ...TEACHER_DEFAULT_PRIVILEGES,
                  full_name: u.privileges?.full_name || u.username,
                  password_changed: u.privileges?.password_changed,
                  first_login_acknowledged: u.privileges?.first_login_acknowledged,
                },
              };
            }
            return u;
          });
        }
        if (!parsed.rbac_strict_student_v1) {
          rolePermissions.student = { ...baseDefaults.student };
          migratedUsers = migratedUsers.map((u) => {
            if (u.role === 'student') {
              return {
                ...u,
                privileges: {
                  ...STUDENT_DEFAULT_PRIVILEGES,
                  full_name: u.privileges?.full_name || u.username,
                  password_changed: u.privileges?.password_changed,
                  first_login_acknowledged: u.privileges?.first_login_acknowledged,
                },
              };
            }
            return u;
          });
        }
        const sanitizedUsers = this.sanitizeLegacyUsersList(migratedUsers);
        const sanitizedTeachers = (Array.isArray(parsed.teachers) && parsed.teachers.length ? parsed.teachers : INITIAL_TEACHERS).map((t: any) =>
          this.sanitizeLegacyTeacher(t)
        );
        const sanitizedSystemInfo = this.sanitizeLegacySystemInfo(
          parsed.system_info && typeof parsed.system_info === 'object'
            ? {
                ...DEFAULT_SYSTEM_INFO,
                ...parsed.system_info,
                academic_year: parsed.system_info.academic_year === '2025-2026' ? '2026' : (parsed.system_info.academic_year || '2026'),
              }
            : DEFAULT_SYSTEM_INFO
        );
        return this.normalizeStateNumbers({
          ...parsed,
          users: sanitizedUsers,
          rbac_strict_academics_v2: true,
          rbac_strict_student_v1: true,
          classes_migrated_v2: true,
          campuses: finalCampuses,
          campuses_migrated_single: true,
          active_campus_id: resolvedActiveCampusId,
          classes: Array.isArray(migratedClasses) && migratedClasses.length ? migratedClasses : INITIAL_CLASSES,
          academic_years: Array.isArray(parsed.academic_years) && parsed.academic_years.length ? parsed.academic_years : DEFAULT_ACADEMIC_YEARS,
          teachers: sanitizedTeachers,
          students: Array.isArray(migratedStudents) ? migratedStudents : [],
          subject_assignments: Array.isArray(parsed.subject_assignments) ? parsed.subject_assignments : INITIAL_ASSIGNMENTS,
          exams: Array.isArray(migratedExams) ? migratedExams : [],
          exam_marks: Array.isArray(parsed.exam_marks) ? parsed.exam_marks : [],
          grading_scales: Array.isArray(parsed.grading_scales) && parsed.grading_scales.length ? parsed.grading_scales : DEFAULT_GRADING_SCALE,
          assessment_columns: (Array.isArray(parsed.assessment_columns) && (parsed.assessment_columns_customized || parsed.assessment_columns.length > 0) && !(
            parsed.assessment_columns.length === 4 &&
            parsed.assessment_columns[0]?.id === 'test_1' &&
            parsed.assessment_columns[1]?.id === 'test_2' &&
            parsed.assessment_columns[2]?.id === 'midterm' &&
            parsed.assessment_columns[3]?.id === 'end_of_term' &&
            !parsed.assessment_columns_customized
          )) ? parsed.assessment_columns : DEFAULT_ASSESSMENT_COLUMNS,
          result_lock: parsed.result_lock && typeof parsed.result_lock === 'object' ? parsed.result_lock : DEFAULT_RESULT_LOCK,
          subjects: Array.isArray(resolvedSubjects) && resolvedSubjects.length ? resolvedSubjects : DEFAULT_SUBJECTS,
          student_electives: Array.isArray(parsed.student_electives) ? parsed.student_electives : [],
          subject_scores: Array.isArray(parsed.subject_scores) ? parsed.subject_scores : [],
          system_info: sanitizedSystemInfo,
          vehicles: Array.isArray(parsed.vehicles) && parsed.vehicles.length ? parsed.vehicles : DEFAULT_VEHICLES,
          routes: Array.isArray(parsed.routes) && parsed.routes.length ? parsed.routes : DEFAULT_ROUTES,
          transport_assignments: Array.isArray(parsed.transport_assignments) ? parsed.transport_assignments : [],
          batches: Array.isArray(parsed.batches) && parsed.batches.length ? parsed.batches : INITIAL_BATCHES,
          attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
          marks: Array.isArray(parsed.marks) ? parsed.marks : [],
          fees: Array.isArray(parsed.fees) ? parsed.fees : [],
          timetable: hasLegacyClasses ? INITIAL_TIMETABLE : (Array.isArray(parsed.timetable) && parsed.timetable.length ? parsed.timetable : INITIAL_TIMETABLE),
          academic_pathways: Array.isArray(parsed.academic_pathways) && parsed.academic_pathways.length ? parsed.academic_pathways : DEFAULT_ACADEMIC_PATHWAYS,
          subject_combinations: Array.isArray(parsed.subject_combinations) && parsed.subject_combinations.length ? parsed.subject_combinations : DEFAULT_SUBJECT_COMBINATIONS,
          school_sections: Array.isArray(parsed.school_sections) && parsed.school_sections.length ? parsed.school_sections : DEFAULT_SCHOOL_SECTIONS,
          graduation_records: Array.isArray(parsed.graduation_records) ? parsed.graduation_records : DEFAULT_GRADUATION_RECORDS,
          meal_cards: Array.isArray(parsed.meal_cards) ? parsed.meal_cards : [],
          meal_logs: Array.isArray(parsed.meal_logs) ? parsed.meal_logs : [],
          weekly_meal_marking: Array.isArray(parsed.weekly_meal_marking) ? parsed.weekly_meal_marking : [],
          hostel_blocks: Array.isArray(parsed.hostel_blocks) && parsed.hostel_blocks.length ? parsed.hostel_blocks : INITIAL_HOSTEL_BLOCKS,
          hostel_rooms: Array.isArray(parsed.hostel_rooms) && parsed.hostel_rooms.length ? parsed.hostel_rooms : INITIAL_HOSTEL_ROOMS,
          hostel_allocations: Array.isArray(parsed.hostel_allocations) ? parsed.hostel_allocations : [],
          exeat_permits: Array.isArray(parsed.exeat_permits) ? parsed.exeat_permits : [],
          calendar_events: Array.isArray(parsed.calendar_events) && parsed.calendar_events.length ? parsed.calendar_events : INITIAL_CALENDAR_EVENTS,
          notices: Array.isArray(parsed.notices) ? parsed.notices : [],
          learning_materials: Array.isArray(parsed.learning_materials) && parsed.learning_materials.length ? parsed.learning_materials : INITIAL_LEARNING_MATERIALS,
          homework_submissions: Array.isArray(parsed.homework_submissions) ? parsed.homework_submissions : [],
          online_exams: Array.isArray(parsed.online_exams) && parsed.online_exams.length ? parsed.online_exams : DEFAULT_ONLINE_EXAMS,
          online_exam_submissions: Array.isArray(parsed.online_exam_submissions) ? parsed.online_exam_submissions : DEFAULT_ONLINE_SUBMISSIONS,
          syllabus_topics: Array.isArray(parsed.syllabus_topics) && parsed.syllabus_topics.length ? parsed.syllabus_topics : (cachedSyllabusModule ? cachedSyllabusModule.DEFAULT_SYLLABUS_FOCUS_TOPICS : []),
          student_topic_progress: Array.isArray(parsed.student_topic_progress) ? parsed.student_topic_progress : (cachedSyllabusModule ? cachedSyllabusModule.DEFAULT_STUDENT_TOPIC_PROGRESS : []),
          role_permissions: rolePermissions,
          zambia_publications: Array.isArray(parsed.zambia_publications) && parsed.zambia_publications.length ? parsed.zambia_publications : (cachedZambiaModule ? cachedZambiaModule.ZAMBIA_MINISTRY_PUBLICATIONS : []),
          grade_resource_attachments: Array.isArray(parsed.grade_resource_attachments) ? parsed.grade_resource_attachments : [],
          live_lessons: Array.isArray(parsed.live_lessons) ? parsed.live_lessons : [],
          live_lesson_attendance: Array.isArray(parsed.live_lesson_attendance) ? parsed.live_lesson_attendance : [],
          live_lesson_join_requests: Array.isArray(parsed.live_lesson_join_requests) ? parsed.live_lesson_join_requests : [],
          password_reset_requests: Array.isArray(parsed.password_reset_requests) ? parsed.password_reset_requests : [],
          login_audit_logs: Array.isArray(parsed.login_audit_logs) ? parsed.login_audit_logs : [],
          result_download_logs: Array.isArray(parsed.result_download_logs) ? parsed.result_download_logs : [],
          jolly_phonics_plans: Array.isArray(parsed.jolly_phonics_plans) ? parsed.jolly_phonics_plans : [],
          student_admissions: Array.isArray(parsed.student_admissions) ? parsed.student_admissions : [],
          fee_structures: Array.isArray(parsed.fee_structures) ? parsed.fee_structures : [],
          fee_transactions: Array.isArray(parsed.fee_transactions) ? parsed.fee_transactions : [],
          fee_reminders: Array.isArray(parsed.fee_reminders) ? parsed.fee_reminders : [],
          staff_payroll_profiles: Array.isArray(parsed.staff_payroll_profiles) ? parsed.staff_payroll_profiles : [],
          payslips: Array.isArray(parsed.payslips) ? parsed.payslips : [],
          finance_settings:
            parsed.finance_settings && typeof parsed.finance_settings === 'object'
              ? { ...DEFAULT_FINANCE_GATEWAY_SETTINGS, ...parsed.finance_settings }
              : { ...DEFAULT_FINANCE_GATEWAY_SETTINGS },
          quickbooks_sync_logs: Array.isArray(parsed.quickbooks_sync_logs) ? parsed.quickbooks_sync_logs : [],
          sms_campaigns: Array.isArray(parsed.sms_campaigns) ? parsed.sms_campaigns : [],
          email_alerts: Array.isArray(parsed.email_alerts) ? parsed.email_alerts : [],
          internal_messages: Array.isArray(parsed.internal_messages) ? parsed.internal_messages : [],
          parent_teacher_messages: Array.isArray(parsed.parent_teacher_messages) ? parsed.parent_teacher_messages : [],
          school_news: Array.isArray(parsed.school_news) ? parsed.school_news : [],
          discussion_groups: Array.isArray(parsed.discussion_groups) ? parsed.discussion_groups : [],
          discussion_posts: Array.isArray(parsed.discussion_posts) ? parsed.discussion_posts : [],
          polls: Array.isArray(parsed.polls) ? parsed.polls : [],
          event_reminders: Array.isArray(parsed.event_reminders) ? parsed.event_reminders : [],
          shared_documents: Array.isArray(parsed.shared_documents) ? parsed.shared_documents : [],
          school_tasks: Array.isArray(parsed.school_tasks) ? parsed.school_tasks : [],
          communication_contacts: Array.isArray(parsed.communication_contacts) ? parsed.communication_contacts : [],
          hr_departments: Array.isArray(parsed.hr_departments) && parsed.hr_departments.length ? parsed.hr_departments : [...DEFAULT_HR_DEPARTMENTS],
          hr_employees: Array.isArray(parsed.hr_employees) ? parsed.hr_employees : [],
          hr_attendance: Array.isArray(parsed.hr_attendance) ? parsed.hr_attendance : [],
          hr_leave_requests: Array.isArray(parsed.hr_leave_requests) ? parsed.hr_leave_requests : [],
          fee_refunds: Array.isArray(parsed.fee_refunds) ? parsed.fee_refunds : [],
          discipline_records: Array.isArray(parsed.discipline_records) ? parsed.discipline_records : [],
          library_books: Array.isArray(parsed.library_books) && parsed.library_books.length ? parsed.library_books : [...DEFAULT_LIBRARY_BOOKS],
          library_loans: Array.isArray(parsed.library_loans) ? parsed.library_loans : [],
          placement_records: Array.isArray(parsed.placement_records) ? parsed.placement_records : [],
          inventory_items: Array.isArray(parsed.inventory_items) && parsed.inventory_items.length ? parsed.inventory_items : [...DEFAULT_INVENTORY_ITEMS],
          gallery_albums: Array.isArray(parsed.gallery_albums) && parsed.gallery_albums.length ? parsed.gallery_albums : [...DEFAULT_GALLERY_ALBUMS],
          school_expenses: Array.isArray(parsed.school_expenses) ? parsed.school_expenses : [],
          mobile_money_verifications: Array.isArray(parsed.mobile_money_verifications) ? parsed.mobile_money_verifications : [],
          term_rollover_logs: Array.isArray(parsed.term_rollover_logs) ? parsed.term_rollover_logs : [],
          deleted_classes: Array.isArray(parsed.deleted_classes) ? parsed.deleted_classes : [],
          auto_sms_rules:
            parsed.auto_sms_rules && typeof parsed.auto_sms_rules === 'object'
              ? {
                  on_absent: Boolean(parsed.auto_sms_rules.on_absent),
                  on_fee_receipt: Boolean(parsed.auto_sms_rules.on_fee_receipt),
                }
              : { on_absent: false, on_fee_receipt: false },
          clinic_medications:
            Array.isArray(parsed.clinic_medications) && parsed.clinic_medications.length
              ? parsed.clinic_medications
              : [...DEFAULT_CLINIC_MEDICATIONS],
          clinic_visits: Array.isArray(parsed.clinic_visits) ? parsed.clinic_visits : [],
          pos_sales: Array.isArray(parsed.pos_sales) ? parsed.pos_sales : [],
          procurement_suppliers:
            Array.isArray(parsed.procurement_suppliers) && parsed.procurement_suppliers.length
              ? parsed.procurement_suppliers
              : [...DEFAULT_PROCUREMENT_SUPPLIERS],
          purchase_orders: Array.isArray(parsed.purchase_orders) ? parsed.purchase_orders : [],
          visitor_logs: Array.isArray(parsed.visitor_logs) ? parsed.visitor_logs : [],
          guardian_pickup_logs: Array.isArray(parsed.guardian_pickup_logs) ? parsed.guardian_pickup_logs : [],
          hardware_attendance_events: Array.isArray(parsed.hardware_attendance_events) ? parsed.hardware_attendance_events : [],
          transport_gps_pings: Array.isArray(parsed.transport_gps_pings) ? parsed.transport_gps_pings : [],
          zra_fiscal_invoices: Array.isArray(parsed.zra_fiscal_invoices) ? parsed.zra_fiscal_invoices : [],
          whatsapp_campaigns: Array.isArray(parsed.whatsapp_campaigns) ? parsed.whatsapp_campaigns : [],
          auto_alert_logs: Array.isArray(parsed.auto_alert_logs) ? parsed.auto_alert_logs : [],
          ussd_session_logs: Array.isArray(parsed.ussd_session_logs) ? parsed.ussd_session_logs : [],
          shared_whiteboard:
            parsed.shared_whiteboard && typeof parsed.shared_whiteboard === 'object'
              ? {
                  authorized_for_students: Boolean(parsed.shared_whiteboard.authorized_for_students),
                  allow_student_draw: Boolean(parsed.shared_whiteboard.allow_student_draw),
                  authorized_by: parsed.shared_whiteboard.authorized_by,
                  background: parsed.shared_whiteboard.background || 'blank',
                  items: Array.isArray(parsed.shared_whiteboard.items) ? parsed.shared_whiteboard.items : [],
                  updated_at: parsed.shared_whiteboard.updated_at,
                }
              : {
                  authorized_for_students: false,
                  allow_student_draw: false,
                  background: 'blank',
                  items: [],
                },
        });
      }
    } catch {
      // Fallback
    }
    const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
    return {
      users: clone(INITIAL_USERS),
      campuses: clone(INITIAL_CAMPUSES),
      campuses_migrated_single: true,
      classes_migrated_v2: true,
      active_campus_id: 'all',
      classes: clone(INITIAL_CLASSES),
      academic_years: clone(DEFAULT_ACADEMIC_YEARS),
      batches: clone(INITIAL_BATCHES),
      teachers: clone(INITIAL_TEACHERS),
      students: [],
      subject_assignments: clone(INITIAL_ASSIGNMENTS),
      attendance: [],
      marks: [],
      fees: [],
      timetable: clone(INITIAL_TIMETABLE),
      exams: [],
      exam_marks: [],
      grading_scales: clone(DEFAULT_GRADING_SCALE),
      assessment_columns: clone(DEFAULT_ASSESSMENT_COLUMNS),
      result_lock: clone(DEFAULT_RESULT_LOCK),
      subjects: clone(DEFAULT_SUBJECTS),
      student_electives: [],
      subject_scores: [],
      system_info: clone(DEFAULT_SYSTEM_INFO),
      vehicles: clone(DEFAULT_VEHICLES),
      routes: clone(DEFAULT_ROUTES),
      transport_assignments: [],
      academic_pathways: clone(DEFAULT_ACADEMIC_PATHWAYS),
      subject_combinations: clone(DEFAULT_SUBJECT_COMBINATIONS),
      school_sections: clone(DEFAULT_SCHOOL_SECTIONS),
      graduation_records: clone(DEFAULT_GRADUATION_RECORDS),
      meal_cards: [],
      meal_logs: [],
      weekly_meal_marking: [],
      hostel_blocks: clone(INITIAL_HOSTEL_BLOCKS),
      hostel_rooms: clone(INITIAL_HOSTEL_ROOMS),
      hostel_allocations: [],
      exeat_permits: [],
      calendar_events: clone(INITIAL_CALENDAR_EVENTS),
      notices: [],
      learning_materials: clone(INITIAL_LEARNING_MATERIALS),
      homework_submissions: [],
      online_exams: clone(DEFAULT_ONLINE_EXAMS),
      online_exam_submissions: clone(DEFAULT_ONLINE_SUBMISSIONS),
      syllabus_topics: cachedSyllabusModule ? clone(cachedSyllabusModule.DEFAULT_SYLLABUS_FOCUS_TOPICS) : [],
      student_topic_progress: cachedSyllabusModule ? clone(cachedSyllabusModule.DEFAULT_STUDENT_TOPIC_PROGRESS) : [],
      role_permissions: clone(DEFAULT_ROLE_PERMISSIONS) as RolePermissionsConfig,
      rbac_strict_academics_v2: true,
      rbac_strict_student_v1: true,
      zambia_publications: cachedZambiaModule ? cachedZambiaModule.ZAMBIA_MINISTRY_PUBLICATIONS : [],
      grade_resource_attachments: [],
      live_lessons: [],
      live_lesson_attendance: [],
      live_lesson_join_requests: [],
      password_reset_requests: [],
      login_audit_logs: [],
      result_download_logs: [],
      jolly_phonics_plans: [],
      student_admissions: [],
      fee_structures: [],
      fee_transactions: [],
      fee_reminders: [],
      staff_payroll_profiles: [],
      payslips: [],
      finance_settings: { ...DEFAULT_FINANCE_GATEWAY_SETTINGS },
      quickbooks_sync_logs: [],
      sms_campaigns: [],
      email_alerts: [],
      internal_messages: [],
      parent_teacher_messages: [],
      school_news: [],
      discussion_groups: [],
      discussion_posts: [],
      polls: [],
      event_reminders: [],
      shared_documents: [],
      school_tasks: [],
      communication_contacts: [],
      hr_departments: [...DEFAULT_HR_DEPARTMENTS],
      hr_employees: [],
      hr_attendance: [],
      hr_leave_requests: [],
      fee_refunds: [],
      discipline_records: [],
      library_books: [...DEFAULT_LIBRARY_BOOKS],
      library_loans: [],
      placement_records: [],
      inventory_items: [...DEFAULT_INVENTORY_ITEMS],
      gallery_albums: [...DEFAULT_GALLERY_ALBUMS],
      school_expenses: [],
      mobile_money_verifications: [],
      term_rollover_logs: [],
      deleted_classes: [],
      auto_sms_rules: { on_absent: false, on_fee_receipt: false },
      clinic_medications: [...DEFAULT_CLINIC_MEDICATIONS],
      clinic_visits: [],
      pos_sales: [],
      procurement_suppliers: [...DEFAULT_PROCUREMENT_SUPPLIERS],
      purchase_orders: [],
      visitor_logs: [],
      guardian_pickup_logs: [],
      hardware_attendance_events: [],
      transport_gps_pings: [],
      zra_fiscal_invoices: [],
      whatsapp_campaigns: [],
      auto_alert_logs: [],
      ussd_session_logs: [],
      shared_whiteboard: {
        authorized_for_students: false,
        allow_student_draw: false,
        background: 'blank',
        items: [],
      },
    };
  }

  private sanitizeLegacySystemInfo(si: SystemInfo): SystemInfo {
    if (!si || typeof si !== 'object') return { ...DEFAULT_SYSTEM_INFO };
    const name = String(si.school_name || '').trim();
    const isLegacySchool = /^(katete boarding secondary school|katete secondary school|katete senior secondary campus)$/i.test(name);
    const addr = String(si.address || '').trim();
    const isLegacyAddress = /katete/i.test(addr);
    const email = String(si.email || '').trim();
    const isLegacyEmail = /katete(ms|sms|secondary)?\.edu/i.test(email);
    const web = String(si.website || '').trim();
    const isLegacyWebsite = /katete(ms|sms|secondary)?\.edu/i.test(web);
    const center = String(si.center_no || '').trim();
    const isLegacyCenter = /^(CENTRE NO:\s*2049\s*\/\s*REG:\s*4481|ECZ-KAT-0942|ECZ EXAMINATION CENTER NO:\s*2049)$/i.test(center);
    const principal = String(si.principal_name || '').trim();
    return {
      ...si,
      school_name: isLegacySchool ? DEFAULT_SYSTEM_INFO.school_name : si.school_name,
      address: isLegacyAddress ? DEFAULT_SYSTEM_INFO.address : si.address,
      email: isLegacyEmail ? DEFAULT_SYSTEM_INFO.email : si.email,
      website: isLegacyWebsite ? DEFAULT_SYSTEM_INFO.website : si.website,
      center_no: isLegacyCenter ? DEFAULT_SYSTEM_INFO.center_no : si.center_no,
      phone: si.phone === '+260 216 252 091 / +260 977 123 456' ? DEFAULT_SYSTEM_INFO.phone : si.phone,
      principal_name: /^dr\.?\s*a\.?\s*vance/i.test(principal) ? '' : (si.principal_name || ''),
    };
  }

  private sanitizeLegacyCampus(c: any): any {
    if (!c || typeof c !== 'object') return c;
    const name = String(c.name || '').trim();
    const code = String(c.code || '').trim();
    const addr = String(c.address || '').trim();
    const email = String(c.email || '').trim();
    const center = String(c.center_no || '').trim();
    const principal = String(c.principal_name || '').trim();
    return {
      ...c,
      name: /^(katete senior secondary campus|katete boarding secondary school|katete secondary school)$/i.test(name)
        ? 'RYN Academy Main Campus'
        : c.name,
      code: /^(KSS-SEC|KBSS)$/i.test(code) ? 'RYN-MAIN' : c.code,
      address: /katete/i.test(addr) ? DEFAULT_SYSTEM_INFO.address : c.address,
      email: /katete(ms|sms|secondary)?\.edu/i.test(email) ? DEFAULT_SYSTEM_INFO.email : c.email,
      website: /katete(ms|sms|secondary)?\.edu/i.test(String(c.website || '')) ? DEFAULT_SYSTEM_INFO.website : c.website,
      center_no: /^(ECZ-KAT-0942|CENTRE NO:\s*2049\s*\/\s*REG:\s*4481|ECZ EXAMINATION CENTER NO:\s*2049)$/i.test(center)
        ? DEFAULT_SYSTEM_INFO.center_no
        : c.center_no,
      phone: (c.phone === '+260 216 252 091' || c.phone === '+260 216 252 011') ? '+260 211 000 100' : c.phone,
      principal_name: /^dr\.?\s*a\.?\s*vance/i.test(principal) ? '' : (c.principal_name || ''),
      exam_officer_name: c.exam_officer_name === 'Dr. Elena Morrison' ? 'Chanda Mulenga' : c.exam_officer_name,
    };
  }

  private sanitizeLegacyTeacher(t: any): any {
    if (!t || typeof t !== 'object') return t;
    const isLegacyElena = t.first_name === 'Elena' && t.last_name === 'Morrison';
    const nextEmail = /katete(ms|sms|secondary)?\.edu/i.test(String(t.email || ''))
      ? String(t.email).replace(/morrison@katetems\.edu/i, 'teacher.lead@rynsms.edu').replace(/katete(ms|sms|secondary)?\.edu/gi, 'rynsms.edu')
      : t.email;
    return {
      ...t,
      first_name: isLegacyElena ? 'Chanda' : t.first_name,
      last_name: isLegacyElena ? 'Mulenga' : t.last_name,
      email: nextEmail,
    };
  }

  private sanitizeLegacyUsersList(users: User[]): User[] {
    return (users || []).map((u) => {
      if (!u || typeof u !== 'object') return u;
      let nextUsername = u.username;
      if (u.username === 'elena' || u.username === 'dr_morrison') {
        nextUsername = 'teacher_lead';
      }
      let nextEmail = u.email || '';
      if (/morrison@katetems\.edu/i.test(nextEmail)) {
        nextEmail = 'teacher.lead@rynsms.edu';
      } else if (/principal@katetems\.edu/i.test(nextEmail)) {
        nextEmail = 'headteacher@rynsms.edu';
      } else if (/katete(ms|sms|secondary)?\.edu/i.test(nextEmail)) {
        nextEmail = nextEmail.replace(/katete(ms|sms|secondary)?\.edu/gi, 'rynsms.edu');
      }
      if (nextUsername === u.username && nextEmail === u.email) return u;
      return { ...u, username: nextUsername, email: nextEmail };
    });
  }

  private toNum(val: unknown, fallback = 0): number {
    if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed === '') return fallback;
      const parsed = Number(trimmed);
      return Number.isFinite(parsed) ? parsed : fallback;
    }
    return fallback;
  }

  private toNullableNum(val: unknown): number | null {
    if (val === null || val === undefined || val === '') return null;
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private normalizeStateNumbers(state: DbState): DbState {
    const toNum = (v: unknown, fb = 0) => this.toNum(v, fb);
    const toNullable = (v: unknown) => this.toNullableNum(v);

    if (Array.isArray(state.users)) {
      state.users = state.users.map((u) => ({ ...u, id: toNum(u.id, 1) }));
    }
    if (Array.isArray(state.campuses)) {
      state.campuses = state.campuses.map((c) => ({
        ...c,
        total_capacity: toNum(c.total_capacity, 500),
      }));
    }
    if (Array.isArray(state.classes)) {
      state.classes = state.classes.map((c) => ({
        ...c,
        class_id: toNum(c.class_id, 1),
        capacity: toNum(c.capacity, 35),
        ...(c.class_teacher_id !== undefined && c.class_teacher_id !== null
          ? { class_teacher_id: toNum(c.class_teacher_id, 0) }
          : {}),
      }));
    }
    if (Array.isArray(state.teachers)) {
      state.teachers = state.teachers.map((t) => ({
        ...t,
        teacher_id: toNum(t.teacher_id, 1),
        user_id: toNum(t.user_id, 0),
      }));
    }
    if (Array.isArray(state.students)) {
      state.students = state.students.map((s) => ({
        ...s,
        student_id: toNum(s.student_id, 0),
        user_id: toNum(s.user_id, 0),
        class_id: toNullable(s.class_id),
        parent_id: toNullable(s.parent_id),
      }));
    }
    if (Array.isArray(state.subject_assignments)) {
      state.subject_assignments = state.subject_assignments.map((sa) => ({
        ...sa,
        assignment_id: toNum(sa.assignment_id, 0),
        teacher_id: toNum(sa.teacher_id, 0),
        class_id: toNum(sa.class_id, 0),
      }));
    }
    if (Array.isArray(state.attendance)) {
      state.attendance = state.attendance.map((a) => ({
        ...a,
        attendance_id: toNum(a.attendance_id, 0),
        student_id: toNum(a.student_id, 0),
      }));
    }
    if (Array.isArray(state.marks)) {
      state.marks = state.marks.map((m) => ({
        ...m,
        mark_id: toNum(m.mark_id, 0),
        student_id: toNum(m.student_id, 0),
        score: toNum(m.score, 0),
        max_score: toNum(m.max_score, 100),
      }));
    }
    if (Array.isArray(state.fees)) {
      state.fees = state.fees.map((f) => ({
        ...f,
        fee_id: toNum(f.fee_id, 0),
        student_id: toNum(f.student_id, 0),
        total_amount: toNum(f.total_amount, 0),
        paid_amount: toNum(f.paid_amount, 0),
      }));
    }
    if (Array.isArray(state.exams)) {
      state.exams = state.exams.map((ex) => ({
        ...ex,
        exam_id: toNum(ex.exam_id, 0),
        class_id: toNum(ex.class_id, 0),
        total_marks: toNum(ex.total_marks, 100),
        passing_marks: toNum(ex.passing_marks, 40),
      }));
    }
    if (Array.isArray(state.exam_marks)) {
      state.exam_marks = state.exam_marks.map((em) => ({
        ...em,
        exam_mark_id: toNum(em.exam_mark_id, 0),
        exam_id: toNum(em.exam_id, 0),
        student_id: toNum(em.student_id, 0),
        marks_obtained: toNum(em.marks_obtained, 0),
        ...(em.points !== undefined && em.points !== null ? { points: toNum(em.points, 9) } : {}),
      }));
    }
    if (Array.isArray(state.subject_scores)) {
      state.subject_scores = state.subject_scores.map((ss) => {
        const cleanAssessments: Record<string, number | null> = {};
        let extractedDns: Record<string, boolean> | undefined =
          ss.assessment_dns && typeof ss.assessment_dns === 'object' ? { ...ss.assessment_dns } : undefined;
        if (ss.assessment_scores && typeof ss.assessment_scores === 'object') {
          Object.entries(ss.assessment_scores).forEach(([k, v]) => {
            if (k === '__dns' && v && typeof v === 'object') {
              extractedDns = { ...(v as Record<string, boolean>), ...(extractedDns || {}) };
              return;
            }
            if (k === '__final_null') {
              return;
            }
            cleanAssessments[k] = toNullable(v);
          });
        }
        return {
          ...ss,
          student_id: toNum(ss.student_id, 0),
          did_not_sit: Boolean(ss.did_not_sit),
          assessment_scores: cleanAssessments,
          ...(extractedDns ? { assessment_dns: extractedDns } : {}),
          final_score: toNum(ss.final_score, 0),
          ...(ss.class_average !== undefined && ss.class_average !== null
            ? { class_average: toNum(ss.class_average, 0) }
            : {}),
          ...(ss.points !== undefined && ss.points !== null ? { points: toNum(ss.points, 9) } : {}),
        };
      });
    }
    if (Array.isArray(state.grading_scales)) {
      state.grading_scales = state.grading_scales.map((g) => ({
        ...g,
        min_score: toNum(g.min_score, 0),
        max_score: toNum(g.max_score, 100),
        points: toNum(g.points, 0),
      }));
    }
    if (Array.isArray(state.assessment_columns)) {
      state.assessment_columns = state.assessment_columns.map((c) => ({
        ...c,
        max_marks: toNum(c.max_marks, 100),
      }));
    }
    if (Array.isArray(state.timetable)) {
      state.timetable = state.timetable.map((tt) => ({
        ...tt,
        timetable_id: toNum(tt.timetable_id, 0),
        class_id: toNum(tt.class_id, 0),
        period_number: toNum(tt.period_number, 1),
        ...(tt.teacher_id !== undefined && tt.teacher_id !== null ? { teacher_id: toNum(tt.teacher_id, 0) } : {}),
      }));
    }
    if (Array.isArray(state.vehicles)) {
      state.vehicles = state.vehicles.map((v) => ({
        ...v,
        capacity: toNum(v.capacity, 30),
      }));
    }
    if (Array.isArray(state.routes)) {
      state.routes = state.routes.map((rt) => ({
        ...rt,
        term_fee: toNum(rt.term_fee, 0),
      }));
    }
    if (Array.isArray(state.learning_materials)) {
      state.learning_materials = state.learning_materials.map((lm) => ({
        ...lm,
        class_id: toNum(lm.class_id, 0),
        teacher_id: toNum(lm.teacher_id, 0),
        ...(lm.max_points !== undefined && lm.max_points !== null ? { max_points: toNum(lm.max_points, 0) } : {}),
      }));
    }
    if (Array.isArray(state.homework_submissions)) {
      state.homework_submissions = state.homework_submissions.map((hs) => ({
        ...hs,
        student_id: toNum(hs.student_id, 0),
        ...(hs.score !== undefined && hs.score !== null ? { score: toNum(hs.score, 0) } : {}),
      }));
    }
    if (Array.isArray(state.jolly_phonics_plans)) {
      state.jolly_phonics_plans = state.jolly_phonics_plans.map((jp) => ({
        ...jp,
        student_id: toNum(jp.student_id, 0),
        class_id: toNum(jp.class_id, 0),
        unlocked: Boolean(jp.unlocked),
        unlocked_up_to_step: Math.max(1, Math.min(12, toNum(jp.unlocked_up_to_step, 12))),
        current_step: Math.max(1, Math.min(12, toNum(jp.current_step, 1))),
        completed_steps: Array.isArray(jp.completed_steps) ? jp.completed_steps.map((s) => toNum(s, 1)) : [],
        mastered_sounds: Array.isArray(jp.mastered_sounds) ? [...jp.mastered_sounds] : [],
        mastered_reading_stages: Array.isArray(jp.mastered_reading_stages)
          ? jp.mastered_reading_stages.map((st) => toNum(st, 1))
          : [],
        word_builder_words: Array.isArray(jp.word_builder_words) ? [...jp.word_builder_words] : [],
      }));
    }
    this.reconcileTeacherDivisionsInState(state);
    return state;
  }

  private inferClassDivisionRaw(c?: SchoolClass | null): SectionDivision {
    if (c?.section_division) {
      const div = String(c.section_division).toUpperCase().trim();
      if (div === 'ECE' || div === 'PRIMARY' || div === 'SECONDARY') return div;
    }
    const name = `${c?.class_name || ''} ${c?.section || ''}`.toLowerCase();
    if (
      name.includes('baby') ||
      name.includes('middle') ||
      name.includes('reception') ||
      name.includes('nursery') ||
      name.includes('ece') ||
      name.includes('pre-school') ||
      name.includes('preschool') ||
      name.includes('kindergarten')
    ) {
      return 'ECE';
    }
    if (
      name.includes('form') ||
      name.includes('secondary') ||
      /\b(?:grade|std|standard|year|class|g)\s*(8|9|10|11|12|eight|nine|ten|eleven|twelve)(?![0-9])/i.test(name)
    ) {
      return 'SECONDARY';
    }
    if (
      /(?:grade|std|standard|year|class|primary)\s*([1-7]|one|two|three|four|five|six|seven)(?![0-9])/i.test(name) ||
      /\b[gp]\s*([1-7])(?![0-9])/i.test(name) ||
      /^\s*([1-7])\s*[a-z]?\b/i.test(name) ||
      name.includes('primary')
    ) {
      return 'PRIMARY';
    }
    return 'SECONDARY';
  }

  private reconcileTeacherDivisionsInState(state: DbState): void {
    if (!Array.isArray(state.teachers)) return;
    const classMap = new Map<number, SchoolClass>();
    (state.classes || []).forEach((c) => classMap.set(Number(c.class_id), c));

    state.teachers = state.teachers.map((t) => {
      const rawDiv = t.section_division ? String(t.section_division).toUpperCase().trim() : '';
      if (rawDiv === 'ECE' || rawDiv === 'PRIMARY' || rawDiv === 'SECONDARY' || rawDiv === 'ALL') {
        return { ...t, section_division: rawDiv as SectionDivision | 'ALL' };
      }

      // Backfill from seed definition if matching default teacher ID
      const seedMatch = INITIAL_TEACHERS.find((it) => Number(it.teacher_id) === Number(t.teacher_id));
      if (seedMatch?.section_division) {
        return { ...t, section_division: seedMatch.section_division };
      }

      // Infer single division from school section headship, homeroom class, or majority subject assignment
      const sectionMatch = (state.school_sections || []).find(
        (sec) => Number(sec.head_teacher_id) === Number(t.teacher_id)
      );
      if (sectionMatch?.code) {
        const code = String(sectionMatch.code).toUpperCase().trim();
        if (code === 'ECE' || code === 'PRIMARY' || code === 'SECONDARY') {
          return { ...t, section_division: code };
        }
      }

      const homeroomCls = (state.classes || []).find(
        (c) => Number(c.class_teacher_id) === Number(t.teacher_id)
      );
      if (homeroomCls) {
        return { ...t, section_division: this.inferClassDivisionRaw(homeroomCls) };
      }

      const counts: Record<SectionDivision, number> = { ECE: 0, PRIMARY: 0, SECONDARY: 0, COLLEGE: 0 };
      (state.subject_assignments || []).forEach((sa) => {
        if (Number(sa.teacher_id) === Number(t.teacher_id)) {
          const cls = classMap.get(Number(sa.class_id));
          if (cls) {
            counts[this.inferClassDivisionRaw(cls)] += 1;
          }
        }
      });
      const best = (Object.entries(counts) as [SectionDivision, number][])
        .sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] > 0) {
        return { ...t, section_division: best[0] };
      }

      return t;
    });
  }

  public setAutoSyncCallback(cb: (() => void) | null): void {
    this.autoSyncCallback = cb;
  }

  private stripOversizedDataUrls(value: unknown, maxTextLen = 0): unknown {
    if (typeof value === 'string') {
      if (value.startsWith('data:') && value.length > 32_000) {
        return undefined;
      }
      if (maxTextLen > 0 && value.length > maxTextLen) {
        return value.slice(0, maxTextLen);
      }
      return value;
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.stripOversizedDataUrls(item, maxTextLen));
    }
    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        const cleaned = this.stripOversizedDataUrls(v, maxTextLen);
        if (cleaned !== undefined) {
          out[k] = cleaned;
        }
      }
      return out;
    }
    return value;
  }

  private loadOfflineQueue(): OfflineMutation[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private saveOfflineQueue(): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(this.offlineQueue));
      } catch {
        // Ignore storage quota errors
      }
    }
    const count = this.offlineQueue.length;
    this.queueListeners.forEach((cb) => {
      try {
        cb(count);
      } catch {}
    });
  }

  public getOfflineQueueCount(): number {
    return this.offlineQueue.length;
  }

  public getOfflineQueue(): OfflineMutation[] {
    return [...this.offlineQueue];
  }

  public subscribeOfflineQueue(cb: (count: number) => void): () => void {
    this.queueListeners.add(cb);
    return () => {
      this.queueListeners.delete(cb);
    };
  }

  public enqueueOfflineMutation(
    entityType: string,
    action: 'upsert' | 'delete',
    recordId?: string | number,
    payload?: any
  ): void {
    this.offlineQueue = enqueueMutationDeduped(this.offlineQueue, {
      entity_type: entityType,
      action,
      record_id: recordId,
      payload,
      timestamp: new Date().toISOString(),
    });
    this.saveOfflineQueue();
  }

  public async flushOfflineQueue(
    sender: (stateSnapshot: DbState) => Promise<{ success: boolean }>
  ): Promise<{ flushed: number; remaining: number; success: boolean }> {
    if (this.offlineQueue.length === 0) {
      return { flushed: 0, remaining: 0, success: true };
    }
    const pendingCount = this.offlineQueue.length;
    try {
      const res = await sender(this.state);
      if (res.success) {
        this.offlineQueue = [];
        this.saveOfflineQueue();
        return { flushed: pendingCount, remaining: 0, success: true };
      }
      this.offlineQueue = this.offlineQueue.map((item) => ({
        ...item,
        attempts: (item.attempts || 0) + 1,
        last_error: 'Sync failed',
      }));
      this.saveOfflineQueue();
      return { flushed: 0, remaining: this.offlineQueue.length, success: false };
    } catch (err: any) {
      this.offlineQueue = this.offlineQueue.map((item) => ({
        ...item,
        attempts: (item.attempts || 0) + 1,
        last_error: err?.message || 'Network error',
      }));
      this.saveOfflineQueue();
      return { flushed: 0, remaining: this.offlineQueue.length, success: false };
    }
  }

  public setActiveUserScope(user: CampusScopedUserLike | null): void {
    this.activeUserScope = user;
    if (user && !hasCrossCampusAuthority(user)) {
      const pinned = resolveEffectiveCampusId(user, null, this.state.campuses?.[0]?.campus_id || 'campus_sec');
      if (pinned !== 'ALL' && this.state.active_campus_id !== pinned) {
        this.state.active_campus_id = pinned;
      }
    }
    this.notify();
  }

  private getEffectiveCampusFilter(): string | 'ALL' {
    const requested = !this.state.active_campus_id || this.state.active_campus_id === 'all' ? 'ALL' : this.state.active_campus_id;
    if (!this.activeUserScope) {
      return requested || 'ALL';
    }
    return resolveEffectiveCampusId(this.activeUserScope, requested, this.state.campuses?.[0]?.campus_id || 'campus_sec');
  }

  private shouldAllowUnassignedRecords(): boolean {
    return (this.state.campuses || []).length <= 1;
  }

  private getWriteCampusId(explicitCampusId?: string): string {
    const effective = this.getEffectiveCampusFilter();
    const cleanedExplicit = String(explicitCampusId || '').trim();
    if (cleanedExplicit && cleanedExplicit.toUpperCase() !== 'ALL') {
      if (!this.activeUserScope || hasCrossCampusAuthority(this.activeUserScope) || effective === 'ALL' || cleanedExplicit === effective) {
        return cleanedExplicit;
      }
    }
    if (effective !== 'ALL') return effective;
    return this.state.campuses?.[0]?.campus_id || 'campus_sec';
  }

  private isPrimaryCampus(campusId?: string | null): boolean {
    const primaryId = this.state.campuses?.[0]?.campus_id;
    if (!primaryId || !campusId) return true;
    return primaryId === campusId;
  }

  private getActiveOrTargetCampus(explicitCampusId?: string): SchoolCampus | undefined {
    const campuses = this.state.campuses || [];
    const targetId = explicitCampusId && explicitCampusId !== 'all'
      ? explicitCampusId
      : (() => {
          const eff = this.getEffectiveCampusFilter();
          return eff !== 'ALL' ? eff : undefined;
        })();
    if (!targetId) return undefined;
    return campuses.find((c) => c.campus_id === targetId);
  }

  private scopeCollection<T extends { campus_id?: string | null; school_id?: string | null }>(
    items: T[] | undefined | null,
    allowGlobalMarker = false
  ): T[] {
    const campus = this.getEffectiveCampusFilter();
    return filterRecordsStrictlyByTenant(items, campus, {
      allowUnassigned: this.shouldAllowUnassignedRecords(),
      allowGlobalMarker,
    });
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      try {
        const storageSafeState = this.stripOversizedDataUrls(this.state, 0);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(storageSafeState));
      } catch {
        try {
          const compactSafeState = this.stripOversizedDataUrls(this.state, 24_000);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(compactSafeState));
        } catch {
          // Storage quota exhausted or disabled
        }
      }
    }
    if (!this.suppressAutoSync && typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.enqueueOfflineMutation('state_snapshot', 'upsert', 'primary', {
        updated_at: new Date().toISOString(),
      });
    }
    this.notify();
    if (!this.suppressAutoSync && this.autoSyncCallback) {
      try {
        this.autoSyncCallback();
      } catch {
        // Ignore background sync errors
      }
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    setTimeout(() => {
      this.listeners.forEach((l) => {
        try {
          l();
        } catch (err) {
          console.error('Error notifying dbStore listener:', err);
        }
      });
    }, 0);
  }

  // --- QUERY & HYDRATION HELPERS ---

  public getUsers(): User[] {
    const campusFilter = this.getEffectiveCampusFilter();
    const allowUnassigned = this.shouldAllowUnassignedRecords();
    const viewerIsSuperadmin = !this.activeUserScope || hasCrossCampusAuthority(this.activeUserScope);
    if (campusFilter === 'ALL') {
      return viewerIsSuperadmin
        ? [...this.state.users]
        : this.state.users.filter((u) => !hasCrossCampusAuthority(u));
    }
    const studentByUser = new Map<number, string>();
    (this.state.students || []).forEach((s) => {
      if (s.user_id && s.campus_id) studentByUser.set(Number(s.user_id), s.campus_id);
    });
    const teacherByUser = new Map<number, string>();
    (this.state.teachers || []).forEach((t) => {
      if (t.user_id && t.campus_id) teacherByUser.set(Number(t.user_id), t.campus_id);
    });
    return this.state.users.filter((u) => {
      if (!viewerIsSuperadmin && hasCrossCampusAuthority(u)) return false;
      const derivedCampus = u.campus_id || studentByUser.get(Number(u.id)) || teacherByUser.get(Number(u.id)) || '';
      if (!derivedCampus) return allowUnassigned;
      return derivedCampus === campusFilter;
    });
  }

  public updateUserPassword(userId: number, currentPassword: string, newPassword: string): { success: boolean; message: string } {
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) {
      return { success: false, message: 'User record not found.' };
    }
    const isCurrentValid = this.verifyUserPassword(user, currentPassword);
    if (!isCurrentValid) {
      return { success: false, message: 'Current password is incorrect. Please verify and try again.' };
    }
    if (!newPassword || newPassword.trim().length < 6) {
      return { success: false, message: 'New password must be at least 6 characters.' };
    }
    user.password_hash = newPassword.trim();
    user.password_changed = true;
    user.first_login = false;
    user.privileges = {
      ...(user.privileges || {}),
      password_changed: true,
      first_login_acknowledged: true,
    };
    user.updated_at = new Date().toISOString().split('T')[0];
    this.persist();
    return { success: true, message: 'Password successfully changed! You can now authenticate with your new credentials.' };
  }

  public markFirstLoginAcknowledged(userId: number): User | null {
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) return null;
    user.first_login = false;
    user.privileges = {
      ...(user.privileges || {}),
      first_login_acknowledged: true,
    };
    user.updated_at = new Date().toISOString().split('T')[0];
    this.persist();
    return { ...user };
  }

  public markPasswordUpdatedFromBackend(userId: number, newPassword?: string): User | null {
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) return null;
    if (newPassword && newPassword.trim().length >= 6) {
      user.password_hash = newPassword.trim();
    }
    user.password_changed = true;
    user.first_login = false;
    user.privileges = {
      ...(user.privileges || {}),
      password_changed: true,
      first_login_acknowledged: true,
    };
    user.updated_at = new Date().toISOString().split('T')[0];
    this.persist();
    return { ...user };
  }

  public verifyUserPassword(user: User, pass: string): boolean {
    if (!user || !pass) return false;
    const cleanPass = pass.trim();
    if (!user.password_hash) return false;
    // Bcrypt/scrypt hashes must only be verified server-side
    if (
      user.password_hash.startsWith('$2y$') ||
      user.password_hash.startsWith('$2a$') ||
      user.password_hash.startsWith('scrypt$')
    ) {
      return false;
    }
    return user.password_hash === cleanPass;
  }

  public getPasswordResetRequests(): PasswordResetRequest[] {
    return this.scopeCollection(
      Array.isArray(this.state.password_reset_requests) ? this.state.password_reset_requests : []
    );
  }

  public submitLocalPasswordResetRequest(params: {
    identifier: string;
    source: 'login_portal' | 'parent_portal';
    reason?: string;
    requestedByUserId?: number;
    requestedByName?: string;
    targetStudentId?: number;
    campusId?: string;
  }): { success: boolean; message: string; request?: PasswordResetRequest } {
    const clean = params.identifier.trim();
    if (clean.length < 2) {
      return { success: false, message: 'Please enter a valid username, email, or admission number.' };
    }
    if (!this.state.password_reset_requests) this.state.password_reset_requests = [];
    const requestedCampus = String(params.campusId || '').trim();
    const effCampus = this.getEffectiveCampusFilter();
    const scopeCampus =
      requestedCampus && requestedCampus.toUpperCase() !== 'ALL'
        ? requestedCampus
        : effCampus !== 'ALL'
        ? effCampus
        : '';

    const users = (this.state.users || []).filter((u) => {
      if (!scopeCampus) return true;
      if (!u.campus_id) return this.shouldAllowUnassignedRecords();
      return u.campus_id === scopeCampus || hasCrossCampusAuthority(u);
    });
    const students = (this.state.students || []).filter((s) => {
      if (!scopeCampus) return true;
      if (!s.campus_id) return this.shouldAllowUnassignedRecords();
      return s.campus_id === scopeCampus;
    });

    let targetUser = users.find(
      (u) => u.username.toLowerCase() === clean.toLowerCase() || (u.email && u.email.toLowerCase() === clean.toLowerCase())
    );
    let linkedStudent = params.targetStudentId
      ? students.find((s) => Number(s.student_id) === Number(params.targetStudentId))
      : undefined;
    if (!targetUser && !linkedStudent) {
      linkedStudent = students.find((s) => s.admission_no && s.admission_no.toLowerCase() === clean.toLowerCase());
    }
    if (!targetUser && linkedStudent?.user_id) {
      targetUser = (this.state.users || []).find((u) => u.id === linkedStudent!.user_id);
    }

    const resolvedCampusId = this.getWriteCampusId(
      targetUser?.campus_id && targetUser.campus_id !== 'all'
        ? targetUser.campus_id
        : linkedStudent?.campus_id || scopeCampus
    );

    const dup = this.state.password_reset_requests.find(
      (r) =>
        r.status === 'pending' &&
        (!r.campus_id || !resolvedCampusId || r.campus_id === resolvedCampusId) &&
        ((targetUser && Number(r.user_id) === Number(targetUser.id)) || r.username.toLowerCase() === clean.toLowerCase())
    );
    if (dup) {
      return { success: true, message: 'A password reset request for this account is already pending Admin review.', request: dup };
    }

    const reqItem: PasswordResetRequest = {
      request_id: `pwr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      user_id: targetUser?.id,
      username: targetUser?.username || clean,
      email: targetUser?.email || (clean.includes('@') ? clean : undefined),
      role: targetUser?.role || 'unknown',
      campus_id: resolvedCampusId,
      source: params.source,
      requested_by_user_id: params.requestedByUserId,
      requested_by_name: params.requestedByName,
      target_student_id: linkedStudent?.student_id,
      target_student_name: linkedStudent ? `${linkedStudent.first_name} ${linkedStudent.last_name}`.trim() : undefined,
      reason: params.reason?.trim() || 'Requested password reset',
      status: 'pending',
      requested_at: new Date().toISOString(),
    };
    this.state.password_reset_requests.unshift(reqItem);
    this.persist();
    return { success: true, message: 'Password reset request submitted to School Administration.', request: reqItem };
  }

  public resolvePasswordResetRequestLocal(
    requestId: string,
    action: 'approve' | 'reject',
    newPassword?: string,
    reviewerName?: string,
    adminNote?: string
  ): { success: boolean; message: string; request?: PasswordResetRequest } {
    if (!this.state.password_reset_requests) this.state.password_reset_requests = [];
    const idx = this.state.password_reset_requests.findIndex((r) => r.request_id === requestId);
    if (idx === -1) return { success: false, message: 'Reset request not found.' };
    const req = this.state.password_reset_requests[idx];
    const effCampus = this.getEffectiveCampusFilter();
    if (effCampus !== 'ALL' && req.campus_id && req.campus_id !== effCampus) {
      return { success: false, message: 'Access denied: reset request belongs to another school.' };
    }
    if (action === 'approve') {
      const cleanPass = (newPassword || '').trim();
      if (cleanPass.length < 6) {
        return { success: false, message: 'Temporary password must be at least 6 characters.' };
      }
      const targetUser = req.user_id
        ? this.state.users.find((u) => Number(u.id) === Number(req.user_id))
        : this.state.users.find(
            (u) =>
              (!req.campus_id || !u.campus_id || u.campus_id === req.campus_id) &&
              (u.username.toLowerCase() === req.username.toLowerCase() ||
                (req.email && u.email && u.email.toLowerCase() === req.email.toLowerCase()))
          );
      if (targetUser) {
        if (effCampus !== 'ALL' && (hasCrossCampusAuthority(targetUser) || (targetUser.campus_id && targetUser.campus_id !== effCampus))) {
          return { success: false, message: 'Access denied: cannot modify account outside your school.' };
        }
        targetUser.password_hash = cleanPass;
        targetUser.password_changed = false;
        targetUser.first_login = true;
        targetUser.privileges = {
          ...(targetUser.privileges || {}),
          password_changed: false,
          first_login_acknowledged: false,
        };
        targetUser.updated_at = new Date().toISOString().split('T')[0];
      }
    }
    const updated: PasswordResetRequest = {
      ...req,
      status: action === 'approve' ? 'approved' : 'rejected',
      resolved_at: new Date().toISOString(),
      resolved_by: reviewerName || 'Administrator',
      admin_note: adminNote?.trim() || req.admin_note,
    };
    this.state.password_reset_requests[idx] = updated;
    this.persist();
    return {
      success: true,
      request: updated,
      message: action === 'approve' ? 'Password updated and request marked approved.' : 'Password reset request declined.',
    };
  }

  public adminSetUserPasswordLocal(userId: number, newPassword: string): void {
    const clean = newPassword.trim();
    if (clean.length < 6) return;
    const u = this.state.users.find((usr) => Number(usr.id) === Number(userId));
    if (!u) return;
    const effCampus = this.getEffectiveCampusFilter();
    if (effCampus !== 'ALL' && (hasCrossCampusAuthority(u) || (u.campus_id && u.campus_id !== effCampus))) {
      return;
    }
    u.password_hash = clean;
    u.password_changed = true;
    u.first_login = false;
    u.privileges = {
      ...(u.privileges || {}),
      password_changed: true,
      first_login_acknowledged: true,
    };
    u.updated_at = new Date().toISOString().split('T')[0];
    this.persist();
  }

  public parentResetChildPasswordLocal(
    parentUserId: number,
    studentId: number,
    newPassword: string
  ): { success: boolean; message: string } {
    const clean = newPassword.trim();
    if (clean.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters.' };
    }
    const child = this.state.students.find(
      (s) => Number(s.student_id) === Number(studentId) && Number(s.parent_id) === Number(parentUserId)
    );
    if (!child) {
      return { success: false, message: 'You can only reset passwords for pupils linked to your parent account.' };
    }
    const u = this.state.users.find((usr) => Number(usr.id) === Number(child.user_id) && usr.role === 'student');
    if (!u) {
      return { success: false, message: 'Linked student login account not found.' };
    }
    u.password_hash = clean;
    u.password_changed = true;
    u.first_login = false;
    u.privileges = {
      ...(u.privileges || {}),
      password_changed: true,
      first_login_acknowledged: true,
    };
    u.updated_at = new Date().toISOString().split('T')[0];
    this.persist();
    return {
      success: true,
      message: `Password updated for ${child.first_name} ${child.last_name} (${u.username}).`,
    };
  }

  public getClassSubjects(classId: number): (SubjectDefinition & { teacher_name?: string; teacher_id?: number })[] {
    const classObj = this.getClassById(classId);
    const assignments = this.scopeCollection(this.state.subject_assignments || []).filter((sa) => sa.class_id === classId);
    const allTeachers = this.getTeachers();
    const teachers = classObj?.campus_id
      ? allTeachers.filter((t) => !t.campus_id || t.campus_id === classObj.campus_id)
      : allTeachers;
    const subjects = this.getSubjects();

    const classDiv = classObj ? this.getClassDivision(classObj) : 'SECONDARY';
    const compatibleAssignments = classObj
      ? assignments.filter((sa) => this.isSubjectCompatibleWithDivision(sa.subject_name, classDiv))
      : assignments;

    if (compatibleAssignments.length > 0) {
      return compatibleAssignments.map((sa) => {
        const subDef = subjects.find((s) => s.name.toUpperCase() === sa.subject_name.toUpperCase()) || {
          id: sa.subject_name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
          name: sa.subject_name.toUpperCase(),
          code: sa.subject_name.substring(0, 3).toUpperCase() + '101',
          is_elective: false,
          department: 'General',
        };
        const teacher = teachers.find((t) => t.teacher_id === sa.teacher_id) || allTeachers.find((t) => t.teacher_id === sa.teacher_id);
        const resolvedIsElective = sa.is_elective !== undefined ? Boolean(sa.is_elective) : Boolean(subDef.is_elective);
        return {
          ...subDef,
          is_elective: resolvedIsElective,
          is_compulsory: !resolvedIsElective,
          teacher_name: teacher ? `${teacher.first_name} ${teacher.last_name}` : sa.teacher_name || 'Assigned Faculty',
          teacher_id: sa.teacher_id,
        };
      });
    }

    // Default class curriculum filtered by Zambian education level
    let filteredSubjects = subjects;
    if (classObj) {
      const cName = classObj.class_name.toLowerCase();
      const secDiv = (classObj.section_division || '').toUpperCase();

      if (secDiv === 'ECE' || cName.includes('baby') || cName.includes('middle') || cName.includes('reception') || cName.includes('nursery')) {
        filteredSubjects = subjects.filter(
          (s) => s.education_level === 'ECE' || (s.grade_levels && s.grade_levels.some((g) => g.toLowerCase().includes('reception') || g.toLowerCase().includes('baby')))
        );
      } else if (cName.includes('grade 1') || cName.includes('grade 2') || cName.includes('grade 3') || cName.includes('grade 4')) {
        filteredSubjects = subjects.filter(
          (s) => s.education_level === 'PRIMARY' && (s.grade_levels ? s.grade_levels.some((g) => g.includes('1') || g.includes('2') || g.includes('3') || g.includes('4')) : true)
        );
      } else if (cName.includes('grade 5') || cName.includes('grade 6') || cName.includes('grade 7')) {
        filteredSubjects = subjects.filter(
          (s) => (s.education_level === 'PRIMARY' || s.department === 'Special Papers') && (s.grade_levels ? s.grade_levels.some((g) => g.includes('5') || g.includes('6') || g.includes('7')) : true)
        );
      } else if (cName.includes('grade 8') || cName.includes('grade 9')) {
        filteredSubjects = subjects.filter(
          (s) => s.education_level === 'JUNIOR_SECONDARY' || (s.grade_levels && s.grade_levels.some((g) => g.includes('8') || g.includes('9')))
        );
      } else if (cName.includes('grade 10') || cName.includes('grade 11') || cName.includes('grade 12')) {
        filteredSubjects = subjects.filter(
          (s) => s.education_level === 'SENIOR_SECONDARY' || (s.grade_levels && s.grade_levels.some((g) => g.includes('10') || g.includes('11') || g.includes('12')))
        );
      } else if (secDiv === 'PRIMARY') {
        filteredSubjects = subjects.filter((s) => s.education_level === 'PRIMARY');
      } else if (secDiv === 'SECONDARY') {
        filteredSubjects = subjects.filter((s) => s.education_level === 'JUNIOR_SECONDARY' || s.education_level === 'SENIOR_SECONDARY');
      }
    }

    if (filteredSubjects.length === 0 && classObj) {
      const fallbackDiv = this.getClassDivision(classObj);
      const divFiltered = this.getSubjectsForDivision(fallbackDiv);
      if (divFiltered.length > 0) {
        filteredSubjects = divFiltered;
      }
    }

    if (filteredSubjects.length === 0) {
      filteredSubjects = subjects;
    }

    return filteredSubjects.map((subDef) => {
      const teacher = teachers[0];
      return {
        ...subDef,
        teacher_name: teacher ? `${teacher.first_name} ${teacher.last_name}` : 'Staff Teacher',
        teacher_id: teacher?.teacher_id,
      };
    });
  }

  public assignSubjectToClass(classId: number, subjectName: string, teacherId?: number, isElective?: boolean): void {
    const subUpper = subjectName.trim().toUpperCase();
    const existing = this.state.subject_assignments.find(
      (sa) => sa.class_id === classId && sa.subject_name.toUpperCase() === subUpper
    );
    const subDef = this.getSubjects().find((s) => s.name.toUpperCase() === subUpper);
    const classObj = this.getClassById(classId);
    if (!classObj && this.getEffectiveCampusFilter() !== 'ALL') {
      return;
    }
    const classDiv = this.getClassDivision(classObj || classId);

    if (classObj && !this.isSubjectCompatibleWithDivision(subDef || subUpper, classDiv)) {
      // Prevent cross-division subject allocation (e.g., Primary subject into Secondary class and vice versa)
      return;
    }

    const isCompatibleTeacher = (t?: Teacher) => {
      if (!t) return false;
      if (classObj?.campus_id && t.campus_id && t.campus_id !== classObj.campus_id) return false;
      if (!t.section_division || t.section_division === 'ALL') return true;
      return String(t.section_division).toUpperCase().trim() === classDiv;
    };

    const scopedTeachers = classObj?.campus_id
      ? this.state.teachers.filter((t) => !t.campus_id || t.campus_id === classObj.campus_id)
      : this.getTeachers();

    const requestedTeacher = teacherId
      ? scopedTeachers.find((t) => Number(t.teacher_id) === Number(teacherId))
      : undefined;
    if (teacherId && !requestedTeacher) {
      return;
    }
    if (teacherId && requestedTeacher && !isCompatibleTeacher(requestedTeacher)) {
      // Prevent cross-division or cross-tenant assignment
      return;
    }

    const fallbackTeacher =
      (classObj?.class_teacher_id
        ? scopedTeachers.find((t) => Number(t.teacher_id) === Number(classObj.class_teacher_id))
        : undefined) ||
      scopedTeachers.find((t) => isCompatibleTeacher(t)) ||
      scopedTeachers[0];

    const teacher = requestedTeacher || fallbackTeacher;
    const resolvedTeacherId = teacher?.teacher_id || 1;
    const teacherName = teacher ? `${teacher.first_name} ${teacher.last_name}` : 'Assigned Faculty';
    const writeCampus = this.getWriteCampusId(classObj?.campus_id);

    if (existing) {
      if (teacherId && requestedTeacher) {
        existing.teacher_id = requestedTeacher.teacher_id;
        existing.teacher_name = teacherName;
      }
      if (isElective !== undefined) {
        existing.is_elective = isElective;
      }
      if (!existing.campus_id) existing.campus_id = writeCampus;
    } else {
      const nextId = Math.max(0, ...this.state.subject_assignments.map((sa) => sa.assignment_id)) + 1;
      const resolvedElective = isElective !== undefined ? isElective : Boolean(subDef?.is_elective);
      this.state.subject_assignments.push({
        assignment_id: nextId,
        teacher_id: resolvedTeacherId,
        class_id: classId,
        subject_name: subUpper,
        academic_year: this.getSystemInfo().academic_year || '2026',
        is_elective: resolvedElective,
        campus_id: writeCampus,
        teacher_name: teacherName,
        class_name: classObj?.class_name || 'Class',
        section: classObj?.section || '',
      });
    }
    this.persist();
  }

  public setClassSubjectType(classId: number, subjectName: string, isElective: boolean): void {
    const subUpper = subjectName.trim().toUpperCase();
    const existing = this.state.subject_assignments.find(
      (sa) => sa.class_id === classId && sa.subject_name.toUpperCase() === subUpper
    );
    if (existing) {
      existing.is_elective = isElective;
      this.persist();
    } else {
      this.assignSubjectToClass(classId, subUpper, undefined, isElective);
    }
  }

  public removeSubjectFromClass(classId: number, subjectName: string): void {
    const subUpper = subjectName.trim().toUpperCase();
    this.state.subject_assignments = this.state.subject_assignments.filter(
      (sa) => !(sa.class_id === classId && sa.subject_name.toUpperCase() === subUpper)
    );
    this.persist();
  }

  public getClasses(): SchoolClass[] {
    const campusFilter = this.getEffectiveCampusFilter();
    const allowUnassigned = this.shouldAllowUnassignedRecords();
    const mapped = this.state.classes
      .filter((c: any) => !c?._deleted)
      .map((c) => {
        const teacher = c.class_teacher_id
          ? this.state.teachers.find((t) => t.teacher_id === c.class_teacher_id)
          : undefined;
        const targetCampus = c.campus_id || '';
        return {
          ...c,
          batch_name: c.batch_name || 'Batch 2025-2026',
          academic_year: c.academic_year || '2025-2026',
          shift: c.shift || 'Morning',
          status: c.status || 'active',
          class_teacher_name: c.class_teacher_name || (teacher ? `${teacher.first_name} ${teacher.last_name}` : undefined),
          total_students: this.state.students.filter(
            (s: any) => !s?._deleted && s.class_id === c.class_id && (!targetCampus || !s.campus_id || s.campus_id === targetCampus)
          ).length,
        };
      });
    return filterRecordsStrictlyByTenant(mapped, campusFilter, { allowUnassigned });
  }

  public getClassById(classId: number): SchoolClass | undefined {
    return this.getClasses().find((c) => c.class_id === classId);
  }

  public getBatches(): AcademicBatch[] {
    const classes = this.getClasses();
    const scopedBatches = this.scopeCollection(this.state.batches || []);
    return scopedBatches.map((b) => {
      const teacher = b.teacher_in_charge_id
        ? this.state.teachers.find((t) => t.teacher_id === b.teacher_in_charge_id)
        : undefined;
      
      const linkedClasses = classes.filter(
        (c) => (b.class_ids && b.class_ids.includes(c.class_id)) || c.batch_name === b.batch_name
      );
      const totalStudents = linkedClasses.reduce((acc, c) => acc + (c.total_students || 0), 0);

      return {
        ...b,
        teacher_name: b.teacher_name || (teacher ? `${teacher.first_name} ${teacher.last_name}` : undefined),
        class_ids: linkedClasses.map((c) => c.class_id),
        total_students: totalStudents > 0 ? totalStudents : (b.total_students || 0),
      };
    });
  }

  public getBatchById(batchId: string): AcademicBatch | undefined {
    return this.getBatches().find((b) => b.batch_id === batchId);
  }

  public getTeachers(): Teacher[] {
    const campusFilter = this.getEffectiveCampusFilter();
    const allowUnassigned = this.shouldAllowUnassignedRecords();
    const mapped = this.state.teachers
      .filter((t: any) => !t?._deleted)
      .map((t) => {
        const u = this.state.users.find((user) => user.id === t.user_id);
        return {
          ...t,
          campus_id: t.campus_id || u?.campus_id,
          email: u?.email ?? `${(t.last_name || 'teacher').toLowerCase()}@ryn.edu`,
        };
      });
    return filterRecordsStrictlyByTenant(mapped, campusFilter, { allowUnassigned });
  }

  public getStudents(): Student[] {
    const campusFilter = this.getEffectiveCampusFilter();
    const allowUnassigned = this.shouldAllowUnassignedRecords();
    const mapped = this.state.students
      .filter((s: any) => !s?._deleted)
      .map((s) => {
        const c = this.state.classes.find((cls) => cls.class_id === s.class_id);
        const u = this.state.users.find((user) => user.id === s.user_id);
        const parentUser = this.state.users.find((user) => user.id === s.parent_id);
        return {
          ...s,
          campus_id: s.campus_id || c?.campus_id || u?.campus_id,
          class_name: c ? c.class_name : 'Unassigned',
          section: c ? c.section : '',
          email: u?.email ?? `${(s.first_name || 'student').toLowerCase()}.${(s.last_name || 'user').toLowerCase()}@student.edu`,
          parent_name:
            (parentUser?.privileges as any)?.full_name ||
            (s.parent_name && s.parent_name !== 'N/A' ? s.parent_name : undefined) ||
            (parentUser?.username ? parentUser.username.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) : 'N/A'),
        };
      });
    return filterRecordsStrictlyByTenant(mapped, campusFilter, { allowUnassigned });
  }

  public getActiveStudents(): Student[] {
    return this.getStudents().filter((s) => !s.status || s.status === 'active' || s.status === 'promoted');
  }

  public getStudentsByClass(classId: number): Student[] {
    return this.getStudents().filter((s: Student) => s.class_id === classId);
  }

  public getSiblingStudents(parentId: number): Student[] {
    return this.getStudents().filter((s) => s.parent_id === parentId);
  }

  public getSubjectAssignments(): SubjectAssignment[] {
    const visibleClassIds = new Set(this.getClasses().map((c) => Number(c.class_id)));
    const campusFilter = this.getEffectiveCampusFilter();
    return this.state.subject_assignments
      .filter((sa) => campusFilter === 'ALL' || visibleClassIds.has(Number(sa.class_id)))
      .map((sa) => {
        const t = this.state.teachers.find((tch) => tch.teacher_id === sa.teacher_id);
        const c = this.state.classes.find((cls) => cls.class_id === sa.class_id);
        return {
          ...sa,
          campus_id: sa.campus_id || c?.campus_id,
          teacher_name: t ? `${t.first_name} ${t.last_name}` : 'Unknown Teacher',
          class_name: c?.class_name ?? '',
          section: c?.section ?? '',
        };
      });
  }

  public getAttendance(): AttendanceRecord[] {
    const visibleStudentIds = new Set(this.getStudents().map((s) => Number(s.student_id)));
    const campusFilter = this.getEffectiveCampusFilter();
    if (campusFilter === 'ALL') return [...this.state.attendance];
    return this.state.attendance.filter((a) => visibleStudentIds.has(Number(a.student_id)));
  }

  public getAttendanceByClassAndDate(classId: number, date: string): { student: Student; record?: AttendanceRecord }[] {
    const classStudents = this.getStudents().filter((s) => s.class_id === classId);
    return classStudents.map((student) => {
      const record = this.state.attendance.find(
        (a) => a.student_id === student.student_id && a.date === date
      );
      return { student, record };
    });
  }

  public getStudentAttendanceHistory(studentId: number) {
    const records = this.state.attendance
      .filter((a) => a.student_id === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));

    const total = records.length;
    const present = records.filter((r) => r.status === 'present').length;
    const absent = records.filter((r) => r.status === 'absent').length;
    const late = records.filter((r) => r.status === 'late').length;
    const excused = records.filter((r) => r.status === 'excused').length;
    const rate = total > 0 ? Math.round((present / total) * 100) : 100;

    return { records, summary: { total, present, absent, late, excused, rate } };
  }

  public getMarks(): MarkRecord[] {
    const visibleStudentIds = new Set(this.getStudents().map((s) => Number(s.student_id)));
    return this.state.marks.filter(
      (m: any) => !m?._deleted && (this.getEffectiveCampusFilter() === 'ALL' || visibleStudentIds.has(Number(m.student_id)))
    );
  }

  public getStudentMarks(studentId: number, term?: string): { marks: MarkRecord[]; average: number; overallGrade: string } {
    let records = this.state.marks.filter((m) => m.student_id === studentId);
    if (term) {
      records = records.filter((m) => m.term === term);
    }
    const sum = records.reduce((acc, curr) => acc + this.toNum(curr.score, 0), 0);
    const average = records.length > 0 ? Number((sum / records.length).toFixed(1)) : 0;
    
    const gradeInfo = this.convertScoreToGrade(average);
    const overallGrade = gradeInfo.grade;

    return { marks: records, average, overallGrade };
  }

  public getFees(filter?: { studentId?: number; parentId?: number }): FeeRecord[] {
    const students = this.getStudents();
    const visibleStudentIds = new Set(students.map((s) => Number(s.student_id)));
    const campusFilter = this.getEffectiveCampusFilter();
    let fees = this.state.fees
      .filter((f: any) => !f?._deleted && (campusFilter === 'ALL' || visibleStudentIds.has(Number(f.student_id))))
      .map((f) => {
        const s = students.find((st) => st.student_id === f.student_id);
        return {
          ...f,
          first_name: s?.first_name ?? 'Student',
          last_name: s?.last_name ?? '',
          admission_no: s?.admission_no ?? '',
          class_name: s?.class_name ?? '',
          section: s?.section ?? '',
        };
      });

    if (filter?.studentId) {
      fees = fees.filter((f) => f.student_id === filter.studentId);
    }
    if (filter?.parentId) {
      const childIds = students.filter((s) => s.parent_id === filter.parentId).map((s) => s.student_id);
      fees = fees.filter((f) => childIds.includes(f.student_id));
    }
    return fees;
  }

  public getTimetable(classId: number): TimetableEntry[] {
    const visibleClassIds = new Set(this.getClasses().map((c) => Number(c.class_id)));
    if (!visibleClassIds.has(Number(classId)) && this.getEffectiveCampusFilter() !== 'ALL') {
      return [];
    }
    return this.state.timetable.filter((t: any) => !t?._deleted && t.class_id === classId);
  }

  // --- EXAM MANAGEMENT & GRADING SCALES ---

  public getGradingScale(): GradingScaleRule[] {
    const campus = this.getActiveOrTargetCampus();
    if (campus) {
      if (Array.isArray(campus.grading_scales) && campus.grading_scales.length > 0) {
        return [...campus.grading_scales];
      }
      return this.isPrimaryCampus(campus.campus_id)
        ? [...(this.state.grading_scales || DEFAULT_GRADING_SCALE)]
        : [...DEFAULT_GRADING_SCALE];
    }
    return this.state.grading_scales || DEFAULT_GRADING_SCALE;
  }

  public updateGradingScale(rules: GradingScaleRule[]) {
    const campus = this.getActiveOrTargetCampus();
    if (campus) {
      campus.grading_scales = [...rules];
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.grading_scales = [...rules];
    }
    this.persist();
  }

  // --- MULTI-SYSTEM CAMPUSES & BRANCHES ---
  public getCampuses(): SchoolCampus[] {
    if (this.activeUserScope && !hasCrossCampusAuthority(this.activeUserScope)) {
      const eff = resolveEffectiveCampusId(this.activeUserScope, null, this.state.campuses?.[0]?.campus_id || 'campus_sec');
      return this.state.campuses.filter((c) => c.campus_id === eff);
    }
    return [...this.state.campuses];
  }

  public getActiveCampusId(): string {
    if (this.activeUserScope && !hasCrossCampusAuthority(this.activeUserScope)) {
      return resolveEffectiveCampusId(this.activeUserScope, null, this.state.campuses?.[0]?.campus_id || 'campus_sec');
    }
    return this.state.active_campus_id || 'all';
  }

  public getActiveCampus(): SchoolCampus | undefined {
    const activeId = this.getActiveCampusId();
    if (!activeId || activeId === 'all') {
      return this.state.campuses[0];
    }
    return this.state.campuses.find((c) => c.campus_id === activeId) || this.state.campuses[0];
  }

  public setActiveCampusId(campusId: string): void {
    if (this.activeUserScope && !hasCrossCampusAuthority(this.activeUserScope)) {
      const pinned = resolveEffectiveCampusId(this.activeUserScope, null, this.state.campuses?.[0]?.campus_id || 'campus_sec');
      this.state.active_campus_id = pinned;
      this.persist();
      return;
    }
    this.state.active_campus_id = campusId;
    this.persist();
  }

  public addCampus(campus: Omit<SchoolCampus, 'campus_id'> & { campus_id?: string }): SchoolCampus {
    if (this.activeUserScope && !hasCrossCampusAuthority(this.activeUserScope)) {
      throw new Error('Only Superadmin can provision additional schools or campuses.');
    }
    if ((this.state.campuses || []).length === 1 && this.state.campuses[0]?.campus_id) {
      this.backfillUnassignedRecordsToPrimaryCampus(this.state.campuses[0].campus_id);
    }
    const nextId = campus.campus_id?.trim() || `campus_${Date.now()}`;
    const newCampus: SchoolCampus = {
      ...campus,
      campus_id: nextId,
    };
    this.state.campuses.push(newCampus);
    this.persist();
    return newCampus;
  }

  public updateCampus(campusId: string, updates: Partial<SchoolCampus>): void {
    if (this.activeUserScope && !hasCrossCampusAuthority(this.activeUserScope)) {
      const assigned = resolveEffectiveCampusId(this.activeUserScope, null, this.state.campuses?.[0]?.campus_id || 'campus_sec');
      if (campusId !== assigned) return;
    }
    const idx = this.state.campuses.findIndex((c) => c.campus_id === campusId);
    if (idx !== -1) {
      const prev = this.state.campuses[idx];
      const isSuperadminActor = !this.activeUserScope || hasCrossCampusAuthority(this.activeUserScope);
      const prevEffectiveLogo =
        prev.logo_url !== undefined
          ? prev.logo_url
          : this.isPrimaryCampus(campusId)
          ? (this.state.system_info?.logo_url ?? '')
          : '';
      const sanitizedUpdates: Partial<SchoolCampus> = { ...updates };
      if (!isSuperadminActor) {
        delete sanitizedUpdates.logo_removed;
        if (sanitizedUpdates.logo_url !== undefined && !String(sanitizedUpdates.logo_url).trim() && prevEffectiveLogo) {
          sanitizedUpdates.logo_url = prevEffectiveLogo;
        }
      } else {
        if (sanitizedUpdates.logo_removed === true) {
          sanitizedUpdates.logo_url = '';
        } else if (
          sanitizedUpdates.logo_url !== undefined &&
          String(sanitizedUpdates.logo_url).trim() &&
          sanitizedUpdates.logo_removed === undefined
        ) {
          sanitizedUpdates.logo_removed = false;
        }
      }
      this.state.campuses[idx] = { ...prev, ...sanitizedUpdates };
      this.persist();
    }
  }

  public deleteCampus(campusId: string): { success: boolean; message: string } {
    if (this.activeUserScope && !hasCrossCampusAuthority(this.activeUserScope)) {
      return { success: false, message: 'Only Superadmin can delete school workspaces.' };
    }
    if ((this.state.campuses || []).length <= 1) {
      return { success: false, message: 'Cannot delete the sole active school workspace.' };
    }
    if (this.isPrimaryCampus(campusId)) {
      return { success: false, message: 'Cannot delete the primary platform school workspace.' };
    }
    this.state.campuses = this.state.campuses.filter((c) => c.campus_id !== campusId);
    if (this.state.active_campus_id === campusId) {
      this.state.active_campus_id = this.state.campuses[0]?.campus_id || 'all';
    }
    this.persist();
    return { success: true, message: 'School workspace removed.' };
  }

  public seedFullExamRegistry(): void {
    this.state.exams = [...INITIAL_EXAMS];
    this.state.exam_marks = [...INITIAL_EXAM_MARKS];
    if (!this.state.classes || this.state.classes.length === 0) {
      this.state.classes = [...INITIAL_CLASSES];
    }
    if (!this.state.students || this.state.students.length === 0) {
      this.state.students = [...INITIAL_STUDENTS];
    }
    if (!this.state.campuses || this.state.campuses.length === 0) {
      this.state.campuses = [...INITIAL_CAMPUSES];
    }
    this.persist();
  }

  public convertScoreToCurriculum(
    score: number,
    system: CurriculumSystem = 'National_9_Point'
  ): { grade: string; points: number; standard: string } {
    const clamped = Math.max(0, Math.min(100, Math.round(score * 10) / 10));

    if (system === 'Cambridge_IGCSE') {
      if (clamped >= 90) return { grade: 'A*', points: 1, standard: 'OUTSTANDING' };
      if (clamped >= 80) return { grade: 'A', points: 2, standard: 'EXCELLENT' };
      if (clamped >= 70) return { grade: 'B', points: 3, standard: 'VERY GOOD' };
      if (clamped >= 60) return { grade: 'C', points: 4, standard: 'GOOD PASS' };
      if (clamped >= 50) return { grade: 'D', points: 5, standard: 'SATISFACTORY' };
      if (clamped >= 40) return { grade: 'E', points: 6, standard: 'ADEQUATE' };
      if (clamped >= 30) return { grade: 'F', points: 7, standard: 'MINIMAL PASS' };
      if (clamped >= 20) return { grade: 'G', points: 8, standard: 'ELEMENTARY' };
      return { grade: 'U', points: 9, standard: 'UNGRADED' };
    }

    if (system === 'GPA_4_Scale') {
      if (clamped >= 95) return { grade: 'A+', points: 4.0, standard: 'HONORS' };
      if (clamped >= 90) return { grade: 'A', points: 3.8, standard: 'HIGH DISTINCTION' };
      if (clamped >= 85) return { grade: 'B+', points: 3.4, standard: 'DISTINCTION' };
      if (clamped >= 80) return { grade: 'B', points: 3.0, standard: 'COMMENDABLE' };
      if (clamped >= 75) return { grade: 'C+', points: 2.5, standard: 'SATISFACTORY' };
      if (clamped >= 70) return { grade: 'C', points: 2.0, standard: 'PASS' };
      if (clamped >= 60) return { grade: 'D', points: 1.0, standard: 'CONDITIONAL PASS' };
      return { grade: 'F', points: 0.0, standard: 'FAIL' };
    }

    if (system === 'CBC_Competency') {
      if (clamped >= 80) return { grade: 'EE', points: 1, standard: 'EXCEEDING EXPECTATIONS' };
      if (clamped >= 65) return { grade: 'ME', points: 2, standard: 'MEETING EXPECTATIONS' };
      if (clamped >= 50) return { grade: 'AE', points: 3, standard: 'APPROACHING EXPECTATIONS' };
      return { grade: 'BE', points: 4, standard: 'BELOW EXPECTATIONS' };
    }

    return this.convertScoreToGrade(clamped);
  }

  public convertScoreToGrade(score: number): { grade: string; points: number; standard: string } {
    const scales = this.getGradingScale();
    const match = scales.find((r) => score >= r.min_score);
    if (match) {
      return { grade: match.grade, points: match.points, standard: match.standard };
    }
    return { grade: '9', points: 9, standard: 'UNSATISFACTORY' };
  }

  public getExams(classId?: number, term?: string, campusId?: string): Exam[] {
    const effectiveCampus = campusId && campusId !== 'all' ? campusId : this.getEffectiveCampusFilter();
    const allowUnassigned = this.shouldAllowUnassignedRecords();
    let list = this.state.exams
      .filter((e: any) => !e?._deleted)
      .map((e) => {
        const c = this.state.classes.find((cls) => cls.class_id === e.class_id);
        return {
          ...e,
          class_name: c?.class_name || 'Grade 9',
          section: c?.section || '9A',
          campus_id: e.campus_id || c?.campus_id || (allowUnassigned ? 'campus_sec' : undefined),
        };
      });
    if (classId) list = list.filter((e) => e.class_id === classId);
    if (term) list = list.filter((e) => e.term === term);
    if (effectiveCampus && effectiveCampus !== 'ALL' && effectiveCampus !== 'all') {
      list = filterRecordsStrictlyByTenant(list, effectiveCampus, { allowUnassigned });
    }
    return list;
  }

  public createExam(data: Omit<Exam, 'exam_id'>): Exam {
    const nextId = Math.max(0, ...this.state.exams.map((e) => e.exam_id)) + 1;
    const cls = this.state.classes.find((c) => Number(c.class_id) === Number(data.class_id));
    const newExam: Exam = {
      ...data,
      campus_id: this.getWriteCampusId(data.campus_id || cls?.campus_id),
      exam_id: nextId,
    };
    this.state.exams.push(newExam);
    this.persist();
    return newExam;
  }

  public deleteExam(examId: number) {
    this.state.exams = this.state.exams.filter((e) => e.exam_id !== examId);
    this.state.exam_marks = this.state.exam_marks.filter((m) => m.exam_id !== examId);
    this.persist();
  }

  public getExamMarks(examId: number): ExamMark[] {
    const students = this.getStudents();
    const visibleStudentIds = new Set(students.map((st) => Number(st.student_id)));
    const campusFilter = this.getEffectiveCampusFilter();
    return this.state.exam_marks
      .filter((m) => m.exam_id === examId && (campusFilter === 'ALL' || visibleStudentIds.has(Number(m.student_id))))
      .map((m) => {
        const s = students.find((st) => st.student_id === m.student_id);
        return {
          ...m,
          first_name: s?.first_name,
          last_name: s?.last_name,
          admission_no: s?.admission_no,
        };
      });
  }

  public saveExamMarks(examId: number, marks: { student_id: number; marks_obtained: number; remarks?: string }[]) {
    marks.forEach((item) => {
      const evaluation = this.convertScoreToGrade(item.marks_obtained);
      const existingIdx = this.state.exam_marks.findIndex(
        (m) => m.exam_id === examId && m.student_id === item.student_id
      );
      if (existingIdx !== -1) {
        this.state.exam_marks[existingIdx].marks_obtained = item.marks_obtained;
        this.state.exam_marks[existingIdx].grade = evaluation.grade;
        this.state.exam_marks[existingIdx].points = evaluation.points;
        this.state.exam_marks[existingIdx].standard = evaluation.standard;
        this.state.exam_marks[existingIdx].remarks = item.remarks;
      } else {
        const nextId = Math.max(0, ...this.state.exam_marks.map((m) => m.exam_mark_id)) + 1;
        this.state.exam_marks.push({
          exam_mark_id: nextId,
          exam_id: examId,
          student_id: item.student_id,
          marks_obtained: item.marks_obtained,
          grade: evaluation.grade,
          points: evaluation.points,
          standard: evaluation.standard,
          remarks: item.remarks,
        });
      }
    });
    this.persist();
  }

  public bulkImportExamMarks(examId: number, textData: string): { imported: number; errors: string[] } {
    const lines = textData
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return { imported: 0, errors: [] };

    const exam = this.state.exams.find((e) => e.exam_id === examId);
    const allStudents = this.getStudents();
    const classStudents = exam?.class_id
      ? allStudents.filter((s) => s.class_id === exam.class_id)
      : allStudents;

    const splitQuotedLine = (line: string, delim: ',' | '\t' | ';'): string[] => {
      const cells: string[] = [];
      let cur = '';
      let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQ = !inQ;
          }
        } else if (ch === delim && !inQ) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells.map((c) => (/^'[=+\-@\t\r]/.test(c) ? c.slice(1) : c));
    };

    const delim: ',' | '\t' | ';' = lines[0].includes('\t')
      ? '\t'
      : lines[0].includes(';') && !lines[0].includes(',')
      ? ';'
      : ',';
    const firstParts = splitQuotedLine(lines[0], delim);
    const normHeaders = firstParts.map((h) => h.toUpperCase().replace(/\(.*?\)/g, '').replace(/[^A-Z0-9]+/g, ' ').trim());
    const hasHeader = normHeaders.some(
      (h) =>
        h.includes('ADMISSION') ||
        h.includes('CANDIDATE') ||
        h.includes('STUDENT') ||
        h.includes('PUPIL') ||
        h.includes('MARK') ||
        h.includes('SCORE') ||
        h === 'CLASS'
    );

    let admIdx = firstParts[0] === '#' || normHeaders[0] === 'NO' ? 1 : 0;
    let marksIdx = admIdx + 1;
    let remarksIdx = marksIdx + 1;
    let classIdx = -1;

    if (hasHeader) {
      const foundAdm = normHeaders.findIndex((h) => h.includes('ADMISSION') || h === 'ADM NO' || h === 'ADM');
      if (foundAdm !== -1) admIdx = foundAdm;

      const foundClass = normHeaders.findIndex((h) => h === 'CLASS' || h === 'GRADE');
      if (foundClass !== -1) classIdx = foundClass;

      const foundMarks = normHeaders.findIndex(
        (h, i) =>
          i !== admIdx &&
          i !== foundClass &&
          (h.includes('FINAL MARKS') || h.includes('MARK') || h.includes('SCORE'))
      );
      if (foundMarks !== -1) marksIdx = foundMarks;

      const foundRemarks = normHeaders.findIndex(
        (h) => h.includes('REMARK') || h.includes('COMMENT')
      );
      remarksIdx = foundRemarks !== -1 ? foundRemarks : marksIdx + 1;
    }

    const examClassObj = exam?.class_id ? this.state.classes.find((c) => c.class_id === exam.class_id) : undefined;
    const normClassTok = (v: string) =>
      String(v || '').toUpperCase().replace(/[()\[\]·\-_]+/g, ' ').replace(/\s+/g, ' ').trim();

    const dataLines = hasHeader ? lines.slice(1) : lines;
    let imported = 0;
    const errors: string[] = [];
    const entries: { student_id: number; marks_obtained: number; remarks?: string }[] = [];

    dataLines.forEach((line, index) => {
      const lineDelim: ',' | '\t' | ';' = line.includes('\t')
        ? '\t'
        : line.includes(';') && !line.includes(',')
        ? ';'
        : delim;
      const parts = splitQuotedLine(line, lineDelim);
      if (parts.length < 2) {
        errors.push(`Line ${index + 1}: Expected "AdmissionNo/Name, Marks"`);
        return;
      }
      if (classIdx !== -1 && parts[classIdx]?.trim() && examClassObj) {
        const rowTok = normClassTok(parts[classIdx]);
        const targetFull = normClassTok(`${examClassObj.class_name} ${examClassObj.section || ''}`);
        const targetName = normClassTok(examClassObj.class_name);
        if (rowTok !== targetFull && rowTok !== targetName) {
          errors.push(`Line ${index + 1}: Class "${parts[classIdx]}" does not match ${examClassObj.class_name} (${examClassObj.section}) (blocked).`);
          return;
        }
      }
      const identifier = (parts[admIdx] || parts[0] || '').trim();
      const marksVal = parseFloat(parts[marksIdx] ?? parts[1] ?? '');
      if (!identifier) {
        errors.push(`Line ${index + 1}: Missing student identifier.`);
        return;
      }
      if (isNaN(marksVal)) {
        errors.push(`Line ${index + 1}: Marks "${parts[marksIdx] ?? parts[1]}" is invalid`);
        return;
      }

      const cleanIdent = identifier.toLowerCase();
      const match = classStudents.find(
        (s) =>
          (s.admission_no || '').toLowerCase() === cleanIdent ||
          s.student_id.toString() === cleanIdent ||
          `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase() === cleanIdent
      );

      if (!match) {
        const otherMatch = allStudents.find(
          (s) =>
            (s.admission_no || '').toLowerCase() === cleanIdent ||
            s.student_id.toString() === cleanIdent
        );
        if (otherMatch && exam?.class_id) {
          errors.push(
            `Line ${index + 1}: Pupil "${identifier}" belongs to another class, not ${exam.class_name || 'this exam class'} (blocked to prevent mixing class data).`
          );
        } else {
          errors.push(`Line ${index + 1}: Student "${identifier}" not found in exam class.`);
        }
        return;
      }

      entries.push({
        student_id: match.student_id,
        marks_obtained: marksVal,
        remarks: parts[remarksIdx] || undefined,
      });
      imported++;
    });

    if (entries.length > 0) {
      this.saveExamMarks(examId, entries);
    }

    return { imported, errors };
  }

  public bulkImportSubjectMarks(payload: {
    class_id: number;
    subject_name: string;
    term: string;
    exam_id?: number | null;
    assessment_col_id?: string | null;
    records: Array<{
      student_identifier: string;
      score: number | null;
      did_not_sit?: boolean;
      remarks?: string;
      assessment_scores?: Record<string, number | null>;
      assessment_dns?: Record<string, boolean>;
    }>;
  }): { success: boolean; importedCount: number; errors: string[] } {
    const studentsInClass = this.getStudentsByClass(payload.class_id);
    const allStudents = this.getStudents();
    const cols = this.getAssessmentColumns(payload.term);
    const defaultClassCriteria = this.getMarksCalculationCriteria(payload.class_id);
    const subUpper = payload.subject_name.trim().toUpperCase();
    let importedCount = 0;
    const errors: string[] = [];
    const examEntries: { student_id: number; marks_obtained: number; remarks?: string }[] = [];

    payload.records.forEach((record, index) => {
      const cleanIdent = (record.student_identifier || '').trim().toLowerCase();
      if (!cleanIdent) {
        errors.push(`Row ${index + 1}: Missing student identifier (Admission No or Name).`);
        return;
      }

      // Strictly scope lookup to students enrolled in payload.class_id (never mix across classes)
      const student = studentsInClass.find(
        (s) =>
          (s.admission_no || '').toLowerCase() === cleanIdent ||
          s.student_id.toString() === cleanIdent ||
          `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase() === cleanIdent ||
          `${s.last_name || ''} ${s.first_name || ''}`.toLowerCase() === cleanIdent
      );

      if (!student) {
        const otherClassStudent = allStudents.find(
          (s) =>
            (s.admission_no || '').toLowerCase() === cleanIdent ||
            s.student_id.toString() === cleanIdent ||
            `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase() === cleanIdent
        );
        if (otherClassStudent) {
          const otherClass = this.state.classes.find((c) => c.class_id === otherClassStudent.class_id);
          const otherLabel = otherClass
            ? `${otherClass.class_name} (${otherClass.section})`
            : otherClassStudent.class_name || 'another class';
          errors.push(
            `Row ${index + 1}: Pupil "${record.student_identifier}" belongs to ${otherLabel}, not the selected class (blocked to keep class data isolated).`
          );
        } else {
          errors.push(`Row ${index + 1}: Student "${record.student_identifier}" not found in the selected class.`);
        }
        return;
      }

      const existingRecord = this.state.subject_scores.find(
        (s) =>
          s.student_id === student!.student_id &&
          s.subject_name.toUpperCase() === subUpper &&
          s.term === payload.term
      );
      const isPrimary = this.isPrimaryStudent(student.student_id);
      const hasAssessmentTargeting = Boolean(
        payload.assessment_col_id || record.assessment_scores || record.assessment_dns
      );

      if (hasAssessmentTargeting) {
        const mergedScores: Record<string, number | null> = {
          ...(existingRecord?.assessment_scores || {}),
        };
        const mergedDns: Record<string, boolean> = {
          ...(existingRecord?.assessment_dns || {}),
        };

        if (payload.assessment_col_id) {
          const targetCol = cols.find((c) => c.id === payload.assessment_col_id);
          const maxMarks = targetCol ? targetCol.max_marks : 100;
          const colIsEot = targetCol
            ? isEndOfTermColumn(targetCol)
            : payload.assessment_col_id === 'end_of_term';
          const colDns = Boolean(
            record.assessment_dns?.[payload.assessment_col_id] ?? record.did_not_sit
          );
          const rawScore =
            record.assessment_scores && record.assessment_scores[payload.assessment_col_id] !== undefined
              ? record.assessment_scores[payload.assessment_col_id]
              : record.score;

          if (colDns) {
            mergedDns[payload.assessment_col_id] = true;
            mergedScores[payload.assessment_col_id] = null;
            if (colIsEot) {
              mergedDns.end_of_term = true;
              mergedScores.end_of_term = null;
              mergedScores.end_of_term_150 = null;
            }
          } else if (rawScore !== null && rawScore !== undefined && Number.isFinite(Number(rawScore))) {
            const clamped = Math.max(0, Math.min(maxMarks, Math.round(Number(rawScore) * 10) / 10));
            mergedScores[payload.assessment_col_id] = clamped;
            delete mergedDns[payload.assessment_col_id];
            if (colIsEot) {
              delete mergedDns.end_of_term;
            } else {
              delete mergedDns.ca_pct;
            }
          }
        }

        if (record.assessment_scores) {
          Object.entries(record.assessment_scores).forEach(([colId, rawVal]) => {
            if (payload.assessment_col_id && colId === payload.assessment_col_id) return;
            const col = cols.find((c) => c.id === colId);
            const maxMarks = col ? col.max_marks : colId === 'end_of_term_150' ? 150 : 100;
            const colIsEot = col ? isEndOfTermColumn(col) : colId === 'end_of_term';
            const isColDns = Boolean(record.assessment_dns?.[colId]);

            if (isColDns) {
              mergedDns[colId] = true;
              mergedScores[colId] = null;
              if (colIsEot) {
                mergedDns.end_of_term = true;
                mergedScores.end_of_term = null;
                mergedScores.end_of_term_150 = null;
              }
            } else if (rawVal !== null && rawVal !== undefined && Number.isFinite(Number(rawVal))) {
              const clamped = Math.max(0, Math.min(maxMarks, Math.round(Number(rawVal) * 10) / 10));
              mergedScores[colId] = clamped;
              delete mergedDns[colId];
              if (colIsEot) {
                delete mergedDns.end_of_term;
              } else {
                delete mergedDns.ca_pct;
              }
            }
          });
        }

        if (record.assessment_dns) {
          Object.entries(record.assessment_dns).forEach(([colId, isColDns]) => {
            if (payload.assessment_col_id && colId === payload.assessment_col_id) return;
            const col = cols.find((c) => c.id === colId);
            const colIsEot = col ? isEndOfTermColumn(col) : colId === 'end_of_term';
            if (isColDns) {
              mergedDns[colId] = true;
              mergedScores[colId] = null;
              if (colIsEot) {
                mergedDns.end_of_term = true;
                mergedScores.end_of_term = null;
                mergedScores.end_of_term_150 = null;
              }
            } else {
              delete mergedDns[colId];
              if (colIsEot) {
                delete mergedDns.end_of_term;
              } else {
                delete mergedDns.ca_pct;
              }
            }
          });
        }

        const studentCriteria = this.getMarksCalculationCriteria(student.class_id ?? payload.class_id);
        const computed = computeSubjectMarksFromCriteria(mergedScores, cols, studentCriteria, {
          isPrimary,
          assessmentDns: mergedDns,
        });
        if (computed.caPct !== null) {
          mergedScores.ca_pct = computed.caPct;
        } else {
          delete mergedScores.ca_pct;
        }
        if (isPrimary) {
          if (computed.endOfTermPrimary150 !== null) {
            mergedScores.end_of_term_150 = computed.endOfTermPrimary150;
          } else {
            delete mergedScores.end_of_term_150;
          }
        }

        const remarkToSave =
          record.remarks !== undefined && record.remarks.trim() !== ''
            ? record.remarks
            : existingRecord?.teacher_comment;

        this.autoSaveStudentSubjectMark({
          student_id: student.student_id,
          subject_name: subUpper,
          term: payload.term,
          final_score: computed.finalScore,
          did_not_sit: false,
          assessment_dns: mergedDns,
          assessment_scores: mergedScores,
          teacher_comment: remarkToSave,
        });

        if (payload.exam_id) {
          const examVal =
            payload.assessment_col_id && mergedScores[payload.assessment_col_id] !== null && mergedScores[payload.assessment_col_id] !== undefined
              ? Number(mergedScores[payload.assessment_col_id])
              : computed.finalScore ?? 0;
          examEntries.push({
            student_id: student.student_id,
            marks_obtained: examVal,
            remarks: remarkToSave,
          });
        }
      } else {
        const isRawLegacy = defaultClassCriteria.score_scale_mode === 'raw';
        const scoreVal = record.did_not_sit
          ? 0
          : isRawLegacy
          ? Math.max(0, Math.round((Number(record.score) || 0) * 10) / 10)
          : Math.max(0, Math.min(100, Number(record.score) || 0));

        this.autoSaveStudentSubjectMark({
          student_id: student.student_id,
          subject_name: subUpper,
          term: payload.term,
          final_score: scoreVal,
          did_not_sit: record.did_not_sit,
          assessment_scores: { end_of_term: scoreVal },
          teacher_comment: record.remarks,
        });

        if (payload.exam_id) {
          examEntries.push({
            student_id: student.student_id,
            marks_obtained: scoreVal,
            remarks: record.remarks,
          });
        }
      }

      importedCount++;
    });

    if (payload.exam_id && examEntries.length > 0) {
      this.saveExamMarks(payload.exam_id, examEntries);
    }

    return {
      success: importedCount > 0,
      importedCount,
      errors,
    };
  }

  public bulkImportMultiSubjectMarks(payload: {
    class_id: number;
    term: string;
    subjects: string[];
    assessment_col_id?: string | null;
    rows: Array<{
      student_identifier: string;
      scores: Record<string, number | null>;
      did_not_sit_map?: Record<string, boolean>;
    }>;
  }): { success: boolean; totalScoresSaved: number; studentsUpdated: number; errors: string[] } {
    const studentsInClass = this.getStudentsByClass(payload.class_id);
    const allStudents = this.getStudents();
    const cols = this.getAssessmentColumns(payload.term);
    const classCriteria = this.getMarksCalculationCriteria(payload.class_id);
    const targetCol = payload.assessment_col_id
      ? cols.find((c) => c.id === payload.assessment_col_id)
      : undefined;
    let totalScoresSaved = 0;
    let studentsUpdated = 0;
    const errors: string[] = [];

    payload.rows.forEach((row, rowIndex) => {
      const cleanIdent = (row.student_identifier || '').trim().toLowerCase();
      if (!cleanIdent) {
        errors.push(`Row ${rowIndex + 1}: Missing student identifier.`);
        return;
      }

      const student = studentsInClass.find(
        (s) =>
          (s.admission_no || '').toLowerCase() === cleanIdent ||
          s.student_id.toString() === cleanIdent ||
          `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase() === cleanIdent ||
          `${s.last_name || ''} ${s.first_name || ''}`.toLowerCase() === cleanIdent
      );

      if (!student) {
        const otherClassStudent = allStudents.find(
          (s) =>
            (s.admission_no || '').toLowerCase() === cleanIdent ||
            s.student_id.toString() === cleanIdent ||
            `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase() === cleanIdent
        );
        if (otherClassStudent) {
          const otherClass = this.state.classes.find((c) => c.class_id === otherClassStudent.class_id);
          const otherLabel = otherClass
            ? `${otherClass.class_name} (${otherClass.section})`
            : otherClassStudent.class_name || 'another class';
          errors.push(
            `Row ${rowIndex + 1}: Pupil "${row.student_identifier}" belongs to ${otherLabel}, not the selected class (blocked to keep class data isolated).`
          );
        } else {
          errors.push(`Row ${rowIndex + 1}: Pupil "${row.student_identifier}" not found in the selected class.`);
        }
        return;
      }

      const isPrimary = this.isPrimaryStudent(student.student_id);
      let studentSavedScores = 0;

      payload.subjects.forEach((subj) => {
        const subUpper = subj.trim().toUpperCase();
        const rawScore = row.scores[subj] !== undefined ? row.scores[subj] : row.scores[subUpper];
        const isDns = !!(row.did_not_sit_map && (row.did_not_sit_map[subj] || row.did_not_sit_map[subUpper]));
        const hasNumeric = rawScore !== null && rawScore !== undefined && !isNaN(Number(rawScore));

        if (!isDns && !hasNumeric) return;

        if (payload.assessment_col_id) {
          const targetId = payload.assessment_col_id;
          const maxMarks = targetCol ? targetCol.max_marks : 100;
          const colIsEot = targetCol ? isEndOfTermColumn(targetCol) : targetId === 'end_of_term';
          const existingRecord = this.state.subject_scores.find(
            (s) =>
              s.student_id === student!.student_id &&
              s.subject_name.toUpperCase() === subUpper &&
              s.term === payload.term
          );
          const mergedScores: Record<string, number | null> = {
            ...(existingRecord?.assessment_scores || {}),
          };
          const mergedDns: Record<string, boolean> = {
            ...(existingRecord?.assessment_dns || {}),
          };

          if (isDns) {
            mergedDns[targetId] = true;
            mergedScores[targetId] = null;
            if (colIsEot) {
              mergedDns.end_of_term = true;
              mergedScores.end_of_term = null;
              mergedScores.end_of_term_150 = null;
            }
          } else {
            const clamped = Math.max(0, Math.min(maxMarks, Math.round(Number(rawScore) * 10) / 10));
            mergedScores[targetId] = clamped;
            delete mergedDns[targetId];
            if (colIsEot) {
              delete mergedDns.end_of_term;
            } else {
              delete mergedDns.ca_pct;
            }
          }

          const studentCriteria = this.getMarksCalculationCriteria(student!.class_id ?? payload.class_id);
          const computed = computeSubjectMarksFromCriteria(mergedScores, cols, studentCriteria, {
            isPrimary,
            assessmentDns: mergedDns,
          });
          if (computed.caPct !== null) {
            mergedScores.ca_pct = computed.caPct;
          } else {
            delete mergedScores.ca_pct;
          }
          if (isPrimary) {
            if (computed.endOfTermPrimary150 !== null) {
              mergedScores.end_of_term_150 = computed.endOfTermPrimary150;
            } else {
              delete mergedScores.end_of_term_150;
            }
          }

          this.autoSaveStudentSubjectMark({
            student_id: student!.student_id,
            subject_name: subUpper,
            term: payload.term,
            final_score: computed.finalScore,
            did_not_sit: false,
            assessment_dns: mergedDns,
            assessment_scores: mergedScores,
            teacher_comment: existingRecord?.teacher_comment,
          });
        } else {
          const isRawLegacy = classCriteria.score_scale_mode === 'raw';
          const scoreVal = isDns
            ? 0
            : isRawLegacy
            ? Math.max(0, Math.round(Number(rawScore) * 10) / 10)
            : Math.max(0, Math.min(100, Number(rawScore)));
          this.autoSaveStudentSubjectMark({
            student_id: student!.student_id,
            subject_name: subUpper,
            term: payload.term,
            final_score: scoreVal,
            did_not_sit: isDns,
            assessment_scores: { end_of_term: scoreVal },
          });
        }

        studentSavedScores++;
        totalScoresSaved++;
      });

      if (studentSavedScores > 0) {
        studentsUpdated++;
      }
    });

    return {
      success: totalScoresSaved > 0,
      totalScoresSaved,
      studentsUpdated,
      errors,
    };
  }

  public getExamAnalytics(examId: number) {
    const marks = this.getExamMarks(examId);
    if (marks.length === 0) {
      return {
        totalStudents: 0,
        average: 0,
        highestScore: 0,
        lowestScore: 0,
        passedCount: 0,
        failedCount: 0,
        passRatio: '0%',
        distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7': 0, '8': 0, '9': 0 } as Record<string, number>,
        topScorers: [] as ExamMark[],
      };
    }

    const scores = marks.map((m) => this.toNum(m.marks_obtained, 0));
    const sum = scores.reduce((a, b) => a + b, 0);
    const average = Number((sum / scores.length).toFixed(1));
    const highestScore = Math.max(...scores);
    const lowestScore = Math.min(...scores);
    const passedCount = marks.filter((m) => m.marks_obtained >= 40).length;
    const failedCount = marks.length - passedCount;
    const passRatio = `${Math.round((passedCount / marks.length) * 100)}%`;

    const distribution: Record<string, number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7': 0, '8': 0, '9': 0 };
    marks.forEach((m) => {
      const g = m.grade || '9';
      if (distribution[g] !== undefined) distribution[g]++;
    });

    const topScorers = [...marks].sort((a, b) => b.marks_obtained - a.marks_obtained).slice(0, 3);

    return {
      totalStudents: marks.length,
      average,
      highestScore,
      lowestScore,
      passedCount,
      failedCount,
      passRatio,
      distribution,
      topScorers,
    };
  }

  // --- ASSESSMENT COLUMNS & REPORT CARD ROWS MANAGEMENT (PER-PERIOD) ---

  public getAssessmentColumns(term?: string): AssessmentColumn[] {
    const campus = this.getActiveOrTargetCampus();
    const termMap = campus
      ? campus.term_assessment_columns || (this.isPrimaryCampus(campus.campus_id) ? this.state.system_info?.term_assessment_columns : undefined)
      : this.state.system_info?.term_assessment_columns;
    if (term && term.trim() && termMap && typeof termMap === 'object') {
      const key = this.normalizeTermKey(term);
      if (Array.isArray(termMap[key])) {
        return [...termMap[key]];
      }
      const matchedKey = Object.keys(termMap).find((k) => this.normalizeTermKey(k) === key);
      if (matchedKey && Array.isArray(termMap[matchedKey])) {
        return [...termMap[matchedKey]];
      }
    }
    if (campus) {
      if (Array.isArray(campus.assessment_columns) && campus.assessment_columns.length > 0) {
        return [...campus.assessment_columns];
      }
      return this.isPrimaryCampus(campus.campus_id) ? [...this.state.assessment_columns] : [...DEFAULT_ASSESSMENT_COLUMNS];
    }
    return [...this.state.assessment_columns];
  }

  private writeAssessmentColumnsForScope(nextCols: AssessmentColumn[], term?: string) {
    const cleanCols = nextCols.map((c) => ({
      ...c,
      max_marks: Math.max(1, Number(c.max_marks) || 20),
    }));
    const campus = this.getActiveOrTargetCampus();
    const currentTermKey = this.normalizeTermKey(campus?.current_term || this.state.system_info?.current_term);

    if (campus) {
      if (term && term.trim()) {
        const key = this.normalizeTermKey(term);
        const prevMap = { ...(campus.term_assessment_columns || {}) };
        const existingKey = Object.keys(prevMap).find((k) => this.normalizeTermKey(k) === key);
        if (existingKey && existingKey !== key) delete prevMap[existingKey];
        prevMap[key] = cleanCols;
        campus.term_assessment_columns = prevMap;
        if (key === currentTermKey) {
          campus.assessment_columns = cleanCols;
        }
      } else {
        campus.assessment_columns = cleanCols;
      }
    }

    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      if (term && term.trim()) {
        const key = this.normalizeTermKey(term);
        const prevMap = { ...(this.state.system_info?.term_assessment_columns || {}) };
        const existingKey = Object.keys(prevMap).find((k) => this.normalizeTermKey(k) === key);
        if (existingKey && existingKey !== key) {
          delete prevMap[existingKey];
        }
        prevMap[key] = cleanCols;
        this.state.system_info = {
          ...this.state.system_info,
          term_assessment_columns: prevMap,
        };
        if (key === currentTermKey) {
          this.state.assessment_columns = cleanCols;
        }
      } else {
        this.state.assessment_columns = cleanCols;
      }
    }

    (this.state as any).assessment_columns_customized = true;
    this.persist();
  }

  public addAssessmentColumn(
    column: {
      label: string;
      max_marks: number;
      category?: 'ca' | 'end_of_term';
      weight_pct?: number;
    },
    term?: string
  ): AssessmentColumn {
    const cleanLabel = column.label.trim().toUpperCase();
    const id = cleanLabel.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now().toString().slice(-4);
    const inferredCategory: 'ca' | 'end_of_term' =
      column.category ||
      (cleanLabel.includes('END') || cleanLabel.includes('EXAM') ? 'end_of_term' : 'ca');
    const newCol: AssessmentColumn = {
      id,
      label: cleanLabel,
      max_marks: Math.max(1, Number(column.max_marks) || 20),
      category: inferredCategory,
      ...(column.weight_pct !== undefined ? { weight_pct: Math.max(0, Number(column.weight_pct) || 0) } : {}),
    };
    const current = this.getAssessmentColumns(term);
    this.writeAssessmentColumnsForScope([...current, newCol], term);
    return newCol;
  }

  public updateAssessmentColumn(
    columnId: string,
    patch: Partial<Pick<AssessmentColumn, 'label' | 'max_marks' | 'category' | 'weight_pct'>>,
    term?: string
  ): void {
    const cleanPatchLabel = patch.label !== undefined ? patch.label.trim().toUpperCase() : undefined;
    const current = this.getAssessmentColumns(term);
    const next = current.map((c) => {
      if (c.id !== columnId) return c;
      return {
        ...c,
        ...(cleanPatchLabel ? { label: cleanPatchLabel } : {}),
        ...(patch.max_marks !== undefined ? { max_marks: Math.max(1, Number(patch.max_marks) || c.max_marks) } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.weight_pct !== undefined ? { weight_pct: Math.max(0, Number(patch.weight_pct) || 0) } : {}),
      };
    });
    this.writeAssessmentColumnsForScope(next, term);

    if (cleanPatchLabel) {
      const targetTerm = term || this.getCurrentTerm();
      const repCols = this.getReportCardColumns(targetTerm);
      let repChanged = false;
      const updatedRepCols = repCols.map((rc) => {
        if (rc.id === columnId || rc.col_id === columnId) {
          repChanged = true;
          return { ...rc, label: cleanPatchLabel };
        }
        return rc;
      });
      if (repChanged) {
        this.setReportCardColumns(updatedRepCols, targetTerm);
      }
    }
  }

  public removeAssessmentColumn(columnId: string, term?: string) {
    const current = this.getAssessmentColumns(term);
    const next = current.filter((c) => c.id !== columnId);
    this.writeAssessmentColumnsForScope(next, term);
    // Also remove from report card columns for this term if present
    if (term && term.trim()) {
      const repCols = this.getReportCardColumns(term);
      if (repCols.some((rc) => rc.id === columnId || rc.col_id === columnId)) {
        this.removeReportCardColumn(columnId, term);
      }
    }
  }

  public updateAssessmentColumns(cols: AssessmentColumn[], term?: string) {
    this.writeAssessmentColumnsForScope(cols, term);
  }

  public copyAssessmentColumnsToAllTerms(sourceTerm?: string) {
    const sourceCols = this.getAssessmentColumns(sourceTerm);
    const campus = this.getActiveOrTargetCampus();
    if (campus) {
      campus.assessment_columns = [...sourceCols];
      campus.term_assessment_columns = {};
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.assessment_columns = [...sourceCols];
      this.state.system_info = {
        ...this.state.system_info,
        term_assessment_columns: {},
      };
    }
    (this.state as any).assessment_columns_customized = true;
    this.persist();
  }

  public getDefaultReportCardColumns(): ReportCardColumnConfig[] {
    return [
      { id: '__ca__', label: 'CONTINUOUS ASSESSMENT', kind: 'ca_summary' },
      { id: '__eot__', label: 'END OF TERM', kind: 'eot_summary' },
    ];
  }

  private normalizeClassKey(classId?: number | null): string | null {
    if (classId === null || classId === undefined || !Number.isFinite(Number(classId)) || Number(classId) <= 0) {
      return null;
    }
    return String(Number(classId));
  }

  private resolveReportCampus(classId?: number | null): SchoolCampus | undefined {
    const clsKey = this.normalizeClassKey(classId);
    if (clsKey) {
      const cls = this.state.classes.find((c) => Number(c.class_id) === Number(clsKey));
      if (cls?.campus_id) {
        return this.getActiveOrTargetCampus(cls.campus_id);
      }
    }
    return this.getActiveOrTargetCampus();
  }

  public hasClassReportCardColumnsOverride(term?: string, classId?: number | null): boolean {
    const clsKey = this.normalizeClassKey(classId);
    if (!clsKey) return false;
    const termKey = this.normalizeTermKey(term);
    const campus = this.resolveReportCampus(classId);
    const classAll =
      campus?.class_term_report_columns ||
      (!campus || this.isPrimaryCampus(campus.campus_id) ? this.state.system_info?.class_term_report_columns : undefined);
    const classMap = classAll?.[clsKey];
    if (!classMap || typeof classMap !== 'object') return false;
    return Object.keys(classMap).some((k) => this.normalizeTermKey(k) === termKey && Array.isArray(classMap[k]));
  }

  public getReportCardColumns(term?: string, classId?: number | null): ReportCardColumnConfig[] {
    const key = this.normalizeTermKey(term);
    const clsKey = this.normalizeClassKey(classId);
    const campus = this.resolveReportCampus(classId);
    const allowRoot = !campus || this.isPrimaryCampus(campus.campus_id);

    if (clsKey) {
      const classAll = campus?.class_term_report_columns || (allowRoot ? this.state.system_info?.class_term_report_columns : undefined);
      const classMap = classAll?.[clsKey];
      if (classMap && typeof classMap === 'object') {
        if (Array.isArray(classMap[key])) {
          return classMap[key].map((c) => ({ ...c }));
        }
        const matchedClassTermKey = Object.keys(classMap).find((k) => this.normalizeTermKey(k) === key);
        if (matchedClassTermKey && Array.isArray(classMap[matchedClassTermKey])) {
          return classMap[matchedClassTermKey].map((c) => ({ ...c }));
        }
      }
    }
    const map = campus?.term_report_columns || (allowRoot ? this.state.system_info?.term_report_columns : undefined);
    if (map && typeof map === 'object') {
      if (Array.isArray(map[key])) {
        return map[key].map((c) => ({ ...c }));
      }
      const matchedKey = Object.keys(map).find((k) => this.normalizeTermKey(k) === key);
      if (matchedKey && Array.isArray(map[matchedKey])) {
        return map[matchedKey].map((c) => ({ ...c }));
      }
    }
    return this.getDefaultReportCardColumns();
  }

  public setReportCardColumns(cols: ReportCardColumnConfig[], term?: string, classId?: number | null): void {
    const key = this.normalizeTermKey(term);
    const clsKey = this.normalizeClassKey(classId);
    const campus = this.resolveReportCampus(classId);
    const allowRoot = !campus || this.isPrimaryCampus(campus.campus_id);
    const cleaned = cols.map((c) => ({
      ...c,
      label: String(c.label || '').trim().toUpperCase() || c.id.toUpperCase(),
    }));
    if (clsKey) {
      const baseAll = campus?.class_term_report_columns || (allowRoot ? this.state.system_info?.class_term_report_columns : undefined) || {};
      const prevAllClasses = { ...baseAll };
      const prevClassMap = { ...(prevAllClasses[clsKey] || {}) };
      const existingKey = Object.keys(prevClassMap).find((k) => this.normalizeTermKey(k) === key);
      if (existingKey && existingKey !== key) {
        delete prevClassMap[existingKey];
      }
      prevClassMap[key] = cleaned;
      prevAllClasses[clsKey] = prevClassMap;
      if (campus) {
        campus.class_term_report_columns = prevAllClasses;
      }
      if (allowRoot) {
        this.state.system_info = {
          ...this.state.system_info,
          class_term_report_columns: prevAllClasses,
        };
      }
      this.persist();
      return;
    }
    const baseMap = campus?.term_report_columns || (allowRoot ? this.state.system_info?.term_report_columns : undefined) || {};
    const prevMap = { ...baseMap };
    const existingKey = Object.keys(prevMap).find((k) => this.normalizeTermKey(k) === key);
    if (existingKey && existingKey !== key) {
      delete prevMap[existingKey];
    }
    prevMap[key] = cleaned;
    if (campus) {
      campus.term_report_columns = prevMap;
    }
    if (allowRoot) {
      this.state.system_info = {
        ...this.state.system_info,
        term_report_columns: prevMap,
      };
    }
    this.persist();
  }

  public addReportCardColumn(col: ReportCardColumnConfig, term?: string, classId?: number | null): void {
    const current = this.getReportCardColumns(term, classId);
    const alreadyExists = current.some(
      (c) =>
        c.id === col.id ||
        (col.col_id && (c.col_id === col.col_id || c.id === col.col_id)) ||
        c.label.toUpperCase() === col.label.trim().toUpperCase()
    );
    if (alreadyExists) return;
    this.setReportCardColumns([...current, col], term, classId);
  }

  public removeReportCardColumn(columnId: string, term?: string, classId?: number | null): void {
    const current = this.getReportCardColumns(term, classId);
    const next = current.filter((c) => c.id !== columnId && c.col_id !== columnId);
    this.setReportCardColumns(next, term, classId);
  }

  public renameReportCardColumn(columnId: string, newLabel: string, term?: string, classId?: number | null): void {
    const clean = newLabel.trim().toUpperCase();
    if (!clean) return;
    const current = this.getReportCardColumns(term, classId);
    const targetCol = current.find((c) => c.id === columnId || c.col_id === columnId);
    const next = current.map((c) =>
      c.id === columnId || c.col_id === columnId ? { ...c, label: clean } : c
    );
    this.setReportCardColumns(next, term, classId);

    // Only rename the underlying global assessment column when editing globally (not per-class)
    if (!this.normalizeClassKey(classId)) {
      const linkedAssessmentId = targetCol?.col_id || targetCol?.id || columnId;
      const assessmentCols = this.getAssessmentColumns(term);
      if (assessmentCols.some((a) => a.id === linkedAssessmentId)) {
        const updatedCols = assessmentCols.map((a) =>
          a.id === linkedAssessmentId ? { ...a, label: clean } : a
        );
        this.writeAssessmentColumnsForScope(updatedCols, term);
      }
    }
  }

  public restoreDefaultReportCardColumns(term?: string, classId?: number | null): void {
    const key = this.normalizeTermKey(term);
    const clsKey = this.normalizeClassKey(classId);
    const campus = this.resolveReportCampus(classId);
    const allowRoot = !campus || this.isPrimaryCampus(campus.campus_id);
    if (clsKey) {
      const baseAll = campus?.class_term_report_columns || (allowRoot ? this.state.system_info?.class_term_report_columns : undefined) || {};
      const prevAll = { ...baseAll };
      const prevClassMap = { ...(prevAll[clsKey] || {}) };
      Object.keys(prevClassMap).forEach((k) => {
        if (this.normalizeTermKey(k) === key) {
          delete prevClassMap[k];
        }
      });
      if (Object.keys(prevClassMap).length === 0) {
        delete prevAll[clsKey];
      } else {
        prevAll[clsKey] = prevClassMap;
      }
      if (campus) campus.class_term_report_columns = prevAll;
      if (allowRoot) {
        this.state.system_info = {
          ...this.state.system_info,
          class_term_report_columns: prevAll,
        };
      }
      this.persist();
      return;
    }
    const baseMap = campus?.term_report_columns || (allowRoot ? this.state.system_info?.term_report_columns : undefined) || {};
    const prevMap = { ...baseMap };
    Object.keys(prevMap).forEach((k) => {
      if (this.normalizeTermKey(k) === key) {
        delete prevMap[k];
      }
    });
    if (campus) campus.term_report_columns = prevMap;
    if (allowRoot) {
      this.state.system_info = {
        ...this.state.system_info,
        term_report_columns: prevMap,
      };
    }
    this.persist();
  }

  public moveReportCardColumn(fromIndex: number, toIndex: number, term?: string, classId?: number | null): void {
    const current = this.getReportCardColumns(term, classId);
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= current.length ||
      toIndex >= current.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const next = [...current];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    this.setReportCardColumns(next, term, classId);
  }

  public getDefaultSecondaryReportColumns(): SecondaryReportColumnConfig[] {
    return [
      { id: 'marks100', label: 'MARKS (100)' },
      { id: 'classAvg', label: 'CLASS AVG' },
      { id: 'grade', label: 'GRADE' },
      { id: 'standard', label: 'STANDARD' },
      { id: 'teacherComment', label: 'TEACHER REMARK' },
    ];
  }

  public getSecondaryReportColumns(term?: string, classId?: number | null): SecondaryReportColumnConfig[] {
    const key = this.normalizeTermKey(term);
    const defaults = this.getDefaultSecondaryReportColumns();
    const clsKey = this.normalizeClassKey(classId);
    const campus = this.resolveReportCampus(classId);
    const allowRoot = !campus || this.isPrimaryCampus(campus.campus_id);
    let rawList: SecondaryReportColumnConfig[] | undefined;

    if (clsKey) {
      const classAll = campus?.class_term_secondary_columns || (allowRoot ? this.state.system_info?.class_term_secondary_columns : undefined);
      const classMap = classAll?.[clsKey];
      if (classMap && typeof classMap === 'object') {
        if (Array.isArray(classMap[key])) {
          rawList = classMap[key];
        } else {
          const matchedClassTermKey = Object.keys(classMap).find((k) => this.normalizeTermKey(k) === key);
          if (matchedClassTermKey && Array.isArray(classMap[matchedClassTermKey])) {
            rawList = classMap[matchedClassTermKey];
          }
        }
      }
    }

    if (!rawList) {
      const map = campus?.term_secondary_columns || (allowRoot ? this.state.system_info?.term_secondary_columns : undefined);
      if (map && typeof map === 'object') {
        if (Array.isArray(map[key])) {
          rawList = map[key];
        } else {
          const matchedKey = Object.keys(map).find((k) => this.normalizeTermKey(k) === key);
          if (matchedKey && Array.isArray(map[matchedKey])) {
            rawList = map[matchedKey];
          }
        }
      }
    }
    if (!rawList || rawList.length === 0) return defaults;
    const validIds = new Set(defaults.map((d) => d.id));
    const filtered = rawList.filter((c) => c && validIds.has(c.id)).map((c) => ({ ...c }));
    const seen = new Set(filtered.map((c) => c.id));
    defaults.forEach((d) => {
      if (!seen.has(d.id)) filtered.push({ ...d });
    });
    return filtered;
  }

  public setSecondaryReportColumns(cols: SecondaryReportColumnConfig[], term?: string, classId?: number | null): void {
    const key = this.normalizeTermKey(term);
    const clsKey = this.normalizeClassKey(classId);
    const campus = this.resolveReportCampus(classId);
    const allowRoot = !campus || this.isPrimaryCampus(campus.campus_id);
    const cleaned = cols.map((c) => ({
      ...c,
      label: String(c.label || '').trim().toUpperCase() || c.id.toUpperCase(),
    }));
    if (clsKey) {
      const baseAll = campus?.class_term_secondary_columns || (allowRoot ? this.state.system_info?.class_term_secondary_columns : undefined) || {};
      const prevAll = { ...baseAll };
      const prevClassMap = { ...(prevAll[clsKey] || {}) };
      const existingKey = Object.keys(prevClassMap).find((k) => this.normalizeTermKey(k) === key);
      if (existingKey && existingKey !== key) {
        delete prevClassMap[existingKey];
      }
      prevClassMap[key] = cleaned;
      prevAll[clsKey] = prevClassMap;
      if (campus) campus.class_term_secondary_columns = prevAll;
      if (allowRoot) {
        this.state.system_info = {
          ...this.state.system_info,
          class_term_secondary_columns: prevAll,
        };
      }
      this.persist();
      return;
    }
    const baseMap = campus?.term_secondary_columns || (allowRoot ? this.state.system_info?.term_secondary_columns : undefined) || {};
    const prevMap = { ...baseMap };
    const existingKey = Object.keys(prevMap).find((k) => this.normalizeTermKey(k) === key);
    if (existingKey && existingKey !== key) {
      delete prevMap[existingKey];
    }
    prevMap[key] = cleaned;
    if (campus) campus.term_secondary_columns = prevMap;
    if (allowRoot) {
      this.state.system_info = {
        ...this.state.system_info,
        term_secondary_columns: prevMap,
      };
    }
    this.persist();
  }

  public moveSecondaryReportCardColumn(fromIndex: number, toIndex: number, term?: string, classId?: number | null): void {
    const current = this.getSecondaryReportColumns(term, classId);
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= current.length ||
      toIndex >= current.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const next = [...current];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    this.setSecondaryReportColumns(next, term, classId);
  }

  public renameSecondaryReportColumn(
    colId: SecondaryReportColumnConfig['id'],
    newLabel: string,
    term?: string,
    classId?: number | null
  ): void {
    const clean = newLabel.trim().toUpperCase();
    if (!clean) return;
    const next = this.getSecondaryReportColumns(term, classId).map((c) =>
      c.id === colId ? { ...c, label: clean } : c
    );
    this.setSecondaryReportColumns(next, term, classId);
  }

  public restoreDefaultSecondaryReportColumns(term?: string, classId?: number | null): void {
    const key = this.normalizeTermKey(term);
    const clsKey = this.normalizeClassKey(classId);
    const campus = this.resolveReportCampus(classId);
    const allowRoot = !campus || this.isPrimaryCampus(campus.campus_id);
    if (clsKey) {
      const baseAll = campus?.class_term_secondary_columns || (allowRoot ? this.state.system_info?.class_term_secondary_columns : undefined) || {};
      const prevAll = { ...baseAll };
      const prevClassMap = { ...(prevAll[clsKey] || {}) };
      Object.keys(prevClassMap).forEach((k) => {
        if (this.normalizeTermKey(k) === key) {
          delete prevClassMap[k];
        }
      });
      if (Object.keys(prevClassMap).length === 0) {
        delete prevAll[clsKey];
      } else {
        prevAll[clsKey] = prevClassMap;
      }
      if (campus) campus.class_term_secondary_columns = prevAll;
      if (allowRoot) {
        this.state.system_info = {
          ...this.state.system_info,
          class_term_secondary_columns: prevAll,
        };
      }
      this.persist();
      return;
    }
    const baseMap = campus?.term_secondary_columns || (allowRoot ? this.state.system_info?.term_secondary_columns : undefined) || {};
    const prevMap = { ...baseMap };
    Object.keys(prevMap).forEach((k) => {
      if (this.normalizeTermKey(k) === key) {
        delete prevMap[k];
      }
    });
    if (campus) campus.term_secondary_columns = prevMap;
    if (allowRoot) {
      this.state.system_info = {
        ...this.state.system_info,
        term_secondary_columns: prevMap,
      };
    }
    this.persist();
  }

  public ensureTestColumnAndAddToReport(
    label: string,
    maxMarks: number,
    category: 'ca' | 'end_of_term',
    term?: string,
    classId?: number | null
  ): AssessmentColumn {
    const cleanLabel = label.trim().toUpperCase();
    const existingAssessments = this.getAssessmentColumns(term);
    let matched = existingAssessments.find(
      (c) => c.label.trim().toUpperCase() === cleanLabel
    );
    if (!matched) {
      matched = this.addAssessmentColumn(
        { label: cleanLabel, max_marks: maxMarks, category, weight_pct: maxMarks },
        term
      );
    }
    this.addReportCardColumn(
      {
        id: matched.id,
        label: matched.label,
        kind: 'assessment',
        col_id: matched.id,
      },
      term,
      classId
    );
    return matched;
  }

  public getTermReportRowsConfig(term?: string, classId?: number | null): {
    excluded_subjects: string[];
    extra_subjects: string[];
    show_total_row: boolean;
  } {
    const key = this.normalizeTermKey(term);
    const clsKey = this.normalizeClassKey(classId);
    const campus = this.resolveReportCampus(classId);
    const allowRoot = !campus || this.isPrimaryCampus(campus.campus_id);
    let raw: TermReportRowsConfig | undefined;

    if (clsKey) {
      const classAll = campus?.class_term_report_rows_config || (allowRoot ? this.state.system_info?.class_term_report_rows_config : undefined);
      const classMap = classAll?.[clsKey];
      if (classMap && typeof classMap === 'object') {
        raw = classMap[key];
        if (!raw) {
          const matchedClassTermKey = Object.keys(classMap).find((k) => this.normalizeTermKey(k) === key);
          if (matchedClassTermKey) raw = classMap[matchedClassTermKey];
        }
      }
    }

    if (!raw) {
      const map = campus?.term_report_rows_config || (allowRoot ? this.state.system_info?.term_report_rows_config : undefined);
      if (map && typeof map === 'object') {
        raw = map[key];
        if (!raw) {
          const matchedKey = Object.keys(map).find((k) => this.normalizeTermKey(k) === key);
          if (matchedKey) raw = map[matchedKey];
        }
      }
    }
    return {
      excluded_subjects: Array.isArray(raw?.excluded_subjects)
        ? raw!.excluded_subjects.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
        : [],
      extra_subjects: Array.isArray(raw?.extra_subjects)
        ? raw!.extra_subjects.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
        : [],
      show_total_row: raw?.show_total_row !== undefined ? Boolean(raw.show_total_row) : true,
    };
  }

  private updateTermReportRowsConfig(
    term: string | undefined,
    updater: (prev: {
      excluded_subjects: string[];
      extra_subjects: string[];
      show_total_row: boolean;
    }) => TermReportRowsConfig,
    classId?: number | null
  ) {
    const key = this.normalizeTermKey(term);
    const clsKey = this.normalizeClassKey(classId);
    const campus = this.resolveReportCampus(classId);
    const allowRoot = !campus || this.isPrimaryCampus(campus.campus_id);
    const current = this.getTermReportRowsConfig(term, classId);
    const nextCfg = updater(current);

    if (clsKey) {
      const baseAll = campus?.class_term_report_rows_config || (allowRoot ? this.state.system_info?.class_term_report_rows_config : undefined) || {};
      const prevAll = { ...baseAll };
      const prevClassMap = { ...(prevAll[clsKey] || {}) };
      const existingKey = Object.keys(prevClassMap).find((k) => this.normalizeTermKey(k) === key);
      if (existingKey && existingKey !== key) {
        delete prevClassMap[existingKey];
      }
      prevClassMap[key] = nextCfg;
      prevAll[clsKey] = prevClassMap;
      if (campus) campus.class_term_report_rows_config = prevAll;
      if (allowRoot) {
        this.state.system_info = {
          ...this.state.system_info,
          class_term_report_rows_config: prevAll,
        };
      }
      this.persist();
      return;
    }

    const baseMap = campus?.term_report_rows_config || (allowRoot ? this.state.system_info?.term_report_rows_config : undefined) || {};
    const prevMap = { ...baseMap };
    const existingKey = Object.keys(prevMap).find((k) => this.normalizeTermKey(k) === key);
    if (existingKey && existingKey !== key) {
      delete prevMap[existingKey];
    }
    prevMap[key] = nextCfg;
    if (campus) campus.term_report_rows_config = prevMap;
    if (allowRoot) {
      this.state.system_info = {
        ...this.state.system_info,
        term_report_rows_config: prevMap,
      };
    }
    this.persist();
  }

  public removeReportSubjectRowForTerm(term: string | undefined, subjectName: string, classId?: number | null): void {
    const upper = subjectName.trim().toUpperCase();
    if (!upper) return;
    this.updateTermReportRowsConfig(
      term,
      (prev) => ({
        ...prev,
        excluded_subjects: Array.from(new Set([...prev.excluded_subjects, upper])),
        extra_subjects: prev.extra_subjects.filter((s) => s !== upper),
      }),
      classId
    );
  }

  public addReportSubjectRowForTerm(
    term: string | undefined,
    subjectName: string,
    studentIdForCheck?: number,
    classId?: number | null
  ): void {
    const upper = subjectName.trim().toUpperCase();
    if (!upper) return;
    const baseEnrolled = studentIdForCheck
      ? this.getEnrolledSubjectsForStudent(studentIdForCheck).map((s) => s.name.toUpperCase())
      : classId
      ? this.getClassSubjects(classId).map((s) => s.name.toUpperCase())
      : this.getSubjects().map((s) => s.name.toUpperCase());
    const isAlreadyBase = baseEnrolled.includes(upper);
    this.updateTermReportRowsConfig(
      term,
      (prev) => ({
        ...prev,
        excluded_subjects: prev.excluded_subjects.filter((s) => s !== upper),
        extra_subjects: isAlreadyBase
          ? prev.extra_subjects
          : Array.from(new Set([...prev.extra_subjects, upper])),
      }),
      classId
    );
  }

  public setShowTotalRowForTerm(term: string | undefined, show: boolean, classId?: number | null): void {
    this.updateTermReportRowsConfig(
      term,
      (prev) => ({
        ...prev,
        show_total_row: show,
      }),
      classId
    );
  }

  public resetTermReportRowsConfig(term: string | undefined, classId?: number | null): void {
    const key = this.normalizeTermKey(term);
    const clsKey = this.normalizeClassKey(classId);
    const campus = this.resolveReportCampus(classId);
    const allowRoot = !campus || this.isPrimaryCampus(campus.campus_id);
    if (clsKey) {
      const baseAll = campus?.class_term_report_rows_config || (allowRoot ? this.state.system_info?.class_term_report_rows_config : undefined) || {};
      const prevAll = { ...baseAll };
      const prevClassMap = { ...(prevAll[clsKey] || {}) };
      Object.keys(prevClassMap).forEach((k) => {
        if (this.normalizeTermKey(k) === key) {
          delete prevClassMap[k];
        }
      });
      if (Object.keys(prevClassMap).length === 0) {
        delete prevAll[clsKey];
      } else {
        prevAll[clsKey] = prevClassMap;
      }
      if (campus) campus.class_term_report_rows_config = prevAll;
      if (allowRoot) {
        this.state.system_info = {
          ...this.state.system_info,
          class_term_report_rows_config: prevAll,
        };
      }
      this.persist();
      return;
    }
    const baseMap = campus?.term_report_rows_config || (allowRoot ? this.state.system_info?.term_report_rows_config : undefined) || {};
    const prevMap = { ...baseMap };
    Object.keys(prevMap).forEach((k) => {
      if (this.normalizeTermKey(k) === key) {
        delete prevMap[k];
      }
    });
    if (campus) campus.term_report_rows_config = prevMap;
    if (allowRoot) {
      this.state.system_info = {
        ...this.state.system_info,
        term_report_rows_config: prevMap,
      };
    }
    this.persist();
  }

  // --- RESULT LOCK & PERMISSIONS (PER-TERM & GLOBAL) ---

  public getCurrentTerm(): string {
    const campus = this.getActiveOrTargetCampus();
    if (campus?.current_term?.trim()) return campus.current_term.trim();
    const scopedYears = this.scopeCollection(this.state.academic_years || []);
    const activeScopedYear = scopedYears.find((y) => y.is_active);
    if (activeScopedYear?.current_term?.trim()) return activeScopedYear.current_term.trim();
    const sysTerm = String(this.state.system_info?.current_term || '').trim();
    if (sysTerm) return sysTerm;
    const years = this.state.academic_years || [];
    const activeYear = years.find((y) => y.is_active);
    if (activeYear?.current_term?.trim()) return activeYear.current_term.trim();
    return 'TERM 2 2026';
  }

  public isTermActive(term?: string): boolean {
    if (!term || !term.trim()) return true;
    return this.normalizeTermKey(term) === this.normalizeTermKey(this.getCurrentTerm());
  }

  public normalizeTermKey(term?: string): string {
    const fallback = this.getCurrentTerm();
    const raw = String(term || fallback).trim();
    return raw ? raw.toUpperCase() : fallback.toUpperCase();
  }

  public getAvailableTerms(): string[] {
    const sysInfo = this.getSystemInfo();
    const yearRaw = String(sysInfo.academic_year || '2026').trim();
    const yearMatch = yearRaw.match(/(\d{4})\s*$/);
    const activeYear = yearMatch ? yearMatch[1] : '2026';

    const termsSet = new Set<string>();
    const addTerm = (t?: string) => {
      const trimmed = String(t || '').trim();
      if (trimmed) termsSet.add(this.normalizeTermKey(trimmed));
    };

    // Active term first
    addTerm(this.getCurrentTerm());

    // Standard terms for current active year
    addTerm(`TERM 1 ${activeYear}`);
    addTerm(`TERM 2 ${activeYear}`);
    addTerm(`TERM 3 ${activeYear}`);

    // Preserve terms from scoped academic years
    this.getAcademicYears().forEach((y) => {
      addTerm(y.current_term);
      const yMatch = String(y.year_name || '').match(/(\d{4})\s*$/);
      if (yMatch) {
        addTerm(`TERM 1 ${yMatch[1]}`);
        addTerm(`TERM 2 ${yMatch[1]}`);
        addTerm(`TERM 3 ${yMatch[1]}`);
      }
    });

    const termLocks = this.getResultLock().term_locks || {};
    Object.keys(termLocks).forEach(addTerm);

    const campus = this.getActiveOrTargetCampus();
    const allowRoot = !campus || this.isPrimaryCampus(campus.campus_id);
    Object.keys(campus?.term_assessment_columns || (allowRoot ? this.state.system_info?.term_assessment_columns : undefined) || {}).forEach(addTerm);
    Object.keys(campus?.term_report_columns || (allowRoot ? this.state.system_info?.term_report_columns : undefined) || {}).forEach(addTerm);
    Object.keys(campus?.term_secondary_columns || (allowRoot ? this.state.system_info?.term_secondary_columns : undefined) || {}).forEach(addTerm);
    Object.keys(campus?.term_report_rows_config || (allowRoot ? this.state.system_info?.term_report_rows_config : undefined) || {}).forEach(addTerm);

    const visibleStudentIds = new Set(this.getStudents().map((s) => Number(s.student_id)));
    const eff = this.getEffectiveCampusFilter();
    const isVisibleStudent = (sid: number) => eff === 'ALL' || visibleStudentIds.has(Number(sid));

    (this.state.subject_scores || []).forEach((s) => { if (isVisibleStudent(s.student_id)) addTerm(s.term); });
    (this.state.marks || []).forEach((m) => { if (isVisibleStudent(m.student_id)) addTerm(m.term); });
    this.getExams().forEach((e) => addTerm(e.term));
    this.scopeCollection(this.state.online_exams || []).forEach((e) => addTerm(e.term));
    this.scopeCollection(this.state.learning_materials || []).forEach((m) => addTerm(m.term));
    this.scopeCollection(this.state.syllabus_topics || []).forEach((t) => addTerm(t.term));
    (this.state.attendance || []).forEach((a) => { if (isVisibleStudent(a.student_id)) addTerm(a.term); });
    (this.state.fees || []).forEach((f) => { if (isVisibleStudent(f.student_id)) addTerm(f.term); });
    this.scopeCollection(this.state.notices || []).forEach((n) => addTerm(n.term));
    this.scopeCollection(this.state.live_lessons || []).forEach((l) => addTerm(l.term));
    this.scopeCollection(this.state.calendar_events || [], true).forEach((ev) => addTerm(ev.term_label));

    if (this.state.student_remarks) {
      Object.keys(this.state.student_remarks).forEach((k) => {
        const m = k.match(/^remarks_(\d+)_(.+)$/);
        if (m && m[1] && m[2] && isVisibleStudent(Number(m[1]))) addTerm(m[2].replace(/_/g, ' '));
      });
    }

    return Array.from(termsSet);
  }

  public extractYearFromTerm(term?: string): string {
    const raw = String(term || '').trim();
    const matches = [...raw.matchAll(/(\d{4})/g)];
    if (matches.length > 0) {
      return matches[matches.length - 1][1];
    }
    const sysRaw = String(this.getSystemInfo().academic_year || '2026').trim();
    const sysMatches = [...sysRaw.matchAll(/(\d{4})/g)];
    return sysMatches.length > 0 ? sysMatches[sysMatches.length - 1][1] : '2026';
  }

  public getAvailableAcademicYearNames(): string[] {
    const yearsSet = new Set<string>();
    const addYear = (val?: string) => {
      if (!val) return;
      const matches = [...String(val).matchAll(/(\d{4})/g)];
      if (matches.length > 0) {
        yearsSet.add(matches[matches.length - 1][1]);
      }
    };

    addYear(this.getSystemInfo().academic_year || '2026');
    addYear(this.getCurrentTerm());
    this.getAcademicYears().forEach((y) => {
      addYear(y.year_name);
      addYear(y.current_term);
    });
    this.getAvailableTerms().forEach(addYear);

    return Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));
  }

  public getTermsForAcademicYear(yearName: string): string[] {
    const y = this.extractYearFromTerm(yearName);
    return [`TERM 1 ${y}`, `TERM 2 ${y}`, `TERM 3 ${y}`];
  }

  public getResultLock(term?: string): ResultLockConfig {
    const campus = this.getActiveOrTargetCampus();
    const base = campus
      ? campus.result_lock || (this.isPrimaryCampus(campus.campus_id) ? this.state.result_lock : { ...DEFAULT_RESULT_LOCK })
      : this.state.result_lock || { ...DEFAULT_RESULT_LOCK };
    const termLocks = base.term_locks || {};

    if (!term) {
      return {
        ...base,
        term_locks: { ...termLocks },
      };
    }

    const key = this.normalizeTermKey(term);
    let termState: TermResultLockState | undefined = termLocks[key];
    if (!termState) {
      const matchedKey = Object.keys(termLocks).find((k) => this.normalizeTermKey(k) === key);
      if (matchedKey) termState = termLocks[matchedKey];
    }

    if (termState) {
      return {
        ...base,
        locked_for_teachers: Boolean(termState.locked_for_teachers),
        locked_for_learners: Boolean(termState.locked_for_learners),
        locked_reason: termState.locked_reason ?? base.locked_reason,
        authorized_by: termState.authorized_by,
        authorized_at: termState.authorized_at,
        term_locks: { ...termLocks },
      };
    }

    return {
      ...base,
      term_locks: { ...termLocks },
    };
  }

  public updateResultLock(updates: Partial<ResultLockConfig>, term?: string): ResultLockConfig {
    const campus = this.getActiveOrTargetCampus();
    const prev = campus
      ? campus.result_lock || (this.isPrimaryCampus(campus.campus_id) ? this.state.result_lock : { ...DEFAULT_RESULT_LOCK })
      : this.state.result_lock || { ...DEFAULT_RESULT_LOCK };
    const prevTermLocks: Record<string, TermResultLockState> = { ...(prev.term_locks || {}) };
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 16);

    let nextLock: ResultLockConfig;
    if (term && term.trim()) {
      const key = this.normalizeTermKey(term);
      const existingTermKey = Object.keys(prevTermLocks).find((k) => this.normalizeTermKey(k) === key) || key;
      const currentTermState: TermResultLockState = prevTermLocks[existingTermKey] || {
        locked_for_teachers: prev.locked_for_teachers,
        locked_for_learners: prev.locked_for_learners,
        locked_reason: prev.locked_reason,
      };

      const nextTermState: TermResultLockState = {
        ...currentTermState,
        ...(updates.locked_for_teachers !== undefined ? { locked_for_teachers: updates.locked_for_teachers } : {}),
        ...(updates.locked_for_learners !== undefined ? { locked_for_learners: updates.locked_for_learners } : {}),
        ...(updates.locked_reason !== undefined ? { locked_reason: updates.locked_reason } : {}),
        ...(updates.authorized_by !== undefined ? { authorized_by: updates.authorized_by } : {}),
        ...(updates.authorized_at !== undefined ? { authorized_at: updates.authorized_at } : {}),
      };

      if (existingTermKey !== key) {
        delete prevTermLocks[existingTermKey];
      }
      prevTermLocks[key] = nextTermState;

      nextLock = {
        ...prev,
        updated_at: nowStr,
        term_locks: prevTermLocks,
      };
    } else {
      nextLock = {
        ...prev,
        ...updates,
        updated_at: nowStr,
        term_locks: prevTermLocks,
      };
    }

    if (campus) {
      campus.result_lock = nextLock;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.result_lock = nextLock;
    }
    this.persist();
    return term && term.trim() ? this.getResultLock(term) : this.getResultLock();
  }

  // --- PER-PUPIL RESULT LOCKS (FEE BALANCE / DISCIPLINARY / CLEARANCE) & MISTAKEN RESULT CLEARING ---

  public getStudentResultLock(studentId: number, term?: string): StudentResultLock | null {
    const sid = Number(studentId);
    const stu = this.state.students.find((s) => Number(s.student_id) === sid);
    const campus = this.getActiveOrTargetCampus(stu?.campus_id);
    const base = campus
      ? campus.result_lock || (this.isPrimaryCampus(campus.campus_id) ? this.state.result_lock : { ...DEFAULT_RESULT_LOCK })
      : this.state.result_lock || { ...DEFAULT_RESULT_LOCK };
    if (term && term.trim()) {
      const key = this.normalizeTermKey(term);
      const termMapAll = base.term_student_locks || {};
      const matchedTermKey = Object.keys(termMapAll).find((k) => this.normalizeTermKey(k) === key);
      const termLocks = matchedTermKey ? termMapAll[matchedTermKey] : termMapAll[key];
      if (termLocks && termLocks[sid]) {
        return { ...termLocks[sid] };
      }
    }
    const globalMap = base.student_locks || {};
    if (globalMap[sid]) {
      return { ...globalMap[sid] };
    }
    return null;
  }

  public isResultLockedForStudent(
    studentId: number,
    term?: string
  ): { locked: boolean; reason: string; scope: 'term' | 'student' | 'none'; studentLock?: StudentResultLock } {
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(studentId));
    const campus = this.getActiveOrTargetCampus(stu?.campus_id);
    const campusLock = campus
      ? campus.result_lock || (this.isPrimaryCampus(campus.campus_id) ? this.state.result_lock : { ...DEFAULT_RESULT_LOCK })
      : this.getResultLock(term);
    const termKey = term ? this.normalizeTermKey(term) : '';
    const termState = termKey ? campusLock.term_locks?.[termKey] : undefined;
    const lockedForLearners = termState ? Boolean(termState.locked_for_learners) : Boolean(campusLock.locked_for_learners);
    if (lockedForLearners) {
      return {
        locked: true,
        reason: termState?.locked_reason || campusLock.locked_reason || 'Official term results are withheld pending administrative release.',
        scope: 'term',
      };
    }
    const studentLock = this.getStudentResultLock(studentId, term);
    if (studentLock && studentLock.locked) {
      return {
        locked: true,
        reason: studentLock.reason || 'Results withheld for administrative clearance.',
        scope: 'student',
        studentLock,
      };
    }
    return { locked: false, reason: '', scope: 'none' };
  }

  public getStudentResultLocks(term?: string): StudentResultLock[] {
    const base = this.getResultLock();
    const visibleStudentIds = new Set(this.getStudents().map((s) => Number(s.student_id)));
    const eff = this.getEffectiveCampusFilter();
    const allowLock = (sid: number) => eff === 'ALL' || visibleStudentIds.has(Number(sid));
    const merged = new Map<number, StudentResultLock>();
    Object.values(base.student_locks || {}).forEach((entry) => {
      if (entry && entry.student_id && allowLock(entry.student_id)) {
        merged.set(Number(entry.student_id), { ...entry });
      }
    });
    if (term && term.trim()) {
      const key = this.normalizeTermKey(term);
      const termMapAll = base.term_student_locks || {};
      const matchedTermKey = Object.keys(termMapAll).find((k) => this.normalizeTermKey(k) === key);
      const termLocks = matchedTermKey ? termMapAll[matchedTermKey] : termMapAll[key];
      if (termLocks) {
        Object.values(termLocks).forEach((entry) => {
          if (entry && entry.student_id && allowLock(entry.student_id)) {
            merged.set(Number(entry.student_id), { ...entry });
          }
        });
      }
    }
    return Array.from(merged.values()).filter((e) => e.locked);
  }

  public setStudentResultLock(payload: {
    studentId: number;
    locked: boolean;
    reason: string;
    category?: StudentLockCategory;
    term?: string;
    lockedBy?: string;
  }): StudentResultLock {
    const sid = Number(payload.studentId);
    const stu = this.state.students.find((s) => Number(s.student_id) === sid);
    const campus = this.getActiveOrTargetCampus(stu?.campus_id);
    const prev = campus
      ? campus.result_lock || (this.isPrimaryCampus(campus.campus_id) ? this.state.result_lock : { ...DEFAULT_RESULT_LOCK })
      : this.state.result_lock || { ...DEFAULT_RESULT_LOCK };
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const entry: StudentResultLock = {
      student_id: sid,
      locked: payload.locked,
      reason: payload.reason.trim() || 'Outstanding Fee Balance / Clearance Required',
      category: payload.category || 'fee_balance',
      term: payload.term?.trim() || undefined,
      locked_by: payload.lockedBy || 'Administration',
      locked_at: nowStr,
    };

    const nextStudentLocks: Record<number, StudentResultLock> = { ...(prev.student_locks || {}) };
    const nextTermStudentLocks: Record<string, Record<number, StudentResultLock>> = {
      ...(prev.term_student_locks || {}),
    };

    if (payload.term && payload.term.trim()) {
      const key = this.normalizeTermKey(payload.term);
      const existingKey = Object.keys(nextTermStudentLocks).find((k) => this.normalizeTermKey(k) === key) || key;
      const termMap = { ...(nextTermStudentLocks[existingKey] || {}) };
      if (payload.locked) {
        termMap[sid] = entry;
      } else {
        delete termMap[sid];
      }
      if (existingKey !== key) delete nextTermStudentLocks[existingKey];
      nextTermStudentLocks[key] = termMap;
    } else {
      if (payload.locked) {
        nextStudentLocks[sid] = entry;
      } else {
        delete nextStudentLocks[sid];
      }
    }

    const updatedLock: ResultLockConfig = {
      ...prev,
      updated_at: nowStr,
      student_locks: nextStudentLocks,
      term_student_locks: nextTermStudentLocks,
    };
    if (campus) {
      campus.result_lock = updatedLock;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.result_lock = updatedLock;
    }
    this.persist();
    return entry;
  }

  public bulkSetStudentResultLocks(
    studentIds: number[],
    payload: {
      locked: boolean;
      reason: string;
      category?: StudentLockCategory;
      term?: string;
      lockedBy?: string;
    }
  ): number {
    if (!Array.isArray(studentIds) || studentIds.length === 0) return 0;
    this.suppressAutoSync = true;
    let count = 0;
    try {
      studentIds.forEach((sid) => {
        this.setStudentResultLock({
          studentId: sid,
          locked: payload.locked,
          reason: payload.reason,
          category: payload.category,
          term: payload.term,
          lockedBy: payload.lockedBy,
        });
        count++;
      });
    } finally {
      this.suppressAutoSync = false;
    }
    this.persist();
    return count;
  }

  public getStudentsWithFeeBalance(term?: string): Array<{
    student: Student;
    billed: number;
    paid: number;
    balance: number;
  }> {
    const termKey = term ? this.normalizeTermKey(term) : '';
    const students = this.getStudents();
    const results: Array<{ student: Student; billed: number; paid: number; balance: number }> = [];

    students.forEach((st) => {
      const stFees = (this.state.fees || []).filter((f) => Number(f.student_id) === Number(st.student_id));
      if (stFees.length === 0) return;
      const scopedFees =
        termKey && stFees.some((f) => f.term && this.normalizeTermKey(f.term) === termKey)
          ? stFees.filter((f) => f.term && this.normalizeTermKey(f.term) === termKey)
          : stFees;
      const billed = scopedFees.reduce((sum, f) => sum + this.toNum(f.total_amount, 0), 0);
      const paid = scopedFees.reduce((sum, f) => sum + this.toNum(f.paid_amount, 0), 0);
      const balance = Math.max(0, Math.round((billed - paid) * 100) / 100);
      if (balance > 0) {
        results.push({ student: st, billed, paid, balance });
      }
    });

    return results.sort((a, b) => b.balance - a.balance);
  }

  public lockStudentsWithFeeBalance(term?: string, actor?: string, customReason?: string): number {
    const withBalance = this.getStudentsWithFeeBalance(term);
    if (withBalance.length === 0) return 0;
    const ids = withBalance.map((item) => item.student.student_id);
    return this.bulkSetStudentResultLocks(ids, {
      locked: true,
      category: 'fee_balance',
      reason: customReason?.trim() || 'Outstanding Tuition / School Fee Balance — Clear with Accounts Office to unlock results.',
      term,
      lockedBy: actor || 'Accounts / Administration',
    });
  }

  public previewClearEnteredResults(params: {
    term: string;
    scope: 'student' | 'subject' | 'class' | 'term';
    classId?: number;
    subjectName?: string;
    studentId?: number;
    assessmentColId?: string;
  }): {
    subjectScoreCount: number;
    markCount: number;
    examMarkCount: number;
    columnEntriesCleared: number;
    affectedStudents: number;
  } {
    const normTerm = this.normalizeTermKey(params.term || this.getCurrentTerm());
    const subUpper = params.subjectName ? params.subjectName.trim().toUpperCase() : '';
    const effCampus = this.getEffectiveCampusFilter();
    const visibleStudentIds = new Set(this.getStudents().map((s) => Number(s.student_id)));
    const visibleClassIds = new Set(this.getClasses().map((c) => Number(c.class_id)));
    const classStudentIds =
      params.classId !== undefined
        ? new Set(this.getStudentsByClass(Number(params.classId)).map((s) => Number(s.student_id)))
        : null;

    const matchesStudentAndSubject = (sid: number, subject: string, recTerm?: string): boolean => {
      if (effCampus !== 'ALL' && !visibleStudentIds.has(Number(sid))) return false;
      if (this.normalizeTermKey(recTerm || '') !== normTerm) return false;
      if (params.scope === 'student') {
        if (Number(sid) !== Number(params.studentId)) return false;
        if (subUpper && subject.trim().toUpperCase() !== subUpper) return false;
        return true;
      }
      if (params.scope === 'subject') {
        if (classStudentIds && !classStudentIds.has(Number(sid))) return false;
        if (!subUpper || subject.trim().toUpperCase() !== subUpper) return false;
        return true;
      }
      if (params.scope === 'class') {
        if (!classStudentIds || !classStudentIds.has(Number(sid))) return false;
        if (subUpper && subject.trim().toUpperCase() !== subUpper) return false;
        return true;
      }
      // scope === 'term'
      if (subUpper && subject.trim().toUpperCase() !== subUpper) return false;
      return true;
    };

    const matchingScores = (this.state.subject_scores || []).filter((ss) =>
      matchesStudentAndSubject(ss.student_id, ss.subject_name, ss.term)
    );
    const colId = params.assessmentColId && params.assessmentColId !== 'all' ? params.assessmentColId : '';

    let columnEntriesCleared = 0;
    const affectedStudentIds = new Set<number>();

    if (colId) {
      matchingScores.forEach((ss) => {
        const hasVal =
          (ss.assessment_scores && ss.assessment_scores[colId] !== undefined && ss.assessment_scores[colId] !== null) ||
          Boolean(ss.assessment_dns?.[colId]);
        if (hasVal) {
          columnEntriesCleared++;
          affectedStudentIds.add(Number(ss.student_id));
        }
      });
      return {
        subjectScoreCount: 0,
        markCount: 0,
        examMarkCount: 0,
        columnEntriesCleared,
        affectedStudents: affectedStudentIds.size,
      };
    }

    matchingScores.forEach((ss) => affectedStudentIds.add(Number(ss.student_id)));
    const matchingMarks = (this.state.marks || []).filter((m) =>
      matchesStudentAndSubject(m.student_id, m.subject, m.term)
    );
    matchingMarks.forEach((m) => affectedStudentIds.add(Number(m.student_id)));

    const matchingExamIds = new Set(
      (this.state.exams || [])
        .filter((ex) => {
          if (effCampus !== 'ALL' && !visibleClassIds.has(Number(ex.class_id)) && (!ex.campus_id || ex.campus_id !== effCampus)) return false;
          if (this.normalizeTermKey(ex.term || '') !== normTerm) return false;
          if (params.classId !== undefined && Number(ex.class_id) !== Number(params.classId)) return false;
          if (subUpper && String(ex.subject || '').trim().toUpperCase() !== subUpper) return false;
          return true;
        })
        .map((ex) => Number(ex.exam_id))
    );

    const matchingExamMarks = (this.state.exam_marks || []).filter((em) => {
      if (effCampus !== 'ALL' && !visibleStudentIds.has(Number(em.student_id))) return false;
      if (!matchingExamIds.has(Number(em.exam_id))) return false;
      if (params.scope === 'student' && Number(em.student_id) !== Number(params.studentId)) return false;
      if (classStudentIds && !classStudentIds.has(Number(em.student_id))) return false;
      return true;
    });
    matchingExamMarks.forEach((em) => affectedStudentIds.add(Number(em.student_id)));

    return {
      subjectScoreCount: matchingScores.length,
      markCount: matchingMarks.length,
      examMarkCount: matchingExamMarks.length,
      columnEntriesCleared: matchingScores.length,
      affectedStudents: affectedStudentIds.size,
    };
  }

  public clearEnteredResults(params: {
    term: string;
    scope: 'student' | 'subject' | 'class' | 'term';
    classId?: number;
    subjectName?: string;
    studentId?: number;
    assessmentColId?: string;
  }): {
    subjectScoreCount: number;
    markCount: number;
    examMarkCount: number;
    columnEntriesCleared: number;
    affectedStudents: number;
  } {
    const normTerm = this.normalizeTermKey(params.term || this.getCurrentTerm());
    const subUpper = params.subjectName ? params.subjectName.trim().toUpperCase() : '';
    const effCampus = this.getEffectiveCampusFilter();
    const visibleStudentIds = new Set(this.getStudents().map((s) => Number(s.student_id)));
    const visibleClassIds = new Set(this.getClasses().map((c) => Number(c.class_id)));
    const classStudentIds =
      params.classId !== undefined
        ? new Set(this.getStudentsByClass(Number(params.classId)).map((s) => Number(s.student_id)))
        : null;
    const colId = params.assessmentColId && params.assessmentColId !== 'all' ? params.assessmentColId : '';

    const matchesStudentAndSubject = (sid: number, subject: string, recTerm?: string): boolean => {
      if (effCampus !== 'ALL' && !visibleStudentIds.has(Number(sid))) return false;
      if (this.normalizeTermKey(recTerm || '') !== normTerm) return false;
      if (params.scope === 'student') {
        if (Number(sid) !== Number(params.studentId)) return false;
        if (subUpper && subject.trim().toUpperCase() !== subUpper) return false;
        return true;
      }
      if (params.scope === 'subject') {
        if (classStudentIds && !classStudentIds.has(Number(sid))) return false;
        if (!subUpper || subject.trim().toUpperCase() !== subUpper) return false;
        return true;
      }
      if (params.scope === 'class') {
        if (!classStudentIds || !classStudentIds.has(Number(sid))) return false;
        if (subUpper && subject.trim().toUpperCase() !== subUpper) return false;
        return true;
      }
      if (subUpper && subject.trim().toUpperCase() !== subUpper) return false;
      return true;
    };

    const touchedSubjects = new Set<string>();
    const affectedStudents = new Set<number>();

    if (colId) {
      const cols = this.getAssessmentColumns(params.term);
      const targetCol = cols.find((c) => c.id === colId);
      const isTargetEot = targetCol ? isEndOfTermColumn(targetCol) : colId === 'end_of_term';
      let columnEntriesCleared = 0;
      let removedRecords = 0;
      const nextScoresList: SubjectScoreRecord[] = [];
      const emptiedKeys = new Set<string>();

      (this.state.subject_scores || []).forEach((ss) => {
        if (!matchesStudentAndSubject(ss.student_id, ss.subject_name, ss.term)) {
          nextScoresList.push(ss);
          return;
        }
        const prevScores = { ...(ss.assessment_scores || {}) };
        const prevDns = { ...(ss.assessment_dns || {}) };
        const hadEntry =
          (prevScores[colId] !== undefined && prevScores[colId] !== null) || Boolean(prevDns[colId]);
        if (!hadEntry) {
          nextScoresList.push(ss);
          return;
        }
        columnEntriesCleared++;
        affectedStudents.add(Number(ss.student_id));
        touchedSubjects.add(ss.subject_name.trim().toUpperCase());

        delete prevScores[colId];
        delete prevDns[colId];
        if (isTargetEot) {
          delete prevScores.end_of_term;
          delete prevScores.end_of_term_150;
          delete prevDns.end_of_term;
        }

        const hasRemainingColScore = cols.some(
          (c) =>
            (prevScores[c.id] !== undefined && prevScores[c.id] !== null) ||
            Boolean(prevDns[c.id])
        );

        if (!hasRemainingColScore && !ss.did_not_sit) {
          removedRecords++;
          emptiedKeys.add(`${ss.student_id}::${ss.subject_name.trim().toUpperCase()}`);
          return;
        }

        const stObj = this.state.students.find((s) => Number(s.student_id) === Number(ss.student_id));
        const stClassId = stObj?.class_id ?? params.classId ?? null;
        const isPrimary = stClassId ? this.getClassDivision(stClassId) === 'PRIMARY' : false;
        const criteria = this.getMarksCalculationCriteria(stClassId);
        const computed = computeSubjectMarksFromCriteria(prevScores, cols, criteria, {
          isPrimary,
          assessmentDns: prevDns,
        });

        if (computed.caPct !== null) prevScores.ca_pct = computed.caPct;
        else delete prevScores.ca_pct;
        if (isPrimary && computed.endOfTermPrimary150 !== null) {
          prevScores.end_of_term_150 = computed.endOfTermPrimary150;
        } else {
          delete prevScores.end_of_term_150;
        }

        const nextFinal = computed.finalScore ?? 0;
        const hasValidFinal = computed.finalScore !== null && Number.isFinite(computed.finalScore);
        const gradeInfo = ss.did_not_sit
          ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
          : hasValidFinal
          ? this.convertScoreToGrade(nextFinal)
          : { grade: '—', points: 0, standard: 'PENDING' };

        nextScoresList.push({
          ...ss,
          assessment_scores: prevScores,
          assessment_dns: prevDns,
          final_score: nextFinal,
          grade: gradeInfo.grade,
          points: gradeInfo.points,
          standard: gradeInfo.standard,
        });
      });

      this.state.subject_scores = nextScoresList;
      let markCount = 0;
      if (emptiedKeys.size > 0) {
        const prevMarkLen = (this.state.marks || []).length;
        this.state.marks = (this.state.marks || []).filter((m) => {
          if (effCampus !== 'ALL' && !visibleStudentIds.has(Number(m.student_id))) return true;
          if (this.normalizeTermKey(m.term || '') !== normTerm) return true;
          const k = `${m.student_id}::${m.subject.trim().toUpperCase()}`;
          return !emptiedKeys.has(k);
        });
        markCount = prevMarkLen - this.state.marks.length;
      }

      // Sync marks table for updated records
      nextScoresList.forEach((ss) => {
        if (!touchedSubjects.has(ss.subject_name.trim().toUpperCase())) return;
        if (this.normalizeTermKey(ss.term) !== normTerm) return;
        if (!affectedStudents.has(Number(ss.student_id))) return;
        const m = (this.state.marks || []).find(
          (mk) =>
            Number(mk.student_id) === Number(ss.student_id) &&
            mk.subject.trim().toUpperCase() === ss.subject_name.trim().toUpperCase() &&
            this.normalizeTermKey(mk.term) === normTerm
        );
        if (m) {
          m.score = ss.final_score;
          m.grade = ss.grade || '';
        }
      });

      // Recompute peer class_average for touched subjects within active tenant
      touchedSubjects.forEach((sub) => {
        const peers = this.state.subject_scores.filter(
          (s) =>
            (effCampus === 'ALL' || visibleStudentIds.has(Number(s.student_id))) &&
            s.subject_name.toUpperCase() === sub &&
            this.normalizeTermKey(s.term) === normTerm &&
            !s.did_not_sit
        );
        const avg = peers.length > 0 ? Math.round(peers.reduce((acc, p) => acc + p.final_score, 0) / peers.length) : 0;
        peers.forEach((p) => {
          p.class_average = avg;
        });
      });

      this.persist();
      return {
        subjectScoreCount: removedRecords,
        markCount,
        examMarkCount: 0,
        columnEntriesCleared,
        affectedStudents: affectedStudents.size,
      };
    }

    // Clear all records matching scope
    const prevScoreCount = (this.state.subject_scores || []).length;
    this.state.subject_scores = (this.state.subject_scores || []).filter((ss) => {
      if (matchesStudentAndSubject(ss.student_id, ss.subject_name, ss.term)) {
        affectedStudents.add(Number(ss.student_id));
        touchedSubjects.add(ss.subject_name.trim().toUpperCase());
        return false;
      }
      return true;
    });
    const subjectScoreCount = prevScoreCount - this.state.subject_scores.length;

    const prevMarkCount = (this.state.marks || []).length;
    this.state.marks = (this.state.marks || []).filter((m) => {
      if (matchesStudentAndSubject(m.student_id, m.subject, m.term)) {
        affectedStudents.add(Number(m.student_id));
        touchedSubjects.add(m.subject.trim().toUpperCase());
        return false;
      }
      return true;
    });
    const markCount = prevMarkCount - this.state.marks.length;

    const matchingExamIds = new Set(
      (this.state.exams || [])
        .filter((ex) => {
          if (effCampus !== 'ALL' && !visibleClassIds.has(Number(ex.class_id)) && (!ex.campus_id || ex.campus_id !== effCampus)) return false;
          if (this.normalizeTermKey(ex.term || '') !== normTerm) return false;
          if (params.classId !== undefined && Number(ex.class_id) !== Number(params.classId)) return false;
          if (subUpper && String(ex.subject || '').trim().toUpperCase() !== subUpper) return false;
          return true;
        })
        .map((ex) => Number(ex.exam_id))
    );

    const prevExamMarkCount = (this.state.exam_marks || []).length;
    this.state.exam_marks = (this.state.exam_marks || []).filter((em) => {
      if (effCampus !== 'ALL' && !visibleStudentIds.has(Number(em.student_id))) return true;
      if (!matchingExamIds.has(Number(em.exam_id))) return true;
      if (params.scope === 'student' && Number(em.student_id) !== Number(params.studentId)) return true;
      if (classStudentIds && !classStudentIds.has(Number(em.student_id))) return true;
      affectedStudents.add(Number(em.student_id));
      return false;
    });
    const examMarkCount = prevExamMarkCount - this.state.exam_marks.length;

    touchedSubjects.forEach((sub) => {
      const peers = this.state.subject_scores.filter(
        (s) =>
          (effCampus === 'ALL' || visibleStudentIds.has(Number(s.student_id))) &&
          s.subject_name.toUpperCase() === sub &&
          this.normalizeTermKey(s.term) === normTerm &&
          !s.did_not_sit
      );
      const avg = peers.length > 0 ? Math.round(peers.reduce((acc, p) => acc + p.final_score, 0) / peers.length) : 0;
      peers.forEach((p) => {
        p.class_average = avg;
      });
    });

    this.persist();
    return {
      subjectScoreCount,
      markCount,
      examMarkCount,
      columnEntriesCleared: subjectScoreCount,
      affectedStudents: affectedStudents.size,
    };
  }

  // --- SECTION DIVISION DETECTION (ECE / PRIMARY / SECONDARY) & FORMATTING HELPERS ---

  public getClassDivision(classObjOrId?: SchoolClass | number | null, classNameFallback?: string): SectionDivision {
    const classObj =
      typeof classObjOrId === 'number'
        ? this.state.classes.find((c) => Number(c.class_id) === Number(classObjOrId))
        : classObjOrId;

    if (classObj?.section_division) {
      const div = classObj.section_division.toUpperCase().trim();
      if (div === 'ECE' || div === 'PRIMARY' || div === 'SECONDARY') {
        return div;
      }
    }

    if (classObj?.class_id) {
      const matchedSection = (this.state.school_sections || []).find((sec) =>
        sec.class_ids?.includes(classObj.class_id)
      );
      if (matchedSection?.code) {
        const code = matchedSection.code.toUpperCase().trim();
        if (code === 'ECE' || code === 'PRIMARY' || code === 'SECONDARY') {
          return code;
        }
      }
    }

    if (classObj?.campus_id) {
      const campus = (this.state.campuses || []).find((c) => c.campus_id === classObj.campus_id);
      if (campus?.campus_type === 'ECE') return 'ECE';
      if (campus?.campus_type === 'Primary') return 'PRIMARY';
      if (campus?.campus_type === 'Secondary') return 'SECONDARY';
    }

    const name = `${classObj?.class_name || classNameFallback || ''} ${classObj?.section || ''}`.toLowerCase();
    if (
      name.includes('baby') ||
      name.includes('middle') ||
      name.includes('reception') ||
      name.includes('nursery') ||
      name.includes('ece') ||
      name.includes('pre-school') ||
      name.includes('preschool') ||
      name.includes('kindergarten')
    ) {
      return 'ECE';
    }

    if (
      name.includes('form') ||
      name.includes('secondary') ||
      /\b(?:grade|std|standard|year|class|g)\s*(8|9|10|11|12|eight|nine|ten|eleven|twelve)(?![0-9])/i.test(name)
    ) {
      return 'SECONDARY';
    }

    if (
      /(?:grade|std|standard|year|class|primary)\s*([1-7]|one|two|three|four|five|six|seven)(?![0-9])/i.test(name) ||
      /\b[gp]\s*([1-7])(?![0-9])/i.test(name) ||
      /^\s*([1-7])\s*[a-z]?\b/i.test(name) ||
      name.includes('primary')
    ) {
      return 'PRIMARY';
    }

    return 'SECONDARY';
  }

  public isPrimaryClass(classObj?: SchoolClass | null, classNameFallback?: string): boolean {
    return this.getClassDivision(classObj, classNameFallback) === 'PRIMARY';
  }

  public isPrimaryStudent(studentId: number): boolean {
    const student = this.getStudents().find((s) => s.student_id === studentId);
    if (!student) return false;
    const classObj = student.class_id ? this.getClassById(student.class_id) : undefined;
    return this.isPrimaryClass(classObj, student.class_name);
  }

  public getReportSectionTitle(student: Student): string {
    const classObj = student.class_id ? this.getClassById(student.class_id) : undefined;
    const combined = `${classObj?.class_name || student.class_name || ''} ${classObj?.section || student.section || ''}`.toLowerCase();
    const div = (classObj?.section_division || '').toUpperCase().trim();

    if (
      div === 'ECE' ||
      combined.includes('baby') ||
      combined.includes('middle') ||
      combined.includes('reception') ||
      combined.includes('nursery') ||
      combined.includes('ece')
    ) {
      return 'Early Childhood Section';
    }
    if (
      combined.includes('lower primary') ||
      /\b(grade|std|standard|year|class|primary)\s*([1-4]|one|two|three|four)\b/i.test(combined) ||
      /\b[gp][1-4]\b/i.test(combined)
    ) {
      return 'Lower Primary Section';
    }
    if (
      combined.includes('upper primary') ||
      /\b(grade|std|standard|year|class|primary)\s*([5-7]|five|six|seven)\b/i.test(combined) ||
      /\b[gp][5-7]\b/i.test(combined)
    ) {
      return 'Upper Primary Section';
    }
    if (
      /\b(grade|std|standard|year|class)\s*(8|9|eight|nine)\b/i.test(combined) ||
      /\bform\s*(1|2|one|two)\b/i.test(combined) ||
      /\b[gf][89]\b/i.test(combined) ||
      combined.includes('junior secondary')
    ) {
      return 'Junior Secondary Section';
    }
    if (
      div === 'SECONDARY' ||
      /\b(grade|std|standard|year|class)\s*(10|11|12|ten|eleven|twelve)\b/i.test(combined) ||
      /\bform\s*(3|4|5|three|four|five)\b/i.test(combined) ||
      combined.includes('senior secondary') ||
      combined.includes('secondary')
    ) {
      return 'Senior Secondary Section';
    }
    return 'Primary Section';
  }

  public getPrimarySectionTitle(student: Student): string {
    return this.getReportSectionTitle(student);
  }

  public formatReportGradeDisplay(student: Student): string {
    const rawName = String(student.class_name || '').trim();
    const numWords: Record<string, string> = {
      '1': 'ONE (1)',
      '2': 'TWO (2)',
      '3': 'THREE (3)',
      '4': 'FOUR (4)',
      '5': 'FIVE (5)',
      '6': 'SIX (6)',
      '7': 'SEVEN (7)',
      '8': 'EIGHT (8)',
      '9': 'NINE (9)',
      '10': 'TEN (10)',
      '11': 'ELEVEN (11)',
      '12': 'TWELVE (12)',
      one: 'ONE (1)',
      two: 'TWO (2)',
      three: 'THREE (3)',
      four: 'FOUR (4)',
      five: 'FIVE (5)',
      six: 'SIX (6)',
      seven: 'SEVEN (7)',
      eight: 'EIGHT (8)',
      nine: 'NINE (9)',
      ten: 'TEN (10)',
      eleven: 'ELEVEN (11)',
      twelve: 'TWELVE (12)',
    };
    const match = rawName.match(/\b(?:grade|std|standard|year|class|primary|form)?\s*(10|11|12|[1-9]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i);
    if (match && numWords[match[1].toLowerCase()]) {
      const formPrefix = /\bform\b/i.test(rawName) ? 'FORM ' : '';
      return `${formPrefix}${numWords[match[1].toLowerCase()]}`;
    }
    return rawName ? rawName.toUpperCase() : 'PRIMARY';
  }

  public formatPrimaryGradeDisplay(student: Student): string {
    return this.formatReportGradeDisplay(student);
  }

  public formatPrimarySubjectDisplay(subjectName: string): string {
    const raw = String(subjectName || '').trim();
    if (!raw) return '';
    // If the user explicitly saved mixed-case naming (e.g. "SpecialPaper2", "C. T. S"), keep it intact
    if (raw !== raw.toUpperCase()) {
      return raw;
    }
    const cleaned = raw
      .replace(/\s*\((?:LOWER\s+)?PRIMARY\)\s*/gi, '')
      .replace(/\s*\(LOWER\)\s*/gi, '')
      .trim();
    const upperKeep = new Set(['CTS', 'C.T.S', 'C. T. S', 'RE', 'ICT', 'ZAMBIAN']);
    return cleaned
      .split(/\s+/)
      .map((word) => {
        if (upperKeep.has(word.toUpperCase())) {
          return word.toUpperCase() === 'CTS' ? 'C. T. S' : word.toUpperCase();
        }
        if (/^\(.*\)$/.test(word)) {
          const inner = word.slice(1, -1);
          if (inner.length <= 4) return `(${inner.toUpperCase()})`;
          return `(${inner.charAt(0).toUpperCase()}${inner.slice(1).toLowerCase()})`;
        }
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(' ');
  }

  // --- SUBJECTS & ELECTIVES MANAGEMENT ---

  public getSubjects(): SubjectDefinition[] {
    return [...this.state.subjects];
  }

  public getSubjectDivision(subOrName: SubjectDefinition | string): SectionDivision {
    const sub =
      typeof subOrName === 'string'
        ? this.state.subjects.find(
            (s) =>
              s.name.toUpperCase() === subOrName.trim().toUpperCase() ||
              s.code.toUpperCase() === subOrName.trim().toUpperCase()
          )
        : subOrName;

    if (sub?.education_level === 'ECE') return 'ECE';
    if (sub?.education_level === 'PRIMARY') return 'PRIMARY';
    if (sub?.education_level === 'JUNIOR_SECONDARY' || sub?.education_level === 'SENIOR_SECONDARY') {
      return 'SECONDARY';
    }
    if (sub?.grade_levels && sub.grade_levels.length > 0) {
      const joined = sub.grade_levels.join(' ').toLowerCase();
      if (joined.includes('baby') || joined.includes('reception') || joined.includes('ece')) return 'ECE';
      if (joined.includes('grade 8') || joined.includes('grade 9') || joined.includes('grade 10') || joined.includes('grade 11') || joined.includes('grade 12')) {
        return 'SECONDARY';
      }
      if (joined.includes('grade 1') || joined.includes('grade 2') || joined.includes('grade 3') || joined.includes('grade 4') || joined.includes('grade 5') || joined.includes('grade 6') || joined.includes('grade 7')) {
        return 'PRIMARY';
      }
    }
    const label = `${typeof subOrName === 'string' ? subOrName : sub?.name || ''} ${sub?.department || ''}`.toLowerCase();
    if (label.includes('(primary)') || label.includes('special paper') || label.includes('literacy') || label.includes('creative and technology')) {
      return 'PRIMARY';
    }
    if (label.includes('ece') || label.includes('early childhood')) {
      return 'ECE';
    }
    return 'SECONDARY';
  }

  public getPrimarySubjects(includeEce = false): SubjectDefinition[] {
    return this.state.subjects.filter((s) => {
      const div = this.getSubjectDivision(s);
      return div === 'PRIMARY' || (includeEce && div === 'ECE');
    });
  }

  public getSecondarySubjects(level?: 'JUNIOR_SECONDARY' | 'SENIOR_SECONDARY'): SubjectDefinition[] {
    return this.state.subjects.filter((s) => {
      if (level) {
        return s.education_level === level;
      }
      return this.getSubjectDivision(s) === 'SECONDARY';
    });
  }

  public isSubjectCompatibleWithDivision(
    subOrName: SubjectDefinition | string,
    division: SectionDivision | 'ALL'
  ): boolean {
    if (division === 'ALL') return true;
    const targetDiv = String(division).toUpperCase().trim() as SectionDivision;
    const sub =
      typeof subOrName === 'string'
        ? this.state.subjects.find(
            (s) =>
              s.name.toUpperCase() === subOrName.trim().toUpperCase() ||
              s.code.toUpperCase() === subOrName.trim().toUpperCase()
          )
        : subOrName;

    if (sub) {
      if (sub.education_level === 'ALL') return true;
      return this.getSubjectDivision(sub) === targetDiv;
    }

    const label = String(subOrName || '').toLowerCase();
    if (
      targetDiv !== 'PRIMARY' &&
      (label.includes('(primary)') ||
        label.includes('(lower primary)') ||
        label.includes('special paper') ||
        label.includes('(lower)'))
    ) {
      return false;
    }
    if (
      targetDiv !== 'ECE' &&
      (label.includes('pre-literacy') || label.includes('pre-numeracy') || label.includes('(ece)'))
    ) {
      return false;
    }
    if (targetDiv !== 'SECONDARY' && (label.includes('(junior)') || label.includes('(senior)'))) {
      return false;
    }
    return true;
  }

  public getSubjectsForDivision(division: SectionDivision | 'ALL'): SubjectDefinition[] {
    if (division === 'ALL') return this.getSubjects();
    return this.state.subjects.filter((s) => this.isSubjectCompatibleWithDivision(s, division));
  }

  public parseGradeBoundsFromText(rawText?: string): { min: number; max: number } | null {
    const upper = String(rawText || '').toUpperCase();
    if (!upper.trim()) return null;

    if (upper.includes('ALL GRADES') || upper.includes('ALL LEVELS') || upper.includes('ECE - GRADE 12') || upper.includes('ECE-GRADE 12')) {
      return { min: 0, max: 12 };
    }

    let min = 99;
    let max = -1;
    const expand = (a: number, b: number) => {
      min = Math.min(min, a);
      max = Math.max(max, b);
    };

    if (/\b(ECE|NURSERY|RECEPTION|BABY CLASS|MIDDLE CLASS|PRE-?SCHOOL|EARLY CHILDHOOD)\b/i.test(upper)) {
      expand(0, 0);
    }

    const gradeRanges = [...upper.matchAll(/\b(?:GRADE|GR|G)\s*(\d+)\s*(?:-|–|TO)\s*(\d+)\b/g)];
    gradeRanges.forEach((m) => expand(Number(m[1]), Number(m[2])));

    const formRanges = [...upper.matchAll(/\bFORM\s*(\d+)\s*(?:-|–|TO)\s*(\d+)\b/g)];
    formRanges.forEach((m) => expand(Number(m[1]) + 7, Number(m[2]) + 7));

    const singleGrades = [...upper.matchAll(/\b(?:GRADE|GR)\s*(\d+)\b/g)];
    singleGrades.forEach((m) => {
      const n = Number(m[1]);
      if (n >= 1 && n <= 12) expand(n, n);
    });

    const singleForms = [...upper.matchAll(/\bFORM\s*(\d+)\b/g)];
    singleForms.forEach((m) => {
      const f = Number(m[1]);
      if (f >= 1 && f <= 5) expand(f + 7, f + 7);
    });

    if (max >= min) {
      return { min, max };
    }

    if (upper.includes('LOWER PRIMARY')) return { min: 1, max: 4 };
    if (upper.includes('UPPER PRIMARY')) return { min: 5, max: 7 };
    if (upper.includes('PRIMARY')) return { min: 1, max: 7 };
    if (upper.includes('JUNIOR SECONDARY')) return { min: 8, max: 9 };
    if (upper.includes('SENIOR SECONDARY')) return { min: 10, max: 12 };
    if (upper.includes('SECONDARY')) return { min: 8, max: 12 };

    return null;
  }

  public getClassGradeBounds(classOrId?: SchoolClass | number | null): { min: number; max: number; division: SectionDivision } | null {
    if (classOrId === undefined || classOrId === null || classOrId === -1) return null;
    const cls = typeof classOrId === 'number' ? this.getClassById(classOrId) : classOrId;
    if (!cls) return null;

    const division = this.getClassDivision(cls);
    const parsed = this.parseGradeBoundsFromText(`${cls.class_name || ''} ${cls.section || ''}`);
    if (parsed) {
      return { min: parsed.min, max: parsed.max, division };
    }
    if (division === 'ECE') return { min: 0, max: 0, division };
    if (division === 'PRIMARY') return { min: 1, max: 7, division };
    return { min: 8, max: 12, division };
  }

  public isSubjectCompatibleWithClass(
    subOrName: SubjectDefinition | string,
    classOrId?: SchoolClass | number | null
  ): boolean {
    const classInfo = this.getClassGradeBounds(classOrId);
    if (!classInfo) return true;

    const sub =
      typeof subOrName === 'string'
        ? this.state.subjects.find(
            (s) =>
              s.name.toUpperCase() === subOrName.trim().toUpperCase() ||
              s.code.toUpperCase() === subOrName.trim().toUpperCase()
          )
        : subOrName;

    if (sub) {
      if (!this.isSubjectCompatibleWithDivision(sub, classInfo.division)) {
        return false;
      }
      if (sub.education_level === 'JUNIOR_SECONDARY' && classInfo.min > 9) return false;
      if (sub.education_level === 'SENIOR_SECONDARY' && classInfo.max < 10) return false;
      if (Array.isArray(sub.grade_levels) && sub.grade_levels.length > 0) {
        const subBounds = this.parseGradeBoundsFromText(sub.grade_levels.join(' '));
        if (subBounds && (subBounds.max < classInfo.min || subBounds.min > classInfo.max)) {
          return false;
        }
      }
      return true;
    }

    const label = String(subOrName || '').trim().toUpperCase();
    if (!label || label === 'GENERAL CURRICULUM' || label === 'ALL') return true;
    if (!this.isSubjectCompatibleWithDivision(label, classInfo.division)) return false;

    if (classInfo.division === 'PRIMARY' || classInfo.division === 'ECE') {
      if (/(PHYSICS|CHEMISTRY|BIOLOGY|PURE SCIENCES|ADDITIONAL MATHEMATICS|CIVIC EDUCATION|PRINCIPLES OF ACCOUNTS|COMMERCE|COMPUTER STUDIES|LITERATURE IN ENGLISH)/i.test(label)) {
        return false;
      }
    }
    if (classInfo.min <= 9 && classInfo.max <= 9) {
      if (/(ADDITIONAL MATHEMATICS|PRINCIPLES OF ACCOUNTS|5054|5070|5090|4024)/i.test(label)) {
        return false;
      }
    }
    return true;
  }

  public getSubjectsForClass(classOrId?: SchoolClass | number | null): SubjectDefinition[] {
    const classInfo = this.getClassGradeBounds(classOrId);
    if (!classInfo) return this.getSubjects();
    return this.state.subjects.filter((s) => this.isSubjectCompatibleWithClass(s, classOrId));
  }

  public isGradeResourceCompatibleWithClass(params: {
    gradeLevels?: string[];
    educationLevel?: string;
    gradeLevelText?: string;
    subject?: string;
    targetClassId?: number | null;
  }): boolean {
    const classInfo = this.getClassGradeBounds(params.targetClassId);
    if (!classInfo) return true;

    const edLevel = String(params.educationLevel || '').toLowerCase();
    if (edLevel && edLevel !== 'all' && edLevel !== 'all_levels') {
      if (edLevel === 'ece' && classInfo.division !== 'ECE') return false;
      if (edLevel === 'lower_primary' && (classInfo.min > 4 || classInfo.max < 1)) return false;
      if (edLevel === 'upper_primary' && (classInfo.min > 7 || classInfo.max < 5)) return false;
      if (edLevel === 'primary' && classInfo.division !== 'PRIMARY') return false;
      if (edLevel === 'junior_secondary' && (classInfo.min > 9 || classInfo.max < 8)) return false;
      if (edLevel === 'senior_secondary' && (classInfo.min > 12 || classInfo.max < 10)) return false;
      if (edLevel === 'secondary' && classInfo.division !== 'SECONDARY') return false;
    }

    const joinedLabels = [
      ...(params.gradeLevels || []),
      params.gradeLevelText || '',
    ].join(' ').trim();

    if (joinedLabels) {
      const bounds = this.parseGradeBoundsFromText(joinedLabels);
      if (bounds) {
        const isGenericAll = bounds.min === 0 && bounds.max === 12;
        if (!isGenericAll && (bounds.max < classInfo.min || bounds.min > classInfo.max)) {
          return false;
        }
      }
    }

    if (params.subject && params.subject.trim() && !['GENERAL CURRICULUM', 'ACADEMIC AUDIT & STANDARDS', 'EDUCATIONAL RESEARCH & PEDAGOGY', 'EDUCATIONAL POLICY'].includes(params.subject.trim().toUpperCase())) {
      if (!this.isSubjectCompatibleWithClass(params.subject, params.targetClassId)) {
        return false;
      }
    }

    return true;
  }

  public addSubject(sub: {
    name: string;
    code: string;
    is_elective: boolean;
    department: string;
    education_level?: SubjectDefinition['education_level'];
    grade_levels?: string[];
  }): SubjectDefinition {
    const id = sub.code.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const resolvedLevel: SubjectDefinition['education_level'] =
      sub.education_level ||
      (sub.department.toLowerCase().includes('primary')
        ? 'PRIMARY'
        : sub.department.toLowerCase().includes('ece') || sub.department.toLowerCase().includes('early')
        ? 'ECE'
        : 'SENIOR_SECONDARY');
    const newSub: SubjectDefinition = {
      id,
      name: sub.name.trim().toUpperCase(),
      code: sub.code.trim().toUpperCase(),
      is_elective: sub.is_elective,
      department: sub.department || 'General',
      education_level: resolvedLevel,
      grade_levels: sub.grade_levels,
    };
    this.state.subjects.push(newSub);
    this.persist();
    return newSub;
  }

  public updateSubjectDefinition(
    subjectId: string,
    updates: Partial<SubjectDefinition>
  ): SubjectDefinition | null {
    const idx = this.state.subjects.findIndex((s) => s.id === subjectId);
    if (idx === -1) return null;
    const prev = this.state.subjects[idx];
    const next: SubjectDefinition = {
      ...prev,
      ...updates,
      name: updates.name !== undefined ? updates.name.trim().toUpperCase() : prev.name,
      code: updates.code !== undefined ? updates.code.trim().toUpperCase() : prev.code,
    };
    this.state.subjects[idx] = next;
    this.persist();
    return next;
  }

  public deleteSubjectDefinition(subjectId: string): boolean {
    const prevLen = this.state.subjects.length;
    this.state.subjects = this.state.subjects.filter((s) => s.id !== subjectId);
    if (this.state.subjects.length !== prevLen) {
      this.persist();
      return true;
    }
    return false;
  }

  public getElectiveAssignments(): StudentElectiveAssignment[] {
    return [...this.state.student_electives];
  }

  public getStudentElectives(studentId: number): string[] {
    return this.state.student_electives
      .filter((se) => se.student_id === studentId)
      .map((se) => se.subject_name.toUpperCase());
  }

  public setStudentElectives(studentId: number, subjectNames: string[]) {
    this.state.student_electives = this.state.student_electives.filter((se) => se.student_id !== studentId);
    const upperNames = subjectNames.map((s) => s.toUpperCase());
    upperNames.forEach((sName) => {
      this.state.student_electives.push({
        student_id: studentId,
        subject_name: sName,
      });
    });
    this.persist();
  }

  public assignElectiveToStudent(studentId: number, subjectName: string) {
    const sNameUpper = subjectName.toUpperCase();
    const exists = this.state.student_electives.some(
      (se) => se.student_id === studentId && se.subject_name.toUpperCase() === sNameUpper
    );
    if (!exists) {
      this.state.student_electives.push({
        student_id: studentId,
        subject_name: sNameUpper,
      });
      this.persist();
    }
  }

  public removeElectiveFromStudent(studentId: number, subjectName: string) {
    const sNameUpper = subjectName.toUpperCase();
    this.state.student_electives = this.state.student_electives.filter(
      (se) => !(se.student_id === studentId && se.subject_name.toUpperCase() === sNameUpper)
    );
    this.persist();
  }

  public getEnrolledSubjectsForStudent(studentId: number): SubjectDefinition[] {
    const student = this.getStudents().find((s) => s.student_id === studentId);
    const studentElectives = this.getStudentElectives(studentId);

    // If student has an assigned class, pull from that class's allocated curriculum
    if (student?.class_id) {
      const classSubjects = this.getClassSubjects(student.class_id);
      if (classSubjects.length > 0) {
        return classSubjects.filter(
          (s) => !s.is_elective || studentElectives.includes(s.name.toUpperCase())
        );
      }
    }

    return this.state.subjects.filter(
      (s) => !s.is_elective || studentElectives.includes(s.name.toUpperCase())
    );
  }

  // --- INTELLIGENT REMARK GENERATOR ---

  public generateIntelligentComment(score: number, didNotSit: boolean, subjectName?: string): string {
    const subStr = subjectName ? ` in ${subjectName}` : '';
    if (didNotSit) {
      return `Pupil was absent / Did Not Sit for the examination${subStr}.`;
    }
    if (score >= 85) {
      return `Distinction! Outstanding conceptual mastery${subStr} and exemplary diligence.`;
    }
    if (score >= 75) {
      return `Distinction! Commendable understanding${subStr} and sharp problem solving.`;
    }
    if (score >= 65) {
      return `Merit pass. Demonstrates solid critical thinking${subStr} and consistent effort.`;
    }
    if (score >= 55) {
      return `Credit pass. Good aptitude shown; continue regular revision to consolidate core topics.`;
    }
    if (score >= 45) {
      return `Credit pass. Satisfactory engagement; practice more past examination questions.`;
    }
    if (score >= 40) {
      return `Satisfactory pass. Met passing criteria; remedial reinforcement advised.`;
    }
    return `Academic consistency required${subStr} (below threshold); intensive tutorial support advised.`;
  }

  // Continuous Assessment Single-Entry: Comment calculated strictly from End of Term Examination
  public generateCommentFromEndTerm(
    endTermScore: number,
    maxMarks: number = 100,
    didNotSit: boolean = false,
    subjectName?: string
  ): string {
    const subStr = subjectName ? ` in ${subjectName}` : '';
    if (didNotSit) {
      return `Pupil was absent / Did Not Sit for the End of Term examination${subStr}.`;
    }
    const pct = maxMarks > 0 ? (endTermScore / maxMarks) * 100 : endTermScore;
    if (pct >= 85) {
      return `Distinction in End of Term exam (${endTermScore}/${maxMarks})! Exemplary diligence and mastery of all tested curriculum units${subStr}.`;
    }
    if (pct >= 75) {
      return `Distinction in End of Term exam (${endTermScore}/${maxMarks}). Commendable analytical skills and clear theoretical grasp${subStr}.`;
    }
    if (pct >= 65) {
      return `Merit pass in End of Term exam (${endTermScore}/${maxMarks}). Consistent understanding shown; steady exam composure${subStr}.`;
    }
    if (pct >= 55) {
      return `Credit pass in End of Term exam (${endTermScore}/${maxMarks}). Solid foundation; revision of weaker topics recommended.`;
    }
    if (pct >= 45) {
      return `Credit pass in End of Term exam (${endTermScore}/${maxMarks}). Satisfactory result; more practice with past papers advised.`;
    }
    if (pct >= 40) {
      return `Satisfactory pass in End of Term exam (${endTermScore}/${maxMarks}). Met passing benchmark; targeted revision needed.`;
    }
    return `Unsatisfactory End of Term exam score (${endTermScore}/${maxMarks}). Intensive remedial coaching and weekly tutorials strongly recommended.`;
  }

  // --- SUBJECT SCORES & CONTINUOUS ASSESSMENT MARKS ---

  public getSubjectScores(term?: string, classId?: number, subjectName?: string): SubjectScoreRecord[] {
    const targetKey = this.normalizeTermKey(term);
    const visibleStudentIds = new Set(this.getStudents().map((st) => Number(st.student_id)));
    const campusFilter = this.getEffectiveCampusFilter();
    let list = this.state.subject_scores.filter(
      (s: any) =>
        !s?._deleted &&
        this.normalizeTermKey(s.term) === targetKey &&
        (campusFilter === 'ALL' || visibleStudentIds.has(Number(s.student_id)))
    );
    if (classId) {
      const classStudentIds = this.getStudents().filter((st) => st.class_id === classId).map((st) => st.student_id);
      list = list.filter((s) => classStudentIds.includes(s.student_id));
    }
    if (subjectName) {
      list = list.filter((s) => s.subject_name.toUpperCase() === subjectName.toUpperCase());
    }
    return list;
  }

  public getStudentSubjectScores(studentId: number, term?: string): SubjectScoreRecord[] {
    const targetKey = this.normalizeTermKey(term);
    const campusFilter = this.getEffectiveCampusFilter();
    if (campusFilter !== 'ALL') {
      const allowed = this.getStudents().some((st) => Number(st.student_id) === Number(studentId));
      if (!allowed) return [];
    }
    return this.state.subject_scores.filter(
      (s: any) => !s?._deleted && Number(s.student_id) === Number(studentId) && this.normalizeTermKey(s.term) === targetKey
    );
  }

  public saveSubjectScoresBatch(records: Array<{
    student_id: number;
    subject_name: string;
    term: string;
    did_not_sit: boolean;
    assessment_dns?: Record<string, boolean>;
    assessment_scores: Record<string, number | null>;
    final_score: number | null;
    teacher_comment?: string;
  }>) {
    const touchedPairs = new Set<string>();
    records.forEach((rec) => {
      const subjectUpper = rec.subject_name.toUpperCase();
      const existingIdx = this.state.subject_scores.findIndex(
        (s) => s.student_id === rec.student_id && s.subject_name.toUpperCase() === subjectUpper && s.term === rec.term
      );

      const cleanDns: Record<string, boolean> = {};
      if (rec.assessment_dns) {
        Object.entries(rec.assessment_dns).forEach(([k, v]) => {
          if (v) cleanDns[k] = true;
        });
      }
      const hasAnyDns = Object.keys(cleanDns).length > 0;
      const cleanScores: Record<string, number | null> = { ...rec.assessment_scores };
      Object.keys(cleanDns).forEach((k) => {
        cleanScores[k] = null;
      });

      if (!rec.did_not_sit && !hasAnyDns && (rec.final_score === null || Number.isNaN(Number(rec.final_score)))) {
        if (existingIdx !== -1) {
          this.state.subject_scores.splice(existingIdx, 1);
          this.state.marks = this.state.marks.filter(
            (m) => !(m.student_id === rec.student_id && m.subject.toUpperCase() === subjectUpper && m.term === rec.term)
          );
          touchedPairs.add(`${subjectUpper}|||${rec.term}`);
        }
        return;
      }

      const hasNumericFinal = rec.final_score !== null && !Number.isNaN(Number(rec.final_score));
      const stClassId = this.state.students.find((s) => s.student_id === rec.student_id)?.class_id ?? null;
      const isRawMode = this.getMarksCalculationCriteria(stClassId).score_scale_mode === 'raw';
      const numericScore = rec.did_not_sit
        ? 0
        : hasNumericFinal
        ? isRawMode
          ? Math.max(0, Math.round(Number(rec.final_score) * 10) / 10)
          : Math.max(0, Math.min(100, Number(rec.final_score)))
        : 0;
      const gradeInfo = rec.did_not_sit
        ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
        : hasNumericFinal
        ? this.convertScoreToGrade(numericScore)
        : { grade: '—', points: 0, standard: 'PENDING' };
      const comment = rec.teacher_comment || (
        rec.did_not_sit || hasNumericFinal
          ? this.generateIntelligentComment(numericScore, rec.did_not_sit, subjectUpper)
          : ''
      );

      if (existingIdx !== -1) {
        this.state.subject_scores[existingIdx] = {
          ...this.state.subject_scores[existingIdx],
          did_not_sit: rec.did_not_sit,
          assessment_dns: cleanDns,
          assessment_scores: cleanScores,
          final_score: numericScore,
          grade: gradeInfo.grade,
          points: gradeInfo.points,
          standard: gradeInfo.standard,
          teacher_comment: comment,
        };
      } else {
        this.state.subject_scores.push({
          id: `score_${rec.student_id}_${subjectUpper}_${rec.term.replace(/\s+/g, '_')}`,
          student_id: rec.student_id,
          subject_name: subjectUpper,
          term: rec.term,
          academic_year: '2026',
          did_not_sit: rec.did_not_sit,
          assessment_dns: cleanDns,
          assessment_scores: cleanScores,
          final_score: numericScore,
          class_average: 0,
          grade: gradeInfo.grade,
          points: gradeInfo.points,
          standard: gradeInfo.standard,
          teacher_comment: comment,
        });
      }
      touchedPairs.add(`${subjectUpper}|||${rec.term}`);
    });

    touchedPairs.forEach((pair) => {
      const [subUpper, term] = pair.split('|||');
      const peerScores = this.state.subject_scores.filter(
        (s) => s.subject_name.toUpperCase() === subUpper && s.term === term && !s.did_not_sit
      );
      if (peerScores.length > 0) {
        const dynamicAvg = Math.round(peerScores.reduce((acc, p) => acc + p.final_score, 0) / peerScores.length);
        peerScores.forEach((p) => {
          p.class_average = dynamicAvg;
        });
      }
    });

    this.persist();
  }

  public deleteStudentSubjectMark(studentId: number, subjectName: string, term?: string): void {
    const targetTermKey = this.normalizeTermKey(term);
    const subUpper = subjectName.trim().toUpperCase();
    this.state.subject_scores = this.state.subject_scores.filter(
      (s) => !(s.student_id === studentId && s.subject_name.toUpperCase() === subUpper && this.normalizeTermKey(s.term) === targetTermKey)
    );
    this.state.marks = this.state.marks.filter(
      (m) => !(m.student_id === studentId && m.subject.toUpperCase() === subUpper && this.normalizeTermKey(m.term) === targetTermKey)
    );

    const peerScores = this.state.subject_scores.filter(
      (s) => s.subject_name.toUpperCase() === subUpper && this.normalizeTermKey(s.term) === targetTermKey && !s.did_not_sit
    );
    if (peerScores.length > 0) {
      const dynamicAvg = Math.round(peerScores.reduce((acc, p) => acc + p.final_score, 0) / peerScores.length);
      peerScores.forEach((p) => {
        p.class_average = dynamicAvg;
      });
    }

    this.persist();
  }

  public autoSaveStudentSubjectMark(payload: {
    student_id: number;
    subject_name: string;
    term?: string;
    final_score: number | null;
    did_not_sit?: boolean;
    assessment_dns?: Record<string, boolean>;
    assessment_scores?: Record<string, number | null>;
    teacher_comment?: string;
  }): { success: boolean; record: SubjectScoreRecord } {
    const term = payload.term || this.getCurrentTerm();
    const subUpper = payload.subject_name.trim().toUpperCase();
    const hasNumericFinal = payload.final_score !== null && payload.final_score !== undefined && Number.isFinite(Number(payload.final_score));
    const stClassId = this.state.students.find((s) => s.student_id === payload.student_id)?.class_id ?? null;
    const isRawMode = this.getMarksCalculationCriteria(stClassId).score_scale_mode === 'raw';
    const clampedScore = payload.did_not_sit
      ? 0
      : hasNumericFinal
      ? isRawMode
        ? Math.max(0, Math.round(Number(payload.final_score) * 10) / 10)
        : Math.max(0, Math.min(100, Math.round(Number(payload.final_score) * 10) / 10))
      : 0;

    const gradeInfo = payload.did_not_sit
      ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
      : hasNumericFinal
      ? this.convertScoreToGrade(clampedScore)
      : { grade: '—', points: 0, standard: 'PENDING' };

    const cleanDns: Record<string, boolean> = {};
    if (payload.assessment_dns) {
      Object.entries(payload.assessment_dns).forEach(([k, v]) => {
        if (v) cleanDns[k] = true;
      });
    }
    const scoresMap: Record<string, number | null> = { ...(payload.assessment_scores || (hasNumericFinal ? { end_of_term: clampedScore } : {})) };
    Object.keys(cleanDns).forEach((k) => {
      scoresMap[k] = null;
    });

    const autoComment = payload.teacher_comment !== undefined
      ? payload.teacher_comment
      : hasNumericFinal || payload.did_not_sit
      ? (
        scoresMap.end_of_term !== undefined && scoresMap.end_of_term !== null
          ? this.generateCommentFromEndTerm(Number(scoresMap.end_of_term), 100, !!payload.did_not_sit, subUpper)
          : this.generateIntelligentComment(clampedScore, !!payload.did_not_sit, subUpper)
      )
      : '';

    // 1. Update/insert in subject_scores
    const existingIdx = this.state.subject_scores.findIndex(
      (s) => s.student_id === payload.student_id && s.subject_name.toUpperCase() === subUpper && s.term === term
    );

    let updatedRecord: SubjectScoreRecord;
    if (existingIdx !== -1) {
      this.state.subject_scores[existingIdx] = {
        ...this.state.subject_scores[existingIdx],
        did_not_sit: !!payload.did_not_sit,
        assessment_dns: payload.assessment_dns !== undefined ? cleanDns : (this.state.subject_scores[existingIdx].assessment_dns || {}),
        assessment_scores: scoresMap,
        final_score: clampedScore,
        grade: gradeInfo.grade,
        points: gradeInfo.points,
        standard: gradeInfo.standard,
        teacher_comment: autoComment,
      };
      updatedRecord = this.state.subject_scores[existingIdx];
    } else {
      updatedRecord = {
        id: `score_${payload.student_id}_${subUpper.replace(/\s+/g, '_')}_${term.replace(/\s+/g, '_')}`,
        student_id: payload.student_id,
        subject_name: subUpper,
        term,
        academic_year: '2026',
        did_not_sit: !!payload.did_not_sit,
        assessment_dns: cleanDns,
        assessment_scores: scoresMap,
        final_score: clampedScore,
        class_average: 0,
        grade: gradeInfo.grade,
        points: gradeInfo.points,
        standard: gradeInfo.standard,
        teacher_comment: autoComment,
      };
      this.state.subject_scores.push(updatedRecord);
    }

    // 2. Interconnect with marks table (only when there's a score or full DNS)
    const markIdx = this.state.marks.findIndex(
      (m) => m.student_id === payload.student_id && m.subject.toUpperCase() === subUpper && m.term === term
    );
    if (hasNumericFinal || payload.did_not_sit) {
      if (markIdx !== -1) {
        this.state.marks[markIdx].score = clampedScore;
        this.state.marks[markIdx].grade = gradeInfo.grade;
        this.state.marks[markIdx].teacher_comment = autoComment;
      } else {
        const nextMarkId = Math.max(0, ...this.state.marks.map((m) => m.mark_id)) + 1;
        this.state.marks.push({
          mark_id: nextMarkId,
          student_id: payload.student_id,
          subject: subUpper,
          score: clampedScore,
          term,
          max_score: 100,
          grade: gradeInfo.grade,
          teacher_comment: autoComment,
        });
      }
    }

    // 3. Dynamic recalculation of class average across peers
    const peerScores = this.state.subject_scores.filter(
      (s) => s.subject_name.toUpperCase() === subUpper && s.term === term && !s.did_not_sit
    );
    if (peerScores.length > 0) {
      const dynamicAvg = Math.round(peerScores.reduce((acc, p) => acc + p.final_score, 0) / peerScores.length);
      peerScores.forEach((p) => {
        p.class_average = dynamicAvg;
      });
    }

    this.persist();
    return { success: true, record: updatedRecord };
  }

  private upsertMigratedScoreNoPersist(payload: {
    student_id: number;
    subject_name: string;
    term: string;
    final_score: number | null;
    did_not_sit: boolean;
    assessment_dns: Record<string, boolean>;
    assessment_scores: Record<string, number | null>;
    teacher_comment: string;
  }): void {
    const subUpper = payload.subject_name.trim().toUpperCase();
    const termKey = this.normalizeTermKey(payload.term);
    const hasNumericFinal =
      payload.final_score !== null &&
      payload.final_score !== undefined &&
      Number.isFinite(Number(payload.final_score));
    const stClassId = this.state.students.find((s) => s.student_id === payload.student_id)?.class_id ?? null;
    const isRawMode = this.getMarksCalculationCriteria(stClassId).score_scale_mode === 'raw';
    const clampedScore = payload.did_not_sit
      ? 0
      : hasNumericFinal
      ? isRawMode
        ? Math.max(0, Math.round(Number(payload.final_score) * 10) / 10)
        : Math.max(0, Math.min(100, Math.round(Number(payload.final_score) * 10) / 10))
      : 0;

    const cleanDns: Record<string, boolean> = {};
    Object.entries(payload.assessment_dns || {}).forEach(([k, v]) => {
      if (v) cleanDns[k] = true;
    });
    const hasAnyDns = Object.keys(cleanDns).length > 0;
    const cleanScores: Record<string, number | null> = { ...(payload.assessment_scores || {}) };
    Object.keys(cleanDns).forEach((k) => {
      cleanScores[k] = null;
    });

    if (!payload.did_not_sit && !hasAnyDns && !hasNumericFinal) {
      this.removeMigratedScoreNoPersist(payload.student_id, subUpper, payload.term);
      return;
    }

    const gradeInfo = payload.did_not_sit
      ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
      : hasNumericFinal
      ? this.convertScoreToGrade(clampedScore)
      : { grade: '—', points: 0, standard: 'PENDING' };

    const existingIdx = this.state.subject_scores.findIndex(
      (s) =>
        s.student_id === payload.student_id &&
        s.subject_name.toUpperCase() === subUpper &&
        this.normalizeTermKey(s.term) === termKey
    );

    if (existingIdx !== -1) {
      this.state.subject_scores[existingIdx] = {
        ...this.state.subject_scores[existingIdx],
        term: payload.term,
        did_not_sit: payload.did_not_sit,
        assessment_dns: cleanDns,
        assessment_scores: cleanScores,
        final_score: clampedScore,
        grade: gradeInfo.grade,
        points: gradeInfo.points,
        standard: gradeInfo.standard,
        teacher_comment: payload.teacher_comment,
      };
    } else {
      this.state.subject_scores.push({
        id: `score_${payload.student_id}_${subUpper.replace(/\s+/g, '_')}_${payload.term.replace(/\s+/g, '_')}`,
        student_id: payload.student_id,
        subject_name: subUpper,
        term: payload.term,
        academic_year: String(this.state.system_info?.academic_year || '2026'),
        did_not_sit: payload.did_not_sit,
        assessment_dns: cleanDns,
        assessment_scores: cleanScores,
        final_score: clampedScore,
        class_average: 0,
        grade: gradeInfo.grade,
        points: gradeInfo.points,
        standard: gradeInfo.standard,
        teacher_comment: payload.teacher_comment,
      });
    }

    const markIdx = this.state.marks.findIndex(
      (m) =>
        m.student_id === payload.student_id &&
        m.subject.toUpperCase() === subUpper &&
        this.normalizeTermKey(m.term) === termKey
    );
    if (hasNumericFinal || payload.did_not_sit) {
      if (markIdx !== -1) {
        this.state.marks[markIdx].score = clampedScore;
        this.state.marks[markIdx].grade = gradeInfo.grade;
        this.state.marks[markIdx].teacher_comment = payload.teacher_comment;
      } else {
        const nextMarkId = Math.max(0, ...this.state.marks.map((m) => m.mark_id)) + 1;
        this.state.marks.push({
          mark_id: nextMarkId,
          student_id: payload.student_id,
          subject: subUpper,
          score: clampedScore,
          term: payload.term,
          max_score: 100,
          grade: gradeInfo.grade,
          teacher_comment: payload.teacher_comment,
        });
      }
    } else if (markIdx !== -1) {
      this.state.marks.splice(markIdx, 1);
    }
  }

  private removeMigratedScoreNoPersist(studentId: number, subjectName: string, term: string): boolean {
    const subUpper = subjectName.trim().toUpperCase();
    const termKey = this.normalizeTermKey(term);
    const prevLen = this.state.subject_scores.length;
    this.state.subject_scores = this.state.subject_scores.filter(
      (s) =>
        !(
          s.student_id === studentId &&
          s.subject_name.toUpperCase() === subUpper &&
          this.normalizeTermKey(s.term) === termKey
        )
    );
    this.state.marks = this.state.marks.filter(
      (m) =>
        !(
          m.student_id === studentId &&
          m.subject.toUpperCase() === subUpper &&
          this.normalizeTermKey(m.term) === termKey
        )
    );
    return this.state.subject_scores.length !== prevLen;
  }

  private refreshClassAveragesForPairs(pairs: Set<string>): void {
    pairs.forEach((pair) => {
      const [subUpper, termKey] = pair.split('|||');
      const peerScores = this.state.subject_scores.filter(
        (s) =>
          s.subject_name.toUpperCase() === subUpper &&
          this.normalizeTermKey(s.term) === termKey &&
          !s.did_not_sit
      );
      if (peerScores.length > 0) {
        const dynamicAvg = Math.round(
          peerScores.reduce((acc, p) => acc + p.final_score, 0) / peerScores.length
        );
        peerScores.forEach((p) => {
          p.class_average = dynamicAvg;
        });
      }
    });
  }

  public migrateMarksBetweenSubjects(params: {
    term: string;
    sourceSubject: string;
    targetSubject: string;
    classIds?: number[];
    testColId?: string;
    mode: 'move' | 'copy';
    conflictPolicy: 'overwrite' | 'fill_empty';
    ensureTargetSubjectOnClass?: boolean;
    dryRun?: boolean;
  }): {
    updated: number;
    skipped: number;
    clearedSource: number;
    totalScanned: number;
    previews: Array<{
      student_id: number;
      student_name: string;
      admission_no: string;
      class_label: string;
      subject_name: string;
      source_value: string;
      target_before: string;
      target_after: string;
      status: 'migrate' | 'skip_existing' | 'no_source';
    }>;
  } {
    const term = (params.term || this.getCurrentTerm()).trim();
    const termKey = this.normalizeTermKey(term);
    const sourceSub = params.sourceSubject.trim().toUpperCase();
    const targetSub = params.targetSubject.trim().toUpperCase();
    const testColId = params.testColId && params.testColId !== 'ALL' ? params.testColId : 'ALL';

    const previews: Array<{
      student_id: number;
      student_name: string;
      admission_no: string;
      class_label: string;
      subject_name: string;
      source_value: string;
      target_before: string;
      target_after: string;
      status: 'migrate' | 'skip_existing' | 'no_source';
    }> = [];

    if (!sourceSub || !targetSub || sourceSub === targetSub) {
      return { updated: 0, skipped: 0, clearedSource: 0, totalScanned: 0, previews };
    }

    const cols = this.getAssessmentColumns(term);
    const allowedClassSet =
      params.classIds && params.classIds.length > 0
        ? new Set(params.classIds.map((id) => Number(id)))
        : null;

    const targetStudents = this.getStudents().filter((st) => {
      if (!allowedClassSet) return true;
      return st.class_id !== null && allowedClassSet.has(Number(st.class_id));
    });

    const classMap = new Map(this.getClasses().map((c) => [Number(c.class_id), c]));
    const specificCol = testColId !== 'ALL' ? cols.find((c) => c.id === testColId) : undefined;
    const isSpecificEot = specificCol ? isEndOfTermColumn(specificCol) : false;

    let updated = 0;
    let skipped = 0;
    let clearedSource = 0;
    const touchedPairs = new Set<string>();
    const touchedClassIds = new Set<number>();

    targetStudents.forEach((st) => {
      const srcRec = this.state.subject_scores.find(
        (s) =>
          s.student_id === st.student_id &&
          s.subject_name.toUpperCase() === sourceSub &&
          this.normalizeTermKey(s.term) === termKey
      );
      if (!srcRec) return;

      const tgtRec = this.state.subject_scores.find(
        (s) =>
          s.student_id === st.student_id &&
          s.subject_name.toUpperCase() === targetSub &&
          this.normalizeTermKey(s.term) === termKey
      );

      const clsObj = st.class_id != null ? classMap.get(Number(st.class_id)) : undefined;
      const classLabel = clsObj
        ? `${clsObj.class_name} ${clsObj.section}`.trim()
        : `${st.class_name || ''} ${st.section || ''}`.trim() || 'Unassigned';
      const studentName = `${st.first_name} ${st.last_name}`.trim();
      const criteria = this.getMarksCalculationCriteria(st.class_id);
      const isPrimary = resolveUse150Scale(this.isPrimaryStudent(st.student_id), criteria);

      if (testColId === 'ALL') {
        const hasAnySrcCol = cols.some(
          (c) =>
            !srcRec.assessment_dns?.[c.id] &&
            srcRec.assessment_scores?.[c.id] !== null &&
            srcRec.assessment_scores?.[c.id] !== undefined
        );
        const hasAnySrcDns = srcRec.did_not_sit || Object.values(srcRec.assessment_dns || {}).some(Boolean);
        const hasDirectFinal =
          srcRec.final_score !== null && srcRec.final_score !== undefined && Number.isFinite(Number(srcRec.final_score));

        if (!hasAnySrcCol && !hasAnySrcDns && !hasDirectFinal) {
          return;
        }

        const tgtHasData = Boolean(tgtRec) && (
          tgtRec!.did_not_sit ||
          Object.values(tgtRec!.assessment_dns || {}).some(Boolean) ||
          cols.some(
            (c) =>
              tgtRec!.assessment_scores?.[c.id] !== null &&
              tgtRec!.assessment_scores?.[c.id] !== undefined
          ) ||
          (tgtRec!.final_score !== null && tgtRec!.final_score !== undefined)
        );

        const srcLabel = srcRec.did_not_sit
          ? 'DNS'
          : `${srcRec.final_score}${criteria.score_scale_mode === 'raw' ? '' : '%'}`;
        const tgtBeforeLabel = !tgtHasData
          ? '—'
          : tgtRec!.did_not_sit
          ? 'DNS'
          : `${tgtRec!.final_score}${criteria.score_scale_mode === 'raw' ? '' : '%'}`;

        if (params.conflictPolicy === 'fill_empty' && tgtHasData) {
          skipped += 1;
          previews.push({
            student_id: st.student_id,
            student_name: studentName,
            admission_no: st.admission_no,
            class_label: classLabel,
            subject_name: `${sourceSub} → ${targetSub}`,
            source_value: srcLabel,
            target_before: tgtBeforeLabel,
            target_after: tgtBeforeLabel,
            status: 'skip_existing',
          });
          return;
        }

        const nextScores: Record<string, number | null> = { ...(srcRec.assessment_scores || {}) };
        const nextDns: Record<string, boolean> = { ...(srcRec.assessment_dns || {}) };
        let nextFinal: number | null = srcRec.did_not_sit ? 0 : srcRec.final_score;

        if (!srcRec.did_not_sit && (hasAnySrcCol || hasAnySrcDns)) {
          const computed = computeSubjectMarksFromCriteria(nextScores, cols, criteria, {
            isPrimary,
            assessmentDns: nextDns,
          });
          if (computed.finalScore !== null) {
            nextFinal = computed.finalScore;
            nextScores.ca_pct = computed.caPct;
            if (isPrimary) {
              nextScores.end_of_term_150 = computed.endOfTermPrimary150;
            }
          }
        }

        const escapedSrc = sourceSub.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const nextComment = srcRec.teacher_comment
          ? srcRec.teacher_comment.replace(new RegExp(escapedSrc, 'gi'), targetSub)
          : nextFinal !== null || srcRec.did_not_sit
          ? this.generateIntelligentComment(nextFinal ?? 0, srcRec.did_not_sit, targetSub)
          : '';

        updated += 1;
        if (params.mode === 'move') clearedSource += 1;
        previews.push({
          student_id: st.student_id,
          student_name: studentName,
          admission_no: st.admission_no,
          class_label: classLabel,
          subject_name: `${sourceSub} → ${targetSub}`,
          source_value: srcLabel,
          target_before: tgtBeforeLabel,
          target_after: srcRec.did_not_sit
            ? 'DNS'
            : `${nextFinal ?? '—'}${nextFinal !== null && criteria.score_scale_mode !== 'raw' ? '%' : ''}`,
          status: 'migrate',
        });

        if (!params.dryRun) {
          this.upsertMigratedScoreNoPersist({
            student_id: st.student_id,
            subject_name: targetSub,
            term,
            final_score: nextFinal,
            did_not_sit: srcRec.did_not_sit,
            assessment_dns: nextDns,
            assessment_scores: nextScores,
            teacher_comment: nextComment,
          });
          touchedPairs.add(`${targetSub}|||${termKey}`);
          if (st.class_id != null) touchedClassIds.add(Number(st.class_id));

          if (params.mode === 'move') {
            this.removeMigratedScoreNoPersist(st.student_id, sourceSub, term);
            touchedPairs.add(`${sourceSub}|||${termKey}`);
          }
        }
        return;
      }

      // Specific test column migration between subjects
      const srcColDns = Boolean(
        srcRec.did_not_sit ||
          srcRec.assessment_dns?.[testColId] ||
          (isSpecificEot && srcRec.assessment_dns?.end_of_term)
      );
      let rawSrcVal = srcRec.assessment_scores?.[testColId];
      if (
        (rawSrcVal === null || rawSrcVal === undefined) &&
        isSpecificEot &&
        srcRec.assessment_scores?.end_of_term !== undefined
      ) {
        rawSrcVal = srcRec.assessment_scores.end_of_term;
      }

      const hasSrcVal =
        rawSrcVal !== null && rawSrcVal !== undefined && Number.isFinite(Number(rawSrcVal));
      if (!srcColDns && !hasSrcVal) {
        return;
      }

      const tgtColDns = Boolean(
        tgtRec &&
          (tgtRec.did_not_sit ||
            tgtRec.assessment_dns?.[testColId] ||
            (isSpecificEot && tgtRec.assessment_dns?.end_of_term))
      );
      const tgtRawVal = tgtRec?.assessment_scores?.[testColId];
      const tgtHasVal =
        tgtRawVal !== null && tgtRawVal !== undefined && Number.isFinite(Number(tgtRawVal));
      const tgtHasTest = tgtColDns || tgtHasVal;

      const maxLabel = specificCol ? `/${specificCol.max_marks}` : '';
      const srcValLabel = srcColDns ? 'DNS' : `${Number(rawSrcVal)}${maxLabel}`;
      const tgtBeforeLabel = !tgtHasTest ? '—' : tgtColDns ? 'DNS' : `${Number(tgtRawVal)}${maxLabel}`;

      if (params.conflictPolicy === 'fill_empty' && tgtHasTest) {
        skipped += 1;
        previews.push({
          student_id: st.student_id,
          student_name: studentName,
          admission_no: st.admission_no,
          class_label: classLabel,
          subject_name: `${sourceSub} → ${targetSub}`,
          source_value: srcValLabel,
          target_before: tgtBeforeLabel,
          target_after: tgtBeforeLabel,
          status: 'skip_existing',
        });
        return;
      }

      const nextTgtScores: Record<string, number | null> = { ...(tgtRec?.assessment_scores || {}) };
      const nextTgtDns: Record<string, boolean> = { ...(tgtRec?.assessment_dns || {}) };
      if (srcColDns) {
        nextTgtDns[testColId] = true;
        nextTgtScores[testColId] = null;
        if (isSpecificEot) {
          nextTgtDns.end_of_term = true;
          nextTgtScores.end_of_term = null;
          nextTgtScores.end_of_term_150 = null;
        }
      } else {
        delete nextTgtDns[testColId];
        nextTgtScores[testColId] = Number(rawSrcVal);
        if (isSpecificEot) {
          delete nextTgtDns.end_of_term;
        } else {
          delete nextTgtDns.ca_pct;
        }
      }

      const tgtComputed = computeSubjectMarksFromCriteria(nextTgtScores, cols, criteria, {
        isPrimary,
        assessmentDns: nextTgtDns,
      });
      nextTgtScores.ca_pct = tgtComputed.caPct;
      if (isPrimary) {
        nextTgtScores.end_of_term_150 = tgtComputed.endOfTermPrimary150;
      }
      const nextTgtFinal = tgtRec?.did_not_sit ? 0 : tgtComputed.finalScore;

      updated += 1;
      if (params.mode === 'move') clearedSource += 1;
      previews.push({
        student_id: st.student_id,
        student_name: studentName,
        admission_no: st.admission_no,
        class_label: classLabel,
        subject_name: `${sourceSub} → ${targetSub}`,
        source_value: srcValLabel,
        target_before: tgtBeforeLabel,
        target_after: srcValLabel,
        status: 'migrate',
      });

      if (!params.dryRun) {
        const tgtComment =
          tgtRec?.teacher_comment ||
          (nextTgtFinal !== null
            ? this.generateIntelligentComment(nextTgtFinal, Boolean(tgtRec?.did_not_sit), targetSub)
            : '');
        this.upsertMigratedScoreNoPersist({
          student_id: st.student_id,
          subject_name: targetSub,
          term,
          final_score: nextTgtFinal,
          did_not_sit: Boolean(tgtRec?.did_not_sit),
          assessment_dns: nextTgtDns,
          assessment_scores: nextTgtScores,
          teacher_comment: tgtComment,
        });
        touchedPairs.add(`${targetSub}|||${termKey}`);
        if (st.class_id != null) touchedClassIds.add(Number(st.class_id));

        if (params.mode === 'move') {
          const nextSrcScores: Record<string, number | null> = { ...(srcRec.assessment_scores || {}) };
          const nextSrcDns: Record<string, boolean> = { ...(srcRec.assessment_dns || {}) };
          delete nextSrcDns[testColId];
          nextSrcScores[testColId] = null;
          if (isSpecificEot) {
            delete nextSrcDns.end_of_term;
            nextSrcScores.end_of_term = null;
            nextSrcScores.end_of_term_150 = null;
          }

          const anyRemainingCol = cols.some(
            (c) =>
              !nextSrcDns[c.id] &&
              nextSrcScores[c.id] !== null &&
              nextSrcScores[c.id] !== undefined
          );
          const anyRemainingDns = Object.values(nextSrcDns).some(Boolean);
          if (!anyRemainingCol && !anyRemainingDns) {
            this.removeMigratedScoreNoPersist(st.student_id, sourceSub, term);
          } else {
            const srcComputed = computeSubjectMarksFromCriteria(nextSrcScores, cols, criteria, {
              isPrimary,
              assessmentDns: nextSrcDns,
            });
            nextSrcScores.ca_pct = srcComputed.caPct;
            if (isPrimary) {
              nextSrcScores.end_of_term_150 = srcComputed.endOfTermPrimary150;
            }
            const srcComment =
              srcComputed.finalScore !== null
                ? this.generateIntelligentComment(srcComputed.finalScore, false, sourceSub)
                : '';
            this.upsertMigratedScoreNoPersist({
              student_id: st.student_id,
              subject_name: sourceSub,
              term,
              final_score: srcComputed.finalScore,
              did_not_sit: false,
              assessment_dns: nextSrcDns,
              assessment_scores: nextSrcScores,
              teacher_comment: srcComment,
            });
          }
          touchedPairs.add(`${sourceSub}|||${termKey}`);
        }
      }
    });

    if (!params.dryRun && updated > 0) {
      if (params.ensureTargetSubjectOnClass) {
        touchedClassIds.forEach((cid) => {
          this.assignSubjectToClass(cid, targetSub);
        });
      }
      this.refreshClassAveragesForPairs(touchedPairs);
      this.persist();
    }

    return {
      updated,
      skipped,
      clearedSource,
      totalScanned: previews.length,
      previews,
    };
  }

  public migrateMarksBetweenTests(params: {
    sourceTerm: string;
    targetTerm: string;
    sourceTestId: string;
    targetTestId: string;
    classIds?: number[];
    subjectNames?: string[];
    mode: 'move' | 'copy';
    conflictPolicy: 'overwrite' | 'fill_empty';
    scaleProportionally: boolean;
    dryRun?: boolean;
  }): {
    updated: number;
    skipped: number;
    clearedSource: number;
    totalScanned: number;
    previews: Array<{
      student_id: number;
      student_name: string;
      admission_no: string;
      class_label: string;
      subject_name: string;
      source_value: string;
      target_before: string;
      target_after: string;
      status: 'migrate' | 'skip_existing' | 'no_source';
    }>;
  } {
    const sourceTerm = (params.sourceTerm || this.getCurrentTerm()).trim();
    const targetTerm = (params.targetTerm || sourceTerm).trim();
    const srcTermKey = this.normalizeTermKey(sourceTerm);
    const tgtTermKey = this.normalizeTermKey(targetTerm);
    const sourceTestId = params.sourceTestId;
    const targetTestId = params.targetTestId;

    const previews: Array<{
      student_id: number;
      student_name: string;
      admission_no: string;
      class_label: string;
      subject_name: string;
      source_value: string;
      target_before: string;
      target_after: string;
      status: 'migrate' | 'skip_existing' | 'no_source';
    }> = [];

    if (!sourceTestId || !targetTestId || (srcTermKey === tgtTermKey && sourceTestId === targetTestId)) {
      return { updated: 0, skipped: 0, clearedSource: 0, totalScanned: 0, previews };
    }

    const srcCols = this.getAssessmentColumns(sourceTerm);
    const tgtCols = this.getAssessmentColumns(targetTerm);
    const srcCol = srcCols.find((c) => c.id === sourceTestId);
    const tgtCol = tgtCols.find((c) => c.id === targetTestId);
    if (!srcCol || !tgtCol) {
      return { updated: 0, skipped: 0, clearedSource: 0, totalScanned: 0, previews };
    }

    const srcIsEot = isEndOfTermColumn(srcCol);
    const tgtIsEot = isEndOfTermColumn(tgtCol);
    const srcMax = Math.max(1, Number(srcCol.max_marks) || 100);
    const tgtMax = Math.max(1, Number(tgtCol.max_marks) || 100);

    const allowedClassSet =
      params.classIds && params.classIds.length > 0
        ? new Set(params.classIds.map((id) => Number(id)))
        : null;
    const allowedSubjectSet =
      params.subjectNames && params.subjectNames.length > 0
        ? new Set(params.subjectNames.map((s) => s.trim().toUpperCase()))
        : null;

    const studentsList = this.getStudents();
    const studentMap = new Map(studentsList.map((st) => [st.student_id, st]));
    const classMap = new Map(this.getClasses().map((c) => [Number(c.class_id), c]));

    const candidateSourceRecords = this.state.subject_scores.filter((s) => {
      if (this.normalizeTermKey(s.term) !== srcTermKey) return false;
      const st = studentMap.get(s.student_id);
      if (!st) return false;
      if (allowedClassSet && (st.class_id === null || !allowedClassSet.has(Number(st.class_id)))) {
        return false;
      }
      if (allowedSubjectSet && !allowedSubjectSet.has(s.subject_name.toUpperCase())) {
        return false;
      }
      return true;
    });

    let updated = 0;
    let skipped = 0;
    let clearedSource = 0;
    const touchedPairs = new Set<string>();

    candidateSourceRecords.forEach((srcRec) => {
      const st = studentMap.get(srcRec.student_id);
      if (!st) return;

      const subUpper = srcRec.subject_name.toUpperCase();
      const srcDns = Boolean(
        srcRec.did_not_sit ||
          srcRec.assessment_dns?.[sourceTestId] ||
          (srcIsEot && srcRec.assessment_dns?.end_of_term)
      );
      let rawSrcVal = srcRec.assessment_scores?.[sourceTestId];
      if (
        (rawSrcVal === null || rawSrcVal === undefined) &&
        srcIsEot &&
        srcRec.assessment_scores?.end_of_term !== undefined
      ) {
        rawSrcVal = srcRec.assessment_scores.end_of_term;
      }
      const hasSrcVal =
        rawSrcVal !== null && rawSrcVal !== undefined && Number.isFinite(Number(rawSrcVal));
      if (!srcDns && !hasSrcVal) {
        return;
      }

      const tgtRec =
        srcTermKey === tgtTermKey
          ? srcRec
          : this.state.subject_scores.find(
              (s) =>
                s.student_id === st.student_id &&
                s.subject_name.toUpperCase() === subUpper &&
                this.normalizeTermKey(s.term) === tgtTermKey
            );

      const tgtColDns = Boolean(
        tgtRec &&
          (tgtRec.did_not_sit ||
            tgtRec.assessment_dns?.[targetTestId] ||
            (tgtIsEot && tgtRec.assessment_dns?.end_of_term))
      );
      const tgtRawVal = tgtRec?.assessment_scores?.[targetTestId];
      const tgtHasVal =
        tgtRawVal !== null && tgtRawVal !== undefined && Number.isFinite(Number(tgtRawVal));
      const tgtHasTest = tgtColDns || tgtHasVal;

      const clsObj = st.class_id != null ? classMap.get(Number(st.class_id)) : undefined;
      const classLabel = clsObj
        ? `${clsObj.class_name} ${clsObj.section}`.trim()
        : `${st.class_name || ''} ${st.section || ''}`.trim() || 'Unassigned';
      const studentName = `${st.first_name} ${st.last_name}`.trim();

      const srcLabel = srcDns ? 'DNS' : `${Number(rawSrcVal)}/${srcMax}`;
      const tgtBeforeLabel = !tgtHasTest ? '—' : tgtColDns ? 'DNS' : `${Number(tgtRawVal)}/${tgtMax}`;

      let migratedNumeric: number | null = null;
      if (!srcDns) {
        const num = Number(rawSrcVal);
        if (params.scaleProportionally && srcMax !== tgtMax) {
          migratedNumeric = Math.max(0, Math.min(tgtMax, Math.round((num / srcMax) * tgtMax * 10) / 10));
        } else {
          migratedNumeric = Math.max(0, Math.min(tgtMax, Math.round(num * 10) / 10));
        }
      }
      const tgtAfterLabel = srcDns ? 'DNS' : `${migratedNumeric}/${tgtMax}`;

      if (params.conflictPolicy === 'fill_empty' && tgtHasTest) {
        skipped += 1;
        previews.push({
          student_id: st.student_id,
          student_name: studentName,
          admission_no: st.admission_no,
          class_label: classLabel,
          subject_name: subUpper,
          source_value: srcLabel,
          target_before: tgtBeforeLabel,
          target_after: tgtBeforeLabel,
          status: 'skip_existing',
        });
        return;
      }

      updated += 1;
      if (params.mode === 'move') clearedSource += 1;
      previews.push({
        student_id: st.student_id,
        student_name: studentName,
        admission_no: st.admission_no,
        class_label: classLabel,
        subject_name: subUpper,
        source_value: srcLabel,
        target_before: tgtBeforeLabel,
        target_after: tgtAfterLabel,
        status: 'migrate',
      });

      if (!params.dryRun) {
        const criteria = this.getMarksCalculationCriteria(st.class_id);
        const isPrimary = resolveUse150Scale(this.isPrimaryStudent(st.student_id), criteria);

        if (srcTermKey === tgtTermKey) {
          // Same term & same subject record: update target test and optionally clear source test together
          const nextScores: Record<string, number | null> = { ...(srcRec.assessment_scores || {}) };
          const nextDns: Record<string, boolean> = { ...(srcRec.assessment_dns || {}) };

          if (srcDns) {
            nextDns[targetTestId] = true;
            nextScores[targetTestId] = null;
            if (tgtIsEot) {
              nextDns.end_of_term = true;
              nextScores.end_of_term = null;
              nextScores.end_of_term_150 = null;
            }
          } else {
            delete nextDns[targetTestId];
            nextScores[targetTestId] = migratedNumeric;
            if (tgtIsEot) {
              delete nextDns.end_of_term;
            } else {
              delete nextDns.ca_pct;
            }
          }

          if (params.mode === 'move') {
            delete nextDns[sourceTestId];
            nextScores[sourceTestId] = null;
            if (srcIsEot && !tgtIsEot) {
              delete nextDns.end_of_term;
              nextScores.end_of_term = null;
              nextScores.end_of_term_150 = null;
            }
          }

          const anyRemainingCol = tgtCols.some(
            (c) => !nextDns[c.id] && nextScores[c.id] !== null && nextScores[c.id] !== undefined
          );
          const anyRemainingDns = Object.values(nextDns).some(Boolean);
          if (!anyRemainingCol && !anyRemainingDns) {
            this.removeMigratedScoreNoPersist(st.student_id, subUpper, targetTerm);
          } else {
            const computed = computeSubjectMarksFromCriteria(nextScores, tgtCols, criteria, {
              isPrimary,
              assessmentDns: nextDns,
            });
            nextScores.ca_pct = computed.caPct;
            if (isPrimary) {
              nextScores.end_of_term_150 = computed.endOfTermPrimary150;
            }
            const nextComment =
              computed.finalScore !== null
                ? this.generateIntelligentComment(computed.finalScore, false, subUpper)
                : '';
            this.upsertMigratedScoreNoPersist({
              student_id: st.student_id,
              subject_name: subUpper,
              term: targetTerm,
              final_score: computed.finalScore,
              did_not_sit: false,
              assessment_dns: nextDns,
              assessment_scores: nextScores,
              teacher_comment: nextComment,
            });
          }
          touchedPairs.add(`${subUpper}|||${tgtTermKey}`);
        } else {
          // Cross-term test migration
          const nextTgtScores: Record<string, number | null> = { ...(tgtRec?.assessment_scores || {}) };
          const nextTgtDns: Record<string, boolean> = { ...(tgtRec?.assessment_dns || {}) };
          if (srcDns) {
            nextTgtDns[targetTestId] = true;
            nextTgtScores[targetTestId] = null;
            if (tgtIsEot) {
              nextTgtDns.end_of_term = true;
              nextTgtScores.end_of_term = null;
              nextTgtScores.end_of_term_150 = null;
            }
          } else {
            delete nextTgtDns[targetTestId];
            nextTgtScores[targetTestId] = migratedNumeric;
            if (tgtIsEot) {
              delete nextTgtDns.end_of_term;
            } else {
              delete nextTgtDns.ca_pct;
            }
          }
          const tgtComputed = computeSubjectMarksFromCriteria(nextTgtScores, tgtCols, criteria, {
            isPrimary,
            assessmentDns: nextTgtDns,
          });
          nextTgtScores.ca_pct = tgtComputed.caPct;
          if (isPrimary) {
            nextTgtScores.end_of_term_150 = tgtComputed.endOfTermPrimary150;
          }
          const tgtComment =
            tgtRec?.teacher_comment ||
            (tgtComputed.finalScore !== null
              ? this.generateIntelligentComment(
                  tgtComputed.finalScore,
                  Boolean(tgtRec?.did_not_sit),
                  subUpper
                )
              : '');
          this.upsertMigratedScoreNoPersist({
            student_id: st.student_id,
            subject_name: subUpper,
            term: targetTerm,
            final_score: tgtRec?.did_not_sit ? 0 : tgtComputed.finalScore,
            did_not_sit: Boolean(tgtRec?.did_not_sit),
            assessment_dns: nextTgtDns,
            assessment_scores: nextTgtScores,
            teacher_comment: tgtComment,
          });
          touchedPairs.add(`${subUpper}|||${tgtTermKey}`);

          if (params.mode === 'move') {
            const nextSrcScores: Record<string, number | null> = { ...(srcRec.assessment_scores || {}) };
            const nextSrcDns: Record<string, boolean> = { ...(srcRec.assessment_dns || {}) };
            delete nextSrcDns[sourceTestId];
            nextSrcScores[sourceTestId] = null;
            if (srcIsEot) {
              delete nextSrcDns.end_of_term;
              nextSrcScores.end_of_term = null;
              nextSrcScores.end_of_term_150 = null;
            }
            const anyRemainingCol = srcCols.some(
              (c) =>
                !nextSrcDns[c.id] &&
                nextSrcScores[c.id] !== null &&
                nextSrcScores[c.id] !== undefined
            );
            const anyRemainingDns = Object.values(nextSrcDns).some(Boolean);
            if (!anyRemainingCol && !anyRemainingDns) {
              this.removeMigratedScoreNoPersist(st.student_id, subUpper, sourceTerm);
            } else {
              const srcComputed = computeSubjectMarksFromCriteria(nextSrcScores, srcCols, criteria, {
                isPrimary,
                assessmentDns: nextSrcDns,
              });
              nextSrcScores.ca_pct = srcComputed.caPct;
              if (isPrimary) {
                nextSrcScores.end_of_term_150 = srcComputed.endOfTermPrimary150;
              }
              const srcComment =
                srcComputed.finalScore !== null
                  ? this.generateIntelligentComment(srcComputed.finalScore, false, subUpper)
                  : '';
              this.upsertMigratedScoreNoPersist({
                student_id: st.student_id,
                subject_name: subUpper,
                term: sourceTerm,
                final_score: srcComputed.finalScore,
                did_not_sit: false,
                assessment_dns: nextSrcDns,
                assessment_scores: nextSrcScores,
                teacher_comment: srcComment,
              });
            }
            touchedPairs.add(`${subUpper}|||${srcTermKey}`);
          }
        }
      }
    });

    if (!params.dryRun && updated > 0) {
      this.refreshClassAveragesForPairs(touchedPairs);
      this.persist();
    }

    return {
      updated,
      skipped,
      clearedSource,
      totalScanned: previews.length,
      previews,
    };
  }

  public getOfficialScholasticReport(
    studentId: number,
    term?: string,
    options?: {
      policyId?: string | null;
      criteriaOverride?: Partial<MarksCalculationCriteria> | null;
    }
  ) {
    const resolvedTerm = term && term.trim() ? term : this.getCurrentTerm();
    const fallbackClass = this.state.classes[0];
    const student: Student =
      this.getStudents().find((s) => s.student_id === studentId) ||
      this.getStudents()[0] || {
        student_id: 0,
        user_id: 0,
        first_name: 'Sample',
        last_name: 'Learner',
        gender: 'Other',
        dob: '2010-01-01',
        class_id: fallbackClass?.class_id ?? null,
        class_name: fallbackClass?.class_name || 'Unassigned',
        section: fallbackClass?.section || '',
        parent_id: null,
        admission_no: 'N/A',
        blood_group: 'O+',
        address: '',
      };
    const baseEnrolledSubjects = this.getEnrolledSubjectsForStudent(student.student_id);
    const termRowsConfig = this.getTermReportRowsConfig(resolvedTerm, student.class_id);
    const excludedSet = new Set(termRowsConfig.excluded_subjects);
    const visibleSubjects = baseEnrolledSubjects.filter(
      (s) => !excludedSet.has(s.name.toUpperCase())
    );
    termRowsConfig.extra_subjects.forEach((extraName) => {
      if (!excludedSet.has(extraName) && !visibleSubjects.some((s) => s.name.toUpperCase() === extraName)) {
        const matchedDef = this.state.subjects.find((s) => s.name.toUpperCase() === extraName);
        visibleSubjects.push(
          matchedDef || {
            id: `custom_row_${extraName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
            name: extraName,
            code: '',
            is_elective: false,
            department: 'Period Assessment',
          }
        );
      }
    });
    const studentScores = this.getStudentSubjectScores(student.student_id, resolvedTerm);
    const allTermScores = this.getSubjectScores(resolvedTerm);
    const assessmentCols = this.getAssessmentColumns(resolvedTerm);
    const reportColumns = this.getReportCardColumns(resolvedTerm, student.class_id);

    const localPolicy = options?.policyId ? this.getGradingPolicyById(options.policyId) : undefined;
    const globalPolicy = !localPolicy && !options?.criteriaOverride
      ? this.getActiveGlobalPolicyForClass(student.class_id)
      : undefined;
    const criteria = localPolicy
      ? normalizeMarksCalculationCriteria(localPolicy.criteria)
      : options?.criteriaOverride
      ? normalizeMarksCalculationCriteria({
          ...this.getMarksCalculationCriteria(student.class_id),
          ...options.criteriaOverride,
        })
      : this.getMarksCalculationCriteria(student.class_id);

    const resultLock = this.getResultLock(resolvedTerm);
    const isRawScale = criteria.score_scale_mode === 'raw';
    const isPrimary = resolveUse150Scale(this.isPrimaryStudent(student.student_id), criteria);

    const endCol = assessmentCols.find(isEndOfTermColumn);
    const caCols = assessmentCols.filter((c) => !isEndOfTermColumn(c));

    // Map each visible report subject row for this period without forcing permanent rows
    const subjectReports = visibleSubjects.map((subDef) => {
      const subUpper = subDef.name.toUpperCase();
      const scoreRecord = studentScores.find((s) => s.subject_name.toUpperCase() === subUpper);

      const didNotSit = scoreRecord ? scoreRecord.did_not_sit : false;
      const assessmentDns: Record<string, boolean> = { ...(scoreRecord?.assessment_dns || {}) };
      const hasAnyColDns = Object.values(assessmentDns).some(Boolean);
      const isEotDns = didNotSit || isEndOfTermDns(assessmentCols, assessmentDns);
      const satCaCount = caCols.filter(
        (c) =>
          !assessmentDns[c.id] &&
          scoreRecord?.assessment_scores?.[c.id] !== null &&
          scoreRecord?.assessment_scores?.[c.id] !== undefined &&
          Number.isFinite(Number(scoreRecord.assessment_scores[c.id]))
      ).length;
      const anyCaDns = caCols.some((c) => assessmentDns[c.id] === true);
      const isCaDns = didNotSit || assessmentDns.ca_pct === true || (anyCaDns && satCaCount === 0);

      const rawScore = scoreRecord ? Number(scoreRecord.final_score) : NaN;
      const hasAnyNumericEntry = Boolean(scoreRecord) && !didNotSit && (
        (!isEotDns &&
          scoreRecord!.assessment_scores?.end_of_term_150 !== null &&
          scoreRecord!.assessment_scores?.end_of_term_150 !== undefined &&
          Number.isFinite(Number(scoreRecord!.assessment_scores?.end_of_term_150))) ||
        (!isEotDns &&
          scoreRecord!.assessment_scores?.end_of_term !== null &&
          scoreRecord!.assessment_scores?.end_of_term !== undefined &&
          Number.isFinite(Number(scoreRecord!.assessment_scores?.end_of_term))) ||
        (!assessmentDns.ca_pct &&
          scoreRecord!.assessment_scores?.ca_pct !== null &&
          scoreRecord!.assessment_scores?.ca_pct !== undefined &&
          Number.isFinite(Number(scoreRecord!.assessment_scores?.ca_pct))) ||
        assessmentCols.some(
          (c) =>
            !assessmentDns[c.id] &&
            scoreRecord!.assessment_scores?.[c.id] !== null &&
            scoreRecord!.assessment_scores?.[c.id] !== undefined &&
            Number.isFinite(Number(scoreRecord!.assessment_scores?.[c.id]))
        ) ||
        (!hasAnyColDns && Number.isFinite(rawScore))
      );

      const hasScore = hasAnyNumericEntry && Number.isFinite(rawScore);
      const finalScore: number | null = didNotSit ? 0 : hasScore ? rawScore : null;

      // Compute dynamic class average for this subject across class peers with real scores
      const peerScores = allTermScores.filter(
        (s) => s.subject_name.toUpperCase() === subUpper && !s.did_not_sit && Number.isFinite(Number(s.final_score))
      );
      const classAvg: number | null = peerScores.length > 0
        ? Math.round(peerScores.reduce((acc, p) => acc + Number(p.final_score), 0) / peerScores.length)
        : (hasScore && scoreRecord?.class_average ? scoreRecord.class_average : null);

      const gradeInfo = didNotSit
        ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
        : hasScore && finalScore !== null
        ? this.convertScoreToGrade(finalScore)
        : { grade: '—', points: 0, standard: 'PENDING' };

      const assessmentValues: Record<string, number | string | null> = {};
      assessmentCols.forEach((col) => {
        if (didNotSit || assessmentDns[col.id]) {
          assessmentValues[col.id] = 'DNS';
        } else if (
          scoreRecord &&
          scoreRecord.assessment_scores &&
          scoreRecord.assessment_scores[col.id] !== undefined &&
          scoreRecord.assessment_scores[col.id] !== null
        ) {
          assessmentValues[col.id] = scoreRecord.assessment_scores[col.id]!;
        } else {
          assessmentValues[col.id] = null;
        }
      });

      // Continuous Assessment (%) driven by active MarksCalculationCriteria
      let continuousAssessmentPct: number | null = null;
      if (!didNotSit && !isCaDns && scoreRecord) {
        continuousAssessmentPct = computeContinuousAssessmentPct(
          scoreRecord.assessment_scores,
          assessmentCols,
          criteria,
          assessmentDns
        );
      }

      // Primary / 150-scale End of Term score (0 - 150)
      let endOfTermPrimary150: number | null = null;
      if (!didNotSit && !isEotDns && scoreRecord) {
        if (criteria.score_scale_mode === 'percent_to_150' && hasScore && finalScore !== null && !hasAnyColDns) {
          endOfTermPrimary150 = convertPercentTo150(finalScore);
        } else {
          const direct150 = scoreRecord.assessment_scores?.end_of_term_150;
          if (direct150 !== undefined && direct150 !== null && Number.isFinite(Number(direct150))) {
            endOfTermPrimary150 = Math.max(0, Math.min(150, Math.round(Number(direct150))));
          } else if (endCol && scoreRecord.assessment_scores?.[endCol.id] !== undefined && scoreRecord.assessment_scores?.[endCol.id] !== null && endCol.max_marks > 0) {
            const rawEndVal = Number(scoreRecord.assessment_scores[endCol.id]);
            endOfTermPrimary150 = endCol.max_marks === 150
              ? Math.max(0, Math.min(150, Math.round(rawEndVal)))
              : Math.max(0, Math.min(150, Math.round((rawEndVal / endCol.max_marks) * 150)));
          } else if (
            scoreRecord.assessment_scores?.end_of_term !== undefined &&
            scoreRecord.assessment_scores?.end_of_term !== null &&
            Number.isFinite(Number(scoreRecord.assessment_scores.end_of_term))
          ) {
            endOfTermPrimary150 = convertPercentTo150(Number(scoreRecord.assessment_scores.end_of_term));
          } else if (hasScore && finalScore !== null && !hasAnyColDns) {
            endOfTermPrimary150 = convertPercentTo150(finalScore);
          }
        }
      }

      const breakdownRows = assessmentCols
        .filter((col) => criteria.include_eot_in_report_rows || !isEndOfTermColumn(col))
        .map((col) => {
          const colDns = didNotSit || Boolean(assessmentDns[col.id]);
          const rawVal = scoreRecord?.assessment_scores?.[col.id];
          const numericVal =
            !colDns && rawVal !== undefined && rawVal !== null && Number.isFinite(Number(rawVal))
              ? Number(rawVal)
              : null;
          const pct =
            numericVal !== null && col.max_marks > 0
              ? Math.round((numericVal / col.max_marks) * 100)
              : null;
          return {
            id: col.id,
            label: col.label,
            category: isEndOfTermColumn(col) ? ('end_of_term' as const) : ('ca' as const),
            maxMarks: col.max_marks,
            weightPct: col.weight_pct,
            didNotSit: colDns,
            score: numericVal,
            pct,
          };
        });

      const isCustomScale =
        criteria.score_scale_mode === 'custom_scale' &&
        typeof criteria.report_max_marks === 'number' &&
        criteria.report_max_marks > 0;
      const customReportNumeric: number | null =
        isCustomScale && hasScore && finalScore !== null
          ? convertScoreBetweenScales(finalScore, 100, criteria.report_max_marks!)
          : null;

      const rawMarks =
        isRawScale && !didNotSit && scoreRecord
          ? computeRawSubjectMarks(scoreRecord.assessment_scores, assessmentCols, criteria, assessmentDns)
          : null;
      const effectiveRawOrScaledNumeric: number | null =
        didNotSit
          ? null
          : isRawScale
          ? rawMarks?.rawFinalScore ?? (hasScore && finalScore !== null ? finalScore : null)
          : isCustomScale && customReportNumeric !== null
          ? customReportNumeric
          : hasScore && finalScore !== null && !isEotDns
          ? finalScore
          : hasScore && finalScore !== null && !isPrimary
          ? finalScore
          : null;

      const hasAnyTestDns = didNotSit || hasAnyColDns;

      return {
        subject: subUpper,
        primaryDisplayName: this.formatPrimarySubjectDisplay(subDef.name),
        isElective: subDef.is_elective,
        didNotSit,
        assessmentDns,
        isCaDns,
        isEotDns,
        isRawScale,
        hasAnyTestDns,
        hasScore,
        assessmentValues,
        breakdownRows,
        continuousAssessmentPct,
        continuousAssessmentRaw: rawMarks?.rawCaSum ?? null,
        endOfTermPrimary150,
        endOfTerm: isEotDns ? 'DNS' : (scoreRecord?.assessment_scores?.end_of_term ?? (hasScore && finalScore !== null ? finalScore : '—')),
        marks100: didNotSit ? 'DNS' : effectiveRawOrScaledNumeric !== null ? effectiveRawOrScaledNumeric : '—',
        marksNumeric: effectiveRawOrScaledNumeric,
        classAvg,
        grade: gradeInfo.grade,
        points: gradeInfo.points,
        standard: gradeInfo.standard,
        teacherComment:
          scoreRecord?.teacher_comment ||
          (hasScore || didNotSit
            ? this.generateIntelligentComment(finalScore ?? 0, didNotSit, subUpper)
            : 'Marks not yet entered.'),
      };
    });

    // Compute Overall Cohort & Scholastic Statistics strictly from entered/DNS subjects
    const satSubjects = subjectReports.filter((s) => s.hasScore && !s.didNotSit && (s.marksNumeric !== null || typeof s.endOfTermPrimary150 === 'number'));
    const enteredOrDnsSubjects = subjectReports.filter((s) => s.hasScore || s.didNotSit);
    const totalMarks = satSubjects.reduce((a, b) => a + (b.marksNumeric ?? 0), 0);
    const average = satSubjects.length > 0 ? Number((totalMarks / satSubjects.length).toFixed(1)) : 0;

    // Primary Best N (default Best 6 out of 900) or All Enrolled Subjects
    const primarySatWithScores = satSubjects
      .filter((s) => typeof s.endOfTermPrimary150 === 'number')
      .sort((a, b) => (b.endOfTermPrimary150 ?? 0) - (a.endOfTermPrimary150 ?? 0));
    const selectedPrimarySubjects =
      criteria.total_basis === 'all_subjects'
        ? primarySatWithScores
        : primarySatWithScores.slice(0, Math.max(1, criteria.best_subjects_count));
    const primaryTotalPoints = selectedPrimarySubjects.reduce((acc, s) => acc + (s.endOfTermPrimary150 ?? 0), 0);
    const targetCountForScale =
      criteria.total_basis === 'all_subjects'
        ? Math.max(1, selectedPrimarySubjects.length)
        : Math.max(1, criteria.best_subjects_count);
    const primaryMaxPossible =
      selectedPrimarySubjects.length > 0 ? selectedPrimarySubjects.length * 150 : targetCountForScale * 150;
    const primaryPerformancePct =
      selectedPrimarySubjects.length > 0 ? Math.round((primaryTotalPoints / primaryMaxPossible) * 100) : 0;

    let primaryGradeBand = 'Pending';
    if (selectedPrimarySubjects.length > 0) {
      // Compare on 900-point scale equivalent
      const scaleScore = Math.round((primaryTotalPoints / (selectedPrimarySubjects.length * 150)) * 900);
      if (scaleScore >= 800) primaryGradeBand = 'Excellent';
      else if (scaleScore >= 746) primaryGradeBand = 'Very Good';
      else if (scaleScore >= 624) primaryGradeBand = 'Good';
      else if (scaleScore >= 492) primaryGradeBand = 'Average';
      else primaryGradeBand = 'Below Average';
    }

    const subjectsWithAvg = subjectReports.filter((s) => typeof s.classAvg === 'number');
    const totalClassAvg = subjectsWithAvg.reduce((a, b) => a + (b.classAvg as number), 0);
    const classOverallAvg = subjectsWithAvg.length > 0 ? Number((totalClassAvg / subjectsWithAvg.length).toFixed(1)) : 0;

    // Per-assessment-column rounded percentage average across sat subjects
    const assessmentAverages: Record<string, number | null> = {};
    assessmentCols.forEach((col) => {
      const validValues = satSubjects
        .map((s) => s.assessmentValues[col.id])
        .filter((v): v is number => typeof v === 'number');
      if (validValues.length > 0 && col.max_marks > 0) {
        const sum = validValues.reduce((a, b) => a + b, 0);
        assessmentAverages[col.id] = Math.round((sum / (validValues.length * col.max_marks)) * 100);
      } else {
        assessmentAverages[col.id] = null;
      }
    });

    // Best N points (or all entered subjects)
    const sortedPoints = enteredOrDnsSubjects.map((s) => s.points).sort((a, b) => a - b);
    const selectedPointsSlice =
      criteria.total_basis === 'all_subjects'
        ? sortedPoints
        : sortedPoints.slice(0, Math.max(1, criteria.best_subjects_count));
    const totalPoints = selectedPointsSlice.reduce((a, b) => a + b, 0);

    const passedCount = satSubjects.filter((s) => (s.marksNumeric ?? 0) >= 40).length;

    let division = 'Pending';
    if (enteredOrDnsSubjects.length > 0) {
      if (totalPoints <= 12) division = 'Division 1';
      else if (totalPoints <= 24) division = 'Division 2';
      else if (totalPoints <= 36) division = 'Division 3';
      else division = 'Division 4';
    }

    const roundedAverage = Math.round(average);
    const passPhrase =
      enteredOrDnsSubjects.length === 0
        ? 'Awaiting examination marks entry.'
        : passedCount === enteredOrDnsSubjects.length
        ? `All ${enteredOrDnsSubjects.length} recorded subjects passed. Good effort!`
        : passedCount > 0
        ? `${passedCount} of ${enteredOrDnsSubjects.length} recorded subjects passed. Keep working hard!`
        : `Recorded ${passedCount}/${enteredOrDnsSubjects.length} subject passes. Extra revision advised.`;

    let teacherComment =
      enteredOrDnsSubjects.length === 0
        ? 'No terminal examination marks have been recorded yet.'
        : `Academic consistency required (${roundedAverage}% average).`;
    let headComment = passPhrase;
    const classTitleUpper = (student.class_name || 'NEXT GRADE').toUpperCase();
    let status =
      enteredOrDnsSubjects.length === 0
        ? 'AWAITING MARKS'
        : passedCount >= Math.ceil(Math.max(enteredOrDnsSubjects.length, 1) / 2) || average >= 40
        ? `PROMOTED TO ${classTitleUpper}`
        : 'ACADEMIC REVISION REQUIRED';

    if (isPrimary) {
      if (primarySatWithScores.length > 0) {
        const strongestSub = primarySatWithScores[0];
        const weakestSub = primarySatWithScores[primarySatWithScores.length - 1];
        teacherComment =
          weakestSub.subject !== strongestSub.subject
            ? `${strongestSub.primaryDisplayName} is your strongest subject. Keep up the excellent work! ${weakestSub.primaryDisplayName} requires additional attention and effort to improve performance.`
            : `${strongestSub.primaryDisplayName} shows commendable performance. Keep up the good work!`;

        if (primaryGradeBand === 'Excellent') {
          headComment = 'Excellent progress. Shows outstanding mastery across subjects.';
        } else if (primaryGradeBand === 'Very Good') {
          headComment = 'Very good progress. Shows strong understanding.';
        } else if (primaryGradeBand === 'Good') {
          headComment = 'Good progress. Continue working steadily for higher excellence.';
        } else if (primaryGradeBand === 'Average') {
          headComment = 'Average progress. Additional revision and focus are encouraged.';
        } else {
          headComment = 'Requires additional support and regular revision to improve performance.';
        }
      }
    } else if (satSubjects.length > 0) {
      const sortedSec = [...satSubjects].sort((a, b) => (b.marksNumeric ?? 0) - (a.marksNumeric ?? 0));
      const strongestSub = sortedSec[0];
      const weakestSub = sortedSec[sortedSec.length - 1];
      teacherComment =
        weakestSub.subject !== strongestSub.subject
          ? `${strongestSub.primaryDisplayName} is your strongest subject. Keep up the excellent work! ${weakestSub.primaryDisplayName} requires additional attention and effort to improve performance.`
          : `${strongestSub.primaryDisplayName} shows commendable performance. Keep up the good work!`;

      if (average >= 75) {
        headComment = 'Excellent progress. Shows outstanding mastery across subjects.';
        status = `PROMOTED TO ${classTitleUpper}`;
      } else if (average >= 65) {
        headComment = 'Very good progress. Shows strong understanding.';
        status = `PROMOTED TO ${classTitleUpper}`;
      } else if (average >= 50) {
        headComment = 'Good progress. Continue working steadily for higher excellence.';
      } else if (average >= 40) {
        headComment = 'Average progress. Additional revision and focus are encouraged.';
      } else {
        headComment = 'Requires additional support and regular revision to improve performance.';
      }
    }

    const sortedSecAll = [...satSubjects]
      .filter((s) => typeof s.marksNumeric === 'number')
      .sort((a, b) => (b.marksNumeric ?? 0) - (a.marksNumeric ?? 0));
    const sortedSecSelected =
      criteria.total_basis === 'all_subjects'
        ? sortedSecAll
        : sortedSecAll.slice(0, Math.max(1, criteria.best_subjects_count));
    const secondaryBest6Sum =
      Math.round(sortedSecSelected.reduce((acc, s) => acc + (s.marksNumeric ?? 0), 0) * 10) / 10;
    const secScaleDenominator =
      criteria.score_scale_mode === 'custom_scale' &&
      typeof criteria.report_max_marks === 'number' &&
      criteria.report_max_marks > 0
        ? criteria.report_max_marks
        : 100;
    const secondaryPerfPct =
      sortedSecSelected.length > 0
        ? Math.round((secondaryBest6Sum / (sortedSecSelected.length * secScaleDenominator)) * 100)
        : 0;

    const reportTotalPoints = isPrimary ? primaryTotalPoints : secondaryBest6Sum;
    const reportPerformancePct = isPrimary ? primaryPerformancePct : secondaryPerfPct;
    const reportGradingScale = [
      { label: 'Excellent', range: '900 – 800' },
      { label: 'Very Good', range: '799 – 746' },
      { label: 'Good', range: '745 – 624' },
      { label: 'Average', range: '623 – 492' },
      { label: 'Below Average', range: '491 – 0' },
    ];

    const remarksKey = `remarks_${student.student_id}_${resolvedTerm.replace(/\s+/g, '_')}`;
    const customRemarks = this.state.student_remarks?.[remarksKey];

    if (customRemarks?.teacher_comment) {
      teacherComment = customRemarks.teacher_comment;
    }
    if (customRemarks?.head_comment) {
      headComment = customRemarks.head_comment;
    }

    return {
      student,
      isPrimary,
      isRawScale,
      primarySectionTitle: isPrimary ? this.getPrimarySectionTitle(student) : '',
      primaryGradeDisplay: isPrimary ? this.formatPrimaryGradeDisplay(student) : '',
      reportSectionTitle: this.getReportSectionTitle(student),
      reportGradeDisplay: this.formatReportGradeDisplay(student),
      primaryTotalPoints,
      primaryPerformancePct,
      primaryGradeBand,
      reportTotalPoints,
      reportPerformancePct,
      reportGradingScale,
      marksCriteria: criteria,
      appliedGradingPolicy: localPolicy
        ? { policy_id: localPolicy.policy_id, name: localPolicy.name, mode: 'local' as const }
        : options?.criteriaOverride
        ? { name: 'Local Report Session Rule', mode: 'local' as const }
        : globalPolicy
        ? { policy_id: globalPolicy.policy_id, name: globalPolicy.name, mode: 'global' as const }
        : { name: 'School Default Policy', mode: 'global' as const },
      reportTotalNote: formatReportTotalNote(criteria),
      showTotalRow: termRowsConfig.show_total_row,
      excludedReportSubjects: termRowsConfig.excluded_subjects,
      subjects: subjectReports,
      reportColumns,
      assessmentColumns: assessmentCols,
      assessmentAverages,
      average,
      classOverallAvg,
      totalPoints,
      division,
      passedCount,
      totalCount: subjectReports.length,
      teacherComment,
      headComment,
      daysPresent: customRemarks?.days_present ?? 68,
      totalDays: customRemarks?.total_days ?? 70,
      conduct: customRemarks?.conduct ?? 'EXCELLENT',
      status,
      resultLock,
      systemInfo: this.getSchoolInfoForStudent(studentId),
      isLockedForLearner: resultLock.locked_for_learners,
      isLockedForTeacher: resultLock.locked_for_teachers,
    };
  }

  public getSchoolInfo(campusId?: string): SystemInfo {
    const rootInfo = this.state.system_info || DEFAULT_SYSTEM_INFO;
    const targetCampusId =
      campusId ||
      (this.getActiveCampusId() !== 'all' ? this.getActiveCampusId() : this.state.campuses[0]?.campus_id);
    if (!targetCampusId) return this.getSystemInfo();

    const campus = this.state.campuses.find((c) => c.campus_id === targetCampusId) || this.state.campuses[0];
    if (!campus) return this.getSystemInfo();

    const allowPrimaryFallback = this.isPrimaryCampus(campus.campus_id);
    const defaultReportLayout = allowPrimaryFallback
      ? normalizeReportCardLayout(campus.report_layout_config || rootInfo.report_layout_config)
      : normalizeReportCardLayout(campus.report_layout_config);
    const defaultMarksCriteria = allowPrimaryFallback
      ? normalizeMarksCalculationCriteria(campus.marks_calculation_criteria || rootInfo.marks_calculation_criteria)
      : normalizeMarksCalculationCriteria(campus.marks_calculation_criteria);

    return {
      ...(allowPrimaryFallback ? rootInfo : {}),
      school_name: campus.name || (allowPrimaryFallback ? rootInfo.school_name : 'School Portal'),
      motto: campus.motto !== undefined ? campus.motto : allowPrimaryFallback ? rootInfo.motto : '',
      address: campus.address !== undefined ? campus.address : allowPrimaryFallback ? rootInfo.address : '',
      phone: campus.phone !== undefined ? campus.phone : allowPrimaryFallback ? rootInfo.phone : '',
      email: campus.email !== undefined ? campus.email : allowPrimaryFallback ? rootInfo.email : '',
      website: campus.website !== undefined ? campus.website : allowPrimaryFallback ? rootInfo.website : '',
      center_no: campus.center_no !== undefined ? campus.center_no : allowPrimaryFallback ? rootInfo.center_no : '',
      principal_name:
        campus.principal_name !== undefined ? campus.principal_name : allowPrimaryFallback ? rootInfo.principal_name : '',
      principal_title:
        campus.principal_title !== undefined
          ? campus.principal_title
          : allowPrimaryFallback
          ? rootInfo.principal_title
          : 'Principal',
      exam_officer_name:
        campus.exam_officer_name !== undefined
          ? campus.exam_officer_name
          : allowPrimaryFallback
          ? rootInfo.exam_officer_name
          : '',
      logo_url: campus.logo_url !== undefined ? campus.logo_url : allowPrimaryFallback ? rootInfo.logo_url : '',
      logo_removed:
        campus.logo_removed !== undefined
          ? Boolean(campus.logo_removed)
          : allowPrimaryFallback
          ? Boolean(rootInfo.logo_removed)
          : false,
      academic_year: campus.academic_year || rootInfo.academic_year || '2026',
      current_term: campus.current_term || rootInfo.current_term || 'Term 1',
      next_term_begins:
        campus.next_term_begins !== undefined ? campus.next_term_begins : allowPrimaryFallback ? rootInfo.next_term_begins : '',
      currency_symbol: campus.currency_symbol || (allowPrimaryFallback ? rootInfo.currency_symbol : '') || 'K',
      currency_code: campus.currency_code || (allowPrimaryFallback ? rootInfo.currency_code : '') || 'ZMW',
      report_font_scale:
        campus.report_font_scale !== undefined
          ? campus.report_font_scale
          : allowPrimaryFallback
          ? rootInfo.report_font_scale ?? 1
          : 1,
      report_layout_config: defaultReportLayout,
      class_report_layouts:
        campus.class_report_layouts || (allowPrimaryFallback ? rootInfo.class_report_layouts : undefined),
      marks_calculation_criteria: defaultMarksCriteria,
      class_marks_calculation_criteria:
        campus.class_marks_calculation_criteria ||
        (allowPrimaryFallback ? rootInfo.class_marks_calculation_criteria : {}),
      grading_policies:
        campus.grading_policies || (allowPrimaryFallback ? rootInfo.grading_policies || [] : []),
      facilities: {
        has_transport:
          campus.has_transport_service !== undefined
            ? campus.has_transport_service
            : allowPrimaryFallback
            ? rootInfo.facilities?.has_transport !== false
            : true,
        has_meals:
          campus.has_meal_card_service !== undefined
            ? campus.has_meal_card_service
            : allowPrimaryFallback
            ? rootInfo.facilities?.has_meals !== false
            : true,
        has_boarding:
          campus.has_boarding_service !== undefined
            ? campus.has_boarding_service
            : allowPrimaryFallback
            ? rootInfo.facilities?.has_boarding !== false
            : true,
      },
    };
  }

  public getSchoolInfoForStudent(studentId: number): SystemInfo {
    const student = this.state.students.find((s) => s.student_id === studentId);
    let campusId = student?.campus_id;
    if (!campusId && student?.class_id) {
      const cls = this.state.classes.find((c) => c.class_id === student.class_id);
      campusId = cls?.campus_id;
    }
    return this.getSchoolInfo(campusId);
  }

  public getStudentReportRemarks(studentId: number, term?: string) {
    const resolvedTerm = this.normalizeTermKey(term);
    const remarksKey = `remarks_${studentId}_${resolvedTerm.replace(/\s+/g, '_')}`;
    return this.state.student_remarks?.[remarksKey] || null;
  }

  public saveStudentReportRemarks(
    studentId: number,
    term: string | undefined,
    remarks: { teacher_comment?: string; head_comment?: string; days_present?: number; total_days?: number; conduct?: string }
  ) {
    if (!this.state.student_remarks) {
      this.state.student_remarks = {};
    }
    const resolvedTerm = this.normalizeTermKey(term);
    const remarksKey = `remarks_${studentId}_${resolvedTerm.replace(/\s+/g, '_')}`;
    this.state.student_remarks[remarksKey] = {
      ...this.state.student_remarks[remarksKey],
      ...remarks,
    };
    this.persist();
  }

  // --- SYSTEM INFORMATION & LOGO BRANDING ---

  public getReportFontScale(): number {
    const campus = this.getActiveOrTargetCampus();
    const raw = Number(
      campus && campus.report_font_scale !== undefined
        ? campus.report_font_scale
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.report_font_scale
        : 1
    );
    if (!Number.isFinite(raw) || raw <= 0) return 1;
    return Math.max(0.85, Math.min(1.5, Math.round(raw * 100) / 100));
  }

  public updateReportFontScale(scale: number): number {
    const raw = Number(scale);
    const clamped = Number.isFinite(raw) && raw > 0
      ? Math.max(0.85, Math.min(1.5, Math.round(raw * 100) / 100))
      : 1;
    const campus = this.getActiveOrTargetCampus();
    if (campus) {
      campus.report_font_scale = clamped;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        report_font_scale: clamped,
      };
    }
    this.persist();
    return clamped;
  }

  public hasClassReportCardLayoutOverride(classId?: number | null): boolean {
    const cid = classId !== null && classId !== undefined && Number(classId) > 0 ? Number(classId) : null;
    if (!cid) return false;
    const campus = this.getActiveOrTargetCampus();
    const map = (
      campus && campus.class_report_layouts
        ? campus.class_report_layouts
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.class_report_layouts
        : undefined
    ) as Record<string, ReportCardLayoutConfig> | undefined;
    if (!map || typeof map !== 'object') return false;
    return Boolean(map[cid] || map[String(cid)]);
  }

  public getReportCardLayout(classId?: number | null): ReportCardLayoutConfig {
    const cid = classId !== null && classId !== undefined && Number(classId) > 0 ? Number(classId) : null;
    const campus = this.getActiveOrTargetCampus();
    const baseCfg =
      campus && campus.report_layout_config
        ? campus.report_layout_config
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.report_layout_config
        : undefined;
    if (cid) {
      const map = (
        campus && campus.class_report_layouts
          ? campus.class_report_layouts
          : !campus || this.isPrimaryCampus(campus.campus_id)
          ? this.state.system_info?.class_report_layouts
          : undefined
      ) as Record<string, ReportCardLayoutConfig> | undefined;
      const clsCfg = map?.[cid] || map?.[String(cid)];
      if (clsCfg && typeof clsCfg === 'object') {
        return normalizeReportCardLayout({
          ...normalizeReportCardLayout(baseCfg),
          ...clsCfg,
        });
      }
    }
    return normalizeReportCardLayout(baseCfg);
  }

  public updateReportCardLayout(
    partial: Partial<ReportCardLayoutConfig>,
    classId?: number | null
  ): ReportCardLayoutConfig {
    const cid = classId !== null && classId !== undefined && Number(classId) > 0 ? Number(classId) : null;
    const campus = this.getActiveOrTargetCampus();
    if (cid) {
      const merged = normalizeReportCardLayout({
        ...this.getReportCardLayout(cid),
        ...partial,
      });
      if (campus) {
        const prevCampusMap = { ...(campus.class_report_layouts || {}) } as Record<number, ReportCardLayoutConfig>;
        prevCampusMap[cid] = merged;
        campus.class_report_layouts = prevCampusMap;
      }
      if (!campus || this.isPrimaryCampus(campus.campus_id)) {
        const prevMap = { ...(this.state.system_info?.class_report_layouts || {}) } as Record<number, ReportCardLayoutConfig>;
        prevMap[cid] = merged;
        this.state.system_info = {
          ...this.state.system_info,
          class_report_layouts: prevMap,
        };
      }
      this.persist();
      return merged;
    }
    const merged = normalizeReportCardLayout({
      ...this.getReportCardLayout(),
      ...partial,
    });
    if (campus) {
      campus.report_layout_config = merged;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        report_layout_config: merged,
      };
    }
    this.persist();
    return merged;
  }

  public resetReportCardLayout(classId?: number | null): ReportCardLayoutConfig {
    const cid = classId !== null && classId !== undefined && Number(classId) > 0 ? Number(classId) : null;
    const campus = this.getActiveOrTargetCampus();
    if (cid) {
      if (campus?.class_report_layouts) {
        const copy = { ...(campus.class_report_layouts || {}) } as Record<string | number, ReportCardLayoutConfig>;
        delete copy[cid];
        delete copy[String(cid)];
        campus.class_report_layouts = copy as Record<number, ReportCardLayoutConfig>;
      }
      if (!campus || this.isPrimaryCampus(campus.campus_id)) {
        const prevMap = { ...(this.state.system_info?.class_report_layouts || {}) } as Record<string | number, ReportCardLayoutConfig>;
        delete prevMap[cid];
        delete prevMap[String(cid)];
        this.state.system_info = {
          ...this.state.system_info,
          class_report_layouts: prevMap as Record<number, ReportCardLayoutConfig>,
        };
      }
      this.persist();
      return this.getReportCardLayout(cid);
    }
    const defaults = { ...DEFAULT_REPORT_CARD_LAYOUT };
    if (campus) {
      campus.report_layout_config = defaults;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        report_layout_config: defaults,
      };
    }
    this.persist();
    return defaults;
  }

  public applyReportCardLayoutToAllClasses(sourceClassId?: number | null): void {
    const sourceLayout = this.getReportCardLayout(sourceClassId);
    const nextClassLayouts: Record<number, ReportCardLayoutConfig> = {};
    this.getClasses().forEach((c) => {
      nextClassLayouts[c.class_id] = { ...sourceLayout };
    });
    const campus = this.getActiveOrTargetCampus();
    if (campus) {
      campus.report_layout_config = { ...sourceLayout };
      campus.class_report_layouts = nextClassLayouts;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        report_layout_config: { ...sourceLayout },
        class_report_layouts: nextClassLayouts,
      };
    }
    this.persist();
  }

  public getGradingPolicies(): GradingPolicyRule[] {
    const campus = this.getActiveOrTargetCampus();
    const raw =
      campus && Array.isArray(campus.grading_policies)
        ? campus.grading_policies
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.grading_policies
        : undefined;
    if (!Array.isArray(raw)) return [];
    return raw.map((p) => ({
      ...p,
      class_ids: Array.isArray(p.class_ids) ? p.class_ids.map(Number).filter(Number.isFinite) : [],
      apply_scope: p.apply_scope === 'local' ? 'local' : 'global',
      is_active: p.is_active !== false,
      criteria: normalizeMarksCalculationCriteria(p.criteria),
    }));
  }

  public getGradingPolicyById(policyId: string): GradingPolicyRule | undefined {
    return this.getGradingPolicies().find((p) => p.policy_id === policyId);
  }

  public getActiveGlobalPolicyForClass(classId?: number | null): GradingPolicyRule | undefined {
    if (classId === null || classId === undefined || !Number.isFinite(Number(classId))) {
      return undefined;
    }
    const cid = Number(classId);
    const matching = this.getGradingPolicies().filter(
      (p) => p.is_active && p.apply_scope === 'global' && p.class_ids.includes(cid)
    );
    if (matching.length === 0) return undefined;
    matching.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
    return matching[0];
  }

  public saveGradingPolicy(
    input: Omit<GradingPolicyRule, 'policy_id' | 'updated_at'> & { policy_id?: string }
  ): GradingPolicyRule {
    const existingList = this.getGradingPolicies();
    const policyId =
      input.policy_id || `gp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanClassIds = Array.from(
      new Set((input.class_ids || []).map(Number).filter(Number.isFinite))
    );
    const saved: GradingPolicyRule = {
      ...input,
      policy_id: policyId,
      name: (input.name || 'ECZ Grading Policy').trim(),
      class_ids: cleanClassIds,
      apply_scope: input.apply_scope === 'local' ? 'local' : 'global',
      is_active: input.is_active !== false,
      criteria: normalizeMarksCalculationCriteria(input.criteria),
      updated_at: new Date().toISOString(),
    };

    const idx = existingList.findIndex((p) => p.policy_id === policyId);
    const nextList =
      idx !== -1
        ? existingList.map((p) => (p.policy_id === policyId ? saved : p))
        : [saved, ...existingList];

    const campus = this.getActiveOrTargetCampus();
    const baseOverrides =
      campus && campus.class_marks_calculation_criteria
        ? campus.class_marks_calculation_criteria
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.class_marks_calculation_criteria
        : {};
    const nextClassOverrides = { ...(baseOverrides || {}) };
    if (saved.is_active && saved.apply_scope === 'global') {
      saved.class_ids.forEach((cid) => {
        delete nextClassOverrides[cid];
      });
    }

    if (campus) {
      campus.grading_policies = nextList;
      campus.class_marks_calculation_criteria = nextClassOverrides;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        grading_policies: nextList,
        class_marks_calculation_criteria: nextClassOverrides,
      };
    }
    this.persist();
    return saved;
  }

  public deleteGradingPolicy(policyId: string): boolean {
    const existingList = this.getGradingPolicies();
    const nextList = existingList.filter((p) => p.policy_id !== policyId);
    if (nextList.length === existingList.length) return false;
    const campus = this.getActiveOrTargetCampus();
    if (campus) {
      campus.grading_policies = nextList;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        grading_policies: nextList,
      };
    }
    this.persist();
    return true;
  }

  public applyGradingPolicyGlobally(
    policyId: string,
    mode: 'class_range' | 'all_classes' = 'class_range'
  ): GradingPolicyRule | undefined {
    const policy = this.getGradingPolicyById(policyId);
    if (!policy) return undefined;

    if (mode === 'all_classes') {
      const normalized = normalizeMarksCalculationCriteria(policy.criteria);
      const allClassIds = this.getClasses().map((c) => c.class_id);
      const updated = this.saveGradingPolicy({
        ...policy,
        class_ids: allClassIds.length > 0 ? allClassIds : policy.class_ids,
        apply_scope: 'global',
        is_active: true,
      });
      const campus = this.getActiveOrTargetCampus();
      if (campus) {
        campus.marks_calculation_criteria = normalized;
        campus.class_marks_calculation_criteria = {};
      }
      if (!campus || this.isPrimaryCampus(campus.campus_id)) {
        this.state.system_info = {
          ...this.state.system_info,
          marks_calculation_criteria: normalized,
          class_marks_calculation_criteria: {},
        };
      }
      this.persist();
      return updated;
    }

    return this.saveGradingPolicy({
      ...policy,
      apply_scope: 'global',
      is_active: true,
    });
  }

  public getMarksCalculationCriteria(classId?: number | null): MarksCalculationCriteria {
    const campus = this.getActiveOrTargetCampus();
    const classOverrides =
      campus && campus.class_marks_calculation_criteria
        ? campus.class_marks_calculation_criteria
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.class_marks_calculation_criteria
        : undefined;
    if (classId !== null && classId !== undefined && Number.isFinite(Number(classId))) {
      const cid = Number(classId);
      const override = classOverrides?.[cid];
      if (override) {
        return normalizeMarksCalculationCriteria(override);
      }
      const globalPolicy = this.getActiveGlobalPolicyForClass(cid);
      if (globalPolicy) {
        return normalizeMarksCalculationCriteria(globalPolicy.criteria);
      }
    }
    const baseCriteria =
      campus && campus.marks_calculation_criteria
        ? campus.marks_calculation_criteria
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.marks_calculation_criteria
        : undefined;
    return normalizeMarksCalculationCriteria(baseCriteria);
  }

  public hasClassMarksCalculationCriteria(classId: number): boolean {
    if (!Number.isFinite(Number(classId))) return false;
    const campus = this.getActiveOrTargetCampus();
    const raw =
      campus && campus.class_marks_calculation_criteria
        ? campus.class_marks_calculation_criteria
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.class_marks_calculation_criteria
        : undefined;
    return Boolean(raw?.[Number(classId)]);
  }

  public getClassMarksCriteriaMap(): Record<number, MarksCalculationCriteria> {
    const campus = this.getActiveOrTargetCampus();
    const raw =
      (campus && campus.class_marks_calculation_criteria
        ? campus.class_marks_calculation_criteria
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.class_marks_calculation_criteria
        : {}) || {};
    const out: Record<number, MarksCalculationCriteria> = {};
    Object.entries(raw).forEach(([cidStr, val]) => {
      const cid = Number(cidStr);
      if (Number.isFinite(cid) && val) {
        out[cid] = normalizeMarksCalculationCriteria(val);
      }
    });
    return out;
  }

  public updateMarksCalculationCriteria(
    partial: Partial<MarksCalculationCriteria>,
    options?: {
      classId?: number | null;
      targetClassIds?: number[];
      applyToAll?: boolean;
    }
  ): MarksCalculationCriteria {
    const campus = this.getActiveOrTargetCampus();
    const existingOverrides: Record<number, MarksCalculationCriteria> = {
      ...(campus && campus.class_marks_calculation_criteria
        ? campus.class_marks_calculation_criteria
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.class_marks_calculation_criteria || {}
        : {}),
    };

    const writeClassOverrides = (nextOverrides: Record<number, MarksCalculationCriteria>) => {
      if (campus) {
        campus.class_marks_calculation_criteria = nextOverrides;
      }
      if (!campus || this.isPrimaryCampus(campus.campus_id)) {
        this.state.system_info = {
          ...this.state.system_info,
          class_marks_calculation_criteria: nextOverrides,
        };
      }
    };

    if (options?.applyToAll) {
      if (options.targetClassIds && options.targetClassIds.length > 0) {
        let lastMerged = this.getMarksCalculationCriteria(options.targetClassIds[0]);
        options.targetClassIds.forEach((cid) => {
          const numCid = Number(cid);
          if (!Number.isFinite(numCid)) return;
          const merged = normalizeMarksCalculationCriteria({
            ...this.getMarksCalculationCriteria(numCid),
            ...partial,
          });
          existingOverrides[numCid] = merged;
          lastMerged = merged;
        });
        writeClassOverrides(existingOverrides);
        this.persist();
        return lastMerged;
      }

      const merged = normalizeMarksCalculationCriteria({
        ...this.getMarksCalculationCriteria(),
        ...partial,
      });
      if (campus) {
        campus.marks_calculation_criteria = merged;
        campus.class_marks_calculation_criteria = {};
      }
      if (!campus || this.isPrimaryCampus(campus.campus_id)) {
        this.state.system_info = {
          ...this.state.system_info,
          marks_calculation_criteria: merged,
          class_marks_calculation_criteria: {},
        };
      }
      this.persist();
      return merged;
    }

    if (options?.targetClassIds && options.targetClassIds.length > 0) {
      let lastMerged = this.getMarksCalculationCriteria(options.targetClassIds[0]);
      options.targetClassIds.forEach((cid) => {
        const numCid = Number(cid);
        if (!Number.isFinite(numCid)) return;
        const merged = normalizeMarksCalculationCriteria({
          ...this.getMarksCalculationCriteria(numCid),
          ...partial,
        });
        existingOverrides[numCid] = merged;
        lastMerged = merged;
      });
      writeClassOverrides(existingOverrides);
      this.persist();
      return lastMerged;
    }

    if (options?.classId !== null && options?.classId !== undefined && Number.isFinite(Number(options.classId))) {
      const cid = Number(options.classId);
      const merged = normalizeMarksCalculationCriteria({
        ...this.getMarksCalculationCriteria(cid),
        ...partial,
      });
      existingOverrides[cid] = merged;
      writeClassOverrides(existingOverrides);
      this.persist();
      return merged;
    }

    const merged = normalizeMarksCalculationCriteria({
      ...this.getMarksCalculationCriteria(),
      ...partial,
    });
    if (campus) {
      campus.marks_calculation_criteria = merged;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        marks_calculation_criteria: merged,
      };
    }
    this.persist();
    return merged;
  }

  public resetMarksCalculationCriteria(options?: {
    classId?: number | null;
    targetClassIds?: number[];
    applyToAll?: boolean;
  }): MarksCalculationCriteria {
    const campus = this.getActiveOrTargetCampus();
    const baseOverrides =
      campus && campus.class_marks_calculation_criteria
        ? campus.class_marks_calculation_criteria
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.class_marks_calculation_criteria || {}
        : {};
    if (options?.classId !== null && options?.classId !== undefined && !options?.applyToAll) {
      const cid = Number(options.classId);
      const existingOverrides = { ...baseOverrides };
      delete existingOverrides[cid];
      if (campus) campus.class_marks_calculation_criteria = existingOverrides;
      if (!campus || this.isPrimaryCampus(campus.campus_id)) {
        this.state.system_info = {
          ...this.state.system_info,
          class_marks_calculation_criteria: existingOverrides,
        };
      }
      this.persist();
      return this.getMarksCalculationCriteria(cid);
    }

    if (options?.applyToAll && options?.targetClassIds && options.targetClassIds.length > 0) {
      const existingOverrides = { ...baseOverrides };
      options.targetClassIds.forEach((cid) => {
        delete existingOverrides[Number(cid)];
      });
      if (campus) campus.class_marks_calculation_criteria = existingOverrides;
      if (!campus || this.isPrimaryCampus(campus.campus_id)) {
        this.state.system_info = {
          ...this.state.system_info,
          class_marks_calculation_criteria: existingOverrides,
        };
      }
      this.persist();
      return this.getMarksCalculationCriteria(options.targetClassIds[0]);
    }

    const defaults = { ...DEFAULT_MARKS_CALCULATION_CRITERIA };
    if (campus) {
      campus.marks_calculation_criteria = defaults;
      campus.class_marks_calculation_criteria = {};
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        marks_calculation_criteria: defaults,
        class_marks_calculation_criteria: {},
      };
    }
    this.persist();
    return defaults;
  }

  public recalculateAllSubjectMarksFromCriteria(targetTerm?: string, classIds?: number[]): number {
    const effCampus = this.getEffectiveCampusFilter();
    const classFilter =
      classIds && classIds.length > 0 ? new Set(classIds.map((id) => Number(id))) : null;
    const studentMap = new Map(this.getStudents().map((st) => [st.student_id, st]));
    const targetTermKey = targetTerm ? this.normalizeTermKey(targetTerm) : null;
    let updatedCount = 0;
    const touchedPairs = new Set<string>();

    this.state.subject_scores = this.state.subject_scores.map((rec) => {
      if (targetTermKey && this.normalizeTermKey(rec.term) !== targetTermKey) return rec;
      if (rec.did_not_sit) return rec;

      const st = studentMap.get(rec.student_id);
      if (effCampus !== 'ALL' && !st) {
        return rec;
      }
      if (classFilter && (!st || st.class_id === null || !classFilter.has(Number(st.class_id)))) {
        return rec;
      }

      const criteria = this.getMarksCalculationCriteria(st?.class_id ?? null);
      const cols = this.getAssessmentColumns(rec.term);
      const isPrimary = resolveUse150Scale(this.isPrimaryStudent(rec.student_id), criteria);
      const computed = computeSubjectMarksFromCriteria(rec.assessment_scores, cols, criteria, {
        isPrimary,
        assessmentDns: rec.assessment_dns,
      });
      if (computed.finalScore === null) return rec;

      const gradeInfo = this.convertScoreToGrade(computed.finalScore);
      const updatedAssessments = {
        ...rec.assessment_scores,
        ...(computed.caPct !== null ? { ca_pct: computed.caPct } : {}),
        ...(isPrimary && computed.endOfTermPrimary150 !== null
          ? { end_of_term_150: computed.endOfTermPrimary150 }
          : {}),
      };
      updatedCount += 1;
      touchedPairs.add(`${rec.subject_name.toUpperCase()}|||${rec.term}`);

      const markIdx = this.state.marks.findIndex(
        (m) =>
          m.student_id === rec.student_id &&
          m.subject.toUpperCase() === rec.subject_name.toUpperCase() &&
          m.term === rec.term
      );
      if (markIdx !== -1) {
        this.state.marks[markIdx].score = computed.finalScore;
        this.state.marks[markIdx].grade = gradeInfo.grade;
      }

      return {
        ...rec,
        assessment_scores: updatedAssessments,
        final_score: computed.finalScore,
        grade: gradeInfo.grade,
        points: gradeInfo.points,
        standard: gradeInfo.standard,
      };
    });

    touchedPairs.forEach((pair) => {
      const [subUpper, term] = pair.split('|||');
      const peerScores = this.state.subject_scores.filter(
        (s) =>
          s.subject_name.toUpperCase() === subUpper &&
          s.term === term &&
          !s.did_not_sit &&
          (effCampus === 'ALL' || studentMap.has(s.student_id))
      );
      if (peerScores.length > 0) {
        const dynamicAvg = Math.round(
          peerScores.reduce((acc, p) => acc + p.final_score, 0) / peerScores.length
        );
        peerScores.forEach((p) => {
          p.class_average = dynamicAvg;
        });
      }
    });

    if (updatedCount > 0) {
      this.persist();
    }
    return updatedCount;
  }

  public getSystemInfo(): SystemInfo {
    const activeCampus = this.getActiveOrTargetCampus();
    const rootInfo = this.state.system_info || DEFAULT_SYSTEM_INFO;
    if (!activeCampus) {
      return {
        ...rootInfo,
        currency_symbol: rootInfo.currency_symbol || 'K',
        currency_code: rootInfo.currency_code || 'ZMW',
        report_font_scale: this.getReportFontScale(),
        report_layout_config: this.getReportCardLayout(),
        marks_calculation_criteria: this.getMarksCalculationCriteria(),
        class_marks_calculation_criteria: this.getClassMarksCriteriaMap(),
        grading_policies: this.getGradingPolicies(),
      };
    }

    const allowPrimaryFallback = this.isPrimaryCampus(activeCampus.campus_id);
    return {
      ...(allowPrimaryFallback ? rootInfo : {}),
      school_name: activeCampus.name || (allowPrimaryFallback ? rootInfo.school_name : 'School Portal'),
      motto: activeCampus.motto !== undefined ? activeCampus.motto : allowPrimaryFallback ? rootInfo.motto : '',
      address: activeCampus.address !== undefined ? activeCampus.address : allowPrimaryFallback ? rootInfo.address : '',
      phone: activeCampus.phone !== undefined ? activeCampus.phone : allowPrimaryFallback ? rootInfo.phone : '',
      email: activeCampus.email !== undefined ? activeCampus.email : allowPrimaryFallback ? rootInfo.email : '',
      website: activeCampus.website !== undefined ? activeCampus.website : allowPrimaryFallback ? rootInfo.website : '',
      center_no:
        activeCampus.center_no !== undefined ? activeCampus.center_no : allowPrimaryFallback ? rootInfo.center_no : '',
      principal_name:
        activeCampus.principal_name !== undefined
          ? activeCampus.principal_name
          : allowPrimaryFallback
          ? rootInfo.principal_name
          : '',
      principal_title:
        activeCampus.principal_title !== undefined
          ? activeCampus.principal_title
          : allowPrimaryFallback
          ? rootInfo.principal_title
          : 'Principal',
      exam_officer_name:
        activeCampus.exam_officer_name !== undefined
          ? activeCampus.exam_officer_name
          : allowPrimaryFallback
          ? rootInfo.exam_officer_name
          : '',
      logo_url: activeCampus.logo_url !== undefined ? activeCampus.logo_url : allowPrimaryFallback ? rootInfo.logo_url : '',
      logo_removed:
        activeCampus.logo_removed !== undefined
          ? Boolean(activeCampus.logo_removed)
          : allowPrimaryFallback
          ? Boolean(rootInfo.logo_removed)
          : false,
      academic_year: activeCampus.academic_year || rootInfo.academic_year || '2026',
      current_term: activeCampus.current_term || rootInfo.current_term || 'Term 1',
      next_term_begins:
        activeCampus.next_term_begins !== undefined
          ? activeCampus.next_term_begins
          : allowPrimaryFallback
          ? rootInfo.next_term_begins
          : '',
      currency_symbol: activeCampus.currency_symbol || (allowPrimaryFallback ? rootInfo.currency_symbol : '') || 'K',
      currency_code: activeCampus.currency_code || (allowPrimaryFallback ? rootInfo.currency_code : '') || 'ZMW',
      report_font_scale: activeCampus.report_font_scale ?? this.getReportFontScale(),
      report_layout_config: activeCampus.report_layout_config ?? this.getReportCardLayout(),
      class_report_layouts:
        activeCampus.class_report_layouts || (allowPrimaryFallback ? rootInfo.class_report_layouts : undefined),
      marks_calculation_criteria:
        activeCampus.marks_calculation_criteria ?? this.getMarksCalculationCriteria(),
      class_marks_calculation_criteria:
        activeCampus.class_marks_calculation_criteria ?? this.getClassMarksCriteriaMap(),
      grading_policies: activeCampus.grading_policies ?? this.getGradingPolicies(),
      facilities: {
        has_transport:
          activeCampus.has_transport_service !== undefined
            ? activeCampus.has_transport_service
            : allowPrimaryFallback
            ? rootInfo.facilities?.has_transport !== false
            : true,
        has_meals:
          activeCampus.has_meal_card_service !== undefined
            ? activeCampus.has_meal_card_service
            : allowPrimaryFallback
            ? rootInfo.facilities?.has_meals !== false
            : true,
        has_boarding:
          activeCampus.has_boarding_service !== undefined
            ? activeCampus.has_boarding_service
            : allowPrimaryFallback
            ? rootInfo.facilities?.has_boarding !== false
            : true,
      },
    };
  }

  public updateSystemInfo(info: Partial<SystemInfo>): SystemInfo {
    const activeCampus = this.getActiveOrTargetCampus();
    const prevTerm = activeCampus?.current_term || this.state.system_info?.current_term;
    const isSuperadminActor = !this.activeUserScope || hasCrossCampusAuthority(this.activeUserScope);
    const existingLogoUrl = activeCampus?.logo_url ?? this.state.system_info?.logo_url ?? '';
    const existingLogoRemoved = Boolean(activeCampus?.logo_removed ?? this.state.system_info?.logo_removed);

    const sanitizedInfo: Partial<SystemInfo> = { ...info };
    if (!isSuperadminActor) {
      delete sanitizedInfo.logo_removed;
      if (sanitizedInfo.logo_url !== undefined && !String(sanitizedInfo.logo_url).trim() && existingLogoUrl) {
        sanitizedInfo.logo_url = existingLogoUrl;
      }
      if (existingLogoRemoved && !sanitizedInfo.logo_url) {
        sanitizedInfo.logo_removed = true;
      }
    } else {
      if (sanitizedInfo.logo_removed === true) {
        sanitizedInfo.logo_url = '';
      } else if (
        sanitizedInfo.logo_url !== undefined &&
        String(sanitizedInfo.logo_url).trim() &&
        sanitizedInfo.logo_removed === undefined
      ) {
        sanitizedInfo.logo_removed = false;
      }
    }

    if (activeCampus) {
      if (sanitizedInfo.school_name !== undefined) activeCampus.name = sanitizedInfo.school_name;
      if (sanitizedInfo.motto !== undefined) activeCampus.motto = sanitizedInfo.motto;
      if (sanitizedInfo.address !== undefined) activeCampus.address = sanitizedInfo.address;
      if (sanitizedInfo.phone !== undefined) activeCampus.phone = sanitizedInfo.phone;
      if (sanitizedInfo.email !== undefined) activeCampus.email = sanitizedInfo.email;
      if (sanitizedInfo.website !== undefined) activeCampus.website = sanitizedInfo.website;
      if (sanitizedInfo.center_no !== undefined) activeCampus.center_no = sanitizedInfo.center_no;
      if (sanitizedInfo.principal_name !== undefined) activeCampus.principal_name = sanitizedInfo.principal_name;
      if (sanitizedInfo.principal_title !== undefined) activeCampus.principal_title = sanitizedInfo.principal_title;
      if (sanitizedInfo.exam_officer_name !== undefined) activeCampus.exam_officer_name = sanitizedInfo.exam_officer_name;
      if (sanitizedInfo.logo_url !== undefined) activeCampus.logo_url = sanitizedInfo.logo_url;
      if (sanitizedInfo.logo_removed !== undefined) activeCampus.logo_removed = sanitizedInfo.logo_removed;
      if (sanitizedInfo.academic_year !== undefined) activeCampus.academic_year = sanitizedInfo.academic_year;
      if (sanitizedInfo.current_term !== undefined) activeCampus.current_term = sanitizedInfo.current_term;
      if (sanitizedInfo.next_term_begins !== undefined) activeCampus.next_term_begins = sanitizedInfo.next_term_begins;
      if (sanitizedInfo.currency_symbol !== undefined) activeCampus.currency_symbol = sanitizedInfo.currency_symbol;
      if (sanitizedInfo.currency_code !== undefined) activeCampus.currency_code = sanitizedInfo.currency_code;
      if (sanitizedInfo.facilities) {
        if (sanitizedInfo.facilities.has_transport !== undefined) activeCampus.has_transport_service = sanitizedInfo.facilities.has_transport;
        if (sanitizedInfo.facilities.has_meals !== undefined) activeCampus.has_meal_card_service = sanitizedInfo.facilities.has_meals;
        if (sanitizedInfo.facilities.has_boarding !== undefined) activeCampus.has_boarding_service = sanitizedInfo.facilities.has_boarding;
      }
      if (sanitizedInfo.current_term && prevTerm && this.normalizeTermKey(sanitizedInfo.current_term) !== this.normalizeTermKey(prevTerm)) {
        const prevKey = this.normalizeTermKey(prevTerm);
        const colMap = { ...(activeCampus.term_assessment_columns || {}) };
        if (!colMap[prevKey] && Array.isArray(activeCampus.assessment_columns)) {
          colMap[prevKey] = [...activeCampus.assessment_columns];
          activeCampus.term_assessment_columns = colMap;
        }
      }
    }

    if (!activeCampus || this.isPrimaryCampus(activeCampus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        ...sanitizedInfo,
      };
      if (sanitizedInfo.current_term && prevTerm && this.normalizeTermKey(sanitizedInfo.current_term) !== this.normalizeTermKey(prevTerm)) {
        const prevKey = this.normalizeTermKey(prevTerm);
        const colMap = { ...(this.state.system_info.term_assessment_columns || {}) };
        if (!colMap[prevKey] && Array.isArray(this.state.assessment_columns)) {
          colMap[prevKey] = [...this.state.assessment_columns];
          this.state.system_info.term_assessment_columns = colMap;
        }
      }
    }

    // Keep active academic year in sync within the active tenant scope
    if (this.state.academic_years && this.state.academic_years.length > 0) {
      const targetCampusId = activeCampus?.campus_id;
      const activeIdx = this.state.academic_years.findIndex(
        (y) => y.is_active && (!targetCampusId || !y.campus_id || y.campus_id === targetCampusId)
      );
      if (activeIdx !== -1) {
        if (sanitizedInfo.current_term && sanitizedInfo.current_term.trim()) {
          this.state.academic_years[activeIdx].current_term = sanitizedInfo.current_term.trim();
        }
        if (sanitizedInfo.academic_year && sanitizedInfo.academic_year.trim()) {
          this.state.academic_years[activeIdx].year_name = sanitizedInfo.academic_year.trim();
        }
      }
    }

    this.syncSystemScheduleToCalendar({
      yearName: activeCampus?.academic_year || this.state.system_info.academic_year,
      currentTerm: activeCampus?.current_term || this.state.system_info.current_term,
      nextTermBegins: activeCampus?.next_term_begins || this.state.system_info.next_term_begins,
      skipPersist: true,
    });
    this.persist();
    return this.getSystemInfo();
  }

  public updateLogo(logoUrl: string): void {
    const isSuperadminActor = !this.activeUserScope || hasCrossCampusAuthority(this.activeUserScope);
    const activeCampus = this.getActiveOrTargetCampus();
    const cleanLogo = String(logoUrl || '').trim();
    if (!isSuperadminActor && !cleanLogo) {
      return;
    }
    if (activeCampus) {
      activeCampus.logo_url = logoUrl;
      if (cleanLogo) activeCampus.logo_removed = false;
    }
    if (!activeCampus || this.isPrimaryCampus(activeCampus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        logo_url: logoUrl,
        ...(cleanLogo ? { logo_removed: false } : {}),
      };
    }
    this.persist();
  }

  public removeLogoCrest(campusId?: string): { success: boolean; message: string } {
    if (this.activeUserScope && !hasCrossCampusAuthority(this.activeUserScope)) {
      return { success: false, message: 'Only Superadmin can remove the school logo crest.' };
    }
    const targetCampus = campusId
      ? this.state.campuses.find((c) => c.campus_id === campusId)
      : this.getActiveOrTargetCampus();
    if (targetCampus) {
      targetCampus.logo_url = '';
      targetCampus.logo_removed = true;
    }
    if (!targetCampus || this.isPrimaryCampus(targetCampus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        logo_url: '',
        logo_removed: true,
      };
    }
    this.persist();
    return { success: true, message: 'School logo crest removed by Superadmin.' };
  }

  public restoreLogoCrest(campusId?: string): { success: boolean; message: string } {
    if (this.activeUserScope && !hasCrossCampusAuthority(this.activeUserScope)) {
      return { success: false, message: 'Only Superadmin can restore a removed school logo crest.' };
    }
    const targetCampus = campusId
      ? this.state.campuses.find((c) => c.campus_id === campusId)
      : this.getActiveOrTargetCampus();
    if (targetCampus) {
      targetCampus.logo_removed = false;
    }
    if (!targetCampus || this.isPrimaryCampus(targetCampus.campus_id)) {
      this.state.system_info = {
        ...this.state.system_info,
        logo_removed: false,
      };
    }
    this.persist();
    return { success: true, message: 'Default institutional logo crest restored.' };
  }

  // --- TRANSPORT MANAGEMENT (FLEET, ROUTES & STUDENTS) ---

  public getVehicles(): TransportVehicle[] {
    return this.scopeCollection(this.state.vehicles || []);
  }

  public addVehicle(vehicle: Omit<TransportVehicle, 'vehicle_id'>): TransportVehicle {
    const newVeh: TransportVehicle = {
      ...vehicle,
      vehicle_id: `veh_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      campus_id: this.getWriteCampusId(vehicle.campus_id),
    };
    this.state.vehicles.push(newVeh);
    this.persist();
    return newVeh;
  }

  public updateVehicle(id: string, vehicle: Partial<TransportVehicle>): void {
    const idx = this.state.vehicles.findIndex((v) => v.vehicle_id === id);
    if (idx !== -1) {
      this.state.vehicles[idx] = { ...this.state.vehicles[idx], ...vehicle };
      this.persist();
    }
  }

  public deleteVehicle(id: string): void {
    this.state.vehicles = this.state.vehicles.filter((v) => v.vehicle_id !== id);
    // Unassign route from this vehicle
    this.state.routes.forEach((r) => {
      if (r.assigned_vehicle_id === id) {
        delete r.assigned_vehicle_id;
      }
    });
    this.persist();
  }

  public getRoutes(): TransportRoute[] {
    return this.scopeCollection(this.state.routes || []);
  }

  public addRoute(route: Omit<TransportRoute, 'route_id'>): TransportRoute {
    const newRoute: TransportRoute = {
      ...route,
      route_id: `route_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      campus_id: this.getWriteCampusId(route.campus_id),
    };
    this.state.routes.push(newRoute);
    this.persist();
    return newRoute;
  }

  public updateRoute(id: string, route: Partial<TransportRoute>): void {
    const idx = this.state.routes.findIndex((r) => r.route_id === id);
    if (idx !== -1) {
      this.state.routes[idx] = { ...this.state.routes[idx], ...route };
      this.persist();
    }
  }

  public deleteRoute(id: string): void {
    this.state.routes = this.state.routes.filter((r) => r.route_id !== id);
    this.state.transport_assignments = this.state.transport_assignments.filter((a) => a.route_id !== id);
    this.persist();
  }

  public getTransportAssignments(): (StudentTransportAssignment & {
    student_name?: string;
    admission_no?: string;
    class_name?: string;
    route_name?: string;
    vehicle_plate?: string;
  })[] {
    const students = this.getStudents();
    const visibleStudentIds = new Set(students.map((s) => Number(s.student_id)));
    const routes = this.getRoutes();
    const vehicles = this.getVehicles();
    const campusFilter = this.getEffectiveCampusFilter();
    const scopedAssignments = this.state.transport_assignments.filter((a) => {
      if (campusFilter === 'ALL') return true;
      if (a.campus_id) return a.campus_id === campusFilter;
      return visibleStudentIds.has(Number(a.student_id));
    });

    return scopedAssignments.map((assignment) => {
      const student = students.find((s) => s.student_id === assignment.student_id);
      const route = routes.find((r) => r.route_id === assignment.route_id);
      const matchingStop = route?.stops.find((s) => s.name.toLowerCase() === assignment.stop_name.toLowerCase()) || route?.stops[0];
      const vehicle = route?.assigned_vehicle_id
        ? vehicles.find((v) => v.vehicle_id === route.assigned_vehicle_id)
        : undefined;

      return {
        ...assignment,
        pickup_point: assignment.pickup_point || matchingStop?.name || assignment.stop_name,
        pickup_time: assignment.pickup_time || matchingStop?.pickup_time || '07:00 AM',
        dropoff_time: assignment.dropoff_time || matchingStop?.dropoff_time || '16:00 PM',
        student_name: student ? `${student.first_name} ${student.last_name}` : 'Unknown Student',
        admission_no: student?.admission_no || '',
        class_name: student?.class_name || '',
        route_name: route?.route_name || 'Unassigned Route',
        vehicle_plate: vehicle?.plate_number,
      };
    });
  }

  public assignStudentTransport(assignment: Omit<StudentTransportAssignment, 'assignment_id'>): StudentTransportAssignment {
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(assignment.student_id));
    const route = this.state.routes.find((r) => r.route_id === assignment.route_id);
    const existingIdx = this.state.transport_assignments.findIndex(
      (a) => a.student_id === assignment.student_id
    );

    const newAssignment: StudentTransportAssignment = {
      ...assignment,
      campus_id: this.getWriteCampusId(assignment.campus_id || stu?.campus_id || route?.campus_id),
      assignment_id: existingIdx !== -1
        ? this.state.transport_assignments[existingIdx].assignment_id
        : `trans_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    };

    if (existingIdx !== -1) {
      this.state.transport_assignments[existingIdx] = newAssignment;
    } else {
      this.state.transport_assignments.push(newAssignment);
    }

    this.persist();
    return newAssignment;
  }

  public updateStudentTransport(id: string, assignment: Partial<StudentTransportAssignment>): void {
    const idx = this.state.transport_assignments.findIndex((a) => a.assignment_id === id);
    if (idx !== -1) {
      this.state.transport_assignments[idx] = { ...this.state.transport_assignments[idx], ...assignment };
      this.persist();
    }
  }

  public removeStudentTransport(id: string): void {
    this.state.transport_assignments = this.state.transport_assignments.filter((a) => a.assignment_id !== id);
    this.persist();
  }

  public getStudentTransport(studentId: number): StudentTransportAssignment | undefined {
    return this.getTransportAssignments().find((a) => a.student_id === studentId);
  }

  // --- MUTATIONS ---

  private generateUniqueUsername(rawBase: string, excludeUserId?: number): string {
    const cleanBase = rawBase.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'user';
    const existing = new Set(
      this.state.users
        .filter((u) => u.id !== excludeUserId)
        .map((u) => u.username.toLowerCase())
    );
    if (!existing.has(cleanBase)) return cleanBase;
    let suffix = 2;
    while (existing.has(`${cleanBase}${suffix}`)) {
      suffix++;
    }
    return `${cleanBase}${suffix}`;
  }

  public getSchoolInitials(schoolName?: string): string {
    const rawName = (schoolName || this.getSchoolInfo().school_name || this.state.system_info?.school_name || 'RYN').trim();
    const words = rawName
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 0 && !['OF', 'THE', 'AND', 'FOR', 'IN', 'AT'].includes(w.toUpperCase()));
    if (words.length >= 2) {
      return words.map((w) => w[0].toUpperCase()).join('').slice(0, 6);
    }
    if (words.length === 1) {
      return words[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'SCH';
    }
    return 'SCH';
  }

  public generateAdmissionNumber(year?: string, offset: number = 0, campusId?: string): string {
    const resolvedCampusId =
      campusId && campusId.toUpperCase() !== 'ALL'
        ? campusId
        : this.getEffectiveCampusFilter() !== 'ALL'
        ? this.getEffectiveCampusFilter()
        : this.getWriteCampusId();
    const schoolInfo = this.getSchoolInfo(resolvedCampusId);
    const initials = this.getSchoolInitials(schoolInfo.school_name);
    const scopedYears = (this.state.academic_years || []).filter((ay) => {
      if (!resolvedCampusId || resolvedCampusId === 'all') return true;
      if (!ay.campus_id) return this.isPrimaryCampus(resolvedCampusId);
      return ay.campus_id === resolvedCampusId;
    });
    const activeAy = scopedYears.find((ay) => ay.is_active || ay.status === 'active');
    const yearSource = String(year || schoolInfo.academic_year || activeAy?.year_name || new Date().getFullYear());
    const yearMatches = yearSource.match(/\d{4}/g);
    const targetYear = yearMatches && yearMatches.length > 0 ? yearMatches[yearMatches.length - 1] : String(new Date().getFullYear());

    const scopedStudents = (this.state.students || []).filter((s) => {
      if (!resolvedCampusId || resolvedCampusId === 'all') return true;
      if (!s.campus_id) return this.isPrimaryCampus(resolvedCampusId);
      return s.campus_id === resolvedCampusId;
    });

    const prefix = `${initials}-${targetYear}-`;
    let maxSeq = 0;
    scopedStudents.forEach((s) => {
      const adm = String(s.admission_no || '').trim().toUpperCase();
      if (adm.startsWith(prefix)) {
        const tailMatch = adm.slice(prefix.length).match(/(\d+)$/);
        if (tailMatch) {
          const n = parseInt(tailMatch[1], 10);
          if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
        }
      } else {
        const genericTail = adm.match(new RegExp(`-${targetYear}-(\\d+)$`));
        if (genericTail) {
          const n = parseInt(genericTail[1], 10);
          if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
        }
      }
    });

    const nextSeq = Math.max(scopedStudents.length + 1, maxSeq + 1) + offset;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  public extractGuardianPhone(student?: Partial<Student> | null): string {
    if (!student) return '';
    if (student.parent_phone && String(student.parent_phone).trim()) {
      return String(student.parent_phone).trim();
    }
    const sources = [student.parent_name, student.address].filter(Boolean).join(' ');
    const telMatch = sources.match(/(?:\+?\d[\d\s-]{6,15}\d)/);
    return telMatch ? telMatch[0].replace(/\s+/g, ' ').trim() : '';
  }

  public addStudent(studentData: {
    first_name: string;
    last_name: string;
    email?: string;
    username?: string;
    password?: string;
    gender: 'Male' | 'Female' | 'Other';
    dob: string;
    class_id: number;
    parent_id?: number | null;
    parent_name?: string;
    parent_phone?: string;
    blood_group?: string;
    address?: string;
    admission_no?: string;
    passport_photo_url?: string;
  }) {
    // 1. Create User with guaranteed unique username
    const nextUserId = Math.max(0, ...this.state.users.map((u) => u.id)) + 1;
    const rawUsername = (studentData.username && studentData.username.trim()) || studentData.first_name;
    const autoUsername = this.generateUniqueUsername(rawUsername);
    const initialPassword =
      studentData.password && studentData.password.trim().length >= 6
        ? studentData.password.trim()
        : 'password123';
    const userEmail = studentData.email || `${autoUsername}@student.edu`;

    const targetClass = this.state.classes.find((c) => c.class_id === studentData.class_id);
    const resolvedCampusId = this.getWriteCampusId(targetClass?.campus_id);
    const schoolInfo = this.getSchoolInfo(resolvedCampusId);

    const newUser: User = {
      id: nextUserId,
      username: autoUsername,
      password_hash: initialPassword, // initial default password, changeable anytime
      role: 'student',
      email: userEmail,
      campus_id: resolvedCampusId,
    };
    this.state.users.push(newUser);

    // 2. Create Student
    const nextStudentId = Math.max(0, ...this.state.students.map((s) => s.student_id)) + 1;
    const admission_no =
      (studentData.admission_no && studentData.admission_no.trim()) ||
      this.generateAdmissionNumber(undefined, 0, resolvedCampusId);
    const newStudent: Student = {
      student_id: nextStudentId,
      user_id: nextUserId,
      first_name: studentData.first_name,
      last_name: studentData.last_name,
      gender: studentData.gender,
      dob: studentData.dob,
      class_id: studentData.class_id,
      parent_id: studentData.parent_id || null,
      parent_name: studentData.parent_name,
      parent_phone: studentData.parent_phone?.trim() || undefined,
      email: userEmail,
      admission_no,
      campus_id: resolvedCampusId,
      blood_group: studentData.blood_group || 'O+',
      address: studentData.address || schoolInfo.address || 'Lusaka, Zambia',
      ...(studentData.passport_photo_url ? { passport_photo_url: studentData.passport_photo_url } : {}),
    };
    this.state.students.push(newStudent);

    // 3. Create default fee record for enrolled student in active term
    const nextFeeId = Math.max(0, ...this.state.fees.map((f) => f.fee_id)) + 1;
    const activeTermLabel = schoolInfo.current_term || this.getCurrentTerm();
    this.state.fees.push({
      fee_id: nextFeeId,
      student_id: nextStudentId,
      campus_id: resolvedCampusId,
      title: `${activeTermLabel} Tuition Fee`,
      total_amount: 2500,
      paid_amount: 0,
      due_date: '2026-11-30',
      status: 'unpaid',
      term: activeTermLabel,
      academic_year: schoolInfo.academic_year || '2026',
    });

    this.persist();
    return {
      ...newStudent,
      created_username: newUser.username,
      created_email: newUser.email,
      initial_password: initialPassword,
    };
  }

  public updateStudent(student_id: number, updates: Partial<Student>) {
    const idx = this.state.students.findIndex((s) => s.student_id === student_id);
    if (idx !== -1) {
      const effCampus = this.getEffectiveCampusFilter();
      const targetStudent = this.state.students[idx];
      const studentCampus =
        targetStudent.campus_id ||
        this.state.classes.find((c) => Number(c.class_id) === Number(targetStudent.class_id))?.campus_id;
      if (effCampus !== 'ALL') {
        const allowed = studentCampus ? studentCampus === effCampus : this.shouldAllowUnassignedRecords();
        if (!allowed) return null;
      }
      this.state.students[idx] = { ...targetStudent, ...updates };
      const student = this.state.students[idx];
      // Sync user email if changed without altering login username
      if (student.user_id && updates.email) {
        const u = this.state.users.find((user) => user.id === student.user_id);
        if (u) {
          u.email = updates.email;
        }
      }
      this.persist();
      return this.state.students[idx];
    }
    return null;
  }

  public getFormerStudents(): Student[] {
    return this.getStudents().filter(
      (s) => s.status === 'graduated' || s.status === 'transferred' || s.status === 'withdrawn' || s.status === 'retained'
    );
  }

  public updateStudentStatus(
    studentId: number,
    status: 'active' | 'graduated' | 'transferred' | 'withdrawn' | 'retained',
    targetClassId?: number | null
  ): Student | null {
    const updates: Partial<Student> = { status };
    if (targetClassId !== undefined) {
      updates.class_id = targetClassId;
    }
    return this.updateStudent(studentId, updates);
  }

  // --- STUDENT ADMISSIONS PIPELINE ---
  public getStudentAdmissions(statusFilter: AdmissionStatus | 'all' = 'all'): StudentAdmission[] {
    const raw = Array.isArray(this.state.student_admissions) ? this.state.student_admissions : [];
    const hydratedAll = raw.map((adm) => {
      const cls = this.state.classes.find((c) => Number(c.class_id) === Number(adm.applying_class_id));
      const classLabel = cls ? `${cls.class_name} (${cls.section})` : adm.applying_class_name || `Class #${adm.applying_class_id}`;
      return {
        ...adm,
        campus_id: adm.campus_id || cls?.campus_id,
        applying_class_name: classLabel,
        entrance_exam_status: adm.entrance_exam_status || 'pending',
        entrance_exam_band: adm.entrance_exam_band || resolveApplicantGradeBand(cls?.class_name || classLabel, cls?.section_division),
      };
    });
    const hydrated = this.scopeCollection(hydratedAll);
    if (statusFilter === 'all') return hydrated;
    return hydrated.filter((a) => a.status === statusFilter);
  }

  public addStudentAdmission(data: {
    first_name: string;
    last_name: string;
    gender: 'Male' | 'Female' | 'Other';
    dob: string;
    applying_class_id: number;
    guardian_name: string;
    guardian_phone: string;
    guardian_email?: string;
    previous_school?: string;
    address?: string;
    blood_group?: string;
    medical_notes?: string;
    campus_id?: string;
  }): StudentAdmission {
    if (!Array.isArray(this.state.student_admissions)) {
      this.state.student_admissions = [];
    }
    const year = new Date().getFullYear();
    const seq = this.state.student_admissions.length + 1;
    const cls = this.state.classes.find((c) => Number(c.class_id) === Number(data.applying_class_id));
    const band = resolveApplicantGradeBand(cls?.class_name, cls?.section_division);
    const created: StudentAdmission = {
      admission_id: `adm_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      application_no: `APP-${year}-${String(seq).padStart(4, '0')}`,
      first_name: data.first_name.trim(),
      last_name: data.last_name.trim(),
      gender: data.gender,
      dob: data.dob || '2012-01-01',
      applying_class_id: Number(data.applying_class_id),
      applying_class_name: cls ? `${cls.class_name} (${cls.section})` : undefined,
      campus_id: this.getWriteCampusId(data.campus_id || cls?.campus_id),
      guardian_name: data.guardian_name.trim(),
      guardian_phone: data.guardian_phone.trim(),
      guardian_email: data.guardian_email?.trim() || undefined,
      previous_school: data.previous_school?.trim() || undefined,
      address: data.address?.trim() || undefined,
      blood_group: data.blood_group || 'O+',
      medical_notes: data.medical_notes?.trim() || undefined,
      application_date: new Date().toISOString().slice(0, 10),
      status: 'pending',
      entrance_exam_status: 'pending',
      entrance_exam_band: band,
    };
    this.state.student_admissions.unshift(created);
    this.persist();
    return created;
  }

  public getApplicantEntranceExamPaper(admissionId: string): PublicEntranceExamPaper | null {
    if (!Array.isArray(this.state.student_admissions)) return null;
    const adm = this.state.student_admissions.find((a) => a.admission_id === admissionId);
    if (!adm) return null;
    const cls = this.state.classes.find((c) => Number(c.class_id) === Number(adm.applying_class_id));
    const full = getFullEntranceExamPaper({
      applyingClassName: cls?.class_name || adm.applying_class_name,
      sectionDivision: cls?.section_division,
    });
    return stripEntranceExamPaper(full);
  }

  public submitApplicantEntranceExam(
    admissionId: string,
    answers: Array<{ question_id: string; answer: string }> | Record<string, string>
  ): { success: boolean; message: string; admission?: StudentAdmission; result?: EntranceExamGradeResult } {
    if (!Array.isArray(this.state.student_admissions)) {
      return { success: false, message: 'Admissions registry unavailable.' };
    }
    const idx = this.state.student_admissions.findIndex((a) => a.admission_id === admissionId);
    if (idx === -1) {
      return { success: false, message: 'Application record not found.' };
    }
    const existing = this.state.student_admissions[idx];
    const cls = this.state.classes.find((c) => Number(c.class_id) === Number(existing.applying_class_id));
    const full = getFullEntranceExamPaper({
      applyingClassName: cls?.class_name || existing.applying_class_name,
      sectionDivision: cls?.section_division,
    });
    const validation = validateCompulsoryExamAnswers(full, answers);
    if (!validation.valid) {
      return {
        success: false,
        message: validation.message || 'Both Reading and Calculation sections are compulsory.',
      };
    }
    const graded = gradeEntranceExamSubmission(full, answers);
    const nowIso = new Date().toISOString();
    const updated: StudentAdmission = {
      ...existing,
      entrance_exam_status: 'completed',
      entrance_exam_band: graded.band,
      entrance_exam_band_label: graded.band_label,
      entrance_exam_score: graded.total_score,
      entrance_exam_total: graded.total_possible,
      entrance_exam_percentage: graded.overall_percentage,
      entrance_exam_reading_score: graded.reading_score,
      entrance_exam_reading_total: graded.reading_total,
      entrance_exam_reading_percentage: graded.reading_percentage,
      entrance_exam_calculation_score: graded.calculation_score,
      entrance_exam_calculation_total: graded.calculation_total,
      entrance_exam_calculation_percentage: graded.calculation_percentage,
      entrance_exam_passed: graded.passed,
      entrance_exam_recommendation: graded.recommended_placement,
      entrance_exam_completed_at: nowIso,
      entrance_exam_answers: graded.graded_answers,
    };
    this.state.student_admissions[idx] = updated;
    this.persist();
    return {
      success: true,
      admission: updated,
      result: graded,
      message: `Entrance exam recorded: ${graded.overall_percentage}% (Reading ${graded.reading_percentage}%, Calculation ${graded.calculation_percentage}%).`,
    };
  }

  public updateStudentAdmissionStatus(
    admissionId: string,
    status: AdmissionStatus,
    reviewNotes?: string,
    reviewedBy?: string
  ): StudentAdmission | null {
    if (!Array.isArray(this.state.student_admissions)) return null;
    const idx = this.state.student_admissions.findIndex((a) => a.admission_id === admissionId);
    if (idx === -1) return null;
    const updated: StudentAdmission = {
      ...this.state.student_admissions[idx],
      status,
      ...(reviewNotes !== undefined ? { review_notes: reviewNotes } : {}),
      reviewed_by: reviewedBy || this.state.student_admissions[idx].reviewed_by,
      reviewed_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    this.state.student_admissions[idx] = updated;
    this.persist();
    return updated;
  }

  public enrolStudentFromAdmission(
    admissionId: string,
    reviewedBy?: string,
    allowPendingExamOverride = false
  ): { admission: StudentAdmission; student: any } | { blockedReason: string } | null {
    if (!Array.isArray(this.state.student_admissions)) return null;
    const idx = this.state.student_admissions.findIndex((a) => a.admission_id === admissionId);
    if (idx === -1) return null;
    const adm = this.state.student_admissions[idx];
    if (adm.status === 'enrolled' && adm.enrolled_student_id) {
      const existingStu = this.state.students.find((s) => Number(s.student_id) === Number(adm.enrolled_student_id));
      return existingStu ? { admission: adm, student: existingStu } : null;
    }
    if (adm.entrance_exam_status !== 'completed' && !allowPendingExamOverride) {
      return {
        blockedReason: 'Applicant must complete the compulsory grade-level Reading & Calculation entrance exam before enrolment.',
      };
    }
    const createdStudent = this.addStudent({
      first_name: adm.first_name,
      last_name: adm.last_name,
      email: adm.guardian_email,
      gender: adm.gender,
      dob: adm.dob,
      class_id: adm.applying_class_id,
      parent_name: adm.guardian_name,
      blood_group: adm.blood_group || 'O+',
      address: adm.address || '',
    });
    const updatedAdm: StudentAdmission = {
      ...adm,
      status: 'enrolled',
      reviewed_by: reviewedBy || adm.reviewed_by || 'Admissions Office',
      reviewed_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
      enrolled_student_id: createdStudent.student_id,
      enrolled_admission_no: createdStudent.admission_no,
    };
    this.state.student_admissions[idx] = updatedAdm;
    this.persist();
    return { admission: updatedAdm, student: createdStudent };
  }

  public deleteStudentAdmission(admissionId: string): boolean {
    if (!Array.isArray(this.state.student_admissions)) return false;
    const prev = this.state.student_admissions.length;
    this.state.student_admissions = this.state.student_admissions.filter((a) => a.admission_id !== admissionId);
    if (this.state.student_admissions.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  public updateStudentPassportPhoto(
    studentId: number,
    photoUrl: string | undefined,
    suppressPush = false
  ): Student | null {
    const idx = this.state.students.findIndex((s) => Number(s.student_id) === Number(studentId));
    if (idx === -1) return null;
    const next = { ...this.state.students[idx] };
    if (photoUrl) {
      next.passport_photo_url = photoUrl;
    } else {
      delete next.passport_photo_url;
    }
    this.state.students[idx] = next;
    const prevSuppress = this.suppressAutoSync;
    if (suppressPush) this.suppressAutoSync = true;
    try {
      this.persist();
    } finally {
      this.suppressAutoSync = prevSuppress;
    }
    return next;
  }

  public applyCreatedParentFromServer(studentId: number, parentUser: User, fullName: string): void {
    const cleanUser: User = {
      ...parentUser,
      password_hash: '',
      role: 'parent',
      privileges: {
        ...(parentUser.privileges || {}),
        full_name: fullName,
      },
    };
    const existingIdx = this.state.users.findIndex((u) => Number(u.id) === Number(cleanUser.id));
    if (existingIdx !== -1) {
      this.state.users[existingIdx] = { ...this.state.users[existingIdx], ...cleanUser };
    } else {
      this.state.users.push(cleanUser);
    }
    const stuIdx = this.state.students.findIndex((s) => Number(s.student_id) === Number(studentId));
    if (stuIdx !== -1) {
      this.state.students[stuIdx] = {
        ...this.state.students[stuIdx],
        parent_id: Number(cleanUser.id),
        parent_name: fullName,
      };
    }
    // Persist locally without triggering staff push when acting as student
    this.suppressAutoSync = true;
    try {
      this.persist();
    } finally {
      this.suppressAutoSync = false;
    }
  }

  public createParentForStudentLocal(params: {
    student_id: number;
    full_name: string;
    username: string;
    email?: string;
    password: string;
  }): { success: boolean; message: string; user?: User } {
    const cleanName = params.full_name.trim();
    const cleanUsername = params.username.trim();
    const cleanPassword = params.password.trim();
    const cleanEmail = (params.email || '').trim() || `${cleanUsername.toLowerCase().replace(/[^a-z0-9._-]/g, '')}@parent.ryn.edu`;

    if (cleanName.length < 2) {
      return { success: false, message: 'Please enter the parent or guardian full name.' };
    }
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(cleanUsername)) {
      return { success: false, message: 'Username must be 3-40 characters (letters, numbers, dot, underscore, or hyphen).' };
    }
    if (cleanPassword.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters.' };
    }
    if (this.state.users.some((u) => u.username.toLowerCase() === cleanUsername.toLowerCase())) {
      return { success: false, message: 'That username is already taken. Please choose another.' };
    }
    if (this.state.users.some((u) => u.email && u.email.toLowerCase() === cleanEmail.toLowerCase())) {
      return { success: false, message: 'That email address is already registered to another user.' };
    }

    const stuIdx = this.state.students.findIndex((s) => Number(s.student_id) === Number(params.student_id));
    if (stuIdx === -1) {
      return { success: false, message: 'Student profile not found.' };
    }

    const nextUserId = Math.max(0, ...this.state.users.map((u) => Number(u.id) || 0)) + 1;
    const newParentUser: User = {
      id: nextUserId,
      username: cleanUsername,
      password_hash: cleanPassword,
      role: 'parent',
      email: cleanEmail,
      privileges: {
        ...PARENT_DEFAULT_PRIVILEGES,
        password_changed: true,
        first_login_acknowledged: true,
        full_name: cleanName,
        created_by_student_id: params.student_id,
      },
    };
    this.state.users.push(newParentUser);
    this.state.students[stuIdx] = {
      ...this.state.students[stuIdx],
      parent_id: nextUserId,
      parent_name: cleanName,
    };
    this.persist();
    return {
      success: true,
      message: `Parent account "${cleanUsername}" created and linked.`,
      user: newParentUser,
    };
  }

  public updateUser(userId: number, updates: { username?: string; email?: string; role?: UserRole; password_hash?: string }): User | null {
    const idx = this.state.users.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    const effCampus = this.getEffectiveCampusFilter();
    const targetUser = this.state.users[idx];
    if (effCampus !== 'ALL') {
      if (hasCrossCampusAuthority(targetUser)) return null;
      const allowed = targetUser.campus_id ? targetUser.campus_id === effCampus : this.shouldAllowUnassignedRecords();
      if (!allowed) return null;
    }
    this.state.users[idx] = {
      ...targetUser,
      ...updates,
      updated_at: new Date().toISOString().split('T')[0],
    };
    const updatedUser = this.state.users[idx];
    // Sync email and name with student or teacher if linked
    const student = this.state.students.find((s) => s.user_id === userId);
    if (student) {
      if (updates.email) student.email = updates.email;
    }
    const teacher = this.state.teachers.find((t) => t.user_id === userId);
    if (teacher) {
      if (updates.email) teacher.email = updates.email;
    }
    this.persist();
    return updatedUser;
  }

  public deleteUser(userId: number): { success: boolean; message: string } {
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) return { success: false, message: 'User record not found.' };
    const effCampus = this.getEffectiveCampusFilter();
    if (effCampus !== 'ALL') {
      if (hasCrossCampusAuthority(user)) {
        return { success: false, message: 'Access denied: cannot delete a global Super Administrator account.' };
      }
      const allowed = user.campus_id ? user.campus_id === effCampus : this.shouldAllowUnassignedRecords();
      if (!allowed) {
        return { success: false, message: 'Access denied: user belongs to another school.' };
      }
    }
    if (user.role === 'superadmin' && this.state.users.filter((u) => u.role === 'superadmin').length <= 1) {
      return { success: false, message: 'Cannot delete the sole Super Administrator account.' };
    }
    if (user.role === 'admin') {
      const sameCampusAdmins = this.state.users.filter(
        (u) =>
          u.role === 'admin' &&
          (!user.campus_id || !u.campus_id || u.campus_id === user.campus_id)
      );
      if (sameCampusAdmins.length <= 1) {
        return { success: false, message: 'Cannot delete the sole Administrator account for this school.' };
      }
    }
    const linkedStudent = this.state.students.find((s) => s.user_id === userId);
    if (linkedStudent) {
      this.deleteStudent(linkedStudent.student_id);
      return { success: true, message: `User "${user.username}" deleted successfully.` };
    }
    const linkedTeacher = this.state.teachers.find((t) => t.user_id === userId);
    if (linkedTeacher) {
      this.deleteTeacher(linkedTeacher.teacher_id);
      return { success: true, message: `User "${user.username}" deleted successfully.` };
    }
    if (user.role === 'parent') {
      this.state.students.forEach((s) => {
        if (s.parent_id === userId) {
          s.parent_id = null;
        }
      });
    }
    this.state.users = this.state.users.filter((u) => u.id !== userId);
    this.persist();
    return { success: true, message: `User "${user.username}" deleted successfully.` };
  }

  public updateTeacher(teacher_id: number, updates: Partial<Teacher>): Teacher | null {
    const idx = this.state.teachers.findIndex((t) => t.teacher_id === teacher_id);
    if (idx === -1) return null;
    const effCampus = this.getEffectiveCampusFilter();
    const existing = this.state.teachers[idx];
    if (effCampus !== 'ALL') {
      const allowed = existing.campus_id ? existing.campus_id === effCampus : this.shouldAllowUnassignedRecords();
      if (!allowed) return null;
    }
    this.state.teachers[idx] = { ...existing, ...updates };
    const teacher = this.state.teachers[idx];
    if (teacher.user_id && updates.email) {
      const u = this.state.users.find((user) => user.id === teacher.user_id);
      if (u) {
        u.email = updates.email;
      }
    }
    if (updates.first_name || updates.last_name) {
      const fullName = `${teacher.first_name} ${teacher.last_name}`;
      this.state.subject_assignments.forEach((sa) => {
        if (sa.teacher_id === teacher_id) {
          sa.teacher_name = fullName;
        }
      });
    }
    if (Array.isArray(this.state.hr_employees)) {
      const hrIdx = this.state.hr_employees.findIndex((e) => Number(e.teacher_id) === Number(teacher_id));
      if (hrIdx !== -1) {
        this.state.hr_employees[hrIdx] = {
          ...this.state.hr_employees[hrIdx],
          ...(updates.first_name !== undefined ? { first_name: updates.first_name } : {}),
          ...(updates.last_name !== undefined ? { last_name: updates.last_name } : {}),
          ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
          ...(updates.email !== undefined ? { email: updates.email } : {}),
          ...(updates.subject !== undefined ? { primary_subject: updates.subject } : {}),
          ...(updates.qualification !== undefined ? { qualification: updates.qualification } : {}),
          ...(updates.section_division !== undefined ? { section_division: updates.section_division } : {}),
          updated_at: new Date().toISOString(),
        };
      }
    }
    this.persist();
    return this.state.teachers[idx];
  }

  public deleteTeacher(teacher_id: number): { success: boolean; message: string } {
    const teacher = this.state.teachers.find((t) => t.teacher_id === teacher_id);
    if (teacher) {
      const effCampus = this.getEffectiveCampusFilter();
      if (effCampus !== 'ALL') {
        const allowed = teacher.campus_id ? teacher.campus_id === effCampus : this.shouldAllowUnassignedRecords();
        if (!allowed) {
          return { success: false, message: 'Access denied: teacher belongs to another school.' };
        }
      }
      if (Array.isArray(this.state.hr_employees)) {
        const hrIdx = this.state.hr_employees.findIndex((e) => Number(e.teacher_id) === Number(teacher_id));
        if (hrIdx !== -1) {
          this.state.hr_employees[hrIdx] = {
            ...this.state.hr_employees[hrIdx],
            employment_status: 'former',
            exit_date: this.state.hr_employees[hrIdx].exit_date || new Date().toISOString().split('T')[0],
            exit_reason: this.state.hr_employees[hrIdx].exit_reason || 'Contract Ended',
            clearance_status: this.state.hr_employees[hrIdx].clearance_status || 'Pending Handover',
            former_teacher_snapshot: { ...teacher },
            teacher_id: undefined,
            user_id: undefined,
            updated_at: new Date().toISOString(),
          };
        }
      }
      this.state.users = this.state.users.filter((u) => u.id !== teacher.user_id);
      this.state.teachers = this.state.teachers.filter((t) => t.teacher_id !== teacher_id);
      this.state.subject_assignments.forEach((sa) => {
        if (sa.teacher_id === teacher_id) {
          sa.teacher_name = 'Unassigned Faculty';
        }
      });
      this.persist();
      return { success: true, message: `Teacher ${teacher.first_name} ${teacher.last_name} deleted.` };
    }
    return { success: false, message: 'Teacher record not found.' };
  }

  public bulkImportStudents(studentsList: Array<{
    first_name: string;
    last_name: string;
    admission_no?: string;
    gender?: 'Male' | 'Female' | 'Other';
    dob?: string;
    class_id?: number | null;
    parent_id?: number | null;
    parent_name?: string;
    parent_phone?: string;
    email?: string;
    address?: string;
  }>): { success: boolean; count: number; imported: Student[]; errors: string[] } {
    const imported: Student[] = [];
    const errors: string[] = [];
    const visibleClasses = this.getClasses();

    studentsList.forEach((item, idx) => {
      if (!item.first_name || !item.first_name.trim()) {
        errors.push(`Row ${idx + 1}: Missing student first name.`);
        return;
      }
      const fn = item.first_name.trim();
      const ln = (item.last_name && item.last_name.trim()) || 'Student';
      const cleanUserBase = fn.toLowerCase().replace(/[^a-z0-9]/g, '');
      let autoUsername = cleanUserBase || 'student';
      let counter = 1;
      while (this.state.users.some((u) => u.username.toLowerCase() === autoUsername.toLowerCase())) {
        autoUsername = `${cleanUserBase}${counter}`;
        counter++;
      }

      const targetClassIdResolved =
        item.class_id !== undefined ? item.class_id : (visibleClasses[0]?.class_id || this.state.classes[0]?.class_id || 1);
      const targetClassObj = this.state.classes.find((c) => Number(c.class_id) === Number(targetClassIdResolved));
      const resolvedCampusId = this.getWriteCampusId(targetClassObj?.campus_id);
      const schoolInfo = this.getSchoolInfo(resolvedCampusId);

      const nextUserId = Math.max(0, ...this.state.users.map((u) => u.id)) + 1;
      const newUser: User = {
        id: nextUserId,
        username: autoUsername,
        password_hash: 'password123',
        role: 'student',
        email: item.email || `${cleanUserBase}.${ln.toLowerCase().replace(/[^a-z0-9]/g, '')}@student.edu`,
        campus_id: resolvedCampusId,
      };
      this.state.users.push(newUser);

      const nextStudentId = Math.max(0, ...this.state.students.map((s) => s.student_id)) + 1;
      const requestedAdm = item.admission_no?.trim() || '';

      if (requestedAdm) {
        const duplicate = this.state.students.find((s) => {
          if ((s.admission_no || '').toLowerCase() !== requestedAdm.toLowerCase()) return false;
          if (!s.campus_id) return this.isPrimaryCampus(resolvedCampusId);
          return s.campus_id === resolvedCampusId;
        });
        if (duplicate) {
          if (duplicate.class_id === targetClassIdResolved) {
            duplicate.first_name = fn;
            duplicate.last_name = ln;
            if (item.gender) duplicate.gender = item.gender;
            if (item.dob) duplicate.dob = item.dob;
            if (item.parent_name) duplicate.parent_name = item.parent_name.trim();
            if (item.parent_phone) duplicate.parent_phone = item.parent_phone.trim();
            if (item.address) duplicate.address = item.address.trim();
            const linkedUser = this.state.users.find((u) => u.id === duplicate.user_id);
            if (linkedUser && item.email) linkedUser.email = item.email.trim();
            this.state.users.pop(); // remove unused pre-created user above
            imported.push(duplicate);
            return;
          }
          this.state.users.pop();
          errors.push(
            `Row ${idx + 1}: Admission No "${requestedAdm}" already belongs to ${duplicate.first_name} ${duplicate.last_name} in another class.`
          );
          return;
        }
      }

      const adm = requestedAdm || this.generateAdmissionNumber(undefined, 0, resolvedCampusId);
      const newStudent: Student = {
        student_id: nextStudentId,
        user_id: nextUserId,
        first_name: fn,
        last_name: ln,
        gender: item.gender || (idx % 2 === 0 ? 'Male' : 'Female'),
        dob: item.dob || '2010-05-15',
        class_id: targetClassIdResolved,
        class_name: targetClassObj?.class_name,
        section: targetClassObj?.section,
        parent_id: item.parent_id || null,
        parent_name: item.parent_name?.trim() || undefined,
        parent_phone: item.parent_phone?.trim() || undefined,
        email: newUser.email,
        admission_no: adm,
        campus_id: resolvedCampusId,
        blood_group: 'O+',
        address: item.address || schoolInfo.address || 'Campus Address',
      };
      this.state.students.push(newStudent);

      const nextFeeId = Math.max(0, ...this.state.fees.map((f) => f.fee_id)) + 1;
      const activeTermLabel = schoolInfo.current_term || this.getCurrentTerm();
      this.state.fees.push({
        fee_id: nextFeeId,
        student_id: nextStudentId,
        campus_id: resolvedCampusId,
        title: `${activeTermLabel} Academic Tuition & Boarding`,
        total_amount: 2200,
        paid_amount: 0,
        due_date: '2026-11-30',
        status: 'unpaid',
        term: activeTermLabel,
        academic_year: schoolInfo.academic_year || '2026',
      });

      imported.push(newStudent);
    });

    if (imported.length > 0) {
      this.persist();
    }

    return {
      success: imported.length > 0,
      count: imported.length,
      imported,
      errors,
    };
  }

  // --- ACADEMIC PATHWAYS & SUBJECT COMBINATION BATCHES ---

  public getAcademicPathways(): AcademicPathway[] {
    if (!this.state.academic_pathways || this.state.academic_pathways.length === 0) {
      this.state.academic_pathways = [...DEFAULT_ACADEMIC_PATHWAYS];
    }
    const combos = this.getSubjectCombinations();
    return this.state.academic_pathways.map((pw) => {
      const linkedIds = combos
        .filter((c) => c.pathway_id === pw.pathway_id || pw.combination_ids?.includes(c.combination_id))
        .map((c) => c.combination_id);
      return {
        ...pw,
        combination_ids: Array.from(new Set([...(pw.combination_ids || []), ...linkedIds])),
      };
    });
  }

  public getCombinationsForPathway(pathwayId: string): SubjectCombinationBatch[] {
    const pw = this.getAcademicPathways().find((p) => p.pathway_id === pathwayId);
    const idSet = new Set(pw?.combination_ids || []);
    return this.getSubjectCombinations().filter(
      (c) => c.pathway_id === pathwayId || idSet.has(c.combination_id)
    );
  }

  public createAcademicPathway(
    data: Omit<AcademicPathway, 'pathway_id' | 'created_at' | 'combination_ids'> & { combination_ids?: string[] }
  ): AcademicPathway {
    if (!this.state.academic_pathways) {
      this.state.academic_pathways = [...DEFAULT_ACADEMIC_PATHWAYS];
    }
    const nextId = `path_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const newPathway: AcademicPathway = {
      ...data,
      pathway_id: nextId,
      combination_ids: data.combination_ids || [],
      created_at: new Date().toISOString().split('T')[0],
    };
    this.state.academic_pathways.push(newPathway);
    if (newPathway.combination_ids.length > 0 && this.state.subject_combinations) {
      this.state.subject_combinations.forEach((c) => {
        if (newPathway.combination_ids.includes(c.combination_id)) {
          c.pathway_id = nextId;
        }
      });
    }
    this.persist();
    return newPathway;
  }

  public updateAcademicPathway(pathwayId: string, updates: Partial<AcademicPathway>): AcademicPathway | null {
    if (!this.state.academic_pathways) {
      this.state.academic_pathways = [...DEFAULT_ACADEMIC_PATHWAYS];
    }
    const idx = this.state.academic_pathways.findIndex((p) => p.pathway_id === pathwayId);
    if (idx === -1) return null;
    this.state.academic_pathways[idx] = {
      ...this.state.academic_pathways[idx],
      ...updates,
    };
    if (Array.isArray(updates.combination_ids) && this.state.subject_combinations) {
      const idSet = new Set(updates.combination_ids);
      this.state.subject_combinations.forEach((c) => {
        if (idSet.has(c.combination_id)) {
          c.pathway_id = pathwayId;
        } else if (c.pathway_id === pathwayId && !idSet.has(c.combination_id)) {
          delete c.pathway_id;
        }
      });
    }
    this.persist();
    return this.state.academic_pathways[idx];
  }

  public deleteAcademicPathway(pathwayId: string): boolean {
    if (!this.state.academic_pathways) return false;
    const prevLen = this.state.academic_pathways.length;
    this.state.academic_pathways = this.state.academic_pathways.filter((p) => p.pathway_id !== pathwayId);
    if (this.state.subject_combinations) {
      this.state.subject_combinations.forEach((c) => {
        if (c.pathway_id === pathwayId) delete c.pathway_id;
      });
    }
    if (this.state.academic_pathways.length !== prevLen) {
      this.persist();
      return true;
    }
    return false;
  }

  public linkCombinationToPathway(combinationId: string, pathwayId: string | null): void {
    if (!this.state.academic_pathways) {
      this.state.academic_pathways = [...DEFAULT_ACADEMIC_PATHWAYS];
    }
    if (!this.state.subject_combinations) {
      this.state.subject_combinations = [...DEFAULT_SUBJECT_COMBINATIONS];
    }
    this.state.academic_pathways.forEach((p) => {
      p.combination_ids = (p.combination_ids || []).filter((id) => id !== combinationId);
      if (pathwayId && p.pathway_id === pathwayId) {
        p.combination_ids.push(combinationId);
      }
    });
    const combo = this.state.subject_combinations.find((c) => c.combination_id === combinationId);
    if (combo) {
      if (pathwayId) {
        combo.pathway_id = pathwayId;
      } else {
        delete combo.pathway_id;
      }
    }
    this.persist();
  }

  public getSubjectCombinations(): SubjectCombinationBatch[] {
    return [...(this.state.subject_combinations || DEFAULT_SUBJECT_COMBINATIONS)];
  }

  public createSubjectCombination(data: Omit<SubjectCombinationBatch, 'combination_id' | 'created_at'>): SubjectCombinationBatch {
    if (!this.state.subject_combinations) {
      this.state.subject_combinations = [...DEFAULT_SUBJECT_COMBINATIONS];
    }
    const nextId = `comb_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const newCombination: SubjectCombinationBatch = {
      ...data,
      combination_id: nextId,
      created_at: new Date().toISOString().split('T')[0],
      academic_year: data.academic_year || this.state.system_info?.academic_year || '2026',
    };
    this.state.subject_combinations.push(newCombination);
    if (newCombination.pathway_id) {
      if (!this.state.academic_pathways) this.state.academic_pathways = [...DEFAULT_ACADEMIC_PATHWAYS];
      const pw = this.state.academic_pathways.find((p) => p.pathway_id === newCombination.pathway_id);
      if (pw) {
        pw.combination_ids = Array.from(new Set([...(pw.combination_ids || []), nextId]));
      }
    }
    this.persist();
    return newCombination;
  }

  public updateSubjectCombination(combinationId: string, updates: Partial<SubjectCombinationBatch>): SubjectCombinationBatch | null {
    if (!this.state.subject_combinations) {
      this.state.subject_combinations = [...DEFAULT_SUBJECT_COMBINATIONS];
    }
    const idx = this.state.subject_combinations.findIndex((c) => c.combination_id === combinationId);
    if (idx === -1) return null;
    this.state.subject_combinations[idx] = {
      ...this.state.subject_combinations[idx],
      ...updates,
    };
    if (updates.pathway_id !== undefined && this.state.academic_pathways) {
      this.state.academic_pathways.forEach((p) => {
        p.combination_ids = (p.combination_ids || []).filter((id) => id !== combinationId);
        if (updates.pathway_id && p.pathway_id === updates.pathway_id) {
          p.combination_ids.push(combinationId);
        }
      });
    }
    this.persist();
    return this.state.subject_combinations[idx];
  }

  public deleteSubjectCombination(combinationId: string): boolean {
    if (!this.state.subject_combinations) return false;
    this.state.subject_combinations = this.state.subject_combinations.filter((c) => c.combination_id !== combinationId);
    if (this.state.academic_pathways) {
      this.state.academic_pathways.forEach((p) => {
        p.combination_ids = (p.combination_ids || []).filter((id) => id !== combinationId);
      });
    }
    this.persist();
    return true;
  }

  public applyCombinationToClass(combinationId: string, classId: number): { success: boolean; message: string; count: number } {
    const combination = this.getSubjectCombinations().find((c) => c.combination_id === combinationId);
    const targetClass = this.getClassById(classId);
    if (!combination || !targetClass) {
      return { success: false, message: 'Combination or target class not found.', count: 0 };
    }

    const compulsorySet = new Set((combination.compulsory_subjects || []).map((s) => s.trim().toUpperCase()));
    const allComboSubjects = [...new Set([...(combination.compulsory_subjects || []), ...(combination.elective_options || [])])];
    let addedCount = 0;

    allComboSubjects.forEach((subName) => {
      const subUpper = subName.trim().toUpperCase();
      const isElectiveSubject = !compulsorySet.has(subUpper);
      const existingAssignment = this.state.subject_assignments.find(
        (sa) => sa.class_id === classId && sa.subject_name.toUpperCase() === subUpper
      );
      if (existingAssignment) {
        existingAssignment.is_elective = isElectiveSubject;
      } else {
        const scopedTeachers = this.state.teachers.filter(
          (t) => !targetClass.campus_id || !t.campus_id || t.campus_id === targetClass.campus_id
        );
        const teacher = scopedTeachers.find(
          (t) => t.subject && t.subject.toUpperCase().includes(subUpper.split(' ')[0])
        ) || scopedTeachers[0];

        const nextId = Math.max(0, ...this.state.subject_assignments.map((sa) => sa.assignment_id)) + 1;
        this.state.subject_assignments.push({
          assignment_id: nextId,
          teacher_id: teacher?.teacher_id || 1,
          class_id: classId,
          subject_name: subUpper,
          academic_year: combination.academic_year || this.getSystemInfo().academic_year || '2026',
          is_elective: isElectiveSubject,
          teacher_name: teacher ? `${teacher.first_name} ${teacher.last_name}` : 'Staff Faculty',
          class_name: targetClass.class_name,
          section: targetClass.section,
          campus_id: this.getWriteCampusId(targetClass.campus_id),
        });
        addedCount++;
      }
    });

    if (!combination.target_class_ids) combination.target_class_ids = [];
    if (!combination.target_class_ids.includes(classId)) {
      combination.target_class_ids.push(classId);
    }

    this.persist();
    return {
      success: true,
      count: addedCount,
      message: `Successfully applied "${combination.name}" to ${targetClass.class_name} (${targetClass.section}). ${addedCount > 0 ? `${addedCount} new subjects allocated to class curriculum.` : 'All combination subjects were already active in that class.'}`,
    };
  }

  public deleteStudent(student_id: number) {
    const student = this.state.students.find((s) => s.student_id === student_id);
    if (student) {
      const effCampus = this.getEffectiveCampusFilter();
      const studentCampus =
        student.campus_id ||
        this.state.classes.find((c) => Number(c.class_id) === Number(student.class_id))?.campus_id;
      if (effCampus !== 'ALL') {
        const allowed = studentCampus ? studentCampus === effCampus : this.shouldAllowUnassignedRecords();
        if (!allowed) return;
      }
      this.state.users = this.state.users.filter((u) => u.id !== student.user_id);
      this.state.students = this.state.students.filter((s) => s.student_id !== student_id);
      this.state.attendance = this.state.attendance.filter((a) => a.student_id !== student_id);
      this.state.marks = this.state.marks.filter((m) => m.student_id !== student_id);
      this.state.fees = this.state.fees.filter((f) => f.student_id !== student_id);
      this.state.exam_marks = (this.state.exam_marks || []).filter((em) => em.student_id !== student_id);
      this.state.subject_scores = (this.state.subject_scores || []).filter((ss) => ss.student_id !== student_id);
      this.state.student_electives = (this.state.student_electives || []).filter((se) => se.student_id !== student_id);
      this.state.homework_submissions = (this.state.homework_submissions || []).filter((hs) => hs.student_id !== student_id);
      this.state.online_exam_submissions = (this.state.online_exam_submissions || []).filter((os) => os.student_id !== student_id);
      this.state.meal_cards = (this.state.meal_cards || []).filter((mc) => mc.student_id !== student_id);
      this.state.meal_logs = (this.state.meal_logs || []).filter((ml) => ml.student_id !== student_id);
      this.state.weekly_meal_marking = (this.state.weekly_meal_marking || []).filter((wm) => wm.student_id !== student_id);
      this.state.hostel_allocations = (this.state.hostel_allocations || []).filter((ha) => ha.student_id !== student_id);
      (this.state.hostel_rooms || []).forEach((room) => {
        (room.beds || []).forEach((bed) => {
          if (bed.student_id === student_id) {
            bed.status = 'vacant';
            delete bed.student_id;
            delete bed.student_name;
            delete bed.admission_no;
            delete bed.class_name;
          }
        });
      });
      this.state.transport_assignments = (this.state.transport_assignments || []).filter((ta) => ta.student_id !== student_id);
      this.state.exeat_permits = (this.state.exeat_permits || []).filter((ep) => ep.student_id !== student_id);
      this.state.student_topic_progress = (this.state.student_topic_progress || []).filter((tp) => tp.student_id !== student_id);
      this.state.jolly_phonics_plans = (this.state.jolly_phonics_plans || []).filter((jp) => jp.student_id !== student_id);
      this.state.live_lesson_attendance = (this.state.live_lesson_attendance || []).filter((la) => la.student_id !== student_id);
      if (this.state.student_remarks) {
        const prefix = `remarks_${student_id}_`;
        Object.keys(this.state.student_remarks).forEach((k) => {
          if (k.startsWith(prefix)) {
            delete this.state.student_remarks![k];
          }
        });
      }
      this.persist();
    }
  }

  public addTeacher(teacherData: {
    first_name: string;
    last_name: string;
    email: string;
    username: string;
    phone: string;
    subject: string;
    qualification?: string;
    section_division?: SectionDivision | 'ALL';
    campus_id?: string;
  }) {
    const nextUserId = Math.max(0, ...this.state.users.map((u) => u.id)) + 1;
    const rawUsername = (teacherData.username && teacherData.username.trim()) || teacherData.first_name;
    const autoUsername = this.generateUniqueUsername(rawUsername);
    const resolvedCampusId = this.getWriteCampusId(teacherData.campus_id);
    const newUser: User = {
      id: nextUserId,
      username: autoUsername,
      password_hash: 'password123',
      role: 'teacher',
      email: teacherData.email || `${autoUsername}@ryn.edu`,
      campus_id: resolvedCampusId,
    };
    this.state.users.push(newUser);

    const nextTeacherId = Math.max(0, ...this.state.teachers.map((t) => t.teacher_id)) + 1;
    const newTeacher: Teacher = {
      teacher_id: nextTeacherId,
      user_id: nextUserId,
      first_name: teacherData.first_name,
      last_name: teacherData.last_name,
      phone: teacherData.phone,
      subject: teacherData.subject,
      qualification: teacherData.qualification || 'M.Sc. Education',
      hire_date: new Date().toISOString().split('T')[0],
      email: teacherData.email,
      campus_id: resolvedCampusId,
      ...(teacherData.section_division ? { section_division: teacherData.section_division } : {}),
    };
    this.state.teachers.push(newTeacher);
    this.ensureHrSeeded(false);
    this.persist();
    return newTeacher;
  }

  public addClass(classData: {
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
    description?: string;
    status?: 'active' | 'archived' | 'upcoming';
    campus_id?: string;
  }): SchoolClass {
    const nextClassId = Math.max(0, ...this.state.classes.map((c) => c.class_id)) + 1;
    let teacherName = classData.class_teacher_name;
    if (!teacherName && classData.class_teacher_id) {
      const t = this.state.teachers.find((tch) => tch.teacher_id === classData.class_teacher_id);
      if (t) teacherName = `${t.first_name} ${t.last_name}`;
    }
    const newClass: SchoolClass = {
      class_id: nextClassId,
      class_name: classData.class_name,
      section: classData.section,
      room_number: classData.room_number || `Room ${100 + nextClassId}`,
      capacity: classData.capacity || 35,
      batch_name: classData.batch_name || 'Batch 2025-2026',
      academic_year: classData.academic_year || '2025-2026',
      shift: classData.shift || 'Morning',
      section_division: classData.section_division,
      class_teacher_id: classData.class_teacher_id,
      class_teacher_name: teacherName,
      campus_id: this.getWriteCampusId(classData.campus_id),
      description: classData.description,
      status: classData.status || 'active',
    };
    this.state.classes.push(newClass);

    // Also link to batch if batch exists
    if (newClass.batch_name) {
      const batch = this.state.batches.find((b) => b.batch_name === newClass.batch_name);
      if (batch) {
        if (!batch.class_ids) batch.class_ids = [];
        if (!batch.class_ids.includes(nextClassId)) {
          batch.class_ids.push(nextClassId);
        }
      }
    }

    this.persist();
    return newClass;
  }

  public updateClass(classId: number, updates: Partial<SchoolClass>): SchoolClass | null {
    const idx = this.state.classes.findIndex((c) => c.class_id === classId);
    if (idx === -1) return null;
    const effCampus = this.getEffectiveCampusFilter();
    const existingClass = this.state.classes[idx];
    if (effCampus !== 'ALL') {
      const allowed = existingClass.campus_id ? existingClass.campus_id === effCampus : this.shouldAllowUnassignedRecords();
      if (!allowed) return null;
    }

    let teacherName = updates.class_teacher_name;
    if (updates.class_teacher_id && !teacherName) {
      const t = this.state.teachers.find((tch) => tch.teacher_id === updates.class_teacher_id);
      if (t) teacherName = `${t.first_name} ${t.last_name}`;
    }

    this.state.classes[idx] = {
      ...existingClass,
      ...updates,
      ...(teacherName ? { class_teacher_name: teacherName } : {}),
    };

    if (updates.batch_name) {
      this.state.batches.forEach((b) => {
        if (b.class_ids?.includes(classId) && b.batch_name !== updates.batch_name) {
          b.class_ids = b.class_ids.filter((id) => id !== classId);
        }
      });
      const newBatch = this.state.batches.find((b) => b.batch_name === updates.batch_name);
      if (newBatch) {
        if (!newBatch.class_ids) newBatch.class_ids = [];
        if (!newBatch.class_ids.includes(classId)) {
          newBatch.class_ids.push(classId);
        }
      }
    }

    this.persist();
    return this.state.classes[idx];
  }

  public getDeletedClasses(): DeletedClassArchiveRecord[] {
    return this.scopeCollection(Array.isArray(this.state.deleted_classes) ? this.state.deleted_classes : []);
  }

  public deleteClass(classId: number): { success: boolean; message: string; archive?: DeletedClassArchiveRecord } {
    const targetClass = this.state.classes.find((c) => Number(c.class_id) === Number(classId));
    const effCampus = this.getEffectiveCampusFilter();
    if (targetClass && effCampus !== 'ALL') {
      const allowed = targetClass.campus_id ? targetClass.campus_id === effCampus : this.shouldAllowUnassignedRecords();
      if (!allowed) {
        return { success: false, message: 'Access denied: class belongs to another school.' };
      }
    }
    const enrolledStudents = this.state.students.filter((s) => Number(s.class_id) === Number(classId));
    const formerSubjectAssignments = this.state.subject_assignments
      .filter((sa) => Number(sa.class_id) === Number(classId))
      .map((sa) => ({ ...sa }));
    const formerBatchNames = this.state.batches
      .filter((b) => Array.isArray(b.class_ids) && b.class_ids.includes(classId))
      .map((b) => b.batch_name);

    let archiveRecord: DeletedClassArchiveRecord | undefined;
    if (targetClass) {
      archiveRecord = {
        archive_id: `delcls_${classId}_${Date.now()}`,
        class_id: targetClass.class_id,
        class_name: targetClass.class_name,
        section: targetClass.section || 'A',
        room_number: targetClass.room_number,
        capacity: targetClass.capacity || 35,
        batch_name: targetClass.batch_name,
        academic_year: targetClass.academic_year,
        shift: targetClass.shift,
        section_division: targetClass.section_division || this.inferClassDivisionRaw(targetClass),
        class_teacher_id: targetClass.class_teacher_id,
        class_teacher_name: targetClass.class_teacher_name,
        campus_id: targetClass.campus_id,
        curriculum_system: targetClass.curriculum_system,
        status: targetClass.status || 'active',
        description: targetClass.description,
        deleted_at: new Date().toISOString(),
        former_student_ids: enrolledStudents.map((s) => s.student_id),
        former_students_preview: enrolledStudents.map((s) => ({
          student_id: s.student_id,
          first_name: s.first_name,
          last_name: s.last_name,
          admission_no: s.admission_no,
        })),
        former_subject_assignments: formerSubjectAssignments,
        former_batch_names: formerBatchNames,
      };
      const existingArchives = Array.isArray(this.state.deleted_classes) ? this.state.deleted_classes : [];
      this.state.deleted_classes = [archiveRecord, ...existingArchives].slice(0, 100);
    }

    if (enrolledStudents.length > 0) {
      this.state.students.forEach((s) => {
        if (Number(s.class_id) === Number(classId)) {
          if (targetClass) {
            s.last_class_id = targetClass.class_id;
            s.last_class_name = targetClass.class_name;
            s.last_section = targetClass.section;
          }
          s.class_id = null;
        }
      });
    }

    this.state.classes = this.state.classes.filter((c) => Number(c.class_id) !== Number(classId));
    this.state.batches.forEach((b) => {
      if (b.class_ids) {
        b.class_ids = b.class_ids.filter((id) => Number(id) !== Number(classId));
      }
    });
    this.state.subject_assignments = this.state.subject_assignments.filter((sa) => Number(sa.class_id) !== Number(classId));

    this.persist();
    return {
      success: true,
      archive: archiveRecord,
      message: `${targetClass ? `${targetClass.class_name} (${targetClass.section})` : `Class #${classId}`} deleted and archived for recovery. ${enrolledStudents.length > 0 ? `${enrolledStudents.length} pupils moved to unassigned pool.` : ''}`,
    };
  }

  public permanentlyDeleteArchivedClass(archiveId: string): boolean {
    const prev = Array.isArray(this.state.deleted_classes) ? this.state.deleted_classes : [];
    const next = prev.filter((a) => a.archive_id !== archiveId);
    if (next.length === prev.length) return false;
    this.state.deleted_classes = next;
    this.persist();
    return true;
  }

  public recreateRecoveredClass(input: {
    class_id?: number | null;
    class_name: string;
    section: string;
    room_number?: string;
    capacity?: number;
    batch_name?: string;
    academic_year?: string;
    shift?: 'Morning' | 'Afternoon' | 'Full Day';
    section_division?: SectionDivision | string;
    class_teacher_id?: number;
    class_teacher_name?: string;
    campus_id?: string;
    description?: string;
    studentIds?: number[];
    archive_id?: string;
    restoreSubjects?: boolean;
  }): { success: boolean; message: string; restoredClass?: SchoolClass; reassignedCount: number } {
    const cleanName = String(input.class_name || '').trim();
    const cleanSection = String(input.section || 'A').trim() || 'A';
    if (!cleanName) {
      return { success: false, message: 'Class name is required to restore or recreate a class.', reassignedCount: 0 };
    }

    const archiveEntry = input.archive_id
      ? (this.state.deleted_classes || []).find((a) => a.archive_id === input.archive_id)
      : undefined;

    const preferredId =
      input.class_id && Number.isFinite(Number(input.class_id)) && Number(input.class_id) > 0
        ? Number(input.class_id)
        : archiveEntry?.class_id;

    const idTaken =
      preferredId !== undefined &&
      this.state.classes.some((c) => Number(c.class_id) === Number(preferredId));

    const targetClassId =
      preferredId !== undefined && !idTaken
        ? preferredId
        : Math.max(0, ...this.state.classes.map((c) => Number(c.class_id) || 0)) + 1;

    let teacherName = input.class_teacher_name || archiveEntry?.class_teacher_name;
    const teacherId = input.class_teacher_id ?? archiveEntry?.class_teacher_id;
    if (!teacherName && teacherId) {
      const t = this.state.teachers.find((tch) => Number(tch.teacher_id) === Number(teacherId));
      if (t) teacherName = `${t.first_name} ${t.last_name}`;
    }

    const restoredClass: SchoolClass = {
      class_id: targetClassId,
      class_name: cleanName,
      section: cleanSection,
      room_number: input.room_number || archiveEntry?.room_number || `Room ${100 + targetClassId}`,
      capacity: Number(input.capacity || archiveEntry?.capacity || 35),
      batch_name: input.batch_name || archiveEntry?.batch_name || 'Batch 2025-2026',
      academic_year: input.academic_year || archiveEntry?.academic_year || '2025-2026',
      shift: input.shift || archiveEntry?.shift || 'Morning',
      section_division:
        input.section_division ||
        archiveEntry?.section_division ||
        this.inferClassDivisionRaw({ class_id: targetClassId, class_name: cleanName, section: cleanSection, capacity: 35 }),
      class_teacher_id: teacherId,
      class_teacher_name: teacherName,
      campus_id: input.campus_id || archiveEntry?.campus_id || this.state.campuses?.[0]?.campus_id,
      curriculum_system: archiveEntry?.curriculum_system,
      status: 'active',
      description: input.description || archiveEntry?.description,
    };

    this.state.classes.push(restoredClass);

    // Reconnect batches
    const batchNames = new Set<string>([
      ...(restoredClass.batch_name ? [restoredClass.batch_name] : []),
      ...(archiveEntry?.former_batch_names || []),
    ]);
    this.state.batches.forEach((b) => {
      if (batchNames.has(b.batch_name)) {
        if (!Array.isArray(b.class_ids)) b.class_ids = [];
        if (!b.class_ids.includes(targetClassId)) {
          b.class_ids.push(targetClassId);
        }
      }
    });

    // Reassign selected pupils (or archive former pupils if studentIds omitted)
    const targetStudentIdSet = new Set<number>(
      Array.isArray(input.studentIds)
        ? input.studentIds.map(Number).filter(Number.isFinite)
        : archiveEntry?.former_student_ids || []
    );
    let reassignedCount = 0;
    this.state.students.forEach((s) => {
      if (targetStudentIdSet.has(Number(s.student_id))) {
        s.class_id = targetClassId;
        s.last_class_id = targetClassId;
        s.last_class_name = cleanName;
        s.last_section = cleanSection;
        reassignedCount += 1;
      }
    });

    // Restore archived subject assignments if requested (default true)
    if (input.restoreSubjects !== false && archiveEntry?.former_subject_assignments?.length) {
      let nextAssignId = Math.max(0, ...this.state.subject_assignments.map((sa) => Number(sa.assignment_id) || 0)) + 1;
      archiveEntry.former_subject_assignments.forEach((sa) => {
        const exists = this.state.subject_assignments.some(
          (cur) =>
            Number(cur.class_id) === targetClassId &&
            String(cur.subject_name || '').toUpperCase() === String(sa.subject_name || '').toUpperCase()
        );
        if (!exists) {
          this.state.subject_assignments.push({
            ...sa,
            assignment_id: nextAssignId++,
            class_id: targetClassId,
            class_name: `${cleanName} (${cleanSection})`,
          });
        }
      });
    }

    // If a new class_id had to be allocated, re-link orphaned historical records from old class_id -> targetClassId
    if (preferredId !== undefined && idTaken && preferredId !== targetClassId) {
      this.state.exams.forEach((ex) => {
        if (Number(ex.class_id) === Number(preferredId)) {
          ex.class_id = targetClassId;
          ex.class_name = cleanName;
        }
      });
      this.state.timetable.forEach((tt) => {
        if (Number(tt.class_id) === Number(preferredId)) tt.class_id = targetClassId;
      });
      this.state.learning_materials.forEach((lm) => {
        if (Number(lm.class_id) === Number(preferredId)) {
          lm.class_id = targetClassId;
          lm.class_name = cleanName;
        }
      });
      this.state.online_exams.forEach((oe) => {
        if (Number(oe.class_id) === Number(preferredId)) {
          oe.class_id = targetClassId;
          oe.class_name = cleanName;
        }
      });
    }

    if (input.archive_id) {
      this.state.deleted_classes = (this.state.deleted_classes || []).filter((a) => a.archive_id !== input.archive_id);
    }

    this.persist();
    return {
      success: true,
      restoredClass,
      reassignedCount,
      message: `Restored "${cleanName} (${cleanSection})" and re-assigned ${reassignedCount} pupil${reassignedCount === 1 ? '' : 's'}.`,
    };
  }

  public restoreDeletedClass(
    archiveId: string,
    options?: { className?: string; section?: string; studentIds?: number[]; restoreSubjects?: boolean }
  ): { success: boolean; message: string; restoredClass?: SchoolClass; reassignedCount: number } {
    const entry = (this.state.deleted_classes || []).find((a) => a.archive_id === archiveId);
    if (!entry) {
      return { success: false, message: 'Archived class record could not be found.', reassignedCount: 0 };
    }
    return this.recreateRecoveredClass({
      archive_id: archiveId,
      class_id: entry.class_id,
      class_name: options?.className || entry.class_name,
      section: options?.section || entry.section,
      room_number: entry.room_number,
      capacity: entry.capacity,
      batch_name: entry.batch_name,
      academic_year: entry.academic_year,
      shift: entry.shift,
      section_division: entry.section_division,
      class_teacher_id: entry.class_teacher_id,
      class_teacher_name: entry.class_teacher_name,
      campus_id: entry.campus_id,
      description: entry.description,
      studentIds: options?.studentIds ?? entry.former_student_ids,
      restoreSubjects: options?.restoreSubjects ?? true,
    });
  }

  public discoverRecoverableClassesFromDatabase(): {
    archives: RecoverableClassCandidate[];
    forensicCandidates: RecoverableClassCandidate[];
    unassignedStudents: Array<{
      student_id: number;
      first_name: string;
      last_name: string;
      admission_no: string;
      clues: string[];
      suggested_class_name?: string;
      suggested_section?: string;
    }>;
  } {
    const activeClasses = this.state.classes || [];
    const activeClassIdSet = new Set(activeClasses.map((c) => Number(c.class_id)));
    const activeClassNameSet = new Set(
      activeClasses.map((c) => `${String(c.class_name || '').trim().toLowerCase()}::${String(c.section || '').trim().toLowerCase()}`)
    );
    const activePlainNameSet = new Set(activeClasses.map((c) => String(c.class_name || '').trim().toLowerCase()));
    const rawStudents = this.state.students || [];
    const studentById = new Map<number, Student>();
    rawStudents.forEach((s) => studentById.set(Number(s.student_id), s));

    const getStudentCurrentLabel = (s: Student): string => {
      if (s.class_id !== null && s.class_id !== undefined && activeClassIdSet.has(Number(s.class_id))) {
        const cls = activeClasses.find((c) => Number(c.class_id) === Number(s.class_id));
        return cls ? `${cls.class_name} (${cls.section})` : `Class #${s.class_id}`;
      }
      return 'Unassigned';
    };

    const isStudentUnassigned = (s: Student): boolean =>
      s.class_id === null || s.class_id === undefined || !activeClassIdSet.has(Number(s.class_id));

    // 1. Explicit archives stored in deleted_classes
    const rawArchives = Array.isArray(this.state.deleted_classes) ? this.state.deleted_classes : [];
    const archivedClassIds = new Set<number>();
    const archives: RecoverableClassCandidate[] = rawArchives.map((arch) => {
      archivedClassIds.add(Number(arch.class_id));
      const matchedIdSet = new Set<number>((arch.former_student_ids || []).map(Number));
      rawStudents.forEach((s) => {
        if (s.last_class_id && Number(s.last_class_id) === Number(arch.class_id)) {
          matchedIdSet.add(Number(s.student_id));
        }
      });
      const matchedStudents = Array.from(matchedIdSet)
        .map((sid) => {
          const st = studentById.get(sid);
          if (st) {
            return {
              student_id: st.student_id,
              first_name: st.first_name,
              last_name: st.last_name,
              admission_no: st.admission_no,
              currently_unassigned: isStudentUnassigned(st),
              current_class_label: getStudentCurrentLabel(st),
            };
          }
          const prev = (arch.former_students_preview || []).find((p) => Number(p.student_id) === sid);
          if (!prev) return null;
          return {
            student_id: prev.student_id,
            first_name: prev.first_name,
            last_name: prev.last_name,
            admission_no: prev.admission_no,
            currently_unassigned: false,
            current_class_label: 'Removed Student Record',
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      return {
        key: `arch:${arch.archive_id}`,
        source: 'archive',
        archive_id: arch.archive_id,
        class_id: arch.class_id,
        class_name: arch.class_name,
        section: arch.section || 'A',
        room_number: arch.room_number,
        capacity: arch.capacity || Math.max(35, matchedStudents.length),
        batch_name: arch.batch_name,
        academic_year: arch.academic_year,
        shift: arch.shift,
        section_division: arch.section_division || this.inferClassDivisionRaw({ class_id: arch.class_id, class_name: arch.class_name, section: arch.section, capacity: 35 }),
        class_teacher_id: arch.class_teacher_id,
        class_teacher_name: arch.class_teacher_name,
        campus_id: arch.campus_id,
        description: arch.description,
        deleted_at: arch.deleted_at,
        evidence_sources: ['Saved Class Recycle Archive'],
        matched_student_ids: matchedStudents.map((m) => m.student_id),
        matched_students: matchedStudents,
        former_subject_assignments: arch.former_subject_assignments,
      };
    });

    // 2. Forensic database scan across all non-class collections for previously deleted classes
    interface ForensicBucket {
      key: string;
      class_id: number | null;
      class_name: string;
      section: string;
      evidence: Set<string>;
      studentIds: Set<number>;
      academic_year?: string;
      section_division?: string;
    }
    const buckets = new Map<string, ForensicBucket>();

    const getOrCreateBucket = (
      rawClassId: number | null | undefined,
      rawClassName: string | undefined,
      rawSection?: string
    ): ForensicBucket | null => {
      const cid =
        rawClassId !== null && rawClassId !== undefined && Number.isFinite(Number(rawClassId)) && Number(rawClassId) > 0
          ? Number(rawClassId)
          : null;
      const cleanName = String(rawClassName || '').trim();
      const isBadPlaceholder = !cleanName || /^unassigned$/i.test(cleanName) || /^all$/i.test(cleanName);
      if (cid !== null && (activeClassIdSet.has(cid) || archivedClassIds.has(cid))) return null;
      if (cid === null && isBadPlaceholder) return null;
      const cleanSec = String(rawSection || '').trim();
      if (cid === null && !isBadPlaceholder) {
        const lowerName = cleanName.toLowerCase();
        if (cleanSec && activeClassNameSet.has(`${lowerName}::${cleanSec.toLowerCase()}`)) return null;
        if (!cleanSec && activePlainNameSet.has(lowerName)) return null;
      }

      const key = cid !== null ? `id:${cid}` : `name:${cleanName.toLowerCase()}::${cleanSec.toLowerCase()}`;
      let b = buckets.get(key);
      if (!b) {
        b = {
          key,
          class_id: cid,
          class_name: !isBadPlaceholder ? cleanName : `Recovered Class #${cid}`,
          section: cleanSec || 'A',
          evidence: new Set<string>(),
          studentIds: new Set<number>(),
        };
        buckets.set(key, b);
      } else {
        if (/^Recovered Class #/i.test(b.class_name) && !isBadPlaceholder) {
          b.class_name = cleanName;
        }
        if ((b.section === 'A' || !b.section) && cleanSec) {
          b.section = cleanSec;
        }
      }
      return b;
    };

    const perStudentClues = new Map<number, { clues: Set<string>; suggestedName?: string; suggestedSec?: string }>();
    const addStudentClue = (sid: number, clue: string, clsName?: string, sec?: string) => {
      let entry = perStudentClues.get(sid);
      if (!entry) {
        entry = { clues: new Set<string>() };
        perStudentClues.set(sid, entry);
      }
      entry.clues.add(clue);
      if (clsName && !/^unassigned$/i.test(clsName) && !entry.suggestedName) {
        entry.suggestedName = clsName;
        entry.suggestedSec = sec;
      }
    };

    // Scan raw student records (orphaned class_id or last_class_* or raw class_name)
    rawStudents.forEach((s) => {
      const orphanedCid =
        s.class_id !== null && s.class_id !== undefined && !activeClassIdSet.has(Number(s.class_id))
          ? Number(s.class_id)
          : s.last_class_id || null;
      const storedName = s.last_class_name || (s.class_name && !/^unassigned$/i.test(s.class_name) ? s.class_name : undefined);
      const storedSec = s.last_section || s.section;
      if (orphanedCid || storedName) {
        const b = getOrCreateBucket(orphanedCid, storedName, storedSec);
        if (b) {
          b.evidence.add('Pupil Record Metadata');
          b.studentIds.add(Number(s.student_id));
        }
        if (storedName) {
          addStudentClue(Number(s.student_id), `Pupil history (${storedName}${storedSec ? ` ${storedSec}` : ''})`, storedName, storedSec);
        }
      }
    });

    // Scan exams + exam_marks
    (this.state.exams || []).forEach((ex) => {
      const marksForExam = (this.state.exam_marks || []).filter((em) => Number(em.exam_id) === Number(ex.exam_id));
      const b = getOrCreateBucket(ex.class_id, ex.class_name);
      if (b) {
        b.evidence.add(marksForExam.length > 0 ? `Exam "${ex.title}" (${marksForExam.length} marks)` : `Exam "${ex.title}"`);
        if (ex.academic_year) b.academic_year = ex.academic_year;
        marksForExam.forEach((em) => {
          b.studentIds.add(Number(em.student_id));
          addStudentClue(Number(em.student_id), `Exam "${ex.title}" (${ex.class_name || `Class #${ex.class_id}`})`, ex.class_name);
        });
      }
    });

    // Scan online_exams + online_exam_submissions
    (this.state.online_exams || []).forEach((oe) => {
      const subs = (this.state.online_exam_submissions || []).filter((sub) => sub.exam_id === oe.exam_id);
      const b = getOrCreateBucket(oe.class_id, oe.class_name);
      if (b) {
        b.evidence.add(`Online Exam "${oe.title}"`);
        subs.forEach((sub) => {
          b.studentIds.add(Number(sub.student_id));
          addStudentClue(Number(sub.student_id), `CBT "${oe.title}" (${oe.class_name || `Class #${oe.class_id}`})`, oe.class_name);
        });
      }
    });

    // Scan learning_materials + homework_submissions
    (this.state.learning_materials || []).forEach((lm) => {
      const subs = (this.state.homework_submissions || []).filter((sub) => sub.material_id === lm.material_id);
      const b = getOrCreateBucket(lm.class_id, lm.class_name);
      if (b) {
        b.evidence.add(`Study Material "${lm.title}"`);
        subs.forEach((sub) => {
          b.studentIds.add(Number(sub.student_id));
          addStudentClue(Number(sub.student_id), `Homework (${lm.class_name || `Class #${lm.class_id}`})`, lm.class_name);
        });
      }
    });

    // Scan fees + fee_transactions
    (this.state.fees || []).forEach((f) => {
      const b = getOrCreateBucket(undefined, f.class_name, f.section);
      if (b) {
        b.evidence.add('Fee Invoices');
        b.studentIds.add(Number(f.student_id));
      }
      if (f.class_name && !/^unassigned$/i.test(f.class_name)) {
        addStudentClue(Number(f.student_id), `Fee record (${f.class_name}${f.section ? ` ${f.section}` : ''})`, f.class_name, f.section);
      }
    });
    (this.state.fee_transactions || []).forEach((ft) => {
      const b = getOrCreateBucket(undefined, ft.class_name);
      if (b) {
        b.evidence.add('Fee Payment Receipts');
        b.studentIds.add(Number(ft.student_id));
      }
      if (ft.class_name && !/^unassigned$/i.test(ft.class_name)) {
        addStudentClue(Number(ft.student_id), `Payment receipt (${ft.class_name})`, ft.class_name);
      }
    });

    (this.state.subject_assignments || []).forEach((sa) => {
      const b = getOrCreateBucket(sa.class_id, sa.class_name, sa.section);
      if (b) b.evidence.add(`Subject Allocation (${sa.subject_name})`);
    });

    // Scan jolly_phonics_plans, timetable, notices, live_lessons, syllabus_topics, grade_resource_attachments, fee_structures, student_admissions, result_download_logs, batches
    (this.state.jolly_phonics_plans || []).forEach((jp) => {
      const b = getOrCreateBucket(jp.class_id, undefined);
      if (b) {
        b.evidence.add('Phonics Progress Plan');
        b.studentIds.add(Number(jp.student_id));
      }
    });
    (this.state.timetable || []).forEach((tt) => {
      const b = getOrCreateBucket(tt.class_id, undefined);
      if (b) b.evidence.add(`Timetable (${tt.subject})`);
    });
    (this.state.notices || []).forEach((n) => {
      if (n.target_class_id || n.target_class_name) {
        const b = getOrCreateBucket(n.target_class_id, n.target_class_name);
        if (b) b.evidence.add('School Notices');
      }
    });
    (this.state.live_lessons || []).forEach((ll) => {
      const b = getOrCreateBucket(ll.class_id, ll.class_name);
      if (b) b.evidence.add(`Live Lesson "${ll.title}"`);
    });
    (this.state.syllabus_topics || []).forEach((st) => {
      const b = getOrCreateBucket(st.class_id, st.class_name);
      if (b) b.evidence.add(`Syllabus "${st.title}"`);
    });
    (this.state.grade_resource_attachments || []).forEach((att) => {
      if (att.class_id !== 'all') {
        const b = getOrCreateBucket(att.class_id, att.class_name);
        if (b) b.evidence.add('Curriculum Attachments');
      }
    });
    (this.state.fee_structures || []).forEach((fs) => {
      if (fs.class_id !== 'all') {
        const b = getOrCreateBucket(Number(fs.class_id), fs.class_name);
        if (b) b.evidence.add(`Fee Structure "${fs.name}"`);
      }
    });
    (this.state.student_admissions || []).forEach((adm) => {
      const b = getOrCreateBucket(adm.applying_class_id, adm.applying_class_name);
      if (b) {
        b.evidence.add('Admissions Registry');
        if (adm.enrolled_student_id) {
          b.studentIds.add(Number(adm.enrolled_student_id));
          if (adm.applying_class_name) {
            addStudentClue(Number(adm.enrolled_student_id), `Admission (${adm.applying_class_name})`, adm.applying_class_name);
          }
        }
      }
    });
    (this.state.result_download_logs || []).forEach((rl) => {
      if (rl.target_class_name) {
        const b = getOrCreateBucket(undefined, rl.target_class_name);
        if (b) {
          b.evidence.add('Report Card Logs');
          if (rl.target_student_id) {
            b.studentIds.add(Number(rl.target_student_id));
            addStudentClue(Number(rl.target_student_id), `Report card log (${rl.target_class_name})`, rl.target_class_name);
          }
        }
      }
    });
    (this.state.batches || []).forEach((batch) => {
      (batch.class_ids || []).forEach((cid) => {
        const b = getOrCreateBucket(cid, undefined);
        if (b) b.evidence.add(`Batch "${batch.batch_name}"`);
      });
    });

    const forensicCandidates: RecoverableClassCandidate[] = Array.from(buckets.values())
      .map((b) => {
        const matchedStudents = Array.from(b.studentIds)
          .map((sid) => studentById.get(sid))
          .filter((st): st is Student => Boolean(st))
          .map((st) => ({
            student_id: st.student_id,
            first_name: st.first_name,
            last_name: st.last_name,
            admission_no: st.admission_no,
            currently_unassigned: isStudentUnassigned(st),
            current_class_label: getStudentCurrentLabel(st),
          }));

        return {
          key: `forensic:${b.key}`,
          source: 'database_scan' as const,
          class_id: b.class_id,
          class_name: b.class_name,
          section: b.section || 'A',
          capacity: Math.max(35, matchedStudents.length),
          academic_year: b.academic_year || '2026',
          section_division: this.inferClassDivisionRaw({
            class_id: b.class_id || 0,
            class_name: b.class_name,
            section: b.section || 'A',
            capacity: 35,
          }),
          evidence_sources: Array.from(b.evidence).slice(0, 6),
          matched_student_ids: matchedStudents.map((m) => m.student_id),
          matched_students: matchedStudents,
        };
      })
      .sort((a, b) => {
        const aUnassigned = a.matched_students.filter((m) => m.currently_unassigned).length;
        const bUnassigned = b.matched_students.filter((m) => m.currently_unassigned).length;
        if (bUnassigned !== aUnassigned) return bUnassigned - aUnassigned;
        return b.matched_students.length - a.matched_students.length;
      });

    const unassignedStudents = rawStudents
      .filter((s) => isStudentUnassigned(s))
      .map((s) => {
        const clueObj = perStudentClues.get(Number(s.student_id));
        return {
          student_id: s.student_id,
          first_name: s.first_name,
          last_name: s.last_name,
          admission_no: s.admission_no,
          clues: clueObj ? Array.from(clueObj.clues) : [],
          suggested_class_name: clueObj?.suggestedName,
          suggested_section: clueObj?.suggestedSec,
        };
      });

    return {
      archives,
      forensicCandidates,
      unassignedStudents,
    };
  }

  public addBatch(batchData: Omit<AcademicBatch, 'batch_id'>): AcademicBatch {
    const newId = `batch_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    let teacherName = batchData.teacher_name;
    if (!teacherName && batchData.teacher_in_charge_id) {
      const t = this.state.teachers.find((tch) => tch.teacher_id === batchData.teacher_in_charge_id);
      if (t) teacherName = `${t.first_name} ${t.last_name}`;
    }

    const newBatch: AcademicBatch = {
      ...batchData,
      batch_id: newId,
      campus_id: this.getWriteCampusId(batchData.campus_id),
      teacher_name: teacherName,
      class_ids: batchData.class_ids || [],
    };
    this.state.batches.push(newBatch);
    this.persist();
    return newBatch;
  }

  public updateBatch(batchId: string, updates: Partial<AcademicBatch>): AcademicBatch | null {
    const idx = this.state.batches.findIndex((b) => b.batch_id === batchId);
    if (idx === -1) return null;

    let teacherName = updates.teacher_name;
    if (updates.teacher_in_charge_id && !teacherName) {
      const t = this.state.teachers.find((tch) => tch.teacher_id === updates.teacher_in_charge_id);
      if (t) teacherName = `${t.first_name} ${t.last_name}`;
    }

    this.state.batches[idx] = {
      ...this.state.batches[idx],
      ...updates,
      ...(teacherName ? { teacher_name: teacherName } : {}),
    };
    this.persist();
    return this.state.batches[idx];
  }

  public deleteBatch(batchId: string): { success: boolean; message: string } {
    this.state.batches = this.state.batches.filter((b) => b.batch_id !== batchId);
    this.persist();
    return { success: true, message: 'Batch removed successfully.' };
  }

  public assignStudentToClass(studentId: number, classId: number): void {
    const student = this.state.students.find((s) => s.student_id === studentId);
    if (student) {
      student.class_id = classId;
      this.persist();
    }
  }

  public transferStudentsBatch(studentIds: number[], targetClassId: number): void {
    studentIds.forEach((sId) => {
      const student = this.state.students.find((s) => s.student_id === sId);
      if (student) {
        student.class_id = targetClassId;
      }
    });
    this.persist();
  }

  public assignTeacherSubject(teacherId: number, classId: number, subjectName: string) {
    const teacher = this.state.teachers.find((t) => Number(t.teacher_id) === Number(teacherId));
    const classDiv = this.getClassDivision(classId);
    if (teacher?.section_division && teacher.section_division !== 'ALL') {
      const targetDiv = String(teacher.section_division).toUpperCase().trim();
      if (targetDiv !== classDiv) {
        return;
      }
    }
    if (!this.isSubjectCompatibleWithDivision(subjectName, classDiv)) {
      return;
    }
    const existing = this.state.subject_assignments.find(
      (sa) => sa.teacher_id === teacherId && sa.class_id === classId && sa.subject_name === subjectName
    );
    if (!existing) {
      const nextId = Math.max(0, ...this.state.subject_assignments.map((sa) => sa.assignment_id)) + 1;
      const cls = this.getClassById(classId);
      this.state.subject_assignments.push({
        assignment_id: nextId,
        teacher_id: teacherId,
        class_id: classId,
        subject_name: subjectName,
        academic_year: this.getSystemInfo().academic_year || '2026',
        campus_id: this.getWriteCampusId(cls?.campus_id || teacher?.campus_id),
        teacher_name: teacher ? `${teacher.first_name} ${teacher.last_name}` : undefined,
        class_name: cls?.class_name,
        section: cls?.section,
      });
      this.persist();
    }
  }

  public removeTeacherSubjectAssignment(assignmentId: number): boolean {
    const prev = this.state.subject_assignments.length;
    this.state.subject_assignments = this.state.subject_assignments.filter(
      (sa) => Number(sa.assignment_id) !== Number(assignmentId)
    );
    if (this.state.subject_assignments.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  public recordAttendanceBatch(
    records: { student_id: number; status: AttendanceStatus; remarks?: string }[],
    date: string,
    termOverride?: string
  ) {
    const activeTerm = termOverride || this.getCurrentTerm();
    const activeYear = this.getSystemInfo().academic_year || '2026';
    const autoOnAbsent = Boolean(this.getAutoSmsRules().on_absent);
    const newlyAbsentIds: number[] = [];

    records.forEach((r) => {
      const stu = this.state.students.find((s) => Number(s.student_id) === Number(r.student_id));
      const existingIdx = this.state.attendance.findIndex(
        (a) => a.student_id === r.student_id && a.date === date
      );
      const prevStatus = existingIdx !== -1 ? this.state.attendance[existingIdx].status : undefined;
      if (existingIdx !== -1) {
        this.state.attendance[existingIdx].status = r.status;
        this.state.attendance[existingIdx].remarks = r.remarks;
        if (!this.state.attendance[existingIdx].campus_id) {
          this.state.attendance[existingIdx].campus_id = stu?.campus_id || this.getWriteCampusId();
        }
        if (termOverride || !this.state.attendance[existingIdx].term) {
          this.state.attendance[existingIdx].term = activeTerm;
        }
        if (!this.state.attendance[existingIdx].academic_year) {
          this.state.attendance[existingIdx].academic_year = activeYear;
        }
      } else {
        const nextId = Math.max(0, ...this.state.attendance.map((a) => a.attendance_id)) + 1;
        this.state.attendance.push({
          attendance_id: nextId,
          student_id: r.student_id,
          campus_id: stu?.campus_id || this.getWriteCampusId(),
          date,
          status: r.status,
          remarks: r.remarks,
          term: activeTerm,
          academic_year: activeYear,
        });
      }
      if (autoOnAbsent && r.status === 'absent' && prevStatus !== 'absent') {
        newlyAbsentIds.push(Number(r.student_id));
      }
    });

    if (newlyAbsentIds.length > 0) {
      if (!Array.isArray(this.state.auto_alert_logs)) this.state.auto_alert_logs = [];
      if (!Array.isArray(this.state.parent_teacher_messages)) this.state.parent_teacher_messages = [];
      const now = new Date().toISOString();
      for (const sid of newlyAbsentIds) {
        const stu = this.state.students.find((s) => Number(s.student_id) === sid);
        if (!stu) continue;
        const schoolName = this.getSchoolInfo(stu.campus_id || this.getWriteCampusId()).school_name || 'School Office';
        const fullName = `${stu.first_name} ${stu.last_name}`.trim();
        const phone = stu.parent_phone || stu.co_guardian_phone || '';
        const recipientName = stu.parent_name || stu.co_guardian_name || 'Parent / Guardian';
        const msgText = `Absence Alert (${date}): ${fullName} (${stu.admission_no}) was marked ABSENT during roll call. Please contact ${schoolName} if unexpected.`;
        const alertLog: AutoAlertLogRecord = {
          alert_id: `aalt_${Date.now()}_${sid}`,
          trigger: 'on_absent',
          student_id: sid,
          student_name: fullName,
          recipient_name: recipientName,
          recipient_phone: phone,
          channel: phone ? 'SMS / Internal Alert' : 'Internal Parent Inbox',
          message: msgText,
          status: 'logged_locally',
          created_at: now,
          campus_id: stu.campus_id,
          updated_at: now,
        };
        this.state.auto_alert_logs.unshift(alertLog);
        if (stu.parent_id) {
          this.state.parent_teacher_messages.unshift({
            message_id: `ptm_auto_${Date.now()}_${sid}`,
            student_id: sid,
            student_name: fullName,
            parent_user_id: Number(stu.parent_id),
            parent_name: recipientName,
            sender_user_id: 1,
            sender_name: schoolName,
            sender_role: 'admin',
            subject: `Automated Attendance Alert — ${date}`,
            body: msgText,
            read_by_user_ids: [],
            campus_id: stu.campus_id,
            created_at: now,
          });
        }
      }
      this.state.auto_alert_logs = this.state.auto_alert_logs.slice(0, 300);
    }

    this.persist();
  }

  public saveMarksBatch(
    records: { student_id: number; score: number | null; teacher_comment?: string }[],
    term: string,
    subject: string
  ) {
    const getGrade = (score: number) => {
      return this.convertScoreToGrade(score).grade;
    };

    records.forEach((r) => {
      const existingIdx = this.state.marks.findIndex(
        (m) => m.student_id === r.student_id && m.term === term && m.subject === subject
      );
      if (r.score === null || Number.isNaN(Number(r.score))) {
        if (existingIdx !== -1) {
          this.state.marks.splice(existingIdx, 1);
        }
        return;
      }
      const numericScore = Number(r.score);
      if (existingIdx !== -1) {
        this.state.marks[existingIdx].score = numericScore;
        this.state.marks[existingIdx].grade = getGrade(numericScore);
        this.state.marks[existingIdx].teacher_comment = r.teacher_comment;
      } else {
        const nextId = Math.max(0, ...this.state.marks.map((m) => m.mark_id)) + 1;
        const stu = this.state.students.find((s) => Number(s.student_id) === Number(r.student_id));
        this.state.marks.push({
          mark_id: nextId,
          student_id: r.student_id,
          campus_id: stu?.campus_id || this.getWriteCampusId(),
          subject,
          score: numericScore,
          term,
          max_score: 100,
          grade: getGrade(numericScore),
          teacher_comment: r.teacher_comment,
        });
      }
    });
    this.persist();
  }

  public recordFeePayment(
    feeId: number,
    paymentAmount: number,
    meta?: {
      payment_channel?: PaymentChannel;
      reference_no?: string;
      payer_phone_or_account?: string;
      notes?: string;
      recorded_by?: string;
    }
  ) {
    const fee = this.state.fees.find((f) => Number(f.fee_id) === Number(feeId));
    if (fee) {
      const currentPaid = this.toNum(fee.paid_amount, 0);
      const totalAmt = this.toNum(fee.total_amount, 0);
      const payAmt = this.toNum(paymentAmount, 0);
      const newPaid = Number((currentPaid + payAmt).toFixed(2));
      const channel: PaymentChannel = meta?.payment_channel || fee.payment_channel || 'Cash';
      const refNo =
        (meta?.reference_no && meta.reference_no.trim()) ||
        `TXN-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

      fee.total_amount = totalAmt;
      fee.paid_amount = newPaid;
      fee.status = newPaid >= totalAmt ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';
      fee.payment_channel = channel;
      fee.reference_no = refNo;
      if (meta?.notes) fee.notes = meta.notes;
      if (!fee.receipt_no) {
        fee.receipt_no = `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const stu = this.state.students.find((s) => Number(s.student_id) === Number(fee.student_id));
      const cls = stu?.class_id
        ? this.state.classes.find((c) => Number(c.class_id) === Number(stu.class_id))
        : undefined;
      if (!Array.isArray(this.state.fee_transactions)) {
        this.state.fee_transactions = [];
      }
      const txn: FeeTransaction = {
        transaction_id: `ftxn_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        fee_id: Number(fee.fee_id),
        student_id: Number(fee.student_id),
        campus_id: fee.campus_id || stu?.campus_id || cls?.campus_id || this.getWriteCampusId(),
        student_name: stu
          ? `${stu.first_name} ${stu.last_name}`.trim()
          : `${fee.first_name || ''} ${fee.last_name || ''}`.trim() || `Student #${fee.student_id}`,
        admission_no: stu?.admission_no || fee.admission_no || '',
        class_name: cls ? `${cls.class_name} (${cls.section})` : fee.class_name || '',
        invoice_title: fee.title,
        term: fee.term || this.getCurrentTerm(),
        amount: payAmt,
        currency_code: this.getFinanceGatewaySettings().currency_code || this.getSystemInfo().currency_code || 'ZMW',
        payment_channel: channel,
        reference_no: refNo,
        payer_phone_or_account: meta?.payer_phone_or_account?.trim() || undefined,
        recorded_by: meta?.recorded_by || 'Bursar / Admin',
        notes: meta?.notes?.trim() || undefined,
        timestamp: new Date().toISOString(),
        qb_synced: false,
      };
      this.state.fee_transactions.unshift(txn);
      this.autoUnlockClearedFeeBalance(Number(fee.student_id), fee.term);

      if (this.getAutoSmsRules().on_fee_receipt && stu) {
        if (!Array.isArray(this.state.auto_alert_logs)) this.state.auto_alert_logs = [];
        if (!Array.isArray(this.state.parent_teacher_messages)) this.state.parent_teacher_messages = [];
        const now = new Date().toISOString();
        const sym = this.getFinanceGatewaySettings().currency_symbol || this.getSystemInfo().currency_symbol || 'K';
        const balanceAfter = Math.max(0, Number((totalAmt - newPaid).toFixed(2)));
        const phone = stu.parent_phone || stu.co_guardian_phone || '';
        const recipientName = stu.parent_name || stu.co_guardian_name || 'Parent / Guardian';
        const msgText = `Fee Receipt ${fee.receipt_no}: Received ${sym}${payAmt.toLocaleString()} for ${txn.student_name} (${fee.title}) via ${channel}. Ref: ${refNo}. Remaining balance: ${sym}${balanceAfter.toLocaleString()}.`;
        this.state.auto_alert_logs.unshift({
          alert_id: `aalt_fee_${Date.now()}_${stu.student_id}`,
          trigger: 'on_fee_receipt',
          student_id: Number(stu.student_id),
          student_name: txn.student_name,
          recipient_name: recipientName,
          recipient_phone: phone,
          channel: phone ? 'SMS / Internal Alert' : 'Internal Parent Inbox',
          message: msgText,
          status: 'logged_locally',
          created_at: now,
          campus_id: stu.campus_id || txn.campus_id,
          updated_at: now,
        });
        this.state.auto_alert_logs = this.state.auto_alert_logs.slice(0, 300);
        if (stu.parent_id) {
          this.state.parent_teacher_messages.unshift({
            message_id: `ptm_fee_${Date.now()}_${stu.student_id}`,
            student_id: Number(stu.student_id),
            student_name: txn.student_name,
            parent_user_id: Number(stu.parent_id),
            parent_name: recipientName,
            sender_user_id: 1,
            sender_name: 'School Bursary',
            sender_role: 'admin',
            subject: `Fee Receipt Confirmation — ${fee.receipt_no}`,
            body: msgText,
            read_by_user_ids: [],
            campus_id: stu.campus_id || txn.campus_id,
            created_at: now,
          });
        }
      }

      this.persist();
      return fee;
    }
    return null;
  }

  public autoUnlockClearedFeeBalance(studentId: number, term?: string): boolean {
    const sid = Number(studentId);
    if (!sid) return false;
    const stu = this.state.students.find((s) => Number(s.student_id) === sid);
    const campus = this.getActiveOrTargetCampus(stu?.campus_id);
    const stFees = (this.state.fees || []).filter((f) => Number(f.student_id) === sid);
    const termKey = term ? this.normalizeTermKey(term) : '';
    const scopedFees =
      termKey && stFees.some((f) => f.term && this.normalizeTermKey(f.term) === termKey)
        ? stFees.filter((f) => f.term && this.normalizeTermKey(f.term) === termKey)
        : stFees;
    const remaining = scopedFees.reduce(
      (sum, f) => sum + Math.max(0, this.toNum(f.total_amount, 0) - this.toNum(f.paid_amount, 0)),
      0
    );
    if (remaining > 0.01) return false;

    const base: ResultLockConfig = {
      ...(campus
        ? campus.result_lock || (this.isPrimaryCampus(campus.campus_id) ? this.state.result_lock : { ...DEFAULT_RESULT_LOCK })
        : this.state.result_lock || { ...DEFAULT_RESULT_LOCK }),
    };
    let unlocked = false;
    if (base.student_locks && base.student_locks[sid]?.category === 'fee_balance') {
      const nextGlobal = { ...base.student_locks };
      delete nextGlobal[sid];
      base.student_locks = nextGlobal;
      unlocked = true;
    }
    if (base.term_student_locks) {
      const nextTermStudentLocks = { ...base.term_student_locks };
      Object.keys(nextTermStudentLocks).forEach((tk) => {
        if (!termKey || this.normalizeTermKey(tk) === termKey) {
          const map = nextTermStudentLocks[tk];
          if (map && map[sid]?.category === 'fee_balance') {
            const nextTermMap = { ...map };
            delete nextTermMap[sid];
            nextTermStudentLocks[tk] = nextTermMap;
            unlocked = true;
          }
        }
      });
      base.term_student_locks = nextTermStudentLocks;
    }
    if (unlocked) {
      const updatedLock: ResultLockConfig = {
        ...base,
        updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
      };
      if (campus) {
        campus.result_lock = updatedLock;
      }
      if (!campus || this.isPrimaryCampus(campus.campus_id)) {
        this.state.result_lock = updatedLock;
      }
    }
    return unlocked;
  }

  public createFeeInvoice(invoice: {
    student_id: number;
    title: string;
    total_amount: number;
    due_date: string;
    term?: string;
    notes?: string;
  }) {
    const nextId = Math.max(0, ...this.state.fees.map((f) => this.toNum(f.fee_id, 0))) + 1;
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(invoice.student_id));
    const newFee: FeeRecord = {
      fee_id: nextId,
      student_id: this.toNum(invoice.student_id, 0),
      campus_id: stu?.campus_id || this.getWriteCampusId(),
      title: invoice.title,
      total_amount: this.toNum(invoice.total_amount, 0),
      paid_amount: 0,
      due_date: invoice.due_date,
      status: 'unpaid',
      term: invoice.term || this.getCurrentTerm(),
      academic_year: this.getSystemInfo().academic_year || '2026',
      notes: invoice.notes,
    };
    this.state.fees.push(newFee);
    this.persist();
    return newFee;
  }

  public deleteFeeInvoice(feeId: number): boolean {
    const prev = this.state.fees.length;
    this.state.fees = this.state.fees.filter((f) => Number(f.fee_id) !== Number(feeId));
    if (this.state.fees.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  // --- SQL BACKUP, RESTORE & QUERY ENGINE ---

  public generateSqlDump(): string {
    const escapeSql = (val: unknown): string => {
      if (val === null || val === undefined) return 'NULL';
      if (typeof val === 'number') return String(val);
      return `'${String(val).replace(/'/g, "''")}'`;
    };

    const effCampus = this.getEffectiveCampusFilter();
    const defaultDumpCampus = effCampus !== 'ALL' ? effCampus : this.getWriteCampusId();
    const users = this.getUsers();
    const classes = this.getClasses();
    const teachers = this.getTeachers();
    const students = this.getStudents();
    const visibleStudentIds = new Set(students.map((s) => Number(s.student_id)));
    const attendance = this.getAttendance();
    const marks = this.getMarks();
    const fees = this.getFees();
    const academicYears = this.getAcademicYears();
    const schoolSections = this.getSchoolSections();
    const campuses =
      effCampus === 'ALL'
        ? this.state.campuses || []
        : (this.state.campuses || []).filter((c) => c.campus_id === effCampus);
    const subjectAssignments = this.scopeCollection(this.state.subject_assignments || []);
    const subjects = this.getSubjects();
    const exams = this.getExams();
    const examIds = new Set(exams.map((ex) => Number(ex.exam_id)));
    const examMarks = (this.state.exam_marks || []).filter((em) =>
      effCampus === 'ALL' ? true : visibleStudentIds.has(Number(em.student_id)) || examIds.has(Number(em.exam_id))
    );
    const subjectScores = (this.state.subject_scores || []).filter((sc) =>
      effCampus === 'ALL' ? true : visibleStudentIds.has(Number(sc.student_id))
    );
    const hostelBlocks = this.getHostelBlocks();
    const hostelAllocations = this.getHostelAllocations();
    const mealCards = this.getMealCards();
    const vehicles = this.getVehicles();
    const routes = this.getRoutes();
    const notices = this.getNotices();
    const calendarEvents = this.getCalendarEvents();
    const learningMaterials = this.getLearningMaterials();
    const materialIds = new Set(learningMaterials.map((lm) => lm.material_id));
    const homeworkSubmissions = (this.state.homework_submissions || []).filter((hs) =>
      effCampus === 'ALL'
        ? true
        : visibleStudentIds.has(Number(hs.student_id)) || materialIds.has(hs.material_id)
    );

    let sql = `-- ========================================================\n`;
    sql += `-- RYN School Management System - Database Dump${effCampus !== 'ALL' ? ` (Tenant: ${effCampus})` : ''}\n`;
    sql += `-- Generated at: ${new Date().toISOString()}\n`;
    sql += `-- Database: school_management_db (MySQL 8.0 / InnoDB)\n`;
    sql += `-- ========================================================\n\n`;
    sql += `SET FOREIGN_KEY_CHECKS = 0;\n\n`;

    // Users
    if (users.length > 0) {
      sql += `-- Table: users\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `users`;\n' : ''}INSERT INTO \`users\` (\`id\`, \`username\`, \`password_hash\`, \`role\`, \`email\`, \`campus_id\`) VALUES\n`;
      sql += users.map((u) => `  (${u.id}, ${escapeSql(u.username)}, ${escapeSql(u.password_hash)}, ${escapeSql(u.role)}, ${escapeSql(u.email)}, ${escapeSql(u.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Classes
    if (classes.length > 0) {
      sql += `-- Table: classes\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `classes`;\n' : ''}INSERT INTO \`classes\` (\`class_id\`, \`class_name\`, \`section\`, \`room_number\`, \`capacity\`, \`campus_id\`) VALUES\n`;
      sql += classes.map((c) => `  (${c.class_id}, ${escapeSql(c.class_name)}, ${escapeSql(c.section)}, ${escapeSql(c.room_number)}, ${c.capacity}, ${escapeSql(c.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Teachers
    if (teachers.length > 0) {
      sql += `-- Table: teachers\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `teachers`;\n' : ''}INSERT INTO \`teachers\` (\`teacher_id\`, \`user_id\`, \`first_name\`, \`last_name\`, \`phone\`, \`subject\`, \`qualification\`, \`hire_date\`, \`campus_id\`) VALUES\n`;
      sql += teachers.map((t) => `  (${t.teacher_id}, ${t.user_id}, ${escapeSql(t.first_name)}, ${escapeSql(t.last_name)}, ${escapeSql(t.phone)}, ${escapeSql(t.subject)}, ${escapeSql(t.qualification)}, ${escapeSql(t.hire_date)}, ${escapeSql(t.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Students
    if (students.length > 0) {
      sql += `-- Table: students\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `students`;\n' : ''}INSERT INTO \`students\` (\`student_id\`, \`user_id\`, \`first_name\`, \`last_name\`, \`gender\`, \`dob\`, \`class_id\`, \`parent_id\`, \`admission_no\`, \`blood_group\`, \`address\`, \`campus_id\`) VALUES\n`;
      sql += students.map((s) => `  (${s.student_id}, ${s.user_id}, ${escapeSql(s.first_name)}, ${escapeSql(s.last_name)}, ${escapeSql(s.gender)}, ${escapeSql(s.dob)}, ${escapeSql(s.class_id)}, ${escapeSql(s.parent_id)}, ${escapeSql(s.admission_no)}, ${escapeSql(s.blood_group)}, ${escapeSql(s.address)}, ${escapeSql(s.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Attendance
    if (attendance.length > 0) {
      sql += `-- Table: attendance\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `attendance`;\n' : ''}INSERT INTO \`attendance\` (\`attendance_id\`, \`student_id\`, \`date\`, \`status\`, \`remarks\`, \`campus_id\`) VALUES\n`;
      sql += attendance.map((a) => `  (${a.attendance_id}, ${a.student_id}, ${escapeSql(a.date)}, ${escapeSql(a.status)}, ${escapeSql(a.remarks)}, ${escapeSql(a.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Marks
    if (marks.length > 0) {
      sql += `-- Table: marks\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `marks`;\n' : ''}INSERT INTO \`marks\` (\`mark_id\`, \`student_id\`, \`subject\`, \`score\`, \`term\`, \`max_score\`, \`grade\`, \`teacher_comment\`, \`campus_id\`) VALUES\n`;
      sql += marks.map((m) => `  (${m.mark_id}, ${m.student_id}, ${escapeSql(m.subject)}, ${m.score}, ${escapeSql(m.term)}, ${m.max_score}, ${escapeSql(m.grade)}, ${escapeSql(m.teacher_comment)}, ${escapeSql(m.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Fees
    if (fees.length > 0) {
      sql += `-- Table: fees\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `fees`;\n' : ''}INSERT INTO \`fees\` (\`fee_id\`, \`student_id\`, \`title\`, \`total_amount\`, \`paid_amount\`, \`due_date\`, \`status\`, \`receipt_no\`, \`campus_id\`) VALUES\n`;
      sql += fees.map((f) => `  (${f.fee_id}, ${f.student_id}, ${escapeSql(f.title)}, ${f.total_amount}, ${f.paid_amount}, ${escapeSql(f.due_date)}, ${escapeSql(f.status)}, ${escapeSql(f.receipt_no)}, ${escapeSql(f.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Academic Years
    if (academicYears.length > 0) {
      sql += `-- Table: academic_years\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `academic_years`;\n' : ''}INSERT INTO \`academic_years\` (\`year_id\`, \`year_name\`, \`start_date\`, \`end_date\`, \`current_term\`, \`is_active\`, \`status\`, \`description\`, \`campus_id\`) VALUES\n`;
      sql += academicYears.map((y) => `  (${escapeSql(y.year_id)}, ${escapeSql(y.year_name)}, ${escapeSql(y.start_date)}, ${escapeSql(y.end_date)}, ${escapeSql(y.current_term)}, ${y.is_active ? 1 : 0}, ${escapeSql(y.status)}, ${escapeSql(y.description)}, ${escapeSql(y.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // School Sections
    if (schoolSections.length > 0) {
      sql += `-- Table: school_sections\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `school_sections`;\n' : ''}INSERT INTO \`school_sections\` (\`section_id\`, \`name\`, \`code\`, \`head_title\`, \`description\`, \`campus_id\`) VALUES\n`;
      sql += schoolSections.map((s) => `  (${escapeSql(s.section_id)}, ${escapeSql(s.name)}, ${escapeSql(s.code)}, ${escapeSql(s.head_title)}, ${escapeSql(s.description)}, ${escapeSql(s.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Campuses
    if (campuses.length > 0) {
      sql += `-- Table: campuses\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `campuses`;\n' : ''}INSERT INTO \`campuses\` (\`campus_id\`, \`name\`, \`code\`, \`campus_type\`, \`curriculum_system\`, \`motto\`, \`center_no\`, \`address\`, \`phone\`, \`email\`, \`principal_name\`, \`principal_title\`) VALUES\n`;
      sql += campuses.map((cp) => `  (${escapeSql(cp.campus_id)}, ${escapeSql(cp.name)}, ${escapeSql(cp.code)}, ${escapeSql(cp.campus_type)}, ${escapeSql(cp.curriculum_system)}, ${escapeSql(cp.motto)}, ${escapeSql(cp.center_no)}, ${escapeSql(cp.address)}, ${escapeSql(cp.phone)}, ${escapeSql(cp.email)}, ${escapeSql(cp.principal_name)}, ${escapeSql(cp.principal_title)})`).join(',\n') + ';\n\n';
    }

    // Subject Assignments
    if (subjectAssignments.length > 0) {
      sql += `-- Table: subject_assignments\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `subject_assignments`;\n' : ''}INSERT INTO \`subject_assignments\` (\`assignment_id\`, \`teacher_id\`, \`class_id\`, \`subject_name\`, \`academic_year\`, \`campus_id\`) VALUES\n`;
      sql += subjectAssignments.map((sa) => `  (${sa.assignment_id}, ${sa.teacher_id}, ${sa.class_id}, ${escapeSql(sa.subject_name)}, ${escapeSql(sa.academic_year)}, ${escapeSql(sa.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Subjects
    if (subjects.length > 0) {
      sql += `-- Table: subjects\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `subjects`;\n' : ''}INSERT INTO \`subjects\` (\`subject_id\`, \`name\`, \`code\`, \`is_elective\`, \`department\`, \`campus_id\`) VALUES\n`;
      sql += subjects.map((sub) => `  (${escapeSql(sub.id)}, ${escapeSql(sub.name)}, ${escapeSql(sub.code)}, ${sub.is_elective ? 1 : 0}, ${escapeSql(sub.department)}, ${escapeSql(sub.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Exams
    if (exams.length > 0) {
      sql += `-- Table: exams\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `exams`;\n' : ''}INSERT INTO \`exams\` (\`exam_id\`, \`title\`, \`exam_type\`, \`class_id\`, \`subject\`, \`total_marks\`, \`passing_marks\`, \`exam_date\`, \`start_time\`, \`end_time\`, \`term\`, \`academic_year\`, \`campus_id\`) VALUES\n`;
      sql += exams.map((ex) => `  (${ex.exam_id}, ${escapeSql(ex.title)}, ${escapeSql(ex.exam_type)}, ${ex.class_id}, ${escapeSql(ex.subject)}, ${ex.total_marks}, ${ex.passing_marks}, ${escapeSql(ex.exam_date)}, ${escapeSql(ex.start_time)}, ${escapeSql(ex.end_time)}, ${escapeSql(ex.term)}, ${escapeSql(ex.academic_year)}, ${escapeSql(ex.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Exam Marks
    if (examMarks.length > 0) {
      sql += `-- Table: exam_marks\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `exam_marks`;\n' : ''}INSERT INTO \`exam_marks\` (\`exam_mark_id\`, \`exam_id\`, \`student_id\`, \`marks_obtained\`, \`grade\`, \`points\`, \`standard\`, \`remarks\`, \`campus_id\`) VALUES\n`;
      sql += examMarks.map((em) => `  (${em.exam_mark_id}, ${em.exam_id}, ${em.student_id}, ${em.marks_obtained}, ${escapeSql(em.grade)}, ${em.points}, ${escapeSql(em.standard)}, ${escapeSql(em.remarks)}, ${escapeSql(em.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Subject Scores
    if (subjectScores.length > 0) {
      sql += `-- Table: subject_scores\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `subject_scores`;\n' : ''}INSERT INTO \`subject_scores\` (\`score_id\`, \`student_id\`, \`subject_name\`, \`term\`, \`academic_year\`, \`did_not_sit\`, \`final_score\`, \`class_average\`, \`grade\`, \`points\`, \`standard\`, \`teacher_comment\`, \`campus_id\`) VALUES\n`;
      sql += subjectScores.map((sc) => `  (${escapeSql(sc.id)}, ${sc.student_id}, ${escapeSql(sc.subject_name)}, ${escapeSql(sc.term)}, ${escapeSql(sc.academic_year)}, ${sc.did_not_sit ? 1 : 0}, ${sc.final_score}, ${sc.class_average || 0}, ${escapeSql(sc.grade)}, ${sc.points}, ${escapeSql(sc.standard)}, ${escapeSql(sc.teacher_comment)}, ${escapeSql(sc.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Hostel Blocks
    if (hostelBlocks.length > 0) {
      sql += `-- Table: hostel_blocks\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `hostel_blocks`;\n' : ''}INSERT INTO \`hostel_blocks\` (\`block_id\`, \`name\`, \`code\`, \`gender\`, \`warden_name\`, \`total_capacity\`, \`campus_id\`) VALUES\n`;
      sql += hostelBlocks.map((hb) => `  (${escapeSql(hb.block_id)}, ${escapeSql(hb.name)}, ${escapeSql(hb.code)}, ${escapeSql(hb.gender)}, ${escapeSql(hb.warden_name)}, ${hb.total_capacity}, ${escapeSql(hb.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Hostel Allocations
    if (hostelAllocations.length > 0) {
      sql += `-- Table: hostel_allocations\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `hostel_allocations`;\n' : ''}INSERT INTO \`hostel_allocations\` (\`allocation_id\`, \`student_id\`, \`student_name\`, \`admission_no\`, \`class_name\`, \`block_id\`, \`block_name\`, \`room_number\`, \`bed_number\`, \`campus_id\`, \`status\`) VALUES\n`;
      sql += hostelAllocations.map((ha) => `  (${escapeSql(ha.allocation_id)}, ${ha.student_id}, ${escapeSql(ha.student_name)}, ${escapeSql(ha.admission_no)}, ${escapeSql(ha.class_name)}, ${escapeSql(ha.block_id)}, ${escapeSql(ha.block_name)}, ${escapeSql(ha.room_number)}, ${escapeSql(ha.bed_number)}, ${escapeSql(ha.campus_id || defaultDumpCampus)}, ${escapeSql(ha.status)})`).join(',\n') + ';\n\n';
    }

    // Meal Cards
    if (mealCards.length > 0) {
      sql += `-- Table: meal_cards\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `meal_cards`;\n' : ''}INSERT INTO \`meal_cards\` (\`card_id\`, \`card_number\`, \`student_id\`, \`student_name\`, \`admission_no\`, \`class_name\`, \`meal_plan\`, \`dietary_requirements\`, \`status\`, \`campus_id\`) VALUES\n`;
      sql += mealCards.map((mc) => `  (${escapeSql(mc.card_id)}, ${escapeSql(mc.card_number)}, ${mc.student_id}, ${escapeSql(mc.student_name)}, ${escapeSql(mc.admission_no)}, ${escapeSql(mc.class_name)}, ${escapeSql(mc.meal_plan)}, ${escapeSql(mc.dietary_requirements)}, ${escapeSql(mc.status)}, ${escapeSql(mc.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Transport Vehicles
    if (vehicles.length > 0) {
      sql += `-- Table: transport_vehicles\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `transport_vehicles`;\n' : ''}INSERT INTO \`transport_vehicles\` (\`vehicle_id\`, \`plate_number\`, \`model\`, \`capacity\`, \`driver_name\`, \`driver_phone\`, \`status\`, \`campus_id\`) VALUES\n`;
      sql += vehicles.map((v) => `  (${escapeSql(v.vehicle_id)}, ${escapeSql(v.plate_number)}, ${escapeSql(v.model)}, ${v.capacity}, ${escapeSql(v.driver_name)}, ${escapeSql(v.driver_phone)}, ${escapeSql(v.status)}, ${escapeSql(v.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Transport Routes
    if (routes.length > 0) {
      sql += `-- Table: transport_routes\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `transport_routes`;\n' : ''}INSERT INTO \`transport_routes\` (\`route_id\`, \`route_name\`, \`start_point\`, \`end_point\`, \`term_fee\`, \`assigned_vehicle_id\`, \`active\`, \`campus_id\`) VALUES\n`;
      sql += routes.map((rt) => `  (${escapeSql(rt.route_id)}, ${escapeSql(rt.route_name)}, ${escapeSql(rt.start_point)}, ${escapeSql(rt.end_point)}, ${rt.term_fee}, ${escapeSql(rt.assigned_vehicle_id)}, ${rt.active ? 1 : 0}, ${escapeSql(rt.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Notices
    if (notices.length > 0) {
      sql += `-- Table: notices\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `notices`;\n' : ''}INSERT INTO \`notices\` (\`notice_id\`, \`title\`, \`content\`, \`category\`, \`author_name\`, \`author_role\`, \`target_type\`, \`is_pinned\`, \`created_at\`, \`campus_id\`) VALUES\n`;
      sql += notices.map((nt) => `  (${escapeSql(nt.notice_id)}, ${escapeSql(nt.title)}, ${escapeSql(nt.content)}, ${escapeSql(nt.category)}, ${escapeSql(nt.author_name)}, ${escapeSql(nt.author_role)}, ${escapeSql(nt.target_type)}, ${nt.is_pinned ? 1 : 0}, ${escapeSql(nt.created_at)}, ${escapeSql(nt.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Calendar Events
    if (calendarEvents.length > 0) {
      sql += `-- Table: calendar_events\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `calendar_events`;\n' : ''}INSERT INTO \`calendar_events\` (\`event_id\`, \`title\`, \`start_date\`, \`end_date\`, \`event_type\`, \`description\`, \`is_national\`, \`campus_id\`) VALUES\n`;
      sql += calendarEvents.map((ce) => `  (${escapeSql(ce.event_id)}, ${escapeSql(ce.title)}, ${escapeSql(ce.start_date)}, ${escapeSql(ce.end_date)}, ${escapeSql(ce.event_type)}, ${escapeSql(ce.description)}, ${ce.is_national ? 1 : 0}, ${escapeSql(ce.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Learning Materials & Notes
    if (learningMaterials.length > 0) {
      sql += `-- Table: learning_materials\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `learning_materials`;\n' : ''}INSERT INTO \`learning_materials\` (\`material_id\`, \`title\`, \`description\`, \`type\`, \`subject\`, \`class_id\`, \`class_name\`, \`teacher_id\`, \`teacher_name\`, \`due_date\`, \`max_points\`, \`attachment_name\`, \`attachment_size\`, \`attachment_type\`, \`academic_year\`, \`term\`, \`created_at\`, \`campus_id\`) VALUES\n`;
      sql += learningMaterials.map((lm) => `  (${escapeSql(lm.material_id)}, ${escapeSql(lm.title)}, ${escapeSql(lm.description)}, ${escapeSql(lm.type)}, ${escapeSql(lm.subject)}, ${lm.class_id}, ${escapeSql(lm.class_name || '')}, ${lm.teacher_id}, ${escapeSql(lm.teacher_name)}, ${escapeSql(lm.due_date || null)}, ${lm.max_points || null}, ${escapeSql(lm.attachment_name || null)}, ${escapeSql(lm.attachment_size || null)}, ${escapeSql(lm.attachment_type || null)}, ${escapeSql(lm.academic_year || null)}, ${escapeSql(lm.term || null)}, ${escapeSql(lm.created_at)}, ${escapeSql(lm.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    // Homework Submissions
    if (homeworkSubmissions.length > 0) {
      sql += `-- Table: homework_submissions\n${effCampus === 'ALL' ? 'TRUNCATE TABLE `homework_submissions`;\n' : ''}INSERT INTO \`homework_submissions\` (\`submission_id\`, \`material_id\`, \`student_id\`, \`student_name\`, \`admission_no\`, \`submitted_at\`, \`submission_text\`, \`attachment_name\`, \`attachment_size\`, \`status\`, \`grade\`, \`score\`, \`teacher_feedback\`, \`campus_id\`) VALUES\n`;
      sql += homeworkSubmissions.map((hs) => `  (${escapeSql(hs.submission_id)}, ${escapeSql(hs.material_id)}, ${hs.student_id}, ${escapeSql(hs.student_name)}, ${escapeSql(hs.admission_no)}, ${escapeSql(hs.submitted_at)}, ${escapeSql(hs.submission_text || null)}, ${escapeSql(hs.attachment_name || null)}, ${escapeSql(hs.attachment_size || null)}, ${escapeSql(hs.status)}, ${escapeSql(hs.grade || null)}, ${hs.score ?? 'NULL'}, ${escapeSql(hs.teacher_feedback || null)}, ${escapeSql(hs.campus_id || defaultDumpCampus)})`).join(',\n') + ';\n\n';
    }

    sql += `SET FOREIGN_KEY_CHECKS = 1;\n-- End of Backup Dump\n`;
    return sql;
  }

  public resetToDefaults() {
    const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
    this.state = {
      users: clone(INITIAL_USERS),
      campuses: clone(INITIAL_CAMPUSES),
      campuses_migrated_single: true,
      active_campus_id: 'all',
      classes: clone(INITIAL_CLASSES),
      batches: clone(INITIAL_BATCHES),
      teachers: clone(INITIAL_TEACHERS),
      students: clone(INITIAL_STUDENTS),
      academic_years: clone(DEFAULT_ACADEMIC_YEARS),
      subject_assignments: clone(INITIAL_ASSIGNMENTS),
      attendance: clone(INITIAL_ATTENDANCE),
      marks: clone(INITIAL_MARKS),
      fees: clone(INITIAL_FEES),
      fee_structures: [],
      fee_transactions: [],
      fee_reminders: [],
      school_expenses: [],
      student_admissions: [],
      password_reset_requests: [],
      finance_settings: { ...DEFAULT_FINANCE_GATEWAY_SETTINGS },
      auto_sms_rules: { on_absent: false, on_fee_receipt: false },
      timetable: clone(INITIAL_TIMETABLE),
      exams: clone(INITIAL_EXAMS),
      exam_marks: clone(INITIAL_EXAM_MARKS),
      grading_scales: clone(DEFAULT_GRADING_SCALE),
      assessment_columns: clone(DEFAULT_ASSESSMENT_COLUMNS),
      result_lock: clone(DEFAULT_RESULT_LOCK),
      subjects: clone(DEFAULT_SUBJECTS),
      student_electives: clone(DEFAULT_ELECTIVE_ASSIGNMENTS),
      subject_scores: clone(DEFAULT_SUBJECT_SCORES),
      system_info: clone(DEFAULT_SYSTEM_INFO),
      vehicles: clone(DEFAULT_VEHICLES),
      routes: clone(DEFAULT_ROUTES),
      transport_assignments: clone(DEFAULT_TRANSPORT_ASSIGNMENTS),
      academic_pathways: clone(DEFAULT_ACADEMIC_PATHWAYS),
      subject_combinations: clone(DEFAULT_SUBJECT_COMBINATIONS),
      school_sections: clone(DEFAULT_SCHOOL_SECTIONS),
      graduation_records: clone(DEFAULT_GRADUATION_RECORDS),
      meal_cards: clone(INITIAL_MEAL_CARDS),
      meal_logs: clone(INITIAL_MEAL_LOGS),
      weekly_meal_marking: clone(INITIAL_WEEKLY_MEAL_MARKING),
      hostel_blocks: clone(INITIAL_HOSTEL_BLOCKS),
      hostel_rooms: clone(INITIAL_HOSTEL_ROOMS),
      hostel_allocations: clone(INITIAL_HOSTEL_ALLOCATIONS),
      exeat_permits: clone(INITIAL_EXEAT_PERMITS),
      calendar_events: clone(INITIAL_CALENDAR_EVENTS),
      notices: clone(INITIAL_NOTICES),
      learning_materials: clone(INITIAL_LEARNING_MATERIALS),
      homework_submissions: clone(INITIAL_HOMEWORK_SUBMISSIONS),
      online_exams: clone(DEFAULT_ONLINE_EXAMS),
      online_exam_submissions: [],
      syllabus_topics: cachedSyllabusModule ? clone(cachedSyllabusModule.DEFAULT_SYLLABUS_FOCUS_TOPICS) : [],
      student_topic_progress: cachedSyllabusModule ? clone(cachedSyllabusModule.DEFAULT_STUDENT_TOPIC_PROGRESS) : [],
      jolly_phonics_plans: [],
    };
    this.persist();
    this.ensureSyllabusDataLoaded();
    this.ensureZambiaPublicationsLoaded();
  }

  // --- ACADEMIC YEARS MANAGEMENT (YEAR -> SECTION -> CLASS -> PUPILS) ---
  public getAcademicYears(): AcademicYear[] {
    if (!this.state.academic_years || this.state.academic_years.length === 0) {
      this.state.academic_years = [...DEFAULT_ACADEMIC_YEARS];
      this.persist();
    }
    const scoped = this.scopeCollection(this.state.academic_years);
    return scoped;
  }

  public getActiveAcademicYear(): AcademicYear {
    const years = this.getAcademicYears();
    const active = years.find((y) => y.is_active);
    if (active) return active;
    const sysYear = this.getSystemInfo().academic_year;
    const matchSys = years.find((y) => y.year_name === sysYear);
    if (matchSys) return matchSys;
    return years[0] || DEFAULT_ACADEMIC_YEARS[0];
  }

  public setActiveAcademicYear(yearIdOrName: string): boolean {
    const prevTerm = this.getCurrentTerm();
    const years = this.getAcademicYears();
    const target = years.find((y) => y.year_id === yearIdOrName || y.year_name === yearIdOrName);
    if (!target) return false;

    const targetCampus = target.campus_id || this.getWriteCampusId();
    (this.state.academic_years || []).forEach((y) => {
      if (this.shouldAllowUnassignedRecords() || !y.campus_id || y.campus_id === targetCampus) {
        y.is_active = y.year_id === target.year_id;
        if (y.is_active) {
          y.status = 'active';
        }
      }
    });

    this.updateSystemInfo({
      academic_year: target.year_name,
      current_term: target.current_term,
    });
    void prevTerm;
    return true;
  }

  public addAcademicYear(data: Omit<AcademicYear, 'year_id' | 'created_at'> & { year_id?: string }): AcademicYear {
    const cleanName = data.year_name.trim();
    const yearId = data.year_id || `ay_${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
    const writeCampus = this.getWriteCampusId(data.campus_id);

    if (!Array.isArray(this.state.academic_years)) this.state.academic_years = [...DEFAULT_ACADEMIC_YEARS];

    if (data.is_active) {
      this.state.academic_years.forEach((y) => {
        if (this.shouldAllowUnassignedRecords() || !y.campus_id || y.campus_id === writeCampus) {
          y.is_active = false;
          if (y.status === 'active') y.status = 'completed';
        }
      });
      this.updateSystemInfo({
        academic_year: cleanName,
        current_term: data.current_term,
      });
    }

    const newYear: AcademicYear = {
      ...data,
      campus_id: writeCampus,
      year_name: cleanName,
      year_id: yearId,
      created_at: new Date().toISOString().split('T')[0],
    };

    this.state.academic_years.unshift(newYear);
    this.persist();
    return newYear;
  }

  public updateAcademicYear(yearId: string, updates: Partial<AcademicYear>): AcademicYear | null {
    if (!Array.isArray(this.state.academic_years)) this.state.academic_years = [...DEFAULT_ACADEMIC_YEARS];
    const idx = this.state.academic_years.findIndex((y) => y.year_id === yearId);
    if (idx === -1) return null;

    const effCampus = this.getEffectiveCampusFilter();
    const existing = this.state.academic_years[idx];
    if (effCampus !== 'ALL') {
      const allowed = existing.campus_id ? existing.campus_id === effCampus : this.shouldAllowUnassignedRecords();
      if (!allowed) return null;
    }

    const targetCampus = existing.campus_id || this.getWriteCampusId();
    const willBeActive = updates.is_active !== undefined ? updates.is_active : existing.is_active;
    if (updates.is_active) {
      this.state.academic_years.forEach((y) => {
        const sameTenant = !y.campus_id ? this.isPrimaryCampus(targetCampus) : y.campus_id === targetCampus;
        if (sameTenant && y.year_id !== yearId) {
          y.is_active = false;
        }
      });
    }

    this.state.academic_years[idx] = {
      ...existing,
      ...updates,
    };

    const updatedYear = this.state.academic_years[idx];
    if (willBeActive) {
      const nextTerm = updates.current_term || updatedYear.current_term;
      this.updateSystemInfo({
        ...(updatedYear.year_name ? { academic_year: updatedYear.year_name } : {}),
        ...(nextTerm ? { current_term: nextTerm } : {}),
      });
    } else {
      this.persist();
    }
    return updatedYear;
  }

  public deleteAcademicYear(yearId: string): boolean {
    if (!Array.isArray(this.state.academic_years)) return false;
    const effCampus = this.getEffectiveCampusFilter();
    const target = this.state.academic_years.find((y) => y.year_id === yearId);
    if (!target) return false;
    if (effCampus !== 'ALL') {
      const allowed = target.campus_id ? target.campus_id === effCampus : this.shouldAllowUnassignedRecords();
      if (!allowed) return false;
    }
    const prevCount = this.state.academic_years.length;
    this.state.academic_years = this.state.academic_years.filter((y) => y.year_id !== yearId);
    if (this.state.academic_years.length !== prevCount) {
      this.persist();
      return true;
    }
    return false;
  }

  // --- DYNAMIC DATA MANAGEMENT (ZERO CODE STORAGE) ---
  public clearSampleData(): void {
    this.clearAllDemoData();
  }

  public loadDemoData(): void {
    this.state.students = [...INITIAL_STUDENTS];
    this.state.classes = [...INITIAL_CLASSES];
    this.state.academic_years = [...DEFAULT_ACADEMIC_YEARS];
    this.state.attendance = [...INITIAL_ATTENDANCE];
    this.state.marks = [...INITIAL_MARKS];
    this.state.fees = [...INITIAL_FEES];
    this.state.exams = [...INITIAL_EXAMS];
    this.state.exam_marks = [...INITIAL_EXAM_MARKS];
    this.state.subject_scores = [...DEFAULT_SUBJECT_SCORES];
    this.state.transport_assignments = [...DEFAULT_TRANSPORT_ASSIGNMENTS];
    this.state.school_sections = [...DEFAULT_SCHOOL_SECTIONS];
    this.persist();
  }

  public exportDatabaseJSON(): string {
    return JSON.stringify(this.state, null, 2);
  }

  public importDatabaseJSON(jsonStr: string): { success: boolean; message: string; count?: number } {
    try {
      const rawParsed = JSON.parse(jsonStr);
      const parsed =
        rawParsed && typeof rawParsed === 'object' && rawParsed.data && typeof rawParsed.data === 'object'
          ? rawParsed.data
          : rawParsed;
      if (!parsed || typeof parsed !== 'object') {
        return { success: false, message: 'Invalid JSON format: root is not an object.' };
      }
      if (!Array.isArray(parsed.users) || !Array.isArray(parsed.classes)) {
        return { success: false, message: 'Missing mandatory database tables (users, classes).' };
      }
      this.state = this.normalizeStateNumbers({
        ...this.state,
        ...parsed,
        users: parsed.users,
        classes: parsed.classes,
        teachers: parsed.teachers || this.state.teachers,
        students: parsed.students || [],
        academic_years: parsed.academic_years || DEFAULT_ACADEMIC_YEARS,
        academic_pathways: parsed.academic_pathways || DEFAULT_ACADEMIC_PATHWAYS,
        school_sections: parsed.school_sections || DEFAULT_SCHOOL_SECTIONS,
      });
      this.persist();
      return {
        success: true,
        message: `Database successfully restored! Loaded ${(this.state.students || []).length} pupils, ${(this.state.classes || []).length} classes, and ${(this.state.academic_years || []).length} academic years.`,
        count: (this.state.students || []).length,
      };
    } catch (err: any) {
      return { success: false, message: `Failed to parse JSON file: ${err.message}` };
    }
  }

  public getState(): DbState {
    return { ...this.state };
  }

  public upsertAuthenticatedUser(serverUser: Partial<User> & { id: number; username: string; role: UserRole; email?: string }): User {
    this.suppressAutoSync = true;
    try {
      const existingIdx = this.state.users.findIndex((u) => u.id === Number(serverUser.id));
      const merged: User = {
        ...(existingIdx !== -1 ? this.state.users[existingIdx] : {}),
        id: Number(serverUser.id),
        username: serverUser.username,
        role: serverUser.role,
        email: serverUser.email || `${serverUser.username}@school.edu`,
        password_hash: existingIdx !== -1 ? this.state.users[existingIdx].password_hash : '',
        campus_id: serverUser.campus_id,
        privileges: serverUser.privileges,
        ...(serverUser.first_login !== undefined ? { first_login: serverUser.first_login } : {}),
        ...(serverUser.password_changed !== undefined ? { password_changed: serverUser.password_changed } : {}),
      };
      if (existingIdx !== -1) {
        this.state.users[existingIdx] = merged;
      } else {
        this.state.users.push(merged);
      }
      this.persist();
      return merged;
    } finally {
      this.suppressAutoSync = false;
    }
  }

  public applyPublicBranding(info: Partial<SystemInfo> | null | undefined): void {
    if (!info || typeof info !== 'object') return;
    this.suppressAutoSync = true;
    try {
      this.state.system_info = {
        ...this.state.system_info,
        ...(info.school_name ? { school_name: info.school_name } : {}),
        ...(info.motto ? { motto: info.motto } : {}),
        ...(info.logo_url !== undefined ? { logo_url: info.logo_url } : {}),
        ...(info.logo_removed !== undefined ? { logo_removed: Boolean(info.logo_removed) } : {}),
        ...(info.academic_year ? { academic_year: info.academic_year } : {}),
        ...(info.center_no ? { center_no: info.center_no } : {}),
      };
      this.persist();
    } finally {
      this.suppressAutoSync = false;
    }
  }

  public importFromMysqlData(data: any): void {
    if (!data || typeof data !== 'object') return;
    this.suppressAutoSync = true;
    try {
      if (Array.isArray(data.users) && data.users.length > 0) {
        this.state.users = data.users.map((u: any) => {
          return {
            ...u,
            id: Number(u.id),
            password_hash: u.password_hash || '',
          };
        });
      }
      if (data.system_info && typeof data.system_info === 'object') {
        const incomingSi = data.system_info;
        this.state.system_info = {
          ...this.state.system_info,
          ...incomingSi,
          report_layout_config: {
            ...(this.state.system_info.report_layout_config || {}),
            ...(incomingSi.report_layout_config && typeof incomingSi.report_layout_config === 'object'
              ? incomingSi.report_layout_config
              : {}),
          },
          marks_calculation_criteria: {
            ...(this.state.system_info.marks_calculation_criteria || {}),
            ...(incomingSi.marks_calculation_criteria && typeof incomingSi.marks_calculation_criteria === 'object'
              ? incomingSi.marks_calculation_criteria
              : {}),
          },
          class_marks_calculation_criteria:
            incomingSi.class_marks_calculation_criteria &&
            typeof incomingSi.class_marks_calculation_criteria === 'object'
              ? incomingSi.class_marks_calculation_criteria
              : this.state.system_info.class_marks_calculation_criteria,
          term_assessment_columns:
            incomingSi.term_assessment_columns && typeof incomingSi.term_assessment_columns === 'object'
              ? incomingSi.term_assessment_columns
              : this.state.system_info.term_assessment_columns,
          term_report_columns:
            incomingSi.term_report_columns && typeof incomingSi.term_report_columns === 'object'
              ? incomingSi.term_report_columns
              : this.state.system_info.term_report_columns,
          term_secondary_columns:
            incomingSi.term_secondary_columns && typeof incomingSi.term_secondary_columns === 'object'
              ? incomingSi.term_secondary_columns
              : this.state.system_info.term_secondary_columns,
          term_report_rows_config:
            incomingSi.term_report_rows_config && typeof incomingSi.term_report_rows_config === 'object'
              ? incomingSi.term_report_rows_config
              : this.state.system_info.term_report_rows_config,
        };
      }
      if (Array.isArray(data.campuses) && data.campuses.length > 0) {
        const removedSampleCampusIds = new Set(['campus_pri', 'campus_ece', 'campus_stem']);
        const nextCampuses = data.campuses_migrated_single
          ? data.campuses
          : data.campuses.filter((c: any) => !removedSampleCampusIds.has(c.campus_id));
        this.state.campuses = nextCampuses.length > 0 ? nextCampuses : [...INITIAL_CAMPUSES];
        this.state.campuses_migrated_single = true;
      }
      if (this.activeUserScope && !hasCrossCampusAuthority(this.activeUserScope)) {
        this.state.active_campus_id = resolveEffectiveCampusId(
          this.activeUserScope,
          null,
          this.state.campuses?.[0]?.campus_id || 'campus_sec'
        );
      } else if (data.active_campus_id) {
        const removedSampleCampusIds = new Set(['campus_pri', 'campus_ece', 'campus_stem']);
        this.state.active_campus_id = !data.campuses_migrated_single && removedSampleCampusIds.has(data.active_campus_id)
          ? 'all'
          : data.active_campus_id;
      }
      if (Array.isArray(data.academic_years) && data.academic_years.length > 0) {
        this.state.academic_years = data.academic_years;
      }
      if (Array.isArray(data.batches) && data.batches.length > 0) {
        this.state.batches = data.batches;
      }
      if (Array.isArray(data.classes) && data.classes.length > 0) {
        this.state.classes = data.classes;
      }
      if (Array.isArray(data.deleted_classes)) {
        this.state.deleted_classes = data.deleted_classes;
      }
      if (Array.isArray(data.teachers) && data.teachers.length > 0) {
        this.state.teachers = data.teachers;
      }
      if (Array.isArray(data.students)) {
        this.state.students = data.students;
      }
      if (Array.isArray(data.subject_assignments)) {
        this.state.subject_assignments = data.subject_assignments;
      }
      if (Array.isArray(data.attendance)) {
        this.state.attendance = data.attendance;
      }
      if (Array.isArray(data.marks)) {
        this.state.marks = data.marks;
      }
      if (Array.isArray(data.subject_scores)) {
        this.state.subject_scores = data.subject_scores;
      }
      if (Array.isArray(data.student_electives)) {
        this.state.student_electives = data.student_electives;
      }
      if (Array.isArray(data.subjects) && data.subjects.length > 0) {
        this.state.subjects = data.subjects;
      }
      if (Array.isArray(data.grading_scales) && data.grading_scales.length > 0) {
        this.state.grading_scales = data.grading_scales;
      }
      if (typeof data.assessment_columns_customized === 'boolean') {
        this.state.assessment_columns_customized = data.assessment_columns_customized;
      }
      if (Array.isArray(data.assessment_columns) && (data.assessment_columns.length > 0 || data.assessment_columns_customized)) {
        this.state.assessment_columns = data.assessment_columns;
      }
      if (data.result_lock && typeof data.result_lock === 'object') {
        this.state.result_lock = data.result_lock;
      }
      if (Array.isArray(data.fees)) {
        this.state.fees = data.fees;
      }
      if (Array.isArray(data.exams)) {
        this.state.exams = data.exams;
      }
      if (Array.isArray(data.exam_marks)) {
        this.state.exam_marks = data.exam_marks;
      }
      if (Array.isArray(data.timetable) && data.timetable.length > 0) {
        this.state.timetable = data.timetable;
      }
      if (Array.isArray(data.school_sections) && data.school_sections.length > 0) {
        this.state.school_sections = data.school_sections;
      }
      if (Array.isArray(data.academic_pathways) && data.academic_pathways.length > 0) {
        this.state.academic_pathways = data.academic_pathways;
      }
      if (Array.isArray(data.subject_combinations) && data.subject_combinations.length > 0) {
        this.state.subject_combinations = data.subject_combinations;
      }
      if (Array.isArray(data.graduation_records)) {
        this.state.graduation_records = data.graduation_records;
      }
      if (Array.isArray(data.vehicles) && data.vehicles.length > 0) {
        this.state.vehicles = data.vehicles;
      }
      if (Array.isArray(data.routes) && data.routes.length > 0) {
        this.state.routes = data.routes;
      }
      if (Array.isArray(data.transport_assignments)) {
        this.state.transport_assignments = data.transport_assignments;
      }
      if (Array.isArray(data.hostel_blocks) && data.hostel_blocks.length > 0) {
        this.state.hostel_blocks = data.hostel_blocks;
      }
      if (Array.isArray(data.hostel_rooms) && data.hostel_rooms.length > 0) {
        this.state.hostel_rooms = data.hostel_rooms;
      }
      if (Array.isArray(data.hostel_allocations)) {
        this.state.hostel_allocations = data.hostel_allocations;
      }
      if (Array.isArray(data.exeat_permits)) {
        this.state.exeat_permits = data.exeat_permits;
      }
      if (Array.isArray(data.meal_cards)) {
        this.state.meal_cards = data.meal_cards;
      }
      if (Array.isArray(data.meal_logs)) {
        this.state.meal_logs = data.meal_logs;
      }
      if (Array.isArray(data.weekly_meal_marking)) {
        this.state.weekly_meal_marking = data.weekly_meal_marking;
      }
      if (Array.isArray(data.notices)) {
        this.state.notices = data.notices;
      }
      if (Array.isArray(data.calendar_events) && data.calendar_events.length > 0) {
        this.state.calendar_events = data.calendar_events;
      }
      if (Array.isArray(data.learning_materials)) {
        this.state.learning_materials = data.learning_materials;
      }
      if (Array.isArray(data.homework_submissions)) {
        this.state.homework_submissions = data.homework_submissions;
      }
      if (Array.isArray(data.online_exams) && data.online_exams.length > 0) {
        this.state.online_exams = data.online_exams;
      }
      if (Array.isArray(data.online_exam_submissions)) {
        this.state.online_exam_submissions = data.online_exam_submissions;
      }
      if (Array.isArray(data.syllabus_topics) && data.syllabus_topics.length > 0) {
        this.state.syllabus_topics = data.syllabus_topics;
      }
      if (Array.isArray(data.student_topic_progress)) {
        this.state.student_topic_progress = data.student_topic_progress;
      }
      if (data.role_permissions && typeof data.role_permissions === 'object') {
        const baseDefaults = JSON.parse(JSON.stringify(DEFAULT_ROLE_PERMISSIONS)) as RolePermissionsConfig;
        const mergedRolePerms: RolePermissionsConfig = {
          ...baseDefaults,
          ...data.role_permissions,
        };
        (Object.keys(baseDefaults) as UserRole[]).forEach((r) => {
          mergedRolePerms[r] = { ...baseDefaults[r], ...(mergedRolePerms[r] || {}) };
        });
        this.state.role_permissions = mergedRolePerms;
      }
      if (data.student_remarks && typeof data.student_remarks === 'object' && !Array.isArray(data.student_remarks)) {
        this.state.student_remarks = data.student_remarks;
      }
      if (Array.isArray(data.zambia_publications) && data.zambia_publications.length > 0) {
        this.state.zambia_publications = data.zambia_publications;
      }
      if (Array.isArray(data.grade_resource_attachments)) {
        this.state.grade_resource_attachments = data.grade_resource_attachments;
      }
      if (Array.isArray(data.live_lessons)) {
        this.state.live_lessons = data.live_lessons;
      }
      if (Array.isArray(data.live_lesson_attendance)) {
        this.state.live_lesson_attendance = data.live_lesson_attendance;
      }
      if (Array.isArray(data.live_lesson_join_requests)) {
        this.state.live_lesson_join_requests = data.live_lesson_join_requests;
      }
      if (Array.isArray(data.password_reset_requests)) {
        this.state.password_reset_requests = data.password_reset_requests;
      }
      if (Array.isArray(data.login_audit_logs)) {
        this.state.login_audit_logs = data.login_audit_logs;
      }
      if (Array.isArray(data.result_download_logs)) {
        this.state.result_download_logs = data.result_download_logs;
      }
      if (Array.isArray(data.jolly_phonics_plans)) {
        this.state.jolly_phonics_plans = data.jolly_phonics_plans;
      }
      if (Array.isArray(data.student_admissions)) {
        this.state.student_admissions = data.student_admissions;
      }
      if (Array.isArray(data.fee_structures)) {
        this.state.fee_structures = data.fee_structures;
      }
      if (Array.isArray(data.fee_transactions)) {
        this.state.fee_transactions = data.fee_transactions;
      }
      if (Array.isArray(data.fee_reminders)) {
        this.state.fee_reminders = data.fee_reminders;
      }
      if (Array.isArray(data.staff_payroll_profiles)) {
        this.state.staff_payroll_profiles = data.staff_payroll_profiles;
      }
      if (Array.isArray(data.payslips)) {
        this.state.payslips = data.payslips;
      }
      if (data.finance_settings && typeof data.finance_settings === 'object') {
        this.state.finance_settings = {
          ...DEFAULT_FINANCE_GATEWAY_SETTINGS,
          ...data.finance_settings,
        };
      }
      if (Array.isArray(data.quickbooks_sync_logs)) {
        this.state.quickbooks_sync_logs = data.quickbooks_sync_logs;
      }
      if (Array.isArray(data.sms_campaigns)) {
        this.state.sms_campaigns = data.sms_campaigns;
      }
      if (Array.isArray(data.email_alerts)) {
        this.state.email_alerts = data.email_alerts;
      }
      if (Array.isArray(data.internal_messages)) {
        this.state.internal_messages = data.internal_messages;
      }
      if (Array.isArray(data.parent_teacher_messages)) {
        this.state.parent_teacher_messages = data.parent_teacher_messages;
      }
      if (Array.isArray(data.school_news)) {
        this.state.school_news = data.school_news;
      }
      if (Array.isArray(data.discussion_groups)) {
        this.state.discussion_groups = data.discussion_groups;
      }
      if (Array.isArray(data.discussion_posts)) {
        this.state.discussion_posts = data.discussion_posts;
      }
      if (Array.isArray(data.polls)) {
        this.state.polls = data.polls;
      }
      if (Array.isArray(data.event_reminders)) {
        this.state.event_reminders = data.event_reminders;
      }
      if (Array.isArray(data.shared_documents)) {
        this.state.shared_documents = data.shared_documents;
      }
      if (Array.isArray(data.school_tasks)) {
        this.state.school_tasks = data.school_tasks;
      }
      if (Array.isArray(data.communication_contacts)) {
        this.state.communication_contacts = data.communication_contacts;
      }
      if (Array.isArray(data.hr_departments) && data.hr_departments.length > 0) {
        this.state.hr_departments = data.hr_departments;
      }
      if (Array.isArray(data.hr_employees)) {
        this.state.hr_employees = data.hr_employees;
      }
      if (Array.isArray(data.hr_attendance)) {
        this.state.hr_attendance = data.hr_attendance;
      }
      if (Array.isArray(data.hr_leave_requests)) {
        this.state.hr_leave_requests = data.hr_leave_requests;
      }
      if (Array.isArray(data.fee_refunds)) {
        this.state.fee_refunds = data.fee_refunds;
      }
      if (Array.isArray(data.discipline_records)) {
        this.state.discipline_records = data.discipline_records;
      }
      if (Array.isArray(data.library_books) && data.library_books.length > 0) {
        this.state.library_books = data.library_books;
      }
      if (Array.isArray(data.library_loans)) {
        this.state.library_loans = data.library_loans;
      }
      if (Array.isArray(data.placement_records)) {
        this.state.placement_records = data.placement_records;
      }
      if (Array.isArray(data.inventory_items) && data.inventory_items.length > 0) {
        this.state.inventory_items = data.inventory_items;
      }
      if (Array.isArray(data.gallery_albums) && data.gallery_albums.length > 0) {
        this.state.gallery_albums = data.gallery_albums;
      }
      if (Array.isArray(data.school_expenses)) {
        this.state.school_expenses = data.school_expenses;
      }
      if (Array.isArray(data.mobile_money_verifications)) {
        this.state.mobile_money_verifications = data.mobile_money_verifications;
      }
      if (Array.isArray(data.term_rollover_logs)) {
        this.state.term_rollover_logs = data.term_rollover_logs;
      }
      // Record-level merge for concurrent multi-user collections so offline or parallel edits with newer updated_at win cleanly
      const mergeKeys: (keyof DbState)[] = [
        'classes',
        'teachers',
        'students',
        'subject_assignments',
        'attendance',
        'marks',
        'subject_scores',
        'exams',
        'exam_marks',
        'fees',
        'fee_transactions',
        'fee_adjustments',
        'fee_installment_plans',
        'timetable',
        'learning_materials',
        'homework_submissions',
        'online_exams',
        'online_exam_submissions',
        'student_admissions',
        'notices',
        'library_books',
        'library_loans',
        'meal_cards',
        'hostel_allocations',
        'discipline_records',
        'ptm_slots',
        'lesson_recordings',
        'mobile_money_verifications',
        'bank_reconciliation_lines',
        'clinic_medications',
        'clinic_visits',
        'pos_sales',
        'procurement_suppliers',
        'purchase_orders',
        'visitor_logs',
        'guardian_pickup_logs',
        'hardware_attendance_events',
        'transport_gps_pings',
        'zra_fiscal_invoices',
        'whatsapp_campaigns',
        'auto_alert_logs',
      ];
      const mergePayload: Record<string, any> = {};
      mergeKeys.forEach((k) => {
        if (Array.isArray(data[k])) {
          mergePayload[k] = data[k];
        }
      });
      if (Object.keys(mergePayload).length > 0) {
        this.state = mergeStateCollectionsRecordLevel(this.state, mergePayload);
      }
      if (data.auto_sms_rules && typeof data.auto_sms_rules === 'object') {
        this.state.auto_sms_rules = { ...(this.state.auto_sms_rules || {}), ...data.auto_sms_rules };
      }
      if (Array.isArray(data.ussd_session_logs)) {
        this.state.ussd_session_logs = data.ussd_session_logs;
      }
      this.ensureHrSeeded(false);
      if (data.shared_whiteboard && typeof data.shared_whiteboard === 'object') {
        this.state.shared_whiteboard = {
          authorized_for_students: Boolean(data.shared_whiteboard.authorized_for_students),
          allow_student_draw: Boolean(data.shared_whiteboard.allow_student_draw),
          authorized_by: data.shared_whiteboard.authorized_by,
          background: data.shared_whiteboard.background || 'blank',
          items: Array.isArray(data.shared_whiteboard.items) ? data.shared_whiteboard.items : [],
          updated_at: data.shared_whiteboard.updated_at,
        };
      }
      this.state.system_info = this.sanitizeLegacySystemInfo(this.state.system_info);
      this.state.campuses = (this.state.campuses || []).map((c) => this.sanitizeLegacyCampus(c));
      this.state.users = this.sanitizeLegacyUsersList(this.state.users || []);
      this.state.teachers = (this.state.teachers || []).map((t) => this.sanitizeLegacyTeacher(t));
      this.state.classes_migrated_v2 = true;
      this.state = this.normalizeStateNumbers(this.state);
      this.persist();
    } finally {
      this.suppressAutoSync = false;
    }
  }

  // --- USER PRIVILEGES MANAGEMENT ---
  public updateUserPrivileges(userId: number, privileges: Partial<UserPrivileges>): User | null {
    const idx = this.state.users.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    const current = this.state.users[idx].privileges || this.getDefaultPrivilegesForRole(this.state.users[idx].role);
    this.state.users[idx] = {
      ...this.state.users[idx],
      privileges: { ...current, ...privileges },
      updated_at: new Date().toISOString().split('T')[0],
    };
    this.persist();
    return this.state.users[idx];
  }

  public getDefaultPrivilegesForRole(role: UserRole): UserPrivileges {
    if (role === 'superadmin') return SUPERADMIN_DEFAULT_PRIVILEGES;
    if (role === 'admin') return ADMIN_DEFAULT_PRIVILEGES;
    if (role === 'headteacher') return HEADTEACHER_DEFAULT_PRIVILEGES;
    if (role === 'deputy_headteacher') return DEPUTY_HEADTEACHER_DEFAULT_PRIVILEGES;
    if (role === 'senior_teacher') return SENIOR_TEACHER_DEFAULT_PRIVILEGES;
    if (role === 'teacher') return TEACHER_DEFAULT_PRIVILEGES;
    if (role === 'parent') return PARENT_DEFAULT_PRIVILEGES;
    return STUDENT_DEFAULT_PRIVILEGES;
  }

  public getUserPrivileges(userId: number): UserPrivileges {
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) return STUDENT_DEFAULT_PRIVILEGES;
    if (user.privileges) return user.privileges;
    return this.getDefaultPrivilegesForRole(user.role);
  }

  public canUserManageAllSchools(user: User | null): boolean {
    if (!user) return false;
    if (user.role === 'superadmin') return true;
    const privs = this.getUserPrivileges(user.id);
    return !!privs.can_manage_all_schools;
  }

  public canUserAssignPrivileges(user: User | null): boolean {
    if (!user) return false;
    if (user.role === 'superadmin') return true;
    const privs = this.getUserPrivileges(user.id);
    return !!privs.can_assign_privileges;
  }

  public canAdminManageTeacherPermissions(user: User | null): boolean {
    if (!user) return false;
    if (user.role === 'superadmin' || user.role === 'admin') {
      return true;
    }
    const privs = this.getUserPrivileges(user.id);
    return !!privs.can_assign_privileges;
  }

  public getTeacherUser(teacherId: number): User | undefined {
    const teacher = this.state.teachers.find((t) => t.teacher_id === teacherId);
    if (!teacher) return undefined;
    return this.state.users.find((u) => u.id === teacher.user_id);
  }

  public getTeacherPrivileges(teacherId: number): UserPrivileges {
    const user = this.getTeacherUser(teacherId);
    const rolePerms = (this.getRolePermissions()['teacher'] || {}) as Partial<UserPrivileges>;
    if (!user) return { ...this.getDefaultPrivilegesForRole('teacher'), ...rolePerms };
    return {
      ...this.getDefaultPrivilegesForRole(user.role),
      ...((this.getRolePermissions()[user.role] || {}) as Partial<UserPrivileges>),
      ...(user.privileges || {}),
    };
  }

  public updateTeacherPrivileges(teacherId: number, privileges: Partial<UserPrivileges>): boolean {
    const user = this.getTeacherUser(teacherId);
    if (!user) return false;
    this.updateUserPrivileges(user.id, privileges);
    return true;
  }

  public resetTeacherPrivilegesToDefault(teacherId: number): boolean {
    const user = this.getTeacherUser(teacherId);
    if (!user) return false;
    const idx = this.state.users.findIndex((u) => u.id === user.id);
    if (idx === -1) return false;
    const prev = this.state.users[idx].privileges;
    this.state.users[idx] = {
      ...this.state.users[idx],
      privileges: {
        ...TEACHER_DEFAULT_PRIVILEGES,
        full_name: prev?.full_name || this.state.users[idx].username,
        password_changed: prev?.password_changed,
        first_login_acknowledged: prev?.first_login_acknowledged,
      },
      updated_at: new Date().toISOString().split('T')[0],
    };
    this.persist();
    return true;
  }

  public getTeacherAssignedDivisions(teacherId: number): SectionDivision[] {
    const teacher = this.state.teachers.find((t) => Number(t.teacher_id) === Number(teacherId));
    if (teacher?.section_division === 'ALL') {
      return ['ECE', 'PRIMARY', 'SECONDARY'];
    }
    if (
      teacher?.section_division === 'ECE' ||
      teacher?.section_division === 'PRIMARY' ||
      teacher?.section_division === 'SECONDARY'
    ) {
      return [teacher.section_division];
    }

    const divisions = new Set<SectionDivision>();
    this.getTeacherAssignedClassIds(teacherId).forEach((cid) => {
      const cls = this.state.classes.find((c) => c.class_id === cid);
      if (cls) {
        divisions.add(this.getClassDivision(cls));
      }
    });
    (this.state.school_sections || []).forEach((sec) => {
      if (Number(sec.head_teacher_id) === Number(teacherId) && sec.code) {
        const code = sec.code.toUpperCase().trim();
        if (code === 'ECE' || code === 'PRIMARY' || code === 'SECONDARY') {
          divisions.add(code);
        }
      }
    });
    return Array.from(divisions);
  }

  public getTeacherAssignedClassIds(teacherId: number): number[] {
    const teacher = this.state.teachers.find((t) => Number(t.teacher_id) === Number(teacherId));
    const explicitDiv =
      teacher?.section_division && teacher.section_division !== 'ALL'
        ? (String(teacher.section_division).toUpperCase().trim() as SectionDivision)
        : null;

    const classIds = new Set<number>();
    const addIfAllowed = (cid: number) => {
      if (explicitDiv && this.getClassDivision(cid) !== explicitDiv) return;
      classIds.add(Number(cid));
    };

    this.state.subject_assignments.forEach((sa) => {
      if (Number(sa.teacher_id) === Number(teacherId)) addIfAllowed(sa.class_id);
    });
    this.state.classes.forEach((c) => {
      if (Number(c.class_teacher_id) === Number(teacherId)) addIfAllowed(c.class_id);
    });
    this.state.timetable.forEach((t) => {
      if (Number(t.teacher_id) === Number(teacherId)) addIfAllowed(t.class_id);
    });
    return Array.from(classIds);
  }

  public getTeacherClasses(teacherId: number, campusId?: string): SchoolClass[] {
    const privs = this.getTeacherPrivileges(teacherId);
    const teacher = this.state.teachers.find((t) => Number(t.teacher_id) === Number(teacherId));
    if (!teacher) return [];

    let classes = this.getClasses();
    if (campusId && campusId !== 'all') {
      classes = classes.filter((c) => c.campus_id === campusId);
    }

    // Strict division separation: Primary teachers only see Primary, Secondary only Secondary, ECE only ECE
    const assignedDivisions = this.getTeacherAssignedDivisions(teacherId);
    if (teacher.section_division === 'ALL') {
      // Explicit cross-division coordinator
    } else if (teacher.section_division) {
      const targetDiv = String(teacher.section_division).toUpperCase().trim() as SectionDivision;
      classes = classes.filter((c) => this.getClassDivision(c) === targetDiv);
    } else if (assignedDivisions.length > 0) {
      classes = classes.filter((c) => assignedDivisions.includes(this.getClassDivision(c)));
    } else {
      return [];
    }

    if (privs.only_assigned_classes) {
      const assignedIds = this.getTeacherAssignedClassIds(teacherId);
      if (assignedIds.length > 0) {
        classes = classes.filter((c) => assignedIds.includes(c.class_id));
      } else {
        return [];
      }
    }
    return classes;
  }

  public canTeacherAccessClass(teacherId: number, classId: number): boolean {
    return this.getTeacherClasses(teacherId).some((c) => Number(c.class_id) === Number(classId));
  }

  public getTeacherStudents(teacherId: number): Student[] {
    const allowedClassIds = new Set(this.getTeacherClasses(teacherId).map((c) => Number(c.class_id)));
    return this.getStudents().filter((s) => s.class_id !== null && allowedClassIds.has(Number(s.class_id)));
  }

  public canTeacherAccessStudent(teacherId: number, studentId: number): boolean {
    const student = this.state.students.find((s) => Number(s.student_id) === Number(studentId));
    if (!student || student.class_id === null) return false;
    return this.canTeacherAccessClass(teacherId, student.class_id);
  }

  // --- TIMETABLE CREATION & MANAGEMENT ---
  public getTimetableSlots(classId?: number): TimetablePeriodSlot[] {
    const cls = classId !== undefined ? this.state.classes.find((c) => c.class_id === classId) : undefined;
    const campus = this.getActiveOrTargetCampus(cls?.campus_id);
    const classOverrides =
      classId !== undefined
        ? campus?.class_timetable_slots?.[classId] ??
          (!campus || this.isPrimaryCampus(campus.campus_id) ? this.state.system_info?.class_timetable_slots?.[classId] : undefined)
        : undefined;
    const campusSlots =
      campus?.timetable_slots && campus.timetable_slots.length > 0
        ? campus.timetable_slots
        : !campus || this.isPrimaryCampus(campus.campus_id)
        ? this.state.system_info?.timetable_slots
        : undefined;
    const raw =
      Array.isArray(classOverrides) && classOverrides.length > 0
        ? classOverrides
        : campusSlots && campusSlots.length > 0
        ? campusSlots
        : DEFAULT_TIMETABLE_SLOTS;
    return [...raw]
      .map((slot) => ({
        ...slot,
        period: Number(slot.period),
        slot_type: (slot.slot_type || 'lesson') as TimetableSlotType,
      }))
      .sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')) || a.period - b.period);
  }

  public saveTimetableSlots(slots: TimetablePeriodSlot[], classId?: number): TimetablePeriodSlot[] {
    const normalized = [...slots]
      .map((slot) => ({
        period: Number(slot.period),
        label: String(slot.label || `Period ${slot.period}`).trim(),
        start: String(slot.start || '08:00').trim(),
        end: String(slot.end || '08:45').trim(),
        slot_type: (slot.slot_type || 'lesson') as TimetableSlotType,
      }))
      .sort((a, b) => a.start.localeCompare(b.start) || a.period - b.period);

    const cls = classId !== undefined ? this.state.classes.find((c) => c.class_id === classId) : undefined;
    const campus = this.getActiveOrTargetCampus(cls?.campus_id);

    if (classId !== undefined) {
      if (campus) {
        const campusClassMap = { ...(campus.class_timetable_slots || {}) };
        campusClassMap[classId] = normalized;
        campus.class_timetable_slots = campusClassMap;
      }
      if (!campus || this.isPrimaryCampus(campus.campus_id)) {
        const existingClassMap = { ...(this.state.system_info?.class_timetable_slots || {}) };
        existingClassMap[classId] = normalized;
        this.state.system_info = {
          ...this.state.system_info,
          class_timetable_slots: existingClassMap,
        };
      }
    } else {
      if (campus) {
        campus.timetable_slots = normalized;
      }
      if (!campus || this.isPrimaryCampus(campus.campus_id)) {
        this.state.system_info = {
          ...this.state.system_info,
          timetable_slots: normalized,
        };
      }
    }
    this.persist();
    return normalized;
  }

  public addTimetableSlot(
    slot: Omit<TimetablePeriodSlot, 'period'> & { period?: number },
    classId?: number
  ): TimetablePeriodSlot[] {
    const current = this.getTimetableSlots(classId);
    const maxPeriod = Math.max(0, ...current.map((s) => Number(s.period) || 0));
    const nextPeriod =
      slot.period && !current.some((s) => s.period === Number(slot.period))
        ? Number(slot.period)
        : slot.slot_type === 'lesson'
        ? Math.max(0, ...current.filter((s) => s.slot_type === 'lesson').map((s) => s.period)) + 1
        : Math.max(100, maxPeriod) + 1;
    // Ensure uniqueness against all current periods
    const uniquePeriod = current.some((s) => s.period === nextPeriod) ? maxPeriod + 1 : nextPeriod;
    return this.saveTimetableSlots(
      [
        ...current,
        {
          period: uniquePeriod,
          label: slot.label.trim() || (slot.slot_type === 'lunch' ? 'Lunch Break' : slot.slot_type === 'break' ? 'Break' : `Period ${uniquePeriod}`),
          start: slot.start,
          end: slot.end,
          slot_type: slot.slot_type,
        },
      ],
      classId
    );
  }

  public removeTimetableSlot(period: number, classId?: number): TimetablePeriodSlot[] {
    const current = this.getTimetableSlots(classId);
    const next = current.filter((s) => Number(s.period) !== Number(period));
    if (classId !== undefined) {
      this.state.timetable = this.state.timetable.filter(
        (t) => !(t.class_id === classId && Number(t.period_number) === Number(period))
      );
    } else {
      const visibleClassIds = new Set(this.getClasses().map((c) => Number(c.class_id)));
      this.state.timetable = this.state.timetable.filter(
        (t) => !(visibleClassIds.has(Number(t.class_id)) && Number(t.period_number) === Number(period))
      );
    }
    return this.saveTimetableSlots(next, classId);
  }

  public resetTimetableSlots(classId?: number): TimetablePeriodSlot[] {
    const cls = classId !== undefined ? this.state.classes.find((c) => c.class_id === classId) : undefined;
    const campus = this.getActiveOrTargetCampus(cls?.campus_id);
    if (classId !== undefined) {
      if (campus?.class_timetable_slots) {
        const copy = { ...campus.class_timetable_slots };
        delete copy[classId];
        campus.class_timetable_slots = copy;
      }
      if ((!campus || this.isPrimaryCampus(campus.campus_id)) && this.state.system_info?.class_timetable_slots) {
        const copy = { ...this.state.system_info.class_timetable_slots };
        delete copy[classId];
        this.state.system_info = {
          ...this.state.system_info,
          class_timetable_slots: copy,
        };
      }
      this.persist();
      return this.getTimetableSlots(classId);
    }
    return this.saveTimetableSlots(DEFAULT_TIMETABLE_SLOTS);
  }

  public getAllTimetable(): TimetableEntry[] {
    const visibleClassIds = new Set(this.getClasses().map((c) => Number(c.class_id)));
    const campusFilter = this.getEffectiveCampusFilter();
    return this.state.timetable
      .filter((t) => campusFilter === 'ALL' || visibleClassIds.has(Number(t.class_id)) || t.campus_id === campusFilter)
      .map((t) => {
        const cls = this.state.classes.find((c) => c.class_id === t.class_id);
        return {
          ...t,
          campus_id: t.campus_id || cls?.campus_id,
          class_name: cls?.class_name || 'Class',
          section: cls?.section || '',
        };
      });
  }

  public addTimetableEntry(entry: Omit<TimetableEntry, 'timetable_id'>): TimetableEntry {
    const nextId = Math.max(0, ...this.state.timetable.map((t) => t.timetable_id)) + 1;
    const cls = this.state.classes.find((c) => c.class_id === entry.class_id);
    const newEntry: TimetableEntry = {
      ...entry,
      campus_id: this.getWriteCampusId(entry.campus_id || cls?.campus_id),
      timetable_id: nextId,
      class_name: cls?.class_name || 'Class',
      section: cls?.section || '',
    };
    this.state.timetable.push(newEntry);
    this.persist();
    return newEntry;
  }

  public updateTimetableEntry(id: number, updates: Partial<TimetableEntry>): TimetableEntry | null {
    const idx = this.state.timetable.findIndex((t) => t.timetable_id === id);
    if (idx === -1) return null;
    this.state.timetable[idx] = { ...this.state.timetable[idx], ...updates };
    this.persist();
    return this.state.timetable[idx];
  }

  public deleteTimetableEntry(id: number): boolean {
    const prevLen = this.state.timetable.length;
    this.state.timetable = this.state.timetable.filter((t) => t.timetable_id !== id);
    if (this.state.timetable.length !== prevLen) {
      this.persist();
      return true;
    }
    return false;
  }

  public clearClassTimetable(classId: number): void {
    this.state.timetable = this.state.timetable.filter((t) => t.class_id !== classId);
    this.persist();
  }

  public generateStandardTimetable(classId: number): TimetableEntry[] {
    this.clearClassTimetable(classId);
    const days: ('Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday')[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const lessonSlots = this.getTimetableSlots(classId).filter((s) => s.slot_type === 'lesson');
    const periods = lessonSlots.length > 0
      ? lessonSlots
      : DEFAULT_TIMETABLE_SLOTS.filter((s) => s.slot_type === 'lesson');
    const subjects = this.getClassSubjects(classId);
    const subList = subjects.length > 0 ? subjects.map((s) => s.name) : ['MATHEMATICS', 'ENGLISH', 'PHYSICS', 'CHEMISTRY', 'BIOLOGY', 'HISTORY', 'GEOGRAPHY'];
    const teachers = this.getTeachers();
    const cls = this.state.classes.find((c) => c.class_id === classId);
    const writeCampus = this.getWriteCampusId(cls?.campus_id);

    const generated: TimetableEntry[] = [];
    let subIdx = 0;
    days.forEach((day) => {
      periods.forEach((p) => {
        const subName = subList[subIdx % subList.length];
        const teacher = teachers[subIdx % teachers.length];
        subIdx++;
        const nextId = Math.max(0, ...this.state.timetable.map((t) => t.timetable_id), ...generated.map((g) => g.timetable_id)) + 1;
        generated.push({
          timetable_id: nextId,
          class_id: classId,
          campus_id: writeCampus,
          day_of_week: day,
          period_number: p.period,
          start_time: p.start,
          end_time: p.end,
          subject: subName,
          slot_type: 'lesson',
          room: cls?.room_number || 'Room 101',
          teacher_id: teacher?.teacher_id,
          teacher_name: teacher ? `${teacher.first_name} ${teacher.last_name}` : 'Faculty Instructor',
          class_name: cls?.class_name,
          section: cls?.section,
        });
      });
    });

    this.state.timetable.push(...generated);
    this.persist();
    return generated;
  }

  // --- LEARNER GRADUATION & PROMOTION ---
  public getGraduationRecords(): GraduationBatchRecord[] {
    return this.state.graduation_records || DEFAULT_GRADUATION_RECORDS;
  }

  public promoteLearners(params: {
    studentIds: number[];
    fromClassId: number;
    targetClassId: number;
    academicYear: string;
    performedBy: string;
  }): { success: boolean; count: number; record?: GraduationBatchRecord } {
    const fromCls = this.state.classes.find((c) => c.class_id === params.fromClassId);
    const targetCls = this.state.classes.find((c) => c.class_id === params.targetClassId);
    if (!targetCls) return { success: false, count: 0 };

    const promotedNames: string[] = [];
    params.studentIds.forEach((sId) => {
      const idx = this.state.students.findIndex((s) => s.student_id === sId);
      if (idx !== -1) {
        this.state.students[idx].class_id = params.targetClassId;
        this.state.students[idx].status = 'promoted';
        promotedNames.push(`${this.state.students[idx].first_name} ${this.state.students[idx].last_name}`);
      }
    });

    const newRecord: GraduationBatchRecord = {
      record_id: `grad_${Date.now()}`,
      academic_year: params.academicYear,
      from_class_id: params.fromClassId,
      from_class_name: fromCls ? `${fromCls.class_name} (${fromCls.section})` : 'Class',
      action_type: 'promoted',
      target_class_id: params.targetClassId,
      target_class_name: `${targetCls.class_name} (${targetCls.section})`,
      students_count: promotedNames.length,
      student_names: promotedNames,
      performed_by: params.performedBy,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      notes: `Promoted ${promotedNames.length} students to ${targetCls.class_name} for academic session ${params.academicYear}.`,
    };

    if (!this.state.graduation_records) this.state.graduation_records = [];
    this.state.graduation_records.unshift(newRecord);
    this.persist();
    return { success: true, count: promotedNames.length, record: newRecord };
  }

  public graduateLearners(params: {
    studentIds: number[];
    fromClassId: number;
    graduationYear: string;
    honors?: string;
    performedBy: string;
  }): { success: boolean; count: number; record?: GraduationBatchRecord } {
    const fromCls = this.state.classes.find((c) => c.class_id === params.fromClassId);
    const graduatedNames: string[] = [];
    params.studentIds.forEach((sId) => {
      const idx = this.state.students.findIndex((s) => s.student_id === sId);
      if (idx !== -1) {
        this.state.students[idx].status = 'graduated';
        this.state.students[idx].graduation_year = params.graduationYear;
        this.state.students[idx].graduated_at = new Date().toISOString().split('T')[0];
        if (params.honors) this.state.students[idx].graduation_honors = params.honors;
        graduatedNames.push(`${this.state.students[idx].first_name} ${this.state.students[idx].last_name}`);
      }
    });

    const newRecord: GraduationBatchRecord = {
      record_id: `alumni_${Date.now()}`,
      academic_year: params.graduationYear,
      from_class_id: params.fromClassId,
      from_class_name: fromCls ? `${fromCls.class_name} (${fromCls.section})` : 'Final Senior Grade',
      action_type: 'graduated',
      students_count: graduatedNames.length,
      student_names: graduatedNames,
      performed_by: params.performedBy,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      notes: `Conferred official alumni graduation status to ${graduatedNames.length} candidates. Honors: ${params.honors || 'Standard Certificate'}`,
    };

    if (!this.state.graduation_records) this.state.graduation_records = [];
    this.state.graduation_records.unshift(newRecord);
    this.persist();
    return { success: true, count: graduatedNames.length, record: newRecord };
  }

  // --- SCHOOL SECTIONS (ECE, PRIMARY, SECONDARY) ---
  public getSchoolSections(): SchoolSection[] {
    const sections = this.scopeCollection(this.state.school_sections || DEFAULT_SCHOOL_SECTIONS);
    const scopedClasses = this.getClasses();
    return sections.map((sec) => {
      const linkedClasses = scopedClasses.filter(
        (c) => c.section_division === sec.code || (sec.class_ids && sec.class_ids.includes(c.class_id))
      );
      const studentCount = linkedClasses.reduce((sum, c) => sum + (c.total_students || 0), 0);
      return {
        ...sec,
        class_ids: linkedClasses.map((c) => c.class_id),
        student_count: studentCount,
      };
    });
  }

  public createSchoolSection(data: Omit<SchoolSection, 'section_id'>): SchoolSection {
    const nextId = `sec_${data.code.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
    const newSection: SchoolSection = {
      ...data,
      campus_id: this.getWriteCampusId(data.campus_id),
      section_id: nextId,
      created_at: new Date().toISOString().split('T')[0],
    };
    if (!this.state.school_sections) this.state.school_sections = [...DEFAULT_SCHOOL_SECTIONS];
    this.state.school_sections.push(newSection);
    this.persist();
    return newSection;
  }

  public updateSchoolSection(sectionId: string, updates: Partial<SchoolSection>): SchoolSection | null {
    if (!this.state.school_sections) this.state.school_sections = [...DEFAULT_SCHOOL_SECTIONS];
    const idx = this.state.school_sections.findIndex((s) => s.section_id === sectionId);
    if (idx === -1) return null;
    this.state.school_sections[idx] = {
      ...this.state.school_sections[idx],
      ...updates,
    };
    this.persist();
    return this.state.school_sections[idx];
  }

  public deleteSchoolSection(sectionId: string): boolean {
    if (!this.state.school_sections) this.state.school_sections = [...DEFAULT_SCHOOL_SECTIONS];
    const prev = this.state.school_sections.length;
    this.state.school_sections = this.state.school_sections.filter((s) => s.section_id !== sectionId);
    if (this.state.school_sections.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  public assignClassToSection(classId: number, sectionDivision: 'ECE' | 'PRIMARY' | 'SECONDARY' | string): boolean {
    const idx = this.state.classes.findIndex((c) => c.class_id === classId);
    if (idx === -1) return false;
    this.state.classes[idx].section_division = sectionDivision;
    this.persist();
    return true;
  }

  public executeCustomQuery(query: string): { columns: string[]; rows: Record<string, unknown>[]; rowCount: number; message?: string } {
    const q = query.trim().toLowerCase();
    
    if (q.startsWith('select')) {
      let targetTable = '';
      if (q.includes('from users')) targetTable = 'users';
      else if (q.includes('from students')) targetTable = 'students';
      else if (q.includes('from teachers')) targetTable = 'teachers';
      else if (q.includes('from classes')) targetTable = 'classes';
      else if (q.includes('from attendance')) targetTable = 'attendance';
      else if (q.includes('from marks')) targetTable = 'marks';
      else if (q.includes('from fees')) targetTable = 'fees';
      else if (q.includes('from exams')) targetTable = 'exams';
      else if (q.includes('from exam_marks')) targetTable = 'exam_marks';
      else if (q.includes('from subject_assignments')) targetTable = 'subject_assignments';
      else if (q.includes('from timetable')) targetTable = 'timetable';

      if (targetTable) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rawData = (this.state as any)[targetTable] as Record<string, unknown>[];
        if (rawData && rawData.length > 0) {
          const columns = Object.keys(rawData[0]);
          return { columns, rows: rawData, rowCount: rawData.length, message: `Query returned ${rawData.length} rows from \`${targetTable}\`.` };
        }
        return { columns: [], rows: [], rowCount: 0, message: `Table \`${targetTable}\` is currently empty.` };
      }
      return { columns: ['Error'], rows: [{ Error: 'Table not recognized. Available tables: users, students, teachers, classes, attendance, marks, fees, timetable.' }], rowCount: 0 };
    }

    if (q.startsWith('show tables')) {
      const tables = ['users', 'classes', 'teachers', 'students', 'subject_assignments', 'attendance', 'marks', 'fees', 'timetable'];
      return {
        columns: ['Tables_in_school_management_db'],
        rows: tables.map((t) => ({ Tables_in_school_management_db: t })),
        rowCount: tables.length,
        message: '9 tables in database school_management_db',
      };
    }

    return {
      columns: ['Result'],
      rows: [{ Result: 'Statement parsed successfully in simulator sandbox.' }],
      rowCount: 1,
      message: 'Executed mock SQL query in browser sandbox.',
    };
  }

  // --- MEAL CARDS MANAGEMENT ---
  public getMealCards(campusId?: string): MealCard[] {
    const list = this.state.meal_cards || [];
    if (!campusId || campusId === 'all') return [...list];
    return list.filter((c) => !c.campus_id || c.campus_id === campusId);
  }

  public getMealCardById(cardId: string): MealCard | undefined {
    return (this.state.meal_cards || []).find((c) => c.card_id === cardId || c.card_number === cardId);
  }

  public getMealCardByStudentId(studentId: number): MealCard | undefined {
    return (this.state.meal_cards || []).find((c) => c.student_id === studentId);
  }

  public issueMealCard(card: Omit<MealCard, 'card_id'>): MealCard {
    const card_id = `MC-2026-${String(Date.now()).slice(-4)}`;
    const newCard: MealCard = {
      ...card,
      card_id,
    };
    this.state.meal_cards = [newCard, ...(this.state.meal_cards || [])];
    this.persist();
    return newCard;
  }

  public updateMealCard(cardId: string, updates: Partial<MealCard>): MealCard | null {
    const idx = (this.state.meal_cards || []).findIndex((c) => c.card_id === cardId);
    if (idx === -1) return null;
    this.state.meal_cards[idx] = { ...this.state.meal_cards[idx], ...updates };
    this.persist();
    return this.state.meal_cards[idx];
  }

  public deleteMealCard(cardId: string): void {
    this.state.meal_cards = (this.state.meal_cards || []).filter((c) => c.card_id !== cardId);
    this.persist();
  }

  public getMealLogs(campusId?: string): MealLog[] {
    const list = this.state.meal_logs || [];
    if (!campusId || campusId === 'all') return [...list];
    return list.filter((l) => !l.campus_id || l.campus_id === campusId);
  }

  public logMealServing(log: Omit<MealLog, 'log_id' | 'timestamp'>): MealLog {
    const now = new Date();
    const timestamp = now.toISOString().replace('T', ' ').slice(0, 19);
    const newLog: MealLog = {
      ...log,
      log_id: `ML-${Date.now().toString().slice(-5)}`,
      timestamp,
    };
    this.state.meal_logs = [newLog, ...(this.state.meal_logs || [])];
    this.persist();
    return newLog;
  }

  // --- WEEKLY MEAL ATTENDANCE MARKING ---
  public getWeeklyMealMarkings(weekStart?: string): WeeklyMealMarkingRecord[] {
    const list = this.state.weekly_meal_marking || [];
    if (!weekStart) return [...list];
    return list.filter((r) => r.week_start === weekStart);
  }

  public getWeeklyMealMarkingForCard(weekStart: string, cardId: string): WeeklyMealMarkingRecord | undefined {
    return (this.state.weekly_meal_marking || []).find((r) => r.week_start === weekStart && r.card_id === cardId);
  }

  public updateWeeklyMealMarking(
    weekStart: string,
    cardId: string,
    studentId: number,
    days: { mon: boolean; tue: boolean; wed: boolean; thu: boolean; fri: boolean; sat?: boolean; sun?: boolean },
    markedBy?: string
  ): WeeklyMealMarkingRecord {
    if (!this.state.weekly_meal_marking) {
      this.state.weekly_meal_marking = [];
    }

    const idx = this.state.weekly_meal_marking.findIndex((r) => r.week_start === weekStart && r.card_id === cardId);
    const updatedRecord: WeeklyMealMarkingRecord = {
      record_id: idx !== -1 ? this.state.weekly_meal_marking[idx].record_id : `WMR-${weekStart}-${String(Date.now()).slice(-4)}`,
      week_start: weekStart,
      card_id: cardId,
      student_id: studentId,
      days: { ...days },
      marked_by: markedBy || 'Duty Warden / Dining Hall Server',
      updated_at: new Date().toISOString(),
    };

    if (idx !== -1) {
      this.state.weekly_meal_marking[idx] = updatedRecord;
    } else {
      this.state.weekly_meal_marking.push(updatedRecord);
    }

    this.persist();
    return updatedRecord;
  }

  public bulkSaveWeeklyMealMarkings(records: WeeklyMealMarkingRecord[]): void {
    if (!this.state.weekly_meal_marking) {
      this.state.weekly_meal_marking = [];
    }
    for (const rec of records) {
      const idx = this.state.weekly_meal_marking.findIndex((r) => r.week_start === rec.week_start && r.card_id === rec.card_id);
      if (idx !== -1) {
        this.state.weekly_meal_marking[idx] = { ...rec, updated_at: new Date().toISOString() };
      } else {
        this.state.weekly_meal_marking.push({ ...rec, updated_at: new Date().toISOString() });
      }
    }
    this.persist();
  }

  // --- HOSTEL & BOARDING MANAGEMENT ---
  public getHostelBlocks(campusId?: string): HostelBlock[] {
    const list = this.state.hostel_blocks || [];
    if (!campusId || campusId === 'all') return [...list];
    return list.filter((b) => !b.campus_id || b.campus_id === campusId);
  }

  public addHostelBlock(block: Omit<HostelBlock, 'block_id'>): HostelBlock {
    const block_id = `HB-${Date.now().toString().slice(-4)}`;
    const newBlock: HostelBlock = { ...block, block_id };
    this.state.hostel_blocks = [...(this.state.hostel_blocks || []), newBlock];
    this.persist();
    return newBlock;
  }

  public updateHostelBlock(blockId: string, updates: Partial<HostelBlock>): HostelBlock | null {
    const idx = (this.state.hostel_blocks || []).findIndex((b) => b.block_id === blockId);
    if (idx === -1) return null;
    this.state.hostel_blocks[idx] = { ...this.state.hostel_blocks[idx], ...updates };
    this.persist();
    return this.state.hostel_blocks[idx];
  }

  public deleteHostelBlock(blockId: string): void {
    this.state.hostel_blocks = (this.state.hostel_blocks || []).filter((b) => b.block_id !== blockId);
    this.persist();
  }

  public getHostelRooms(blockId?: string): HostelRoom[] {
    const list = this.state.hostel_rooms || [];
    if (!blockId || blockId === 'all') return [...list];
    return list.filter((r) => r.block_id === blockId);
  }

  public addHostelRoom(room: Omit<HostelRoom, 'room_id'>): HostelRoom {
    const room_id = `HR-${Date.now().toString().slice(-4)}`;
    const newRoom: HostelRoom = { ...room, room_id };
    this.state.hostel_rooms = [...(this.state.hostel_rooms || []), newRoom];
    this.persist();
    return newRoom;
  }

  public getHostelAllocations(campusId?: string): HostelAllocation[] {
    const list = this.state.hostel_allocations || [];
    if (!campusId || campusId === 'all') return [...list];
    return list.filter((a) => !a.campus_id || a.campus_id === campusId);
  }

  public allocateBed(allocation: Omit<HostelAllocation, 'allocation_id'>): HostelAllocation {
    const allocation_id = `HA-2026-${Date.now().toString().slice(-4)}`;
    const newAlloc: HostelAllocation = { ...allocation, allocation_id };
    this.state.hostel_allocations = [newAlloc, ...(this.state.hostel_allocations || [])];

    // Mark bed occupied in rooms
    const rooms = this.state.hostel_rooms || [];
    const rIdx = rooms.findIndex((r) => r.block_id === allocation.block_id && r.room_number === allocation.room_number);
    if (rIdx !== -1) {
      const bIdx = rooms[rIdx].beds.findIndex((b) => b.bed_number === allocation.bed_number);
      if (bIdx !== -1) {
        rooms[rIdx].beds[bIdx].status = 'occupied';
        rooms[rIdx].beds[bIdx].student_id = allocation.student_id;
        rooms[rIdx].beds[bIdx].student_name = allocation.student_name;
        rooms[rIdx].beds[bIdx].admission_no = allocation.admission_no;
        rooms[rIdx].beds[bIdx].class_name = allocation.class_name;
      }
    }
    this.persist();
    return newAlloc;
  }

  public vacateBed(allocationId: string): void {
    const alloc = (this.state.hostel_allocations || []).find((a) => a.allocation_id === allocationId);
    if (alloc) {
      // Mark vacant in rooms
      const rooms = this.state.hostel_rooms || [];
      const rIdx = rooms.findIndex((r) => r.block_id === alloc.block_id && r.room_number === alloc.room_number);
      if (rIdx !== -1) {
        const bIdx = rooms[rIdx].beds.findIndex((b) => b.bed_number === alloc.bed_number);
        if (bIdx !== -1) {
          rooms[rIdx].beds[bIdx].status = 'vacant';
          delete rooms[rIdx].beds[bIdx].student_id;
          delete rooms[rIdx].beds[bIdx].student_name;
          delete rooms[rIdx].beds[bIdx].admission_no;
          delete rooms[rIdx].beds[bIdx].class_name;
        }
      }
      this.state.hostel_allocations = this.state.hostel_allocations.filter((a) => a.allocation_id !== allocationId);
      this.persist();
    }
  }

  public getExeatPermits(): ExeatPermit[] {
    return [...(this.state.exeat_permits || [])];
  }

  public issueExeatPermit(permit: Omit<ExeatPermit, 'exeat_id' | 'created_at'>): ExeatPermit {
    const exeat_id = `EXT-2026-${Date.now().toString().slice(-4)}`;
    const created_at = new Date().toISOString().split('T')[0];
    const newPermit: ExeatPermit = { ...permit, exeat_id, created_at };
    this.state.exeat_permits = [newPermit, ...(this.state.exeat_permits || [])];
    this.persist();
    return newPermit;
  }

  public updateExeatStatus(exeatId: string, status: ExeatPermit['status']): void {
    const idx = (this.state.exeat_permits || []).findIndex((e) => e.exeat_id === exeatId);
    if (idx !== -1) {
      this.state.exeat_permits[idx].status = status;
      this.persist();
    }
  }

  // --- SCHOOL FACILITIES MANAGEMENT (SUPERADMIN CONTROL) ---
  public getFacilities(): SchoolFacilities {
    return (
      this.state.system_info?.facilities || {
        has_transport: true,
        has_meals: true,
        has_boarding: true,
      }
    );
  }

  public updateFacilities(facilities: SchoolFacilities): void {
    if (!this.state.system_info) {
      this.state.system_info = { ...DEFAULT_SYSTEM_INFO };
    }
    this.state.system_info.facilities = { ...facilities };
    this.persist();
  }

  // --- TEACHER WORKLOAD & ASSIGNMENTS VALIDATION ---
  public getAssignedClassesForTeacher(teacherId: number): SchoolClass[] {
    return this.getTeacherClasses(teacherId);
  }

  public getAssignedSubjectsForTeacher(teacherId: number, classId?: number): string[] {
    let list = this.state.subject_assignments.filter((sa) => sa.teacher_id === teacherId);
    if (classId) {
      list = list.filter((sa) => sa.class_id === classId);
    }
    const subjects = Array.from(new Set(list.map((sa) => sa.subject_name.toUpperCase())));
    if (subjects.length === 0) {
      // Fallback to teacher profile main subject if any
      const teacher = this.state.teachers.find((t) => t.teacher_id === teacherId);
      if (teacher?.subject) return [teacher.subject.toUpperCase()];
    }
    return subjects;
  }

  public isTeacherAssignedToClassAndSubject(teacherId: number, classId: number, subjectName: string): boolean {
    const subUpper = subjectName.toUpperCase();
    return this.state.subject_assignments.some(
      (sa) => sa.teacher_id === teacherId && sa.class_id === classId && sa.subject_name.toUpperCase() === subUpper
    );
  }

  // --- SCHOOL & NATIONAL CALENDAR MANAGEMENT (LINKED TO SYSTEM TERMS & DATES) ---
  public getCalendarEvents(): SchoolCalendarEvent[] {
    return this.scopeCollection(this.state.calendar_events || [], true).sort((a, b) =>
      a.start_date.localeCompare(b.start_date)
    );
  }

  public syncNextTermDateFromCalendar(persistChange = false): string | undefined {
    const events = this.getCalendarEvents();
    const currentTermKey = this.normalizeTermKey(this.getCurrentTerm());
    const currentCloseEvt = events.find(
      (e) =>
        e.event_type === 'term_dates' &&
        this.normalizeTermKey(e.term_label || '') === currentTermKey &&
        /clos|recess|end/i.test(e.title)
    );
    const currentOpenEvt = events.find(
      (e) =>
        e.event_type === 'term_dates' &&
        this.normalizeTermKey(e.term_label || '') === currentTermKey &&
        /open|resum|begin/i.test(e.title)
    );
    const refDate = currentCloseEvt?.start_date || currentOpenEvt?.start_date || '';
    const upcomingOpen = events.find(
      (e) =>
        e.event_type === 'term_dates' &&
        /open|resum|begin/i.test(e.title) &&
        this.normalizeTermKey(e.term_label || '') !== currentTermKey &&
        (!refDate || e.start_date > refDate)
    );
    if (upcomingOpen?.start_date) {
      const d = new Date(`${upcomingOpen.start_date}T00:00:00`);
      const formatted = Number.isNaN(d.getTime())
        ? upcomingOpen.start_date
        : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      const activeCampus = this.getActiveOrTargetCampus();
      const changed = (activeCampus?.next_term_begins ?? this.state.system_info?.next_term_begins) !== formatted;
      if (activeCampus) {
        activeCampus.next_term_begins = formatted;
      }
      if (!activeCampus || this.isPrimaryCampus(activeCampus.campus_id)) {
        this.state.system_info = {
          ...this.state.system_info,
          next_term_begins: formatted,
        };
      }
      if (persistChange && changed) {
        this.persist();
      }
      return formatted;
    }
    return this.getSystemInfo().next_term_begins;
  }

  public getTermScheduleFromCalendar(termLabel?: string): {
    term: string;
    openingDate?: string;
    closingDate?: string;
    midtermBreak?: { start: string; end: string; title: string };
    examPeriod?: { start: string; end: string; title: string };
  } {
    const targetTerm = termLabel || this.getCurrentTerm();
    const targetKey = this.normalizeTermKey(targetTerm);
    const events = this.getCalendarEvents().filter(
      (e) => this.normalizeTermKey(e.term_label || '') === targetKey
    );
    const openingEvt = events.find(
      (e) => e.event_type === 'term_dates' && /open|resum|begin/i.test(e.title)
    );
    const closingEvt = events.find(
      (e) => e.event_type === 'term_dates' && /clos|recess|end/i.test(e.title)
    );
    const midtermEvt = events.find((e) => e.event_type === 'midterm_break');
    const examEvt = events.find((e) => e.event_type === 'exam_period');
    return {
      term: targetTerm,
      openingDate: openingEvt?.start_date,
      closingDate: closingEvt?.start_date,
      midtermBreak: midtermEvt
        ? { start: midtermEvt.start_date, end: midtermEvt.end_date, title: midtermEvt.title }
        : undefined,
      examPeriod: examEvt
        ? { start: examEvt.start_date, end: examEvt.end_date, title: examEvt.title }
        : undefined,
    };
  }

  public getCalendarTermRoadmap(): Array<{
    term_label: string;
    opening_date?: string;
    closing_date?: string;
    exam_window?: string;
    event_count: number;
    is_active: boolean;
  }> {
    const events = this.getCalendarEvents();
    const activeTermKey = this.normalizeTermKey(this.getCurrentTerm());
    const map = new Map<string, SchoolCalendarEvent[]>();

    events.forEach((ev) => {
      const label = (ev.term_label || '').trim();
      if (!label) return;
      const key = this.normalizeTermKey(label);
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    });

    const activeTermRaw = this.getCurrentTerm();
    if (activeTermRaw && !map.has(activeTermKey)) {
      map.set(activeTermKey, []);
    }

    return Array.from(map.entries()).map(([key, list]) => {
      const label = list[0]?.term_label || activeTermRaw;
      const openEvt = list.find((e) => e.event_type === 'term_dates' && /open|resum|begin/i.test(e.title));
      const closeEvt = list.find((e) => e.event_type === 'term_dates' && /clos|recess|end/i.test(e.title));
      const examEvt = list.find((e) => e.event_type === 'exam_period');
      return {
        term_label: label,
        opening_date: openEvt?.start_date,
        closing_date: closeEvt?.start_date,
        exam_window: examEvt ? `${examEvt.start_date} to ${examEvt.end_date}` : undefined,
        event_count: list.length,
        is_active: key === activeTermKey,
      };
    });
  }

  public syncSystemScheduleToCalendar(options?: {
    yearName?: string;
    currentTerm?: string;
    nextTermBegins?: string;
    skipPersist?: boolean;
  }): { synced: number } {
    if (!this.state.calendar_events) this.state.calendar_events = [];
    const activeYear = this.getActiveAcademicYear();
    const sysInfo = this.getSystemInfo();
    const currentTerm = (options?.currentTerm || sysInfo.current_term || activeYear.current_term || 'TERM 2 2026').trim();
    const currentTermKey = this.normalizeTermKey(currentTerm);
    const writeCampus = this.getWriteCampusId();
    let synced = 0;

    // Ensure at least a term opening marker exists for the active term within this school if none is present
    const hasTermOpening = this.getCalendarEvents().some(
      (e) =>
        e.event_type === 'term_dates' &&
        this.normalizeTermKey(e.term_label || '') === currentTermKey &&
        /open|resum|begin/i.test(e.title)
    );

    if (!hasTermOpening && activeYear?.start_date) {
      const prettyTerm = currentTerm.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
      this.state.calendar_events.push({
        event_id: `sys-term-open-${writeCampus}-${currentTermKey.replace(/\s+/g, '-').toLowerCase()}`,
        campus_id: writeCampus,
        title: `${prettyTerm} Opening Date`,
        description: `Synchronized term opening date for ${currentTerm} (${activeYear.year_name}).`,
        start_date: activeYear.start_date,
        end_date: activeYear.start_date,
        event_type: 'term_dates',
        is_national: false,
        term_label: currentTerm,
        audience: 'all',
        synced_with_national: false,
        color: '#2563eb',
        updated_at: new Date().toISOString(),
      });
      synced++;
    }

    // Parse nextTermBegins into ISO date (YYYY-MM-DD) if provided and sync to calendar
    const nextRaw = options?.nextTermBegins ?? sysInfo.next_term_begins;
    if (nextRaw && nextRaw.trim()) {
      const parsedDate = new Date(nextRaw.trim());
      if (!Number.isNaN(parsedDate.getTime())) {
        const isoDate = parsedDate.toISOString().split('T')[0];
        const termMatch = currentTerm.match(/TERM\s*([123])\s*(\d{4})?/i);
        let nextTermLabel = 'NEXT TERM';
        if (termMatch) {
          const num = Number(termMatch[1]);
          const yr = Number(termMatch[2] || new Date().getFullYear());
          nextTermLabel = num < 3 ? `TERM ${num + 1} ${yr}` : `TERM 1 ${yr + 1}`;
        }
        const prettyNextTerm = nextTermLabel.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
        const nextTermKey = this.normalizeTermKey(nextTermLabel);
        const existingNextIdx = this.state.calendar_events.findIndex(
          (e) =>
            (!e.campus_id || e.campus_id === writeCampus) &&
            (e.event_id === 'sys-next-term-open' ||
              e.event_id === `sys-next-term-open-${writeCampus}` ||
              (e.event_type === 'term_dates' &&
                this.normalizeTermKey(e.term_label || '') === nextTermKey &&
                /open|resum|begin/i.test(e.title)))
        );
        if (existingNextIdx !== -1) {
          if (this.state.calendar_events[existingNextIdx].start_date !== isoDate) {
            this.state.calendar_events[existingNextIdx] = {
              ...this.state.calendar_events[existingNextIdx],
              start_date: isoDate,
              end_date: isoDate,
              updated_at: new Date().toISOString(),
            };
            synced++;
          }
        } else {
          this.state.calendar_events.push({
            event_id: `sys-next-term-open-${writeCampus}`,
            campus_id: writeCampus,
            title: `${prettyNextTerm} Official Opening Date`,
            description: `Automatically linked from System Settings "Next Term Begins" date.`,
            start_date: isoDate,
            end_date: isoDate,
            event_type: 'term_dates',
            is_national: false,
            term_label: nextTermLabel,
            audience: 'all',
            synced_with_national: false,
            color: '#2563eb',
            updated_at: new Date().toISOString(),
          });
          synced++;
        }
      }
    }

    if (!options?.skipPersist && synced > 0) {
      this.persist();
    }
    return { synced };
  }

  public applyCalendarTermToSystem(termLabel: string): { success: boolean; current_term: string; next_term_begins?: string } {
    const cleanTerm = String(termLabel || '').trim().toUpperCase();
    if (!cleanTerm) {
      return { success: false, current_term: this.getCurrentTerm() };
    }

    this.updateSystemInfo({
      current_term: cleanTerm,
    });
    this.syncNextTermDateFromCalendar();
    this.persist();
    const updatedInfo = this.getSystemInfo();
    return {
      success: true,
      current_term: updatedInfo.current_term,
      next_term_begins: updatedInfo.next_term_begins,
    };
  }

  public addCalendarEvent(event: Omit<SchoolCalendarEvent, 'event_id'>): SchoolCalendarEvent {
    const event_id = 'evt-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6);
    const newEvt: SchoolCalendarEvent = {
      ...event,
      campus_id: event.is_national ? 'ALL' : this.getWriteCampusId(event.campus_id),
      event_id,
      updated_at: new Date().toISOString(),
    };
    if (!this.state.calendar_events) this.state.calendar_events = [];
    this.state.calendar_events.push(newEvt);
    if (newEvt.event_type === 'term_dates') {
      this.syncNextTermDateFromCalendar();
    }
    this.persist();
    return newEvt;
  }

  public updateCalendarEvent(eventId: string, updates: Partial<SchoolCalendarEvent>): boolean {
    if (!this.state.calendar_events) return false;
    const idx = this.state.calendar_events.findIndex((e) => e.event_id === eventId);
    if (idx === -1) return false;
    this.state.calendar_events[idx] = {
      ...this.state.calendar_events[idx],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    if (this.state.calendar_events[idx].event_type === 'term_dates') {
      this.syncNextTermDateFromCalendar();
    }
    this.persist();
    return true;
  }

  public deleteCalendarEvent(eventId: string): boolean {
    if (!this.state.calendar_events) return false;
    const initialLen = this.state.calendar_events.length;
    this.state.calendar_events = this.state.calendar_events.filter((e) => e.event_id !== eventId);
    if (this.state.calendar_events.length !== initialLen) {
      this.syncNextTermDateFromCalendar();
      this.persist();
      return true;
    }
    return false;
  }

  public syncNationalCalendar(): { added: number; updated: number } {
    if (!this.state.calendar_events) this.state.calendar_events = [];
    let added = 0;
    let updated = 0;

    NATIONAL_CALENDAR_EVENTS_TEMPLATE.forEach((tmpl) => {
      const existingIdx = this.state.calendar_events.findIndex(
        (e) => e.event_id === tmpl.event_id || (e.is_national && e.title.toLowerCase() === tmpl.title.toLowerCase())
      );
      if (existingIdx !== -1) {
        this.state.calendar_events[existingIdx] = {
          ...this.state.calendar_events[existingIdx],
          campus_id: 'ALL',
          start_date: tmpl.start_date,
          end_date: tmpl.end_date,
          description: tmpl.description,
          is_national: true,
          synced_with_national: true,
          term_label: tmpl.term_label,
          updated_at: new Date().toISOString(),
        };
        updated++;
      } else {
        this.state.calendar_events.push({ ...tmpl, campus_id: 'ALL' });
        added++;
      }
    });

    this.syncNextTermDateFromCalendar();
    this.persist();
    return { added, updated };
  }

  // --- NOTICE BOARD (EVERYONE, CLASS-SPECIFIC & PARENT-SPECIFIC) ---
  public getNotices(
    filterOrClassId?:
      | number
      | null
      | {
          classId?: number | null;
          classIds?: number[];
          role?: string;
          parentUserId?: number | null;
          studentIds?: number[];
        }
  ): SchoolNotice[] {
    let list = this.scopeCollection(this.state.notices || []);
    if (typeof filterOrClassId === 'number') {
      list = list.filter((n) => n.target_type === 'everyone' || (n.target_type === 'class' && n.target_class_id === filterOrClassId));
    } else if (filterOrClassId && typeof filterOrClassId === 'object') {
      const { classId, classIds, role, parentUserId, studentIds } = filterOrClassId;
      const allowedClasses = new Set<number>(
        [...(classIds || []), ...(classId !== undefined && classId !== null ? [classId] : [])].map(Number)
      );
      const allowedStudents = new Set<number>((studentIds || []).map(Number));

      if (role === 'student') {
        list = list.filter(
          (n) =>
            n.target_type === 'everyone' ||
            (n.target_type === 'class' && (allowedClasses.size === 0 || allowedClasses.has(Number(n.target_class_id))))
        );
      } else if (role === 'parent') {
        list = list.filter((n) => {
          if (n.target_type === 'everyone') return true;
          if (n.target_type === 'class') {
            return allowedClasses.size === 0 || allowedClasses.has(Number(n.target_class_id));
          }
          if (n.target_type === 'parent') {
            if (parentUserId !== undefined && parentUserId !== null && Number(n.target_parent_id) === Number(parentUserId)) {
              return true;
            }
            if (n.target_student_id !== undefined && n.target_student_id !== null && allowedStudents.has(Number(n.target_student_id))) {
              return true;
            }
            return false;
          }
          return false;
        });
      } else if (role === 'teacher' && classIds !== undefined) {
        const allowedStudentIdsForClasses = new Set<number>(
          this.getStudents()
            .filter((s) => s.class_id && allowedClasses.has(Number(s.class_id)))
            .map((s) => Number(s.student_id))
        );
        list = list.filter((n) => {
          if (n.target_type === 'everyone') return true;
          if (n.target_type === 'class') {
            return allowedClasses.has(Number(n.target_class_id));
          }
          if (n.target_type === 'parent') {
            if (n.target_student_id !== undefined && n.target_student_id !== null) {
              return allowedStudentIdsForClasses.has(Number(n.target_student_id));
            }
            return true;
          }
          return false;
        });
      } else if (classId !== undefined && classId !== null) {
        list = list.filter((n) => n.target_type === 'everyone' || (n.target_type === 'class' && n.target_class_id === classId));
      } else if (classIds && classIds.length > 0) {
        list = list.filter((n) => n.target_type === 'everyone' || (n.target_type === 'class' && allowedClasses.has(Number(n.target_class_id))));
      }
    }
    return list.sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return b.created_at.localeCompare(a.created_at);
    });
  }

  public addNotice(notice: Omit<SchoolNotice, 'notice_id' | 'created_at'>): SchoolNotice {
    const notice_id = 'not-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6);
    const now = new Date();
    const created_at = `${now.toISOString().split('T')[0]} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const cls = notice.target_class_id
      ? this.state.classes.find((c) => Number(c.class_id) === Number(notice.target_class_id))
      : undefined;
    const stu = notice.target_student_id
      ? this.state.students.find((s) => Number(s.student_id) === Number(notice.target_student_id))
      : undefined;
    const newNotice: SchoolNotice = {
      ...notice,
      notice_id,
      campus_id: this.getWriteCampusId(notice.campus_id || cls?.campus_id || stu?.campus_id),
      term: notice.term || this.getCurrentTerm(),
      academic_year: notice.academic_year || this.getSystemInfo().academic_year || '2026',
      created_at,
    };
    if (!this.state.notices) this.state.notices = [];
    this.state.notices.unshift(newNotice);
    this.persist();
    return newNotice;
  }

  public updateNotice(noticeId: string, updates: Partial<SchoolNotice>): boolean {
    if (!this.state.notices) return false;
    const idx = this.state.notices.findIndex((n) => n.notice_id === noticeId);
    if (idx === -1) return false;
    this.state.notices[idx] = {
      ...this.state.notices[idx],
      ...updates,
    };
    this.persist();
    return true;
  }

  public deleteNotice(noticeId: string): boolean {
    if (!this.state.notices) return false;
    const initialLen = this.state.notices.length;
    this.state.notices = this.state.notices.filter((n) => n.notice_id !== noticeId);
    if (this.state.notices.length !== initialLen) {
      this.persist();
      return true;
    }
    return false;
  }

  public togglePinNotice(noticeId: string): boolean {
    if (!this.state.notices) return false;
    const notice = this.state.notices.find((n) => n.notice_id === noticeId);
    if (!notice) return false;
    notice.is_pinned = !notice.is_pinned;
    this.persist();
    return true;
  }

  // --- HOMEWORK, NOTES & LEARNING RESOURCES ---
  public getLearningMaterials(filters?: {
    classId?: number;
    compatibleWithClassId?: number;
    subject?: string;
    teacherId?: number;
    type?: string;
  }): LearningMaterial[] {
    if (!this.state.learning_materials) {
      this.state.learning_materials = [...INITIAL_LEARNING_MATERIALS];
      this.persist();
    }
    let list = this.scopeCollection(this.state.learning_materials);

    if (filters) {
      if (filters.classId !== undefined) {
        list = list.filter((m) => m.class_id === filters.classId);
      }
      if (filters.compatibleWithClassId !== undefined && filters.compatibleWithClassId > 0) {
        list = list.filter((m) =>
          this.isGradeResourceCompatibleWithClass({
            gradeLevelText: m.class_name,
            subject: m.subject,
            targetClassId: filters.compatibleWithClassId,
          })
        );
      }
      if (filters.subject) {
        const subUpper = filters.subject.toUpperCase().trim();
        list = list.filter((m) => m.subject.toUpperCase().trim() === subUpper);
      }
      if (filters.teacherId !== undefined) {
        list = list.filter((m) => m.teacher_id === filters.teacherId);
      }
      if (filters.type && filters.type !== 'all') {
        list = list.filter((m) => m.type === filters.type);
      }
    }

    // Sort newest first
    return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  public getLearningMaterialById(materialId: string): LearningMaterial | undefined {
    return this.getLearningMaterials().find((m) => m.material_id === materialId);
  }

  public addLearningMaterial(
    material: Omit<LearningMaterial, 'material_id' | 'created_at'>
  ): LearningMaterial {
    if (!this.state.learning_materials) {
      this.state.learning_materials = [...INITIAL_LEARNING_MATERIALS];
    }
    const newId = `MAT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const createdAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

    // Look up class name if not provided
    const cls = material.class_id
      ? this.state.classes?.find((c) => Number(c.class_id) === Number(material.class_id))
      : undefined;
    let className = material.class_name;
    if (!className && cls) {
      className = `${cls.class_name} ${cls.section}`.trim();
    }

    const newMaterial: LearningMaterial = {
      ...material,
      material_id: newId,
      class_name: className,
      campus_id: material.campus_id || cls?.campus_id || this.getWriteCampusId(),
      term: material.term || this.getCurrentTerm(),
      academic_year: material.academic_year || this.getSystemInfo().academic_year || '2026',
      created_at: createdAt,
    };

    this.state.learning_materials.unshift(newMaterial);
    this.persist();
    return newMaterial;
  }

  public updateLearningMaterial(materialId: string, updates: Partial<LearningMaterial>): boolean {
    if (!this.state.learning_materials) return false;
    const idx = this.state.learning_materials.findIndex((m) => m.material_id === materialId);
    if (idx === -1) return false;
    this.state.learning_materials[idx] = {
      ...this.state.learning_materials[idx],
      ...updates,
    };
    this.persist();
    return true;
  }

  public deleteLearningMaterial(materialId: string): boolean {
    if (!this.state.learning_materials) return false;
    const initLen = this.state.learning_materials.length;
    this.state.learning_materials = this.state.learning_materials.filter((m) => m.material_id !== materialId);
    // Also remove related submissions
    if (this.state.homework_submissions) {
      this.state.homework_submissions = this.state.homework_submissions.filter((s) => s.material_id !== materialId);
    }
    if (this.state.learning_materials.length !== initLen) {
      this.persist();
      return true;
    }
    return false;
  }

  // --- HOMEWORK SUBMISSIONS ---
  public getHomeworkSubmissions(materialId?: string, studentId?: number): StudentHomeworkSubmission[] {
    if (!this.state.homework_submissions) {
      this.state.homework_submissions = [...INITIAL_HOMEWORK_SUBMISSIONS];
      this.persist();
    }
    let list = this.scopeCollection(this.state.homework_submissions);
    if (materialId) {
      list = list.filter((s) => s.material_id === materialId);
    }
    if (studentId !== undefined) {
      list = list.filter((s) => s.student_id === studentId);
    }
    return list.sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
  }

  public getStudentSubmissions(studentId: number): StudentHomeworkSubmission[] {
    return this.getHomeworkSubmissions(undefined, studentId);
  }

  public submitHomework(
    submission: Omit<StudentHomeworkSubmission, 'submission_id' | 'submitted_at' | 'status'> & {
      status?: StudentHomeworkSubmission['status'];
      submission_id?: string;
    }
  ): StudentHomeworkSubmission {
    if (!this.state.homework_submissions) {
      this.state.homework_submissions = [...INITIAL_HOMEWORK_SUBMISSIONS];
    }
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const submittedAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const mat = this.state.learning_materials?.find((m) => m.material_id === submission.material_id);
    const stu = this.state.students?.find((s) => Number(s.student_id) === Number(submission.student_id));
    const resolvedCampusId = submission.campus_id || mat?.campus_id || stu?.campus_id || this.getWriteCampusId();

    // Check if student already submitted for this material
    const existingIdx = this.state.homework_submissions.findIndex(
      (s) => s.material_id === submission.material_id && s.student_id === submission.student_id
    );

    if (existingIdx !== -1) {
      // Update existing submission
      const updated: StudentHomeworkSubmission = {
        ...this.state.homework_submissions[existingIdx],
        ...submission,
        campus_id: this.state.homework_submissions[existingIdx].campus_id || resolvedCampusId,
        submitted_at: submittedAt,
        status: this.state.homework_submissions[existingIdx].status === 'graded' ? 'graded' : (submission.status || 'submitted'),
      };
      this.state.homework_submissions[existingIdx] = updated;
      this.persist();
      return updated;
    }

    const newSub: StudentHomeworkSubmission = {
      ...submission,
      campus_id: resolvedCampusId,
      submission_id: submission.submission_id || `SUB-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
      submitted_at: submittedAt,
      status: submission.status || 'submitted',
    };

    this.state.homework_submissions.unshift(newSub);
    this.persist();
    return newSub;
  }

  public gradeHomeworkSubmission(
    submissionId: string,
    grade: string,
    score: number,
    teacherFeedback?: string
  ): boolean {
    if (!this.state.homework_submissions) return false;
    const sub = this.state.homework_submissions.find((s) => s.submission_id === submissionId);
    if (!sub) return false;

    sub.status = 'graded';
    sub.grade = grade;
    sub.score = score;
    if (teacherFeedback !== undefined) {
      sub.teacher_feedback = teacherFeedback;
    }

    this.persist();
    return true;
  }

  public deleteHomeworkSubmission(submissionId: string): boolean {
    if (!this.state.homework_submissions) return false;
    const initLen = this.state.homework_submissions.length;
    this.state.homework_submissions = this.state.homework_submissions.filter((s) => s.submission_id !== submissionId);
    if (this.state.homework_submissions.length !== initLen) {
      this.persist();
      return true;
    }
    return false;
  }

  // --- ONLINE CBT EXAMINATIONS & MARKING SUITE ---

  public getOnlineExams(classId?: number): OnlineExam[] {
    if (!this.state.online_exams) this.state.online_exams = [...DEFAULT_ONLINE_EXAMS];
    const scoped = this.scopeCollection(this.state.online_exams);
    if (classId !== undefined && classId !== null) {
      return scoped.filter((e) => e.class_id === classId);
    }
    return scoped;
  }

  public getOnlineExamById(examId: string): OnlineExam | undefined {
    return this.getOnlineExams().find((e) => e.exam_id === examId);
  }

  public saveOnlineExam(examData: Partial<OnlineExam> & { title: string; class_id: number; subject: string; duration_minutes: number; questions: OnlineExamQuestion[] }): OnlineExam {
    if (!this.state.online_exams) this.state.online_exams = [];

    const normalizedQuestions = (examData.questions || []).map((q) =>
      normalizeQuestionCorrectAnswer({
        ...q,
        points: Math.max(1, Number(q.points) || 1),
      })
    );
    const targetClass = this.state.classes.find((c) => c.class_id === examData.class_id);
    const totalMarks = normalizedQuestions.reduce((sum, q) => sum + Math.max(1, Number(q.points) || 1), 0);

    const existingIndex = this.state.online_exams.findIndex((e) => e.exam_id === examData.exam_id);

    if (existingIndex !== -1) {
      const prev = this.state.online_exams[existingIndex];
      const updated: OnlineExam = {
        ...prev,
        ...examData,
        campus_id: examData.campus_id || prev.campus_id || targetClass?.campus_id || this.getWriteCampusId(),
        allow_retake: examData.allow_retake !== undefined ? examData.allow_retake : (prev.allow_retake ?? true),
        require_redo_approval:
          examData.require_redo_approval !== undefined
            ? examData.require_redo_approval
            : (prev.require_redo_approval ?? true),
        shuffle_questions:
          examData.shuffle_questions !== undefined
            ? examData.shuffle_questions
            : Boolean(prev.shuffle_questions),
        shuffle_options:
          examData.shuffle_options !== undefined
            ? examData.shuffle_options
            : Boolean(prev.shuffle_options),
        show_results_immediately:
          examData.show_results_immediately !== undefined
            ? examData.show_results_immediately
            : (prev.show_results_immediately ?? true),
        proctoring_enabled:
          examData.proctoring_enabled !== undefined
            ? examData.proctoring_enabled
            : (prev.proctoring_enabled ?? true),
        require_camera_proctoring:
          examData.require_camera_proctoring !== undefined
            ? examData.require_camera_proctoring
            : (prev.require_camera_proctoring ?? true),
        require_microphone_proctoring:
          examData.require_microphone_proctoring !== undefined
            ? examData.require_microphone_proctoring
            : (prev.require_microphone_proctoring ?? true),
        enforce_fullscreen:
          examData.enforce_fullscreen !== undefined
            ? examData.enforce_fullscreen
            : (prev.enforce_fullscreen ?? true),
        change_question_on_red_flag:
          examData.change_question_on_red_flag !== undefined
            ? examData.change_question_on_red_flag
            : (prev.change_question_on_red_flag ?? true),
        max_cheating_warnings:
          examData.max_cheating_warnings !== undefined
            ? Math.max(0, Number(examData.max_cheating_warnings))
            : (prev.max_cheating_warnings ?? 3),
        auto_submit_on_cheating:
          examData.auto_submit_on_cheating !== undefined
            ? examData.auto_submit_on_cheating
            : (prev.auto_submit_on_cheating ?? true),
        questions: normalizedQuestions,
        reserve_questions: examData.reserve_questions ?? prev.reserve_questions,
        class_name: targetClass ? `${targetClass.class_name} ${targetClass.section}` : (examData.class_name || ''),
        total_marks: totalMarks,
      };
      this.state.online_exams[existingIndex] = updated;
      this.persist();
      return updated;
    }

    const newExam: OnlineExam = {
      exam_id: examData.exam_id || `CBT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
      title: examData.title,
      subject: examData.subject,
      class_id: examData.class_id,
      class_name: targetClass ? `${targetClass.class_name} ${targetClass.section}` : '',
      campus_id: examData.campus_id || targetClass?.campus_id || this.getWriteCampusId(),
      duration_minutes: examData.duration_minutes || 30,
      total_marks: totalMarks,
      passing_percentage: examData.passing_percentage || 50,
      instructions: examData.instructions || 'Answer all questions to the best of your ability.',
      status: examData.status || 'published',
      allow_retake: examData.allow_retake !== undefined ? examData.allow_retake : true,
      require_redo_approval: examData.require_redo_approval !== undefined ? examData.require_redo_approval : true,
      shuffle_questions: Boolean(examData.shuffle_questions),
      shuffle_options: Boolean(examData.shuffle_options),
      show_results_immediately: examData.show_results_immediately !== undefined ? examData.show_results_immediately : true,
      proctoring_enabled: examData.proctoring_enabled !== undefined ? examData.proctoring_enabled : true,
      require_camera_proctoring: examData.require_camera_proctoring !== undefined ? examData.require_camera_proctoring : true,
      require_microphone_proctoring: examData.require_microphone_proctoring !== undefined ? examData.require_microphone_proctoring : true,
      enforce_fullscreen: examData.enforce_fullscreen !== undefined ? examData.enforce_fullscreen : true,
      change_question_on_red_flag: examData.change_question_on_red_flag !== undefined ? examData.change_question_on_red_flag : true,
      max_cheating_warnings:
        examData.max_cheating_warnings !== undefined ? Math.max(0, Number(examData.max_cheating_warnings)) : 3,
      auto_submit_on_cheating:
        examData.auto_submit_on_cheating !== undefined ? examData.auto_submit_on_cheating : true,
      start_date: examData.start_date || new Date().toISOString().split('T')[0],
      end_date: examData.end_date,
      created_by: examData.created_by || 'Examinations Committee',
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      term: examData.term || this.getCurrentTerm(),
      questions: normalizedQuestions,
      reserve_questions: examData.reserve_questions,
    };

    this.state.online_exams.unshift(newExam);
    this.persist();
    return newExam;
  }

  public deleteOnlineExam(examId: string): boolean {
    if (!this.state.online_exams) return false;
    const initialLen = this.state.online_exams.length;
    this.state.online_exams = this.state.online_exams.filter((e) => e.exam_id !== examId);
    if (this.state.online_exam_submissions) {
      this.state.online_exam_submissions = this.state.online_exam_submissions.filter((s) => s.exam_id !== examId);
    }
    if (this.state.online_exams.length !== initialLen) {
      this.persist();
      return true;
    }
    return false;
  }

  public duplicateOnlineExam(examId: string, createdBy?: string): OnlineExam | undefined {
    const source = this.getOnlineExamById(examId);
    if (!source) return undefined;
    const clonedQuestions = (source.questions || []).map((q, idx) => ({
      ...q,
      question_id: `q_${Date.now().toString(36)}_${idx + 1}`,
      options: q.options ? [...q.options] : undefined,
    }));
    return this.saveOnlineExam({
      ...source,
      exam_id: undefined,
      title: `${source.title} (Copy)`,
      status: 'draft',
      created_by: createdBy || source.created_by,
      questions: clonedQuestions,
    });
  }

  public setOnlineExamStatus(examId: string, status: 'draft' | 'published' | 'closed'): OnlineExam | undefined {
    const existing = this.getOnlineExamById(examId);
    if (!existing) return undefined;
    return this.saveOnlineExam({
      ...existing,
      status,
    });
  }

  public getNonSubmittingStudentsForExam(examId: string): Student[] {
    const exam = this.getOnlineExamById(examId);
    if (!exam) return [];
    const submittedIds = new Set(this.getOnlineExamSubmissions(examId).map((s) => Number(s.student_id)));
    return this.getStudents().filter(
      (s) =>
        (!exam.class_id || Number(s.class_id) === Number(exam.class_id)) &&
        s.status !== 'graduated' &&
        !submittedIds.has(Number(s.student_id))
    );
  }

  public getOnlineExamSubmissions(examId?: string, studentId?: number): OnlineExamSubmission[] {
    if (!this.state.online_exam_submissions) this.state.online_exam_submissions = [];
    return this.scopeCollection(this.state.online_exam_submissions).filter((s) => {
      if (examId && s.exam_id !== examId) return false;
      if (studentId !== undefined && s.student_id !== studentId) return false;
      return true;
    });
  }

  public getStudentExamSubmissions(studentId: number): OnlineExamSubmission[] {
    return this.getOnlineExamSubmissions(undefined, studentId);
  }

  public getSubmissionById(submissionId: string): OnlineExamSubmission | undefined {
    return this.getOnlineExamSubmissions().find((s) => s.submission_id === submissionId);
  }

  public submitOnlineExam(params: {
    exam_id: string;
    student_id: number;
    student_name?: string;
    admission_no?: string;
    class_id?: number;
    class_name?: string;
    answers: Record<string, string>;
    time_spent_seconds: number;
    started_at?: string;
    cheating_incidents?: ExamCheatingIncident[];
    auto_submitted_for_cheating?: boolean;
    presented_questions?: OnlineExamQuestion[];
    question_swaps_count?: number;
    camera_verified?: boolean;
    microphone_verified?: boolean;
  }): OnlineExamSubmission {
    if (!this.state.online_exam_submissions) this.state.online_exam_submissions = [];

    const exam = this.getOnlineExamById(params.exam_id);
    const student = this.state.students.find((s) => s.student_id === params.student_id);
    const effectiveQuestions =
      Array.isArray(params.presented_questions) && params.presented_questions.length > 0
        ? params.presented_questions
        : exam?.questions || [];

    const questionScores: Record<string, QuestionGradingDetail> = {};
    let autoScore = 0;
    let hasOpenQuestions = false;

    for (const q of effectiveQuestions) {
      const studentAns = (params.answers[q.question_id] || '').trim();
      const maxScore = Number(q.points) || 0;

      if (q.question_type === 'multiple_choice' || q.question_type === 'true_false' || canAutoMarkShortAnswer(q)) {
        const isCorrect = isObjectiveAnswerCorrect(q, studentAns);
        const score = isCorrect ? maxScore : 0;
        autoScore += score;
        questionScores[q.question_id] = {
          score,
          max_score: maxScore,
          auto_marked: true,
          teacher_feedback: isCorrect ? 'Correct!' : (q.explanation ? `Incorrect. Explanation: ${q.explanation}` : 'Incorrect answer.'),
        };
      } else {
        // Long open-ended question or blank model answer requires manual teacher marking
        hasOpenQuestions = true;
        questionScores[q.question_id] = {
          score: 0,
          max_score: maxScore,
          auto_marked: false,
          teacher_feedback: 'Pending instructor evaluation.',
        };
      }
    }

    const totalMarks = exam && exam.total_marks > 0 ? exam.total_marks : Math.max(1, autoScore);
    const finalScore = autoScore;
    const percentage = Math.round((finalScore / totalMarks) * 100);
    const status: 'submitted' | 'marked' = hasOpenQuestions ? 'submitted' : 'marked';

    const existingIdx = this.state.online_exam_submissions.findIndex(
      (s) => s.exam_id === params.exam_id && s.student_id === params.student_id
    );
    const prevAttempt = existingIdx !== -1 ? (this.state.online_exam_submissions[existingIdx].attempt_number || 1) : 0;

    const incidents = Array.isArray(params.cheating_incidents) ? params.cheating_incidents : [];
    const totalViolations = incidents.length;
    const tabSwitchCount = incidents.filter(
      (inc) =>
        inc.type === 'tab_switch' ||
        inc.type === 'window_blur' ||
        inc.type === 'window_minimized' ||
        inc.type === 'fullscreen_exit' ||
        inc.type === 'multi_tab_session' ||
        inc.type === 'multiple_monitors'
    ).length;
    const copyPasteAttempts = incidents.filter(
      (inc) =>
        inc.type === 'copy_paste_attempt' ||
        inc.type === 'ai_paste_injection' ||
        inc.type === 'context_menu' ||
        inc.type === 'devtools_shortcut' ||
        inc.type === 'devtools_open' ||
        inc.type === 'print_or_capture_attempt'
    ).length;
    const criticalTypes = new Set([
      'devtools_open',
      'multi_tab_session',
      'multiple_faces_detected',
      'virtual_camera',
      'static_camera_feed',
      'tampering_detected',
      'ai_paste_injection',
    ]);
    const criticalViolationsCount = incidents.filter(
      (inc) => inc.severity === 'critical' || criticalTypes.has(inc.type)
    ).length;
    const riskScore = Math.min(
      100,
      incidents.reduce((sum, inc) => {
        if (inc.severity === 'critical' || criticalTypes.has(inc.type)) return sum + 35;
        if (inc.severity === 'high') return sum + 20;
        return sum + 12;
      }, 0)
    );
    const maxWarnings = Math.max(1, Number(exam?.max_cheating_warnings) || 3);
    const integrityStatus: 'clean' | 'warning' | 'flagged' =
      params.auto_submitted_for_cheating ||
      criticalViolationsCount > 0 ||
      totalViolations >= maxWarnings
        ? 'flagged'
        : totalViolations > 0
        ? 'warning'
        : 'clean';

    const submission: OnlineExamSubmission = {
      submission_id:
        existingIdx !== -1 && this.state.online_exam_submissions[existingIdx]?.submission_id
          ? this.state.online_exam_submissions[existingIdx].submission_id
          : `SUB-CBT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
      exam_id: params.exam_id,
      student_id: params.student_id,
      student_name: params.student_name || (student ? `${student.first_name} ${student.last_name}` : `Student #${params.student_id}`),
      admission_no: params.admission_no || (student ? student.admission_no : 'N/A'),
      class_id: params.class_id || (exam ? exam.class_id : (student?.class_id || 0)),
      class_name: params.class_name || exam?.class_name || student?.class_name || '',
      campus_id: exam?.campus_id || student?.campus_id || this.getWriteCampusId(),
      started_at: params.started_at || new Date().toISOString(),
      submitted_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      time_spent_seconds: params.time_spent_seconds || 0,
      attempt_number: prevAttempt + 1,
      answers: params.answers,
      question_scores: questionScores,
      presented_questions:
        Array.isArray(params.presented_questions) && params.presented_questions.length > 0
          ? params.presented_questions
          : undefined,
      question_swaps_count: Number(params.question_swaps_count || 0),
      camera_verified: params.camera_verified,
      microphone_verified: params.microphone_verified,
      auto_score: autoScore,
      manual_score: 0,
      total_score: finalScore,
      percentage: percentage,
      status: status,
      redo_request_status: 'none',
      integrity_status: integrityStatus,
      integrity_risk_score: riskScore,
      critical_violations_count: criticalViolationsCount,
      cheating_violations_count: totalViolations,
      tab_switch_count: tabSwitchCount,
      copy_paste_attempts: copyPasteAttempts,
      cheating_incidents: incidents,
      auto_submitted_for_cheating: Boolean(params.auto_submitted_for_cheating),
    };

    // Replace previous latest submission for this student & exam (tracking attempt_number)
    if (existingIdx !== -1) {
      this.state.online_exam_submissions[existingIdx] = submission;
    } else {
      this.state.online_exam_submissions.unshift(submission);
    }

    this.persist();

    // If this exam is linked to a syllabus focus topic, automatically record the student test progress
    if (exam?.topic_id) {
      this.recordTopicTestResult(submission.student_id, exam.topic_id, submission);
    }

    return submission;
  }

  public regradeExamSubmissions(examId: string): number {
    const exam = this.getOnlineExamById(examId);
    if (!exam || !this.state.online_exam_submissions) return 0;

    let updatedCount = 0;
    this.state.online_exam_submissions.forEach((sub) => {
      if (sub.exam_id !== examId) return;

      if (!sub.question_scores) sub.question_scores = {};
      let autoScore = 0;
      let manualScore = 0;
      let hasOpenManualQuestions = false;
      const subQuestions =
        Array.isArray(sub.presented_questions) && sub.presented_questions.length > 0
          ? sub.presented_questions
          : exam.questions;

      for (const q of subQuestions) {
        const maxScore = Number(q.points) || 0;
        if (q.question_type === 'multiple_choice' || q.question_type === 'true_false' || canAutoMarkShortAnswer(q)) {
          const studentAns = sub.answers?.[q.question_id] || '';
          const isCorrect = isObjectiveAnswerCorrect(q, studentAns);
          const score = isCorrect ? maxScore : 0;
          autoScore += score;
          sub.question_scores[q.question_id] = {
            score,
            max_score: maxScore,
            auto_marked: true,
            teacher_feedback: isCorrect ? 'Correct!' : (q.explanation ? `Incorrect. Explanation: ${q.explanation}` : 'Incorrect answer.'),
          };
        } else {
          hasOpenManualQuestions = true;
          const existingDetail = sub.question_scores[q.question_id];
          manualScore += Number(existingDetail?.score || 0);
        }
      }

      const totalMarks = exam.total_marks > 0 ? exam.total_marks : Math.max(1, autoScore + manualScore);
      sub.auto_score = autoScore;
      sub.manual_score = manualScore;
      sub.total_score = autoScore + manualScore;
      sub.percentage = Math.round((sub.total_score / totalMarks) * 100);
      if (!hasOpenManualQuestions) {
        sub.status = 'marked';
      }

      if (exam.topic_id) {
        this.recordTopicTestResult(sub.student_id, exam.topic_id, sub);
      }
      updatedCount++;
    });

    if (updatedCount > 0) {
      this.persist();
    }
    return updatedCount;
  }

  public resetOnlineExamSubmission(submissionId: string): OnlineExamSubmission | undefined {
    if (!this.state.online_exam_submissions) return undefined;
    const idx = this.state.online_exam_submissions.findIndex((s) => s.submission_id === submissionId);
    if (idx === -1) return undefined;
    const [removed] = this.state.online_exam_submissions.splice(idx, 1);
    this.persist();
    return removed;
  }

  public requestOnlineExamRedo(params: {
    examId: string;
    studentId: number;
    reason?: string;
  }): OnlineExamSubmission | undefined {
    if (!this.state.online_exam_submissions) return undefined;
    const sub = this.state.online_exam_submissions.find(
      (s) => s.exam_id === params.examId && s.student_id === params.studentId
    );
    if (!sub) return undefined;

    sub.redo_request_status = 'pending';
    sub.redo_request_reason = (params.reason || '').trim() || 'Requested permission to redo the exam.';
    sub.redo_requested_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
    sub.redo_reviewed_by = undefined;
    sub.redo_reviewed_at = undefined;
    sub.redo_teacher_note = undefined;

    this.persist();
    return { ...sub };
  }

  public reviewOnlineExamRedoRequest(params: {
    submissionId: string;
    decision: 'approved' | 'rejected';
    reviewedBy: string;
    teacherNote?: string;
  }): OnlineExamSubmission | undefined {
    if (!this.state.online_exam_submissions) return undefined;
    const sub = this.state.online_exam_submissions.find((s) => s.submission_id === params.submissionId);
    if (!sub) return undefined;

    sub.redo_request_status = params.decision;
    sub.redo_reviewed_by = params.reviewedBy || 'Class Teacher';
    sub.redo_reviewed_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
    sub.redo_teacher_note = (params.teacherNote || '').trim() || undefined;

    this.persist();
    return { ...sub };
  }

  public getPendingRedoRequests(examId?: string): OnlineExamSubmission[] {
    if (!this.state.online_exam_submissions) return [];
    return this.state.online_exam_submissions.filter(
      (s) => s.redo_request_status === 'pending' && (!examId || s.exam_id === examId)
    );
  }

  public gradeSubmissionQuestion(
    submissionId: string,
    questionId: string,
    score: number,
    feedback?: string
  ): OnlineExamSubmission | undefined {
    const submission = this.getSubmissionById(submissionId);
    if (!submission) return undefined;

    if (!submission.question_scores) {
      submission.question_scores = {};
    }

    const currentQ = submission.question_scores[questionId] || {
      score: 0,
      max_score: 10,
      auto_marked: false,
    };

    currentQ.score = Math.max(0, Math.min(Number(score) || 0, currentQ.max_score));
    if (feedback !== undefined) {
      currentQ.teacher_feedback = feedback;
    }
    submission.question_scores[questionId] = currentQ;

    // Recalculate totals
    let autoScore = 0;
    let manualScore = 0;
    Object.values(submission.question_scores).forEach((q) => {
      if (q.auto_marked) {
        autoScore += q.score;
      } else {
        manualScore += q.score;
      }
    });

    const totalScore = autoScore + manualScore;
    const exam = this.getOnlineExamById(submission.exam_id);
    const maxMarks = exam && exam.total_marks > 0 ? exam.total_marks : Math.max(1, totalScore);
    const percentage = Math.round((totalScore / maxMarks) * 100);

    submission.auto_score = autoScore;
    submission.manual_score = manualScore;
    submission.total_score = totalScore;
    submission.percentage = percentage;

    this.persist();
    return submission;
  }

  public finalizeSubmissionMarking(
    submissionId: string,
    markedBy: string,
    generalFeedback?: string,
    commitToGradebook: boolean = true
  ): OnlineExamSubmission | undefined {
    const submission = this.getSubmissionById(submissionId);
    if (!submission) return undefined;

    submission.status = 'marked';
    submission.marked_by = markedBy;
    submission.marked_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
    if (generalFeedback !== undefined) {
      submission.teacher_general_feedback = generalFeedback;
    }

    // Auto-commit to official student gradebook while preserving existing component test scores
    const exam = this.getOnlineExamById(submission.exam_id);
    if (commitToGradebook && exam) {
      const targetTerm = exam.term || this.getCurrentTerm();
      const subUpper = exam.subject.trim().toUpperCase();
      const existing = this.state.subject_scores.find(
        (s) =>
          s.student_id === submission.student_id &&
          s.subject_name.toUpperCase() === subUpper &&
          this.normalizeTermKey(s.term) === this.normalizeTermKey(targetTerm)
      );
      const cols = this.getAssessmentColumns(targetTerm);
      const stClassId =
        this.state.students.find((s) => s.student_id === submission.student_id)?.class_id ?? exam.class_id;
      const criteria = this.getMarksCalculationCriteria(stClassId);
      const eotCol = cols.find(isEndOfTermColumn);
      const updatedScores: Record<string, number | null> = {
        ...(existing?.assessment_scores || {}),
      };
      const updatedDns: Record<string, boolean> = {
        ...(existing?.assessment_dns || {}),
      };

      if (eotCol) {
        const scaled =
          eotCol.max_marks === 100
            ? submission.percentage
            : Math.round((submission.percentage / 100) * eotCol.max_marks * 10) / 10;
        updatedScores[eotCol.id] = Math.max(0, Math.min(eotCol.max_marks, scaled));
        delete updatedDns[eotCol.id];
      } else {
        updatedScores.end_of_term = submission.percentage;
        delete updatedDns.end_of_term;
      }

      const isPrimary = resolveUse150Scale(this.isPrimaryStudent(submission.student_id), criteria);
      const computed = computeSubjectMarksFromCriteria(updatedScores, cols, criteria, {
        isPrimary,
        assessmentDns: updatedDns,
      });
      if (computed.caPct !== null) updatedScores.ca_pct = computed.caPct;
      if (isPrimary && computed.endOfTermPrimary150 !== null) {
        updatedScores.end_of_term_150 = computed.endOfTermPrimary150;
      }

      this.autoSaveStudentSubjectMark({
        student_id: submission.student_id,
        subject_name: exam.subject,
        term: targetTerm,
        final_score: computed.finalScore ?? submission.percentage,
        did_not_sit: false,
        assessment_dns: updatedDns,
        assessment_scores: updatedScores,
      });
    }

    // Sync to syllabus topic progress if linked
    if (exam?.topic_id) {
      this.recordTopicTestResult(submission.student_id, exam.topic_id, submission);
    }

    this.persist();
    return submission;
  }

  public extractOnlineExamMarksToReport(params: {
    examId: string;
    term?: string;
    renamedTestLabel: string;
    alsoRenameOnlineExam?: boolean;
    targetColumnMode: 'existing' | 'new_custom';
    targetColumnId?: string;
    columnCategory?: 'ca' | 'end_of_term';
    scaleMode: 'keep_exam_max' | 'fit_target_max' | 'percentage_100';
    customMaxMarks?: number;
    addColumnToReportCard?: boolean;
    markMissingAsDns?: boolean;
    selectedStudentIds?: number[];
  }): {
    success: boolean;
    error?: string;
    extractedCount: number;
    dnsCount: number;
    column: AssessmentColumn | null;
    term: string;
  } {
    const exam = this.getOnlineExamById(params.examId);
    if (!exam) {
      return {
        success: false,
        error: 'Online exam not found.',
        extractedCount: 0,
        dnsCount: 0,
        column: null,
        term: params.term || this.getCurrentTerm(),
      };
    }

    const targetTerm = (params.term || exam.term || this.getCurrentTerm()).trim();
    const cleanLabel = (params.renamedTestLabel || exam.title || 'ONLINE TEST').trim().toUpperCase();
    if (!cleanLabel) {
      return {
        success: false,
        error: 'Please enter a valid test name for the report card.',
        extractedCount: 0,
        dnsCount: 0,
        column: null,
        term: targetTerm,
      };
    }

    if (params.alsoRenameOnlineExam && params.renamedTestLabel.trim()) {
      exam.title = params.renamedTestLabel.trim();
    }

    const examMax = Math.max(1, Number(exam.total_marks) || 100);
    let targetCol: AssessmentColumn | undefined;

    if (params.targetColumnMode === 'existing' && params.targetColumnId) {
      const existing = this.getAssessmentColumns(targetTerm).find((c) => c.id === params.targetColumnId);
      if (existing) {
        const nextMax =
          params.scaleMode === 'keep_exam_max'
            ? examMax
            : params.scaleMode === 'percentage_100'
            ? 100
            : existing.max_marks;
        const patch: Partial<Pick<AssessmentColumn, 'label' | 'max_marks'>> = {};
        if (cleanLabel !== existing.label) patch.label = cleanLabel;
        if (nextMax !== existing.max_marks) patch.max_marks = nextMax;
        if (Object.keys(patch).length > 0) {
          this.updateAssessmentColumn(existing.id, patch, targetTerm);
        }
        targetCol = this.getAssessmentColumns(targetTerm).find((c) => c.id === existing.id);
      }
    }

    if (!targetCol) {
      const desiredMax =
        params.scaleMode === 'percentage_100'
          ? 100
          : params.scaleMode === 'keep_exam_max'
          ? examMax
          : Math.max(1, Number(params.customMaxMarks) || examMax);
      const inferredCategory: 'ca' | 'end_of_term' =
        params.columnCategory ||
        (cleanLabel.includes('END') || cleanLabel.includes('EXAM') ? 'end_of_term' : 'ca');

      const matchedByLabel = this.getAssessmentColumns(targetTerm).find(
        (c) => c.label.trim().toUpperCase() === cleanLabel
      );

      if (matchedByLabel) {
        const patch: Partial<Pick<AssessmentColumn, 'max_marks' | 'category'>> = {};
        if (matchedByLabel.max_marks !== desiredMax) patch.max_marks = desiredMax;
        if (matchedByLabel.category !== inferredCategory) patch.category = inferredCategory;
        if (Object.keys(patch).length > 0) {
          this.updateAssessmentColumn(matchedByLabel.id, patch, targetTerm);
        }
        targetCol = this.getAssessmentColumns(targetTerm).find((c) => c.id === matchedByLabel.id);
      } else {
        targetCol = this.addAssessmentColumn(
          {
            label: cleanLabel,
            max_marks: desiredMax,
            category: inferredCategory,
            weight_pct: desiredMax,
          },
          targetTerm
        );
      }
    }

    if (!targetCol) {
      return {
        success: false,
        error: 'Could not configure destination report column.',
        extractedCount: 0,
        dnsCount: 0,
        column: null,
        term: targetTerm,
      };
    }

    if (params.addColumnToReportCard !== false) {
      const currentRepCols = this.getReportCardColumns(targetTerm);
      const existsIdx = currentRepCols.findIndex(
        (rc) =>
          rc.id === targetCol!.id ||
          rc.col_id === targetCol!.id ||
          rc.label.trim().toUpperCase() === targetCol!.label.trim().toUpperCase()
      );
      if (existsIdx === -1) {
        this.addReportCardColumn(
          {
            id: targetCol.id,
            label: targetCol.label,
            kind: 'assessment',
            col_id: targetCol.id,
          },
          targetTerm
        );
      } else if (currentRepCols[existsIdx].label !== targetCol.label) {
        const updatedRep = currentRepCols.map((rc, i) =>
          i === existsIdx ? { ...rc, label: targetCol!.label, col_id: targetCol!.id } : rc
        );
        this.setReportCardColumns(updatedRep, targetTerm);
      }
    }

    let submissions = this.getOnlineExamSubmissions(exam.exam_id);
    if (Array.isArray(params.selectedStudentIds) && params.selectedStudentIds.length > 0) {
      const idSet = new Set(params.selectedStudentIds);
      submissions = submissions.filter((s) => idSet.has(s.student_id));
    }

    const cols = this.getAssessmentColumns(targetTerm);
    const defaultExamCriteria = this.getMarksCalculationCriteria(exam.class_id);
    const subUpper = exam.subject.trim().toUpperCase();
    const batchRecords: Array<{
      student_id: number;
      subject_name: string;
      term: string;
      did_not_sit: boolean;
      assessment_dns?: Record<string, boolean>;
      assessment_scores: Record<string, number | null>;
      final_score: number | null;
      teacher_comment?: string;
    }> = [];

    const submittedStudentIds = new Set<number>();

    submissions.forEach((sub) => {
      submittedStudentIds.add(sub.student_id);
      const rawScore = Number(sub.total_score) || 0;
      let extractedScore: number;
      if (params.scaleMode === 'percentage_100') {
        extractedScore = Math.max(0, Math.min(100, Number(sub.percentage) || 0));
      } else if (params.scaleMode === 'keep_exam_max') {
        extractedScore = Math.max(0, Math.min(targetCol!.max_marks, Math.round(rawScore * 10) / 10));
      } else {
        extractedScore = Math.max(
          0,
          Math.min(
            targetCol!.max_marks,
            Math.round((rawScore / examMax) * targetCol!.max_marks * 10) / 10
          )
        );
      }

      const existing = this.state.subject_scores.find(
        (s) =>
          s.student_id === sub.student_id &&
          s.subject_name.toUpperCase() === subUpper &&
          s.term === targetTerm
      );

      const updatedScores: Record<string, number | null> = {
        ...(existing?.assessment_scores || {}),
        [targetCol!.id]: extractedScore,
      };
      const updatedDns: Record<string, boolean> = {
        ...(existing?.assessment_dns || {}),
      };
      delete updatedDns[targetCol!.id];

      const stClassId =
        this.state.students.find((s) => s.student_id === sub.student_id)?.class_id ?? exam.class_id;
      const studentCriteria = this.getMarksCalculationCriteria(stClassId) || defaultExamCriteria;
      const isPrimary = resolveUse150Scale(this.isPrimaryStudent(sub.student_id), studentCriteria);
      const computed = computeSubjectMarksFromCriteria(updatedScores, cols, studentCriteria, {
        isPrimary,
        assessmentDns: updatedDns,
      });
      if (computed.caPct !== null) updatedScores.ca_pct = computed.caPct;
      if (isPrimary && computed.endOfTermPrimary150 !== null) {
        updatedScores.end_of_term_150 = computed.endOfTermPrimary150;
      }

      const finalScore = computed.finalScore !== null ? computed.finalScore : sub.percentage;
      batchRecords.push({
        student_id: sub.student_id,
        subject_name: subUpper,
        term: targetTerm,
        did_not_sit: false,
        assessment_dns: updatedDns,
        assessment_scores: updatedScores,
        final_score: finalScore,
        teacher_comment: this.generateIntelligentComment(finalScore, false, subUpper),
      });
    });

    let dnsCount = 0;
    if (params.markMissingAsDns) {
      const classStudents = this.getStudents().filter((st) => st.class_id === exam.class_id);
      classStudents.forEach((st) => {
        if (submittedStudentIds.has(st.student_id)) return;
        dnsCount++;
        const existing = this.state.subject_scores.find(
          (s) =>
            s.student_id === st.student_id &&
            s.subject_name.toUpperCase() === subUpper &&
            s.term === targetTerm
        );
        const updatedScores: Record<string, number | null> = {
          ...(existing?.assessment_scores || {}),
          [targetCol!.id]: null,
        };
        const updatedDns: Record<string, boolean> = {
          ...(existing?.assessment_dns || {}),
          [targetCol!.id]: true,
        };
        const stCriteria = this.getMarksCalculationCriteria(st.class_id ?? exam.class_id) || defaultExamCriteria;
        const isPrimary = resolveUse150Scale(this.isPrimaryStudent(st.student_id), stCriteria);
        const computed = computeSubjectMarksFromCriteria(updatedScores, cols, stCriteria, {
          isPrimary,
          assessmentDns: updatedDns,
        });
        if (computed.caPct !== null) updatedScores.ca_pct = computed.caPct;
        else delete updatedScores.ca_pct;
        if (isPrimary && computed.endOfTermPrimary150 !== null) {
          updatedScores.end_of_term_150 = computed.endOfTermPrimary150;
        }
        const wholeSubjectDns = Boolean(existing?.did_not_sit) || (computed.finalScore === null && isEndOfTermDns(cols, updatedDns));
        batchRecords.push({
          student_id: st.student_id,
          subject_name: subUpper,
          term: targetTerm,
          did_not_sit: wholeSubjectDns,
          assessment_dns: updatedDns,
          assessment_scores: updatedScores,
          final_score: computed.finalScore,
          teacher_comment:
            computed.finalScore !== null
              ? this.generateIntelligentComment(computed.finalScore, false, subUpper)
              : existing?.teacher_comment || `Did Not Sit (${targetCol!.label}).`,
        });
      });
    }

    if (batchRecords.length > 0) {
      this.saveSubjectScoresBatch(batchRecords);
      // Keep simple marks table synchronized
      batchRecords.forEach((rec) => {
        if (rec.final_score !== null || rec.did_not_sit) {
          const scoreVal = rec.did_not_sit ? 0 : Math.max(0, Math.min(100, Number(rec.final_score) || 0));
          const gradeInfo = rec.did_not_sit
            ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
            : this.convertScoreToGrade(scoreVal);
          const markIdx = this.state.marks.findIndex(
            (m) =>
              m.student_id === rec.student_id &&
              m.subject.toUpperCase() === subUpper &&
              m.term === targetTerm
          );
          if (markIdx !== -1) {
            this.state.marks[markIdx].score = scoreVal;
            this.state.marks[markIdx].grade = gradeInfo.grade;
            this.state.marks[markIdx].teacher_comment = rec.teacher_comment;
          } else {
            const nextMarkId = Math.max(0, ...this.state.marks.map((m) => m.mark_id)) + 1;
            const stRec = this.state.students.find((s) => Number(s.student_id) === Number(rec.student_id));
            this.state.marks.push({
              mark_id: nextMarkId,
              student_id: rec.student_id,
              campus_id: stRec?.campus_id || exam.campus_id || this.getWriteCampusId(),
              subject: subUpper,
              score: scoreVal,
              term: targetTerm,
              max_score: 100,
              grade: gradeInfo.grade,
              teacher_comment: rec.teacher_comment,
            });
          }
        }
      });
    }

    this.persist();
    return {
      success: true,
      extractedCount: submissions.length,
      dnsCount,
      column: targetCol,
      term: targetTerm,
    };
  }

  // --- ROLE AUTHORIZATIONS & PERMISSIONS MATRIX ---
  public getRolePermissions(): RolePermissionsConfig {
    if (!this.state.role_permissions) {
      this.state.role_permissions = JSON.parse(JSON.stringify(DEFAULT_ROLE_PERMISSIONS));
    }
    return this.state.role_permissions!;
  }

  public updateRolePermission(role: UserRole, permissionKey: string, value: boolean): void {
    const perms = this.getRolePermissions();
    if (!perms[role]) {
      perms[role] = {};
    }
    perms[role][permissionKey] = value;
    this.persist();
  }

  public updateAllRolePermissions(newConfig: RolePermissionsConfig): void {
    this.state.role_permissions = newConfig;
    this.persist();
  }

  public isUserAuthorized(user: User | null | undefined, permissionKey: keyof UserPrivileges | string): boolean {
    if (!user) return false;
    // Superadmin has unrestricted global access unless explicitly toggled off
    if (user.role === 'superadmin') {
      if (user.privileges && (user.privileges as any)[permissionKey] === false) {
        return false;
      }
      return true;
    }
    // Check user-specific privilege override first
    if (user.privileges && (user.privileges as any)[permissionKey] !== undefined) {
      return !!(user.privileges as any)[permissionKey];
    }
    // Check institutional role permission matrix
    const rolePerms = this.getRolePermissions();
    if (rolePerms[user.role] && rolePerms[user.role][permissionKey] !== undefined) {
      return !!rolePerms[user.role][permissionKey];
    }
    // Admin fallback
    if (user.role === 'admin') return true;
    return false;
  }

  public canUseAiFeatures(user: User | null | undefined): boolean {
    if (!user) return false;
    return this.isUserAuthorized(user, 'can_use_ai');
  }

  // --- SYLLABUS TOPICS, STUDY NOTES & TOPIC TESTS ---
  public getSyllabusCatalog(subject?: string, classId?: number): SyllabusCatalogItem[] {
    if (!cachedSyllabusModule) {
      this.ensureSyllabusDataLoaded();
      return [];
    }
    let list = [...cachedSyllabusModule.DEFAULT_SYLLABUS_CATALOG];
    if (subject && subject !== 'all') {
      const subUpper = subject.toUpperCase().trim();
      list = list.filter((c) => c.subject.toUpperCase().trim() === subUpper);
    }
    if (classId && classId > 0) {
      list = list.filter((c) =>
        this.isGradeResourceCompatibleWithClass({
          gradeLevels: c.grade_levels,
          educationLevel: c.division.toLowerCase(),
          subject: c.subject,
          targetClassId: classId,
        })
      );
    }
    return list;
  }

  public getSyllabusTopics(filter?: {
    subject?: string;
    classId?: number;
    compatibleWithClassId?: number;
    teacherId?: number;
    status?: string;
  }): SyllabusFocusTopic[] {
    if (!this.state.syllabus_topics || this.state.syllabus_topics.length === 0) {
      if (cachedSyllabusModule) {
        this.state.syllabus_topics = [...cachedSyllabusModule.DEFAULT_SYLLABUS_FOCUS_TOPICS];
        this.persist();
      } else {
        this.state.syllabus_topics = [];
        this.ensureSyllabusDataLoaded();
      }
    }
    let list = this.scopeCollection(this.state.syllabus_topics, true);
    if (filter) {
      if (filter.subject && filter.subject !== 'all') {
        const subUpper = filter.subject.toUpperCase().trim();
        list = list.filter((t) => t.subject.toUpperCase().trim() === subUpper);
      }
      if (filter.classId !== undefined && filter.classId !== -1) {
        list = list.filter((t) => t.class_id === filter.classId);
      }
      if (filter.compatibleWithClassId !== undefined && filter.compatibleWithClassId > 0) {
        list = list.filter((t) =>
          this.isGradeResourceCompatibleWithClass({
            gradeLevelText: t.class_name,
            subject: t.subject,
            targetClassId: filter.compatibleWithClassId,
          })
        );
      }
      if (filter.teacherId) {
        list = list.filter((t) => t.teacher_id === filter.teacherId);
      }
      if (filter.status && filter.status !== 'all') {
        list = list.filter((t) => t.focus_status === filter.status);
      }
    }
    return list.sort((a, b) => {
      const order = { current_focus: 1, upcoming: 2, completed: 3 };
      const diff = (order[a.focus_status] || 9) - (order[b.focus_status] || 9);
      if (diff !== 0) return diff;
      return b.updated_at.localeCompare(a.updated_at);
    });
  }

  public getSyllabusTopicById(topicId: string): SyllabusFocusTopic | undefined {
    return this.getSyllabusTopics().find((t) => t.topic_id === topicId);
  }

  public saveSyllabusTopic(data: Partial<SyllabusFocusTopic> & {
    title: string;
    subject: string;
    class_id: number;
    teacher_id?: number;
    teacher_name?: string;
  }): SyllabusFocusTopic {
    if (!this.state.syllabus_topics) {
      this.state.syllabus_topics = cachedSyllabusModule ? [...cachedSyllabusModule.DEFAULT_SYLLABUS_FOCUS_TOPICS] : [];
    }
    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const cls = this.state.classes.find((c) => c.class_id === data.class_id);
    const className = data.class_name || (cls ? `${cls.class_name} ${cls.section}` : `Class #${data.class_id}`);
    const activeYear = this.getActiveAcademicYear();
    const resolvedCampusId = data.campus_id || cls?.campus_id || this.getWriteCampusId();

    if (data.topic_id) {
      const idx = this.state.syllabus_topics.findIndex((t) => t.topic_id === data.topic_id);
      if (idx !== -1) {
        const updated: SyllabusFocusTopic = {
          ...this.state.syllabus_topics[idx],
          ...data,
          campus_id: data.campus_id || this.state.syllabus_topics[idx].campus_id || resolvedCampusId,
          class_name: className,
          updated_at: now,
        };
        this.state.syllabus_topics[idx] = updated;
        this.persist();
        return updated;
      }
    }

    const topic_id = data.topic_id || `top-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const newTopic: SyllabusFocusTopic = {
      topic_id,
      title: data.title,
      subject: data.subject.toUpperCase().trim(),
      class_id: data.class_id,
      class_name: className,
      syllabus_code: data.syllabus_code || `SYL-${data.subject.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
      term: data.term || this.getCurrentTerm(),
      academic_year: data.academic_year || activeYear.year_name,
      teacher_id: data.teacher_id || 1,
      teacher_name: data.teacher_name || 'Faculty Teacher',
      focus_status: data.focus_status || 'current_focus',
      focus_start_date: data.focus_start_date || new Date().toISOString().split('T')[0],
      focus_end_date: data.focus_end_date || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      target_test_date: data.target_test_date || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      learning_objectives: data.learning_objectives || ['Understand the key concepts of this syllabus unit.'],
      key_competencies: data.key_competencies || ['Core conceptual mastery', 'Application and problem solving'],
      summary: data.summary || `Syllabus focus unit for ${data.subject}.`,
      notes: data.notes || {
        overview: `Comprehensive study guide for ${data.title}.`,
        sections: [
          {
            section_id: 'sec-intro',
            title: '1. Introduction & Fundamentals',
            content: 'Study the principles outlined in this chapter carefully before sitting for the topic assessment.',
            key_points: ['Review core definitions', 'Practice sample problems'],
          },
        ],
        summary_takeaways: ['Master the fundamental equations and concepts.'],
        last_updated: now,
      },
      linked_exam_id: data.linked_exam_id,
      linked_material_id: data.linked_material_id,
      attachment_name: data.attachment_name,
      attachment_size: data.attachment_size,
      attachment_data: data.attachment_data,
      attachment_type: data.attachment_type,
      extracted_text: data.extracted_text,
      require_study_before_exam: data.require_study_before_exam,
      moe_zambia_resource_id: data.moe_zambia_resource_id,
      moe_zambia_curriculum_code: data.moe_zambia_curriculum_code,
      moe_zambia_textbook_ref: data.moe_zambia_textbook_ref,
      campus_id: resolvedCampusId,
      created_at: now,
      updated_at: now,
    };

    this.state.syllabus_topics.unshift(newTopic);
    this.persist();
    return newTopic;
  }

  public deleteSyllabusTopic(topicId: string): boolean {
    if (!this.state.syllabus_topics) return false;
    const initialLen = this.state.syllabus_topics.length;
    this.state.syllabus_topics = this.state.syllabus_topics.filter((t) => t.topic_id !== topicId);
    if (this.state.syllabus_topics.length !== initialLen) {
      this.persist();
      return true;
    }
    return false;
  }

  public setTopicFocusStatus(topicId: string, status: TopicFocusStatus): boolean {
    const topic = this.getSyllabusTopicById(topicId);
    if (!topic) return false;
    topic.focus_status = status;
    topic.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 16);
    this.persist();
    return true;
  }

  public linkExamToTopic(topicId: string, examId: string): boolean {
    const topic = this.getSyllabusTopicById(topicId);
    if (!topic) return false;
    topic.linked_exam_id = examId;
    topic.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 16);
    // Also set topic_id on the online exam
    const exam = this.getOnlineExamById(examId);
    if (exam) {
      exam.topic_id = topicId;
      exam.topic_title = topic.title;
    }
    if (topic.linked_material_id) {
      this.updateLearningMaterial(topic.linked_material_id, {
        linked_topic_id: topicId,
        linked_exam_id: examId,
      });
    }
    this.persist();
    return true;
  }

  public createExamForTopic(topicId: string, examData: Partial<OnlineExam>): OnlineExam | undefined {
    const topic = this.getSyllabusTopicById(topicId);
    if (!topic) return undefined;

    const exam_id = examData.exam_id || `CBT-TOPIC-${Date.now().toString(36).toUpperCase()}`;
    const newExam: OnlineExam = {
      exam_id,
      title: examData.title || `End-of-Module Exam: ${topic.title}`,
      subject: topic.subject,
      class_id: topic.class_id,
      class_name: topic.class_name,
      duration_minutes: examData.duration_minutes || 25,
      total_marks: examData.total_marks || (examData.questions?.reduce((acc, q) => acc + (q.points || 5), 0) || 20),
      passing_percentage: examData.passing_percentage || 50,
      instructions:
        examData.instructions ||
        `This proctored distance-learning exam assesses your understanding of "${topic.title}". Keep your camera and microphone open and remain in fullscreen until submission.`,
      status: 'published',
      allow_retake: examData.allow_retake ?? true,
      require_redo_approval: examData.require_redo_approval ?? true,
      shuffle_questions: examData.shuffle_questions ?? true,
      shuffle_options: examData.shuffle_options ?? true,
      show_results_immediately: examData.show_results_immediately ?? true,
      proctoring_enabled: examData.proctoring_enabled ?? true,
      require_camera_proctoring: examData.require_camera_proctoring ?? true,
      require_microphone_proctoring: examData.require_microphone_proctoring ?? true,
      enforce_fullscreen: examData.enforce_fullscreen ?? true,
      change_question_on_red_flag: examData.change_question_on_red_flag ?? true,
      auto_submit_on_cheating: examData.auto_submit_on_cheating ?? true,
      max_cheating_warnings: examData.max_cheating_warnings ?? 3,
      start_date: examData.start_date || new Date().toISOString().split('T')[0],
      end_date: examData.end_date || new Date(Date.now() + 60 * 86400000).toISOString().split('T')[0],
      created_by: topic.teacher_name,
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      term: topic.term,
      topic_id: topicId,
      topic_title: topic.title,
      reserve_questions: examData.reserve_questions,
      questions: examData.questions && examData.questions.length > 0 ? examData.questions : [
        {
          question_id: 'q1',
          question_text: `Which core principle is central to ${topic.title}?`,
          question_type: 'multiple_choice',
          points: 5,
          options: ['Option A (Fundamental)', 'Option B', 'Option C', 'Option D'],
          correct_answer: 'Option A (Fundamental)',
          explanation: `Covered in the introductory section of ${topic.title}.`,
        },
        {
          question_id: 'q2',
          question_text: `True or False: The concepts of ${topic.title} apply universally in this field.`,
          question_type: 'true_false',
          points: 5,
          options: ['True', 'False'],
          correct_answer: 'True',
          explanation: 'Refer to syllabus core theory notes.',
        },
      ],
    };

    if (!this.state.online_exams) this.state.online_exams = [];
    this.state.online_exams.unshift(newExam);
    topic.linked_exam_id = newExam.exam_id;
    if (topic.linked_material_id) {
      this.updateLearningMaterial(topic.linked_material_id, {
        linked_topic_id: topicId,
        linked_exam_id: newExam.exam_id,
      });
    }
    this.persist();
    return newExam;
  }

  // --- STUDENT TOPIC PROGRESS & STUDY TRACKING ---
  public getStudentTopicProgress(studentId: number, topicId?: string): StudentTopicProgress[] {
    if (!this.state.student_topic_progress) {
      this.state.student_topic_progress = cachedSyllabusModule ? [...cachedSyllabusModule.DEFAULT_STUDENT_TOPIC_PROGRESS] : [];
      if (this.state.student_topic_progress.length > 0) {
        this.persist();
      } else {
        this.ensureSyllabusDataLoaded();
      }
    }
    let list = this.state.student_topic_progress.filter((p) => p.student_id === studentId);
    if (topicId) {
      list = list.filter((p) => p.topic_id === topicId);
    }
    return list;
  }

  public markTopicSectionCompleted(
    studentId: number,
    topicId: string,
    sectionId: string,
    totalSections: number
  ): StudentTopicProgress {
    if (!this.state.student_topic_progress) {
      this.state.student_topic_progress = cachedSyllabusModule ? [...cachedSyllabusModule.DEFAULT_STUDENT_TOPIC_PROGRESS] : [];
    }
    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const existingIdx = this.state.student_topic_progress.findIndex(
      (p) => p.student_id === studentId && p.topic_id === topicId
    );

    if (existingIdx !== -1) {
      const current = this.state.student_topic_progress[existingIdx];
      const existingCompleted = Array.isArray(current.completed_sections) ? current.completed_sections : [];
      const nextCompleted = existingCompleted.includes(sectionId)
        ? existingCompleted
        : [...existingCompleted, sectionId];
      current.completed_sections = nextCompleted;
      current.last_studied_at = now;
      if (current.status !== 'tested') {
        const allDone = totalSections <= 0 || nextCompleted.length >= totalSections;
        current.status = allDone ? 'studied' : 'studying';
        if (allDone && !current.notes_read_at) {
          current.notes_read_at = now;
        }
      }
      this.persist();
      return current;
    }

    const completed = [sectionId];
    const allDone = totalSections <= 0 || completed.length >= totalSections;
    const newProg: StudentTopicProgress = {
      progress_id: `prog-${studentId}-${topicId}`,
      student_id: studentId,
      topic_id: topicId,
      status: allDone ? 'studied' : 'studying',
      completed_sections: completed,
      notes_read_at: allDone ? now : undefined,
      last_studied_at: now,
    };
    this.state.student_topic_progress.push(newProg);
    this.persist();
    return newProg;
  }

  public markTopicStudied(studentId: number, topicId: string): StudentTopicProgress {
    if (!this.state.student_topic_progress) {
      this.state.student_topic_progress = cachedSyllabusModule ? [...cachedSyllabusModule.DEFAULT_STUDENT_TOPIC_PROGRESS] : [];
    }
    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const topic = this.getSyllabusTopicById(topicId);
    const allSectionIds = (topic?.notes?.sections || []).map((s) => s.section_id);
    const existingIdx = this.state.student_topic_progress.findIndex(
      (p) => p.student_id === studentId && p.topic_id === topicId
    );

    if (existingIdx !== -1) {
      const current = this.state.student_topic_progress[existingIdx];
      current.status = current.status === 'tested' ? 'tested' : 'studied';
      current.last_studied_at = now;
      if (allSectionIds.length > 0) {
        const prev = Array.isArray(current.completed_sections) ? current.completed_sections : [];
        current.completed_sections = Array.from(new Set([...prev, ...allSectionIds]));
      }
      if (!current.notes_read_at) current.notes_read_at = now;
      this.persist();
      return current;
    }

    const newProg: StudentTopicProgress = {
      progress_id: `prog-${studentId}-${topicId}`,
      student_id: studentId,
      topic_id: topicId,
      status: 'studied',
      completed_sections: allSectionIds,
      notes_read_at: now,
      last_studied_at: now,
    };
    this.state.student_topic_progress.push(newProg);
    this.persist();
    return newProg;
  }

  public recordTopicTestResult(studentId: number, topicId: string, submission: OnlineExamSubmission): void {
    if (!this.state.student_topic_progress) {
      this.state.student_topic_progress = cachedSyllabusModule ? [...cachedSyllabusModule.DEFAULT_STUDENT_TOPIC_PROGRESS] : [];
    }
    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const exam = this.getOnlineExamById(submission.exam_id);
    const passThreshold = exam?.passing_percentage || 50;
    const testStatus = submission.percentage >= passThreshold ? 'passed' : 'needs_revision';

    const existingIdx = this.state.student_topic_progress.findIndex(
      (p) => p.student_id === studentId && p.topic_id === topicId
    );

    if (existingIdx !== -1) {
      const current = this.state.student_topic_progress[existingIdx];
      current.status = 'tested';
      current.test_score = submission.total_score;
      current.test_percentage = submission.percentage;
      current.test_status = testStatus;
      current.test_submission_id = submission.submission_id;
      current.marked_at = now;
      this.persist();
      return;
    }

    this.state.student_topic_progress.push({
      progress_id: `prog-${studentId}-${topicId}`,
      student_id: studentId,
      topic_id: topicId,
      status: 'tested',
      notes_read_at: now,
      last_studied_at: now,
      test_score: submission.total_score,
      test_percentage: submission.percentage,
      test_status: testStatus,
      test_submission_id: submission.submission_id,
      marked_at: now,
    });
    this.persist();
  }

  // --- MINISTRY OF EDUCATION ZAMBIA PUBLICATIONS, BOOKS, JOURNALS & CURRICULA ---
  public getZambiaPublications(filter?: {
    type?: ZambiaResourceType | 'all';
    level?: ZambiaEducationLevel | 'all';
    subject?: string;
    search?: string;
    classId?: number;
  }): ZambiaPublicationItem[] {
    let list: ZambiaPublicationItem[];
    if (this.state.zambia_publications && this.state.zambia_publications.length > 0) {
      list = this.state.zambia_publications;
    } else if (cachedZambiaModule) {
      list = cachedZambiaModule.ZAMBIA_MINISTRY_PUBLICATIONS;
    } else {
      this.ensureZambiaPublicationsLoaded();
      list = [];
    }

    if (!filter) return list;

    if (filter.type && filter.type !== 'all') {
      list = list.filter((p) => p.resource_type === filter.type);
    }
    if (filter.level && filter.level !== 'all' && filter.level !== 'all_levels') {
      list = list.filter((p) => p.education_level === filter.level || p.education_level === 'all_levels');
    }
    if (filter.classId && filter.classId > 0) {
      list = list.filter((p) =>
        this.isGradeResourceCompatibleWithClass({
          gradeLevels: p.grade_levels,
          educationLevel: p.education_level,
          subject: p.subject,
          targetClassId: filter.classId,
        })
      );
    }
    if (filter.subject && filter.subject !== 'all') {
      const subUpper = filter.subject.trim().toUpperCase();
      list = list.filter(
        (p) =>
          p.subject.toUpperCase() === subUpper ||
          p.subject === 'GENERAL CURRICULUM' ||
          (subUpper.includes('MATH') && p.subject.toUpperCase().includes('MATH')) ||
          (subUpper.includes('SCIENCE') && (p.subject.toUpperCase().includes('CHEM') || p.subject.toUpperCase().includes('BIO') || p.subject.toUpperCase().includes('SCIENCE')))
      );
    }
    if (filter.search && filter.search.trim()) {
      const q = filter.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.official_code && p.official_code.toLowerCase().includes(q)) ||
          p.subject.toLowerCase().includes(q) ||
          p.publisher.toLowerCase().includes(q) ||
          p.author_or_institution.toLowerCase().includes(q)
      );
    }
    return list;
  }

  public getZambiaPublicationById(id: string): ZambiaPublicationItem | undefined {
    const list = this.getZambiaPublications();
    return list.find((p) => p.id === id);
  }

  public linkTopicToZambiaResource(
    topicId: string,
    resourceId: string,
    textbookRef?: string
  ): boolean {
    const topic = this.state.syllabus_topics.find((t) => t.topic_id === topicId);
    const resource = this.getZambiaPublicationById(resourceId);
    if (!topic || !resource) return false;

    topic.moe_zambia_resource_id = resource.id;
    topic.moe_zambia_curriculum_code = resource.official_code || resource.id;
    if (textbookRef) {
      topic.moe_zambia_textbook_ref = textbookRef;
    } else if (resource.resource_type === 'approved_book') {
      topic.moe_zambia_textbook_ref = `${resource.publisher}: ${resource.title}`;
    }
    topic.updated_at = new Date().toISOString().split('T')[0];
    this.persist();
    return true;
  }

  public adoptZambiaPublicationAsSyllabusTopic(
    resourceId: string,
    classId: number,
    teacherId?: number,
    term?: string
  ): SyllabusFocusTopic | null {
    const resolvedTerm = term || this.getCurrentTerm();
    const resource = this.getZambiaPublicationById(resourceId);
    const cls = this.getClassById(classId);
    const tId = teacherId || cls?.class_teacher_id || this.state.teachers[0]?.teacher_id || 1;
    const teacher = this.state.teachers.find((t) => t.teacher_id === tId) || this.state.teachers[0];
    if (!resource || !cls) return null;

    const teacherName = teacher ? `${teacher.first_name} ${teacher.last_name}` : 'Subject Teacher';
    const newTopicId = `top-moe-${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];
    const endDate = new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0];
    const testDate = new Date(Date.now() + 18 * 86400000).toISOString().split('T')[0];

    const sampleExtract = resource.sample_extract;
    const resolvedSubject =
      resource.subject === 'GENERAL CURRICULUM' || resource.subject === 'ACADEMIC AUDIT & STANDARDS' || resource.subject === 'EDUCATIONAL RESEARCH & PEDAGOGY' || resource.subject === 'EDUCATIONAL POLICY'
        ? (cls.class_name.toUpperCase().includes('MATH') ? 'MATHEMATICS' : 'SCIENCE')
        : resource.subject;

    const newTopic: SyllabusFocusTopic = {
      topic_id: newTopicId,
      subject: resolvedSubject,
      class_id: classId,
      class_name: cls.class_name,
      title: `${resource.title.split(' - ')[0]}: ${sampleExtract?.chapter_or_article ? sampleExtract.chapter_or_article.replace('Chapter ', 'Ch. ').replace('Unit ', 'U. ') : 'Official Syllabus Module'}`,
      syllabus_code: resource.official_code || 'CDC-ZECF',
      term: resolvedTerm,
      academic_year: cls.academic_year || '2025-2026',
      teacher_id: tId,
      teacher_name: teacherName,
      focus_status: 'current_focus',
      focus_start_date: today,
      focus_end_date: endDate,
      target_test_date: testDate,
      learning_objectives: resource.key_competencies_covered || [
        'Master core learning competencies prescribed by Curriculum Development Centre (CDC) Zambia.',
        'Apply mathematical and scientific concepts to authentic Zambian problem contexts.',
        'Demonstrate proficiency aligned with Examinations Council of Zambia (ECZ) standards.',
      ],
      key_competencies: resource.key_competencies_covered || ['Curriculum Competency Mastery', 'ECZ Exam Readiness'],
      summary: resource.description,
      moe_zambia_resource_id: resource.id,
      moe_zambia_curriculum_code: resource.official_code,
      moe_zambia_textbook_ref: `${resource.publisher}: ${resource.title}`,
      campus_id: cls.campus_id || this.getWriteCampusId(),
      notes: {
        overview: `${resource.title}\nPublished by: ${resource.publisher} (${resource.publication_year}). Official Code: ${resource.official_code || 'N/A'}.\nApproval Status: ${resource.status.replace('_', ' ').toUpperCase()}.\n\n${resource.description}`,
        sections: [
          {
            section_id: 'sec-moe-1',
            title: sampleExtract?.chapter_or_article || '1. Official Ministry Syllabus Content & Key Learnings',
            content: sampleExtract?.content || resource.description,
            key_points: sampleExtract?.key_takeaways || [
              'Mandatory Zambian Curriculum standard prescribed by CDC Lusaka.',
              'Assessable under Examinations Council of Zambia (ECZ) guidelines.',
            ],
          },
        ],
        key_formulas: resource.subject === 'MATHEMATICS' ? ['Quadratic Formula: x = (-b ± √(b² - 4ac)) / (2a)', 'Determinant: det(A) = ad - bc', 'Simple Interest: I = (P × R × T) / 100'] : undefined,
        summary_takeaways: sampleExtract?.key_takeaways || ['Prescribed Ministry of Education Zambia curriculum content.'],
        study_tips: sampleExtract?.pedagogical_guidance || 'Consult prescribed ZEPH textbooks and review past ECZ examination papers.',
        last_updated: today,
      },
      created_at: today,
      updated_at: today,
    };

    this.state.syllabus_topics.unshift(newTopic);
    this.persist();
    return newTopic;
  }

  public getRecommendedZambiaResourcesForSubject(subject: string, gradeLevel?: string): ZambiaPublicationItem[] {
    return this.getZambiaPublications({
      subject,
      search: gradeLevel,
    });
  }

  public addCustomZambiaPublication(
    pub: Omit<ZambiaPublicationItem, 'id'> & { id?: string }
  ): ZambiaPublicationItem {
    if (!this.state.zambia_publications || this.state.zambia_publications.length === 0) {
      this.state.zambia_publications = cachedZambiaModule ? [...cachedZambiaModule.ZAMBIA_MINISTRY_PUBLICATIONS] : [];
    }
    const created: ZambiaPublicationItem = {
      ...pub,
      id: pub.id || `cdc-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    this.state.zambia_publications = [created, ...this.state.zambia_publications];
    this.persist();
    return created;
  }

  public getMatchingClassIdsForGradeLabels(gradeLabels: string[]): number[] {
    const classes = this.state.classes || [];
    const tokens = new Set<string>();
    let includeAllClasses = false;
    gradeLabels.forEach((raw) => {
      const upper = String(raw || '').toUpperCase();
      if (upper.includes('ALL GRADES') || upper.includes('ALL LEVEL') || upper.includes('EARLY CHILDHOOD')) {
        if (upper.includes('ALL GRADES') || upper.includes('ALL LEVEL')) {
          includeAllClasses = true;
        }
      }
      // Handle explicit ranges like "Grade 10 - 12", "Grade 8 - 9", "Grade 5 - 7", "Form 1 - 4"
      const rangeMatches = [...upper.matchAll(/(GRADE|FORM|CLASS)\s*(\d+)\s*(?:-|TO)\s*(\d+)/g)];
      rangeMatches.forEach((m) => {
        const prefix = m[1];
        const start = Number(m[2]);
        const end = Number(m[3]);
        if (start > 0 && end >= start && end - start <= 12) {
          for (let n = start; n <= end; n++) {
            tokens.add(`${prefix} ${n}`);
            tokens.add(`GRADE ${n}`);
            tokens.add(`FORM ${n}`);
          }
        }
      });
      const singleMatches = [...upper.matchAll(/(GRADE|FORM|CLASS)\s*(\d+)/g)];
      singleMatches.forEach((m) => {
        const n = Number(m[2]);
        tokens.add(`${m[1]} ${n}`);
        tokens.add(`GRADE ${n}`);
        if (n >= 8 && n <= 12) {
          // Zambia Form 1..5 <-> Grade 8..12 equivalence helpers
          tokens.add(`FORM ${n - 7}`);
        }
        if (m[1] === 'FORM' && n >= 1 && n <= 5) {
          tokens.add(`GRADE ${n + 7}`);
        }
      });
    });

    if (includeAllClasses) {
      return classes.map((c) => c.class_id);
    }
    const matched = classes.filter((cls) => {
      const clsUpper = `${cls.class_name || ''} ${cls.section_division || ''} ${cls.section || ''}`.toUpperCase();
      return Array.from(tokens).some((tok) => new RegExp(`\\b${tok}\\b`, 'i').test(clsUpper));
    });
    return matched.map((c) => c.class_id);
  }

  public getGradeResourceAttachments(filter?: {
    classId?: number;
    resourceId?: string;
    sourceKind?: GradeResourceAttachment['source_kind'];
  }): GradeResourceAttachment[] {
    let list = this.scopeCollection(this.state.grade_resource_attachments || [], true);
    if (filter?.classId && filter.classId > 0) {
      list = list.filter((a) => a.class_id === 'all' || Number(a.class_id) === Number(filter.classId));
    }
    if (filter?.resourceId) {
      list = list.filter((a) => a.resource_id === filter.resourceId);
    }
    if (filter?.sourceKind) {
      list = list.filter((a) => a.source_kind === filter.sourceKind);
    }
    return list;
  }

  public attachResourceToClasses(params: {
    resource_id: string;
    source_kind: GradeResourceAttachment['source_kind'];
    title: string;
    subject: string;
    resource_type: string;
    official_code?: string;
    classIds: Array<number | 'all'>;
    attached_by: string;
    notes?: string;
  }): GradeResourceAttachment[] {
    if (!this.state.grade_resource_attachments) this.state.grade_resource_attachments = [];
    const createdList: GradeResourceAttachment[] = [];
    const nowIso = new Date().toISOString();

    params.classIds.forEach((cid) => {
      const normalizedCid: number | 'all' = cid === 'all' ? 'all' : Number(cid);
      const cls = normalizedCid === 'all' ? undefined : this.state.classes.find((c) => c.class_id === normalizedCid);
      const className = normalizedCid === 'all' ? 'All Grades / Whole School' : cls?.class_name || `Class #${normalizedCid}`;
      const resolvedCampusId = cls?.campus_id || this.getWriteCampusId();
      const existingIdx = this.state.grade_resource_attachments!.findIndex(
        (a) =>
          a.resource_id === params.resource_id &&
          a.source_kind === params.source_kind &&
          String(a.class_id) === String(normalizedCid) &&
          (!a.campus_id || a.campus_id === resolvedCampusId)
      );
      const record: GradeResourceAttachment = {
        attachment_id: existingIdx !== -1 ? this.state.grade_resource_attachments![existingIdx].attachment_id : `gra_${Date.now()}_${normalizedCid}_${Math.random().toString(36).slice(2, 6)}`,
        resource_id: params.resource_id,
        source_kind: params.source_kind,
        title: params.title,
        subject: params.subject,
        resource_type: params.resource_type,
        official_code: params.official_code,
        class_id: normalizedCid,
        class_name: className,
        attached_by: params.attached_by,
        attached_at: nowIso,
        notes: params.notes?.trim() || undefined,
        campus_id: resolvedCampusId,
      };
      if (existingIdx !== -1) {
        this.state.grade_resource_attachments![existingIdx] = record;
      } else {
        this.state.grade_resource_attachments!.unshift(record);
      }
      createdList.push(record);
    });

    this.persist();
    return createdList;
  }

  public removeGradeResourceAttachment(attachmentId: string): boolean {
    if (!this.state.grade_resource_attachments) return false;
    const prev = this.state.grade_resource_attachments.length;
    this.state.grade_resource_attachments = this.state.grade_resource_attachments.filter(
      (a) => a.attachment_id !== attachmentId
    );
    if (this.state.grade_resource_attachments.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  // --- VIDEO CONFERENCING, LIVE LESSONS, STAFF & PARENT MEETINGS ---
  public getLiveLessons(
    classId?: number,
    options?: {
      viewerRole?: UserRole | 'student' | 'parent' | 'teacher' | 'admin';
      parentClassIds?: number[];
      allowedClassIds?: number[];
      meetingType?: LiveMeetingType | 'all';
    }
  ): LiveLesson[] {
    const list = this.scopeCollection(Array.isArray(this.state.live_lessons) ? this.state.live_lessons : [], true);
    const activeCampusFilter = this.getEffectiveCampusFilter();
    const classMap = new Map(this.getClasses().map((c) => [c.class_id, c]));
    const viewerRole = options?.viewerRole;
    const parentClassSet = options?.parentClassIds ? new Set(options.parentClassIds.map(Number)) : null;
    const allowedClassSet = options?.allowedClassIds ? new Set(options.allowedClassIds.map(Number)) : null;

    let filtered = list.filter((l) => {
      const mType: LiveMeetingType = l.meeting_type || 'class_lesson';
      if (options?.meetingType && options.meetingType !== 'all' && mType !== options.meetingType) {
        return false;
      }

      if (viewerRole === 'student') {
        if (mType === 'staff_meeting' || mType === 'parent_meeting') return false;
        if (classId && Number(l.class_id) > 0 && Number(l.class_id) !== Number(classId)) return false;
        return true;
      }

      if (viewerRole === 'parent') {
        if (mType !== 'parent_meeting' && mType !== 'all_school') return false;
        if (Number(l.class_id) > 0 && parentClassSet && parentClassSet.size > 0) {
          if (!parentClassSet.has(Number(l.class_id))) return false;
        } else if (classId && Number(l.class_id) > 0 && Number(l.class_id) !== Number(classId)) {
          return false;
        }
        return true;
      }

      if (allowedClassSet && mType === 'class_lesson') {
        if (!allowedClassSet.has(Number(l.class_id))) return false;
      }

      if (classId && Number(l.class_id) > 0 && Number(l.class_id) !== Number(classId)) return false;
      if (!classId && activeCampusFilter !== 'ALL' && Number(l.class_id) > 0) {
        const cls = classMap.get(Number(l.class_id));
        if (cls && cls.campus_id && cls.campus_id !== activeCampusFilter) return false;
      }
      return true;
    });

    const statusWeight: Record<LiveLessonStatus, number> = { live: 0, scheduled: 1, ended: 2 };
    filtered.sort((a, b) => {
      const wa = statusWeight[a.status] ?? 1;
      const wb = statusWeight[b.status] ?? 1;
      if (wa !== wb) return wa - wb;
      const dtA = `${a.scheduled_date || ''} ${a.start_time || ''}`;
      const dtB = `${b.scheduled_date || ''} ${b.start_time || ''}`;
      return dtB.localeCompare(dtA);
    });
    return filtered;
  }

  public getLiveLessonById(lessonId: string): LiveLesson | undefined {
    return this.getLiveLessons().find((l) => l.lesson_id === lessonId);
  }

  public getLiveLessonByRoomCode(roomCode: string): LiveLesson | undefined {
    const clean = roomCode.trim().toUpperCase();
    if (!clean) return undefined;
    return this.getLiveLessons().find(
      (l) => String(l.room_code || '').trim().toUpperCase() === clean ||
             String(l.room_code || '').trim().toUpperCase() === `RYN-${clean}`
    );
  }

  public saveLiveLesson(
    lessonData: Partial<LiveLesson> & {
      title: string;
      subject: string;
      class_id: number;
      teacher_name: string;
    }
  ): LiveLesson {
    if (!this.state.live_lessons) this.state.live_lessons = [];
    const mType: LiveMeetingType = lessonData.meeting_type || 'class_lesson';
    const normalizedClassId = mType === 'staff_meeting' || mType === 'all_school' ? 0 : Number(lessonData.class_id || 0);
    const cls = normalizedClassId > 0 ? this.state.classes.find((c) => c.class_id === normalizedClassId) : undefined;
    const resolvedClassName =
      lessonData.class_name ||
      (mType === 'staff_meeting'
        ? 'Members of Staff'
        : mType === 'all_school'
        ? 'Entire School Community'
        : mType === 'parent_meeting'
        ? (cls ? `${cls.class_name} Parents & Guardians` : 'All Parents & Guardians')
        : (cls?.class_name || (normalizedClassId === 0 ? 'All Classes' : `Class #${normalizedClassId}`)));
    const resolvedCampusId = lessonData.campus_id || cls?.campus_id || this.getWriteCampusId();

    const nowIso = new Date().toISOString();
    const existingIdx = lessonData.lesson_id
      ? this.state.live_lessons.findIndex((l) => l.lesson_id === lessonData.lesson_id)
      : -1;

    if (existingIdx !== -1) {
      const prev = this.state.live_lessons[existingIdx];
      const updated: LiveLesson = {
        ...prev,
        ...lessonData,
        campus_id: lessonData.campus_id || prev.campus_id || resolvedCampusId,
        meeting_type: mType,
        class_id: normalizedClassId,
        class_name: resolvedClassName,
        duration_minutes: Math.max(10, Number(lessonData.duration_minutes || prev.duration_minutes || 45)),
      };
      this.state.live_lessons[existingIdx] = updated;
      this.persist();
      return updated;
    }

    const randomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const created: LiveLesson = {
      lesson_id: lessonData.lesson_id || `live-${Date.now()}-${randomCode}`,
      meeting_type: mType,
      title: lessonData.title.trim(),
      subject: lessonData.subject,
      class_id: normalizedClassId,
      class_name: resolvedClassName,
      teacher_id: lessonData.teacher_id,
      host_user_id: lessonData.host_user_id,
      teacher_name: lessonData.teacher_name,
      scheduled_date: lessonData.scheduled_date || nowIso.slice(0, 10),
      start_time: lessonData.start_time || nowIso.slice(11, 16),
      duration_minutes: Math.max(10, Number(lessonData.duration_minutes || 45)),
      status: lessonData.status || 'scheduled',
      provider: lessonData.provider || 'built_in_webrtc',
      room_code: lessonData.room_code || `RYN-${randomCode}`,
      external_url: lessonData.external_url?.trim() || undefined,
      notes: lessonData.notes?.trim() || undefined,
      allow_student_camera: lessonData.allow_student_camera ?? true,
      allow_student_mic: lessonData.allow_student_mic ?? true,
      allow_student_screen_share: lessonData.allow_student_screen_share ?? true,
      allow_student_whiteboard: lessonData.allow_student_whiteboard ?? false,
      allow_whiteboard_view: lessonData.allow_whiteboard_view ?? false,
      allow_chat: lessonData.allow_chat ?? true,
      require_join_approval:
        mType === 'class_lesson'
          ? lessonData.require_join_approval !== false
          : lessonData.require_join_approval ?? false,
      started_at: lessonData.status === 'live' ? nowIso : undefined,
      term: lessonData.term || this.getCurrentTerm(),
      academic_year: lessonData.academic_year || this.getSystemInfo().academic_year || '2026',
      campus_id: resolvedCampusId,
      created_at: nowIso,
    };
    this.state.live_lessons.unshift(created);
    this.persist();
    return created;
  }

  public setLiveLessonStatus(lessonId: string, status: LiveLessonStatus): LiveLesson | null {
    if (!this.state.live_lessons) return null;
    const idx = this.state.live_lessons.findIndex((l) => l.lesson_id === lessonId);
    if (idx === -1) return null;
    const nowIso = new Date().toISOString();
    const current = this.state.live_lessons[idx];
    const updated: LiveLesson = {
      ...current,
      status,
      started_at: status === 'live' ? (current.started_at || nowIso) : current.started_at,
      ended_at: status === 'ended' ? nowIso : undefined,
    };
    this.state.live_lessons[idx] = updated;
    this.persist();
    return updated;
  }

  public deleteLiveLesson(lessonId: string): boolean {
    if (!this.state.live_lessons) return false;
    const prevLen = this.state.live_lessons.length;
    this.state.live_lessons = this.state.live_lessons.filter((l) => l.lesson_id !== lessonId);
    if (this.state.live_lesson_attendance) {
      this.state.live_lesson_attendance = this.state.live_lesson_attendance.filter(
        (a) => a.lesson_id !== lessonId
      );
    }
    if (this.state.live_lesson_join_requests) {
      this.state.live_lesson_join_requests = this.state.live_lesson_join_requests.filter(
        (jr) => jr.lesson_id !== lessonId
      );
    }
    if (this.state.live_lessons.length !== prevLen) {
      this.persist();
      return true;
    }
    return false;
  }

  public getLiveLessonAttendance(lessonId?: string): LiveLessonAttendance[] {
    const list = this.scopeCollection(
      Array.isArray(this.state.live_lesson_attendance) ? this.state.live_lesson_attendance : []
    );
    if (lessonId) {
      return list.filter((a) => a.lesson_id === lessonId);
    }
    return list;
  }

  public recordLiveLessonAttendance(lessonId: string, student: Student): LiveLessonAttendance {
    if (!this.state.live_lesson_attendance) this.state.live_lesson_attendance = [];
    const attendanceKey = `${lessonId}::${student.student_id}`;
    const nowIso = new Date().toISOString();
    const resolvedCampusId = student.campus_id || this.getWriteCampusId();
    const idx = this.state.live_lesson_attendance.findIndex((a) => a.attendance_key === attendanceKey);
    if (idx !== -1) {
      const updated = {
        ...this.state.live_lesson_attendance[idx],
        campus_id: this.state.live_lesson_attendance[idx].campus_id || resolvedCampusId,
        last_seen_at: nowIso,
      };
      this.state.live_lesson_attendance[idx] = updated;
      this.persist();
      return updated;
    }
    const record: LiveLessonAttendance = {
      attendance_key: attendanceKey,
      lesson_id: lessonId,
      student_id: Number(student.student_id),
      student_name: `${student.first_name} ${student.last_name}`.trim(),
      admission_no: student.admission_no,
      class_id: Number(student.class_id || 0),
      campus_id: resolvedCampusId,
      joined_at: nowIso,
      last_seen_at: nowIso,
    };
    this.state.live_lesson_attendance.push(record);
    this.persist();
    return record;
  }

  public getLiveLessonJoinRequests(lessonId?: string): LiveLessonJoinRequest[] {
    const list = this.scopeCollection(
      Array.isArray(this.state.live_lesson_join_requests) ? this.state.live_lesson_join_requests : []
    );
    if (lessonId) {
      return list.filter((r) => r.lesson_id === lessonId);
    }
    return list;
  }

  public getLiveLessonJoinRequestForUser(lessonId: string, userId: number): LiveLessonJoinRequest | undefined {
    return this.getLiveLessonJoinRequests(lessonId).find(
      (r) => Number(r.user_id) === Number(userId)
    );
  }

  public requestJoinLiveLesson(
    lessonId: string,
    requester: {
      user_id: number;
      student_id?: number;
      student_name: string;
      admission_no?: string;
      class_id?: number;
    }
  ): LiveLessonJoinRequest {
    if (!this.state.live_lesson_join_requests) this.state.live_lesson_join_requests = [];
    const reqKey = `${lessonId}::${requester.user_id}`;
    const nowIso = new Date().toISOString();
    const cls = requester.class_id ? this.state.classes.find((c) => Number(c.class_id) === Number(requester.class_id)) : undefined;
    const lesson = this.state.live_lessons?.find((l) => l.lesson_id === lessonId);
    const resolvedCampusId = lesson?.campus_id || cls?.campus_id || this.getWriteCampusId();
    const idx = this.state.live_lesson_join_requests.findIndex(
      (r) =>
        r.request_key === reqKey ||
        r.request_id === reqKey ||
        (r.lesson_id === lessonId && Number(r.user_id) === Number(requester.user_id))
    );
    if (idx !== -1) {
      const prev = this.state.live_lesson_join_requests[idx];
      if (prev.status === 'approved') return prev;
      const updated: LiveLessonJoinRequest = {
        ...prev,
        request_key: reqKey,
        request_id: reqKey,
        requester_name: prev.requester_name || requester.student_name,
        student_name: prev.student_name || requester.student_name,
        requester_role: prev.requester_role || 'student',
        campus_id: prev.campus_id || resolvedCampusId,
        status: 'pending',
        requested_at: nowIso,
      };
      this.state.live_lesson_join_requests[idx] = updated;
      this.persist();
      return updated;
    }
    const created: LiveLessonJoinRequest = {
      request_key: reqKey,
      request_id: reqKey,
      lesson_id: lessonId,
      user_id: Number(requester.user_id),
      student_id: requester.student_id,
      requester_name: requester.student_name,
      student_name: requester.student_name,
      requester_role: 'student',
      admission_no: requester.admission_no,
      class_id: requester.class_id,
      class_name: cls?.class_name,
      campus_id: resolvedCampusId,
      status: 'pending',
      requested_at: nowIso,
    };
    this.state.live_lesson_join_requests.unshift(created);
    this.persist();
    return created;
  }

  public reviewLiveLessonJoinRequest(
    lessonId: string,
    userId: number,
    status: 'approved' | 'rejected',
    reviewerName: string,
    requesterFallback?: { student_id?: number; student_name?: string; admission_no?: string; class_id?: number }
  ): LiveLessonJoinRequest {
    if (!this.state.live_lesson_join_requests) this.state.live_lesson_join_requests = [];
    const reqKey = `${lessonId}::${userId}`;
    const nowIso = new Date().toISOString();
    const lesson = this.state.live_lessons?.find((l) => l.lesson_id === lessonId);
    const resolvedCampusId = lesson?.campus_id || this.getWriteCampusId();
    const idx = this.state.live_lesson_join_requests.findIndex(
      (r) =>
        r.request_key === reqKey ||
        r.request_id === reqKey ||
        (r.lesson_id === lessonId && Number(r.user_id) === Number(userId))
    );
    if (idx !== -1) {
      const prev = this.state.live_lesson_join_requests[idx];
      const updated: LiveLessonJoinRequest = {
        ...prev,
        request_key: prev.request_key || reqKey,
        requester_name: prev.requester_name || prev.student_name || requesterFallback?.student_name || `Learner #${userId}`,
        requester_role: prev.requester_role || 'student',
        campus_id: prev.campus_id || resolvedCampusId,
        status,
        reviewed_at: nowIso,
        reviewed_by: reviewerName,
      };
      this.state.live_lesson_join_requests[idx] = updated;
      this.persist();
      return updated;
    }
    const fallbackName = requesterFallback?.student_name || `Learner #${userId}`;
    const created: LiveLessonJoinRequest = {
      request_key: reqKey,
      request_id: reqKey,
      lesson_id: lessonId,
      user_id: Number(userId),
      student_id: requesterFallback?.student_id,
      requester_name: fallbackName,
      student_name: fallbackName,
      requester_role: 'student',
      admission_no: requesterFallback?.admission_no,
      class_id: requesterFallback?.class_id,
      campus_id: resolvedCampusId,
      status,
      requested_at: nowIso,
      reviewed_at: nowIso,
      reviewed_by: reviewerName,
    };
    this.state.live_lesson_join_requests.unshift(created);
    this.persist();
    return created;
  }

  public approveAllLiveLessonJoinRequests(lessonId: string, reviewerName: string): number {
    if (!this.state.live_lesson_join_requests) return 0;
    const nowIso = new Date().toISOString();
    let count = 0;
    this.state.live_lesson_join_requests = this.state.live_lesson_join_requests.map((r) => {
      if (r.lesson_id === lessonId && r.status === 'pending') {
        count += 1;
        return { ...r, status: 'approved', reviewed_at: nowIso, reviewed_by: reviewerName };
      }
      return r;
    });
    if (count > 0) this.persist();
    return count;
  }

  // --- TEACHER-AUTHORIZED SHARED WHITEBOARD ---
  public getSharedWhiteboard(): SharedWhiteboardConfig {
    const campus = this.getActiveOrTargetCampus();
    const wb = campus
      ? campus.shared_whiteboard || (this.isPrimaryCampus(campus.campus_id) ? this.state.shared_whiteboard : undefined)
      : this.state.shared_whiteboard;
    if (!wb || typeof wb !== 'object') {
      return {
        authorized_for_students: false,
        allow_student_draw: false,
        background: 'blank',
        items: [],
      };
    }
    return {
      authorized_for_students: Boolean(wb.authorized_for_students),
      allow_student_draw: Boolean(wb.allow_student_draw),
      authorized_by: wb.authorized_by,
      background: wb.background || 'blank',
      items: Array.isArray(wb.items) ? wb.items : [],
      updated_at: wb.updated_at,
    };
  }

  public updateSharedWhiteboard(partial: Partial<SharedWhiteboardConfig>): SharedWhiteboardConfig {
    const current = this.getSharedWhiteboard();
    const next: SharedWhiteboardConfig = {
      ...current,
      ...partial,
      items: Array.isArray(partial.items) ? partial.items : current.items,
      updated_at: new Date().toISOString(),
    };
    const campus = this.getActiveOrTargetCampus();
    if (campus) {
      campus.shared_whiteboard = next;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.shared_whiteboard = next;
    }
    this.persist();
    return next;
  }

  public isWhiteboardAuthorizedForStudent(classId?: number): boolean {
    if (this.getSharedWhiteboard().authorized_for_students) return true;
    const lessons = this.getLiveLessons(classId, { viewerRole: 'student' });
    return lessons.some((l) => l.status === 'live' && l.allow_whiteboard_view === true);
  }

  // --- DEMO DATA PURGE & CLEAN RESET ---
  public clearAllDemoData(): void {
    // Retain essential school structure (users, campuses, classes, subjects, academic years)
    // Purge all dummy transactional / demo records and mock students:
    this.state.students = [];
    this.state.attendance = [];
    this.state.marks = [];
    this.state.fees = [];
    this.state.exams = [];
    this.state.exam_marks = [];
    this.state.subject_scores = [];
    this.state.student_electives = [];
    this.state.transport_assignments = [];
    this.state.meal_cards = [];
    this.state.meal_logs = [];
    this.state.weekly_meal_marking = [];
    this.state.hostel_allocations = [];
    this.state.exeat_permits = [];
    this.state.notices = [];
    this.state.learning_materials = [];
    this.state.homework_submissions = [];
    this.state.online_exam_submissions = [];
    this.state.live_lessons = [];
    this.state.live_lesson_attendance = [];
    this.state.live_lesson_join_requests = [];
    this.state.shared_whiteboard = {
      authorized_for_students: false,
      allow_student_draw: false,
      background: 'blank',
      items: [],
    };
    // Reset online exams to default starter exam
    this.state.online_exams = cachedSyllabusModule
      ? [...DEFAULT_ONLINE_EXAMS, ...cachedSyllabusModule.DEFAULT_TOPIC_ONLINE_EXAMS]
      : [...DEFAULT_ONLINE_EXAMS];
    this.state.syllabus_topics = cachedSyllabusModule ? [...cachedSyllabusModule.DEFAULT_SYLLABUS_FOCUS_TOPICS] : [];
    this.state.student_topic_progress = [];
    this.state.jolly_phonics_plans = [];
    this.ensureSyllabusDataLoaded();
    if (this.state.result_lock) {
      this.state.result_lock = {
        ...this.state.result_lock,
        student_locks: {},
        term_student_locks: {},
      };
    }

    this.persist();
  }

  // --- LOGIN & RESULT DOWNLOAD AUDIT TRAIL ---
  public getLoginAuditLogs(): LoginAuditEntry[] {
    const list = Array.isArray(this.state.login_audit_logs) ? this.state.login_audit_logs : [];
    return this.scopeCollection(list);
  }

  public getResultDownloadLogs(): ResultDownloadLogEntry[] {
    const list = Array.isArray(this.state.result_download_logs) ? this.state.result_download_logs : [];
    return this.scopeCollection(list);
  }

  public replaceAuditLogsFromServer(params: {
    login_audit_logs?: LoginAuditEntry[];
    result_download_logs?: ResultDownloadLogEntry[];
  }): void {
    this.suppressAutoSync = true;
    try {
      if (Array.isArray(params.login_audit_logs)) {
        this.state.login_audit_logs = params.login_audit_logs;
      }
      if (Array.isArray(params.result_download_logs)) {
        this.state.result_download_logs = params.result_download_logs;
      }
      this.persist();
    } finally {
      this.suppressAutoSync = false;
    }
  }

  public recordLoginAudit(params: {
    user_id?: number;
    username: string;
    display_name?: string;
    role: string;
    status: 'success' | 'failed';
    portal: 'node' | 'php' | 'offline';
    campus_id?: string;
  }): LoginAuditEntry {
    if (!Array.isArray(this.state.login_audit_logs)) this.state.login_audit_logs = [];
    const userMatch = params.user_id ? this.state.users.find((u) => Number(u.id) === Number(params.user_id)) : undefined;
    const entry: LoginAuditEntry = {
      log_id: `lgn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      user_id: params.user_id,
      username: params.username,
      display_name: params.display_name || params.username,
      role: params.role || 'unknown',
      status: params.status,
      portal: params.portal,
      campus_id: params.campus_id || userMatch?.campus_id || this.getWriteCampusId(),
      user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 120) : 'Browser',
      timestamp: new Date().toISOString(),
    };
    this.state.login_audit_logs.unshift(entry);
    this.state.login_audit_logs = this.state.login_audit_logs.slice(0, 500);
    this.persist();
    return entry;
  }

  public recordResultDownload(params: {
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
  }): ResultDownloadLogEntry {
    if (!Array.isArray(this.state.result_download_logs)) this.state.result_download_logs = [];
    const stuMatch = params.target_student_id
      ? this.state.students.find((s) => Number(s.student_id) === Number(params.target_student_id))
      : undefined;
    const entry: ResultDownloadLogEntry = {
      log_id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...params,
      campus_id: params.campus_id || stuMatch?.campus_id || this.getWriteCampusId(),
      timestamp: new Date().toISOString(),
    };
    this.state.result_download_logs.unshift(entry);
    this.state.result_download_logs = this.state.result_download_logs.slice(0, 500);
    this.suppressAutoSync = true;
    try {
      this.persist();
    } finally {
      this.suppressAutoSync = false;
    }
    return entry;
  }

  public clearAuditLogs(scope: 'login' | 'download' | 'all' = 'all'): void {
    if (scope === 'login' || scope === 'all') {
      this.state.login_audit_logs = [];
    }
    if (scope === 'download' || scope === 'all') {
      this.state.result_download_logs = [];
    }
    this.persist();
  }

  // --- JOLLY PHONICS STEP-BY-STEP LEARNER PLANS ---
  public getJollyPhonicsPlans(filter?: { classId?: number; studentId?: number }): JollyPhonicsLearnerPlan[] {
    const list = this.scopeCollection(
      Array.isArray(this.state.jolly_phonics_plans) ? this.state.jolly_phonics_plans : []
    );
    return list
      .filter((plan) => {
        if (filter?.classId && Number(plan.class_id) !== Number(filter.classId)) return false;
        if (filter?.studentId && Number(plan.student_id) !== Number(filter.studentId)) return false;
        return true;
      })
      .map((plan) => ({
        ...plan,
        student_id: Number(plan.student_id),
        class_id: Number(plan.class_id),
        unlocked: Boolean(plan.unlocked),
        unlocked_up_to_step: Math.max(1, Math.min(12, Number(plan.unlocked_up_to_step || 12))),
        current_step: Math.max(1, Math.min(12, Number(plan.current_step || 1))),
        completed_steps: Array.isArray(plan.completed_steps) ? [...plan.completed_steps] : [],
        mastered_sounds: Array.isArray(plan.mastered_sounds) ? [...plan.mastered_sounds] : [],
        step_check_scores: plan.step_check_scores ? { ...plan.step_check_scores } : {},
        mastered_reading_stages: Array.isArray(plan.mastered_reading_stages) ? [...plan.mastered_reading_stages] : [],
        stage_check_scores: plan.stage_check_scores ? { ...plan.stage_check_scores } : {},
        word_builder_words: Array.isArray(plan.word_builder_words) ? [...plan.word_builder_words] : [],
      }));
  }

  public getStudentJollyPhonicsPlan(studentId: number): JollyPhonicsLearnerPlan | undefined {
    const list = this.getJollyPhonicsPlans({ studentId });
    return list[0];
  }

  public unlockJollyPhonicsForStudent(params: {
    studentId: number;
    classId: number;
    unlocked: boolean;
    unlockedUpToStep?: number;
    teacherId?: number;
    teacherName?: string;
    teacherNote?: string;
  }): JollyPhonicsLearnerPlan {
    if (!Array.isArray(this.state.jolly_phonics_plans)) {
      this.state.jolly_phonics_plans = [];
    }
    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const boundedMaxStep = Math.max(1, Math.min(12, Math.round(params.unlockedUpToStep ?? 12)));
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(params.studentId));
    const resolvedCampusId = stu?.campus_id || this.getWriteCampusId();
    const idx = this.state.jolly_phonics_plans.findIndex((p) => Number(p.student_id) === Number(params.studentId));

    if (idx !== -1) {
      const existing = this.state.jolly_phonics_plans[idx];
      const nextCurrent = Math.max(1, Math.min(boundedMaxStep, Number(existing.current_step || 1)));
      const updated: JollyPhonicsLearnerPlan = {
        ...existing,
        student_id: Number(params.studentId),
        class_id: Number(params.classId || existing.class_id),
        campus_id: existing.campus_id || resolvedCampusId,
        unlocked: params.unlocked,
        unlocked_up_to_step: params.unlockedUpToStep !== undefined ? boundedMaxStep : existing.unlocked_up_to_step || 12,
        current_step: nextCurrent,
        teacher_note: params.teacherNote !== undefined ? params.teacherNote : existing.teacher_note,
        unlocked_by_teacher_id: params.teacherId ?? existing.unlocked_by_teacher_id,
        unlocked_by_name: params.teacherName ?? existing.unlocked_by_name,
        unlocked_at: params.unlocked ? (existing.unlocked_at || now) : existing.unlocked_at,
      };
      this.state.jolly_phonics_plans[idx] = updated;
      this.persist();
      return updated;
    }

    const created: JollyPhonicsLearnerPlan = {
      plan_id: `jp_${params.studentId}_${Date.now()}`,
      student_id: Number(params.studentId),
      class_id: Number(params.classId),
      campus_id: resolvedCampusId,
      unlocked: params.unlocked,
      unlocked_up_to_step: boundedMaxStep,
      current_step: 1,
      completed_steps: [],
      mastered_sounds: [],
      step_check_scores: {},
      mastered_reading_stages: [],
      stage_check_scores: {},
      word_builder_words: [],
      teacher_note: params.teacherNote || '',
      unlocked_by_teacher_id: params.teacherId,
      unlocked_by_name: params.teacherName,
      unlocked_at: params.unlocked ? now : undefined,
    };
    this.state.jolly_phonics_plans.push(created);
    this.persist();
    return created;
  }

  public bulkUnlockJollyPhonicsForClass(params: {
    studentIds: number[];
    classId: number;
    unlocked: boolean;
    unlockedUpToStep?: number;
    teacherId?: number;
    teacherName?: string;
  }): number {
    if (!Array.isArray(this.state.jolly_phonics_plans)) {
      this.state.jolly_phonics_plans = [];
    }
    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const boundedMaxStep = Math.max(1, Math.min(12, Math.round(params.unlockedUpToStep ?? 12)));
    const cls = this.state.classes.find((c) => Number(c.class_id) === Number(params.classId));
    let updatedCount = 0;

    params.studentIds.forEach((studentId) => {
      const stu = this.state.students.find((s) => Number(s.student_id) === Number(studentId));
      const resolvedCampusId = stu?.campus_id || cls?.campus_id || this.getWriteCampusId();
      const idx = this.state.jolly_phonics_plans!.findIndex((p) => Number(p.student_id) === Number(studentId));
      if (idx !== -1) {
        const existing = this.state.jolly_phonics_plans![idx];
        this.state.jolly_phonics_plans![idx] = {
          ...existing,
          student_id: Number(studentId),
          class_id: Number(params.classId || existing.class_id),
          campus_id: existing.campus_id || resolvedCampusId,
          unlocked: params.unlocked,
          unlocked_up_to_step: params.unlockedUpToStep !== undefined ? boundedMaxStep : existing.unlocked_up_to_step || 12,
          current_step: Math.max(1, Math.min(boundedMaxStep, Number(existing.current_step || 1))),
          unlocked_by_teacher_id: params.teacherId ?? existing.unlocked_by_teacher_id,
          unlocked_by_name: params.teacherName ?? existing.unlocked_by_name,
          unlocked_at: params.unlocked ? (existing.unlocked_at || now) : existing.unlocked_at,
        };
      } else {
        this.state.jolly_phonics_plans!.push({
          plan_id: `jp_${studentId}_${Date.now()}_${updatedCount}`,
          student_id: Number(studentId),
          class_id: Number(params.classId),
          campus_id: resolvedCampusId,
          unlocked: params.unlocked,
          unlocked_up_to_step: boundedMaxStep,
          current_step: 1,
          completed_steps: [],
          mastered_sounds: [],
          step_check_scores: {},
          mastered_reading_stages: [],
          stage_check_scores: {},
          word_builder_words: [],
          unlocked_by_teacher_id: params.teacherId,
          unlocked_by_name: params.teacherName,
          unlocked_at: params.unlocked ? now : undefined,
        });
      }
      updatedCount += 1;
    });

    if (updatedCount > 0) {
      this.persist();
    }
    return updatedCount;
  }

  public recordJollyPhonicsStepProgress(params: {
    studentId: number;
    stepNumber: number;
    currentStep?: number;
    masteredSound?: string;
    completeStep?: boolean;
    checkScore?: number;
    masteredReadingStage?: number;
    stageCheckScore?: number;
    wordBuilderWord?: string;
  }): JollyPhonicsLearnerPlan | undefined {
    if (!Array.isArray(this.state.jolly_phonics_plans)) {
      this.state.jolly_phonics_plans = [];
    }
    const idx = this.state.jolly_phonics_plans.findIndex((p) => Number(p.student_id) === Number(params.studentId));
    if (idx === -1) return undefined;

    const existing = this.state.jolly_phonics_plans[idx];
    if (!existing.unlocked) return existing;

    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const maxAllowed = Math.max(1, Math.min(12, Number(existing.unlocked_up_to_step || 12)));
    const completedSet = new Set<number>(Array.isArray(existing.completed_steps) ? existing.completed_steps : []);
    const masteredSet = new Set<string>(Array.isArray(existing.mastered_sounds) ? existing.mastered_sounds : []);
    const stageSet = new Set<number>(Array.isArray(existing.mastered_reading_stages) ? existing.mastered_reading_stages : []);
    const builderSet = new Set<string>(Array.isArray(existing.word_builder_words) ? existing.word_builder_words : []);
    const nextScores = { ...(existing.step_check_scores || {}) };
    const nextStageScores = { ...(existing.stage_check_scores || {}) };

    if (params.masteredSound) {
      masteredSet.add(params.masteredSound);
    }
    if (params.wordBuilderWord) {
      builderSet.add(params.wordBuilderWord);
    }
    if (typeof params.checkScore === 'number') {
      nextScores[params.stepNumber] = Math.max(nextScores[params.stepNumber] ?? 0, params.checkScore);
    }
    if (params.completeStep && params.stepNumber <= maxAllowed) {
      completedSet.add(params.stepNumber);
    }
    if (params.masteredReadingStage) {
      if (typeof params.stageCheckScore === 'number') {
        nextStageScores[params.masteredReadingStage] = Math.max(
          nextStageScores[params.masteredReadingStage] ?? 0,
          params.stageCheckScore
        );
        if (params.stageCheckScore >= 2) {
          stageSet.add(params.masteredReadingStage);
        }
      } else {
        stageSet.add(params.masteredReadingStage);
      }
    }

    let resolvedCurrent = params.currentStep ?? existing.current_step ?? 1;
    if (params.completeStep && params.stepNumber >= resolvedCurrent && params.stepNumber < maxAllowed) {
      resolvedCurrent = params.stepNumber + 1;
    }
    resolvedCurrent = Math.max(1, Math.min(maxAllowed, resolvedCurrent));

    const updated: JollyPhonicsLearnerPlan = {
      ...existing,
      current_step: resolvedCurrent,
      completed_steps: Array.from(completedSet).sort((a, b) => a - b),
      mastered_sounds: Array.from(masteredSet),
      step_check_scores: nextScores,
      mastered_reading_stages: Array.from(stageSet).sort((a, b) => a - b),
      stage_check_scores: nextStageScores,
      word_builder_words: Array.from(builderSet),
      last_practiced_at: now,
    };

    this.state.jolly_phonics_plans[idx] = updated;
    this.persist();
    return updated;
  }

  public resetJollyPhonicsProgress(studentId: number): JollyPhonicsLearnerPlan | undefined {
    if (!Array.isArray(this.state.jolly_phonics_plans)) return undefined;
    const idx = this.state.jolly_phonics_plans.findIndex((p) => Number(p.student_id) === Number(studentId));
    if (idx === -1) return undefined;

    const existing = this.state.jolly_phonics_plans[idx];
    const updated: JollyPhonicsLearnerPlan = {
      ...existing,
      current_step: 1,
      completed_steps: [],
      mastered_sounds: [],
      step_check_scores: {},
      mastered_reading_stages: [],
      stage_check_scores: {},
      word_builder_words: [],
      last_practiced_at: undefined,
    };
    this.state.jolly_phonics_plans[idx] = updated;
    this.persist();
    return updated;
  }

  // --- ACCOUNTS, FINANCIAL MANAGEMENT, MOBILE MONEY, PAYROLL & QUICKBOOKS ---

  public getFinanceGatewaySettings(): FinanceGatewaySettings {
    const campus = this.getActiveOrTargetCampus();
    const base = campus
      ? campus.finance_settings || (this.isPrimaryCampus(campus.campus_id) ? this.state.finance_settings : {})
      : this.state.finance_settings || {};
    return {
      ...DEFAULT_FINANCE_GATEWAY_SETTINGS,
      ...base,
    };
  }

  public updateFinanceGatewaySettings(updates: Partial<FinanceGatewaySettings>): FinanceGatewaySettings {
    const current = this.getFinanceGatewaySettings();
    const merged: FinanceGatewaySettings = {
      ...current,
      ...updates,
    };
    const campus = this.getActiveOrTargetCampus();
    if (campus) {
      campus.finance_settings = merged;
      if (updates.currency_symbol) campus.currency_symbol = merged.currency_symbol;
      if (updates.currency_code) campus.currency_code = merged.currency_code;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.finance_settings = merged;
      if (updates.currency_symbol || updates.currency_code) {
        this.state.system_info = {
          ...this.state.system_info,
          currency_symbol: merged.currency_symbol || 'K',
          currency_code: merged.currency_code || 'ZMW',
        };
      }
    }
    this.persist();
    return merged;
  }

  public getFeeStructures(): FeeStructure[] {
    return this.scopeCollection(Array.isArray(this.state.fee_structures) ? this.state.fee_structures : []);
  }

  public addFeeStructure(input: {
    name: string;
    class_id: number | 'all';
    section_division?: SectionDivision | 'ALL';
    term?: string;
    due_date: string;
    items: FeeStructureItem[];
    campus_id?: string;
  }): FeeStructure {
    if (!Array.isArray(this.state.fee_structures)) {
      this.state.fee_structures = [];
    }
    const cleanItems = (input.items || [])
      .filter((it) => it.item_name.trim() && Number(it.amount) >= 0)
      .map((it) => ({ item_name: it.item_name.trim(), amount: Number(it.amount) || 0 }));
    const total = Number(cleanItems.reduce((sum, it) => sum + it.amount, 0).toFixed(2));
    const cls =
      input.class_id !== 'all'
        ? this.state.classes.find((c) => Number(c.class_id) === Number(input.class_id))
        : undefined;
    const created: FeeStructure = {
      structure_id: `fstr_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: input.name.trim(),
      class_id: input.class_id === 'all' ? 'all' : Number(input.class_id),
      class_name: cls ? `${cls.class_name} (${cls.section})` : 'All Classes',
      section_division: input.section_division || (cls ? this.getClassDivision(cls) : 'ALL'),
      term: input.term || this.getCurrentTerm(),
      academic_year: this.getSystemInfo().academic_year || '2026',
      due_date: input.due_date,
      items: cleanItems,
      total_amount: total,
      currency_code: this.getFinanceGatewaySettings().currency_code || 'ZMW',
      status: 'active',
      campus_id: input.campus_id || cls?.campus_id || this.getWriteCampusId(),
      created_at: new Date().toISOString(),
    };
    this.state.fee_structures.unshift(created);
    this.persist();
    return created;
  }

  public updateFeeStructure(structureId: string, updates: Partial<FeeStructure>): FeeStructure | null {
    if (!Array.isArray(this.state.fee_structures)) return null;
    const idx = this.state.fee_structures.findIndex((s) => s.structure_id === structureId);
    if (idx === -1) return null;
    const nextItems = updates.items ?? this.state.fee_structures[idx].items;
    const total = Number(nextItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0).toFixed(2));
    const updated: FeeStructure = {
      ...this.state.fee_structures[idx],
      ...updates,
      items: nextItems,
      total_amount: total,
    };
    this.state.fee_structures[idx] = updated;
    this.persist();
    return updated;
  }

  public deleteFeeStructure(structureId: string): boolean {
    if (!Array.isArray(this.state.fee_structures)) return false;
    const prev = this.state.fee_structures.length;
    this.state.fee_structures = this.state.fee_structures.filter((s) => s.structure_id !== structureId);
    if (this.state.fee_structures.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  public applyFeeStructureToClass(structureId: string): { createdCount: number; skippedCount: number } {
    const structure = (this.state.fee_structures || []).find((s) => s.structure_id === structureId);
    if (!structure) return { createdCount: 0, skippedCount: 0 };

    const activeLearners = this.getActiveStudents().filter((st) => {
      if (structure.campus_id && st.campus_id && st.campus_id !== structure.campus_id) {
        return false;
      }
      if (structure.class_id === 'all') {
        if (structure.section_division && structure.section_division !== 'ALL' && st.class_id) {
          return this.getClassDivision(st.class_id) === structure.section_division;
        }
        return true;
      }
      return Number(st.class_id) === Number(structure.class_id);
    });

    let createdCount = 0;
    let skippedCount = 0;
    const termKey = this.normalizeTermKey(structure.term);
    let nextFeeId = Math.max(0, ...this.state.fees.map((f) => this.toNum(f.fee_id, 0))) + 1;
    const sym = this.getFinanceGatewaySettings().currency_symbol || 'K';

    activeLearners.forEach((st) => {
      const exists = this.state.fees.some(
        (f) =>
          Number(f.student_id) === Number(st.student_id) &&
          f.title.trim().toLowerCase() === structure.name.trim().toLowerCase() &&
          this.normalizeTermKey(f.term || this.getCurrentTerm()) === termKey
      );
      if (exists) {
        skippedCount += 1;
        return;
      }
      const breakdownNote = structure.items.map((i) => `${i.item_name}: ${sym} ${i.amount.toFixed(2)}`).join(' | ');
      this.state.fees.push({
        fee_id: nextFeeId++,
        student_id: Number(st.student_id),
        campus_id: st.campus_id || structure.campus_id || this.getWriteCampusId(),
        title: structure.name,
        total_amount: structure.total_amount,
        paid_amount: 0,
        due_date: structure.due_date,
        status: 'unpaid',
        term: structure.term,
        academic_year: structure.academic_year,
        notes: breakdownNote,
      });
      createdCount += 1;
    });

    if (createdCount > 0) {
      this.persist();
    }
    return { createdCount, skippedCount };
  }

  public getFeeTransactions(): FeeTransaction[] {
    return this.scopeCollection(Array.isArray(this.state.fee_transactions) ? this.state.fee_transactions : []);
  }

  public getStudentFeeTransactions(studentId: number): FeeTransaction[] {
    return this.getFeeTransactions().filter((t) => Number(t.student_id) === Number(studentId));
  }

  public getFeeReminders(): FeeReminderRecord[] {
    return this.scopeCollection(Array.isArray(this.state.fee_reminders) ? this.state.fee_reminders : []);
  }

  public sendFeeReminder(params: {
    studentId: number;
    channel: 'Portal Notice' | 'SMS' | 'WhatsApp' | 'Email';
    message: string;
    sentBy: string;
    term?: string;
  }): FeeReminderRecord | null {
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(params.studentId));
    if (!stu) return null;

    const studentFees = this.getFees({ studentId: stu.student_id });
    const outstanding = Number(
      studentFees.reduce((sum, f) => sum + Math.max(0, (Number(f.total_amount) || 0) - (Number(f.paid_amount) || 0)), 0).toFixed(2)
    );
    const parentUser = stu.parent_id
      ? this.state.users.find((u) => Number(u.id) === Number(stu.parent_id))
      : undefined;
    const cls = stu.class_id ? this.state.classes.find((c) => Number(c.class_id) === Number(stu.class_id)) : undefined;
    const studentName = `${stu.first_name} ${stu.last_name}`.trim();
    const className = cls ? `${cls.class_name} (${cls.section})` : stu.class_name || '';
    const activeTerm = params.term || this.getCurrentTerm();
    const resolvedCampusId = stu.campus_id || cls?.campus_id || this.getWriteCampusId();
    const fin = this.getFinanceGatewaySettings();
    const sym = fin.currency_symbol || 'K';
    const currCode = fin.currency_code || 'ZMW';

    if (!Array.isArray(this.state.fee_reminders)) {
      this.state.fee_reminders = [];
    }

    const record: FeeReminderRecord = {
      reminder_id: `frem_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      student_id: stu.student_id,
      student_name: studentName,
      admission_no: stu.admission_no,
      class_name: className,
      parent_id: stu.parent_id || null,
      parent_name: parentUser?.privileges?.full_name || parentUser?.username || stu.parent_name || 'Parent / Guardian',
      parent_contact: parentUser?.email || stu.email || undefined,
      outstanding_amount: outstanding,
      channel: params.channel,
      message: params.message.trim(),
      sent_by: params.sentBy,
      sent_at: new Date().toISOString(),
      term: activeTerm,
      campus_id: resolvedCampusId,
    };
    this.state.fee_reminders.unshift(record);

    // Also post personal fee reminder notice so parents see it directly in Parent Portal
    if (stu.parent_id || params.channel === 'Portal Notice') {
      this.addNotice({
        title: `Fee Reminder · ${studentName} (${activeTerm})`,
        content: `${params.message.trim()}\n\nCurrent Outstanding Balance: ${sym} ${outstanding.toFixed(2)} (${currCode}).\nPayments accepted via MTN Mobile Money, Airtel Money, Zamtel Kwacha, Bank Transfer, or Bursar Counter.`,
        category: 'fees_financial',
        priority: outstanding > 0 ? 'high' : 'normal',
        target_type: 'parent',
        target_parent_id: stu.parent_id || null,
        target_parent_name: record.parent_name,
        target_student_id: stu.student_id,
        target_student_name: studentName,
        author_name: params.sentBy,
        author_role: 'Accounts & Bursary',
        is_pinned: false,
        campus_id: resolvedCampusId,
      });
    } else {
      this.persist();
    }

    return record;
  }

  public getStaffPayrollProfiles(): StaffPayrollProfile[] {
    return this.scopeCollection(
      Array.isArray(this.state.staff_payroll_profiles) ? this.state.staff_payroll_profiles : []
    );
  }

  public upsertStaffPayrollProfile(
    profile: Omit<StaffPayrollProfile, 'profile_id' | 'updated_at'> & { profile_id?: string }
  ): StaffPayrollProfile {
    if (!Array.isArray(this.state.staff_payroll_profiles)) {
      this.state.staff_payroll_profiles = [];
    }
    const now = new Date().toISOString();
    const resolvedCampusId = profile.campus_id || this.getWriteCampusId();
    const existingIdx = profile.profile_id
      ? this.state.staff_payroll_profiles.findIndex((p) => p.profile_id === profile.profile_id)
      : profile.teacher_id
      ? this.state.staff_payroll_profiles.findIndex((p) => Number(p.teacher_id) === Number(profile.teacher_id))
      : -1;

    if (existingIdx !== -1) {
      const updated: StaffPayrollProfile = {
        ...this.state.staff_payroll_profiles[existingIdx],
        ...profile,
        campus_id: profile.campus_id || this.state.staff_payroll_profiles[existingIdx].campus_id || resolvedCampusId,
        profile_id: this.state.staff_payroll_profiles[existingIdx].profile_id,
        updated_at: now,
      };
      this.state.staff_payroll_profiles[existingIdx] = updated;
      this.persist();
      return updated;
    }

    const created: StaffPayrollProfile = {
      ...profile,
      campus_id: resolvedCampusId,
      profile_id: profile.profile_id || `payprof_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      updated_at: now,
    };
    this.state.staff_payroll_profiles.push(created);
    this.persist();
    return created;
  }

  public deleteStaffPayrollProfile(profileId: string): boolean {
    if (!Array.isArray(this.state.staff_payroll_profiles)) return false;
    const prev = this.state.staff_payroll_profiles.length;
    this.state.staff_payroll_profiles = this.state.staff_payroll_profiles.filter((p) => p.profile_id !== profileId);
    if (this.state.staff_payroll_profiles.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  public getPayslips(payPeriod?: string): PayslipRecord[] {
    const all = this.scopeCollection(Array.isArray(this.state.payslips) ? this.state.payslips : []);
    if (!payPeriod || payPeriod === 'all') return all;
    return all.filter((p) => p.pay_period === payPeriod);
  }

  public generateMonthlyPayrollBatch(payPeriod: string, processedBy: string): { createdCount: number; skippedCount: number } {
    if (!Array.isArray(this.state.payslips)) {
      this.state.payslips = [];
    }
    const profiles = this.getStaffPayrollProfiles();
    let createdCount = 0;
    let skippedCount = 0;

    profiles.forEach((prof) => {
      const alreadyExists = this.state.payslips!.some(
        (ps) => ps.profile_id === prof.profile_id && ps.pay_period === payPeriod
      );
      if (alreadyExists) {
        skippedCount += 1;
        return;
      }
      const gross = Number(
        (
          (Number(prof.basic_salary) || 0) +
          (Number(prof.housing_allowance) || 0) +
          (Number(prof.transport_allowance) || 0) +
          (Number(prof.responsibility_allowance) || 0)
        ).toFixed(2)
      );
      const totalDed = Number(
        (
          (Number(prof.napsa_deduction) || 0) +
          (Number(prof.nhima_deduction) || 0) +
          (Number(prof.paye_tax) || 0) +
          (Number(prof.other_deductions) || 0)
        ).toFixed(2)
      );
      const net = Number(Math.max(0, gross - totalDed).toFixed(2));
      this.state.payslips!.unshift({
        payslip_id: `ps_${payPeriod}_${prof.profile_id.slice(-6)}_${Math.floor(Math.random() * 1000)}`,
        profile_id: prof.profile_id,
        employee_id: prof.employee_id,
        user_id: prof.user_id,
        teacher_id: prof.teacher_id,
        employee_name: prof.employee_name,
        employee_code: prof.employee_code,
        role_title: prof.role_title,
        department_name: prof.department_name,
        pay_period: payPeriod,
        basic_salary: Number(prof.basic_salary) || 0,
        housing_allowance: Number(prof.housing_allowance) || 0,
        transport_allowance: Number(prof.transport_allowance) || 0,
        responsibility_allowance: Number(prof.responsibility_allowance) || 0,
        gross_pay: gross,
        napsa_deduction: Number(prof.napsa_deduction) || 0,
        nhima_deduction: Number(prof.nhima_deduction) || 0,
        paye_tax: Number(prof.paye_tax) || 0,
        other_deductions: Number(prof.other_deductions) || 0,
        total_deductions: totalDed,
        net_pay: net,
        payment_method: prof.payment_method,
        account_or_mobile: prof.account_or_mobile,
        status: 'processed',
        processed_by: processedBy,
        campus_id: prof.campus_id || this.getWriteCampusId(),
        created_at: new Date().toISOString(),
        qb_synced: false,
      });
      createdCount += 1;
    });

    if (createdCount > 0) {
      this.persist();
    }
    return { createdCount, skippedCount };
  }

  public updatePayslipStatus(payslipId: string, status: PayslipRecord['status'], referenceNo?: string): PayslipRecord | null {
    if (!Array.isArray(this.state.payslips)) return null;
    const idx = this.state.payslips.findIndex((p) => p.payslip_id === payslipId);
    if (idx === -1) return null;
    const updated: PayslipRecord = {
      ...this.state.payslips[idx],
      status,
      reference_no: referenceNo?.trim() || this.state.payslips[idx].reference_no || (status === 'paid' ? `SAL-${Date.now().toString().slice(-6)}` : undefined),
      paid_at: status === 'paid' ? new Date().toISOString() : this.state.payslips[idx].paid_at,
    };
    this.state.payslips[idx] = updated;
    this.persist();
    return updated;
  }

  public deletePayslip(payslipId: string): boolean {
    if (!Array.isArray(this.state.payslips)) return false;
    const prev = this.state.payslips.length;
    this.state.payslips = this.state.payslips.filter((p) => p.payslip_id !== payslipId);
    if (this.state.payslips.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  public getQuickBooksSyncLogs(): QuickBooksSyncLog[] {
    return this.scopeCollection(
      Array.isArray(this.state.quickbooks_sync_logs) ? this.state.quickbooks_sync_logs : []
    );
  }

  public recordQuickBooksSync(params: {
    format: QuickBooksSyncLog['format'];
    syncedBy: string;
    notes?: string;
  }): QuickBooksSyncLog {
    if (!Array.isArray(this.state.quickbooks_sync_logs)) {
      this.state.quickbooks_sync_logs = [];
    }
    const txns = this.getFeeTransactions();
    const paidSlips = this.getPayslips().filter((p) => p.status === 'paid');
    const totalZmw = Number(
      (
        txns.reduce((sum, t) => sum + (Number(t.amount) || 0), 0) +
        paidSlips.reduce((sum, p) => sum + (Number(p.net_pay) || 0), 0)
      ).toFixed(2)
    );
    const now = new Date().toISOString();
    txns.forEach((t) => {
      const target = (this.state.fee_transactions || []).find((x) => x.transaction_id === t.transaction_id);
      if (target) target.qb_synced = true;
    });
    paidSlips.forEach((p) => {
      const target = (this.state.payslips || []).find((x) => x.payslip_id === p.payslip_id);
      if (target) target.qb_synced = true;
    });

    const logEntry: QuickBooksSyncLog = {
      sync_id: `qbs_${Date.now()}`,
      format: params.format,
      transactions_count: txns.length,
      payslips_count: paidSlips.length,
      total_amount_zmw: totalZmw,
      synced_by: params.syncedBy,
      campus_id: this.getWriteCampusId(),
      timestamp: now,
      notes: params.notes,
    };
    this.state.quickbooks_sync_logs.unshift(logEntry);
    this.updateFinanceGatewaySettings({ last_qb_sync_at: now });
    return logEntry;
  }

  // -------------------------------------------------------------------------
  // 2. COMMUNICATION & COLLABORATION SUITE
  // -------------------------------------------------------------------------

  public getCommunicationContacts(currentUser?: User | null): CommunicationContact[] {
    const map = new Map<number, CommunicationContact>();
    this.scopeCollection(this.state.communication_contacts || []).forEach((c) => {
      if (c && c.user_id) map.set(Number(c.user_id), c);
    });
    this.getTeachers().forEach((t) => {
      if (t.user_id) {
        map.set(Number(t.user_id), {
          user_id: Number(t.user_id),
          display_name: `${t.first_name} ${t.last_name}`.trim() || 'Faculty Member',
          username: t.email || `teacher_${t.teacher_id}`,
          role: 'teacher',
          subtitle: t.subject || 'Teacher',
        });
      }
    });

    const isStaff =
      currentUser &&
      ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'].includes(
        currentUser.role
      );

    const visibleUsers = this.scopeCollection(this.state.users || []);
    const visibleStudents = this.getStudents();
    const visibleTeachers = this.getTeachers();

    if (isStaff || visibleUsers.length > 1) {
      visibleUsers.forEach((u) => {
        if (!u || !u.id) return;
        if (u.role === 'superadmin' && currentUser?.role !== 'superadmin' && !hasCrossCampusAuthority(currentUser)) {
          return;
        }
        const existing = map.get(Number(u.id));
        const stuMatch = visibleStudents.find((s) => Number(s.user_id) === Number(u.id));
        const teaMatch = visibleTeachers.find((t) => Number(t.user_id) === Number(u.id));
        const displayName =
          u.privileges?.full_name ||
          (teaMatch ? `${teaMatch.first_name} ${teaMatch.last_name}`.trim() : undefined) ||
          (stuMatch ? `${stuMatch.first_name} ${stuMatch.last_name}`.trim() : undefined) ||
          u.username;
        const subtitle =
          teaMatch?.subject ||
          (stuMatch ? `${stuMatch.class_name || 'Student'} (${stuMatch.admission_no})` : undefined) ||
          existing?.subtitle ||
          u.role.replace(/_/g, ' ');
        map.set(Number(u.id), {
          user_id: Number(u.id),
          display_name: displayName,
          username: u.username,
          role: u.role,
          subtitle,
        });
      });
    }

    return Array.from(map.values()).sort((a, b) => a.display_name.localeCompare(b.display_name));
  }

  // 1. SMS MANAGEMENT
  public getSmsCampaigns(): SmsCampaignRecord[] {
    return this.scopeCollection(Array.isArray(this.state.sms_campaigns) ? this.state.sms_campaigns : []);
  }

  public addSmsCampaignRecord(record: SmsCampaignRecord): SmsCampaignRecord {
    if (!Array.isArray(this.state.sms_campaigns)) this.state.sms_campaigns = [];
    const stamped: SmsCampaignRecord = {
      ...record,
      campus_id: this.getWriteCampusId(record.campus_id),
    };
    const existingIdx = this.state.sms_campaigns.findIndex((c) => c.campaign_id === stamped.campaign_id);
    if (existingIdx !== -1) {
      this.state.sms_campaigns[existingIdx] = stamped;
    } else {
      this.state.sms_campaigns.unshift(stamped);
    }
    this.persist();
    return stamped;
  }

  // 2. EMAIL NOTIFICATIONS
  public getEmailAlerts(): EmailAlertRecord[] {
    return this.scopeCollection(Array.isArray(this.state.email_alerts) ? this.state.email_alerts : []);
  }

  public addEmailAlertRecord(record: EmailAlertRecord): EmailAlertRecord {
    if (!Array.isArray(this.state.email_alerts)) this.state.email_alerts = [];
    const stamped: EmailAlertRecord = {
      ...record,
      campus_id: this.getWriteCampusId(record.campus_id),
    };
    const existingIdx = this.state.email_alerts.findIndex((a) => a.alert_id === stamped.alert_id);
    if (existingIdx !== -1) {
      this.state.email_alerts[existingIdx] = stamped;
    } else {
      this.state.email_alerts.unshift(stamped);
    }
    this.persist();
    return stamped;
  }

  // 3. INTERNAL MESSAGING
  public getInternalMessages(userId?: number | null): InternalMessage[] {
    const all = this.scopeCollection(Array.isArray(this.state.internal_messages) ? this.state.internal_messages : []);
    const filtered =
      userId === undefined || userId === null
        ? all
        : all.filter(
            (m) =>
              Number(m.sender_user_id) === Number(userId) ||
              (m.recipient_user_ids || []).some((id) => Number(id) === Number(userId))
          );
    return filtered.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  public sendInternalMessage(input: {
    thread_id?: string;
    subject: string;
    body: string;
    sender_user_id: number;
    sender_name: string;
    sender_role: UserRole;
    recipient_user_ids: number[];
    recipient_names: string[];
    priority?: 'normal' | 'important';
    campus_id?: string;
  }): InternalMessage {
    if (!Array.isArray(this.state.internal_messages)) this.state.internal_messages = [];
    const senderUser = this.state.users.find((u) => Number(u.id) === Number(input.sender_user_id));
    const msg: InternalMessage = {
      message_id: `im_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      thread_id: input.thread_id || `thr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subject: input.subject.trim() || 'Internal Message',
      body: input.body.trim(),
      sender_user_id: Number(input.sender_user_id),
      sender_name: input.sender_name,
      sender_role: input.sender_role,
      recipient_user_ids: input.recipient_user_ids.map(Number),
      recipient_names: input.recipient_names,
      read_by_user_ids: [Number(input.sender_user_id)],
      priority: input.priority || 'normal',
      campus_id: this.getWriteCampusId(input.campus_id || (senderUser?.campus_id !== 'ALL' ? senderUser?.campus_id : undefined)),
      created_at: new Date().toISOString(),
    };
    this.state.internal_messages.unshift(msg);
    this.persist();
    return msg;
  }

  public markInternalThreadRead(threadId: string, userId: number): void {
    if (!Array.isArray(this.state.internal_messages)) return;
    let changed = false;
    this.state.internal_messages = this.state.internal_messages.map((m) => {
      if (m.thread_id === threadId && !(m.read_by_user_ids || []).includes(Number(userId))) {
        changed = true;
        return { ...m, read_by_user_ids: [...(m.read_by_user_ids || []), Number(userId)] };
      }
      return m;
    });
    if (changed) this.persist();
  }

  // 4. PARENT COMMUNICATION
  public getParentTeacherMessages(filters?: {
    studentIds?: number[];
    parentUserId?: number | null;
    teacherUserId?: number | null;
    classIds?: number[];
  }): ParentTeacherMessage[] {
    let list = this.scopeCollection(
      Array.isArray(this.state.parent_teacher_messages) ? this.state.parent_teacher_messages : []
    );
    if (filters) {
      const stuSet = filters.studentIds ? new Set(filters.studentIds.map(Number)) : null;
      const clsSet = filters.classIds ? new Set(filters.classIds.map(Number)) : null;
      const classStudentIds = clsSet
        ? new Set(
            this.getStudents()
              .filter((s) => s.class_id && clsSet.has(Number(s.class_id)))
              .map((s) => Number(s.student_id))
          )
        : null;
      list = list.filter((m) => {
        if (filters.parentUserId && Number(m.parent_user_id) === Number(filters.parentUserId)) return true;
        if (stuSet && stuSet.has(Number(m.student_id))) return true;
        if (filters.teacherUserId && Number(m.teacher_user_id) === Number(filters.teacherUserId)) return true;
        if (classStudentIds && classStudentIds.has(Number(m.student_id))) return true;
        if (!stuSet && !filters.parentUserId && !filters.teacherUserId && !clsSet) return true;
        return false;
      });
    }
    return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  public sendParentTeacherMessage(
    input: Omit<ParentTeacherMessage, 'message_id' | 'read_by_user_ids' | 'created_at'>
  ): ParentTeacherMessage {
    if (!Array.isArray(this.state.parent_teacher_messages)) this.state.parent_teacher_messages = [];
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(input.student_id));
    const msg: ParentTeacherMessage = {
      ...input,
      campus_id: this.getWriteCampusId(input.campus_id || stu?.campus_id),
      message_id: `ptm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      read_by_user_ids: [Number(input.sender_user_id)],
      created_at: new Date().toISOString(),
    };
    this.state.parent_teacher_messages.unshift(msg);
    this.persist();
    return msg;
  }

  public markParentMessagesReadForStudent(studentId: number, userId: number): void {
    if (!Array.isArray(this.state.parent_teacher_messages)) return;
    let changed = false;
    this.state.parent_teacher_messages = this.state.parent_teacher_messages.map((m) => {
      if (Number(m.student_id) === Number(studentId) && !(m.read_by_user_ids || []).includes(Number(userId))) {
        changed = true;
        return { ...m, read_by_user_ids: [...(m.read_by_user_ids || []), Number(userId)] };
      }
      return m;
    });
    if (changed) this.persist();
  }

  // 5. NEWS MANAGEMENT
  public getSchoolNews(options?: { role?: UserRole; includeDrafts?: boolean }): SchoolNewsArticle[] {
    const list = this.scopeCollection(Array.isArray(this.state.school_news) ? this.state.school_news : [], true);
    const filtered = list.filter((art) => {
      if (!options?.includeDrafts && art.status === 'draft') return false;
      if (!options?.role) return true;
      const isStaff = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'].includes(
        options.role
      );
      if (isStaff) return true;
      if (art.audience === 'everyone') return true;
      if (options.role === 'parent' && art.audience === 'parents') return true;
      if (options.role === 'student' && art.audience === 'students') return true;
      return false;
    });
    return filtered.sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return b.published_at.localeCompare(a.published_at);
    });
  }

  public addSchoolNewsArticle(
    article: Omit<SchoolNewsArticle, 'news_id' | 'published_at'>
  ): SchoolNewsArticle {
    if (!Array.isArray(this.state.school_news)) this.state.school_news = [];
    const created: SchoolNewsArticle = {
      ...article,
      campus_id: this.getWriteCampusId(article.campus_id),
      news_id: `news_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      published_at: new Date().toISOString(),
    };
    this.state.school_news.unshift(created);
    this.persist();
    return created;
  }

  public updateSchoolNewsArticle(newsId: string, updates: Partial<SchoolNewsArticle>): boolean {
    if (!Array.isArray(this.state.school_news)) return false;
    const idx = this.state.school_news.findIndex((a) => a.news_id === newsId);
    if (idx === -1) return false;
    this.state.school_news[idx] = {
      ...this.state.school_news[idx],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.persist();
    return true;
  }

  public deleteSchoolNewsArticle(newsId: string): boolean {
    if (!Array.isArray(this.state.school_news)) return false;
    const prev = this.state.school_news.length;
    this.state.school_news = this.state.school_news.filter((a) => a.news_id !== newsId);
    if (this.state.school_news.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  // 6. DISCUSSION GROUPS
  public getDiscussionGroups(options?: { role?: UserRole; classIds?: number[] }): DiscussionGroup[] {
    const all = this.scopeCollection(Array.isArray(this.state.discussion_groups) ? this.state.discussion_groups : [], true);
    if (!options?.role) return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const isLeadership = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher'].includes(
      options.role
    );
    const isStaff = isLeadership || options.role === 'teacher';
    const clsSet = new Set((options.classIds || []).map(Number));
    return all
      .filter((g) => {
        if (isLeadership) return true;
        if (g.audience === 'everyone') return true;
        if (isStaff && (g.audience === 'staff' || g.audience === 'teachers')) return true;
        if (options.role === 'parent' && g.audience === 'parents') return true;
        if (options.role === 'student' && g.audience === 'students') return true;
        if (g.audience === 'class') {
          if (isStaff && clsSet.size === 0) return true;
          return g.target_class_id ? clsSet.has(Number(g.target_class_id)) : false;
        }
        return false;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  public createDiscussionGroup(
    input: Omit<DiscussionGroup, 'group_id' | 'created_at'>
  ): DiscussionGroup {
    if (!Array.isArray(this.state.discussion_groups)) this.state.discussion_groups = [];
    const cls = input.target_class_id ? this.state.classes.find((c) => Number(c.class_id) === Number(input.target_class_id)) : undefined;
    const created: DiscussionGroup = {
      ...input,
      campus_id: this.getWriteCampusId(input.campus_id || cls?.campus_id),
      group_id: `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
    };
    this.state.discussion_groups.unshift(created);
    this.persist();
    return created;
  }

  public deleteDiscussionGroup(groupId: string): boolean {
    if (!Array.isArray(this.state.discussion_groups)) return false;
    const prev = this.state.discussion_groups.length;
    this.state.discussion_groups = this.state.discussion_groups.filter((g) => g.group_id !== groupId);
    if (Array.isArray(this.state.discussion_posts)) {
      this.state.discussion_posts = this.state.discussion_posts.filter((p) => p.group_id !== groupId);
    }
    if (this.state.discussion_groups.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  public getDiscussionPosts(groupId?: string): DiscussionPost[] {
    const all = this.scopeCollection(Array.isArray(this.state.discussion_posts) ? this.state.discussion_posts : [], true);
    const filtered = groupId ? all.filter((p) => p.group_id === groupId) : all;
    return filtered.sort((a, b) => {
      if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) return a.is_pinned ? -1 : 1;
      return a.created_at.localeCompare(b.created_at);
    });
  }

  public addDiscussionPost(input: Omit<DiscussionPost, 'post_id' | 'created_at'>): DiscussionPost {
    if (!Array.isArray(this.state.discussion_posts)) this.state.discussion_posts = [];
    const grp = (this.state.discussion_groups || []).find((g) => g.group_id === input.group_id);
    const post: DiscussionPost = {
      ...input,
      campus_id: this.getWriteCampusId(input.campus_id || grp?.campus_id),
      post_id: `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
    };
    this.state.discussion_posts.push(post);
    this.persist();
    return post;
  }

  public deleteDiscussionPost(postId: string): boolean {
    if (!Array.isArray(this.state.discussion_posts)) return false;
    const prev = this.state.discussion_posts.length;
    this.state.discussion_posts = this.state.discussion_posts.filter(
      (p) => p.post_id !== postId && p.parent_post_id !== postId
    );
    if (this.state.discussion_posts.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  // 7. POLLS & SURVEYS
  public getSchoolPolls(options?: { role?: UserRole; classIds?: number[] }): SchoolPoll[] {
    const all = this.scopeCollection(Array.isArray(this.state.polls) ? this.state.polls : [], true);
    if (!options?.role) return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const isLeadership = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher'].includes(
      options.role
    );
    const isStaff = isLeadership || options.role === 'teacher';
    const clsSet = new Set((options.classIds || []).map(Number));
    return all
      .filter((p) => {
        if (isLeadership) return true;
        if (p.audience === 'everyone') return true;
        if (isStaff && (p.audience === 'staff' || p.audience === 'teachers')) return true;
        if (options.role === 'parent' && p.audience === 'parents') return true;
        if (options.role === 'student' && p.audience === 'students') return true;
        if (p.audience === 'class') {
          if (isStaff && clsSet.size === 0) return true;
          return p.target_class_id ? clsSet.has(Number(p.target_class_id)) : false;
        }
        return false;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  public createSchoolPoll(input: {
    question: string;
    description?: string;
    audience: SchoolPoll['audience'];
    target_class_id?: number | null;
    allow_multiple: boolean;
    option_labels: string[];
    closes_at?: string;
    created_by_user_id: number;
    created_by_name: string;
    campus_id?: string;
  }): SchoolPoll {
    if (!Array.isArray(this.state.polls)) this.state.polls = [];
    const cls = input.target_class_id ? this.state.classes.find((c) => Number(c.class_id) === Number(input.target_class_id)) : undefined;
    const created: SchoolPoll = {
      poll_id: `poll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      question: input.question.trim(),
      description: input.description?.trim(),
      audience: input.audience,
      target_class_id: input.target_class_id ?? null,
      allow_multiple: input.allow_multiple,
      options: input.option_labels
        .map((l) => l.trim())
        .filter(Boolean)
        .map((label, idx) => ({
          option_id: `opt_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 4)}`,
          label,
        })),
      votes: [],
      status: 'open',
      closes_at: input.closes_at || undefined,
      campus_id: this.getWriteCampusId(input.campus_id || cls?.campus_id),
      created_by_user_id: Number(input.created_by_user_id),
      created_by_name: input.created_by_name,
      created_at: new Date().toISOString(),
    };
    this.state.polls.unshift(created);
    this.persist();
    return created;
  }

  public submitPollVote(params: {
    pollId: string;
    userId: number;
    voterName: string;
    voterRole: UserRole;
    optionIds: string[];
  }): boolean {
    if (!Array.isArray(this.state.polls)) return false;
    const idx = this.state.polls.findIndex((p) => p.poll_id === params.pollId);
    if (idx === -1) return false;
    const poll = this.state.polls[idx];
    if (poll.status !== 'open' || params.optionIds.length === 0) return false;

    const validIds = new Set(poll.options.map((o) => o.option_id));
    const chosen = params.optionIds.filter((id) => validIds.has(id));
    if (chosen.length === 0) return false;
    const normalizedChosen = poll.allow_multiple ? chosen : [chosen[0]];

    const filteredVotes = (poll.votes || []).filter((v) => Number(v.user_id) !== Number(params.userId));
    filteredVotes.push({
      user_id: Number(params.userId),
      voter_name: params.voterName,
      voter_role: params.voterRole,
      option_ids: normalizedChosen,
      voted_at: new Date().toISOString(),
    });
    this.state.polls[idx] = { ...poll, votes: filteredVotes };
    this.persist();
    return true;
  }

  public togglePollStatus(pollId: string): boolean {
    if (!Array.isArray(this.state.polls)) return false;
    const idx = this.state.polls.findIndex((p) => p.poll_id === pollId);
    if (idx === -1) return false;
    this.state.polls[idx] = {
      ...this.state.polls[idx],
      status: this.state.polls[idx].status === 'open' ? 'closed' : 'open',
    };
    this.persist();
    return true;
  }

  public deleteSchoolPoll(pollId: string): boolean {
    if (!Array.isArray(this.state.polls)) return false;
    const prev = this.state.polls.length;
    this.state.polls = this.state.polls.filter((p) => p.poll_id !== pollId);
    if (this.state.polls.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  // 8/9. EVENT REMINDERS
  public getEventReminders(options?: { userId?: number; role?: UserRole; classIds?: number[] }): EventReminder[] {
    const all = this.scopeCollection(Array.isArray(this.state.event_reminders) ? this.state.event_reminders : [], true);
    if (!options?.userId && !options?.role) {
      return all.sort((a, b) => a.remind_date.localeCompare(b.remind_date));
    }
    const uid = options.userId ? Number(options.userId) : 0;
    const role = options.role;
    const isLeadership =
      role && ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher'].includes(role);
    const isStaff = isLeadership || role === 'teacher';
    const clsSet = new Set((options.classIds || []).map(Number));
    return all
      .filter((r) => {
        if (uid && Number(r.created_by_user_id) === uid) return true;
        if (r.audience === 'personal') return false;
        if (r.audience === 'everyone') return true;
        if (isStaff && (r.audience === 'staff' || r.audience === 'teachers')) return true;
        if (role === 'parent' && r.audience === 'parents') return true;
        if (role === 'student' && r.audience === 'students') return true;
        if (r.audience === 'class') {
          if (isStaff && clsSet.size === 0) return true;
          return r.target_class_id ? clsSet.has(Number(r.target_class_id)) : false;
        }
        return false;
      })
      .sort((a, b) => a.remind_date.localeCompare(b.remind_date));
  }

  public addEventReminder(
    input: Omit<EventReminder, 'reminder_id' | 'completed_by_user_ids' | 'created_at'>
  ): EventReminder {
    if (!Array.isArray(this.state.event_reminders)) this.state.event_reminders = [];
    const cls = input.target_class_id ? this.state.classes.find((c) => Number(c.class_id) === Number(input.target_class_id)) : undefined;
    const created: EventReminder = {
      ...input,
      campus_id: this.getWriteCampusId(input.campus_id || cls?.campus_id),
      reminder_id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      completed_by_user_ids: [],
      created_at: new Date().toISOString(),
    };
    this.state.event_reminders.unshift(created);
    this.persist();
    return created;
  }

  public toggleEventReminderCompleted(reminderId: string, userId: number): boolean {
    if (!Array.isArray(this.state.event_reminders)) return false;
    const idx = this.state.event_reminders.findIndex((r) => r.reminder_id === reminderId);
    if (idx === -1) return false;
    const cur = this.state.event_reminders[idx].completed_by_user_ids || [];
    const uid = Number(userId);
    const next = cur.includes(uid) ? cur.filter((id) => id !== uid) : [...cur, uid];
    this.state.event_reminders[idx] = { ...this.state.event_reminders[idx], completed_by_user_ids: next };
    this.persist();
    return true;
  }

  public deleteEventReminder(reminderId: string): boolean {
    if (!Array.isArray(this.state.event_reminders)) return false;
    const prev = this.state.event_reminders.length;
    this.state.event_reminders = this.state.event_reminders.filter((r) => r.reminder_id !== reminderId);
    if (this.state.event_reminders.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  // 10. SHARED DOCUMENTS
  public getSharedDocuments(options?: { role?: UserRole; classIds?: number[] }): SharedDocument[] {
    const all = this.scopeCollection(Array.isArray(this.state.shared_documents) ? this.state.shared_documents : [], true);
    if (!options?.role) return all.sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at));
    const isLeadership = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher'].includes(
      options.role
    );
    const isStaff = isLeadership || options.role === 'teacher';
    const clsSet = new Set((options.classIds || []).map(Number));
    return all
      .filter((d) => {
        if (isLeadership) return true;
        if (d.audience === 'everyone') return true;
        if (isStaff && (d.audience === 'staff' || d.audience === 'teachers')) return true;
        if (options.role === 'parent' && d.audience === 'parents') return true;
        if (options.role === 'student' && d.audience === 'students') return true;
        if (d.audience === 'class') {
          if (isStaff && clsSet.size === 0) return true;
          return d.target_class_id ? clsSet.has(Number(d.target_class_id)) : false;
        }
        return false;
      })
      .sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at));
  }

  public addSharedDocument(
    doc: Omit<SharedDocument, 'document_id' | 'uploaded_at'>
  ): SharedDocument {
    if (!Array.isArray(this.state.shared_documents)) this.state.shared_documents = [];
    const cls = doc.target_class_id ? this.state.classes.find((c) => Number(c.class_id) === Number(doc.target_class_id)) : undefined;
    const created: SharedDocument = {
      ...doc,
      campus_id: this.getWriteCampusId(doc.campus_id || cls?.campus_id),
      document_id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      uploaded_at: new Date().toISOString(),
    };
    this.state.shared_documents.unshift(created);
    this.persist();
    return created;
  }

  public deleteSharedDocument(documentId: string): boolean {
    if (!Array.isArray(this.state.shared_documents)) return false;
    const prev = this.state.shared_documents.length;
    this.state.shared_documents = this.state.shared_documents.filter((d) => d.document_id !== documentId);
    if (this.state.shared_documents.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  // 11. TASKS MANAGEMENT
  public getSchoolTasks(options?: { userId?: number; role?: UserRole; classIds?: number[] }): SchoolTask[] {
    const all = this.scopeCollection(Array.isArray(this.state.school_tasks) ? this.state.school_tasks : []);
    if (!options?.role) return all.sort((a, b) => a.due_date.localeCompare(b.due_date));
    const uid = options.userId ? Number(options.userId) : 0;
    const isLeadership = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher'].includes(
      options.role
    );
    const clsSet = new Set((options.classIds || []).map(Number));
    return all
      .filter((t) => {
        if (isLeadership) return true;
        if (uid && Number(t.created_by_user_id) === uid) return true;
        if (t.assignee_scope === 'user' && uid && (t.assignee_user_ids || []).map(Number).includes(uid)) return true;
        if (t.assignee_scope === 'role' && t.assignee_role === options.role) return true;
        if (t.assignee_scope === 'class' && t.target_class_id && clsSet.has(Number(t.target_class_id))) return true;
        return false;
      })
      .sort((a, b) => a.due_date.localeCompare(b.due_date));
  }

  public addSchoolTask(
    input: Omit<SchoolTask, 'task_id' | 'comments' | 'created_at' | 'updated_at'>
  ): SchoolTask {
    if (!Array.isArray(this.state.school_tasks)) this.state.school_tasks = [];
    const cls = input.target_class_id ? this.state.classes.find((c) => Number(c.class_id) === Number(input.target_class_id)) : undefined;
    const now = new Date().toISOString();
    const created: SchoolTask = {
      ...input,
      campus_id: this.getWriteCampusId(input.campus_id || cls?.campus_id),
      task_id: `tsk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      comments: [],
      created_at: now,
      updated_at: now,
    };
    this.state.school_tasks.unshift(created);
    this.persist();
    return created;
  }

  public updateSchoolTaskStatus(
    taskId: string,
    updates: { status?: SchoolTaskStatus; progress_pct?: number; commentText?: string; authorUserId?: number; authorName?: string }
  ): boolean {
    if (!Array.isArray(this.state.school_tasks)) return false;
    const idx = this.state.school_tasks.findIndex((t) => t.task_id === taskId);
    if (idx === -1) return false;
    const prev = this.state.school_tasks[idx];
    const nextStatus = updates.status ?? prev.status;
    const nextPct =
      updates.progress_pct !== undefined
        ? Math.max(0, Math.min(100, Number(updates.progress_pct)))
        : nextStatus === 'completed'
        ? 100
        : nextStatus === 'todo'
        ? 0
        : Math.max(25, prev.progress_pct);
    const nextComments = [...(prev.comments || [])];
    if (updates.commentText && updates.commentText.trim()) {
      nextComments.push({
        comment_id: `tc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        author_user_id: Number(updates.authorUserId || 0),
        author_name: updates.authorName || 'User',
        text: updates.commentText.trim(),
        created_at: new Date().toISOString(),
      });
    }
    this.state.school_tasks[idx] = {
      ...prev,
      status: nextStatus,
      progress_pct: nextPct,
      comments: nextComments,
      updated_at: new Date().toISOString(),
    };
    this.persist();
    return true;
  }

  public deleteSchoolTask(taskId: string): boolean {
    if (!Array.isArray(this.state.school_tasks)) return false;
    const prev = this.state.school_tasks.length;
    this.state.school_tasks = this.state.school_tasks.filter((t) => t.task_id !== taskId);
    if (this.state.school_tasks.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  // =========================================================================
  // D. HUMAN RESOURCE MANAGEMENT MODULE
  // =========================================================================

  private inferDepartmentForTeacher(teacher: Teacher): HrDepartment | undefined {
    const allDepts = this.state.hr_departments || DEFAULT_HR_DEPARTMENTS;
    const campusDepts = teacher.campus_id
      ? allDepts.filter((d) => !d.campus_id || d.campus_id === teacher.campus_id)
      : allDepts;
    const depts = campusDepts.length > 0 ? campusDepts : allDepts;
    if (teacher.section_division === 'ECE' || teacher.section_division === 'PRIMARY') {
      return depts.find((d) => d.code === 'DEPT-ECE') || depts[0];
    }
    const sub = (teacher.subject || '').toUpperCase();
    if (
      sub.includes('ENGLISH') ||
      sub.includes('HISTORY') ||
      sub.includes('CIVIC') ||
      sub.includes('GEOGRAPHY') ||
      sub.includes('SOCIAL') ||
      sub.includes('LANGUAGE') ||
      sub.includes('RELIGIOUS')
    ) {
      return depts.find((d) => d.code === 'DEPT-HUM') || depts[0];
    }
    return depts.find((d) => d.code === 'DEPT-SCI') || depts[0];
  }

  public ensureHrSeeded(persistIfChanged = true): void {
    let changed = false;
    if (!Array.isArray(this.state.hr_departments) || this.state.hr_departments.length === 0) {
      const fallbackCid = this.state.campuses?.[0]?.campus_id;
      this.state.hr_departments = DEFAULT_HR_DEPARTMENTS.map((d) => ({
        ...d,
        ...(fallbackCid && (this.state.campuses || []).length > 1 ? { campus_id: fallbackCid } : {}),
      }));
      changed = true;
    }
    if (!Array.isArray(this.state.hr_employees)) {
      this.state.hr_employees = [];
      changed = true;
    }
    if (!Array.isArray(this.state.hr_attendance)) {
      this.state.hr_attendance = [];
      changed = true;
    }
    if (!Array.isArray(this.state.hr_leave_requests)) {
      this.state.hr_leave_requests = [];
      changed = true;
    }

    const teachers = Array.isArray(this.state.teachers) ? this.state.teachers : [];
    const now = new Date().toISOString();
    teachers.forEach((t) => {
      const existing = this.state.hr_employees!.find(
        (e) =>
          (e.teacher_id && Number(e.teacher_id) === Number(t.teacher_id)) ||
          (e.user_id && t.user_id && Number(e.user_id) === Number(t.user_id))
      );
      if (!existing) {
        const user = this.state.users.find((u) => Number(u.id) === Number(t.user_id));
        const dept = this.inferDepartmentForTeacher(t);
        const empCode = `EMP-${String(t.teacher_id).padStart(4, '0')}`;
        this.state.hr_employees!.push({
          employee_id: `emp_t_${t.teacher_id}`,
          employee_code: empCode,
          teacher_id: t.teacher_id,
          user_id: t.user_id,
          first_name: t.first_name,
          last_name: t.last_name,
          staff_category: 'Teaching',
          role_title: t.subject ? `${t.subject} Teacher` : 'Subject Teacher',
          department_id: dept?.department_id,
          department_name: dept?.name,
          employment_type: 'Full-Time',
          section_division: t.section_division || 'ALL',
          primary_subject: t.subject,
          qualification: t.qualification || 'B.Ed / Diploma in Teaching',
          phone: t.phone || '',
          email: t.email || user?.email || `${(t.last_name || 'staff').toLowerCase()}@ryn.edu`,
          hire_date: t.hire_date || '2025-01-15',
          employment_status: 'active',
          campus_id: t.campus_id || (user?.campus_id !== 'ALL' ? user?.campus_id : undefined) || this.getWriteCampusId(),
          created_at: now,
          updated_at: now,
        });
        changed = true;
      }
    });

    if (changed && persistIfChanged) {
      this.persist();
    }
  }

  public getHrDepartments(): HrDepartment[] {
    this.ensureHrSeeded(false);
    return this.scopeCollection(this.state.hr_departments || []);
  }

  public addHrDepartment(
    input: Omit<HrDepartment, 'department_id' | 'created_at'>
  ): HrDepartment {
    this.ensureHrSeeded(false);
    const created: HrDepartment = {
      ...input,
      campus_id: this.getWriteCampusId(input.campus_id),
      department_id: `dept_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
    };
    this.state.hr_departments!.push(created);
    this.persist();
    return created;
  }

  public updateHrDepartment(
    departmentId: string,
    updates: Partial<HrDepartment>
  ): HrDepartment | null {
    this.ensureHrSeeded(false);
    const idx = this.state.hr_departments!.findIndex((d) => d.department_id === departmentId);
    if (idx === -1) return null;
    const prevName = this.state.hr_departments![idx].name;
    this.state.hr_departments![idx] = {
      ...this.state.hr_departments![idx],
      ...updates,
    };
    const updated = this.state.hr_departments![idx];
    if (updates.name && updates.name !== prevName && Array.isArray(this.state.hr_employees)) {
      this.state.hr_employees.forEach((emp) => {
        if (emp.department_id === departmentId) {
          emp.department_name = updates.name;
        }
      });
    }
    this.persist();
    return updated;
  }

  public deleteHrDepartment(departmentId: string): boolean {
    if (!Array.isArray(this.state.hr_departments)) return false;
    const prev = this.state.hr_departments.length;
    this.state.hr_departments = this.state.hr_departments.filter((d) => d.department_id !== departmentId);
    if (this.state.hr_departments.length !== prev) {
      if (Array.isArray(this.state.hr_employees)) {
        this.state.hr_employees.forEach((emp) => {
          if (emp.department_id === departmentId) {
            emp.department_id = undefined;
            emp.department_name = undefined;
          }
        });
      }
      this.persist();
      return true;
    }
    return false;
  }

  public getHrEmployees(includeFormer = false): HrEmployee[] {
    this.ensureHrSeeded(false);
    const all = this.scopeCollection(this.state.hr_employees || []);
    return includeFormer ? all : all.filter((e) => e.employment_status !== 'former');
  }

  public getFormerEmployees(): HrEmployee[] {
    this.ensureHrSeeded(false);
    return this.scopeCollection(this.state.hr_employees || [])
      .filter((e) => e.employment_status === 'former')
      .sort((a, b) => (b.exit_date || b.updated_at).localeCompare(a.exit_date || a.updated_at));
  }

  public getHrEmployeeByUserId(userId?: number): HrEmployee | undefined {
    if (!userId) return undefined;
    this.ensureHrSeeded(false);
    return this.scopeCollection(this.state.hr_employees || []).find((e) => Number(e.user_id) === Number(userId));
  }

  public registerHrEmployee(payload: {
    first_name: string;
    last_name: string;
    staff_category: HrStaffCategory;
    role_title: string;
    department_id?: string;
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
    create_portal_login?: boolean;
    portal_username?: string;
    portal_role?: UserRole;
    setup_payroll?: boolean;
    basic_salary?: number;
    housing_allowance?: number;
    transport_allowance?: number;
    responsibility_allowance?: number;
    campus_id?: string;
  }): HrEmployee {
    this.ensureHrSeeded(false);
    const now = new Date().toISOString();
    const dept = payload.department_id
      ? this.state.hr_departments!.find((d) => d.department_id === payload.department_id)
      : undefined;
    const resolvedCampusId = this.getWriteCampusId(payload.campus_id || dept?.campus_id);

    const existingCodes = new Set((this.state.hr_employees || []).map((e) => e.employee_code));
    let seq = (this.state.hr_employees?.length || 0) + 1;
    let empCode = `EMP-${String(seq).padStart(4, '0')}`;
    while (existingCodes.has(empCode)) {
      seq += 1;
      empCode = `EMP-${String(seq).padStart(4, '0')}`;
    }

    let createdUserId: number | undefined;
    let createdTeacherId: number | undefined;

    const shouldCreateUser = payload.create_portal_login || payload.staff_category === 'Teaching';
    if (shouldCreateUser) {
      const nextUserId = Math.max(0, ...this.state.users.map((u) => u.id)) + 1;
      const baseUser =
        payload.portal_username?.trim() ||
        `${payload.first_name}.${payload.last_name}`.toLowerCase().replace(/[^a-z0-9._]/g, '');
      const uniqueUsername = this.generateUniqueUsername(baseUser || payload.first_name);
      const role: UserRole = payload.portal_role || (payload.staff_category === 'Teaching' ? 'teacher' : 'admin');
      const newUser: User = {
        id: nextUserId,
        username: uniqueUsername,
        password_hash: 'password123',
        role,
        email: payload.email || `${uniqueUsername}@ryn.edu`,
        campus_id: resolvedCampusId,
      };
      this.state.users.push(newUser);
      createdUserId = nextUserId;
    }

    if (payload.staff_category === 'Teaching') {
      const nextTeacherId = Math.max(0, ...this.state.teachers.map((t) => t.teacher_id)) + 1;
      const newTeacher: Teacher = {
        teacher_id: nextTeacherId,
        user_id: createdUserId || 0,
        first_name: payload.first_name.trim(),
        last_name: payload.last_name.trim(),
        phone: payload.phone.trim(),
        subject: payload.primary_subject?.trim() || 'General Subjects',
        qualification: payload.qualification?.trim() || 'B.Ed',
        hire_date: payload.hire_date || now.split('T')[0],
        email: payload.email.trim(),
        section_division: payload.section_division || 'ALL',
        campus_id: resolvedCampusId,
      };
      this.state.teachers.push(newTeacher);
      createdTeacherId = nextTeacherId;
    }

    const employee: HrEmployee = {
      employee_id: `emp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      employee_code: empCode,
      teacher_id: createdTeacherId,
      user_id: createdUserId,
      first_name: payload.first_name.trim(),
      last_name: payload.last_name.trim(),
      staff_category: payload.staff_category,
      role_title: payload.role_title.trim() || (payload.staff_category === 'Teaching' ? 'Subject Teacher' : 'Staff Officer'),
      department_id: dept?.department_id || payload.department_id,
      department_name: dept?.name,
      employment_type: payload.employment_type,
      section_division: payload.section_division || 'ALL',
      primary_subject: payload.primary_subject?.trim(),
      qualification: payload.qualification?.trim(),
      gender: payload.gender,
      dob: payload.dob,
      nrc_number: payload.nrc_number?.trim(),
      tpin_number: payload.tpin_number?.trim(),
      napsa_number: payload.napsa_number?.trim(),
      nhima_number: payload.nhima_number?.trim(),
      phone: payload.phone.trim(),
      email: payload.email.trim(),
      address: payload.address?.trim(),
      emergency_contact_name: payload.emergency_contact_name?.trim(),
      emergency_contact_phone: payload.emergency_contact_phone?.trim(),
      hire_date: payload.hire_date || now.split('T')[0],
      bank_name: payload.bank_name?.trim(),
      account_or_mobile: payload.account_or_mobile?.trim(),
      employment_status: 'active',
      campus_id: resolvedCampusId,
      created_at: now,
      updated_at: now,
    };

    this.state.hr_employees!.unshift(employee);

    if (payload.setup_payroll && Number(payload.basic_salary || 0) > 0) {
      const basic = Number(payload.basic_salary) || 0;
      const napsa = Number((Math.min(basic * 0.05, 1708.2)).toFixed(2));
      const nhima = Number((basic * 0.01).toFixed(2));
      this.upsertStaffPayrollProfile({
        employee_id: employee.employee_id,
        teacher_id: createdTeacherId,
        user_id: createdUserId,
        employee_name: `${employee.first_name} ${employee.last_name}`,
        employee_code: employee.employee_code,
        role_title: employee.role_title,
        department_name: employee.department_name,
        nrc_number: employee.nrc_number,
        tpin_number: employee.tpin_number,
        napsa_number: employee.napsa_number,
        nhima_number: employee.nhima_number,
        payment_method: employee.bank_name ? 'Bank Transfer' : 'MTN Mobile Money',
        account_or_mobile: employee.account_or_mobile || employee.phone || 'Pending Account',
        bank_name: employee.bank_name,
        basic_salary: basic,
        housing_allowance: Number(payload.housing_allowance) || 0,
        transport_allowance: Number(payload.transport_allowance) || 0,
        responsibility_allowance: Number(payload.responsibility_allowance) || 0,
        napsa_deduction: napsa,
        nhima_deduction: nhima,
        paye_tax: 0,
        other_deductions: 0,
        campus_id: resolvedCampusId,
      });
    }

    this.persist();
    return employee;
  }

  public updateHrEmployee(employeeId: string, updates: Partial<HrEmployee>): HrEmployee | null {
    this.ensureHrSeeded(false);
    const idx = this.state.hr_employees!.findIndex((e) => e.employee_id === employeeId);
    if (idx === -1) return null;
    const prev = this.state.hr_employees![idx];
    const dept =
      updates.department_id !== undefined
        ? this.state.hr_departments!.find((d) => d.department_id === updates.department_id)
        : undefined;

    const updated: HrEmployee = {
      ...prev,
      ...updates,
      department_name:
        updates.department_id !== undefined ? dept?.name || updates.department_name : prev.department_name,
      updated_at: new Date().toISOString(),
    };
    this.state.hr_employees![idx] = updated;

    // Sync linked Teacher record
    if (updated.teacher_id) {
      const tIdx = this.state.teachers.findIndex((t) => Number(t.teacher_id) === Number(updated.teacher_id));
      if (tIdx !== -1) {
        this.state.teachers[tIdx] = {
          ...this.state.teachers[tIdx],
          first_name: updated.first_name,
          last_name: updated.last_name,
          phone: updated.phone,
          email: updated.email,
          subject: updated.primary_subject || this.state.teachers[tIdx].subject,
          qualification: updated.qualification || this.state.teachers[tIdx].qualification,
          section_division: updated.section_division || this.state.teachers[tIdx].section_division,
        };
      }
      const fullName = `${updated.first_name} ${updated.last_name}`;
      this.state.subject_assignments.forEach((sa) => {
        if (Number(sa.teacher_id) === Number(updated.teacher_id)) {
          sa.teacher_name = fullName;
        }
      });
    }

    // Sync linked User email
    if (updated.user_id && updated.email) {
      const u = this.state.users.find((usr) => Number(usr.id) === Number(updated.user_id));
      if (u) u.email = updated.email;
    }

    // Sync linked Payroll profile
    if (Array.isArray(this.state.staff_payroll_profiles)) {
      const pIdx = this.state.staff_payroll_profiles.findIndex(
        (p) =>
          p.employee_id === updated.employee_id ||
          p.employee_code === updated.employee_code ||
          (updated.teacher_id && Number(p.teacher_id) === Number(updated.teacher_id))
      );
      if (pIdx !== -1) {
        this.state.staff_payroll_profiles[pIdx] = {
          ...this.state.staff_payroll_profiles[pIdx],
          employee_id: updated.employee_id,
          employee_name: `${updated.first_name} ${updated.last_name}`,
          role_title: updated.role_title,
          department_name: updated.department_name,
          nrc_number: updated.nrc_number,
          tpin_number: updated.tpin_number,
          napsa_number: updated.napsa_number,
          nhima_number: updated.nhima_number,
          bank_name: updated.bank_name,
          account_or_mobile: updated.account_or_mobile || this.state.staff_payroll_profiles[pIdx].account_or_mobile,
          updated_at: updated.updated_at,
        };
      }
    }

    this.persist();
    return updated;
  }

  public offboardHrEmployee(
    employeeId: string,
    details: {
      exit_date: string;
      exit_reason: HrExitReason;
      clearance_status: 'Cleared' | 'Pending Handover';
      exit_notes?: string;
    }
  ): HrEmployee | null {
    this.ensureHrSeeded(false);
    const idx = this.state.hr_employees!.findIndex((e) => e.employee_id === employeeId);
    if (idx === -1) return null;
    const emp = this.state.hr_employees![idx];
    let snapshot = emp.former_teacher_snapshot;

    if (emp.teacher_id) {
      const t = this.state.teachers.find((tch) => Number(tch.teacher_id) === Number(emp.teacher_id));
      if (t) snapshot = { ...t };
      this.state.teachers = this.state.teachers.filter((tch) => Number(tch.teacher_id) !== Number(emp.teacher_id));
    }

    const updated: HrEmployee = {
      ...emp,
      employment_status: 'former',
      exit_date: details.exit_date || new Date().toISOString().split('T')[0],
      exit_reason: details.exit_reason,
      clearance_status: details.clearance_status,
      exit_notes: details.exit_notes?.trim(),
      former_teacher_snapshot: snapshot,
      updated_at: new Date().toISOString(),
    };
    this.state.hr_employees![idx] = updated;
    this.persist();
    return updated;
  }

  public reinstateHrEmployee(employeeId: string): HrEmployee | null {
    this.ensureHrSeeded(false);
    const idx = this.state.hr_employees!.findIndex((e) => e.employee_id === employeeId);
    if (idx === -1) return null;
    const emp = this.state.hr_employees![idx];
    let restoredTeacherId = emp.teacher_id;

    if (emp.staff_category === 'Teaching') {
      const alreadyExists =
        restoredTeacherId &&
        this.state.teachers.some((t) => Number(t.teacher_id) === Number(restoredTeacherId));
      if (!alreadyExists) {
        const nextId = restoredTeacherId || Math.max(0, ...this.state.teachers.map((t) => t.teacher_id)) + 1;
        const base = emp.former_teacher_snapshot;
        this.state.teachers.push({
          teacher_id: nextId,
          user_id: emp.user_id || base?.user_id || 0,
          first_name: emp.first_name,
          last_name: emp.last_name,
          phone: emp.phone,
          subject: emp.primary_subject || base?.subject || 'General Subjects',
          qualification: emp.qualification || base?.qualification || 'B.Ed',
          hire_date: emp.hire_date,
          email: emp.email,
          section_division: emp.section_division || base?.section_division || 'ALL',
          campus_id: emp.campus_id || base?.campus_id || this.getWriteCampusId(),
        });
        restoredTeacherId = nextId;
      }
    }

    const updated: HrEmployee = {
      ...emp,
      teacher_id: restoredTeacherId,
      employment_status: 'active',
      exit_date: undefined,
      exit_reason: undefined,
      clearance_status: undefined,
      exit_notes: undefined,
      updated_at: new Date().toISOString(),
    };
    this.state.hr_employees![idx] = updated;
    this.persist();
    return updated;
  }

  public getHrAttendance(filters?: { date?: string; monthPrefix?: string; employeeId?: string; userId?: number }): HrAttendanceRecord[] {
    this.ensureHrSeeded(false);
    let list = this.scopeCollection(this.state.hr_attendance || []);
    if (filters?.date) list = list.filter((r) => r.date === filters.date);
    if (filters?.monthPrefix) list = list.filter((r) => r.date.startsWith(filters.monthPrefix!));
    if (filters?.employeeId) list = list.filter((r) => r.employee_id === filters.employeeId);
    if (filters?.userId) list = list.filter((r) => Number(r.user_id) === Number(filters.userId));
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }

  public saveHrAttendanceBatch(
    records: Array<{
      employee_id: string;
      status: HrAttendanceStatus;
      check_in_time?: string;
      check_out_time?: string;
      remarks?: string;
    }>,
    date: string,
    recordedBy: string
  ): void {
    this.ensureHrSeeded(false);
    const now = new Date().toISOString();
    records.forEach((rec) => {
      const emp = this.state.hr_employees!.find((e) => e.employee_id === rec.employee_id);
      if (!emp) return;
      const existingIdx = this.state.hr_attendance!.findIndex(
        (a) => a.employee_id === rec.employee_id && a.date === date
      );
      if (existingIdx !== -1) {
        this.state.hr_attendance![existingIdx] = {
          ...this.state.hr_attendance![existingIdx],
          status: rec.status,
          check_in_time: rec.check_in_time,
          check_out_time: rec.check_out_time,
          remarks: rec.remarks,
          recorded_by: recordedBy,
          campus_id: this.state.hr_attendance![existingIdx].campus_id || this.getWriteCampusId(emp.campus_id),
          updated_at: now,
        };
      } else {
        this.state.hr_attendance!.push({
          record_id: `hratt_${date}_${emp.employee_id}_${Math.random().toString(36).slice(2, 5)}`,
          employee_id: emp.employee_id,
          user_id: emp.user_id,
          employee_code: emp.employee_code,
          employee_name: `${emp.first_name} ${emp.last_name}`,
          department_name: emp.department_name,
          date,
          status: rec.status,
          check_in_time: rec.check_in_time,
          check_out_time: rec.check_out_time,
          remarks: rec.remarks,
          recorded_by: recordedBy,
          campus_id: this.getWriteCampusId(emp.campus_id),
          updated_at: now,
        });
      }
    });
    this.persist();
  }

  public getHrMonthlyAttendanceSummary(monthPrefix: string): Array<{
    employee: HrEmployee;
    present: number;
    late: number;
    half_day: number;
    on_leave: number;
    absent: number;
    total: number;
  }> {
    const active = this.getHrEmployees(false);
    const monthRecords = this.getHrAttendance({ monthPrefix });
    return active.map((employee) => {
      const rows = monthRecords.filter((r) => r.employee_id === employee.employee_id);
      return {
        employee,
        present: rows.filter((r) => r.status === 'present').length,
        late: rows.filter((r) => r.status === 'late').length,
        half_day: rows.filter((r) => r.status === 'half_day').length,
        on_leave: rows.filter((r) => r.status === 'on_leave').length,
        absent: rows.filter((r) => r.status === 'absent').length,
        total: rows.length,
      };
    });
  }

  public getHrLeaveRequests(filters?: {
    employeeId?: string;
    userId?: number;
    status?: HrLeaveStatus | 'all';
  }): HrLeaveRequest[] {
    this.ensureHrSeeded(false);
    let list = this.scopeCollection(this.state.hr_leave_requests || []);
    if (filters?.employeeId) list = list.filter((l) => l.employee_id === filters.employeeId);
    if (filters?.userId) list = list.filter((l) => Number(l.user_id) === Number(filters.userId));
    if (filters?.status && filters.status !== 'all') list = list.filter((l) => l.status === filters.status);
    return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  public getEmployeeLeaveBalances(employeeId: string, year?: string): Array<{
    leave_type: HrLeaveRequest['leave_type'];
    annual_allowance: number;
    used_days: number;
    pending_days: number;
    remaining_days: number;
  }> {
    const targetYear = year || new Date().getFullYear().toString();
    const requests = (this.state.hr_leave_requests || []).filter(
      (r) => r.employee_id === employeeId && r.start_date.startsWith(targetYear)
    );
    const quotas: Array<{ type: HrLeaveRequest['leave_type']; quota: number }> = [
      { type: 'Annual Leave', quota: 24 },
      { type: 'Sick Leave', quota: 14 },
      { type: 'Study Leave', quota: 10 },
      { type: 'Compassionate', quota: 7 },
      { type: 'Maternity / Paternity', quota: 90 },
      { type: 'Unpaid Leave', quota: 30 },
    ];
    return quotas.map(({ type, quota }) => {
      const used = requests
        .filter((r) => r.leave_type === type && r.status === 'approved')
        .reduce((sum, r) => sum + (Number(r.days_count) || 0), 0);
      const pending = requests
        .filter((r) => r.leave_type === type && r.status === 'pending')
        .reduce((sum, r) => sum + (Number(r.days_count) || 0), 0);
      return {
        leave_type: type,
        annual_allowance: quota,
        used_days: used,
        pending_days: pending,
        remaining_days: Math.max(0, quota - used),
      };
    });
  }

  public submitHrLeaveRequest(payload: {
    employee_id: string;
    leave_type: HrLeaveRequest['leave_type'];
    start_date: string;
    end_date: string;
    reason: string;
  }): HrLeaveRequest | null {
    this.ensureHrSeeded(false);
    const emp = this.state.hr_employees!.find((e) => e.employee_id === payload.employee_id);
    if (!emp) return null;
    const startMs = Date.parse(payload.start_date);
    const endMs = Date.parse(payload.end_date);
    const days =
      Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs
        ? Math.max(1, Math.round((endMs - startMs) / 86400000) + 1)
        : 1;

    const req: HrLeaveRequest = {
      leave_id: `lv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      employee_id: emp.employee_id,
      user_id: emp.user_id,
      employee_code: emp.employee_code,
      employee_name: `${emp.first_name} ${emp.last_name}`,
      department_name: emp.department_name,
      leave_type: payload.leave_type,
      start_date: payload.start_date,
      end_date: payload.end_date,
      days_count: days,
      reason: payload.reason.trim(),
      status: 'pending',
      campus_id: this.getWriteCampusId(emp.campus_id),
      created_at: new Date().toISOString(),
    };
    this.state.hr_leave_requests!.unshift(req);
    this.persist();
    return req;
  }

  public reviewHrLeaveRequest(
    leaveId: string,
    decision: 'approved' | 'rejected' | 'cancelled',
    reviewedBy: string,
    notes?: string
  ): HrLeaveRequest | null {
    this.ensureHrSeeded(false);
    const idx = this.state.hr_leave_requests!.findIndex((l) => l.leave_id === leaveId);
    if (idx === -1) return null;
    const updated: HrLeaveRequest = {
      ...this.state.hr_leave_requests![idx],
      status: decision,
      reviewed_by: reviewedBy,
      reviewer_notes: notes?.trim() || this.state.hr_leave_requests![idx].reviewer_notes,
      reviewed_at: new Date().toISOString(),
    };
    this.state.hr_leave_requests![idx] = updated;
    this.persist();
    return updated;
  }

  public syncHrEmployeesToPayroll(): { addedCount: number; totalCount: number } {
    const active = this.getHrEmployees(false);
    if (!Array.isArray(this.state.staff_payroll_profiles)) {
      this.state.staff_payroll_profiles = [];
    }
    let addedCount = 0;
    const now = new Date().toISOString();

    active.forEach((emp) => {
      const existing = this.state.staff_payroll_profiles!.find(
        (p) =>
          p.employee_id === emp.employee_id ||
          p.employee_code === emp.employee_code ||
          (emp.teacher_id && Number(p.teacher_id) === Number(emp.teacher_id))
      );
      if (existing) {
        existing.employee_id = emp.employee_id;
        existing.user_id = emp.user_id ?? existing.user_id;
        existing.department_name = emp.department_name;
        return;
      }
      const baseSalary =
        emp.staff_category === 'Administrative'
          ? 7500
          : emp.staff_category === 'Support'
          ? 4200
          : 6500;
      const napsa = Number(Math.min(baseSalary * 0.05, 1708.2).toFixed(2));
      const nhima = Number((baseSalary * 0.01).toFixed(2));
      this.state.staff_payroll_profiles!.push({
        profile_id: `payprof_${emp.employee_id}`,
        employee_id: emp.employee_id,
        teacher_id: emp.teacher_id,
        user_id: emp.user_id,
        employee_name: `${emp.first_name} ${emp.last_name}`,
        employee_code: emp.employee_code,
        role_title: emp.role_title,
        department_name: emp.department_name,
        nrc_number: emp.nrc_number,
        tpin_number: emp.tpin_number,
        napsa_number: emp.napsa_number,
        nhima_number: emp.nhima_number,
        payment_method: emp.bank_name ? 'Bank Transfer' : 'MTN Mobile Money',
        account_or_mobile: emp.account_or_mobile || emp.phone || 'Pending Account',
        bank_name: emp.bank_name,
        basic_salary: baseSalary,
        housing_allowance: 1200,
        transport_allowance: 600,
        responsibility_allowance: 0,
        napsa_deduction: napsa,
        nhima_deduction: nhima,
        paye_tax: 0,
        other_deductions: 0,
        campus_id: emp.campus_id || this.getWriteCampusId(),
        updated_at: now,
      });
      addedCount += 1;
    });

    if (addedCount > 0 || active.length > 0) {
      this.persist();
    }
    return { addedCount, totalCount: this.state.staff_payroll_profiles.length };
  }

  // =========================================================================
  // E. FEE REFUNDS, DISCIPLINE, LIBRARY, PLACEMENT, INVENTORY & GALLERY
  // =========================================================================

  public getFeeRefunds(studentId?: number): FeeRefundRecord[] {
    const list = this.scopeCollection(Array.isArray(this.state.fee_refunds) ? this.state.fee_refunds : []);
    const filtered = studentId ? list.filter((r) => Number(r.student_id) === Number(studentId)) : list;
    return filtered.sort((a, b) => String(b.refunded_at || '').localeCompare(String(a.refunded_at || '')));
  }

  public recordFeeRefund(input: {
    fee_id: number;
    amount: number;
    reason: string;
    method: PaymentChannel | 'Bank Transfer' | 'Cashier Office';
    reference?: string;
    refunded_by: string;
    status?: 'processed' | 'pending';
  }): FeeRefundRecord | null {
    const fee = this.state.fees.find((f) => Number(f.fee_id) === Number(input.fee_id));
    if (!fee) return null;
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(fee.student_id));
    const safeAmt = Math.max(0, Number(input.amount) || 0);
    if (safeAmt <= 0) return null;
    if (!Array.isArray(this.state.fee_refunds)) this.state.fee_refunds = [];
    const status = input.status || 'processed';

    if (status === 'processed') {
      const nextPaid = Math.max(0, (Number(fee.paid_amount) || 0) - safeAmt);
      fee.paid_amount = nextPaid;
      const total = Number(fee.total_amount) || 0;
      fee.status = nextPaid >= total && total > 0 ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
    }

    const record: FeeRefundRecord = {
      refund_id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fee_id: fee.fee_id,
      student_id: fee.student_id,
      student_name: stu ? `${stu.first_name} ${stu.last_name}` : `${fee.first_name || ''} ${fee.last_name || ''}`.trim() || 'Student',
      admission_no: stu?.admission_no || fee.admission_no || '',
      amount: safeAmt,
      reason: input.reason.trim() || 'Tuition overpayment / credit refund',
      method: input.method,
      reference: (input.reference || '').trim() || `RF-${Math.floor(100000 + Math.random() * 900000)}`,
      status,
      term: fee.term || this.getCurrentTerm(),
      campus_id: this.getWriteCampusId(stu?.campus_id || fee.campus_id),
      refunded_by: input.refunded_by,
      refunded_at: new Date().toISOString(),
    };
    this.state.fee_refunds.unshift(record);
    this.persist();
    return record;
  }

  public updateFeeRefundStatus(refundId: string, status: 'processed' | 'pending' | 'cancelled'): boolean {
    if (!Array.isArray(this.state.fee_refunds)) return false;
    const rec = this.state.fee_refunds.find((r) => r.refund_id === refundId);
    if (!rec) return false;
    const prevStatus = rec.status;
    rec.status = status;
    if (prevStatus !== 'processed' && status === 'processed') {
      const fee = this.state.fees.find((f) => Number(f.fee_id) === Number(rec.fee_id));
      if (fee) {
        const nextPaid = Math.max(0, (Number(fee.paid_amount) || 0) - rec.amount);
        fee.paid_amount = nextPaid;
        const total = Number(fee.total_amount) || 0;
        fee.status = nextPaid >= total && total > 0 ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
      }
    }
    this.persist();
    return true;
  }

  public getDisciplineRecords(filter?: { studentId?: number; classIds?: number[] }): DisciplineRecord[] {
    let list = this.scopeCollection(Array.isArray(this.state.discipline_records) ? this.state.discipline_records : []);
    if (filter?.studentId !== undefined) {
      list = list.filter((d) => Number(d.student_id) === Number(filter.studentId));
    }
    if (filter?.classIds && filter.classIds.length > 0) {
      const allowed = new Set(filter.classIds.map(Number));
      list = list.filter((d) => allowed.has(Number(d.class_id)));
    }
    return list.sort((a, b) => String(b.incident_date || b.created_at).localeCompare(String(a.incident_date || a.created_at)));
  }

  public addDisciplineRecord(input: {
    student_id: number;
    incident_date: string;
    category: DisciplineCategory;
    severity: DisciplineSeverity;
    title: string;
    description: string;
    action_taken: string;
    parent_notified: boolean;
    status?: 'open' | 'resolved';
    recorded_by_user_id: number;
    recorded_by_name: string;
  }): DisciplineRecord | null {
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(input.student_id));
    if (!stu) return null;
    const cls = this.state.classes.find((c) => Number(c.class_id) === Number(stu.class_id));
    if (!Array.isArray(this.state.discipline_records)) this.state.discipline_records = [];
    const rec: DisciplineRecord = {
      discipline_id: `disc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      student_id: stu.student_id,
      student_name: `${stu.first_name} ${stu.last_name}`,
      admission_no: stu.admission_no,
      class_id: stu.class_id || 0,
      class_name: cls ? `${cls.class_name} (${cls.section})` : stu.class_name || 'Unassigned',
      incident_date: input.incident_date,
      category: input.category,
      severity: input.severity,
      title: input.title.trim(),
      description: input.description.trim(),
      action_taken: input.action_taken.trim(),
      parent_notified: Boolean(input.parent_notified),
      status: input.status || (input.severity === 'Commendation' ? 'resolved' : 'open'),
      campus_id: this.getWriteCampusId(stu.campus_id || cls?.campus_id),
      recorded_by_user_id: input.recorded_by_user_id,
      recorded_by_name: input.recorded_by_name,
      created_at: new Date().toISOString(),
    };
    this.state.discipline_records.unshift(rec);
    this.persist();
    return rec;
  }

  public updateDisciplineStatus(disciplineId: string, status: 'open' | 'resolved', actionTaken?: string): boolean {
    if (!Array.isArray(this.state.discipline_records)) return false;
    const rec = this.state.discipline_records.find((d) => d.discipline_id === disciplineId);
    if (!rec) return false;
    rec.status = status;
    if (actionTaken !== undefined && actionTaken.trim()) {
      rec.action_taken = actionTaken.trim();
    }
    this.persist();
    return true;
  }

  public deleteDisciplineRecord(disciplineId: string): boolean {
    if (!Array.isArray(this.state.discipline_records)) return false;
    const before = this.state.discipline_records.length;
    this.state.discipline_records = this.state.discipline_records.filter((d) => d.discipline_id !== disciplineId);
    if (this.state.discipline_records.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  public getLibraryBooks(): LibraryBook[] {
    if (!Array.isArray(this.state.library_books) || this.state.library_books.length === 0) {
      this.state.library_books = [...DEFAULT_LIBRARY_BOOKS];
    }
    return this.scopeCollection(this.state.library_books).sort((a, b) => a.title.localeCompare(b.title));
  }

  public addLibraryBook(input: {
    isbn: string;
    title: string;
    author: string;
    category: string;
    shelf_code: string;
    division?: SectionDivision | 'ALL';
    total_copies: number;
    campus_id?: string;
  }): LibraryBook {
    if (!Array.isArray(this.state.library_books)) this.state.library_books = [...DEFAULT_LIBRARY_BOOKS];
    const copies = Math.max(1, Number(input.total_copies) || 1);
    const book: LibraryBook = {
      book_id: `lib_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      isbn: input.isbn.trim() || `ISBN-${Math.floor(100000 + Math.random() * 900000)}`,
      title: input.title.trim(),
      author: input.author.trim() || 'School Resource',
      category: input.category.trim() || 'General',
      shelf_code: input.shelf_code.trim() || 'GEN-01',
      division: input.division || 'ALL',
      total_copies: copies,
      available_copies: copies,
      campus_id: this.getWriteCampusId(input.campus_id),
      created_at: new Date().toISOString(),
    };
    this.state.library_books.unshift(book);
    this.persist();
    return book;
  }

  public deleteLibraryBook(bookId: string): boolean {
    if (!Array.isArray(this.state.library_books)) return false;
    this.state.library_books = this.state.library_books.filter((b) => b.book_id !== bookId);
    this.persist();
    return true;
  }

  public getLibraryLoans(filter?: { studentId?: number; userId?: number }): LibraryLoan[] {
    let loans = this.scopeCollection(Array.isArray(this.state.library_loans) ? this.state.library_loans : []);
    const today = new Date().toISOString().split('T')[0];
    loans = loans.map((l) =>
      l.status === 'borrowed' && l.due_date < today ? { ...l, status: 'overdue' } : l
    );
    if (filter?.studentId !== undefined) {
      loans = loans.filter((l) => Number(l.student_id) === Number(filter.studentId));
    } else if (filter?.userId !== undefined) {
      loans = loans.filter((l) => Number(l.user_id) === Number(filter.userId));
    }
    return loans.sort((a, b) => String(b.issue_date || '').localeCompare(String(a.issue_date || '')));
  }

  public issueLibraryBook(input: {
    book_id: string;
    borrower_type: 'student' | 'staff';
    student_id?: number;
    user_id?: number;
    due_date: string;
    issued_by: string;
  }): { success: boolean; message: string; loan?: LibraryLoan } {
    if (!Array.isArray(this.state.library_books)) this.state.library_books = [...DEFAULT_LIBRARY_BOOKS];
    const book = this.state.library_books.find((b) => b.book_id === input.book_id);
    if (!book) return { success: false, message: 'Selected book was not found.' };
    if (book.available_copies <= 0) {
      return { success: false, message: `All ${book.total_copies} copies of "${book.title}" are currently on loan.` };
    }

    let borrowerName = 'School Member';
    let borrowerCode = 'MEM';
    let resolvedUserId = input.user_id;
    let resolvedCampusId = book.campus_id;
    if (input.borrower_type === 'student' && input.student_id) {
      const stu = this.state.students.find((s) => Number(s.student_id) === Number(input.student_id));
      if (!stu) return { success: false, message: 'Student not found.' };
      borrowerName = `${stu.first_name} ${stu.last_name}`;
      borrowerCode = stu.admission_no;
      resolvedUserId = stu.user_id ?? undefined;
      resolvedCampusId = stu.campus_id || resolvedCampusId;
    } else if (input.user_id) {
      const usr = this.state.users.find((u) => Number(u.id) === Number(input.user_id));
      const tch = this.state.teachers.find((t) => Number(t.user_id) === Number(input.user_id));
      borrowerName = tch ? `${tch.first_name} ${tch.last_name}` : usr?.privileges?.full_name || usr?.username || 'Staff';
      borrowerCode = usr ? `@${usr.username}` : 'STAFF';
      resolvedCampusId = tch?.campus_id || (usr?.campus_id !== 'ALL' ? usr?.campus_id : undefined) || resolvedCampusId;
    }

    book.available_copies = Math.max(0, book.available_copies - 1);
    if (!Array.isArray(this.state.library_loans)) this.state.library_loans = [];
    const loan: LibraryLoan = {
      loan_id: `loan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      book_id: book.book_id,
      book_title: book.title,
      isbn: book.isbn,
      borrower_type: input.borrower_type,
      student_id: input.student_id,
      user_id: resolvedUserId,
      borrower_name: borrowerName,
      borrower_code: borrowerCode,
      issue_date: new Date().toISOString().split('T')[0],
      due_date: input.due_date,
      status: 'borrowed',
      campus_id: this.getWriteCampusId(resolvedCampusId),
      issued_by: input.issued_by,
    };
    this.state.library_loans.unshift(loan);
    this.persist();
    return { success: true, message: `Issued "${book.title}" to ${borrowerName}.`, loan };
  }

  public returnLibraryBook(loanId: string, fineZmw = 0): boolean {
    if (!Array.isArray(this.state.library_loans)) return false;
    const loan = this.state.library_loans.find((l) => l.loan_id === loanId);
    if (!loan || loan.status === 'returned') return false;
    loan.status = 'returned';
    loan.return_date = new Date().toISOString().split('T')[0];
    loan.fine_zmw = Number(fineZmw) || 0;
    const book = (this.state.library_books || []).find((b) => b.book_id === loan.book_id);
    if (book) {
      book.available_copies = Math.min(book.total_copies, book.available_copies + 1);
    }
    this.persist();
    return true;
  }

  public getPlacementRecords(): PlacementRecord[] {
    const list = this.scopeCollection(Array.isArray(this.state.placement_records) ? this.state.placement_records : []);
    return list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  }

  public addPlacementRecord(input: {
    student_id: number;
    graduation_year: string;
    pathway: PlacementRecord['pathway'];
    institution_name: string;
    program_name: string;
    scholarship_status: PlacementRecord['scholarship_status'];
    status: PlacementRecord['status'];
    counselor_notes?: string;
  }): PlacementRecord | null {
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(input.student_id));
    if (!stu) return null;
    if (!Array.isArray(this.state.placement_records)) this.state.placement_records = [];
    const rec: PlacementRecord = {
      placement_id: `plc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      student_id: stu.student_id,
      student_name: `${stu.first_name} ${stu.last_name}`,
      admission_no: stu.admission_no,
      graduation_year: input.graduation_year || String(new Date().getFullYear()),
      pathway: input.pathway,
      institution_name: input.institution_name.trim(),
      program_name: input.program_name.trim(),
      scholarship_status: input.scholarship_status,
      status: input.status,
      counselor_notes: input.counselor_notes?.trim(),
      campus_id: this.getWriteCampusId(stu.campus_id),
      created_at: new Date().toISOString(),
    };
    this.state.placement_records.unshift(rec);
    this.persist();
    return rec;
  }

  public deletePlacementRecord(placementId: string): boolean {
    if (!Array.isArray(this.state.placement_records)) return false;
    this.state.placement_records = this.state.placement_records.filter((p) => p.placement_id !== placementId);
    this.persist();
    return true;
  }

  public getInventoryItems(): InventoryItem[] {
    if (!Array.isArray(this.state.inventory_items) || this.state.inventory_items.length === 0) {
      this.state.inventory_items = [...DEFAULT_INVENTORY_ITEMS];
    }
    return this.scopeCollection(this.state.inventory_items).sort((a, b) => a.name.localeCompare(b.name));
  }

  public upsertInventoryItem(input: Omit<InventoryItem, 'item_id' | 'updated_at'> & { item_id?: string }): InventoryItem {
    if (!Array.isArray(this.state.inventory_items)) this.state.inventory_items = [...DEFAULT_INVENTORY_ITEMS];
    const now = new Date().toISOString();
    if (input.item_id) {
      const idx = this.state.inventory_items.findIndex((i) => i.item_id === input.item_id);
      if (idx !== -1) {
        const updated: InventoryItem = {
          ...this.state.inventory_items[idx],
          ...input,
          item_id: input.item_id,
          campus_id: this.state.inventory_items[idx].campus_id || this.getWriteCampusId(input.campus_id),
          updated_at: now,
        };
        this.state.inventory_items[idx] = updated;
        this.persist();
        return updated;
      }
    }
    const created: InventoryItem = {
      item_id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      asset_code: input.asset_code.trim() || `AST-${Math.floor(100 + Math.random() * 900)}`,
      name: input.name.trim(),
      category: input.category,
      location: input.location.trim() || 'Main Store',
      quantity: Math.max(0, Number(input.quantity) || 0),
      min_threshold: Math.max(0, Number(input.min_threshold) || 0),
      unit_cost_zmw: Math.max(0, Number(input.unit_cost_zmw) || 0),
      condition: input.condition,
      custodian_name: input.custodian_name?.trim(),
      campus_id: this.getWriteCampusId(input.campus_id),
      updated_at: now,
    };
    this.state.inventory_items.unshift(created);
    this.persist();
    return created;
  }

  public deleteInventoryItem(itemId: string): boolean {
    if (!Array.isArray(this.state.inventory_items)) return false;
    this.state.inventory_items = this.state.inventory_items.filter((i) => i.item_id !== itemId);
    this.persist();
    return true;
  }

  public getGalleryAlbums(includeDrafts = true): GalleryAlbum[] {
    if (!Array.isArray(this.state.gallery_albums) || this.state.gallery_albums.length === 0) {
      this.state.gallery_albums = [...DEFAULT_GALLERY_ALBUMS];
    }
    const scoped = this.scopeCollection(this.state.gallery_albums, true);
    const list = includeDrafts ? scoped : scoped.filter((a) => a.status === 'published');
    return [...list].sort((a, b) => String(b.event_date || '').localeCompare(String(a.event_date || '')));
  }

  public addGalleryAlbum(input: {
    title: string;
    category: GalleryAlbum['category'];
    event_date: string;
    description: string;
    audience: GalleryAlbum['audience'];
    status?: 'published' | 'draft';
    created_by_name: string;
    initial_photos?: GalleryPhoto[];
    campus_id?: string;
  }): GalleryAlbum {
    if (!Array.isArray(this.state.gallery_albums)) this.state.gallery_albums = [...DEFAULT_GALLERY_ALBUMS];
    const album: GalleryAlbum = {
      album_id: `gal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: input.title.trim(),
      category: input.category,
      event_date: input.event_date,
      description: input.description.trim(),
      audience: input.audience,
      status: input.status || 'published',
      photos: input.initial_photos || [],
      campus_id: this.getWriteCampusId(input.campus_id),
      created_by_name: input.created_by_name,
      created_at: new Date().toISOString(),
    };
    this.state.gallery_albums.unshift(album);
    this.persist();
    return album;
  }

  public addPhotoToGalleryAlbum(albumId: string, photo: Omit<GalleryPhoto, 'photo_id' | 'added_at'>): boolean {
    if (!Array.isArray(this.state.gallery_albums)) return false;
    const album = this.state.gallery_albums.find((a) => a.album_id === albumId);
    if (!album) return false;
    album.photos.push({
      photo_id: `gp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      caption: photo.caption.trim() || 'Campus Moment',
      data_url: photo.data_url,
      accent_tone: photo.accent_tone || 'indigo',
      added_at: new Date().toISOString(),
    });
    this.persist();
    return true;
  }

  public deleteGalleryAlbum(albumId: string): boolean {
    if (!Array.isArray(this.state.gallery_albums)) return false;
    this.state.gallery_albums = this.state.gallery_albums.filter((a) => a.album_id !== albumId);
    this.persist();
    return true;
  }

  // -------------------------------------------------------------------------
  // 3. OPERATING EXPENSES, P&L LEDGER, MOBILE MONEY VERIFICATION & TERM ROLLOVER
  // -------------------------------------------------------------------------

  public getSchoolExpenses(filters?: { term?: string; category?: SchoolExpenseCategory }): SchoolExpenseRecord[] {
    const list = this.scopeCollection(Array.isArray(this.state.school_expenses) ? this.state.school_expenses : []);
    const termKey = filters?.term && filters.term !== 'all' ? this.normalizeTermKey(filters.term) : '';
    return list
      .filter((item) => {
        if (termKey && this.normalizeTermKey(item.term || '') !== termKey) return false;
        if (filters?.category && item.category !== filters.category) return false;
        return true;
      })
      .sort((a, b) => String(b.expense_date || b.created_at).localeCompare(String(a.expense_date || a.created_at)));
  }

  public addSchoolExpense(input: {
    title: string;
    category: SchoolExpenseCategory;
    amount: number;
    expense_date: string;
    term?: string;
    payment_method: SchoolExpenseRecord['payment_method'];
    vendor_name?: string;
    reference_no?: string;
    notes?: string;
    recorded_by: string;
    campus_id?: string;
  }): SchoolExpenseRecord {
    if (!Array.isArray(this.state.school_expenses)) this.state.school_expenses = [];
    const activeCampus = this.getActiveOrTargetCampus(input.campus_id);
    const record: SchoolExpenseRecord = {
      expense_id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: input.title.trim(),
      category: input.category,
      amount: Math.max(0, Math.round(this.toNum(input.amount, 0) * 100) / 100),
      expense_date: input.expense_date || new Date().toISOString().slice(0, 10),
      term: input.term?.trim() || this.getCurrentTerm(),
      academic_year: activeCampus?.academic_year || this.state.system_info?.academic_year || String(new Date().getFullYear()),
      payment_method: input.payment_method || 'Cash',
      vendor_name: input.vendor_name?.trim() || undefined,
      reference_no: input.reference_no?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      recorded_by: input.recorded_by || 'Accounts',
      campus_id: this.getWriteCampusId(input.campus_id),
      created_at: new Date().toISOString(),
    };
    this.state.school_expenses.unshift(record);
    this.persist();
    return record;
  }

  public deleteSchoolExpense(expenseId: string): boolean {
    if (!Array.isArray(this.state.school_expenses)) return false;
    const prev = this.state.school_expenses.length;
    this.state.school_expenses = this.state.school_expenses.filter((e) => e.expense_id !== expenseId);
    if (this.state.school_expenses.length !== prev) {
      this.persist();
      return true;
    }
    return false;
  }

  public getIncomeVsExpenditureSummary(term?: string): {
    total_billed_fees: number;
    total_fee_collections: number;
    total_payroll_paid: number;
    total_operating_expenses: number;
    total_refunds_paid: number;
    total_expenditure: number;
    net_surplus_deficit: number;
    expense_breakdown: Array<{ category: string; amount: number }>;
  } {
    const termKey = term && term !== 'all' ? this.normalizeTermKey(term) : '';
    const fees = this.getFees().filter((f) => !termKey || this.normalizeTermKey(f.term || '') === termKey);
    const total_billed_fees = Math.round(fees.reduce((s, f) => s + this.toNum(f.total_amount, 0), 0) * 100) / 100;
    const total_fee_collections = Math.round(fees.reduce((s, f) => s + this.toNum(f.paid_amount, 0), 0) * 100) / 100;

    const payslips = this.getPayslips().filter((p) => p.status === 'paid');
    const total_payroll_paid = Math.round(payslips.reduce((s, p) => s + this.toNum(p.net_pay, 0), 0) * 100) / 100;

    const expenses = this.getSchoolExpenses(term && term !== 'all' ? { term } : undefined);
    const total_operating_expenses = Math.round(expenses.reduce((s, e) => s + this.toNum(e.amount, 0), 0) * 100) / 100;

    const refunds = this.getFeeRefunds().filter((r) => r.status === 'processed');
    const total_refunds_paid = Math.round(refunds.reduce((s, r) => s + this.toNum(r.amount, 0), 0) * 100) / 100;

    const categoryTotals = new Map<string, number>();
    if (total_payroll_paid > 0) categoryTotals.set('Staff Payroll (Paid)', total_payroll_paid);
    if (total_refunds_paid > 0) categoryTotals.set('Student Fee Refunds', total_refunds_paid);
    expenses.forEach((e) => {
      categoryTotals.set(e.category, (categoryTotals.get(e.category) || 0) + this.toNum(e.amount, 0));
    });

    const total_expenditure = Math.round((total_payroll_paid + total_operating_expenses + total_refunds_paid) * 100) / 100;
    const net_surplus_deficit = Math.round((total_fee_collections - total_expenditure) * 100) / 100;

    const expense_breakdown = Array.from(categoryTotals.entries())
      .map(([category, amount]) => ({ category, amount: Math.round(amount * 100) / 100 }))
      .sort((a, b) => b.amount - a.amount);

    return {
      total_billed_fees,
      total_fee_collections,
      total_payroll_paid,
      total_operating_expenses,
      total_refunds_paid,
      total_expenditure,
      net_surplus_deficit,
      expense_breakdown,
    };
  }

  public getMobileMoneyVerifications(): MobileMoneyVerification[] {
    return this.scopeCollection(
      Array.isArray(this.state.mobile_money_verifications) ? this.state.mobile_money_verifications : []
    ).sort((a, b) => String(b.verified_at || '').localeCompare(String(a.verified_at || '')));
  }

  public applyVerifiedMobileMoneyResult(payload: {
    fee?: FeeRecord;
    transaction?: FeeTransaction;
    verification: MobileMoneyVerification;
  }): { autoUnlocked: boolean } {
    if (payload.fee) {
      const idx = this.state.fees.findIndex((f) => Number(f.fee_id) === Number(payload.fee!.fee_id));
      if (idx !== -1) {
        this.state.fees[idx] = { ...this.state.fees[idx], ...payload.fee };
      } else {
        this.state.fees.push(payload.fee);
      }
    }
    if (payload.transaction) {
      if (!Array.isArray(this.state.fee_transactions)) this.state.fee_transactions = [];
      const exists = this.state.fee_transactions.some(
        (t) => t.transaction_id === payload.transaction!.transaction_id
      );
      if (!exists) {
        this.state.fee_transactions.unshift(payload.transaction);
      }
    }
    if (!Array.isArray(this.state.mobile_money_verifications)) {
      this.state.mobile_money_verifications = [];
    }
    const vExists = this.state.mobile_money_verifications.some(
      (v) => v.verification_id === payload.verification.verification_id
    );
    if (!vExists) {
      this.state.mobile_money_verifications.unshift(payload.verification);
    }
    const autoUnlocked = this.autoUnlockClearedFeeBalance(
      payload.verification.student_id,
      payload.fee?.term
    );
    this.persist();
    return { autoUnlocked };
  }

  public getTermRolloverLogs(): TermRolloverLog[] {
    return this.scopeCollection(
      Array.isArray(this.state.term_rollover_logs) ? this.state.term_rollover_logs : []
    ).sort((a, b) => String(b.performed_at || '').localeCompare(String(a.performed_at || '')));
  }

  public executeGuidedTermRollover(params: {
    from_term: string;
    to_term: string;
    from_academic_year: string;
    to_academic_year: string;
    executed_by: string;
    lock_completed_term_marks: boolean;
    carry_forward_arrears: boolean;
    generate_next_term_invoices: boolean;
    default_invoice_amount?: number;
    promote_next_academic_year?: boolean;
    dry_run?: boolean;
  }): {
    log: TermRolloverLog;
    preview: {
      locks_applied: number;
      invoices_generated: number;
      arrears_carried_count: number;
      arrears_carried_zmw: number;
      students_promoted: number;
      students_graduated: number;
    };
  } {
    const fromTermKey = this.normalizeTermKey(params.from_term);
    const toTerm = params.to_term.trim();
    const scopedClasses = this.getClasses();
    const activeStudents = this.getStudents().filter((s) => !s.status || s.status === 'active');
    const writeCampusId = this.getWriteCampusId();

    // Compute promotion plan helper
    const extractClassLevel = (cls: SchoolClass): { kind: 'ece' | 'grade' | 'form' | 'other'; num: number } => {
      const name = (cls.class_name || '').toUpperCase();
      const formMatch = name.match(/FORM\s*(\d+)/);
      if (formMatch) return { kind: 'form', num: Number(formMatch[1]) };
      const gradeMatch = name.match(/GRADE\s*(\d+)/);
      if (gradeMatch) return { kind: 'grade', num: Number(gradeMatch[1]) };
      const div = this.getClassDivision(cls);
      if (div === 'ECE') return { kind: 'ece', num: 0 };
      return { kind: 'other', num: -1 };
    };

    const findNextClassForStudent = (currentCls: SchoolClass | undefined): { nextClass?: SchoolClass; graduate?: boolean } => {
      if (!currentCls) return {};
      const parsed = extractClassLevel(currentCls);
      if (parsed.kind === 'grade') {
        if (parsed.num >= 12) return { graduate: true };
        const nextNum = parsed.num + 1;
        const sameStream = scopedClasses.find(
          (c) =>
            extractClassLevel(c).kind === 'grade' &&
            extractClassLevel(c).num === nextNum &&
            (c.section || '').toLowerCase() === (currentCls.section || '').toLowerCase()
        );
        const anyMatch =
          sameStream ||
          scopedClasses.find((c) => extractClassLevel(c).kind === 'grade' && extractClassLevel(c).num === nextNum);
        return anyMatch ? { nextClass: anyMatch } : {};
      }
      if (parsed.kind === 'form') {
        if (parsed.num >= 5) return { graduate: true };
        const nextNum = parsed.num + 1;
        const sameStream = scopedClasses.find(
          (c) =>
            extractClassLevel(c).kind === 'form' &&
            extractClassLevel(c).num === nextNum &&
            (c.section || '').toLowerCase() === (currentCls.section || '').toLowerCase()
        );
        const anyMatch =
          sameStream ||
          scopedClasses.find((c) => extractClassLevel(c).kind === 'form' && extractClassLevel(c).num === nextNum);
        return anyMatch ? { nextClass: anyMatch } : {};
      }
      return {};
    };

    const locks_applied = params.lock_completed_term_marks ? 1 : 0;
    let invoices_generated = 0;
    let arrears_carried_count = 0;
    let arrears_carried_zmw = 0;
    let students_promoted = 0;
    let students_graduated = 0;

    // Preview calculations
    const scopedFees = this.getFees();
    const studentArrearsMap = new Map<number, number>();
    if (params.carry_forward_arrears) {
      activeStudents.forEach((st) => {
        const unpaidFees = scopedFees.filter(
          (f) =>
            Number(f.student_id) === Number(st.student_id) &&
            this.normalizeTermKey(f.term || '') === fromTermKey &&
            this.toNum(f.total_amount, 0) > this.toNum(f.paid_amount, 0)
        );
        const bal = unpaidFees.reduce(
          (s, f) => s + Math.max(0, this.toNum(f.total_amount, 0) - this.toNum(f.paid_amount, 0)),
          0
        );
        if (bal > 0.01) {
          const rounded = Math.round(bal * 100) / 100;
          studentArrearsMap.set(st.student_id, rounded);
          arrears_carried_count += 1;
          arrears_carried_zmw += rounded;
        }
      });
    }
    arrears_carried_zmw = Math.round(arrears_carried_zmw * 100) / 100;

    const feeStructures = this.getFeeStructures();
    const resolveTuitionAmountForStudent = (st: Student): number => {
      const cls = scopedClasses.find((c) => Number(c.class_id) === Number(st.class_id));
      const div = cls ? this.getClassDivision(cls) : 'PRIMARY';
      const match =
        feeStructures.find(
          (fs) =>
            fs.status === 'active' &&
            Number(fs.class_id) === Number(st.class_id) &&
            (!fs.term || this.normalizeTermKey(fs.term) === this.normalizeTermKey(toTerm))
        ) ||
        feeStructures.find(
          (fs) =>
            fs.status === 'active' &&
            fs.section_division === div &&
            (!fs.term || this.normalizeTermKey(fs.term) === this.normalizeTermKey(toTerm))
        ) ||
        feeStructures.find((fs) => fs.status === 'active');
      if (match && this.toNum(match.total_amount, 0) > 0) return this.toNum(match.total_amount, 0);
      return Math.max(0, this.toNum(params.default_invoice_amount, 2500));
    };

    const promotePlan: Array<{ student: Student; targetClass?: SchoolClass; graduate?: boolean }> = [];
    if (params.promote_next_academic_year) {
      activeStudents.forEach((st) => {
        const cls = scopedClasses.find((c) => Number(c.class_id) === Number(st.class_id));
        const res = findNextClassForStudent(cls);
        if (res.graduate) {
          students_graduated += 1;
          promotePlan.push({ student: st, graduate: true });
        } else if (res.nextClass) {
          students_promoted += 1;
          promotePlan.push({ student: st, targetClass: res.nextClass });
        }
      });
    }

    if (params.generate_next_term_invoices) {
      const toTermNorm = this.normalizeTermKey(toTerm);
      activeStudents.forEach((st) => {
        const planned = promotePlan.find((p) => p.student.student_id === st.student_id);
        if (planned?.graduate) return;
        const alreadyHasTermInvoice = scopedFees.some(
          (f) =>
            Number(f.student_id) === Number(st.student_id) &&
            this.normalizeTermKey(f.term || '') === toTermNorm &&
            !String(f.title || '').toLowerCase().includes('arrears')
        );
        if (!alreadyHasTermInvoice && resolveTuitionAmountForStudent(st) > 0) {
          invoices_generated += 1;
        }
      });
    }

    const log: TermRolloverLog = {
      rollover_id: `roll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      from_term: params.from_term,
      to_term: toTerm,
      from_academic_year: params.from_academic_year,
      to_academic_year: params.to_academic_year,
      locked_completed_term: params.lock_completed_term_marks,
      invoices_generated_count: invoices_generated,
      arrears_carried_count,
      arrears_carried_zmw,
      promoted_count: students_promoted,
      graduated_count: students_graduated,
      performed_by: params.executed_by || 'Administration',
      performed_at: new Date().toISOString(),
      campus_id: writeCampusId,
    };

    if (params.dry_run) {
      return {
        log,
        preview: {
          locks_applied,
          invoices_generated,
          arrears_carried_count,
          arrears_carried_zmw,
          students_promoted,
          students_graduated,
        },
      };
    }

    // Execute non-dry-run mutations safely
    this.suppressAutoSync = true;
    try {
      if (params.lock_completed_term_marks) {
        this.updateResultLock(
          {
            locked_for_teachers: true,
            locked_reason: `Completed Term (${params.from_term}) marks sealed during term rollover by ${params.executed_by}.`,
            authorized_by: params.executed_by,
            authorized_at: new Date().toISOString(),
          },
          params.from_term
        );
      }

      if (params.promote_next_academic_year) {
        promotePlan.forEach((plan) => {
          if (plan.graduate) {
            plan.student.status = 'graduated';
          } else if (plan.targetClass) {
            plan.student.class_id = plan.targetClass.class_id;
            plan.student.class_name = plan.targetClass.class_name;
            plan.student.section = plan.targetClass.section;
          }
        });
      }

      const toTermNorm = this.normalizeTermKey(toTerm);
      const dueDateDefault = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

      if (params.carry_forward_arrears) {
        studentArrearsMap.forEach((bal, studentId) => {
          const stuObj = activeStudents.find((s) => Number(s.student_id) === Number(studentId));
          const oldFees = (this.state.fees || []).filter(
            (f) =>
              Number(f.student_id) === Number(studentId) &&
              this.normalizeTermKey(f.term || '') === fromTermKey &&
              this.toNum(f.total_amount, 0) > this.toNum(f.paid_amount, 0)
          );
          oldFees.forEach((of) => {
            const paid = this.toNum(of.paid_amount, 0);
            const origTotal = this.toNum(of.total_amount, 0);
            of.notes = `${of.notes ? of.notes + ' | ' : ''}[Arrears K${(origTotal - paid).toFixed(2)} rolled forward to ${toTerm}]`;
            of.total_amount = paid;
            of.status = 'paid';
          });
          const nextId = Math.max(0, ...this.state.fees.map((f) => this.toNum(f.fee_id, 0))) + 1;
          this.state.fees.push({
            fee_id: nextId,
            student_id: studentId,
            title: `Arrears Brought Forward (${params.from_term})`,
            total_amount: bal,
            paid_amount: 0,
            due_date: dueDateDefault,
            status: 'unpaid',
            term: toTerm,
            academic_year: params.to_academic_year,
            notes: `Carried forward from ${params.from_term} (${params.from_academic_year})`,
            campus_id: stuObj?.campus_id || writeCampusId,
          });
        });
      }

      if (params.generate_next_term_invoices) {
        activeStudents.forEach((st) => {
          const planned = promotePlan.find((p) => p.student.student_id === st.student_id);
          if (planned?.graduate) return;
          const alreadyHasTermInvoice = (this.state.fees || []).some(
            (f) =>
              Number(f.student_id) === Number(st.student_id) &&
              this.normalizeTermKey(f.term || '') === toTermNorm &&
              !String(f.title || '').toLowerCase().includes('arrears')
          );
          if (alreadyHasTermInvoice) return;
          const amt = resolveTuitionAmountForStudent(st);
          if (amt <= 0) return;
          const nextId = Math.max(0, ...this.state.fees.map((f) => this.toNum(f.fee_id, 0))) + 1;
          this.state.fees.push({
            fee_id: nextId,
            student_id: st.student_id,
            title: `${toTerm} Tuition Fee`,
            total_amount: amt,
            paid_amount: 0,
            due_date: dueDateDefault,
            status: 'unpaid',
            term: toTerm,
            academic_year: params.to_academic_year,
            campus_id: st.campus_id || writeCampusId,
          });
        });
      }

      // Switch active term & academic year within active tenant only
      this.updateSystemInfo({
        current_term: toTerm,
        academic_year: params.to_academic_year,
      });
      if (Array.isArray(this.state.academic_years)) {
        const effCampus = this.getEffectiveCampusFilter();
        let matchedYear = false;
        this.state.academic_years = this.state.academic_years.map((ay): AcademicYear => {
          const inTenant = effCampus === 'ALL' || !ay.campus_id || ay.campus_id === effCampus;
          if (!inTenant) return ay;
          if (ay.year_name === params.to_academic_year) {
            matchedYear = true;
            return { ...ay, is_active: true, status: 'active', current_term: toTerm };
          }
          return params.promote_next_academic_year ? { ...ay, is_active: false, status: 'archived' } : ay;
        });
        if (!matchedYear) {
          this.state.academic_years.unshift({
            year_id: `ay_${params.to_academic_year}_${writeCampusId}_${Date.now()}`,
            year_name: params.to_academic_year,
            start_date: `${params.to_academic_year}-01-12`,
            end_date: `${params.to_academic_year}-12-04`,
            current_term: toTerm,
            is_active: true,
            status: 'active',
            campus_id: writeCampusId,
            description: `Activated via Guided Term Rollover from ${params.from_term} (${params.from_academic_year})`,
          });
        }
      }

      if (!Array.isArray(this.state.term_rollover_logs)) {
        this.state.term_rollover_logs = [];
      }
      this.state.term_rollover_logs.unshift(log);
    } finally {
      this.suppressAutoSync = false;
    }

    this.persist();
    return {
      log,
      preview: {
        locks_applied,
        invoices_generated,
        arrears_carried_count,
        arrears_carried_zmw,
        students_promoted,
        students_graduated,
      },
    };
  }

  public exportInstitutionalBackupJson(): { filename: string; jsonText: string } {
    const payload = {
      exported_at: new Date().toISOString(),
      app_version: 'RYN-SMS-2026',
      school_name: this.state.system_info?.school_name || 'School',
      academic_year: this.state.system_info?.academic_year || '2026',
      current_term: this.state.system_info?.current_term || 'Term 1',
      data: this.state,
    };
    const slug = (this.state.system_info?.school_name || 'SCHOOL')
      .replace(/[^A-Za-z0-9_-]+/g, '_')
      .slice(0, 32);
    const dateStamp = new Date().toISOString().slice(0, 10);
    return {
      filename: `${slug}_Institutional_Backup_${dateStamp}.json`,
      jsonText: JSON.stringify(payload, null, 2),
    };
  }

  // -------------------------------------------------------------------------
  // 4. ADVANCED FINANCE (WAIVERS, INSTALLMENTS, VOID, BANK CSV, DOUBLE-ENTRY GL)
  // -------------------------------------------------------------------------

  public getFeeAdjustments(studentId?: number): FeeAdjustmentRecord[] {
    const list = this.scopeCollection(Array.isArray(this.state.fee_adjustments) ? this.state.fee_adjustments : []);
    const visible = list.filter((a: any) => !a?._deleted);
    return studentId != null ? visible.filter((a) => Number(a.student_id) === Number(studentId)) : visible;
  }

  public applyFeeAdjustment(params: {
    fee_id: number;
    kind: FeeAdjustmentKind;
    amount: number;
    percentage?: number;
    reason: string;
    applied_by: string;
  }): { success: boolean; adjustment?: FeeAdjustmentRecord; fee?: FeeRecord; message: string } {
    const feeIdx = this.state.fees.findIndex((f) => Number(f.fee_id) === Number(params.fee_id));
    if (feeIdx === -1) {
      return { success: false, message: 'Invoice not found.' };
    }
    const fee = this.state.fees[feeIdx];
    const student = this.state.students.find((s) => Number(s.student_id) === Number(fee.student_id));
    const currentTotal = this.toNum(fee.total_amount, 0);
    const computedAmount =
      params.percentage && params.percentage > 0
        ? Math.round(currentTotal * (Math.min(100, params.percentage) / 100) * 100) / 100
        : Math.max(0, Math.round(this.toNum(params.amount, 0) * 100) / 100);

    if (computedAmount <= 0) {
      return { success: false, message: 'Adjustment amount must be greater than zero.' };
    }

    const nextTotal =
      params.kind === 'opening_balance'
        ? Math.round((currentTotal + computedAmount) * 100) / 100
        : Math.max(0, Math.round((currentTotal - computedAmount) * 100) / 100);

    const paid = this.toNum(fee.paid_amount, 0);
    const nextStatus: FeeRecord['status'] = nextTotal <= paid ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
    const nowIso = new Date().toISOString();

    this.state.fees[feeIdx] = {
      ...fee,
      total_amount: nextTotal,
      status: nextStatus,
      notes: `${fee.notes ? fee.notes + ' | ' : ''}[${params.kind.replace(/_/g, ' ')}: K${computedAmount.toFixed(2)} — ${params.reason}]`,
    };

    const adjRecord: FeeAdjustmentRecord = {
      adjustment_id: `adj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fee_id: Number(fee.fee_id),
      student_id: Number(fee.student_id),
      student_name: student ? `${student.first_name} ${student.last_name}`.trim() : fee.first_name || `Student #${fee.student_id}`,
      kind: params.kind,
      amount: computedAmount,
      percentage: params.percentage,
      reason: params.reason.trim() || params.kind.replace(/_/g, ' '),
      term: fee.term || this.getCurrentTerm(),
      campus_id: this.getWriteCampusId(student?.campus_id || fee.campus_id),
      applied_by: params.applied_by || 'Bursar',
      applied_at: nowIso,
    };
    if (!Array.isArray(this.state.fee_adjustments)) this.state.fee_adjustments = [];
    this.state.fee_adjustments.unshift(adjRecord);

    if (nextTotal <= paid) {
      this.autoUnlockClearedFeeBalance(Number(fee.student_id), fee.term);
    }
    this.persist();
    return {
      success: true,
      adjustment: adjRecord,
      fee: this.state.fees[feeIdx],
      message: `Applied ${params.kind.replace(/_/g, ' ')} of K${computedAmount.toFixed(2)}.`,
    };
  }

  public voidFeeTransaction(params: {
    transaction_id: string;
    reason: string;
    voided_by: string;
  }): { success: boolean; message: string } {
    if (!Array.isArray(this.state.fee_transactions)) {
      return { success: false, message: 'No transaction ledger available.' };
    }
    const txIdx = this.state.fee_transactions.findIndex((t) => t.transaction_id === params.transaction_id);
    if (txIdx === -1) return { success: false, message: 'Transaction not found.' };
    const tx = this.state.fee_transactions[txIdx];
    if (tx.is_voided) return { success: false, message: 'Transaction is already voided.' };

    const nowIso = new Date().toISOString();
    this.state.fee_transactions[txIdx] = {
      ...tx,
      is_voided: true,
      void_reason: params.reason.trim() || 'Bursar reversal / correction',
      voided_by: params.voided_by || 'Bursar',
      voided_at: nowIso,
    };

    const feeIdx = this.state.fees.findIndex((f) => Number(f.fee_id) === Number(tx.fee_id));
    if (feeIdx !== -1) {
      const f = this.state.fees[feeIdx];
      const nextPaid = Math.max(0, Math.round((this.toNum(f.paid_amount, 0) - this.toNum(tx.amount, 0)) * 100) / 100);
      const total = this.toNum(f.total_amount, 0);
      this.state.fees[feeIdx] = {
        ...f,
        paid_amount: nextPaid,
        status: nextPaid >= total ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid',
        notes: `${f.notes ? f.notes + ' | ' : ''}[Voided ${tx.reference_no}: ${params.reason.trim()}]`,
      };
    }
    this.persist();
    return { success: true, message: `Transaction ${tx.reference_no} voided and fee balance restored.` };
  }

  public getInstallmentPlans(studentId?: number): FeeInstallmentPlan[] {
    const list = this.scopeCollection(Array.isArray(this.state.fee_installment_plans) ? this.state.fee_installment_plans : []);
    const active = list.filter((p: any) => !p?._deleted);
    return studentId != null ? active.filter((p) => Number(p.student_id) === Number(studentId)) : active;
  }

  public createInstallmentPlan(params: {
    fee_id: number;
    frequency: FeeInstallmentPlan['frequency'];
    tranches_count: number;
    first_due_date: string;
    created_by: string;
  }): { success: boolean; plan?: FeeInstallmentPlan; message: string } {
    const fee = this.state.fees.find((f) => Number(f.fee_id) === Number(params.fee_id));
    if (!fee) return { success: false, message: 'Fee invoice not found.' };
    const balance = Math.max(0, Math.round((this.toNum(fee.total_amount, 0) - this.toNum(fee.paid_amount, 0)) * 100) / 100);
    if (balance <= 0) return { success: false, message: 'This invoice has already been settled in full.' };

    const count = Math.max(2, Math.min(12, Number(params.tranches_count) || 3));
    const perTranche = Math.floor((balance / count) * 100) / 100;
    const remainder = Math.round((balance - perTranche * count) * 100) / 100;
    const startMs = Date.parse(params.first_due_date || new Date().toISOString().slice(0, 10)) || Date.now();
    const stepDays = params.frequency === 'Weekly' ? 7 : params.frequency === 'Mid-Term Split' ? 45 : 30;
    const student = this.state.students.find((s) => Number(s.student_id) === Number(fee.student_id));

    const tranches = Array.from({ length: count }, (_, idx) => {
      const dueDate = new Date(startMs + idx * stepDays * 86400000).toISOString().slice(0, 10);
      const amt = idx === count - 1 ? Math.round((perTranche + remainder) * 100) / 100 : perTranche;
      return {
        tranche_id: `trn_${Date.now()}_${idx + 1}`,
        label: `Installment ${idx + 1} of ${count}`,
        due_date: dueDate,
        amount: amt,
        paid_amount: 0,
        status: 'pending' as const,
      };
    });

    const plan: FeeInstallmentPlan = {
      plan_id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fee_id: Number(fee.fee_id),
      student_id: Number(fee.student_id),
      student_name: student ? `${student.first_name} ${student.last_name}`.trim() : `Student #${fee.student_id}`,
      total_amount: balance,
      frequency: params.frequency,
      tranches,
      campus_id: this.getWriteCampusId(student?.campus_id || fee.campus_id),
      created_by: params.created_by || 'Bursar',
      created_at: new Date().toISOString(),
    };
    if (!Array.isArray(this.state.fee_installment_plans)) this.state.fee_installment_plans = [];
    this.state.fee_installment_plans = this.state.fee_installment_plans.filter((p) => Number(p.fee_id) !== Number(fee.fee_id));
    this.state.fee_installment_plans.unshift(plan);
    this.persist();
    return { success: true, plan, message: `Created ${count}-part installment schedule totaling K${balance.toFixed(2)}.` };
  }

  public confirmPendingMoMoLocal(payload: {
    verification_id: string;
    decision: 'approve' | 'reject';
    fee?: FeeRecord;
    transaction?: FeeTransaction;
    verification?: MobileMoneyVerification;
  }): void {
    if (!Array.isArray(this.state.mobile_money_verifications)) {
      this.state.mobile_money_verifications = [];
    }
    const idx = this.state.mobile_money_verifications.findIndex(
      (v) => v.verification_id === payload.verification_id
    );
    if (payload.verification) {
      if (idx !== -1) this.state.mobile_money_verifications[idx] = payload.verification;
      else this.state.mobile_money_verifications.unshift(payload.verification);
    } else if (idx !== -1) {
      this.state.mobile_money_verifications[idx] = {
        ...this.state.mobile_money_verifications[idx],
        status: payload.decision === 'approve' ? 'verified' : 'rejected',
        verified_at: new Date().toISOString(),
      };
    }
    if (payload.fee) {
      const fIdx = this.state.fees.findIndex((f) => Number(f.fee_id) === Number(payload.fee!.fee_id));
      if (fIdx !== -1) this.state.fees[fIdx] = { ...this.state.fees[fIdx], ...payload.fee };
    }
    if (payload.transaction) {
      if (!Array.isArray(this.state.fee_transactions)) this.state.fee_transactions = [];
      if (!this.state.fee_transactions.some((t) => t.transaction_id === payload.transaction!.transaction_id)) {
        this.state.fee_transactions.unshift(payload.transaction);
      }
    }
    this.persist();
  }

  public getBankReconciliationLines(): BankStatementLine[] {
    return this.scopeCollection(
      Array.isArray(this.state.bank_reconciliation_lines) ? this.state.bank_reconciliation_lines : []
    );
  }

  public runBankCsvReconciliation(csvText: string): {
    lines: BankStatementLine[];
    matchedCount: number;
    unmatchedCount: number;
  } {
    const parsedRows = parseBankStatementCsv(csvText);
    const scopedTxs = this.getFeeTransactions();
    const txInputs = scopedTxs.map((t) => ({
      transaction_id: t.transaction_id,
      student_name: t.student_name,
      payment_channel: t.payment_channel,
      reference_no: t.reference_no,
      amount: this.toNum(t.amount, 0),
      timestamp: t.timestamp,
      is_voided: Boolean(t.is_voided),
      campus_id: t.campus_id,
    }));
    const rawMatched = reconcileBankStatementLines(parsedRows, txInputs);
    const writeCampus = this.getWriteCampusId();
    const lines: BankStatementLine[] = rawMatched.map((line) => {
      const matchedTx = line.matched_transaction_id
        ? scopedTxs.find((t) => t.transaction_id === line.matched_transaction_id)
        : undefined;
      return {
        line_id: line.line_id,
        date: line.date,
        description: line.description,
        reference: line.reference,
        amount: line.amount,
        matched_transaction_id: line.matched_transaction_id || undefined,
        matched_student_name: matchedTx?.student_name,
        status: line.status,
        campus_id: writeCampus,
      };
    });
    const otherTenantLines = (this.state.bank_reconciliation_lines || []).filter(
      (l) => l.campus_id && l.campus_id !== writeCampus
    );
    this.state.bank_reconciliation_lines = [...lines, ...otherTenantLines];
    this.persist();
    return {
      lines,
      matchedCount: lines.filter((l) => l.status === 'matched').length,
      unmatchedCount: lines.filter((l) => l.status === 'unmatched').length,
    };
  }

  public getDoubleEntryLedgerSummary() {
    return computeDoubleEntryLedger({
      transactions: this.getFeeTransactions().map((t) => ({
        transaction_id: t.transaction_id,
        student_name: t.student_name,
        payment_channel: t.payment_channel,
        reference_no: t.reference_no,
        amount: this.toNum(t.amount, 0),
        timestamp: t.timestamp,
        is_voided: Boolean(t.is_voided),
        campus_id: t.campus_id,
      })),
      adjustments: this.getFeeAdjustments().map((a) => ({
        adjustment_id: a.adjustment_id,
        student_id: a.student_id,
        fee_id: a.fee_id,
        term: a.term,
        kind: a.kind,
        title: a.reason,
        amount: a.amount,
        campus_id: a.campus_id,
      })),
      expenses: this.getSchoolExpenses().map((e) => ({
        expense_id: e.expense_id,
        title: e.title,
        category: e.category,
        amount: e.amount,
        payment_method: e.payment_method,
        expense_date: e.expense_date,
        campus_id: e.campus_id,
      })),
      payslips: this.getPayslips().map((p) => ({
        payslip_id: p.payslip_id,
        employee_name: p.employee_name,
        pay_period: p.pay_period,
        gross_pay: p.gross_pay,
        net_pay: p.net_pay,
        napsa_deduction: p.napsa_deduction,
        nhima_deduction: p.nhima_deduction,
        paye_tax: p.paye_tax,
        status: p.status,
        created_at: p.created_at,
        campus_id: p.campus_id,
      })),
    });
  }

  // -------------------------------------------------------------------------
  // 5. TIMETABLE SOLVER, PTM SLOTS, COURSEWORK FEEDBACK, LIVE RECORDINGS & PRESETS
  // -------------------------------------------------------------------------

  public getTimetableConflicts(): TimetableConflict[] {
    const teacherNames: Record<number, string> = {};
    this.getTeachers().forEach((t) => {
      teacherNames[Number(t.teacher_id)] = `${t.first_name} ${t.last_name}`.trim();
    });
    const visibleClasses = this.getClasses();
    const visibleClassIds = new Set(visibleClasses.map((c) => Number(c.class_id)));
    const classNames: Record<number, string> = {};
    visibleClasses.forEach((c) => {
      classNames[Number(c.class_id)] = `${c.class_name} (${c.section || 'A'})`;
    });
    const effCampus = this.getEffectiveCampusFilter();
    const scopedEntries = (this.state.timetable || []).filter((e: any) => {
      if (e?._deleted) return false;
      if (effCampus === 'ALL') return true;
      if (e.campus_id) return e.campus_id === effCampus;
      return visibleClassIds.has(Number(e.class_id));
    });
    return detectTimetableConflicts(scopedEntries, { teacherNames, classNames });
  }

  public autoScheduleTimetableForClass(
    classId: number,
    days: string[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
  ): { scheduledCount: number; unplacedCount: number } {
    const cls = this.getClassById(classId);
    const targetCampusId = this.getWriteCampusId(cls?.campus_id);
    const classSubjects = this.getClassSubjects(classId);
    const slots = this.getTimetableSlots(classId);
    const nextStart = Math.max(1000, ...this.state.timetable.map((t) => this.toNum(t.timetable_id, 0))) + 1;

    const solverSlots = slots.map((s) => ({
      period_number: s.period,
      start_time: s.start,
      end_time: s.end,
      is_break: s.slot_type !== 'lesson',
    }));

    const needs = classSubjects.map((sub) => ({
      subject: sub.name,
      teacher_id: sub.teacher_id,
      room: cls ? `Room ${cls.section || cls.class_name}` : undefined,
      periods_per_week: 3,
    }));

    const campusClassIds = new Set(
      (this.state.classes || [])
        .filter((c) => (!c.campus_id ? this.isPrimaryCampus(targetCampusId) : c.campus_id === targetCampusId))
        .map((c) => Number(c.class_id))
    );
    const existingCampusEntries = (this.state.timetable || []).filter((t: any) => {
      if (t?._deleted) return false;
      if (t.campus_id) return t.campus_id === targetCampusId;
      return campusClassIds.has(Number(t.class_id));
    });

    const result = autoScheduleClassConflictFree({
      classId,
      existingAllEntries: existingCampusEntries,
      days,
      slots: solverSlots,
      subjectsNeeded: needs,
      nextTimetableIdStart: nextStart,
      campusId: targetCampusId,
    });

    this.state.timetable = [
      ...this.state.timetable.filter((t) => Number(t.class_id) !== Number(classId)),
      ...(result.scheduledEntries as TimetableEntry[]),
    ];
    this.persist();
    return {
      scheduledCount: result.scheduledEntries.length,
      unplacedCount: result.unplacedCount,
    };
  }

  public getPtmSlots(filters?: { teacherUserId?: number; parentId?: number }): PtmSlot[] {
    const campusFilter = this.getEffectiveCampusFilter();
    const list = filterRecordsByCampus(
      (this.state.ptm_slots || []).filter((s: any) => !s?._deleted),
      campusFilter,
      true
    );
    return list
      .filter((s) => {
        if (filters?.teacherUserId != null && Number(s.teacher_user_id) !== Number(filters.teacherUserId)) return false;
        if (filters?.parentId != null && s.status === 'booked' && Number(s.booked_by_parent_id) !== Number(filters.parentId)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`));
  }

  public createPtmSlot(input: Omit<PtmSlot, 'slot_id' | 'status'>): PtmSlot {
    if (!Array.isArray(this.state.ptm_slots)) this.state.ptm_slots = [];
    const slot: PtmSlot = {
      ...input,
      campus_id: this.getWriteCampusId(input.campus_id),
      slot_id: `ptm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: 'available',
    };
    this.state.ptm_slots.unshift(slot);
    this.persist();
    return slot;
  }

  public bookPtmSlot(params: {
    slot_id: string;
    parent_id: number;
    parent_name: string;
    student_id: number;
    student_name: string;
    notes?: string;
  }): { success: boolean; message: string } {
    if (!Array.isArray(this.state.ptm_slots)) return { success: false, message: 'No PTM slots available.' };
    const idx = this.state.ptm_slots.findIndex((s) => s.slot_id === params.slot_id);
    if (idx === -1) return { success: false, message: 'Slot not found.' };
    if (this.state.ptm_slots[idx].status !== 'available') {
      return { success: false, message: 'This conference slot has already been reserved.' };
    }
    this.state.ptm_slots[idx] = {
      ...this.state.ptm_slots[idx],
      booked_by_parent_id: params.parent_id,
      booked_by_parent_name: params.parent_name,
      student_id: params.student_id,
      student_name: params.student_name,
      notes: params.notes?.trim() || undefined,
      status: 'booked',
    };
    this.persist();
    return { success: true, message: 'Parent-Teacher conference slot booked!' };
  }

  public addCourseworkFeedback(
    submissionId: string,
    comment: Omit<CourseworkFeedbackComment, 'comment_id' | 'created_at'>,
    nextStatus?: 'needs_revision' | 'resubmitted' | 'graded'
  ): boolean {
    if (!Array.isArray(this.state.homework_submissions)) return false;
    const idx = this.state.homework_submissions.findIndex((s) => s.submission_id === submissionId);
    if (idx === -1) return false;
    const sub = this.state.homework_submissions[idx];
    const entry: CourseworkFeedbackComment = {
      ...comment,
      comment_id: `cwf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      created_at: new Date().toISOString(),
    };
    const nextComments = [...(sub.feedback_comments || []), entry];
    this.state.homework_submissions[idx] = {
      ...sub,
      feedback_comments: nextComments,
      revision_count: (sub.revision_count || 0) + (nextStatus === 'resubmitted' ? 1 : 0),
      status: nextStatus || sub.status,
      ...(comment.author_role === 'teacher' ? { teacher_feedback: comment.text } : {}),
    };
    this.persist();
    return true;
  }

  public getLessonRecordings(): LessonRecording[] {
    const campusFilter = this.getEffectiveCampusFilter();
    const list = filterRecordsByCampus(
      (this.state.lesson_recordings || []).filter((r: any) => !r?._deleted),
      campusFilter,
      this.shouldAllowUnassignedRecords()
    );
    return [...list].sort((a, b) => String(b.recorded_at || '').localeCompare(String(a.recorded_at || '')));
  }

  public addLessonRecording(recording: LessonRecording): void {
    if (!Array.isArray(this.state.lesson_recordings)) this.state.lesson_recordings = [];
    const stamped: LessonRecording = {
      ...recording,
      campus_id: this.getWriteCampusId(recording.campus_id),
    };
    this.state.lesson_recordings = [
      stamped,
      ...this.state.lesson_recordings.filter((r) => r.recording_id !== stamped.recording_id),
    ];
    this.persist();
  }

  public linkSiblingAndCoGuardian(params: {
    student?: Student;
    parentId?: number;
    parentName?: string;
    studentIdForCoGuardian?: number;
    coGuardian?: { name: string; phone: string; email?: string };
  }): void {
    if (params.student) {
      const idx = this.state.students.findIndex((s) => Number(s.student_id) === Number(params.student!.student_id));
      if (idx !== -1) {
        this.state.students[idx] = { ...this.state.students[idx], ...params.student };
      } else {
        this.state.students.push(params.student);
      }
    }
    if (params.studentIdForCoGuardian && params.coGuardian) {
      const idx = this.state.students.findIndex((s) => Number(s.student_id) === Number(params.studentIdForCoGuardian));
      if (idx !== -1) {
        this.state.students[idx] = {
          ...this.state.students[idx],
          co_guardian_name: params.coGuardian.name.trim(),
          co_guardian_phone: params.coGuardian.phone.trim(),
          co_guardian_email: params.coGuardian.email?.trim() || undefined,
        };
      }
    }
    this.persist();
  }

  public applyOperationalRolePreset(userId: number, presetKey: RolePresetKey): User | null {
    const preset = OPERATIONAL_ROLE_PRESETS[presetKey];
    if (!preset) return null;
    const idx = this.state.users.findIndex((u) => Number(u.id) === Number(userId));
    if (idx === -1) return null;
    const prev = this.state.users[idx];
    const updated: User = {
      ...prev,
      role: preset.baseRole,
      privileges: {
        ...preset.privileges,
        full_name: prev.privileges?.full_name || prev.username,
        password_changed: prev.privileges?.password_changed,
        first_login_acknowledged: prev.privileges?.first_login_acknowledged,
        role_preset: presetKey,
      },
      updated_at: new Date().toISOString().split('T')[0],
    };
    this.state.users[idx] = updated;
    this.persist();
    return updated;
  }

  public getAutoSmsRules(): { on_absent: boolean; on_fee_receipt: boolean } {
    const campus = this.getActiveOrTargetCampus();
    const src = campus?.auto_sms_rules || (campus && !this.isPrimaryCampus(campus.campus_id) ? undefined : this.state.auto_sms_rules);
    return {
      on_absent: Boolean(src?.on_absent),
      on_fee_receipt: Boolean(src?.on_fee_receipt),
    };
  }

  public setAutoSmsRules(rules: { on_absent?: boolean; on_fee_receipt?: boolean }): void {
    const current = this.getAutoSmsRules();
    const next = {
      on_absent: rules.on_absent ?? current.on_absent,
      on_fee_receipt: rules.on_fee_receipt ?? current.on_fee_receipt,
    };
    const campus = this.getActiveOrTargetCampus();
    if (campus) {
      campus.auto_sms_rules = next;
    }
    if (!campus || this.isPrimaryCampus(campus.campus_id)) {
      this.state.auto_sms_rules = next;
    }
    this.persist();
  }

  public applyServerCbtSubmission(
    localSubmissionId: string,
    serverSub: {
      submission_id?: string;
      auto_graded_score?: number;
      total_score?: number;
      percentage?: number;
      grading_status?: string;
      time_spent_seconds?: number;
      answers?: Array<{ question_id: string; auto_score?: number; max_points?: number; is_correct?: boolean }>;
    }
  ): OnlineExamSubmission | null {
    if (!Array.isArray(this.state.online_exam_submissions)) return null;
    const idx = this.state.online_exam_submissions.findIndex((s) => s.submission_id === localSubmissionId);
    if (idx === -1) return null;
    const prev = this.state.online_exam_submissions[idx];
    const nextScores = { ...(prev.question_scores || {}) };
    if (Array.isArray(serverSub.answers)) {
      for (const ans of serverSub.answers) {
        if (!ans?.question_id) continue;
        const cur = nextScores[ans.question_id] || { score: 0, max_score: Number(ans.max_points) || 0, auto_marked: true };
        nextScores[ans.question_id] = {
          ...cur,
          score: typeof ans.auto_score === 'number' ? ans.auto_score : cur.score,
          max_score: typeof ans.max_points === 'number' ? ans.max_points : cur.max_score,
          teacher_feedback:
            ans.is_correct === true
              ? 'Verified Correct (Server Graded)'
              : ans.is_correct === false
              ? 'Incorrect (Server Graded)'
              : cur.teacher_feedback,
        };
      }
    }
    const autoScore = typeof serverSub.auto_graded_score === 'number' ? serverSub.auto_graded_score : prev.auto_score;
    const totalScore =
      typeof serverSub.total_score === 'number'
        ? serverSub.total_score + (prev.manual_score || 0)
        : prev.total_score;
    const updated: OnlineExamSubmission = {
      ...prev,
      auto_score: autoScore,
      total_score: totalScore,
      percentage: typeof serverSub.percentage === 'number' ? serverSub.percentage : prev.percentage,
      status: serverSub.grading_status === 'auto_graded' ? 'marked' : prev.status,
      time_spent_seconds:
        typeof serverSub.time_spent_seconds === 'number' && serverSub.time_spent_seconds > 0
          ? serverSub.time_spent_seconds
          : prev.time_spent_seconds,
      question_scores: nextScores,
    };
    this.state.online_exam_submissions[idx] = updated;
    this.persist();
    return updated;
  }

  // --- CLINIC / SICKBAY & HEALTH ---
  public getClinicMedications(): ClinicMedicationItem[] {
    if (!Array.isArray(this.state.clinic_medications) || this.state.clinic_medications.length === 0) {
      this.state.clinic_medications = [...DEFAULT_CLINIC_MEDICATIONS];
    }
    return this.scopeCollection(this.state.clinic_medications).sort((a, b) => a.name.localeCompare(b.name));
  }

  public upsertClinicMedication(
    input: Omit<ClinicMedicationItem, 'medication_id' | 'updated_at'> & { medication_id?: string }
  ): ClinicMedicationItem {
    if (!Array.isArray(this.state.clinic_medications)) {
      this.state.clinic_medications = [...DEFAULT_CLINIC_MEDICATIONS];
    }
    const now = new Date().toISOString();
    if (input.medication_id) {
      const idx = this.state.clinic_medications.findIndex((m) => m.medication_id === input.medication_id);
      if (idx !== -1) {
        const updated: ClinicMedicationItem = {
          ...this.state.clinic_medications[idx],
          ...input,
          medication_id: input.medication_id,
          updated_at: now,
        };
        this.state.clinic_medications[idx] = updated;
        this.persist();
        return updated;
      }
    }
    const created: ClinicMedicationItem = {
      medication_id: `med_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim(),
      dosage_form: input.dosage_form,
      unit: input.unit.trim() || 'units',
      stock_quantity: Math.max(0, Number(input.stock_quantity) || 0),
      reorder_level: Math.max(0, Number(input.reorder_level) || 10),
      expiry_date: input.expiry_date,
      notes: input.notes?.trim(),
      campus_id: this.getWriteCampusId(input.campus_id),
      updated_at: now,
    };
    this.state.clinic_medications.unshift(created);
    this.persist();
    return created;
  }

  public deleteClinicMedication(medicationId: string): boolean {
    if (!Array.isArray(this.state.clinic_medications)) return false;
    this.state.clinic_medications = this.state.clinic_medications.filter((m) => m.medication_id !== medicationId);
    this.persist();
    return true;
  }

  public getClinicVisits(): ClinicVisitRecord[] {
    if (!Array.isArray(this.state.clinic_visits)) return [];
    return this.scopeCollection(this.state.clinic_visits).sort((a, b) =>
      String(b.updated_at || b.visit_date).localeCompare(String(a.updated_at || a.visit_date))
    );
  }

  public recordClinicVisit(input: {
    student_id: number;
    visit_date: string;
    check_in_time: string;
    symptoms: string;
    temperature_c?: number;
    blood_pressure?: string;
    diagnosis?: string;
    medication_id?: string;
    quantity_dispensed?: number;
    dosage_instructions?: string;
    disposition: ClinicVisitRecord['disposition'];
    notify_parent?: boolean;
    attended_by: string;
    notes?: string;
  }): ClinicVisitRecord | null {
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(input.student_id));
    if (!stu) return null;
    if (!Array.isArray(this.state.clinic_visits)) this.state.clinic_visits = [];
    if (!Array.isArray(this.state.clinic_medications)) {
      this.state.clinic_medications = [...DEFAULT_CLINIC_MEDICATIONS];
    }

    const cls = stu.class_id ? this.state.classes.find((c) => Number(c.class_id) === Number(stu.class_id)) : undefined;
    const now = new Date().toISOString();
    let medicationName: string | undefined;
    const qtyDispensed = Math.max(0, Number(input.quantity_dispensed) || 0);

    if (input.medication_id) {
      const medIdx = this.state.clinic_medications.findIndex((m) => m.medication_id === input.medication_id);
      if (medIdx !== -1) {
        medicationName = this.state.clinic_medications[medIdx].name;
        if (qtyDispensed > 0) {
          this.state.clinic_medications[medIdx] = {
            ...this.state.clinic_medications[medIdx],
            stock_quantity: Math.max(0, this.state.clinic_medications[medIdx].stock_quantity - qtyDispensed),
            updated_at: now,
          };
        }
      }
    }

    const fullName = `${stu.first_name} ${stu.last_name}`.trim();
    const shouldNotify = Boolean(input.notify_parent);
    const visit: ClinicVisitRecord = {
      visit_id: `clv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      pass_number: `SB-${new Date().getFullYear()}-${String(this.state.clinic_visits.length + 1).padStart(4, '0')}`,
      student_id: Number(stu.student_id),
      student_name: fullName,
      admission_no: stu.admission_no,
      class_name: cls ? `${cls.class_name} (${cls.section})` : stu.class_name || 'Unassigned',
      visit_date: input.visit_date,
      check_in_time: input.check_in_time,
      check_out_time: input.disposition === 'Treated & Returned to Class' ? input.check_in_time : undefined,
      symptoms: input.symptoms.trim(),
      temperature_c: typeof input.temperature_c === 'number' && Number.isFinite(input.temperature_c) ? input.temperature_c : undefined,
      blood_pressure: input.blood_pressure?.trim() || undefined,
      diagnosis: input.diagnosis?.trim() || undefined,
      medication_id: input.medication_id || undefined,
      medication_name: medicationName,
      quantity_dispensed: qtyDispensed > 0 ? qtyDispensed : undefined,
      dosage_instructions: input.dosage_instructions?.trim() || undefined,
      disposition: input.disposition,
      parent_notified: shouldNotify,
      parent_notified_channel: shouldNotify ? 'Parent Inbox & Alert Log' : undefined,
      attended_by: input.attended_by,
      notes: input.notes?.trim() || undefined,
      campus_id: this.getWriteCampusId(stu.campus_id),
      updated_at: now,
    };
    this.state.clinic_visits.unshift(visit);

    if (shouldNotify) {
      if (!Array.isArray(this.state.auto_alert_logs)) this.state.auto_alert_logs = [];
      if (!Array.isArray(this.state.parent_teacher_messages)) this.state.parent_teacher_messages = [];
      const phone = stu.parent_phone || stu.co_guardian_phone || '';
      const recipientName = stu.parent_name || stu.co_guardian_name || 'Parent / Guardian';
      const msg = `Sickbay Notice (${visit.pass_number}): ${fullName} visited the school clinic on ${visit.visit_date} at ${visit.check_in_time} (${visit.symptoms}). Outcome: ${visit.disposition}.`;
      this.state.auto_alert_logs.unshift({
        alert_id: `aalt_cln_${Date.now()}_${stu.student_id}`,
        trigger: 'clinic_visit',
        student_id: Number(stu.student_id),
        student_name: fullName,
        recipient_name: recipientName,
        recipient_phone: phone,
        channel: 'Internal Parent Inbox',
        message: msg,
        status: 'logged_locally',
        created_at: now,
        campus_id: stu.campus_id,
        updated_at: now,
      });
      if (stu.parent_id) {
        this.state.parent_teacher_messages.unshift({
          message_id: `ptm_cln_${Date.now()}_${stu.student_id}`,
          student_id: Number(stu.student_id),
          student_name: fullName,
          parent_user_id: Number(stu.parent_id),
          parent_name: recipientName,
          sender_user_id: 1,
          sender_name: `School Sickbay (${input.attended_by})`,
          sender_role: 'admin',
          subject: `School Clinic Visit Pass — ${visit.pass_number}`,
          body: msg,
          read_by_user_ids: [],
          campus_id: stu.campus_id,
          created_at: now,
        });
      }
    }

    this.persist();
    return visit;
  }

  public updateClinicVisitDisposition(
    visitId: string,
    disposition: ClinicVisitRecord['disposition'],
    checkOutTime?: string
  ): ClinicVisitRecord | null {
    if (!Array.isArray(this.state.clinic_visits)) return null;
    const idx = this.state.clinic_visits.findIndex((v) => v.visit_id === visitId);
    if (idx === -1) return null;
    const now = new Date().toISOString();
    const updated: ClinicVisitRecord = {
      ...this.state.clinic_visits[idx],
      disposition,
      check_out_time: checkOutTime || this.state.clinic_visits[idx].check_out_time || now.slice(11, 16),
      updated_at: now,
    };
    this.state.clinic_visits[idx] = updated;
    this.persist();
    return updated;
  }

  // --- STORE POS & PROCUREMENT ---
  public getPosCatalogItems(): InventoryItem[] {
    const all = this.getInventoryItems();
    return all.filter(
      (item) =>
        item.pos_enabled ||
        item.category === 'Uniforms' ||
        item.category === 'Stationery & Bookshop' ||
        item.category === 'Tuckshop & Canteen'
    );
  }

  public getPosSales(): PosSaleRecord[] {
    if (!Array.isArray(this.state.pos_sales)) return [];
    return this.scopeCollection(this.state.pos_sales).sort((a, b) =>
      String(b.sold_at || '').localeCompare(String(a.sold_at || ''))
    );
  }

  public recordPosSale(input: {
    store_desk: PosSaleRecord['store_desk'];
    student_id?: number | null;
    buyer_name: string;
    cart: Array<{ item_id: string; quantity: number }>;
    payment_method: PosSaleRecord['payment_method'];
    reference_no?: string;
    served_by: string;
  }): { sale: PosSaleRecord | null; error?: string } {
    if (!Array.isArray(this.state.inventory_items)) this.state.inventory_items = [...DEFAULT_INVENTORY_ITEMS];
    if (!Array.isArray(this.state.pos_sales)) this.state.pos_sales = [];
    if (!input.cart.length) return { sale: null, error: 'Cart is empty.' };

    const now = new Date().toISOString();
    const lineItems: PosSaleItem[] = [];
    for (const c of input.cart) {
      const inv = this.state.inventory_items.find((i) => i.item_id === c.item_id);
      const qty = Math.max(1, Math.floor(Number(c.quantity) || 0));
      if (!inv) return { sale: null, error: 'Selected store item no longer exists.' };
      if (inv.quantity < qty) {
        return { sale: null, error: `Insufficient stock for "${inv.name}" (${inv.quantity} remaining).` };
      }
      const unitPrice = Number(inv.selling_price_zmw ?? inv.unit_cost_zmw) || 0;
      const taxCat = inv.tax_category || 'standard_vat';
      const lineTotal = Number((unitPrice * qty).toFixed(2));
      const bd = computeZraTaxBreakdown([{ amount_zmw: lineTotal, tax_category: taxCat }]);
      lineItems.push({
        item_id: inv.item_id,
        name: inv.name,
        category: inv.category,
        quantity: qty,
        unit_price_zmw: unitPrice,
        tax_category: taxCat,
        vat_amount_zmw: bd.vat_amount_zmw,
        line_total_zmw: lineTotal,
      });
    }

    // Deduct stock
    for (const line of lineItems) {
      const idx = this.state.inventory_items.findIndex((i) => i.item_id === line.item_id);
      if (idx !== -1) {
        this.state.inventory_items[idx] = {
          ...this.state.inventory_items[idx],
          quantity: Math.max(0, this.state.inventory_items[idx].quantity - line.quantity),
          updated_at: now,
        };
      }
    }

    const totalBreakdown = computeZraTaxBreakdown(
      lineItems.map((li) => ({ amount_zmw: li.line_total_zmw, tax_category: li.tax_category }))
    );

    const stu = input.student_id
      ? this.state.students.find((s) => Number(s.student_id) === Number(input.student_id))
      : undefined;

    const receiptNo = `POS-${new Date().getFullYear()}-${String(this.state.pos_sales.length + 1).padStart(4, '0')}`;
    let billedFeeId: number | undefined;

    if (input.payment_method === 'Student Fee Ledger' && stu) {
      const createdFee = this.createFeeInvoice({
        student_id: Number(stu.student_id),
        title: `${input.store_desk}: ${lineItems.map((l) => `${l.quantity}x ${l.name}`).join(', ')}`.slice(0, 120),
        total_amount: totalBreakdown.total_zmw,
        due_date: now.split('T')[0],
        term: this.getCurrentTerm(),
      });
      billedFeeId = createdFee.fee_id;
    }

    const sale: PosSaleRecord = {
      sale_id: `pos_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      receipt_no: receiptNo,
      sold_at: now,
      store_desk: input.store_desk,
      student_id: stu ? Number(stu.student_id) : null,
      buyer_name: stu ? `${stu.first_name} ${stu.last_name}`.trim() : input.buyer_name.trim() || 'Walk-in Buyer',
      admission_no: stu?.admission_no,
      items: lineItems,
      subtotal_zmw: totalBreakdown.subtotal_zmw,
      vat_total_zmw: totalBreakdown.vat_amount_zmw,
      total_zmw: totalBreakdown.total_zmw,
      payment_method: input.payment_method,
      reference_no: input.reference_no?.trim() || undefined,
      billed_fee_id: billedFeeId,
      served_by: input.served_by,
      campus_id: this.getWriteCampusId(stu?.campus_id),
      updated_at: now,
    };
    this.state.pos_sales.unshift(sale);
    this.persist();
    return { sale };
  }

  public attachZraReceiptToPosSale(saleId: string, zraInvoiceId: string, zraReceiptNo: string): void {
    if (!Array.isArray(this.state.pos_sales)) return;
    const idx = this.state.pos_sales.findIndex((s) => s.sale_id === saleId);
    if (idx !== -1) {
      this.state.pos_sales[idx] = {
        ...this.state.pos_sales[idx],
        zra_invoice_id: zraInvoiceId,
        zra_receipt_no: zraReceiptNo,
        updated_at: new Date().toISOString(),
      };
      this.persist();
    }
  }

  public getSuppliers(): ProcurementSupplier[] {
    if (!Array.isArray(this.state.procurement_suppliers) || this.state.procurement_suppliers.length === 0) {
      this.state.procurement_suppliers = [...DEFAULT_PROCUREMENT_SUPPLIERS];
    }
    return this.scopeCollection(this.state.procurement_suppliers).sort((a, b) => a.name.localeCompare(b.name));
  }

  public upsertSupplier(
    input: Omit<ProcurementSupplier, 'supplier_id' | 'updated_at'> & { supplier_id?: string }
  ): ProcurementSupplier {
    if (!Array.isArray(this.state.procurement_suppliers)) {
      this.state.procurement_suppliers = [...DEFAULT_PROCUREMENT_SUPPLIERS];
    }
    const now = new Date().toISOString();
    if (input.supplier_id) {
      const idx = this.state.procurement_suppliers.findIndex((s) => s.supplier_id === input.supplier_id);
      if (idx !== -1) {
        const updated: ProcurementSupplier = {
          ...this.state.procurement_suppliers[idx],
          ...input,
          supplier_id: input.supplier_id,
          updated_at: now,
        };
        this.state.procurement_suppliers[idx] = updated;
        this.persist();
        return updated;
      }
    }
    const created: ProcurementSupplier = {
      supplier_id: `sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim(),
      category: input.category.trim() || 'General Supplies',
      tpin: input.tpin?.trim() || undefined,
      contact_person: input.contact_person.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim() || undefined,
      address: input.address?.trim() || undefined,
      payment_terms: input.payment_terms?.trim() || 'Net 14 Days',
      status: input.status || 'active',
      campus_id: this.getWriteCampusId(input.campus_id),
      updated_at: now,
    };
    this.state.procurement_suppliers.unshift(created);
    this.persist();
    return created;
  }

  public deleteSupplier(supplierId: string): boolean {
    if (!Array.isArray(this.state.procurement_suppliers)) return false;
    this.state.procurement_suppliers = this.state.procurement_suppliers.filter((s) => s.supplier_id !== supplierId);
    this.persist();
    return true;
  }

  public getPurchaseOrders(): PurchaseOrderRecord[] {
    if (!Array.isArray(this.state.purchase_orders)) return [];
    return this.scopeCollection(this.state.purchase_orders).sort((a, b) =>
      String(b.updated_at || b.order_date).localeCompare(String(a.updated_at || a.order_date))
    );
  }

  public upsertPurchaseOrder(input: {
    po_id?: string;
    supplier_id: string;
    order_date: string;
    expected_date?: string;
    items: PurchaseOrderItem[];
    status: PurchaseOrderRecord['status'];
    requested_by: string;
    approved_by?: string;
    notes?: string;
  }): PurchaseOrderRecord | null {
    if (!Array.isArray(this.state.purchase_orders)) this.state.purchase_orders = [];
    const supplier = this.getSuppliers().find((s) => s.supplier_id === input.supplier_id);
    if (!supplier) return null;
    const now = new Date().toISOString();
    const total = Number(
      input.items.reduce((sum, it) => sum + (Number(it.line_total_zmw) || Number(it.quantity_ordered) * Number(it.unit_cost_zmw)), 0).toFixed(2)
    );
    if (input.po_id) {
      const idx = this.state.purchase_orders.findIndex((p) => p.po_id === input.po_id);
      if (idx !== -1) {
        const updated: PurchaseOrderRecord = {
          ...this.state.purchase_orders[idx],
          supplier_id: supplier.supplier_id,
          supplier_name: supplier.name,
          order_date: input.order_date,
          expected_date: input.expected_date,
          items: input.items,
          total_amount_zmw: total,
          status: input.status,
          approved_by: input.approved_by ?? this.state.purchase_orders[idx].approved_by,
          notes: input.notes?.trim(),
          updated_at: now,
        };
        this.state.purchase_orders[idx] = updated;
        this.persist();
        return updated;
      }
    }
    const created: PurchaseOrderRecord = {
      po_id: `po_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      po_number: `PO-${new Date().getFullYear()}-${String(this.state.purchase_orders.length + 1).padStart(4, '0')}`,
      supplier_id: supplier.supplier_id,
      supplier_name: supplier.name,
      order_date: input.order_date,
      expected_date: input.expected_date,
      items: input.items,
      total_amount_zmw: total,
      status: input.status || 'Submitted',
      requested_by: input.requested_by,
      approved_by: input.approved_by,
      notes: input.notes?.trim(),
      campus_id: this.getWriteCampusId(supplier.campus_id),
      updated_at: now,
    };
    this.state.purchase_orders.unshift(created);
    this.persist();
    return created;
  }

  public receivePurchaseOrder(
    poId: string,
    options: { approvedBy: string; recordAsExpense?: boolean; paymentMethod?: SchoolExpenseRecord['payment_method'] }
  ): PurchaseOrderRecord | null {
    if (!Array.isArray(this.state.purchase_orders)) return null;
    const idx = this.state.purchase_orders.findIndex((p) => p.po_id === poId);
    if (idx === -1) return null;
    const po = this.state.purchase_orders[idx];
    if (po.status === 'Received') return po;
    const now = new Date().toISOString();
    if (!Array.isArray(this.state.inventory_items)) this.state.inventory_items = [...DEFAULT_INVENTORY_ITEMS];

    for (const item of po.items) {
      const qty = Math.max(0, Number(item.quantity_ordered) || 0);
      if (qty <= 0) continue;
      const invIdx = item.inventory_item_id
        ? this.state.inventory_items.findIndex((i) => i.item_id === item.inventory_item_id)
        : this.state.inventory_items.findIndex((i) => i.name.toLowerCase() === item.item_name.trim().toLowerCase());
      if (invIdx !== -1) {
        this.state.inventory_items[invIdx] = {
          ...this.state.inventory_items[invIdx],
          quantity: this.state.inventory_items[invIdx].quantity + qty,
          unit_cost_zmw: Number(item.unit_cost_zmw) || this.state.inventory_items[invIdx].unit_cost_zmw,
          updated_at: now,
        };
      } else {
        this.state.inventory_items.unshift({
          item_id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          asset_code: `PO-${Math.floor(1000 + Math.random() * 9000)}`,
          name: item.item_name.trim(),
          category: item.category,
          location: 'Main Store',
          quantity: qty,
          min_threshold: 10,
          unit_cost_zmw: Number(item.unit_cost_zmw) || 0,
          selling_price_zmw: Number(((Number(item.unit_cost_zmw) || 0) * 1.25).toFixed(2)),
          pos_enabled:
            item.category === 'Uniforms' ||
            item.category === 'Stationery & Bookshop' ||
            item.category === 'Tuckshop & Canteen',
          tax_category: item.category === 'Textbooks' || item.category === 'Stationery & Bookshop' ? 'exempt' : 'standard_vat',
          condition: 'Good',
          custodian_name: po.supplier_name,
          campus_id: this.getWriteCampusId(po.campus_id),
          updated_at: now,
        });
      }
    }

    if (options.recordAsExpense && po.total_amount_zmw > 0 && !po.expense_recorded) {
      this.addSchoolExpense({
        title: `PO ${po.po_number} · ${po.supplier_name}`,
        category: 'Stationery & Exam Printing',
        amount: po.total_amount_zmw,
        expense_date: now.split('T')[0],
        payment_method: options.paymentMethod || 'Bank Transfer / EFT',
        reference_no: po.po_number,
        vendor_name: po.supplier_name,
        recorded_by: options.approvedBy,
        notes: `Auto-logged on Goods Received for ${po.items.length} line item(s).`,
        campus_id: po.campus_id,
      });
    }

    const updated: PurchaseOrderRecord = {
      ...po,
      status: 'Received',
      received_date: now.split('T')[0],
      approved_by: options.approvedBy,
      expense_recorded: Boolean(options.recordAsExpense || po.expense_recorded),
      updated_at: now,
    };
    this.state.purchase_orders[idx] = updated;
    this.persist();
    return updated;
  }

  // --- GATE VISITOR, GUARDIAN PICKUP, RFID TAP & BUS GPS ---
  public getVisitorLogs(): VisitorLogRecord[] {
    if (!Array.isArray(this.state.visitor_logs)) return [];
    return this.scopeCollection(this.state.visitor_logs).sort((a, b) =>
      String(b.time_in || '').localeCompare(String(a.time_in || ''))
    );
  }

  public checkInVisitor(input: Omit<VisitorLogRecord, 'visitor_id' | 'badge_no' | 'time_in' | 'status' | 'updated_at'>): VisitorLogRecord {
    if (!Array.isArray(this.state.visitor_logs)) this.state.visitor_logs = [];
    const now = new Date().toISOString();
    const stu = input.student_id
      ? this.state.students.find((s) => Number(s.student_id) === Number(input.student_id))
      : undefined;
    const record: VisitorLogRecord = {
      visitor_id: `vis_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      badge_no: `VIS-${String(this.state.visitor_logs.length + 1).padStart(4, '0')}`,
      full_name: input.full_name.trim(),
      nrc_or_id_no: input.nrc_or_id_no.trim(),
      phone: input.phone.trim(),
      purpose: input.purpose,
      host_person: input.host_person?.trim() || undefined,
      student_id: stu ? Number(stu.student_id) : undefined,
      student_name: stu ? `${stu.first_name} ${stu.last_name}`.trim() : input.student_name,
      vehicle_reg: input.vehicle_reg?.trim().toUpperCase() || undefined,
      time_in: now,
      status: 'checked_in',
      logged_by: input.logged_by,
      notes: input.notes?.trim() || undefined,
      campus_id: this.getWriteCampusId(input.campus_id),
      updated_at: now,
    };
    this.state.visitor_logs.unshift(record);
    this.persist();
    return record;
  }

  public checkOutVisitor(visitorId: string): VisitorLogRecord | null {
    if (!Array.isArray(this.state.visitor_logs)) return null;
    const idx = this.state.visitor_logs.findIndex((v) => v.visitor_id === visitorId);
    if (idx === -1) return null;
    const now = new Date().toISOString();
    const updated: VisitorLogRecord = {
      ...this.state.visitor_logs[idx],
      status: 'checked_out',
      time_out: now,
      updated_at: now,
    };
    this.state.visitor_logs[idx] = updated;
    this.persist();
    return updated;
  }

  public getGuardianPickupLogs(): GuardianPickupLog[] {
    if (!Array.isArray(this.state.guardian_pickup_logs)) return [];
    return this.scopeCollection(this.state.guardian_pickup_logs).sort((a, b) =>
      String(b.picked_up_at || '').localeCompare(String(a.picked_up_at || ''))
    );
  }

  public recordGuardianPickup(input: {
    student_id: number;
    pickup_person_name: string;
    pickup_person_phone: string;
    relationship: GuardianPickupLog['relationship'];
    verification_method: GuardianPickupLog['verification_method'];
    verified_by: string;
    notes?: string;
  }): GuardianPickupLog | null {
    const stu = this.state.students.find((s) => Number(s.student_id) === Number(input.student_id));
    if (!stu) return null;
    if (!Array.isArray(this.state.guardian_pickup_logs)) this.state.guardian_pickup_logs = [];
    const cls = stu.class_id ? this.state.classes.find((c) => Number(c.class_id) === Number(stu.class_id)) : undefined;
    const cleanPhone = input.pickup_person_phone.replace(/\D/g, '').slice(-9);
    const matchesPrimary = Boolean(cleanPhone && stu.parent_phone?.replace(/\D/g, '').endsWith(cleanPhone));
    const matchesCo = Boolean(cleanPhone && stu.co_guardian_phone?.replace(/\D/g, '').endsWith(cleanPhone));
    const now = new Date().toISOString();

    const log: GuardianPickupLog = {
      pickup_id: `pkp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      student_id: Number(stu.student_id),
      student_name: `${stu.first_name} ${stu.last_name}`.trim(),
      admission_no: stu.admission_no,
      class_name: cls ? `${cls.class_name} (${cls.section})` : stu.class_name || 'Unassigned',
      pickup_person_name: input.pickup_person_name.trim(),
      pickup_person_phone: input.pickup_person_phone.trim(),
      relationship: input.relationship,
      verification_method: input.verification_method,
      authorized_match: matchesPrimary || matchesCo || input.verification_method === 'Admin Override',
      picked_up_at: now,
      verified_by: input.verified_by,
      notes: input.notes?.trim() || undefined,
      campus_id: stu.campus_id,
      updated_at: now,
    };
    this.state.guardian_pickup_logs.unshift(log);
    this.persist();
    return log;
  }

  public recordRfidTapAttendance(input: {
    identifier: string;
    source: HardwareAttendanceEvent['source'];
    device_id?: string;
    status?: AttendanceStatus;
    date?: string;
  }): { matched: boolean; student?: Student; event: HardwareAttendanceEvent } {
    if (!Array.isArray(this.state.hardware_attendance_events)) {
      this.state.hardware_attendance_events = [];
    }
    const stu = matchStudentByIdentifier(this.state.students, input.identifier);
    const now = new Date().toISOString();
    const targetDate = input.date || now.split('T')[0];
    const hourNow = new Date().getHours();
    const derivedStatus: AttendanceStatus = input.status || (hourNow >= 8 ? 'late' : 'present');

    if (stu) {
      this.recordAttendanceBatch(
        [{ student_id: Number(stu.student_id), status: derivedStatus, remarks: `${input.source} (${input.device_id || 'GATE-01'})` }],
        targetDate
      );
    }

    const event: HardwareAttendanceEvent = {
      event_id: `hwe_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      source: input.source,
      device_id: input.device_id?.trim() || 'USB-GATE-01',
      identifier: input.identifier.trim(),
      student_id: stu ? Number(stu.student_id) : undefined,
      student_name: stu ? `${stu.first_name} ${stu.last_name}`.trim() : undefined,
      admission_no: stu?.admission_no,
      status_recorded: derivedStatus,
      matched: Boolean(stu),
      timestamp: now,
      campus_id: this.getWriteCampusId(stu?.campus_id),
      updated_at: now,
    };
    this.state.hardware_attendance_events.unshift(event);
    this.state.hardware_attendance_events = this.state.hardware_attendance_events.slice(0, 300);
    this.persist();
    return { matched: Boolean(stu), student: stu || undefined, event };
  }

  public getHardwareAttendanceEvents(): HardwareAttendanceEvent[] {
    if (!Array.isArray(this.state.hardware_attendance_events)) return [];
    return this.scopeCollection(this.state.hardware_attendance_events);
  }

  public getTransportGpsPings(): TransportGpsPing[] {
    if (!Array.isArray(this.state.transport_gps_pings)) return [];
    return this.scopeCollection(this.state.transport_gps_pings).sort((a, b) =>
      String(b.recorded_at || '').localeCompare(String(a.recorded_at || ''))
    );
  }

  public recordTransportGpsPing(input: {
    vehicle_id: string;
    latitude: number;
    longitude: number;
    speed_kmh: number;
    status: TransportGpsPing['status'];
    driver_note?: string;
  }): TransportGpsPing | null {
    const veh = this.state.vehicles.find((v) => v.vehicle_id === input.vehicle_id);
    if (!veh) return null;
    if (!Array.isArray(this.state.transport_gps_pings)) this.state.transport_gps_pings = [];
    const route = this.state.routes.find((r) => r.route_id === veh.assigned_route_id);
    const now = new Date().toISOString();
    const ping: TransportGpsPing = {
      ping_id: `gps_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      vehicle_id: veh.vehicle_id,
      registration_number: veh.plate_number,
      route_name: route?.route_name,
      latitude: Number(input.latitude),
      longitude: Number(input.longitude),
      speed_kmh: Math.max(0, Number(input.speed_kmh) || 0),
      status: input.status,
      driver_note: input.driver_note?.trim() || undefined,
      recorded_at: now,
      campus_id: veh.campus_id,
      updated_at: now,
    };
    this.state.transport_gps_pings.unshift(ping);
    this.state.transport_gps_pings = this.state.transport_gps_pings.slice(0, 200);
    this.persist();
    return ping;
  }

  // --- ZRA SMART INVOICE, WHATSAPP, AUTO ALERTS & USSD ---
  public getZraFiscalInvoices(): ZraFiscalInvoiceRecord[] {
    if (!Array.isArray(this.state.zra_fiscal_invoices)) return [];
    return this.scopeCollection(this.state.zra_fiscal_invoices).sort((a, b) =>
      String(b.issued_at || '').localeCompare(String(a.issued_at || ''))
    );
  }

  public recordZraFiscalInvoice(record: ZraFiscalInvoiceRecord): ZraFiscalInvoiceRecord {
    if (!Array.isArray(this.state.zra_fiscal_invoices)) this.state.zra_fiscal_invoices = [];
    const idx = this.state.zra_fiscal_invoices.findIndex((z) => z.fiscal_id === record.fiscal_id);
    if (idx !== -1) {
      this.state.zra_fiscal_invoices[idx] = record;
    } else {
      this.state.zra_fiscal_invoices.unshift(record);
    }
    if (record.source_type === 'pos_sale' && record.source_id) {
      this.attachZraReceiptToPosSale(record.source_id, record.fiscal_id, record.zra_receipt_no);
    }
    this.persist();
    return record;
  }

  public getWhatsAppCampaigns(): WhatsAppCampaignRecord[] {
    if (!Array.isArray(this.state.whatsapp_campaigns)) return [];
    return this.scopeCollection(this.state.whatsapp_campaigns).sort((a, b) =>
      String(b.sent_at || '').localeCompare(String(a.sent_at || ''))
    );
  }

  public addWhatsAppCampaign(record: WhatsAppCampaignRecord): WhatsAppCampaignRecord {
    if (!Array.isArray(this.state.whatsapp_campaigns)) this.state.whatsapp_campaigns = [];
    const stamped: WhatsAppCampaignRecord = {
      ...record,
      campus_id: this.getWriteCampusId(record.campus_id),
    };
    this.state.whatsapp_campaigns.unshift(stamped);
    this.persist();
    return stamped;
  }

  public getAutoAlertLogs(): AutoAlertLogRecord[] {
    if (!Array.isArray(this.state.auto_alert_logs)) return [];
    return this.scopeCollection(this.state.auto_alert_logs);
  }

  public getUssdSessionLogs(): UssdSessionLogRecord[] {
    if (!Array.isArray(this.state.ussd_session_logs)) return [];
    return this.scopeCollection(this.state.ussd_session_logs);
  }

  public recordUssdSessionLog(log: UssdSessionLogRecord): void {
    if (!Array.isArray(this.state.ussd_session_logs)) this.state.ussd_session_logs = [];
    this.state.ussd_session_logs.unshift({
      ...log,
      campus_id: this.getWriteCampusId(log.campus_id),
    });
    this.state.ussd_session_logs = this.state.ussd_session_logs.slice(0, 100);
    this.persist();
  }

  // -------------------------------------------------------------------------
  // 6. MULTI-TENANT SAAS BACKFILL & SCHOOL ONBOARDING
  // -------------------------------------------------------------------------

  private backfillUnassignedRecordsToPrimaryCampus(primaryCampusId: string): void {
    const cid = String(primaryCampusId || '').trim();
    if (!cid) return;

    const stampArray = <T extends { campus_id?: string | null }>(arr: T[] | undefined, preserveAllMarker = false) => {
      if (!Array.isArray(arr)) return;
      for (let i = 0; i < arr.length; i += 1) {
        const rec = arr[i];
        if (!rec || typeof rec !== 'object') continue;
        const existing = String(rec.campus_id || '').trim();
        if (!existing || (!preserveAllMarker && existing.toUpperCase() === 'ALL')) {
          arr[i] = { ...rec, campus_id: cid };
        }
      }
    };

    // Pin unassigned non-superadmin users to primary school
    if (Array.isArray(this.state.users)) {
      this.state.users = this.state.users.map((u) => {
        if (!u || hasCrossCampusAuthority(u)) return u;
        if (!u.campus_id || u.campus_id.toUpperCase() === 'ALL') {
          return { ...u, campus_id: cid };
        }
        return u;
      });
    }

    stampArray(this.state.classes);
    stampArray(this.state.batches);
    stampArray(this.state.teachers);
    stampArray(this.state.students);
    stampArray(this.state.academic_years);
    stampArray(this.state.subject_assignments);
    stampArray(this.state.attendance);
    stampArray(this.state.marks);
    stampArray(this.state.fees);
    stampArray(this.state.timetable);
    stampArray(this.state.exams);
    stampArray(this.state.exam_marks);
    stampArray(this.state.subjects);
    stampArray(this.state.student_electives);
    stampArray(this.state.subject_scores);
    stampArray(this.state.vehicles);
    stampArray(this.state.routes);
    stampArray(this.state.transport_assignments);
    stampArray(this.state.academic_pathways);
    stampArray(this.state.subject_combinations);
    stampArray(this.state.school_sections);
    stampArray(this.state.graduation_records);
    stampArray(this.state.meal_cards);
    stampArray(this.state.meal_logs);
    stampArray(this.state.weekly_meal_marking);
    stampArray(this.state.hostel_blocks);
    stampArray(this.state.hostel_rooms);
    stampArray(this.state.hostel_allocations);
    stampArray(this.state.exeat_permits);
    // Preserve national calendar holidays while pinning school-specific events
    if (Array.isArray(this.state.calendar_events)) {
      this.state.calendar_events = this.state.calendar_events.map((ev) => {
        if (ev.is_national || String(ev.campus_id || '').toUpperCase() === 'ALL') {
          return { ...ev, campus_id: 'ALL' };
        }
        return !ev.campus_id ? { ...ev, campus_id: cid } : ev;
      });
    }
    stampArray(this.state.notices, true);
    stampArray(this.state.learning_materials);
    stampArray(this.state.homework_submissions);
    stampArray(this.state.online_exams);
    stampArray(this.state.online_exam_submissions);
    stampArray(this.state.syllabus_topics);
    stampArray(this.state.student_topic_progress);
    stampArray(this.state.grade_resource_attachments, true);
    stampArray(this.state.live_lessons);
    stampArray(this.state.live_lesson_attendance);
    stampArray(this.state.live_lesson_join_requests);
    stampArray(this.state.password_reset_requests);
    stampArray(this.state.login_audit_logs);
    stampArray(this.state.result_download_logs);
    stampArray(this.state.jolly_phonics_plans);
    stampArray(this.state.student_admissions);
    stampArray(this.state.fee_structures);
    stampArray(this.state.fee_transactions);
    stampArray(this.state.fee_reminders);
    stampArray(this.state.staff_payroll_profiles);
    stampArray(this.state.payslips);
    stampArray(this.state.quickbooks_sync_logs);
    stampArray(this.state.sms_campaigns);
    stampArray(this.state.email_alerts);
    stampArray(this.state.internal_messages);
    stampArray(this.state.parent_teacher_messages);
    stampArray(this.state.school_news, true);
    stampArray(this.state.discussion_groups, true);
    stampArray(this.state.discussion_posts, true);
    stampArray(this.state.polls, true);
    stampArray(this.state.event_reminders, true);
    stampArray(this.state.shared_documents, true);
    stampArray(this.state.school_tasks);
    stampArray(this.state.hr_departments);
    stampArray(this.state.hr_employees);
    stampArray(this.state.hr_attendance);
    stampArray(this.state.hr_leave_requests);
    stampArray(this.state.fee_refunds);
    stampArray(this.state.discipline_records);
    stampArray(this.state.library_books);
    stampArray(this.state.library_loans);
    stampArray(this.state.placement_records);
    stampArray(this.state.inventory_items);
    stampArray(this.state.gallery_albums, true);
    stampArray(this.state.school_expenses);
    stampArray(this.state.mobile_money_verifications);
    stampArray(this.state.term_rollover_logs);
    stampArray(this.state.fee_adjustments);
    stampArray(this.state.fee_installment_plans);
    stampArray(this.state.bank_reconciliation_lines);
    stampArray(this.state.ptm_slots);
    stampArray(this.state.lesson_recordings);
    stampArray(this.state.clinic_medications);
    stampArray(this.state.clinic_visits);
    stampArray(this.state.pos_sales);
    stampArray(this.state.procurement_suppliers);
    stampArray(this.state.purchase_orders);
    stampArray(this.state.visitor_logs);
    stampArray(this.state.guardian_pickup_logs);
    stampArray(this.state.hardware_attendance_events);
    stampArray(this.state.transport_gps_pings);
    stampArray(this.state.zra_fiscal_invoices);
    stampArray(this.state.whatsapp_campaigns);
    stampArray(this.state.auto_alert_logs);
    stampArray(this.state.ussd_session_logs);

    // Snapshot legacy root-level configuration onto primary campus before onboarding additional tenants
    const primary = (this.state.campuses || []).find((c) => c.campus_id === cid);
    if (primary) {
      const sys = this.state.system_info;
      if (sys) {
        if (!primary.academic_year) primary.academic_year = sys.academic_year;
        if (!primary.current_term) primary.current_term = sys.current_term;
        if (!primary.next_term_begins) primary.next_term_begins = sys.next_term_begins;
        if (!primary.motto && sys.motto) primary.motto = sys.motto;
        if (!primary.logo_url && sys.logo_url) primary.logo_url = sys.logo_url;
        if (!primary.center_no && sys.center_no) primary.center_no = sys.center_no;
        if (!primary.website && sys.website) primary.website = sys.website;
        if (!primary.principal_title && sys.principal_title) primary.principal_title = sys.principal_title;
        if (!primary.exam_officer_name && sys.exam_officer_name) primary.exam_officer_name = sys.exam_officer_name;
        if (!primary.currency_symbol && sys.currency_symbol) primary.currency_symbol = sys.currency_symbol;
        if (!primary.currency_code && sys.currency_code) primary.currency_code = sys.currency_code;
        if (primary.report_font_scale === undefined && sys.report_font_scale !== undefined) {
          primary.report_font_scale = sys.report_font_scale;
        }
        if (!primary.report_layout_config && sys.report_layout_config) {
          primary.report_layout_config = sys.report_layout_config;
        }
        if (!primary.class_report_layouts && sys.class_report_layouts) {
          primary.class_report_layouts = sys.class_report_layouts;
        }
        if (!primary.marks_calculation_criteria && sys.marks_calculation_criteria) {
          primary.marks_calculation_criteria = sys.marks_calculation_criteria;
        }
        if (!primary.class_marks_calculation_criteria && sys.class_marks_calculation_criteria) {
          primary.class_marks_calculation_criteria = sys.class_marks_calculation_criteria;
        }
        if (!primary.grading_policies && sys.grading_policies) {
          primary.grading_policies = sys.grading_policies;
        }
      }
      if (!primary.grading_scales && Array.isArray(this.state.grading_scales)) {
        primary.grading_scales = [...this.state.grading_scales];
      }
      if (!primary.assessment_columns && Array.isArray(this.state.assessment_columns)) {
        primary.assessment_columns = [...this.state.assessment_columns];
      }
      if (!primary.result_lock && this.state.result_lock) {
        primary.result_lock = { ...this.state.result_lock };
      }
      if (!primary.finance_settings && this.state.finance_settings) {
        primary.finance_settings = { ...this.state.finance_settings };
      }
      if (!primary.shared_whiteboard && this.state.shared_whiteboard) {
        primary.shared_whiteboard = { ...this.state.shared_whiteboard };
      }
      if (!primary.auto_sms_rules && this.state.auto_sms_rules) {
        primary.auto_sms_rules = { ...this.state.auto_sms_rules };
      }
    }
  }

  public onboardSchoolTenant(input: {
    campus_id?: string;
    name: string;
    code: string;
    campus_type: SchoolCampus['campus_type'];
    curriculum_system: CurriculumSystem;
    principal_name: string;
    phone: string;
    email: string;
    address: string;
    motto?: string;
    academic_year?: string;
    current_term?: string;
    currency_symbol?: string;
    currency_code?: string;
    subscription_plan?: string;
    has_boarding_service?: boolean;
    has_meal_card_service?: boolean;
    has_transport_service?: boolean;
    admin_username: string;
    admin_password?: string;
    admin_full_name?: string;
    admin_email?: string;
  }): { campus: SchoolCampus; adminUser: User; academicYear: AcademicYear } {
    if (this.activeUserScope && !hasCrossCampusAuthority(this.activeUserScope)) {
      throw new Error('Only Platform Superadmin can onboard a new school tenant.');
    }
    const cleanName = input.name.trim();
    const cleanCode = input.code.trim().toUpperCase();
    const cleanAdminUsername = input.admin_username.trim().toLowerCase();
    if (!cleanName || !cleanCode || !cleanAdminUsername) {
      throw new Error('School name, school code, and admin username are required.');
    }

    if ((this.state.campuses || []).length >= 1 && this.state.campuses[0]?.campus_id) {
      this.backfillUnassignedRecordsToPrimaryCampus(this.state.campuses[0].campus_id);
    }

    const slug = cleanCode.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'school';
    const baseCampusId = input.campus_id?.trim() || `campus_${slug}_${Date.now().toString(36)}`;
    if ((this.state.campuses || []).some((c) => c.campus_id === baseCampusId || c.code.toUpperCase() === cleanCode)) {
      throw new Error(`A school with code "${cleanCode}" or ID "${baseCampusId}" already exists.`);
    }
    if ((this.state.users || []).some((u) => u.username.toLowerCase() === cleanAdminUsername)) {
      throw new Error(`Username "${cleanAdminUsername}" is already taken.`);
    }

    const yr = (input.academic_year || new Date().getFullYear().toString()).trim();
    const term = (input.current_term || 'Term 1').trim();
    const nowIso = new Date().toISOString();
    const nextUserId = Math.max(0, ...this.state.users.map((u) => Number(u.id) || 0)) + 1;

    const adminUser: User = {
      id: nextUserId,
      username: cleanAdminUsername,
      password_hash: input.admin_password?.trim() || 'password123',
      role: 'admin',
      email: input.admin_email?.trim() || input.email.trim() || `${cleanAdminUsername}@school.edu`,
      campus_id: baseCampusId,
      privileges: {
        ...ADMIN_DEFAULT_PRIVILEGES,
        can_manage_all_schools: false,
        can_assign_privileges: true,
        full_name: input.admin_full_name?.trim() || input.principal_name.trim() || `${cleanName} Admin`,
        password_changed: false,
        first_login_acknowledged: false,
      },
      created_at: nowIso.split('T')[0],
      updated_at: nowIso.split('T')[0],
    };

    const newCampus: SchoolCampus = {
      campus_id: baseCampusId,
      name: cleanName,
      code: cleanCode,
      campus_type: input.campus_type || 'Secondary',
      curriculum_system: input.curriculum_system || 'National_9_Point',
      principal_name: input.principal_name.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      address: input.address.trim(),
      motto: input.motto?.trim() || 'Excellence & Integrity',
      total_capacity: 600,
      status: 'active',
      description: `Isolated SaaS Tenant (${input.campus_type || 'Secondary'})`,
      academic_year: yr,
      current_term: term,
      currency_symbol: input.currency_symbol?.trim() || 'K',
      currency_code: input.currency_code?.trim() || 'ZMW',
      subscription_plan: input.subscription_plan || 'pro',
      owner_user_id: adminUser.id,
      has_boarding_service: input.has_boarding_service ?? false,
      has_meal_card_service: input.has_meal_card_service ?? false,
      has_transport_service: input.has_transport_service ?? false,
      grading_scales: [...DEFAULT_GRADING_SCALE],
      assessment_columns: [...DEFAULT_ASSESSMENT_COLUMNS],
      result_lock: {
        ...DEFAULT_RESULT_LOCK,
        locked_for_teachers: false,
        student_locks: {},
        term_student_locks: {},
      },
      finance_settings: {
        ...DEFAULT_FINANCE_GATEWAY_SETTINGS,
        quickbooks_company_name: `${cleanName} Accounts`,
        zra_enabled: false,
        zra_tpin: '',
      },
      auto_sms_rules: { on_absent: true, on_fee_receipt: true },
    };

    const academicYear: AcademicYear = {
      year_id: `ay_${yr}_${baseCampusId}`,
      year_name: yr,
      start_date: `${yr}-01-12`,
      end_date: `${yr}-12-04`,
      current_term: term,
      is_active: true,
      status: 'active',
      campus_id: baseCampusId,
      description: `${cleanName} initial academic session`,
      created_at: nowIso,
    };

    // Seed isolated starter HR departments for the new school
    if (!Array.isArray(this.state.hr_departments)) this.state.hr_departments = [];
    DEFAULT_HR_DEPARTMENTS.forEach((dept) => {
      this.state.hr_departments!.push({
        ...dept,
        department_id: `${dept.department_id}_${baseCampusId}`,
        campus_id: baseCampusId,
        created_at: nowIso,
      });
    });

    this.state.campuses.push(newCampus);
    this.state.users.push(adminUser);
    if (!Array.isArray(this.state.academic_years)) this.state.academic_years = [];
    this.state.academic_years.unshift(academicYear);

    this.persist();
    return { campus: newCampus, adminUser, academicYear };
  }
}

export const dbStore = new DatabaseStore();
