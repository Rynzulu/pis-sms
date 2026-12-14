/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPortal } from './components/auth/LoginPortal';
import { Database, LogOut, CreditCard, FileSpreadsheet } from 'lucide-react';
import { dbStore } from './services/dbStore';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { LoveScriptureBanner } from './components/common/LoveScriptureBanner';
import { CampusBackdrop } from './components/common/CampusBackdrop';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { LazyModuleBoundary, ModuleErrorBoundary } from './components/common/ModuleLoadingFallback';

const Navbar = lazyWithRetry(
  () => import('./components/layout/Navbar').then((m) => ({ default: m.Navbar })),
  { moduleName: 'Navigation Bar' }
);
const AdminDashboard = lazyWithRetry(
  () => import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
  { moduleName: 'Admin Dashboard' }
);
const TeacherDashboard = lazyWithRetry(
  () => import('./components/teacher/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard })),
  { moduleName: 'Teacher Dashboard' }
);
const StudentDashboard = lazyWithRetry(
  () => import('./components/student/StudentDashboard').then((m) => ({ default: m.StudentDashboard })),
  { moduleName: 'Student Portal' }
);
const ParentDashboard = lazyWithRetry(
  () => import('./components/parent/ParentDashboard').then((m) => ({ default: m.ParentDashboard })),
  { moduleName: 'Parent Portal' }
);
const GlobalSearchModal = lazyWithRetry(
  () => import('./components/search/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal })),
  { moduleName: 'Global Search' }
);
const SetupGuideModal = lazyWithRetry(
  () => import('./components/setup/SetupGuideModal').then((m) => ({ default: m.SetupGuideModal })),
  { moduleName: 'Database Setup Guide' }
);
const PrintableReportCardModal = lazyWithRetry(
  () => import('./components/modals/PrintableReportCardModal').then((m) => ({ default: m.PrintableReportCardModal })),
  { moduleName: 'Terminal Report Cards' }
);
const PrintableIDCardsModal = lazyWithRetry(
  () => import('./components/modals/PrintableIDCardsModal').then((m) => ({ default: m.PrintableIDCardsModal })),
  { moduleName: 'Student ID Cards' }
);
const ChangePasswordModal = lazyWithRetry(
  () => import('./components/modals/ChangePasswordModal').then((m) => ({ default: m.ChangePasswordModal })),
  { moduleName: 'Change Password' }
);
const FirstLoginPasswordModal = lazyWithRetry(
  () => import('./components/modals/FirstLoginPasswordModal').then((m) => ({ default: m.FirstLoginPasswordModal })),
  { moduleName: 'First Login Security' }
);
const BulkUploadHubModal = lazyWithRetry(
  () => import('./components/modals/BulkUploadHubModal').then((m) => ({ default: m.BulkUploadHubModal })),
  { moduleName: 'Bulk Upload Hub' }
);

const MainLayout: React.FC = () => {
  const { currentRole, currentUser, isLoggedIn, logout, isFirstLoginPromptOpen } = useAuth();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isIDCardsModalOpen, setIsIDCardsModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [bulkUploadTab, setBulkUploadTab] = useState<'marks' | 'multi_subject' | 'pupils' | 'exams'>('marks');
  const [systemInfo, setSystemInfo] = useState(() => dbStore.getSystemInfo());

  useEffect(() => {
    return dbStore.subscribe(() => {
      setSystemInfo(dbStore.getSystemInfo());
    });
  }, []);
  const [adminTab, setAdminTab] = useState<string>('overview');
  const [teacherTab, setTeacherTab] = useState<string>('attendance');
  const [studentTab, setStudentTab] = useState<string>('grades');
  const [parentTab, setParentTab] = useState<string>('overview');
  const [navTick, setNavTick] = useState<number>(0);

  const isLeadershipRole = (role: string) =>
    ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher'].includes(role);
  const isAdminOnly = currentRole === 'superadmin' || currentRole === 'admin';
  const isAdminLevel = isLeadershipRole(currentRole);
  const canManageDb = isAdminOnly;
  const canBulkMarks =
    isAdminLevel ||
    (currentRole === 'teacher' &&
      dbStore.isUserAuthorized(currentUser, 'can_bulk_upload') &&
      dbStore.isUserAuthorized(currentUser, 'can_enter_marks'));
  const canBulkPupils =
    isAdminOnly ||
    dbStore.isUserAuthorized(currentUser, 'can_add_students') ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_pupils');
  const canTeacherViewFees =
    dbStore.isUserAuthorized(currentUser, 'can_view_fees') ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_finance');

  // Handle nav tab selection from 3-lines menu (respecting current role & permissions)
  const handleSelectNavTab = (tabKey: string) => {
    if (tabKey === 'bulk_upload' || tabKey === 'bulk_marks') {
      if (canBulkMarks) {
        setBulkUploadTab('marks');
        setIsBulkUploadOpen(true);
      }
      return;
    }
    if (tabKey === 'bulk_pupils') {
      if (canBulkPupils) {
        setBulkUploadTab('pupils');
        setIsBulkUploadOpen(true);
      }
      return;
    }
    if (tabKey === 'bulk_multi_subject') {
      if (canBulkMarks) {
        setBulkUploadTab('multi_subject');
        setIsBulkUploadOpen(true);
      }
      return;
    }

    const resolvedTab = tabKey === 'whiteboard' ? 'live_lessons' : tabKey;

    setNavTick((prev) => prev + 1);

    const teacherAllowed = [
      'overview', 'classes_attendance', 'exams_hub', 'curriculum_hub', 'timetable_hub', 'campus_live',
      'attendance', 'classes', 'combinations', 'roster', 'timetable', 'calendar', 'materials',
      'online_cbt', 'live_lessons', 'syllabus_focus', 'phonics', 'moe_zambia', 'bible', 'notices',
      'teacher_reports', 'discipline', 'library',
      'communication', 'sms_management', 'email_notifications', 'internal_messaging',
      'parent_communication', 'news_management', 'discussion_groups', 'polls',
      'reminders', 'documents', 'tasks',
      'hr_portal', 'hr_leave', 'hr_payslips', 'hr_attendance', 'hr_profiles', 'hr_subject_association',
      'accounts_hub', 'fees',
    ];
    const studentAllowed = [
      'academics', 'learning_hub', 'schedule', 'campus_fees',
      'profile', 'grades', 'attendance', 'fees', 'timetable', 'calendar', 'materials', 'cbt_exams', 'online_cbt',
      'live_lessons', 'syllabus_focus', 'phonics', 'moe_zambia', 'bible', 'notices',
      'library', 'discipline', 'gallery',
      'communication', 'internal_messaging', 'news_management', 'discussion_groups',
      'polls', 'reminders', 'documents', 'tasks',
    ];
    const parentAllowed = [
      'overview', 'academics', 'schedule',
      'live_lessons', 'grades', 'attendance', 'calendar', 'fees', 'materials',
      'syllabus_focus', 'phonics', 'moe_zambia', 'bible', 'notices', 'alerts', 'child_services', 'timetable', 'discipline',
      'communication', 'internal_messaging', 'parent_communication', 'news_management',
      'discussion_groups', 'polls', 'reminders', 'documents', 'tasks',
    ];

    if (currentRole === 'teacher') {
      if (resolvedTab.startsWith('exams')) {
        setTeacherTab(resolvedTab === 'exams_preview' ? 'exams_preview' : 'exams');
      } else if (resolvedTab === 'fees' || resolvedTab === 'accounts_hub') {
        setTeacherTab(canTeacherViewFees ? 'accounts_hub' : 'no_access');
      } else if (teacherAllowed.includes(resolvedTab)) {
        setTeacherTab(resolvedTab);
      } else {
        setTeacherTab('no_access');
      }
    } else if (currentRole === 'student') {
      if (studentAllowed.includes(resolvedTab)) {
        setStudentTab(resolvedTab === 'online_cbt' ? 'cbt_exams' : resolvedTab);
      }
    } else if (currentRole === 'parent') {
      if (parentAllowed.includes(resolvedTab)) {
        setParentTab(resolvedTab);
      }
    } else if (isAdminLevel) {
      setAdminTab(resolvedTab);
    }
  };

  // Keyboard shortcut Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!isLoggedIn) {
    return (
      <>
        <LoginPortal onOpenSetupGuide={() => setIsSetupOpen(true)} />
        {isSetupOpen && (
          <Suspense fallback={null}>
            <SetupGuideModal onClose={() => setIsSetupOpen(false)} />
          </Suspense>
        )}
      </>
    );
  }

  return (
    <div className="relative min-h-screen w-full max-w-full flex flex-col bg-[#0B1938] text-white overflow-x-clip pt-12 pb-0 md:pt-0 md:pb-12 print:pt-0 print:pb-0 print:bg-white print:text-slate-900">
      <CampusBackdrop />

      {/* Top Bar Header with 3-Lines Dropdown */}
      <ModuleErrorBoundary moduleName="Navigation Bar">
        <Suspense fallback={<div className="relative z-10 h-14 bg-white/10 backdrop-blur-md border-b border-white/25" />}>
          <Navbar
            onOpenSearch={() => setIsSearchOpen(true)}
            onOpenSetup={() => setIsSetupOpen(true)}
            onOpenReportModal={() => setIsReportModalOpen(true)}
            onOpenIDCardsModal={() => setIsIDCardsModalOpen(true)}
            onOpenBulkUpload={(tab = 'marks') => {
              setBulkUploadTab(tab);
              setIsBulkUploadOpen(true);
            }}
            onSelectNavTab={handleSelectNavTab}
            onOpenChangePassword={() => setIsPasswordModalOpen(true)}
          />
        </Suspense>
      </ModuleErrorBoundary>

      {/* Main Content Viewport */}
      <main className="relative z-10 flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-6 min-w-0 ryn-glass-workspace">
        {/* Role Workspace Container */}
        <LazyModuleBoundary name="Dashboard Workspace">
          {(currentRole === 'superadmin' ||
            currentRole === 'admin' ||
            currentRole === 'headteacher' ||
            currentRole === 'deputy_headteacher' ||
            currentRole === 'senior_teacher') && (
            <AdminDashboard initialTab={adminTab} navSeq={navTick} />
          )}
          {currentRole === 'teacher' && <TeacherDashboard initialTab={teacherTab} navSeq={navTick} />}
          {currentRole === 'student' && <StudentDashboard initialTab={studentTab} navSeq={navTick} />}
          {currentRole === 'parent' && <ParentDashboard initialTab={parentTab} navSeq={navTick} />}
          {!['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher', 'student', 'parent'].includes(
            currentRole
          ) && <AdminDashboard initialTab="overview" navSeq={navTick} />}
        </LazyModuleBoundary>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/25 bg-white/10 backdrop-blur-md py-4 sm:py-5 text-xs text-white/90 shadow-lg print:hidden">
        <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-center sm:text-left">
            <span className="font-semibold text-white">{systemInfo.school_name || 'RYN Academy SMS'}</span>
            <span aria-hidden="true" className="text-white/50">·</span>
            <span className="tabular-nums text-white/85">{systemInfo.academic_year || '2026'} Academic Session</span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 flex-wrap justify-center sm:justify-end">
            {canBulkMarks && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setBulkUploadTab('marks');
                    setIsBulkUploadOpen(true);
                  }}
                  className="text-white/95 hover:text-emerald-300 font-medium cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  title="Bulk upload results and marks"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Bulk Upload Hub</span>
                </button>
                <span aria-hidden="true" className="text-white/40">·</span>
              </>
            )}
            {(isAdminLevel || dbStore.isUserAuthorized(currentUser, 'can_print_reports')) && (
              <button
                type="button"
                onClick={() => setIsReportModalOpen(true)}
                className="text-white/95 hover:text-emerald-300 font-medium cursor-pointer whitespace-nowrap transition-colors"
              >
                Terminal Report Card
              </button>
            )}
            {isAdminOnly && (
              <>
                <span aria-hidden="true" className="text-white/40">·</span>
                <button
                  type="button"
                  onClick={() => setIsIDCardsModalOpen(true)}
                  className="text-white/95 hover:text-amber-300 font-medium cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <CreditCard className="w-3.5 h-3.5 text-amber-300" />
                  <span>Student ID Badges</span>
                </button>
              </>
            )}
            {canManageDb && (
              <>
                <span aria-hidden="true" className="text-white/40">·</span>
                <button
                  type="button"
                  onClick={() => setIsSetupOpen(true)}
                  className="flex items-center gap-1.5 text-white/95 hover:text-emerald-300 font-medium cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Database className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Database Guide</span>
                </button>
              </>
            )}
            <span aria-hidden="true" className="text-white/40">·</span>
            <button
              type="button"
              onClick={() => logout()}
              className="flex items-center gap-1.5 text-rose-200 hover:text-white font-semibold cursor-pointer whitespace-nowrap transition-colors"
              title="Sign Out of Session"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Global Modals */}
      {isSearchOpen && (
        <LazyModuleBoundary name="Global Search" modal>
          <GlobalSearchModal
            onClose={() => setIsSearchOpen(false)}
            onSelectStudent={() => {
              if (isAdminOnly) handleSelectNavTab('students');
              else if (isAdminLevel) handleSelectNavTab('exams');
              else if (currentRole === 'teacher') handleSelectNavTab('roster');
              else if (currentRole === 'student') handleSelectNavTab('profile');
              else if (currentRole === 'parent') handleSelectNavTab('overview');
            }}
            onSelectTeacher={() => {
              if (isAdminOnly) handleSelectNavTab('teachers');
              else if (isAdminLevel) handleSelectNavTab('overview');
              else if (currentRole === 'teacher') handleSelectNavTab('overview');
            }}
            onSelectMaterial={() => {
              handleSelectNavTab('materials');
            }}
          />
        </LazyModuleBoundary>
      )}

      {isSetupOpen && canManageDb && (
        <LazyModuleBoundary name="Database Setup Guide" modal>
          <SetupGuideModal onClose={() => setIsSetupOpen(false)} />
        </LazyModuleBoundary>
      )}

      {isReportModalOpen && (
        <LazyModuleBoundary name="Terminal Report Cards" modal>
          <PrintableReportCardModal onClose={() => setIsReportModalOpen(false)} />
        </LazyModuleBoundary>
      )}

      {isIDCardsModalOpen && isAdminOnly && (
        <LazyModuleBoundary name="Student ID Badges" modal>
          <PrintableIDCardsModal onClose={() => setIsIDCardsModalOpen(false)} />
        </LazyModuleBoundary>
      )}

      {isPasswordModalOpen && (
        <LazyModuleBoundary name="Change Password" modal>
          <ChangePasswordModal onClose={() => setIsPasswordModalOpen(false)} />
        </LazyModuleBoundary>
      )}

      {isFirstLoginPromptOpen && (
        <LazyModuleBoundary name="Password Security" modal>
          <FirstLoginPasswordModal />
        </LazyModuleBoundary>
      )}

      {isBulkUploadOpen && (canBulkMarks || canBulkPupils) && (
        <LazyModuleBoundary name="Bulk Upload Hub" modal>
          <BulkUploadHubModal
            initialTab={bulkUploadTab}
            onClose={() => setIsBulkUploadOpen(false)}
          />
        </LazyModuleBoundary>
      )}
      <LoveScriptureBanner />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MainLayout />
      <OfflineIndicator />
    </AuthProvider>
  );
}
