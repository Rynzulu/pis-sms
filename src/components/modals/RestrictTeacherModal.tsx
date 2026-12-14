import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Award,
  CalendarCheck,
  BookOpen,
  Laptop,
  FileText,
  Clock,
  Users,
  Printer,
  Upload,
  Layers,
  Sparkles,
  RotateCcw,
  AlertCircle,
  Eye,
  Edit3,
  Video,
  Scale,
  BookMarked,
  MessageSquare,
  Briefcase,
  Bell,
  CreditCard,
  Banknote,
  Receipt,
  UserPlus,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { Teacher, UserPrivileges } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { AdminPasswordConfirmModal } from './AdminPasswordConfirmModal';

interface RestrictTeacherModalProps {
  teacher: Teacher;
  onClose: () => void;
  onUpdated: () => void;
}

export const RestrictTeacherModal: React.FC<RestrictTeacherModalProps> = ({
  teacher,
  onClose,
  onUpdated,
}) => {
  const { currentUser } = useAuth();
  const canAdmin = dbStore.canAdminManageTeacherPermissions(currentUser);

  const teacherUser = dbStore.getTeacherUser(teacher.teacher_id);
  const currentPrivs = dbStore.getTeacherPrivileges(teacher.teacher_id);
  const [privileges, setPrivileges] = useState<UserPrivileges>({ ...currentPrivs });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);

  const assignedClasses = dbStore.getClasses().filter((c) => {
    const assignedIds = dbStore.getTeacherAssignedClassIds(teacher.teacher_id);
    return assignedIds.includes(c.class_id);
  });

  const showToast = (msg: string) => {
    setErrorMessage(null);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleToggle = (key: keyof UserPrivileges) => {
    setPrivileges((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const applyPreset = (preset: 'full' | 'standard' | 'read_only' | 'no_exams' | 'attendance_only') => {
    if (preset === 'full') {
      setPrivileges((prev) => ({
        ...prev,
        can_enter_marks: true,
        can_view_grades: true,
        can_configure_exams: true,
        can_manage_report_rows: true,
        can_bulk_upload: true,
        can_manage_online_exams: true,
        can_take_online_exams: true,
        can_manage_attendance: true,
        can_view_attendance: true,
        can_manage_syllabus: true,
        can_view_syllabus: true,
        can_manage_materials: true,
        can_view_materials: true,
        can_manage_timetable: true,
        can_view_timetable: true,
        can_view_roster: true,
        can_print_reports: true,
        can_view_reports: true,
        can_manage_live_lessons: true,
        can_access_discipline: true,
        can_access_library: true,
        can_access_communication: true,
        can_access_hr_portal: true,
        can_view_notices: true,
        only_assigned_classes: false,
      }));
      showToast('Applied Full Teaching & Optional Modules preset (Accounts & Admin-Reserved permissions remain explicitly controlled).');
    } else if (preset === 'standard') {
      setPrivileges((prev) => ({
        ...prev,
        can_enter_marks: true,
        can_view_grades: true,
        can_configure_exams: true,
        can_manage_report_rows: false,
        can_bulk_upload: true,
        can_manage_online_exams: true,
        can_take_online_exams: true,
        can_use_ai: false,
        can_manage_attendance: true,
        can_view_attendance: true,
        can_manage_syllabus: true,
        can_view_syllabus: true,
        can_manage_materials: true,
        can_view_materials: true,
        can_manage_timetable: true,
        can_view_timetable: true,
        can_view_roster: true,
        can_print_reports: true,
        can_view_reports: true,
        can_manage_live_lessons: false,
        can_access_discipline: false,
        can_access_library: false,
        can_access_communication: false,
        can_access_hr_portal: false,
        can_view_notices: false,
        can_view_fees: false,
        can_manage_finance: false,
        can_view_payslips: false,
        can_add_students: false,
        can_manage_pupils: false,
        can_manage_classes: false,
        only_assigned_classes: true,
      }));
      showToast('Applied Standard Academics & Exams preset (Assigned Classes only).');
    } else if (preset === 'read_only') {
      setPrivileges((prev) => ({
        ...prev,
        can_enter_marks: false,
        can_view_grades: true,
        can_configure_exams: false,
        can_manage_report_rows: false,
        can_bulk_upload: false,
        can_manage_online_exams: false,
        can_take_online_exams: true,
        can_use_ai: false,
        can_manage_attendance: false,
        can_view_attendance: true,
        can_manage_syllabus: false,
        can_view_syllabus: true,
        can_manage_materials: false,
        can_view_materials: true,
        can_manage_timetable: false,
        can_view_timetable: true,
        can_manage_classes: false,
        can_view_roster: true,
        can_print_reports: false,
        can_view_reports: true,
        can_manage_live_lessons: false,
        can_access_discipline: false,
        can_access_library: false,
        can_access_communication: false,
        can_access_hr_portal: false,
        can_view_notices: false,
        can_view_fees: false,
        can_manage_finance: false,
        can_view_payslips: false,
        can_add_students: false,
        can_manage_pupils: false,
        only_assigned_classes: true,
      }));
      showToast('Applied Read-Only / Observer preset: Editing and marking restricted.');
    } else if (preset === 'no_exams') {
      setPrivileges((prev) => ({
        ...prev,
        can_enter_marks: false,
        can_view_grades: true,
        can_configure_exams: false,
        can_manage_report_rows: false,
        can_bulk_upload: false,
        can_manage_online_exams: false,
        can_take_online_exams: true,
        can_use_ai: false,
        can_manage_attendance: true,
        can_view_attendance: true,
        can_manage_syllabus: true,
        can_view_syllabus: true,
        can_manage_materials: true,
        can_view_materials: true,
        can_manage_timetable: false,
        can_view_timetable: true,
        can_manage_classes: false,
        can_view_roster: true,
        can_print_reports: false,
        can_view_reports: true,
        can_manage_live_lessons: false,
        can_access_discipline: false,
        can_access_library: false,
        can_access_communication: false,
        can_access_hr_portal: false,
        can_view_notices: false,
        can_view_fees: false,
        can_manage_finance: false,
        can_view_payslips: false,
        can_add_students: false,
        can_manage_pupils: false,
        only_assigned_classes: true,
      }));
      showToast('Applied Exam & Marks Restricted preset: Gradebook locked.');
    } else if (preset === 'attendance_only') {
      setPrivileges((prev) => ({
        ...prev,
        can_enter_marks: false,
        can_view_grades: false,
        can_configure_exams: false,
        can_manage_report_rows: false,
        can_bulk_upload: false,
        can_manage_online_exams: false,
        can_take_online_exams: false,
        can_use_ai: false,
        can_manage_attendance: true,
        can_view_attendance: true,
        can_manage_syllabus: false,
        can_view_syllabus: false,
        can_manage_materials: false,
        can_view_materials: false,
        can_manage_timetable: false,
        can_view_timetable: true,
        can_manage_classes: false,
        can_view_roster: true,
        can_print_reports: false,
        can_view_reports: false,
        can_manage_live_lessons: false,
        can_access_discipline: false,
        can_access_library: false,
        can_access_communication: false,
        can_access_hr_portal: false,
        can_view_notices: false,
        can_view_fees: false,
        can_manage_finance: false,
        can_view_payslips: false,
        can_add_students: false,
        can_manage_pupils: false,
        only_assigned_classes: true,
      }));
      showToast('Applied Attendance Only preset.');
    }
  };

  const handleResetDefaults = () => {
    setShowResetConfirmModal(true);
  };

  const handleSave = () => {
    if (!canAdmin) {
      setErrorMessage('Administrative authority required to configure teacher permissions.');
      return;
    }
    setErrorMessage(null);
    dbStore.updateTeacherPrivileges(teacher.teacher_id, privileges);
    showToast(`Access and permissions successfully updated for ${teacher.first_name} ${teacher.last_name}.`);
    setTimeout(() => {
      onUpdated();
      onClose();
    }, 700);
  };

  interface PermissionDef {
    key: keyof UserPrivileges;
    title: string;
    description: string;
    category: 'Academics & Exams' | 'Optional Modules' | 'Accounts & Admin' | 'Scope';
    icon: React.ReactNode;
    isRestrictionNotice?: boolean;
    isInverted?: boolean; // If true, enabled state means restriction is on
  }

  const permissionsList: PermissionDef[] = [
    // Academics & Exams
    {
      key: 'can_enter_marks',
      title: 'Enter & Save Student Marks',
      description: 'Allows teacher to input continuous assessment scores, test marks, and enter report card remarks.',
      category: 'Academics & Exams',
      icon: <Award className="w-4 h-4 text-indigo-600" />,
    },
    {
      key: 'can_view_grades',
      title: 'View Gradebook & Performance Records',
      description: 'Allows teacher to view class scores, terminal summaries, and grade breakdowns.',
      category: 'Academics & Exams',
      icon: <Eye className="w-4 h-4 text-blue-600" />,
    },
    {
      key: 'can_manage_report_rows',
      title: 'Add & Remove Report Card Rows (Per Period)',
      description: 'Allows teacher to add or remove report card test rows and subject rows depending on tests written in that period.',
      category: 'Academics & Exams',
      icon: <Edit3 className="w-4 h-4 text-emerald-600" />,
    },
    {
      key: 'can_configure_exams',
      title: 'Configure Exam Columns & Max Marks',
      description: 'Allows teacher to add or adjust test columns (Test 1, Midterm, Quiz) and test weighting.',
      category: 'Academics & Exams',
      icon: <Edit3 className="w-4 h-4 text-purple-600" />,
    },
    {
      key: 'can_bulk_upload',
      title: 'Bulk Marks & Results Upload Hub',
      description: 'Allows teacher to access the spreadsheet import hub to batch upload marks from Excel/CSV files.',
      category: 'Academics & Exams',
      icon: <Upload className="w-4 h-4 text-emerald-600" />,
    },
    {
      key: 'can_manage_online_exams',
      title: 'Create & Mark Online CBT Exams',
      description: 'Allows teacher to create online exams, set questions, mark short answers, and sync scores to gradebook.',
      category: 'Academics & Exams',
      icon: <Laptop className="w-4 h-4 text-indigo-600" />,
    },
    {
      key: 'can_take_online_exams',
      title: 'Preview CBT Exam Sitting',
      description: 'Allows teacher to preview and test the student CBT examination portal.',
      category: 'Academics & Exams',
      icon: <Laptop className="w-4 h-4 text-slate-600" />,
    },
    {
      key: 'can_manage_attendance',
      title: 'Take Daily Roll Call Attendance',
      description: 'Allows teacher to take roll call, mark present/absent/late, and submit daily attendance records.',
      category: 'Academics & Exams',
      icon: <CalendarCheck className="w-4 h-4 text-emerald-600" />,
    },
    {
      key: 'can_view_attendance',
      title: 'View Daily Attendance Logs',
      description: 'Allows teacher to inspect attendance history and learner presence statistics.',
      category: 'Academics & Exams',
      icon: <Eye className="w-4 h-4 text-emerald-600" />,
    },
    {
      key: 'can_manage_syllabus',
      title: 'Manage Syllabus Focus & Study Notes',
      description: 'Allows teacher to add, edit, and publish syllabus focus topics, learning objectives, and lesson guides.',
      category: 'Academics & Exams',
      icon: <BookOpen className="w-4 h-4 text-purple-600" />,
    },
    {
      key: 'can_view_syllabus',
      title: 'View Syllabus Curriculum Topics',
      description: 'Allows teacher to view MoE Zambia curriculum, Jolly Phonics, and competency goals.',
      category: 'Academics & Exams',
      icon: <Eye className="w-4 h-4 text-purple-600" />,
    },
    {
      key: 'can_manage_materials',
      title: 'Upload Study Notes & Homework',
      description: 'Allows teacher to upload curriculum PDFs, assign homework, and review student homework submissions.',
      category: 'Academics & Exams',
      icon: <FileText className="w-4 h-4 text-amber-600" />,
    },
    {
      key: 'can_view_materials',
      title: 'View Learning Materials Repository',
      description: 'Allows teacher to access and download published learning materials and study guides.',
      category: 'Academics & Exams',
      icon: <Eye className="w-4 h-4 text-amber-600" />,
    },
    {
      key: 'can_view_roster',
      title: 'View Class Roster & Student Profiles',
      description: 'Allows teacher to view the enrolled student roster, admission numbers, and contact records.',
      category: 'Academics & Exams',
      icon: <Users className="w-4 h-4 text-cyan-600" />,
    },
    {
      key: 'can_manage_timetable',
      title: 'Manage & Schedule Weekly Timetable',
      description: 'Allows teacher to allocate lesson periods, room assignments, and generate timetables.',
      category: 'Academics & Exams',
      icon: <Clock className="w-4 h-4 text-blue-600" />,
    },
    {
      key: 'can_view_timetable',
      title: 'View Weekly Period Timetables',
      description: 'Allows teacher to inspect weekly daily lesson schedule and period times.',
      category: 'Academics & Exams',
      icon: <Eye className="w-4 h-4 text-blue-600" />,
    },
    {
      key: 'can_print_reports',
      title: 'Generate & Print Terminal Report Cards',
      description: 'Allows teacher to produce official PDF terminal report cards and print student scholastic reports.',
      category: 'Academics & Exams',
      icon: <Printer className="w-4 h-4 text-slate-700" />,
    },
    {
      key: 'can_view_reports',
      title: 'View Terminal Scholastic Reports',
      description: 'Allows teacher to preview terminal report card summaries and academic rankings.',
      category: 'Academics & Exams',
      icon: <FileText className="w-4 h-4 text-slate-700" />,
    },

    // Optional Non-Academic Modules (Hidden unless Enabled)
    {
      key: 'can_manage_live_lessons',
      title: 'Live Video Lessons & Whiteboard',
      description: 'Hidden by default. Grant permission for this teacher to host live video lessons and whiteboard sessions.',
      category: 'Optional Modules',
      icon: <Video className="w-4 h-4 text-indigo-600" />,
    },
    {
      key: 'can_access_discipline',
      title: 'Conduct & Discipline Management',
      description: 'Hidden by default. Grant permission to log and inspect student conduct & disciplinary cases.',
      category: 'Optional Modules',
      icon: <Scale className="w-4 h-4 text-amber-600" />,
    },
    {
      key: 'can_access_library',
      title: 'School Library & Book Loans',
      description: 'Hidden by default. Grant permission to view the school library catalog and manage book loans.',
      category: 'Optional Modules',
      icon: <BookMarked className="w-4 h-4 text-emerald-600" />,
    },
    {
      key: 'can_access_communication',
      title: 'Communication Suite (SMS, Email & Chat)',
      description: 'Hidden by default. Grant permission to access Bulk SMS, Email, messaging, polls, and tasks.',
      category: 'Optional Modules',
      icon: <MessageSquare className="w-4 h-4 text-sky-600" />,
    },
    {
      key: 'can_access_hr_portal',
      title: 'HR Profile & Leave Self-Service',
      description: 'Hidden by default. Grant permission to access HR self-service profile and leave applications.',
      category: 'Optional Modules',
      icon: <Briefcase className="w-4 h-4 text-blue-600" />,
    },
    {
      key: 'can_view_notices',
      title: 'Notice Board & Announcements',
      description: 'Hidden by default. Grant permission to view and post institutional notice board circulars.',
      category: 'Optional Modules',
      icon: <Bell className="w-4 h-4 text-indigo-600" />,
    },
    {
      key: 'can_use_ai',
      title: 'Authorize AI Syllabus Study Notes',
      description: 'Admin-only by default. Grant this teacher explicit permission to use the AI syllabus study notes generator.',
      category: 'Optional Modules',
      icon: <Sparkles className="w-4 h-4 text-purple-600" />,
    },

    // Accounts & Admin-Reserved
    {
      key: 'can_view_fees',
      title: 'View Pupil Fee Balances & Fee-Lock Status (Accounts)',
      description: 'Reserved for Accounts/Admin. Enable explicitly to show Fee Status, Fee Ledger badges, and Fee-Balance Locks.',
      category: 'Accounts & Admin',
      icon: <CreditCard className="w-4 h-4 text-amber-600" />,
    },
    {
      key: 'can_manage_finance',
      title: 'Record Fee Payments & Accounts Hub',
      description: 'Reserved for Accounts/Admin. Enable explicitly to allow recording fee payments and printing receipts.',
      category: 'Accounts & Admin',
      icon: <Banknote className="w-4 h-4 text-emerald-700" />,
    },
    {
      key: 'can_view_payslips',
      title: 'View My Payslips & Payroll Statements (Accounts)',
      description: 'Reserved for Accounts/Admin. Enable explicitly to expose the Payslips tab inside HR Portal.',
      category: 'Accounts & Admin',
      icon: <Receipt className="w-4 h-4 text-blue-700" />,
    },
    {
      key: 'can_add_students',
      title: 'Enroll New Pupils & Bulk Pupil Import (Admin)',
      description: 'Admin-only by default. Enable explicitly to allow this teacher to enroll new pupils or import pupil rosters.',
      category: 'Accounts & Admin',
      icon: <UserPlus className="w-4 h-4 text-indigo-600" />,
    },
    {
      key: 'can_manage_pupils',
      title: 'Edit & Delete Pupil Master Records (Admin)',
      description: 'Admin-only by default. Enable explicitly to allow modifying or deleting pupil profile records.',
      category: 'Accounts & Admin',
      icon: <Users className="w-4 h-4 text-rose-600" />,
    },
    {
      key: 'can_manage_classes',
      title: 'Manage Class Cohorts & Batches (Admin)',
      description: 'Admin-only by default. Allows configuring classroom rooms, cohort details, and academic streams.',
      category: 'Accounts & Admin',
      icon: <Layers className="w-4 h-4 text-cyan-600" />,
    },

    // Scope Isolation
    {
      key: 'only_assigned_classes',
      title: 'Strict Class Isolation (Assigned Classes Only)',
      description: 'When enabled, this teacher can ONLY view and grade students in classes specifically allocated to them. They cannot access other classes.',
      category: 'Scope',
      icon: <ShieldAlert className="w-4 h-4 text-amber-600" />,
      isRestrictionNotice: true,
      isInverted: true,
    },
  ];

  const filteredList =
    activeCategory === 'all'
      ? permissionsList
      : permissionsList.filter((p) => p.category.toLowerCase() === activeCategory.toLowerCase());

  // Count active vs restricted
  const activeCount = permissionsList.filter((p) => {
    if (p.isInverted) return !privileges[p.key];
    return !!privileges[p.key];
  }).length;
  const restrictedCount = permissionsList.length - activeCount;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl my-6 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-400/20 text-indigo-200 border border-indigo-400/30 font-mono">
                  Administrative Access Control
                </span>
                <span className="text-xs text-slate-300">·</span>
                <span className="text-xs text-slate-300">
                  User: <strong className="text-white font-mono">@{teacherUser?.username || 'teacher'}</strong>
                </span>
              </div>
              <h2 className="text-lg font-bold text-white mt-0.5">
                Restrict Access, Views &amp; Permissions: {teacher.first_name} {teacher.last_name}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Teacher Info & Assigned Scope Ribbon */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-4 text-slate-600">
            <div>
              <span className="text-slate-400 font-medium">Department:</span>{' '}
              <strong className="text-slate-800">{teacher.subject}</strong>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Qualification:</span>{' '}
              <span className="text-slate-700">{teacher.qualification || 'M.Sc. Education'}</span>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Section Division:</span>{' '}
              <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px] uppercase">
                {teacher.section_division === 'ALL'
                  ? 'All Sections'
                  : teacher.section_division ||
                    (dbStore.getTeacherAssignedDivisions(teacher.teacher_id).join(', ') || 'Unassigned')}
              </span>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Assigned Classes:</span>{' '}
              <span className="font-semibold text-indigo-700">
                {assignedClasses.length > 0
                  ? assignedClasses.map((c) => `${c.class_name} ${c.section}`).join(', ')
                  : 'All Campus Classes (No Specific Allocation)'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 border ${
                restrictedCount === 0
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {restrictedCount === 0 ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Full Access ({activeCount} Active)</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                  <span>{restrictedCount} Permissions Restricted</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* Toast & Error */}
        {toastMessage && (
          <div className="mx-6 mt-3 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{toastMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="mx-6 mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{errorMessage}</span>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {/* Quick Preset Buttons */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>1-Click Restriction Presets</span>
              </label>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="text-xs text-slate-500 hover:text-indigo-600 flex items-center gap-1 cursor-pointer font-medium"
                title="Restore default permissions for teachers"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Institutional Defaults</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              <button
                type="button"
                onClick={() => applyPreset('full')}
                className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-900 text-left transition text-xs flex flex-col justify-between cursor-pointer"
              >
                <div className="font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span>Full Teaching</span>
                </div>
                <p className="text-[10px] text-emerald-700 mt-1">Academics + optional modules (accounts excluded)</p>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('standard')}
                className="p-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/70 text-indigo-900 text-left transition text-xs flex flex-col justify-between cursor-pointer"
              >
                <div className="font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                  <span>Standard Academic</span>
                </div>
                <p className="text-[10px] text-indigo-700 mt-1">Academics &amp; Exams only (Assigned classes)</p>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('read_only')}
                className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 text-amber-900 text-left transition text-xs flex flex-col justify-between cursor-pointer"
              >
                <div className="font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  <span>Read-Only Observer</span>
                </div>
                <p className="text-[10px] text-amber-700 mt-1">View grades, notes &amp; roster; no score entry</p>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('no_exams')}
                className="p-2.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100/70 text-rose-900 text-left transition text-xs flex flex-col justify-between cursor-pointer"
              >
                <div className="font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  <span>Exam Restricted</span>
                </div>
                <p className="text-[10px] text-rose-700 mt-1">Mark entry &amp; online exam authoring blocked</p>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('attendance_only')}
                className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-left transition text-xs flex flex-col justify-between cursor-pointer"
              >
                <div className="font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" />
                  <span>Attendance Only</span>
                </div>
                <p className="text-[10px] text-slate-600 mt-1">Roll call only; all other modules restricted</p>
              </button>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs border-b border-slate-100">
            {[
              { id: 'all', label: 'All Permissions' },
              { id: 'Academics & Exams', label: 'Academics & Exams' },
              { id: 'Optional Modules', label: 'Optional Modules' },
              { id: 'Accounts & Admin', label: 'Accounts & Admin-Reserved' },
              { id: 'Scope', label: 'Scope Isolation' },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeCategory === cat.id
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Permission Items Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredList.map((perm) => {
              const rawValue = !!privileges[perm.key];
              const isAllowed = perm.isInverted ? !rawValue : rawValue;

              return (
                <div
                  key={perm.key}
                  className={`rounded-xl border p-4 transition-all flex items-start justify-between gap-3 ${
                    perm.isRestrictionNotice && rawValue
                      ? 'bg-amber-50/80 border-amber-300 ring-1 ring-amber-200'
                      : isAllowed
                      ? 'bg-white border-slate-200 shadow-2xs hover:border-slate-300'
                      : 'bg-slate-50/90 border-slate-200 opacity-75'
                  }`}
                >
                  <div className="flex items-start space-x-3">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isAllowed ? 'bg-indigo-50 border border-indigo-100' : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {perm.icon}
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <h4 className="text-xs font-bold text-slate-900">{perm.title}</h4>
                        <span
                          className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                            perm.isRestrictionNotice
                              ? rawValue
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-600'
                              : isAllowed
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {perm.isRestrictionNotice
                            ? rawValue
                              ? 'Isolation Active'
                              : 'All Classes'
                            : isAllowed
                            ? 'Authorized'
                            : 'Restricted'}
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
                    onClick={() => handleToggle(perm.key)}
                    className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none mt-0.5 ${
                      rawValue ? (perm.isRestrictionNotice ? 'bg-amber-600' : 'bg-indigo-600') : 'bg-slate-300'
                    }`}
                    aria-pressed={rawValue}
                    title={rawValue ? 'Click to disable' : 'Click to enable'}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        rawValue ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500">
            Changes take effect immediately upon saving.
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Save Teacher Restrictions</span>
            </button>
          </div>
        </div>
      </div>

      <AdminPasswordConfirmModal
        isOpen={showResetConfirmModal}
        title={`Reset Permissions for ${teacher.first_name} ${teacher.last_name}`}
        description="This restores this teacher's permissions back to the standard institutional defaults."
        confirmLabel="Reset Permissions"
        onClose={() => setShowResetConfirmModal(false)}
        onVerified={() => {
          dbStore.resetTeacherPrivilegesToDefault(teacher.teacher_id);
          const fresh = dbStore.getTeacherPrivileges(teacher.teacher_id);
          setPrivileges(fresh);
          showToast('Reset to institutional school defaults for Teachers.');
        }}
      />
    </div>
  );
};
