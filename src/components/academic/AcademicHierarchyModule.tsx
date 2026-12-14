import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Building2,
  School,
  Users,
  ChevronRight,
  UserPlus,
  Printer,
  Edit2,
  Search,
  CheckCircle2,
  Layers,
  Banknote,
  FolderTree,
  Plus,
  Trash2,
  X,
  CalendarPlus,
  Route,
  BookOpen,
  Download,
  Upload,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import {
  SchoolSection,
  SchoolClass,
  Student,
  AcademicYear,
  AcademicPathway,
  FeeRecord,
  LearningMaterial,
} from '../../types';
import { AddStudentModal } from '../modals/AddStudentModal';
import { BulkUploadHubModal } from '../modals/BulkUploadHubModal';
import { EditStudentModal } from '../modals/EditStudentModal';
import { PrintableReportCardModal } from '../modals/PrintableReportCardModal';
import { RecordPaymentModal } from '../modals/RecordPaymentModal';
import { PrintableFeeReceiptModal } from '../modals/PrintableFeeReceiptModal';
import { exportPupilsCsv, formatClassLabelForCsv } from '../../services/pupilsCsv';
import { useAuth } from '../../context/AuthContext';

interface AcademicHierarchyModuleProps {
  onOpenReportModal?: (studentId: number) => void;
  onOpenClassMaterials?: (classId: number) => void;
  userRole?: 'admin' | 'teacher' | 'student' | 'parent';
}

