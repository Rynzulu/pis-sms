import React, { useState, useEffect } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';
import {
  Users,
  GraduationCap,
  School,
  Banknote,
  CalendarCheck,
  Plus,
  Trash2,
  Printer,
  CreditCard,
  Download,
  Bus,
  Building2,
  BookOpen,
  Award,
  Edit2,
  Upload,
  Shield,
  CheckCircle2,
  Search,
  Layers,
  Database,
  Server,
  RefreshCw,
  Crown,
  Bed,
  UtensilsCrossed,
  Laptop,
  ShieldCheck,
  ShieldAlert,
  Library,
  X,
  Bell,
  Video,
  KeyRound,
  Calendar,
  History,
  UserPlus,
  Archive,
  Sliders,
  BarChart3,
  LayoutDashboard,
  ChevronRight,
  Menu,
  Wallet,
  TrendingUp,
  ClipboardList,
  BookMarked,
  Clock,
  Briefcase,
  MessageSquareText,
  Package,
  Image as ImageIcon,
  RotateCcw,
  HeartPulse,
  ShoppingBag,
  ScanLine,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient, MysqlStatus } from '../../services/apiClient';
import { exportPupilsCsv } from '../../services/pupilsCsv';
import {
  Student,
  Teacher,
  SchoolClass,
  FeeRecord,
  User,
  PasswordResetRequest,
  SectionDivision,
  CommunicationModuleKey,
  HrModuleKey,
  AttendanceStatus,
} from '../../types';
import { SUPERADMIN_DEFAULT_PRIVILEGES, ADMIN_DEFAULT_PRIVILEGES } from '../../data/initialData';
import { useAuth } from '../../context/AuthContext';
import type { SettingsSectionTab } from './SystemSettingsModule';
import type { CurriculumSubTab } from '../academic/CurriculumManagementHubModule';
import type { FinanceSectionKey } from '../finance/FinancialManagementModule';
import { ModuleShell, ModuleAccent, ModuleSubTabItem } from '../common/ModuleShell';

const AddStudentModal = lazyWithRetry(
  () => import('../modals/AddStudentModal').then((m) => ({ default: m.AddStudentModal })),
  { moduleName: 'Enroll Student' }
);
const AddTeacherModal = lazyWithRetry(
  () => import('../modals/AddTeacherModal').then((m) => ({ default: m.AddTeacherModal })),
  { moduleName: 'Register Employee' }
);
const EditStudentModal = lazyWithRetry(
  () => import('../modals/EditStudentModal').then((m) => ({ default: m.EditStudentModal })),
  { moduleName: 'Edit Student' }
);
const EditTeacherModal = lazyWithRetry(
  () => import('../modals/EditTeacherModal').then((m) => ({ default: m.EditTeacherModal })),
  { moduleName: 'Edit Employee' }
);
const EditClassModal = lazyWithRetry(
  () => import('../modals/EditClassModal').then((m) => ({ default: m.EditClassModal })),
  { moduleName: 'Edit Class' }
);
const EditUserModal = lazyWithRetry(
  () => import('../modals/EditUserModal').then((m) => ({ default: m.EditUserModal })),
  { moduleName: 'Edit User Account' }
);
const BulkUploadHubModal = lazyWithRetry(
  () => import('../modals/BulkUploadHubModal').then((m) => ({ default: m.BulkUploadHubModal })),
  { moduleName: 'Bulk Upload Hub' }
);
const PrintableIDCardsModal = lazyWithRetry(
  () => import('../modals/PrintableIDCardsModal').then((m) => ({ default: m.PrintableIDCardsModal })),
  { moduleName: 'Printable ID Cards' }
);
const PrintableReportCardModal = lazyWithRetry(
  () => import('../modals/PrintableReportCardModal').then((m) => ({ default: m.PrintableReportCardModal })),
  { moduleName: 'Printable Report Cards' }
);
const EditUserPrivilegesModal = lazyWithRetry(
  () => import('../modals/EditUserPrivilegesModal').then((m) => ({ default: m.EditUserPrivilegesModal })),
  { moduleName: 'User Privileges' }
);
const RestrictTeacherModal = lazyWithRetry(
  () => import('../modals/RestrictTeacherModal').then((m) => ({ default: m.RestrictTeacherModal })),
  { moduleName: 'Teacher Access Controls' }
);
const DeletedClassRecoveryModal = lazyWithRetry(
  () => import('../modals/DeletedClassRecoveryModal').then((m) => ({ default: m.DeletedClassRecoveryModal })),
  { moduleName: 'Recover Deleted Class' }
);
const ExamManagementModule = lazyWithRetry(
  () => import('../exam/ExamManagementModule').then((m) => ({ default: m.ExamManagementModule })),
  { moduleName: 'Exams & Gradebook' }
);
const OnlineExamManagerModule = lazyWithRetry(
  () => import('../exam/OnlineExamManagerModule').then((m) => ({ default: m.OnlineExamManagerModule })),
  { moduleName: 'Online CBT Exams' }
);
const GradingSystemHubModule = lazyWithRetry(
  () => import('../exam/GradingSystemHubModule').then((m) => ({ default: m.GradingSystemHubModule })),
  { moduleName: 'Grading System' }
);
const InstitutionalAccessControlMatrix = lazyWithRetry(
  () => import('./InstitutionalAccessControlMatrix').then((m) => ({ default: m.InstitutionalAccessControlMatrix })),
  { moduleName: 'Role Access Matrix' }
);
const TransportManagementModule = lazyWithRetry(
  () => import('../transport/TransportManagementModule').then((m) => ({ default: m.TransportManagementModule })),
  { moduleName: 'Transport Management' }
);
const SchoolSectionsModule = lazyWithRetry(
  () => import('../section/SchoolSectionsModule').then((m) => ({ default: m.SchoolSectionsModule })),
  { moduleName: 'School Sections' }
);
const TimetableManagementModule = lazyWithRetry(
  () => import('../timetable/TimetableManagementModule').then((m) => ({ default: m.TimetableManagementModule })),
  { moduleName: 'Class Timetables' }
);
const SystemSettingsModule = lazyWithRetry(
  () => import('./SystemSettingsModule').then((m) => ({ default: m.SystemSettingsModule })),
  { moduleName: 'System Settings' }
);
const AcademicHierarchyModule = lazyWithRetry(
  () => import('../academic/AcademicHierarchyModule').then((m) => ({ default: m.AcademicHierarchyModule })),
  { moduleName: 'Academic Hierarchy' }
);
const CurriculumManagementHubModule = lazyWithRetry(
  () => import('../academic/CurriculumManagementHubModule').then((m) => ({ default: m.CurriculumManagementHubModule })),
  { moduleName: 'Curriculum & Syllabus Hub' }
);
const MultiCampusManagementModule = lazyWithRetry(
  () => import('../campus/MultiCampusManagementModule').then((m) => ({ default: m.MultiCampusManagementModule })),
  { moduleName: 'Multi-Campus Management' }
);
const MealCardsModule = lazyWithRetry(
  () => import('../meals/MealCardsModule').then((m) => ({ default: m.MealCardsModule })),
  { moduleName: 'Meals & Dining Cards' }
);
const HostelManagementModule = lazyWithRetry(
  () => import('../hostel/HostelManagementModule').then((m) => ({ default: m.HostelManagementModule })),
  { moduleName: 'Hostel & Boarding' }
);
const NoticeBoardModule = lazyWithRetry(
  () => import('../notice/NoticeBoardModule').then((m) => ({ default: m.NoticeBoardModule })),
  { moduleName: 'Notice Board & Circulars' }
);
const AuditLogsModule = lazyWithRetry(
  () => import('./AuditLogsModule').then((m) => ({ default: m.AuditLogsModule })),
  { moduleName: 'Audit Logs' }
);
const StudentAdmissionsModule = lazyWithRetry(
  () => import('./StudentAdmissionsModule').then((m) => ({ default: m.StudentAdmissionsModule })),
  { moduleName: 'Student Admissions' }
);
const FormerStudentsModule = lazyWithRetry(
  () => import('./FormerStudentsModule').then((m) => ({ default: m.FormerStudentsModule })),
  { moduleName: 'Alumni & Former Pupils' }
);
const AcademicYearsAndTermsModule = lazyWithRetry(
  () => import('./AcademicYearsAndTermsModule').then((m) => ({ default: m.AcademicYearsAndTermsModule })),
  { moduleName: 'Academic Years & Calendar' }
);
const SubjectManagementModule = lazyWithRetry(
  () => import('./SubjectManagementModule').then((m) => ({ default: m.SubjectManagementModule })),
  { moduleName: 'Subject Management' }
);
const ReportsCentreModule = lazyWithRetry(
  () => import('./ReportsCentreModule').then((m) => ({ default: m.ReportsCentreModule })),
  { moduleName: 'Reports & Analytics Centre' }
);
const FinancialManagementModule = lazyWithRetry(
  () => import('../finance/FinancialManagementModule').then((m) => ({ default: m.FinancialManagementModule })),
  { moduleName: 'Finance, Fees & Payroll' }
);
const CommunicationCollaborationModule = lazyWithRetry(
  () => import('../communication/CommunicationCollaborationModule').then((m) => ({ default: m.CommunicationCollaborationModule })),
  { moduleName: 'Communication Suite' }
);
const HumanResourceManagementModule = lazyWithRetry(
  () => import('../hr/HumanResourceManagementModule').then((m) => ({ default: m.HumanResourceManagementModule })),
  { moduleName: 'Human Resource Management' }
);
const DisciplineManagementModule = lazyWithRetry(
  () => import('../services/DisciplineManagementModule').then((m) => ({ default: m.DisciplineManagementModule })),
  { moduleName: 'Conduct & Discipline' }
);
const LibraryManagementModule = lazyWithRetry(
  () => import('../services/LibraryManagementModule').then((m) => ({ default: m.LibraryManagementModule })),
  { moduleName: 'Library Management' }
);
const OtherServicesHubModule = lazyWithRetry(
  () => import('../services/OtherServicesHubModule').then((m) => ({ default: m.OtherServicesHubModule })),
  { moduleName: 'Campus Services' }
);
const StudentAttendanceSummaryToolbar = lazyWithRetry(
  () => import('../attendance/StudentAttendanceSummaryToolbar').then((m) => ({ default: m.StudentAttendanceSummaryToolbar })),
  { moduleName: 'Attendance Summary & Export' }
);
const LiveVideoLessonsModule = lazyWithRetry(
  () => import('../lessons/LiveVideoLessonsModule').then((m) => ({ default: m.LiveVideoLessonsModule })),
  { moduleName: 'Live Video Lessons' }
);
const ClinicSickbayModule = lazyWithRetry(
  () => import('../clinic/ClinicSickbayModule').then((m) => ({ default: m.ClinicSickbayModule })),
  { moduleName: 'School Clinic & Sickbay' }
);
const SchoolStorePosProcurementModule = lazyWithRetry(
  () => import('../pos/SchoolStorePosProcurementModule').then((m) => ({ default: m.SchoolStorePosProcurementModule })),
  { moduleName: 'Uniform, Bookshop & Tuckshop POS' }
);
const GateVisitorAndRfidModule = lazyWithRetry(
  () => import('../gate/GateVisitorAndRfidModule').then((m) => ({ default: m.GateVisitorAndRfidModule })),
  { moduleName: 'Gate Security, Pickup & RFID Tap' }
);

const FINANCE_SECTION_TABS: FinanceSectionKey[] = [
  'finance',
  'fee_structure',
  'fee_collection',
  'fee_transactions',
  'student_fee_accounts',
  'fee_defaulters',
  'fee_invoices',
  'fee_reminders',
  'payroll',
  'payslips',
  'financial_reports',
  'quickbooks',
  'zra_smart_invoice',
];

const HR_SECTION_TABS: HrModuleKey[] = [
  'hr_registration',
  'hr_profiles',
  'hr_attendance',
  'hr_leave',
  'hr_payroll',
  'hr_payslips',
  'hr_departments',
  'hr_subject_association',
  'hr_former_employees',
];

type AdminSectionTab =
  | 'overview'
  | 'students_hub'
  | 'hr_hub'
  | 'users'
  | 'settings'
  | 'classes_subjects_hub'
  | 'exams_hub'
  | 'curriculum'
  | 'timetable_calendar_hub'
  | 'finance'
  | 'campus_services_hub'
  | 'reports_centre'
  | 'live_lessons'
  | 'communication';

type StudentHubSubTab = 'directory' | 'admissions' | 'former' | 'placement';
type HrHubSubTab = 'directory' | 'hr_suite';
type UserSubTab = 'accounts' | 'authorizations' | 'privileges';
type SettingsHubSubTab = 'identity' | 'campuses' | 'audit_logs';
type ClassesSubjectsSubTab = 'classes' | 'sections' | 'hierarchy' | 'subjects' | 'allocations';
type ExamsHubSubTab = 'grading' | 'setup' | 'grading_system' | 'preview_editor' | 'locks' | 'online_cbt' | 'analytics';
type TimetableCalendarSubTab = 'timetable' | 'academic_years' | 'calendar';
type CampusServicesSubTab =
  | 'attendance'
  | 'discipline'
  | 'library'
  | 'hostel'
  | 'meals'
  | 'transport'
  | 'clinic'
  | 'store_pos'
  | 'gate_security'
  | 'inventory';
type CommHubSubTab = 'notices' | 'gallery' | 'comm_suite';

interface SidebarNavItem {
  id: AdminSectionTab;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  accent: ModuleAccent;
  badge?: string | number;
  moduleCount?: string;
}

