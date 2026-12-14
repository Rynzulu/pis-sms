import React, { useState } from 'react';
import {
  X,
  Check,
  AlertTriangle,
  Crown,
  Lock,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { User as UserType, UserRole, UserPrivileges } from '../../types';
import {
  SUPERADMIN_DEFAULT_PRIVILEGES,
  ADMIN_DEFAULT_PRIVILEGES,
  HEADTEACHER_DEFAULT_PRIVILEGES,
  DEPUTY_HEADTEACHER_DEFAULT_PRIVILEGES,
  SENIOR_TEACHER_DEFAULT_PRIVILEGES,
  TEACHER_DEFAULT_PRIVILEGES,
  STUDENT_DEFAULT_PRIVILEGES,
  PARENT_DEFAULT_PRIVILEGES,
} from '../../data/initialData';
import { useAuth } from '../../context/AuthContext';

interface EditUserPrivilegesModalProps {
  user: UserType;
  onClose: () => void;
  onUpdated: () => void;
}

export const EditUserPrivilegesModal: React.FC<EditUserPrivilegesModalProps> = ({
  user,
  onClose,
  onUpdated,
}) => {
  const { currentUser } = useAuth();
  const isSuperadmin = currentUser?.role === 'superadmin';
  const isAdmin =
    currentUser?.role === 'admin' ||
    currentUser?.role === 'headteacher' ||
    currentUser?.role === 'deputy_headteacher';
  const canAssign =
    isSuperadmin ||
    dbStore.canUserAssignPrivileges(currentUser) ||
    (isAdmin && user.role !== 'superadmin' && user.role !== 'admin');

  const currentPrivs = dbStore.getUserPrivileges(user.id);
  const [role, setRole] = useState<UserRole>(user.role);
  const [privileges, setPrivileges] = useState<UserPrivileges>({ ...currentPrivs });
  const [notification, setNotification] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const togglePrivilege = (key: keyof UserPrivileges) => {
    if (!canAssign) return;
    setPrivileges((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const applyPreset = (presetRole: UserRole) => {
    if (!canAssign) return;
    if (presetRole === 'superadmin') {
      setPrivileges({ ...SUPERADMIN_DEFAULT_PRIVILEGES });
    } else if (presetRole === 'admin') {
      setPrivileges({ ...ADMIN_DEFAULT_PRIVILEGES });
    } else if (presetRole === 'headteacher') {
      setPrivileges({ ...HEADTEACHER_DEFAULT_PRIVILEGES });
    } else if (presetRole === 'deputy_headteacher') {
      setPrivileges({ ...DEPUTY_HEADTEACHER_DEFAULT_PRIVILEGES });
    } else if (presetRole === 'senior_teacher') {
      setPrivileges({ ...SENIOR_TEACHER_DEFAULT_PRIVILEGES });
    } else if (presetRole === 'teacher') {
      setPrivileges({ ...TEACHER_DEFAULT_PRIVILEGES });
    } else if (presetRole === 'parent') {
      setPrivileges({ ...PARENT_DEFAULT_PRIVILEGES });
    } else {
      setPrivileges({ ...STUDENT_DEFAULT_PRIVILEGES });
    }
    setRole(presetRole);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAssign) {
      setErrorMessage('Administrative authority required to assign or modify user privileges.');
      return;
    }

    setErrorMessage(null);
    dbStore.updateUser(user.id, { role });
    dbStore.updateUserPrivileges(user.id, privileges);
    setNotification(`Privileges for @${user.username} successfully updated.`);
    setTimeout(() => {
      onUpdated();
      onClose();
    }, 1000);
  };

  const permissionItems: {
    key: keyof UserPrivileges;
    title: string;
    description: string;
    category: 'Superadmin' | 'System' | 'Academic' | 'Facilities & Life' | 'Administrative';
    superadminOnly?: boolean;
    adminOnlyCaution?: boolean;
  }[] = [
    {
      key: 'can_manage_all_schools',
      title: 'Manage All Schools & Global Enterprise Campuses',
      description: 'Full multi-school master management authority: switch between all schools, configure global system settings, and create new campuses. (Strictly Superadmin only)',
      category: 'Superadmin',
      superadminOnly: true,
    },
    {
      key: 'can_assign_privileges',
      title: 'Assign System Privileges to Other Users',
      description: 'Full authority to configure and grant permissions and role rights to all administrators, teachers, and staff. (Strictly Superadmin only)',
      category: 'Superadmin',
      superadminOnly: true,
    },
    {
      key: 'can_manage_meal_cards',
      title: 'Cafeteria & Meal Cards Management',
      description: 'Issue student meal passes, manage dining hall meal plans, verify dietary allergies, and operate scanning lines.',
      category: 'Facilities & Life',
    },
    {
      key: 'can_manage_hostel',
      title: 'Hostel & Boarding House Administration',
      description: 'Manage hostel blocks, execute bed and room allocations, authorize exeat gate passes, and conduct night roll calls.',
      category: 'Facilities & Life',
    },
    {
      key: 'can_manage_report_rows',
      title: 'Add & Remove Report Card Rows (Per Period)',
      description: 'Grants Admin permission to add or remove any test row (Test 1, Test 2, End of Term), subject row, or total row on the report card for the tests written in that period.',
      category: 'Academic',
    },
    {
      key: 'can_configure_exams',
      title: 'Configure Test Columns & Exam Weightings',
      description: 'Create/modify continuous assessment test columns (Test 1, Test 2, Quiz), adjust max marks and presets.',
      category: 'System',
    },
    {
      key: 'can_manage_users',
      title: 'Manage User Accounts & Login Credentials',
      description: 'Add new staff and students, edit login credentials, and reset account passwords.',
      category: 'System',
    },
    {
      key: 'can_manage_sections',
      title: 'Create & Manage School Sections (ECE, Primary, Secondary)',
      description: 'Create school divisions, appoint Department Heads (HOD), and assign classes to academic sections.',
      category: 'System',
    },
    {
      key: 'can_graduate_learners',
      title: 'Learner Graduation & Next Grade Promotion',
      description: 'Execute class-wide student promotions to next grade or graduate senior alumni.',
      category: 'Academic',
    },
    {
      key: 'can_manage_timetable',
      title: 'Timetable Scheduling & Lesson Allocation',
      description: 'Create, edit, and publish weekly period timetables, allocate subjects, classrooms, and teachers.',
      category: 'Academic',
    },
    {
      key: 'can_enter_marks',
      title: 'Enter Continuous Assessment & Examination Marks',
      description: 'Input subject scores, continuous assessments, and formulate teacher remarks in master gradebook.',
      category: 'Academic',
    },
    {
      key: 'can_manage_attendance',
      title: 'Record Daily Student Attendance',
      description: 'Conduct roll call and log present, absent, late, or excused statuses for learners.',
      category: 'Academic',
    },
    {
      key: 'can_manage_classes',
      title: 'Edit & Delete Classes & Cohorts',
      description: 'Modify classroom capacities, room numbers, academic streams, or remove obsolete classes.',
      category: 'Academic',
    },
    {
      key: 'can_manage_finance',
      title: 'Tuition Fee Management & Receipt Ledger',
      description: 'Record tuition fee payments, verify balances, and issue official stamped receipts.',
      category: 'Administrative',
    },
    {
      key: 'can_manage_transport',
      title: 'Bus Fleet & Transport Pickup Route Control',
      description: 'Assign student pick-up points, morning/afternoon times, and generate driver boarding manifest.',
      category: 'Administrative',
    },
    {
      key: 'can_view_reports',
      title: 'Generate Official Terminal Report Cards',
      description: 'Compile, preview, edit in-place, and download single and batch multi-page official school report cards.',
      category: 'Administrative',
    },
    {
      key: 'can_manage_online_exams',
      title: 'Online CBT Exams & Question Management',
      description: 'Create computer-based tests, add questions, set answer keys, mark written submissions, and release grades.',
      category: 'Academic',
    },
    {
      key: 'can_take_online_exams',
      title: 'Sit & Submit Online CBT Assessments',
      description: 'Authorizes candidate to access live exam interface, take timed tests, and submit answers.',
      category: 'Academic',
    },
    {
      key: 'can_use_ai',
      title: 'Authorize AI Syllabus Study Notes Generator',
      description: 'Restricted to Administrators by default. Enable explicitly to grant this account access to AI syllabus study notes generation.',
      category: 'Academic',
      adminOnlyCaution: true,
    },
    {
      key: 'can_manage_materials',
      title: 'Manage Learning Materials & Homework',
      description: 'Upload study notes, homework assignments, past papers, and evaluate learner submissions.',
      category: 'Academic',
    },
    {
      key: 'can_view_grades',
      title: 'View Continuous Assessment & Terminal Grades',
      description: 'Authorizes user to view academic marks breakdown, GPA averages, and subject scores.',
      category: 'Academic',
    },
    {
      key: 'can_view_attendance',
      title: 'View Attendance Records & Rates',
      description: 'Authorizes user to review daily attendance history, presence logs, and absence counts.',
      category: 'Academic',
    },
    {
      key: 'can_view_timetable',
      title: 'View Weekly Period Timetables',
      description: 'Authorizes user to inspect lesson schedules, subject rooms, and period times.',
      category: 'Academic',
    },
    {
      key: 'can_view_materials',
      title: 'View & Download Notes & Homework',
      description: 'Authorizes user to browse study resources, download pdfs, and submit homework.',
      category: 'Academic',
    },
    {
      key: 'can_view_fees',
      title: 'View Tuition Invoices & Payment Ledger',
      description: 'Authorizes user/guardian to view school fees invoices, balances, and payment receipts.',
      category: 'Administrative',
    },
    {
      key: 'can_print_reports',
      title: 'Print & Download Official Report Cards',
      description: 'Authorizes candidate or parent to print official terminal scholastic report cards.',
      category: 'Administrative',
    },
    {
      key: 'can_manage_syllabus',
      title: 'Manage Syllabus Focus & Lesson Notes',
      description: 'Authorizes teacher/staff to configure focus topics, learning objectives, and curriculum notes.',
      category: 'Academic',
    },
    {
      key: 'can_view_syllabus',
      title: 'View Syllabus Curriculum Topics',
      description: 'Authorizes user to view syllabus topics and competency outlines.',
      category: 'Academic',
    },
    {
      key: 'can_view_roster',
      title: 'View Enrolled Student Roster Directory',
      description: 'Authorizes instructor to inspect enrolled student lists, admission numbers, and learner profiles.',
      category: 'Academic',
    },
    {
      key: 'can_bulk_upload',
      title: 'Bulk Marks & Pupils Spreadsheet Upload',
      description: 'Authorizes user to access the bulk spreadsheet hub for marks and pupil rosters.',
      category: 'Academic',
    },
    {
      key: 'can_manage_live_lessons',
      title: 'Live Video Lessons & Interactive Whiteboard',
      description: 'Optional module (hidden from Teachers unless enabled). Authorizes hosting live video classes.',
      category: 'Academic',
    },
    {
      key: 'can_access_discipline',
      title: 'Conduct & Discipline Management',
      description: 'Optional module (hidden from Teachers unless enabled). Authorizes logging and viewing conduct cases.',
      category: 'Academic',
    },
    {
      key: 'can_access_library',
      title: 'School Library & Book Loans',
      description: 'Optional module (hidden from Teachers unless enabled). Authorizes accessing library catalog and loans.',
      category: 'Academic',
    },
    {
      key: 'can_access_communication',
      title: 'Communication Suite (SMS, Email, Chat & Tasks)',
      description: 'Optional module (hidden from Teachers unless enabled). Authorizes Bulk SMS, Email, messaging, and polls.',
      category: 'Academic',
    },
    {
      key: 'can_access_hr_portal',
      title: 'HR Profile & Leave Self-Service Portal',
      description: 'Optional module (hidden from Teachers unless enabled). Authorizes HR self-service and leave requests.',
      category: 'Administrative',
    },
    {
      key: 'can_view_payslips',
      title: 'View Staff Payslips & Payroll Statements (Accounts)',
      description: 'Reserved for Accounts/Admin. Enable explicitly to allow viewing personal payslips in HR Portal.',
      category: 'Administrative',
      adminOnlyCaution: true,
    },
    {
      key: 'can_view_notices',
      title: 'Notice Board & Institutional Circulars',
      description: 'Authorizes viewing and posting notice board announcements.',
      category: 'Academic',
    },
    {
      key: 'can_access_bible',
      title: 'Holy Bible Reader (NKJV, ICB & NIrV Versions)',
      description: 'Authorizes learner or user to read the 3 Bible versions (NKJV, International Children’s Bible, and NIrV).',
      category: 'Academic',
    },
    {
      key: 'can_view_moe_books',
      title: 'MoE Zambia Curricula & Approved Books',
      description: 'Authorizes learner to browse grade-compatible MoE Zambia books and curriculum documents.',
      category: 'Academic',
    },
    {
      key: 'can_view_phonics',
      title: 'Jolly Phonics & Reading Games',
      description: 'Authorizes learner to access Jolly Phonics lessons and reading games.',
      category: 'Academic',
    },
    {
      key: 'can_join_live_lessons',
      title: 'Join Live Video Lessons & Whiteboard',
      description: 'Authorizes learner to join live video classrooms and interactive whiteboards.',
      category: 'Academic',
    },
    {
      key: 'can_view_calendar',
      title: 'View School Calendar & Events',
      description: 'Authorizes learner to view term calendar events and dates.',
      category: 'Academic',
    },
    {
      key: 'can_view_profile',
      title: 'View Personal Profile & Boarding Dossier',
      description: 'Authorizes learner to view personal biodata, guardian info, hostel, and transport route.',
      category: 'Academic',
    },
    {
      key: 'can_add_students',
      title: 'Enroll New Pupils & Bulk Pupil Import (Admin)',
      description: 'Reserved for Admin. Enable explicitly to permit enrolling new pupils or importing pupil rosters.',
      category: 'Administrative',
      adminOnlyCaution: true,
    },
    {
      key: 'can_manage_pupils',
      title: 'Edit & Delete Pupil Master Records (Admin)',
      description: 'Reserved for Admin. Enable explicitly to permit editing or deleting pupil biodata.',
      category: 'Administrative',
      adminOnlyCaution: true,
    },
    {
      key: 'only_assigned_classes',
      title: 'Strict Class Isolation (Assigned Classes Only)',
      description: 'Restricts instructor access strictly to classrooms and subjects allocated to them.',
      category: 'Academic',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-3xl my-8 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/20 text-amber-300 rounded-xl border border-amber-400/30">
              <Crown className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <span>Superadmin Role &amp; Privilege Allocation</span>
                <span className="px-2 py-0.5 text-xs bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 font-mono rounded font-semibold">
                  @{user.username}
                </span>
              </h3>
              <p className="text-xs text-slate-300">
                Superadmin exclusively allocates institutional permissions across all leadership, faculty, and student accounts.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Superadmin Authority Banner */}
        {!canAssign && (
          <div className="mx-6 mt-4 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-3">
            <Lock className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <strong>Superadmin Restricted:</strong> Only the Superadmin has the authority to assign or modify privileges for other users. This panel is displayed in read-only mode.
            </div>
          </div>
        )}

        {isSuperadmin && (
          <div className="mx-6 mt-4 p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-xl flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Superadmin Authority Active:</strong> You are managing system-wide privilege allocations. Only you can assign privileges to other users or grant all-school management.
            </span>
          </div>
        )}

        {notification && (
          <div className="mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notification}</span>
          </div>
        )}

        {errorMessage && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="p-6 space-y-5 text-xs max-h-[75vh] overflow-y-auto">
          {/* User Persona & Preset Switcher */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-slate-900 font-bold block text-sm">Security Role &amp; Preset</span>
                <span className="text-[11px] text-slate-500">Apply an official standard baseline or customize individual checkboxes below</span>
              </div>
            </div>

            {/* Presets Grid */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                disabled={!canAssign}
                onClick={() => applyPreset('superadmin')}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-colors cursor-pointer flex items-center gap-1 ${
                  role === 'superadmin' ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-2xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Crown className="w-3.5 h-3.5 text-amber-800" />
                <span>Superadmin</span>
              </button>
              <button
                type="button"
                disabled={!canAssign}
                onClick={() => applyPreset('admin')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  role === 'admin' ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Admin
              </button>
              <button
                type="button"
                disabled={!canAssign}
                onClick={() => applyPreset('headteacher')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  role === 'headteacher' ? 'bg-purple-600 text-white border-purple-600 shadow-2xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Headteacher
              </button>
              <button
                type="button"
                disabled={!canAssign}
                onClick={() => applyPreset('deputy_headteacher')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  role === 'deputy_headteacher' ? 'bg-cyan-700 text-white border-cyan-700 shadow-2xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Deputy Headteacher
              </button>
              <button
                type="button"
                disabled={!canAssign}
                onClick={() => applyPreset('senior_teacher')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  role === 'senior_teacher' ? 'bg-blue-600 text-white border-blue-600 shadow-2xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Senior Teacher / HOD
              </button>
              <button
                type="button"
                disabled={!canAssign}
                onClick={() => applyPreset('teacher')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  role === 'teacher' ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Teacher
              </button>
              <button
                type="button"
                disabled={!canAssign}
                onClick={() => applyPreset('student')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  role === 'student' ? 'bg-slate-700 text-white border-slate-700 shadow-2xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Student
              </button>
              <button
                type="button"
                disabled={!canAssign}
                onClick={() => applyPreset('parent')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  role === 'parent' ? 'bg-amber-600 text-white border-amber-600 shadow-2xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Parent
              </button>
            </div>

            <div className="flex items-center gap-3 pt-3 border-t border-slate-200/80">
              <span className="text-slate-700 font-bold">Assigned Primary Role:</span>
              <select
                disabled={!canAssign}
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
              >
                <option value="superadmin">👑 Superadmin (Full System &amp; All-School Master)</option>
                <option value="admin">🛡️ Administrator (School Operations &amp; Accounts)</option>
                <option value="headteacher">🎓 Headteacher / Principal (Executive Academic Leader)</option>
                <option value="deputy_headteacher">📋 Deputy Headteacher (Academics &amp; Discipline)</option>
                <option value="senior_teacher">📚 Senior Teacher / Head of Department (HOD)</option>
                <option value="teacher">👨‍🏫 Teacher / Faculty Instructor</option>
                <option value="student">🎒 Student Learner</option>
                <option value="parent">👨‍👩‍👧 Parent / Guardian</option>
              </select>
            </div>
          </div>

          {/* Granular Permission Checklist */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                Privilege Matrix Checklist
              </span>
              {canAssign && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const allTrue: UserPrivileges = { ...privileges };
                      permissionItems.forEach((p) => {
                        (allTrue as Record<string, any>)[p.key] = true;
                      });
                      setPrivileges(allTrue);
                    }}
                    className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setPrivileges({})}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              {permissionItems.map((item) => {
                const isChecked = !!privileges[item.key];
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition cursor-pointer ${
                      isChecked
                        ? item.superadminOnly
                          ? 'bg-amber-50/70 border-amber-300'
                          : 'bg-indigo-50/60 border-indigo-200'
                        : 'bg-white border-slate-200 hover:bg-slate-50/70'
                    } ${!canAssign ? 'opacity-80 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canAssign}
                      checked={isChecked}
                      onChange={() => togglePrivilege(item.key)}
                      className="mt-0.5 w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-xs">{item.title}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                            item.category === 'Superadmin'
                              ? 'bg-amber-200 text-amber-900 border border-amber-300'
                              : item.category === 'Facilities & Life'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.category === 'Academic'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {item.category}
                        </span>
                        {item.superadminOnly && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500 text-slate-950">
                            ONLY SUPERADMIN
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              {canAssign
                ? 'Privileges assigned by Superadmin take effect immediately across all school workspaces.'
                : 'Read-only privilege view.'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 cursor-pointer font-medium"
              >
                Close
              </button>
              {canAssign && (
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-md cursor-pointer transition-colors"
                >
                  Save Privileges
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
