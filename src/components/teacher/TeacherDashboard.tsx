import React, { useState, useEffect } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import {
  CalendarCheck,
  Award,
  Users,
  Save,
  CheckCircle2,
  Clock,
  BookOpen,
  Layers,
  Edit2,
  Trash2,
  Upload,
  Plus,
  Calendar,
  FileText,
  Laptop,
  ShieldAlert,
  Target,
  Library,
  Bell,
  Video,
  Download,
  Lock,
  Unlock,
  MessageSquare,
  BarChart3,
  Briefcase,
  Printer,
  LayoutDashboard,
  ChevronRight,
  Wallet,
  HeartPulse,
  ScanLine,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { exportPupilsCsv } from '../../services/pupilsCsv';
import { exportDetailedEnteredResultsCsv, safeFileSlug, triggerCsvDownload } from '../../services/resultsSpreadsheetExport';
import { SchoolClass, Student, AttendanceStatus, SectionDivision, CommunicationModuleKey, HrModuleKey } from '../../types';
import type { FinanceSectionKey } from '../finance/FinancialManagementModule';
import { useAuth } from '../../context/AuthContext';
import { YearTermSelector } from '../common/YearTermSelector';
import { ModuleShell, ModuleAccent, ModuleSubTabItem, MODULE_ACCENT_STYLES } from '../common/ModuleShell';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const ExamManagementModule = lazyWithRetry(
  () => import('../exam/ExamManagementModule').then((m) => ({ default: m.ExamManagementModule })),
  { moduleName: 'Exams & Marks Entry' }
);
const OnlineExamManagerModule = lazyWithRetry(
  () => import('../exam/OnlineExamManagerModule').then((m) => ({ default: m.OnlineExamManagerModule })),
  { moduleName: 'Online CBT Exams' }
);
const ClassBatchManagementModule = lazyWithRetry(
  () => import('./ClassBatchManagementModule').then((m) => ({ default: m.ClassBatchManagementModule })),
  { moduleName: 'Class & Batch Management' }
);
const EditStudentModal = lazyWithRetry(
  () => import('../modals/EditStudentModal').then((m) => ({ default: m.EditStudentModal })),
  { moduleName: 'Edit Student' }
);
const BulkUploadHubModal = lazyWithRetry(
  () => import('../modals/BulkUploadHubModal').then((m) => ({ default: m.BulkUploadHubModal })),
  { moduleName: 'Bulk Upload Hub' }
);
const AddStudentModal = lazyWithRetry(
  () => import('../modals/AddStudentModal').then((m) => ({ default: m.AddStudentModal })),
  { moduleName: 'Add Student' }
);
const PrintableReportCardModal = lazyWithRetry(
  () => import('../modals/PrintableReportCardModal').then((m) => ({ default: m.PrintableReportCardModal })),
  { moduleName: 'Printable Report Cards' }
);
const TimetableManagementModule = lazyWithRetry(
  () => import('../timetable/TimetableManagementModule').then((m) => ({ default: m.TimetableManagementModule })),
  { moduleName: 'Timetable Management' }
);
const LearningMaterialsModule = lazyWithRetry(
  () => import('../materials/LearningMaterialsModule').then((m) => ({ default: m.LearningMaterialsModule })),
  { moduleName: 'Learning Materials' }
);
const SyllabusFocusModule = lazyWithRetry(
  () => import('../syllabus/SyllabusFocusModule').then((m) => ({ default: m.SyllabusFocusModule })),
  { moduleName: 'Syllabus Focus' }
);
const ZambiaCurriculumHubModule = lazyWithRetry(
  () => import('../zambia/ZambiaCurriculumHubModule').then((m) => ({ default: m.ZambiaCurriculumHubModule })),
  { moduleName: 'MoE Zambia Curricula' }
);
const SubjectCombinationsModule = lazyWithRetry(
  () => import('../subject/SubjectCombinationsModule').then((m) => ({ default: m.SubjectCombinationsModule })),
  { moduleName: 'Subject Pathways' }
);
const NoticeBoardModule = lazyWithRetry(
  () => import('../notice/NoticeBoardModule').then((m) => ({ default: m.NoticeBoardModule })),
  { moduleName: 'School Notices' }
);
const SchoolCalendarModule = lazyWithRetry(
  () => import('../calendar/SchoolCalendarModule').then((m) => ({ default: m.SchoolCalendarModule })),
  { moduleName: 'School Calendar' }
);
const JollyPhonicsReadingModule = lazyWithRetry(
  () => import('../phonics/JollyPhonicsReadingModule').then((m) => ({ default: m.JollyPhonicsReadingModule })),
  { moduleName: 'Jolly Phonics' }
);
const CommunicationCollaborationModule = lazyWithRetry(
  () => import('../communication/CommunicationCollaborationModule').then((m) => ({ default: m.CommunicationCollaborationModule })),
  { moduleName: 'Communication Suite' }
);
const HumanResourceManagementModule = lazyWithRetry(
  () => import('../hr/HumanResourceManagementModule').then((m) => ({ default: m.HumanResourceManagementModule })),
  { moduleName: 'Staff HR Self-Service' }
);
const DisciplineManagementModule = lazyWithRetry(
  () => import('../services/DisciplineManagementModule').then((m) => ({ default: m.DisciplineManagementModule })),
  { moduleName: 'Conduct & Discipline' }
);
const LibraryManagementModule = lazyWithRetry(
  () => import('../services/LibraryManagementModule').then((m) => ({ default: m.LibraryManagementModule })),
  { moduleName: 'School Library' }
);
const FinancialManagementModule = lazyWithRetry(
  () => import('../finance/FinancialManagementModule').then((m) => ({ default: m.FinancialManagementModule })),
  { moduleName: 'Finance & Accounts' }
);
const BibleReaderModule = lazyWithRetry(
  () => import('../bible/BibleReaderModule').then((m) => ({ default: m.BibleReaderModule })),
  { moduleName: 'Bible Reader' }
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
const GateVisitorAndRfidModule = lazyWithRetry(
  () => import('../gate/GateVisitorAndRfidModule').then((m) => ({ default: m.GateVisitorAndRfidModule })),
  { moduleName: 'Gate Security, Pickup & RFID' }
);

type TeacherModuleId =
  | 'overview'
  | 'classes_attendance'
  | 'exams_hub'
  | 'curriculum_hub'
  | 'timetable_hub'
  | 'campus_live'
  | 'communication'
  | 'hr_portal'
  | 'accounts_hub'
  | 'no_access';

type ClassesAttendanceSubTab = 'attendance' | 'roster' | 'classes';
type ExamsHubSubTab = 'exams' | 'exams_preview' | 'online_cbt' | 'teacher_reports';
type CurriculumHubSubTab = 'syllabus_focus' | 'moe_zambia' | 'materials' | 'phonics' | 'bible' | 'combinations';
type TimetableHubSubTab = 'timetable' | 'calendar';
type CampusLiveSubTab = 'live_lessons' | 'discipline' | 'library' | 'clinic' | 'gate_security';
type CommSubTab = 'notices' | 'comm_suite';

const COMM_SUB_MODULES: CommunicationModuleKey[] = [
  'sms_management',
  'email_notifications',
  'internal_messaging',
  'parent_communication',
  'news_management',
  'discussion_groups',
  'polls',
  'reminders',
  'documents',
  'tasks',
];

const HR_SELF_SERVICE_MODULES: HrModuleKey[] = [
  'hr_leave',
  'hr_payslips',
  'hr_attendance',
  'hr_profiles',
  'hr_subject_association',
];

export const TeacherDashboard: React.FC<{ initialTab?: string; navSeq?: number }> = ({ initialTab, navSeq }) => {
  const { teacherProfile, currentUser } = useAuth();

  // Admin-governed authorization matrix & individual restrictions checks for faculty
  const canManageOnlineExams = dbStore.isUserAuthorized(currentUser, 'can_manage_online_exams');
  const canEnterMarks = dbStore.isUserAuthorized(currentUser, 'can_enter_marks');
  const canViewGrades = dbStore.isUserAuthorized(currentUser, 'can_view_grades');
  const canManageAttendance = dbStore.isUserAuthorized(currentUser, 'can_manage_attendance');
  const canViewAttendance = dbStore.isUserAuthorized(currentUser, 'can_view_attendance');
  const canManageClasses = dbStore.isUserAuthorized(currentUser, 'can_manage_classes');
  const canViewRoster = dbStore.isUserAuthorized(currentUser, 'can_view_roster');
  const canAddStudents = dbStore.isUserAuthorized(currentUser, 'can_add_students');
  const canManagePupils = dbStore.isUserAuthorized(currentUser, 'can_manage_pupils');
  const canEnrollPupils = canAddStudents || canManagePupils;
  const canManageTimetable = dbStore.isUserAuthorized(currentUser, 'can_manage_timetable');
  const canViewTimetable = dbStore.isUserAuthorized(currentUser, 'can_view_timetable');
  const canManageMaterials = dbStore.isUserAuthorized(currentUser, 'can_manage_materials');
  const canViewMaterials = dbStore.isUserAuthorized(currentUser, 'can_view_materials');
  const canManageSyllabus = dbStore.isUserAuthorized(currentUser, 'can_manage_syllabus');
  const canViewSyllabus = dbStore.isUserAuthorized(currentUser, 'can_view_syllabus');
  const canBulkUpload =
    dbStore.isUserAuthorized(currentUser, 'can_bulk_upload') && (canEnterMarks || canEnrollPupils);
  const canManageLiveLessons = dbStore.isUserAuthorized(currentUser, 'can_manage_live_lessons');
  const canAccessDiscipline = dbStore.isUserAuthorized(currentUser, 'can_access_discipline');
  const canAccessLibrary = dbStore.isUserAuthorized(currentUser, 'can_access_library');
  const canAccessCampusLive = true;
  const canViewNotices = dbStore.isUserAuthorized(currentUser, 'can_view_notices');
  const canAccessCommunication = dbStore.isUserAuthorized(currentUser, 'can_access_communication');
  const canAccessHrPortal = dbStore.isUserAuthorized(currentUser, 'can_access_hr_portal');
  const canViewPayslips = dbStore.isUserAuthorized(currentUser, 'can_view_payslips');
  const canViewFees = dbStore.isUserAuthorized(currentUser, 'can_view_fees');
  const canManageFinance = dbStore.isUserAuthorized(currentUser, 'can_manage_finance');
  const canViewAccounts = canViewFees || canManageFinance;
  const canAccessBible = dbStore.isUserAuthorized(currentUser, 'can_access_bible');
  const onlyAssignedClasses = !!currentUser?.privileges?.only_assigned_classes;

  const resolveCommSubModule = (tab?: string): CommunicationModuleKey => {
    if (tab && (COMM_SUB_MODULES as string[]).includes(tab)) {
      return tab as CommunicationModuleKey;
    }
    return 'internal_messaging';
  };

  const resolveHrSubModule = (tab?: string): HrModuleKey => {
    if (tab && (HR_SELF_SERVICE_MODULES as string[]).includes(tab)) {
      if (tab === 'hr_payslips' && !canViewPayslips && !canManageFinance) {
        return 'hr_leave';
      }
      return tab as HrModuleKey;
    }
    return 'hr_leave';
  };

  const resolveInitialModule = (tab?: string): TeacherModuleId => {
    if (!tab || tab === 'overview') return 'overview';
    if (
      (tab === 'attendance' && (canManageAttendance || canViewAttendance)) ||
      (tab === 'roster' && canViewRoster) ||
      (tab === 'classes' && canManageClasses) ||
      (tab === 'classes_attendance' && (canManageAttendance || canViewAttendance || canViewRoster || canManageClasses))
    ) {
      return 'classes_attendance';
    }
    if (
      (tab === 'exams_hub' && (canEnterMarks || canViewGrades || canManageOnlineExams || canViewRoster)) ||
      (tab === 'teacher_reports' && (canViewGrades || canViewAttendance || canViewRoster)) ||
      (tab === 'online_cbt' && canManageOnlineExams) ||
      ((tab === 'marks' || tab === 'exams' || tab === 'exams_preview') && (canEnterMarks || canViewGrades))
    ) {
      return 'exams_hub';
    }
    if (
      tab === 'curriculum_hub' ||
      tab === 'moe_zambia' ||
      tab === 'phonics' ||
      (tab === 'bible' && canAccessBible) ||
      (tab === 'syllabus_focus' && (canManageSyllabus || canViewSyllabus)) ||
      (tab === 'materials' && (canManageMaterials || canViewMaterials)) ||
      (tab === 'combinations' && (canManageClasses || canEnterMarks || canViewGrades))
    ) {
      return 'curriculum_hub';
    }
    if (
      tab === 'timetable_hub' ||
      tab === 'calendar' ||
      (tab === 'timetable' && (canManageTimetable || canViewTimetable))
    ) {
      return 'timetable_hub';
    }
    if (
      (tab === 'campus_live' && canAccessCampusLive) ||
      (tab === 'discipline' && canAccessDiscipline) ||
      (tab === 'library' && canAccessLibrary) ||
      tab === 'clinic' ||
      tab === 'gate_security' ||
      ((tab === 'live_lessons' || tab === 'whiteboard') && canManageLiveLessons)
    ) {
      return 'campus_live';
    }
    if (
      (tab === 'notices' && (canViewNotices || canAccessCommunication)) ||
      (canAccessCommunication && (tab === 'communication' || (COMM_SUB_MODULES as string[]).includes(tab)))
    ) {
      return 'communication';
    }
    if (canAccessHrPortal && (tab === 'hr_portal' || (HR_SELF_SERVICE_MODULES as string[]).includes(tab))) {
      return 'hr_portal';
    }
    if (
      canViewAccounts &&
      ['accounts_hub', 'finance', 'fees', 'student_fee_accounts', 'fee_collection', 'fee_defaulters'].includes(tab)
    ) {
      return 'accounts_hub';
    }
    return 'no_access';
  };

  const [activeModule, setActiveModule] = useState<TeacherModuleId>(() => resolveInitialModule(initialTab));
  const [classesSubTab, setClassesSubTab] = useState<ClassesAttendanceSubTab>(() => {
    if (initialTab === 'roster' && canViewRoster) return 'roster';
    if (initialTab === 'classes' && canManageClasses) return 'classes';
    return canManageAttendance || canViewAttendance ? 'attendance' : canViewRoster ? 'roster' : 'classes';
  });
  const [examsSubTab, setExamsSubTab] = useState<ExamsHubSubTab>(() => {
    if (initialTab === 'exams_preview' && (canEnterMarks || canViewGrades)) return 'exams_preview';
    if (initialTab === 'online_cbt' && canManageOnlineExams) return 'online_cbt';
    if (initialTab === 'teacher_reports' && (canViewGrades || canViewAttendance || canViewRoster)) return 'teacher_reports';
    return canEnterMarks || canViewGrades ? 'exams' : canManageOnlineExams ? 'online_cbt' : 'teacher_reports';
  });
  const [curriculumSubTab, setCurriculumSubTab] = useState<CurriculumHubSubTab>(() => {
    if (initialTab === 'moe_zambia') return 'moe_zambia';
    if (initialTab === 'materials' && (canManageMaterials || canViewMaterials)) return 'materials';
    if (initialTab === 'phonics') return 'phonics';
    if (initialTab === 'bible' && canAccessBible) return 'bible';
    if (initialTab === 'combinations' && (canManageClasses || canEnterMarks || canViewGrades)) return 'combinations';
    return canManageSyllabus || canViewSyllabus ? 'syllabus_focus' : 'moe_zambia';
  });
  const [timetableSubTab, setTimetableSubTab] = useState<TimetableHubSubTab>(() => {
    if (initialTab === 'calendar') return 'calendar';
    return canManageTimetable || canViewTimetable ? 'timetable' : 'calendar';
  });
  const [campusLiveSubTab, setCampusLiveSubTab] = useState<CampusLiveSubTab>(() => {
    if (initialTab === 'clinic') return 'clinic';
    if (initialTab === 'gate_security') return 'gate_security';
    if (initialTab === 'discipline' && canAccessDiscipline) return 'discipline';
    if (initialTab === 'library' && canAccessLibrary) return 'library';
    return canManageLiveLessons ? 'live_lessons' : canAccessDiscipline ? 'discipline' : canAccessLibrary ? 'library' : 'clinic';
  });
  const [commSubTab, setCommSubTab] = useState<CommSubTab>(() =>
    initialTab === 'notices' || !canAccessCommunication ? 'notices' : 'comm_suite'
  );

  const [commSubModule, setCommSubModule] = useState<CommunicationModuleKey>(() => resolveCommSubModule(initialTab));
  const [hrSubModule, setHrSubModule] = useState<HrModuleKey>(() => resolveHrSubModule(initialTab));
  const [financeSectionTab, setFinanceSectionTab] = useState<FinanceSectionKey>('student_fee_accounts');
  const [liveInitialView, setLiveInitialView] = useState<'lessons' | 'whiteboard'>(() =>
    initialTab === 'whiteboard' ? 'whiteboard' : 'lessons'
  );

  const [studentToEdit, setStudentToEdit] = useState<Student | null>(null);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkUploadTab, setBulkUploadTab] = useState<'marks' | 'pupils' | 'exams'>('marks');
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [showReportCardsModal, setShowReportCardsModal] = useState(false);
  const [rosterClassScope, setRosterClassScope] = useState<'all_classes' | number>('all_classes');
  const [pendingDeleteRosterId, setPendingDeleteRosterId] = useState<number | null>(null);
  const [rosterDivisionFilter, setRosterDivisionFilter] = useState<'ALL' | SectionDivision>('ALL');

  const navigateTeacherTab = (tabKey: string) => {
    const mod = resolveInitialModule(tabKey);
    setActiveModule(mod);
    if (mod === 'no_access') return;
    if (tabKey === 'attendance' && (canManageAttendance || canViewAttendance)) setClassesSubTab('attendance');
    else if (tabKey === 'roster' && canViewRoster) setClassesSubTab('roster');
    else if (tabKey === 'classes' && canManageClasses) setClassesSubTab('classes');
    else if (tabKey === 'exams_preview' && (canEnterMarks || canViewGrades)) setExamsSubTab('exams_preview');
    else if ((tabKey === 'marks' || tabKey === 'exams') && (canEnterMarks || canViewGrades)) setExamsSubTab('exams');
    else if (tabKey === 'online_cbt' && canManageOnlineExams) setExamsSubTab('online_cbt');
    else if (tabKey === 'teacher_reports' && (canViewGrades || canViewAttendance || canViewRoster)) setExamsSubTab('teacher_reports');
    else if (tabKey === 'syllabus_focus' && (canManageSyllabus || canViewSyllabus)) setCurriculumSubTab('syllabus_focus');
    else if (tabKey === 'moe_zambia') setCurriculumSubTab('moe_zambia');
    else if (tabKey === 'materials' && (canManageMaterials || canViewMaterials)) setCurriculumSubTab('materials');
    else if (tabKey === 'phonics') setCurriculumSubTab('phonics');
    else if (tabKey === 'bible' && canAccessBible) setCurriculumSubTab('bible');
    else if (tabKey === 'combinations' && (canManageClasses || canEnterMarks || canViewGrades)) setCurriculumSubTab('combinations');
    else if (tabKey === 'timetable' && (canManageTimetable || canViewTimetable)) setTimetableSubTab('timetable');
    else if (tabKey === 'calendar') setTimetableSubTab('calendar');
    else if ((tabKey === 'live_lessons' || tabKey === 'whiteboard') && canManageLiveLessons) {
      setLiveInitialView(tabKey === 'whiteboard' ? 'whiteboard' : 'lessons');
      setCampusLiveSubTab('live_lessons');
    } else if (tabKey === 'discipline' && canAccessDiscipline) setCampusLiveSubTab('discipline');
    else if (tabKey === 'library' && canAccessLibrary) setCampusLiveSubTab('library');
    else if (tabKey === 'clinic') setCampusLiveSubTab('clinic');
    else if (tabKey === 'gate_security') setCampusLiveSubTab('gate_security');
    else if (tabKey === 'notices' && (canViewNotices || canAccessCommunication)) setCommSubTab('notices');
    else if ((tabKey === 'communication' || (COMM_SUB_MODULES as string[]).includes(tabKey)) && canAccessCommunication) {
      setCommSubModule(resolveCommSubModule(tabKey));
      setCommSubTab('comm_suite');
    } else if ((tabKey === 'hr_portal' || (HR_SELF_SERVICE_MODULES as string[]).includes(tabKey)) && canAccessHrPortal) {
      setHrSubModule(resolveHrSubModule(tabKey));
    } else if (canViewAccounts && ['accounts_hub', 'finance', 'fees', 'student_fee_accounts', 'fee_collection', 'fee_defaulters'].includes(tabKey)) {
      if (tabKey === 'fee_collection' || tabKey === 'fee_defaulters') {
        setFinanceSectionTab(tabKey as FinanceSectionKey);
      } else {
        setFinanceSectionTab('student_fee_accounts');
      }
    }
  };

  useEffect(() => {
    if (initialTab) {
      navigateTeacherTab(initialTab);
    }
  }, [initialTab, navSeq]);

  // Reactive Teacher Classes & State (strict ECE / PRIMARY / SECONDARY division isolation)
  const getTeacherClassList = () => {
    if (teacherProfile) {
      return dbStore.getTeacherClasses(teacherProfile.teacher_id);
    }
    if (currentUser?.role === 'teacher') {
      return [];
    }
    return dbStore.getClasses();
  };

  const [classes, setClasses] = useState<SchoolClass[]>(getTeacherClassList);
  const [selectedClassId, setSelectedClassId] = useState<number>(classes[0]?.class_id || 0);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [attMonth, setAttMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [attViewMode, setAttViewMode] = useState<'daily' | 'monthly'>('daily');
  const lastActiveTermRef = React.useRef<string>(dbStore.getCurrentTerm());
  const [selectedTerm, setSelectedTerm] = useState<string>(() => dbStore.getCurrentTerm());

  useEffect(() => {
    const unsub = dbStore.subscribe(() => {
      const nextActive = dbStore.getCurrentTerm();
      if (nextActive !== lastActiveTermRef.current) {
        setSelectedTerm((prev) =>
          dbStore.normalizeTermKey(prev) === dbStore.normalizeTermKey(lastActiveTermRef.current) ? nextActive : prev
        );
        lastActiveTermRef.current = nextActive;
      }
      const updatedClasses = getTeacherClassList();
      setClasses(updatedClasses);
      if (updatedClasses.length > 0 && !updatedClasses.some((c) => c.class_id === selectedClassId)) {
        setSelectedClassId(updatedClasses[0].class_id);
      } else if (updatedClasses.length === 0 && selectedClassId !== 0) {
        setSelectedClassId(0);
      }
    });
    return () => unsub();
  }, [selectedClassId, onlyAssignedClasses, teacherProfile]);

  const [attendanceList, setAttendanceList] = useState<{
    student_id: number;
    first_name: string;
    last_name: string;
    admission_no: string;
    status: AttendanceStatus;
    remarks: string;
  }[]>([]);

  const selectedSubject = teacherProfile?.subject || 'MATHEMATICS';
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('saved');
  const [lastSavedTime, setLastSavedTime] = useState<string>('just now');
  const [notification, setNotification] = useState<string | null>(null);

  const loadAttendance = () => {
    if (!classes.some((c) => c.class_id === selectedClassId)) {
      setAttendanceList([]);
      return;
    }
    const classStudents = dbStore.getStudents().filter((s) => s.class_id === selectedClassId);
    const existing = dbStore.getAttendance();

    const list = classStudents.map((s) => {
      const rec = existing.find((a) => a.student_id === s.student_id && a.date === selectedDate);
      return {
        student_id: s.student_id,
        first_name: s.first_name,
        last_name: s.last_name,
        admission_no: s.admission_no,
        status: rec ? rec.status : ('present' as AttendanceStatus),
        remarks: rec?.remarks || '',
      };
    });
    setAttendanceList(list);
  };

  useEffect(() => {
    loadAttendance();
  }, [selectedClassId, selectedDate, selectedTerm, classes]);

  const handleStatusChange = (studentId: number, status: AttendanceStatus) => {
    setAutoSaveStatus('saving');
    const updated = attendanceList.map((item) => (item.student_id === studentId ? { ...item, status } : item));
    setAttendanceList(updated);
    dbStore.recordAttendanceBatch(
      updated.map((a) => ({
        student_id: a.student_id,
        status: a.status,
        remarks: a.remarks,
      })),
      selectedDate,
      selectedTerm
    );
    setTimeout(() => {
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 150);
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    setAutoSaveStatus('saving');
    const updated = attendanceList.map((item) => ({ ...item, status }));
    setAttendanceList(updated);
    dbStore.recordAttendanceBatch(
      updated.map((a) => ({
        student_id: a.student_id,
        status: a.status,
        remarks: a.remarks,
      })),
      selectedDate,
      selectedTerm
    );
    setTimeout(() => {
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 150);
  };

  const handleSaveAttendance = () => {
    dbStore.recordAttendanceBatch(
      attendanceList.map((a) => ({
        student_id: a.student_id,
        status: a.status,
        remarks: a.remarks,
      })),
      selectedDate,
      selectedTerm
    );
    setAutoSaveStatus('saved');
    setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    setNotification('Daily attendance register successfully synchronized to database.');
    setTimeout(() => setNotification(null), 3000);
  };

  const currentClassObj = classes.find((c) => c.class_id === selectedClassId) || classes[0];

  const teacherModules: {
    id: TeacherModuleId;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
    accent: ModuleAccent;
    visible: boolean;
  }[] = [
    {
      id: 'overview',
      label: 'Home & Overview',
      subtitle: 'Profile, assigned classes, today’s schedule & tasks',
      icon: <LayoutDashboard className="w-4 h-4" />,
      accent: 'indigo',
      visible: true,
    },
    {
      id: 'classes_attendance',
      label: 'Attendance & Roster',
      subtitle: 'Roll call & assigned class lists',
      icon: <CalendarCheck className="w-4 h-4" />,
      accent: 'teal',
      visible: canManageAttendance || canViewAttendance || canViewRoster || canManageClasses,
    },
    {
      id: 'exams_hub',
      label: 'Exams, Marks & Reports',
      subtitle: 'Gradebook, report preview, online CBT & analytics',
      icon: <Award className="w-4 h-4" />,
      accent: 'indigo',
      visible: canEnterMarks || canViewGrades || canManageOnlineExams || canViewRoster,
    },
    {
      id: 'curriculum_hub',
      label: 'Curriculum & Assignments',
      subtitle: 'Syllabus focus, MoE Zambia, notes, phonics & electives',
      icon: <BookOpen className="w-4 h-4" />,
      accent: 'violet',
      visible: true,
    },
    {
      id: 'timetable_hub',
      label: 'Timetable & Calendar',
      subtitle: 'Weekly teaching schedule & school academic events',
      icon: <Calendar className="w-4 h-4" />,
      accent: 'sky',
      visible: true,
    },
    {
      id: 'campus_live',
      label: 'Live Class & Services',
      subtitle: 'Live video lessons, whiteboard, conduct & library (if permitted)',
      icon: <Video className="w-4 h-4" />,
      accent: 'amber',
      visible: canAccessCampusLive,
    },
    {
      id: 'communication',
      label: canAccessCommunication ? 'Notices & Comms' : 'Notice Board & Circulars',
      subtitle: canAccessCommunication
        ? 'Announcements, internal messages, tasks & docs (if permitted)'
        : 'School notices & parent circulars (Admin permitted)',
      icon: <MessageSquare className="w-4 h-4" />,
      accent: 'sky',
      visible: canAccessCommunication || canViewNotices,
    },
    {
      id: 'hr_portal',
      label: canViewPayslips || canManageFinance ? 'HR, Leave & Payslips' : 'HR & Leave Profile',
      subtitle: canViewPayslips || canManageFinance
        ? 'My employee file, leave requests & payslips'
        : 'My employee dossier & leave requests',
      icon: <Briefcase className="w-4 h-4" />,
      accent: 'blue',
      visible: canAccessHrPortal,
    },
    {
      id: 'accounts_hub',
      label: 'Accounts & Fee Balances',
      subtitle: 'Student tuition balances & accounts access (Admin permitted)',
      icon: <Wallet className="w-4 h-4" />,
      accent: 'emerald',
      visible: canViewAccounts,
    },
  ];

  const classesSubTabs: ModuleSubTabItem[] = [
    ...(canManageAttendance || canViewAttendance
      ? [
          {
            id: 'attendance',
            label: canManageAttendance ? 'Daily Attendance' : 'Attendance (Read-Only)',
            icon: <CalendarCheck className="w-3.5 h-3.5" />,
            badge: attendanceList.length,
          },
        ]
      : []),
    ...(canViewRoster
      ? [
          {
            id: 'roster',
            label: 'Student Class Lists',
            icon: <Users className="w-3.5 h-3.5" />,
            badge: attendanceList.length,
          },
        ]
      : []),
    ...(canManageClasses
      ? [
          {
            id: 'classes',
            label: 'Classes & Batches',
            icon: <Layers className="w-3.5 h-3.5" />,
            badge: classes.length,
          },
        ]
      : []),
  ];

  const examsSubTabs: ModuleSubTabItem[] = [
    ...(canEnterMarks || canViewGrades
      ? [
          { id: 'exams', label: canEnterMarks ? 'Gradebook & Marks' : 'Grades (View Only)', icon: <Award className="w-3.5 h-3.5" /> },
          { id: 'exams_preview', label: 'Report Preview (WYSIWYG)', icon: <FileText className="w-3.5 h-3.5" /> },
        ]
      : []),
    ...(canManageOnlineExams ? [{ id: 'online_cbt', label: 'Online CBT Tests', icon: <Laptop className="w-3.5 h-3.5" /> }] : []),
    ...(canViewGrades || canViewAttendance || canViewRoster
      ? [{ id: 'teacher_reports', label: 'Performance & Reports', icon: <BarChart3 className="w-3.5 h-3.5" /> }]
      : []),
  ];

  const curriculumSubTabs: ModuleSubTabItem[] = [
    ...(canManageSyllabus || canViewSyllabus
      ? [{ id: 'syllabus_focus', label: 'Syllabus Focus & Notes', icon: <Target className="w-3.5 h-3.5" /> }]
      : []),
    { id: 'moe_zambia', label: 'MoE Zambia Books', icon: <Library className="w-3.5 h-3.5" /> },
    ...(canManageMaterials || canViewMaterials
      ? [{ id: 'materials', label: 'Assignments & PDFs', icon: <FileText className="w-3.5 h-3.5" /> }]
      : []),
    { id: 'phonics', label: 'Jolly Phonics Plan', icon: <BookOpen className="w-3.5 h-3.5" /> },
    ...(canAccessBible ? [{ id: 'bible', label: 'Bible (3 Versions)', icon: <BookOpen className="w-3.5 h-3.5" /> }] : []),
    ...(canManageClasses || canEnterMarks || canViewGrades
      ? [{ id: 'combinations', label: 'Subject Combinations', icon: <Layers className="w-3.5 h-3.5" /> }]
      : []),
  ];

  const timetableSubTabs: ModuleSubTabItem[] = [
    ...(canManageTimetable || canViewTimetable
      ? [{ id: 'timetable', label: 'Class Timetables', icon: <Calendar className="w-3.5 h-3.5" /> }]
      : []),
    { id: 'calendar', label: 'School Calendar', icon: <CalendarCheck className="w-3.5 h-3.5" /> },
  ];

  const campusLiveSubTabs: ModuleSubTabItem[] = [
    ...(canManageLiveLessons
      ? [{ id: 'live_lessons', label: 'Live Lessons & Whiteboard', icon: <Video className="w-3.5 h-3.5" /> }]
      : []),
    { id: 'clinic', label: 'Clinic & Sickbay', icon: <HeartPulse className="w-3.5 h-3.5" /> },
    { id: 'gate_security', label: 'Gate & RFID Check-In', icon: <ScanLine className="w-3.5 h-3.5" /> },
    ...(canAccessDiscipline
      ? [{ id: 'discipline', label: 'Conduct & Discipline', icon: <ShieldAlert className="w-3.5 h-3.5" /> }]
      : []),
    ...(canAccessLibrary
      ? [{ id: 'library', label: 'School Library', icon: <Library className="w-3.5 h-3.5" /> }]
      : []),
  ];

  const activeCampusLiveSubTab: CampusLiveSubTab = campusLiveSubTabs.some((t) => t.id === campusLiveSubTab)
    ? campusLiveSubTab
    : (campusLiveSubTabs[0]?.id as CampusLiveSubTab) || 'clinic';

  const commSubTabs: ModuleSubTabItem[] = [
    ...(canViewNotices || canAccessCommunication
      ? [{ id: 'notices', label: 'Announcements', icon: <Bell className="w-3.5 h-3.5" /> }]
      : []),
    ...(canAccessCommunication
      ? [{ id: 'comm_suite', label: 'Messages, Tasks & Docs', icon: <MessageSquare className="w-3.5 h-3.5" /> }]
      : []),
  ];

  const activeCommSubTab: CommSubTab = commSubTabs.some((t) => t.id === commSubTab)
    ? commSubTab
    : (commSubTabs[0]?.id as CommSubTab) || 'notices';

  return (
    <div className="space-y-5">
      {/* Teacher Profile Banner */}
      <div className="bg-white/10 backdrop-blur-md rounded-xl border border-white/30 overflow-hidden shadow-2xl">
        <div className="h-[3px] w-full zambia-flag-bar" aria-hidden="true" />
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0F234E] to-[#1D4ED8] text-white flex items-center justify-center font-bold text-base shrink-0 shadow-xs">
              {teacherProfile
                ? `${teacherProfile.first_name?.charAt(0) || ''}${teacherProfile.last_name?.charAt(0) || ''}`
                : 'FI'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] truncate">
                  {teacherProfile ? `${teacherProfile.first_name} ${teacherProfile.last_name}` : 'Faculty Instructor'}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-[#0F234E] text-[10px] font-bold uppercase tracking-wider">
                  Teacher Workspace
                </span>
              </div>
              <p className="text-xs text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] mt-0.5 truncate">
                Department of {teacherProfile?.subject || 'Mathematics'} ·{' '}
                {dbStore.getSystemInfo().school_name || 'RYN Academy'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEnrollPupils && (
              <button
                type="button"
                onClick={() => setShowAddStudent(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#198A00] hover:bg-[#136800] text-white rounded-lg text-xs font-bold shadow-2xs cursor-pointer transition-colors whitespace-nowrap shrink-0"
                title="Enroll a new pupil into this class"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Pupil</span>
              </button>
            )}

            {canBulkUpload && (
              <button
                type="button"
                onClick={() => {
                  setBulkUploadTab(canEnterMarks ? 'marks' : 'pupils');
                  setShowBulkImport(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#EF7D00] hover:bg-[#d97000] text-slate-950 rounded-lg text-xs font-bold shadow-2xs cursor-pointer transition-colors whitespace-nowrap shrink-0"
                title={canEnrollPupils ? 'Bulk import exam marks or pupils from spreadsheet/CSV' : 'Bulk import exam marks from spreadsheet/CSV'}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{canEnrollPupils ? 'Bulk Import' : 'Import Marks'}</span>
              </button>
            )}

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 min-w-0">
              <label className="text-xs font-semibold text-white whitespace-nowrap">Class:</label>
              {teacherProfile?.section_division && teacherProfile.section_division !== 'ALL' && (
                <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-900 border border-indigo-300 rounded text-[10px] font-mono font-bold">
                  {teacherProfile.section_division}
                </span>
              )}
              {onlyAssignedClasses && (
                <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded text-[10px] font-mono font-bold">
                  Assigned Only
                </span>
              )}
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(Number(e.target.value))}
                className="px-2.5 py-1.5 text-xs font-semibold border border-white/60 rounded-lg text-slate-900 bg-white/90 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer max-w-[210px]"
              >
                {classes.length === 0 ? (
                  <option value={0}>No assigned classes</option>
                ) : (
                  (['ECE', 'PRIMARY', 'SECONDARY'] as SectionDivision[]).map((div) => {
                    const divClasses = classes.filter((c) => dbStore.getClassDivision(c) === div);
                    if (divClasses.length === 0) return null;
                    return (
                      <optgroup key={div} label={`${div} Section`}>
                        {divClasses.map((c) => (
                          <option key={c.class_id} value={c.class_id}>
                            {c.class_name} · {c.section} ({c.room_number || 'Room 101'})
                          </option>
                        ))}
                      </optgroup>
                    );
                  })
                )}
              </select>
            </div>

            <YearTermSelector
              compact
              label="Term:"
              value={selectedTerm}
              onChange={(t) => setSelectedTerm(t)}
            />
          </div>
        </div>

        {/* Consolidated 8-Module Switcher Bar */}
        <div className="px-4 py-2.5 bg-white/5 border-t border-white/20 flex overflow-x-auto items-center gap-1.5">
          {teacherModules
            .filter((m) => m.visible)
            .map((mod) => {
              const isActive = activeModule === mod.id;
              const style = MODULE_ACCENT_STYLES[mod.accent];
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveModule(mod.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isActive
                      ? style.activeTab
                      : 'bg-white/15 text-white border-white/30 hover:bg-white/25 hover:text-white'
                  }`}
                >
                  <span className={isActive ? 'text-white' : style.eyebrow}>{mod.icon}</span>
                  <span>{mod.label}</span>
                </button>
              );
            })}
        </div>
      </div>

      {notification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* MODULE 1: TEACHER HOME, PROFILE & MODULE DIRECTORY */}
      {activeModule === 'overview' && (() => {
        const myEmployee = dbStore
          .getHrEmployees(false)
          .find(
            (e) =>
              (currentUser?.id && Number(e.user_id) === Number(currentUser.id)) ||
              (teacherProfile && Number(e.teacher_id) === Number(teacherProfile.teacher_id))
          );
        const subjectAssignments = dbStore
          .getSubjectAssignments()
          .filter((sa) => teacherProfile && Number(sa.teacher_id) === Number(teacherProfile.teacher_id));
        const allStudents = dbStore.getStudents();
        const myTasks = dbStore
          .getSchoolTasks({
            userId: currentUser?.id,
            role: currentUser?.role,
            classIds: classes.map((c) => c.class_id),
          })
          .filter((t) => t.status !== 'completed');
        const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const todayName = weekdayNames[new Date().getDay()] || 'Monday';
        const todayLessons = classes
          .flatMap((c) =>
            dbStore
              .getTimetable(c.class_id)
              .filter((t) => String(t.day_of_week || '').toLowerCase() === todayName.toLowerCase())
              .map((t) => ({ ...t, classLabel: `${c.class_name} (${c.section})` }))
          )
          .slice(0, 6);
        const unreadMsgs = dbStore
          .getInternalMessages(currentUser?.id)
          .filter((m) => currentUser?.id && !(m.read_by_user_ids || []).includes(currentUser.id)).length;

        return (
          <ModuleShell
            eyebrow="Faculty Workspace"
            title="Instructor Home & Module Directory"
            description="Quick overview of your employee profile, assigned classes, today’s lessons, and teaching modules."
            icon={<LayoutDashboard className="w-5 h-5" />}
            accent="indigo"
          >
            {/* Employee Profile & Quick Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pb-5 border-b border-slate-200">
              <div className="lg:col-span-2 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <span className="px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700 border-indigo-200">
                      Employee Profile &amp; Teaching Assignment
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-1.5">
                      {teacherProfile
                        ? `${teacherProfile.first_name} ${teacherProfile.last_name}`
                        : currentUser?.privileges?.full_name || currentUser?.username || 'Faculty Instructor'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {myEmployee?.role_title || 'Subject Teacher'} · Department of{' '}
                      {myEmployee?.department_name || teacherProfile?.subject || 'Academics'}
                    </p>
                  </div>
                  {canAccessHrPortal && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHrSubModule('hr_profiles');
                          setActiveModule('hr_portal');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
                      >
                        My HR Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHrSubModule('hr_leave');
                          setActiveModule('hr_portal');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer transition-colors"
                      >
                        {canViewPayslips || canManageFinance ? 'Leave & Payslips' : 'My Leave Requests'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Employee Code</div>
                    <div className="font-mono font-bold text-slate-900 mt-0.5">
                      {myEmployee?.employee_code || `TCH-${teacherProfile?.teacher_id || currentUser?.id || 1}`}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Specialization</div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {teacherProfile?.subject || myEmployee?.qualification || 'General'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Assigned Classes</div>
                    <div className="font-mono font-bold text-indigo-700 mt-0.5 tabular-nums">{classes.length} Class(es)</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Employment Type</div>
                    <div className="font-semibold text-emerald-700 mt-0.5 capitalize">
                      {myEmployee?.employment_type || 'Permanent'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:pl-5 lg:border-l lg:border-slate-200 flex flex-col justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Quick Teaching Tools</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {canAccessCommunication
                      ? `${myTasks.length} pending task(s) · ${unreadMsgs} unread message(s)`
                      : 'Academics & Examination shortcuts'}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {canManageOnlineExams && (
                    <button
                      type="button"
                      onClick={() => navigateTeacherTab('online_cbt')}
                      className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer text-left transition-colors"
                    >
                      Online CBT Test
                    </button>
                  )}
                  {(canManageMaterials || canViewMaterials) && (
                    <button
                      type="button"
                      onClick={() => navigateTeacherTab('materials')}
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-800 cursor-pointer text-left transition-colors"
                    >
                      Assignments
                    </button>
                  )}
                  {(canEnterMarks || canViewGrades) && (
                    <button
                      type="button"
                      onClick={() => navigateTeacherTab('exams')}
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-800 cursor-pointer text-left transition-colors"
                    >
                      Gradebook
                    </button>
                  )}
                  {(canViewGrades || canViewAttendance || canViewRoster) && (
                    <button
                      type="button"
                      onClick={() => navigateTeacherTab('teacher_reports')}
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-800 cursor-pointer text-left transition-colors"
                    >
                      Class Reports
                    </button>
                  )}
                  {canAccessCommunication && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setCommSubModule('internal_messaging');
                          setCommSubTab('comm_suite');
                          setActiveModule('communication');
                        }}
                        className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-800 cursor-pointer text-left transition-colors"
                      >
                        Messages
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCommSubModule('tasks');
                          setCommSubTab('comm_suite');
                          setActiveModule('communication');
                        }}
                        className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-800 cursor-pointer text-left transition-colors"
                      >
                        Tasks &amp; Docs
                      </button>
                    </>
                  )}
                  {canViewAccounts && (
                    <button
                      type="button"
                      onClick={() => navigateTeacherTab('accounts_hub')}
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-800 cursor-pointer text-left transition-colors"
                    >
                      Accounts &amp; Fees
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Domain Modules Directory Grid */}
            <div className="pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">All Faculty Modules</h4>
                  <p className="text-xs text-slate-500">Organized by teaching domain with integrated sub-tools.</p>
                </div>
                <span className="text-[11px] font-mono font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded tabular-nums">
                  {teacherModules.filter((m) => m.visible && m.id !== 'overview').length} Modules
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {teacherModules
                  .filter((m) => m.visible && m.id !== 'overview')
                  .map((mod) => {
                    const style = MODULE_ACCENT_STYLES[mod.accent];
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => setActiveModule(mod.id)}
                        className={`p-3.5 rounded-xl border border-slate-200 bg-white text-left transition-colors cursor-pointer flex items-start gap-3 ${style.cardHover}`}
                      >
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${style.cardIcon}`}>
                          {mod.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-slate-900 truncate">{mod.label}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{mod.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Assigned Classes & Subjects Grid */}
            <div className="pt-5 border-t border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Assigned Classes &amp; Subjects</h4>
                  <p className="text-xs text-slate-500">
                    Click into attendance, gradebook, class list, or timetable directly for each assigned class.
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">{classes.length} Active Classes</span>
              </div>

              {classes.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  No classes assigned yet. Contact Academic Administration to link classes and subjects.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {classes.map((cls) => {
                    const clsStudents = allStudents.filter((s) => Number(s.class_id) === Number(cls.class_id));
                    const clsSubjects = subjectAssignments
                      .filter((sa) => Number(sa.class_id) === Number(cls.class_id))
                      .map((sa) => sa.subject_name);
                    return (
                      <div key={cls.class_id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {cls.class_name} ({cls.section})
                            </span>
                            <span className="font-mono text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded tabular-nums">
                              {clsStudents.length} Pupils
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">
                            {cls.room_number || 'Assigned Room'} ·{' '}
                            {clsSubjects.length > 0 ? clsSubjects.join(', ') : teacherProfile?.subject || 'Form Class'}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200/70 text-[11px] font-semibold">
                          {(canManageAttendance || canViewAttendance) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedClassId(cls.class_id);
                                navigateTeacherTab('attendance');
                              }}
                              className="px-2.5 py-1 rounded bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 cursor-pointer"
                            >
                              Attendance
                            </button>
                          )}
                          {(canEnterMarks || canViewGrades) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedClassId(cls.class_id);
                                navigateTeacherTab('exams');
                              }}
                              className="px-2.5 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 cursor-pointer"
                            >
                              Gradebook
                            </button>
                          )}
                          {canViewRoster && (
                            <button
                              type="button"
                              onClick={() => {
                                setRosterClassScope(cls.class_id);
                                navigateTeacherTab('roster');
                              }}
                              className="px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 cursor-pointer"
                            >
                              Class List
                            </button>
                          )}
                          {(canManageTimetable || canViewTimetable) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedClassId(cls.class_id);
                                navigateTeacherTab('timetable');
                              }}
                              className="px-2.5 py-1 rounded bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 cursor-pointer"
                            >
                              Timetable
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Today's Schedule & Tasks */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">Today&apos;s Class Timetable ({todayName})</h4>
                  {(canManageTimetable || canViewTimetable) && (
                    <button
                      type="button"
                      onClick={() => navigateTeacherTab('timetable')}
                      className="text-xs font-semibold text-sky-700 hover:text-sky-800 cursor-pointer"
                    >
                      Full Week &rarr;
                    </button>
                  )}
                </div>
                {todayLessons.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No lessons scheduled for {todayName} across your classes.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {todayLessons.map((lesson, idx) => (
                      <div key={idx} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-900">{lesson.subject}</div>
                          <div className="text-[11px] text-slate-500">
                            {lesson.classLabel} · {lesson.room || 'Classroom'}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                          {lesson.start_time} - {lesson.end_time}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">Pending Teaching Tasks &amp; Deadlines</h4>
                  {canAccessCommunication && (
                    <button
                      type="button"
                      onClick={() => {
                        setCommSubModule('tasks');
                        setCommSubTab('comm_suite');
                        setActiveModule('communication');
                      }}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                    >
                      Open Tasks &rarr;
                    </button>
                  )}
                </div>
                {myTasks.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No open teaching tasks assigned right now.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {myTasks.slice(0, 5).map((task) => (
                      <div key={task.task_id} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-900">{task.title}</div>
                          <div className="text-[11px] text-slate-500">Due {task.due_date || 'No date'} · {task.priority}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase bg-amber-50 text-amber-800 border-amber-200">
                          {task.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </ModuleShell>
        );
      })()}

      {/* MODULE 2: ATTENDANCE, STUDENT ROSTER & CLASSES */}
      {activeModule === 'classes_attendance' && (
        <ModuleShell
          eyebrow="Classroom Operations"
          title="Attendance, Student Lists & Classes"
          description="Daily roll call, pupil directories by class/section, Jolly Phonics unlocking, and class batches."
          icon={<CalendarCheck className="w-5 h-5" />}
          accent="teal"
          tabs={classesSubTabs}
          activeTab={classesSubTab}
          onTabChange={(t) => setClassesSubTab(t as ClassesAttendanceSubTab)}
        >
          {/* SUB-TAB 1: ATTENDANCE */}
          {classesSubTab === 'attendance' && (canManageAttendance || canViewAttendance) && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              {!canManageAttendance && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <span className="font-bold">Roll Call Submission Restricted:</span> School Administration has authorized read-only view for your account. You can inspect roll call logs, but submitting new attendance or modifying statuses is locked.
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    Attendance Register: {currentClassObj ? `${currentClassObj.class_name} (${currentClassObj.section})` : 'No Class in Assigned Section'}
                  </h3>
                  <p className="text-xs text-slate-500">Record daily student attendance status</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {canManageAttendance && (
                    <div
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                        autoSaveStatus === 'saving'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {autoSaveStatus === 'saving' ? (
                        <>
                          <Clock className="w-3.5 h-3.5 text-amber-600 animate-spin" />
                          <span>Saving changes...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Auto-Saved ({lastSavedTime})</span>
                        </>
                      )}
                    </div>
                  )}

                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      if (e.target.value) setAttMonth(e.target.value.slice(0, 7));
                    }}
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  {canEnrollPupils && (
                    <button
                      type="button"
                      onClick={() => setShowAddStudent(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                      title="Enroll a pupil directly into this class"
                    >
                      <Plus className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Add Pupil</span>
                    </button>
                  )}
                  {canManageAttendance && attViewMode === 'daily' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleMarkAll('present')}
                        className="px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors cursor-pointer"
                      >
                        Mark All Present
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAttendance}
                        className="flex items-center gap-1.5 px-4 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-semibold shadow-2xs cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Register</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <LazyModuleBoundary name="Attendance Summary Toolbar" compact>
                <StudentAttendanceSummaryToolbar
                  classId={selectedClassId}
                  classes={classes}
                  students={dbStore.getStudents()}
                  attendanceRecords={dbStore.getAttendance()}
                  selectedDate={selectedDate}
                  selectedMonth={attMonth}
                  onChangeMonth={setAttMonth}
                  viewMode={attViewMode}
                  onChangeViewMode={setAttViewMode}
                  allowAllClasses={classes.length > 1}
                  term={selectedTerm}
                  liveOverrides={Object.fromEntries(
                    attendanceList.map((st) => [st.student_id, { status: st.status, remarks: st.remarks }])
                  )}
                  onNotify={(msg) => {
                    setNotification(msg);
                    setTimeout(() => setNotification(null), 3500);
                  }}
                />
              </LazyModuleBoundary>

              {attViewMode === 'daily' && (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase text-[11px]">
                        <th className="py-2.5 px-3">Student Name</th>
                        <th className="py-2.5 px-3">Admission No</th>
                        <th className="py-2.5 px-3 text-center">Attendance Status</th>
                        <th className="py-2.5 px-3">Remarks / Excuse</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {attendanceList.map((st) => (
                        <tr key={st.student_id} className="hover:bg-slate-50/50">
                          <td className="py-3 px-3 font-semibold text-slate-900">
                            {st.first_name} {st.last_name}
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600">{st.admission_no}</td>
                          <td className="py-3 px-3 text-center">
                            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100">
                              <button
                                type="button"
                                disabled={!canManageAttendance}
                                onClick={() => handleStatusChange(st.student_id, 'present')}
                                className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                                  canManageAttendance ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'
                                } ${
                                  st.status === 'present'
                                    ? 'bg-emerald-600 text-white shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Present
                              </button>
                              <button
                                type="button"
                                disabled={!canManageAttendance}
                                onClick={() => handleStatusChange(st.student_id, 'absent')}
                                className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                                  canManageAttendance ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'
                                } ${
                                  st.status === 'absent'
                                    ? 'bg-rose-600 text-white shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Absent
                              </button>
                              <button
                                type="button"
                                disabled={!canManageAttendance}
                                onClick={() => handleStatusChange(st.student_id, 'late')}
                                className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                                  canManageAttendance ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'
                                } ${
                                  st.status === 'late'
                                    ? 'bg-amber-600 text-white shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Late
                              </button>
                              <button
                                type="button"
                                disabled={!canManageAttendance}
                                onClick={() => handleStatusChange(st.student_id, 'excused')}
                                className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                                  canManageAttendance ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'
                                } ${
                                  st.status === 'excused'
                                    ? 'bg-blue-600 text-white shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Excused
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="text"
                              disabled={!canManageAttendance}
                              placeholder={canManageAttendance ? 'Optional remarks...' : 'Read-only view'}
                              value={st.remarks}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAttendanceList((prev) =>
                                  prev.map((i) => (i.student_id === st.student_id ? { ...i, remarks: val } : i))
                                );
                              }}
                              className={`w-full px-2.5 py-1 text-xs border border-slate-200 rounded text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-500 ${
                                !canManageAttendance ? 'bg-slate-100 cursor-not-allowed' : ''
                              }`}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 2: STUDENT CLASS LISTS (ROSTER) */}
          {classesSubTab === 'roster' && canViewRoster && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Enrolled Student Directory (By Class)</h3>
                  <p className="text-xs text-slate-500">
                    Pupils grouped cleanly by your assigned classrooms. Inspect admission numbers, parent contacts, and profiles.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 text-[11px] font-bold">
                    {(['ALL', 'ECE', 'PRIMARY', 'SECONDARY'] as const).map((div) => {
                      const divCount =
                        div === 'ALL'
                          ? classes.length
                          : classes.filter((c) => dbStore.getClassDivision(c) === div).length;
                      if (div !== 'ALL' && divCount === 0) return null;
                      return (
                        <button
                          key={div}
                          type="button"
                          onClick={() => {
                            setRosterDivisionFilter(div);
                            setRosterClassScope('all_classes');
                          }}
                          className={`px-2 py-1 rounded-md transition cursor-pointer ${
                            rosterDivisionFilter === div
                              ? 'bg-white text-teal-900 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {div === 'ALL' ? 'All Sections' : div} ({divCount})
                        </button>
                      );
                    })}
                  </div>
                  <select
                    value={rosterClassScope === 'all_classes' ? 'all_classes' : String(rosterClassScope)}
                    onChange={(e) =>
                      setRosterClassScope(e.target.value === 'all_classes' ? 'all_classes' : Number(e.target.value))
                    }
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 bg-slate-50 focus:outline-none"
                  >
                    <option value="all_classes">All Classes in Section</option>
                    {classes
                      .filter((c) => rosterDivisionFilter === 'ALL' || dbStore.getClassDivision(c) === rosterDivisionFilter)
                      .map((c) => (
                        <option key={c.class_id} value={c.class_id}>
                          {c.class_name} ({c.section})
                        </option>
                      ))}
                  </select>
                  {canEnrollPupils && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setBulkUploadTab('pupils');
                          setShowBulkImport(true);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-2xs transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Bulk Import</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddStudent(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-2xs transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Enroll Pupil</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {(() => {
                const visibleClasses = classes.filter((c) => {
                  const matchesDiv = rosterDivisionFilter === 'ALL' || dbStore.getClassDivision(c) === rosterDivisionFilter;
                  const matchesCls = rosterClassScope === 'all_classes' || c.class_id === rosterClassScope;
                  return matchesDiv && matchesCls;
                });
                const allRosterStudents = dbStore.getStudents();
                const allUsers = dbStore.getUsers();

                if (visibleClasses.length === 0) {
                  return (
                    <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500">
                      No classes match your selected section or class filter.
                    </div>
                  );
                }

                return (
                  <div className="space-y-5">
                    {visibleClasses.map((cls) => {
                      const classPupils = allRosterStudents.filter((s) => s.class_id === cls.class_id);
                      const clsDiv = dbStore.getClassDivision(cls);

                      return (
                        <div key={cls.class_id} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/40">
                          <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Layers className="w-4 h-4 text-teal-600" />
                              <span className="font-bold text-slate-900 text-xs sm:text-sm">
                                {cls.class_name} ({cls.section})
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                  clsDiv === 'ECE'
                                    ? 'bg-pink-50 text-pink-700 border-pink-200'
                                    : clsDiv === 'PRIMARY'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                }`}
                              >
                                {clsDiv}
                              </span>
                              {cls.room_number && (
                                <span className="text-[11px] text-slate-500 hidden sm:inline">· {cls.room_number}</span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  exportPupilsCsv({
                                    students: classPupils,
                                    classes,
                                    users: allUsers,
                                    classLabel: `${cls.class_name}_${cls.section}`,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] transition cursor-pointer"
                                title="Export this class directory in canonical Bulk Import CSV format"
                              >
                                <Download className="w-3 h-3 text-slate-600" />
                                <span>Export (.csv)</span>
                              </button>
                              {canEnrollPupils && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedClassId(cls.class_id);
                                    setBulkUploadTab('pupils');
                                    setShowBulkImport(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold text-[11px] transition cursor-pointer"
                                >
                                  <Upload className="w-3 h-3" />
                                  <span>Import (.csv)</span>
                                </button>
                              )}
                              {(canManageMaterials || canViewMaterials) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedClassId(cls.class_id);
                                    navigateTeacherTab('materials');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 font-semibold text-[11px] transition cursor-pointer"
                                >
                                  <FileText className="w-3 h-3" />
                                  <span>Materials</span>
                                </button>
                              )}
                              <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 font-bold text-[11px] font-mono tabular-nums">
                                {classPupils.length} {classPupils.length === 1 ? 'Pupil' : 'Pupils'}
                              </span>
                            </div>
                          </div>

                          {classPupils.length === 0 ? (
                            <div className="p-5 text-center text-xs text-slate-400">
                              No pupils enrolled in {cls.class_name} ({cls.section}) yet.
                            </div>
                          ) : (
                            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                              {classPupils.map((s) => {
                                const pupilUser = allUsers.find((u) => u.id === s.user_id);
                                const jpPlan = dbStore.getStudentJollyPhonicsPlan(s.student_id);
                                const jpUnlocked = Boolean(jpPlan?.unlocked);
                                return (
                                  <div
                                    key={s.student_id}
                                    className="p-4 border border-slate-200 rounded-lg bg-white text-xs space-y-2 flex flex-col justify-between hover:border-teal-300 transition-colors"
                                  >
                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="font-bold text-slate-900 text-sm truncate">
                                          {s.first_name} {s.last_name}
                                        </div>
                                        <span className="font-mono text-[11px] px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded text-slate-600 shrink-0">
                                          {s.admission_no}
                                        </span>
                                      </div>
                                      {pupilUser && (
                                        <div className="text-[11px] font-mono text-indigo-700 font-semibold">
                                          Portal Login: @{pupilUser.username} (or Adm No)
                                        </div>
                                      )}
                                      <div className="text-slate-600 truncate">{s.email}</div>
                                      <div className="text-slate-600">
                                        Guardian: <strong className="text-slate-800">{s.parent_name || 'N/A'}</strong>
                                      </div>
                                      <div className="text-slate-500 text-[11px]">
                                        Address: {s.address || 'Lusaka, Zambia'} · {s.gender}
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-100">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          dbStore.unlockJollyPhonicsForStudent({
                                            studentId: s.student_id,
                                            classId: s.class_id || cls.class_id,
                                            unlocked: !jpUnlocked,
                                            unlockedUpToStep: jpPlan?.unlocked_up_to_step ?? 8,
                                            teacherId: teacherProfile?.teacher_id,
                                            teacherName: teacherProfile
                                              ? `${teacherProfile.first_name} ${teacherProfile.last_name}`
                                              : currentUser?.username,
                                          });
                                          setNotification(
                                            !jpUnlocked
                                              ? `Unlocked Jolly Phonics Reading Plan for ${s.first_name} ${s.last_name}.`
                                              : `Locked Jolly Phonics Reading Plan for ${s.first_name} ${s.last_name}.`
                                          );
                                          setTimeout(() => setNotification(null), 3000);
                                        }}
                                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                                          jpUnlocked
                                            ? 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'
                                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                        }`}
                                        title={jpUnlocked ? 'Click to lock Jolly Phonics plan for this learner' : 'Unlock Jolly Phonics Reading Plan for this learner'}
                                      >
                                        {jpUnlocked ? (
                                          <>
                                            <Unlock className="w-3 h-3 text-teal-700" />
                                            <span>Phonics Open (Step {jpPlan?.current_step || 1})</span>
                                          </>
                                        ) : (
                                          <>
                                            <Lock className="w-3 h-3 text-slate-500" />
                                            <span>Unlock Phonics</span>
                                          </>
                                        )}
                                      </button>

                                      {canManagePupils && (
                                        <div className="flex items-center gap-1 ml-auto">
                                          <button
                                            type="button"
                                            onClick={() => setStudentToEdit(s)}
                                            className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
                                            title="Edit Student Name & Details"
                                          >
                                            <Edit2 className="w-3.5 h-3.5" />
                                            <span>Edit</span>
                                          </button>
                                          {pendingDeleteRosterId === s.student_id ? (
                                            <span className="inline-flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  dbStore.deleteStudent(s.student_id);
                                                  setPendingDeleteRosterId(null);
                                                  loadAttendance();
                                                  setNotification(`Student ${s.first_name} ${s.last_name} removed.`);
                                                  setTimeout(() => setNotification(null), 3000);
                                                }}
                                                className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                              >
                                                Confirm
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setPendingDeleteRosterId(null)}
                                                className="px-1.5 py-0.5 border border-slate-200 rounded text-slate-600 text-[10px] cursor-pointer"
                                              >
                                                Cancel
                                              </button>
                                            </span>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => setPendingDeleteRosterId(s.student_id)}
                                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                              title="Delete Student"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* SUB-TAB 3: CLASSES & BATCHES */}
          {classesSubTab === 'classes' && canManageClasses && (
            <LazyModuleBoundary name="Class & Batch Management">
              <ClassBatchManagementModule
                userRole="teacher"
                onNavigateToAttendance={(cId) => {
                  setSelectedClassId(cId);
                  setClassesSubTab('attendance');
                }}
                onNavigateToExams={(cId) => {
                  setSelectedClassId(cId);
                  navigateTeacherTab('exams');
                }}
              />
            </LazyModuleBoundary>
          )}
        </ModuleShell>
      )}

      {/* MODULE 3: EXAMS, GRADEBOOK & REPORTS HUB */}
      {activeModule === 'exams_hub' && (
        <ModuleShell
          eyebrow="Assessment & Reporting"
          title="Gradebook, Exams, Online CBT & Class Reports"
          description="Continuous assessment mark entry, WYSIWYG report preview, online CBT tests, and class performance exports."
          icon={<Award className="w-5 h-5" />}
          accent="indigo"
          tabs={examsSubTabs}
          activeTab={examsSubTab}
          onTabChange={(t) => setExamsSubTab(t as ExamsHubSubTab)}
        >
          {(examsSubTab === 'exams' || examsSubTab === 'exams_preview') && (canEnterMarks || canViewGrades) && (
            <div className="space-y-4">
              {!canEnterMarks && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <span className="font-bold">Grade Entry Restricted by Administration:</span> Gradebook mark submission has been restricted for your instructor account. You have read-only access to review continuous assessment marks and student grade records.
                  </div>
                </div>
              )}
              <LazyModuleBoundary name="Exams & Gradebook">
                <ExamManagementModule
                  userRole="teacher"
                  initialSubTab={examsSubTab === 'exams_preview' ? 'preview_editor' : undefined}
                />
              </LazyModuleBoundary>
            </div>
          )}

          {examsSubTab === 'online_cbt' && canManageOnlineExams && (
            <LazyModuleBoundary name="Online CBT Manager">
              <OnlineExamManagerModule
                userRole="teacher"
                assignedClassIds={classes.map((c) => c.class_id)}
                currentUserName={teacherProfile ? `${teacherProfile.first_name} ${teacherProfile.last_name}` : 'Faculty Instructor'}
              />
            </LazyModuleBoundary>
          )}

          {examsSubTab === 'teacher_reports' && (() => {
            const classStudents = dbStore.getStudents().filter((s) => s.class_id === selectedClassId);
            const classIds = new Set(classStudents.map((s) => s.student_id));
            const termScores = dbStore
              .getSubjectScores()
              .filter((sc) => classIds.has(sc.student_id) && dbStore.normalizeTermKey(sc.term) === dbStore.normalizeTermKey(selectedTerm));
            const attAll = dbStore.getAttendance().filter((a) => classIds.has(a.student_id));
            const attPresent = attAll.filter((a) => a.status === 'present' || a.status === 'late').length;
            const classAttRate = attAll.length > 0 ? Math.round((attPresent / attAll.length) * 100) : 100;

            const avgScore =
              termScores.length > 0
                ? Math.round(termScores.reduce((sum, s) => sum + (Number(s.final_score) || 0), 0) / termScores.length)
                : 0;
            const passCount = termScores.filter((s) => (Number(s.final_score) || 0) >= 50).length;
            const passRate = termScores.length > 0 ? Math.round((passCount / termScores.length) * 100) : 0;

            const studentPerformance = classStudents
              .map((stu) => {
                const stuScores = termScores.filter((sc) => sc.student_id === stu.student_id);
                const avg =
                  stuScores.length > 0
                    ? Math.round(stuScores.reduce((sum, s) => sum + (Number(s.final_score) || 0), 0) / stuScores.length)
                    : null;
                const stuAtt = attAll.filter((a) => a.student_id === stu.student_id);
                const stuAttRate =
                  stuAtt.length > 0
                    ? Math.round((stuAtt.filter((a) => a.status === 'present' || a.status === 'late').length / stuAtt.length) * 100)
                    : 100;
                return { student: stu, subjectCount: stuScores.length, avg, attRate: stuAttRate };
              })
              .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));

            return (
              <div className="space-y-5">
                <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Student Performance &amp; Class Reports ({currentClassObj ? `${currentClassObj.class_name} ${currentClassObj.section}` : 'Class'})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Subject performance analytics, attendance summaries, CSV markbooks, and printable report cards for {selectedTerm}.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setShowReportCardsModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Report Cards</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = exportDetailedEnteredResultsCsv({
                          classId: selectedClassId || 'all',
                          term: selectedTerm,
                          classes,
                          students: dbStore.getStudents(),
                          assessmentCols: dbStore.getAssessmentColumns(selectedTerm),
                        });
                        setNotification(`Exported ${res.rowCount} score row(s) to ${res.filename}.`);
                        setTimeout(() => setNotification(null), 3500);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 font-semibold text-emerald-900 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Export Results CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const header = ['Admission No', 'Student Name', 'Subjects Graded', 'Average %', 'Attendance Rate %'];
                        const rows = studentPerformance.map((p) => [
                          p.student.admission_no,
                          `${p.student.first_name} ${p.student.last_name}`,
                          p.subjectCount,
                          p.avg !== null ? `${p.avg}%` : '—',
                          `${p.attRate}%`,
                        ]);
                        const label = currentClassObj ? `${currentClassObj.class_name}_${currentClassObj.section}` : 'Class';
                        triggerCsvDownload(`Class_Performance_${safeFileSlug(label)}_${safeFileSlug(selectedTerm)}.csv`, [header, ...rows]);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 font-semibold text-indigo-900 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Performance CSV</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-blue-50/70 rounded-xl border border-blue-200 p-4">
                    <div className="text-[11px] font-semibold uppercase text-blue-700">Learners in Class</div>
                    <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">{classStudents.length}</div>
                  </div>
                  <div className="bg-indigo-50/70 rounded-xl border border-indigo-200 p-4">
                    <div className="text-[11px] font-semibold uppercase text-indigo-700">Class Mean Score</div>
                    <div className="text-xl font-bold text-indigo-800 font-mono tabular-nums mt-1">{avgScore}%</div>
                  </div>
                  <div className="bg-emerald-50/70 rounded-xl border border-emerald-200 p-4">
                    <div className="text-[11px] font-semibold uppercase text-emerald-700">Pass Rate (&ge;50%)</div>
                    <div className="text-xl font-bold text-emerald-800 font-mono tabular-nums mt-1">{passRate}%</div>
                  </div>
                  <div className="bg-teal-50/70 rounded-xl border border-teal-200 p-4">
                    <div className="text-[11px] font-semibold uppercase text-teal-700">Attendance Rate</div>
                    <div className="text-xl font-bold text-teal-800 font-mono tabular-nums mt-1">{classAttRate}%</div>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5">
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                          <th className="py-2.5 px-3">Rank</th>
                          <th className="py-2.5 px-3">Admission No</th>
                          <th className="py-2.5 px-3">Student</th>
                          <th className="py-2.5 px-3 text-right">Subjects Graded</th>
                          <th className="py-2.5 px-3 text-right">Term Average</th>
                          <th className="py-2.5 px-3 text-right">Attendance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentPerformance.map((row, idx) => (
                          <tr key={row.student.student_id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-600">#{idx + 1}</td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">{row.student.admission_no}</td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {row.student.first_name} {row.student.last_name}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">{row.subjectCount}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">
                              {row.avg !== null ? (
                                <span className={row.avg >= 50 ? 'text-emerald-700' : 'text-rose-700'}>{row.avg}%</span>
                              ) : (
                                <span className="text-slate-400">No marks</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                              {row.attRate}%
                            </td>
                          </tr>
                        ))}
                        {studentPerformance.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-6 text-center text-slate-500">
                              No learners enrolled in the selected class.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}
        </ModuleShell>
      )}

      {/* MODULE 4: CURRICULUM, ASSIGNMENTS & PHONICS HUB */}
      {activeModule === 'curriculum_hub' && (
        <ModuleShell
          eyebrow="Teaching & Learning Content"
          title="Curriculum, MoE Zambia, Notes & Phonics"
          description="Syllabus focus units, Zambia Ministry of Education curriculum guides, assignments, Jolly Phonics, and subject combinations."
          icon={<BookOpen className="w-5 h-5" />}
          accent="violet"
          tabs={curriculumSubTabs}
          activeTab={curriculumSubTab}
          onTabChange={(t) => setCurriculumSubTab(t as CurriculumHubSubTab)}
        >
          {curriculumSubTab === 'syllabus_focus' && (canManageSyllabus || canViewSyllabus) && (
            <div className="space-y-4">
              {!canManageSyllabus && (
                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>Syllabus Focus Authoring Restricted:</strong> Configuring syllabus focus topics and study guides is restricted. You have read-only access to published curriculum units.
                  </span>
                </div>
              )}
              <LazyModuleBoundary name="Syllabus Focus">
                <SyllabusFocusModule
                  userRole="teacher"
                  classId={selectedClassId}
                  onOpenOnlineExam={() => navigateTeacherTab('online_cbt')}
                />
              </LazyModuleBoundary>
            </div>
          )}

          {curriculumSubTab === 'moe_zambia' && (
            <LazyModuleBoundary name="MoE Zambia Curricula">
              <ZambiaCurriculumHubModule classId={selectedClassId} />
            </LazyModuleBoundary>
          )}

          {curriculumSubTab === 'materials' && (canManageMaterials || canViewMaterials) && (
            <div className="space-y-4">
              {!canManageMaterials && (
                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>Study Notes Upload Restricted:</strong> Uploading new learning materials and homework is restricted by Administration. You can browse and download published curriculum files.
                  </span>
                </div>
              )}
              <LazyModuleBoundary name="Learning Materials">
                <LearningMaterialsModule
                  forcedRole="teacher"
                  classId={selectedClassId}
                  sectionDivision={currentClassObj ? dbStore.getClassDivision(currentClassObj) : 'ALL'}
                />
              </LazyModuleBoundary>
            </div>
          )}

          {curriculumSubTab === 'phonics' && (
            <LazyModuleBoundary name="Jolly Phonics">
              <JollyPhonicsReadingModule
                userRole="teacher"
                classId={selectedClassId}
                classes={classes}
                currentTeacherId={teacherProfile?.teacher_id}
                currentUserName={teacherProfile ? `${teacherProfile.first_name} ${teacherProfile.last_name}` : currentUser?.username}
              />
            </LazyModuleBoundary>
          )}

          {curriculumSubTab === 'bible' && canAccessBible && (
            <LazyModuleBoundary name="Bible Reader">
              <BibleReaderModule />
            </LazyModuleBoundary>
          )}

          {curriculumSubTab === 'combinations' && (canManageClasses || canEnterMarks || canViewGrades) && (
            <LazyModuleBoundary name="Subject Pathways">
              <SubjectCombinationsModule userRole="teacher" />
            </LazyModuleBoundary>
          )}
        </ModuleShell>
      )}

      {/* MODULE 5: TIMETABLE & ACADEMIC CALENDAR */}
      {activeModule === 'timetable_hub' && (
        <ModuleShell
          eyebrow="Schedule & Events"
          title="Weekly Timetable & School Calendar"
          description="Weekly class teaching periods and institutional term calendar events."
          icon={<Calendar className="w-5 h-5" />}
          accent="sky"
          tabs={timetableSubTabs}
          activeTab={timetableSubTab}
          onTabChange={(t) => setTimetableSubTab(t as TimetableHubSubTab)}
        >
          {timetableSubTab === 'timetable' && (canManageTimetable || canViewTimetable) && (
            <div className="space-y-4">
              {!canManageTimetable && (
                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>Timetable Scheduling Restricted:</strong> You have view-only access to published period timetables. Timetable modification is restricted by Administration.
                  </span>
                </div>
              )}
              <LazyModuleBoundary name="Class Timetable">
                <TimetableManagementModule userRole="teacher" defaultClassId={selectedClassId} />
              </LazyModuleBoundary>
            </div>
          )}

          {timetableSubTab === 'calendar' && (
            <LazyModuleBoundary name="School Calendar">
              <SchoolCalendarModule />
            </LazyModuleBoundary>
          )}
        </ModuleShell>
      )}

      {/* MODULE 6: LIVE CLASSROOM, CONDUCT & LIBRARY */}
      {activeModule === 'campus_live' && canAccessCampusLive && (
        <ModuleShell
          eyebrow="Live Teaching & Student Support"
          title="Live Lessons, Whiteboard, Conduct & Library"
          description="Host live interactive video lessons and whiteboards, log conduct incidents, and manage library loans."
          icon={<Video className="w-5 h-5" />}
          accent="amber"
          tabs={campusLiveSubTabs}
          activeTab={activeCampusLiveSubTab}
          onTabChange={(t) => setCampusLiveSubTab(t as CampusLiveSubTab)}
        >
          <LazyModuleBoundary name="Campus & Live Tools">
            {activeCampusLiveSubTab === 'live_lessons' && canManageLiveLessons && (
              <LiveVideoLessonsModule
                userRole="teacher"
                defaultClassId={selectedClassId}
                initialView={liveInitialView}
              />
            )}

            {activeCampusLiveSubTab === 'clinic' && <ClinicSickbayModule />}
            {activeCampusLiveSubTab === 'gate_security' && <GateVisitorAndRfidModule />}

            {activeCampusLiveSubTab === 'discipline' && canAccessDiscipline && (
              <DisciplineManagementModule
                userRole="teacher"
                allowedClassIds={classes.map((c) => c.class_id)}
              />
            )}

            {activeCampusLiveSubTab === 'library' && canAccessLibrary && (
              <LibraryManagementModule userRole="teacher" />
            )}
          </LazyModuleBoundary>
        </ModuleShell>
      )}

      {/* MODULE 7: NOTICES & COMMUNICATION SUITE */}
      {activeModule === 'communication' && (canAccessCommunication || canViewNotices) && (
        <ModuleShell
          eyebrow="Messaging & Circulars"
          title={canAccessCommunication ? 'Announcements & Communication Suite' : 'School Notice Board & Circulars'}
          description={
            canAccessCommunication
              ? 'Publish parent circulars, exchange internal messages, manage tasks, polls, and shared school documents.'
              : 'Read and manage published school announcements and parent circulars.'
          }
          icon={<MessageSquare className="w-5 h-5" />}
          accent="sky"
          tabs={commSubTabs}
          activeTab={activeCommSubTab}
          onTabChange={(t) => setCommSubTab(t as CommSubTab)}
        >
          <LazyModuleBoundary name="Communication Tools">
            {activeCommSubTab === 'notices' && (canViewNotices || canAccessCommunication) && (
              <NoticeBoardModule allowedClassIds={teacherProfile ? classes.map((c) => c.class_id) : undefined} />
            )}

            {activeCommSubTab === 'comm_suite' && canAccessCommunication && (
              <CommunicationCollaborationModule initialModule={commSubModule} />
            )}
          </LazyModuleBoundary>
        </ModuleShell>
      )}

      {/* MODULE 8: TEACHER HR SELF-SERVICE */}
      {activeModule === 'hr_portal' && canAccessHrPortal && (
        <ModuleShell
          eyebrow="Staff Self-Service"
          title={canViewPayslips || canManageFinance ? 'My HR Profile, Leave & Payslips' : 'My HR Profile & Leave Requests'}
          description={
            canViewPayslips || canManageFinance
              ? 'Inspect your employee dossier, attendance log, leave applications, payslips, and subject allocations.'
              : 'Inspect your employee dossier, attendance log, leave applications, and subject allocations.'
          }
          icon={<Briefcase className="w-5 h-5" />}
          accent="blue"
        >
          <LazyModuleBoundary name="Staff HR Portal">
            <HumanResourceManagementModule initialModule={hrSubModule} selfServiceOnly={true} />
          </LazyModuleBoundary>
        </ModuleShell>
      )}

      {/* MODULE 9: PERMITTED ACCOUNTS & FEES HUB */}
      {activeModule === 'accounts_hub' && canViewAccounts && (
        <ModuleShell
          eyebrow="Accounts · Permitted Access"
          title="Accounts & Fee Balances (ZMW)"
          description={
            canManageFinance
              ? 'Full fee ledger, collections, invoices, defaulters, and financial management enabled for your account.'
              : 'Read-only student fee ledger & balances for your classes (accounts management restricted).'
          }
          icon={<Wallet className="w-5 h-5" />}
          accent="emerald"
        >
          {canManageFinance ? (
            <LazyModuleBoundary name="Finance & Accounts">
              <FinancialManagementModule
                section={financeSectionTab}
                onSelectSection={setFinanceSectionTab}
              />
            </LazyModuleBoundary>
          ) : (() => {
            const classIdsSet = new Set(classes.map((c) => c.class_id));
            const allStus = dbStore.getStudents();
            const feeRows = dbStore.getFees().filter((f) => {
              const stu = allStus.find((s) => s.student_id === f.student_id);
              return stu && stu.class_id !== null ? classIdsSet.has(stu.class_id) : false;
            });
            return (
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Class Fee Balances Ledger (Read-Only)</h3>
                    <p className="text-xs text-slate-500">
                      Showing tuition invoices for learners in your assigned classes. Recording payments requires Finance permission.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                    {feeRows.length} Invoice(s)
                  </span>
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                        <th className="py-2.5 px-3">Admission No</th>
                        <th className="py-2.5 px-3">Learner</th>
                        <th className="py-2.5 px-3">Invoice</th>
                        <th className="py-2.5 px-3 text-right">Billed (ZMW)</th>
                        <th className="py-2.5 px-3 text-right">Paid (ZMW)</th>
                        <th className="py-2.5 px-3 text-right">Balance (ZMW)</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {feeRows.map((f) => {
                        const total = Number(f.total_amount) || 0;
                        const paid = Number(f.paid_amount) || 0;
                        const bal = Math.max(0, total - paid);
                        return (
                          <tr key={f.fee_id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 font-mono text-slate-600">{f.admission_no}</td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {f.first_name} {f.last_name}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">{f.title}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">K {total.toFixed(2)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">K {paid.toFixed(2)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700">K {bal.toFixed(2)}</td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  f.status === 'paid'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : f.status === 'partial'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {f.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {feeRows.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-500">
                            No fee records found for your assigned classes.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}
        </ModuleShell>
      )}

      {/* NO ACCESS FALLBACK */}
      {activeModule === 'no_access' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-xl mx-auto space-y-4 shadow-sm my-8">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">Module Access Restricted by Administration</h3>
          <p className="text-slate-600 text-xs leading-relaxed">
            School Administration has restricted operational modules for your instructor account. Please contact the Principal, Headteacher, or Academic Administration to request permission assignment.
          </p>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-xl text-xs text-slate-600 font-mono">
            Instructor Account: @{currentUser?.username || 'teacher'}
          </div>
        </div>
      )}

      {/* Modals for Student Management */}
      {studentToEdit && (
        <LazyModuleBoundary name="Edit Student" modal>
          <EditStudentModal
            student={studentToEdit}
            onClose={() => setStudentToEdit(null)}
            onUpdated={() => {
              setStudentToEdit(null);
              loadAttendance();
              setNotification('Student details updated successfully.');
              setTimeout(() => setNotification(null), 3000);
            }}
            onDeleted={() => {
              setStudentToEdit(null);
              loadAttendance();
              setNotification('Student record removed.');
              setTimeout(() => setNotification(null), 3000);
            }}
          />
        </LazyModuleBoundary>
      )}

      {showBulkImport && (
        <LazyModuleBoundary name="Bulk Upload Hub" modal>
          <BulkUploadHubModal
            initialTab={bulkUploadTab}
            defaultClassId={selectedClassId}
            defaultSubject={selectedSubject}
            onClose={() => setShowBulkImport(false)}
            onSuccess={(msg) => {
              setShowBulkImport(false);
              loadAttendance();
              setNotification(msg);
              setTimeout(() => setNotification(null), 3500);
            }}
          />
        </LazyModuleBoundary>
      )}

      {showAddStudent && (
        <LazyModuleBoundary name="Enroll Pupil" modal>
          <AddStudentModal
            defaultClassId={selectedClassId}
            onClose={() => setShowAddStudent(false)}
            onStudentAdded={() => {
              setShowAddStudent(false);
              loadAttendance();
              setNotification('New pupil successfully enrolled into classroom.');
              setTimeout(() => setNotification(null), 3000);
            }}
          />
        </LazyModuleBoundary>
      )}

      {showReportCardsModal && (
        <LazyModuleBoundary name="Printable Report Cards" modal>
          <PrintableReportCardModal
            student={dbStore.getStudents().find((s) => s.class_id === selectedClassId)}
            initialTerm={selectedTerm}
            onClose={() => setShowReportCardsModal(false)}
          />
        </LazyModuleBoundary>
      )}
    </div>
  );
};
