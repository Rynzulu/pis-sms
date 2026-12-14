import React, { useState, useEffect } from 'react';
import {
  Menu,
  X,
  Search,
  Database,
  Shield,
  GraduationCap,
  User,
  Users,
  ChevronDown,
  LogOut,
  Award,
  CalendarCheck,
  Printer,
  Banknote,
  School,
  FileText,
  Building2,
  KeyRound,
  Crown,
  BookOpen,
  Lock,
  CreditCard,
  FileSpreadsheet,
  Upload,
  Laptop,
  Target,
  Library,
  Bell,
  Video,
  Calendar,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { OPERATIONAL_ROLE_PRESETS, DEFAULT_CREST_URL } from '../../data/initialData';
import { dbStore } from '../../services/dbStore';
import { apiClient, MysqlStatus } from '../../services/apiClient';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { useRealtimeNotifications } from '../../hooks/useRealtimeNotifications';

interface NavbarProps {
  onOpenSearch: () => void;
  onOpenSetup: () => void;
  onOpenReportModal: () => void;
  onOpenIDCardsModal?: () => void;
  onOpenBulkUpload?: (tab?: 'marks' | 'multi_subject' | 'pupils' | 'exams') => void;
  onSelectNavTab?: (tab: string) => void;
  onOpenChangePassword?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenSearch,
  onOpenSetup,
  onOpenReportModal,
  onOpenIDCardsModal,
  onOpenBulkUpload,
  onSelectNavTab,
  onOpenChangePassword,
}) => {
  const { currentRole, switchRoleQuick, switchActiveTenant, currentUser, studentProfile, avatarUrl, logout, canSwitchRole, isLoggedIn } = useAuth();
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [campusDropdownOpen, setCampusDropdownOpen] = useState(false);
  const [isSwitchingCampus, setIsSwitchingCampus] = useState(false);
  const [menuSectionOpen, setMenuSectionOpen] = useState(false);
  const [systemInfo, setSystemInfo] = useState(() => dbStore.getSystemInfo());
  const [campuses, setCampuses] = useState(() => dbStore.getCampuses());
  const [activeCampusId, setActiveCampusId] = useState(() => dbStore.getActiveCampusId());
  const [mysqlStatus, setMysqlStatus] = useState<MysqlStatus | null>(() => apiClient.getLastMysqlStatus());

  useRealtimeNotifications({ enabled: isLoggedIn });

  useEffect(() => {
    const syncInfo = () => {
      setSystemInfo(dbStore.getSystemInfo());
      setCampuses(dbStore.getCampuses());
      setActiveCampusId(dbStore.getActiveCampusId());
    };
    return dbStore.subscribe(syncInfo);
  }, []);

  useEffect(() => {
    return apiClient.subscribeMysqlStatus((status) => {
      setMysqlStatus(status);
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuSectionOpen(false);
        setRoleDropdownOpen(false);
        setCampusDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeCampus = campuses.find((c) => c.campus_id === activeCampusId);

  const userPrivs = currentUser?.privileges || (currentUser ? dbStore.getUserPrivileges(currentUser.id) : undefined);
  const isSuperadmin = currentRole === 'superadmin' || currentUser?.role === 'superadmin' || !!userPrivs?.can_manage_all_schools;
  const isAdmin = currentRole === 'admin';
  const isAdminOnly = isSuperadmin || isAdmin;
  const isHead = currentRole === 'headteacher';
  const isDeputy = currentRole === 'deputy_headteacher';
  const isSeniorTeacher = currentRole === 'senior_teacher';
  const isTeacher = currentRole === 'teacher';
  const isStudent = currentRole === 'student';
  const isParent = currentRole === 'parent';
  const isAdminLevel = isSuperadmin || isAdmin || isHead || isDeputy || isSeniorTeacher;
  const isStaff = isAdminLevel || isTeacher;

  const canManageDb = isAdminOnly;
  const canManageCampuses = isAdminOnly;
  const canManageSettings = isAdminOnly;
  const canManageFinance = isAdminOnly || dbStore.isUserAuthorized(currentUser, 'can_manage_finance');
  const canViewFees = isAdminOnly || canManageFinance || dbStore.isUserAuthorized(currentUser, 'can_view_fees');
  const canViewPayslips = isAdminOnly || canManageFinance || dbStore.isUserAuthorized(currentUser, 'can_view_payslips');
  const canManageUsers = isAdminOnly;
  const canManageTeachers = isAdminOnly;
  const canManageStructure = isAdminOnly;
  const canGraduateLearners = isAdminOnly;
  const canManageTransport = isAdminOnly || dbStore.isUserAuthorized(currentUser, 'can_manage_transport');
  const canManageMeals = isAdminOnly || dbStore.isUserAuthorized(currentUser, 'can_manage_meal_cards');
  const canManageHostel = isAdminOnly || dbStore.isUserAuthorized(currentUser, 'can_manage_hostel');
  const canManageSections = isAdminOnly;
  const canManageTimetable = isSuperadmin || isAdmin || isHead || isDeputy || isSeniorTeacher || dbStore.isUserAuthorized(currentUser, 'can_manage_timetable');
  const canManageClasses = isAdminOnly || dbStore.isUserAuthorized(currentUser, 'can_manage_classes');
  const canManageAttendance = isSuperadmin || isAdmin || isHead || isDeputy || isSeniorTeacher || dbStore.isUserAuthorized(currentUser, 'can_manage_attendance');
  const canConfigureExams = isSuperadmin || isAdmin || isHead || isDeputy || isSeniorTeacher || dbStore.isUserAuthorized(currentUser, 'can_configure_exams');
  const canEnterMarks = isSuperadmin || isAdmin || isHead || isDeputy || isSeniorTeacher || dbStore.isUserAuthorized(currentUser, 'can_enter_marks');
  const canBulkUploadMarks =
    isAdminOnly ||
    isHead ||
    isDeputy ||
    isSeniorTeacher ||
    (dbStore.isUserAuthorized(currentUser, 'can_bulk_upload') && dbStore.isUserAuthorized(currentUser, 'can_enter_marks'));
  const canBulkImportPupils =
    isAdminOnly ||
    dbStore.isUserAuthorized(currentUser, 'can_add_students') ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_pupils');
  const canPrintReports =
    isAdminLevel || dbStore.isUserAuthorized(currentUser, 'can_print_reports');

  const roles: { role: UserRole; label: string; icon: React.ReactNode; userLabel: string }[] = [
    { role: 'superadmin', label: 'Superadmin', icon: <Crown className="w-3.5 h-3.5 text-amber-500" />, userLabel: 'Master School Authority' },
    { role: 'admin', label: 'Administrator', icon: <Shield className="w-3.5 h-3.5 text-rose-500" />, userLabel: 'Campus Administrator' },
    { role: 'headteacher', label: 'Headteacher', icon: <School className="w-3.5 h-3.5 text-purple-500" />, userLabel: 'Principal / Headteacher' },
    { role: 'deputy_headteacher', label: 'Deputy Headteacher', icon: <BookOpen className="w-3.5 h-3.5 text-cyan-600" />, userLabel: 'Academic & Admin Deputy' },
    { role: 'senior_teacher', label: 'Senior Teacher / HOD', icon: <Award className="w-3.5 h-3.5 text-blue-500" />, userLabel: 'Head of Department' },
    { role: 'teacher', label: 'Teacher', icon: <GraduationCap className="w-3.5 h-3.5 text-emerald-500" />, userLabel: 'Faculty & Subject Teacher' },
    { role: 'student', label: 'Student', icon: <User className="w-3.5 h-3.5 text-blue-500" />, userLabel: 'Student Portal' },
    { role: 'parent', label: 'Parent', icon: <Users className="w-3.5 h-3.5 text-amber-500" />, userLabel: 'Parent & Guardian' },
  ];

  const visibleRoles = isSuperadmin ? roles : roles.filter((r) => r.role !== 'superadmin');
  const currentRoleObj = roles.find((r) => r.role === currentRole) || visibleRoles[0] || roles[0];

  const handleNavClick = (tabKey: string) => {
    if (onSelectNavTab) {
      onSelectNavTab(tabKey);
    }
    setMenuSectionOpen(false);
  };

  return (
    <header className="relative z-40 bg-white/10 backdrop-blur-md text-white border-b border-white/25 w-full max-w-full shadow-lg print:hidden">
      <div className="h-[3px] w-full zambia-flag-bar" aria-hidden="true" />
      <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
        {/* Left Zone: Navigation Menu Trigger + Institutional Wordmark */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1 sm:flex-initial">
          <button
            type="button"
            onClick={() => setMenuSectionOpen(!menuSectionOpen)}
            className="flex items-center justify-center p-2 rounded-lg text-white bg-white/15 hover:bg-white/25 transition-colors cursor-pointer border border-white/30 shrink-0"
            title="Toggle Navigation Menu"
            aria-label="Toggle Navigation Menu"
            aria-expanded={menuSectionOpen}
          >
            {menuSectionOpen ? (
              <X className="w-4 h-4 text-white" />
            ) : (
              <Menu className="w-4 h-4 text-white" />
            )}
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            {!systemInfo.logo_removed && (
              <div className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-white border border-[#EF7D00]/50 rounded-lg overflow-hidden shrink-0">
                <img
                  src={systemInfo.logo_url || DEFAULT_CREST_URL}
                  alt="School Crest"
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallbackApplied) {
                      img.dataset.fallbackApplied = '1';
                      img.src = DEFAULT_CREST_URL;
                    }
                  }}
                />
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] truncate max-w-[160px] sm:max-w-[240px] leading-tight whitespace-nowrap">
                {systemInfo.school_name || 'School Management System'}
              </span>
              <span className="text-[11px] text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] font-medium truncate max-w-[160px] sm:max-w-[240px] hidden sm:block">
                {systemInfo.motto || 'Academic Management Portal'}
              </span>
            </div>
          </div>
        </div>

        {/* Center Zone: Global Search */}
        <div className="hidden xl:flex items-center flex-1 max-w-sm min-w-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-white/95 bg-white/15 hover:bg-white/25 border border-white/30 rounded-lg transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-white/85 shrink-0" />
              <span className="truncate">Search students, exams, faculty...</span>
            </div>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white/15 border border-white/30 rounded text-white shrink-0">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Right Zone: Streamlined Actions & Account */}
        <div className="flex items-center gap-2 shrink-0">

          <button
            type="button"
            onClick={onOpenSearch}
            className="flex xl:hidden items-center justify-center p-2 text-white bg-white/15 hover:bg-white/25 border border-white/30 rounded-lg transition-colors cursor-pointer"
            title="Search (Ctrl+K)"
            aria-label="Search"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* School Workspace Scope Switcher (Superadmin) or Pinned Tenant Indicator (School Admin) */}
          {canManageCampuses && isSuperadmin && (
            <div className="relative hidden md:block">
              <button
                type="button"
                disabled={isSwitchingCampus}
                onClick={() => setCampusDropdownOpen(!campusDropdownOpen)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/15 hover:bg-white/25 border border-white/30 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Switch Active School Tenant Scope"
              >
                <Building2 className="w-3.5 h-3.5 text-white/90 shrink-0" />
                <span className="truncate max-w-[140px] font-semibold text-white">
                  {isSwitchingCampus ? 'Switching...' : activeCampus ? activeCampus.name : 'All Schools'}
                </span>
                <ChevronDown className="w-3 h-3 text-white/85 shrink-0" />
              </button>

              {campusDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setCampusDropdownOpen(false)}
                  />
                  <div className="ryn-solid-surface absolute right-0 mt-2 w-72 bg-white/95 backdrop-blur-md rounded-xl shadow-lg border border-slate-200 py-2 z-40 text-xs text-slate-800">
                    <div className="px-3 py-2 border-b border-slate-100">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                        Active School Workspace
                      </span>
                      <span className="text-slate-600 text-[11px]">
                        Isolate records, exams, finance &amp; settings by school:
                      </span>
                    </div>

                    <div className="py-1 max-h-72 overflow-y-auto">
                      <button
                        type="button"
                        onClick={async () => {
                          setIsSwitchingCampus(true);
                          setCampusDropdownOpen(false);
                          try {
                            await switchActiveTenant('all');
                            setActiveCampusId('all');
                          } finally {
                            setIsSwitchingCampus(false);
                          }
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer ${
                          activeCampusId === 'all' ? 'bg-emerald-50 text-[#136800] font-semibold' : 'text-slate-700'
                        }`}
                      >
                        <div>
                          <div className="font-semibold flex items-center gap-1.5">
                            <span>Enterprise Overview (All Schools)</span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-normal">Consolidated multi-school view</div>
                        </div>
                        {activeCampusId === 'all' && (
                          <span className="text-[10px] font-semibold text-[#198A00]">Active</span>
                        )}
                      </button>

                      {campuses.map((c) => (
                        <button
                          key={c.campus_id}
                          type="button"
                          onClick={async () => {
                            setIsSwitchingCampus(true);
                            setCampusDropdownOpen(false);
                            try {
                              await switchActiveTenant(c.campus_id);
                              setActiveCampusId(c.campus_id);
                            } finally {
                              setIsSwitchingCampus(false);
                            }
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer ${
                            activeCampusId === c.campus_id ? 'bg-emerald-50 text-[#136800] font-semibold' : 'text-slate-700'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="font-semibold text-slate-900 flex items-center gap-1.5 truncate">
                              <span className="truncate">{c.name}</span>
                              <span className="px-1 py-0.5 bg-slate-100 text-slate-600 rounded text-[9px] font-mono shrink-0">
                                {c.code}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 font-normal truncate">
                              {c.campus_type} · {c.curriculum_system.replace(/_/g, ' ')}
                            </div>
                          </div>
                          {activeCampusId === c.campus_id && (
                            <span className="text-[10px] font-semibold text-[#198A00] shrink-0">Active</span>
                          )}
                        </button>
                      ))}
                    </div>

                    <div className="border-t border-slate-100 pt-1 mt-1 px-3 py-1.5 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => {
                          setCampusDropdownOpen(false);
                          handleNavClick('campuses');
                        }}
                        className="text-xs font-semibold text-[#198A00] hover:text-[#136800] flex items-center gap-1 cursor-pointer"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>Manage School Tenants &rarr;</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {canManageCampuses && !isSuperadmin && (
            <div
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/15 border border-white/30 text-white rounded-lg whitespace-nowrap shrink-0"
              title="Pinned to your assigned school tenant"
            >
              <Lock className="w-3.5 h-3.5 text-[#4ade80] shrink-0" />
              <span className="truncate max-w-[140px] font-semibold text-white">
                {activeCampus?.name || campuses[0]?.name || systemInfo.school_name || 'Assigned School'}
              </span>
            </div>
          )}

          {/* Primary Quick Action: Report Card */}
          {canPrintReports && (
            <button
              type="button"
              onClick={onOpenReportModal}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#198A00] hover:bg-[#136800] border border-emerald-400/30 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Report Card</span>
            </button>
          )}

          {/* Account & Role Switcher Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setRoleDropdownOpen(!roleDropdownOpen)}
              className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/30 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Avatar"
                  className="w-6 h-6 rounded-full object-cover border border-white/40"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-[10px]">
                  {currentUser?.username?.charAt(0).toUpperCase() || 'A'}
                </div>
              )}
              <div className="hidden sm:flex flex-col text-left leading-tight">
                <span className="font-semibold text-white capitalize text-[11px] flex items-center gap-1">
                  <span>{currentRoleObj.label}</span>
                  {currentUser?.privileges?.role_preset && OPERATIONAL_ROLE_PRESETS[currentUser.privileges.role_preset] && (
                    <span className="px-1.5 py-0.2 rounded bg-white/20 text-white border border-white/30 text-[9px] font-bold">
                      {OPERATIONAL_ROLE_PRESETS[currentUser.privileges.role_preset].label}
                    </span>
                  )}
                </span>
                <span className="text-[10px] text-white/85 truncate max-w-[110px]">{currentUser?.username}</span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-white/85 ml-0.5" />
            </button>

            {roleDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setRoleDropdownOpen(false)}
                />
                <div className="ryn-solid-surface absolute right-0 mt-2 w-72 bg-white/95 backdrop-blur-md rounded-xl shadow-lg border border-slate-200 py-2 z-40 text-xs text-slate-800 max-h-[85vh] overflow-y-auto">
                  {canSwitchRole ? (
                    <>
                      <div className="px-3 py-2 border-b border-slate-100">
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                          Switch Role (RBAC View)
                        </span>
                        <span className="text-slate-600 text-[11px]">
                          Preview workspace permissions by role:
                        </span>
                      </div>

                      <div className="py-1">
                        {visibleRoles.map((r) => (
                          <button
                            key={r.role}
                            type="button"
                            onClick={() => {
                              switchRoleQuick(r.role);
                              setRoleDropdownOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer ${
                              currentRole === r.role ? 'bg-blue-50/80 text-[#0F234E] font-semibold' : 'text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="p-1 rounded-md bg-white border border-slate-200">
                                {r.icon}
                              </div>
                              <div>
                                <div className="font-medium">{r.label}</div>
                                <div className="text-[10px] text-slate-400">{r.userLabel}</div>
                              </div>
                            </div>
                            {currentRole === r.role && (
                              <span className="text-[10px] font-semibold text-[#1D4ED8]">Active</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="px-3.5 py-3 border-b border-slate-100 bg-slate-50/60">
                      <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        Signed In User
                      </div>
                      <div className="font-bold text-slate-900 text-xs mt-0.5 truncate">
                        {currentUser?.username || 'User Profile'}
                      </div>
                      <div className="text-[11px] text-slate-500 capitalize mt-0.5">
                        {currentRoleObj.label} · {currentUser?.email}
                      </div>
                    </div>
                  )}

                  {/* Quick Utilities inside Account Menu */}
                  <div className="border-t border-slate-100 pt-1.5 mt-1 px-1.5 space-y-1 text-slate-800">
                    {onOpenBulkUpload && (isAdminLevel || canBulkUploadMarks) && (
                      <button
                        type="button"
                        onClick={() => {
                          setRoleDropdownOpen(false);
                          onOpenBulkUpload('marks');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50 hover:text-[#1D4ED8] rounded-lg text-left cursor-pointer transition-colors font-medium"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        <span>Bulk Upload Hub</span>
                      </button>
                    )}
                    {onOpenIDCardsModal && isAdminOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setRoleDropdownOpen(false);
                          onOpenIDCardsModal();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50 hover:text-[#1D4ED8] rounded-lg text-left cursor-pointer transition-colors font-medium"
                      >
                        <CreditCard className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        <span>Print Student ID Cards</span>
                      </button>
                    )}
                    {(!isStudent || dbStore.isUserAuthorized(currentUser, 'can_view_moe_books')) && (
                      <button
                        type="button"
                        onClick={() => {
                          setRoleDropdownOpen(false);
                          handleNavClick('moe_zambia');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50 hover:text-emerald-700 rounded-lg text-left cursor-pointer transition-colors font-medium"
                      >
                        <Library className="w-3.5 h-3.5 text-emerald-700" />
                        <span>MoE Zambia Curricula &amp; Books</span>
                      </button>
                    )}
                    {canManageDb && (
                      <button
                        type="button"
                        onClick={() => {
                          setRoleDropdownOpen(false);
                          onOpenSetup();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-slate-700 hover:bg-slate-50 hover:text-[#1D4ED8] rounded-lg text-left cursor-pointer transition-colors font-medium"
                      >
                        <span className="flex items-center gap-2">
                          <Database className="w-3.5 h-3.5 text-[#1D4ED8]" />
                          <span>Database Setup &amp; Guide</span>
                        </span>
                        <span className={`text-[10px] font-semibold ${mysqlStatus?.connected ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {mysqlStatus?.connected ? 'Connected' : 'Setup'}
                        </span>
                      </button>
                    )}
                    {onOpenChangePassword && (
                      <button
                        type="button"
                        onClick={() => {
                          setRoleDropdownOpen(false);
                          onOpenChangePassword();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50 hover:text-[#1D4ED8] rounded-lg text-left cursor-pointer transition-colors font-medium"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        <span>Change Password</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setRoleDropdownOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-rose-700 hover:bg-rose-50 rounded-lg text-left cursor-pointer transition-colors font-semibold"
                    >
                      <LogOut className="w-3.5 h-3.5 text-rose-600" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Small Download App symbol right before Sign Out */}
          <PWAInstallButton
            iconOnly
            className="!bg-white/15 hover:!bg-white/25 !text-white !border-white/30"
          />

          {/* Clean Outline Sign Out Button */}
          <button
            type="button"
            onClick={() => logout()}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white bg-white/15 hover:bg-rose-600 border border-white/30 hover:border-rose-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Sign Out of Current Session"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>

      {/* Expandable Modules Navigation Drawer */}
      {menuSectionOpen && (
        <>
          <div
            className="fixed inset-0 z-30 bg-slate-900/30"
            onClick={() => setMenuSectionOpen(false)}
          />
          <div className="ryn-solid-surface relative z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md text-slate-900 shadow-xl transition-all max-h-[calc(100vh-7rem)] md:max-h-[calc(100vh-7rem)] overflow-y-auto">
            <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-5">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0B1938]">
                    School Modules &amp; Quick Navigation
                  </h3>
                  <p className="text-xs text-slate-500">
                    Access academics, examinations, records, and printable reports
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMenuSectionOpen(false)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900 px-2.5 py-1 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    Close &times;
                  </button>
                </div>
              </div>

              {/* Mobile School Switcher / Pinned Tenant Indicator (< md screens) */}
              {canManageCampuses && (
                <div className="md:hidden mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {isSuperadmin ? (
                      <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <span className="font-semibold text-slate-700 shrink-0">School:</span>
                  </div>
                  {isSuperadmin ? (
                    <select
                      value={activeCampusId}
                      disabled={isSwitchingCampus}
                      onChange={async (e) => {
                        const targetId = e.target.value;
                        setIsSwitchingCampus(true);
                        try {
                          await switchActiveTenant(targetId);
                          setActiveCampusId(targetId);
                        } finally {
                          setIsSwitchingCampus(false);
                        }
                      }}
                      className="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800"
                    >
                      <option value="all">All Schools (Enterprise)</option>
                      {campuses.map((c) => (
                        <option key={c.campus_id} value={c.campus_id}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="font-bold text-slate-900 truncate">
                      {activeCampus?.name || campuses[0]?.name || systemInfo.school_name}
                    </span>
                  )}
                </div>
              )}

            {/* ROLE-AWARE NAVIGATION SECTIONS */}
            {isStudent && (() => {
              const sCanSyllabus = dbStore.isUserAuthorized(currentUser, 'can_view_syllabus');
              const sCanPhonics =
                dbStore.isUserAuthorized(currentUser, 'can_view_phonics') ||
                (studentProfile ? Boolean(dbStore.getStudentJollyPhonicsPlan(studentProfile.student_id)?.unlocked) : false);
              const sCanMoe = dbStore.isUserAuthorized(currentUser, 'can_view_moe_books');
              const sCanBible = dbStore.isUserAuthorized(currentUser, 'can_access_bible');
              const sCanExams = dbStore.isUserAuthorized(currentUser, 'can_take_online_exams');
              const sCanLive = dbStore.isUserAuthorized(currentUser, 'can_join_live_lessons');
              const sCanReports = dbStore.isUserAuthorized(currentUser, 'can_print_reports');
              const sCanGrades = dbStore.isUserAuthorized(currentUser, 'can_view_grades');
              const sCanMaterials = dbStore.isUserAuthorized(currentUser, 'can_view_materials');
              const sCanTimetable = dbStore.isUserAuthorized(currentUser, 'can_view_timetable');
              const sCanAttendance = dbStore.isUserAuthorized(currentUser, 'can_view_attendance');
              const sCanProfile = dbStore.isUserAuthorized(currentUser, 'can_view_profile');
              const sCanFees = dbStore.isUserAuthorized(currentUser, 'can_view_fees');
              const sCanLibrary = dbStore.isUserAuthorized(currentUser, 'can_access_library');
              const sCanDiscipline = dbStore.isUserAuthorized(currentUser, 'can_access_discipline');
              const sCanCalendar = dbStore.isUserAuthorized(currentUser, 'can_view_calendar');
              const sCanNotices = dbStore.isUserAuthorized(currentUser, 'can_view_notices');
              const sCanComm = dbStore.isUserAuthorized(currentUser, 'can_access_communication');
              const hasLearningLinks =
                sCanSyllabus || sCanPhonics || sCanMoe || sCanBible || sCanExams || sCanLive || sCanReports || sCanGrades || sCanMaterials;
              const hasScheduleLinks =
                sCanTimetable || sCanAttendance || sCanProfile || sCanFees || sCanLibrary || sCanDiscipline || sCanCalendar || sCanNotices || sCanComm;

              return (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                {/* Student: Academics & Evaluation */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-indigo-900 text-[11px] uppercase tracking-wider">
                    <Award className="w-4 h-4 text-indigo-600" />
                    <span>My Academics &amp; Reports</span>
                  </div>
                  {!hasLearningLinks ? (
                    <div className="p-3 rounded-lg bg-white border border-slate-200 text-slate-500 text-[11px]">
                      No academic modules permitted yet. Ask Administration or your Teacher to grant access.
                    </div>
                  ) : (
                  <div className="space-y-1">
                    {sCanSyllabus && (
                      <button
                        onClick={() => handleNavClick('syllabus_focus')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-950 font-bold transition-colors cursor-pointer border border-purple-200"
                      >
                        <span className="flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5 text-purple-600" />
                          <span>Syllabus Focus Topics &amp; Notes</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-purple-200 text-purple-900 rounded text-[9px] font-mono">STUDY &amp; TEST</span>
                      </button>
                    )}
                    {sCanPhonics && (
                      <button
                        onClick={() => handleNavClick('phonics')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-950 font-bold transition-colors cursor-pointer border border-teal-200"
                      >
                        <span className="flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-teal-700" />
                          <span>Jolly Phonics &amp; Games</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-teal-200 text-teal-900 rounded text-[9px] font-mono">PHONICS</span>
                      </button>
                    )}
                    {sCanMoe && (
                      <button
                        onClick={() => handleNavClick('moe_zambia')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer border border-emerald-200"
                      >
                        <span className="flex items-center gap-1.5">
                          <Library className="w-3.5 h-3.5 text-emerald-700" />
                          <span>MoE Zambia Curricula &amp; Books</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono font-bold">CDC/ZEPH</span>
                      </button>
                    )}
                    {sCanBible && (
                      <button
                        onClick={() => handleNavClick('bible')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold transition-colors cursor-pointer border border-amber-200"
                      >
                        <span className="flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                          <span>Holy Bible (NKJV / ICB / NIrV)</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-amber-200 text-amber-900 rounded text-[9px] font-mono font-bold">BIBLE</span>
                      </button>
                    )}
                    {sCanExams && (
                      <button
                        onClick={() => handleNavClick('online_cbt')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer border border-emerald-200"
                      >
                        <span className="flex items-center gap-1.5">
                          <Laptop className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Take Online CBT Exam</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono">LIVE CBT</span>
                      </button>
                    )}
                    {sCanLive && (
                      <button
                        onClick={() => handleNavClick('live_lessons')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer border border-indigo-200"
                      >
                        <span className="flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Live Video Lessons &amp; Whiteboard</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded text-[9px] font-mono">VIDEO</span>
                      </button>
                    )}
                    {sCanReports && (
                      <button
                        onClick={() => {
                          onOpenReportModal();
                          setMenuSectionOpen(false);
                        }}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-bold transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Printer className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Official Terminal Report Card</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded text-[9px] font-mono">PDF</span>
                      </button>
                    )}
                    {sCanGrades && (
                      <button
                        onClick={() => handleNavClick('grades')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        Subject Scores &amp; Evaluation Grades
                      </button>
                    )}
                    {sCanMaterials && (
                      <button
                        onClick={() => handleNavClick('materials')}
                        className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        <span>Homework, Notes &amp; Learning PDFs</span>
                        <FileText className="w-3.5 h-3.5 text-indigo-600" />
                      </button>
                    )}
                  </div>
                  )}
                </div>

                {/* Student: Schedule & Routine */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                    <CalendarCheck className="w-4 h-4 text-emerald-600" />
                    <span>Schedule &amp; Services</span>
                  </div>
                  {!hasScheduleLinks ? (
                    <div className="p-3 rounded-lg bg-white border border-slate-200 text-slate-500 text-[11px]">
                      No schedule or campus service links permitted yet.
                    </div>
                  ) : (
                  <div className="space-y-1">
                    {sCanTimetable && (
                      <button
                        onClick={() => handleNavClick('timetable')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                      >
                        Weekly Class Timetable
                      </button>
                    )}
                    {sCanAttendance && (
                      <button
                        onClick={() => handleNavClick('attendance')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                      >
                        My Daily Attendance Record
                      </button>
                    )}
                    {sCanProfile && (
                      <button
                        onClick={() => handleNavClick('profile')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        My Profile, Guardian &amp; Subjects
                      </button>
                    )}
                    {sCanFees && (
                      <button
                        onClick={() => handleNavClick('fees')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-amber-700 transition-colors cursor-pointer font-medium"
                      >
                        My Fee Balances &amp; Refunds
                      </button>
                    )}
                    {sCanLibrary && (
                      <button
                        onClick={() => handleNavClick('library')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        Library Catalog &amp; Borrowed Books
                      </button>
                    )}
                    {sCanDiscipline && (
                      <button
                        onClick={() => handleNavClick('discipline')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-amber-700 transition-colors cursor-pointer font-medium"
                      >
                        My Conduct &amp; Discipline Records
                      </button>
                    )}
                    {sCanComm && (
                      <button
                        onClick={() => handleNavClick('gallery')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        Campus Photo Gallery
                      </button>
                    )}
                    {sCanCalendar && (
                      <button
                        onClick={() => handleNavClick('calendar')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-950 font-bold transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-blue-600" />
                          <span>School Academic Calendar</span>
                        </span>
                      </button>
                    )}
                    {sCanNotices && (
                      <button
                        onClick={() => handleNavClick('notices')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Notice Board &amp; Announcements</span>
                        </span>
                      </button>
                    )}
                    {sCanComm && (
                      <button
                        onClick={() => handleNavClick('communication')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-950 font-bold transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 text-sky-600" />
                          <span>Messages, News, Polls &amp; Tasks</span>
                        </span>
                      </button>
                    )}
                  </div>
                  )}
                </div>

                {/* Student: Account & Session */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                    <User className="w-4 h-4 text-blue-600" />
                    <span>Account &amp; Session</span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Logged in as: <strong className="text-slate-900">{currentUser?.username}</strong>
                  </div>
                  <div className="space-y-1 pt-1 border-t border-slate-200">
                    {onOpenChangePassword && (
                      <button
                        onClick={() => {
                          setMenuSectionOpen(false);
                          onOpenChangePassword();
                        }}
                        className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 font-medium transition-colors cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Change Password</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        logout();
                        setMenuSectionOpen(false);
                      }}
                      className="w-full flex items-center justify-center gap-2 p-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors cursor-pointer shadow-xs"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log Out Session</span>
                    </button>
                  </div>
                </div>
              </div>
              );
            })()}

            {isParent && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                {/* Parent: Ward Academics */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-indigo-900 text-[11px] uppercase tracking-wider">
                    <Award className="w-4 h-4 text-indigo-600" />
                    <span>Ward's Academic Progress</span>
                  </div>
                  <div className="space-y-1">
                    {dbStore.isUserAuthorized(currentUser, 'can_print_reports') && (
                      <button
                        onClick={() => {
                          onOpenReportModal();
                          setMenuSectionOpen(false);
                        }}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-bold transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Printer className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Official Terminal Report Card</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded text-[9px] font-mono">PDF</span>
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_view_grades') && (
                      <button
                        onClick={() => handleNavClick('grades')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        Subject Scores &amp; Evaluation Grades
                      </button>
                    )}
                    <button
                      onClick={() => handleNavClick('syllabus_focus')}
                      className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                    >
                      <span className="flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Syllabus Focus Topics &amp; Notes</span>
                      </span>
                    </button>
                    <button
                      onClick={() => handleNavClick('phonics')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-950 font-bold transition-colors cursor-pointer border border-teal-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-teal-700" />
                        <span>Jolly Phonics Reading Plan</span>
                      </span>
                    </button>
                    <button
                      onClick={() => handleNavClick('moe_zambia')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer border border-emerald-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <Library className="w-3.5 h-3.5 text-emerald-700" />
                        <span>MoE Zambia Curricula &amp; Books</span>
                      </span>
                      <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono font-bold">CDC</span>
                    </button>
                    {dbStore.isUserAuthorized(currentUser, 'can_view_materials') && (
                      <button
                        onClick={() => handleNavClick('materials')}
                        className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        <span>Homework &amp; Study Notes</span>
                        <FileText className="w-3.5 h-3.5 text-indigo-600" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Parent: Attendance & Finance */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                    <Banknote className="w-4 h-4 text-amber-600" />
                    <span>Attendance &amp; Tuition Fees</span>
                  </div>
                  <div className="space-y-1">
                    {dbStore.isUserAuthorized(currentUser, 'can_view_attendance') && (
                      <button
                        onClick={() => handleNavClick('attendance')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                      >
                        Ward's Attendance History
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_view_fees') && (
                      <button
                        onClick={() => handleNavClick('fees')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-amber-700 transition-colors cursor-pointer font-medium"
                      >
                        Tuition &amp; Fees Ledger Statements
                      </button>
                    )}
                    <button
                      onClick={() => handleNavClick('overview')}
                      className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                    >
                      Sibling Roster &amp; Overview
                    </button>
                    <button
                      onClick={() => handleNavClick('child_services')}
                      className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                    >
                      Timetable, Discipline &amp; Boarding
                    </button>
                    <button
                      onClick={() => handleNavClick('alerts')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold transition-colors cursor-pointer border border-amber-200"
                    >
                      <span>Notifications, SMS &amp; Email Alerts</span>
                    </button>
                    <button
                      onClick={() => handleNavClick('live_lessons')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer border border-emerald-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Live Parent Meetings</span>
                      </span>
                      <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono">VIDEO</span>
                    </button>
                    <button
                      onClick={() => handleNavClick('calendar')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-950 font-bold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-blue-600" />
                        <span>School Academic Calendar</span>
                      </span>
                    </button>
                    <button
                      onClick={() => handleNavClick('notices')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Notice Board &amp; Direct Notices</span>
                      </span>
                    </button>
                    <button
                      onClick={() => handleNavClick('parent_communication')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-950 font-bold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-sky-600" />
                        <span>Parent-Teacher Comms, Polls &amp; Docs</span>
                      </span>
                    </button>
                  </div>
                </div>

                {/* Parent: Account & Session */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                    <Users className="w-4 h-4 text-amber-600" />
                    <span>Parent Portal &amp; Session</span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Logged in as: <strong className="text-slate-900">{currentUser?.username}</strong>
                  </div>
                  <div className="space-y-1 pt-1 border-t border-slate-200">
                    {onOpenChangePassword && (
                      <button
                        onClick={() => {
                          setMenuSectionOpen(false);
                          onOpenChangePassword();
                        }}
                        className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 font-medium transition-colors cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Change Password</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        logout();
                        setMenuSectionOpen(false);
                      }}
                      className="w-full flex items-center justify-center gap-2 p-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors cursor-pointer shadow-xs"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log Out Session</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {isTeacher && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                {/* Teacher: Evaluation & Marks */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-indigo-900 text-[11px] uppercase tracking-wider">
                    <Award className="w-4 h-4 text-indigo-600" />
                    <span>Evaluation &amp; Marks Entry</span>
                  </div>
                  <div className="space-y-1">
                    {(dbStore.isUserAuthorized(currentUser, 'can_manage_syllabus') || dbStore.isUserAuthorized(currentUser, 'can_view_syllabus')) && (
                      <>
                        <button
                          onClick={() => handleNavClick('syllabus_focus')}
                          className="w-full text-left p-2 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-purple-200"
                        >
                          <span className="flex items-center gap-1.5">
                            <Target className="w-3.5 h-3.5 text-purple-600" />
                            <span>Syllabus Focus Topics &amp; Notes</span>
                          </span>
                          <span className="px-1.5 py-0.5 bg-purple-200 text-purple-900 rounded text-[9px] font-mono font-bold">CURRICULUM</span>
                        </button>
                        <button
                          onClick={() => handleNavClick('phonics')}
                          className="w-full text-left p-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-teal-200"
                        >
                          <span className="flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-teal-700" />
                            <span>Jolly Phonics Reading Plan</span>
                          </span>
                          <span className="px-1.5 py-0.5 bg-teal-200 text-teal-900 rounded text-[9px] font-mono font-bold">UNLOCK</span>
                        </button>
                        <button
                          onClick={() => handleNavClick('moe_zambia')}
                          className="w-full text-left p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-emerald-200"
                        >
                          <span className="flex items-center gap-1.5">
                            <Library className="w-3.5 h-3.5 text-emerald-700" />
                            <span>MoE Zambia Curricula &amp; Books</span>
                          </span>
                          <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono font-bold">CDC/ZEPH</span>
                        </button>
                      </>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_access_bible') && (
                      <button
                        onClick={() => handleNavClick('bible')}
                        className="w-full text-left p-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-amber-200"
                      >
                        <span className="flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                          <span>Holy Bible (NKJV / ICB / NIrV)</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-amber-200 text-amber-900 rounded text-[9px] font-mono font-bold">3 VERSIONS</span>
                      </button>
                    )}
                    {onOpenBulkUpload && dbStore.isUserAuthorized(currentUser, 'can_bulk_upload') && dbStore.isUserAuthorized(currentUser, 'can_enter_marks') && (
                      <button
                        onClick={() => {
                          onOpenBulkUpload('marks');
                          setMenuSectionOpen(false);
                        }}
                        className="w-full text-left p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer flex items-center justify-between"
                      >
                        <span className="flex items-center gap-1.5">
                          <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Fast Bulk Marks &amp; Results Hub</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded text-[9px] font-mono font-bold">SIMPLEST</span>
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_manage_online_exams') && (
                      <button
                        onClick={() => handleNavClick('online_cbt')}
                        className="w-full text-left p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-emerald-200"
                      >
                        <span className="flex items-center gap-1.5">
                          <Laptop className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Online CBT Exams &amp; Marking</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono font-bold">CBT</span>
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_manage_live_lessons') && (
                      <button
                        onClick={() => handleNavClick('live_lessons')}
                        className="w-full text-left p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-indigo-200"
                      >
                        <span className="flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Live Video Lessons &amp; Whiteboard</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded text-[9px] font-mono font-bold">VIDEO</span>
                      </button>
                    )}
                    {(dbStore.isUserAuthorized(currentUser, 'can_enter_marks') || dbStore.isUserAuthorized(currentUser, 'can_view_grades')) && (
                      <>
                        <button
                          onClick={() => handleNavClick('exams_preview')}
                          className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                        >
                          Report Preview &amp; Editor (WYSIWYG)
                        </button>
                        <button
                          onClick={() => handleNavClick('exams')}
                          className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                        >
                          Continuous Assessment &amp; Marks Entry
                        </button>
                      </>
                    )}
                    {(dbStore.isUserAuthorized(currentUser, 'can_manage_materials') || dbStore.isUserAuthorized(currentUser, 'can_view_materials')) && (
                      <button
                        onClick={() => handleNavClick('materials')}
                        className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        <span>Homework, Notes &amp; Teaching PDFs</span>
                        <FileText className="w-3.5 h-3.5 text-indigo-600" />
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_print_reports') && (
                      <button
                        onClick={() => {
                          onOpenReportModal();
                          setMenuSectionOpen(false);
                        }}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50 text-indigo-900 hover:bg-indigo-100 transition-colors cursor-pointer font-bold"
                      >
                        <span>Print Terminal Reports</span>
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Teacher: Classroom & Cohort */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                    <GraduationCap className="w-4 h-4 text-emerald-600" />
                    <span>Classroom &amp; Attendance</span>
                  </div>
                  <div className="space-y-1">
                    <button
                      onClick={() => handleNavClick('overview')}
                      className="w-full text-left p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer"
                    >
                      My Profile, Classes &amp; Today&apos;s Timetable
                    </button>
                    {(dbStore.isUserAuthorized(currentUser, 'can_manage_attendance') || dbStore.isUserAuthorized(currentUser, 'can_view_attendance')) && (
                      <button
                        onClick={() => handleNavClick('attendance')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                      >
                        Daily Attendance Register
                      </button>
                    )}
                    {(dbStore.isUserAuthorized(currentUser, 'can_view_reports') || dbStore.isUserAuthorized(currentUser, 'can_view_grades')) && (
                      <button
                        onClick={() => handleNavClick('teacher_reports')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-700 transition-colors cursor-pointer font-medium"
                      >
                        Class Performance &amp; Reports
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_access_discipline') && (
                      <button
                        onClick={() => handleNavClick('discipline')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-amber-700 transition-colors cursor-pointer font-medium"
                      >
                        Class Discipline &amp; Conduct
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_access_library') && (
                      <button
                        onClick={() => handleNavClick('library')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-700 transition-colors cursor-pointer font-medium"
                      >
                        School Library &amp; My Loans
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_manage_classes') && (
                      <button
                        onClick={() => handleNavClick('classes')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                      >
                        My Assigned Classes &amp; Batches
                      </button>
                    )}
                    {(dbStore.isUserAuthorized(currentUser, 'can_manage_classes') || dbStore.isUserAuthorized(currentUser, 'can_enter_marks') || dbStore.isUserAuthorized(currentUser, 'can_manage_syllabus')) && (
                      <button
                        onClick={() => handleNavClick('combinations')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-purple-700 transition-colors cursor-pointer font-medium"
                      >
                        Subject Combinations &amp; Electives
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_view_roster') && (
                      <button
                        onClick={() => handleNavClick('roster')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                      >
                        Enrolled Student Roster
                      </button>
                    )}
                    {canBulkImportPupils && (
                      <button
                        onClick={() => handleNavClick('bulk_pupils')}
                        className="w-full text-left p-2 rounded-lg bg-emerald-50/60 hover:bg-emerald-100 text-emerald-950 transition-colors cursor-pointer font-bold flex items-center justify-between"
                      >
                        <span>Bulk Import Pupils (CSV/Excel)</span>
                        <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono">PUPILS</span>
                      </button>
                    )}
                    {(dbStore.isUserAuthorized(currentUser, 'can_manage_timetable') || dbStore.isUserAuthorized(currentUser, 'can_view_timetable')) && (
                      <button
                        onClick={() => handleNavClick('timetable')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                      >
                        Weekly Teaching Schedule
                      </button>
                    )}
                    <button
                      onClick={() => handleNavClick('calendar')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-950 font-bold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-blue-600" />
                        <span>School Academic Calendar</span>
                      </span>
                    </button>
                    {(dbStore.isUserAuthorized(currentUser, 'can_view_notices') || dbStore.isUserAuthorized(currentUser, 'can_access_communication')) && (
                      <button
                        onClick={() => handleNavClick('notices')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Notice Board &amp; Parent Circulars</span>
                        </span>
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_access_communication') && (
                      <button
                        onClick={() => handleNavClick('communication')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-950 font-bold transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 text-sky-600" />
                          <span>Communication, SMS, Polls &amp; Tasks</span>
                        </span>
                      </button>
                    )}
                    {dbStore.isUserAuthorized(currentUser, 'can_access_hr_portal') && (
                      <button
                        onClick={() => handleNavClick('hr_leave')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-950 font-bold transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-blue-600" />
                          <span>{canViewPayslips ? 'My Leave Requests & Payslips' : 'My HR Profile & Leave Requests'}</span>
                        </span>
                      </button>
                    )}
                    {canViewFees && (
                      <button
                        onClick={() => handleNavClick('accounts_hub')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold transition-colors cursor-pointer border border-amber-200"
                      >
                        <span className="flex items-center gap-1.5">
                          <Banknote className="w-3.5 h-3.5 text-amber-600" />
                          <span>Accounts &amp; Fee Balances</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-amber-200 text-amber-900 rounded text-[9px] font-mono">ACCOUNTS</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Teacher: Account & Session */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                    <User className="w-4 h-4 text-indigo-600" />
                    <span>Faculty Account</span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Faculty: <strong className="text-slate-900">{currentUser?.username}</strong> ({currentRoleObj.label})
                  </div>
                  <div className="space-y-1 pt-1 border-t border-slate-200">
                    {onOpenChangePassword && (
                      <button
                        onClick={() => {
                          setMenuSectionOpen(false);
                          onOpenChangePassword();
                        }}
                        className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 font-medium transition-colors cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Change Password</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        logout();
                        setMenuSectionOpen(false);
                      }}
                      className="w-full flex items-center justify-center gap-2 p-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors cursor-pointer shadow-xs"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log Out Session</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {isAdminLevel && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                {/* Category 1: Examination & Academics */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-indigo-900 text-[11px] uppercase tracking-wider">
                    <Award className="w-4 h-4 text-indigo-600" />
                    <span>Exams &amp; Grading</span>
                  </div>
                  <div className="space-y-1">
                    {onOpenBulkUpload && isStaff && (
                      <button
                        onClick={() => {
                          onOpenBulkUpload('marks');
                          setMenuSectionOpen(false);
                        }}
                        className="w-full text-left p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer flex items-center justify-between"
                      >
                        <span className="flex items-center gap-1.5">
                          <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Fast Bulk Marks &amp; Results Hub</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded text-[9px] font-mono font-bold">SIMPLEST</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleNavClick('online_cbt')}
                      className="w-full text-left p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-emerald-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <Laptop className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Online CBT Exam Manager</span>
                      </span>
                      <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono font-bold">CBT TESTS</span>
                    </button>
                    <button
                      onClick={() => handleNavClick('live_lessons')}
                      className="w-full text-left p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-indigo-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Live Video Lessons &amp; Whiteboard</span>
                      </span>
                      <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded text-[9px] font-mono font-bold">VIDEO</span>
                    </button>
                    <button
                      onClick={() => handleNavClick('syllabus_focus')}
                      className="w-full text-left p-2 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-purple-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-purple-600" />
                        <span>Syllabus Focus Topics &amp; Notes</span>
                      </span>
                      <span className="px-1.5 py-0.5 bg-purple-200 text-purple-900 rounded text-[9px] font-mono font-bold">CURRICULUM</span>
                    </button>
                    <button
                      onClick={() => handleNavClick('phonics')}
                      className="w-full text-left p-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-teal-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-teal-700" />
                        <span>Jolly Phonics Reading Plan</span>
                      </span>
                      <span className="px-1.5 py-0.5 bg-teal-200 text-teal-900 rounded text-[9px] font-mono font-bold">8 STEPS</span>
                    </button>
                    <button
                      onClick={() => handleNavClick('moe_zambia')}
                      className="w-full text-left p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-emerald-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <Library className="w-3.5 h-3.5 text-emerald-700" />
                        <span>MoE Zambia Curricula &amp; Books</span>
                      </span>
                      <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono font-bold">CDC/ECZ</span>
                    </button>
                    <button
                      onClick={() => handleNavClick('bible')}
                      className="w-full text-left p-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold transition-colors cursor-pointer flex items-center justify-between border border-amber-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                        <span>Bible Reader &amp; Access Control</span>
                      </span>
                      <span className="px-1.5 py-0.5 bg-amber-200 text-amber-900 rounded text-[9px] font-mono font-bold">3 VERSIONS</span>
                    </button>
                    <button
                      onClick={() => handleNavClick('exams_preview')}
                      className="w-full text-left p-2 rounded-lg bg-indigo-100/70 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer flex items-center justify-between"
                    >
                      <span>Result Preview &amp; Editor</span>
                      <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded text-[9px] font-mono">WYSIWYG</span>
                    </button>
                    {canConfigureExams && (
                      <button
                        onClick={() => handleNavClick('exams')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        Exam Setup &amp; Schedules
                      </button>
                    )}
                    {canEnterMarks && (
                      <button
                        onClick={() => handleNavClick('exams_grading')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        Marks Entry &amp; CSV Bulk Import
                      </button>
                    )}
                    <button
                      onClick={() => handleNavClick('exams_analytics')}
                      className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                    >
                      Performance Distribution Analytics
                    </button>
                    <button
                      onClick={() => handleNavClick('materials')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50/80 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer"
                    >
                      <span>Homework, Notes &amp; PDFs</span>
                      <FileText className="w-3.5 h-3.5 text-indigo-600" />
                    </button>
                    <button
                      onClick={() => {
                        onOpenReportModal();
                        setMenuSectionOpen(false);
                      }}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50 text-indigo-900 hover:bg-indigo-100 transition-colors cursor-pointer font-bold"
                    >
                      <span>Terminal Report (Doc Style)</span>
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Category 2: Roles, Faculty, Students, Logins & Schedule Hub */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                    <Users className="w-4 h-4 text-emerald-600" />
                    <span>Roles, Faculty, Students &amp; Schedule</span>
                  </div>
                  <div className="space-y-1">
                    {canManageCampuses && (
                      <button
                        onClick={() => handleNavClick('campuses')}
                        className="w-full text-left p-2 rounded-lg bg-emerald-50/80 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer flex items-center justify-between"
                      >
                        <span>Multi-Campus &amp; Branches</span>
                        <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[10px] font-mono">
                          {campuses.length} CAMPUSES
                        </span>
                      </button>
                    )}
                    {canManageStructure && (
                      <>
                        <button
                          onClick={() => handleNavClick('structure')}
                          className="w-full text-left p-2 rounded-lg bg-indigo-50/70 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer"
                        >
                          Structure: Section &rarr; Class &rarr; Pupils &rarr; Materials
                        </button>

                        <div className="pt-1.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                          Roles, Faculty, Students &amp; Logins
                        </div>
                        <button
                          onClick={() => handleNavClick('people_hub')}
                          className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50/80 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer"
                        >
                          <span>People, Roles &amp; Logins Hub</span>
                          <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded text-[9px] font-mono">DIRECTORY</span>
                        </button>
                        <button
                          onClick={() => handleNavClick('students')}
                          className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                        >
                          Students Directory (Section &amp; Class)
                        </button>
                      </>
                    )}
                    {canManageTeachers && (
                      <>
                        <button
                          onClick={() => handleNavClick('teachers')}
                          className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                        >
                          Faculty &amp; Subject Allocation
                        </button>
                        <button
                          onClick={() => handleNavClick('hr_registration')}
                          className="w-full flex items-center justify-between p-2 rounded-lg bg-blue-50/90 hover:bg-blue-100 text-blue-950 font-bold transition-colors cursor-pointer"
                        >
                          <span>Human Resource Management (HR, Leave &amp; Payroll)</span>
                        </button>
                      </>
                    )}
                    {isAdminOnly && (
                      <button
                        onClick={() => handleNavClick('authorizations')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-purple-50/90 hover:bg-purple-100 text-purple-950 font-bold transition-colors cursor-pointer border border-purple-200"
                      >
                        <span>Role Access Matrix (RBAC)</span>
                        <span className="px-1.5 py-0.5 bg-purple-200 text-purple-900 rounded text-[9px] font-mono">RBAC</span>
                      </button>
                    )}
                    {canManageUsers && (
                      <button
                        onClick={() => handleNavClick('users')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer font-medium"
                      >
                        User Logins &amp; Password Resets
                      </button>
                    )}
                    {isSuperadmin && (
                      <button
                        onClick={() => handleNavClick('privileges')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-amber-50/80 hover:bg-amber-100 text-amber-950 font-bold transition-colors cursor-pointer"
                      >
                        <span>Privilege Allocation Matrix</span>
                        <span className="px-1.5 py-0.5 bg-amber-200 text-amber-900 rounded text-[9px] font-mono">SUPERADMIN</span>
                      </button>
                    )}
                    {onOpenBulkUpload && isAdminOnly && (
                      <button
                        onClick={() => {
                          onOpenBulkUpload('pupils');
                          setMenuSectionOpen(false);
                        }}
                        className="w-full text-left p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer flex items-center justify-between"
                      >
                        <span className="flex items-center gap-1.5">
                          <Upload className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Bulk Import / Export Pupils</span>
                        </span>
                        <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono font-bold">1:1 CSV</span>
                      </button>
                    )}

                    <div className="pt-1.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
                      Classes, Sections &amp; Timetable Hub
                    </div>
                    {canManageSections && (
                      <button
                        onClick={() => handleNavClick('sections')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-100/70 hover:bg-slate-200/80 text-slate-800 font-medium transition-colors cursor-pointer"
                      >
                        <span>ECE, Primary &amp; Secondary Sections</span>
                      </button>
                    )}
                    {canManageClasses && (
                      <>
                        <button
                          onClick={() => handleNavClick('classes')}
                          className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                        >
                          Classes &amp; Class Pupil Directories
                        </button>
                        <button
                          onClick={() => handleNavClick('combinations')}
                          className="w-full text-left p-2 rounded-lg bg-purple-50/80 hover:bg-purple-100 text-purple-950 font-bold transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>Subject Combinations (C/E)</span>
                          <span className="px-1.5 py-0.5 bg-purple-200 text-purple-900 rounded text-[9px] font-mono">STREAMS</span>
                        </button>
                      </>
                    )}
                    {canManageAttendance && (
                      <button
                        onClick={() => handleNavClick('attendance')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-emerald-700 transition-colors cursor-pointer font-medium"
                      >
                        Daily Attendance Register
                      </button>
                    )}
                    <button
                      onClick={() => handleNavClick('schedule_hub')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-950 font-bold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-blue-600" />
                        <span>Timetable, Calendar &amp; Notices</span>
                      </span>
                      <span className="px-1.5 py-0.5 bg-blue-200 text-blue-900 rounded text-[9px] font-mono">HUB</span>
                    </button>
                    {canManageTimetable && (
                      <button
                        onClick={() => handleNavClick('timetable')}
                        className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-white text-slate-700 font-medium transition-colors cursor-pointer pl-4"
                      >
                        <span>&bull; Weekly Timetable</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleNavClick('calendar')}
                      className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-white text-slate-700 font-medium transition-colors cursor-pointer pl-4"
                    >
                      <span>&bull; Academic Calendar</span>
                    </button>
                    <button
                      onClick={() => handleNavClick('notices')}
                      className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-white text-slate-700 font-medium transition-colors cursor-pointer pl-4"
                    >
                      <span>&bull; Notice Board &amp; Circulars</span>
                    </button>
                    <button
                      onClick={() => handleNavClick('communication_hub')}
                      className="w-full flex items-center justify-between p-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-950 font-bold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-sky-600" />
                        <span>Communication &amp; Collaboration Suite</span>
                      </span>
                    </button>
                    {canGraduateLearners && (
                      <button
                        onClick={() => handleNavClick('graduation')}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-100/70 hover:bg-slate-200/80 text-slate-800 font-medium transition-colors cursor-pointer"
                      >
                        <span>Learners Grade Graduation</span>
                      </button>
                    )}
                    {onOpenIDCardsModal && canManageStructure && (
                      <button
                        onClick={() => {
                          onOpenIDCardsModal();
                          setMenuSectionOpen(false);
                        }}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50/80 hover:bg-indigo-100 text-indigo-950 font-bold transition-colors cursor-pointer"
                      >
                        <span>Print Student ID &amp; Meal Badges</span>
                        <CreditCard className="w-3.5 h-3.5 text-indigo-600" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Category 3: Fees & Transport, Boarding & Meals, System Info & MySQL Backup */}
                {(canManageMeals || canManageHostel || isSuperadmin || canManageTransport || canManageSettings || canManageFinance || canManageUsers || canManageDb) && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                      <Banknote className="w-4 h-4 text-amber-600" />
                      <span>Finance, Boarding &amp; System Info</span>
                    </div>
                    <div className="space-y-1">
                      {(canManageFinance || canManageTransport) && (
                        <>
                          <div className="pt-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                            Fees, Accounting &amp; Transport
                          </div>
                          <button
                            onClick={() => handleNavClick('finance_transport_hub')}
                            className="w-full flex items-center justify-between p-2 rounded-lg bg-amber-50/90 hover:bg-amber-100 text-amber-950 font-bold transition-colors cursor-pointer"
                          >
                            <span>Fees, Accounting &amp; Transport Hub</span>
                            <span className="px-1.5 py-0.5 bg-amber-200 text-amber-900 rounded text-[9px] font-mono">FINANCE</span>
                          </button>
                          {canManageFinance && (
                            <>
                              <button
                                onClick={() => handleNavClick('fees')}
                                className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-700 hover:text-amber-700 transition-colors cursor-pointer font-medium pl-4"
                              >
                                &bull; Class-Isolated Fee Ledger
                              </button>
                              <button
                                onClick={() => handleNavClick('zra_smart_invoice')}
                                className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-700 hover:text-amber-700 transition-colors cursor-pointer font-medium pl-4"
                              >
                                &bull; ZRA Smart Invoice (VSDC)
                              </button>
                              <button
                                onClick={() => handleNavClick('store_pos')}
                                className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-700 hover:text-amber-700 transition-colors cursor-pointer font-medium pl-4"
                              >
                                &bull; Store POS &amp; Procurement
                              </button>
                            </>
                          )}
                          {canManageTransport && (
                            <button
                              onClick={() => handleNavClick('transport')}
                              className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-700 hover:text-amber-700 transition-colors cursor-pointer font-medium pl-4"
                            >
                              &bull; Bus Fleet, Transport &amp; GPS
                            </button>
                          )}
                        </>
                      )}

                      {(canManageHostel || canManageMeals) && (
                        <>
                          <div className="pt-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
                            Boarding, Student Services &amp; Other
                          </div>
                          <button
                            onClick={() => handleNavClick('boarding_meals_hub')}
                            className="w-full flex items-center justify-between p-2 rounded-lg bg-blue-50/90 hover:bg-blue-100 text-blue-950 font-bold transition-colors cursor-pointer"
                          >
                            <span>Boarding, Hostel &amp; Meals Hub</span>
                            <span className="px-1.5 py-0.5 bg-blue-200 text-blue-900 rounded text-[9px] font-mono">BOARDING</span>
                          </button>
                          {canManageHostel && (
                            <button
                              onClick={() => handleNavClick('hostel')}
                              className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-700 hover:text-blue-700 transition-colors cursor-pointer font-medium pl-4"
                            >
                              &bull; Hostel &amp; Boarding Houses
                            </button>
                          )}
                          {canManageMeals && (
                            <button
                              onClick={() => handleNavClick('meals')}
                              className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-700 hover:text-orange-700 transition-colors cursor-pointer font-medium pl-4"
                            >
                              &bull; Meal Cards &amp; Cafeteria
                            </button>
                          )}
                        </>
                      )}

                      <div className="pt-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        Student Services &amp; Campus Ops
                      </div>
                      <button
                        onClick={() => handleNavClick('clinic')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-rose-700 transition-colors cursor-pointer font-medium"
                      >
                        School Clinic &amp; Sickbay
                      </button>
                      <button
                        onClick={() => handleNavClick('gate_security')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-700 transition-colors cursor-pointer font-medium"
                      >
                        Gate Visitors, Pickup &amp; RFID
                      </button>
                      <button
                        onClick={() => handleNavClick('discipline')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-amber-700 transition-colors cursor-pointer font-medium"
                      >
                        Student Discipline &amp; Conduct
                      </button>
                      <button
                        onClick={() => handleNavClick('library')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-700 transition-colors cursor-pointer font-medium"
                      >
                        Library Catalog &amp; Book Loans
                      </button>
                      {canGraduateLearners && (
                        <button
                          onClick={() => handleNavClick('graduation')}
                          className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-700 transition-colors cursor-pointer font-medium"
                        >
                          Learners Grade Graduation
                        </button>
                      )}
                      {isAdminOnly && (
                        <button
                          onClick={() => handleNavClick('placement')}
                          className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-700 transition-colors cursor-pointer font-medium"
                        >
                          Graduate &amp; Career Placement
                        </button>
                      )}
                      <button
                        onClick={() => handleNavClick('inventory')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-700 transition-colors cursor-pointer font-medium"
                      >
                        School Inventory &amp; Assets
                      </button>
                      <button
                        onClick={() => handleNavClick('gallery')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-700 transition-colors cursor-pointer font-medium"
                      >
                        Campus Photo Gallery
                      </button>
                      <button
                        onClick={() => handleNavClick('reports_centre')}
                        className="w-full text-left p-2 rounded-lg hover:bg-white text-slate-800 hover:text-indigo-700 transition-colors cursor-pointer font-medium"
                      >
                        Custom Reports &amp; Analytics
                      </button>

                      {(canManageSettings || canManageDb || isAdminOnly) && (
                        <div className="pt-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                          System Info, Policies &amp; Backup
                        </div>
                      )}
                      {canManageSettings && (
                        <>
                          <button
                            onClick={() => handleNavClick('settings')}
                            className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-white text-slate-800 font-medium transition-colors cursor-pointer"
                          >
                            <span>School Info &amp; Crest Logo</span>
                          </button>
                          <button
                            onClick={() => handleNavClick('grading_policies')}
                            className="w-full flex items-center justify-between p-2 rounded-lg bg-emerald-50/80 hover:bg-emerald-100 text-emerald-950 font-semibold transition-colors cursor-pointer"
                          >
                            <span>Grading Policies (ECZ)</span>
                            <span className="px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded text-[9px] font-mono">RANGES</span>
                          </button>
                        </>
                      )}
                      {canManageDb && (
                        <button
                          onClick={() => handleNavClick('database')}
                          className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold transition-colors cursor-pointer"
                        >
                          <span>MySQL Backup (in System Info)</span>
                          <span className="px-1.5 py-0.5 bg-slate-700 text-slate-200 rounded text-[9px] font-mono">SQL</span>
                        </button>
                      )}
                      {isAdminOnly && (
                        <button
                          onClick={() => handleNavClick('audit_logs')}
                          className="w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50/80 hover:bg-indigo-100 text-indigo-950 font-semibold transition-colors cursor-pointer"
                        >
                          <span>Login &amp; Result Download Audit</span>
                          <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded text-[9px] font-mono">AUDIT</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Category 4: Role Switcher & Persona */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  {canSwitchRole ? (
                    <>
                      <div className="flex items-center gap-2 font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                        <Shield className="w-4 h-4 text-purple-600" />
                        <span>RBAC Role Quick-Toggle</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {visibleRoles.map((r) => (
                          <button
                            key={r.role}
                            onClick={() => {
                              switchRoleQuick(r.role);
                              setMenuSectionOpen(false);
                            }}
                            className={`p-2 rounded-lg text-left transition-colors cursor-pointer ${
                              currentRole === r.role
                                ? 'bg-[#198A00] text-white font-bold'
                                : 'bg-white hover:bg-slate-100 text-slate-700'
                            }`}
                          >
                            <div className="text-[11px]">{r.label}</div>
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center gap-2 font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                      <User className="w-4 h-4 text-indigo-600" />
                      <span>Account Session</span>
                    </div>
                  )}
                  <div className={`text-[11px] text-slate-500 ${canSwitchRole ? 'pt-2 border-t border-slate-200' : ''}`}>
                    Current: <strong className="text-slate-800 capitalize">{currentRoleObj.label}</strong> ({currentUser?.email})
                  </div>

                  {/* PROMINENT LOGOUT BUTTON IN HAMBURGER MENU */}
                  <div className="pt-2 border-t border-slate-200 space-y-1">
                    {onOpenChangePassword && (
                      <button
                        onClick={() => {
                          setMenuSectionOpen(false);
                          onOpenChangePassword();
                        }}
                        className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-slate-100 text-slate-800 hover:text-indigo-600 font-medium transition-colors cursor-pointer text-xs"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Change Password</span>
                      </button>
                    )}
                    <div className="flex items-center gap-2">
                      <PWAInstallButton iconOnly className="!bg-slate-100 hover:!bg-[#1D4ED8] !text-[#0F234E] hover:!text-white !border-slate-300 !p-2.5 rounded-xl" />
                      <button
                        onClick={() => {
                          logout();
                          setMenuSectionOpen(false);
                        }}
                        className="flex-1 flex items-center justify-center gap-2 p-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors cursor-pointer shadow-md"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Log Out of Application</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        </>
      )}
    </header>
  );
};
