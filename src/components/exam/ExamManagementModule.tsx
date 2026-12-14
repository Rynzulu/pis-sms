import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Plus,
  Trash2,
  Save,
  Upload,
  BarChart3,
  Award,
  Sliders,
  CheckCircle2,
  Printer,
  Lock,
  Unlock,
  UserCheck,
  BookOpen,
  Sparkles,
  Building2,
  Search,
  RotateCcw,
  Eye,
  Download,
  FileSpreadsheet,
  ArrowRightLeft,
  ShieldAlert,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import {
  Exam,
  ExamType,
  GradingScaleRule,
  SchoolClass,
  Student,
  SubjectDefinition,
  AssessmentColumn,
  SchoolCampus,
  CurriculumSystem,
  StudentLockCategory,
} from '../../types';
import {
  CAMBRIDGE_GRADING_SCALE,
  GPA_GRADING_SCALE,
  CBC_GRADING_SCALE,
} from '../../data/initialData';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const PrintableReportCardModal = lazyWithRetry(
  () => import('../modals/PrintableReportCardModal').then((m) => ({ default: m.PrintableReportCardModal })),
  { moduleName: 'Printable Report Cards' }
);
const LiveResultPreviewEditor = lazyWithRetry(
  () => import('./LiveResultPreviewEditor').then((m) => ({ default: m.LiveResultPreviewEditor })),
  { moduleName: 'Live Result Preview Editor' }
);
const BulkUploadHubModal = lazyWithRetry(
  () => import('../modals/BulkUploadHubModal').then((m) => ({ default: m.BulkUploadHubModal })),
  { moduleName: 'Bulk Upload Hub' }
);
const AssessmentRowsAndCriteriaPanel = lazyWithRetry(
  () => import('./AssessmentRowsAndCriteriaPanel').then((m) => ({ default: m.AssessmentRowsAndCriteriaPanel })),
  { moduleName: 'Assessment Rows & Criteria' }
);
const MigrateMarksModal = lazyWithRetry(
  () => import('./MigrateMarksModal').then((m) => ({ default: m.MigrateMarksModal })),
  { moduleName: 'Migrate Marks' }
);
const AdminPasswordConfirmModal = lazyWithRetry(
  () => import('../modals/AdminPasswordConfirmModal').then((m) => ({ default: m.AdminPasswordConfirmModal })),
  { moduleName: 'Admin Passcode Verification' }
);
import {
  computeSubjectMarksFromCriteria,
  convertPercentTo150,
  formatCriteriaSummary,
  isEndOfTermColumn,
  isEndOfTermDns,
  resolveUse150Scale,
} from '../../services/marksCriteria';
import { handleMarkInputEnter } from '../../utils/markInputNavigation';
import {
  exportClassMasterSpreadsheetCsv,
  exportDetailedEnteredResultsCsv,
  exportMultiSubjectLearnerResultsCsv,
  exportSingleSubjectResultsCsv,
} from '../../services/resultsSpreadsheetExport';
import { useAuth } from '../../context/AuthContext';
import { logResultDownloadEvent } from '../../services/auditLogger';
import { YearTermSelector } from '../common/YearTermSelector';

interface ExamManagementModuleProps {
  userRole: 'admin' | 'teacher' | 'student' | 'parent';
  initialSubTab?: 'setup' | 'grading' | 'preview_editor' | 'electives' | 'admit_cards' | 'locks' | 'scales' | 'analytics';
}