export const AcademicHierarchyModule: React.FC<AcademicHierarchyModuleProps> = ({
  onOpenReportModal,
  onOpenClassMaterials,
  userRole: _userRole = 'admin',
}) => {
  const { currentUser, currentRole } = useAuth();
  const isAdminOnly = currentRole === 'superadmin' || currentRole === 'admin';
  const canViewFeeLedger =
    isAdminOnly ||
    dbStore.isUserAuthorized(currentUser, 'can_view_fees') ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_finance');
  const canRecordFeePayments =
    isAdminOnly || dbStore.isUserAuthorized(currentUser, 'can_manage_finance');
  const canEnrollPupils =
    isAdminOnly ||
    dbStore.isUserAuthorized(currentUser, 'can_add_students') ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_pupils');
  const canManagePupilRecords =
    isAdminOnly || dbStore.isUserAuthorized(currentUser, 'can_manage_pupils');
  const canManageClasses =
    isAdminOnly || dbStore.isUserAuthorized(currentUser, 'can_manage_classes');

  // Store Data States
  const [sections, setSections] = useState<SchoolSection[]>(() => dbStore.getSchoolSections());
  const [classes, setClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const [students, setStudents] = useState<Student[]>(() => dbStore.getStudents());
  const [fees, setFees] = useState<FeeRecord[]>(() => dbStore.getFees());
  const [systemInfo, setSystemInfo] = useState(() => dbStore.getSystemInfo());
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>(() => dbStore.getAcademicYears());
  const [academicPathways, setAcademicPathways] = useState<AcademicPathway[]>(() => dbStore.getAcademicPathways());

  // Hierarchy Selection State: Year -> Section -> Class -> Pupil
  const [selectedYear, setSelectedYear] = useState<string>(() => dbStore.getActiveAcademicYear()?.year_name || '2026');
  const [selectedSectionCode, setSelectedSectionCode] = useState<string>('SECONDARY');
  const [selectedClassId, setSelectedClassId] = useState<number | null>(1); // Default: FORM 2 Green

  // View modes
  const [viewLayout, setViewLayout] = useState<'drilldown' | 'tree'>('drilldown');
  const [level4Tab, setLevel4Tab] = useState<'pupils' | 'materials'>('pupils');
  const [pupilSearch, setPupilSearch] = useState<string>('');
  const [feeStatusFilter, setFeeStatusFilter] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<string>('all');

  // Modals state
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [showBulkPupilsClassId, setShowBulkPupilsClassId] = useState<number | null>(null);
  const [studentToEdit, setStudentToEdit] = useState<Student | null>(null);
  const [reportModalStudentId, setReportModalStudentId] = useState<number | null>(null);
  const [selectedFeeForPayment, setSelectedFeeForPayment] = useState<FeeRecord | null>(null);
  const [selectedFeeForReceipt, setSelectedFeeForReceipt] = useState<FeeRecord | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [pendingDeleteYearId, setPendingDeleteYearId] = useState<string | null>(null);
  const [materials, setMaterials] = useState<LearningMaterial[]>(() => dbStore.getLearningMaterials());

  // Academic Year Creation Modal State
  const [showAddYearModal, setShowAddYearModal] = useState(false);
  const [yearFormName, setYearFormName] = useState('');
  const [yearFormStart, setYearFormStart] = useState('2026-01-12');
  const [yearFormEnd, setYearFormEnd] = useState('2026-12-04');
  const [yearFormTerm, setYearFormTerm] = useState('TERM 1 2026');
  const [yearFormStatus, setYearFormStatus] = useState<'active' | 'upcoming' | 'completed' | 'archived'>('active');
  const [yearFormDesc, setYearFormDesc] = useState('');
  const [yearFormIsActive, setYearFormIsActive] = useState(true);

  // Class Creation Modal State (in current year & section)
  const [showAddClassModal, setShowAddClassModal] = useState(false);
  const [classFormName, setClassFormName] = useState('');
  const [classFormSection, setClassFormSection] = useState('Section A');
  const [classFormRoom, setClassFormRoom] = useState('');
  const [classFormCapacity, setClassFormCapacity] = useState('35');

  // Synchronize store data
  const refreshData = () => {
    setSections(dbStore.getSchoolSections());
    setClasses(dbStore.getClasses());
    setStudents(dbStore.getStudents());
    setFees(dbStore.getFees());
    setSystemInfo(dbStore.getSystemInfo());
    setAcademicYears(dbStore.getAcademicYears());
    setAcademicPathways(dbStore.getAcademicPathways());
    setMaterials(dbStore.getLearningMaterials());
  };

  useEffect(() => {
    return dbStore.subscribe(refreshData);
  }, []);

  // Distinct Academic Years available in the system
  const availableYears = useMemo(() => {
    const list = academicYears.map((y) => y.year_name);
    // Include any years found in classes as well
    classes.forEach((c) => {
      if (c.academic_year && !list.includes(c.academic_year)) list.push(c.academic_year);
    });
    return Array.from(new Set(list));
  }, [academicYears, classes]);

  const handleCreateAcademicYear = (e: React.FormEvent) => {
    e.preventDefault();
    if (!yearFormName.trim()) return;

    const created = dbStore.addAcademicYear({
      year_name: yearFormName.trim(),
      start_date: yearFormStart,
      end_date: yearFormEnd,
      current_term: yearFormTerm.trim(),
      status: yearFormStatus,
      description: yearFormDesc.trim() || `Academic session for ${yearFormName.trim()}`,
      is_active: yearFormIsActive,
    });

    refreshData();
    setSelectedYear(created.year_name);
    setShowAddYearModal(false);
    setNotification(`Academic Year "${created.year_name}" successfully created!`);
  };

  const handleSetActiveYear = (yearName: string) => {
    dbStore.setActiveAcademicYear(yearName);
    refreshData();
    setSelectedYear(yearName);
    setNotification(`Academic Year "${yearName}" set as current active session.`);
  };

  const handleDeleteYear = (yearId: string, yearName: string) => {
    dbStore.deleteAcademicYear(yearId);
    setPendingDeleteYearId(null);
    refreshData();
    const remaining = dbStore.getAcademicYears();
    if (remaining.length > 0) {
      setSelectedYear(remaining[0].year_name);
    }
    setNotification(`Academic Year "${yearName}" removed.`);
  };

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classFormName.trim() || !classFormSection.trim()) return;

    dbStore.addClass({
      class_name: classFormName.trim(),
      section: classFormSection.trim(),
      room_number: classFormRoom.trim() || 'Main Wing',
      capacity: Number(classFormCapacity) || 35,
      section_division: selectedSectionCode,
      academic_year: selectedYear,
    });

    refreshData();
    setShowAddClassModal(false);
    setClassFormName('');
    setClassFormRoom('');
    setNotification(`Class "${classFormName} (${classFormSection})" added to ${activeSection?.name || selectedSectionCode}!`);
  };

  // Sections filtered / matched
  const activeSection = useMemo(() => {
    return sections.find((s) => s.code === selectedSectionCode) || sections[0];
  }, [sections, selectedSectionCode]);

  // Classes belonging to selected Academic Year and School Section
  const filteredClasses = useMemo(() => {
    return classes.filter((c) => {
      const matchYear = !selectedYear || c.academic_year === selectedYear || c.batch_name?.includes(selectedYear);
      const matchSection =
        !selectedSectionCode ||
        c.section_division === selectedSectionCode ||
        activeSection?.class_ids?.includes(c.class_id);
      return matchYear && matchSection;
    });
  }, [classes, selectedYear, selectedSectionCode, activeSection]);

  // Ensure active class selection is valid when section or year changes
  useEffect(() => {
    if (filteredClasses.length > 0) {
      if (!selectedClassId || !filteredClasses.some((c) => c.class_id === selectedClassId)) {
        setSelectedClassId(filteredClasses[0].class_id);
      }
    } else {
      setSelectedClassId(null);
    }
  }, [filteredClasses, selectedClassId]);

  const activeClass = useMemo(() => {
    return classes.find((c) => c.class_id === selectedClassId) || null;
  }, [classes, selectedClassId]);

  // Pupils belonging strictly to the selected Class
  const classPupils = useMemo(() => {
    if (!selectedClassId) return [];
    return students.filter((s) => s.class_id === selectedClassId);
  }, [students, selectedClassId]);

  // Materials belonging strictly to the selected Class (plus multi-grade attachments)
  const classMaterials = useMemo(() => {
    if (!selectedClassId) return [];
    const attachments = dbStore.getGradeResourceAttachments({ sourceKind: 'learning_material' });
    return materials.filter((m) => {
      if (Number(m.class_id) === Number(selectedClassId)) return true;
      return attachments.some(
        (a) =>
          a.resource_id === m.material_id &&
          (a.class_id === 'all' || Number(a.class_id) === Number(selectedClassId))
      );
    });
  }, [materials, selectedClassId]);

  const handleExportActiveClassPupils = () => {
    if (!activeClass) return;
    const label = formatClassLabelForCsv(activeClass) || `Class_${activeClass.class_id}`;
    const res = exportPupilsCsv({
      students: classPupils,
      classes,
      users: dbStore.getUsers(),
      classLabel: label,
    });
    setNotification(`Exported ${res.rowCount} pupils from ${label} (${res.filename}). Same CSV format works for bulk re-import.`);
  };

  // Filtered pupils by search and criteria
  const displayedPupils = useMemo(() => {
    return classPupils.filter((p) => {
      const searchLower = pupilSearch.toLowerCase();
      const matchSearch =
        !pupilSearch ||
        (p.first_name || '').toLowerCase().includes(searchLower) ||
        (p.last_name || '').toLowerCase().includes(searchLower) ||
        (p.admission_no || '').toLowerCase().includes(searchLower);

      const matchGender = genderFilter === 'all' || p.gender === genderFilter;

      // Fee status matching (Accounts-permitted only)
      const studentFee = canViewFeeLedger ? fees.find((f) => f.student_id === p.student_id) : undefined;
      const feeStatus = studentFee?.status || 'unpaid';
      const matchFee = !canViewFeeLedger || feeStatusFilter === 'all' || feeStatus === feeStatusFilter;

      return matchSearch && matchGender && matchFee;
    });
  }, [classPupils, pupilSearch, genderFilter, feeStatusFilter, fees, canViewFeeLedger]);

  // Currency symbol (Zambian Kwacha)
  const currency = systemInfo.currency_symbol || 'K';

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notification}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            &times;
          </button>
        </div>
      )}

      {/* Header Banner with Hierarchy Rule Notice */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded">
              Academic Organizational Structure
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500 font-medium">Hierarchical Navigation</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
            Academic Year &rarr; School Section &rarr; Class &rarr; Pupils
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Institutional multi-tier directory mapping learners from their enrolled Academic Session, through ECE/Primary/Secondary Sections, to specific Class cohorts and individual pupil dossiers.
          </p>
        </div>

        {/* View Mode Toggle & Total KPI */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setViewLayout('drilldown')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                viewLayout === 'drilldown'
                  ? 'bg-white text-indigo-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>Cascading Steps</span>
            </button>
            <button
              onClick={() => setViewLayout('tree')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                viewLayout === 'tree'
                  ? 'bg-white text-indigo-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5 text-indigo-600" />
              <span>Tree Explorer</span>
            </button>
          </div>

          {canEnrollPupils && (
            <button
              onClick={() => setShowAddStudent(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-2xs cursor-pointer transition whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Enroll New Pupil</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Breadcrumb Strip */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
          Current Level:
        </span>

        {/* Step 1: Academic Year */}
        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 font-semibold shadow-2xs">
          <Calendar className="w-3.5 h-3.5 text-indigo-600" />
          <span>Year: {selectedYear}</span>
        </div>

        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />

        {/* Step 2: School Section */}
        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 font-semibold shadow-2xs">
          <Building2 className="w-3.5 h-3.5 text-pink-600" />
          <span>Section: {activeSection?.name || selectedSectionCode}</span>
        </div>

        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />

        {/* Step 3: Class */}
        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 font-semibold shadow-2xs">
          <School className="w-3.5 h-3.5 text-emerald-600" />
          <span>Class: {activeClass ? `${activeClass.class_name} (${activeClass.section})` : 'Select Class'}</span>
        </div>

        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />

        {/* Step 4: Pupils */}
        <div className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1 text-indigo-900 font-bold shadow-2xs">
          <Users className="w-3.5 h-3.5 text-indigo-600" />
          <span>{classPupils.length} Pupils Enrolled</span>
        </div>
      </div>

      {/* Main Content Layout */}
      {viewLayout === 'drilldown' ? (
        /* CASCADING CARDS DRILLDOWN VIEW */
        <div className="space-y-6">
          {/* LEVEL 1: ACADEMIC YEAR SELECTION */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">
                  1
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Select Academic Year</h3>
                  <p className="text-[11px] text-slate-500">
                    Institutional school calendars and annual academic cycles
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 hidden sm:inline">
                  {academicYears.length} Sessions configured
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setYearFormName('');
                    setYearFormStart('2026-01-12');
                    setYearFormEnd('2026-12-04');
                    setYearFormTerm('TERM 1 2026');
                    setYearFormStatus('active');
                    setYearFormDesc('');
                    setYearFormIsActive(false);
                    setShowAddYearModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-2xs transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Academic Year</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {academicYears.map((ay) => {
                const yr = ay.year_name;
                const isSelected = selectedYear === yr;
                const yearClasses = classes.filter(
                  (c) => c.academic_year === yr || c.batch_name?.includes(yr)
                );
                const yearPupils = yearClasses.reduce(
                  (acc, c) => acc + (students.filter((s) => s.class_id === c.class_id).length),
                  0
                );

                return (
                  <div
                    key={ay.year_id}
                    onClick={() => setSelectedYear(yr)}
                    className={`p-4 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <Calendar className={`w-4 h-4 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                            <span className="text-sm font-bold text-slate-900">{yr}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                ay.is_active || ay.status === 'active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : ay.status === 'upcoming'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {ay.is_active ? 'Active' : ay.status}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 block mt-0.5">
                            {ay.current_term} &middot; {ay.start_date.substring(0, 7)} to {ay.end_date.substring(0, 7)}
                          </span>
                        </div>
                        {isSelected && (
                          <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 mt-1 shrink-0" />
                        )}
                      </div>

                      {ay.description && (
                        <p className="text-[11px] text-slate-600 mt-1.5 line-clamp-1">
                          {ay.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-600">
                      <span>{yearClasses.length} Classes &middot; {yearPupils} Pupils</span>
                      
                      <div className="flex items-center gap-1">
                        {!ay.is_active && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSetActiveYear(yr);
                            }}
                            className="px-2 py-0.5 text-[10px] font-semibold bg-white border border-slate-300 hover:bg-indigo-50 hover:text-indigo-700 rounded text-slate-700 transition"
                          >
                            Set Active
                          </button>
                        )}
                        {academicYears.length > 1 && (
                          pendingDeleteYearId === ay.year_id ? (
                            <div
                              className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => handleDeleteYear(ay.year_id, yr)}
                                className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteYearId(null)}
                                className="text-[10px] text-slate-500 hover:text-slate-700 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPendingDeleteYearId(ay.year_id);
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                              title="Delete Academic Year"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* LEVEL 2: SCHOOL SECTION SELECTION */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-pink-600 text-white flex items-center justify-center text-[10px] font-bold">
                  2
                </span>
                <h3 className="text-sm font-bold text-slate-900">Select School Section</h3>
              </div>
              <span className="text-xs text-slate-500">
                Departmental divisions within {selectedYear}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {sections.map((sec) => {
                const isSelected = selectedSectionCode === sec.code;
                const secClasses = classes.filter(
                  (c) => c.section_division === sec.code || sec.class_ids?.includes(c.class_id)
                );
                const secPupils = secClasses.reduce(
                  (sum, c) => sum + (students.filter((s) => s.class_id === c.class_id).length),
                  0
                );

                return (
                  <button
                    key={sec.section_id}
                    onClick={() => setSelectedSectionCode(sec.code)}
                    className={`p-4 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-pink-600 bg-pink-50/50 ring-2 ring-pink-500/20'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-1.5">
                          <Building2 className={`w-4 h-4 ${isSelected ? 'text-pink-600' : 'text-slate-400'}`} />
                          <span className="text-xs font-bold text-slate-900">{sec.name}</span>
                        </div>
                        {isSelected && (
                          <span className="w-2 h-2 rounded-full bg-pink-600 mt-1" />
                        )}
                      </div>

                      <div className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                        {sec.head_title}: <strong className="text-slate-700">{sec.head_teacher_name}</strong>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-600">
                      <span>{secClasses.length} Classes</span>
                      <span>·</span>
                      <span className="font-semibold text-pink-900">{secPupils} Pupils</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ACADEMIC PATHWAYS & CONSTITUTED SUBJECT COMBINATIONS IN SECTION */}
          {(() => {
            const sectionPathways = academicPathways.filter((pw) => {
              if (selectedSectionCode === 'SECONDARY') return pw.division === 'SECONDARY' || pw.division === 'ALL';
              if (selectedSectionCode === 'PRIMARY') return pw.division === 'PRIMARY' || pw.division === 'ALL';
              return pw.division === 'ALL';
            });
            return (
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Route className="w-4 h-4 text-indigo-600" />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Academic Pathways &amp; Constituted Subject Combinations in {activeSection?.name || selectedSectionCode}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Subject combinations grouped under each pathway for the selected school division
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-indigo-50 text-indigo-800 border border-indigo-200 self-start sm:self-auto">
                    {sectionPathways.length} Pathway{sectionPathways.length === 1 ? '' : 's'}
                  </span>
                </div>

                {sectionPathways.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg">
                    No specialized pathways configured for {activeSection?.name || selectedSectionCode} (standard {selectedSectionCode} subjects apply).
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {sectionPathways.map((pw) => {
                      const memberCombos = dbStore.getCombinationsForPathway(pw.pathway_id);
                      return (
                        <div
                          key={pw.pathway_id}
                          className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 rounded">
                                  {pw.code}
                                </span>
                                <span className="text-xs font-bold text-slate-900">{pw.name}</span>
                              </div>
                              {pw.description && (
                                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{pw.description}</p>
                              )}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-200/70 space-y-1">
                            <span className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
                              <BookOpen className="w-3 h-3 text-indigo-600" />
                              <span>Subject Combinations ({memberCombos.length})</span>
                            </span>
                            {memberCombos.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {memberCombos.map((comb) => (
                                  <span
                                    key={comb.combination_id}
                                    className="px-2 py-0.5 bg-white border border-indigo-200 text-indigo-900 rounded text-[11px] font-medium"
                                    title={comb.compulsory_subjects.join(', ')}
                                  >
                                    {comb.code}: {comb.name} ({comb.compulsory_subjects.length} Core)
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">No combinations linked yet</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* LEVEL 3: CLASS SELECTION */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">
                  3
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Select Class in {activeSection?.name}
                  </h3>
                  <span className="text-xs text-slate-500">
                    {filteredClasses.length} Cohort Streams in session {selectedYear}
                  </span>
                </div>
              </div>

              {canManageClasses && (
                <button
                  type="button"
                  onClick={() => {
                    setClassFormName('');
                    setClassFormSection('Stream A');
                    setClassFormRoom('');
                    setClassFormCapacity('35');
                    setShowAddClassModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-2xs transition self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Class to {activeSection?.code || 'Section'}</span>
                </button>
              )}
            </div>

            {filteredClasses.length === 0 ? (
              <div className="p-6 text-center text-slate-500 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                No classes assigned to {activeSection?.name} for academic year {selectedYear}.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {filteredClasses.map((cls) => {
                  const isSelected = selectedClassId === cls.class_id;
                  const enrolledCount = students.filter((s) => s.class_id === cls.class_id).length;
                  const capacityPct = Math.round((enrolledCount / cls.capacity) * 100);

                  return (
                    <button
                      key={cls.class_id}
                      onClick={() => setSelectedClassId(cls.class_id)}
                      className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="text-xs font-bold text-slate-900 block truncate">
                              {cls.class_name} · {cls.section}
                            </span>
                            <span className="text-[11px] text-slate-500 block">
                              {cls.room_number || 'Main Wing'}
                            </span>
                          </div>
                          {isSelected && (
                            <span className="w-2 h-2 rounded-full bg-emerald-600 mt-1 shrink-0" />
                          )}
                        </div>

                        <div className="text-[11px] text-slate-600 mt-2 truncate">
                          Teacher: <strong className="text-slate-800">{cls.class_teacher_name || 'Unassigned'}</strong>
                        </div>
                      </div>

                      <div className="mt-3 pt-2 border-t border-slate-200/80">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                          <span>Capacity</span>
                          <span className="font-mono font-bold text-slate-800">
                            {enrolledCount} / {cls.capacity}
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              capacityPct > 90 ? 'bg-amber-500' : 'bg-emerald-600'
                            }`}
                            style={{ width: `${Math.min(100, capacityPct)}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* LEVEL 4: PUPILS ROSTER & CLASS LEARNING MATERIALS */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 shadow-2xs">
            {/* Header with Search and Filters */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold">
                    4
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    Class Directory &amp; Materials: {activeClass?.class_name} ({activeClass?.section})
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Showing learners &amp; study materials strictly isolated to {selectedYear} &middot; {activeSection?.name} &middot; Room: {activeClass?.room_number || 'Room 101'}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => setLevel4Tab('pupils')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition ${
                      level4Tab === 'pupils'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pupils Directory ({classPupils.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLevel4Tab('materials')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition ${
                      level4Tab === 'materials'
                        ? 'bg-white text-indigo-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Class Materials ({classMaterials.length})
                  </button>
                </div>

                {activeClass && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportActiveClassPupils}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer shadow-2xs transition"
                    >
                      <Download className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Export Class (.csv)</span>
                    </button>
                    {canEnrollPupils && (
                      <button
                        type="button"
                        onClick={() => setShowBulkPupilsClassId(activeClass.class_id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 rounded-lg text-xs font-semibold cursor-pointer shadow-2xs transition"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Bulk Import</span>
                      </button>
                    )}
                  </>
                )}

                {canEnrollPupils && (
                  <button
                    onClick={() => setShowAddStudent(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-2xs transition"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add Pupil</span>
                  </button>
                )}
              </div>
            </div>

            {level4Tab === 'materials' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl text-xs">
                  <span className="font-semibold text-indigo-950">
                    Study resources, homework, and syllabi assigned specifically to {activeClass?.class_name} ({activeClass?.section})
                  </span>
                  {onOpenClassMaterials && activeClass && (
                    <button
                      type="button"
                      onClick={() => onOpenClassMaterials(activeClass.class_id)}
                      className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Open Full Materials Workspace &rarr;</span>
                    </button>
                  )}
                </div>
                {classMaterials.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 space-y-2">
                    <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                    <div className="font-semibold text-slate-700">No learning materials posted for this class yet</div>
                    {onOpenClassMaterials && activeClass && (
                      <button
                        type="button"
                        onClick={() => onOpenClassMaterials(activeClass.class_id)}
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-500 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Post Class Material</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {classMaterials.map((mat) => (
                      <div key={mat.material_id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-indigo-700 uppercase">{mat.subject}</span>
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 capitalize font-medium">
                            {mat.type.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="font-bold text-slate-900 text-xs">{mat.title}</div>
                        <p className="text-[11px] text-slate-600 line-clamp-2">{mat.description}</p>
                        <div className="text-[10px] text-slate-400 pt-1 flex items-center justify-between">
                          <span>By {mat.teacher_name}</span>
                          <span>{mat.attachment_name || 'PDF Document'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
            <>

            {/* Controls Bar: Search, Gender, Fee Status (Accounts-permitted only) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
              <div className={`${canViewFeeLedger ? 'sm:col-span-6' : 'sm:col-span-9'} relative`}>
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={pupilSearch}
                  onChange={(e) => setPupilSearch(e.target.value)}
                  placeholder="Search pupils by name or admission number..."
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {canViewFeeLedger && (
                <div className="sm:col-span-3">
                  <select
                    value={feeStatusFilter}
                    onChange={(e) => setFeeStatusFilter(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="all">Fee Status (All)</option>
                    <option value="paid">Settled / Paid (Kwacha)</option>
                    <option value="partial">Partial Balance</option>
                    <option value="unpaid">Unpaid / Arrears</option>
                  </select>
                </div>
              )}

              <div className="sm:col-span-3">
                <select
                  value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="all">Gender (All)</option>
                  <option value="Male">Male Pupils</option>
                  <option value="Female">Female Pupils</option>
                </select>
              </div>
            </div>

            {/* Pupils Table */}
            {displayedPupils.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 space-y-2">
                <Users className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="font-semibold text-slate-700">No pupils found in this class</div>
                <p>No learners match the current search filters, or no students have been assigned yet.</p>
                {canEnrollPupils && (
                  <button
                    onClick={() => setShowAddStudent(true)}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-500 transition cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Enroll First Pupil</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                      <th className="py-2.5 px-3">Pupil / Adm No</th>
                      <th className="py-2.5 px-3">Gender / DOB</th>
                      <th className="py-2.5 px-3">Guardian Contact</th>
                      {canViewFeeLedger && <th className="py-2.5 px-3 text-right">Fee Ledger ({currency})</th>}
                      {canViewFeeLedger && <th className="py-2.5 px-3 text-center">Fee Status</th>}
                      <th className="py-2.5 px-3 text-center">Attendance</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedPupils.map((pupil) => {
                      const studentFee = canViewFeeLedger ? fees.find((f) => f.student_id === pupil.student_id) : undefined;
                      const att = dbStore.getStudentAttendanceHistory(pupil.student_id);

                      return (
                        <tr key={pupil.student_id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">
                              {pupil.first_name} {pupil.last_name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {pupil.admission_no}
                            </div>
                          </td>

                          <td className="py-3 px-3 text-slate-700">
                            <div>{pupil.gender}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{pupil.dob}</div>
                          </td>

                          <td className="py-3 px-3 text-slate-700">
                            <div>{pupil.parent_name || 'Guardian Assigned'}</div>
                            <div className="text-[11px] text-slate-500">{pupil.address || 'Main Campus'}</div>
                          </td>

                          {/* Fee Ledger in Kwacha (Accounts-permitted only) */}
                          {canViewFeeLedger && (
                            <td className="py-3 px-3 text-right font-mono tabular-nums">
                              {studentFee ? (
                                <div>
                                  <span className="font-bold text-slate-900">
                                    {currency} {(Number(studentFee.paid_amount) || 0).toFixed(2)}
                                  </span>
                                  <div className="text-[10px] text-slate-400">
                                    billed: {currency} {(Number(studentFee.total_amount) || 0).toFixed(2)}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-400 font-mono">-</span>
                              )}
                            </td>
                          )}

                          {/* Fee Status Badge (Accounts-permitted only) */}
                          {canViewFeeLedger && (
                            <td className="py-3 px-3 text-center">
                              {studentFee ? (
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                    studentFee.status === 'paid'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : studentFee.status === 'partial'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {studentFee.status}
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[10px]">No Bill</span>
                              )}
                            </td>
                          )}

                          {/* Attendance */}
                          <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-700 font-semibold">
                            {att.summary.rate}%
                          </td>

                          {/* Action Controls */}
                          <td className="py-3 px-3 text-right space-x-1">
                            <button
                              onClick={() => {
                                if (onOpenReportModal) {
                                  onOpenReportModal(pupil.student_id);
                                } else {
                                  setReportModalStudentId(pupil.student_id);
                                }
                              }}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 transition"
                              title="Print Terminal Report Card"
                            >
                              <Printer className="w-3 h-3 text-slate-600" />
                              <span>Report</span>
                            </button>

                            {canRecordFeePayments && studentFee && studentFee.status !== 'paid' && (
                              <button
                                onClick={() => setSelectedFeeForPayment(studentFee)}
                                className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 transition"
                                title="Record Fee Payment in Kwacha"
                              >
                                <Banknote className="w-3 h-3" />
                                <span>Pay</span>
                              </button>
                            )}

                            {canViewFeeLedger && studentFee && Number(studentFee.paid_amount || 0) > 0 && (
                              <button
                                onClick={() => setSelectedFeeForReceipt(studentFee)}
                                className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 transition"
                                title="Print Receipt"
                              >
                                <span>Receipt</span>
                              </button>
                            )}

                            {canManagePupilRecords && (
                              <button
                                onClick={() => setStudentToEdit(pupil)}
                                className="px-2 py-1 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded text-[11px] font-medium cursor-pointer inline-flex items-center gap-1 transition"
                                title="Edit Pupil Placement"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            </>
            )}
          </div>
        </div>
      ) : (
        /* INTERACTIVE TREE EXPLORER VIEW */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Tree Left Column: Year -> Section -> Class */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-2xs">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FolderTree className="w-4 h-4 text-indigo-600" />
                <span>Academic Tree Directory</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Click any cohort to view its enrolled pupils roster
              </p>
            </div>

            <div className="space-y-4 text-xs">
              {availableYears.map((yr) => (
                <div key={yr} className="space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-indigo-950 px-2 py-1 bg-indigo-50/70 rounded-lg">
                    <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Academic Session: {yr}</span>
                  </div>

                  <div className="pl-4 space-y-3 border-l-2 border-indigo-100 ml-2">
                    {sections.map((sec) => {
                      const secClasses = classes.filter(
                        (c) =>
                          (c.academic_year === yr || c.batch_name?.includes(yr)) &&
                          (c.section_division === sec.code || sec.class_ids?.includes(c.class_id))
                      );

                      return (
                        <div key={sec.section_id} className="space-y-1.5">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-800 text-[11px]">
                            <Building2 className="w-3.5 h-3.5 text-pink-600" />
                            <span>{sec.name}</span>
                          </div>

                          <div className="pl-3 space-y-1 border-l border-slate-200 ml-1">
                            {secClasses.map((cls) => {
                              const isSelected = selectedClassId === cls.class_id && selectedYear === yr;
                              const pCount = students.filter((s) => s.class_id === cls.class_id).length;

                              return (
                                <button
                                  key={cls.class_id}
                                  onClick={() => {
                                    setSelectedYear(yr);
                                    setSelectedSectionCode(sec.code);
                                    setSelectedClassId(cls.class_id);
                                  }}
                                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left cursor-pointer transition ${
                                    isSelected
                                      ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                                      : 'hover:bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  <span className="truncate">
                                    {cls.class_name} ({cls.section})
                                  </span>
                                  <span
                                    className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                                      isSelected
                                        ? 'bg-emerald-700 text-white'
                                        : 'bg-slate-200 text-slate-700'
                                    }`}
                                  >
                                    {pCount}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Pupils Roster for Selected Node */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-6 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {activeClass ? `${activeClass.class_name} (${activeClass.section})` : 'Class Roster'}
                </h3>
                <p className="text-xs text-slate-500">
                  Academic Year: <strong className="text-slate-700">{selectedYear}</strong> &middot; Section: <strong className="text-slate-700">{activeSection?.name}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeClass && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportActiveClassPupils}
                      className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition shadow-2xs inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Export (.csv)</span>
                    </button>
                    {onOpenClassMaterials && (
                      <button
                        type="button"
                        onClick={() => onOpenClassMaterials(activeClass.class_id)}
                        className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 rounded-lg text-xs font-semibold cursor-pointer transition shadow-2xs inline-flex items-center gap-1"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Materials ({classMaterials.length})</span>
                      </button>
                    )}
                  </>
                )}
                {canEnrollPupils && (
                  <button
                    onClick={() => setShowAddStudent(true)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer transition shadow-2xs inline-flex items-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Enroll Pupil</span>
                  </button>
                )}
              </div>
            </div>

            {/* Pupils List */}
            {classPupils.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl text-xs text-slate-500">
                No pupils currently enrolled in this class.
              </div>
            ) : (
              <div className="space-y-2.5">
                {classPupils.map((pupil) => {
                  const studentFee = canViewFeeLedger ? fees.find((f) => f.student_id === pupil.student_id) : undefined;

                  return (
                    <div
                      key={pupil.student_id}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4 text-xs transition hover:bg-white hover:border-slate-300"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900">
                          {pupil.first_name} {pupil.last_name}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                          <span className="font-mono">{pupil.admission_no}</span>
                          <span>·</span>
                          <span>{pupil.gender}</span>
                          <span>·</span>
                          <span>Guardian: {pupil.parent_name || 'Guardian Assigned'}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {canViewFeeLedger && studentFee && (
                          <div className="text-right">
                            <span className="font-mono font-bold text-slate-900 block">
                              {currency} {(Number(studentFee.paid_amount) || 0).toFixed(2)}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Status: <strong className="uppercase">{studentFee.status}</strong>
                            </span>
                          </div>
                        )}

                        <button
                          onClick={() => {
                            if (onOpenReportModal) {
                              onOpenReportModal(pupil.student_id);
                            } else {
                              setReportModalStudentId(pupil.student_id);
                            }
                          }}
                          className="px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-[11px] font-semibold text-slate-800 cursor-pointer transition shadow-2xs inline-flex items-center gap-1"
                        >
                          <Printer className="w-3 h-3" />
                          <span>Report</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Global Modals for Pupil Interactions */}
      {showAddStudent && (
        <AddStudentModal
          classes={classes}
          defaultClassId={activeClass ? activeClass.class_id : undefined}
          onClose={() => setShowAddStudent(false)}
          onAdded={() => {
            refreshData();
            setNotification('Pupil successfully enrolled in class.');
          }}
        />
      )}

      {showBulkPupilsClassId !== null && (
        <BulkUploadHubModal
          initialTab="pupils"
          defaultClassId={showBulkPupilsClassId}
          onClose={() => setShowBulkPupilsClassId(null)}
          onSuccess={(msg) => {
            refreshData();
            setNotification(msg);
          }}
        />
      )}

      {/* MODAL 1: ADD / CREATE ACADEMIC YEAR */}
      {showAddYearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-md my-8 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <CalendarPlus className="w-5 h-5 text-indigo-600" />
                <h3 className="font-semibold text-slate-900 text-base">Create Academic Year</h3>
              </div>
              <button
                onClick={() => setShowAddYearModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAcademicYear} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Academic Year Title / Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 2026, 2026-2027, 2027"
                  value={yearFormName}
                  onChange={(e) => setYearFormName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Academic Year Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={yearFormStart}
                    onChange={(e) => setYearFormStart(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Academic Year End Date
                  </label>
                  <input
                    type="date"
                    required
                    value={yearFormEnd}
                    onChange={(e) => setYearFormEnd(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Initial Active Term Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. TERM 1 2026"
                    value={yearFormTerm}
                    onChange={(e) => setYearFormTerm(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Session Status
                  </label>
                  <select
                    value={yearFormStatus}
                    onChange={(e) => setYearFormStatus(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="active">Active Session</option>
                    <option value="upcoming">Upcoming Session</option>
                    <option value="completed">Completed Session</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Description / Institutional Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Annual academic cycle covering Early Childhood, Primary, and Secondary school streams."
                  value={yearFormDesc}
                  onChange={(e) => setYearFormDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-lg flex items-center gap-2.5">
                <input
                  type="checkbox"
                  id="yearFormIsActive"
                  checked={yearFormIsActive}
                  onChange={(e) => setYearFormIsActive(e.target.checked)}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                />
                <label htmlFor="yearFormIsActive" className="text-xs font-semibold text-indigo-950 cursor-pointer select-none">
                  Set this as current Active Academic Year in the system
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddYearModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-2xs cursor-pointer"
                >
                  Save Academic Year
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD CLASS TO CURRENT YEAR & SECTION */}
      {showAddClassModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-md my-8 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <School className="w-5 h-5 text-emerald-600" />
                <h3 className="font-semibold text-slate-900 text-base">
                  Add Class to {activeSection?.name || 'Section'}
                </h3>
              </div>
              <button
                onClick={() => setShowAddClassModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClass} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Academic Year:</span>
                  <span className="font-bold text-slate-900">{selectedYear}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">School Section:</span>
                  <span className="font-bold text-slate-900">{activeSection?.name}</span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Class Name (Grade / Form) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Grade 1, Grade 7, Form 3"
                  value={classFormName}
                  onChange={(e) => setClassFormName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Stream / Section *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Stream A, Blue, Green"
                    value={classFormSection}
                    onChange={(e) => setClassFormSection(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Max Capacity
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="100"
                    value={classFormCapacity}
                    onChange={(e) => setClassFormCapacity(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Room / Building Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. Room 104, Block B"
                  value={classFormRoom}
                  onChange={(e) => setClassFormRoom(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddClassModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-2xs cursor-pointer"
                >
                  Create Class
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {studentToEdit && (
        <EditStudentModal
          student={studentToEdit}
          classes={classes}
          onClose={() => setStudentToEdit(null)}
          onUpdated={() => {
            refreshData();
            setNotification('Pupil dossier updated.');
          }}
        />
      )}

      {reportModalStudentId && (
        <PrintableReportCardModal
          student={students.find((s) => s.student_id === reportModalStudentId)}
          onClose={() => setReportModalStudentId(null)}
        />
      )}

      {selectedFeeForPayment && (
        <RecordPaymentModal
          fee={selectedFeeForPayment}
          onClose={() => setSelectedFeeForPayment(null)}
          onSuccess={(_updatedFee, meta) => {
            refreshData();
            setNotification(
              meta?.autoUnlocked
                ? 'Mobile money verified and fee-balance result lock unlocked.'
                : 'Payment recorded in Kwacha ledger.'
            );
          }}
        />
      )}

      {selectedFeeForReceipt && (
        <PrintableFeeReceiptModal
          fee={selectedFeeForReceipt}
          onClose={() => setSelectedFeeForReceipt(null)}
        />
      )}
    </div>
  );
};
