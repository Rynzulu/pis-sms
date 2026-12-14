import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Shield,
  CheckCircle2,
  RotateCcw,
  Users,
  GraduationCap,
  Laptop,
  Award,
  CalendarCheck,
  Clock,
  BookOpen,
  FileText,
  CreditCard,
  Printer,
  Sparkles,
  Search,
  Eye,
  Edit3,
  Upload,
  Layers,
  UserCheck,
  Video,
  MessageSquare,
  Briefcase,
  Banknote,
  UserPlus,
  Scale,
  BookMarked,
  Bell,
  Receipt,
  Bed,
  UtensilsCrossed,
  Bus,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { RolePermissionsConfig, UserRole, UserPrivileges, Teacher, RolePresetKey } from '../../types';
import { DEFAULT_ROLE_PERMISSIONS, OPERATIONAL_ROLE_PRESETS } from '../../data/initialData';
import { RestrictTeacherModal } from '../modals/RestrictTeacherModal';
import { AdminPasswordConfirmModal } from '../modals/AdminPasswordConfirmModal';

export const InstitutionalAccessControlMatrix: React.FC = () => {
  const [activeMatrixTab, setActiveMatrixTab] = useState<'roles' | 'teachers' | 'pupils'>('roles');
  const [rolePermissions, setRolePermissions] = useState<RolePermissionsConfig>(() =>
    dbStore.getRolePermissions()
  );
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Teachers State for Individual Overrides
  const [teachers, setTeachers] = useState<Teacher[]>(() => dbStore.getTeachers());
  const [teacherSearch, setTeacherSearch] = useState('');
  const [teacherFilter, setTeacherFilter] = useState<'all' | 'restricted' | 'full'>('all');
  const [teacherForModal, setTeacherForModal] = useState<Teacher | null>(null);
  const [pupilSearch, setPupilSearch] = useState('');
  const [allUsers, setAllUsers] = useState(() => dbStore.getUsers());
  const [presetUserId, setPresetUserId] = useState<number>(() => {
    const staff = dbStore.getUsers().find((u) => u.role !== 'student' && u.role !== 'parent');
    return staff?.id || 0;
  });
  const [presetKey, setPresetKey] = useState<RolePresetKey>('bursar');
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);

  useEffect(() => {
    const unsub = dbStore.subscribe(() => {
      setRolePermissions(dbStore.getRolePermissions());
      setTeachers(dbStore.getTeachers());
      setAllUsers(dbStore.getUsers());
    });
    return () => unsub();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleToggle = (role: UserRole, permissionKey: string) => {
    const currentValue = rolePermissions[role]?.[permissionKey] ?? false;
    const newValue = !currentValue;
    dbStore.updateRolePermission(role, permissionKey, newValue);
    showToast(`Updated: "${permissionKey}" set to ${newValue ? 'ENABLED' : 'DISABLED'} for ${role.toUpperCase()}`);
  };

  const handleResetDefaults = () => {
    setShowResetConfirmModal(true);
  };

  const roleDefinitions: { role: UserRole; label: string; icon: string; desc: string }[] = [
    {
      role: 'teacher',
      label: 'Teachers & Instructors',
      icon: '👨‍🏫',
      desc: 'Controls academic marking, online exam creation, attendance registers, timetable and study materials access.',
    },
    {
      role: 'student',
      label: 'Students (Learners)',
      icon: '🎒',
      desc: 'Controls what enrolled students can see and do in the Student Portal.',
    },
    {
      role: 'parent',
      label: 'Parents & Guardians',
      icon: '👨‍👩‍👧',
      desc: 'Controls access to child performance, fees, attendance, and study materials.',
    },
    {
      role: 'senior_teacher',
      label: 'Senior Teachers / HODs',
      icon: '📚',
      desc: 'Department heads with expanded academic oversight and moderation authority.',
    },
    {
      role: 'deputy_headteacher',
      label: 'Deputy Headteacher',
      icon: '📋',
      desc: 'Administrative assistant to the principal overseeing academic discipline and staff.',
    },
    {
      role: 'headteacher',
      label: 'Headteacher / Principal',
      icon: '🎓',
      desc: 'Executive school leadership with overarching academic and managerial authority.',
    },
  ];

  type PermissionCategory =
    | 'Academics & Examination Modules'
    | 'Optional Non-Academic Modules'
    | 'Accounts & Admin-Reserved';

  interface PermissionItem {
    key: keyof UserPrivileges;
    title: string;
    description: string;
    icon: React.ReactNode;
    category: PermissionCategory;
  }

  const permissionsList: PermissionItem[] = [
    // 1. Academics & Examination Modules
    {
      key: 'can_enter_marks',
      title: 'Record & Save Gradebook Marks',
      description: 'Faculty can enter continuous assessment test scores, evaluations, and qualitative instructor remarks.',
      icon: <Award className="w-4 h-4 text-blue-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_grades',
      title: 'View Academic Performance & Marks',
      description: 'User can view terminal score breakdowns, subject averages, and scholastic rankings.',
      icon: <Eye className="w-4 h-4 text-indigo-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_manage_report_rows',
      title: 'Add & Remove Report Card Rows (Per Period)',
      description: 'Grants teacher permission to add or remove report card test rows, subject rows, and summary rows per period.',
      icon: <Edit3 className="w-4 h-4 text-emerald-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_configure_exams',
      title: 'Configure Exam Columns & Max Marks',
      description: 'Allows instructor to add or adjust test columns (Test 1, Test 2, Quiz) and test weighting.',
      icon: <Edit3 className="w-4 h-4 text-purple-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_bulk_upload',
      title: 'Bulk Marks & Results Upload Hub',
      description: 'Allows teacher to access the spreadsheet import hub to batch upload marks from Excel/CSV files.',
      icon: <Upload className="w-4 h-4 text-emerald-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_manage_online_exams',
      title: 'Create & Mark Online CBT Exams',
      description: 'Faculty can author computer-based tests, set answer rubrics, grade written responses, and sync marks.',
      icon: <Laptop className="w-4 h-4 text-emerald-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_take_online_exams',
      title: 'Take Online CBT Examinations',
      description: 'Candidate can access live online exams, answer multiple choice & written questions, and submit assessments.',
      icon: <Laptop className="w-4 h-4 text-indigo-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_manage_attendance',
      title: 'Record Daily Roll Call Attendance',
      description: 'Faculty can take classroom attendance, mark present/absent/late, and provide excuses.',
      icon: <CalendarCheck className="w-4 h-4 text-emerald-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_attendance',
      title: 'View Attendance Records',
      description: 'User can view student roll-call history, presence logs, and terminal attendance rate.',
      icon: <Eye className="w-4 h-4 text-emerald-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_manage_syllabus',
      title: 'Manage Syllabus Focus & Notes',
      description: 'Configure and publish focus topics, competencies, learning goals, and study guides.',
      icon: <BookOpen className="w-4 h-4 text-purple-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_syllabus',
      title: 'View Syllabus Curriculum Topics',
      description: 'User can inspect syllabus focus topics, MoE Zambia books, Jolly Phonics, and practice tests.',
      icon: <Eye className="w-4 h-4 text-purple-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_manage_materials',
      title: 'Upload Study Notes & Homework',
      description: 'Faculty can upload course materials, homework tasks, and evaluate student submissions.',
      icon: <FileText className="w-4 h-4 text-purple-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_materials',
      title: 'View Notes & Study Materials',
      description: 'User can download curriculum resources, PDF revisions, and submit homework.',
      icon: <BookOpen className="w-4 h-4 text-purple-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_roster',
      title: 'View Class Roster & Student Profiles',
      description: 'Inspect enrolled student directory, admission numbers, parent contacts, and learner biodata.',
      icon: <Users className="w-4 h-4 text-cyan-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_manage_timetable',
      title: 'Manage & Schedule Timetables',
      description: 'Faculty can allocate lesson periods, assign teachers to subjects, and publish class schedules.',
      icon: <Clock className="w-4 h-4 text-blue-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_timetable',
      title: 'View Weekly Period Timetables',
      description: 'User can inspect class daily schedules, period intervals, and laboratory room numbers.',
      icon: <Eye className="w-4 h-4 text-blue-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_print_reports',
      title: 'Print Official Report Cards',
      description: 'User can generate and download printable PDF official school terminal scholastic reports.',
      icon: <Printer className="w-4 h-4 text-slate-700" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_reports',
      title: 'View Terminal Scholastic Reports',
      description: 'User can view terminal score summaries, grade distribution, and academic standings.',
      icon: <FileText className="w-4 h-4 text-slate-700" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_access_bible',
      title: 'Holy Bible Reader (NKJV, ICB & NIrV Versions)',
      description: 'Permits user/learner to open the 3-version Bible Reader (NKJV, International Children’s Bible, and NIrV).',
      icon: <BookOpen className="w-4 h-4 text-emerald-700" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_moe_books',
      title: 'MoE Zambia Curricula & Approved Books',
      description: 'Permits learner to browse grade-compatible Ministry of Education Zambia publications and textbooks.',
      icon: <BookMarked className="w-4 h-4 text-emerald-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_phonics',
      title: 'Jolly Phonics & Reading Games',
      description: 'Permits learner to open Jolly Phonics lessons and interactive phonics reading games.',
      icon: <BookOpen className="w-4 h-4 text-teal-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_join_live_lessons',
      title: 'Join Live Video Lessons & Whiteboard',
      description: 'Permits learner to attend scheduled live classroom video lessons and view shared whiteboards.',
      icon: <Video className="w-4 h-4 text-indigo-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_calendar',
      title: 'View School Events & Academic Calendar',
      description: 'Permits learner to view school term dates, holidays, and scheduled events.',
      icon: <CalendarCheck className="w-4 h-4 text-sky-600" />,
      category: 'Academics & Examination Modules',
    },
    {
      key: 'can_view_profile',
      title: 'View Personal Pupil Profile & Boarding Dossier',
      description: 'Permits learner to inspect their personal biodata, guardian info, hostel, and transport details.',
      icon: <Users className="w-4 h-4 text-teal-600" />,
      category: 'Academics & Examination Modules',
    },

    // 2. Optional Non-Academic Modules (Hidden from Teachers unless Enabled)
    {
      key: 'can_manage_live_lessons',
      title: 'Live Video Lessons & Whiteboard Studio',
      description: 'Hidden from teachers by default. Enable to allow hosting live video lessons and interactive whiteboard sessions.',
      icon: <Video className="w-4 h-4 text-indigo-600" />,
      category: 'Optional Non-Academic Modules',
    },
    {
      key: 'can_access_discipline',
      title: 'Conduct & Discipline Management',
      description: 'Hidden from teachers by default. Enable to grant access to behavioral incidents and conduct records.',
      icon: <Scale className="w-4 h-4 text-amber-600" />,
      category: 'Optional Non-Academic Modules',
    },
    {
      key: 'can_access_library',
      title: 'School Library & Book Loans',
      description: 'Hidden from teachers by default. Enable to allow accessing the library catalog and managing book loans.',
      icon: <BookMarked className="w-4 h-4 text-emerald-600" />,
      category: 'Optional Non-Academic Modules',
    },
    {
      key: 'can_access_communication',
      title: 'Communication Suite (SMS, Email, Chat & Tasks)',
      description: 'Hidden from teachers by default. Enable to grant access to Bulk SMS, Email, messaging, polls, and tasks.',
      icon: <MessageSquare className="w-4 h-4 text-sky-600" />,
      category: 'Optional Non-Academic Modules',
    },
    {
      key: 'can_access_hr_portal',
      title: 'Staff HR Profile & Leave Self-Service',
      description: 'Hidden from teachers by default. Enable to allow teachers to view their HR profile and submit leave requests.',
      icon: <Briefcase className="w-4 h-4 text-blue-600" />,
      category: 'Optional Non-Academic Modules',
    },
    {
      key: 'can_view_notices',
      title: 'Notice Board & Announcements',
      description: 'Hidden from teachers by default. Enable to allow viewing and posting institutional notice board circulars.',
      icon: <Bell className="w-4 h-4 text-indigo-600" />,
      category: 'Optional Non-Academic Modules',
    },
    {
      key: 'can_use_ai',
      title: 'Use AI Syllabus Study Notes Generator',
      description: 'Restricted to Administrators by default. Enable explicitly to allow generating syllabus study notes with Gemini AI.',
      icon: <Sparkles className="w-4 h-4 text-purple-600" />,
      category: 'Optional Non-Academic Modules',
    },

    // 3. Accounts & Admin-Reserved Permissions
    {
      key: 'can_view_fees',
      title: 'View Fee Invoices & Payment Ledger (Accounts)',
      description: 'Reserved for Accounts/Admin. Enable to allow viewing pupil fee balances, fee status filters, and fee-lock tables.',
      icon: <CreditCard className="w-4 h-4 text-amber-600" />,
      category: 'Accounts & Admin-Reserved',
    },
    {
      key: 'can_manage_finance',
      title: 'Record Fee Payments & Manage Accounts Hub',
      description: 'Reserved for Accounts/Admin. Grants full tuition fee collection, refund processing, and financial ledger control.',
      icon: <Banknote className="w-4 h-4 text-emerald-700" />,
      category: 'Accounts & Admin-Reserved',
    },
    {
      key: 'can_view_payslips',
      title: 'View Staff Payslips & Payroll Statements',
      description: 'Reserved for Accounts/Admin. Enable explicitly to allow staff to view their payroll and payslip records in HR.',
      icon: <Receipt className="w-4 h-4 text-blue-700" />,
      category: 'Accounts & Admin-Reserved',
    },
    {
      key: 'can_add_students',
      title: 'Enroll New Pupils & Bulk Pupil Import',
      description: 'Reserved for Admin. Enable explicitly if a non-admin staff member is permitted to enroll new pupils.',
      icon: <UserPlus className="w-4 h-4 text-indigo-600" />,
      category: 'Accounts & Admin-Reserved',
    },
    {
      key: 'can_manage_pupils',
      title: 'Edit & Delete Pupil Master Records',
      description: 'Reserved for Admin. Enable explicitly to permit editing or deleting pupil biodata and master profiles.',
      icon: <Users className="w-4 h-4 text-rose-600" />,
      category: 'Accounts & Admin-Reserved',
    },
    {
      key: 'can_manage_classes',
      title: 'Manage Classes & Cohort Streams',
      description: 'Reserved for Admin by default. Allows creating and editing classrooms, capacity limits, and cohort sections.',
      icon: <Layers className="w-4 h-4 text-cyan-600" />,
      category: 'Accounts & Admin-Reserved',
    },
    {
      key: 'can_manage_hostel',
      title: 'Hostel & Boarding House Management',
      description: 'Reserved for Admin. Manage boarding blocks, bed allocations, and night roll calls.',
      icon: <Bed className="w-4 h-4 text-blue-600" />,
      category: 'Accounts & Admin-Reserved',
    },
    {
      key: 'can_manage_meal_cards',
      title: 'Meal Cards & Cafeteria Passes',
      description: 'Reserved for Admin. Issue meal cards and manage dining hall plans.',
      icon: <UtensilsCrossed className="w-4 h-4 text-orange-600" />,
      category: 'Accounts & Admin-Reserved',
    },
    {
      key: 'can_manage_transport',
      title: 'School Bus & Transport Routes',
      description: 'Reserved for Admin. Manage transport routes, vehicles, and pupil boarding manifests.',
      icon: <Bus className="w-4 h-4 text-teal-600" />,
      category: 'Accounts & Admin-Reserved',
    },
  ];

  const permissionCategories: { id: PermissionCategory; badge: string; subtitle: string }[] = [
    {
      id: 'Academics & Examination Modules',
      badge: 'Core Teaching & Exams',
      subtitle: 'Primary academic, attendance, syllabus, timetable, and gradebook capabilities.',
    },
    {
      id: 'Optional Non-Academic Modules',
      badge: 'Hidden Unless Enabled',
      subtitle: 'Extra campus modules that remain hidden from Teachers unless explicitly authorized by Admin.',
    },
    {
      id: 'Accounts & Admin-Reserved',
      badge: 'Accounts & Admin Only',
      subtitle: 'Financial ledgers, payslips, pupil master-record editing, and campus operations reserved for Accounts/Admin.',
    },
  ];

  const currentRoleConfig = rolePermissions[selectedRole] || {};

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Strict Administrative Access Enforcement</span>
          </div>
          <h2 className="text-2xl font-bold">Institutional Authorization &amp; Restrictions Matrix</h2>
          <p className="text-slate-300 text-xs max-w-2xl leading-relaxed">
            Configure role-based access control (RBAC) and teacher-specific restrictions. <strong>Teachers and learners can only access and view modules authorized by Administration.</strong>
          </p>
        </div>

        {activeMatrixTab === 'roles' && (
          <button
            onClick={handleResetDefaults}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center space-x-2 transition-colors shrink-0 shadow-sm cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
            <span>Reset Defaults for {selectedRole.toUpperCase()}</span>
          </button>
        )}
      </div>

      {/* Primary Section Switcher Tabs: Role Defaults vs Individual Teacher & Pupil Overrides */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setActiveMatrixTab('roles')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
            activeMatrixTab === 'roles'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Role-Wide Permissions Matrix</span>
        </button>

        <button
          onClick={() => setActiveMatrixTab('teachers')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
            activeMatrixTab === 'teachers'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <UserCheck className="w-4 h-4 text-emerald-500" />
          <span>Individual Teacher Overrides &amp; Restrictions</span>
          <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded font-mono text-[10px]">
            {teachers.length} Faculty
          </span>
        </button>

        <button
          onClick={() => setActiveMatrixTab('pupils')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
            activeMatrixTab === 'pupils'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <GraduationCap className="w-4 h-4 text-sky-500" />
          <span>Individual Pupil Dashboard Permissions</span>
          <span className="px-1.5 py-0.5 bg-sky-100 text-sky-800 rounded font-mono text-[10px]">
            {allUsers.filter((u) => u.role === 'student').length} Pupils
          </span>
        </button>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* ===================== VIEW 1: ROLE-WIDE DEFAULT MATRIX ===================== */}
      {activeMatrixTab === 'roles' && (
        <div className="space-y-6">
          {/* Role Selector Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {roleDefinitions.map((rd) => {
              const isSelected = selectedRole === rd.role;
              return (
                <button
                  key={rd.role}
                  onClick={() => setSelectedRole(rd.role)}
                  className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-400/50'
                      : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                  }`}
                >
                  <div>
                    <span className="text-xl block mb-1">{rd.icon}</span>
                    <span className="text-xs font-bold block leading-tight">{rd.label}</span>
                  </div>
                  <span
                    className={`text-[10px] mt-2 block font-medium ${
                      isSelected ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    {isSelected ? 'Active Role' : 'Click to configure'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Operational Staff Role Presets Quick-Assign */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Operational Staff Role Presets (1-Click Apply)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Assign tailored operational permissions (Bursar, Librarian, Matron, or Transport Coordinator) to any staff account.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 text-xs">
              <select
                value={presetUserId}
                onChange={(e) => setPresetUserId(Number(e.target.value))}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-medium text-slate-800 flex-1"
              >
                {allUsers
                  .filter((u) => u.role !== 'student' && u.role !== 'parent')
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.privileges?.full_name || u.username} (@{u.username} · {u.role})
                    </option>
                  ))}
              </select>
              <select
                value={presetKey}
                onChange={(e) => setPresetKey(e.target.value as RolePresetKey)}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-medium text-slate-800 flex-1"
              >
                {(Object.keys(OPERATIONAL_ROLE_PRESETS) as RolePresetKey[]).map((key) => (
                  <option key={key} value={key}>
                    {OPERATIONAL_ROLE_PRESETS[key].label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!presetUserId) return;
                  const updated = dbStore.applyOperationalRolePreset(presetUserId, presetKey);
                  if (updated) {
                    setAllUsers(dbStore.getUsers());
                    showToast(
                      `Applied "${OPERATIONAL_ROLE_PRESETS[presetKey].label}" preset to ${updated.privileges?.full_name || updated.username}.`
                    );
                  }
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl cursor-pointer whitespace-nowrap shrink-0"
              >
                Apply Operational Preset
              </button>
            </div>
          </div>

          {/* Role Description Card */}
          <div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-indigo-950 uppercase tracking-wider block">
                Configuring Access For: {selectedRole.toUpperCase()}
              </span>
              <p className="text-xs text-indigo-800 mt-0.5">
                {roleDefinitions.find((r) => r.role === selectedRole)?.desc}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedRole === 'teacher' && (
                <button
                  onClick={() => setActiveMatrixTab('teachers')}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-2xs"
                >
                  Configure Individual Teachers &rarr;
                </button>
              )}
              <span className="text-xs font-mono font-bold text-indigo-900 bg-white px-3 py-1 rounded-full border border-indigo-200 shadow-2xs">
                {Object.values(currentRoleConfig).filter(Boolean).length} / {permissionsList.length} Active
              </span>
            </div>
          </div>

          {/* Categorized Permissions Sections */}
          <div className="space-y-6">
            {permissionCategories.map((cat) => {
              const items = permissionsList.filter((p) => p.category === cat.id);
              const enabledInCat = items.filter((p) => !!currentRoleConfig[p.key]).length;
              return (
                <div key={cat.id} className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{cat.id}</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {cat.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{cat.subtitle}</p>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full self-start sm:self-center">
                      {enabledInCat} / {items.length} Enabled
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {items.map((perm) => {
                      const isEnabled = !!currentRoleConfig[perm.key];

                      return (
                        <div
                          key={perm.key}
                          className={`rounded-2xl border p-5 transition-all flex items-start justify-between gap-4 ${
                            isEnabled
                              ? 'bg-white border-slate-200 shadow-2xs hover:border-slate-300'
                              : 'bg-slate-50 border-slate-200/80 opacity-80'
                          }`}
                        >
                          <div className="flex items-start space-x-3.5">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                isEnabled ? 'bg-indigo-50 border border-indigo-100' : 'bg-slate-200 text-slate-500'
                              }`}
                            >
                              {perm.icon}
                            </div>
                            <div>
                              <div className="flex items-center space-x-2">
                                <h4 className="text-xs font-bold text-slate-900">{perm.title}</h4>
                                <span
                                  className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                                    isEnabled
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {isEnabled ? 'Authorized' : 'Restricted'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                                {perm.description}
                              </p>
                            </div>
                          </div>

                          {/* Toggle Switch */}
                          <button
                            type="button"
                            onClick={() => handleToggle(selectedRole, perm.key)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                              isEnabled ? 'bg-indigo-600' : 'bg-slate-300'
                            }`}
                            aria-pressed={isEnabled}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                                isEnabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================== VIEW 2: INDIVIDUAL TEACHER OVERRIDES ===================== */}
      {activeMatrixTab === 'teachers' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-600" />
                  <span>Teacher Access, View &amp; Privilege Overrides</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Select any teacher to restrict grade entry, CBT exam authoring, roll call attendance, or isolate class visibility.
                </p>
              </div>

              {/* Search & Filter */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search teacher by name or subject..."
                    value={teacherSearch}
                    onChange={(e) => setTeacherSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 w-56"
                  />
                </div>

                <select
                  value={teacherFilter}
                  onChange={(e) => setTeacherFilter(e.target.value as any)}
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl text-slate-700 bg-white"
                >
                  <option value="all">All Teachers</option>
                  <option value="restricted">Restricted Accounts</option>
                  <option value="full">Full Access Only</option>
                </select>
              </div>
            </div>

            {/* Teachers Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3.5">Teacher Name &amp; Subject</th>
                    <th className="py-3 px-3.5">Assigned Cohorts</th>
                    <th className="py-3 px-3.5">Grade Entry</th>
                    <th className="py-3 px-3.5">Roll Call</th>
                    <th className="py-3 px-3.5">Online CBT</th>
                    <th className="py-3 px-3.5">Scope Isolation</th>
                    <th className="py-3 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teachers
                    .filter((t) => {
                      const matchesSearch =
                        `${t.first_name} ${t.last_name}`.toLowerCase().includes(teacherSearch.toLowerCase()) ||
                        t.subject.toLowerCase().includes(teacherSearch.toLowerCase());
                      const privs = dbStore.getTeacherPrivileges(t.teacher_id);
                      const isRestricted =
                        privs.can_enter_marks === false ||
                        privs.can_manage_attendance === false ||
                        privs.can_manage_online_exams === false ||
                        privs.only_assigned_classes === true;
                      if (teacherFilter === 'restricted') return matchesSearch && isRestricted;
                      if (teacherFilter === 'full') return matchesSearch && !isRestricted;
                      return matchesSearch;
                    })
                    .map((t) => {
                      const privs = dbStore.getTeacherPrivileges(t.teacher_id);
                      const assignedClasses = dbStore.getClasses().filter((c) => {
                        const assignedIds = dbStore.getTeacherAssignedClassIds(t.teacher_id);
                        return assignedIds.includes(c.class_id);
                      });

                      const canMarks = !!privs.can_enter_marks;
                      const canAtt = !!privs.can_manage_attendance;
                      const canCbt = !!privs.can_manage_online_exams;
                      const onlyAssigned = !!privs.only_assigned_classes;

                      return (
                        <tr key={t.teacher_id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 px-3.5">
                            <div className="font-bold text-slate-900 text-sm">
                              {t.first_name} {t.last_name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Dept: <strong className="text-slate-700">{t.subject}</strong> · {t.phone}
                            </div>
                          </td>

                          <td className="py-3 px-3.5">
                            {assignedClasses.length > 0 ? (
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {assignedClasses.map((c) => (
                                  <span
                                    key={c.class_id}
                                    className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-medium"
                                  >
                                    {c.class_name} {c.section}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">All Campus Classes</span>
                            )}
                          </td>

                          {/* Quick Toggle: Grade Entry */}
                          <td className="py-3 px-3.5">
                            <button
                              onClick={() => {
                                dbStore.updateTeacherPrivileges(t.teacher_id, {
                                  can_enter_marks: !canMarks,
                                });
                                showToast(
                                  `Grade entry ${!canMarks ? 'ALLOWED' : 'RESTRICTED'} for ${t.first_name}`
                                );
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border cursor-pointer ${
                                canMarks
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                              }`}
                              title="Click to toggle grade entry permission"
                            >
                              {canMarks ? 'Allowed' : 'Locked'}
                            </button>
                          </td>

                          {/* Quick Toggle: Attendance */}
                          <td className="py-3 px-3.5">
                            <button
                              onClick={() => {
                                dbStore.updateTeacherPrivileges(t.teacher_id, {
                                  can_manage_attendance: !canAtt,
                                });
                                showToast(
                                  `Attendance roll call ${!canAtt ? 'ALLOWED' : 'RESTRICTED'} for ${t.first_name}`
                                );
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border cursor-pointer ${
                                canAtt
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                              }`}
                              title="Click to toggle attendance recording permission"
                            >
                              {canAtt ? 'Allowed' : 'Locked'}
                            </button>
                          </td>

                          {/* Quick Toggle: CBT */}
                          <td className="py-3 px-3.5">
                            <button
                              onClick={() => {
                                dbStore.updateTeacherPrivileges(t.teacher_id, {
                                  can_manage_online_exams: !canCbt,
                                });
                                showToast(
                                  `Online CBT exam authoring ${!canCbt ? 'ALLOWED' : 'RESTRICTED'} for ${t.first_name}`
                                );
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border cursor-pointer ${
                                canCbt
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                                  : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                              }`}
                              title="Click to toggle online CBT exam authoring permission"
                            >
                              {canCbt ? 'Allowed' : 'Locked'}
                            </button>
                          </td>

                          {/* Quick Toggle: Scope */}
                          <td className="py-3 px-3.5">
                            <button
                              onClick={() => {
                                dbStore.updateTeacherPrivileges(t.teacher_id, {
                                  only_assigned_classes: !onlyAssigned,
                                });
                                showToast(
                                  `Scope isolation ${!onlyAssigned ? 'ACTIVATED' : 'DISABLED'} for ${t.first_name}`
                                );
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border cursor-pointer ${
                                onlyAssigned
                                  ? 'bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                              }`}
                              title="Click to toggle class isolation"
                            >
                              {onlyAssigned ? 'Assigned Only' : 'All Classes'}
                            </button>
                          </td>

                          {/* Action Button */}
                          <td className="py-3 px-3.5 text-right">
                            <button
                              onClick={() => setTeacherForModal(t)}
                              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ml-auto"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Restrict &amp; Permissions</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================== VIEW 3: INDIVIDUAL PUPIL PERMISSIONS ===================== */}
      {activeMatrixTab === 'pupils' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-[#198A00]" />
                  <span>Individual Pupil Portal Permissions</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Pupil dashboards start empty by default. Toggle specific modules below for individual pupils, or enable role-wide defaults under &quot;Role-Wide Permissions Matrix &rarr; Students&quot;.
                </p>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search pupil name or username..."
                  value={pupilSearch}
                  onChange={(e) => setPupilSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
                />
              </div>
            </div>

            {(() => {
              const pupilQuickKeys: { key: keyof UserPrivileges; label: string }[] = [
                { key: 'can_view_grades', label: 'Grades' },
                { key: 'can_print_reports', label: 'Reports' },
                { key: 'can_take_online_exams', label: 'CBT Exams' },
                { key: 'can_view_materials', label: 'Materials' },
                { key: 'can_view_syllabus', label: 'Syllabus' },
                { key: 'can_view_moe_books', label: 'MoE Books' },
                { key: 'can_view_phonics', label: 'Phonics' },
                { key: 'can_access_bible', label: 'Bible (3 Ver)' },
                { key: 'can_view_timetable', label: 'Timetable' },
                { key: 'can_view_attendance', label: 'Attendance' },
                { key: 'can_view_calendar', label: 'Calendar' },
                { key: 'can_view_notices', label: 'Notices' },
                { key: 'can_view_profile', label: 'Profile' },
              ];
              const q = pupilSearch.trim().toLowerCase();
              const pupilAccounts = allUsers
                .filter((u) => u.role === 'student')
                .filter((u) => {
                  if (!q) return true;
                  return (
                    u.username.toLowerCase().includes(q) ||
                    (u.privileges?.full_name || '').toLowerCase().includes(q) ||
                    (u.email || '').toLowerCase().includes(q)
                  );
                });

              if (pupilAccounts.length === 0) {
                return (
                  <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                    No pupil user accounts match your filter.
                  </div>
                );
              }

              return (
                <div className="space-y-3">
                  {pupilAccounts.map((u) => {
                    const enabledCount = pupilQuickKeys.filter((k) => dbStore.isUserAuthorized(u, k.key)).length;
                    return (
                      <div key={u.id} className="p-3.5 border border-slate-200 rounded-xl bg-slate-50/60 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 text-xs">
                              {u.privileges?.full_name || u.username}{' '}
                              <span className="font-mono text-slate-500 font-normal">(@{u.username})</span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {enabledCount === 0
                                ? 'Dashboard currently empty (0 modules permitted)'
                                : `${enabledCount} module permission(s) active`}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const nextPrivs: UserPrivileges = { ...(u.privileges || {}) };
                                pupilQuickKeys.forEach((k) => {
                                  nextPrivs[k.key] = true as any;
                                });
                                dbStore.updateUserPrivileges(u.id, nextPrivs);
                                showToast(`Enabled core portal modules for ${u.username}.`);
                              }}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md hover:bg-emerald-100 cursor-pointer"
                            >
                              Permit Core Learning
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextPrivs: UserPrivileges = { ...(u.privileges || {}) };
                                pupilQuickKeys.forEach((k) => {
                                  nextPrivs[k.key] = false as any;
                                });
                                dbStore.updateUserPrivileges(u.id, nextPrivs);
                                showToast(`Cleared permissions for ${u.username} (empty dashboard).`);
                              }}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-white text-slate-700 border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                            >
                              Lock All (Empty)
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {pupilQuickKeys.map((pk) => {
                            const active = dbStore.isUserAuthorized(u, pk.key);
                            return (
                              <button
                                key={pk.key}
                                type="button"
                                onClick={() => {
                                  dbStore.updateUserPrivileges(u.id, {
                                    ...(u.privileges || {}),
                                    [pk.key]: !active,
                                  });
                                  showToast(`${pk.label} ${!active ? 'PERMITTED' : 'LOCKED'} for ${u.username}`);
                                }}
                                className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer transition ${
                                  active
                                    ? 'bg-[#198A00] text-white border-[#198A00]'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {active ? `✓ ${pk.label}` : pk.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Restrict Teacher Modal */}
      {teacherForModal && (
        <RestrictTeacherModal
          teacher={teacherForModal}
          onClose={() => setTeacherForModal(null)}
          onUpdated={() => {
            setTeachers(dbStore.getTeachers());
            showToast(`Restrictions updated for ${teacherForModal.first_name} ${teacherForModal.last_name}`);
          }}
        />
      )}

      <AdminPasswordConfirmModal
        isOpen={showResetConfirmModal}
        title={`Reset ${selectedRole.toUpperCase()} Permissions`}
        description={`This restores all permissions for ${selectedRole.toUpperCase()} back to the standard institutional defaults.`}
        confirmLabel="Reset Permissions"
        onClose={() => setShowResetConfirmModal(false)}
        onVerified={() => {
          const defaultRolePerms = DEFAULT_ROLE_PERMISSIONS[selectedRole] || {};
          const newConfig = { ...rolePermissions, [selectedRole]: { ...defaultRolePerms } };
          dbStore.updateAllRolePermissions(newConfig);
          showToast(`Default authorization presets restored for ${selectedRole.toUpperCase()}.`);
        }}
      />
    </div>
  );
};