export const ExamManagementModule: React.FC<ExamManagementModuleProps> = ({ userRole, initialSubTab }) => {
  const { teacherProfile, currentRole, currentUser } = useAuth();
  const canAuthorizeResults =
    currentRole === 'superadmin' || currentRole === 'admin' || currentRole === 'headteacher';
  const canAccessFeeLocks =
    currentRole === 'superadmin' ||
    currentRole === 'admin' ||
    dbStore.isUserAuthorized(currentUser, 'can_view_fees') ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_finance');
  const canConfigureAssessment =
    userRole === 'admin' ||
    canAuthorizeResults ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_report_rows');

  // Teacher allowed classes (strict ECE / PRIMARY / SECONDARY separation) & subject assignments
  const teacherAssignments = React.useMemo(() => {
    if (userRole !== 'teacher' || !teacherProfile) return [];
    return dbStore.getSubjectAssignments().filter((sa) => sa.teacher_id === teacherProfile.teacher_id);
  }, [userRole, teacherProfile]);

  const isTeacherAssignedTo = (classId: number, subjectName: string): boolean => {
    if (userRole !== 'teacher') return true;
    if (!teacherProfile) return false;
    if (!dbStore.canTeacherAccessClass(teacherProfile.teacher_id, classId)) return false;
    const classLevelAssignments = teacherAssignments.filter((a) => a.class_id === classId);
    if (classLevelAssignments.length === 0) return true;
    return classLevelAssignments.some(
      (a) => a.subject_name.toUpperCase() === subjectName.toUpperCase()
    );
  };

  const [subTab, setSubTab] = useState<'setup' | 'grading' | 'preview_editor' | 'electives' | 'admit_cards' | 'locks' | 'scales' | 'analytics'>(
    initialSubTab && (userRole === 'admin' || !['locks', 'scales', 'electives'].includes(initialSubTab))
      ? initialSubTab
      : 'grading'
  );

  useEffect(() => {
    if (
      initialSubTab &&
      (userRole === 'admin' || !['locks', 'scales', 'electives'].includes(initialSubTab))
    ) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab, userRole]);

  // Grading Mode: Class Master Script (All subjects) vs Single Subject vs Multi-Subject (Per Student)
  const [gradingMode, setGradingMode] = useState<'class_master' | 'single_subject' | 'multi_subject'>('class_master');
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('saved');
  const [lastSavedTime, setLastSavedTime] = useState<string>('just now');

  // Continuous Assessment Single Entry Setting: Only End Term affects comment
  const [onlyEndTermAffectsComment, setOnlyEndTermAffectsComment] = useState<boolean>(true);

  // Multi-System Campuses State
  const [campuses, setCampuses] = useState<SchoolCampus[]>(() => dbStore.getCampuses());

  // Data State
  const [exams, setExams] = useState<Exam[]>(() => dbStore.getExams());
  const [classes, setClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const [students, setStudents] = useState<Student[]>(() => dbStore.getStudents());
  const [subjects, setSubjects] = useState<SubjectDefinition[]>(() => dbStore.getSubjects());
  const [gradingScales, setGradingScales] = useState<GradingScaleRule[]>(() => dbStore.getGradingScale());
  const [availableTerms, setAvailableTerms] = useState<string[]>(() => dbStore.getAvailableTerms());
  const lastActiveTermRef = React.useRef<string>(dbStore.getCurrentTerm());
  const [selectedTerm, setSelectedTerm] = useState<string>(() => dbStore.getCurrentTerm());
  const [assessmentCols, setAssessmentCols] = useState<AssessmentColumn[]>(() =>
    dbStore.getAssessmentColumns(dbStore.getCurrentTerm())
  );
  const [lockTerm, setLockTerm] = useState<string>(() => dbStore.getCurrentTerm());
  const [customLockTerm, setCustomLockTerm] = useState<string>('');
  const [resultLock, setResultLock] = useState(() => dbStore.getResultLock(dbStore.getCurrentTerm()));
  const [storeRevision, setStoreRevision] = useState(0);

  // Class Master Script (All Subjects in that Class) state
  interface ClassMasterCell {
    score: number | null;
    did_not_sit: boolean;
    grade: string;
    points: number;
    standard: string;
  }

  interface ClassMasterRow {
    student_id: number;
    student_name: string;
    admission_no: string;
    subjectScores: Record<string, ClassMasterCell>;
    totalMarks: number;
    average: number;
    overallGrade: string;
    best6Points: number;
    division: string;
  }

  const [classMasterRows, setClassMasterRows] = useState<ClassMasterRow[]>([]);

  // Helper to extract the designated End of Term column score & max marks
  const getEndTermScoreAndMax = (scores: Record<string, number | null>, finalScore: number) => {
    const endCol =
      assessmentCols.find(isEndOfTermColumn) || assessmentCols[assessmentCols.length - 1];

    if (endCol && scores[endCol.id] !== undefined && scores[endCol.id] !== null) {
      return {
        colId: endCol.id,
        score: Number(scores[endCol.id]),
        max: endCol.max_marks,
        label: endCol.label,
      };
    }
    return {
      colId: 'end_of_term',
      score: finalScore,
      max: 100,
      label: 'END OF TERM',
    };
  };

  // Filter classes & subjects strictly for teacher's assigned division / classes
  const availableClasses = React.useMemo(() => {
    if (userRole === 'teacher') {
      return teacherProfile ? dbStore.getTeacherClasses(teacherProfile.teacher_id) : [];
    }
    return classes;
  }, [classes, userRole, teacherProfile, storeRevision]);

  const visibleStudents = React.useMemo(() => {
    if (userRole !== 'teacher') return students;
    const allowedIds = new Set(availableClasses.map((c) => c.class_id));
    return students.filter((s) => s.class_id != null && allowedIds.has(s.class_id));
  }, [students, userRole, availableClasses]);

  const visibleExams = React.useMemo(() => {
    if (userRole !== 'teacher') return exams;
    const allowedIds = new Set(availableClasses.map((c) => c.class_id));
    return exams.filter((e) => allowedIds.has(e.class_id));
  }, [exams, userRole, availableClasses]);

  // Filter selections for Single Subject Mode
  const [selectedClassId, setSelectedClassId] = useState<number>(() => {
    if (userRole === 'teacher') {
      return availableClasses[0]?.class_id || 0;
    }
    const firstPrimaryStudent = students.find((s) => dbStore.isPrimaryStudent(s.student_id));
    if (firstPrimaryStudent?.class_id) return firstPrimaryStudent.class_id;
    const firstStudent = students.find((s) => s.class_id);
    if (firstStudent?.class_id) return firstStudent.class_id;
    const primaryClass = classes.find((c) => dbStore.isPrimaryClass(c));
    return primaryClass ? primaryClass.class_id : (classes[0]?.class_id || 1);
  });
  const [selectedSubjectName, setSelectedSubjectName] = useState<string>('MATHEMATICS');

  const availableSubjectsForSelectedClass = React.useMemo(() => {
    const classDiv = selectedClassId ? dbStore.getClassDivision(selectedClassId) : null;
    const divisionSubjects = classDiv ? dbStore.getSubjectsForDivision(classDiv) : subjects;
    const basePool = divisionSubjects.length > 0 ? divisionSubjects : subjects;
    if (userRole === 'teacher') {
      const assignedNames = teacherAssignments
        .filter((a) => a.class_id === selectedClassId)
        .map((a) => a.subject_name.toUpperCase());
      const filtered = basePool.filter((s) => assignedNames.includes(s.name.toUpperCase()));
      return filtered.length > 0 ? filtered : basePool;
    }
    return basePool;
  }, [subjects, userRole, teacherAssignments, selectedClassId]);

  useEffect(() => {
    if (availableClasses.length > 0 && !availableClasses.some((c) => c.class_id === selectedClassId)) {
      setSelectedClassId(availableClasses[0].class_id);
    } else if (availableClasses.length === 0 && selectedClassId !== 0) {
      setSelectedClassId(0);
    }
  }, [availableClasses, selectedClassId]);

  useEffect(() => {
    if (
      availableSubjectsForSelectedClass.length > 0 &&
      !availableSubjectsForSelectedClass.some(
        (s) => s.name.toUpperCase() === selectedSubjectName.toUpperCase()
      )
    ) {
      setSelectedSubjectName(availableSubjectsForSelectedClass[0].name);
    }
  }, [availableSubjectsForSelectedClass, selectedSubjectName]);

  // Filter selections for Multi-Subject Mode
  const [selectedStudentId, setSelectedStudentId] = useState<number>(() => {
    if (userRole === 'teacher') {
      return visibleStudents[0]?.student_id || 0;
    }
    return 5;
  });

  useEffect(() => {
    if (visibleStudents.length > 0 && !visibleStudents.some((s) => s.student_id === selectedStudentId)) {
      setSelectedStudentId(visibleStudents[0].student_id);
    } else if (visibleStudents.length === 0 && selectedStudentId !== 0) {
      setSelectedStudentId(0);
    }
  }, [visibleStudents, selectedStudentId]);

  // Single Subject entries state
  interface SingleSubjectRow {
    student_id: number;
    student_name: string;
    admission_no: string;
    did_not_sit: boolean;
    assessment_dns: Record<string, boolean>;
    assessment_scores: Record<string, number | null>;
    final_score: number | null;
    grade: string;
    standard: string;
    teacher_comment: string;
  }
  const [singleSubjectRows, setSingleSubjectRows] = useState<SingleSubjectRow[]>([]);

  // Multi Subject entries state
  interface MultiSubjectRow {
    subject_name: string;
    is_elective: boolean;
    did_not_sit: boolean;
    assessment_dns: Record<string, boolean>;
    assessment_scores: Record<string, number | null>;
    final_score: number | null;
    grade: string;
    standard: string;
    teacher_comment: string;
  }
  const [multiSubjectRows, setMultiSubjectRows] = useState<MultiSubjectRow[]>([]);

  // Create Exam Form State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<ExamType>('Final');
  const [newClassId, setNewClassId] = useState<number>(() => availableClasses[0]?.class_id || 1);
  const [newSubject, setNewSubject] = useState('MATHEMATICS');
  const [newTotalMarks, setNewTotalMarks] = useState(100);
  const [newPassingMarks, setNewPassingMarks] = useState(40);
  const [newExamDate, setNewExamDate] = useState('2026-06-25');
  const [newStartTime, setNewStartTime] = useState('08:30 AM');
  const [newEndTime, setNewEndTime] = useState('11:30 AM');
  const [newVenue, setNewVenue] = useState('Main Assembly Hall A');
  const [newInvigilator, setNewInvigilator] = useState('Chanda Mulenga');
  const [newCampusId, setNewCampusId] = useState('campus_sec');
  const [newCurriculum, setNewCurriculum] = useState<CurriculumSystem>('National_9_Point');

  // Exam Schedules Filter State
  const [examCampusFilter, setExamCampusFilter] = useState<string>('all');
  const [examTermFilter, setExamTermFilter] = useState<string>('all');
  const [examTypeFilter, setExamTypeFilter] = useState<string>('all');
  const [examSearch, setExamSearch] = useState<string>('');

  // Multi-System Scales Explorer State
  const [activeScaleTab, setActiveScaleTab] = useState<CurriculumSystem>('National_9_Point');
  const [simScore, setSimScore] = useState<number>(78);

  // Candidate Admit Cards State
  const [admitCardClassId, setAdmitCardClassId] = useState<number>(() => availableClasses[0]?.class_id || 1);

  useEffect(() => {
    if (availableClasses.length > 0 && !availableClasses.some((c) => c.class_id === newClassId)) {
      setNewClassId(availableClasses[0].class_id);
    }
    if (availableClasses.length > 0 && !availableClasses.some((c) => c.class_id === admitCardClassId)) {
      setAdmitCardClassId(availableClasses[0].class_id);
    }
  }, [availableClasses, newClassId, admitCardClassId]);

  // Column & Criteria Manager State
  const [showColManager, setShowColManager] = useState(false);

  // Bulk Import & Marks Migration State
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [showMigrateModal, setShowMigrateModal] = useState(false);

  // Per-Pupil Result Lock Controls State
  const [pupilLockSearch, setPupilLockSearch] = useState('');
  const [pupilLockClassId, setPupilLockClassId] = useState<string>('all');
  const [pupilLockFilter, setPupilLockFilter] = useState<'all' | 'locked' | 'balance'>('all');
  const [pupilLockScopeTerm, setPupilLockScopeTerm] = useState<'term' | 'global'>('term');
  const [pupilLockCategory, setPupilLockCategory] = useState<StudentLockCategory>('fee_balance');
  const [pupilLockReason, setPupilLockReason] = useState<string>(
    'Outstanding Tuition / School Fee Balance — Clear with Accounts Office to unlock results.'
  );
  const [selectedLockStudentIds, setSelectedLockStudentIds] = useState<number[]>([]);

  // Clear Mistaken Results State (Admin + Passcode Verified)
  const [showClearResultsModal, setShowClearResultsModal] = useState(false);
  const [clearScope, setClearScope] = useState<'student' | 'subject' | 'class' | 'term'>('subject');
  const [clearTerm, setClearTerm] = useState<string>(() => dbStore.getCurrentTerm());
  const [clearClassId, setClearClassId] = useState<number>(() => classes[0]?.class_id || 1);
  const [clearSubjectName, setClearSubjectName] = useState<string>('MATHEMATICS');
  const [clearStudentId, setClearStudentId] = useState<number>(() => students[0]?.student_id || 0);
  const [clearAssessmentColId, setClearAssessmentColId] = useState<string>('all');
  const [showClearPasscodeConfirm, setShowClearPasscodeConfirm] = useState(false);

  // Print Report Modal
  const [showReportModal, setShowReportModal] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [pendingDeleteExamId, setPendingDeleteExamId] = useState<number | null>(null);

  const showErrorNotice = (msg: string) => {
    setErrorBanner(msg);
    setTimeout(() => setErrorBanner((curr) => (curr === msg ? null : curr)), 4500);
  };

  const refreshAll = (termOverride?: string) => {
    const nextSystemActiveTerm = dbStore.getCurrentTerm();
    let activeTerm = termOverride || selectedTerm;
    if (!termOverride && nextSystemActiveTerm !== lastActiveTermRef.current) {
      if (dbStore.normalizeTermKey(selectedTerm) === dbStore.normalizeTermKey(lastActiveTermRef.current)) {
        activeTerm = nextSystemActiveTerm;
        setSelectedTerm(nextSystemActiveTerm);
      }
      lastActiveTermRef.current = nextSystemActiveTerm;
    }
    setExams(dbStore.getExams());
    setClasses(dbStore.getClasses());
    setStudents(dbStore.getStudents());
    setSubjects(dbStore.getSubjects());
    setCampuses(dbStore.getCampuses());
    setGradingScales(dbStore.getGradingScale());
    setAssessmentCols(dbStore.getAssessmentColumns(activeTerm));
    setAvailableTerms(dbStore.getAvailableTerms());
    setResultLock(dbStore.getResultLock(activeTerm));
    setStoreRevision((r) => r + 1);
  };

  useEffect(() => {
    setResultLock(dbStore.getResultLock(selectedTerm));
    setAssessmentCols(dbStore.getAssessmentColumns(selectedTerm));
  }, [selectedTerm]);

  useEffect(() => {
    // If exams registry is empty, guarantee instant automatic hydration
    if (exams.length === 0) {
      dbStore.seedFullExamRegistry();
      refreshAll();
    }
  }, []);

  useEffect(() => {
    return dbStore.subscribe(() => refreshAll());
  }, [selectedTerm]);

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const targetClass = classes.find((c) => c.class_id === newClassId);

    const created = dbStore.createExam({
      title: newTitle.trim(),
      exam_type: newType,
      class_id: newClassId,
      subject: newSubject,
      total_marks: Number(newTotalMarks) || 100,
      passing_marks: Number(newPassingMarks) || 40,
      exam_date: newExamDate,
      start_time: newStartTime,
      end_time: newEndTime,
      term: selectedTerm,
      academic_year: dbStore.getSystemInfo().academic_year || '2026',
      campus_id: newCampusId || targetClass?.campus_id || 'campus_sec',
      venue: newVenue.trim() || 'Main Assembly Hall A',
      invigilator_name: newInvigilator.trim() || 'Chanda Mulenga',
      status: 'Scheduled',
      curriculum_system: newCurriculum,
    });

    setExams(dbStore.getExams());
    setShowCreateModal(false);
    setNewTitle('');
    setNotification(`Successfully registered and scheduled: ${created.title}`);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleDeleteExam = (examId: number, examTitle: string) => {
    dbStore.deleteExam(examId);
    setPendingDeleteExamId(null);
    setExams(dbStore.getExams());
    setNotification(`Removed exam: ${examTitle}`);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleSeedExams = () => {
    dbStore.seedFullExamRegistry();
    refreshAll();
    setNotification('Successfully synchronized and seeded complete 8-exam official multi-system registry with candidate marks.');
    setTimeout(() => setNotification(null), 4000);
  };

  // Load Single Subject Rows
  useEffect(() => {
    if (userRole === 'teacher' && !availableClasses.some((c) => c.class_id === selectedClassId)) {
      setSingleSubjectRows([]);
      return;
    }
    const classStudents = visibleStudents.filter((s) => s.class_id === selectedClassId);
    const existingScores = dbStore.getSubjectScores(selectedTerm, selectedClassId, selectedSubjectName);
    const cols = dbStore.getAssessmentColumns(selectedTerm);

    const rows: SingleSubjectRow[] = classStudents.map((st) => {
      const rec = existingScores.find((s) => s.student_id === st.student_id);
      const didNotSit = rec ? rec.did_not_sit : false;
      const assessment_dns: Record<string, boolean> = { ...(rec?.assessment_dns || {}) };
      const hasAnyColDns = Object.values(assessment_dns).some(Boolean);
      const eotDns = didNotSit || isEndOfTermDns(cols, assessment_dns);

      const assessment_scores: Record<string, number | null> = {};
      cols.forEach((col) => {
        if (didNotSit || assessment_dns[col.id]) {
          assessment_scores[col.id] = null;
        } else if (rec && rec.assessment_scores && rec.assessment_scores[col.id] !== undefined) {
          assessment_scores[col.id] = rec.assessment_scores[col.id];
        } else {
          assessment_scores[col.id] = null;
        }
      });

      const hasAnyColNumeric = Boolean(rec) && !didNotSit && (
        cols.some((c) => !assessment_dns[c.id] && rec?.assessment_scores?.[c.id] !== null && rec?.assessment_scores?.[c.id] !== undefined) ||
        (!eotDns && rec?.assessment_scores?.end_of_term_150 !== null && rec?.assessment_scores?.end_of_term_150 !== undefined) ||
        (!hasAnyColDns && rec?.final_score !== undefined && rec?.final_score !== null)
      );
      const hasScore = hasAnyColNumeric && rec?.final_score !== undefined && rec?.final_score !== null;
      const finalScore: number | null = didNotSit ? 0 : hasScore ? rec!.final_score : null;

      const gradeInfo = didNotSit
        ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
        : finalScore !== null
        ? dbStore.convertScoreToGrade(finalScore)
        : { grade: '—', points: 0, standard: 'PENDING' };

      const endInfo = getEndTermScoreAndMax(assessment_scores, finalScore ?? 0);
      const comment = rec?.teacher_comment || (
        didNotSit || finalScore !== null
          ? onlyEndTermAffectsComment
            ? dbStore.generateCommentFromEndTerm(endInfo.score, endInfo.max, didNotSit || eotDns, selectedSubjectName)
            : dbStore.generateIntelligentComment(finalScore ?? 0, didNotSit, selectedSubjectName)
          : ''
      );

      return {
        student_id: st.student_id,
        student_name: `${st.first_name} ${st.last_name}`,
        admission_no: st.admission_no,
        did_not_sit: didNotSit,
        assessment_dns,
        assessment_scores,
        final_score: finalScore,
        grade: gradeInfo.grade,
        standard: gradeInfo.standard,
        teacher_comment: comment,
      };
    });

    setSingleSubjectRows(rows);
  }, [selectedClassId, selectedSubjectName, selectedTerm, students, assessmentCols, onlyEndTermAffectsComment, storeRevision]);

  // Load Multi Subject Rows for selected student
  useEffect(() => {
    const student = visibleStudents.find((s) => s.student_id === selectedStudentId);
    if (!student) {
      setMultiSubjectRows([]);
      return;
    }

    const enrolledSubs = dbStore.getEnrolledSubjectsForStudent(student.student_id);
    const existingScores = dbStore.getStudentSubjectScores(student.student_id, selectedTerm);
    const cols = dbStore.getAssessmentColumns(selectedTerm);

    const rows: MultiSubjectRow[] = enrolledSubs.map((subDef) => {
      const rec = existingScores.find((s) => s.subject_name.toUpperCase() === subDef.name.toUpperCase());
      const didNotSit = rec ? rec.did_not_sit : false;
      const assessment_dns: Record<string, boolean> = { ...(rec?.assessment_dns || {}) };
      const hasAnyColDns = Object.values(assessment_dns).some(Boolean);
      const eotDns = didNotSit || isEndOfTermDns(cols, assessment_dns);

      const assessment_scores: Record<string, number | null> = {};
      cols.forEach((col) => {
        if (didNotSit || assessment_dns[col.id]) {
          assessment_scores[col.id] = null;
        } else if (rec && rec.assessment_scores && rec.assessment_scores[col.id] !== undefined) {
          assessment_scores[col.id] = rec.assessment_scores[col.id];
        } else {
          assessment_scores[col.id] = null;
        }
      });

      const hasAnyColNumeric = Boolean(rec) && !didNotSit && (
        cols.some((c) => !assessment_dns[c.id] && rec?.assessment_scores?.[c.id] !== null && rec?.assessment_scores?.[c.id] !== undefined) ||
        (!eotDns && rec?.assessment_scores?.end_of_term_150 !== null && rec?.assessment_scores?.end_of_term_150 !== undefined) ||
        (!hasAnyColDns && rec?.final_score !== undefined && rec?.final_score !== null)
      );
      const hasScore = hasAnyColNumeric && rec?.final_score !== undefined && rec?.final_score !== null;
      const finalScore: number | null = didNotSit ? 0 : hasScore ? rec!.final_score : null;

      const gradeInfo = didNotSit
        ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
        : finalScore !== null
        ? dbStore.convertScoreToGrade(finalScore)
        : { grade: '—', points: 0, standard: 'PENDING' };

      const endInfo = getEndTermScoreAndMax(assessment_scores, finalScore ?? 0);
      const comment = rec?.teacher_comment || (
        didNotSit || finalScore !== null
          ? onlyEndTermAffectsComment
            ? dbStore.generateCommentFromEndTerm(endInfo.score, endInfo.max, didNotSit || eotDns, subDef.name)
            : dbStore.generateIntelligentComment(finalScore ?? 0, didNotSit, subDef.name)
          : ''
      );

      return {
        subject_name: subDef.name,
        is_elective: subDef.is_elective,
        did_not_sit: didNotSit,
        assessment_dns,
        assessment_scores,
        final_score: finalScore,
        grade: gradeInfo.grade,
        standard: gradeInfo.standard,
        teacher_comment: comment,
      };
    });

    setMultiSubjectRows(rows);
  }, [selectedStudentId, selectedTerm, students, assessmentCols, subjects, onlyEndTermAffectsComment, storeRevision]);

  // Load Class Master Script Rows (All Subjects in this Class)
  useEffect(() => {
    if (userRole === 'teacher' && !availableClasses.some((c) => c.class_id === selectedClassId)) {
      setClassMasterRows([]);
      return;
    }
    const classStudents = visibleStudents.filter((s) => s.class_id === selectedClassId);
    const classSubs = dbStore.getClassSubjects(selectedClassId);
    const existingScores = dbStore.getSubjectScores(selectedTerm, selectedClassId);

    const rows: ClassMasterRow[] = classStudents.map((st) => {
      const subjectScores: Record<string, ClassMasterCell> = {};

      classSubs.forEach((sub) => {
        const subUpper = sub.name.toUpperCase();
        const scoreRec = existingScores.find(
          (sc) => sc.student_id === st.student_id && sc.subject_name.toUpperCase() === subUpper
        );

        const didNotSit = scoreRec ? scoreRec.did_not_sit : false;
        const hasScore = Boolean(scoreRec) && !didNotSit && scoreRec?.final_score !== undefined && scoreRec?.final_score !== null;
        const score: number | null = didNotSit ? 0 : hasScore ? scoreRec!.final_score : null;
        const gradeInfo = didNotSit
          ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
          : score !== null
          ? dbStore.convertScoreToGrade(score)
          : { grade: '—', points: 0, standard: 'PENDING' };

        subjectScores[subUpper] = {
          score,
          did_not_sit: didNotSit,
          grade: gradeInfo.grade,
          points: gradeInfo.points,
          standard: gradeInfo.standard,
        };
      });

      const satScores = Object.values(subjectScores).filter((s) => !s.did_not_sit && s.score !== null);
      const enteredOrDns = Object.values(subjectScores).filter((s) => s.did_not_sit || s.score !== null);
      const totalMarks = satScores.reduce((sum, s) => sum + (s.score ?? 0), 0);
      const average = satScores.length > 0 ? Number((totalMarks / satScores.length).toFixed(1)) : 0;
      const sortedPoints = enteredOrDns.map((s) => s.points).sort((a, b) => a - b);
      const best6Points = sortedPoints.slice(0, 6).reduce((a, b) => a + b, 0);
      const division =
        enteredOrDns.length === 0
          ? 'Pending'
          : best6Points <= 12
          ? 'Division 1'
          : best6Points <= 24
          ? 'Division 2'
          : best6Points <= 36
          ? 'Division 3'
          : 'Division 4';
      const overallGrade = satScores.length > 0 ? dbStore.convertScoreToGrade(average).grade : '—';

      return {
        student_id: st.student_id,
        student_name: `${st.first_name} ${st.last_name}`,
        admission_no: st.admission_no,
        subjectScores,
        totalMarks,
        average,
        overallGrade,
        best6Points,
        division,
      };
    });

    setClassMasterRows(rows);
  }, [selectedClassId, selectedTerm, students, subjects, storeRevision]);

  const computeMasterSummary = (updatedScores: Record<string, ClassMasterCell>) => {
    const satScores = Object.values(updatedScores).filter((s) => !s.did_not_sit && s.score !== null);
    const enteredOrDns = Object.values(updatedScores).filter((s) => s.did_not_sit || s.score !== null);
    const totalMarks = satScores.reduce((sum, s) => sum + (s.score ?? 0), 0);
    const average = satScores.length > 0 ? Number((totalMarks / satScores.length).toFixed(1)) : 0;
    const sortedPoints = enteredOrDns.map((s) => s.points).sort((a, b) => a - b);
    const best6Points = sortedPoints.slice(0, 6).reduce((a, b) => a + b, 0);
    const division =
      enteredOrDns.length === 0
        ? 'Pending'
        : best6Points <= 12
        ? 'Division 1'
        : best6Points <= 24
        ? 'Division 2'
        : best6Points <= 36
        ? 'Division 3'
        : 'Division 4';
    const overallGrade = satScores.length > 0 ? dbStore.convertScoreToGrade(average).grade : '—';
    return { totalMarks, average, overallGrade, best6Points, division };
  };

  // Handle Score Change in Class Master Mode (Direct Edit on Script with Auto-Save)
  const handleMasterCellScoreChange = (studentId: number, subjectName: string, newScore: number | null) => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      showErrorNotice('Results are locked by Administration.');
      return;
    }
    if (userRole === 'teacher' && !isTeacherAssignedTo(selectedClassId, subjectName)) {
      showErrorNotice('Access Restricted: Teachers can only enter marks for classes and subjects assigned to them.');
      return;
    }

    const subUpper = subjectName.toUpperCase();
    setAutoSaveStatus('saving');

    if (newScore === null || Number.isNaN(newScore)) {
      setClassMasterRows((prev) =>
        prev.map((row) => {
          if (row.student_id !== studentId) return row;
          const updatedScores: Record<string, ClassMasterCell> = {
            ...row.subjectScores,
            [subUpper]: {
              score: null,
              did_not_sit: false,
              grade: '—',
              points: 0,
              standard: 'PENDING',
            },
          };
          return {
            ...row,
            subjectScores: updatedScores,
            ...computeMasterSummary(updatedScores),
          };
        })
      );

      dbStore.deleteStudentSubjectMark(studentId, subUpper, selectedTerm);

      setTimeout(() => {
        setAutoSaveStatus('saved');
        setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      }, 150);
      return;
    }

    const isRawMode = dbStore.getMarksCalculationCriteria(selectedClassId).score_scale_mode === 'raw';
    const clamped = isRawMode
      ? Math.max(0, Math.round(newScore * 10) / 10)
      : Math.max(0, Math.min(100, Math.round(newScore * 10) / 10));
    const gradeInfo = dbStore.convertScoreToGrade(clamped);

    setClassMasterRows((prev) =>
      prev.map((row) => {
        if (row.student_id !== studentId) return row;
        const currentCell = row.subjectScores[subUpper] || {
          score: clamped,
          did_not_sit: false,
          grade: gradeInfo.grade,
          points: gradeInfo.points,
          standard: gradeInfo.standard,
        };

        const updatedScores: Record<string, ClassMasterCell> = {
          ...row.subjectScores,
          [subUpper]: {
            ...currentCell,
            score: clamped,
            did_not_sit: false,
            grade: gradeInfo.grade,
            points: gradeInfo.points,
            standard: gradeInfo.standard,
          },
        };

        return {
          ...row,
          subjectScores: updatedScores,
          ...computeMasterSummary(updatedScores),
        };
      })
    );

    // Auto-save into database
    dbStore.autoSaveStudentSubjectMark({
      student_id: studentId,
      subject_name: subUpper,
      term: selectedTerm,
      final_score: clamped,
      did_not_sit: false,
    });

    setTimeout(() => {
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 150);
  };

  // Handle DNS Toggle in Class Master Mode
  const handleMasterCellDnsToggle = (studentId: number, subjectName: string) => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      showErrorNotice('Results are locked by Administration.');
      return;
    }
    if (userRole === 'teacher' && !isTeacherAssignedTo(selectedClassId, subjectName)) {
      showErrorNotice('Access Restricted: Teachers can only enter marks for classes and subjects assigned to them.');
      return;
    }

    const subUpper = subjectName.toUpperCase();
    setAutoSaveStatus('saving');

    setClassMasterRows((prev) =>
      prev.map((row) => {
        if (row.student_id !== studentId) return row;
        const currentCell = row.subjectScores[subUpper] || {
          score: null,
          did_not_sit: false,
          grade: '—',
          points: 0,
          standard: 'PENDING',
        };
        const nextDns = !currentCell.did_not_sit;
        const revertScore = currentCell.did_not_sit && currentCell.score === 0 ? null : currentCell.score;
        const gradeInfo = nextDns
          ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
          : revertScore !== null
          ? dbStore.convertScoreToGrade(revertScore)
          : { grade: '—', points: 0, standard: 'PENDING' };

        const updatedScores: Record<string, ClassMasterCell> = {
          ...row.subjectScores,
          [subUpper]: {
            ...currentCell,
            score: nextDns ? 0 : revertScore,
            did_not_sit: nextDns,
            grade: gradeInfo.grade,
            points: gradeInfo.points,
            standard: gradeInfo.standard,
          },
        };

        if (nextDns) {
          dbStore.autoSaveStudentSubjectMark({
            student_id: studentId,
            subject_name: subUpper,
            term: selectedTerm,
            final_score: 0,
            did_not_sit: true,
          });
        } else if (revertScore !== null) {
          dbStore.autoSaveStudentSubjectMark({
            student_id: studentId,
            subject_name: subUpper,
            term: selectedTerm,
            final_score: revertScore,
            did_not_sit: false,
          });
        } else {
          dbStore.deleteStudentSubjectMark(studentId, subUpper, selectedTerm);
        }

        return {
          ...row,
          subjectScores: updatedScores,
          ...computeMasterSummary(updatedScores),
        };
      })
    );

    setTimeout(() => {
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 150);
  };

  // Handle Score Change in Single Subject Mode (Auto-save)
  const handleSingleScoreChange = (studentId: number, scoreVal: number | null) => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      showErrorNotice(`Results are locked by Administration for ${selectedTerm}.`);
      return;
    }
    if (userRole === 'teacher' && !isTeacherAssignedTo(selectedClassId, selectedSubjectName)) {
      showErrorNotice('Access Restricted: Teachers can only enter marks for classes and subjects assigned to them.');
      return;
    }
    setAutoSaveStatus('saving');

    if (scoreVal === null || Number.isNaN(scoreVal)) {
      setSingleSubjectRows((prev) =>
        prev.map((row) =>
          row.student_id === studentId
            ? {
                ...row,
                final_score: null,
                grade: '—',
                standard: 'PENDING',
                teacher_comment: '',
              }
            : row
        )
      );
      dbStore.deleteStudentSubjectMark(studentId, selectedSubjectName, selectedTerm);
    } else {
      const isRawMode = dbStore.getMarksCalculationCriteria(selectedClassId).score_scale_mode === 'raw';
      const clamped = isRawMode
        ? Math.max(0, Math.round(scoreVal * 10) / 10)
        : Math.max(0, Math.min(100, scoreVal));
      const gradeInfo = dbStore.convertScoreToGrade(clamped);

      setSingleSubjectRows((prev) =>
        prev.map((row) => {
          if (row.student_id !== studentId) return row;
          const endInfo = getEndTermScoreAndMax(row.assessment_scores, clamped);
          const autoComment = onlyEndTermAffectsComment
            ? dbStore.generateCommentFromEndTerm(endInfo.score, endInfo.max, false, selectedSubjectName)
            : dbStore.generateIntelligentComment(clamped, false, selectedSubjectName);

          // Auto-save to database
          dbStore.autoSaveStudentSubjectMark({
            student_id: studentId,
            subject_name: selectedSubjectName,
            term: selectedTerm,
            final_score: clamped,
            did_not_sit: false,
            assessment_scores: row.assessment_scores,
            teacher_comment: autoComment,
          });

          return {
            ...row,
            final_score: clamped,
            grade: gradeInfo.grade,
            standard: gradeInfo.standard,
            teacher_comment: autoComment,
          };
        })
      );
    }

    setTimeout(() => {
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 150);
  };

  // Handle DNS Toggle in Single Subject Mode (Auto-save)
  const handleSingleDnsToggle = (studentId: number) => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      showErrorNotice(`Results are locked by Administration for ${selectedTerm}.`);
      return;
    }
    if (userRole === 'teacher' && !isTeacherAssignedTo(selectedClassId, selectedSubjectName)) {
      showErrorNotice('Access Restricted: Teachers can only enter marks for classes and subjects assigned to them.');
      return;
    }
    setAutoSaveStatus('saving');
    setSingleSubjectRows((prev) =>
      prev.map((row) => {
        if (row.student_id !== studentId) return row;
        const nextDns = !row.did_not_sit;
        const revertScore = row.did_not_sit && row.final_score === 0 ? null : row.final_score;
        const gradeInfo = nextDns
          ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
          : revertScore !== null
          ? dbStore.convertScoreToGrade(revertScore)
          : { grade: '—', points: 0, standard: 'PENDING' };

        const autoComment = nextDns || revertScore !== null
          ? (() => {
              const endInfo = getEndTermScoreAndMax(row.assessment_scores, revertScore ?? 0);
              return onlyEndTermAffectsComment
                ? dbStore.generateCommentFromEndTerm(endInfo.score, endInfo.max, nextDns, selectedSubjectName)
                : dbStore.generateIntelligentComment(revertScore ?? 0, nextDns, selectedSubjectName);
            })()
          : '';

        if (nextDns || revertScore !== null || Object.values(row.assessment_dns).some(Boolean)) {
          dbStore.autoSaveStudentSubjectMark({
            student_id: studentId,
            subject_name: selectedSubjectName,
            term: selectedTerm,
            final_score: nextDns ? 0 : revertScore,
            did_not_sit: nextDns,
            assessment_dns: row.assessment_dns,
            assessment_scores: row.assessment_scores,
            teacher_comment: autoComment,
          });
        } else {
          dbStore.deleteStudentSubjectMark(studentId, selectedSubjectName, selectedTerm);
        }

        return {
          ...row,
          did_not_sit: nextDns,
          final_score: nextDns ? 0 : revertScore,
          grade: gradeInfo.grade,
          standard: gradeInfo.standard,
          teacher_comment: autoComment,
        };
      })
    );

    setTimeout(() => {
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 150);
  };

  // Handle Per-Test DNS Toggle in Single Subject Mode (Auto-save)
  const handleSingleComponentDnsToggle = (studentId: number, colId: string) => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      setNotification(`Results are locked by Administration for ${selectedTerm}.`);
      setTimeout(() => setNotification(null), 3500);
      return;
    }
    if (userRole === 'teacher' && !isTeacherAssignedTo(selectedClassId, selectedSubjectName)) {
      setNotification('Access Restricted: Teachers can only enter marks for classes and subjects assigned to them.');
      setTimeout(() => setNotification(null), 3500);
      return;
    }
    setAutoSaveStatus('saving');
    setSingleSubjectRows((prev) =>
      prev.map((row) => {
        if (row.student_id !== studentId) return row;
        const targetCol = assessmentCols.find((c) => c.id === colId);
        const colIsEot = targetCol ? isEndOfTermColumn(targetCol) : false;
        const nextColDns = !row.assessment_dns[colId];
        const updatedDns: Record<string, boolean> = { ...row.assessment_dns };
        const updatedScores: Record<string, number | null> = { ...row.assessment_scores };

        if (nextColDns) {
          updatedDns[colId] = true;
          updatedScores[colId] = null;
          if (colIsEot) {
            updatedDns.end_of_term = true;
            updatedScores.end_of_term = null;
            updatedScores.end_of_term_150 = null;
          }
        } else {
          delete updatedDns[colId];
          if (colIsEot) {
            delete updatedDns.end_of_term;
          } else {
            delete updatedDns.ca_pct;
          }
        }

        const hasAnyEntered = assessmentCols.some(
          (col) => !updatedDns[col.id] && updatedScores[col.id] !== null && updatedScores[col.id] !== undefined
        );
        const hasAnyDns = Object.values(updatedDns).some(Boolean);

        if (!hasAnyEntered && !hasAnyDns) {
          dbStore.deleteStudentSubjectMark(studentId, selectedSubjectName, selectedTerm);
          return {
            ...row,
            assessment_dns: updatedDns,
            assessment_scores: updatedScores,
            final_score: null,
            grade: '—',
            standard: 'PENDING',
            teacher_comment: '',
          };
        }

        const criteria = dbStore.getMarksCalculationCriteria(selectedClassId);
        const isPrimary = resolveUse150Scale(dbStore.isPrimaryStudent(studentId), criteria);
        const computed = computeSubjectMarksFromCriteria(updatedScores, assessmentCols, criteria, {
          isPrimary,
          assessmentDns: updatedDns,
        });
        const total = computed.finalScore;
        updatedScores.ca_pct = computed.caPct;
        if (isPrimary) {
          updatedScores.end_of_term_150 = computed.endOfTermPrimary150;
        }
        const gradeInfo =
          total !== null
            ? dbStore.convertScoreToGrade(total)
            : { grade: '—', points: 0, standard: 'PENDING' };
        const eotDns = isEndOfTermDns(assessmentCols, updatedDns);
        const endInfo = getEndTermScoreAndMax(updatedScores, total ?? 0);
        const autoComment =
          total !== null
            ? onlyEndTermAffectsComment
              ? dbStore.generateCommentFromEndTerm(endInfo.score, endInfo.max, eotDns, selectedSubjectName)
              : dbStore.generateIntelligentComment(total, false, selectedSubjectName)
            : '';

        dbStore.autoSaveStudentSubjectMark({
          student_id: studentId,
          subject_name: selectedSubjectName,
          term: selectedTerm,
          final_score: total,
          did_not_sit: false,
          assessment_dns: updatedDns,
          assessment_scores: updatedScores,
          teacher_comment: autoComment,
        });

        return {
          ...row,
          did_not_sit: false,
          assessment_dns: updatedDns,
          assessment_scores: updatedScores,
          final_score: total,
          grade: gradeInfo.grade,
          standard: gradeInfo.standard,
          teacher_comment: autoComment,
        };
      })
    );

    setTimeout(() => {
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 150);
  };

  // Handle Assessment Component Score change in Single Subject Mode (Auto-save)
  const handleSingleComponentChange = (studentId: number, colId: string, val: number | null) => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      showErrorNotice(`Results are locked by Administration for ${selectedTerm}.`);
      return;
    }
    if (userRole === 'teacher' && !isTeacherAssignedTo(selectedClassId, selectedSubjectName)) {
      showErrorNotice('Access Restricted: Teachers can only enter marks for classes and subjects assigned to them.');
      return;
    }
    setAutoSaveStatus('saving');
    setSingleSubjectRows((prev) =>
      prev.map((row) => {
        if (row.student_id !== studentId) return row;
        const hasVal = val !== null && !Number.isNaN(val);
        const updatedDns: Record<string, boolean> = { ...row.assessment_dns };
        const targetCol = assessmentCols.find((c) => c.id === colId);
        const colIsEot = targetCol ? isEndOfTermColumn(targetCol) : false;
        if (hasVal) {
          delete updatedDns[colId];
          if (colIsEot) {
            delete updatedDns.end_of_term;
          } else {
            delete updatedDns.ca_pct;
          }
        }
        const updatedScores: Record<string, number | null> = {
          ...row.assessment_scores,
          [colId]: hasVal ? val : null,
        };
        const hasAnyEntered = assessmentCols.some(
          (col) => !updatedDns[col.id] && updatedScores[col.id] !== null && updatedScores[col.id] !== undefined
        );
        const hasAnyDns = Object.values(updatedDns).some(Boolean);
        if (!hasAnyEntered && !hasAnyDns) {
          dbStore.deleteStudentSubjectMark(studentId, selectedSubjectName, selectedTerm);
          return {
            ...row,
            assessment_dns: updatedDns,
            assessment_scores: updatedScores,
            final_score: null,
            grade: '—',
            standard: 'PENDING',
            teacher_comment: '',
          };
        }

        const criteria = dbStore.getMarksCalculationCriteria(selectedClassId);
        const isPrimary = resolveUse150Scale(dbStore.isPrimaryStudent(studentId), criteria);
        const computed = computeSubjectMarksFromCriteria(updatedScores, assessmentCols, criteria, {
          isPrimary,
          assessmentDns: updatedDns,
        });
        const total = computed.finalScore;
        updatedScores.ca_pct = computed.caPct;
        if (isPrimary) {
          updatedScores.end_of_term_150 = computed.endOfTermPrimary150;
        }
        const gradeInfo =
          total !== null
            ? dbStore.convertScoreToGrade(total)
            : { grade: '—', points: 0, standard: 'PENDING' };

        const eotDns = isEndOfTermDns(assessmentCols, updatedDns);
        const endInfo = getEndTermScoreAndMax(updatedScores, total ?? 0);

        const autoComment =
          total !== null
            ? onlyEndTermAffectsComment
              ? dbStore.generateCommentFromEndTerm(endInfo.score, endInfo.max, eotDns, selectedSubjectName)
              : dbStore.generateIntelligentComment(total, false, selectedSubjectName)
            : '';

        // Auto-save
        dbStore.autoSaveStudentSubjectMark({
          student_id: studentId,
          subject_name: selectedSubjectName,
          term: selectedTerm,
          final_score: total,
          did_not_sit: false,
          assessment_dns: updatedDns,
          assessment_scores: updatedScores,
          teacher_comment: autoComment,
        });

        return {
          ...row,
          assessment_dns: updatedDns,
          assessment_scores: updatedScores,
          final_score: total,
          grade: gradeInfo.grade,
          standard: gradeInfo.standard,
          teacher_comment: autoComment,
        };
      })
    );

    setTimeout(() => {
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 150);
  };

  // Handle Multi Subject Score Change (Auto-save)
  const handleMultiScoreChange = (subjectName: string, scoreVal: number | null) => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      showErrorNotice(`Results are locked by Administration for ${selectedTerm}.`);
      return;
    }
    setAutoSaveStatus('saving');

    if (scoreVal === null || Number.isNaN(scoreVal)) {
      setMultiSubjectRows((prev) =>
        prev.map((row) =>
          row.subject_name === subjectName
            ? {
                ...row,
                final_score: null,
                grade: '—',
                standard: 'PENDING',
                teacher_comment: '',
              }
            : row
        )
      );
      dbStore.deleteStudentSubjectMark(selectedStudentId, subjectName, selectedTerm);
    } else {
      const studentClassId = visibleStudents.find((s) => s.student_id === selectedStudentId)?.class_id ?? selectedClassId;
      const isRawMode = dbStore.getMarksCalculationCriteria(studentClassId).score_scale_mode === 'raw';
      const clamped = isRawMode
        ? Math.max(0, Math.round(scoreVal * 10) / 10)
        : Math.max(0, Math.min(100, scoreVal));
      const gradeInfo = dbStore.convertScoreToGrade(clamped);

      setMultiSubjectRows((prev) =>
        prev.map((row) => {
          if (row.subject_name !== subjectName) return row;
          const autoComment = dbStore.generateIntelligentComment(clamped, false, subjectName);

          // Auto-save
          dbStore.autoSaveStudentSubjectMark({
            student_id: selectedStudentId,
            subject_name: subjectName,
            term: selectedTerm,
            final_score: clamped,
            did_not_sit: false,
            assessment_dns: row.assessment_dns,
            assessment_scores: row.assessment_scores,
            teacher_comment: autoComment,
          });

          return {
            ...row,
            final_score: clamped,
            grade: gradeInfo.grade,
            standard: gradeInfo.standard,
            teacher_comment: autoComment,
          };
        })
      );
    }

    setTimeout(() => {
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 150);
  };

  // Handle Multi Subject DNS Toggle (Auto-save)
  const handleMultiDnsToggle = (subjectName: string) => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      showErrorNotice(`Results are locked by Administration for ${selectedTerm}.`);
      return;
    }
    setAutoSaveStatus('saving');
    setMultiSubjectRows((prev) =>
      prev.map((row) => {
        if (row.subject_name !== subjectName) return row;
        const nextDns = !row.did_not_sit;
        const revertScore = row.did_not_sit && row.final_score === 0 ? null : row.final_score;
        const gradeInfo = nextDns
          ? { grade: 'DNS', points: 9, standard: 'DID NOT SIT' }
          : revertScore !== null
          ? dbStore.convertScoreToGrade(revertScore)
          : { grade: '—', points: 0, standard: 'PENDING' };
        const autoComment =
          nextDns || revertScore !== null
            ? dbStore.generateIntelligentComment(revertScore ?? 0, nextDns, subjectName)
            : '';

        if (nextDns || revertScore !== null || Object.values(row.assessment_dns).some(Boolean)) {
          dbStore.autoSaveStudentSubjectMark({
            student_id: selectedStudentId,
            subject_name: subjectName,
            term: selectedTerm,
            final_score: nextDns ? 0 : revertScore,
            did_not_sit: nextDns,
            assessment_dns: row.assessment_dns,
            assessment_scores: row.assessment_scores,
            teacher_comment: autoComment,
          });
        } else {
          dbStore.deleteStudentSubjectMark(selectedStudentId, subjectName, selectedTerm);
        }

        return {
          ...row,
          did_not_sit: nextDns,
          final_score: nextDns ? 0 : revertScore,
          grade: gradeInfo.grade,
          standard: gradeInfo.standard,
          teacher_comment: autoComment,
        };
      })
    );
  };

  // Handle Per-Test DNS Toggle in Multi Subject Mode (Auto-save)
  const handleMultiComponentDnsToggle = (subjectName: string, colId: string) => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      setNotification(`Results are locked by Administration for ${selectedTerm}.`);
      setTimeout(() => setNotification(null), 3500);
      return;
    }
    setAutoSaveStatus('saving');
    setMultiSubjectRows((prev) =>
      prev.map((row) => {
        if (row.subject_name !== subjectName) return row;
        const targetCol = assessmentCols.find((c) => c.id === colId);
        const colIsEot = targetCol ? isEndOfTermColumn(targetCol) : false;
        const nextColDns = !row.assessment_dns[colId];
        const updatedDns: Record<string, boolean> = { ...row.assessment_dns };
        const updatedScores: Record<string, number | null> = { ...row.assessment_scores };

        if (nextColDns) {
          updatedDns[colId] = true;
          updatedScores[colId] = null;
          if (colIsEot) {
            updatedDns.end_of_term = true;
            updatedScores.end_of_term = null;
            updatedScores.end_of_term_150 = null;
          }
        } else {
          delete updatedDns[colId];
          if (colIsEot) {
            delete updatedDns.end_of_term;
          } else {
            delete updatedDns.ca_pct;
          }
        }

        const hasAnyEntered = assessmentCols.some(
          (col) => !updatedDns[col.id] && updatedScores[col.id] !== null && updatedScores[col.id] !== undefined
        );
        const hasAnyDns = Object.values(updatedDns).some(Boolean);

        if (!hasAnyEntered && !hasAnyDns) {
          dbStore.deleteStudentSubjectMark(selectedStudentId, subjectName, selectedTerm);
          return {
            ...row,
            assessment_dns: updatedDns,
            assessment_scores: updatedScores,
            final_score: null,
            grade: '—',
            standard: 'PENDING',
            teacher_comment: '',
          };
        }

        const studentClassId = visibleStudents.find((s) => s.student_id === selectedStudentId)?.class_id ?? selectedClassId;
        const criteria = dbStore.getMarksCalculationCriteria(studentClassId);
        const isPrimary = resolveUse150Scale(dbStore.isPrimaryStudent(selectedStudentId), criteria);
        const computed = computeSubjectMarksFromCriteria(updatedScores, assessmentCols, criteria, {
          isPrimary,
          assessmentDns: updatedDns,
        });
        const total = computed.finalScore;
        updatedScores.ca_pct = computed.caPct;
        if (isPrimary) {
          updatedScores.end_of_term_150 = computed.endOfTermPrimary150;
        }
        const gradeInfo =
          total !== null
            ? dbStore.convertScoreToGrade(total)
            : { grade: '—', points: 0, standard: 'PENDING' };
        const autoComment =
          total !== null ? dbStore.generateIntelligentComment(total, false, subjectName) : '';

        dbStore.autoSaveStudentSubjectMark({
          student_id: selectedStudentId,
          subject_name: subjectName,
          term: selectedTerm,
          final_score: total,
          did_not_sit: false,
          assessment_dns: updatedDns,
          assessment_scores: updatedScores,
          teacher_comment: autoComment,
        });

        return {
          ...row,
          did_not_sit: false,
          assessment_dns: updatedDns,
          assessment_scores: updatedScores,
          final_score: total,
          grade: gradeInfo.grade,
          standard: gradeInfo.standard,
          teacher_comment: autoComment,
        };
      })
    );

    setTimeout(() => {
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 150);
  };

  // Save Single Subject Entries
  const handleSaveSingleSubject = () => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      showErrorNotice('Results are locked by Administration. Editing is restricted.');
      return;
    }

    const payload = singleSubjectRows.map((r) => ({
      student_id: r.student_id,
      subject_name: selectedSubjectName,
      term: selectedTerm,
      did_not_sit: r.did_not_sit,
      assessment_dns: r.assessment_dns,
      assessment_scores: r.assessment_scores,
      final_score: r.did_not_sit ? 0 : r.final_score,
      teacher_comment: r.teacher_comment,
    }));

    const enteredCount = payload.filter(
      (r) => r.did_not_sit || r.final_score !== null || Object.values(r.assessment_dns).some(Boolean)
    ).length;
    dbStore.saveSubjectScoresBatch(payload);
    setNotification(`Successfully committed results for ${selectedSubjectName} (${enteredCount} entered records).`);
    setTimeout(() => setNotification(null), 3000);
  };

  // Save Multi Subject Entries
  const handleSaveMultiSubject = () => {
    if (resultLock.locked_for_teachers && userRole !== 'admin') {
      showErrorNotice('Results are locked by Administration. Editing is restricted.');
      return;
    }

    const payload = multiSubjectRows.map((r) => ({
      student_id: selectedStudentId,
      subject_name: r.subject_name,
      term: selectedTerm,
      did_not_sit: r.did_not_sit,
      assessment_dns: r.assessment_dns,
      assessment_scores: r.assessment_scores,
      final_score: r.did_not_sit ? 0 : r.final_score,
      teacher_comment: r.teacher_comment,
    }));

    dbStore.saveSubjectScoresBatch(payload);
    const st = visibleStudents.find((s) => s.student_id === selectedStudentId);
    setNotification(`Successfully committed multi-subject marks for ${st?.first_name || 'learner'} ${st?.last_name || ''}.`);
    setTimeout(() => setNotification(null), 3000);
  };


  // Auto-generate all comments for current single subject view
  const handleAutofillComments = () => {
    setSingleSubjectRows((prev) =>
      prev.map((r) => {
        if (!r.did_not_sit && r.final_score === null) {
          return { ...r, teacher_comment: '' };
        }
        const endInfo = getEndTermScoreAndMax(r.assessment_scores, r.final_score ?? 0);
        const autoComment = onlyEndTermAffectsComment
          ? dbStore.generateCommentFromEndTerm(endInfo.score, endInfo.max, r.did_not_sit, selectedSubjectName)
          : dbStore.generateIntelligentComment(r.final_score ?? 0, r.did_not_sit, selectedSubjectName);

        return {
          ...r,
          teacher_comment: autoComment,
        };
      })
    );
    setNotification(
      onlyEndTermAffectsComment
        ? `Reflected all comments based strictly on End of Term examination marks.`
        : `Reflected all comments based on combined overall marks.`
    );
    setTimeout(() => setNotification(null), 3500);
  };

  // Toggle Elective for a student
  const handleToggleElective = (studentId: number, subjectName: string) => {
    const studentElectives = dbStore.getStudentElectives(studentId);
    if (studentElectives.includes(subjectName.toUpperCase())) {
      dbStore.removeElectiveFromStudent(studentId, subjectName);
    } else {
      dbStore.assignElectiveToStudent(studentId, subjectName);
    }
    refreshAll();
  };

  // Export Spreadsheet (.csv) of Results Entered for the active grading view
  const handleExportCurrentResultsCsv = () => {
    const targetClass = availableClasses.find((c) => c.class_id === selectedClassId);
    const classLabel = targetClass
      ? `${targetClass.class_name} ${targetClass.section}`.trim()
      : `Class_${selectedClassId}`;

    if (gradingMode === 'class_master') {
      if (classMasterRows.length === 0) {
        setNotification('No enrolled learners in this class cohort to export.');
        setTimeout(() => setNotification(null), 3000);
        return;
      }
      const subjectNames = dbStore.getClassSubjects(selectedClassId).map((s) => s.name);
      const res = exportClassMasterSpreadsheetCsv({
        classLabel,
        term: selectedTerm,
        subjectNames,
        rows: classMasterRows,
      });
      logResultDownloadEvent({
        user: currentUser,
        role: currentRole,
        action: 'csv_export',
        target_label: `${classLabel} Master Sheet CSV`,
        target_class_id: selectedClassId,
        term: selectedTerm,
        record_count: res.rowCount,
      });
      setNotification(`Exported ${res.filename} (${res.rowCount} learner rows).`);
      setTimeout(() => setNotification(null), 3500);
      return;
    }

    if (gradingMode === 'single_subject') {
      if (singleSubjectRows.length === 0) {
        setNotification('No enrolled learners in this class cohort to export.');
        setTimeout(() => setNotification(null), 3000);
        return;
      }
      const res = exportSingleSubjectResultsCsv({
        classLabel,
        subjectName: selectedSubjectName,
        term: selectedTerm,
        assessmentCols,
        rows: singleSubjectRows,
      });
      logResultDownloadEvent({
        user: currentUser,
        role: currentRole,
        action: 'csv_export',
        target_label: `${classLabel} · ${selectedSubjectName} CSV`,
        target_class_id: selectedClassId,
        term: selectedTerm,
        record_count: res.rowCount,
      });
      setNotification(`Exported ${res.filename} (${res.rowCount} learner rows).`);
      setTimeout(() => setNotification(null), 3500);
      return;
    }

    const st = visibleStudents.find((s) => s.student_id === selectedStudentId);
    if (!st || multiSubjectRows.length === 0) {
      setNotification('Select a learner with enrolled subjects to export.');
      setTimeout(() => setNotification(null), 3000);
      return;
    }
    const stuClassObj = availableClasses.find((c) => c.class_id === st.class_id);
    const stuClassLabel = stuClassObj
      ? `${stuClassObj.class_name} ${stuClassObj.section}`.trim()
      : `${st.class_name || ''} ${st.section || ''}`.trim();
    const res = exportMultiSubjectLearnerResultsCsv({
      studentName: `${st.first_name} ${st.last_name}`.trim(),
      admissionNo: st.admission_no,
      classLabel: stuClassLabel,
      term: selectedTerm,
      assessmentCols,
      rows: multiSubjectRows,
    });
    logResultDownloadEvent({
      user: currentUser,
      role: currentRole,
      action: 'csv_export',
      target_label: `${st.first_name} ${st.last_name} Results CSV`,
      target_class_id: st.class_id ?? null,
      term: selectedTerm,
      record_count: res.rowCount,
    });
    setNotification(`Exported ${res.filename} (${res.rowCount} subjects).`);
    setTimeout(() => setNotification(null), 3500);
  };

  // Export Detailed Entered Results (all entered subjects + test breakdown + comments)
  const handleExportDetailedEnteredCsv = () => {
    const res = exportDetailedEnteredResultsCsv({
      classId: selectedClassId,
      term: selectedTerm,
      classes: availableClasses,
      students: visibleStudents,
      assessmentCols,
    });
    if (res.rowCount === 0) {
      setNotification(`No entered results found yet for this class in ${selectedTerm}.`);
      setTimeout(() => setNotification(null), 3500);
      return;
    }
    const targetClass = availableClasses.find((c) => c.class_id === selectedClassId);
    logResultDownloadEvent({
      user: currentUser,
      role: currentRole,
      action: 'csv_export',
      target_label: `${targetClass ? `${targetClass.class_name} ${targetClass.section}` : 'Class'} Detailed Results CSV`,
      target_class_id: selectedClassId,
      term: selectedTerm,
      record_count: res.rowCount,
    });
    setNotification(`Exported ${res.filename} (${res.rowCount} entered subject results).`);
    setTimeout(() => setNotification(null), 3500);
  };

  const isTeacherLocked = resultLock.locked_for_teachers && userRole === 'teacher';

  return (
    <div className="space-y-6">
      {/* Module Title Banner */}
      <div className="p-5 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              Examination &amp; Continuous Assessment Center
            </h2>
            <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] font-mono font-bold rounded">
              9-POINT SCALE &amp; ECZ/CAMBRIDGE
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Create scheduled exams, record single-subject or multi-subject marks, continuous test columns, and elective allocations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Official Report Card */}
          <button
            onClick={() => setShowReportModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer shadow-2xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Terminal Report Card</span>
          </button>
        </div>
      </div>

      {/* Lock Notification Banner (if locked for active term) */}
      {resultLock.locked_for_teachers && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Results Locked for {selectedTerm}:</strong> {resultLock.locked_reason || 'Editing is restricted for teachers during official moderation.'}
            </span>
          </div>
          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => {
                setLockTerm(selectedTerm);
                setSubTab('locks');
              }}
              className="text-[11px] font-bold text-amber-800 underline cursor-pointer"
            >
              Manage lock for {selectedTerm}
            </button>
          )}
        </div>
      )}

      {/* Sub Tabs Navigation */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">

        <button
          onClick={() => setSubTab('preview_editor')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'preview_editor' ? 'bg-white text-indigo-950 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Eye className="w-3.5 h-3.5 text-indigo-600" />
          <span>Results Preview &amp; Editor</span>
          <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] rounded font-mono font-bold">WYSIWYG</span>
        </button>

        <button
          onClick={() => setSubTab('grading')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'grading' ? 'bg-white text-indigo-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award className="w-3.5 h-3.5 text-indigo-600" />
          <span>Results Entry &amp; Continuous Assessment</span>
        </button>

        {userRole === 'admin' && (
          <button
            onClick={() => setSubTab('electives')}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'electives' ? 'bg-white text-emerald-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Assign Elective Subjects</span>
          </button>
        )}

        {(userRole === 'admin' || userRole === 'teacher') && (
          <button
            onClick={() => setSubTab('setup')}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'setup' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-slate-600" />
            <span>Exam Schedules ({visibleExams.length})</span>
          </button>
        )}

        <button
          onClick={() => setSubTab('analytics')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'analytics' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
          <span>Performance Analytics</span>
        </button>

        {userRole === 'admin' && (
          <button
            onClick={() => setSubTab('locks')}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'locks' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Lock className="w-3.5 h-3.5 text-rose-600" />
            <span>Lock / Unlock Results</span>
          </button>
        )}

        {userRole === 'admin' && (
          <button
            onClick={() => setSubTab('scales')}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'scales' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-purple-600" />
            <span>9-Point Grading Scale</span>
          </button>
        )}
      </div>

      {errorBanner && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-rose-500 hover:text-rose-700 font-bold cursor-pointer px-1"
          >
            &times;
          </button>
        </div>
      )}

      {notification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{notification}</span>
        </div>
      )}

      {/* 0.1 RESULTS PREVIEW & LIVE IN-PLACE EDITOR TAB */}
      {subTab === 'preview_editor' && (
        <LazyModuleBoundary name="Live Result Preview Editor">
          <LiveResultPreviewEditor
            userRole={userRole}
            initialClassId={selectedClassId}
            initialStudentId={selectedStudentId}
            onBack={() => setSubTab('grading')}
          />
        </LazyModuleBoundary>
      )}

      {/* 1. GRADING & MARKS ENTRY TAB */}
      {subTab === 'grading' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          {/* Top Control Bar: Mode Toggle + Column Manager */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-bold text-slate-900 text-sm">
                  Grades &amp; Marks Entry
                </h3>
                <button
                  type="button"
                  onClick={() => setSubTab('preview_editor')}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                  title="Open live interactive visual report card editor"
                >
                  <Eye className="w-3.5 h-3.5 text-indigo-600" />
                  <span>WYSIWYG Preview &amp; Editor &rarr;</span>
                </button>
                {/* 3-Way Mode Toggle */}
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100 text-xs shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setGradingMode('class_master')}
                    className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                      gradingMode === 'class_master'
                        ? 'bg-indigo-600 text-white shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Class Master (All Subjects)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGradingMode('single_subject')}
                    className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer ${
                      gradingMode === 'single_subject'
                        ? 'bg-indigo-600 text-white shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Per Subject (All Students)
                  </button>
                  <button
                    type="button"
                    onClick={() => setGradingMode('multi_subject')}
                    className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer ${
                      gradingMode === 'multi_subject'
                        ? 'bg-indigo-600 text-white shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Per Learner Script
                  </button>
                </div>

                {/* Live Auto-Save Pill */}
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800">
                  <span className={`w-2 h-2 rounded-full ${autoSaveStatus === 'saving' ? 'bg-amber-500 animate-ping' : 'bg-emerald-500'}`} />
                  <span>
                    {autoSaveStatus === 'saving'
                      ? '⚡ Auto-saving mark...'
                      : `⚡ Live Auto-Save Active (${lastSavedTime})`}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {gradingMode === 'class_master'
                  ? 'Interactive class master script showing all subjects in that class. Edit any cell directly to auto-save and recalculate averages in real time.'
                  : gradingMode === 'single_subject'
                  ? 'Input marks for a specific subject across all class students, manage continuous assessment columns (Test 1, Test 2), and set Did Not Sit (DNS).'
                  : 'View and input all subjects for a specific learner at once with dynamic comments and continuous assessment breakdown.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Export Entered Results Spreadsheet (.csv) */}
              <button
                type="button"
                onClick={handleExportCurrentResultsCsv}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
                title="Download Excel-compatible CSV spreadsheet of results entered in the current view"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Export Spreadsheet (.csv)</span>
              </button>
              {/* Bulk Upload Marks & Results Button */}
              <button
                onClick={() => setShowBulkImport(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors cursor-pointer shadow-2xs"
                title="Bulky upload of results and marks and pupils in the simplest way (CSV / Excel)"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Bulk Upload Marks &amp; Results</span>
              </button>
              {/* Migrate Marks (Subject -> Subject or Test -> Test) */}
              <button
                type="button"
                onClick={() => setShowMigrateModal(true)}
                disabled={isTeacherLocked}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors border shadow-2xs ${
                  isTeacherLocked
                    ? 'bg-slate-200 text-slate-400 border-slate-200 cursor-not-allowed'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200 cursor-pointer'
                }`}
                title="Migrate (move or copy) marks from one subject to another or from one test to another"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-amber-700" />
                <span>Migrate Marks</span>
              </button>
              {/* Clear Mistakenly Entered Results (Admin Passcode Protected) */}
              {(userRole === 'admin' || canAuthorizeResults) && (
                <button
                  type="button"
                  onClick={() => {
                    setClearTerm(selectedTerm);
                    setClearClassId(selectedClassId || availableClasses[0]?.class_id || 1);
                    setClearSubjectName(selectedSubjectName);
                    const clsStudents = dbStore.getStudentsByClass(selectedClassId || availableClasses[0]?.class_id || 1);
                    setClearStudentId(clsStudents[0]?.student_id || students[0]?.student_id || 0);
                    setShowClearResultsModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors border shadow-2xs bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200 cursor-pointer"
                  title="Clear results entered by mistake (requires administrator passcode confirmation)"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Clear Mistaken Results</span>
                </button>
              )}
              {/* Add / Configure Assessment Rows (Test 1, Test 2) & Calculation Criteria */}
              {canConfigureAssessment ? (
                <button
                  type="button"
                  onClick={() => setShowColManager(!showColManager)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer border shadow-2xs ${
                    showColManager
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                  }`}
                  title="Add assessment rows such as Test 1, Test 2 and set marks calculation criteria"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Rows &amp; Criteria ({assessmentCols.length})</span>
                </button>
              ) : (
                <div
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-slate-100 text-slate-600 rounded-lg border border-slate-200"
                  title="Test column & criteria configuration requires exam configuration permissions"
                >
                  <Lock className="w-3 h-3 text-slate-400" />
                  <span>Rows ({assessmentCols.length})</span>
                </div>
              )}

              {gradingMode === 'single_subject' && (
                <button
                  onClick={handleAutofillComments}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg transition-colors cursor-pointer border border-indigo-200"
                  title="Auto-generate contextual comments based on marks entered"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Auto-Reflect Comments</span>
                </button>
              )}

              {/* Explicit Save Button for peace of mind */}
              <button
                onClick={
                  gradingMode === 'class_master'
                    ? () => {
                        setNotification('Class master script is continuously auto-saved to MySQL database.');
                        setTimeout(() => setNotification(null), 3000);
                      }
                    : gradingMode === 'single_subject'
                    ? handleSaveSingleSubject
                    : handleSaveMultiSubject
                }
                disabled={isTeacherLocked}
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold shadow-2xs cursor-pointer transition-colors ${
                  isTeacherLocked
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>{gradingMode === 'class_master' ? 'All Marks Auto-Saved' : 'Save Entered Results'}</span>
              </button>
            </div>
          </div>

          {/* Active Calculation Rule Summary Strip */}
          {(() => {
            const summaryClassId =
              gradingMode === 'multi_subject'
                ? (visibleStudents.find((s) => s.student_id === selectedStudentId)?.class_id ?? selectedClassId)
                : selectedClassId;
            const summaryClassObj = availableClasses.find((c) => c.class_id === summaryClassId);
            const activeCriteria = dbStore.getMarksCalculationCriteria(summaryClassId);
            const isClassOverride = summaryClassId > 0 && dbStore.hasClassMarksCalculationCriteria(summaryClassId);
            return (
              <div className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 text-slate-700">
                  <span className="font-semibold text-slate-900">
                    {summaryClassObj
                      ? `Rule (${summaryClassObj.class_name} ${summaryClassObj.section}):`
                      : 'How marks are calculated:'}
                  </span>
                  {isClassOverride && (
                    <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-semibold">
                      Custom Class Rule
                    </span>
                  )}
                  <span>{formatCriteriaSummary(activeCriteria, assessmentCols)}</span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-slate-600">
                    Test sub-rows on report:{' '}
                    <strong className="text-slate-800">
                      {activeCriteria.show_assessment_rows_on_report ? 'Shown' : 'Hidden'}
                    </strong>
                  </span>
                </div>
                {canConfigureAssessment && (
                  <button
                    type="button"
                    onClick={() => setShowColManager((prev) => !prev)}
                    className="text-indigo-700 hover:text-indigo-900 font-semibold text-xs underline cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    {showColManager ? 'Hide Marks Rules & Tests' : 'Edit Marks Rules & Tests'}
                  </button>
                )}
              </div>
            );
          })()}

          {/* Assessment Rows (Test 1, Test 2) & Marks Calculation Criteria Drawer */}
          {showColManager && canConfigureAssessment && (
            <LazyModuleBoundary name="Assessment Rows & Criteria" compact>
              <AssessmentRowsAndCriteriaPanel
                variant="light"
                activeTerm={selectedTerm}
                availableClasses={availableClasses}
                defaultClassId={
                  gradingMode === 'multi_subject'
                    ? (visibleStudents.find((s) => s.student_id === selectedStudentId)?.class_id ?? selectedClassId)
                    : selectedClassId
                }
                onClose={() => setShowColManager(false)}
                onChanged={() => refreshAll()}
              />
            </LazyModuleBoundary>
          )}

          {/* CLASS MASTER SCRIPT MODE VIEW (ALL SUBJECTS IN THAT CLASS) */}
          {gradingMode === 'class_master' && (
            <div className="space-y-4">
              {/* Header and Controls */}
              <div className="p-4 bg-gradient-to-r from-indigo-50/80 via-purple-50/50 to-slate-50 rounded-xl border border-indigo-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Target Class Cohort
                    </label>
                    <select
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(Number(e.target.value))}
                      className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-2xs cursor-pointer"
                    >
                      {availableClasses.map((c) => (
                        <option key={c.class_id} value={c.class_id}>
                          {c.class_name} · {c.section} ({c.room_number || 'Room 101'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Academic Term
                    </label>
                    <YearTermSelector
                      value={selectedTerm}
                      onChange={setSelectedTerm}
                      availableTerms={availableTerms}
                      compact
                    />
                  </div>
                </div>

                {/* Status summary pill */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs shadow-2xs">
                    <span className="font-semibold text-slate-700">Enrolled Pupils:</span>
                    <span className="font-bold text-indigo-700">{classMasterRows.length}</span>
                    <span className="text-slate-300">|</span>
                    <span className="font-semibold text-slate-700">Class Subjects:</span>
                    <span className="font-bold text-purple-700">{dbStore.getClassSubjects(selectedClassId).length}</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportDetailedEnteredCsv}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-lg transition-colors cursor-pointer shadow-2xs"
                    title="Export detailed spreadsheet with Test 1, Test 2, End of Term, Final Score, Grade, and Teacher Comments for all entered results"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Detailed Breakdown (.csv)</span>
                  </button>

                  <button
                    onClick={() => setShowReportModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer shadow-2xs"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Report Cards</span>
                  </button>
                </div>
              </div>

              {/* Master Script Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl shadow-xs bg-white">
                <table data-marks-grid="true" className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-3 w-10 text-center sticky left-0 bg-slate-100 z-10">#</th>
                      <th className="py-3 px-3 w-28 whitespace-nowrap sticky left-10 bg-slate-100 z-10">Adm No</th>
                      <th className="py-3 px-3 min-w-[150px] whitespace-nowrap sticky left-38 bg-slate-100 z-10 border-r border-slate-200">
                        Student Full Name
                      </th>
                      {dbStore.getClassSubjects(selectedClassId).map((sub) => {
                        const validScores = classMasterRows
                          .map((r) => r.subjectScores[sub.name.toUpperCase()])
                          .filter((sc) => sc && !sc.did_not_sit && sc.score !== null);
                        const subAvg = validScores.length > 0
                          ? `${Math.round(validScores.reduce((acc, s) => acc + (s.score ?? 0), 0) / validScores.length)}%`
                          : '—';

                        return (
                          <th key={sub.id} className="py-2.5 px-2.5 text-center min-w-[130px] align-bottom border-r border-slate-200/60">
                            <div className="text-[11px] font-bold text-slate-900 leading-snug whitespace-normal break-words" title={sub.name}>
                              {sub.name}
                            </div>
                            <div className="flex items-center justify-center gap-1 mt-1">
                              {sub.code && (
                                <span className="text-[9px] font-mono font-bold text-slate-500">
                                  {sub.code}
                                </span>
                              )}
                              <span className="inline-block px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-100 text-[9px] font-semibold text-indigo-700">
                                Avg: {subAvg}
                              </span>
                            </div>
                          </th>
                        );
                      })}
                      <th className="py-3 px-3 text-center w-20 bg-indigo-50/50 text-indigo-900 border-l border-slate-200">
                        Total
                      </th>
                      <th className="py-3 px-3 text-center w-20 bg-indigo-50/50 text-indigo-900">
                        Average %
                      </th>
                      <th className="py-3 px-3 text-center w-16 bg-slate-50">
                        Grade
                      </th>
                      <th className="py-3 px-3 text-center w-16 bg-slate-50">
                        Best 6
                      </th>
                      <th className="py-3 px-3 text-center w-24 bg-slate-50">
                        Division
                      </th>
                      <th className="py-3 px-3 text-center w-20 bg-slate-50">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classMasterRows.map((row, idx) => (
                      <tr key={row.student_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3 text-center font-mono text-slate-400 sticky left-0 bg-white z-10">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-medium text-slate-600 whitespace-nowrap sticky left-10 bg-white z-10">
                          {row.admission_no}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap sticky left-38 bg-white z-10 border-r border-slate-200">
                          {row.student_name}
                        </td>

                        {/* Each Subject in this Class */}
                        {dbStore.getClassSubjects(selectedClassId).map((sub) => {
                          const subUpper = sub.name.toUpperCase();
                          const cell = row.subjectScores[subUpper] || {
                            score: null,
                            did_not_sit: false,
                            grade: '—',
                            points: 0,
                            standard: 'PENDING',
                          };

                          const isCellAssigned = isTeacherAssignedTo(selectedClassId, sub.name);
                          const isInputDisabled = isTeacherLocked || (userRole === 'teacher' && !isCellAssigned);

                          return (
                            <td key={sub.id} className={`py-2 px-2 text-center border-r border-slate-100 ${!isCellAssigned && userRole === 'teacher' ? 'bg-slate-50/70' : ''}`}>
                              {cell.did_not_sit ? (
                                <div className="flex flex-col items-center gap-1">
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700">
                                    DNS
                                  </span>
                                  {(!isInputDisabled) && (
                                    <button
                                      type="button"
                                      onClick={() => handleMasterCellDnsToggle(row.student_id, sub.name)}
                                      className="text-[9px] text-slate-400 hover:text-indigo-600 underline cursor-pointer"
                                    >
                                      Sat Exam
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="flex flex-col items-center gap-1">
                                  <div className="relative w-16">
                                    <input
                                      type="number"
                                      min="0"
                                      max="100"
                                      step="1"
                                      placeholder="—"
                                      data-mark-entry="score"
                                      value={cell.score ?? ''}
                                      onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                      onChange={(e) =>
                                        handleMasterCellScoreChange(
                                          row.student_id,
                                          sub.name,
                                          e.target.value === '' ? null : parseFloat(e.target.value)
                                        )
                                      }
                                      disabled={isInputDisabled}
                                      title={!isCellAssigned && userRole === 'teacher' ? 'Assigned to another instructor' : ''}
                                      className={`w-full px-1.5 py-1 text-center font-mono font-extrabold rounded text-xs focus:outline-none transition shadow-2xs ${
                                        isInputDisabled
                                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                          : 'text-slate-800 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:ring-1 focus:ring-indigo-500'
                                      }`}
                                    />
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <span
                                      className={`px-1 py-0.5 rounded text-[9px] font-bold uppercase font-mono ${
                                        cell.grade === '—'
                                          ? 'bg-slate-100 text-slate-500'
                                          : cell.grade === '1' || cell.grade === '2'
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : cell.grade === '3' || cell.grade === '4'
                                          ? 'bg-blue-100 text-blue-800'
                                          : cell.grade === '5' || cell.grade === '6'
                                          ? 'bg-indigo-100 text-indigo-800'
                                          : cell.grade === '7' || cell.grade === '8'
                                          ? 'bg-amber-100 text-amber-800'
                                          : 'bg-rose-100 text-rose-800'
                                      }`}
                                    >
                                      {cell.grade}
                                    </span>
                                    {(!isInputDisabled) && (
                                      <button
                                        type="button"
                                        onClick={() => handleMasterCellDnsToggle(row.student_id, sub.name)}
                                        title="Toggle DNS (Did Not Sit)"
                                        className="text-[9px] text-slate-300 hover:text-rose-500 cursor-pointer font-bold"
                                      >
                                        &times;
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}
                            </td>
                          );
                        })}

                        {/* Summary Columns */}
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800 bg-indigo-50/30 border-l border-slate-200">
                          {row.division === 'Pending' ? '—' : row.totalMarks}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-extrabold text-indigo-900 bg-indigo-50/30">
                          {row.division === 'Pending' ? '—' : `${row.average}%`}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="font-mono font-bold text-xs text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                            {row.overallGrade}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-purple-900">
                          {row.division === 'Pending' ? '—' : row.best6Points}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                              row.division === 'Pending'
                                ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                : row.division === 'Division 1'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : row.division === 'Division 2'
                                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                : row.division === 'Division 3'
                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                : 'bg-rose-100 text-rose-800 border border-rose-200'
                            }`}
                          >
                            {row.division}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudentId(row.student_id);
                              setShowReportModal(true);
                            }}
                            className="px-2 py-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded border border-indigo-200 cursor-pointer transition whitespace-nowrap"
                          >
                            Report Card
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SINGLE SUBJECT MODE VIEW */}
          {gradingMode === 'single_subject' && (
            <div className="space-y-4">
              {/* C.A & END TERM COMMENT CONFIGURATION STRIP */}
              <div className="p-3 bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 rounded-xl border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">
                        Continuous Assessment (C.A) &amp; Single Entry Rule:
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase ${
                          onlyEndTermAffectsComment
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {onlyEndTermAffectsComment ? '⚡ Only End Term Affects Comment' : 'Overall Combined Marks'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {onlyEndTermAffectsComment
                        ? 'Pupils obtain cumulative scores from Continuous Assessment (C.A) + End of Term, but qualitative feedback comments specifically evaluate their End of Term examination mark.'
                        : 'Teacher feedback comments evaluate the combined aggregate score across all test columns.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !onlyEndTermAffectsComment;
                      setOnlyEndTermAffectsComment(next);
                      setNotification(
                        next
                          ? 'Comment evaluation set to: Strictly End of Term examination score.'
                          : 'Comment evaluation set to: Overall combined marks.'
                      );
                      setTimeout(() => setNotification(null), 3000);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs cursor-pointer transition-all border ${
                      onlyEndTermAffectsComment
                        ? 'bg-white text-emerald-800 border-emerald-300 shadow-2xs'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    <span>{onlyEndTermAffectsComment ? '✓ Only End Term Driver Active' : 'Enable End Term Driver'}</span>
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Subject</label>
                  <select
                    value={selectedSubjectName}
                    onChange={(e) => setSelectedSubjectName(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-md bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {availableSubjectsForSelectedClass.map((sub) => (
                      <option key={sub.id} value={sub.name}>
                        {sub.name} {sub.is_elective ? '(Elective)' : '(Core)'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Class Cohort</label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-md bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {availableClasses.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} · {c.section}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Academic Term</label>
                  <YearTermSelector
                    value={selectedTerm}
                    onChange={setSelectedTerm}
                    availableTerms={availableTerms}
                    compact
                  />
                </div>
              </div>

              {/* Roster Table with Dynamic Assessment Columns */}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table data-marks-grid="true" className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase text-[11px]">
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">Adm No</th>
                      <th className="py-2.5 px-3 text-center">Did Not Sit</th>
                      {assessmentCols.map((col) => (
                        <th key={col.id} className="py-2.5 px-3 text-center">
                          {col.label} ({col.max_marks})
                        </th>
                      ))}
                      {assessmentCols.length > 1 && (
                        <th className="py-2.5 px-3 text-center w-24">
                          {dbStore.getMarksCalculationCriteria(selectedClassId).score_scale_mode === 'raw' ? 'Raw Sum' : 'Marks (100)'}
                        </th>
                      )}
                      <th className="py-2.5 px-3 text-center w-16">Grade</th>
                      <th className="py-2.5 px-3 text-center w-28">Standard</th>
                      <th className="py-2.5 px-3 min-w-[220px]">
                        Teacher Comment{' '}
                        {onlyEndTermAffectsComment ? (
                          <span className="ml-1 text-emerald-700 font-bold text-[10px] bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 lowercase">
                            ⚡ driven strictly by end term
                          </span>
                        ) : (
                          <span className="ml-1 text-slate-500 font-normal text-[10px] lowercase">
                            (reflects total marks)
                          </span>
                        )}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {singleSubjectRows.map((row) => (
                      <tr key={row.student_id} className={row.did_not_sit ? 'bg-rose-50/40' : 'hover:bg-slate-50/50'}>
                        <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {row.student_name}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-500 whitespace-nowrap">
                          {row.admission_no}
                        </td>

                        {/* DNS (Did Not Sit) Checkbox */}
                        <td className="py-3 px-3 text-center">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={row.did_not_sit}
                              onChange={() => handleSingleDnsToggle(row.student_id)}
                              disabled={isTeacherLocked}
                              className="w-4 h-4 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                            />
                            <span className="text-[11px] font-bold text-rose-700">
                              {row.did_not_sit ? 'DNS' : 'Sat'}
                            </span>
                          </label>
                        </td>

                        {/* Assessment Component Inputs + Per-Test DNS */}
                        {assessmentCols.map((col) => {
                          const colDns = Boolean(row.assessment_dns[col.id]);
                          return (
                            <td key={col.id} className="py-2.5 px-3 text-center">
                              {row.did_not_sit ? (
                                <span className="text-rose-600 font-bold font-mono">DNS</span>
                              ) : (
                                <div className="flex flex-col items-center gap-1">
                                  {colDns ? (
                                    <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold font-mono text-[11px]">
                                      DNS
                                    </span>
                                  ) : (
                                    <input
                                      type="number"
                                      min="0"
                                      max={col.max_marks}
                                      step="0.5"
                                      placeholder="—"
                                      data-mark-entry="score"
                                      value={row.assessment_scores[col.id] ?? ''}
                                      onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                      onChange={(e) =>
                                        handleSingleComponentChange(
                                          row.student_id,
                                          col.id,
                                          e.target.value === '' ? null : parseFloat(e.target.value)
                                        )
                                      }
                                      disabled={isTeacherLocked}
                                      className="w-16 px-2 py-1 text-center font-mono font-bold text-slate-800 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                    />
                                  )}
                                  <label
                                    className="inline-flex items-center gap-1 cursor-pointer text-[10px] text-slate-500"
                                    title={`Mark only ${col.label} as Did Not Sit`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={colDns}
                                      onChange={() => handleSingleComponentDnsToggle(row.student_id, col.id)}
                                      disabled={isTeacherLocked}
                                      className="w-3 h-3 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                                    />
                                    <span className={colDns ? 'text-rose-600 font-bold' : ''}>DNS</span>
                                  </label>
                                </div>
                              )}
                            </td>
                          );
                        })}

                        {/* Total Marks 100 - only shown when more than 1 column */}
                        {assessmentCols.length > 1 && (
                          <td className="py-3 px-3 text-center">
                            {row.did_not_sit ? (
                              <span className="text-rose-600 font-bold font-mono">DNS</span>
                            ) : (() => {
                              const activeCriteria = dbStore.getMarksCalculationCriteria(selectedClassId);
                              const isRawMode = activeCriteria.score_scale_mode === 'raw';
                              const rawSum = isRawMode
                                ? computeSubjectMarksFromCriteria(row.assessment_scores, assessmentCols, activeCriteria, {
                                    assessmentDns: row.assessment_dns,
                                  }).rawFinalScore
                                : null;
                              const displayVal = isRawMode ? (rawSum ?? row.final_score) : row.final_score;
                              return (
                                <div className="inline-flex flex-col items-center gap-0.5">
                                  <input
                                    type="number"
                                    min="0"
                                    max={isRawMode ? undefined : 100}
                                    step="0.5"
                                    placeholder="—"
                                    data-mark-entry="score"
                                    value={displayVal ?? ''}
                                    onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                    onChange={(e) =>
                                      handleSingleScoreChange(
                                        row.student_id,
                                        e.target.value === '' ? null : parseFloat(e.target.value)
                                      )
                                    }
                                    disabled={isTeacherLocked}
                                    className="w-20 px-2 py-1 text-center font-mono font-extrabold text-indigo-900 bg-indigo-50/50 border border-indigo-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                  />
                                  {row.final_score !== null &&
                                    activeCriteria.score_scale_mode === 'percent_to_150' && (
                                      <span className="text-[10px] font-mono text-emerald-700 tabular-nums">
                                        = {convertPercentTo150(row.final_score)}/150
                                      </span>
                                    )}
                                </div>
                              );
                            })()}
                          </td>
                        )}

                        {/* Grade */}
                        <td className="py-3 px-3 text-center">
                          <span className="font-mono font-bold text-sm text-slate-900">
                            {row.grade}
                          </span>
                        </td>

                        {/* Standard */}
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              row.did_not_sit
                                ? 'bg-rose-100 text-rose-800'
                                : row.standard === 'PENDING'
                                ? 'bg-slate-100 text-slate-500'
                                : row.standard === 'DISTINCTION'
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.standard === 'MERIT'
                                ? 'bg-blue-100 text-blue-800'
                                : row.standard === 'CREDIT'
                                ? 'bg-indigo-100 text-indigo-800'
                                : row.standard === 'SATISFACTORY'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {row.standard}
                          </span>
                        </td>

                        {/* Qualitative Comment (Reflects End Term or Total based on toggle) */}
                        <td className="py-3 px-3 min-w-[220px]">
                          {(() => {
                            const endInfo = getEndTermScoreAndMax(row.assessment_scores, row.final_score ?? 0);
                            return (
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[10px]">
                                  {onlyEndTermAffectsComment ? (
                                    <span className="font-mono font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                      ⚡ End Term: {row.did_not_sit ? 'DNS' : row.final_score !== null ? `${endInfo.score}/${endInfo.max}` : '—'}
                                    </span>
                                  ) : (() => {
                                    const activeCriteria = dbStore.getMarksCalculationCriteria(selectedClassId);
                                    const isRawMode = activeCriteria.score_scale_mode === 'raw';
                                    const rawSum = isRawMode
                                      ? computeSubjectMarksFromCriteria(row.assessment_scores, assessmentCols, activeCriteria, {
                                          assessmentDns: row.assessment_dns,
                                        }).rawFinalScore
                                      : null;
                                    const shown = isRawMode ? (rawSum ?? row.final_score) : row.final_score;
                                    return (
                                      <span className="font-mono text-slate-500">
                                        Total: {row.did_not_sit ? 'DNS' : shown !== null ? (isRawMode ? `${shown} (raw)` : `${shown}/100`) : '—'}
                                      </span>
                                    );
                                  })()}
                                </div>
                                <input
                                  type="text"
                                  data-mark-entry="comment"
                                  value={row.teacher_comment}
                                  onKeyDown={(e) => handleMarkInputEnter(e, 'comment')}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setSingleSubjectRows((prev) =>
                                      prev.map((r) =>
                                        r.student_id === row.student_id ? { ...r, teacher_comment: val } : r
                                      )
                                    );
                                  }}
                                  disabled={isTeacherLocked}
                                  placeholder="Teacher's remark reflecting performance..."
                                  className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                              </div>
                            );
                          })()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MULTI-SUBJECT MODE VIEW */}
          {gradingMode === 'multi_subject' && (
            <div className="space-y-4">
              {/* Student Selector Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="flex items-center gap-3">
                  <label className="text-xs font-bold text-slate-700 whitespace-nowrap">Selected Student:</label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(Number(e.target.value))}
                    className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-md bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {visibleStudents.map((st) => (
                      <option key={st.student_id} value={st.student_id}>
                        {st.first_name} {st.last_name} ({st.admission_no} · {st.class_name})
                      </option>
                    ))}
                  </select>
                </div>

                <YearTermSelector
                  value={selectedTerm}
                  onChange={setSelectedTerm}
                  availableTerms={availableTerms}
                  label="Term:"
                  compact
                />
              </div>

              {/* Multi-Subject Grid Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table data-marks-grid="true" className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase text-[11px]">
                      <th className="py-2.5 px-3">Enrolled Subject</th>
                      <th className="py-2.5 px-3 text-center">Type</th>
                      <th className="py-2.5 px-3 text-center">Did Not Sit</th>
                      {assessmentCols.map((col) => (
                        <th key={col.id} className="py-2.5 px-3 text-center">
                          {col.label} ({col.max_marks})
                        </th>
                      ))}
                      {assessmentCols.length > 1 && (
                        <th className="py-2.5 px-3 text-center w-24">
                          {dbStore.getMarksCalculationCriteria(
                            visibleStudents.find((s) => s.student_id === selectedStudentId)?.class_id ?? selectedClassId
                          ).score_scale_mode === 'raw'
                            ? 'Raw Sum'
                            : 'Marks (100)'}
                        </th>
                      )}
                      <th className="py-2.5 px-3 text-center w-16">Grade</th>
                      <th className="py-2.5 px-3 text-center w-28">Standard</th>
                      <th className="py-2.5 px-3">Subject Remarks (Reflects Marks)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {multiSubjectRows.map((row) => (
                      <tr key={row.subject_name} className={row.did_not_sit ? 'bg-rose-50/40' : 'hover:bg-slate-50/50'}>
                        <td className="py-3 px-3 font-bold text-slate-900">
                          {row.subject_name}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              row.is_elective
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {row.is_elective ? 'Elective' : 'Core'}
                          </span>
                        </td>

                        {/* DNS Toggle */}
                        <td className="py-3 px-3 text-center">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={row.did_not_sit}
                              onChange={() => handleMultiDnsToggle(row.subject_name)}
                              disabled={isTeacherLocked}
                              className="w-4 h-4 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                            />
                            <span className="text-[11px] font-bold text-rose-700">
                              {row.did_not_sit ? 'DNS' : 'Sat'}
                            </span>
                          </label>
                        </td>

                        {/* Assessment Component Columns + Per-Test DNS */}
                        {assessmentCols.map((col) => {
                          const colDns = Boolean(row.assessment_dns[col.id]);
                          return (
                            <td key={col.id} className="py-2.5 px-3 text-center">
                              {row.did_not_sit ? (
                                <span className="text-rose-600 font-bold font-mono">DNS</span>
                              ) : (
                                <div className="flex flex-col items-center gap-1">
                                  {colDns ? (
                                    <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold font-mono text-[11px]">
                                      DNS
                                    </span>
                                  ) : (
                                    <input
                                      type="number"
                                      min="0"
                                      max={col.max_marks}
                                      step="0.5"
                                      placeholder="—"
                                      data-mark-entry="score"
                                      value={row.assessment_scores[col.id] ?? ''}
                                      onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                      onChange={(e) => {
                                        const raw = e.target.value;
                                        const val = raw === '' ? null : parseFloat(raw);
                                        const hasVal = val !== null && !Number.isNaN(val);
                                        setMultiSubjectRows((prev) =>
                                          prev.map((r) => {
                                            if (r.subject_name !== row.subject_name) return r;
                                            const updatedDns: Record<string, boolean> = { ...r.assessment_dns };
                                            const colIsEot = isEndOfTermColumn(col);
                                            if (hasVal) {
                                              delete updatedDns[col.id];
                                              if (colIsEot) {
                                                delete updatedDns.end_of_term;
                                              } else {
                                                delete updatedDns.ca_pct;
                                              }
                                            }
                                            const updated: Record<string, number | null> = {
                                              ...r.assessment_scores,
                                              [col.id]: hasVal ? val : null,
                                            };
                                            const hasAnyEntered = assessmentCols.some(
                                              (c) => !updatedDns[c.id] && updated[c.id] !== null && updated[c.id] !== undefined
                                            );
                                            const hasAnyDns = Object.values(updatedDns).some(Boolean);
                                            if (!hasAnyEntered && !hasAnyDns) {
                                              dbStore.deleteStudentSubjectMark(selectedStudentId, row.subject_name, selectedTerm);
                                              return {
                                                ...r,
                                                assessment_dns: updatedDns,
                                                assessment_scores: updated,
                                                final_score: null,
                                                grade: '—',
                                                standard: 'PENDING',
                                                teacher_comment: '',
                                              };
                                            }
                                            const stCls = visibleStudents.find((s) => s.student_id === selectedStudentId)?.class_id ?? selectedClassId;
                                            const criteria = dbStore.getMarksCalculationCriteria(stCls);
                                            const isPrimary = resolveUse150Scale(dbStore.isPrimaryStudent(selectedStudentId), criteria);
                                            const computed = computeSubjectMarksFromCriteria(updated, assessmentCols, criteria, {
                                              isPrimary,
                                              assessmentDns: updatedDns,
                                            });
                                            const total = computed.finalScore;
                                            updated.ca_pct = computed.caPct;
                                            if (isPrimary) {
                                              updated.end_of_term_150 = computed.endOfTermPrimary150;
                                            }
                                            const gradeInfo =
                                              total !== null
                                                ? dbStore.convertScoreToGrade(total)
                                                : { grade: '—', points: 0, standard: 'PENDING' };
                                            const autoComment =
                                              total !== null
                                                ? dbStore.generateIntelligentComment(total, false, row.subject_name)
                                                : '';
                                            dbStore.autoSaveStudentSubjectMark({
                                              student_id: selectedStudentId,
                                              subject_name: row.subject_name,
                                              term: selectedTerm,
                                              final_score: total,
                                              did_not_sit: false,
                                              assessment_dns: updatedDns,
                                              assessment_scores: updated,
                                              teacher_comment: autoComment,
                                            });
                                            return {
                                              ...r,
                                              assessment_dns: updatedDns,
                                              assessment_scores: updated,
                                              final_score: total,
                                              grade: gradeInfo.grade,
                                              standard: gradeInfo.standard,
                                              teacher_comment: autoComment,
                                            };
                                          })
                                        );
                                      }}
                                      disabled={isTeacherLocked}
                                      className="w-16 px-2 py-1 text-center font-mono font-bold text-slate-800 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                    />
                                  )}
                                  <label
                                    className="inline-flex items-center gap-1 cursor-pointer text-[10px] text-slate-500"
                                    title={`Mark only ${col.label} as Did Not Sit`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={colDns}
                                      onChange={() => handleMultiComponentDnsToggle(row.subject_name, col.id)}
                                      disabled={isTeacherLocked}
                                      className="w-3 h-3 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                                    />
                                    <span className={colDns ? 'text-rose-600 font-bold' : ''}>DNS</span>
                                  </label>
                                </div>
                              )}
                            </td>
                          );
                        })}

                        {/* Total Marks 100 - only shown when more than 1 column */}
                        {assessmentCols.length > 1 && (
                          <td className="py-3 px-3 text-center">
                            {row.did_not_sit ? (
                              <span className="text-rose-600 font-bold font-mono">DNS</span>
                            ) : (() => {
                              const stCls = visibleStudents.find((s) => s.student_id === selectedStudentId)?.class_id ?? selectedClassId;
                              const activeCriteria = dbStore.getMarksCalculationCriteria(stCls);
                              const isRawMode = activeCriteria.score_scale_mode === 'raw';
                              const rawSum = isRawMode
                                ? computeSubjectMarksFromCriteria(row.assessment_scores, assessmentCols, activeCriteria, {
                                    assessmentDns: row.assessment_dns,
                                  }).rawFinalScore
                                : null;
                              const displayVal = isRawMode ? (rawSum ?? row.final_score) : row.final_score;
                              return (
                                <div className="inline-flex flex-col items-center gap-0.5">
                                  <input
                                    type="number"
                                    min="0"
                                    max={isRawMode ? undefined : 100}
                                    step="0.5"
                                    placeholder="—"
                                    data-mark-entry="score"
                                    value={displayVal ?? ''}
                                    onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                    onChange={(e) =>
                                      handleMultiScoreChange(
                                        row.subject_name,
                                        e.target.value === '' ? null : parseFloat(e.target.value)
                                      )
                                    }
                                    disabled={isTeacherLocked}
                                    className="w-20 px-2 py-1 text-center font-mono font-extrabold text-indigo-900 bg-indigo-50/50 border border-indigo-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                  />
                                  {row.final_score !== null &&
                                    activeCriteria.score_scale_mode === 'percent_to_150' && (
                                      <span className="text-[10px] font-mono text-emerald-700 tabular-nums">
                                        = {convertPercentTo150(row.final_score)}/150
                                      </span>
                                    )}
                                </div>
                              );
                            })()}
                          </td>
                        )}

                        {/* Grade */}
                        <td className="py-3 px-3 text-center">
                          <span className="font-mono font-bold text-sm text-slate-900">
                            {row.grade}
                          </span>
                        </td>

                        {/* Standard */}
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              row.did_not_sit
                                ? 'bg-rose-100 text-rose-800'
                                : row.standard === 'PENDING'
                                ? 'bg-slate-100 text-slate-500'
                                : row.standard === 'DISTINCTION'
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.standard === 'MERIT'
                                ? 'bg-blue-100 text-blue-800'
                                : row.standard === 'CREDIT'
                                ? 'bg-indigo-100 text-indigo-800'
                                : row.standard === 'SATISFACTORY'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {row.standard}
                          </span>
                        </td>

                        {/* Dynamic Comments reflecting marks entered */}
                        <td className="py-3 px-3 min-w-[220px]">
                          <input
                            type="text"
                            data-mark-entry="comment"
                            value={row.teacher_comment}
                            onKeyDown={(e) => handleMarkInputEnter(e, 'comment')}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMultiSubjectRows((prev) =>
                                prev.map((r) => (r.subject_name === row.subject_name ? { ...r, teacher_comment: val } : r))
                              );
                            }}
                            disabled={isTeacherLocked}
                            className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. ELECTIVE SUBJECTS ASSIGNMENT TAB */}
      {subTab === 'electives' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Elective Subject Allocation Matrix
              </h3>
              <p className="text-xs text-slate-500">
                Assign elective subjects (e.g. French, Computer Studies, Agricultural Science, Music) to individual learners.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase text-[11px]">
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3">Admission No</th>
                  <th className="py-2.5 px-3">Assigned Elective Subjects</th>
                  <th className="py-2.5 px-3 text-center">Toggle Electives</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleStudents.map((st) => {
                  const studentElectives = dbStore.getStudentElectives(st.student_id);
                  const electiveSubjects = subjects.filter((s) => s.is_elective);

                  return (
                    <tr key={st.student_id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-slate-900">
                        {st.first_name} {st.last_name}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {st.class_name} · {st.section}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500">{st.admission_no}</td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1.5">
                          {studentElectives.length > 0 ? (
                            studentElectives.map((eName) => (
                              <span
                                key={eName}
                                className="px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded text-[11px] font-semibold"
                              >
                                {eName}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400 italic">No electives assigned</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          {electiveSubjects.map((es) => {
                            const isAssigned = studentElectives.includes(es.name.toUpperCase());
                            return (
                              <button
                                key={es.id}
                                onClick={() => handleToggleElective(st.student_id, es.name)}
                                className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer border ${
                                  isAssigned
                                    ? 'bg-purple-600 text-white border-purple-700'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                                }`}
                              >
                                {isAssigned ? `✓ ${es.name}` : `+ ${es.name}`}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. LOCK / UNLOCK RESULTS TAB (PER-TERM) */}
      {subTab === 'locks' && userRole === 'admin' && (() => {
        const activeLockTerm = lockTerm || selectedTerm;
        const termLockState = dbStore.getResultLock(activeLockTerm);
        const termsOverview = Array.from(new Set([...availableTerms, activeLockTerm]));

        return (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Per-Term Result Lock &amp; Official Release Control Center
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Lock or unlock teacher mark entry and pupil/parent result visibility independently for any academic term.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-bold text-slate-700">Target Term:</label>
                <select
                  value={activeLockTerm}
                  onChange={(e) => setLockTerm(e.target.value)}
                  className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  {termsOverview.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={customLockTerm}
                    onChange={(e) => setCustomLockTerm(e.target.value)}
                    placeholder="Add term (e.g. TERM 1 2027)"
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-800 w-44 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = customLockTerm.trim().toUpperCase();
                      if (!trimmed) return;
                      dbStore.updateResultLock(
                        {
                          locked_for_teachers: false,
                          locked_for_learners: true,
                          locked_reason: `Results for ${trimmed} are withheld pending authorization.`,
                        },
                        trimmed
                      );
                      setLockTerm(trimmed);
                      setCustomLockTerm('');
                      refreshAll();
                    }}
                    className="px-2.5 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg cursor-pointer"
                  >
                    + Term
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Card 1: Lock for Teachers */}
              <div className={`p-5 rounded-xl border space-y-4 ${
                termLockState.locked_for_teachers
                  ? 'bg-amber-50/70 border-amber-300'
                  : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className={`p-2 rounded-lg ${
                      termLockState.locked_for_teachers ? 'bg-amber-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {termLockState.locked_for_teachers ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        Teacher Marks Editing Lock · <span className="text-indigo-700">{activeLockTerm}</span>
                      </h4>
                      <p className="text-xs text-slate-500">
                        Status: {termLockState.locked_for_teachers ? (
                          <strong className="text-amber-700 font-bold">LOCKED (Read-only)</strong>
                        ) : (
                          <strong className="text-emerald-700 font-bold">UNLOCKED (Editable)</strong>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600">
                  When locked for <strong>{activeLockTerm}</strong>, teachers cannot alter scores, grades, or comments for this term. Other terms remain unaffected.
                </p>

                {userRole === 'admin' ? (
                  <button
                    onClick={() => {
                      dbStore.updateResultLock(
                        {
                          locked_for_teachers: !termLockState.locked_for_teachers,
                        },
                        activeLockTerm
                      );
                      refreshAll();
                    }}
                    className={`w-full py-2 px-4 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs ${
                      termLockState.locked_for_teachers
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-amber-600 hover:bg-amber-500 text-white'
                    }`}
                  >
                    {termLockState.locked_for_teachers
                      ? `Unlock ${activeLockTerm} for Teachers`
                      : `Lock ${activeLockTerm} for Teachers`}
                  </button>
                ) : (
                  <div className="text-[11px] text-slate-500 italic">
                    Administrator privileges required to toggle lock.
                  </div>
                )}
              </div>

              {/* Card 2: Lock for Learners / Parents */}
              <div className={`p-5 rounded-xl border space-y-4 ${
                termLockState.locked_for_learners
                  ? 'bg-rose-50/70 border-rose-300'
                  : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className={`p-2 rounded-lg ${
                      termLockState.locked_for_learners ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {termLockState.locked_for_learners ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        Learner &amp; Parent Release Lock · <span className="text-indigo-700">{activeLockTerm}</span>
                      </h4>
                      <p className="text-xs text-slate-500">
                        Status: {termLockState.locked_for_learners ? (
                          <strong className="text-rose-700 font-bold">WITHHELD (Locked)</strong>
                        ) : (
                          <strong className="text-emerald-700 font-bold">RELEASED (Visible)</strong>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600">
                  Control whether pupils and parents can inspect scores and download report cards for <strong>{activeLockTerm}</strong>.
                </p>

                {termLockState.authorized_by && (
                  <div className="text-[11px] text-slate-600 bg-white/80 border border-slate-200 rounded-lg px-2.5 py-1.5">
                    Last {termLockState.locked_for_learners ? 'withheld' : 'released'} by <strong className="text-slate-900">{termLockState.authorized_by}</strong>
                    {termLockState.authorized_at ? ` · ${termLockState.authorized_at}` : ''}
                  </div>
                )}

                {canAuthorizeResults ? (
                  <button
                    onClick={() => {
                      const nextLocked = !termLockState.locked_for_learners;
                      dbStore.updateResultLock(
                        {
                          locked_for_learners: nextLocked,
                          locked_reason: nextLocked
                            ? `Results for ${activeLockTerm} are pending official release by Headteacher or Administrator.`
                            : `Results for ${activeLockTerm} released for learner & parent viewing.`,
                          authorized_by: currentUser?.username || currentRole,
                          authorized_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
                        },
                        activeLockTerm
                      );
                      refreshAll();
                    }}
                    className={`w-full py-2 px-4 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs ${
                      termLockState.locked_for_learners
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-rose-600 hover:bg-rose-500 text-white'
                    }`}
                  >
                    {termLockState.locked_for_learners
                      ? `Release ${activeLockTerm} to Pupils & Parents`
                      : `Lock / Withhold ${activeLockTerm} from Pupils & Parents`}
                  </button>
                ) : (
                  <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2 font-medium">
                    Only the Headteacher or Administrator can authorize and release results to pupils and parents.
                  </div>
                )}
              </div>
            </div>

            {/* Term-by-Term Lock Overview Matrix */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Term-by-Term Lock Overview Matrix
                </span>
                <span className="text-[11px] text-slate-500">
                  Each term can be locked or unlocked independently
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-white border-b border-slate-200 text-slate-600 text-[11px] uppercase">
                      <th className="py-2.5 px-4">Academic Term</th>
                      <th className="py-2.5 px-4 text-center">Teacher Entry</th>
                      <th className="py-2.5 px-4 text-center">Pupil / Parent Visibility</th>
                      <th className="py-2.5 px-4">Updated By</th>
                      <th className="py-2.5 px-4 text-right">Quick Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {termsOverview.map((termItem) => {
                      const tLock = dbStore.getResultLock(termItem);
                      const isSelectedRow = termItem === activeLockTerm;
                      return (
                        <tr
                          key={termItem}
                          className={isSelectedRow ? 'bg-indigo-50/40' : 'hover:bg-slate-50/70'}
                        >
                          <td className="py-2.5 px-4 font-bold text-slate-900">
                            <button
                              type="button"
                              onClick={() => setLockTerm(termItem)}
                              className="hover:text-indigo-700 cursor-pointer flex items-center gap-1.5"
                            >
                              <span>{termItem}</span>
                              {isSelectedRow && (
                                <span className="text-[10px] px-1.5 py-0.5 bg-indigo-100 text-indigo-700 rounded font-semibold">
                                  Selected
                                </span>
                              )}
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                tLock.locked_for_teachers
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {tLock.locked_for_teachers ? 'Locked' : 'Unlocked'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                tLock.locked_for_learners
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {tLock.locked_for_learners ? 'Withheld' : 'Released'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 text-[11px]">
                            {tLock.authorized_by ? (
                              <>
                                <strong>{tLock.authorized_by}</strong>
                                {tLock.authorized_at ? ` · ${tLock.authorized_at}` : ''}
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.updateResultLock(
                                  { locked_for_teachers: !tLock.locked_for_teachers },
                                  termItem
                                );
                                refreshAll();
                              }}
                              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                                tLock.locked_for_teachers
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {tLock.locked_for_teachers ? 'Unlock Teachers' : 'Lock Teachers'}
                            </button>
                            {canAuthorizeResults && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextLocked = !tLock.locked_for_learners;
                                  dbStore.updateResultLock(
                                    {
                                      locked_for_learners: nextLocked,
                                      locked_reason: nextLocked
                                        ? `Results for ${termItem} are pending official release by Headteacher or Administrator.`
                                        : `Results for ${termItem} released for learner & parent viewing.`,
                                      authorized_by: currentUser?.username || currentRole,
                                      authorized_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
                                    },
                                    termItem
                                  );
                                  refreshAll();
                                }}
                                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                                  tLock.locked_for_learners
                                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                    : 'bg-rose-600 hover:bg-rose-500 text-white'
                                }`}
                              >
                                {tLock.locked_for_learners ? 'Release Results' : 'Lock Results'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Individual Pupil Result Locks (Fee Balance / Disciplinary / Clearance) */}
            {(() => {
              const targetScopeTerm = pupilLockScopeTerm === 'term' ? activeLockTerm : undefined;
              const feeBalanceMap = new Map<number, { billed: number; paid: number; balance: number }>();
              if (canAccessFeeLocks) {
                dbStore.getStudentsWithFeeBalance(activeLockTerm).forEach((entry) => {
                  feeBalanceMap.set(Number(entry.student.student_id), {
                    billed: entry.billed,
                    paid: entry.paid,
                    balance: entry.balance,
                  });
                });
              }

              const LOCK_REASON_PRESETS: Record<StudentLockCategory, string> = {
                fee_balance: 'Outstanding Tuition / School Fee Balance — Clear with Accounts Office to unlock results.',
                disciplinary: 'Disciplinary Hold — Student/Parent must meet with Administration before result release.',
                clearance: 'Pending Clearance (Library / Hostel / Lab Property) — Complete clearance to unlock results.',
                academic: 'Academic Review Pending — Results temporarily withheld for script verification.',
                other: 'Administrative Hold — Contact School Office for assistance.',
              };

              const filteredPupils = students.filter((st) => {
                if (pupilLockClassId !== 'all' && Number(st.class_id) !== Number(pupilLockClassId)) return false;
                if (pupilLockSearch.trim()) {
                  const q = pupilLockSearch.trim().toLowerCase();
                  const hay = `${st.first_name} ${st.last_name} ${st.admission_no || ''} ${st.class_name || ''}`.toLowerCase();
                  if (!hay.includes(q)) return false;
                }
                const stLock = dbStore.getStudentResultLock(st.student_id, targetScopeTerm);
                const balInfo = feeBalanceMap.get(Number(st.student_id));
                if (pupilLockFilter === 'locked' && !stLock?.locked) return false;
                if (canAccessFeeLocks && pupilLockFilter === 'balance' && (!balInfo || balInfo.balance <= 0)) return false;
                return true;
              });

              const studentsWithBalanceCount = feeBalanceMap.size;
              const totalLockedCount = students.filter(
                (st) => dbStore.getStudentResultLock(st.student_id, targetScopeTerm)?.locked
              ).length;

              return (
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                  <div className="bg-slate-900 text-white px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wide flex items-center gap-2">
                        <Lock className="w-4 h-4 text-amber-400" />
                        <span>
                          {canAccessFeeLocks
                            ? 'Individual Pupil Result Locks (Fee Balance, Disciplinary & Clearance Holds)'
                            : 'Individual Pupil Result Locks (Disciplinary, Academic & Clearance Holds)'}
                        </span>
                      </h4>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Lock results for selected learners with custom reasons even when term results are generally released. Currently {totalLockedCount} pupil(s) locked
                        {canAccessFeeLocks ? ` · ${studentsWithBalanceCount} with fee balances` : ' · Fee balance holds reserved for Accounts Office'}.
                      </p>
                    </div>
                    {canAccessFeeLocks && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={studentsWithBalanceCount === 0}
                          onClick={() => {
                            const lockedCount = dbStore.lockStudentsWithFeeBalance(
                              targetScopeTerm,
                              currentUser?.username || currentRole,
                              pupilLockCategory === 'fee_balance' ? pupilLockReason : undefined
                            );
                            setNotification(
                              `Locked results for ${lockedCount} pupil(s) with outstanding fee balances.`
                            );
                            setTimeout(() => setNotification(null), 4000);
                            refreshAll();
                          }}
                          className="px-3 py-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 disabled:text-slate-400 text-white rounded-lg cursor-pointer transition-colors"
                        >
                          Lock All with Fee Balance ({studentsWithBalanceCount})
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Reason Configuration & Filters */}
                  <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Hold Scope</label>
                        <select
                          value={pupilLockScopeTerm}
                          onChange={(e) => setPupilLockScopeTerm(e.target.value as 'term' | 'global')}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
                        >
                          <option value="term">Selected Term ({activeLockTerm})</option>
                          <option value="global">All Terms (Account Hold)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Lock Reason Category</label>
                        <select
                          value={canAccessFeeLocks ? pupilLockCategory : pupilLockCategory === 'fee_balance' ? 'disciplinary' : pupilLockCategory}
                          onChange={(e) => {
                            const cat = e.target.value as StudentLockCategory;
                            setPupilLockCategory(cat);
                            setPupilLockReason(LOCK_REASON_PRESETS[cat]);
                          }}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
                        >
                          {canAccessFeeLocks && <option value="fee_balance">Outstanding Fee Balance</option>}
                          <option value="disciplinary">Disciplinary Hold</option>
                          <option value="clearance">Pending Property / Library Clearance</option>
                          <option value="academic">Academic Review</option>
                          <option value="other">Other Custom Reason</option>
                        </select>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Reason Shown to Pupil &amp; Parent
                        </label>
                        <input
                          type="text"
                          value={pupilLockReason}
                          onChange={(e) => setPupilLockReason(e.target.value)}
                          placeholder="Enter specific reason for withholding results..."
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={pupilLockSearch}
                            onChange={(e) => setPupilLockSearch(e.target.value)}
                            placeholder="Search pupil name or adm no..."
                            className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 w-56"
                          />
                        </div>
                        <select
                          value={pupilLockClassId}
                          onChange={(e) => setPupilLockClassId(e.target.value)}
                          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
                        >
                          <option value="all">All Classes ({students.length})</option>
                          {classes.map((c) => (
                            <option key={c.class_id} value={String(c.class_id)}>
                              {c.class_name} · {c.section}
                            </option>
                          ))}
                        </select>
                        <select
                          value={canAccessFeeLocks ? pupilLockFilter : pupilLockFilter === 'balance' ? 'all' : pupilLockFilter}
                          onChange={(e) => setPupilLockFilter(e.target.value as 'all' | 'locked' | 'balance')}
                          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
                        >
                          <option value="all">All Pupils</option>
                          {canAccessFeeLocks && (
                            <option value="balance">With Fee Balance ({studentsWithBalanceCount})</option>
                          )}
                          <option value="locked">Currently Locked ({totalLockedCount})</option>
                        </select>
                      </div>

                      {selectedLockStudentIds.length > 0 && (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-semibold text-slate-600">
                            {selectedLockStudentIds.length} selected:
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.bulkSetStudentResultLocks(selectedLockStudentIds, {
                                locked: true,
                                reason: pupilLockReason,
                                category: pupilLockCategory,
                                term: targetScopeTerm,
                                lockedBy: currentUser?.username || currentRole,
                              });
                              setSelectedLockStudentIds([]);
                              refreshAll();
                            }}
                            className="px-2.5 py-1 text-[11px] font-bold bg-rose-600 hover:bg-rose-500 text-white rounded cursor-pointer"
                          >
                            Lock Selected
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.bulkSetStudentResultLocks(selectedLockStudentIds, {
                                locked: false,
                                reason: '',
                                category: pupilLockCategory,
                                term: targetScopeTerm,
                                lockedBy: currentUser?.username || currentRole,
                              });
                              setSelectedLockStudentIds([]);
                              refreshAll();
                            }}
                            className="px-2.5 py-1 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer"
                          >
                            Unlock Selected
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="sticky top-0 bg-white z-10 border-b border-slate-200 text-[11px] uppercase text-slate-600">
                        <tr>
                          <th className="py-2.5 px-3 w-8">
                            <input
                              type="checkbox"
                              checked={
                                filteredPupils.length > 0 &&
                                filteredPupils.every((st) => selectedLockStudentIds.includes(st.student_id))
                              }
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedLockStudentIds(filteredPupils.map((st) => st.student_id));
                                } else {
                                  setSelectedLockStudentIds([]);
                                }
                              }}
                            />
                          </th>
                          <th className="py-2.5 px-3">Learner</th>
                          <th className="py-2.5 px-3">Class</th>
                          {canAccessFeeLocks && <th className="py-2.5 px-3 text-right">Fee Balance</th>}
                          <th className="py-2.5 px-3">Result Status &amp; Reason</th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPupils.length === 0 ? (
                          <tr>
                            <td colSpan={canAccessFeeLocks ? 6 : 5} className="py-8 text-center text-slate-500">
                              No pupils match the selected filter.
                            </td>
                          </tr>
                        ) : (
                          filteredPupils.map((st) => {
                            const stLock = dbStore.getStudentResultLock(st.student_id, targetScopeTerm);
                            const isLocked = Boolean(stLock?.locked);
                            const balInfo = feeBalanceMap.get(Number(st.student_id));
                            const isChecked = selectedLockStudentIds.includes(st.student_id);
                            return (
                              <tr key={st.student_id} className={isLocked ? 'bg-rose-50/40' : 'hover:bg-slate-50'}>
                                <td className="py-2 px-3">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedLockStudentIds((prev) => [...prev, st.student_id]);
                                      } else {
                                        setSelectedLockStudentIds((prev) =>
                                          prev.filter((id) => id !== st.student_id)
                                        );
                                      }
                                    }}
                                  />
                                </td>
                                <td className="py-2 px-3">
                                  <div className="font-bold text-slate-900">
                                    {st.first_name} {st.last_name}
                                  </div>
                                  <div className="text-[11px] font-mono text-slate-500">{st.admission_no}</div>
                                </td>
                                <td className="py-2 px-3 text-slate-700">
                                  {st.class_name} · {st.section}
                                </td>
                                {canAccessFeeLocks && (
                                  <td className="py-2 px-3 text-right font-mono">
                                    {balInfo && balInfo.balance > 0 ? (
                                      <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded font-bold text-[11px]">
                                        ZMW {balInfo.balance.toLocaleString()}
                                      </span>
                                    ) : (
                                      <span className="text-emerald-700 text-[11px] font-semibold">Cleared</span>
                                    )}
                                  </td>
                                )}
                                <td className="py-2 px-3 max-w-xs">
                                  {isLocked ? (
                                    <div>
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold uppercase">
                                        <Lock className="w-2.5 h-2.5" />
                                        {stLock?.category?.replace('_', ' ') || 'Locked'}
                                        {stLock?.term ? ` · ${stLock.term}` : ' · All Terms'}
                                      </span>
                                      <div className="text-[11px] text-rose-900 mt-0.5 line-clamp-2">
                                        {stLock?.reason}
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-emerald-700 font-medium">
                                      Eligible (follows term status)
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      dbStore.setStudentResultLock({
                                        studentId: st.student_id,
                                        locked: !isLocked,
                                        reason: isLocked ? '' : pupilLockReason,
                                        category: pupilLockCategory,
                                        term: targetScopeTerm,
                                        lockedBy: currentUser?.username || currentRole,
                                      });
                                      refreshAll();
                                    }}
                                    className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                                      isLocked
                                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                        : 'bg-rose-600 hover:bg-rose-500 text-white'
                                    }`}
                                  >
                                    {isLocked ? 'Unlock' : 'Lock'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* 4. EXAM SCHEDULES & REGISTRY TAB */}
      {subTab === 'setup' && (userRole === 'admin' || userRole === 'teacher') && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          {/* Top Control Bar: Filters & Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-sm">
                  Official Examination Registry &amp; Schedules
                </h3>
                <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold rounded-md font-mono">
                  {visibleExams.length} REGISTERED EXAMS
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Multi-system exam papers, scheduled examination halls, invigilation duties, and paper durations.
              </p>
            </div>

            {userRole === 'admin' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSeedExams}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors cursor-pointer border border-slate-300"
                  title="Sync and restore standard multi-campus examination registry"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
                  <span>Sync / Seed Registry</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Schedule New Exam</span>
                </button>
              </div>
            )}
          </div>

          {/* Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0 w-full sm:w-auto">
              <div className="relative flex-1 min-w-[160px] w-full sm:w-auto">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search exam paper, subject, venue..."
                  value={examSearch}
                  onChange={(e) => setExamSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              {/* Campus Filter */}
              <div className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={examCampusFilter}
                  onChange={(e) => setExamCampusFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="all">All Campuses</option>
                  {campuses.map((c) => (
                    <option key={c.campus_id} value={c.campus_id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Term Filter */}
              <YearTermSelector
                value={examTermFilter}
                onChange={setExamTermFilter}
                availableTerms={availableTerms}
                allowAll
                allLabel="All Terms"
                compact
              />

              {/* Type Filter */}
              <select
                value={examTypeFilter}
                onChange={(e) => setExamTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="all">All Exam Types</option>
                <option value="Midterm">Midterm Exams</option>
                <option value="Final">Final Exams</option>
                <option value="Mock">Mock Series</option>
                <option value="Unit Assessment">Continuous CAT</option>
              </select>
            </div>

            <div className="text-slate-500 text-[11px] font-mono">
              Showing{' '}
              {
                visibleExams.filter((e) => {
                  if (examCampusFilter !== 'all' && e.campus_id !== examCampusFilter) return false;
                  if (examTermFilter !== 'all' && e.term !== examTermFilter) return false;
                  if (examTypeFilter !== 'all' && e.exam_type !== examTypeFilter) return false;
                  if (examSearch && !e.title.toLowerCase().includes(examSearch.toLowerCase()) && !e.subject.toLowerCase().includes(examSearch.toLowerCase())) return false;
                  return true;
                }).length
              }{' '}
              of {visibleExams.length} papers
            </div>
          </div>

          {/* Filtered Exams Cards Grid */}
          {(() => {
            const filteredExams = visibleExams.filter((e) => {
              if (examCampusFilter !== 'all' && e.campus_id !== examCampusFilter) return false;
              if (examTermFilter !== 'all' && e.term !== examTermFilter) return false;
              if (examTypeFilter !== 'all' && e.exam_type !== examTypeFilter) return false;
              if (examSearch && !e.title.toLowerCase().includes(examSearch.toLowerCase()) && !e.subject.toLowerCase().includes(examSearch.toLowerCase()) && !e.venue?.toLowerCase().includes(examSearch.toLowerCase())) return false;
              return true;
            });

            if (filteredExams.length === 0) {
              return (
                <div className="text-center py-12 bg-slate-50 border border-slate-200 rounded-2xl p-8 space-y-3">
                  <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
                  <h4 className="font-bold text-slate-800 text-sm">No Examinations Match Selected Filter</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Try adjusting the campus, term, or search term filters, or click below to restore the complete multi-system exam schedule.
                  </p>
                  <button
                    onClick={handleSeedExams}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-sm cursor-pointer"
                  >
                    Restore Standard Exam Registry
                  </button>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredExams.map((exam) => {
                  const campusObj = campuses.find((c) => c.campus_id === exam.campus_id);
                  const statusColor =
                    exam.status === 'Graded'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : exam.status === 'Completed'
                      ? 'bg-blue-50 text-blue-800 border-blue-200'
                      : 'bg-indigo-50 text-indigo-800 border-indigo-200';

                  return (
                    <div
                      key={exam.exam_id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-2xs hover:shadow-sm hover:border-slate-300 transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        {/* Badges strip */}
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${statusColor}`}>
                            {exam.status || 'Scheduled'}
                          </span>
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-mono font-bold">
                            {campusObj?.code || 'RYN-MAIN'}
                          </span>
                        </div>

                        <div>
                          <h4 className="font-bold text-slate-900 text-sm leading-snug">{exam.title}</h4>
                          <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wide">
                            {exam.subject}
                          </span>
                        </div>

                        {/* Details */}
                        <div className="space-y-1 text-xs text-slate-600 pt-1 border-t border-slate-100">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Class Cohort:</span>
                            <strong className="text-slate-800">{exam.class_name} · {exam.section}</strong>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Paper Date:</span>
                            <span className="font-mono font-bold text-slate-800">{exam.exam_date}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Time:</span>
                            <span className="font-mono text-slate-700">{exam.start_time} - {exam.end_time}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Exam Hall / Venue:</span>
                            <strong className="text-slate-800">{exam.venue || 'Assembly Hall'}</strong>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Invigilator:</span>
                            <span className="text-slate-800">{exam.invigilator_name || 'Chanda Mulenga'}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Total / Pass Mark:</span>
                            <span className="font-mono font-bold text-slate-900">{exam.total_marks} pts (Pass: {exam.passing_marks})</span>
                          </div>
                        </div>
                      </div>

                      {/* Card Action Buttons */}
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClassId(exam.class_id);
                            setSelectedSubjectName(exam.subject);
                            setSubTab('grading');
                          }}
                          className="flex-1 py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg text-center transition-colors cursor-pointer"
                        >
                          Enter Marks
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAdmitCardClassId(exam.class_id);
                            setSubTab('admit_cards');
                          }}
                          className="py-1.5 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                          title="Candidate Exam Slips"
                        >
                          Admit Slips
                        </button>
                        {userRole === 'admin' && (
                          pendingDeleteExamId === exam.exam_id ? (
                            <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-lg">
                              <button
                                type="button"
                                onClick={() => handleDeleteExam(exam.exam_id, exam.title)}
                                className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteExamId(null)}
                                className="px-2 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] font-medium cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteExamId(exam.exam_id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete Examination"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* 5. CANDIDATE ADMIT SLIPS & DESK CARDS TAB */}
      {subTab === 'admit_cards' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Official Candidate Examination Slips &amp; Desk Cards
              </h3>
              <p className="text-xs text-slate-500">
                Printable examination admission passes with photo tags, timetables, allocated examination desks, and invigilation stamps.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={admitCardClassId}
                onChange={(e) => setAdmitCardClassId(Number(e.target.value))}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none"
              >
                {availableClasses.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} · {c.section}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shadow-sm cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print All Candidate Slips</span>
              </button>
            </div>
          </div>

          {/* Candidate Slips Render */}
          {(() => {
            const classStudents = visibleStudents.filter((s) => s.class_id === admitCardClassId);
            const classExams = visibleExams.filter((e) => e.class_id === admitCardClassId);
            const currentClass = availableClasses.find((c) => c.class_id === admitCardClassId);
            const campusObj = campuses.find((c) => c.campus_id === currentClass?.campus_id) || campuses[0];

            if (classStudents.length === 0) {
              return (
                <div className="text-center py-8 text-xs text-slate-500">
                  No enrolled students found in this class cohort.
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-1">
                {classStudents.map((stu, sIdx) => (
                  <div
                    key={stu.student_id}
                    className="p-5 bg-white border-2 border-slate-300 rounded-xl space-y-3 print:border-slate-800 print:mb-6 print:break-after-page"
                  >
                    {/* Slip Header */}
                    <div className="flex items-center justify-between border-b-2 border-slate-800 pb-2">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-indigo-700 uppercase block">
                          {campusObj?.name || 'RYN ACADEMY'}
                        </span>
                        <h4 className="font-extrabold text-slate-900 text-sm">
                          CANDIDATE EXAMINATION ADMIT PASS
                        </h4>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-mono text-slate-500 block">DESK / SEAT NO</span>
                        <strong className="text-sm font-mono text-slate-900">SEAT-{(sIdx + 1).toString().padStart(2, '0')}</strong>
                      </div>
                    </div>

                    {/* Candidate Details */}
                    <div className="grid grid-cols-3 gap-2 p-2 bg-slate-50 rounded border border-slate-200 text-xs">
                      <div>
                        <span className="text-slate-400 block text-[10px]">CANDIDATE NAME</span>
                        <strong className="text-slate-900 uppercase">{stu.first_name} {stu.last_name}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">ADMISSION NO</span>
                        <span className="font-mono font-bold text-slate-900">{stu.admission_no}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-400 block text-[10px]">CLASS COHORT</span>
                        <span className="font-bold text-indigo-900">{stu.class_name} · {stu.section}</span>
                      </div>
                    </div>

                    {/* Paper Timetable */}
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                        Registered Examination Timetable Papers:
                      </span>
                      <table className="w-full text-[11px] border border-slate-200 border-collapse">
                        <thead>
                          <tr className="bg-slate-100 font-bold border-b border-slate-200 text-slate-700">
                            <th className="py-1 px-2 text-left">Subject</th>
                            <th className="py-1 px-2 text-center">Date</th>
                            <th className="py-1 px-2 text-center">Time</th>
                            <th className="py-1 px-2 text-right">Hall / Room</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {classExams.length > 0 ? (
                            classExams.map((ex) => (
                              <tr key={ex.exam_id}>
                                <td className="py-1 px-2 font-bold text-slate-900">{ex.subject}</td>
                                <td className="py-1 px-2 text-center font-mono">{ex.exam_date}</td>
                                <td className="py-1 px-2 text-center font-mono">{ex.start_time}</td>
                                <td className="py-1 px-2 text-right text-slate-700">{ex.venue || 'Hall A'}</td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={4} className="py-2 text-center text-slate-400 italic">
                                General Terminal Examination Sessions Scheduled
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Verification & Signature */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-[10px] text-slate-500">
                      <div>
                        <div className="border-b border-slate-400 pb-4 mb-0.5 w-32" />
                        <span>Candidate Signature</span>
                      </div>
                      <div className="text-right">
                        <div className="border-b border-slate-400 pb-4 mb-0.5 w-36 ml-auto" />
                        <span>Dean of Examinations Seal</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* 6. MULTI-CURRICULUM GRADING SCALES TAB */}
      {subTab === 'scales' && userRole === 'admin' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Multi-Curriculum Academic Grading Frameworks
              </h3>
              <p className="text-xs text-slate-500">
                Official rubrics converting raw numerical marks (0–100) into certified scholastic grades across all multi-system campuses.
              </p>
            </div>

            {/* Scale Selector Tabs */}
            <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setActiveScaleTab('National_9_Point')}
                className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer ${
                  activeScaleTab === 'National_9_Point' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                National 9-Point (ECZ)
              </button>
              <button
                type="button"
                onClick={() => setActiveScaleTab('Cambridge_IGCSE')}
                className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer ${
                  activeScaleTab === 'Cambridge_IGCSE' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cambridge IGCSE
              </button>
              <button
                type="button"
                onClick={() => setActiveScaleTab('GPA_4_Scale')}
                className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer ${
                  activeScaleTab === 'GPA_4_Scale' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                GPA 4.0 Scale
              </button>
              <button
                type="button"
                onClick={() => setActiveScaleTab('CBC_Competency')}
                className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer ${
                  activeScaleTab === 'CBC_Competency' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                CBC Competency
              </button>
            </div>
          </div>

          {/* Interactive Multi-Curriculum Score Simulator */}
          <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-bold text-indigo-900 block text-xs">
                  ⚡ Live Multi-Curriculum Score Simulator
                </span>
                <span className="text-[11px] text-slate-600">
                  Type any raw test percentage score to see real-time grade calculations across all 4 curricula:
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700 text-xs">Raw Mark (%):</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={simScore}
                  onChange={(e) => setSimScore(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="w-20 px-3 py-1.5 bg-white border border-indigo-300 rounded-lg text-center font-mono font-bold text-indigo-900 text-sm focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="bg-white p-3 rounded-lg border border-indigo-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">National ECZ</span>
                <span className="text-lg font-bold font-mono text-indigo-900">
                  Grade {dbStore.convertScoreToCurriculum(simScore, 'National_9_Point').grade}
                </span>
                <div className="text-[10px] text-slate-600 font-bold uppercase mt-0.5">
                  {dbStore.convertScoreToCurriculum(simScore, 'National_9_Point').standard}
                </div>
              </div>

              <div className="bg-white p-3 rounded-lg border border-indigo-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Cambridge IGCSE</span>
                <span className="text-lg font-bold font-mono text-purple-900">
                  {dbStore.convertScoreToCurriculum(simScore, 'Cambridge_IGCSE').grade}
                </span>
                <div className="text-[10px] text-slate-600 font-bold uppercase mt-0.5">
                  {dbStore.convertScoreToCurriculum(simScore, 'Cambridge_IGCSE').standard}
                </div>
              </div>

              <div className="bg-white p-3 rounded-lg border border-indigo-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">GPA 4.0 Standard</span>
                <span className="text-lg font-bold font-mono text-blue-900">
                  {dbStore.convertScoreToCurriculum(simScore, 'GPA_4_Scale').grade} ({dbStore.convertScoreToCurriculum(simScore, 'GPA_4_Scale').points})
                </span>
                <div className="text-[10px] text-slate-600 font-bold uppercase mt-0.5">
                  {dbStore.convertScoreToCurriculum(simScore, 'GPA_4_Scale').standard}
                </div>
              </div>

              <div className="bg-white p-3 rounded-lg border border-indigo-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">CBC Framework</span>
                <span className="text-lg font-bold font-mono text-emerald-900">
                  {dbStore.convertScoreToCurriculum(simScore, 'CBC_Competency').grade}
                </span>
                <div className="text-[10px] text-slate-600 font-bold uppercase mt-0.5">
                  {dbStore.convertScoreToCurriculum(simScore, 'CBC_Competency').standard}
                </div>
              </div>
            </div>
          </div>

          {/* Active Scale Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase text-[11px]">
                  <th className="py-2.5 px-3">Grade Symbol</th>
                  <th className="py-2.5 px-3">Required Score Range</th>
                  <th className="py-2.5 px-3">Points / Weight</th>
                  <th className="py-2.5 px-3">Official Classification / Standard</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {activeScaleTab === 'National_9_Point' &&
                  gradingScales.map((rule) => (
                    <tr key={rule.grade} className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-indigo-900 font-sans text-sm">{rule.grade}</td>
                      <td className="py-3 px-3">{rule.min_score}.0 — {rule.max_score}.0%</td>
                      <td className="py-3 px-3 font-bold">{rule.points}</td>
                      <td className="py-3 px-3 font-sans font-bold uppercase tracking-wider text-slate-800">{rule.standard}</td>
                    </tr>
                  ))}

                {activeScaleTab === 'Cambridge_IGCSE' &&
                  CAMBRIDGE_GRADING_SCALE.map((rule) => (
                    <tr key={rule.grade} className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-purple-900 font-sans text-sm">{rule.grade}</td>
                      <td className="py-3 px-3">{rule.min_score}.0 — {rule.max_score}.0%</td>
                      <td className="py-3 px-3 font-bold">{rule.points}</td>
                      <td className="py-3 px-3 font-sans font-bold uppercase tracking-wider text-slate-800">{rule.standard}</td>
                    </tr>
                  ))}

                {activeScaleTab === 'GPA_4_Scale' &&
                  GPA_GRADING_SCALE.map((rule) => (
                    <tr key={rule.grade} className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-blue-900 font-sans text-sm">{rule.grade}</td>
                      <td className="py-3 px-3">{rule.min_score}.0 — {rule.max_score}.0%</td>
                      <td className="py-3 px-3 font-bold">{(Number(rule.points) || 0).toFixed(1)}</td>
                      <td className="py-3 px-3 font-sans font-bold uppercase tracking-wider text-slate-800">{rule.standard}</td>
                    </tr>
                  ))}

                {activeScaleTab === 'CBC_Competency' &&
                  CBC_GRADING_SCALE.map((rule) => (
                    <tr key={rule.grade} className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-bold text-emerald-900 font-sans text-sm">{rule.grade}</td>
                      <td className="py-3 px-3">{rule.min_score}.0 — {rule.max_score}.0%</td>
                      <td className="py-3 px-3 font-bold">{rule.points}</td>
                      <td className="py-3 px-3 font-sans font-bold uppercase tracking-wider text-slate-800">{rule.standard}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. PERFORMANCE ANALYTICS TAB */}
      {subTab === 'analytics' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Multi-System Cohort Performance Analytics &amp; Score Distributions
              </h3>
              <p className="text-xs text-slate-500">
                Cross-campus academic metrics, distinctions, best 6 points standings, and examination pass ratios.
              </p>
            </div>
          </div>

          {(() => {
            const reports = visibleStudents.map((s) => {
              const rep = dbStore.getOfficialScholasticReport(s.student_id, selectedTerm);
              const cls = availableClasses.find((c) => c.class_id === s.class_id);
              const hasEnteredMarks = rep.subjects.some((sub) => sub.hasScore || sub.didNotSit);
              return {
                student: s,
                average: rep.average,
                totalPoints: rep.totalPoints,
                division: rep.division,
                passedCount: rep.passedCount,
                totalCount: rep.totalCount,
                hasEnteredMarks,
                className: cls ? `${cls.class_name} ${cls.section}` : (s.class_name ? `${s.class_name} ${s.section}` : 'General'),
              };
            }).sort((a, b) => b.average - a.average);

            const assessedReports = reports.filter((r) => r.hasEnteredMarks);
            const assessedCount = assessedReports.length;
            const passedCount = assessedReports.filter((r) => r.average >= 40).length;
            const passRate = assessedCount > 0 ? Math.round((passedCount / assessedCount) * 100) : 0;
            const overallAvg = assessedCount > 0 ? (assessedReports.reduce((acc, r) => acc + r.average, 0) / assessedCount).toFixed(1) : '0.0';
            const div1Count = assessedReports.filter((r) => r.division === 'Division 1').length;

            return (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-center">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="text-xs text-slate-500 font-medium">Students Assessed</div>
                    <div className="text-2xl font-extrabold text-slate-900 mt-1">{assessedCount} Learners</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Across all enrolled cohorts</div>
                  </div>
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <div className="text-xs text-emerald-700 font-medium">Cohort Pass Ratio (&ge; 40%)</div>
                    <div className="text-2xl font-extrabold text-emerald-800 mt-1">{passRate}%</div>
                    <div className="text-[11px] text-emerald-600 mt-0.5 font-semibold">{passedCount} passing learners</div>
                  </div>
                  <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl">
                    <div className="text-xs text-indigo-700 font-medium">Consolidated Average</div>
                    <div className="text-2xl font-extrabold text-indigo-800 mt-1">{overallAvg}%</div>
                    <div className="text-[11px] text-indigo-600 mt-0.5 font-semibold">Standard: Distinction / Merit</div>
                  </div>
                  <div className="p-4 bg-purple-50 border border-purple-200 rounded-xl">
                    <div className="text-xs text-purple-700 font-medium">Division 1 Qualifiers</div>
                    <div className="text-2xl font-extrabold text-purple-800 mt-1">{div1Count} Scholars</div>
                    <div className="text-[11px] text-purple-600 mt-0.5 font-semibold">Best 6 Points &le; 12 pts</div>
                  </div>
                </div>

                {/* Top Performers Table */}
                <div className="space-y-3">
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                    Top Academic Scholars (Best 6 Aggregate Standings)
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10.5px]">
                          <th className="py-2.5 px-3">Position</th>
                          <th className="py-2.5 px-3">Learner Name</th>
                          <th className="py-2.5 px-3">Adm No</th>
                          <th className="py-2.5 px-3">Class Cohort</th>
                          <th className="py-2.5 px-3 text-center">Average Score</th>
                          <th className="py-2.5 px-3 text-center">Best 6 Aggregate</th>
                          <th className="py-2.5 px-3 text-right">Award Classification</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {reports.slice(0, 8).map((rep, idx) => (
                          <tr key={rep.student.student_id} className="hover:bg-slate-50/50">
                            <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">#{idx + 1}</td>
                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              {rep.student.first_name} {rep.student.last_name}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-500">{rep.student.admission_no}</td>
                            <td className="py-2.5 px-3">{rep.className}</td>
                            <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700">
                              {rep.hasEnteredMarks ? `${rep.average}%` : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono font-bold">
                              {rep.hasEnteredMarks ? `${rep.totalPoints} Points` : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                rep.division.toUpperCase().includes('DIVISION 1')
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : rep.division.toUpperCase().includes('DIVISION 2')
                                  ? 'bg-blue-100 text-blue-800'
                                  : rep.division.toUpperCase().includes('DIVISION 3')
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-800'
                              }`}>
                                {rep.division}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* CREATE NEW EXAM MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 text-slate-800 my-4">
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-slate-900 text-white sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-400" />
                <h3 className="font-bold text-sm">Schedule Official Examination Paper</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="p-5 sm:p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Examination Paper Title *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. End of Term 2 Final Examination - Mathematics"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Exam Type *</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="Final">Final Examination</option>
                    <option value="Midterm">Mid-Term Examination</option>
                    <option value="Mock">Mock Exam Series</option>
                    <option value="Unit Assessment">Continuous CAT</option>
                    <option value="Quiz">Class Quiz</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Campus Branch *</label>
                  <select
                    value={newCampusId}
                    onChange={(e) => setNewCampusId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {campuses.map((c) => (
                      <option key={c.campus_id} value={c.campus_id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class Cohort *</label>
                  <select
                    value={newClassId}
                    onChange={(e) => setNewClassId(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-bold"
                  >
                    {availableClasses.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} · {c.section}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject Area *</label>
                  <select
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-bold"
                  >
                    {availableSubjectsForSelectedClass.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={newExamDate}
                    onChange={(e) => setNewExamDate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Start Time</label>
                  <input
                    type="text"
                    value={newStartTime}
                    onChange={(e) => setNewStartTime(e.target.value)}
                    placeholder="08:30 AM"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">End Time</label>
                  <input
                    type="text"
                    value={newEndTime}
                    onChange={(e) => setNewEndTime(e.target.value)}
                    placeholder="11:30 AM"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Exam Hall / Venue</label>
                  <input
                    type="text"
                    value={newVenue}
                    onChange={(e) => setNewVenue(e.target.value)}
                    placeholder="e.g. Examination Hall A"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Invigilator Teacher</label>
                  <input
                    type="text"
                    value={newInvigilator}
                    onChange={(e) => setNewInvigilator(e.target.value)}
                    placeholder="e.g. Chanda Mulenga"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Total Marks</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={newTotalMarks}
                    onChange={(e) => setNewTotalMarks(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Passing Mark</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={newPassingMarks}
                    onChange={(e) => setNewPassingMarks(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Curriculum Grading Standard</label>
                <select
                  value={newCurriculum}
                  onChange={(e) => setNewCurriculum(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="National_9_Point">National 9-Point Scale (ECZ Standard)</option>
                  <option value="Cambridge_IGCSE">Cambridge IGCSE Standard (A* to U)</option>
                  <option value="GPA_4_Scale">Collegiate GPA 4.0 Standard</option>
                  <option value="CBC_Competency">CBC Competency Rubric</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold cursor-pointer shadow-sm"
                >
                  Schedule Examination
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Report Modal */}
      {showReportModal && (
        <LazyModuleBoundary name="Printable Report Cards" modal>
          <PrintableReportCardModal
            student={visibleStudents.find((s) => s.student_id === selectedStudentId)}
            initialTerm={selectedTerm}
            onClose={() => setShowReportModal(false)}
          />
        </LazyModuleBoundary>
      )}

      {/* Bulk Upload Hub Modal (Results, Marks & Pupils) */}
      {showBulkImport && (
        <LazyModuleBoundary name="Bulk Upload Hub" modal>
          <BulkUploadHubModal
            initialTab="marks"
            defaultClassId={selectedClassId}
            defaultSubject={selectedSubjectName}
            defaultTerm={selectedTerm}
            onClose={() => setShowBulkImport(false)}
            onSuccess={(msg) => {
              setNotification(msg);
              refreshAll();
            }}
          />
        </LazyModuleBoundary>
      )}

      {/* Migrate Marks Modal (Subject -> Subject & Test -> Test) */}
      {showMigrateModal && (
        <LazyModuleBoundary name="Migrate Marks" modal>
          <MigrateMarksModal
            availableClasses={availableClasses}
            subjects={subjects}
            defaultClassId={selectedClassId}
            defaultSubjectName={selectedSubjectName}
            defaultTerm={selectedTerm}
            userRole={userRole === 'teacher' ? 'teacher' : 'admin'}
            teacherId={teacherProfile?.teacher_id}
            onClose={() => setShowMigrateModal(false)}
            onMigrated={(msg) => {
              setShowMigrateModal(false);
              setNotification(msg);
              setTimeout(() => setNotification(null), 4500);
              refreshAll();
            }}
          />
        </LazyModuleBoundary>
      )}

      {/* Clear Mistaken Results Recovery Modal (Admin + Passcode Verified) */}
      {showClearResultsModal && (() => {
        const clearClassDiv = dbStore.getClassDivision(clearClassId);
        const clearSubjectsPool = dbStore.getSubjectsForDivision(clearClassDiv);
        const resolvedClearSubjects = clearSubjectsPool.length > 0 ? clearSubjectsPool : subjects;
        const clearClassStudents = dbStore.getStudentsByClass(clearClassId);
        const clearTermCols = dbStore.getAssessmentColumns(clearTerm);
        const preview = dbStore.previewClearEnteredResults({
          term: clearTerm,
          scope: clearScope,
          classId: clearScope === 'term' ? undefined : clearClassId,
          subjectName:
            clearScope === 'subject' || (clearScope === 'student' && clearSubjectName !== 'ALL')
              ? clearSubjectName
              : undefined,
          studentId: clearScope === 'student' ? clearStudentId : undefined,
          assessmentColId: clearAssessmentColId,
        });
        const totalImpacted =
          clearAssessmentColId !== 'all'
            ? preview.columnEntriesCleared
            : preview.subjectScoreCount + preview.examMarkCount;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowClearResultsModal(false);
            }}
          >
            <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-slate-900">
              <div className="px-5 py-4 bg-rose-50 border-b border-rose-200 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-rose-100 text-rose-700 shrink-0">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Clear Mistakenly Entered Results
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Safely erase marks entered under the wrong class, subject, test column, or term. Administrator passcode verification is required before any marks are removed.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClearResultsModal(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  &times;
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Academic Term</label>
                    <YearTermSelector
                      value={clearTerm}
                      onChange={setClearTerm}
                      availableTerms={availableTerms}
                      compact
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Clear Scope</label>
                    <select
                      value={clearScope}
                      onChange={(e) =>
                        setClearScope(e.target.value as 'student' | 'subject' | 'class' | 'term')
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="subject">Single Subject in a Class</option>
                      <option value="student">Single Pupil</option>
                      <option value="class">Entire Class (All Subjects)</option>
                      <option value="term">Entire Term (All Classes &amp; Subjects)</option>
                    </select>
                  </div>
                </div>

                {clearScope !== 'term' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Class</label>
                      <select
                        value={clearClassId}
                        onChange={(e) => {
                          const nextCid = Number(e.target.value);
                          setClearClassId(nextCid);
                          const nextSt = dbStore.getStudentsByClass(nextCid);
                          if (nextSt[0]) setClearStudentId(nextSt[0].student_id);
                          const divSubs = dbStore.getSubjectsForDivision(dbStore.getClassDivision(nextCid));
                          if (divSubs[0] && clearSubjectName !== 'ALL') {
                            setClearSubjectName(divSubs[0].name);
                          }
                        }}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                      >
                        {availableClasses.map((c) => (
                          <option key={c.class_id} value={c.class_id}>
                            {c.class_name} · {c.section}
                          </option>
                        ))}
                      </select>
                    </div>

                    {clearScope === 'subject' && (
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Subject ({clearClassDiv})
                        </label>
                        <select
                          value={clearSubjectName}
                          onChange={(e) => setClearSubjectName(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                        >
                          {resolvedClearSubjects.map((s) => (
                            <option key={s.id} value={s.name}>
                              {s.name} ({s.code})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {clearScope === 'student' && (
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Pupil</label>
                        <select
                          value={clearStudentId}
                          onChange={(e) => setClearStudentId(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                        >
                          {(clearClassStudents.length > 0 ? clearClassStudents : students).map((st) => (
                            <option key={st.student_id} value={st.student_id}>
                              {st.first_name} {st.last_name} ({st.admission_no})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {clearScope === 'student' && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Subject Filter</label>
                      <select
                        value={clearSubjectName}
                        onChange={(e) => setClearSubjectName(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="ALL">All Subjects for This Pupil</option>
                        {resolvedClearSubjects.map((s) => (
                          <option key={s.id} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className={clearScope === 'student' ? '' : 'sm:col-span-2'}>
                    <label className="block font-bold text-slate-700 mb-1">
                      Assessment / Test Column
                    </label>
                    <select
                      value={clearAssessmentColId}
                      onChange={(e) => setClearAssessmentColId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="all">All Tests &amp; Final Subject Results</option>
                      {clearTermCols.map((col) => (
                        <option key={col.id} value={col.id}>
                          Only Clear: {col.label} (Max {col.max_marks})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Impact Preview */}
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-800">Deletion Impact Preview</div>
                  {totalImpacted === 0 ? (
                    <p className="text-slate-500">
                      No entered marks found matching this selection.
                    </p>
                  ) : (
                    <p className="text-rose-700 font-medium">
                      Will permanently clear{' '}
                      {clearAssessmentColId !== 'all'
                        ? `${preview.columnEntriesCleared} test column entry/entries`
                        : `${preview.subjectScoreCount} subject result record(s) and ${preview.examMarkCount} exam mark(s)`}{' '}
                      across <strong>{preview.affectedStudents}</strong> pupil(s) in {clearTerm}.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowClearResultsModal(false)}
                    className="px-4 py-2 font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={totalImpacted === 0}
                    onClick={() => setShowClearPasscodeConfirm(true)}
                    className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-500 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                  >
                    Verify Passcode &amp; Clear Results
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Passcode Verification Modal for Clearing Entered Results */}
      {showClearPasscodeConfirm && (
        <LazyModuleBoundary name="Admin Passcode Verification" modal>
          <AdminPasswordConfirmModal
            isOpen={showClearPasscodeConfirm}
            title="Confirm Result Erasure with Admin Passcode"
            description={`Enter your administrator password to permanently clear the selected entered results for ${clearTerm}. This action cannot be undone.`}
            confirmLabel="Clear Selected Results"
            onClose={() => setShowClearPasscodeConfirm(false)}
            onVerified={() => {
              const summary = dbStore.clearEnteredResults({
                term: clearTerm,
                scope: clearScope,
                classId: clearScope === 'term' ? undefined : clearClassId,
                subjectName:
                  clearScope === 'subject' || (clearScope === 'student' && clearSubjectName !== 'ALL')
                    ? clearSubjectName
                    : undefined,
                studentId: clearScope === 'student' ? clearStudentId : undefined,
                assessmentColId: clearAssessmentColId,
              });
              setShowClearPasscodeConfirm(false);
              setShowClearResultsModal(false);
              setNotification(
                `Cleared ${
                  clearAssessmentColId !== 'all'
                    ? `${summary.columnEntriesCleared} column mark(s)`
                    : `${summary.subjectScoreCount} subject record(s)`
                } across ${summary.affectedStudents} pupil(s) in ${clearTerm}.`
              );
              setTimeout(() => setNotification(null), 5000);
              refreshAll();
            }}
          />
        </LazyModuleBoundary>
      )}
    </div>
  );
};

