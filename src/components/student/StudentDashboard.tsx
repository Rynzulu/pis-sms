import React, { useState, useEffect } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import {
  User,
  Award,
  CalendarCheck,
  Clock,
  Printer,
  BookOpen,
  FileText,
  Laptop,
  Lock,
  ShieldAlert,
  Target,
  Bell,
  UserPlus,
  Eye,
  EyeOff,
  CheckCircle2,
  X,
  Video,
  Camera,
  Calendar,
  Unlock,
  MessageSquare,
  Banknote,
  Library,
  Building2,
  Bus,
  Image as ImageIcon,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { Student, SecondaryReportColumnId, CommunicationModuleKey } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';
import { PassportPhotoUploader } from '../common/PassportPhotoUploader';
import { YearTermSelector } from '../common/YearTermSelector';
import { ModuleShell, ModuleAccent, ModuleSubTabItem, MODULE_ACCENT_STYLES } from '../common/ModuleShell';
import {
  getReportTableColumnWidths,
  getReportColumnTotalIndex,
  getReportColumnDisplayCell,
} from '../../services/marksCriteria';

const PrintableReportCardModal = lazyWithRetry(
  () => import('../modals/PrintableReportCardModal').then((m) => ({ default: m.PrintableReportCardModal })),
  { moduleName: 'Printable Report Cards' }
);
const LearningMaterialsModule = lazyWithRetry(
  () => import('../materials/LearningMaterialsModule').then((m) => ({ default: m.LearningMaterialsModule })),
  { moduleName: 'Learning Materials' }
);
const StudentOnlineExamPortal = lazyWithRetry(
  () => import('../exam/StudentOnlineExamPortal').then((m) => ({ default: m.StudentOnlineExamPortal })),
  { moduleName: 'Online CBT Exams' }
);
const SyllabusFocusModule = lazyWithRetry(
  () => import('../syllabus/SyllabusFocusModule').then((m) => ({ default: m.SyllabusFocusModule })),
  { moduleName: 'Syllabus Focus' }
);
const ZambiaCurriculumHubModule = lazyWithRetry(
  () => import('../zambia/ZambiaCurriculumHubModule').then((m) => ({ default: m.ZambiaCurriculumHubModule })),
  { moduleName: 'MoE Zambia Curricula' }
);
const TimetableManagementModule = lazyWithRetry(
  () => import('../timetable/TimetableManagementModule').then((m) => ({ default: m.TimetableManagementModule })),
  { moduleName: 'Class Timetable' }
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
const DisciplineManagementModule = lazyWithRetry(
  () => import('../services/DisciplineManagementModule').then((m) => ({ default: m.DisciplineManagementModule })),
  { moduleName: 'Conduct & Discipline' }
);
const LibraryManagementModule = lazyWithRetry(
  () => import('../services/LibraryManagementModule').then((m) => ({ default: m.LibraryManagementModule })),
  { moduleName: 'School Library' }
);
const OtherServicesHubModule = lazyWithRetry(
  () => import('../services/OtherServicesHubModule').then((m) => ({ default: m.OtherServicesHubModule })),
  { moduleName: 'School Photo Gallery' }
);
const BibleReaderModule = lazyWithRetry(
  () => import('../bible/BibleReaderModule').then((m) => ({ default: m.BibleReaderModule })),
  { moduleName: 'Bible Reader' }
);
const LiveVideoLessonsModule = lazyWithRetry(
  () => import('../lessons/LiveVideoLessonsModule').then((m) => ({ default: m.LiveVideoLessonsModule })),
  { moduleName: 'Live Video Lessons' }
);

type StudentModuleId =
  | 'academics'
  | 'learning_hub'
  | 'schedule'
  | 'campus_fees'
  | 'profile'
  | 'communication';

type AcademicsSubTab = 'grades' | 'cbt_exams';
type LearningSubTab = 'materials' | 'syllabus_focus' | 'moe_zambia' | 'phonics' | 'bible' | 'live_lessons';
type ScheduleSubTab = 'timetable' | 'attendance' | 'calendar';
type CampusFeesSubTab = 'fees' | 'library' | 'discipline';
type CommSubTab = 'notices' | 'gallery' | 'comm_suite';

const STUDENT_COMM_MODULES: CommunicationModuleKey[] = [
  'internal_messaging',
  'news_management',
  'discussion_groups',
  'polls',
  'reminders',
  'documents',
  'tasks',
];

export const StudentDashboard: React.FC<{ initialTab?: string; navSeq?: number }> = ({ initialTab, navSeq }) => {
  const { studentProfile, currentUser, createParentForStudent, canSwitchRole } = useAuth();

  // Admin/Teacher-governed authorization matrix checks (All locked by default for pupils):
  const canTakeExams = dbStore.isUserAuthorized(currentUser, 'can_take_online_exams');
  const canViewGrades = dbStore.isUserAuthorized(currentUser, 'can_view_grades');
  const canViewAttendance = dbStore.isUserAuthorized(currentUser, 'can_view_attendance');
  const canViewTimetable = dbStore.isUserAuthorized(currentUser, 'can_view_timetable');
  const canViewMaterials = dbStore.isUserAuthorized(currentUser, 'can_view_materials');
  const canPrintReports = dbStore.isUserAuthorized(currentUser, 'can_print_reports');
  const canViewSyllabus = dbStore.isUserAuthorized(currentUser, 'can_view_syllabus');
  const canJoinLiveLessons = dbStore.isUserAuthorized(currentUser, 'can_join_live_lessons');
  const canViewFees = dbStore.isUserAuthorized(currentUser, 'can_view_fees');
  const canAccessLibrary = dbStore.isUserAuthorized(currentUser, 'can_access_library');
  const canAccessDiscipline = dbStore.isUserAuthorized(currentUser, 'can_access_discipline');
  const canViewNotices = dbStore.isUserAuthorized(currentUser, 'can_view_notices');
  const canAccessCommunication = dbStore.isUserAuthorized(currentUser, 'can_access_communication');
  const canViewProfile = dbStore.isUserAuthorized(currentUser, 'can_view_profile');
  const canViewCalendar = dbStore.isUserAuthorized(currentUser, 'can_view_calendar');
  const canViewMoeBooks = dbStore.isUserAuthorized(currentUser, 'can_view_moe_books');
  const canAccessBible = dbStore.isUserAuthorized(currentUser, 'can_access_bible');
  const canViewPhonicsPerm = dbStore.isUserAuthorized(currentUser, 'can_view_phonics');

  const resolveInitialModule = (tab?: string): StudentModuleId => {
    if (!tab) {
      if (canViewGrades || canTakeExams) return 'academics';
      if (canViewMaterials || canViewSyllabus || canViewMoeBooks || canViewPhonicsPerm || canAccessBible || canJoinLiveLessons) return 'learning_hub';
      if (canViewTimetable || canViewAttendance || canViewCalendar) return 'schedule';
      if (canViewFees || canAccessLibrary || canAccessDiscipline) return 'campus_fees';
      if (canViewProfile) return 'profile';
      if (canViewNotices || canAccessCommunication) return 'communication';
      return 'academics';
    }
    if (tab === 'academics' || (tab === 'grades' && canViewGrades) || ((tab === 'cbt_exams' || tab === 'online_cbt') && canTakeExams)) {
      return 'academics';
    }
    if (
      tab === 'learning_hub' ||
      (tab === 'moe_zambia' && canViewMoeBooks) ||
      tab === 'phonics' ||
      (tab === 'bible' && canAccessBible) ||
      (tab === 'materials' && canViewMaterials) ||
      (tab === 'syllabus_focus' && canViewSyllabus) ||
      ((tab === 'live_lessons' || tab === 'whiteboard') && canJoinLiveLessons)
    ) {
      return 'learning_hub';
    }
    if (
      tab === 'schedule' ||
      (tab === 'calendar' && canViewCalendar) ||
      (tab === 'timetable' && canViewTimetable) ||
      (tab === 'attendance' && canViewAttendance)
    ) {
      return 'schedule';
    }
    if (
      tab === 'campus_fees' ||
      (tab === 'fees' && canViewFees) ||
      (tab === 'library' && canAccessLibrary) ||
      (tab === 'discipline' && canAccessDiscipline)
    ) {
      return 'campus_fees';
    }
    if (tab === 'profile' && canViewProfile) {
      return 'profile';
    }
    if (
      (tab === 'notices' && canViewNotices) ||
      ((tab === 'gallery' || tab === 'communication' || (STUDENT_COMM_MODULES as string[]).includes(tab)) &&
        canAccessCommunication)
    ) {
      return 'communication';
    }
    return canViewGrades || canTakeExams ? 'academics' : 'learning_hub';
  };

  const [activeModule, setActiveModule] = useState<StudentModuleId>(() => resolveInitialModule(initialTab));
  const [academicsSubTab, setAcademicsSubTab] = useState<AcademicsSubTab>(() => {
    if ((initialTab === 'cbt_exams' || initialTab === 'online_cbt') && canTakeExams) return 'cbt_exams';
    return canViewGrades ? 'grades' : 'cbt_exams';
  });
  const [learningSubTab, setLearningSubTab] = useState<LearningSubTab>(() => {
    if (initialTab === 'moe_zambia' && canViewMoeBooks) return 'moe_zambia';
    if (initialTab === 'bible' && canAccessBible) return 'bible';
    if (initialTab === 'phonics') return 'phonics';
    if (initialTab === 'syllabus_focus' && canViewSyllabus) return 'syllabus_focus';
    if ((initialTab === 'live_lessons' || initialTab === 'whiteboard') && canJoinLiveLessons) return 'live_lessons';
    if (initialTab === 'materials' && canViewMaterials) return 'materials';
    return canViewMaterials
      ? 'materials'
      : canViewSyllabus
      ? 'syllabus_focus'
      : canViewMoeBooks
      ? 'moe_zambia'
      : canAccessBible
      ? 'bible'
      : canJoinLiveLessons
      ? 'live_lessons'
      : 'phonics';
  });
  const [scheduleSubTab, setScheduleSubTab] = useState<ScheduleSubTab>(() => {
    if (initialTab === 'attendance' && canViewAttendance) return 'attendance';
    if (initialTab === 'calendar' && canViewCalendar) return 'calendar';
    return canViewTimetable ? 'timetable' : canViewAttendance ? 'attendance' : 'calendar';
  });
  const [campusFeesSubTab, setCampusFeesSubTab] = useState<CampusFeesSubTab>(() => {
    if (initialTab === 'library' && canAccessLibrary) return 'library';
    if (initialTab === 'discipline' && canAccessDiscipline) return 'discipline';
    return canViewFees ? 'fees' : canAccessLibrary ? 'library' : 'discipline';
  });
  const [commSubTab, setCommSubTab] = useState<CommSubTab>(() => {
    if (initialTab === 'gallery' && canAccessCommunication) return 'gallery';
    if (
      canAccessCommunication &&
      (initialTab === 'communication' || (initialTab && (STUDENT_COMM_MODULES as string[]).includes(initialTab)))
    ) {
      return 'comm_suite';
    }
    return canViewNotices ? 'notices' : 'comm_suite';
  });
  const [commSubModule, setCommSubModule] = useState<CommunicationModuleKey>(() =>
    initialTab && (STUDENT_COMM_MODULES as string[]).includes(initialTab)
      ? (initialTab as CommunicationModuleKey)
      : 'internal_messaging'
  );
  const [liveInitialView, setLiveInitialView] = useState<'lessons' | 'whiteboard'>(() =>
    initialTab === 'whiteboard' ? 'whiteboard' : 'lessons'
  );
  const [targetExamIdForPortal, setTargetExamIdForPortal] = useState<string | null>(null);

  const navigateStudentTab = (tabKey: string) => {
    const mod = resolveInitialModule(tabKey);
    setActiveModule(mod);
    if (tabKey === 'grades' && canViewGrades) setAcademicsSubTab('grades');
    else if ((tabKey === 'cbt_exams' || tabKey === 'online_cbt') && canTakeExams) setAcademicsSubTab('cbt_exams');
    else if (tabKey === 'materials' && canViewMaterials) setLearningSubTab('materials');
    else if (tabKey === 'syllabus_focus' && canViewSyllabus) setLearningSubTab('syllabus_focus');
    else if (tabKey === 'moe_zambia' && canViewMoeBooks) setLearningSubTab('moe_zambia');
    else if (tabKey === 'bible' && canAccessBible) setLearningSubTab('bible');
    else if (tabKey === 'phonics') setLearningSubTab('phonics');
    else if ((tabKey === 'live_lessons' || tabKey === 'whiteboard') && canJoinLiveLessons) {
      setLiveInitialView(tabKey === 'whiteboard' ? 'whiteboard' : 'lessons');
      setLearningSubTab('live_lessons');
    } else if (tabKey === 'timetable' && canViewTimetable) setScheduleSubTab('timetable');
    else if (tabKey === 'attendance' && canViewAttendance) setScheduleSubTab('attendance');
    else if (tabKey === 'calendar' && canViewCalendar) setScheduleSubTab('calendar');
    else if (tabKey === 'fees' && canViewFees) setCampusFeesSubTab('fees');
    else if (tabKey === 'library' && canAccessLibrary) setCampusFeesSubTab('library');
    else if (tabKey === 'discipline' && canAccessDiscipline) setCampusFeesSubTab('discipline');
    else if (tabKey === 'notices' && canViewNotices) setCommSubTab('notices');
    else if (tabKey === 'gallery' && canAccessCommunication) setCommSubTab('gallery');
    else if ((tabKey === 'communication' || (STUDENT_COMM_MODULES as string[]).includes(tabKey)) && canAccessCommunication) {
      if ((STUDENT_COMM_MODULES as string[]).includes(tabKey)) {
        setCommSubModule(tabKey as CommunicationModuleKey);
      }
      setCommSubTab('comm_suite');
    }
  };

  const openModuleExam = (examId: string) => {
    setTargetExamIdForPortal(examId);
    navigateStudentTab('cbt_exams');
  };

  useEffect(() => {
    if (initialTab) {
      navigateStudentTab(initialTab);
    }
  }, [initialTab, navSeq]);

  const availableTerms = dbStore.getAvailableTerms();
  const lastActiveTermRef = React.useRef<string>(dbStore.getCurrentTerm());
  const [selectedTerm, setSelectedTerm] = useState(() => dbStore.getCurrentTerm());
  const [attendanceTermFilter, setAttendanceTermFilter] = useState<string>('all');
  const [showPrintModal, setShowPrintModal] = useState(false);

  const [, setStoreTick] = useState(0);
  useEffect(() => {
    return dbStore.subscribe(() => {
      const nextActive = dbStore.getCurrentTerm();
      if (nextActive !== lastActiveTermRef.current) {
        setSelectedTerm((prev) =>
          dbStore.normalizeTermKey(prev) === dbStore.normalizeTermKey(lastActiveTermRef.current) ? nextActive : prev
        );
        lastActiveTermRef.current = nextActive;
      }
      setStoreTick((t) => t + 1);
    });
  }, []);

  // Create Parent User Modal state
  const [showCreateParentModal, setShowCreateParentModal] = useState(false);
  const [parentFullName, setParentFullName] = useState('');
  const [parentUsername, setParentUsername] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPassword, setParentPassword] = useState('');
  const [parentConfirmPassword, setParentConfirmPassword] = useState('');
  const [showParentPwd, setShowParentPwd] = useState(false);
  const [isCreatingParent, setIsCreatingParent] = useState(false);
  const [parentModalError, setParentModalError] = useState<string | null>(null);
  const [parentBannerMessage, setParentBannerMessage] = useState<string | null>(null);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);

  const allStudents = dbStore.getStudents();
  const matchedLiveStudent = currentUser ? allStudents.find((s) => s.user_id === currentUser.id) : undefined;
  const student: Student | undefined =
    matchedLiveStudent || studentProfile || (canSwitchRole ? allStudents[0] : undefined);

  const resultLock = dbStore.getResultLock(selectedTerm);
  const studentLockInfo = student
    ? dbStore.isResultLockedForStudent(student.student_id, selectedTerm)
    : { locked: resultLock.locked_for_learners, reason: resultLock.locked_reason || '', scope: 'term' as const };
  const isLockedForLearner = studentLockInfo.locked;
  const lockReasonText =
    studentLockInfo.reason ||
    resultLock.locked_reason ||
    `Results for ${selectedTerm} are withheld until officially authorized and released by the Headteacher or School Administrator.`;

  if (!student) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center max-w-lg mx-auto">
        <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-3">
          <User className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">No Student Profile Enrolled</h3>
        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
          There are currently no student records enrolled in the system. The administrator can register or bulk import students from the Admin Portal.
        </p>
      </div>
    );
  }

  const report = dbStore.getOfficialScholasticReport(student.student_id, selectedTerm);
  const reportLayout = dbStore.getReportCardLayout(student.class_id);
  const attendanceData = dbStore.getStudentAttendanceHistory(student.student_id);
  const studentNotices = dbStore.getNotices({
    role: 'student',
    classId: student.class_id || undefined,
  });
  const linkedParentUser = student.parent_id ? dbStore.getUsers().find((u) => u.id === student.parent_id) : undefined;
  const studentLiveLessons = dbStore.getLiveLessons(student.class_id || undefined, { viewerRole: 'student' });
  const activeLiveLessons = studentLiveLessons.filter((l) => l.status === 'live');
  const jpPlan = dbStore.getStudentJollyPhonicsPlan(student.student_id);
  const jpOpen = Boolean(jpPlan?.unlocked);
  const canViewPhonics = canViewPhonicsPerm || jpOpen;

  const handleOpenCreateParent = () => {
    setParentFullName(student.parent_name || '');
    setParentUsername('');
    setParentEmail('');
    setParentPassword('');
    setParentConfirmPassword('');
    setShowParentPwd(false);
    setParentModalError(null);
    setShowCreateParentModal(true);
  };

  const handleCreateParentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setParentModalError(null);

    if (!parentFullName.trim()) {
      setParentModalError("Please enter the parent or guardian's full name.");
      return;
    }
    if (!parentUsername.trim() || parentUsername.trim().length < 3) {
      setParentModalError('Username must be at least 3 characters.');
      return;
    }
    if (parentPassword.length < 6) {
      setParentModalError('Password must be at least 6 characters.');
      return;
    }
    if (parentPassword !== parentConfirmPassword) {
      setParentModalError('Passwords do not match.');
      return;
    }

    setIsCreatingParent(true);
    const res = await createParentForStudent({
      studentId: student.student_id,
      fullName: parentFullName.trim(),
      username: parentUsername.trim(),
      email: parentEmail.trim() || undefined,
      password: parentPassword,
    });
    setIsCreatingParent(false);

    if (!res.success) {
      setParentModalError(res.message);
      return;
    }

    setShowCreateParentModal(false);
    setParentBannerMessage(
      `Parent account "@${res.createdUser?.username || parentUsername.trim()}" created and linked to your profile.`
    );
    setTimeout(() => setParentBannerMessage(null), 6000);
  };

  const handleUpdateStudentPhoto = async (photoUrl: string | undefined) => {
    if (!student) return;
    setIsSavingPhoto(true);
    dbStore.updateStudentPassportPhoto(student.student_id, photoUrl, true);
    const res = await apiClient.pushStudentActivity({ passport_photo_url: photoUrl ?? null });
    setIsSavingPhoto(false);
    setShowPhotoModal(false);
    setParentBannerMessage(
      photoUrl
        ? res.success
          ? 'Passport-size photo saved and synced to your profile.'
          : 'Passport-size photo updated locally.'
        : 'Passport photo removed from your profile.'
    );
    setTimeout(() => setParentBannerMessage(null), 5000);
  };

  const studentModules: {
    id: StudentModuleId;
    label: string;
    icon: React.ReactNode;
    accent: ModuleAccent;
    badge?: string | number;
    visible: boolean;
  }[] = [
    {
      id: 'academics',
      label: 'Academics & CBT Exams',
      icon: <Award className="w-4 h-4" />,
      accent: 'indigo',
      visible: canViewGrades || canTakeExams,
    },
    {
      id: 'learning_hub',
      label: 'Learning & Study Resources',
      icon: <BookOpen className="w-4 h-4" />,
      accent: 'violet',
      badge: canJoinLiveLessons && activeLiveLessons.length > 0 ? `${activeLiveLessons.length} Live` : undefined,
      visible:
        canViewMaterials ||
        canViewSyllabus ||
        canViewMoeBooks ||
        canViewPhonics ||
        canAccessBible ||
        canJoinLiveLessons,
    },
    {
      id: 'schedule',
      label: 'Schedule & Attendance',
      icon: <CalendarCheck className="w-4 h-4" />,
      accent: 'sky',
      badge: canViewAttendance ? `${attendanceData.summary.rate}%` : undefined,
      visible: canViewTimetable || canViewAttendance || canViewCalendar,
    },
    {
      id: 'campus_fees',
      label: 'Fees, Library & Conduct',
      icon: <Banknote className="w-4 h-4" />,
      accent: 'emerald',
      visible: canViewFees || canAccessLibrary || canAccessDiscipline,
    },
    {
      id: 'profile',
      label: 'My Profile & Boarding',
      icon: <User className="w-4 h-4" />,
      accent: 'teal',
      visible: canViewProfile,
    },
    {
      id: 'communication',
      label: 'Notices & Community',
      icon: <MessageSquare className="w-4 h-4" />,
      accent: 'blue',
      badge: canViewNotices ? studentNotices.length : undefined,
      visible: canViewNotices || canAccessCommunication,
    },
  ];

  const visibleModules = studentModules.filter((m) => m.visible);
  const effectiveActiveModule: StudentModuleId | null = visibleModules.some((m) => m.id === activeModule)
    ? activeModule
    : visibleModules[0]?.id || null;

  const academicsTabs: ModuleSubTabItem[] = [
    ...(canViewGrades ? [{ id: 'grades', label: 'Academic Report & Grades', icon: <Award className="w-3.5 h-3.5" /> }] : []),
    ...(canTakeExams ? [{ id: 'cbt_exams', label: 'Online CBT Exams', icon: <Laptop className="w-3.5 h-3.5" /> }] : []),
  ];

  const learningTabs: ModuleSubTabItem[] = [
    ...(canViewMaterials ? [{ id: 'materials', label: 'Assignments & PDFs', icon: <FileText className="w-3.5 h-3.5" /> }] : []),
    ...(canViewSyllabus ? [{ id: 'syllabus_focus', label: 'Syllabus Focus & Notes', icon: <Target className="w-3.5 h-3.5" /> }] : []),
    ...(canViewMoeBooks ? [{ id: 'moe_zambia', label: 'MoE Zambia Curricula & Books', icon: <Library className="w-3.5 h-3.5" /> }] : []),
    ...(canViewPhonics
      ? [
          {
            id: 'phonics',
            label: 'Jolly Phonics & Reading Games',
            icon: <Unlock className="w-3.5 h-3.5 text-teal-600" />,
          },
        ]
      : []),
    ...(canAccessBible ? [{ id: 'bible', label: 'Holy Bible (NKJV / ICB / NIrV)', icon: <BookOpen className="w-3.5 h-3.5 text-emerald-700" /> }] : []),
    ...(canJoinLiveLessons
      ? [
          {
            id: 'live_lessons',
            label: 'Live Lessons & Whiteboard',
            icon: <Video className="w-3.5 h-3.5" />,
            badge: activeLiveLessons.length > 0 ? `${activeLiveLessons.length} Live` : undefined,
          },
        ]
      : []),
  ];

  const scheduleTabs: ModuleSubTabItem[] = [
    ...(canViewTimetable ? [{ id: 'timetable', label: 'Class Timetable', icon: <Clock className="w-3.5 h-3.5" /> }] : []),
    ...(canViewAttendance
      ? [
          {
            id: 'attendance',
            label: 'Attendance History',
            icon: <CalendarCheck className="w-3.5 h-3.5" />,
            badge: `${attendanceData.summary.rate}%`,
          },
        ]
      : []),
    ...(canViewCalendar ? [{ id: 'calendar', label: 'Events & Calendar', icon: <Calendar className="w-3.5 h-3.5" /> }] : []),
  ];

  const campusFeesTabs: ModuleSubTabItem[] = [
    ...(canViewFees ? [{ id: 'fees', label: 'Fee Balances & Refunds', icon: <Banknote className="w-3.5 h-3.5" /> }] : []),
    ...(canAccessLibrary ? [{ id: 'library', label: 'Library Services', icon: <Library className="w-3.5 h-3.5" /> }] : []),
    ...(canAccessDiscipline ? [{ id: 'discipline', label: 'Conduct & Discipline', icon: <ShieldAlert className="w-3.5 h-3.5" /> }] : []),
  ];

  const commTabs: ModuleSubTabItem[] = [
    ...(canViewNotices ? [{ id: 'notices', label: 'School Notices', icon: <Bell className="w-3.5 h-3.5" />, badge: studentNotices.length }] : []),
    ...(canAccessCommunication
      ? [
          { id: 'gallery', label: 'School Gallery', icon: <ImageIcon className="w-3.5 h-3.5" /> },
          { id: 'comm_suite', label: 'Messages, News, Docs & Polls', icon: <MessageSquare className="w-3.5 h-3.5" /> },
        ]
      : []),
  ];

  // Empty dashboard state when Admin/Teacher has not permitted any module yet
  if (visibleModules.length === 0) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Your Dashboard Is Empty</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            No learning modules or records have been enabled for your account yet. Modules will appear here once Administration or your Teacher grants permission.
          </p>
        </div>
      </div>
    );
  }

  const resolvedLearningSubTab: LearningSubTab = learningTabs.some((t) => t.id === learningSubTab)
    ? learningSubTab
    : ((learningTabs[0]?.id as LearningSubTab) || 'materials');
  const resolvedAcademicsSubTab: AcademicsSubTab = academicsTabs.some((t) => t.id === academicsSubTab)
    ? academicsSubTab
    : ((academicsTabs[0]?.id as AcademicsSubTab) || 'grades');
  const resolvedScheduleSubTab: ScheduleSubTab = scheduleTabs.some((t) => t.id === scheduleSubTab)
    ? scheduleSubTab
    : ((scheduleTabs[0]?.id as ScheduleSubTab) || 'timetable');
  const resolvedCampusFeesSubTab: CampusFeesSubTab = campusFeesTabs.some((t) => t.id === campusFeesSubTab)
    ? campusFeesSubTab
    : ((campusFeesTabs[0]?.id as CampusFeesSubTab) || 'fees');
  const resolvedCommSubTab: CommSubTab = commTabs.some((t) => t.id === commSubTab)
    ? commSubTab
    : ((commTabs[0]?.id as CommSubTab) || 'notices');

  return (
    <div className="space-y-5">
      {/* Student Profile Banner + Permitted Modules Bar */}
      <div className="bg-white/10 backdrop-blur-md rounded-xl border border-white/30 overflow-hidden shadow-2xl">
        <div className="h-[3px] w-full zambia-flag-bar" aria-hidden="true" />
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setShowPhotoModal(true)}
              className="relative group shrink-0 cursor-pointer"
              title="Upload or change passport-size photo"
            >
              {student.passport_photo_url ? (
                <img
                  src={student.passport_photo_url}
                  alt={`${student.first_name} ${student.last_name}`}
                  className="w-12 h-14 sm:w-14 sm:h-[72px] rounded-xl object-cover border border-white/50 bg-white/20"
                />
              ) : (
                <div className="w-12 h-14 sm:w-14 sm:h-[72px] rounded-xl bg-gradient-to-br from-[#0F234E] to-[#1D4ED8] text-white flex items-center justify-center font-bold text-lg sm:text-xl uppercase shadow-xs">
                  {student.first_name?.charAt(0)}
                  {student.last_name?.charAt(0)}
                </div>
              )}
              <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#0F234E] text-white flex items-center justify-center border-2 border-white shadow-xs group-hover:bg-[#1D4ED8] transition-colors">
                <Camera className="w-3 h-3" />
              </span>
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] truncate">
                  {student.first_name} {student.last_name}
                </h2>
                <span className="px-2 py-0.5 bg-blue-50 border border-blue-200 text-[#0F234E] font-semibold rounded text-xs whitespace-nowrap">
                  {student.class_name} · {student.section}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] mt-1">
                <span>
                  Adm No: <strong className="font-mono text-white">{student.admission_no}</strong>
                </span>
                <span>·</span>
                <span>
                  DOB: <strong className="font-mono text-white">{student.dob}</strong>
                </span>
                <span>·</span>
                <span>
                  Guardian:{' '}
                  <strong className="text-white">
                    {student.parent_name || linkedParentUser?.privileges?.full_name || 'Not Assigned'}
                  </strong>
                  {linkedParentUser && (
                    <span className="ml-1.5 font-mono text-[11px] text-emerald-300">(@{linkedParentUser.username})</span>
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPhotoModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-white/30 bg-white/15 hover:bg-white/25 text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-300" />
              <span>{student.passport_photo_url ? 'Change Photo' : 'Add Photo'}</span>
            </button>

            {currentUser?.role === 'student' && (
              <button
                type="button"
                onClick={handleOpenCreateParent}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#EF7D00]/40 bg-amber-50 hover:bg-amber-100 text-amber-950 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#EF7D00]" />
                <span>{linkedParentUser ? 'Link Parent Login' : 'Create Parent User'}</span>
              </button>
            )}

            {canPrintReports && (
              <button
                type="button"
                onClick={() => {
                  if (isLockedForLearner) {
                    setParentBannerMessage(`Results withheld: ${lockReasonText}`);
                    setTimeout(() => setParentBannerMessage(null), 5000);
                    return;
                  }
                  setShowPrintModal(true);
                }}
                disabled={isLockedForLearner}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold shadow-2xs whitespace-nowrap shrink-0 transition-colors ${
                  isLockedForLearner
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    : 'bg-[#0F234E] hover:bg-[#1D4ED8] text-white cursor-pointer'
                }`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isLockedForLearner ? 'Report Withheld' : 'Print Report Card'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Permitted Modules Navigation Bar */}
        <div className="px-4 py-2.5 bg-white/5 border-t border-white/20 flex overflow-x-auto items-center gap-1.5">
          {visibleModules.map((mod) => {
            const isActive = effectiveActiveModule === mod.id;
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
                {mod.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                      isActive ? style.activeBadge : 'bg-white/20 text-white'
                    }`}
                  >
                    {mod.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {parentBannerMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{parentBannerMessage}</span>
        </div>
      )}

      {canJoinLiveLessons && activeLiveLessons.length > 0 && !(effectiveActiveModule === 'learning_hub' && resolvedLearningSubTab === 'live_lessons') && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg shrink-0">
              <Video className="w-4 h-4" />
            </div>
            <div>
              <div className="font-bold text-emerald-950">
                {activeLiveLessons.length} Live Online Class{activeLiveLessons.length === 1 ? '' : 'es'} in Progress
              </div>
              <div className="text-emerald-800 mt-0.5">
                {activeLiveLessons[0].title} ({activeLiveLessons[0].subject}) · Code:{' '}
                <span className="font-mono font-bold">{activeLiveLessons[0].room_code}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigateStudentTab('live_lessons')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Video className="w-3.5 h-3.5" />
            <span>Open Live Classrooms</span>
          </button>
        </div>
      )}

      {(canViewGrades || canPrintReports) && isLockedForLearner && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
          <div className="font-bold flex items-center gap-2 text-amber-800">
            <Lock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              {studentLockInfo.scope === 'student'
                ? `Personal Result Hold Active for ${selectedTerm}`
                : `Results for ${selectedTerm} Pending Headteacher / Admin Authorization`}
            </span>
          </div>
          <p className="text-amber-700">{lockReasonText}</p>
        </div>
      )}

      {/* MODULE 1: ACADEMICS & ONLINE CBT EXAMS */}
      {effectiveActiveModule === 'academics' && (canViewGrades || canTakeExams) && (
        <ModuleShell
          eyebrow="Scholastic Performance"
          title="Academic Transcripts, Grades & Online CBT Exams"
          description="Inspect term marks, subject standings, report cards, and take authorized computer-based tests."
          icon={<Award className="w-5 h-5" />}
          accent="indigo"
          tabs={academicsTabs}
          activeTab={resolvedAcademicsSubTab}
          onTabChange={(t) => setAcademicsSubTab(t as AcademicsSubTab)}
        >
          {resolvedAcademicsSubTab === 'grades' && canViewGrades && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Transcript &amp; Evaluation Marks</h3>
                  <p className="text-xs text-slate-500">Official term evaluation summary</p>
                </div>
                <YearTermSelector
                  compact
                  label="Year & Term:"
                  value={selectedTerm}
                  onChange={(t) => setSelectedTerm(t)}
                  availableTerms={availableTerms}
                />
              </div>

              {isLockedForLearner ? (
                <div className="text-center py-12 text-slate-500 space-y-2">
                  <div className="font-bold text-sm text-slate-700">Results Withheld by Administration ({selectedTerm})</div>
                  <p className="text-xs">Detailed subject scores for {selectedTerm} are currently locked for student view.</p>
                </div>
              ) : report.isPrimary ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] text-slate-500 block uppercase tracking-wide font-semibold">Performance</span>
                      <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                        {report.division === 'Pending' ? '—' : `${report.primaryPerformancePct}%`}
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {report.marksCriteria?.total_basis === 'all_subjects'
                          ? 'All enrolled subjects basis'
                          : `Best ${report.marksCriteria?.best_subjects_count || 6} subjects basis`}
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] text-slate-500 block uppercase tracking-wide font-semibold">
                        {report.marksCriteria?.total_basis === 'all_subjects'
                          ? 'Points (All Subjects)'
                          : `Points (Best ${report.marksCriteria?.best_subjects_count || 6})`}
                      </span>
                      <div className="text-2xl font-bold font-mono tabular-nums text-indigo-800 mt-1">
                        {report.division === 'Pending'
                          ? '—'
                          : `${report.primaryTotalPoints} / ${
                              (report.marksCriteria?.total_basis === 'all_subjects'
                                ? Math.max(1, report.subjects.filter((s) => s.hasScore && !s.didNotSit).length)
                                : report.marksCriteria?.best_subjects_count || 6) * 150
                            }`}
                      </div>
                      <span className="text-[11px] text-slate-500">{report.primarySectionTitle}</span>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] text-slate-500 block uppercase tracking-wide font-semibold">Grading Scale</span>
                      <div className="text-lg font-bold text-emerald-700 mt-1">{report.primaryGradeBand}</div>
                      <span className="text-[11px] text-slate-500">ECZ Primary 900-pt Scale</span>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] text-slate-500 block uppercase tracking-wide font-semibold">Headteacher Remark</span>
                      <div className="text-xs font-semibold text-slate-800 mt-1.5 leading-snug">{report.headComment}</div>
                    </div>
                  </div>

                  {(() => {
                    const reportCols = report.reportColumns || dbStore.getReportCardColumns(selectedTerm, student.class_id);
                    const assessmentColsForTerm = report.assessmentColumns || dbStore.getAssessmentColumns(selectedTerm);
                    const { subjectWidthPct, colWidthPcts } = getReportTableColumnWidths(reportCols);
                    const totalColIdx = getReportColumnTotalIndex(reportCols, assessmentColsForTerm);
                    const reportColTargetIds = new Set(
                      reportCols.filter((c) => c.kind === 'assessment').map((c) => c.col_id || c.id)
                    );
                    return (
                      <div className="overflow-x-auto border border-[#4f81bd] rounded-lg">
                        <table
                          data-main-marks-table="true"
                          className="text-left border-collapse"
                          style={{ tableLayout: 'fixed', width: `${reportLayout.tableWidthPct}%`, margin: '0 auto', borderCollapse: 'collapse' }}
                        >
                          <colgroup>
                            <col style={{ width: `${subjectWidthPct}%` }} />
                            {colWidthPcts.map((w, wIdx) => (
                              <col key={wIdx} style={{ width: `${w}%` }} />
                            ))}
                          </colgroup>
                          <thead>
                            <tr
                              className="bg-white border-b border-[#4f81bd] text-slate-900 font-bold italic uppercase"
                              style={{ fontSize: `${reportLayout.tableHeaderPx}px` }}
                            >
                              <th className="pt-1.5 pb-2.5 px-2.5 text-left border-r border-[#4f81bd]">Subject</th>
                              {reportCols.map((col) => (
                                <th key={col.id} className="pt-1.5 pb-2.5 px-2 text-center">
                                  {col.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {report.subjects.map((sub, idx) => {
                              const visibleBreakdown = sub.breakdownRows.filter((br) => !reportColTargetIds.has(br.id));
                              return (
                                <React.Fragment key={idx}>
                                  <tr
                                    className={idx % 2 === 0 ? 'bg-[#d2edf9]' : 'bg-white'}
                                    style={{ borderBottom: '1px solid #d1d5db' }}
                                  >
                                    <td
                                      className="font-bold italic text-[#005a87] border-r border-[#4f81bd]"
                                      style={{
                                        padding: `${reportLayout.tableRowPadTopPx}px 12px ${reportLayout.tableRowPadBottomPx}px 10px`,
                                        borderBottom: '1px solid #d1d5db',
                                        fontSize: `${reportLayout.subjectFontPt}pt`,
                                        lineHeight: reportLayout.tableLineHeight,
                                        verticalAlign: 'middle',
                                        whiteSpace: 'normal',
                                        overflowWrap: 'break-word',
                                      }}
                                    >
                                      {sub.primaryDisplayName}
                                    </td>
                                    {reportCols.map((col) => {
                                      const cell = getReportColumnDisplayCell(col, sub, report.isPrimary, assessmentColsForTerm);
                                      return (
                                        <td
                                          key={col.id}
                                          className={`text-center ${
                                            cell.isDns
                                              ? 'font-bold text-rose-600'
                                              : col.kind === 'ca_summary'
                                              ? 'font-semibold text-[#3f4894]'
                                              : 'font-bold text-[#4b2c85]'
                                          }`}
                                          style={{
                                            padding: `${reportLayout.tableRowPadTopPx}px 8px ${reportLayout.tableRowPadBottomPx}px 8px`,
                                            borderBottom: '1px solid #d1d5db',
                                            fontSize: `${reportLayout.scoreFontPt}pt`,
                                            lineHeight: reportLayout.tableLineHeight,
                                            verticalAlign: 'middle',
                                          }}
                                        >
                                          {cell.text}
                                        </td>
                                      );
                                    })}
                                  </tr>
                                  {report.marksCriteria?.show_assessment_rows_on_report &&
                                    !sub.didNotSit &&
                                    visibleBreakdown.map((br) => (
                                      <tr
                                        key={`${idx}-${br.id}`}
                                        style={{
                                          backgroundColor: idx % 2 === 0 ? '#eef7fc' : '#f8fafc',
                                          borderBottom: '1px solid #e2e8f0',
                                        }}
                                      >
                                        <td
                                          className="border-r border-[#4f81bd] text-slate-700 font-semibold"
                                          style={{
                                            padding: `${Math.max(2, reportLayout.tableRowPadTopPx - 2)}px 12px ${Math.max(2, reportLayout.tableRowPadBottomPx - 4)}px 22px`,
                                            borderBottom: '1px solid #e2e8f0',
                                            fontSize: `${Math.max(7.5, reportLayout.subjectFontPt - 2)}pt`,
                                            lineHeight: reportLayout.tableLineHeight,
                                            verticalAlign: 'middle',
                                          }}
                                        >
                                          &#8627; {br.label} <span className="text-slate-500 font-normal">(Max {br.maxMarks})</span>
                                        </td>
                                        {reportCols.map((col, cIdx) => {
                                          const belongsHere =
                                            (col.kind === 'ca_summary' && br.category === 'ca') ||
                                            (col.kind === 'eot_summary' && br.category === 'end_of_term') ||
                                            (col.kind === 'assessment' && (col.col_id || col.id) === br.id) ||
                                            (cIdx === 0 &&
                                              !reportCols.some(
                                                (rc) =>
                                                  (rc.kind === 'ca_summary' && br.category === 'ca') ||
                                                  (rc.kind === 'eot_summary' && br.category === 'end_of_term')
                                              ));
                                          let text = '';
                                          if (belongsHere) {
                                            if (br.didNotSit) text = 'DNS';
                                            else if (br.score !== null) {
                                              text = report.isRawScale
                                                ? String(br.score)
                                                : br.category === 'ca'
                                                ? `${br.score}/${br.maxMarks} (${br.pct}%)`
                                                : `${br.score}/${br.maxMarks}`;
                                            } else {
                                              text = '—';
                                            }
                                          }
                                          return (
                                            <td
                                              key={col.id}
                                              className={`text-center font-semibold ${
                                                belongsHere && br.didNotSit ? 'text-rose-600 font-bold' : 'text-slate-600'
                                              }`}
                                              style={{
                                                padding: `${Math.max(2, reportLayout.tableRowPadTopPx - 2)}px 8px ${Math.max(2, reportLayout.tableRowPadBottomPx - 4)}px 8px`,
                                                borderBottom: '1px solid #e2e8f0',
                                                fontSize: `${Math.max(7.5, reportLayout.scoreFontPt - 1.5)}pt`,
                                                lineHeight: reportLayout.tableLineHeight,
                                                verticalAlign: 'middle',
                                              }}
                                            >
                                              {text}
                                            </td>
                                          );
                                        })}
                                      </tr>
                                    ))}
                                </React.Fragment>
                              );
                            })}
                            {report.showTotalRow !== false && (
                              <tr
                                className={`border-t border-[#4f81bd] ${report.subjects.length % 2 === 0 ? 'bg-[#d2edf9]' : 'bg-white'}`}
                                style={{ borderBottom: '1px solid #d1d5db' }}
                              >
                                <td
                                  className="font-bold italic text-slate-900 border-r border-[#4f81bd]"
                                  style={{
                                    padding: `${reportLayout.tableRowPadTopPx}px 12px ${reportLayout.tableRowPadBottomPx}px 10px`,
                                    borderBottom: '1px solid #d1d5db',
                                    fontSize: `${reportLayout.subjectFontPt}pt`,
                                    lineHeight: reportLayout.tableLineHeight,
                                    verticalAlign: 'middle',
                                  }}
                                >
                                  TOTAL
                                </td>
                                {reportCols.map((col, cIdx) => (
                                  <td
                                    key={col.id}
                                    className={cIdx === totalColIdx ? 'text-center font-extrabold text-slate-900' : undefined}
                                    style={{
                                      padding: `${reportLayout.tableRowPadTopPx}px 8px ${reportLayout.tableRowPadBottomPx}px 8px`,
                                      borderBottom: '1px solid #d1d5db',
                                      ...(cIdx === totalColIdx
                                        ? {
                                            fontSize: `${reportLayout.scoreFontPt}pt`,
                                            lineHeight: reportLayout.tableLineHeight,
                                          }
                                        : {}),
                                      verticalAlign: 'middle',
                                    }}
                                  >
                                    {cIdx === totalColIdx ? (report.division === 'Pending' ? '—' : report.primaryTotalPoints) : null}
                                  </td>
                                ))}
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                  <p className="italic text-emerald-700" style={{ fontSize: `${reportLayout.noteFontPx}px` }}>
                    {report.reportTotalNote}
                  </p>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200">
                      <span className="text-xs text-rose-700 block uppercase font-medium">Cumulative Average</span>
                      <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                        {report.division === 'Pending' ? '—' : `${report.average}%`}
                      </div>
                      <span className="text-[11px] text-slate-500">Across {report.totalCount} subjects</span>
                    </div>

                    <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200">
                      <span className="text-xs text-indigo-700 block uppercase font-medium">Points (Best 6)</span>
                      <div className="text-2xl font-bold font-mono tabular-nums text-indigo-900 mt-1">
                        {report.division === 'Pending' ? '—' : `${report.totalPoints} Pts`}
                      </div>
                      <span className="text-[11px] text-slate-500">{report.division}</span>
                    </div>

                    <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                      <span className="text-xs text-emerald-700 block uppercase font-medium">Subjects Passed</span>
                      <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                        {report.passedCount}/{report.totalCount}
                      </div>
                      <span className="text-[11px] text-slate-500">Passing score &ge; 40</span>
                    </div>

                    <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200">
                      <span className="text-xs text-sky-700 block uppercase font-medium">Standing</span>
                      <div className="text-sm font-bold text-emerald-800 mt-2 truncate">{report.status}</div>
                      <span className="text-[10px] text-slate-500 truncate block">{report.headComment}</span>
                    </div>
                  </div>

                  {(() => {
                    const secCols = dbStore.getSecondaryReportColumns(selectedTerm, student.class_id);
                    const renderSecondaryCell = (colId: SecondaryReportColumnId, sub: typeof report.subjects[number]) => {
                      switch (colId) {
                        case 'marks100':
                          return (
                            <td key={colId} className="py-3 px-3 text-center font-mono tabular-nums font-bold text-slate-900">
                              {sub.didNotSit ? <span className="text-rose-600 font-bold">DNS</span> : sub.marks100}
                            </td>
                          );
                        case 'classAvg':
                          return (
                            <td key={colId} className="py-3 px-3 text-center font-mono tabular-nums text-slate-500">
                              {sub.classAvg !== null && sub.classAvg !== undefined ? `${sub.classAvg}%` : '—'}
                            </td>
                          );
                        case 'grade':
                          return (
                            <td key={colId} className="py-3 px-3 text-center">
                              <span className="font-bold text-slate-900 font-mono">
                                {sub.didNotSit ? <span className="text-rose-600">DNS</span> : sub.grade}
                              </span>
                            </td>
                          );
                        case 'standard':
                          return (
                            <td key={colId} className="py-3 px-3 text-center">
                              <span className="text-[10px] uppercase font-bold text-slate-700">
                                {sub.didNotSit ? <span className="text-rose-700">DID NOT SIT</span> : sub.standard}
                              </span>
                            </td>
                          );
                        case 'teacherComment':
                          return (
                            <td key={colId} className="py-3 px-3 text-slate-700 italic">
                              {sub.teacherComment}
                            </td>
                          );
                      }
                    };
                    return (
                      <div className="overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase text-[11px]">
                              <th className="py-2.5 px-3">Subject</th>
                              {secCols.map((col) => (
                                <th key={col.id} className={`py-2.5 px-3 ${col.id === 'teacherComment' ? '' : 'text-center'}`}>
                                  {col.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {report.subjects.map((sub, idx) => (
                              <tr key={idx} className={sub.didNotSit ? 'bg-rose-50/40' : 'hover:bg-slate-50/50'}>
                                <td className="py-3 px-3 font-semibold text-slate-900">
                                  {sub.subject} {sub.isElective && <span className="text-[10px] text-purple-600 font-normal">(Elective)</span>}
                                </td>
                                {secCols.map((col) => renderSecondaryCell(col.id, sub))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          )}

          {resolvedAcademicsSubTab === 'cbt_exams' && canTakeExams && (
            <LazyModuleBoundary name="Online CBT Exams">
              <StudentOnlineExamPortal
                student={student}
                targetExamId={targetExamIdForPortal}
                onTargetExamConsumed={() => setTargetExamIdForPortal(null)}
              />
            </LazyModuleBoundary>
          )}
        </ModuleShell>
      )}

      {/* MODULE 2: LEARNING HUB, HOMEWORK, MOE ZAMBIA & LIVE CLASSROOMS */}
      {effectiveActiveModule === 'learning_hub' && learningTabs.length > 0 && (
        <ModuleShell
          eyebrow="Study & Classroom Resources"
          title="Homework, Syllabus Focus, MoE Zambia & Reading"
          description="Access permitted assignments, study notes, Zambia MoE curricula books, Jolly Phonics, Bible translations, and live classrooms."
          icon={<BookOpen className="w-5 h-5" />}
          accent="violet"
          tabs={learningTabs}
          activeTab={resolvedLearningSubTab}
          onTabChange={(t) => setLearningSubTab(t as LearningSubTab)}
        >
          <LazyModuleBoundary name="Learning Module">
            {resolvedLearningSubTab === 'materials' && canViewMaterials && (
              <LearningMaterialsModule
                forcedRole="student"
                studentId={student.student_id}
                classId={student.class_id || undefined}
                onOpenOnlineExam={openModuleExam}
              />
            )}

            {resolvedLearningSubTab === 'syllabus_focus' && canViewSyllabus && (
              <SyllabusFocusModule
                userRole="student"
                studentId={student.student_id}
                classId={student.class_id || undefined}
                onOpenOnlineExam={openModuleExam}
              />
            )}

            {resolvedLearningSubTab === 'moe_zambia' && canViewMoeBooks && (
              <ZambiaCurriculumHubModule classId={student.class_id || undefined} />
            )}

            {resolvedLearningSubTab === 'phonics' && canViewPhonics && (
              <JollyPhonicsReadingModule userRole="student" student={student} />
            )}

            {resolvedLearningSubTab === 'bible' && canAccessBible && (
              <BibleReaderModule />
            )}

            {resolvedLearningSubTab === 'live_lessons' && canJoinLiveLessons && (
              <LiveVideoLessonsModule
                userRole="student"
                defaultClassId={student.class_id || undefined}
                studentProfile={student}
                initialView={liveInitialView}
              />
            )}
          </LazyModuleBoundary>
        </ModuleShell>
      )}

      {/* MODULE 3: SCHEDULE, ATTENDANCE & CALENDAR */}
      {effectiveActiveModule === 'schedule' && scheduleTabs.length > 0 && (
        <ModuleShell
          eyebrow="Timetable & Attendance"
          title="Weekly Schedule, Attendance & School Calendar"
          description="Inspect your class timetable, daily roll-call history, and institutional calendar events."
          icon={<CalendarCheck className="w-5 h-5" />}
          accent="sky"
          tabs={scheduleTabs}
          activeTab={resolvedScheduleSubTab}
          onTabChange={(t) => setScheduleSubTab(t as ScheduleSubTab)}
        >
          {resolvedScheduleSubTab === 'timetable' && canViewTimetable && (
            <LazyModuleBoundary name="Class Timetable">
              <TimetableManagementModule userRole="student" defaultClassId={student.class_id || 1} lockClassSelection={true} />
            </LazyModuleBoundary>
          )}

          {resolvedScheduleSubTab === 'attendance' &&
            canViewAttendance &&
            (() => {
              const filteredAttendanceRecords =
                attendanceTermFilter === 'all'
                  ? attendanceData.records
                  : attendanceData.records.filter(
                      (a) => dbStore.normalizeTermKey(a.term || dbStore.getCurrentTerm()) === dbStore.normalizeTermKey(attendanceTermFilter)
                    );
              const attTotal = filteredAttendanceRecords.length;
              const attPresent = filteredAttendanceRecords.filter((r) => r.status === 'present').length;
              const attAbsent = filteredAttendanceRecords.filter((r) => r.status === 'absent').length;
              const attLate = filteredAttendanceRecords.filter((r) => r.status === 'late').length;
              const attRate = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : 100;

              return (
                <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">Attendance History Log</h3>
                      <p className="text-xs text-slate-500">Official log of presence, absences, and late arrivals across terms</p>
                    </div>
                    <YearTermSelector
                      compact
                      allowAll
                      allLabel="All Years & Terms"
                      label="Filter:"
                      value={attendanceTermFilter}
                      onChange={(t) => setAttendanceTermFilter(t)}
                      availableTerms={availableTerms}
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                      <span className="text-xs text-emerald-800 uppercase font-medium">Days Present</span>
                      <div className="text-2xl font-bold font-mono tabular-nums text-emerald-900 mt-1">{attPresent}</div>
                    </div>
                    <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl">
                      <span className="text-xs text-rose-800 uppercase font-medium">Days Absent</span>
                      <div className="text-2xl font-bold font-mono tabular-nums text-rose-900 mt-1">{attAbsent}</div>
                    </div>
                    <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                      <span className="text-xs text-amber-800 uppercase font-medium">Late Arrivals</span>
                      <div className="text-2xl font-bold font-mono tabular-nums text-amber-900 mt-1">{attLate}</div>
                    </div>
                    <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl">
                      <span className="text-xs text-indigo-800 uppercase font-medium">Attendance Rate</span>
                      <div className="text-2xl font-bold font-mono tabular-nums text-indigo-900 mt-1">{attRate}%</div>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase text-[11px]">
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Term</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Notes / Excuse</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAttendanceRecords.map((a) => (
                          <tr key={a.attendance_id} className="hover:bg-slate-50/50">
                            <td className="py-2.5 px-3 font-mono font-medium text-slate-800">{a.date}</td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{a.term || dbStore.getCurrentTerm()}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                                  a.status === 'present'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : a.status === 'absent'
                                    ? 'bg-rose-100 text-rose-800'
                                    : a.status === 'late'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                {a.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{a.remarks || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

          {resolvedScheduleSubTab === 'calendar' && canViewCalendar && (
            <LazyModuleBoundary name="School Calendar">
              <SchoolCalendarModule readOnly={true} />
            </LazyModuleBoundary>
          )}
        </ModuleShell>
      )}

      {/* MODULE 4: FEES, LIBRARY & CONDUCT */}
      {effectiveActiveModule === 'campus_fees' && campusFeesTabs.length > 0 && (
        <ModuleShell
          eyebrow="Student Accounts & Services"
          title="Fee Balances, Library Loans & Conduct Records"
          description="Monitor tuition statements, payments, refunds, library book loans, and conduct records."
          icon={<Banknote className="w-5 h-5" />}
          accent="emerald"
          tabs={campusFeesTabs}
          activeTab={resolvedCampusFeesSubTab}
          onTabChange={(t) => setCampusFeesSubTab(t as CampusFeesSubTab)}
        >
          {resolvedCampusFeesSubTab === 'fees' && canViewFees &&
            (() => {
              const myFees = dbStore.getFees({ studentId: student.student_id });
              const myTransactions = dbStore.getStudentFeeTransactions(student.student_id);
              const myRefunds = dbStore.getFeeRefunds(student.student_id);
              const billed = myFees.reduce((s, f) => s + (Number(f.total_amount) || 0), 0);
              const paid = myFees.reduce((s, f) => s + (Number(f.paid_amount) || 0), 0);
              const refunded = myRefunds
                .filter((r) => r.status === 'processed')
                .reduce((s, r) => s + (Number(r.amount) || 0), 0);
              const balance = Math.max(0, billed - paid);

              return (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                      <div className="text-[11px] font-semibold uppercase text-slate-500">Total Billed (ZMW)</div>
                      <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">K {billed.toFixed(2)}</div>
                    </div>
                    <div className="bg-emerald-50/70 rounded-xl border border-emerald-200 p-4">
                      <div className="text-[11px] font-semibold uppercase text-emerald-700">Payments Applied</div>
                      <div className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-1">K {paid.toFixed(2)}</div>
                    </div>
                    <div className="bg-indigo-50/70 rounded-xl border border-indigo-200 p-4">
                      <div className="text-[11px] font-semibold uppercase text-indigo-700">Refunds Credited</div>
                      <div className="text-xl font-bold text-indigo-700 font-mono tabular-nums mt-1">K {refunded.toFixed(2)}</div>
                    </div>
                    <div className="bg-rose-50/70 rounded-xl border border-rose-200 p-4">
                      <div className="text-[11px] font-semibold uppercase text-rose-700">Outstanding Balance</div>
                      <div className={`text-xl font-bold font-mono tabular-nums mt-1 ${balance > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                        K {balance.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">Fee Invoices &amp; Balances</h3>
                    {myFees.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4">No fee invoices billed for your account.</p>
                    ) : (
                      <div className="overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                              <th className="py-2.5 px-3">Invoice</th>
                              <th className="py-2.5 px-3">Term</th>
                              <th className="py-2.5 px-3 text-right">Billed (ZMW)</th>
                              <th className="py-2.5 px-3 text-right">Paid (ZMW)</th>
                              <th className="py-2.5 px-3 text-right">Balance (ZMW)</th>
                              <th className="py-2.5 px-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {myFees.map((f) => {
                              const bal = Math.max(0, (Number(f.total_amount) || 0) - (Number(f.paid_amount) || 0));
                              return (
                                <tr key={f.fee_id} className="hover:bg-slate-50/70">
                                  <td className="py-2.5 px-3 font-semibold text-slate-900">{f.title}</td>
                                  <td className="py-2.5 px-3 font-mono text-slate-600">{f.term || selectedTerm}</td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">K {(Number(f.total_amount) || 0).toFixed(2)}</td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">K {(Number(f.paid_amount) || 0).toFixed(2)}</td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700">K {bal.toFixed(2)}</td>
                                  <td className="py-2.5 px-3">
                                    <span className="px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase bg-slate-50 text-slate-700 border-slate-200">
                                      {f.status}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <h4 className="text-sm font-bold text-slate-900">Payment History ({myTransactions.length})</h4>
                      {myTransactions.length === 0 ? (
                        <p className="text-xs text-slate-500">No payment receipts logged yet.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 text-xs">
                          {myTransactions.map((tx) => (
                            <div key={tx.transaction_id} className="py-2 flex items-center justify-between gap-2">
                              <div>
                                <div className="font-semibold text-slate-900">{tx.invoice_title}</div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  {tx.payment_channel} · {tx.reference_no}
                                </div>
                              </div>
                              <span className="font-mono tabular-nums font-bold text-emerald-700">K {tx.amount.toFixed(2)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <h4 className="text-sm font-bold text-slate-900">Fee Refunds ({myRefunds.length})</h4>
                      {myRefunds.length === 0 ? (
                        <p className="text-xs text-slate-500">No fee refunds recorded on your account.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 text-xs">
                          {myRefunds.map((rf) => (
                            <div key={rf.refund_id} className="py-2 flex items-center justify-between gap-2">
                              <div>
                                <div className="font-semibold text-slate-900">{rf.reason}</div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  {rf.method} · {rf.reference} · {rf.refunded_at.slice(0, 10)}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="font-mono tabular-nums font-bold text-indigo-700">K {rf.amount.toFixed(2)}</div>
                                <span className="text-[10px] font-bold uppercase text-slate-500">{rf.status}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

          {resolvedCampusFeesSubTab === 'library' && canAccessLibrary && (
            <LazyModuleBoundary name="School Library">
              <LibraryManagementModule userRole="student" studentId={student.student_id} />
            </LazyModuleBoundary>
          )}

          {resolvedCampusFeesSubTab === 'discipline' && canAccessDiscipline && (
            <LazyModuleBoundary name="Conduct & Discipline">
              <DisciplineManagementModule userRole="student" studentId={student.student_id} />
            </LazyModuleBoundary>
          )}
        </ModuleShell>
      )}

      {/* MODULE 5: STUDENT PROFILE, GUARDIAN, SUBJECTS & BOARDING */}
      {effectiveActiveModule === 'profile' && canViewProfile &&
        (() => {
          const classSubjects = student.class_id ? dbStore.getClassSubjects(student.class_id) : [];
          const hostelAlloc = dbStore.getHostelAllocations().find((ha) => Number(ha.student_id) === Number(student.student_id));
          const transportAlloc = dbStore.getTransportAssignments().find((ta) => Number(ta.student_id) === Number(student.student_id));

          return (
            <ModuleShell
              eyebrow="Student Dossier"
              title="Personal Profile, Guardian, Subjects & Boarding"
              description="Inspect your personal enrollment record, linked guardian login, subjects, hostel, and transport route."
              icon={<User className="w-5 h-5" />}
              accent="teal"
            >
              <div className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <h3 className="text-sm font-bold text-slate-900">Personal Profile</h3>
                      <button
                        type="button"
                        onClick={() => setShowPhotoModal(true)}
                        className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                      >
                        Update Passport Photo
                      </button>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-500">Full Name</span>
                        <span className="font-semibold text-slate-900">
                          {student.first_name} {student.last_name}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-500">Admission Number</span>
                        <span className="font-mono font-bold text-slate-900">{student.admission_no}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-500">Class &amp; Stream</span>
                        <span className="font-semibold text-slate-900">
                          {student.class_name} ({student.section})
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-500">Date of Birth / Gender</span>
                        <span className="font-mono text-slate-800">
                          {student.dob} · {student.gender}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-500">Blood Group</span>
                        <span className="font-semibold text-slate-800">{student.blood_group || 'O+'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-500">Email</span>
                        <span className="font-mono text-slate-800">{student.email || currentUser?.email || 'Not set'}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-500">Residential Address</span>
                        <span className="text-slate-800 text-right">{student.address || 'Lusaka, Zambia'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <h3 className="text-sm font-bold text-slate-900">Guardian Details</h3>
                      {currentUser?.role === 'student' && (
                        <button
                          type="button"
                          onClick={handleOpenCreateParent}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                        >
                          {linkedParentUser ? 'Link Additional Guardian' : 'Create Parent Account'}
                        </button>
                      )}
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-500">Guardian Name</span>
                        <span className="font-semibold text-slate-900">
                          {student.parent_name || linkedParentUser?.privileges?.full_name || linkedParentUser?.username || 'Not Recorded'}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-500">Relationship</span>
                        <span className="text-slate-800">Parent / Legal Guardian</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-500">Guardian Email</span>
                        <span className="font-mono text-slate-800">{linkedParentUser?.email || 'Not Recorded'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-500">Registered Address</span>
                        <span className="text-slate-800">{student.address || 'Lusaka, Zambia'}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-500">Linked Parent Portal</span>
                        <span className="font-mono font-semibold text-emerald-700">
                          {linkedParentUser ? `@${linkedParentUser.username}` : 'Not yet linked'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Subject Information &amp; Assigned Teachers</h3>
                      <p className="text-xs text-slate-500">
                        Curriculum subjects configured for {student.class_name} ({student.section})
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-500">{classSubjects.length} Subject(s)</span>
                  </div>
                  {classSubjects.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">No class subjects configured yet.</p>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                            <th className="py-2.5 px-3">Code</th>
                            <th className="py-2.5 px-3">Subject</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3">Subject Teacher</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {classSubjects.map((sub) => (
                            <tr key={sub.id} className="hover:bg-slate-50/70">
                              <td className="py-2 px-3 font-mono text-slate-600">{sub.code}</td>
                              <td className="py-2 px-3 font-semibold text-slate-900">{sub.name}</td>
                              <td className="py-2 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${
                                    !sub.is_elective
                                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                      : 'bg-slate-100 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {!sub.is_elective ? 'Core' : 'Elective'}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-slate-700">{sub.teacher_name || 'Department Faculty'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                      <Building2 className="w-4 h-4 text-indigo-600" />
                      <h3 className="text-sm font-bold text-slate-900">Hostel &amp; Boarding Allocation</h3>
                    </div>
                    {hostelAlloc ? (
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1 border-b border-slate-100">
                          <span className="text-slate-500">Hostel Block</span>
                          <span className="font-semibold text-slate-900">{hostelAlloc.block_name}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-100">
                          <span className="text-slate-500">Room &amp; Bed</span>
                          <span className="font-mono font-bold text-indigo-700">
                            Room {hostelAlloc.room_number} · Bed {hostelAlloc.bed_number}
                          </span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-slate-500">Boarding Status</span>
                          <span className="px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border-emerald-200">
                            {hostelAlloc.status}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 py-3">
                        No hostel bed allocated (Day Scholar or boarding not yet assigned by Warden).
                      </p>
                    )}
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                      <Bus className="w-4 h-4 text-emerald-600" />
                      <h3 className="text-sm font-bold text-slate-900">School Transport Route</h3>
                    </div>
                    {transportAlloc ? (
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1 border-b border-slate-100">
                          <span className="text-slate-500">Assigned Route</span>
                          <span className="font-semibold text-slate-900">{transportAlloc.route_name}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-100">
                          <span className="text-slate-500">Bus / Vehicle</span>
                          <span className="font-mono text-slate-800">{transportAlloc.vehicle_plate || 'School Bus'}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-100">
                          <span className="text-slate-500">Pickup Stop</span>
                          <span className="font-semibold text-slate-900">{transportAlloc.pickup_point || transportAlloc.stop_name}</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-slate-500">Schedule</span>
                          <span className="font-mono text-slate-800">
                            {transportAlloc.pickup_time} / {transportAlloc.dropoff_time}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 py-3">No school bus route assigned for your student account.</p>
                    )}
                  </div>
                </div>
              </div>
            </ModuleShell>
          );
        })()}

      {/* MODULE 6: NOTICES, SCHOOL GALLERY & COMMUNICATION SUITE */}
      {effectiveActiveModule === 'communication' && commTabs.length > 0 && (
        <ModuleShell
          eyebrow="Campus Announcements & Collaboration"
          title="Notices, Photo Gallery & Communication Suite"
          description="Read school circulars, browse campus photo albums, message teachers, join discussions, and answer polls."
          icon={<MessageSquare className="w-5 h-5" />}
          accent="blue"
          tabs={commTabs}
          activeTab={resolvedCommSubTab}
          onTabChange={(t) => setCommSubTab(t as CommSubTab)}
        >
          <LazyModuleBoundary name="School Communication">
            {resolvedCommSubTab === 'notices' && canViewNotices && (
              <NoticeBoardModule forcedClassId={student.class_id || null} viewerRole="student" readOnly={true} />
            )}

            {resolvedCommSubTab === 'gallery' && canAccessCommunication && <OtherServicesHubModule section="gallery" userRole="student" />}

            {resolvedCommSubTab === 'comm_suite' && canAccessCommunication && <CommunicationCollaborationModule initialModule={commSubModule} />}
          </LazyModuleBoundary>
        </ModuleShell>
      )}

      {/* Printable Report Card Modal */}
      {showPrintModal && (
        <LazyModuleBoundary name="Printable Report Card" modal>
          <PrintableReportCardModal student={student} initialTerm={selectedTerm} onClose={() => setShowPrintModal(false)} />
        </LazyModuleBoundary>
      )}

      {/* Create Parent User Modal */}
      {showCreateParentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="font-bold text-sm">Create Parent / Guardian Account</h3>
                  <p className="text-[11px] text-slate-300">
                    Automatically linked to {student.first_name} {student.last_name} ({student.admission_no})
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setShowCreateParentModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateParentSubmit} className="p-5 space-y-3.5 text-xs">
              {parentModalError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs">{parentModalError}</div>
              )}

              <div>
                <label className="block text-slate-700 font-bold mb-1">Parent / Guardian Full Name *</label>
                <input
                  type="text"
                  required
                  value={parentFullName}
                  onChange={(e) => setParentFullName(e.target.value)}
                  placeholder="e.g. Mary Banda"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Parent Login Username *</label>
                <input
                  type="text"
                  required
                  value={parentUsername}
                  onChange={(e) => setParentUsername(e.target.value)}
                  placeholder="e.g. parent_mary"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Parent Email (Optional)</label>
                <input
                  type="email"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  placeholder="e.g. parent@example.com"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Password (min 6 characters) *</label>
                <div className="relative">
                  <input
                    type={showParentPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={parentPassword}
                    onChange={(e) => setParentPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-3 py-2 pr-9 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowParentPwd((v) => !v)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    tabIndex={-1}
                  >
                    {showParentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Confirm Password *</label>
                <input
                  type={showParentPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={parentConfirmPassword}
                  onChange={(e) => setParentConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateParentModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingParent}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl cursor-pointer transition-colors"
                >
                  {isCreatingParent ? 'Creating...' : 'Create Parent Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Passport Photo Upload Modal */}
      {showPhotoModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingPhoto) setShowPhotoModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="font-bold text-sm">Student Passport-Size Photo</h3>
                  <p className="text-[11px] text-slate-300">Appears on your Student ID card and Official Report Card</p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSavingPhoto}
                onClick={() => setShowPhotoModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <PassportPhotoUploader
                value={student.passport_photo_url}
                initials={`${student.first_name?.charAt(0) || ''}${student.last_name?.charAt(0) || ''}`}
                disabled={isSavingPhoto}
                onChange={handleUpdateStudentPhoto}
              />
              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSavingPhoto}
                  onClick={() => setShowPhotoModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {isSavingPhoto ? 'Saving...' : 'Done'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