export const AdminDashboard: React.FC<{ initialTab?: string; navSeq?: number }> = ({ initialTab, navSeq }) => {
  const { currentUser, currentRole } = useAuth();
  const isSuperadmin =
    currentRole === 'superadmin' ||
    currentUser?.role === 'superadmin' ||
    !!currentUser?.privileges?.can_manage_all_schools;
  const userPrivs = currentUser
    ? currentUser.privileges || dbStore.getUserPrivileges(currentUser.id)
    : isSuperadmin
    ? SUPERADMIN_DEFAULT_PRIVILEGES
    : ADMIN_DEFAULT_PRIVILEGES;
  const isAdminOnly = currentRole === 'superadmin' || currentRole === 'admin';
  const activeCampus = dbStore.getActiveCampus();

  const isAllowedTab = (tab: string): boolean => {
    if (tab === 'overview' || tab === 'reports_centre' || tab === 'campus_services_hub' || tab === 'communication') return true;
    // Administration & People Modules: strictly Admin / Superadmin ONLY
    if (
      tab === 'students_hub' ||
      tab === 'students' ||
      tab === 'admissions' ||
      tab === 'former_students' ||
      tab === 'graduation' ||
      tab === 'placement' ||
      tab === 'people_hub' ||
      tab === 'hr_hub' ||
      tab === 'human_resources' ||
      tab === 'teachers' ||
      (HR_SECTION_TABS as string[]).includes(tab) ||
      tab === 'users' ||
      tab === 'authorizations' ||
      tab === 'privileges' ||
      tab === 'settings' ||
      tab === 'database' ||
      tab === 'grading_policies' ||
      tab === 'campuses' ||
      tab === 'audit_logs'
    ) {
      return isAdminOnly;
    }
    if (tab === 'classes_subjects_hub') {
      return isAllowedTab('classes') || isAllowedTab('sections') || isAllowedTab('structure') || isAllowedTab('subjects');
    }
    if (tab === 'exams_hub') {
      return isAllowedTab('exams') || isAllowedTab('exams_setup') || isAllowedTab('grading_system') || isAllowedTab('online_cbt');
    }
    if (tab === 'timetable_calendar_hub') {
      return isAllowedTab('timetable') || isAllowedTab('academic_years') || isAllowedTab('academic_planning');
    }
    if (tab === 'academic_years' || tab === 'academic_planning') {
      return (
        isAdminOnly ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        !!userPrivs?.can_manage_timetable
      );
    }
    if (tab === 'fees' || tab === 'finance' || (FINANCE_SECTION_TABS as string[]).includes(tab)) {
      return isAdminOnly || !!userPrivs?.can_manage_finance;
    }
    if (tab === 'structure') {
      return (
        isAdminOnly ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        currentRole === 'senior_teacher'
      );
    }
    if (tab === 'graduation') {
      return isAdminOnly || !!userPrivs?.can_graduate_learners;
    }
    if (tab === 'transport') {
      return (
        isAdminOnly ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        !!userPrivs?.can_manage_transport
      );
    }
    if (tab === 'meals') {
      return (
        isAdminOnly ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        !!userPrivs?.can_manage_meal_cards
      );
    }
    if (tab === 'hostel') {
      return (
        isAdminOnly ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        !!userPrivs?.can_manage_hostel
      );
    }
    if (tab === 'clinic' || tab === 'gate_security') {
      return true;
    }
    if (tab === 'store_pos') {
      return (
        isAdminOnly ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        !!userPrivs?.can_manage_finance
      );
    }
    if (tab === 'classes') {
      return (
        currentRole === 'superadmin' ||
        currentRole === 'admin' ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        currentRole === 'senior_teacher' ||
        !!userPrivs?.can_manage_classes
      );
    }
    if (tab === 'subjects' || tab === 'combinations' || tab === 'subject_allocation') {
      return (
        currentRole === 'superadmin' ||
        currentRole === 'admin' ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        currentRole === 'senior_teacher' ||
        !!userPrivs?.can_manage_classes ||
        !!userPrivs?.can_configure_exams
      );
    }
    if (tab === 'sections') {
      return (
        currentRole === 'superadmin' ||
        currentRole === 'admin' ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        currentRole === 'senior_teacher' ||
        !!userPrivs?.can_manage_sections
      );
    }
    if (tab === 'timetable') {
      return (
        currentRole === 'superadmin' ||
        currentRole === 'admin' ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        currentRole === 'senior_teacher' ||
        !!userPrivs?.can_manage_timetable
      );
    }
    if (tab === 'online_cbt' || tab === 'live_lessons' || tab === 'whiteboard') {
      return (
        currentRole === 'superadmin' ||
        currentRole === 'admin' ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        currentRole === 'senior_teacher'
      );
    }
    if (
      tab === 'curriculum' ||
      tab === 'syllabus_focus' ||
      tab === 'phonics' ||
      tab === 'moe_zambia' ||
      tab === 'bible' ||
      tab === 'notices' ||
      tab === 'calendar' ||
      tab === 'materials' ||
      tab === 'assignments'
    ) {
      return true;
    }
    if (
      tab === 'exams_setup' ||
      tab === 'exams' ||
      tab === 'grading_system' ||
      tab === 'exams_preview' ||
      tab === 'exam_results' ||
      tab === 'student_performance' ||
      tab === 'exams_grading' ||
      tab === 'exams_analytics'
    ) {
      return (
        currentRole === 'superadmin' ||
        currentRole === 'admin' ||
        currentRole === 'headteacher' ||
        currentRole === 'deputy_headteacher' ||
        currentRole === 'senior_teacher' ||
        !!userPrivs?.can_configure_exams
      );
    }
    if (
      [
        'attendance',
        'discipline',
        'library',
        'placement',
        'inventory',
        'gallery',
        'people_hub',
        'schedule_hub',
        'finance_transport_hub',
        'boarding_meals_hub',
        'communication_hub',
        'communication',
        'sms_management',
        'email_notifications',
        'internal_messaging',
        'parent_communication',
        'news_management',
        'discussion_groups',
        'polls',
        'comm_calendar',
        'reminders',
        'documents',
        'tasks',
      ].includes(tab)
    ) {
      return true;
    }
    return false;
  };

  const [studentHubSubTab, setStudentHubSubTab] = useState<StudentHubSubTab>('directory');
  const [hrHubSubTab, setHrHubSubTab] = useState<HrHubSubTab>('directory');
  const [hrSuiteInitialTab, setHrSuiteInitialTab] = useState<HrModuleKey>('hr_registration');
  const [userSubTab, setUserSubTab] = useState<UserSubTab>('accounts');
  const [settingsHubSubTab, setSettingsHubSubTab] = useState<SettingsHubSubTab>('identity');
  const [settingsInitialSection, setSettingsInitialSection] = useState<SettingsSectionTab>('identity');
  const [classesSubjectsSubTab, setClassesSubjectsSubTab] = useState<ClassesSubjectsSubTab>('classes');
  const [examsHubSubTab, setExamsHubSubTab] = useState<ExamsHubSubTab>('grading');
  const [curriculumSubTab, setCurriculumSubTab] = useState<CurriculumSubTab>('syllabus');
  const [assignmentsTypeFilter, setAssignmentsTypeFilter] = useState<'all' | 'homework'>('homework');
  const [timetableCalendarSubTab, setTimetableCalendarSubTab] = useState<TimetableCalendarSubTab>('timetable');
  const [financeSectionTab, setFinanceSectionTab] = useState<FinanceSectionKey>('finance');
  const [campusServicesSubTab, setCampusServicesSubTab] = useState<CampusServicesSubTab>('attendance');
  const [commHubSubTab, setCommHubSubTab] = useState<CommHubSubTab>('notices');
  const [commSuiteInitialTab, setCommSuiteInitialTab] = useState<CommunicationModuleKey>('sms_management');
  const [liveInitialView, setLiveInitialView] = useState<'lessons' | 'whiteboard'>('lessons');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const resolveInitialAdminTab = (rawTab?: string): AdminSectionTab => {
    if (!rawTab || rawTab === 'overview') return 'overview';
    if (['students_hub', 'students', 'admissions', 'former_students', 'graduation', 'placement', 'people_hub'].includes(rawTab)) {
      return isAllowedTab('students_hub') ? 'students_hub' : 'overview';
    }
    if (['hr_hub', 'human_resources', 'teachers', ...(HR_SECTION_TABS as string[])].includes(rawTab)) {
      return isAllowedTab('hr_hub') ? 'hr_hub' : 'overview';
    }
    if (['users', 'authorizations', 'privileges'].includes(rawTab)) {
      return isAllowedTab('users') ? 'users' : 'overview';
    }
    if (['settings', 'database', 'grading_policies', 'campuses', 'audit_logs'].includes(rawTab)) {
      return isAllowedTab(rawTab) ? 'settings' : 'overview';
    }
    if (['classes_subjects_hub', 'classes', 'sections', 'structure', 'subjects', 'subject_allocation', 'combinations'].includes(rawTab)) {
      return isAllowedTab('classes_subjects_hub') ? 'classes_subjects_hub' : 'overview';
    }
    if (['exams_hub', 'exams', 'exams_setup', 'grading_system', 'exams_preview', 'exam_results', 'online_cbt', 'student_performance', 'exams_grading', 'exams_analytics'].includes(rawTab)) {
      return isAllowedTab('exams_hub') ? 'exams_hub' : 'overview';
    }
    if (['curriculum', 'moe_zambia', 'syllabus_focus', 'phonics', 'bible', 'assignments', 'materials'].includes(rawTab)) {
      return 'curriculum';
    }
    if (['timetable_calendar_hub', 'timetable', 'academic_years', 'academic_planning', 'calendar', 'schedule_hub'].includes(rawTab)) {
      return isAllowedTab('timetable_calendar_hub') ? 'timetable_calendar_hub' : 'overview';
    }
    if (['fees', 'finance_transport_hub', ...(FINANCE_SECTION_TABS as string[])].includes(rawTab)) {
      return isAllowedTab('finance') ? 'finance' : 'overview';
    }
    if (['campus_services_hub', 'attendance', 'discipline', 'library', 'hostel', 'boarding_meals_hub', 'meals', 'transport', 'clinic', 'store_pos', 'gate_security', 'inventory'].includes(rawTab)) {
      return 'campus_services_hub';
    }
    if (rawTab === 'reports_centre') return 'reports_centre';
    if (rawTab === 'live_lessons' || rawTab === 'whiteboard') {
      return isAllowedTab('live_lessons') ? 'live_lessons' : 'overview';
    }
    if ([
      'communication', 'communication_hub', 'notices', 'gallery',
      'sms_management', 'email_notifications', 'internal_messaging', 'parent_communication',
      'news_management', 'discussion_groups', 'polls', 'comm_calendar', 'reminders', 'documents', 'tasks',
    ].includes(rawTab)) {
      return 'communication';
    }
    return 'overview';
  };

  const [activeTab, setActiveTab] = useState<AdminSectionTab>(() => resolveInitialAdminTab(initialTab));

  const navigateAdminTab = (tabKey: string) => {
    const normalized = tabKey === 'whiteboard' ? 'live_lessons' : tabKey;
    setMobileSidebarOpen(false);
    if (!isAllowedTab(normalized)) {
      setActiveTab('overview');
      return;
    }

    if (normalized === 'overview') {
      setActiveTab('overview');
      return;
    }
    // 1. Students Hub
    if (normalized === 'students_hub' || normalized === 'students' || normalized === 'people_hub') {
      setStudentHubSubTab('directory');
      setActiveTab('students_hub');
      return;
    }
    if (normalized === 'admissions') {
      setStudentHubSubTab('admissions');
      setActiveTab('students_hub');
      return;
    }
    if (normalized === 'former_students' || normalized === 'graduation') {
      setStudentHubSubTab('former');
      setActiveTab('students_hub');
      return;
    }
    if (normalized === 'placement') {
      setStudentHubSubTab('placement');
      setActiveTab('students_hub');
      return;
    }

    // 2. Staff & HR Hub
    if (normalized === 'teachers') {
      setHrHubSubTab('directory');
      setActiveTab('hr_hub');
      return;
    }
    if (normalized === 'hr_hub' || normalized === 'human_resources') {
      setHrHubSubTab('hr_suite');
      setActiveTab('hr_hub');
      return;
    }
    if ((HR_SECTION_TABS as string[]).includes(normalized)) {
      setHrSuiteInitialTab(normalized as HrModuleKey);
      setHrHubSubTab('hr_suite');
      setActiveTab('hr_hub');
      return;
    }

    // 3. Users & Access (RBAC)
    if (normalized === 'users') {
      setUserSubTab('accounts');
      setActiveTab('users');
      return;
    }
    if (normalized === 'authorizations') {
      setUserSubTab('authorizations');
      setActiveTab('users');
      return;
    }
    if (normalized === 'privileges') {
      setUserSubTab('privileges');
      setActiveTab('users');
      return;
    }

    // 4. Campuses, System & Audit
    if (normalized === 'settings') {
      setSettingsInitialSection('identity');
      setSettingsHubSubTab('identity');
      setActiveTab('settings');
      return;
    }
    if (normalized === 'database') {
      setSettingsInitialSection('mysql_backup');
      setSettingsHubSubTab('identity');
      setActiveTab('settings');
      return;
    }
    if (normalized === 'grading_policies') {
      setSettingsInitialSection('grading_policies');
      setSettingsHubSubTab('identity');
      setActiveTab('settings');
      return;
    }
    if (normalized === 'campuses') {
      setSettingsHubSubTab('campuses');
      setActiveTab('settings');
      return;
    }
    if (normalized === 'audit_logs') {
      setSettingsHubSubTab('audit_logs');
      setActiveTab('settings');
      return;
    }

    // 5. Classes, Sections & Subjects
    if (normalized === 'classes_subjects_hub' || normalized === 'classes') {
      setClassesSubjectsSubTab('classes');
      setActiveTab('classes_subjects_hub');
      return;
    }
    if (normalized === 'sections') {
      setClassesSubjectsSubTab('sections');
      setActiveTab('classes_subjects_hub');
      return;
    }
    if (normalized === 'structure') {
      setClassesSubjectsSubTab('hierarchy');
      setActiveTab('classes_subjects_hub');
      return;
    }
    if (normalized === 'subjects') {
      setClassesSubjectsSubTab('subjects');
      setActiveTab('classes_subjects_hub');
      return;
    }
    if (normalized === 'subject_allocation' || normalized === 'combinations') {
      setClassesSubjectsSubTab('allocations');
      setActiveTab('classes_subjects_hub');
      return;
    }

    // 6. Examinations & Gradebook
    if (normalized === 'exams_hub' || normalized === 'exams' || normalized === 'exams_grading') {
      setExamsHubSubTab('grading');
      setActiveTab('exams_hub');
      return;
    }
    if (normalized === 'exams_setup') {
      setExamsHubSubTab('setup');
      setActiveTab('exams_hub');
      return;
    }
    if (normalized === 'grading_system') {
      setExamsHubSubTab('grading_system');
      setActiveTab('exams_hub');
      return;
    }
    if (normalized === 'exams_preview') {
      setExamsHubSubTab('preview_editor');
      setActiveTab('exams_hub');
      return;
    }
    if (normalized === 'exam_results') {
      setExamsHubSubTab('locks');
      setActiveTab('exams_hub');
      return;
    }
    if (normalized === 'online_cbt') {
      setExamsHubSubTab('online_cbt');
      setActiveTab('exams_hub');
      return;
    }
    if (normalized === 'student_performance' || normalized === 'exams_analytics') {
      setExamsHubSubTab('analytics');
      setActiveTab('exams_hub');
      return;
    }

    // 7. Curriculum, Syllabus & Assignments
    if (normalized === 'moe_zambia') {
      setCurriculumSubTab('moe_zambia');
      setActiveTab('curriculum');
      return;
    }
    if (normalized === 'syllabus_focus' || normalized === 'curriculum') {
      setCurriculumSubTab('syllabus');
      setActiveTab('curriculum');
      return;
    }
    if (normalized === 'phonics') {
      setCurriculumSubTab('phonics');
      setActiveTab('curriculum');
      return;
    }
    if (normalized === 'bible') {
      setCurriculumSubTab('bible');
      setActiveTab('curriculum');
      return;
    }
    if (normalized === 'materials') {
      setAssignmentsTypeFilter('all');
      setCurriculumSubTab('assignments');
      setActiveTab('curriculum');
      return;
    }
    if (normalized === 'assignments') {
      setAssignmentsTypeFilter('homework');
      setCurriculumSubTab('assignments');
      setActiveTab('curriculum');
      return;
    }

    // 8. Timetable & Academic Planning
    if (normalized === 'timetable_calendar_hub' || normalized === 'timetable' || normalized === 'schedule_hub') {
      setTimetableCalendarSubTab('timetable');
      setActiveTab('timetable_calendar_hub');
      return;
    }
    if (normalized === 'academic_years') {
      setTimetableCalendarSubTab('academic_years');
      setActiveTab('timetable_calendar_hub');
      return;
    }
    if (normalized === 'academic_planning' || normalized === 'calendar') {
      setTimetableCalendarSubTab('calendar');
      setActiveTab('timetable_calendar_hub');
      return;
    }

    // 9. Finance & Payroll (ZMW)
    if (normalized === 'fees' || normalized === 'finance_transport_hub') {
      setFinanceSectionTab('fee_collection');
      setActiveTab('finance');
      return;
    }
    if ((FINANCE_SECTION_TABS as string[]).includes(normalized)) {
      setFinanceSectionTab(normalized as FinanceSectionKey);
      setActiveTab('finance');
      return;
    }

    // 10. Campus Services & Operations
    if (normalized === 'campus_services_hub' || normalized === 'attendance') {
      setCampusServicesSubTab('attendance');
      setActiveTab('campus_services_hub');
      return;
    }
    if (normalized === 'discipline') {
      setCampusServicesSubTab('discipline');
      setActiveTab('campus_services_hub');
      return;
    }
    if (normalized === 'library') {
      setCampusServicesSubTab('library');
      setActiveTab('campus_services_hub');
      return;
    }
    if (normalized === 'hostel' || normalized === 'boarding_meals_hub') {
      setCampusServicesSubTab('hostel');
      setActiveTab('campus_services_hub');
      return;
    }
    if (normalized === 'meals') {
      setCampusServicesSubTab('meals');
      setActiveTab('campus_services_hub');
      return;
    }
    if (normalized === 'transport') {
      setCampusServicesSubTab('transport');
      setActiveTab('campus_services_hub');
      return;
    }
    if (normalized === 'inventory') {
      setCampusServicesSubTab('inventory');
      setActiveTab('campus_services_hub');
      return;
    }
    if (normalized === 'clinic') {
      setCampusServicesSubTab('clinic');
      setActiveTab('campus_services_hub');
      return;
    }
    if (normalized === 'store_pos') {
      setCampusServicesSubTab('store_pos');
      setActiveTab('campus_services_hub');
      return;
    }
    if (normalized === 'gate_security') {
      setCampusServicesSubTab('gate_security');
      setActiveTab('campus_services_hub');
      return;
    }

    // 11. Reports & Analytics
    if (normalized === 'reports_centre') {
      setActiveTab('reports_centre');
      return;
    }

    // 12. Live Classroom & Whiteboard
    if (normalized === 'live_lessons') {
      setLiveInitialView(tabKey === 'whiteboard' ? 'whiteboard' : 'lessons');
      setActiveTab('live_lessons');
      return;
    }

    // 13. Communication, Notices & Gallery
    if (normalized === 'notices') {
      setCommHubSubTab('notices');
      setActiveTab('communication');
      return;
    }
    if (normalized === 'gallery') {
      setCommHubSubTab('gallery');
      setActiveTab('communication');
      return;
    }
    if (normalized === 'communication_hub' || normalized === 'communication') {
      setCommSuiteInitialTab('sms_management');
      setCommHubSubTab('comm_suite');
      setActiveTab('communication');
      return;
    }
    if (
      [
        'sms_management',
        'email_notifications',
        'internal_messaging',
        'parent_communication',
        'news_management',
        'discussion_groups',
        'polls',
        'comm_calendar',
        'reminders',
        'documents',
        'tasks',
      ].includes(normalized)
    ) {
      setCommSuiteInitialTab((normalized === 'comm_calendar' ? 'calendar' : normalized) as CommunicationModuleKey);
      setCommHubSubTab('comm_suite');
      setActiveTab('communication');
      return;
    }

    setActiveTab('overview');
  };

  useEffect(() => {
    if (initialTab) {
      navigateAdminTab(initialTab);
    }
  }, [initialTab, navSeq, isSuperadmin, currentRole]);

  useEffect(() => {
    if (!isAllowedTab(activeTab)) {
      setActiveTab('overview');
    }
  }, [activeTab, isSuperadmin, currentRole]);

  // Data State
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  // Search & Filters
  const [studentSearch, setStudentSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [teacherDivisionFilter, setTeacherDivisionFilter] = useState<'ALL' | SectionDivision>('ALL');
  const [classDivisionFilter, setClassDivisionFilter] = useState<'ALL' | SectionDivision>('ALL');
  const [materialsClassId, setMaterialsClassId] = useState<number>(0);
  const [materialsSectionDivision, setMaterialsSectionDivision] = useState<'ALL' | SectionDivision>('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<string>('all');
  const [studentViewMode, setStudentViewMode] = useState<'hierarchy' | 'flat'>('flat');
  const [attClassId, setAttClassId] = useState<number>(() => dbStore.getClasses()[0]?.class_id || 1);
  const [attDate, setAttDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [attMonth, setAttMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [attViewMode, setAttViewMode] = useState<'daily' | 'monthly'>('daily');
  const [attDraft, setAttDraft] = useState<Record<number, { status: AttendanceStatus; remarks: string }>>({});

  // Inline delete confirmation states (no window.confirm)
  const [pendingDeleteStudentId, setPendingDeleteStudentId] = useState<number | null>(null);
  const [pendingDeleteTeacherId, setPendingDeleteTeacherId] = useState<number | null>(null);
  const [pendingDeleteClassId, setPendingDeleteClassId] = useState<number | null>(null);

  // Modals State
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [showAddTeacher, setShowAddTeacher] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkHubTab, setBulkHubTab] = useState<'marks' | 'multi_subject' | 'pupils' | 'exams'>('pupils');
  const [bulkDefaultClassId, setBulkDefaultClassId] = useState<number | undefined>(undefined);
  const [showPrintableIDCards, setShowPrintableIDCards] = useState(false);
  const [transcriptStudent, setTranscriptStudent] = useState<Student | null>(null);
  const [studentToEdit, setStudentToEdit] = useState<Student | null>(null);
  const [teacherToEdit, setTeacherToEdit] = useState<Teacher | null>(null);
  const [teacherForRestrictions, setTeacherForRestrictions] = useState<Teacher | null>(null);
  const [classToEdit, setClassToEdit] = useState<SchoolClass | null>(null);
  const [showDeletedClassRecovery, setShowDeletedClassRecovery] = useState(false);
  const [userToEdit, setUserToEdit] = useState<User | null>(null);
  const [userForPrivileges, setUserForPrivileges] = useState<User | null>(null);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);
  const [resetTempPasswords, setResetTempPasswords] = useState<Record<string, string>>({});
  const [resetBusyId, setResetBusyId] = useState<string | null>(null);

  // New Class Form State
  const [newClassName, setNewClassName] = useState('');
  const [newClassSection, setNewClassSection] = useState('');
  const [newClassRoom, setNewClassRoom] = useState('');
  const [newClassCapacity, setNewClassCapacity] = useState('35');
  const [newClassDivision, setNewClassDivision] = useState<SectionDivision>('SECONDARY');

  // Assign Teacher Form State
  const [assignTeacherId, setAssignTeacherId] = useState<number | ''>('');
  const [assignClassId, setAssignClassId] = useState<number | ''>('');
  const [assignSubject, setAssignSubject] = useState('');

  // Class Subject (Compulsory / Elective) Modal State
  const [classForSubjects, setClassForSubjects] = useState<SchoolClass | null>(null);
  const [classSubName, setClassSubName] = useState<string>('MATHEMATICS');
  const [classSubCustomName, setClassSubCustomName] = useState<string>('');
  const [rosterDivisionFilter, setRosterDivisionFilter] = useState<'ALL' | SectionDivision>('ALL');
  const [classSubTeacherId, setClassSubTeacherId] = useState<number | ''>('');
  const [classSubIsElective, setClassSubIsElective] = useState<boolean>(false);

  // Live MySQL Hosting Status
  const canViewDbStatus = currentRole === 'superadmin' || currentRole === 'admin';
  const [mysqlStatus, setMysqlStatus] = useState<MysqlStatus | null>(() => apiClient.getLastMysqlStatus());
  const [isTestingMysql, setIsTestingMysql] = useState(false);

  const flashAdminNotice = (msg: string) => {
    setAdminNotice(msg);
    window.setTimeout(() => setAdminNotice(null), 4000);
  };

  const checkMysql = async () => {
    setIsTestingMysql(true);
    const status = await apiClient.checkMysqlHealth();
    setMysqlStatus(status);
    setIsTestingMysql(false);
  };

  useEffect(() => {
    const unsub = apiClient.subscribeMysqlStatus((status) => {
      setMysqlStatus(status);
    });
    if (canViewDbStatus) {
      void checkMysql();
    }
    return unsub;
  }, [canViewDbStatus, currentUser?.id]);

  const refreshData = () => {
    setStudents(dbStore.getStudents());
    setTeachers(dbStore.getTeachers());
    setClasses(dbStore.getClasses());
    setFees(dbStore.getFees());
    setUsers(dbStore.getUsers());
  };

  useEffect(() => {
    refreshData();
    return dbStore.subscribe(refreshData);
  }, []);

  const activeStudents = students.filter(
    (s) => !s.status || s.status === 'active' || s.status === 'promoted'
  );
  const formerStudents = dbStore.getFormerStudents();
  const admissions = dbStore.getStudentAdmissions();
  const pendingAdmissionsCount = admissions.filter(
    (a) => a.status === 'pending' || a.status === 'reviewed'
  ).length;
  const pendingResetCount = dbStore
    .getPasswordResetRequests()
    .filter((r) => r.status === 'pending').length;

  const filteredStudents = activeStudents.filter((s) => {
    const q = studentSearch.toLowerCase();
    const matchesSearch =
      (s.first_name || '').toLowerCase().includes(q) ||
      (s.last_name || '').toLowerCase().includes(q) ||
      (s.admission_no || '').toLowerCase().includes(q);
    const matchesClass = classFilter === 'all' || s.class_id?.toString() === classFilter;
    return matchesSearch && matchesClass;
  });

  // Stats Calculations
  const totalBilled = fees.reduce((acc, f) => acc + (Number(f.total_amount) || 0), 0);
  const totalCollected = fees.reduce((acc, f) => acc + (Number(f.paid_amount) || 0), 0);
  const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;
  const attendanceRecords = dbStore.getAttendance();
  const presentCount = attendanceRecords.filter((a) => a.status === 'present').length;
  const attendanceRate =
    attendanceRecords.length > 0 ? Math.round((presentCount / attendanceRecords.length) * 100) : 95;
  const subjectsCount = dbStore.getSubjects().length;
  const campusesCount = dbStore.getCampuses().length;
  const activeAcademicYear = dbStore.getActiveAcademicYear();
  const defaultersCount = fees.filter((f) => (Number(f.total_amount) || 0) - (Number(f.paid_amount) || 0) > 0.01).length;

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName || !newClassSection) return;
    dbStore.addClass({
      class_name: newClassName,
      section: newClassSection,
      room_number: newClassRoom,
      capacity: Number(newClassCapacity) || 35,
      section_division: newClassDivision,
    });
    setNewClassName('');
    setNewClassSection('');
    setNewClassRoom('');
    flashAdminNotice(`Created class ${newClassName} (${newClassSection}).`);
  };

  const handleAssignTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTeacherId || !assignClassId || !assignSubject) return;
    const teacherObj = teachers.find((t) => t.teacher_id === Number(assignTeacherId));
    const classObj = classes.find((c) => c.class_id === Number(assignClassId));
    const clsDiv = classObj ? dbStore.getClassDivision(classObj) : 'ALL';
    if (teacherObj?.section_division && teacherObj.section_division !== 'ALL' && classObj) {
      if (clsDiv !== teacherObj.section_division) {
        flashAdminNotice(
          `Blocked: ${teacherObj.first_name} ${teacherObj.last_name} is assigned to ${teacherObj.section_division} section and cannot be allocated to a ${clsDiv} class.`
        );
        return;
      }
    }
    if (classObj && !dbStore.isSubjectCompatibleWithDivision(assignSubject, clsDiv)) {
      flashAdminNotice(
        `Blocked: ${assignSubject} does not belong to the ${clsDiv} curriculum and cannot be allocated to ${classObj.class_name}.`
      );
      return;
    }
    dbStore.assignTeacherSubject(Number(assignTeacherId), Number(assignClassId), assignSubject);
    setAssignSubject('');
    flashAdminNotice('Subject allocation saved.');
  };

  const hrEmployeesActiveCount = dbStore.getHrEmployees(false).length;
  const hrPendingLeavesCount = dbStore.getHrLeaveRequests({ status: 'pending' }).length;

  const SIDEBAR_ACCENT_STYLES: Record<
    ModuleAccent,
    { activeBg: string; activeIcon: string; iconBg: string; borderHover: string; chip: string }
  > = {
    indigo: {
      activeBg: 'bg-[#0F234E] text-white font-semibold shadow-xs',
      activeIcon: 'text-blue-200',
      iconBg: 'bg-blue-50 text-[#1D4ED8]',
      borderHover: 'hover:border-[#1D4ED8]/50 hover:bg-blue-50/35',
      chip: 'bg-blue-100 text-[#0F234E]',
    },
    emerald: {
      activeBg: 'bg-emerald-600 text-white font-semibold shadow-xs',
      activeIcon: 'text-emerald-100',
      iconBg: 'bg-emerald-50 text-emerald-700',
      borderHover: 'hover:border-emerald-300 hover:bg-emerald-50/30',
      chip: 'bg-emerald-100 text-emerald-800',
    },
    sky: {
      activeBg: 'bg-sky-600 text-white font-semibold shadow-xs',
      activeIcon: 'text-sky-100',
      iconBg: 'bg-sky-50 text-sky-700',
      borderHover: 'hover:border-sky-300 hover:bg-sky-50/30',
      chip: 'bg-sky-100 text-sky-800',
    },
    amber: {
      activeBg: 'bg-amber-600 text-white font-semibold shadow-xs',
      activeIcon: 'text-amber-100',
      iconBg: 'bg-amber-50 text-amber-700',
      borderHover: 'hover:border-amber-300 hover:bg-amber-50/30',
      chip: 'bg-amber-100 text-amber-800',
    },
    violet: {
      activeBg: 'bg-violet-600 text-white font-semibold shadow-xs',
      activeIcon: 'text-violet-100',
      iconBg: 'bg-violet-50 text-violet-700',
      borderHover: 'hover:border-violet-300 hover:bg-violet-50/30',
      chip: 'bg-violet-100 text-violet-800',
    },
    blue: {
      activeBg: 'bg-[#1D4ED8] text-white font-semibold shadow-xs',
      activeIcon: 'text-blue-100',
      iconBg: 'bg-blue-50 text-[#1E40AF]',
      borderHover: 'hover:border-[#1D4ED8]/50 hover:bg-blue-50/35',
      chip: 'bg-blue-100 text-[#1E40AF]',
    },
    teal: {
      activeBg: 'bg-teal-600 text-white font-semibold shadow-xs',
      activeIcon: 'text-teal-100',
      iconBg: 'bg-teal-50 text-teal-700',
      borderHover: 'hover:border-teal-300 hover:bg-teal-50/30',
      chip: 'bg-teal-100 text-teal-800',
    },
    rose: {
      activeBg: 'bg-rose-600 text-white font-semibold shadow-xs',
      activeIcon: 'text-rose-100',
      iconBg: 'bg-rose-50 text-rose-700',
      borderHover: 'hover:border-rose-300 hover:bg-rose-50/30',
      chip: 'bg-rose-100 text-rose-800',
    },
  };

  // Consolidated 14 Modules grouped into 4 clean Sidebar Categories
  const overviewItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: 'Dashboard & Modules',
      subtitle: 'School overview, KPIs, and full module directory',
      icon: <LayoutDashboard className="w-4 h-4" />,
      accent: 'indigo',
    },
  ];

  const adminPeopleItems: SidebarNavItem[] = (
    [
      {
        id: 'students_hub',
        label: 'Students, Admissions & Alumni',
        subtitle: 'Learner directory, enrolment applications, former pupils, and placement',
        icon: <Users className="w-4 h-4" />,
        accent: 'teal',
        badge: activeStudents.length,
        moduleCount: pendingAdmissionsCount > 0 ? `${pendingAdmissionsCount} pending` : '4 submodules',
      },
      {
        id: 'hr_hub',
        label: 'Staff, Employees & HR',
        subtitle: 'Faculty directory, class allocations, leave, attendance, and HR suite',
        icon: <GraduationCap className="w-4 h-4" />,
        accent: 'blue',
        badge: hrPendingLeavesCount > 0 ? `${hrPendingLeavesCount} leave` : teachers.length,
        moduleCount: `${hrEmployeesActiveCount} active staff`,
      },
      {
        id: 'users',
        label: 'Users, Roles & Access',
        subtitle: 'Accounts, password resets, RBAC role matrix, and privileges',
        icon: <ShieldCheck className="w-4 h-4" />,
        accent: 'violet',
        badge: pendingResetCount > 0 ? `${pendingResetCount} reset` : users.length,
        moduleCount: '3 submodules',
      },
      {
        id: 'settings',
        label: 'Campuses, System & Audit',
        subtitle: 'Multi-school campuses, school identity, grading policies, MySQL backup, and logs',
        icon: <Sliders className="w-4 h-4" />,
        accent: 'indigo',
        badge: campusesCount,
        moduleCount: '3 submodules',
      },
    ] satisfies SidebarNavItem[]
  ).filter((item) => isAllowedTab(item.id));

  const academicExamItems: SidebarNavItem[] = (
    [
      {
        id: 'classes_subjects_hub',
        label: 'Classes, Sections & Subjects',
        subtitle: 'Class cohorts, ECE/Primary/Secondary sections, batch tree, subjects & allocations',
        icon: <Layers className="w-4 h-4" />,
        accent: 'blue',
        badge: classes.length,
        moduleCount: `${subjectsCount} subjects`,
      },
      {
        id: 'exams_hub',
        label: 'Examinations, Gradebook & CBT',
        subtitle: 'Exam setup, marks entry, grading scales, report cards, online CBT & analytics',
        icon: <ClipboardList className="w-4 h-4" />,
        accent: 'indigo',
        moduleCount: '7 submodules',
      },
      {
        id: 'curriculum',
        label: 'Curriculum, Syllabus & Work',
        subtitle: 'Syllabus focus topics, MoE Zambia CDC/ECZ, assignments, pathways & Jolly Phonics',
        icon: <Library className="w-4 h-4" />,
        accent: 'violet',
        moduleCount: '5 submodules',
      },
      {
        id: 'timetable_calendar_hub',
        label: 'Timetable & Academic Plan',
        subtitle: 'Class schedules, academic years, term dates & annual school calendar',
        icon: <Clock className="w-4 h-4" />,
        accent: 'sky',
        badge: activeAcademicYear.year_name,
        moduleCount: '3 submodules',
      },
    ] satisfies SidebarNavItem[]
  ).filter((item) => isAllowedTab(item.id));

  const financeOpsCommsItems: SidebarNavItem[] = (
    [
      {
        id: 'finance',
        label: 'Finance, Fees & Payroll (ZMW)',
        subtitle: 'Fee structures, Mobile Money STK, ZRA Smart Invoice, defaulters, payroll & QuickBooks',
        icon: <Wallet className="w-4 h-4" />,
        accent: 'emerald',
        badge: defaultersCount > 0 ? defaultersCount : undefined,
        moduleCount: '13 submodules',
      },
      {
        id: 'campus_services_hub',
        label: 'Attendance, Clinic, POS & Gate',
        subtitle: 'Daily registers, sickbay clinic, tuckshop POS, gate RFID & pickup, discipline, transport & assets',
        icon: <CalendarCheck className="w-4 h-4" />,
        accent: 'amber',
        moduleCount: '10 submodules',
      },
      {
        id: 'reports_centre',
        label: 'Reports & Analytics Centre',
        subtitle: 'Batch report cards, student IDs, attendance & CSV academic/finance exports',
        icon: <BarChart3 className="w-4 h-4" />,
        accent: 'indigo',
        moduleCount: 'Exports & PDFs',
      },
      {
        id: 'live_lessons',
        label: 'Live Classroom & Whiteboard',
        subtitle: 'Live video lessons, interactive whiteboard & participant rooms',
        icon: <Video className="w-4 h-4" />,
        accent: 'rose',
        moduleCount: 'Live Video',
      },
      {
        id: 'communication',
        label: 'Notices, Gallery & Comms',
        subtitle: 'Notice board, campus photo gallery, bulk SMS/Email, news, polls & tasks',
        icon: <MessageSquareText className="w-4 h-4" />,
        accent: 'sky',
        moduleCount: '3 hubs',
      },
    ] satisfies SidebarNavItem[]
  ).filter((item) => isAllowedTab(item.id));

  const allNavItems = [
    ...overviewItems,
    ...adminPeopleItems,
    ...academicExamItems,
    ...financeOpsCommsItems,
  ];
  const currentMeta =
    allNavItems.find((i) => i.id === activeTab) ||
    overviewItems[0];

  const renderSidebarGroup = (title: string, items: SidebarNavItem[], titleColor = 'text-white/75') => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <div className={`px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] ${titleColor}`}>
          {title}
        </div>
        {items.map((item) => {
          const isActive = activeTab === item.id;
          const tone = SIDEBAR_ACCENT_STYLES[item.accent];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateAdminTab(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left ${
                isActive ? tone.activeBg : 'text-white/95 hover:bg-white/15 hover:text-white'
              }`}
              title={item.subtitle}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`p-1 rounded-md shrink-0 ${
                    isActive ? 'bg-white/15 ' + tone.activeIcon : tone.iconBg
                  }`}
                >
                  {item.icon}
                </span>
                <span className="truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums shrink-0 ${
                    isActive ? 'bg-white/20 text-white' : tone.chip
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5 items-start">
      {/* Mobile Sidebar Drawer Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Left Admin Sidebar (14 Consolidated Modules) */}
      <aside
        className={`${
          mobileSidebarOpen
            ? 'fixed inset-y-0 left-0 z-50 w-72 bg-[#0B1938]/95 backdrop-blur-md border-r border-white/25 p-4 overflow-y-auto shadow-2xl'
            : 'hidden'
        } lg:block lg:sticky lg:top-4 lg:w-64 xl:w-72 shrink-0 bg-white/10 backdrop-blur-md rounded-xl border border-white/30 border-t-[3px] border-t-[#198A00] p-3 space-y-4 lg:max-h-[calc(100vh-4.5rem)] lg:overflow-y-auto shadow-2xl`}
      >
        <div className="flex items-center justify-between px-2 pb-2.5 border-b border-white/20">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
              School Administrator
            </div>
            <div className="text-xs font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] truncate max-w-[190px]">
              {activeCampus ? activeCampus.name : 'Central Control'}
            </div>
          </div>
          {mobileSidebarOpen && (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="lg:hidden p-1 text-white/75 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="space-y-3" aria-label="School Administrator Modules">
          {renderSidebarGroup('Home', overviewItems, 'text-sky-300')}
          {renderSidebarGroup('Administration & People', adminPeopleItems, 'text-teal-300')}
          {renderSidebarGroup('Academics & Exams', academicExamItems, 'text-blue-200')}
          {renderSidebarGroup('Finance, Ops & Comms', financeOpsCommsItems, 'text-emerald-300')}
        </nav>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 w-full space-y-5">
        {/* Sticky Contextual Breadcrumb & Utility Bar */}
        <div className="bg-white/10 backdrop-blur-md rounded-xl border border-white/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xl">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-white/30 bg-white/15 text-white hover:bg-white/25 cursor-pointer shrink-0"
              aria-label="Open Administrator Modules Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className={`p-2 rounded-lg shrink-0 ${SIDEBAR_ACCENT_STYLES[currentMeta.accent].iconBg}`}>
              {currentMeta.icon}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-white/80">
                <button
                  type="button"
                  onClick={() => navigateAdminTab('overview')}
                  className="hover:text-white font-medium cursor-pointer"
                >
                  Admin Modules
                </button>
                <ChevronRight className="w-3 h-3" />
                <span className="font-semibold text-white truncate">{currentMeta.label}</span>
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] truncate">
                {currentMeta.label}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-white/15 border border-white/30 text-white font-mono font-semibold tabular-nums">
              {activeAcademicYear.year_name} · {dbStore.getCurrentTerm()}
            </span>
            {canViewDbStatus && (
              <button
                type="button"
                onClick={() => void checkMysql()}
                disabled={isTestingMysql}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition-colors ${
                  mysqlStatus?.connected
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100/70'
                    : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100/70'
                }`}
                title={
                  mysqlStatus?.connected
                    ? `Connected: ${mysqlStatus.server || 'Server'} ${mysqlStatus.database_name || ''}`
                    : mysqlStatus?.error || 'Local Cache Mode'
                }
              >
                <Database className="w-3.5 h-3.5" />
                <span>{mysqlStatus?.connected ? 'DB Synced' : 'Local Cache'}</span>
                <RefreshCw className={`w-3 h-3 ${isTestingMysql ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Inline Toast Banner */}
        {adminNotice && (
          <div className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs flex items-center justify-between">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{adminNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setAdminNotice(null)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 1. DASHBOARD & MODULE DIRECTORY (OVERVIEW) */}
        {activeTab === 'overview' && (
          <div className="space-y-7">
            {/* Primary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
              <button
                type="button"
                onClick={() => isAllowedTab('students') && navigateAdminTab('students')}
                className={`p-4 bg-white/10 backdrop-blur-md rounded-xl border border-white/30 shadow-xl text-left transition-colors ${
                  isAllowedTab('students') ? 'hover:border-white/50 hover:bg-white/20 cursor-pointer' : 'cursor-default'
                }`}
              >
                <div className="flex items-center justify-between text-white/85 mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide">Active Learners</span>
                  <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                    <Users className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white font-mono tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                  {activeStudents.length}
                </div>
                <div className="text-[11px] text-white/80 font-medium mt-1">{classes.length} active classes</div>
              </button>

              {isAllowedTab('admissions') && (
                <button
                  type="button"
                  onClick={() => navigateAdminTab('admissions')}
                  className="p-4 bg-white/10 backdrop-blur-md rounded-xl border border-white/30 shadow-xl text-left hover:border-white/50 hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-white/85 mb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide">Admissions</span>
                    <span className="p-1.5 rounded-lg bg-teal-50 text-teal-600">
                      <UserPlus className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-white font-mono tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                    {admissions.length}
                  </div>
                  <div className="text-[11px] text-teal-300 font-medium mt-1">
                    {pendingAdmissionsCount} pending review
                  </div>
                </button>
              )}

              {isAllowedTab('hr_hub') && (
                <button
                  type="button"
                  onClick={() => navigateAdminTab('hr_hub')}
                  className="p-4 bg-white/10 backdrop-blur-md rounded-xl border border-white/30 shadow-xl text-left hover:border-white/50 hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-white/85 mb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide">Employees</span>
                    <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                      <GraduationCap className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-white font-mono tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                    {teachers.length}
                  </div>
                  <div className="text-[11px] text-white/80 font-medium mt-1">{users.length} portal accounts</div>
                </button>
              )}

              <button
                type="button"
                onClick={() => isAllowedTab('curriculum_hub') && navigateAdminTab('curriculum_hub')}
                className={`p-4 bg-white/10 backdrop-blur-md rounded-xl border border-white/30 shadow-xl text-left transition-colors ${
                  isAllowedTab('curriculum_hub') ? 'hover:border-white/50 hover:bg-white/20 cursor-pointer' : 'cursor-default'
                }`}
              >
                <div className="flex items-center justify-between text-white/85 mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide">Subjects</span>
                  <span className="p-1.5 rounded-lg bg-violet-50 text-violet-600">
                    <BookOpen className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white font-mono tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                  {subjectsCount}
                </div>
                <div className="text-[11px] text-white/80 font-medium mt-1">Curriculum catalogue</div>
              </button>

              {(isAllowedTab('finance') || !!userPrivs?.can_view_fees) && (
                <button
                  type="button"
                  onClick={() => isAllowedTab('finance') && navigateAdminTab('finance')}
                  className={`p-4 bg-white/10 backdrop-blur-md rounded-xl border border-white/30 shadow-xl text-left transition-colors ${
                    isAllowedTab('finance') ? 'hover:border-white/50 hover:bg-white/20 cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <div className="flex items-center justify-between text-white/85 mb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide">Fee Collection</span>
                    <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                      <Banknote className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-white font-mono tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                    {collectionRate}%
                  </div>
                  <div className="text-[11px] text-emerald-300 font-medium mt-1 tabular-nums">
                    K {totalCollected.toLocaleString()} collected
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => isAllowedTab('attendance') && navigateAdminTab('attendance')}
                className={`p-4 bg-white/10 backdrop-blur-md rounded-xl border border-white/30 shadow-xl text-left transition-colors ${
                  isAllowedTab('attendance') ? 'hover:border-white/50 hover:bg-white/20 cursor-pointer' : 'cursor-default'
                }`}
              >
                <div className="flex items-center justify-between text-white/85 mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide">Attendance</span>
                  <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
                    <CalendarCheck className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white font-mono tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                  {attendanceRate}%
                </div>
                <div className="text-[11px] text-white/80 font-medium mt-1">
                  {isAdminOnly ? `${formerStudents.length} archived alumni` : 'Daily learner register'}
                </div>
              </button>
            </div>

            {/* Consolidated Module Directory Grids */}
            {[
              {
                title: 'Administration & People Modules',
                subtitle: 'Unified hubs for learners, admissions, staff & HR, RBAC permissions, multi-school campuses, and system settings',
                badgeClass: 'text-teal-700 bg-teal-50 border-teal-200',
                items: adminPeopleItems,
              },
              {
                title: 'Academics & Examination Modules',
                subtitle: 'Classes & subjects, examinations & gradebooks, curriculum/MoE Zambia/assignments, and timetables',
                badgeClass: 'text-[#0F234E] bg-blue-50 border-blue-200',
                items: academicExamItems,
              },
              {
                title: 'Finance, Campus Operations & Communication',
                subtitle: 'Fees & payroll (ZMW), daily campus services, analytics centre, live classrooms, and school-wide messaging',
                badgeClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
                items: financeOpsCommsItems,
              },
            ].map((section) =>
              section.items.length > 0 ? (
                <section key={section.title} className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-2.5 border-b border-white/20">
                    <div>
                      <h3 className="text-sm font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">{section.title}</h3>
                      <p className="text-xs text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] mt-0.5">{section.subtitle}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md border text-[11px] font-mono font-semibold tabular-nums shrink-0 self-start sm:self-auto ${section.badgeClass}`}>
                      {section.items.length} Modules
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {section.items.map((mod) => {
                      const tone = SIDEBAR_ACCENT_STYLES[mod.accent];
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => navigateAdminTab(mod.id)}
                          className="p-4 rounded-xl border border-white/30 bg-white/10 backdrop-blur-md shadow-xl text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 hover:border-white/50 hover:bg-white/20"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`p-2 rounded-lg ${tone.iconBg}`}>{mod.icon}</span>
                            <div className="flex items-center gap-1.5">
                              {mod.moduleCount && (
                                <span className="px-2 py-0.5 rounded bg-white/20 text-white text-[10px] font-semibold">
                                  {mod.moduleCount}
                                </span>
                              )}
                              {mod.badge !== undefined && (
                                <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold tabular-nums ${tone.chip}`}>
                                  {mod.badge}
                                </span>
                              )}
                            </div>
                          </div>
                          <div>
                            <div className="text-xs font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">{mod.label}</div>
                            <div className="text-[11px] text-white/80 mt-1 leading-relaxed">{mod.subtitle}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : null
            )}

            {/* Recent Learners + Operational Shortcuts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 p-5 bg-white/10 backdrop-blur-md rounded-xl border border-white/30 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-white text-sm drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">Recent Active Learners</h3>
                  {isAllowedTab('students') && (
                    <button
                      type="button"
                      onClick={() => navigateAdminTab('students')}
                      className="text-xs text-teal-300 hover:text-white font-semibold cursor-pointer"
                    >
                      Open Students Hub &rarr;
                    </button>
                  )}
                </div>
                <div className="divide-y divide-white/15 text-xs">
                  {activeStudents.slice(0, 6).map((s) => (
                    <div key={s.student_id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-semibold text-white">
                          {s.first_name} {s.last_name}
                        </span>
                        <span className="text-white/70 ml-2 font-mono tabular-nums">({s.admission_no})</span>
                        <div className="text-[11px] text-white/80 mt-0.5 truncate">
                          {s.class_name || 'Unassigned'} {s.section ? `· ${s.section}` : ''} · Guardian:{' '}
                          {s.parent_name || 'Pending'}
                        </div>
                      </div>
                      <span className="font-mono text-white/80 text-[11px] shrink-0 tabular-nums">
                        {s.gender} · {s.dob}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 bg-white/10 backdrop-blur-md rounded-xl border border-white/30 shadow-2xl space-y-3">
                <h3 className="font-bold text-white text-sm drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">Quick Actions</h3>
                <div className="space-y-2 text-xs">
                  {isAllowedTab('exams') && (
                    <button
                      type="button"
                      onClick={() => {
                        setBulkHubTab('marks');
                        setShowBulkImport(true);
                      }}
                      className="w-full flex items-center justify-between p-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Upload className="w-4 h-4" />
                        <span>{isAdminOnly ? 'Bulk Upload (Marks & Pupils)' : 'Bulk Upload Exam Marks'}</span>
                      </span>
                      <span>&rarr;</span>
                    </button>
                  )}
                  {isAllowedTab('admissions') && (
                    <button
                      type="button"
                      onClick={() => navigateAdminTab('admissions')}
                      className="w-full flex items-center justify-between p-2.5 rounded-lg border border-teal-200 bg-teal-50/40 hover:bg-teal-50 text-teal-900 font-semibold cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <UserPlus className="w-4 h-4 text-teal-600" />
                        <span>Review Admissions ({pendingAdmissionsCount})</span>
                      </span>
                      <span>&rarr;</span>
                    </button>
                  )}
                  {isAllowedTab('students') && (
                    <button
                      type="button"
                      onClick={() => setShowAddStudent(true)}
                      className="w-full flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Plus className="w-4 h-4 text-indigo-600" />
                        <span>Register New Student</span>
                      </span>
                      <span>&rarr;</span>
                    </button>
                  )}
                  {isAllowedTab('teachers') && (
                    <button
                      type="button"
                      onClick={() => setShowAddTeacher(true)}
                      className="w-full flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Plus className="w-4 h-4 text-blue-600" />
                        <span>Add School Employee</span>
                      </span>
                      <span>&rarr;</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigateAdminTab('reports_centre')}
                    className="w-full flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-violet-600" />
                      <span>Open Reports Centre</span>
                    </span>
                    <span>&rarr;</span>
                  </button>
                  {isAllowedTab('settings') && (
                    <button
                      type="button"
                      onClick={() => navigateAdminTab('settings')}
                      className="w-full flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Server className="w-4 h-4 text-slate-600" />
                        <span>Campuses &amp; System Settings</span>
                      </span>
                      <span>&rarr;</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. STUDENTS, ADMISSIONS & ALUMNI HUB */}
        {activeTab === 'students_hub' && isAllowedTab('students_hub') && (() => {
          const studentTabs: ModuleSubTabItem[] = [
            ...(isAllowedTab('students')
              ? [{ id: 'directory', label: 'Active Students', icon: <Users className="w-3.5 h-3.5" />, badge: activeStudents.length }]
              : []),
            ...(isAllowedTab('admissions')
              ? [{ id: 'admissions', label: 'Admissions & Enrolment', icon: <UserPlus className="w-3.5 h-3.5" />, badge: pendingAdmissionsCount > 0 ? pendingAdmissionsCount : admissions.length }]
              : []),
            ...(isAllowedTab('former_students')
              ? [{ id: 'former', label: 'Former Students & Alumni', icon: <Archive className="w-3.5 h-3.5" />, badge: formerStudents.length }]
              : []),
            ...(isAllowedTab('placement')
              ? [{ id: 'placement', label: 'Graduate Placement', icon: <Briefcase className="w-3.5 h-3.5" /> }]
              : []),
          ];
          const activeStudentSubTab =
            studentTabs.some((t) => t.id === studentHubSubTab)
              ? studentHubSubTab
              : (studentTabs[0]?.id as StudentHubSubTab) || 'directory';
          return (
            <ModuleShell
              eyebrow="Administration · Learners"
              title="Students, Admissions & Alumni"
              description="Manage active learner rosters, enrolment applications, former pupil records, and graduate career placement."
              icon={<Users className="w-5 h-5" />}
              accent="teal"
              tabs={studentTabs}
              activeTab={activeStudentSubTab}
              onTabChange={(id) => setStudentHubSubTab(id as StudentHubSubTab)}
            >
              {activeStudentSubTab === 'directory' && isAllowedTab('students') && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddStudent(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Register Student</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBulkDefaultClassId(classFilter !== 'all' ? Number(classFilter) : undefined);
                          setBulkHubTab('pupils');
                          setShowBulkImport(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Bulk Import Pupils</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowPrintableIDCards(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        <CreditCard className="w-4 h-4 text-teal-600" />
                        <span>Print ID Badges</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowDeletedClassRecovery(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                        <span>Recover Deleted Class</span>
                      </button>
                    </div>
                    <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs font-semibold shrink-0">
                      <button
                        type="button"
                        onClick={() => setStudentViewMode('flat')}
                        className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                          studentViewMode === 'flat' ? 'bg-white text-teal-800 shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        Directory by Class
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudentViewMode('hierarchy')}
                        className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                          studentViewMode === 'hierarchy' ? 'bg-white text-teal-800 shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        Year &rarr; Class Tree
                      </button>
                    </div>
                  </div>

                  {studentViewMode === 'hierarchy' ? (
                    <LazyModuleBoundary name="Academic Hierarchy">
                      <AcademicHierarchyModule
                        userRole="admin"
                        onOpenClassMaterials={(cId) => {
                          const cls = classes.find((c) => c.class_id === cId);
                          setMaterialsSectionDivision(cls ? dbStore.getClassDivision(cls) : 'ALL');
                          setMaterialsClassId(cId);
                          navigateAdminTab('materials');
                        }}
                      />
                    </LazyModuleBoundary>
                  ) : (
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                      <div className="flex flex-col md:flex-row gap-3">
                        <input
                          type="text"
                          placeholder="Search by learner name or admission no..."
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                          className="px-3 py-2 text-xs border border-slate-200 rounded-lg flex-1"
                        />
                        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                          {(['ALL', 'ECE', 'PRIMARY', 'SECONDARY'] as const).map((div) => (
                            <button
                              key={div}
                              type="button"
                              onClick={() => {
                                setRosterDivisionFilter(div);
                                setClassFilter('all');
                              }}
                              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                                rosterDivisionFilter === div ? 'bg-teal-600 text-white' : 'text-slate-600'
                              }`}
                            >
                              {div === 'ALL' ? 'All Sections' : div}
                            </button>
                          ))}
                        </div>
                        <select
                          value={classFilter}
                          onChange={(e) => setClassFilter(e.target.value)}
                          className="px-3 py-2 text-xs border border-slate-200 rounded-lg text-slate-700"
                        >
                          <option value="all">All Classes</option>
                          <option value="unassigned">Unassigned / Deleted Class</option>
                          {classes
                            .filter(
                              (c) => rosterDivisionFilter === 'ALL' || dbStore.getClassDivision(c) === rosterDivisionFilter
                            )
                            .map((c) => (
                              <option key={c.class_id} value={String(c.class_id)}>
                                {c.class_name} ({c.section})
                              </option>
                            ))}
                        </select>
                      </div>

                      {(() => {
                        const activeClassIdSet = new Set(classes.map((c) => c.class_id));
                        const unassignedPupils = filteredStudents.filter(
                          (s) => s.class_id === null || s.class_id === undefined || !activeClassIdSet.has(s.class_id)
                        );
                        const visibleClasses = classes.filter((c) => {
                          if (classFilter === 'unassigned') return false;
                          if (rosterDivisionFilter !== 'ALL' && dbStore.getClassDivision(c) !== rosterDivisionFilter) {
                            return false;
                          }
                          if (classFilter !== 'all' && String(c.class_id) !== classFilter) return false;
                          return true;
                        });
                        const groups: Array<{
                          key: string;
                          classObj: SchoolClass;
                          title: string;
                          isUnassigned?: boolean;
                          pupils: Student[];
                        }> = visibleClasses
                          .map((cls) => ({
                            key: `cls-${cls.class_id}`,
                            classObj: cls,
                            title: `${cls.class_name} · ${cls.section}`,
                            pupils: filteredStudents.filter((s) => s.class_id === cls.class_id),
                          }))
                          .filter((g) => g.pupils.length > 0 || classFilter !== 'all');

                        if ((classFilter === 'all' || classFilter === 'unassigned') && unassignedPupils.length > 0) {
                          groups.push({
                            key: 'cls-unassigned',
                            classObj: {
                              class_id: 0,
                              class_name: 'Unassigned Pupils',
                              section: 'Deleted / No Class',
                              capacity: unassignedPupils.length,
                            },
                            title: 'Unassigned Pupils (Deleted / No Class)',
                            isUnassigned: true,
                            pupils: unassignedPupils,
                          });
                        }

                        if (groups.length === 0) {
                          return (
                            <div className="p-8 text-center text-xs text-slate-500 border border-slate-200 rounded-lg bg-slate-50">
                              No active students match your current filters.
                            </div>
                          );
                        }

                        return (
                          <div className="space-y-4">
                            {groups.map((grp) => (
                              <div key={grp.key} className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                                <div className="px-4 py-2.5 bg-teal-50/60 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                                    <School className="w-4 h-4 text-teal-600" />
                                    <span>{grp.title}</span>
                                    <span className="font-mono text-slate-500 tabular-nums">
                                      ({grp.pupils.length})
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {grp.isUnassigned && (
                                      <button
                                        type="button"
                                        onClick={() => setShowDeletedClassRecovery(true)}
                                        className="px-2.5 py-1 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold cursor-pointer inline-flex items-center gap-1 text-[11px]"
                                      >
                                        <RotateCcw className="w-3 h-3 text-amber-700" />
                                        <span>Recover Deleted Class</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        exportPupilsCsv({
                                          students: grp.pupils,
                                          classes,
                                          users,
                                          classLabel: `${grp.classObj.class_name}_${grp.classObj.section}`,
                                        });
                                        flashAdminNotice(
                                          `Exported ${grp.pupils.length} pupil(s) from ${grp.classObj.class_name}.`
                                        );
                                      }}
                                      className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer inline-flex items-center gap-1 text-[11px]"
                                    >
                                      <Download className="w-3 h-3 text-emerald-600" />
                                      <span>CSV</span>
                                    </button>
                                  </div>
                                </div>

                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                      <tr className="bg-white border-b border-slate-100 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                        <th className="py-2 px-3">Student</th>
                                        <th className="py-2 px-3">Admission No</th>
                                        <th className="py-2 px-3">Guardian</th>
                                        <th className="py-2 px-3">Gender / DOB</th>
                                        <th className="py-2 px-3 text-right">Actions</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {grp.pupils.map((s) => (
                                        <tr key={s.student_id} className="hover:bg-slate-50/60">
                                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                                            {s.first_name} {s.last_name}
                                          </td>
                                          <td className="py-2.5 px-3 font-mono text-slate-700 tabular-nums">
                                            {s.admission_no}
                                          </td>
                                          <td className="py-2.5 px-3 text-slate-600">
                                            {s.parent_name || 'No guardian linked'}
                                          </td>
                                          <td className="py-2.5 px-3 text-slate-600 font-mono tabular-nums">
                                            {s.gender} · {s.dob}
                                          </td>
                                          <td className="py-2.5 px-3 text-right">
                                            <div className="inline-flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() => setTranscriptStudent(s)}
                                                className="p-1.5 text-slate-500 hover:text-indigo-600 rounded cursor-pointer"
                                                title="Open Report Card"
                                              >
                                                <Printer className="w-3.5 h-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setStudentToEdit(s)}
                                                className="p-1.5 text-slate-500 hover:text-indigo-600 rounded cursor-pointer"
                                                title="Edit Student"
                                              >
                                                <Edit2 className="w-3.5 h-3.5" />
                                              </button>
                                              {pendingDeleteStudentId === s.student_id ? (
                                                <span className="inline-flex items-center gap-1">
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      dbStore.deleteStudent(s.student_id);
                                                      setPendingDeleteStudentId(null);
                                                      refreshData();
                                                      flashAdminNotice(
                                                        `Student ${s.first_name} ${s.last_name} removed.`
                                                      );
                                                    }}
                                                    className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                                  >
                                                    Confirm
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => setPendingDeleteStudentId(null)}
                                                    className="px-1.5 py-0.5 border border-slate-200 rounded text-[10px] cursor-pointer"
                                                  >
                                                    Cancel
                                                  </button>
                                                </span>
                                              ) : (
                                                <button
                                                  type="button"
                                                  onClick={() => setPendingDeleteStudentId(s.student_id)}
                                                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                                  title="Delete Student"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              )}
                                            </div>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              {activeStudentSubTab === 'admissions' && isAllowedTab('admissions') && (
                <LazyModuleBoundary name="Student Admissions">
                  <StudentAdmissionsModule
                    onEnrolled={(msg) => {
                      refreshData();
                      flashAdminNotice(msg);
                    }}
                  />
                </LazyModuleBoundary>
              )}

              {activeStudentSubTab === 'former' && isAllowedTab('former_students') && (
                <LazyModuleBoundary name="Alumni & Former Pupils">
                  <FormerStudentsModule onOpenStudentReport={(st) => setTranscriptStudent(st)} />
                </LazyModuleBoundary>
              )}

              {activeStudentSubTab === 'placement' && isAllowedTab('placement') && (
                <LazyModuleBoundary name="Career & University Placement">
                  <OtherServicesHubModule section="placement" userRole="admin" />
                </LazyModuleBoundary>
              )}
            </ModuleShell>
          );
        })()}

        {/* 3. STAFF, EMPLOYEES & HR HUB */}
        {activeTab === 'hr_hub' && isAllowedTab('hr_hub') && (() => {
          const hrTabs: ModuleSubTabItem[] = [
            ...(isAllowedTab('teachers')
              ? [{ id: 'directory', label: 'Employee Directory & Allocations', icon: <GraduationCap className="w-3.5 h-3.5" />, badge: teachers.length }]
              : []),
            ...(isAllowedTab('hr_registration')
              ? [{ id: 'hr_suite', label: 'HR, Attendance, Leave & Payroll', icon: <Briefcase className="w-3.5 h-3.5" />, badge: hrPendingLeavesCount > 0 ? hrPendingLeavesCount : undefined }]
              : []),
          ];
          const activeHrSubTab = hrTabs.some((t) => t.id === hrHubSubTab)
            ? hrHubSubTab
            : (hrTabs[0]?.id as HrHubSubTab) || 'directory';

          return (
            <ModuleShell
              eyebrow="Administration · Human Resources"
              title="Staff, Employees & HR Management"
              description="Manage faculty directory, access permissions, subject allocations, staff leave, attendance registers, and employee payroll."
              icon={<GraduationCap className="w-5 h-5" />}
              accent="blue"
              tabs={hrTabs}
              activeTab={activeHrSubTab}
              onTabChange={(id) => setHrHubSubTab(id as HrHubSubTab)}
            >
              {activeHrSubTab === 'directory' && isAllowedTab('teachers') && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">Employee &amp; Faculty Directory</h3>
                        <p className="text-xs text-slate-500">
                          Register school employees, configure access restrictions, and manage section allocations
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                          {(['ALL', 'ECE', 'PRIMARY', 'SECONDARY'] as const).map((div) => (
                            <button
                              key={div}
                              type="button"
                              onClick={() => setTeacherDivisionFilter(div)}
                              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                                teacherDivisionFilter === div ? 'bg-blue-600 text-white' : 'text-slate-600'
                              }`}
                            >
                              {div === 'ALL' ? 'All' : div}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAddTeacher(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Employee</span>
                        </button>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100 text-xs">
                      {teachers
                        .filter((t) => {
                          if (teacherDivisionFilter === 'ALL') return true;
                          if (t.section_division === 'ALL') return true;
                          if (t.section_division) return t.section_division === teacherDivisionFilter;
                          return dbStore.getTeacherAssignedDivisions(t.teacher_id).includes(teacherDivisionFilter);
                        })
                        .map((t) => {
                          const privs = dbStore.getTeacherPrivileges(t.teacher_id);
                          const isRestricted =
                            privs.can_enter_marks === false ||
                            privs.can_manage_attendance === false ||
                            privs.can_manage_online_exams === false ||
                            privs.only_assigned_classes === true;
                          return (
                            <div key={t.teacher_id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div>
                                <div className="font-semibold text-slate-900 text-sm">
                                  {t.first_name} {t.last_name}
                                </div>
                                <div className="text-slate-600 mt-0.5">
                                  {t.subject} · {t.qualification || 'Certified Educator'}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                                  {t.phone} · {t.email}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <span
                                  className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                                    isRestricted
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  }`}
                                >
                                  {isRestricted ? <ShieldAlert className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
                                  <span>{isRestricted ? 'Restricted' : 'Full Access'}</span>
                                </span>

                                <button
                                  type="button"
                                  onClick={() => setTeacherForRestrictions(t)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer"
                                >
                                  Permissions
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTeacherToEdit(t)}
                                  className="p-1.5 text-slate-500 hover:text-blue-600 rounded cursor-pointer"
                                  title="Edit Employee"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                {pendingDeleteTeacherId === t.teacher_id ? (
                                  <span className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        dbStore.deleteTeacher(t.teacher_id);
                                        setPendingDeleteTeacherId(null);
                                        refreshData();
                                        flashAdminNotice(`Employee ${t.first_name} ${t.last_name} removed.`);
                                      }}
                                      className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteTeacherId(null)}
                                      className="px-1.5 py-0.5 border border-slate-200 rounded text-[10px] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteTeacherId(t.teacher_id)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                    title="Delete Employee"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  {/* Assign Teacher Form */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">Assign Teacher to Class</h4>
                      <p className="text-xs text-slate-500">Allocate instructor to class &amp; subject</p>
                    </div>
                    <form onSubmit={handleAssignTeacher} className="space-y-3 text-xs">
                      <div>
                        <label className="block text-slate-700 font-medium mb-1">Select Employee</label>
                        <select
                          value={assignTeacherId}
                          onChange={(e) => {
                            setAssignTeacherId(e.target.value ? Number(e.target.value) : '');
                            setAssignClassId('');
                          }}
                          required
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                        >
                          <option value="">-- Choose Instructor --</option>
                          {teachers.map((t) => (
                            <option key={t.teacher_id} value={t.teacher_id}>
                              {t.first_name} {t.last_name} ({t.subject})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-1">Target Class</label>
                        <select
                          value={assignClassId}
                          onChange={(e) => {
                            const nextCid = e.target.value ? Number(e.target.value) : '';
                            setAssignClassId(nextCid);
                            if (nextCid) {
                              const nextDiv = dbStore.getClassDivision(Number(nextCid));
                              const divSubs = dbStore.getSubjectsForDivision(nextDiv);
                              if (!divSubs.some((s) => s.name.toUpperCase() === assignSubject.toUpperCase())) {
                                setAssignSubject(divSubs[0]?.name || '');
                              }
                            } else {
                              setAssignSubject('');
                            }
                          }}
                          required
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                        >
                          <option value="">-- Choose Class --</option>
                          {classes
                            .filter((c) => {
                              if (!assignTeacherId) return true;
                              const t = teachers.find((x) => x.teacher_id === Number(assignTeacherId));
                              if (!t?.section_division || t.section_division === 'ALL') return true;
                              return dbStore.getClassDivision(c) === t.section_division;
                            })
                            .map((c) => (
                              <option key={c.class_id} value={c.class_id}>
                                [{dbStore.getClassDivision(c)}] {c.class_name} · {c.section}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-1">
                          Subject ({assignClassId ? `${dbStore.getClassDivision(Number(assignClassId))} Curriculum` : 'Select Class First'})
                        </label>
                        {(() => {
                          const targetDiv = assignClassId
                            ? dbStore.getClassDivision(Number(assignClassId))
                            : (() => {
                                const t = teachers.find((x) => x.teacher_id === Number(assignTeacherId));
                                return t?.section_division && t.section_division !== 'ALL'
                                  ? (t.section_division as SectionDivision)
                                  : 'ALL';
                              })();
                          const eligibleSubjects = dbStore.getSubjectsForDivision(targetDiv);
                          return (
                            <select
                              required
                              value={
                                eligibleSubjects.some((s) => s.name === assignSubject)
                                  ? assignSubject
                                  : ''
                              }
                              onChange={(e) => setAssignSubject(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                            >
                              <option value="">-- Choose Subject --</option>
                              {eligibleSubjects.map((s) => (
                                <option key={s.id} value={s.name}>
                                  {s.name} ({s.code})
                                </option>
                              ))}
                            </select>
                          );
                        })()}
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg cursor-pointer"
                      >
                        Save Subject Allocation
                      </button>
                    </form>
                    <div className="border-t border-slate-100 pt-3">
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                        Active Allocations
                      </span>
                      <div className="space-y-1.5 text-[11px] text-slate-600 max-h-48 overflow-y-auto">
                        {dbStore.getSubjectAssignments().map((sa) => (
                          <div key={sa.assignment_id} className="p-2 bg-slate-50 rounded border border-slate-100">
                            <span className="font-semibold text-slate-800">{sa.teacher_name}</span> &rarr;{' '}
                            {sa.subject_name} ({sa.class_name} {sa.section})
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeHrSubTab === 'hr_suite' && isAllowedTab('hr_registration') && (
                <LazyModuleBoundary name="Human Resource Management">
                  <HumanResourceManagementModule
                    initialModule={hrSuiteInitialTab}
                    onDataChanged={refreshData}
                    hideSubNav={false}
                  />
                </LazyModuleBoundary>
              )}
            </ModuleShell>
          );
        })()}

        {/* 4. USERS, ROLES & ACCESS (RBAC) */}
        {activeTab === 'users' && isAllowedTab('users') && (() => {
          const userTabs: ModuleSubTabItem[] = [
            { id: 'accounts', label: 'Users & Logins', icon: <Users className="w-3.5 h-3.5" />, badge: users.length },
            ...(isAllowedTab('authorizations')
              ? [{ id: 'authorizations', label: 'Role Access Matrix', icon: <Shield className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('privileges')
              ? [{ id: 'privileges', label: 'Privilege Matrix', icon: <Crown className="w-3.5 h-3.5" /> }]
              : []),
          ];
          return (
            <ModuleShell
              eyebrow="Administration · Security & RBAC"
              title="Users, Roles & Access Permissions"
              description="Manage user accounts, resolve pending password resets, configure institutional role access control (RBAC), and assign granular privileges."
              icon={<ShieldCheck className="w-5 h-5" />}
              accent="violet"
              tabs={userTabs}
              activeTab={userSubTab}
              onTabChange={(id) => setUserSubTab(id as UserSubTab)}
            >
              {userSubTab === 'authorizations' && isAllowedTab('authorizations') && (
                <LazyModuleBoundary name="Role Access Matrix">
                  <InstitutionalAccessControlMatrix />
                </LazyModuleBoundary>
              )}

              {userSubTab === 'privileges' && isAllowedTab('privileges') && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Crown className="w-4 h-4 text-amber-600" />
                        <span>Privilege &amp; Access Allocation Matrix</span>
                      </h4>
                      <p className="text-xs text-slate-500">
                        Assign cross-school access, hostel, meals, and grading controls per account
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search username or email..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                    <select
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value)}
                      className="px-3 py-2 text-xs border border-slate-200 rounded-lg text-slate-700"
                    >
                      <option value="all">All Roles</option>
                      <option value="superadmin">Superadmin</option>
                      <option value="admin">Administrator</option>
                      <option value="headteacher">Headteacher</option>
                      <option value="deputy_headteacher">Deputy Headteacher</option>
                      <option value="senior_teacher">Senior Teacher</option>
                      <option value="teacher">Teacher</option>
                      <option value="student">Student</option>
                      <option value="parent">Parent</option>
                    </select>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                          <th className="py-2.5 px-3">User Handle</th>
                          <th className="py-2.5 px-3">Role</th>
                          <th className="py-2.5 px-3">Multi-School</th>
                          <th className="py-2.5 px-3">Campus Services</th>
                          <th className="py-2.5 px-3">Marks</th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {users
                          .filter((u) => {
                            const q = userSearch.toLowerCase();
                            const matchesSearch =
                              (u.username || '').toLowerCase().includes(q) ||
                              (u.email || '').toLowerCase().includes(q);
                            const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
                            return matchesSearch && matchesRole;
                          })
                          .map((u) => {
                            const privs = dbStore.getUserPrivileges(u.id);
                            const canAssign = isSuperadmin || dbStore.canUserAssignPrivileges(currentUser);
                            return (
                              <tr key={u.id} className="hover:bg-slate-50/60">
                                <td className="py-2.5 px-3">
                                  <div className="font-mono font-bold text-slate-900">@{u.username}</div>
                                  <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
                                </td>
                                <td className="py-2.5 px-3 uppercase font-semibold text-slate-700">
                                  {u.role.replace(/_/g, ' ')}
                                </td>
                                <td className="py-2.5 px-3">
                                  {privs.can_manage_all_schools ? (
                                    <span className="text-emerald-700 font-semibold">Allowed</span>
                                  ) : (
                                    <span className="text-slate-400">Restricted</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-[11px] text-slate-600">
                                  Hostel: {privs.can_manage_hostel ? 'Yes' : 'No'} · Meals:{' '}
                                  {privs.can_manage_meal_cards ? 'Yes' : 'No'}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={
                                      privs.can_enter_marks ? 'text-emerald-700 font-semibold' : 'text-slate-400'
                                    }
                                  >
                                    {privs.can_enter_marks ? 'Enter Marks' : 'Read Only'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!canAssign) {
                                        flashAdminNotice('Only the Superadmin can modify user system privileges.');
                                        return;
                                      }
                                      setUserForPrivileges(u);
                                    }}
                                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <Shield className="w-3.5 h-3.5 text-violet-600" />
                                    <span>{canAssign ? 'Edit Privileges' : 'View'}</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {userSubTab === 'accounts' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">User Accounts &amp; Credentials</h4>
                      <p className="text-xs text-slate-500">
                        Create student or faculty logins, resolve password reset requests, and update user accounts
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddStudent(true)}
                        className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold cursor-pointer border border-indigo-200"
                      >
                        + New Student Login
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddTeacher(true)}
                        className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold cursor-pointer border border-emerald-200"
                      >
                        + New Employee Login
                      </button>
                    </div>
                  </div>

                  {(() => {
                    const pendingRequests: PasswordResetRequest[] = dbStore
                      .getPasswordResetRequests()
                      .filter((r) => r.status === 'pending');
                    if (pendingRequests.length === 0) return null;
                    const handleResolveReset = async (
                      reqItem: PasswordResetRequest,
                      action: 'approve' | 'reject'
                    ) => {
                      const tempPass = (resetTempPasswords[reqItem.request_id] || '').trim();
                      if (action === 'approve' && tempPass.length < 6) {
                        flashAdminNotice('Enter a temporary password (at least 6 characters) before approving.');
                        return;
                      }
                      setResetBusyId(reqItem.request_id);
                      try {
                        const apiRes = await apiClient.resolvePasswordResetRequest({
                          request_id: reqItem.request_id,
                          action,
                          new_password: action === 'approve' ? tempPass : undefined,
                        });
                        const reviewer = String(
                          currentUser?.privileges?.full_name || currentUser?.username || 'Administrator'
                        );
                        dbStore.resolvePasswordResetRequestLocal(
                          reqItem.request_id,
                          action,
                          action === 'approve' ? tempPass : undefined,
                          reviewer
                        );
                        refreshData();
                        flashAdminNotice(
                          apiRes.reachable
                            ? apiRes.message
                            : action === 'approve'
                            ? `Temporary password assigned for @${reqItem.username}.`
                            : `Reset request for @${reqItem.username} declined.`
                        );
                      } finally {
                        setResetBusyId(null);
                      }
                    };
                    return (
                      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-bold text-amber-950">
                          <span className="flex items-center gap-1.5">
                            <KeyRound className="w-4 h-4 text-amber-700" />
                            <span>Pending Password Reset Requests ({pendingRequests.length})</span>
                          </span>
                        </div>
                        <div className="space-y-2">
                          {pendingRequests.map((reqItem) => (
                            <div
                              key={reqItem.request_id}
                              className="p-3 bg-white border border-amber-200 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-mono font-bold text-slate-900">
                                  @{reqItem.username}{' '}
                                  <span className="text-[11px] font-sans uppercase text-indigo-700 ml-1">
                                    {reqItem.role}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {reqItem.target_student_name ? `Learner: ${reqItem.target_student_name} · ` : ''}
                                  {reqItem.reason || 'Forgot password'}
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <input
                                  type="text"
                                  placeholder="Temp password (6+ chars)"
                                  value={resetTempPasswords[reqItem.request_id] || ''}
                                  onChange={(e) =>
                                    setResetTempPasswords((prev) => ({
                                      ...prev,
                                      [reqItem.request_id]: e.target.value,
                                    }))
                                  }
                                  className="w-44 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono"
                                />
                                <button
                                  type="button"
                                  disabled={resetBusyId === reqItem.request_id}
                                  onClick={() => void handleResolveReset(reqItem, 'approve')}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-semibold text-[11px] cursor-pointer"
                                >
                                  Approve &amp; Set
                                </button>
                                <button
                                  type="button"
                                  disabled={resetBusyId === reqItem.request_id}
                                  onClick={() => void handleResolveReset(reqItem, 'reject')}
                                  className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-semibold text-[11px] cursor-pointer"
                                >
                                  Decline
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search by username, email, or linked name..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                    <select
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value)}
                      className="px-3 py-2 text-xs border border-slate-200 rounded-lg text-slate-700 font-medium"
                    >
                      <option value="all">All Roles</option>
                      <option value="superadmin">Superadmin</option>
                      <option value="admin">Administrator</option>
                      <option value="headteacher">Headteacher</option>
                      <option value="deputy_headteacher">Deputy Headteacher</option>
                      <option value="senior_teacher">Senior Teacher / HOD</option>
                      <option value="teacher">Teacher</option>
                      <option value="student">Student</option>
                      <option value="parent">Parent</option>
                    </select>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                          <th className="py-2.5 px-3">Username</th>
                          <th className="py-2.5 px-3">Linked Profile</th>
                          <th className="py-2.5 px-3">Role</th>
                          <th className="py-2.5 px-3">Email</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {users
                          .filter((u) => {
                            const matchedStudent = students.find((s) => s.user_id === u.id);
                            const matchedTeacher = teachers.find((t) => t.user_id === u.id);
                            const displayName = matchedStudent
                              ? `${matchedStudent.first_name} ${matchedStudent.last_name}`
                              : matchedTeacher
                              ? `${matchedTeacher.first_name} ${matchedTeacher.last_name}`
                              : u.username;
                            const q = userSearch.toLowerCase();
                            const matchesSearch =
                              (u.username || '').toLowerCase().includes(q) ||
                              (u.email || '').toLowerCase().includes(q) ||
                              displayName.toLowerCase().includes(q);
                            const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
                            return matchesSearch && matchesRole;
                          })
                          .map((u) => {
                            const matchedStudent = students.find((s) => s.user_id === u.id);
                            const matchedTeacher = teachers.find((t) => t.user_id === u.id);
                            const displayName = matchedStudent
                              ? `${matchedStudent.first_name} ${matchedStudent.last_name}`
                              : matchedTeacher
                              ? `${matchedTeacher.first_name} ${matchedTeacher.last_name}`
                              : u.username.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
                            const canAssign = isSuperadmin || dbStore.canUserAssignPrivileges(currentUser);
                            return (
                              <tr key={u.id} className="hover:bg-slate-50/60">
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-900">@{u.username}</td>
                                <td className="py-2.5 px-3 font-medium text-slate-800">
                                  {displayName}
                                  {matchedStudent && (
                                    <span className="text-[10px] text-slate-400 ml-1">
                                      ({matchedStudent.admission_no})
                                    </span>
                                  )}
                                  {matchedTeacher && (
                                    <span className="text-[10px] text-slate-400 ml-1">
                                      ({matchedTeacher.subject})
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 text-[10px] font-bold uppercase">
                                    {u.role.replace(/_/g, ' ')}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-600">{u.email}</td>
                                <td className="py-2.5 px-3 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!canAssign) {
                                          flashAdminNotice('Only the Superadmin can assign or modify user privileges.');
                                          return;
                                        }
                                        setUserForPrivileges(u);
                                      }}
                                      className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer"
                                    >
                                      Privileges
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (matchedStudent) {
                                          setStudentToEdit(matchedStudent);
                                        } else if (matchedTeacher) {
                                          setTeacherToEdit(matchedTeacher);
                                        } else {
                                          setUserToEdit(u);
                                        }
                                      }}
                                      className="p-1.5 text-slate-500 hover:text-indigo-600 rounded cursor-pointer"
                                      title="Edit User"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const res = dbStore.deleteUser(u.id);
                                        if (res.success) refreshData();
                                        flashAdminNotice(res.message);
                                      }}
                                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                      title="Delete User"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </ModuleShell>
          );
        })()}

        {/* 5. CAMPUSES, SYSTEM SETTINGS & AUDIT LOGS */}
        {activeTab === 'settings' && (isAllowedTab('settings') || isAllowedTab('database') || isAllowedTab('campuses') || isAllowedTab('audit_logs')) && (() => {
          const settingTabs: ModuleSubTabItem[] = [
            ...(isAllowedTab('settings') || isAllowedTab('database')
              ? [{ id: 'identity', label: 'System, Layout & MySQL', icon: <Sliders className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('campuses')
              ? [{ id: 'campuses', label: 'Multi-School Campuses', icon: <Building2 className="w-3.5 h-3.5" />, badge: campusesCount }]
              : []),
            ...(isAllowedTab('audit_logs')
              ? [{ id: 'audit_logs', label: 'Security Audit Logs', icon: <History className="w-3.5 h-3.5" /> }]
              : []),
          ];
          const activeSettingsTab = settingTabs.some((t) => t.id === settingsHubSubTab)
            ? settingsHubSubTab
            : (settingTabs[0]?.id as SettingsHubSubTab) || 'identity';
          return (
            <ModuleShell
              eyebrow="Administration · Infrastructure & Branches"
              title="Campuses, System Settings & Audit"
              description="Configure school identity, report card templates, grading policies, MySQL database backups, multi-school campuses, and system audit trails."
              icon={<Sliders className="w-5 h-5" />}
              accent="indigo"
              tabs={settingTabs}
              activeTab={activeSettingsTab}
              onTabChange={(id) => setSettingsHubSubTab(id as SettingsHubSubTab)}
            >
              <LazyModuleBoundary name="System Settings">
                {activeSettingsTab === 'identity' && (isAllowedTab('settings') || isAllowedTab('database')) && (
                  <SystemSettingsModule initialSection={settingsInitialSection} onDatabaseChanged={refreshData} />
                )}
                {activeSettingsTab === 'campuses' && isAllowedTab('campuses') && <MultiCampusManagementModule />}
                {activeSettingsTab === 'audit_logs' && isAllowedTab('audit_logs') && <AuditLogsModule />}
              </LazyModuleBoundary>
            </ModuleShell>
          );
        })()}

        {/* 6. CLASSES, SECTIONS & SUBJECTS HUB */}
        {activeTab === 'classes_subjects_hub' && isAllowedTab('classes_subjects_hub') && (() => {
          const csTabs: ModuleSubTabItem[] = [
            ...(isAllowedTab('classes')
              ? [{ id: 'classes', label: 'Classes & Streams', icon: <School className="w-3.5 h-3.5" />, badge: classes.length }]
              : []),
            ...(isAllowedTab('sections')
              ? [{ id: 'sections', label: 'Sections & HODs', icon: <Layers className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('structure')
              ? [{ id: 'hierarchy', label: 'Batch Hierarchy', icon: <Calendar className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('subjects')
              ? [{ id: 'subjects', label: 'Subject Catalog', icon: <BookOpen className="w-3.5 h-3.5" />, badge: subjectsCount }]
              : []),
            ...(isAllowedTab('subject_allocation')
              ? [{ id: 'allocations', label: 'Subject Allocations', icon: <BookMarked className="w-3.5 h-3.5" /> }]
              : []),
          ];
          const activeCsTab = csTabs.some((t) => t.id === classesSubjectsSubTab)
            ? classesSubjectsSubTab
            : (csTabs[0]?.id as ClassesSubjectsSubTab) || 'classes';
          return (
            <ModuleShell
              eyebrow="Academics · Structure & Catalog"
              title="Classes, Sections & Subjects"
              description="Organize ECE, Primary, and Secondary class cohorts, school divisions, academic batch trees, curriculum subjects, and teacher allocations."
              icon={<Layers className="w-5 h-5" />}
              accent="blue"
              tabs={csTabs}
              activeTab={activeCsTab}
              onTabChange={(id) => setClassesSubjectsSubTab(id as ClassesSubjectsSubTab)}
            >
              {activeCsTab === 'sections' && (
                <LazyModuleBoundary name="School Sections">
                  <SchoolSectionsModule
                    userRole="admin"
                    onOpenSectionClasses={(code) => {
                      const div = code.toUpperCase().includes('ECE')
                        ? 'ECE'
                        : code.toUpperCase().includes('PRI')
                        ? 'PRIMARY'
                        : 'SECONDARY';
                      setClassDivisionFilter(div);
                      setClassesSubjectsSubTab('classes');
                    }}
                    onOpenSectionMaterials={(code) => {
                      const div = code.toUpperCase().includes('ECE')
                        ? 'ECE'
                        : code.toUpperCase().includes('PRI')
                        ? 'PRIMARY'
                        : 'SECONDARY';
                      setMaterialsSectionDivision(div);
                      setMaterialsClassId(0);
                      navigateAdminTab('materials');
                    }}
                  />
                </LazyModuleBoundary>
              )}

              {activeCsTab === 'hierarchy' && (
                <LazyModuleBoundary name="Batch Hierarchy">
                  <AcademicHierarchyModule
                    userRole="admin"
                    onOpenClassMaterials={(cId) => {
                      const cls = classes.find((c) => c.class_id === cId);
                      setMaterialsSectionDivision(cls ? dbStore.getClassDivision(cls) : 'ALL');
                      setMaterialsClassId(cId);
                      navigateAdminTab('materials');
                    }}
                  />
                </LazyModuleBoundary>
              )}

              {activeCsTab === 'subjects' && (
                <LazyModuleBoundary name="Subject Catalog">
                  <SubjectManagementModule initialSubView="catalogue" />
                </LazyModuleBoundary>
              )}
              {activeCsTab === 'allocations' && (
                <LazyModuleBoundary name="Subject Allocations">
                  <SubjectManagementModule initialSubView="allocations" />
                </LazyModuleBoundary>
              )}

              {activeCsTab === 'classes' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">Class Cohorts</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDeletedClassRecovery(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                          <span>Recover Deleted Class</span>
                          {(() => {
                            const archivedCount = dbStore.getDeletedClasses().length;
                            const activeIdSet = new Set(classes.map((cls) => cls.class_id));
                            const unassignedCount = activeStudents.filter(
                              (st) => st.class_id === null || st.class_id === undefined || !activeIdSet.has(st.class_id)
                            ).length;
                            const badgeTotal = archivedCount > 0 ? archivedCount : unassignedCount;
                            return badgeTotal > 0 ? (
                              <span className="px-1.5 py-0.2 rounded bg-amber-200 text-amber-950 font-mono text-[10px]">
                                {badgeTotal}
                              </span>
                            ) : null;
                          })()}
                        </button>
                        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                          {(['ALL', 'ECE', 'PRIMARY', 'SECONDARY'] as const).map((div) => (
                            <button
                              key={div}
                              type="button"
                              onClick={() => setClassDivisionFilter(div)}
                              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                                classDivisionFilter === div ? 'bg-blue-600 text-white' : 'text-slate-600'
                              }`}
                            >
                              {div === 'ALL' ? 'All Sections' : div}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {classes
                        .filter(
                          (c) => classDivisionFilter === 'ALL' || dbStore.getClassDivision(c) === classDivisionFilter
                        )
                        .map((c) => {
                          const classSubs = dbStore.getClassSubjects(c.class_id);
                          const div = dbStore.getClassDivision(c);
                          const classPupils = activeStudents.filter((s) => s.class_id === c.class_id);
                          return (
                            <div
                              key={c.class_id}
                              className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col justify-between gap-3"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                  <span className="text-sm font-bold text-slate-900">
                                    {c.class_name} ({c.section})
                                  </span>
                                  <span className="px-2 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-800 text-[10px] font-bold uppercase">
                                    {div}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-600 space-y-0.5 tabular-nums">
                                  <div>Room: {c.room_number || 'Main Block'}</div>
                                  <div>
                                    Enrolled: <strong>{classPupils.length}</strong> / {c.capacity} learners
                                  </div>
                                  <div>Subjects assigned: {classSubs.length}</div>
                                </div>
                              </div>

                              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5 text-xs">
                                <button
                                  type="button"
                                  onClick={() => setClassToEdit(c)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const availableSubjects = dbStore.getSubjectsForDivision(div);
                                    const compatibleTeachers = teachers.filter(
                                      (t) =>
                                        !t.section_division ||
                                        t.section_division === 'ALL' ||
                                        t.section_division === div
                                    );
                                    setClassSubName(availableSubjects[0]?.name || '__CUSTOM__');
                                    setClassSubCustomName('');
                                    setClassSubTeacherId(compatibleTeachers[0]?.teacher_id || '');
                                    setClassSubIsElective(false);
                                    setClassForSubjects(c);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-semibold cursor-pointer"
                                >
                                  Subjects ({classSubs.length})
                                </button>
                                {isAllowedTab('students') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRosterDivisionFilter(div);
                                      setClassFilter(String(c.class_id));
                                      setStudentViewMode('flat');
                                      navigateAdminTab('students');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold cursor-pointer"
                                  >
                                    Pupils
                                  </button>
                                )}
                                {pendingDeleteClassId === c.class_id ? (
                                  <span className="inline-flex items-center gap-1 ml-auto">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const delRes = dbStore.deleteClass(c.class_id);
                                        setPendingDeleteClassId(null);
                                        refreshData();
                                        flashAdminNotice(delRes.message);
                                      }}
                                      className="px-2 py-1 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteClassId(null)}
                                      className="px-2 py-1 border border-slate-200 rounded text-[10px] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteClassId(c.class_id)}
                                    className="ml-auto p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                    title="Delete Class"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">Create Class / Stream</h4>
                      <p className="text-xs text-slate-500">Add a new grade or stream cohort</p>
                    </div>
                    <form onSubmit={handleCreateClass} className="space-y-3 text-xs">
                      <div>
                        <label className="block text-slate-700 font-medium mb-1">School Section *</label>
                        <select
                          value={newClassDivision}
                          onChange={(e) => setNewClassDivision(e.target.value as SectionDivision)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                        >
                          <option value="ECE">ECE (Early Childhood)</option>
                          <option value="PRIMARY">PRIMARY (Grades 1–7)</option>
                          <option value="SECONDARY">SECONDARY (Grades 8–12 / Forms)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-1">Class Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Grade 11"
                          value={newClassName}
                          onChange={(e) => setNewClassName(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-1">Stream / Section *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Science A"
                          value={newClassSection}
                          onChange={(e) => setNewClassSection(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-slate-700 font-medium mb-1">Room</label>
                          <input
                            type="text"
                            placeholder="Room 302"
                            value={newClassRoom}
                            onChange={(e) => setNewClassRoom(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-700 font-medium mb-1">Capacity</label>
                          <input
                            type="number"
                            value={newClassCapacity}
                            onChange={(e) => setNewClassCapacity(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg cursor-pointer"
                      >
                        Create Class
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </ModuleShell>
          );
        })()}

        {/* 7. EXAMINATIONS, GRADEBOOK & CBT HUB */}
        {activeTab === 'exams_hub' && isAllowedTab('exams_hub') && (() => {
          const examTabs: ModuleSubTabItem[] = [
            ...(isAllowedTab('exams')
              ? [{ id: 'grading', label: 'Gradebook & Marks', icon: <ClipboardList className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('exams_setup')
              ? [{ id: 'setup', label: 'Exam Setup', icon: <Calendar className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('grading_system')
              ? [{ id: 'grading_system', label: 'Grading Policies', icon: <Sliders className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('exams_preview')
              ? [{ id: 'preview_editor', label: 'Report Cards', icon: <Printer className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('exam_results')
              ? [{ id: 'locks', label: 'Publish & Locks', icon: <Award className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('online_cbt')
              ? [{ id: 'online_cbt', label: 'Online CBT Exams', icon: <Laptop className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('student_performance')
              ? [{ id: 'analytics', label: 'Performance Analytics', icon: <TrendingUp className="w-3.5 h-3.5" /> }]
              : []),
          ];
          const activeExamTab = examTabs.some((t) => t.id === examsHubSubTab)
            ? examsHubSubTab
            : (examTabs[0]?.id as ExamsHubSubTab) || 'grading';
          return (
            <ModuleShell
              eyebrow="Academics · Assessment & Evaluation"
              title="Examinations, Gradebook & CBT"
              description="Schedule exams, record learner marks, configure Zambian/Cambridge grading scales, edit live report cards, manage CBT exams, and review academic performance."
              icon={<ClipboardList className="w-5 h-5" />}
              accent="indigo"
              tabs={examTabs}
              activeTab={activeExamTab}
              onTabChange={(id) => setExamsHubSubTab(id as ExamsHubSubTab)}
            >
              <LazyModuleBoundary name="Exams & Assessment">
                {activeExamTab === 'grading_system' && <GradingSystemHubModule />}
                {activeExamTab === 'online_cbt' && <OnlineExamManagerModule userRole="admin" />}
                {activeExamTab !== 'grading_system' && activeExamTab !== 'online_cbt' && (
                  <ExamManagementModule
                    userRole="admin"
                    initialSubTab={
                      activeExamTab === 'setup'
                        ? 'setup'
                        : activeExamTab === 'preview_editor'
                        ? 'preview_editor'
                        : activeExamTab === 'locks'
                        ? 'locks'
                        : activeExamTab === 'analytics'
                        ? 'analytics'
                        : 'grading'
                    }
                  />
                )}
              </LazyModuleBoundary>
            </ModuleShell>
          );
        })()}

        {/* 8. CURRICULUM, SYLLABUS & ASSIGNMENTS HUB (Already wraps ModuleShell with 5 submodules) */}
        {activeTab === 'curriculum' && (
          <LazyModuleBoundary name="Curriculum & Syllabus Hub">
            <CurriculumManagementHubModule
              initialSubTab={curriculumSubTab}
              classes={classes}
              currentUserName={currentUser?.username || 'Administration'}
              assignmentsTypeFilter={assignmentsTypeFilter}
              materialsClassId={materialsClassId}
              materialsSectionDivision={materialsSectionDivision}
            />
          </LazyModuleBoundary>
        )}

        {/* 9. TIMETABLE & ACADEMIC PLANNING HUB */}
        {activeTab === 'timetable_calendar_hub' && isAllowedTab('timetable_calendar_hub') && (() => {
          const ttTabs: ModuleSubTabItem[] = [
            ...(isAllowedTab('timetable')
              ? [{ id: 'timetable', label: 'Class Timetables', icon: <Clock className="w-3.5 h-3.5" /> }]
              : []),
            ...(isAllowedTab('academic_years')
              ? [{ id: 'academic_years', label: 'Academic Years & Terms', icon: <Calendar className="w-3.5 h-3.5" />, badge: activeAcademicYear.year_name }]
              : []),
            ...(isAllowedTab('academic_planning')
              ? [{ id: 'calendar', label: 'Academic Calendar', icon: <CalendarCheck className="w-3.5 h-3.5" /> }]
              : []),
          ];
          const activeTtTab = ttTabs.some((t) => t.id === timetableCalendarSubTab)
            ? timetableCalendarSubTab
            : (ttTabs[0]?.id as TimetableCalendarSubTab) || 'timetable';
          return (
            <ModuleShell
              eyebrow="Academics · Scheduling & Terms"
              title="Timetable & Academic Planning"
              description="Configure weekly class period timetables, academic year terms, opening dates, and term-wide school events."
              icon={<Clock className="w-5 h-5" />}
              accent="sky"
              tabs={ttTabs}
              activeTab={activeTtTab}
              onTabChange={(id) => setTimetableCalendarSubTab(id as TimetableCalendarSubTab)}
            >
              <LazyModuleBoundary name="Timetable & Academic Planning">
                {activeTtTab === 'timetable' && isAllowedTab('timetable') && <TimetableManagementModule userRole="admin" />}
                {activeTtTab === 'academic_years' && isAllowedTab('academic_years') && (
                  <AcademicYearsAndTermsModule initialSubView="years" />
                )}
                {activeTtTab === 'calendar' && isAllowedTab('academic_planning') && (
                  <AcademicYearsAndTermsModule initialSubView="calendar" />
                )}
              </LazyModuleBoundary>
            </ModuleShell>
          );
        })()}

        {/* 10. FINANCE, FEES & PAYROLL HUB */}
        {activeTab === 'finance' && isAllowedTab('finance') && (
          <LazyModuleBoundary name="Finance, Fees & Payroll">
            <FinancialManagementModule
              section={financeSectionTab}
              onSelectSection={(sec) => setFinanceSectionTab(sec)}
            />
          </LazyModuleBoundary>
        )}

        {/* 11. CAMPUS SERVICES & STUDENT OPERATIONS HUB */}
        {activeTab === 'campus_services_hub' && (() => {
          const opsTabs: ModuleSubTabItem[] = [
            { id: 'attendance', label: 'Daily Attendance', icon: <CalendarCheck className="w-3.5 h-3.5" /> },
            { id: 'clinic', label: 'Clinic & Sickbay', icon: <HeartPulse className="w-3.5 h-3.5" /> },
            { id: 'gate_security', label: 'Gate, Pickup & RFID', icon: <ScanLine className="w-3.5 h-3.5" /> },
            ...(isAllowedTab('store_pos') ? [{ id: 'store_pos', label: 'Store POS & Procurement', icon: <ShoppingBag className="w-3.5 h-3.5" /> }] : []),
            { id: 'discipline', label: 'Discipline & Conduct', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
            { id: 'library', label: 'Library', icon: <BookOpen className="w-3.5 h-3.5" /> },
            ...(isAllowedTab('hostel') ? [{ id: 'hostel', label: 'Hostel & Boarding', icon: <Bed className="w-3.5 h-3.5" /> }] : []),
            ...(isAllowedTab('meals') ? [{ id: 'meals', label: 'Meal Cards', icon: <UtensilsCrossed className="w-3.5 h-3.5" /> }] : []),
            ...(isAllowedTab('transport') ? [{ id: 'transport', label: 'Transport & Fleet', icon: <Bus className="w-3.5 h-3.5" /> }] : []),
            { id: 'inventory', label: 'Inventory & Assets', icon: <Package className="w-3.5 h-3.5" /> },
          ];
          const activeOpsTab = opsTabs.some((t) => t.id === campusServicesSubTab)
            ? campusServicesSubTab
            : (opsTabs[0]?.id as CampusServicesSubTab) || 'attendance';

          const classStudents = activeStudents.filter((s) => s.class_id === attClassId);
          const allAtt = dbStore.getAttendance();
          const saveAdminAttendance = () => {
            const batch = classStudents.map((st) => {
              const draft = attDraft[st.student_id];
              const existing = allAtt.find((a) => a.student_id === st.student_id && a.date === attDate);
              return {
                student_id: st.student_id,
                status: draft?.status || existing?.status || ('present' as AttendanceStatus),
                remarks: draft?.remarks ?? existing?.remarks ?? '',
              };
            });
            dbStore.recordAttendanceBatch(batch, attDate);
            setAttDraft({});
            refreshData();
            flashAdminNotice(`Saved attendance register for ${classStudents.length} learners on ${attDate}.`);
          };

          return (
            <ModuleShell
              eyebrow="Campus Operations · Student Care"
              title="Attendance, Conduct & Campus Operations"
              description="Track daily student attendance, behavioral conduct, library books, hostel boarding, cafeteria meal cards, transport routes, and school inventory."
              icon={<CalendarCheck className="w-5 h-5" />}
              accent="amber"
              tabs={opsTabs}
              activeTab={activeOpsTab}
              onTabChange={(id) => setCampusServicesSubTab(id as CampusServicesSubTab)}
            >
              {activeOpsTab === 'attendance' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">Student Attendance Register</h3>
                      <p className="text-xs text-slate-500">Review, record, and export daily and monthly attendance summaries</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <select
                        value={attClassId}
                        onChange={(e) => {
                          setAttClassId(Number(e.target.value));
                          setAttDraft({});
                        }}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-800 font-semibold"
                      >
                        {classes.map((c) => (
                          <option key={c.class_id} value={c.class_id}>
                            {c.class_name} ({c.section})
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={attDate}
                        onChange={(e) => {
                          setAttDate(e.target.value);
                          if (e.target.value) setAttMonth(e.target.value.slice(0, 7));
                          setAttDraft({});
                        }}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-800 font-mono"
                      />
                      {attViewMode === 'daily' && (
                        <button
                          type="button"
                          onClick={saveAdminAttendance}
                          className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold cursor-pointer"
                        >
                          Save Register
                        </button>
                      )}
                    </div>
                  </div>

                  <LazyModuleBoundary name="Attendance Summary Toolbar" compact>
                    <StudentAttendanceSummaryToolbar
                      classId={attClassId}
                      classes={classes}
                      students={activeStudents}
                      attendanceRecords={allAtt}
                      selectedDate={attDate}
                      selectedMonth={attMonth}
                      onChangeMonth={setAttMonth}
                      viewMode={attViewMode}
                      onChangeViewMode={setAttViewMode}
                      allowAllClasses
                      liveOverrides={attDraft}
                      onNotify={(msg) => flashAdminNotice(msg)}
                    />
                  </LazyModuleBoundary>

                  {attViewMode === 'daily' &&
                    (classStudents.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500 border border-slate-200 rounded-lg">
                        No active students enrolled in this class.
                      </div>
                    ) : (
                      <div className="overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                              <th className="py-2 px-3">Admission No</th>
                              <th className="py-2 px-3">Learner</th>
                              <th className="py-2 px-3 text-center">Status</th>
                              <th className="py-2 px-3">Remarks</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {classStudents.map((st) => {
                              const existing = allAtt.find((a) => a.student_id === st.student_id && a.date === attDate);
                              const currentStatus: AttendanceStatus = attDraft[st.student_id]?.status || existing?.status || 'present';
                              const currentRemarks = attDraft[st.student_id]?.remarks ?? existing?.remarks ?? '';
                              return (
                                <tr key={st.student_id} className="hover:bg-slate-50/50">
                                  <td className="py-2.5 px-3 font-mono text-slate-600">{st.admission_no}</td>
                                  <td className="py-2.5 px-3 font-semibold text-slate-900">
                                    {st.first_name} {st.last_name}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="flex items-center justify-center gap-1">
                                      {(['present', 'absent', 'late', 'excused'] as AttendanceStatus[]).map((statusVal) => (
                                        <button
                                          key={statusVal}
                                          type="button"
                                          onClick={() =>
                                            setAttDraft((prev) => ({
                                              ...prev,
                                              [st.student_id]: { status: statusVal, remarks: currentRemarks },
                                            }))
                                          }
                                          className={`px-2 py-1 rounded text-[11px] font-semibold uppercase cursor-pointer ${
                                            currentStatus === statusVal
                                              ? statusVal === 'present'
                                                ? 'bg-emerald-600 text-white'
                                                : statusVal === 'absent'
                                                ? 'bg-rose-600 text-white'
                                                : 'bg-amber-600 text-white'
                                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                          }`}
                                        >
                                          {statusVal}
                                        </button>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <input
                                      type="text"
                                      value={currentRemarks}
                                      onChange={(e) =>
                                        setAttDraft((prev) => ({
                                          ...prev,
                                          [st.student_id]: { status: currentStatus, remarks: e.target.value },
                                        }))
                                      }
                                      placeholder="Optional remarks..."
                                      className="w-full px-2.5 py-1 border border-slate-200 rounded text-xs"
                                    />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ))}
                </div>
              )}

              <LazyModuleBoundary name="Campus Services">
                {activeOpsTab === 'clinic' && <ClinicSickbayModule />}
                {activeOpsTab === 'gate_security' && <GateVisitorAndRfidModule />}
                {activeOpsTab === 'store_pos' && isAllowedTab('store_pos') && <SchoolStorePosProcurementModule />}
                {activeOpsTab === 'discipline' && <DisciplineManagementModule userRole="admin" />}
                {activeOpsTab === 'library' && <LibraryManagementModule userRole="admin" />}
                {activeOpsTab === 'hostel' && isAllowedTab('hostel') && <HostelManagementModule />}
                {activeOpsTab === 'meals' && isAllowedTab('meals') && <MealCardsModule />}
                {activeOpsTab === 'transport' && isAllowedTab('transport') && <TransportManagementModule />}
                {activeOpsTab === 'inventory' && <OtherServicesHubModule section="inventory" userRole="admin" />}
              </LazyModuleBoundary>
            </ModuleShell>
          );
        })()}

        {/* 12. REPORTS & ANALYTICS CENTRE */}
        {activeTab === 'reports_centre' && (
          <ModuleShell
            eyebrow="Reporting · Batch PDFs & Exports"
            title="Reports & Analytics Centre"
            description="Generate batch report cards, printable student IDs, attendance registers, financial ledgers, and detailed CSV spreadsheet exports."
            icon={<BarChart3 className="w-5 h-5" />}
            accent="indigo"
          >
            <LazyModuleBoundary name="Reports & Analytics Centre">
              <ReportsCentreModule
                onOpenIDCards={() => setShowPrintableIDCards(true)}
                onNavigateTab={navigateAdminTab}
              />
            </LazyModuleBoundary>
          </ModuleShell>
        )}

        {/* 13. LIVE CLASSROOM & WHITEBOARD */}
        {activeTab === 'live_lessons' && isAllowedTab('live_lessons') && (
          <ModuleShell
            eyebrow="Live Teaching · Real-Time Video"
            title="Live Classroom & Interactive Whiteboard"
            description="Host live interactive video lessons, draw on shared classroom whiteboards, and monitor class attendance in real time."
            icon={<Video className="w-5 h-5" />}
            accent="rose"
          >
            <LazyModuleBoundary name="Live Video Lessons">
              <LiveVideoLessonsModule
                userRole="admin"
                initialView={liveInitialView}
              />
            </LazyModuleBoundary>
          </ModuleShell>
        )}

        {/* 14. NOTICES, GALLERY & COMMUNICATION HUB */}
        {activeTab === 'communication' && (
          <ModuleShell
            eyebrow="Communication · Campus Outreach"
            title="Notices, Gallery & Communication Suite"
            description="Publish school circulars on the notice board, curate campus event albums, and run bulk SMS, email alerts, polls, and staff tasks."
            icon={<MessageSquareText className="w-5 h-5" />}
            accent="sky"
            tabs={[
              { id: 'notices', label: 'Notice Board & Circulars', icon: <Bell className="w-3.5 h-3.5" /> },
              { id: 'gallery', label: 'School Photo Gallery', icon: <ImageIcon className="w-3.5 h-3.5" /> },
              { id: 'comm_suite', label: 'SMS, Email, Messaging & Tasks', icon: <MessageSquareText className="w-3.5 h-3.5" /> },
            ]}
            activeTab={commHubSubTab}
            onTabChange={(id) => setCommHubSubTab(id as CommHubSubTab)}
          >
            <LazyModuleBoundary name="Communication Tools">
              {commHubSubTab === 'notices' && <NoticeBoardModule />}
              {commHubSubTab === 'gallery' && <OtherServicesHubModule section="gallery" userRole="admin" />}
              {commHubSubTab === 'comm_suite' && (
                <CommunicationCollaborationModule
                  initialModule={commSuiteInitialTab}
                  onDataChanged={refreshData}
                  hideSubNav={false}
                />
              )}
            </LazyModuleBoundary>
          </ModuleShell>
        )}
      </div>

      {/* Modals */}
      {showAddStudent && (
        <LazyModuleBoundary name="Enroll Student" modal>
          <AddStudentModal
            classes={classes}
            parents={dbStore.getUsers().filter((u) => u.role === 'parent')}
            onClose={() => setShowAddStudent(false)}
            onAdded={refreshData}
          />
        </LazyModuleBoundary>
      )}
      {showAddTeacher && (
        <LazyModuleBoundary name="Register Employee" modal>
          <AddTeacherModal onClose={() => setShowAddTeacher(false)} onAdded={refreshData} />
        </LazyModuleBoundary>
      )}
      {showBulkImport && (
        <LazyModuleBoundary name="Bulk Upload Hub" modal>
          <BulkUploadHubModal
            initialTab={bulkHubTab}
            defaultClassId={bulkDefaultClassId}
            onClose={() => {
              setShowBulkImport(false);
              setBulkDefaultClassId(undefined);
            }}
            onSuccess={(msg) => {
              refreshData();
              flashAdminNotice(msg);
            }}
          />
        </LazyModuleBoundary>
      )}
      {studentToEdit && (
        <LazyModuleBoundary name="Edit Student" modal>
          <EditStudentModal
            student={studentToEdit}
            classes={classes}
            parents={users.filter((u) => u.role === 'parent')}
            onClose={() => setStudentToEdit(null)}
            onUpdated={() => {
              refreshData();
              flashAdminNotice(`Student ${studentToEdit.first_name} ${studentToEdit.last_name} updated.`);
            }}
            onDeleted={() => {
              refreshData();
              flashAdminNotice('Student removed from system.');
            }}
          />
        </LazyModuleBoundary>
      )}
      {teacherToEdit && (
        <LazyModuleBoundary name="Edit Employee" modal>
          <EditTeacherModal
            teacher={teacherToEdit}
            onClose={() => setTeacherToEdit(null)}
            onUpdated={() => {
              refreshData();
              flashAdminNotice(`Employee ${teacherToEdit.first_name} ${teacherToEdit.last_name} updated.`);
            }}
            onDeleted={() => {
              refreshData();
              flashAdminNotice('Employee record removed.');
            }}
          />
        </LazyModuleBoundary>
      )}
      {classToEdit && (
        <LazyModuleBoundary name="Edit Class" modal>
          <EditClassModal
            schoolClass={classToEdit}
            teachers={teachers}
            batches={dbStore.getBatches()}
            onClose={() => setClassToEdit(null)}
            onUpdated={() => {
              refreshData();
              flashAdminNotice(`Class ${classToEdit.class_name} updated.`);
            }}
            onDeleted={() => {
              refreshData();
              flashAdminNotice('Class deleted and archived for recovery.');
            }}
          />
        </LazyModuleBoundary>
      )}
      {showDeletedClassRecovery && (
        <LazyModuleBoundary name="Recover Deleted Class" modal>
          <DeletedClassRecoveryModal
            onClose={() => setShowDeletedClassRecovery(false)}
            onRecovered={(msg) => {
              refreshData();
              flashAdminNotice(msg);
            }}
          />
        </LazyModuleBoundary>
      )}
      {userToEdit && (
        <LazyModuleBoundary name="Edit User Account" modal>
          <EditUserModal
            user={userToEdit}
            onClose={() => setUserToEdit(null)}
            onUpdated={() => {
              refreshData();
              flashAdminNotice(`User account @${userToEdit.username} updated.`);
            }}
            onDeleted={() => {
              refreshData();
              flashAdminNotice('User account deleted.');
            }}
          />
        </LazyModuleBoundary>
      )}
      {userForPrivileges && (
        <LazyModuleBoundary name="User Privileges" modal>
          <EditUserPrivilegesModal
            user={userForPrivileges}
            onClose={() => setUserForPrivileges(null)}
            onUpdated={() => {
              refreshData();
              flashAdminNotice(`System privileges updated for @${userForPrivileges.username}.`);
            }}
          />
        </LazyModuleBoundary>
      )}
      {teacherForRestrictions && (
        <LazyModuleBoundary name="Teacher Access Controls" modal>
          <RestrictTeacherModal
            teacher={teacherForRestrictions}
            onClose={() => setTeacherForRestrictions(null)}
            onUpdated={() => {
              refreshData();
              flashAdminNotice(
                `Permissions updated for ${teacherForRestrictions.first_name} ${teacherForRestrictions.last_name}.`
              );
            }}
          />
        </LazyModuleBoundary>
      )}
      {showPrintableIDCards && (
        <LazyModuleBoundary name="Printable ID Cards" modal>
          <PrintableIDCardsModal onClose={() => setShowPrintableIDCards(false)} />
        </LazyModuleBoundary>
      )}
      {transcriptStudent && (
        <LazyModuleBoundary name="Printable Report Card" modal>
          <PrintableReportCardModal
            student={transcriptStudent}
            onClose={() => setTranscriptStudent(null)}
          />
        </LazyModuleBoundary>
      )}

      {/* Per-Class Compulsory / Elective Subjects Modal */}
      {classForSubjects && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-slate-200 p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Class Subjects · {classForSubjects.class_name} ({classForSubjects.section})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Manage compulsory and elective subjects allocated to this class
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClassForSubjects(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const subs = dbStore.getClassSubjects(classForSubjects.class_id);
              return (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
                  {subs.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      No subjects assigned to this class yet.
                    </div>
                  ) : (
                    subs.map((sub) => (
                      <div key={sub.id} className="p-3 bg-white flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-bold text-slate-900">
                            {sub.name}{' '}
                            <span className="font-mono text-[10px] text-slate-500">({sub.code})</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {sub.is_elective ? 'Elective' : 'Compulsory'} ·{' '}
                            {sub.teacher_name || 'Department Assigned'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.setClassSubjectType(
                                classForSubjects.class_id,
                                sub.name,
                                !sub.is_elective
                              );
                              refreshData();
                            }}
                            className="px-2.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold cursor-pointer"
                          >
                            Make {sub.is_elective ? 'Compulsory' : 'Elective'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.removeSubjectFromClass(classForSubjects.class_id, sub.name);
                              refreshData();
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Remove subject"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              );
            })()}

            {(() => {
              const modalDiv = dbStore.getClassDivision(classForSubjects);
              const divisionSubjects = dbStore.getSubjectsForDivision(modalDiv);
              const allCatalogSubjects = dbStore.getSubjects();
              const selectableSubjects = divisionSubjects;
              const compatibleTeachers = teachers.filter(
                (t) =>
                  !t.section_division ||
                  t.section_division === 'ALL' ||
                  t.section_division === modalDiv
              );
              return (
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 text-[11px] uppercase">
                      Assign Subject to {classForSubjects.class_name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-bold uppercase text-indigo-700">
                      {modalDiv} Curriculum Only
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={
                        classSubName === '__CUSTOM__' ||
                        selectableSubjects.some((s) => s.name === classSubName)
                          ? classSubName
                          : selectableSubjects[0]?.name || '__CUSTOM__'
                      }
                      onChange={(e) => setClassSubName(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                    >
                      {selectableSubjects.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                      <option value="__CUSTOM__">+ Custom Subject...</option>
                    </select>
                    <select
                      value={classSubTeacherId}
                      onChange={(e) =>
                        setClassSubTeacherId(e.target.value ? Number(e.target.value) : '')
                      }
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">-- Teacher (Optional) --</option>
                      {compatibleTeachers.map((t) => (
                        <option key={t.teacher_id} value={t.teacher_id}>
                          {t.first_name} {t.last_name} ({t.subject})
                        </option>
                      ))}
                    </select>
                  </div>
                  {classSubName === '__CUSTOM__' && (
                    <input
                      type="text"
                      placeholder="Enter custom subject name..."
                      value={classSubCustomName}
                      onChange={(e) => setClassSubCustomName(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                    />
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={classSubIsElective}
                        onChange={(e) => setClassSubIsElective(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>Elective Subject</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const effectiveSelected =
                          classSubName === '__CUSTOM__' ||
                          selectableSubjects.some((s) => s.name === classSubName)
                            ? classSubName
                            : selectableSubjects[0]?.name || '__CUSTOM__';
                        const targetName = (
                          effectiveSelected === '__CUSTOM__' ? classSubCustomName : effectiveSelected
                        )
                          .trim()
                          .toUpperCase();
                        if (!targetName) return;
                        if (!allCatalogSubjects.some((s) => s.name.toUpperCase() === targetName)) {
                          dbStore.addSubject({
                            name: targetName,
                            code: `${targetName.replace(/[^A-Z0-9]/g, '').slice(0, 4)}${Math.floor(
                              10 + Math.random() * 89
                            )}`,
                            is_elective: classSubIsElective,
                            department:
                              modalDiv === 'PRIMARY'
                                ? 'Primary'
                                : modalDiv === 'ECE'
                                ? 'Early Childhood'
                                : 'Secondary',
                            education_level:
                              modalDiv === 'PRIMARY'
                                ? 'PRIMARY'
                                : modalDiv === 'ECE'
                                ? 'ECE'
                                : 'SENIOR_SECONDARY',
                          });
                        }
                        dbStore.assignSubjectToClass(
                          classForSubjects.class_id,
                          targetName,
                          typeof classSubTeacherId === 'number' ? classSubTeacherId : undefined,
                          classSubIsElective
                        );
                        setClassSubCustomName('');
                        refreshData();
                      }}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold cursor-pointer"
                    >
                      Assign Subject
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
