import React, { useState } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import {
  Users,
  Award,
  CalendarCheck,
  CreditCard,
  Printer,
  Banknote,
  FileText,
  Target,
  Bell,
  ArrowRight,
  Video,
  BookOpen,
  KeyRound,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  Send,
  Calendar,
  Lock,
  Unlock,
  MessageSquare,
  ShieldAlert,
  Bus,
  Bed,
  Clock,
  Mail,
  Receipt,
  RotateCcw,
  Library,
  ChevronRight,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { getDailyBibleVerse } from '../../data/dailyBibleVerses';
import { Student, FeeRecord, SecondaryReportColumnId, CommunicationModuleKey } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';
import { ModuleShell, ModuleAccent, ModuleSubTabItem, MODULE_ACCENT_STYLES } from '../common/ModuleShell';
import { YearTermSelector } from '../common/YearTermSelector';
import {
  getReportTableColumnWidths,
  getReportColumnTotalIndex,
  getReportColumnDisplayCell,
} from '../../services/marksCriteria';

const PrintableReportCardModal = lazyWithRetry(
  () => import('../modals/PrintableReportCardModal').then((m) => ({ default: m.PrintableReportCardModal })),
  { moduleName: 'Printable Report Cards' }
);
const PrintableFeeReceiptModal = lazyWithRetry(
  () => import('../modals/PrintableFeeReceiptModal').then((m) => ({ default: m.PrintableFeeReceiptModal })),
  { moduleName: 'Fee Receipt' }
);
const RecordPaymentModal = lazyWithRetry(
  () => import('../modals/RecordPaymentModal').then((m) => ({ default: m.RecordPaymentModal })),
  { moduleName: 'Fee Payment' }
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
const TimetableManagementModule = lazyWithRetry(
  () => import('../timetable/TimetableManagementModule').then((m) => ({ default: m.TimetableManagementModule })),
  { moduleName: 'Class Timetable' }
);
const DisciplineManagementModule = lazyWithRetry(
  () => import('../services/DisciplineManagementModule').then((m) => ({ default: m.DisciplineManagementModule })),
  { moduleName: 'Conduct & Discipline' }
);
const LiveVideoLessonsModule = lazyWithRetry(
  () => import('../lessons/LiveVideoLessonsModule').then((m) => ({ default: m.LiveVideoLessonsModule })),
  { moduleName: 'Live Parent Meetings' }
);

type ParentModuleId =
  | 'overview'
  | 'academics'
  | 'fees'
  | 'schedule'
  | 'live_lessons'
  | 'communication';

type ParentAcademicsSubTab = 'grades' | 'syllabus_focus' | 'moe_zambia' | 'phonics' | 'materials';
type ParentScheduleSubTab = 'attendance' | 'child_services' | 'calendar';
type ParentCommSubTab = 'alerts' | 'notices' | 'comm_suite';

const PARENT_COMM_MODULES: CommunicationModuleKey[] = [
  'internal_messaging',
  'parent_communication',
  'news_management',
  'discussion_groups',
  'polls',
  'reminders',
  'documents',
  'tasks',
];

export const ParentDashboard: React.FC<{ initialTab?: string; navSeq?: number }> = ({ initialTab, navSeq }) => {
  const { parentChildren, selectedChildId, setSelectedChildId, currentUser, canSwitchRole } = useAuth();

  // Admin-governed authorization matrix checks for parents
  const canViewGrades = dbStore.isUserAuthorized(currentUser, 'can_view_grades');
  const canViewAttendance = dbStore.isUserAuthorized(currentUser, 'can_view_attendance');
  const canViewFees = dbStore.isUserAuthorized(currentUser, 'can_view_fees');
  const canViewMaterials = dbStore.isUserAuthorized(currentUser, 'can_view_materials');
  const canPrintReports = dbStore.isUserAuthorized(currentUser, 'can_print_reports');

  const resolveInitialModule = (tab?: string): ParentModuleId => {
    if (!tab || tab === 'overview') return canViewGrades ? 'overview' : canViewFees ? 'fees' : 'academics';
    if (
      tab === 'academics' ||
      tab === 'syllabus_focus' ||
      tab === 'moe_zambia' ||
      tab === 'phonics' ||
      (tab === 'grades' && canViewGrades) ||
      (tab === 'materials' && canViewMaterials)
    ) {
      return 'academics';
    }
    if (tab === 'fees' && canViewFees) return 'fees';
    if (
      tab === 'schedule' ||
      tab === 'calendar' ||
      tab === 'child_services' ||
      tab === 'timetable' ||
      tab === 'discipline' ||
      (tab === 'attendance' && canViewAttendance)
    ) {
      return 'schedule';
    }
    if (tab === 'live_lessons' || tab === 'whiteboard') return 'live_lessons';
    if (tab === 'alerts' || tab === 'notices' || tab === 'communication' || (PARENT_COMM_MODULES as string[]).includes(tab)) {
      return 'communication';
    }
    return canViewGrades ? 'overview' : 'academics';
  };

  const [activeModule, setActiveModule] = useState<ParentModuleId>(() => resolveInitialModule(initialTab));
  const [academicsSubTab, setAcademicsSubTab] = useState<ParentAcademicsSubTab>(() => {
    if (initialTab === 'syllabus_focus') return 'syllabus_focus';
    if (initialTab === 'moe_zambia') return 'moe_zambia';
    if (initialTab === 'phonics') return 'phonics';
    if (initialTab === 'materials' && canViewMaterials) return 'materials';
    return canViewGrades ? 'grades' : 'syllabus_focus';
  });
  const [scheduleSubTab, setScheduleSubTab] = useState<ParentScheduleSubTab>(() => {
    if (initialTab === 'calendar') return 'calendar';
    if (initialTab === 'child_services' || initialTab === 'timetable' || initialTab === 'discipline') return 'child_services';
    return canViewAttendance ? 'attendance' : 'child_services';
  });
  const [commSubTab, setCommSubTab] = useState<ParentCommSubTab>(() => {
    if (initialTab === 'alerts') return 'alerts';
    if (initialTab === 'communication' || (initialTab && (PARENT_COMM_MODULES as string[]).includes(initialTab))) {
      return 'comm_suite';
    }
    return 'notices';
  });

  const [commSubModule, setCommSubModule] = useState<CommunicationModuleKey>(() =>
    initialTab && (PARENT_COMM_MODULES as string[]).includes(initialTab)
      ? (initialTab as CommunicationModuleKey)
      : 'parent_communication'
  );

  const navigateParentTab = (tabKey: string) => {
    const mod = resolveInitialModule(tabKey);
    setActiveModule(mod);
    if (tabKey === 'grades' && canViewGrades) setAcademicsSubTab('grades');
    else if (tabKey === 'syllabus_focus') setAcademicsSubTab('syllabus_focus');
    else if (tabKey === 'moe_zambia') setAcademicsSubTab('moe_zambia');
    else if (tabKey === 'phonics') setAcademicsSubTab('phonics');
    else if (tabKey === 'materials' && canViewMaterials) setAcademicsSubTab('materials');
    else if (tabKey === 'attendance' && canViewAttendance) setScheduleSubTab('attendance');
    else if (tabKey === 'child_services' || tabKey === 'timetable' || tabKey === 'discipline') setScheduleSubTab('child_services');
    else if (tabKey === 'calendar') setScheduleSubTab('calendar');
    else if (tabKey === 'alerts') setCommSubTab('alerts');
    else if (tabKey === 'notices') setCommSubTab('notices');
    else if (tabKey === 'communication' || (PARENT_COMM_MODULES as string[]).includes(tabKey)) {
      if ((PARENT_COMM_MODULES as string[]).includes(tabKey)) {
        setCommSubModule(tabKey as CommunicationModuleKey);
      }
      setCommSubTab('comm_suite');
    }
  };

  const [, setStoreTick] = useState(0);
  const lastActiveTermRef = React.useRef(dbStore.getCurrentTerm());
  React.useEffect(() => {
    return dbStore.subscribe(() => {
      setStoreTick((t) => t + 1);
      const active = dbStore.getCurrentTerm();
      if (active !== lastActiveTermRef.current) {
        const prevActive = lastActiveTermRef.current;
        lastActiveTermRef.current = active;
        setSelectedTerm((curr) => (curr === prevActive ? active : curr));
      }
    });
  }, []);

  React.useEffect(() => {
    if (initialTab) {
      navigateParentTab(initialTab);
    }
  }, [initialTab, navSeq]);

  const allStudents = dbStore.getStudents();
  const childrenList: Student[] = parentChildren.length > 0 ? parentChildren : canSwitchRole ? allStudents : [];
  const activeStudentId = selectedChildId || childrenList[0]?.student_id || 1;
  const currentChild = childrenList.find((c) => c.student_id === activeStudentId) || childrenList[0];

  const [selectedTerm, setSelectedTerm] = useState(() => dbStore.getCurrentTerm());
  const [feeTermFilter, setFeeTermFilter] = useState<string>('all');
  const [showReportCardModal, setShowReportCardModal] = useState(false);
  const [selectedFeeForReceipt, setSelectedFeeForReceipt] = useState<FeeRecord | null>(null);
  const [selectedFeeForPayment, setSelectedFeeForPayment] = useState<FeeRecord | null>(null);

  // Parent Password Reset Modal state
  const [showPasswordResetModal, setShowPasswordResetModal] = useState(false);
  const [resetTargetScope, setResetTargetScope] = useState<'student_direct' | 'admin_self' | 'admin_student'>('student_direct');
  const [newChildPassword, setNewChildPassword] = useState('');
  const [confirmChildPassword, setConfirmChildPassword] = useState('');
  const [showChildPwd, setShowChildPwd] = useState(false);
  const [adminResetReason, setAdminResetReason] = useState('');
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Sibling Linking & Co-Guardian State
  const [showLinkSibling, setShowLinkSibling] = useState(false);
  const [siblingAdmNo, setSiblingAdmNo] = useState('');
  const [siblingDob, setSiblingDob] = useState('');
  const [siblingFeedback, setSiblingFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isLinkingSibling, setIsLinkingSibling] = useState(false);

  const [coGuardianName, setCoGuardianName] = useState('');
  const [coGuardianPhone, setCoGuardianPhone] = useState('');
  const [coGuardianEmail, setCoGuardianEmail] = useState('');
  const [coGuardianSavedMsg, setCoGuardianSavedMsg] = useState<string | null>(null);
  const [ptmFeedback, setPtmFeedback] = useState<string | null>(null);

  const resultLock = dbStore.getResultLock(selectedTerm);
  const childLockInfo = currentChild
    ? dbStore.isResultLockedForStudent(currentChild.student_id, selectedTerm)
    : { locked: resultLock.locked_for_learners, reason: resultLock.locked_reason || '', scope: 'term' as const };
  const isLockedForParent = childLockInfo.locked;
  const parentLockReasonText =
    childLockInfo.reason ||
    resultLock.locked_reason ||
    `Examination results for ${selectedTerm} are only visible once authorized and released by the Headteacher or Administrator.`;
  const dailyVerseData = getDailyBibleVerse();

  if (!currentChild) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center max-w-lg mx-auto">
        <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-3">
          <Users className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">No Student Records Found</h3>
        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
          There are currently no active students enrolled in the school registry.
        </p>
      </div>
    );
  }

  const childReport = dbStore.getOfficialScholasticReport(currentChild.student_id, selectedTerm);
  const reportLayout = dbStore.getReportCardLayout(currentChild.class_id);
  const attendanceData = dbStore.getStudentAttendanceHistory(currentChild.student_id);
  const childFees = dbStore.getFees({ studentId: currentChild.student_id });

  const totalFeeBilled = childFees.reduce((a, f) => a + (Number(f.total_amount) || 0), 0);
  const totalFeePaid = childFees.reduce((a, f) => a + (Number(f.paid_amount) || 0), 0);
  const feeBalance = Math.max(0, totalFeeBilled - totalFeePaid);

  const linkedStudentIds = childrenList.map((c) => c.student_id);
  const allowedClassIds = Array.from(
    new Set(childrenList.map((c) => c.class_id).filter((id): id is number => Boolean(id)))
  );
  const parentVisibleNotices = dbStore.getNotices({
    role: 'parent',
    parentUserId: currentUser?.id ?? null,
    studentIds: linkedStudentIds,
    classIds: allowedClassIds,
    classId: currentChild.class_id || undefined,
  });
  const directParentNotices = parentVisibleNotices.filter((n) => n.target_type === 'parent');
  const hasAnyFamilyBalance = childrenList.some((c) =>
    dbStore.getFees({ studentId: c.student_id }).some((f) => (Number(f.total_amount) || 0) - (Number(f.paid_amount) || 0) > 0.01)
  );
  const parentSmsAlerts = dbStore.getSmsCampaigns().filter((c) => {
    if (c.audience_scope === 'everyone' || c.audience_scope === 'parents') return true;
    if (c.audience_scope === 'class' && c.target_class_id && allowedClassIds.includes(Number(c.target_class_id))) return true;
    if (c.audience_scope === 'defaulters' && hasAnyFamilyBalance) return true;
    return false;
  });
  const parentEmailAlerts = dbStore.getEmailAlerts().filter((a) => {
    if (a.audience_scope === 'everyone' || a.audience_scope === 'parents') return true;
    if (a.audience_scope === 'class' && a.target_class_id && allowedClassIds.includes(Number(a.target_class_id))) return true;
    if (a.audience_scope === 'defaulters' && hasAnyFamilyBalance) return true;
    return false;
  });
  const totalAlertsCount = parentSmsAlerts.length + parentEmailAlerts.length + directParentNotices.length;
  const parentMeetings = dbStore.getLiveLessons(currentChild.class_id || undefined, {
    viewerRole: 'parent',
    parentClassIds: allowedClassIds,
  });
  const liveParentMeetings = parentMeetings.filter((m) => m.status === 'live');
  const jpOpen = Boolean(dbStore.getStudentJollyPhonicsPlan(currentChild.student_id)?.unlocked);

  const isChildLinkedToParent = Boolean(
    currentUser && currentChild.parent_id && Number(currentChild.parent_id) === Number(currentUser.id)
  );

  const handleOpenPasswordResetModal = (mode: 'student_direct' | 'admin_self' | 'admin_student' = 'student_direct') => {
    setResetTargetScope(mode === 'student_direct' && !isChildLinkedToParent ? 'admin_self' : mode);
    setNewChildPassword('');
    setConfirmChildPassword('');
    setAdminResetReason('');
    setResetFeedback(null);
    setShowChildPwd(false);
    setShowPasswordResetModal(true);
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetFeedback(null);

    if (resetTargetScope === 'student_direct') {
      if (!isChildLinkedToParent || !currentUser) {
        setResetFeedback({ type: 'error', text: 'You can only directly reset passwords for pupils linked to your parent account.' });
        return;
      }
      if (newChildPassword.trim().length < 6) {
        setResetFeedback({ type: 'error', text: 'Password must be at least 6 characters long.' });
        return;
      }
      if (newChildPassword !== confirmChildPassword) {
        setResetFeedback({ type: 'error', text: 'Passwords do not match.' });
        return;
      }
      setIsSubmittingReset(true);
      const apiRes = await apiClient.parentResetChildPassword(currentChild.student_id, newChildPassword.trim());
      if (apiRes.reachable && !apiRes.success) {
        setIsSubmittingReset(false);
        setResetFeedback({ type: 'error', text: apiRes.message });
        return;
      }
      const localRes = dbStore.parentResetChildPasswordLocal(
        currentUser.id,
        currentChild.student_id,
        newChildPassword.trim()
      );
      setIsSubmittingReset(false);
      if (!localRes.success && !apiRes.success) {
        setResetFeedback({ type: 'error', text: localRes.message });
        return;
      }
      setResetFeedback({
        type: 'success',
        text: apiRes.success
          ? apiRes.message
          : `Password updated for ${currentChild.first_name} ${currentChild.last_name}.`,
      });
      setNewChildPassword('');
      setConfirmChildPassword('');
      return;
    }

    const scope = resetTargetScope === 'admin_student' ? 'student' : 'self';
    if (scope === 'student' && !isChildLinkedToParent) {
      setResetFeedback({ type: 'error', text: 'Please select a child linked to your account or request a reset for yourself.' });
      return;
    }

    setIsSubmittingReset(true);
    const apiRes = await apiClient.parentRequestAdminReset({
      target_scope: scope,
      student_id: scope === 'student' ? currentChild.student_id : undefined,
      reason: adminResetReason.trim() || undefined,
    });
    if (!apiRes.reachable) {
      const targetUserId = scope === 'student' ? currentChild.user_id : currentUser?.id;
      const targetUser = targetUserId ? dbStore.getUsers().find((u) => Number(u.id) === Number(targetUserId)) : currentUser;
      const localRes = dbStore.submitLocalPasswordResetRequest({
        identifier: targetUser?.username || currentChild.admission_no || currentUser?.username || 'parent',
        source: 'parent_portal',
        reason:
          adminResetReason.trim() ||
          (scope === 'student'
            ? `Guardian requested password reset for ${currentChild.first_name} ${currentChild.last_name}`
            : 'Guardian requested own password reset'),
        requestedByUserId: currentUser?.id,
        requestedByName: currentUser?.privileges?.full_name || currentUser?.username,
        targetStudentId: scope === 'student' ? currentChild.student_id : undefined,
      });
      setIsSubmittingReset(false);
      setResetFeedback({
        type: localRes.success ? 'success' : 'error',
        text: localRes.message,
      });
      return;
    }

    if (apiRes.success && apiRes.request) {
      const targetUser =
        scope === 'student' && currentChild.user_id
          ? dbStore.getUsers().find((u) => Number(u.id) === Number(currentChild.user_id))
          : currentUser;
      dbStore.submitLocalPasswordResetRequest({
        identifier: targetUser?.username || currentUser?.username || 'parent',
        source: 'parent_portal',
        reason: adminResetReason.trim() || undefined,
        requestedByUserId: currentUser?.id,
        requestedByName: currentUser?.privileges?.full_name || currentUser?.username,
        targetStudentId: scope === 'student' ? currentChild.student_id : undefined,
      });
    }
    setIsSubmittingReset(false);
    setResetFeedback({
      type: apiRes.success ? 'success' : 'error',
      text: apiRes.message,
    });
  };

  React.useEffect(() => {
    if (currentChild) {
      setCoGuardianName(currentChild.co_guardian_name || '');
      setCoGuardianPhone(currentChild.co_guardian_phone || '');
      setCoGuardianEmail(currentChild.co_guardian_email || '');
      setCoGuardianSavedMsg(null);
    }
  }, [currentChild?.student_id]);

  const handleLinkSiblingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSiblingFeedback(null);
    if (!siblingAdmNo.trim() || !siblingDob.trim() || !currentUser) return;
    setIsLinkingSibling(true);
    try {
      const apiRes = await apiClient.linkParentSibling({
        admission_no: siblingAdmNo.trim(),
        dob: siblingDob.trim(),
      });
      if (apiRes.reachable && apiRes.success && apiRes.student) {
        dbStore.linkSiblingAndCoGuardian({
          student: apiRes.student,
          parentId: currentUser.id,
          parentName: currentUser.privileges?.full_name || currentUser.username,
        });
        setSiblingFeedback({ type: 'success', text: apiRes.message || 'Sibling linked to your Guardian Portal.' });
        setSiblingAdmNo('');
        setSiblingDob('');
        setStoreTick((t) => t + 1);
        return;
      }
      if (apiRes.reachable && !apiRes.success) {
        setSiblingFeedback({ type: 'error', text: apiRes.message || 'No student matched that Admission No and Date of Birth.' });
        return;
      }
      const matchedLocal = dbStore
        .getStudents()
        .find(
          (s) =>
            s.admission_no.trim().toLowerCase() === siblingAdmNo.trim().toLowerCase() &&
            String(s.dob || '').trim() === siblingDob.trim()
        );
      if (!matchedLocal) {
        setSiblingFeedback({ type: 'error', text: 'No matching student found for that Admission No and Date of Birth.' });
        return;
      }
      dbStore.linkSiblingAndCoGuardian({
        student: { ...matchedLocal, parent_id: currentUser.id },
        parentId: currentUser.id,
        parentName: currentUser.privileges?.full_name || currentUser.username,
      });
      setSiblingFeedback({
        type: 'success',
        text: `Linked ${matchedLocal.first_name} ${matchedLocal.last_name} (${matchedLocal.admission_no}) to your Guardian account.`,
      });
      setSiblingAdmNo('');
      setSiblingDob('');
      setStoreTick((t) => t + 1);
    } finally {
      setIsLinkingSibling(false);
    }
  };

  const handleSaveCoGuardian = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentChild || !coGuardianName.trim() || !coGuardianPhone.trim()) return;
    dbStore.linkSiblingAndCoGuardian({
      studentIdForCoGuardian: currentChild.student_id,
      coGuardian: {
        name: coGuardianName,
        phone: coGuardianPhone,
        email: coGuardianEmail,
      },
    });
    setCoGuardianSavedMsg('Co-guardian emergency contact saved.');
    window.setTimeout(() => setCoGuardianSavedMsg(null), 3500);
  };

  const parentModules: {
    id: ParentModuleId;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
    accent: ModuleAccent;
    badge?: string | number;
    visible: boolean;
  }[] = [
    {
      id: 'overview',
      label: 'Child Overview & Dossier',
      subtitle: 'Academic standing, enrollment profile & password access',
      icon: <Users className="w-4 h-4" />,
      accent: 'indigo',
      visible: canViewGrades,
    },
    {
      id: 'academics',
      label: 'Academics, MoE & Homework',
      subtitle: 'Report card, syllabus focus, MoE books, phonics & tasks',
      icon: <Award className="w-4 h-4" />,
      accent: 'violet',
      visible: true,
    },
    {
      id: 'fees',
      label: 'School Fees & Payments',
      subtitle: 'Invoices, Mobile Money / Bank payments, receipts & refunds',
      icon: <Banknote className="w-4 h-4" />,
      accent: 'emerald',
      badge: childFees.length,
      visible: canViewFees,
    },
    {
      id: 'schedule',
      label: 'Attendance, Timetable & Care',
      subtitle: 'Attendance history, class timetable, conduct, boarding & calendar',
      icon: <Clock className="w-4 h-4" />,
      accent: 'sky',
      badge: canViewAttendance ? `${attendanceData.summary.rate}%` : undefined,
      visible: true,
    },
    {
      id: 'live_lessons',
      label: 'Live Parent Meetings',
      subtitle: 'Join live PTA briefings & parent-teacher video conferences',
      icon: <Video className="w-4 h-4" />,
      accent: 'rose',
      badge: liveParentMeetings.length > 0 ? `${liveParentMeetings.length} Live` : undefined,
      visible: true,
    },
    {
      id: 'communication',
      label: 'Alerts, Notices & Comms',
      subtitle: 'SMS/email alerts, circulars, messaging & parent polls',
      icon: <MessageSquare className="w-4 h-4" />,
      accent: 'blue',
      badge: totalAlertsCount + parentVisibleNotices.length,
      visible: true,
    },
  ];

  const academicsTabs: ModuleSubTabItem[] = [
    ...(canViewGrades ? [{ id: 'grades', label: 'Grades & Report Card', icon: <Award className="w-3.5 h-3.5" /> }] : []),
    { id: 'syllabus_focus', label: 'Syllabus Focus & Notes', icon: <Target className="w-3.5 h-3.5" /> },
    { id: 'moe_zambia', label: 'MoE Zambia Curricula & Books', icon: <Library className="w-3.5 h-3.5" /> },
    {
      id: 'phonics',
      label: 'Jolly Phonics',
      icon: jpOpen ? <Unlock className="w-3.5 h-3.5 text-teal-600" /> : <Lock className="w-3.5 h-3.5 text-slate-400" />,
    },
    ...(canViewMaterials ? [{ id: 'materials', label: 'Homework & Tasks', icon: <FileText className="w-3.5 h-3.5" /> }] : []),
  ];

  const scheduleTabs: ModuleSubTabItem[] = [
    ...(canViewAttendance ? [{ id: 'attendance', label: 'Attendance History', icon: <CalendarCheck className="w-3.5 h-3.5" /> }] : []),
    { id: 'child_services', label: 'Timetable, Conduct & Boarding', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'calendar', label: 'Academic Calendar', icon: <Calendar className="w-3.5 h-3.5" /> },
  ];

  const commTabs: ModuleSubTabItem[] = [
    { id: 'alerts', label: 'SMS & Email Alerts', icon: <Mail className="w-3.5 h-3.5" />, badge: totalAlertsCount },
    { id: 'notices', label: 'School Announcements', icon: <Bell className="w-3.5 h-3.5" />, badge: parentVisibleNotices.length },
    { id: 'comm_suite', label: 'Parent-Teacher Comms & Polls', icon: <MessageSquare className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-5">
      {/* Daily Bible Verse Banner */}
      <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-amber-900">
              <span>Daily Word of Encouragement · {dailyVerseData.dateLabel}</span>
              <span className="font-bold uppercase tracking-wider text-amber-800">
                Theme: {dailyVerseData.verse.theme} · {dailyVerseData.verse.reference}
              </span>
            </div>
            <p className="text-sm sm:text-base font-serif italic text-slate-900 leading-relaxed">
              &ldquo;{dailyVerseData.verse.text}&rdquo;
            </p>
          </div>
        </div>
      </div>

      {liveParentMeetings.length > 0 && activeModule !== 'live_lessons' && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-xs">
            <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg shrink-0">
              <Video className="w-4 h-4" />
            </div>
            <div>
              <div className="font-bold text-emerald-950">
                {liveParentMeetings.length} Live Parent Meeting{liveParentMeetings.length === 1 ? '' : 's'} in Progress
              </div>
              <div className="text-emerald-800 mt-0.5">
                {liveParentMeetings[0].title} · Host: {liveParentMeetings[0].teacher_name} · Code:{' '}
                <span className="font-mono font-bold">{liveParentMeetings[0].room_code}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('live_lessons')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Video className="w-3.5 h-3.5" />
            <span>Join Live Meeting</span>
          </button>
        </div>
      )}

      {directParentNotices.length > 0 && !(activeModule === 'communication' && commSubTab === 'notices') && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-xs">
            <div className="p-2 bg-amber-100 text-amber-800 rounded-lg shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <div className="font-bold text-amber-950">
                {directParentNotices.length} Direct Announcement{directParentNotices.length === 1 ? '' : 's'} Addressed to You
              </div>
              <div className="text-amber-800 mt-0.5">
                Latest: <span className="font-semibold">{directParentNotices[0].title}</span> — by {directParentNotices[0].author_name}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigateParentTab('notices')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Open Notice Board</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sibling Management Card + 6-Module Bar */}
      <div className="bg-white/10 backdrop-blur-md rounded-xl border border-white/30 overflow-hidden shadow-2xl">
        <div className="h-[3px] w-full zambia-flag-bar" aria-hidden="true" />
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F234E] to-[#1D4ED8] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">Guardian Portal · Sibling Management</h2>
                <p className="text-xs text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] mt-0.5">
                  Welcome,{' '}
                  {currentUser?.privileges?.full_name ||
                    (currentUser?.username
                      ? currentUser.username.charAt(0).toUpperCase() + currentUser.username.slice(1)
                      : 'Guardian')}
                  . Managing {childrenList.length} linked enrolled children.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="text-xs text-white/85">
                Account ID: <span className="font-mono font-medium text-white">{currentUser?.email}</span>
              </div>
              <button
                type="button"
                onClick={() => handleOpenPasswordResetModal('student_direct')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 border border-white/30 text-white rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#EF7D00]" />
                <span>Password Reset &amp; Child Login</span>
              </button>
            </div>
          </div>

          <div className="pt-1 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-white/80 uppercase tracking-wider">
                Switch Child Profile (Sibling Roster):
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowLinkSibling((v) => !v);
                  setSiblingFeedback(null);
                }}
                className="text-xs font-semibold text-sky-300 hover:text-white cursor-pointer"
              >
                {showLinkSibling ? 'Close Sibling Linker' : '+ Link Another Child (Sibling)'}
              </button>
            </div>
            {showLinkSibling && (
              <form
                onSubmit={handleLinkSiblingSubmit}
                className="p-3.5 rounded-xl bg-blue-50/90 border border-blue-200 space-y-2.5 text-xs text-slate-900"
              >
                <div className="font-bold text-[#0B1938]">Link Another Enrolled Child to Your Account</div>
                {siblingFeedback && (
                  <div
                    className={`p-2 rounded-lg text-[11px] font-medium ${
                      siblingFeedback.type === 'success'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-rose-100 text-rose-900'
                    }`}
                  >
                    {siblingFeedback.text}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={siblingAdmNo}
                    onChange={(e) => setSiblingAdmNo(e.target.value)}
                    placeholder="Admission No (e.g. RYN-2026-002)"
                    className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white font-mono text-slate-900"
                  />
                  <input
                    type="date"
                    required
                    value={siblingDob}
                    onChange={(e) => setSiblingDob(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white font-mono text-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={isLinkingSibling}
                    className="px-3.5 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
                  >
                    {isLinkingSibling ? 'Linking...' : 'Verify & Link Sibling'}
                  </button>
                </div>
              </form>
            )}
            <div className="flex flex-wrap gap-3">
              {childrenList.map((child) => {
                const isSelected = child.student_id === currentChild.student_id;
                return (
                  <button
                    key={child.student_id}
                    type="button"
                    onClick={() => setSelectedChildId(child.student_id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white/25 border-[#4ade80] ring-2 ring-[#4ade80]/30 shadow-md'
                        : 'bg-white/10 border-white/25 hover:border-white/50 hover:bg-white/20'
                    }`}
                  >
                    {child.passport_photo_url ? (
                      <img
                        src={child.passport_photo_url}
                        alt={`${child.first_name} ${child.last_name}`}
                        className="w-10 h-12 rounded-lg object-cover border border-white/40 shrink-0 bg-white/20"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[#198A00]/80 border border-white/30 text-white flex items-center justify-center font-bold text-sm uppercase shrink-0">
                        {child.first_name?.charAt(0)}
                        {child.last_name?.charAt(0)}
                      </div>
                    )}
                    <div>
                      <div className="font-bold text-white text-xs">
                        {child.first_name} {child.last_name}
                      </div>
                      <div className="text-[11px] text-white/80">
                        {child.class_name} · {child.section} ({child.admission_no})
                      </div>
                    </div>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-[#4ade80] ml-1 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 6-Module Navigation Bar */}
        <div className="px-4 py-2.5 bg-white/5 border-t border-white/20 flex overflow-x-auto items-center gap-1.5">
          {parentModules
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

      {/* Child Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-600 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide">
              {childReport.isPrimary ? `Term Performance (${selectedTerm})` : `Academic Average (${selectedTerm})`}
            </span>
            <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
              <Award className="w-4 h-4" />
            </span>
          </div>
          {isLockedForParent ? (
            <>
              <div className="text-base font-bold text-amber-700 mt-1">Pending Release</div>
              <div className="text-[11px] text-slate-500 mt-1">Awaiting Headteacher / Admin authorization</div>
            </>
          ) : childReport.isPrimary ? (
            <>
              <div className="text-2xl font-bold text-rose-700 font-mono tabular-nums">
                {childReport.division === 'Pending' ? '—' : `${childReport.primaryPerformancePct}% (${childReport.primaryTotalPoints} Pts)`}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {childReport.primaryGradeBand} · Best 6 subjects ({childReport.primarySectionTitle})
              </div>
            </>
          ) : (
            <>
              <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {childReport.division === 'Pending' ? '—' : `${childReport.average}% (${childReport.division})`}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Evaluated across {childReport.subjects.filter((s) => s.hasScore).length} of {childReport.totalCount} subjects
              </div>
            </>
          )}
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-600 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide">Attendance Record</span>
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <CalendarCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">{attendanceData.summary.rate}%</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {attendanceData.summary.present} days present of {attendanceData.summary.total}
          </div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-600 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide">Tuition Due Balance</span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
              <Banknote className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">K {(Number(feeBalance) || 0).toFixed(2)}</div>
          <div className="text-[11px] text-slate-500 mt-1">{feeBalance === 0 ? 'All fees settled' : 'Payment due shortly'}</div>
        </div>
      </div>

      {/* MODULE 1: CHILD OVERVIEW & DOSSIER */}
      {activeModule === 'overview' && canViewGrades && (
        <ModuleShell
          eyebrow="Ward Summary"
          title={`Student Standing & Dossier: ${currentChild.first_name} ${currentChild.last_name}`}
          description="Monitor subject standings, enrollment profile, password recovery, and quick portal modules."
          icon={<Users className="w-5 h-5" />}
          accent="indigo"
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900 text-sm">Subject Performance Overview · {selectedTerm}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <YearTermSelector
                    value={selectedTerm}
                    onChange={setSelectedTerm}
                    compact
                  />
                  {canPrintReports && !isLockedForParent && (
                    <button
                      type="button"
                      onClick={() => setShowReportCardModal(true)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Report Card</span>
                    </button>
                  )}
                </div>
              </div>

              {isLockedForParent ? (
                <div className="p-6 bg-amber-50 border border-amber-200 rounded-xl text-center text-xs text-amber-900 space-y-2">
                  <div className="font-bold text-sm text-amber-800">
                    {childLockInfo.scope === 'student'
                      ? `Results Withheld for ${currentChild.first_name} (${selectedTerm})`
                      : `Results for ${selectedTerm} Pending Official Authorization`}
                  </div>
                  <p className="max-w-md mx-auto text-amber-700">{parentLockReasonText}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {childReport.subjects.filter((s) => s.hasScore || s.didNotSit).length === 0 ? (
                    <div className="p-6 bg-slate-50 border border-slate-200 rounded-lg text-center text-xs text-slate-500">
                      No marks recorded yet for {selectedTerm}.
                    </div>
                  ) : (
                    childReport.subjects
                      .filter((s) => s.hasScore || s.didNotSit)
                      .map((s, idx) => (
                        <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs flex items-center justify-between">
                          <div>
                            <span className="font-bold text-slate-900">
                              {childReport.isPrimary ? s.primaryDisplayName : s.subject}
                            </span>
                            <p className="text-slate-500 text-[11px] mt-0.5 italic">{s.teacherComment || 'Evaluated for current term.'}</p>
                          </div>
                          <div className="text-right">
                            {s.didNotSit ? (
                              <span className="text-xs font-bold text-rose-600">DNS</span>
                            ) : childReport.isPrimary ? (
                              <>
                                <span className="text-base font-bold font-mono text-violet-900">
                                  {s.endOfTermPrimary150 !== null && s.endOfTermPrimary150 !== undefined
                                    ? `${s.endOfTermPrimary150}/150`
                                    : '—'}
                                </span>
                                {s.continuousAssessmentPct !== null && s.continuousAssessmentPct !== undefined && (
                                  <span className="text-xs font-semibold text-sky-700 ml-2">CA: {s.continuousAssessmentPct}%</span>
                                )}
                              </>
                            ) : (
                              <>
                                <span className="text-base font-bold font-mono text-slate-900">
                                  {s.marks100}
                                  {childReport.isRawScale ? '' : '%'}
                                </span>
                                <span className="text-xs font-bold text-indigo-700 ml-2">Grade {s.grade}</span>
                              </>
                            )}
                          </div>
                        </div>
                      ))
                  )}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-bold text-slate-900 text-sm">Student Enrollment Dossier</h3>
                {currentChild.passport_photo_url ? (
                  <img
                    src={currentChild.passport_photo_url}
                    alt={`${currentChild.first_name} ${currentChild.last_name}`}
                    className="w-14 h-[72px] rounded-lg object-cover border border-slate-300 shrink-0 bg-slate-50"
                  />
                ) : (
                  <div className="w-14 h-[72px] rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold text-base uppercase shrink-0">
                    {currentChild.first_name?.charAt(0)}
                    {currentChild.last_name?.charAt(0)}
                  </div>
                )}
              </div>
              <div className="space-y-2 text-xs text-slate-600">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400">Full Name</span>
                  <span className="font-semibold text-slate-900">
                    {currentChild.first_name} {currentChild.last_name}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400">Admission No</span>
                  <span className="font-mono text-slate-800">{currentChild.admission_no}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400">Class</span>
                  <span className="font-semibold text-slate-900">
                    {currentChild.class_name} · {currentChild.section}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400">Date of Birth</span>
                  <span className="font-mono text-slate-800">{currentChild.dob}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400">Blood Group</span>
                  <span className="font-semibold text-slate-900">{currentChild.blood_group || 'O+'}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-400">Registered Address</span>
                  <span className="text-slate-800 text-right">{currentChild.address || 'Lusaka, Zambia'}</span>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                {isChildLinkedToParent && (
                  <button
                    type="button"
                    onClick={() => handleOpenPasswordResetModal('student_direct')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#198A00] hover:bg-[#136800] text-white rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Reset {currentChild.first_name}&apos;s Password</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenPasswordResetModal('admin_self')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Request Admin Reset</span>
                </button>
              </div>

              <form onSubmit={handleSaveCoGuardian} className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                <div className="font-bold text-slate-800">Secondary / Co-Guardian Contact</div>
                {coGuardianSavedMsg && (
                  <div className="text-[11px] font-semibold text-emerald-700">{coGuardianSavedMsg}</div>
                )}
                <input
                  type="text"
                  required
                  value={coGuardianName}
                  onChange={(e) => setCoGuardianName(e.target.value)}
                  placeholder="Co-Guardian Full Name"
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={coGuardianPhone}
                    onChange={(e) => setCoGuardianPhone(e.target.value)}
                    placeholder="Phone (+260...)"
                    className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-mono"
                  />
                  <input
                    type="email"
                    value={coGuardianEmail}
                    onChange={(e) => setCoGuardianEmail(e.target.value)}
                    placeholder="Email (optional)"
                    className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-[11px] cursor-pointer"
                >
                  Save Co-Guardian Contact
                </button>
              </form>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h4 className="text-sm font-bold text-slate-900">Quick Guardian Modules</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {parentModules
                .filter((m) => m.visible && m.id !== 'overview')
                .map((mod) => {
                  const style = MODULE_ACCENT_STYLES[mod.accent];
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => setActiveModule(mod.id)}
                      className={`p-3.5 rounded-xl border border-slate-200 bg-white text-left transition-all cursor-pointer flex items-start gap-3 ${style.cardHover}`}
                    >
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${style.cardIcon}`}>{mod.icon}</div>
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
        </ModuleShell>
      )}

      {/* MODULE 2: ACADEMICS, MOE ZAMBIA, PHONICS & HOMEWORK */}
      {activeModule === 'academics' && (
        <ModuleShell
          eyebrow="Scholastic Progress & Resources"
          title="Grades, Curriculum, MoE Zambia & Homework"
          description="Inspect terminal report cards, syllabus guides, Zambia MoE books, Jolly Phonics progress, and assigned study tasks."
          icon={<Award className="w-5 h-5" />}
          accent="violet"
          tabs={academicsTabs}
          activeTab={academicsSubTab}
          onTabChange={(t) => setAcademicsSubTab(t as ParentAcademicsSubTab)}
        >
          {academicsSubTab === 'grades' && canViewGrades && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    Scholastic Terminal Report: {currentChild.first_name} {currentChild.last_name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {childReport.isPrimary
                      ? `${childReport.primarySectionTitle} · Best 6 Subjects (900-Point Primary Scale)`
                      : 'Official term grades, 9-point scale rubric, and teacher comments'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <YearTermSelector
                    value={selectedTerm}
                    onChange={setSelectedTerm}
                    compact
                  />
                  {canPrintReports && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isLockedForParent) return;
                        setShowReportCardModal(true);
                      }}
                      disabled={isLockedForParent}
                      className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shadow-2xs ${
                        isLockedForParent ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800 text-white'
                      }`}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{isLockedForParent ? 'Report Withheld by Admin' : 'Print Official Terminal Report'}</span>
                    </button>
                  )}
                </div>
              </div>

              {isLockedForParent ? (
                <div className="p-6 bg-amber-50 border border-amber-200 rounded-xl text-center text-xs text-amber-900 space-y-2">
                  <div className="font-bold text-sm text-amber-800">
                    {childLockInfo.scope === 'student'
                      ? `Results Withheld for ${currentChild.first_name} (${selectedTerm})`
                      : `Results Withheld by Administration (${selectedTerm})`}
                  </div>
                  <p className="max-w-md mx-auto text-amber-700">{parentLockReasonText}</p>
                </div>
              ) : childReport.isPrimary ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-rose-50/70 rounded-lg border border-rose-200 text-center">
                      <span className="text-[11px] text-rose-700 uppercase font-semibold">Performance</span>
                      <div className="text-xl font-bold font-mono text-rose-700">
                        {childReport.division === 'Pending' ? '—' : `${childReport.primaryPerformancePct}%`}
                      </div>
                    </div>
                    <div className="p-3 bg-indigo-50/70 rounded-lg border border-indigo-200 text-center">
                      <span className="text-[11px] text-indigo-700 uppercase font-semibold">
                        {childReport.marksCriteria?.total_basis === 'all_subjects'
                          ? 'Points (All Subjects)'
                          : `Points (Best ${childReport.marksCriteria?.best_subjects_count || 6})`}
                      </span>
                      <div className="text-xl font-bold font-mono text-indigo-900">
                        {childReport.division === 'Pending'
                          ? '—'
                          : `${childReport.primaryTotalPoints} / ${
                              (childReport.marksCriteria?.total_basis === 'all_subjects'
                                ? Math.max(1, childReport.subjects.filter((s) => s.hasScore && !s.didNotSit).length)
                                : childReport.marksCriteria?.best_subjects_count || 6) * 150
                            }`}
                      </div>
                    </div>
                    <div className="p-3 bg-emerald-50/70 rounded-lg border border-emerald-200 text-center">
                      <span className="text-[11px] text-emerald-700 uppercase font-semibold">Grading Scale</span>
                      <div className="text-sm font-bold text-emerald-800 mt-1">{childReport.primaryGradeBand}</div>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-center">
                      <span className="text-[11px] text-slate-500 uppercase font-semibold">Grade</span>
                      <div className="text-sm font-bold text-slate-900 mt-1">{childReport.primaryGradeDisplay}</div>
                    </div>
                  </div>

                  {(() => {
                    const reportCols = childReport.reportColumns || dbStore.getReportCardColumns(selectedTerm, currentChild.class_id);
                    const assessmentColsForTerm = childReport.assessmentColumns || dbStore.getAssessmentColumns(selectedTerm);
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
                            {childReport.subjects.map((s, idx) => {
                              const visibleBreakdown = s.breakdownRows.filter((br) => !reportColTargetIds.has(br.id));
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
                                      {s.primaryDisplayName}
                                    </td>
                                    {reportCols.map((col) => {
                                      const cell = getReportColumnDisplayCell(col, s, childReport.isPrimary, assessmentColsForTerm);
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
                                  {childReport.marksCriteria?.show_assessment_rows_on_report &&
                                    !s.didNotSit &&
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
                                              text =
                                                br.category === 'ca'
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
                            {childReport.showTotalRow !== false && (
                              <tr
                                className={`border-t border-[#4f81bd] ${childReport.subjects.length % 2 === 0 ? 'bg-[#d2edf9]' : 'bg-white'}`}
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
                                    {cIdx === totalColIdx ? (childReport.division === 'Pending' ? '—' : childReport.primaryTotalPoints) : null}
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
                    {childReport.reportTotalNote}
                  </p>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-rose-50/70 rounded-lg border border-rose-200 text-center">
                      <span className="text-[11px] text-rose-700 uppercase font-semibold">Average</span>
                      <div className="text-xl font-bold font-mono text-rose-700">
                        {childReport.division === 'Pending' ? '—' : `${childReport.average}%`}
                      </div>
                    </div>
                    <div className="p-3 bg-indigo-50/70 rounded-lg border border-indigo-200 text-center">
                      <span className="text-[11px] text-indigo-700 uppercase font-semibold">Points (Best 6)</span>
                      <div className="text-xl font-bold font-mono text-indigo-900">
                        {childReport.division === 'Pending' ? '—' : `${childReport.totalPoints} Pts`}
                      </div>
                    </div>
                    <div className="p-3 bg-emerald-50/70 rounded-lg border border-emerald-200 text-center">
                      <span className="text-[11px] text-emerald-700 uppercase font-semibold">Passed</span>
                      <div className="text-xl font-bold font-mono text-emerald-700">
                        {childReport.passedCount}/{childReport.totalCount}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-center">
                      <span className="text-[11px] text-slate-500 uppercase font-semibold">Division</span>
                      <div className="text-sm font-bold text-slate-900 mt-1">{childReport.division}</div>
                    </div>
                  </div>

                  {(() => {
                    const secCols = dbStore.getSecondaryReportColumns(selectedTerm, currentChild.class_id);
                    const renderSecondaryCell = (colId: SecondaryReportColumnId, s: typeof childReport.subjects[number]) => {
                      switch (colId) {
                        case 'marks100':
                          return (
                            <td key={colId} className="py-3 px-3 text-center font-mono font-bold text-slate-900">
                              {s.didNotSit ? <span className="text-rose-600 font-bold">DNS</span> : s.marks100}
                            </td>
                          );
                        case 'classAvg':
                          return (
                            <td key={colId} className="py-3 px-3 text-center font-mono text-slate-500">
                              {s.classAvg !== null && s.classAvg !== undefined ? `${s.classAvg}%` : '—'}
                            </td>
                          );
                        case 'grade':
                          return (
                            <td key={colId} className="py-3 px-3 text-center font-bold text-slate-900">
                              {s.didNotSit ? <span className="text-rose-600">DNS</span> : s.grade}
                            </td>
                          );
                        case 'standard':
                          return (
                            <td key={colId} className="py-3 px-3 text-center font-bold text-[10px] uppercase">
                              {s.didNotSit ? <span className="text-rose-700">DID NOT SIT</span> : s.standard}
                            </td>
                          );
                        case 'teacherComment':
                          return (
                            <td key={colId} className="py-3 px-3 text-slate-700 italic">
                              {s.teacherComment}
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
                            {childReport.subjects.map((s, idx) => (
                              <tr key={idx} className={s.didNotSit ? 'bg-rose-50/40' : 'hover:bg-slate-50/50'}>
                                <td className="py-3 px-3 font-semibold text-slate-900">
                                  {s.subject} {s.isElective && <span className="text-[10px] text-purple-600 font-normal">(Elective)</span>}
                                </td>
                                {secCols.map((col) => renderSecondaryCell(col.id, s))}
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

          <LazyModuleBoundary name="Academic Resource">
            {academicsSubTab === 'syllabus_focus' && (
              <SyllabusFocusModule userRole="parent" studentId={currentChild.student_id} classId={currentChild.class_id || undefined} />
            )}

            {academicsSubTab === 'moe_zambia' && <ZambiaCurriculumHubModule classId={currentChild.class_id || undefined} />}

            {academicsSubTab === 'phonics' && <JollyPhonicsReadingModule userRole="parent" student={currentChild} />}

            {academicsSubTab === 'materials' && canViewMaterials && (
              <LearningMaterialsModule forcedRole="student" studentId={currentChild.student_id} classId={currentChild.class_id || undefined} />
            )}
          </LazyModuleBoundary>
        </ModuleShell>
      )}

      {/* MODULE 3: SCHOOL FEES, PAYMENTS & REFUNDS */}
      {activeModule === 'fees' &&
        canViewFees &&
        (() => {
          const filteredChildFees =
            feeTermFilter === 'all'
              ? childFees
              : childFees.filter(
                  (f) => dbStore.normalizeTermKey(f.term || dbStore.getCurrentTerm()) === dbStore.normalizeTermKey(feeTermFilter)
                );
          const childTransactions = dbStore.getStudentFeeTransactions(currentChild.student_id);
          const childRefunds = dbStore.getFeeRefunds(currentChild.student_id);
          const totalRefunded = childRefunds
            .filter((r) => r.status === 'processed')
            .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

          return (
            <ModuleShell
              eyebrow="Guardian Finance Ledger"
              title={`Tuition, Mobile Money & Receipts: ${currentChild.first_name}`}
              description="Inspect term invoices, settle tuition via ZMW channels, print receipts, and track fee refunds."
              icon={<Banknote className="w-5 h-5" />}
              accent="emerald"
            >
              <div className="space-y-5">
                <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">Tuition &amp; Invoices for {currentChild.first_name}</h3>
                      <p className="text-xs text-slate-500">View charges, outstanding balance, and generate official receipts across terms</p>
                    </div>
                    <YearTermSelector
                      value={feeTermFilter}
                      onChange={setFeeTermFilter}
                      allowAll
                      allLabel="All Terms (History)"
                      label="Term:"
                      compact
                    />
                  </div>

                  <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-lg text-xs flex flex-wrap items-center justify-between gap-2">
                    <div className="text-slate-700">
                      <span className="font-semibold text-emerald-950">Accepted ZMW Channels:</span>{' '}
                      {(() => {
                        const gw = dbStore.getFinanceGatewaySettings();
                        const parts: string[] = [];
                        if (gw.mtn_momo_enabled) parts.push(`MTN MoMo (${gw.mtn_momo_merchant_code})`);
                        if (gw.airtel_money_enabled) parts.push(`Airtel Money (${gw.airtel_money_merchant_code})`);
                        if (gw.zamtel_kwacha_enabled) parts.push(`Zamtel Kwacha (${gw.zamtel_kwacha_merchant_code})`);
                        if (gw.online_card_enabled) parts.push('Online Card');
                        parts.push(`${gw.bank_name} Acc ${gw.bank_account_number}`);
                        return parts.join(' · ');
                      })()}
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-emerald-700">Currency: ZMW (K)</span>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase text-[11px]">
                          <th className="py-2.5 px-3">Invoice Item</th>
                          <th className="py-2.5 px-3">Term</th>
                          <th className="py-2.5 px-3 text-right">Invoiced Amount</th>
                          <th className="py-2.5 px-3 text-right">Amount Paid</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                          <th className="py-2.5 px-3">Due Date</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredChildFees.map((f) => (
                          <tr key={f.fee_id} className="hover:bg-slate-50/50">
                            <td className="py-3 px-3 font-semibold text-slate-900">{f.title}</td>
                            <td className="py-3 px-3 font-mono text-[11px] text-slate-500">{f.term || dbStore.getCurrentTerm()}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                              K {(Number(f.total_amount) || 0).toFixed(2)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                              K {(Number(f.paid_amount) || 0).toFixed(2)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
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
                            <td className="py-3 px-3 font-mono text-slate-500">{f.due_date}</td>
                            <td className="py-3 px-3 text-right space-x-1">
                              {f.status !== 'paid' && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedFeeForPayment(f)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-semibold text-[11px] cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                                >
                                  <CreditCard className="w-3 h-3" />
                                  <span>Pay Fee</span>
                                </button>
                              )}
                              {Number(f.paid_amount || 0) > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedFeeForReceipt(f)}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-medium text-[11px] cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Printer className="w-3 h-3" />
                                  <span>Receipt</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-emerald-600" />
                      <h3 className="font-bold text-slate-900 text-sm">Payment History ({childTransactions.length})</h3>
                    </div>
                    <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
                      Total Applied: K {totalFeePaid.toFixed(2)}
                    </span>
                  </div>
                  {childTransactions.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">
                      No individual payment receipts recorded for {currentChild.first_name} yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                            <th className="py-2 px-3">Date &amp; Reference</th>
                            <th className="py-2 px-3">Invoice</th>
                            <th className="py-2 px-3">Channel</th>
                            <th className="py-2 px-3">Term</th>
                            <th className="py-2 px-3 text-right">Amount Paid</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {childTransactions.map((tx) => (
                            <tr key={tx.transaction_id} className="hover:bg-slate-50/50">
                              <td className="py-2.5 px-3">
                                <div className="font-mono font-semibold text-slate-900">{tx.reference_no}</div>
                                <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                                  {String(tx.timestamp || '').slice(0, 10)}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-800">{tx.invoice_title}</td>
                              <td className="py-2.5 px-3 text-slate-600">{tx.payment_channel}</td>
                              <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{tx.term}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                                K {(Number(tx.amount) || 0).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <RotateCcw className="w-4 h-4 text-indigo-600" />
                      <h3 className="font-bold text-slate-900 text-sm">Fee Refunds &amp; Credit Reversals ({childRefunds.length})</h3>
                    </div>
                    <span className="text-xs font-mono font-semibold text-indigo-700 tabular-nums">
                      Refunded: K {totalRefunded.toFixed(2)}
                    </span>
                  </div>
                  {childRefunds.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">No fee refund entries on record for {currentChild.first_name}.</p>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                            <th className="py-2 px-3">Date &amp; Ref</th>
                            <th className="py-2 px-3">Reason</th>
                            <th className="py-2 px-3">Method</th>
                            <th className="py-2 px-3">Status</th>
                            <th className="py-2 px-3 text-right">Refund Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {childRefunds.map((rf) => (
                            <tr key={rf.refund_id} className="hover:bg-slate-50/50">
                              <td className="py-2.5 px-3">
                                <div className="font-mono font-semibold text-slate-900">{rf.reference}</div>
                                <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                                  {String(rf.refunded_at || '').slice(0, 10)}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-700">{rf.reason}</td>
                              <td className="py-2.5 px-3 text-slate-600">{rf.method}</td>
                              <td className="py-2.5 px-3 uppercase font-bold text-[11px] text-slate-700">{rf.status}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-indigo-700">
                                K {(Number(rf.amount) || 0).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </ModuleShell>
          );
        })()}

      {/* MODULE 4: ATTENDANCE, TIMETABLE, BOARDING & CALENDAR */}
      {activeModule === 'schedule' && (
        <ModuleShell
          eyebrow="Daily Attendance & Welfare"
          title="Attendance History, Timetable, Boarding & Calendar"
          description="Follow daily class roll calls, weekly lesson timetables, boarding/bus allocations, conduct logs, and school events."
          icon={<Clock className="w-5 h-5" />}
          accent="sky"
          tabs={scheduleTabs}
          activeTab={scheduleSubTab}
          onTabChange={(t) => setScheduleSubTab(t as ParentScheduleSubTab)}
        >
          {scheduleSubTab === 'attendance' && canViewAttendance && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h3 className="font-bold text-slate-900 text-sm">
                Attendance Records: {currentChild.first_name} {currentChild.last_name}
              </h3>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase text-[11px]">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceData.records.map((a) => (
                      <tr key={a.attendance_id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-mono font-medium text-slate-800">{a.date}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                              a.status === 'present'
                                ? 'bg-emerald-100 text-emerald-800'
                                : a.status === 'absent'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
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
          )}

          {scheduleSubTab === 'child_services' &&
            (() => {
              const hostelAlloc = dbStore.getHostelAllocations().find((ha) => Number(ha.student_id) === Number(currentChild.student_id));
              const transportAlloc = dbStore.getTransportAssignments().find((ta) => Number(ta.student_id) === Number(currentChild.student_id));
              return (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5">
                      <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                        <Bed className="w-4 h-4 text-indigo-600" />
                        <span>Hostel &amp; Boarding Status</span>
                      </div>
                      {hostelAlloc ? (
                        <div className="space-y-1.5 text-xs text-slate-600">
                          <div className="flex justify-between py-1 border-b border-slate-100">
                            <span>Hostel Block</span>
                            <span className="font-semibold text-slate-900">{hostelAlloc.block_name}</span>
                          </div>
                          <div className="flex justify-between py-1 border-b border-slate-100">
                            <span>Room &amp; Bed</span>
                            <span className="font-mono font-semibold text-slate-900">
                              Room {hostelAlloc.room_number} · Bed {hostelAlloc.bed_number}
                            </span>
                          </div>
                          <div className="flex justify-between py-1">
                            <span>Status</span>
                            <span className="uppercase font-bold text-emerald-700">{hostelAlloc.status}</span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          {currentChild.first_name} is enrolled as a day scholar (no active boarding allocation).
                        </p>
                      )}
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5">
                      <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                        <Bus className="w-4 h-4 text-emerald-600" />
                        <span>School Transport &amp; Bus Route</span>
                      </div>
                      {transportAlloc ? (
                        <div className="space-y-1.5 text-xs text-slate-600">
                          <div className="flex justify-between py-1 border-b border-slate-100">
                            <span>Route</span>
                            <span className="font-semibold text-slate-900">{transportAlloc.route_name || transportAlloc.route_id}</span>
                          </div>
                          <div className="flex justify-between py-1 border-b border-slate-100">
                            <span>Pickup / Drop-off Stop</span>
                            <span className="font-semibold text-slate-900">{transportAlloc.stop_name}</span>
                          </div>
                          <div className="flex justify-between py-1">
                            <span>Schedule</span>
                            <span className="font-mono text-slate-800">
                              {transportAlloc.pickup_time || '06:45 AM'} / {transportAlloc.dropoff_time || '16:15 PM'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          No active school transport bus route assigned for {currentChild.first_name}.
                        </p>
                      )}
                    </div>
                  </div>

                  {currentChild.class_id && (
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-indigo-600" />
                        <h3 className="font-bold text-slate-900 text-sm">
                          Class Timetable · {currentChild.class_name} ({currentChild.section})
                        </h3>
                      </div>
                      <LazyModuleBoundary name="Class Timetable">
                        <TimetableManagementModule userRole="parent" defaultClassId={currentChild.class_id} lockClassSelection={true} />
                      </LazyModuleBoundary>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 px-1">
                      <ShieldAlert className="w-4 h-4 text-amber-600" />
                      <h3 className="font-bold text-slate-900 text-sm">
                        Conduct &amp; Discipline Records ({currentChild.first_name})
                      </h3>
                    </div>
                    <LazyModuleBoundary name="Conduct & Discipline">
                      <DisciplineManagementModule userRole="parent" studentId={currentChild.student_id} />
                    </LazyModuleBoundary>
                  </div>
                </div>
              );
            })()}

          {scheduleSubTab === 'calendar' && (
            <LazyModuleBoundary name="School Calendar">
              <SchoolCalendarModule />
            </LazyModuleBoundary>
          )}
        </ModuleShell>
      )}

      {/* MODULE 5: LIVE PARENT MEETINGS */}
      {activeModule === 'live_lessons' && (
        <ModuleShell
          eyebrow="Virtual Conferences"
          title="Live Parent Meetings & Briefings"
          description="Join live video conferences, class consultations, and PTA meetings hosted by teachers and leadership."
          icon={<Video className="w-5 h-5" />}
          accent="rose"
        >
          <LazyModuleBoundary name="Live Parent Meetings">
            <LiveVideoLessonsModule
              userRole="parent"
              defaultClassId={currentChild.class_id || undefined}
              parentClassIds={allowedClassIds}
            />
          </LazyModuleBoundary>
        </ModuleShell>
      )}

      {/* MODULE 6: ALERTS, NOTICES & PARENT-TEACHER COMMUNICATION */}
      {activeModule === 'communication' && (
        <ModuleShell
          eyebrow="School Communications"
          title="SMS Alerts, Notices & Parent-Teacher Collaboration"
          description="Review SMS broadcasts, official emails, school announcements, direct messages, and parent polls."
          icon={<MessageSquare className="w-5 h-5" />}
          accent="blue"
          tabs={commTabs}
          activeTab={commSubTab}
          onTabChange={(t) => setCommSubTab(t as ParentCommSubTab)}
        >
          {commSubTab === 'alerts' && (
            <div className="space-y-5">
              <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Notifications, SMS &amp; Email Alerts</h3>
                  <p className="text-xs text-slate-500">
                    School circulars, direct guardian notices, bulk SMS alerts, and email dispatches relevant to your family
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCommSubModule('parent_communication');
                    setCommSubTab('comm_suite');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Message Teacher / School</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h4 className="font-bold text-slate-900 text-sm">SMS Alerts ({parentSmsAlerts.length})</h4>
                    <span className="text-[11px] font-mono text-slate-500">Broadcast Feed</span>
                  </div>
                  {parentSmsAlerts.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">No SMS alerts received for your linked classes or guardian account.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {parentSmsAlerts.map((sms) => (
                        <div key={sms.campaign_id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">{sms.title}</span>
                            <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                              {String(sms.sent_at || '').slice(0, 10)}
                            </span>
                          </div>
                          <p className="text-slate-700 leading-relaxed">{sms.message}</p>
                          <div className="text-[11px] text-slate-500">
                            Sent by {sms.sent_by_name}
                            {sms.target_class_name ? ` · ${sms.target_class_name}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h4 className="font-bold text-slate-900 text-sm">Email Notifications ({parentEmailAlerts.length})</h4>
                    <span className="text-[11px] font-mono text-slate-500">Official Bulletins</span>
                  </div>
                  {parentEmailAlerts.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">No email notifications on record for your account.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {parentEmailAlerts.map((em) => (
                        <div key={em.alert_id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">{em.subject}</span>
                            <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                              {String(em.sent_at || '').slice(0, 10)}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-indigo-700">{em.category}</div>
                          <p className="text-slate-700 leading-relaxed whitespace-pre-line">{em.body}</p>
                          <div className="text-[11px] text-slate-500">
                            From {em.sent_by_name}
                            {em.target_class_name ? ` · ${em.target_class_name}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h4 className="font-bold text-slate-900 text-sm">School Announcements ({parentVisibleNotices.length})</h4>
                  <button
                    type="button"
                    onClick={() => setCommSubTab('notices')}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    Open Full Notice Board &rarr;
                  </button>
                </div>
                {parentVisibleNotices.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">No active school notices posted.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {parentVisibleNotices.slice(0, 6).map((n) => (
                      <div key={n.notice_id} className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{n.title}</span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                            {String(n.created_at || '').slice(0, 10)}
                          </span>
                        </div>
                        <p className="text-slate-600 line-clamp-3">{n.content}</p>
                        <div className="text-[11px] text-slate-400">Posted by {n.author_name}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Parent-Teacher Conference (PTM) Slot Booking */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">Parent-Teacher Conference (PTM) Booking</h4>
                    <p className="text-[11px] text-slate-500">
                      Reserve an upcoming one-on-one consultation slot for {currentChild.first_name} {currentChild.last_name}.
                    </p>
                  </div>
                </div>
                {ptmFeedback && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
                    {ptmFeedback}
                  </div>
                )}
                {(() => {
                  const ptmSlots = dbStore.getPtmSlots({ parentId: currentUser?.id });
                  if (ptmSlots.length === 0) {
                    return (
                      <p className="text-slate-500 py-3">
                        No open Parent-Teacher conference slots published yet. Teachers post conference times in the Timetable &amp; PTM Scheduler.
                      </p>
                    );
                  }
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {ptmSlots.map((slot) => {
                        const isMine = slot.status === 'booked' && Number(slot.booked_by_parent_id) === Number(currentUser?.id);
                        return (
                          <div key={slot.slot_id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                            <div>
                              <div className="font-bold text-slate-900">{slot.teacher_name}</div>
                              <div className="text-[11px] font-mono text-indigo-700 mt-0.5">
                                {slot.date} · {slot.start_time} – {slot.end_time}
                              </div>
                              <div className="text-[11px] text-slate-500">{slot.venue}</div>
                            </div>
                            {isMine ? (
                              <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold shrink-0">
                                Booked ({slot.student_name})
                              </span>
                            ) : slot.status === 'available' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!currentUser) return;
                                  const res = dbStore.bookPtmSlot({
                                    slot_id: slot.slot_id,
                                    parent_id: currentUser.id,
                                    parent_name: currentUser.privileges?.full_name || currentUser.username,
                                    student_id: currentChild.student_id,
                                    student_name: `${currentChild.first_name} ${currentChild.last_name}`,
                                  });
                                  setPtmFeedback(res.message);
                                  setStoreTick((t) => t + 1);
                                }}
                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold text-[11px] cursor-pointer shrink-0"
                              >
                                Book Slot
                              </button>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px] font-bold uppercase shrink-0">
                                {slot.status}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          <LazyModuleBoundary name="School Communication">
            {commSubTab === 'notices' && (
              <NoticeBoardModule
                viewerRole="parent"
                parentUserId={currentUser?.id || null}
                linkedStudentIds={linkedStudentIds}
                allowedClassIds={allowedClassIds}
                forcedClassId={currentChild.class_id || null}
                readOnly={true}
              />
            )}

            {commSubTab === 'comm_suite' && <CommunicationCollaborationModule initialModule={commSubModule} />}
          </LazyModuleBoundary>
        </ModuleShell>
      )}

      {/* Modals */}
      {showReportCardModal && (
        <LazyModuleBoundary name="Printable Report Card" modal>
          <PrintableReportCardModal student={currentChild} initialTerm={selectedTerm} onClose={() => setShowReportCardModal(false)} />
        </LazyModuleBoundary>
      )}

      {selectedFeeForPayment && (
        <LazyModuleBoundary name="Record Payment" modal>
          <RecordPaymentModal
            fee={selectedFeeForPayment}
            onClose={() => setSelectedFeeForPayment(null)}
            onSuccess={(updatedFee, meta) => {
              setStoreTick((t) => t + 1);
              if (updatedFee && !meta?.verifiedOnline) {
                setSelectedFeeForReceipt(updatedFee);
              }
            }}
          />
        </LazyModuleBoundary>
      )}

      {selectedFeeForReceipt && (
        <LazyModuleBoundary name="Fee Receipt" modal>
          <PrintableFeeReceiptModal fee={selectedFeeForReceipt} onClose={() => setSelectedFeeForReceipt(null)} />
        </LazyModuleBoundary>
      )}

      {/* Parent Password Reset Modal */}
      {showPasswordResetModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPasswordResetModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="font-bold text-sm">Guardian Portal Password Reset</h3>
                  <p className="text-[11px] text-slate-300">Update linked pupil password or submit a reset request to Admin</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowPasswordResetModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setResetTargetScope('student_direct');
                    setResetFeedback(null);
                  }}
                  disabled={!isChildLinkedToParent}
                  className={`py-1.5 px-2 rounded-lg font-semibold text-[11px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    resetTargetScope === 'student_direct' ? 'bg-white text-indigo-900 shadow-2xs font-bold' : 'text-slate-600'
                  }`}
                >
                  Child Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetTargetScope('admin_student');
                    setResetFeedback(null);
                  }}
                  disabled={!isChildLinkedToParent}
                  className={`py-1.5 px-2 rounded-lg font-semibold text-[11px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    resetTargetScope === 'admin_student' ? 'bg-white text-indigo-900 shadow-2xs font-bold' : 'text-slate-600'
                  }`}
                >
                  Ask Admin (Child)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetTargetScope('admin_self');
                    setResetFeedback(null);
                  }}
                  className={`py-1.5 px-2 rounded-lg font-semibold text-[11px] cursor-pointer ${
                    resetTargetScope === 'admin_self' ? 'bg-white text-indigo-900 shadow-2xs font-bold' : 'text-slate-600'
                  }`}
                >
                  Ask Admin (Self)
                </button>
              </div>

              {resetFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                    resetFeedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{resetFeedback.text}</span>
                </div>
              )}

              <form onSubmit={handlePasswordResetSubmit} className="space-y-3">
                {resetTargetScope === 'student_direct' ? (
                  <>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
                      Setting a new login password for{' '}
                      <strong className="text-slate-900">
                        {currentChild.first_name} {currentChild.last_name}
                      </strong>{' '}
                      ({currentChild.admission_no}).
                    </div>
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">New Password (min 6 chars) *</label>
                      <div className="relative">
                        <input
                          type={showChildPwd ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={newChildPassword}
                          onChange={(e) => setNewChildPassword(e.target.value)}
                          placeholder="Enter new pupil password"
                          className="w-full px-3 py-2 pr-9 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowChildPwd((v) => !v)}
                          className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                          tabIndex={-1}
                        >
                          {showChildPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">Confirm New Password *</label>
                      <input
                        type={showChildPwd ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmChildPassword}
                        onChange={(e) => setConfirmChildPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
                      {resetTargetScope === 'admin_student' ? (
                        <>
                          Submitting an Administrator password reset request for{' '}
                          <strong className="text-slate-900">
                            {currentChild.first_name} {currentChild.last_name}
                          </strong>
                          .
                        </>
                      ) : (
                        <>
                          Submitting a password reset request to School Administration for your Guardian account (
                          <span className="font-mono font-semibold">{currentUser?.username}</span>).
                        </>
                      )}
                    </div>
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">Reason / Note for Admin (Optional)</label>
                      <textarea
                        rows={3}
                        value={adminResetReason}
                        onChange={(e) => setAdminResetReason(e.target.value)}
                        placeholder="e.g. Pupil forgot password / need temporary reset..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowPasswordResetModal(false)}
                    className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingReset}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#198A00] hover:bg-[#136800] disabled:opacity-50 text-white font-bold rounded-xl cursor-pointer transition-colors"
                  >
                    {resetTargetScope === 'student_direct' ? (
                      <>
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{isSubmittingReset ? 'Updating...' : 'Update Child Password'}</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>{isSubmittingReset ? 'Sending...' : 'Send Request to Admin'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
