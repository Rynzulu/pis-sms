import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Layers,
  Plus,
  Edit2,
  Trash2,
  Users,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  DoorOpen,
  UserCheck,
  ArrowRightLeft,
  CalendarCheck,
  Award,
  X,
  BookOpen,
  Upload,
  Download,
  RotateCcw,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { exportPupilsCsv } from '../../services/pupilsCsv';
import { SchoolClass, AcademicBatch, Student, Teacher, SectionDivision } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { SubjectCombinationsModule } from '../subject/SubjectCombinationsModule';
import { EditStudentModal } from '../modals/EditStudentModal';
import { BulkImportStudentsModal } from '../modals/BulkImportStudentsModal';
import { DeletedClassRecoveryModal } from '../modals/DeletedClassRecoveryModal';

interface ClassBatchManagementModuleProps {
  userRole?: 'teacher' | 'admin';
  onNavigateToAttendance?: (classId: number) => void;
  onNavigateToExams?: (classId: number) => void;
}

export const ClassBatchManagementModule: React.FC<ClassBatchManagementModuleProps> = ({
  userRole = 'teacher',
  onNavigateToAttendance,
  onNavigateToExams,
}) => {
  const { teacherProfile } = useAuth();

  const getScopedClasses = () => {
    if (userRole === 'teacher') {
      return teacherProfile ? dbStore.getTeacherClasses(teacherProfile.teacher_id) : [];
    }
    return dbStore.getClasses();
  };
  const getScopedStudents = () => {
    if (userRole === 'teacher') {
      return teacherProfile ? dbStore.getTeacherStudents(teacherProfile.teacher_id) : [];
    }
    return dbStore.getStudents();
  };

  // State from dbStore
  const [classes, setClasses] = useState<SchoolClass[]>(getScopedClasses);
  const [batches, setBatches] = useState<AcademicBatch[]>(dbStore.getBatches());
  const [teachers, setTeachers] = useState<Teacher[]>(dbStore.getTeachers());
  const [students, setStudents] = useState<Student[]>(getScopedStudents);

  const refreshData = () => {
    setClasses(getScopedClasses());
    setBatches(dbStore.getBatches());
    setTeachers(dbStore.getTeachers());
    setStudents(getScopedStudents());
  };

  useEffect(() => {
    const unsubscribe = dbStore.subscribe(refreshData);
    return () => unsubscribe();
  }, [userRole, teacherProfile?.teacher_id]);

  // View state: 'classes' | 'batches' | 'combinations' | 'transfers'
  const [viewTab, setViewTab] = useState<'classes' | 'batches' | 'combinations' | 'transfers'>('classes');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBatch, setFilterBatch] = useState('all');
  const [filterDivision, setFilterDivision] = useState<'ALL' | SectionDivision>('ALL');
  const [filterShift, setFilterShift] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [onlyMyClasses, setOnlyMyClasses] = useState(false);

  // Student editing, bulk import & deleted class recovery
  const [studentToEdit, setStudentToEdit] = useState<Student | null>(null);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [showDeletedClassRecovery, setShowDeletedClassRecovery] = useState(false);
  const [confirmDeleteClassId, setConfirmDeleteClassId] = useState<number | null>(null);
  const [confirmDeleteBatchId, setConfirmDeleteBatchId] = useState<AcademicBatch['batch_id'] | null>(null);
  const [confirmDeleteStudentId, setConfirmDeleteStudentId] = useState<number | null>(null);

  // Notification
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3500);
  };

  // Class Form Modal State
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [editingClassId, setEditingClassId] = useState<number | null>(null);
  const [classForm, setClassForm] = useState({
    class_name: '',
    section: '',
    batch_name: 'Batch 2025-2026',
    academic_year: '2025-2026',
    room_number: '',
    capacity: 35,
    shift: 'Morning' as 'Morning' | 'Afternoon' | 'Full Day',
    class_teacher_id: teacherProfile?.teacher_id || 1,
    status: 'active' as 'active' | 'archived' | 'upcoming',
    description: '',
  });

  // Batch Form Modal State
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [batchForm, setBatchForm] = useState({
    batch_name: '',
    academic_year: '2025-2026',
    start_date: '2025-09-01',
    end_date: '2026-06-30',
    shift: 'Morning' as 'Morning' | 'Afternoon' | 'Full Day',
    status: 'active' as 'active' | 'graduated' | 'upcoming',
    teacher_in_charge_id: teacherProfile?.teacher_id || 1,
    description: '',
  });

  // Roster / Student management modal for a specific class
  const [selectedClassForRoster, setSelectedClassForRoster] = useState<SchoolClass | null>(null);
  const [targetTransferClassId, setTargetTransferClassId] = useState<number | ''>('');
  const [selectedStudentIdsForTransfer, setSelectedStudentIdsForTransfer] = useState<number[]>([]);

  // Class Subjects modal state
  const [selectedClassForSubjects, setSelectedClassForSubjects] = useState<SchoolClass | null>(null);
  const [newSubjectToAssign, setNewSubjectToAssign] = useState<string>('MATHEMATICS');
  const [newTeacherForSubject, setNewTeacherForSubject] = useState<number>(1);
  const [newSubjectIsElective, setNewSubjectIsElective] = useState<boolean>(false);

  // Open Create Class
  const handleOpenCreateClass = () => {
    setEditingClassId(null);
    setClassForm({
      class_name: '',
      section: '',
      batch_name: batches[0]?.batch_name || 'Batch 2025-2026',
      academic_year: '2025-2026',
      room_number: `Room ${100 + classes.length + 1}`,
      capacity: 35,
      shift: 'Morning',
      class_teacher_id: teacherProfile?.teacher_id || teachers[0]?.teacher_id || 1,
      status: 'active',
      description: '',
    });
    setIsClassModalOpen(true);
  };

  // Open Edit Class
  const handleOpenEditClass = (c: SchoolClass) => {
    setEditingClassId(c.class_id);
    setClassForm({
      class_name: c.class_name,
      section: c.section,
      batch_name: c.batch_name || 'Batch 2025-2026',
      academic_year: c.academic_year || '2025-2026',
      room_number: c.room_number || '',
      capacity: c.capacity || 35,
      shift: c.shift || 'Morning',
      class_teacher_id: c.class_teacher_id || teacherProfile?.teacher_id || 1,
      status: c.status || 'active',
      description: c.description || '',
    });
    setIsClassModalOpen(true);
  };

  // Save Class (Create or Update)
  const handleSaveClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classForm.class_name.trim() || !classForm.section.trim()) {
      showToast('Class name and section are required.', 'error');
      return;
    }

    const teacherObj = teachers.find((t) => t.teacher_id === Number(classForm.class_teacher_id));
    const teacherName = teacherObj ? `${teacherObj.first_name} ${teacherObj.last_name}` : undefined;

    if (editingClassId !== null) {
      // Update
      const res = dbStore.updateClass(editingClassId, {
        class_name: classForm.class_name.trim(),
        section: classForm.section.trim(),
        batch_name: classForm.batch_name,
        academic_year: classForm.academic_year,
        room_number: classForm.room_number.trim(),
        capacity: Number(classForm.capacity) || 35,
        shift: classForm.shift,
        class_teacher_id: Number(classForm.class_teacher_id),
        class_teacher_name: teacherName,
        status: classForm.status,
        description: classForm.description.trim(),
      });
      if (res) {
        showToast(`Class "${classForm.class_name} - ${classForm.section}" updated successfully.`);
      }
    } else {
      // Create — preserve strict division isolation when a teacher creates a stream/class
      const teacherDiv =
        userRole === 'teacher' && teacherProfile
          ? teacherProfile.section_division && teacherProfile.section_division !== 'ALL'
            ? teacherProfile.section_division
            : dbStore.getTeacherAssignedDivisions(teacherProfile.teacher_id)[0]
          : undefined;
      const newClass = dbStore.addClass({
        class_name: classForm.class_name.trim(),
        section: classForm.section.trim(),
        batch_name: classForm.batch_name,
        academic_year: classForm.academic_year,
        room_number: classForm.room_number.trim(),
        capacity: Number(classForm.capacity) || 35,
        shift: classForm.shift,
        class_teacher_id: Number(classForm.class_teacher_id),
        class_teacher_name: teacherName,
        status: classForm.status,
        description: classForm.description.trim(),
        ...(teacherDiv ? { section_division: teacherDiv } : {}),
      });
      showToast(`Class "${newClass.class_name} - ${newClass.section}" created successfully!`);
    }

    setIsClassModalOpen(false);
    refreshData();
  };

  // Delete Class
  const handleDeleteClass = (c: SchoolClass) => {
    const res = dbStore.deleteClass(c.class_id);
    setConfirmDeleteClassId(null);
    showToast(res.message);
    refreshData();
    if (selectedClassForRoster?.class_id === c.class_id) {
      setSelectedClassForRoster(null);
    }
  };

  // Open Create Batch
  const handleOpenCreateBatch = () => {
    setEditingBatchId(null);
    setBatchForm({
      batch_name: '',
      academic_year: '2025-2026',
      start_date: '2025-09-01',
      end_date: '2026-06-30',
      shift: 'Morning',
      status: 'active',
      teacher_in_charge_id: teacherProfile?.teacher_id || teachers[0]?.teacher_id || 1,
      description: '',
    });
    setIsBatchModalOpen(true);
  };

  // Open Edit Batch
  const handleOpenEditBatch = (b: AcademicBatch) => {
    setEditingBatchId(b.batch_id);
    setBatchForm({
      batch_name: b.batch_name,
      academic_year: b.academic_year,
      start_date: b.start_date || '2025-09-01',
      end_date: b.end_date || '2026-06-30',
      shift: b.shift,
      status: b.status,
      teacher_in_charge_id: b.teacher_in_charge_id || teacherProfile?.teacher_id || 1,
      description: b.description || '',
    });
    setIsBatchModalOpen(true);
  };

  // Save Batch (Create or Update)
  const handleSaveBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchForm.batch_name.trim() || !batchForm.academic_year.trim()) {
      showToast('Batch name and academic year are required.', 'error');
      return;
    }

    const teacherObj = teachers.find((t) => t.teacher_id === Number(batchForm.teacher_in_charge_id));
    const teacherName = teacherObj ? `${teacherObj.first_name} ${teacherObj.last_name}` : undefined;

    if (editingBatchId !== null) {
      const res = dbStore.updateBatch(editingBatchId, {
        batch_name: batchForm.batch_name.trim(),
        academic_year: batchForm.academic_year.trim(),
        start_date: batchForm.start_date,
        end_date: batchForm.end_date,
        shift: batchForm.shift,
        status: batchForm.status,
        teacher_in_charge_id: Number(batchForm.teacher_in_charge_id),
        teacher_name: teacherName,
        description: batchForm.description.trim(),
      });
      if (res) {
        showToast(`Batch "${batchForm.batch_name}" successfully updated.`);
      }
    } else {
      const newB = dbStore.addBatch({
        batch_name: batchForm.batch_name.trim(),
        academic_year: batchForm.academic_year.trim(),
        start_date: batchForm.start_date,
        end_date: batchForm.end_date,
        shift: batchForm.shift,
        status: batchForm.status,
        teacher_in_charge_id: Number(batchForm.teacher_in_charge_id),
        teacher_name: teacherName,
        description: batchForm.description.trim(),
        class_ids: [],
      });
      showToast(`New Batch "${newB.batch_name}" created successfully!`);
    }

    setIsBatchModalOpen(false);
    refreshData();
  };

  // Delete Batch
  const handleDeleteBatch = (b: AcademicBatch) => {
    const res = dbStore.deleteBatch(b.batch_id);
    setConfirmDeleteBatchId(null);
    showToast(res.message);
    refreshData();
  };

  // Handle Transfer Students
  const handleExecuteTransfer = () => {
    if (!targetTransferClassId) {
      showToast('Please select a destination class.', 'error');
      return;
    }
    if (selectedStudentIdsForTransfer.length === 0) {
      showToast('Please select at least one student to transfer.', 'error');
      return;
    }

    const targetClass = classes.find((c) => c.class_id === Number(targetTransferClassId));
    dbStore.transferStudentsBatch(selectedStudentIdsForTransfer, Number(targetTransferClassId));
    showToast(
      `Transferred ${selectedStudentIdsForTransfer.length} student(s) to ${targetClass?.class_name} (${targetClass?.section}).`
    );
    setSelectedStudentIdsForTransfer([]);
    setTargetTransferClassId('');
    refreshData();
    if (selectedClassForRoster) {
      const updated = dbStore.getClassById(selectedClassForRoster.class_id);
      setSelectedClassForRoster(updated || null);
    }
  };

  // Filtered Classes
  const filteredClasses = classes.filter((c) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      c.class_name.toLowerCase().includes(q) ||
      c.section.toLowerCase().includes(q) ||
      (c.batch_name && c.batch_name.toLowerCase().includes(q)) ||
      (c.class_teacher_name && c.class_teacher_name.toLowerCase().includes(q)) ||
      (c.room_number && c.room_number.toLowerCase().includes(q));

    const matchesBatch = filterBatch === 'all' || c.batch_name === filterBatch;
    const matchesDiv = filterDivision === 'ALL' || dbStore.getClassDivision(c) === filterDivision;
    const matchesShift = filterShift === 'all' || c.shift === filterShift;
    const matchesStatus = filterStatus === 'all' || c.status === filterStatus;
    const matchesTeacher =
      !onlyMyClasses || (teacherProfile && c.class_teacher_id === teacherProfile.teacher_id);

    return matchesSearch && matchesBatch && matchesDiv && matchesShift && matchesStatus && matchesTeacher;
  });

  // Filtered Batches
  const filteredBatches = batches.filter((b) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      b.batch_name.toLowerCase().includes(q) ||
      b.academic_year.toLowerCase().includes(q) ||
      (b.teacher_name && b.teacher_name.toLowerCase().includes(q)) ||
      (b.description && b.description.toLowerCase().includes(q));

    const matchesShift = filterShift === 'all' || b.shift === filterShift;
    const matchesStatus = filterStatus === 'all' || b.status === filterStatus;

    return matchesSearch && matchesShift && matchesStatus;
  });

  // KPI Calculations
  const totalStudentsEnrolled = classes.reduce((sum, c) => sum + (c.total_students || 0), 0);
  const totalCapacity = classes.reduce((sum, c) => sum + (c.capacity || 0), 0);
  const utilizationRate = totalCapacity > 0 ? Math.round((totalStudentsEnrolled / totalCapacity) * 100) : 0;
  const activeBatchesCount = batches.filter((b) => b.status === 'active').length;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs transition-all shadow-sm ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-600 ml-4 cursor-pointer"
          >
            &times;
          </button>
        </div>
      )}

      {/* Top Banner / Hero */}
      <div className="p-6 bg-gradient-to-r from-indigo-900 via-indigo-850 to-slate-900 rounded-2xl text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-800/80 text-indigo-200 text-[11px] font-semibold mb-2 border border-indigo-700/50">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Academic Cohort &amp; Stream Architecture</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Class &amp; Batch Management
          </h2>
          <p className="text-xs text-indigo-200/80 mt-1 max-w-2xl leading-relaxed">
            Create, configure, and edit academic grades, division sections, and student cohort batches.
            Changes immediately synchronize to the attendance registry and examination marks entry.
          </p>
        </div>

        {/* Action Buttons - Admin Only */}
        {userRole === 'admin' && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleOpenCreateClass}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer hover:shadow"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Class</span>
            </button>
            <button
              onClick={handleOpenCreateBatch}
              className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs font-semibold transition-all cursor-pointer"
            >
              <Layers className="w-4 h-4 text-indigo-300" />
              <span>New Batch / Cohort</span>
            </button>
          </div>
        )}
      </div>

      {/* Metric Cards Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Academic Classes</span>
            <GraduationCap className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono">{classes.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {classes.filter((c) => c.status === 'active').length} active streams
          </div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Batches / Cohorts</span>
            <Layers className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono">{batches.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">{activeBatchesCount} active academic years</div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Enrolled Students</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono">{totalStudentsEnrolled}</div>
          <div className="text-[11px] text-slate-500 mt-1">Across all class divisions</div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Seat Capacity</span>
            <DoorOpen className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono">{utilizationRate}%</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {totalStudentsEnrolled} / {totalCapacity} desks filled
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            onClick={() => setViewTab('classes')}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              viewTab === 'classes'
                ? 'bg-white text-indigo-950 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="w-4 h-4 text-indigo-600" />
            <span>Classes &amp; Sections ({classes.length})</span>
          </button>

          <button
            onClick={() => setViewTab('batches')}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              viewTab === 'batches'
                ? 'bg-white text-indigo-950 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4 text-purple-600" />
            <span>Academic Batches &amp; Cohorts ({batches.length})</span>
          </button>

          <button
            onClick={() => setViewTab('combinations')}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              viewTab === 'combinations'
                ? 'bg-white text-indigo-950 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span>Subject Combination Batches</span>
            <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] rounded font-mono font-bold">New</span>
          </button>

          <button
            onClick={() => setViewTab('transfers')}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              viewTab === 'transfers'
                ? 'bg-white text-indigo-950 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowRightLeft className="w-4 h-4 text-emerald-600" />
            <span>Student Reallocation &amp; Transfers</span>
          </button>
        </div>

        {/* Quick Filter toggle for Instructor */}
        {teacherProfile && (
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer self-start sm:self-auto bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200">
            <input
              type="checkbox"
              checked={onlyMyClasses}
              onChange={(e) => setOnlyMyClasses(e.target.checked)}
              className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5"
            />
            <span>Filter to My Assigned Classes</span>
          </label>
        )}
      </div>

      {/* Filter Bar */}
      <div className="p-4 bg-white rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              viewTab === 'classes'
                ? 'Search by class name, section, room, or teacher...'
                : 'Search batches, academic year, notes...'
            }
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewTab === 'classes' && (
            <>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Section:</span>
                <select
                  value={filterDivision}
                  onChange={(e) => setFilterDivision(e.target.value as 'ALL' | SectionDivision)}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                >
                  <option value="ALL">All Sections</option>
                  <option value="ECE">ECE</option>
                  <option value="PRIMARY">Primary</option>
                  <option value="SECONDARY">Secondary</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Batch:</span>
                <select
                  value={filterBatch}
                  onChange={(e) => setFilterBatch(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="all">All Batches</option>
                  {batches.map((b) => (
                    <option key={b.batch_id} value={b.batch_name}>
                      {b.batch_name}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Shift:</span>
            <select
              value={filterShift}
              onChange={(e) => setFilterShift(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Shifts</option>
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Full Day">Full Day</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Status:</span>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="archived">Archived / Past</option>
              <option value="upcoming">Upcoming</option>
            </select>
          </div>
        </div>
      </div>

      {/* ==================== VIEW TAB 1: CLASSES ==================== */}
      {viewTab === 'classes' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 font-medium">
              Showing {filteredClasses.length} of {classes.length} academic classes
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {userRole === 'admin' && (
                <button
                  type="button"
                  onClick={() => setShowDeletedClassRecovery(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Recover Deleted Class</span>
                </button>
              )}
              <button
                onClick={handleOpenCreateClass}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Class / Section</span>
              </button>
            </div>
          </div>

          {filteredClasses.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-slate-200 space-y-3">
              <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
              <h4 className="text-sm font-bold text-slate-700">No classes found</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                No classes match your current search and filter criteria. You can create a new class
                or reset your filters.
              </p>
              <button
                onClick={handleOpenCreateClass}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-500 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Class</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredClasses.map((c) => {
                const enrolled = c.total_students || 0;
                const capacity = c.capacity || 35;
                const pct = Math.round((enrolled / capacity) * 100);
                const isOverCapacity = enrolled > capacity;

                return (
                  <div
                    key={c.class_id}
                    className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs hover:border-indigo-300 hover:shadow-sm transition-all flex flex-col justify-between"
                  >
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {(() => {
                            const clsDiv = dbStore.getClassDivision(c);
                            return (
                              <span
                                className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${
                                  clsDiv === 'ECE'
                                    ? 'bg-pink-50 text-pink-700 border-pink-200'
                                    : clsDiv === 'PRIMARY'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-blue-50 text-blue-800 border-blue-200'
                                }`}
                              >
                                {clsDiv}
                              </span>
                            );
                          })()}
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-indigo-50 text-indigo-800 border border-indigo-100">
                            {c.section}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-slate-100 text-slate-600">
                            {c.shift || 'Morning'}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded capitalize ${
                            c.status === 'archived'
                              ? 'bg-slate-100 text-slate-500'
                              : c.status === 'upcoming'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {c.status || 'active'}
                        </span>
                      </div>

                      {/* Title & Batch */}
                      <h3 className="text-base font-bold text-slate-900 flex items-center justify-between">
                        <span>{c.class_name}</span>
                        <span className="text-xs font-mono text-slate-400">#{c.class_id}</span>
                      </h3>
                      <div className="text-xs text-indigo-700 font-medium mt-0.5 flex items-center gap-1">
                        <Layers className="w-3 h-3" />
                        <span>{c.batch_name || 'Batch 2025-2026'}</span>
                        <span className="text-slate-400">({c.academic_year || '2025-2026'})</span>
                      </div>

                      {/* Class Details */}
                      <div className="mt-4 space-y-1.5 text-xs text-slate-600 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Classroom:</span>
                          <span className="font-semibold text-slate-800 flex items-center gap-1">
                            <DoorOpen className="w-3.5 h-3.5 text-slate-400" />
                            {c.room_number || 'Room 101'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Lead Teacher:</span>
                          <span className="font-semibold text-slate-800 flex items-center gap-1 truncate max-w-[170px]">
                            <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
                            {c.class_teacher_name || 'Unassigned'}
                          </span>
                        </div>

                        {c.description && (
                          <p className="text-[11px] text-slate-500 italic mt-1 line-clamp-2">
                            "{c.description}"
                          </p>
                        )}
                      </div>

                      {/* Enrollment Meter */}
                      <div className="mt-4 pt-3 border-t border-slate-100">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-slate-500 font-medium">Enrollment Capacity</span>
                          <span
                            className={`font-mono font-bold ${
                              isOverCapacity ? 'text-rose-600' : 'text-slate-800'
                            }`}
                          >
                            {enrolled} / {capacity} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              pct >= 95
                                ? 'bg-amber-500'
                                : pct > 100
                                ? 'bg-rose-500'
                                : 'bg-indigo-600'
                            }`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Action Toolbar */}
                    <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          onClick={() => setSelectedClassForRoster(c)}
                          className="px-2 py-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                          title="View student roster and reassign students"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Roster ({enrolled})</span>
                        </button>
                        <button
                          onClick={() => {
                            const div = dbStore.getClassDivision(c);
                            const divSubs = dbStore.getSubjectsForDivision(div);
                            const compatTeachers = teachers.filter(
                              (t) =>
                                !t.section_division ||
                                t.section_division === 'ALL' ||
                                String(t.section_division).toUpperCase().trim() === div
                            );
                            if (divSubs[0]) setNewSubjectToAssign(divSubs[0].name);
                            if (compatTeachers[0]) setNewTeacherForSubject(compatTeachers[0].teacher_id);
                            setSelectedClassForSubjects(c);
                          }}
                          className="px-2 py-1 text-xs font-semibold text-purple-700 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                          title="View all subjects in this class"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Subjects ({dbStore.getClassSubjects(c.class_id).length})</span>
                        </button>
                        {onNavigateToExams && (
                          <button
                            onClick={() => onNavigateToExams(c.class_id)}
                            className="px-2 py-1 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                            title="Open Master Marks Script for all subjects in this class"
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>Marks Script</span>
                          </button>
                        )}
                        {onNavigateToAttendance && (
                          <button
                            onClick={() => onNavigateToAttendance(c.class_id)}
                            className="px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                            title="Open Attendance Register for this class"
                          >
                            <CalendarCheck className="w-3.5 h-3.5" />
                            <span>Roll Call</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        {confirmDeleteClassId === c.class_id ? (
                          <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                            <span className="text-[10px] font-semibold text-rose-800">Delete?</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteClass(c)}
                              className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteClassId(null)}
                              className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => handleOpenEditClass(c)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                              title="Edit Class Information"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setConfirmDeleteClassId(c.class_id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete Class"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== VIEW TAB 2: BATCHES & COHORTS ==================== */}
      {viewTab === 'batches' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">
              Showing {filteredBatches.length} of {batches.length} academic batches &amp; cohorts
            </span>
            <button
              onClick={handleOpenCreateBatch}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-lg border border-purple-200 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Batch</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredBatches.map((b) => {
              const linkedClasses = classes.filter(
                (c) => (b.class_ids && b.class_ids.includes(c.class_id)) || c.batch_name === b.batch_name
              );
              const batchTotalStudents = linkedClasses.reduce(
                (acc, c) => acc + (c.total_students || 0),
                0
              );

              return (
                <div
                  key={b.batch_id}
                  className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs hover:border-purple-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-purple-50 text-purple-800 border border-purple-100">
                        {b.academic_year}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded capitalize ${
                          b.status === 'graduated'
                            ? 'bg-slate-100 text-slate-600'
                            : b.status === 'upcoming'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900">{b.batch_name}</h3>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{b.shift} Shift</span>
                      {b.start_date && (
                        <span>
                          · {b.start_date.slice(0, 4)} &ndash; {b.end_date?.slice(0, 4)}
                        </span>
                      )}
                    </div>

                    {b.description && (
                      <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        {b.description}
                      </p>
                    )}

                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Teacher in Charge:</span>
                        <span className="font-semibold text-slate-800">
                          {b.teacher_name || 'Chanda Mulenga'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Total Enrollment:</span>
                        <span className="font-bold font-mono text-purple-700">
                          {batchTotalStudents} Students
                        </span>
                      </div>

                      {/* Associated Classes Tag Cloud */}
                      <div>
                        <span className="text-slate-400 block mb-1">Associated Classes ({linkedClasses.length}):</span>
                        <div className="flex flex-wrap gap-1">
                          {linkedClasses.length > 0 ? (
                            linkedClasses.map((c) => (
                              <span
                                key={c.class_id}
                                className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] font-medium"
                              >
                                {c.class_name} ({c.section})
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">
                              No active classes mapped yet
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <button
                      onClick={() => {
                        setFilterBatch(b.batch_name);
                        setViewTab('classes');
                      }}
                      className="text-xs font-semibold text-purple-700 hover:text-purple-900 flex items-center gap-1 cursor-pointer"
                    >
                      <span>Filter Classes &rarr;</span>
                    </button>

                    <div className="flex items-center gap-1">
                      {confirmDeleteBatchId === b.batch_id ? (
                        <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                          <span className="text-[10px] font-semibold text-rose-800">Delete?</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteBatch(b)}
                            className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBatchId(null)}
                            className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={() => handleOpenEditBatch(b)}
                            className="p-1.5 text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit Batch"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteBatchId(b.batch_id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Batch"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== VIEW TAB: SUBJECT COMBINATION BATCHES ==================== */}
      {viewTab === 'combinations' && (
        <SubjectCombinationsModule userRole={userRole} />
      )}

      {/* ==================== VIEW TAB 3: STUDENT TRANSFERS & REALLOCATION ==================== */}
      {viewTab === 'transfers' && (
        <div className="p-6 bg-white rounded-xl border border-slate-200 space-y-6">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Batch &amp; Class Student Reallocation Tool
            </h3>
            <p className="text-xs text-slate-500">
              Quickly reassign or promote students between classes, sections, and academic batches.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Step 1: Select Source Class */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                1. Select Source Class / Cohort
              </label>
              <select
                onChange={(e) => {
                  const cId = Number(e.target.value);
                  const cls = classes.find((c) => c.class_id === cId);
                  setSelectedClassForRoster(cls || null);
                  setSelectedStudentIdsForTransfer([]);
                }}
                value={selectedClassForRoster?.class_id || ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Choose Class to View Students --</option>
                {classes.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} · {c.section} ({c.batch_name || 'Standard'} &ndash; {c.total_students || 0} students)
                  </option>
                ))}
              </select>

              {/* Student Selection List */}
              {selectedClassForRoster && (
                <div className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50/50">
                  <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200">
                    <span className="font-semibold text-slate-800">
                      Students in {selectedClassForRoster.class_name} ({selectedClassForRoster.section})
                    </span>
                    <button
                      onClick={() => {
                        const classStuds = students
                          .filter((s) => s.class_id === selectedClassForRoster.class_id)
                          .map((s) => s.student_id);
                        if (selectedStudentIdsForTransfer.length === classStuds.length) {
                          setSelectedStudentIdsForTransfer([]);
                        } else {
                          setSelectedStudentIdsForTransfer(classStuds);
                        }
                      }}
                      className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                    >
                      {selectedStudentIdsForTransfer.length > 0 ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                    {students
                      .filter((s) => s.class_id === selectedClassForRoster.class_id)
                      .map((s) => {
                        const isSelected = selectedStudentIdsForTransfer.includes(s.student_id);
                        return (
                          <label
                            key={s.student_id}
                            className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer border transition-colors ${
                              isSelected
                                ? 'bg-indigo-50 border-indigo-200 text-indigo-900 font-medium'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedStudentIdsForTransfer((prev) => [...prev, s.student_id]);
                                  } else {
                                    setSelectedStudentIdsForTransfer((prev) =>
                                      prev.filter((id) => id !== s.student_id)
                                    );
                                  }
                                }}
                                className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5"
                              />
                              <div>
                                <span className="font-semibold">
                                  {s.first_name} {s.last_name}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono ml-2">
                                  ({s.admission_no})
                                </span>
                              </div>
                            </div>
                            <span className="text-[11px] text-slate-400 font-mono">{s.gender}</span>
                          </label>
                        );
                      })}

                    {students.filter((s) => s.class_id === selectedClassForRoster.class_id).length ===
                      0 && (
                      <p className="text-xs text-slate-400 italic py-4 text-center">
                        No students enrolled in this class yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Destination Class & Action */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                2. Target Destination Class
              </label>

              <select
                value={targetTransferClassId}
                onChange={(e) => setTargetTransferClassId(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Choose Destination Class --</option>
                {classes
                  .filter((c) => c.class_id !== selectedClassForRoster?.class_id)
                  .map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name} · {c.section} ({c.batch_name || 'Standard'} &ndash; Capacity:{' '}
                      {c.total_students || 0}/{c.capacity})
                    </option>
                  ))}
              </select>

              {/* Action Summary Card */}
              <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-xl text-xs space-y-3">
                <div className="flex items-center gap-2 font-bold text-indigo-950">
                  <ArrowRightLeft className="w-4 h-4 text-indigo-600" />
                  <span>Transfer Confirmation</span>
                </div>
                <div className="space-y-1 text-slate-700 text-[11px]">
                  <div>
                    Selected for Move:{' '}
                    <strong className="text-indigo-800 font-mono">
                      {selectedStudentIdsForTransfer.length} student(s)
                    </strong>
                  </div>
                  <div>
                    Source:{' '}
                    <span className="font-semibold text-slate-900">
                      {selectedClassForRoster ? `${selectedClassForRoster.class_name} (${selectedClassForRoster.section})` : 'None'}
                    </span>
                  </div>
                  <div>
                    Destination:{' '}
                    <span className="font-semibold text-slate-900">
                      {classes.find((c) => c.class_id === Number(targetTransferClassId))
                        ? `${classes.find((c) => c.class_id === Number(targetTransferClassId))?.class_name} (${classes.find((c) => c.class_id === Number(targetTransferClassId))?.section})`
                        : 'None'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={selectedStudentIdsForTransfer.length === 0 || !targetTransferClassId}
                  onClick={handleExecuteTransfer}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-lg text-xs shadow-sm transition-colors cursor-pointer"
                >
                  Execute Batch Transfer ({selectedStudentIdsForTransfer.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CREATE / EDIT CLASS ==================== */}
      {isClassModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingClassId !== null ? 'Edit Academic Class' : 'Create New Class & Section'}
                </h3>
                <p className="text-xs text-slate-500">
                  Configure class nomenclature, room, capacity, and instructor
                </p>
              </div>
              <button
                onClick={() => setIsClassModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg text-lg leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Class Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={classForm.class_name}
                    onChange={(e) => setClassForm({ ...classForm, class_name: e.target.value })}
                    placeholder="e.g. Grade 10, FORM 2, Year 8"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Section / Stream *
                  </label>
                  <input
                    type="text"
                    required
                    value={classForm.section}
                    onChange={(e) => setClassForm({ ...classForm, section: e.target.value })}
                    placeholder="e.g. Section A, Green, Diamond"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Batch / Cohort
                  </label>
                  <select
                    value={classForm.batch_name}
                    onChange={(e) => setClassForm({ ...classForm, batch_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {batches.map((b) => (
                      <option key={b.batch_id} value={b.batch_name}>
                        {b.batch_name} ({b.academic_year})
                      </option>
                    ))}
                    <option value="Batch 2025-2026">Batch 2025-2026</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Academic Session
                  </label>
                  <input
                    type="text"
                    value={classForm.academic_year}
                    onChange={(e) => setClassForm({ ...classForm, academic_year: e.target.value })}
                    placeholder="2025-2026"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Classroom / Room No.
                  </label>
                  <input
                    type="text"
                    value={classForm.room_number}
                    onChange={(e) => setClassForm({ ...classForm, room_number: e.target.value })}
                    placeholder="e.g. Room 101, Science Lab B"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Max Capacity (Desks)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={classForm.capacity}
                    onChange={(e) => setClassForm({ ...classForm, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Lead Class Teacher
                  </label>
                  <select
                    value={classForm.class_teacher_id}
                    onChange={(e) =>
                      setClassForm({ ...classForm, class_teacher_id: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {teachers.map((t) => (
                      <option key={t.teacher_id} value={t.teacher_id}>
                        {t.first_name} {t.last_name} ({t.subject})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Shift / Timing
                  </label>
                  <select
                    value={classForm.shift}
                    onChange={(e) =>
                      setClassForm({ ...classForm, shift: e.target.value as any })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Morning">Morning (8:00 AM - 1:30 PM)</option>
                    <option value="Afternoon">Afternoon (1:30 PM - 6:00 PM)</option>
                    <option value="Full Day">Full Day (8:30 AM - 3:30 PM)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Lifecycle Status
                </label>
                <div className="flex items-center gap-4">
                  {(['active', 'upcoming', 'archived'] as const).map((st) => (
                    <label key={st} className="flex items-center gap-1.5 cursor-pointer capitalize">
                      <input
                        type="radio"
                        name="status"
                        checked={classForm.status === st}
                        onChange={() => setClassForm({ ...classForm, status: st })}
                        className="text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>{st}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Class Notes / Syllabus Focus
                </label>
                <textarea
                  rows={2}
                  value={classForm.description}
                  onChange={(e) => setClassForm({ ...classForm, description: e.target.value })}
                  placeholder="Optional brief description of this cohort focus or subject specialization..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsClassModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 hover:text-slate-800 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg shadow-sm cursor-pointer"
                >
                  {editingClassId !== null ? 'Save Changes' : 'Create Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CREATE / EDIT BATCH ==================== */}
      {isBatchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingBatchId !== null ? 'Edit Academic Batch' : 'Create New Batch / Cohort'}
                </h3>
                <p className="text-xs text-slate-500">
                  Define annual cohorts, session timelines, and supervisor
                </p>
              </div>
              <button
                onClick={() => setIsBatchModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg text-lg leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveBatch} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Batch / Cohort Name *
                </label>
                <input
                  type="text"
                  required
                  value={batchForm.batch_name}
                  onChange={(e) => setBatchForm({ ...batchForm, batch_name: e.target.value })}
                  placeholder="e.g. Batch 2025-2026, STEM Honors 2025"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Academic Year *
                  </label>
                  <input
                    type="text"
                    required
                    value={batchForm.academic_year}
                    onChange={(e) => setBatchForm({ ...batchForm, academic_year: e.target.value })}
                    placeholder="2025-2026"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Shift
                  </label>
                  <select
                    value={batchForm.shift}
                    onChange={(e) => setBatchForm({ ...batchForm, shift: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                    <option value="Full Day">Full Day</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Session Start Date
                  </label>
                  <input
                    type="date"
                    value={batchForm.start_date}
                    onChange={(e) => setBatchForm({ ...batchForm, start_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Session End Date
                  </label>
                  <input
                    type="date"
                    value={batchForm.end_date}
                    onChange={(e) => setBatchForm({ ...batchForm, end_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Teacher / Supervisor in Charge
                </label>
                <select
                  value={batchForm.teacher_in_charge_id}
                  onChange={(e) =>
                    setBatchForm({ ...batchForm, teacher_in_charge_id: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  {teachers.map((t) => (
                    <option key={t.teacher_id} value={t.teacher_id}>
                      {t.first_name} {t.last_name} ({t.subject})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Status
                </label>
                <div className="flex items-center gap-4">
                  {(['active', 'upcoming', 'graduated'] as const).map((st) => (
                    <label key={st} className="flex items-center gap-1.5 cursor-pointer capitalize">
                      <input
                        type="radio"
                        name="batch_status"
                        checked={batchForm.status === st}
                        onChange={() => setBatchForm({ ...batchForm, status: st })}
                        className="text-purple-600 focus:ring-purple-500"
                      />
                      <span>{st}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Batch Description / Objectives
                </label>
                <textarea
                  rows={2}
                  value={batchForm.description}
                  onChange={(e) => setBatchForm({ ...batchForm, description: e.target.value })}
                  placeholder="Overview of this cohort curriculum, terms, and session..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsBatchModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 hover:text-slate-800 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-lg shadow-sm cursor-pointer"
                >
                  {editingBatchId !== null ? 'Update Batch' : 'Create Batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CLASS ROSTER DRAWER ==================== */}
      {selectedClassForRoster && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>Class Roster: {selectedClassForRoster.class_name}</span>
                  <span className="px-2 py-0.5 text-xs rounded bg-indigo-100 text-indigo-800 font-mono font-bold">
                    {selectedClassForRoster.section}
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedClassForRoster.batch_name} · Room {selectedClassForRoster.room_number || '101'} · Teacher:{' '}
                  {selectedClassForRoster.class_teacher_name || 'Chanda Mulenga'}
                </p>
              </div>
              <button
                onClick={() => setSelectedClassForRoster(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg text-lg leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Student List in Class */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pb-1">
                <span>
                  Total Enrolled:{' '}
                  <strong className="text-slate-900">
                    {students.filter((s) => s.class_id === selectedClassForRoster.class_id).length}
                  </strong>{' '}
                  students (Capacity: {selectedClassForRoster.capacity})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const classPupils = students.filter((s) => s.class_id === selectedClassForRoster.class_id);
                      exportPupilsCsv({
                        students: classPupils,
                        classes,
                        classLabel: `${selectedClassForRoster.class_name}_${selectedClassForRoster.section}`,
                      });
                    }}
                    className="text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                    title="Export class pupils in 1:1 Bulk Import CSV format"
                  >
                    <Download className="w-3 h-3" />
                    <span>Export (.csv)</span>
                  </button>
                  <button
                    onClick={() => setShowBulkImport(true)}
                    className="text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Bulk Import Pupils</span>
                  </button>
                  <button
                    onClick={() => {
                      handleOpenEditClass(selectedClassForRoster);
                      setSelectedClassForRoster(null);
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit Class</span>
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                {students
                  .filter((s) => s.class_id === selectedClassForRoster.class_id)
                  .map((s) => (
                    <div
                      key={s.student_id}
                      className="p-3 bg-white hover:bg-slate-50 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">
                          {s.first_name} {s.last_name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                          ID: {s.admission_no} · Gender: {s.gender} · Guardian: {s.parent_name || 'N/A'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {/* Edit Student Button */}
                        <button
                          type="button"
                          onClick={() => setStudentToEdit(s)}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="Edit Student Name &amp; Details"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete Student Button */}
                        {confirmDeleteStudentId === s.student_id ? (
                          <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                            <span className="text-[10px] font-semibold text-rose-800">Delete?</span>
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.deleteStudent(s.student_id);
                                setConfirmDeleteStudentId(null);
                                showToast(`Student ${s.first_name} ${s.last_name} removed.`);
                                refreshData();
                              }}
                              className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteStudentId(null)}
                              className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStudentId(s.student_id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Student"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Move student to other class select */}
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) {
                              const destClassId = Number(e.target.value);
                              dbStore.assignStudentToClass(s.student_id, destClassId);
                              const targetC = classes.find((c) => c.class_id === destClassId);
                              showToast(
                                `${s.first_name} ${s.last_name} moved to ${targetC?.class_name} (${targetC?.section}).`
                              );
                              refreshData();
                            }
                          }}
                          className="px-2 py-1 text-[11px] border border-slate-200 rounded-lg text-slate-700 bg-slate-50 hover:bg-white cursor-pointer"
                        >
                          <option value="">Move &rarr;</option>
                          {classes
                            .filter((c) => c.class_id !== selectedClassForRoster.class_id)
                            .map((c) => (
                              <option key={c.class_id} value={c.class_id}>
                                {c.class_name} ({c.section})
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  ))}

                {students.filter((s) => s.class_id === selectedClassForRoster.class_id).length === 0 && (
                  <div className="p-8 text-center text-xs text-slate-400 italic">
                    No students currently allocated to this class.
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={() => {
                  setViewTab('transfers');
                  setSelectedClassForRoster(selectedClassForRoster);
                }}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Bulk Transfer / Reallocate Students</span>
              </button>

              <button
                onClick={() => setSelectedClassForRoster(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ALL SUBJECTS IN THIS CLASS ==================== */}
      {selectedClassForSubjects && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-50 text-purple-700 rounded-xl border border-purple-200">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    All Subjects in {selectedClassForSubjects.class_name} ({selectedClassForSubjects.section})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Curriculum subject allocations, assigned faculty teachers, and marks script link
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedClassForSubjects(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Top Toolbar: Quick button to open Master Script */}
            <div className="p-3 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl border border-purple-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-purple-900 font-semibold">
                <span>
                  Total Subjects: <strong>{dbStore.getClassSubjects(selectedClassForSubjects.class_id).length}</strong>
                </span>
                <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 font-bold text-[10px]">
                  {dbStore.getClassSubjects(selectedClassForSubjects.class_id).filter((s) => !s.is_elective).length} Compulsory
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                  {dbStore.getClassSubjects(selectedClassForSubjects.class_id).filter((s) => s.is_elective).length} Elective
                </span>
              </div>
              {onNavigateToExams && (
                <button
                  type="button"
                  onClick={() => {
                    const cid = selectedClassForSubjects.class_id;
                    setSelectedClassForSubjects(null);
                    onNavigateToExams(cid);
                  }}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold text-xs shadow-sm cursor-pointer flex items-center gap-1.5 transition"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Open Class Master Mark Script</span>
                </button>
              )}
            </div>

            {/* List of Subjects */}
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
              {dbStore.getClassSubjects(selectedClassForSubjects.class_id).map((sub) => (
                <div key={sub.id} className="p-3 bg-white hover:bg-slate-50 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                      <span>{sub.name}</span>
                      <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                        {sub.code}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                          sub.is_elective
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        }`}
                      >
                        {sub.is_elective ? 'Elective' : 'Compulsory'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                      <span>Dept: {sub.department}</span>
                      <span>&middot;</span>
                      <span className="font-medium text-indigo-700">Teacher: {sub.teacher_name || 'Faculty Assigned'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        dbStore.setClassSubjectType(selectedClassForSubjects.class_id, sub.name, !sub.is_elective);
                        showToast(`${sub.name} marked as ${!sub.is_elective ? 'Elective' : 'Compulsory'}.`);
                        refreshData();
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer transition ${
                        sub.is_elective
                          ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                      }`}
                    >
                      Make {sub.is_elective ? 'Compulsory' : 'Elective'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dbStore.removeSubjectFromClass(selectedClassForSubjects.class_id, sub.name);
                        showToast(`Removed ${sub.name} from class curriculum.`);
                        refreshData();
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                      title="Remove subject from this class"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Assign New Subject Form */}
            {(() => {
              const clsDiv = dbStore.getClassDivision(selectedClassForSubjects);
              const divisionSubjects = dbStore.getSubjectsForDivision(clsDiv);
              const effectiveSubject = divisionSubjects.some((s) => s.name === newSubjectToAssign)
                ? newSubjectToAssign
                : divisionSubjects[0]?.name || '';
              return (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-700 block text-[11px] uppercase tracking-wide">
                      Assign Additional Subject to this Class
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-[10px] font-bold uppercase text-purple-700">
                      {clsDiv} Curriculum Only
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <select
                      value={effectiveSubject}
                      onChange={(e) => setNewSubjectToAssign(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-800"
                    >
                      {divisionSubjects.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>

                    <select
                      value={newTeacherForSubject}
                      onChange={(e) => setNewTeacherForSubject(Number(e.target.value))}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-800"
                    >
                      {teachers
                        .filter((t) => {
                          return (
                            !t.section_division ||
                            t.section_division === 'ALL' ||
                            String(t.section_division).toUpperCase().trim() === clsDiv
                          );
                        })
                        .map((t) => (
                          <option key={t.teacher_id} value={t.teacher_id}>
                            {t.first_name} {t.last_name} ({t.subject})
                            {t.section_division ? ` [${t.section_division}]` : ''}
                          </option>
                        ))}
                    </select>

                    <select
                      value={newSubjectIsElective ? 'elective' : 'compulsory'}
                      onChange={(e) => setNewSubjectIsElective(e.target.value === 'elective')}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-semibold"
                    >
                      <option value="compulsory">Compulsory Subject</option>
                      <option value="elective">Elective Subject</option>
                    </select>

                    <button
                      type="button"
                      disabled={!effectiveSubject}
                      onClick={() => {
                        if (!effectiveSubject) return;
                        dbStore.assignSubjectToClass(
                          selectedClassForSubjects.class_id,
                          effectiveSubject,
                          newTeacherForSubject,
                          newSubjectIsElective
                        );
                        showToast(`Assigned ${effectiveSubject} (${newSubjectIsElective ? 'Elective' : 'Compulsory'}) to ${selectedClassForSubjects.class_name}.`);
                        refreshData();
                      }}
                      className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-300 text-white rounded-lg font-bold text-xs cursor-pointer shadow-xs"
                    >
                      + Assign to Class
                    </button>
                  </div>
                </div>
              );
            })()}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedClassForSubjects(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT STUDENT DETAILS */}
      {studentToEdit && (
        <EditStudentModal
          student={studentToEdit}
          classes={classes}
          parents={dbStore.getUsers().filter((u) => u.role === 'parent')}
          onClose={() => setStudentToEdit(null)}
          onUpdated={() => {
            refreshData();
            showToast(`Student ${studentToEdit.first_name} ${studentToEdit.last_name} updated successfully.`);
          }}
          onDeleted={() => {
            refreshData();
            showToast(`Student record removed.`);
            if (selectedClassForRoster) {
              const updated = dbStore.getClassById(selectedClassForRoster.class_id);
              setSelectedClassForRoster(updated || null);
            }
          }}
        />
      )}

      {/* MODAL: BULK IMPORT STUDENTS */}
      {showBulkImport && (
        <BulkImportStudentsModal
          classes={classes}
          defaultClassId={selectedClassForRoster?.class_id}
          onClose={() => setShowBulkImport(false)}
          onImported={() => {
            refreshData();
            showToast('Bulk student enrollment completed.');
            if (selectedClassForRoster) {
              const updated = dbStore.getClassById(selectedClassForRoster.class_id);
              setSelectedClassForRoster(updated || null);
            }
          }}
        />
      )}

      {showDeletedClassRecovery && (
        <DeletedClassRecoveryModal
          onClose={() => setShowDeletedClassRecovery(false)}
          onRecovered={(msg) => {
            refreshData();
            showToast(msg);
          }}
        />
      )}
    </div>
  );
};
