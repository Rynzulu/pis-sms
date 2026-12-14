import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Upload,
  Download,
  Users,
  Award,
  Calendar,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Check,
  Copy,
  Sparkles,
  RefreshCw,
  Search,
  Layers,
  Plus,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import { SchoolClass, SubjectDefinition, Student, Exam, AssessmentColumn } from '../../types';
import { computeSubjectMarksFromCriteria, isEndOfTermColumn } from '../../services/marksCriteria';
import { handleMarkInputEnter } from '../../utils/markInputNavigation';
import { YearTermSelector } from '../common/YearTermSelector';
import {
  CANONICAL_PUPILS_CSV_HEADERS,
  detectDelimiter,
  doesRowClassMatchTarget,
  exportPupilsCsv,
  formatClassLabelForCsv,
  generateCanonicalPupilsCsvTemplate,
  normalizeCsvHeader,
  ParsedPupilCsvRow,
  parseDelimitedLine,
  parsePupilsCsvImport,
} from '../../services/pupilsCsv';
import {
  exportSingleSubjectResultsCsv,
  safeFileSlug,
  triggerCsvDownload,
} from '../../services/resultsSpreadsheetExport';

export interface BulkUploadHubModalProps {
  initialTab?: 'marks' | 'multi_subject' | 'pupils' | 'exams';
  defaultClassId?: number;
  defaultSubject?: string;
  defaultExamId?: number;
  defaultTerm?: string;
  defaultAssessmentColId?: string;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

type ParsedPupilRow = ParsedPupilCsvRow;

interface RosterMarkEntry {
  student_id: number;
  admission_no: string;
  full_name: string;
  assessment_scores: Record<string, string>; // col.id -> raw score string
  assessment_dns: Record<string, boolean>; // col.id -> per-test DNS flag
  ca_pct: number | null;
  computed_final: number | null;
  remarks: string;
  grade: string;
  standard: string;
  points: number;
}

interface MultiSubjectRow {
  student_id: number;
  admission_no: string;
  full_name: string;
  scores: Record<string, string>; // subject -> score string or 'DNS'
  did_not_sit_map: Record<string, boolean>;
  average: number; // Always normalized 0-100%
  overallGrade: string;
  matched: boolean;
  mismatchReason?: string;
}

const QUICK_TEST_PRESETS: Array<{
  label: string;
  max_marks: number;
  category: 'ca' | 'end_of_term';
}> = [
  { label: 'TEST 1', max_marks: 20, category: 'ca' },
  { label: 'TEST 2', max_marks: 20, category: 'ca' },
  { label: 'MIDTERM', max_marks: 30, category: 'ca' },
  { label: 'END OF TERM', max_marks: 100, category: 'end_of_term' },
];

const normalizeHeaderToken = normalizeCsvHeader;

const isDnsToken = (raw: string): boolean => {
  const clean = String(raw || '').trim().toUpperCase();
  return clean === 'DNS' || clean === 'ABSENT' || clean === 'DID NOT SIT' || clean === 'ABS';
};

export const BulkUploadHubModal: React.FC<BulkUploadHubModalProps> = ({
  initialTab = 'marks',
  defaultClassId,
  defaultSubject,
  defaultExamId,
  defaultTerm,
  defaultAssessmentColId,
  onClose,
  onSuccess,
}) => {
  const { currentUser, currentRole, teacherProfile } = useAuth();
  const canBulkPupils =
    currentRole === 'superadmin' ||
    currentRole === 'admin' ||
    dbStore.isUserAuthorized(currentUser, 'can_add_students') ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_pupils');
  const [activeTab, setActiveTab] = useState<'marks' | 'multi_subject' | 'pupils' | 'exams'>(
    initialTab === 'pupils' && !canBulkPupils ? 'marks' : initialTab
  );

  // System Data (strictly isolated by teacher division when accessed by a teacher)
  const [classes] = useState<SchoolClass[]>(() => {
    if (currentRole === 'teacher') {
      return teacherProfile ? dbStore.getTeacherClasses(teacherProfile.teacher_id) : [];
    }
    return dbStore.getClasses();
  });
  const [subjects] = useState<SubjectDefinition[]>(() => dbStore.getSubjects());
  const [allStudents, setAllStudents] = useState<Student[]>(() => {
    if (currentRole === 'teacher') {
      return teacherProfile ? dbStore.getTeacherStudents(teacherProfile.teacher_id) : [];
    }
    return dbStore.getStudents();
  });
  const [allExams] = useState<Exam[]>(() => dbStore.getExams());
  const [assessmentColsRevision, setAssessmentColsRevision] = useState(0);

  const classesGroupedBySection = useMemo(() => {
    const groups: Record<'ECE' | 'PRIMARY' | 'SECONDARY' | 'COLLEGE', SchoolClass[]> = {
      ECE: [],
      PRIMARY: [],
      SECONDARY: [],
      COLLEGE: [],
    };
    classes.forEach((cls) => {
      const div = dbStore.getClassDivision(cls);
      groups[div].push(cls);
    });
    return (['ECE', 'PRIMARY', 'SECONDARY', 'COLLEGE'] as const)
      .map((division) => ({ division, items: groups[division] }))
      .filter((g) => g.items.length > 0);
  }, [classes]);

  const initialTermValue = defaultTerm || dbStore.getCurrentTerm();

  // ----------------------------------------------------
  // TAB 1: SINGLE-SUBJECT BULK MARKS STATE
  // ----------------------------------------------------
  const [selectedClassId, setSelectedClassId] = useState<number>(() => {
    if (defaultClassId && classes.some((c) => c.class_id === defaultClassId)) {
      return defaultClassId;
    }
    return classes[0]?.class_id || 0;
  });
  const [selectedSubject, setSelectedSubject] = useState<string>(
    defaultSubject || subjects[0]?.name || 'MATHEMATICS'
  );
  const selectedClassDivision = useMemo(() => {
    const cls = classes.find((c) => c.class_id === selectedClassId);
    return cls ? dbStore.getClassDivision(cls) : 'ALL';
  }, [classes, selectedClassId]);
  const divisionSubjects = useMemo(() => {
    if (selectedClassDivision === 'ALL') return subjects;
    const filtered = dbStore.getSubjectsForDivision(selectedClassDivision);
    return filtered.length > 0 ? filtered : subjects;
  }, [selectedClassDivision, subjects]);

  useEffect(() => {
    if (
      divisionSubjects.length > 0 &&
      !divisionSubjects.some((s) => s.name.toUpperCase() === selectedSubject.toUpperCase())
    ) {
      setSelectedSubject(divisionSubjects[0].name);
    }
  }, [divisionSubjects, selectedSubject]);

  const [selectedTerm, setSelectedTerm] = useState<string>(initialTermValue);
  const [linkedExamId, setLinkedExamId] = useState<number | 'none'>(
    defaultExamId || 'none'
  );

  const assessmentCols = useMemo(
    () => dbStore.getAssessmentColumns(selectedTerm),
    [selectedTerm, assessmentColsRevision]
  );

  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>(() => {
    if (defaultAssessmentColId) return defaultAssessmentColId;
    const cols = dbStore.getAssessmentColumns(initialTermValue);
    return cols[0]?.id || '__all_tests__';
  });

  // Inline custom test creator in Tab 1
  const [showCustomTestForm, setShowCustomTestForm] = useState(false);
  const [customTestLabel, setCustomTestLabel] = useState('');
  const [customTestMaxMarks, setCustomTestMaxMarks] = useState('30');
  const [customTestCategory, setCustomTestCategory] = useState<'ca' | 'end_of_term'>('ca');

  // Keep selectedAssessmentId valid when switching terms or adding/removing columns
  useEffect(() => {
    if (selectedAssessmentId === '__all_tests__') return;
    if (assessmentCols.length === 0) {
      setSelectedAssessmentId('__all_tests__');
      return;
    }
    if (!assessmentCols.some((c) => c.id === selectedAssessmentId)) {
      setSelectedAssessmentId(assessmentCols[0].id);
    }
  }, [assessmentCols, selectedAssessmentId]);

  const targetAssessmentCol = useMemo(
    () =>
      selectedAssessmentId === '__all_tests__'
        ? null
        : assessmentCols.find((c) => c.id === selectedAssessmentId) || null,
    [assessmentCols, selectedAssessmentId]
  );
  const isAllTestsMatrix = selectedAssessmentId === '__all_tests__' || !targetAssessmentCol;

  const [rosterEntries, setRosterEntries] = useState<RosterMarkEntry[]>([]);
  const [bulkMarksPasteText, setBulkMarksPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(true);
  const [marksFilterSearch, setMarksFilterSearch] = useState('');

  // ----------------------------------------------------
  // TAB 2: MULTI-SUBJECT CLASS SHEET STATE
  // ----------------------------------------------------
  const [multiClassId, setMultiClassId] = useState<number>(() => {
    if (defaultClassId && classes.some((c) => c.class_id === defaultClassId)) {
      return defaultClassId;
    }
    return classes[0]?.class_id || 0;
  });
  const [multiTerm, setMultiTerm] = useState<string>(initialTermValue);
  const multiAssessmentCols = useMemo(
    () => dbStore.getAssessmentColumns(multiTerm),
    [multiTerm, assessmentColsRevision]
  );
  const [multiAssessmentId, setMultiAssessmentId] = useState<string>(() => {
    if (defaultAssessmentColId && defaultAssessmentColId !== '__all_tests__') {
      return defaultAssessmentColId;
    }
    return '__overall__';
  });

  useEffect(() => {
    if (multiAssessmentId === '__overall__') return;
    if (!multiAssessmentCols.some((c) => c.id === multiAssessmentId)) {
      setMultiAssessmentId('__overall__');
    }
  }, [multiAssessmentCols, multiAssessmentId]);

  const multiTargetCol = useMemo(
    () =>
      multiAssessmentId === '__overall__'
        ? null
        : multiAssessmentCols.find((c) => c.id === multiAssessmentId) || null,
    [multiAssessmentCols, multiAssessmentId]
  );
  const multiMaxMarks = multiTargetCol ? multiTargetCol.max_marks : 100;

  const [multiRawText, setMultiRawText] = useState('');
  const [multiDetectedSubjects, setMultiDetectedSubjects] = useState<string[]>([]);
  const [multiParsedRows, setMultiParsedRows] = useState<MultiSubjectRow[]>([]);

  // ----------------------------------------------------
  // TAB 3: BULK PUPILS ENROLLMENT STATE
  // ----------------------------------------------------
  const [pupilsTargetClassId, setPupilsTargetClassId] = useState<number>(
    defaultClassId || classes[0]?.class_id || 1
  );
  const [pupilsRawText, setPupilsRawText] = useState('');
  const [parsedPupils, setParsedPupils] = useState<ParsedPupilRow[]>([]);

  // ----------------------------------------------------
  // TAB 4: BULK EXAM MARKS BY SCHEDULE STATE
  // ----------------------------------------------------
  const [selectedScheduleExamId, setSelectedScheduleExamId] = useState<number>(
    defaultExamId || allExams[0]?.exam_id || 1
  );
  const [examMarksRawText, setExamMarksRawText] = useState('');
  const [examImportResult, setExamImportResult] = useState<{ imported: number; errors: string[] } | null>(null);

  // General Status
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const pupilsFileInputRef = useRef<HTMLInputElement>(null);
  const marksFileInputRef = useRef<HTMLInputElement>(null);
  const multiFileInputRef = useRef<HTMLInputElement>(null);

  // Recompute a RosterMarkEntry's CA %, Final Score, Grade, Standard, Points
  const recomputeRosterEntry = (
    entry: RosterMarkEntry,
    cols: AssessmentColumn[]
  ): RosterMarkEntry => {
    const criteria = dbStore.getMarksCalculationCriteria(selectedClassId);
    const isPrimary = dbStore.isPrimaryStudent(entry.student_id);
    const numericMap: Record<string, number | null> = {};

    cols.forEach((col) => {
      if (entry.assessment_dns[col.id]) {
        numericMap[col.id] = null;
      } else {
        const raw = entry.assessment_scores[col.id];
        const parsed = raw !== undefined && raw.trim() !== '' ? parseFloat(raw) : NaN;
        numericMap[col.id] = Number.isFinite(parsed) ? parsed : null;
      }
    });

    const computed = computeSubjectMarksFromCriteria(numericMap, cols, criteria, {
      isPrimary,
      assessmentDns: entry.assessment_dns,
    });

    const finalScore = computed.finalScore;
    const gradeInfo =
      finalScore !== null
        ? dbStore.convertScoreToGrade(finalScore)
        : { grade: '-', standard: '-', points: 0 };

    return {
      ...entry,
      ca_pct: computed.caPct,
      computed_final: finalScore,
      grade: gradeInfo.grade,
      standard: gradeInfo.standard,
      points: gradeInfo.points,
    };
  };

  // Populate/Sync Roster Entries whenever Class, Subject, Term, or Assessment Columns change
  useEffect(() => {
    const studentsInClass = allStudents.filter((s) => s.class_id === selectedClassId);
    const existingScores = dbStore.getSubjectScores(selectedTerm, selectedClassId, selectedSubject);
    const existingMarks = dbStore.getMarks();
    const criteria = dbStore.getMarksCalculationCriteria(selectedClassId);

    const entries: RosterMarkEntry[] = studentsInClass.map((student) => {
      const scoreRecord = existingScores.find((s) => s.student_id === student.student_id);
      const generalMark = existingMarks.find(
        (m) =>
          m.student_id === student.student_id &&
          m.subject.toUpperCase() === selectedSubject.toUpperCase() &&
          m.term === selectedTerm
      );

      const wholeDidNotSit = scoreRecord ? scoreRecord.did_not_sit : false;
      const scoresByCol: Record<string, string> = {};
      const dnsByCol: Record<string, boolean> = {};
      const isPrimary = dbStore.isPrimaryStudent(student.student_id);

      assessmentCols.forEach((col) => {
        const colDns = wholeDidNotSit || Boolean(scoreRecord?.assessment_dns?.[col.id]);
        dnsByCol[col.id] = colDns;
        if (colDns) {
          scoresByCol[col.id] = '';
          return;
        }
        const stored = scoreRecord?.assessment_scores?.[col.id];
        if (stored !== undefined && stored !== null && Number.isFinite(Number(stored))) {
          scoresByCol[col.id] = String(stored);
          return;
        }
        // Fallback for legacy records that only wrote end_of_term / generalMark
        if (isEndOfTermColumn(col) && scoreRecord?.assessment_scores) {
          if (
            col.max_marks === 150 &&
            isPrimary &&
            scoreRecord.assessment_scores.end_of_term_150 !== undefined &&
            scoreRecord.assessment_scores.end_of_term_150 !== null
          ) {
            scoresByCol[col.id] = String(scoreRecord.assessment_scores.end_of_term_150);
            return;
          }
          if (
            scoreRecord.assessment_scores.end_of_term !== undefined &&
            scoreRecord.assessment_scores.end_of_term !== null
          ) {
            const pctVal = Number(scoreRecord.assessment_scores.end_of_term);
            const scaled =
              col.max_marks === 100
                ? pctVal
                : Math.round(((pctVal / 100) * col.max_marks) * 10) / 10;
            scoresByCol[col.id] = String(scaled);
            return;
          }
        }
        if (isEndOfTermColumn(col) && !scoreRecord && generalMark) {
          const scaled =
            col.max_marks === 100
              ? generalMark.score
              : Math.round(((generalMark.score / 100) * col.max_marks) * 10) / 10;
          scoresByCol[col.id] = String(scaled);
          return;
        }
        scoresByCol[col.id] = '';
      });

      const baseEntry: RosterMarkEntry = {
        student_id: student.student_id,
        admission_no: student.admission_no,
        full_name: `${student.first_name} ${student.last_name}`,
        assessment_scores: scoresByCol,
        assessment_dns: dnsByCol,
        ca_pct: null,
        computed_final: null,
        remarks: scoreRecord?.teacher_comment || generalMark?.teacher_comment || '',
        grade: '-',
        standard: '-',
        points: 0,
      };

      // Use recompute if any test score exists, or preserve whole-subject DNS
      const recomputed = recomputeRosterEntry(baseEntry, assessmentCols);
      if (wholeDidNotSit) {
        return {
          ...recomputed,
          computed_final: 0,
          grade: 'DNS',
          standard: 'DID NOT SIT',
          points: 9,
        };
      }
      // If legacy scoreRecord has final_score without assessment columns populated
      if (recomputed.computed_final === null && scoreRecord && !wholeDidNotSit) {
        const g = dbStore.convertScoreToGrade(scoreRecord.final_score);
        return {
          ...recomputed,
          computed_final: scoreRecord.final_score,
          grade: g.grade,
          standard: g.standard,
          points: g.points,
        };
      }
      // Ensure criteria check stays aligned
      void criteria;
      return recomputed;
    });

    setRosterEntries(entries);
  }, [selectedClassId, selectedSubject, selectedTerm, allStudents, assessmentCols]);

  // Quick-Add Preset Test Column (e.g. TEST 1, TEST 2, MIDTERM)
  const handleQuickAddTestColumn = (
    label: string,
    maxMarks: number,
    category: 'ca' | 'end_of_term',
    targetScope: 'single' | 'multi'
  ) => {
    const scopeTerm = targetScope === 'single' ? selectedTerm : multiTerm;
    const existing = dbStore
      .getAssessmentColumns(scopeTerm)
      .find((c) => c.label.trim().toUpperCase() === label.trim().toUpperCase());

    const col =
      existing ||
      dbStore.addAssessmentColumn(
        { label: label.trim().toUpperCase(), max_marks: maxMarks, category, weight_pct: maxMarks },
        scopeTerm
      );

    setAssessmentColsRevision((v) => v + 1);
    if (targetScope === 'single') {
      setSelectedAssessmentId(col.id);
    } else {
      setMultiAssessmentId(col.id);
      if (multiRawText) {
        parseMultiSubjectText(multiRawText, multiClassId, col.max_marks);
      }
    }
    setStatusMessage({
      type: 'success',
      text: existing
        ? `Switched to ${col.label} (Max ${col.max_marks}) for ${scopeTerm}.`
        : `Added test column "${col.label}" (Max ${col.max_marks}) to ${scopeTerm} and selected it for bulk upload.`,
    });
  };

  const handleCreateCustomTest = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = customTestLabel.trim().toUpperCase();
    const maxVal = Math.max(1, Number(customTestMaxMarks) || 20);
    if (!cleanLabel) return;
    handleQuickAddTestColumn(cleanLabel, maxVal, customTestCategory, 'single');
    setCustomTestLabel('');
    setShowCustomTestForm(false);
  };

  // Handle Score Input Change for a specific test column
  const handleColScoreChange = (studentId: number, colId: string, value: string) => {
    const col = assessmentCols.find((c) => c.id === colId);
    const maxMarks = col ? col.max_marks : 100;

    setRosterEntries((prev) =>
      prev.map((item) => {
        if (item.student_id !== studentId) return item;
        const trimmed = value.trim();
        let nextVal = value;
        const nextDns = { ...item.assessment_dns };

        if (trimmed === '') {
          nextVal = '';
        } else {
          const num = parseFloat(trimmed);
          if (!isNaN(num)) {
            const clamped = Math.max(0, Math.min(maxMarks, Math.round(num * 10) / 10));
            nextVal = String(clamped);
            delete nextDns[colId];
          }
        }

        return recomputeRosterEntry(
          {
            ...item,
            assessment_scores: { ...item.assessment_scores, [colId]: nextVal },
            assessment_dns: nextDns,
          },
          assessmentCols
        );
      })
    );
  };

  // Toggle Per-Test DNS (Did Not Sit) without affecting other tests
  const handleToggleColDns = (studentId: number, colId: string) => {
    setRosterEntries((prev) =>
      prev.map((item) => {
        if (item.student_id !== studentId) return item;
        const nextColDns = !item.assessment_dns[colId];
        const nextDns = { ...item.assessment_dns, [colId]: nextColDns };
        const nextScores = { ...item.assessment_scores };
        if (nextColDns) {
          nextScores[colId] = '';
        }
        return recomputeRosterEntry(
          {
            ...item,
            assessment_scores: nextScores,
            assessment_dns: nextDns,
          },
          assessmentCols
        );
      })
    );
  };

  // Handle Remark change
  const handleRemarkChange = (studentId: number, remark: string) => {
    setRosterEntries((prev) =>
      prev.map((item) => (item.student_id === studentId ? { ...item, remarks: remark } : item))
    );
  };

  // -------------------------------------------------------------
  // FAST PASTE / IMPORT FOR SINGLE SUBJECT MARKS (ANY TEST OR ALL TESTS)
  // -------------------------------------------------------------
  const handleApplyPastedMarks = () => {
    if (!bulkMarksPasteText.trim()) return;

    const lines = bulkMarksPasteText
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const targetClassObj = classes.find((c) => c.class_id === selectedClassId);
    const delimiter = detectDelimiter(lines);
    const firstParts = parseDelimitedLine(lines[0], delimiter);
    const normHeaders = firstParts.map(normalizeHeaderToken);

    const isMetadataHeader = (normH: string) =>
      normH === '' ||
      normH === 'NO' ||
      normH.includes('ADMISSION') ||
      normH === 'ADM NO' ||
      normH === 'ADM' ||
      normH === 'STUDENT FULL NAME' ||
      normH === 'PUPIL FULL NAME' ||
      normH === 'STUDENT NAME' ||
      normH === 'PUPIL NAME' ||
      normH === 'FULL NAME' ||
      normH === 'NAME' ||
      normH === 'CLASS' ||
      normH === 'SECTION' ||
      normH === 'SUBJECT' ||
      normH === 'TERM' ||
      normH === 'STATUS' ||
      normH === 'FINAL MARKS' ||
      normH === 'FINAL SCORE' ||
      normH === 'GRADE' ||
      normH === 'STANDARD' ||
      normH === 'POINTS';

    const hasCanonicalOrMarksHeader = normHeaders.some(
      (normH) =>
        normH.includes('ADMISSION') ||
        normH === 'ADM NO' ||
        normH.includes('STUDENT') ||
        normH.includes('PUPIL') ||
        normH === 'CLASS' ||
        normH === 'STATUS' ||
        normH.includes('REMARK') ||
        normH.includes('COMMENT') ||
        normH.includes('MARK') ||
        normH.includes('SCORE') ||
        assessmentCols.some((c) => {
          const normC = normalizeHeaderToken(c.label);
          return normH === normC || normH.includes(normC) || normC.includes(normH);
        })
    );

    const resolveCommonColumns = () => {
      let admIdx = -1;
      let nameIdx = -1;
      let classIdx = -1;
      let statusIdx = -1;
      let remarksIdx = -1;

      if (hasCanonicalOrMarksHeader) {
        normHeaders.forEach((normH, idx) => {
          if (admIdx === -1 && (normH.includes('ADMISSION') || normH === 'ADM NO' || normH === 'ADM')) {
            admIdx = idx;
          } else if (
            nameIdx === -1 &&
            (normH === 'STUDENT FULL NAME' ||
              normH === 'PUPIL FULL NAME' ||
              normH === 'STUDENT NAME' ||
              normH === 'PUPIL NAME' ||
              normH === 'FULL NAME' ||
              normH === 'NAME')
          ) {
            nameIdx = idx;
          } else if (classIdx === -1 && (normH === 'CLASS' || normH === 'GRADE')) {
            classIdx = idx;
          } else if (statusIdx === -1 && normH === 'STATUS') {
            statusIdx = idx;
          } else if (
            remarksIdx === -1 &&
            (normH.includes('REMARK') || normH.includes('COMMENT') || normH.includes('FEEDBACK'))
          ) {
            remarksIdx = idx;
          }
        });
      }

      if (admIdx === -1) {
        admIdx = firstParts[0] === '#' || normHeaders[0] === 'NO' ? 1 : 0;
      }

      return { admIdx, nameIdx, classIdx, statusIdx, remarksIdx };
    };

    // MODE A: ALL TESTS MATRIX MODE (Multiple tests in one sheet)
    if (isAllTestsMatrix) {
      if (assessmentCols.length === 0) {
        setStatusMessage({
          type: 'error',
          text: 'No test columns configured for this term yet. Add a test (e.g. TEST 1) first.',
        });
        return;
      }

      const { admIdx, nameIdx, classIdx, statusIdx, remarksIdx } = resolveCommonColumns();
      const colMapping: Array<{ idx: number; kind: 'col' | 'remarks'; col?: AssessmentColumn }> = [];

      if (hasCanonicalOrMarksHeader) {
        firstParts.forEach((headerCell, cIdx) => {
          if (cIdx === admIdx || cIdx === nameIdx || cIdx === classIdx || cIdx === statusIdx) return;
          const normH = normalizeHeaderToken(headerCell);
          if (!normH && cIdx !== remarksIdx) return;
          if (cIdx === remarksIdx || normH.includes('REMARK') || normH.includes('COMMENT') || normH.includes('FEEDBACK')) {
            colMapping.push({ idx: cIdx, kind: 'remarks' });
            return;
          }
          if (isMetadataHeader(normH)) return;
          const matchedCol =
            assessmentCols.find((c) => normalizeHeaderToken(c.label) === normH) ||
            assessmentCols.find((c) => {
              const normC = normalizeHeaderToken(c.label);
              return normH.includes(normC) || normC.includes(normH);
            });
          if (matchedCol) {
            colMapping.push({ idx: cIdx, kind: 'col', col: matchedCol });
          }
        });
      }

      // Fallback positional mapping if pasted without headers
      if (colMapping.length === 0) {
        const startIdx = admIdx + 1;
        assessmentCols.forEach((col, i) => {
          colMapping.push({ idx: startIdx + i, kind: 'col', col });
        });
      }

      const dataLines = hasCanonicalOrMarksHeader ? lines.slice(1) : lines;
      let matchedRowsCount = 0;
      let cellsApplied = 0;
      let blockedCrossClass = 0;
      const updatedRoster = [...rosterEntries];

      dataLines.forEach((line) => {
        const lineDelim = line.includes('\t') ? '\t' : line.includes(';') && !line.includes(',') ? ';' : delimiter;
        const parts = parseDelimitedLine(line, lineDelim);
        if (parts.length === 0) return;

        // Strict class isolation check when a Class column is present
        if (classIdx !== -1 && parts[classIdx]?.trim() && !doesRowClassMatchTarget(parts[classIdx], targetClassObj)) {
          blockedCrossClass++;
          return;
        }

        const admIdent = (parts[admIdx] || '').trim().toLowerCase();
        const nameIdent = nameIdx !== -1 ? (parts[nameIdx] || '').trim().toLowerCase() : '';
        if (!admIdent && !nameIdent) return;

        const matchIndex = updatedRoster.findIndex(
          (entry) =>
            (admIdent &&
              (entry.admission_no.toLowerCase() === admIdent ||
                entry.student_id.toString() === admIdent)) ||
            (!admIdent && nameIdent && entry.full_name.toLowerCase().includes(nameIdent)) ||
            (admIdent && entry.full_name.toLowerCase() === admIdent)
        );
        if (matchIndex === -1) return;

        const nextScores = { ...updatedRoster[matchIndex].assessment_scores };
        const nextDns = { ...updatedRoster[matchIndex].assessment_dns };
        let nextRemark = updatedRoster[matchIndex].remarks;
        let rowTouched = false;
        const rowWholeDns = statusIdx !== -1 && isDnsToken(parts[statusIdx] || '');

        colMapping.forEach((m) => {
          const cellRaw = parts[m.idx];
          if (m.kind === 'remarks') {
            if (cellRaw !== undefined && cellRaw !== '') {
              nextRemark = cellRaw;
              rowTouched = true;
            }
            return;
          }

          if (m.col) {
            if (cellRaw === undefined || cellRaw === '') {
              if (rowWholeDns) {
                nextDns[m.col.id] = true;
                nextScores[m.col.id] = '';
                rowTouched = true;
                cellsApplied++;
              }
              return;
            }
            if (isDnsToken(cellRaw)) {
              nextDns[m.col.id] = true;
              nextScores[m.col.id] = '';
              rowTouched = true;
              cellsApplied++;
            } else {
              const num = parseFloat(cellRaw);
              if (!isNaN(num)) {
                const clamped = Math.max(0, Math.min(m.col.max_marks, Math.round(num * 10) / 10));
                nextScores[m.col.id] = String(clamped);
                delete nextDns[m.col.id];
                rowTouched = true;
                cellsApplied++;
              }
            }
          }
        });

        if (rowTouched) {
          updatedRoster[matchIndex] = recomputeRosterEntry(
            {
              ...updatedRoster[matchIndex],
              assessment_scores: nextScores,
              assessment_dns: nextDns,
              remarks: nextRemark,
            },
            assessmentCols
          );
          matchedRowsCount++;
        }
      });

      setRosterEntries(updatedRoster);
      if (matchedRowsCount > 0) {
        setStatusMessage({
          type: 'success',
          text: `Applied ${cellsApplied} test scores/DNS flags across ${matchedRowsCount} pupils in ${targetClassObj?.class_name || 'selected class'}!${
            blockedCrossClass > 0 ? ` (${blockedCrossClass} cross-class rows blocked)` : ''
          }`,
        });
      } else {
        setStatusMessage({
          type: 'error',
          text:
            blockedCrossClass > 0
              ? `Blocked ${blockedCrossClass} rows belonging to a different class. Switch Target Class Cohort or check your CSV Class column.`
              : 'Could not match pupils or test columns. Use the downloaded template/export CSV format.',
        });
      }
      return;
    }

    // MODE B: SINGLE-TEST COLUMN MODE (TEST 1, TEST 2, MIDTERM, END OF TERM, etc.)
    const targetCol = targetAssessmentCol!;
    const maxMarks = targetCol.max_marks;

    // Check if lines are single column values (numbers 0..maxMarks OR DNS)
    const isSingleColumnList = lines.every((line) => {
      if (line.includes(',') || line.includes('\t') || line.includes(';')) return false;
      if (isDnsToken(line)) return true;
      const parsed = parseFloat(line);
      return !isNaN(parsed) && parsed >= 0 && parsed <= maxMarks;
    });

    if (isSingleColumnList) {
      setRosterEntries((prev) =>
        prev.map((entry, idx) => {
          if (idx >= lines.length) return entry;
          const rawLine = lines[idx];
          const nextScores = { ...entry.assessment_scores };
          const nextDns = { ...entry.assessment_dns };

          if (isDnsToken(rawLine)) {
            nextDns[targetCol.id] = true;
            nextScores[targetCol.id] = '';
          } else {
            const scoreVal = Math.max(0, Math.min(maxMarks, Math.round(parseFloat(rawLine) * 10) / 10));
            nextScores[targetCol.id] = String(scoreVal);
            delete nextDns[targetCol.id];
          }

          return recomputeRosterEntry(
            {
              ...entry,
              assessment_scores: nextScores,
              assessment_dns: nextDns,
            },
            assessmentCols
          );
        })
      );
      setStatusMessage({
        type: 'success',
        text: `Mapped ${Math.min(lines.length, rosterEntries.length)} ${targetCol.label} (0–${maxMarks}) entries sequentially down the roster!`,
      });
      return;
    }

    const { admIdx, nameIdx, classIdx, statusIdx, remarksIdx } = resolveCommonColumns();
    let scoreColIdx = admIdx + 1;
    let effectiveRemarksIdx = remarksIdx;

    if (hasCanonicalOrMarksHeader) {
      const targetNorm = normalizeHeaderToken(targetCol.label);
      const exactColIdx = normHeaders.findIndex(
        (norm, idx) =>
          idx !== admIdx &&
          idx !== nameIdx &&
          idx !== classIdx &&
          idx !== statusIdx &&
          idx !== remarksIdx &&
          !isMetadataHeader(norm) &&
          (norm === targetNorm || norm.includes(targetNorm) || targetNorm.includes(norm))
      );
      const genericScoreIdx = normHeaders.findIndex(
        (norm, idx) =>
          idx !== admIdx &&
          idx !== nameIdx &&
          idx !== classIdx &&
          idx !== statusIdx &&
          idx !== remarksIdx &&
          !isMetadataHeader(norm) &&
          (norm.includes('MARK') || norm.includes('SCORE') || norm.includes('TEST') || norm.includes('MID') || norm.includes('END'))
      );

      if (exactColIdx !== -1) {
        scoreColIdx = exactColIdx;
      } else if (genericScoreIdx !== -1) {
        scoreColIdx = genericScoreIdx;
      } else if (nameIdx !== -1 && scoreColIdx === nameIdx) {
        scoreColIdx = nameIdx + 1;
      }
      if (effectiveRemarksIdx === -1) {
        effectiveRemarksIdx = scoreColIdx + 1;
      }
    } else if (firstParts.length >= 3 && !/^-?\d+(\.\d+)?$/.test(firstParts[1]) && !isDnsToken(firstParts[1])) {
      scoreColIdx = 2;
      effectiveRemarksIdx = 3;
    } else {
      effectiveRemarksIdx = scoreColIdx + 1;
    }

    let matchedCount = 0;
    let blockedCrossClass = 0;
    const errors: string[] = [];
    const updatedRoster = [...rosterEntries];
    const dataLines = hasCanonicalOrMarksHeader ? lines.slice(1) : lines;

    dataLines.forEach((line, idx) => {
      const lineDelim = line.includes('\t') ? '\t' : line.includes(';') && !line.includes(',') ? ';' : delimiter;
      const parts = parseDelimitedLine(line, lineDelim);
      if (parts.length === 0) return;

      if (classIdx !== -1 && parts[classIdx]?.trim() && !doesRowClassMatchTarget(parts[classIdx], targetClassObj)) {
        blockedCrossClass++;
        errors.push(`Row ${idx + 1}: Class mismatch ("${parts[classIdx]}")`);
        return;
      }

      const admIdent = (parts[admIdx] || '').trim().toLowerCase();
      const nameIdent = nameIdx !== -1 ? (parts[nameIdx] || '').trim().toLowerCase() : '';
      if (!admIdent && !nameIdent) return;

      const rawScoreCell = parts[scoreColIdx];
      const rowWholeDns = statusIdx !== -1 && isDnsToken(parts[statusIdx] || '');
      const effectiveScoreRaw =
        rawScoreCell !== undefined && rawScoreCell !== ''
          ? rawScoreCell
          : rowWholeDns
          ? 'DNS'
          : parts[1] !== undefined
          ? parts[1]
          : '';

      if (effectiveScoreRaw === '') return;

      const remarks = effectiveRemarksIdx !== -1 ? parts[effectiveRemarksIdx] || '' : '';
      const isCellDns = isDnsToken(effectiveScoreRaw);
      const scoreNum = isCellDns ? 0 : parseFloat(effectiveScoreRaw);

      if (!isCellDns && isNaN(scoreNum)) {
        errors.push(`Row ${idx + 1}: Could not read ${targetCol.label} mark "${effectiveScoreRaw}"`);
        return;
      }

      const matchIndex = updatedRoster.findIndex(
        (entry) =>
          (admIdent &&
            (entry.admission_no.toLowerCase() === admIdent ||
              entry.student_id.toString() === admIdent)) ||
          (!admIdent && nameIdent && entry.full_name.toLowerCase().includes(nameIdent)) ||
          (admIdent && entry.full_name.toLowerCase() === admIdent)
      );

      if (matchIndex !== -1) {
        const nextScores = { ...updatedRoster[matchIndex].assessment_scores };
        const nextDns = { ...updatedRoster[matchIndex].assessment_dns };

        if (isCellDns) {
          nextDns[targetCol.id] = true;
          nextScores[targetCol.id] = '';
        } else {
          const clamped = Math.max(0, Math.min(maxMarks, Math.round(scoreNum * 10) / 10));
          nextScores[targetCol.id] = String(clamped);
          delete nextDns[targetCol.id];
        }

        updatedRoster[matchIndex] = recomputeRosterEntry(
          {
            ...updatedRoster[matchIndex],
            assessment_scores: nextScores,
            assessment_dns: nextDns,
            remarks: remarks || updatedRoster[matchIndex].remarks,
          },
          assessmentCols
        );
        matchedCount++;
      } else {
        errors.push(`Row ${idx + 1}: Pupil "${parts[admIdx] || parts[0]}" not found in this class.`);
      }
    });

    setRosterEntries(updatedRoster);

    if (matchedCount > 0) {
      setStatusMessage({
        type: 'success',
        text: `Matched and applied ${matchedCount} ${targetCol.label} entries (Max ${maxMarks})!${
          blockedCrossClass > 0 ? ` (${blockedCrossClass} cross-class rows blocked)` : errors.length > 0 ? ` (${errors.length} skipped)` : ''
        }`,
      });
    } else {
      setStatusMessage({
        type: 'error',
        text:
          blockedCrossClass > 0
            ? `Blocked ${blockedCrossClass} rows from another class to preserve strict class isolation.`
            : 'No matching pupils found in this class cohort. Check Admission Numbers or class selection.',
      });
    }
  };

  // Auto-Fill Intelligent Comments
  const handleAutofillIntelligentComments = () => {
    setRosterEntries((prev) =>
      prev.map((entry) => {
        if (entry.computed_final === null) return entry;
        const autoComm = dbStore.generateIntelligentComment(
          entry.computed_final,
          false,
          selectedSubject
        );
        return {
          ...entry,
          remarks: autoComm,
        };
      })
    );
    setStatusMessage({
      type: 'success',
      text: 'Intelligent pedagogy comments automatically applied based on entered marks.',
    });
  };

  // Upload CSV File for Marks
  const handleMarksFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (content) {
        setBulkMarksPasteText(content);
        setShowPasteBox(true);
      }
    };
    reader.readAsText(file);
  };

  // Download Canonical CSV Matching Export Format 1:1 for Current Class, Subject & Target Test(s)
  const handleDownloadMarksTemplate = () => {
    const targetClass = classes.find((c) => c.class_id === selectedClassId);
    const classLabel = formatClassLabelForCsv(targetClass) || `Class_${selectedClassId}`;

    if (isAllTestsMatrix) {
      exportSingleSubjectResultsCsv({
        classLabel,
        subjectName: selectedSubject,
        term: selectedTerm,
        assessmentCols,
        rows: rosterEntries.map((entry) => {
          const numericMap: Record<string, number | null> = {};
          assessmentCols.forEach((col) => {
            if (entry.assessment_dns[col.id]) {
              numericMap[col.id] = null;
            } else {
              const raw = entry.assessment_scores[col.id];
              const num = raw !== undefined && raw.trim() !== '' ? parseFloat(raw) : NaN;
              numericMap[col.id] = Number.isFinite(num) ? num : null;
            }
          });
          return {
            student_id: entry.student_id,
            student_name: entry.full_name,
            admission_no: entry.admission_no,
            did_not_sit: Object.values(entry.assessment_dns).length > 0 && assessmentCols.every((c) => entry.assessment_dns[c.id]),
            assessment_dns: entry.assessment_dns,
            assessment_scores: numericMap,
            final_score: entry.computed_final,
            grade: entry.grade === '-' ? '' : entry.grade,
            standard: entry.standard === '-' ? 'PENDING' : entry.standard,
            teacher_comment: entry.remarks || '',
          };
        }),
      });
      return;
    }

    const col = targetAssessmentCol!;
    const headers = [
      '#',
      'Admission No',
      'Student Full Name',
      'Class',
      'Subject',
      'Term',
      'Status',
      `${col.label} (${col.max_marks})`,
      'Final Marks (100)',
      'Grade',
      'Standard',
      'Teacher Comment',
    ];
    const rows = rosterEntries.map((entry, idx) => {
      const colDns = Boolean(entry.assessment_dns[col.id]);
      const rawVal = colDns ? 'DNS' : entry.assessment_scores[col.id] || '';
      return [
        idx + 1,
        entry.admission_no,
        entry.full_name,
        classLabel,
        selectedSubject,
        selectedTerm,
        colDns ? 'DNS' : 'Sat',
        rawVal,
        entry.computed_final !== null ? entry.computed_final : '',
        entry.grade === '-' ? '' : entry.grade,
        entry.standard === '-' ? 'PENDING' : entry.standard,
        entry.remarks || '',
      ];
    });
    const filename = `Results_${safeFileSlug(selectedSubject)}_${safeFileSlug(col.label)}_${safeFileSlug(classLabel)}_${safeFileSlug(selectedTerm)}.csv`;
    triggerCsvDownload(filename, [headers, ...rows]);
  };

  // Commit and Save All Roster Marks to Database
  const handleSaveAllRosterMarks = () => {
    const records: Array<{
      student_identifier: string;
      score: number | null;
      did_not_sit?: boolean;
      remarks?: string;
      assessment_scores?: Record<string, number | null>;
      assessment_dns?: Record<string, boolean>;
    }> = [];

    if (!isAllTestsMatrix && targetAssessmentCol) {
      const colId = targetAssessmentCol.id;
      rosterEntries.forEach((entry) => {
        const raw = entry.assessment_scores[colId] ?? '';
        const isDns = Boolean(entry.assessment_dns[colId]);
        if (raw.trim() === '' && !isDns) return;
        const parsed = parseFloat(raw);
        if (!isDns && isNaN(parsed)) return;

        records.push({
          student_identifier: entry.admission_no,
          score: isDns ? null : parsed,
          did_not_sit: isDns,
          remarks: entry.remarks || undefined,
          assessment_scores: { [colId]: isDns ? null : parsed },
          assessment_dns: { [colId]: isDns },
        });
      });
    } else {
      rosterEntries.forEach((entry) => {
        const scoresMap: Record<string, number | null> = {};
        const dnsMap: Record<string, boolean> = {};
        let hasAny = false;

        assessmentCols.forEach((col) => {
          const isDns = Boolean(entry.assessment_dns[col.id]);
          const raw = entry.assessment_scores[col.id] ?? '';
          if (isDns) {
            dnsMap[col.id] = true;
            scoresMap[col.id] = null;
            hasAny = true;
          } else if (raw.trim() !== '' && !isNaN(parseFloat(raw))) {
            dnsMap[col.id] = false;
            scoresMap[col.id] = parseFloat(raw);
            hasAny = true;
          }
        });

        if (hasAny) {
          records.push({
            student_identifier: entry.admission_no,
            score: entry.computed_final,
            did_not_sit: false,
            remarks: entry.remarks || undefined,
            assessment_scores: scoresMap,
            assessment_dns: dnsMap,
          });
        }
      });
    }

    if (records.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Please input, paste, or mark DNS for at least one pupil before saving.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = dbStore.bulkImportSubjectMarks({
        class_id: selectedClassId,
        subject_name: selectedSubject,
        term: selectedTerm,
        exam_id: linkedExamId !== 'none' ? linkedExamId : null,
        assessment_col_id: !isAllTestsMatrix && targetAssessmentCol ? targetAssessmentCol.id : null,
        records,
      });

      if (res.success) {
        const scopeLabel =
          !isAllTestsMatrix && targetAssessmentCol ? targetAssessmentCol.label : 'All Tests';
        const msg = `Successfully saved ${res.importedCount} ${scopeLabel} records for ${selectedSubject} (${selectedTerm})! All report cards, criteria totals, and student portals updated.`;
        setStatusMessage({ type: 'success', text: msg });
        if (onSuccess) onSuccess(msg);
        setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setStatusMessage({
          type: 'error',
          text: `Save issue: ${res.errors.join(', ')}`,
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Error saving marks: ${err.message || 'Unknown error'}`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Live Statistics for Marks Roster (adapts to selected test or all tests)
  const marksStats = useMemo(() => {
    const totalStudents = rosterEntries.length;

    if (!isAllTestsMatrix && targetAssessmentCol) {
      const colId = targetAssessmentCol.id;
      const maxM = Math.max(1, targetAssessmentCol.max_marks);
      const scoredRaw = rosterEntries
        .filter((r) => !r.assessment_dns[colId] && r.assessment_scores[colId]?.trim() !== '' && !isNaN(parseFloat(r.assessment_scores[colId])))
        .map((r) => parseFloat(r.assessment_scores[colId]));
      const dnsCount = rosterEntries.filter((r) => Boolean(r.assessment_dns[colId])).length;
      const enteredCount = scoredRaw.length;

      if (enteredCount === 0) {
        return {
          totalStudents,
          enteredCount: 0,
          dnsCount,
          saveableCount: dnsCount,
          average: 0,
          averagePct: 0,
          highest: 0,
          lowest: 0,
          passRate: 0,
          passedCount: 0,
          maxMarks: maxM,
        };
      }

      const sum = scoredRaw.reduce((a, b) => a + b, 0);
      const average = Math.round((sum / enteredCount) * 10) / 10;
      const averagePct = Math.round((average / maxM) * 1000) / 10;
      const highest = Math.max(...scoredRaw);
      const lowest = Math.min(...scoredRaw);
      const passThreshold = maxM * 0.4;
      const passedCount = scoredRaw.filter((s) => s >= passThreshold).length;
      const passRate = Math.round((passedCount / enteredCount) * 100);

      return {
        totalStudents,
        enteredCount,
        dnsCount,
        saveableCount: enteredCount + dnsCount,
        average,
        averagePct,
        highest,
        lowest,
        passRate,
        passedCount,
        maxMarks: maxM,
      };
    }

    // Matrix mode stats (based on computed final %)
    const scoredFinals = rosterEntries
      .filter((r) => r.computed_final !== null)
      .map((r) => r.computed_final as number);
    const dnsCount = rosterEntries.filter((r) => Object.values(r.assessment_dns).some(Boolean)).length;
    const enteredCount = scoredFinals.length;
    const saveableCount = rosterEntries.filter(
      (r) =>
        assessmentCols.some((c) => r.assessment_dns[c.id] || (r.assessment_scores[c.id] || '').trim() !== '')
    ).length;

    if (enteredCount === 0) {
      return {
        totalStudents,
        enteredCount: 0,
        dnsCount,
        saveableCount,
        average: 0,
        averagePct: 0,
        highest: 0,
        lowest: 0,
        passRate: 0,
        passedCount: 0,
        maxMarks: 100,
      };
    }

    const sum = scoredFinals.reduce((a, b) => a + b, 0);
    const average = Math.round((sum / enteredCount) * 10) / 10;
    const highest = Math.max(...scoredFinals);
    const lowest = Math.min(...scoredFinals);
    const passedCount = scoredFinals.filter((s) => s >= 40).length;
    const passRate = Math.round((passedCount / enteredCount) * 100);

    return {
      totalStudents,
      enteredCount,
      dnsCount,
      saveableCount,
      average,
      averagePct: average,
      highest,
      lowest,
      passRate,
      passedCount,
      maxMarks: 100,
    };
  }, [rosterEntries, isAllTestsMatrix, targetAssessmentCol, assessmentCols]);

  // Filtered Roster for View
  const filteredRoster = useMemo(() => {
    if (!marksFilterSearch.trim()) return rosterEntries;
    const q = marksFilterSearch.toLowerCase();
    return rosterEntries.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        r.admission_no.toLowerCase().includes(q) ||
        r.grade.toLowerCase().includes(q)
    );
  }, [rosterEntries, marksFilterSearch]);

  // ----------------------------------------------------
  // TAB 2: MULTI-SUBJECT FULL CLASS MATRIX PARSING
  // ----------------------------------------------------
  const parseMultiSubjectText = (text: string, classId: number, maxMarksOverride?: number) => {
    const activeMax = Math.max(1, maxMarksOverride ?? multiMaxMarks);
    const lines = text
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setMultiParsedRows([]);
      setMultiDetectedSubjects([]);
      return;
    }

    const classStudents = allStudents.filter((s) => s.class_id === classId);
    const targetClassObj = classes.find((c) => c.class_id === classId);
    const headerDelimiter = detectDelimiter(lines);
    const headerCols = parseDelimitedLine(lines[0], headerDelimiter);
    const normHeaders = headerCols.map(normalizeHeaderToken);

    let admIdx = normHeaders.findIndex(
      (h) => h.includes('ADMISSION') || h === 'ADM NO' || h === 'ADM'
    );
    if (admIdx === -1) {
      admIdx = headerCols[0] === '#' || normHeaders[0] === 'NO' ? 1 : 0;
    }
    const nameIdx = normHeaders.findIndex(
      (h) =>
        h === 'STUDENT FULL NAME' ||
        h === 'PUPIL FULL NAME' ||
        h === 'STUDENT NAME' ||
        h === 'PUPIL NAME' ||
        h === 'FULL NAME' ||
        h === 'NAME'
    );
    const classIdx = normHeaders.findIndex((h) => h === 'CLASS' || h === 'GRADE');

    const ignoredMultiHeaders = new Set([
      '',
      'NO',
      'ADMISSION NO',
      'ADM NO',
      'ADM',
      'STUDENT FULL NAME',
      'PUPIL FULL NAME',
      'STUDENT NAME',
      'PUPIL NAME',
      'FULL NAME',
      'NAME',
      'CLASS',
      'SECTION',
      'TERM',
      'STATUS',
      'TOTAL MARKS',
      'AVERAGE',
      'OVERALL GRADE',
      'BEST 6 POINTS',
      'DIVISION',
    ]);

    const subjectCols: Array<{ idx: number; name: string }> = [];
    headerCols.forEach((rawCol, idx) => {
      if (idx === admIdx || idx === nameIdx || idx === classIdx) return;
      const cleanName = rawCol.trim();
      const norm = normHeaders[idx];
      if (!cleanName || ignoredMultiHeaders.has(norm)) return;
      subjectCols.push({ idx, name: cleanName });
    });

    const detectedSubjects = subjectCols.map((c) => c.name);
    setMultiDetectedSubjects(detectedSubjects);

    const rows: MultiSubjectRow[] = lines.slice(1).map((line) => {
      const lineDelim = line.includes('\t')
        ? '\t'
        : line.includes(';') && !line.includes(',')
        ? ';'
        : headerDelimiter;
      const parts = parseDelimitedLine(line, lineDelim);
      const identifier = (parts[admIdx] || '').trim();
      const nameFallback = nameIdx !== -1 ? (parts[nameIdx] || '').trim() : '';

      const classMismatch =
        classIdx !== -1 &&
        parts[classIdx]?.trim() &&
        !doesRowClassMatchTarget(parts[classIdx], targetClassObj);

      const matchedStudent = !classMismatch
        ? classStudents.find(
            (s) =>
              (identifier &&
                (s.admission_no.toLowerCase() === identifier.toLowerCase() ||
                  s.student_id.toString() === identifier ||
                  `${s.first_name} ${s.last_name}`.toLowerCase() === identifier.toLowerCase())) ||
              (!identifier &&
                nameFallback &&
                `${s.first_name} ${s.last_name}`.toLowerCase().includes(nameFallback.toLowerCase()))
          )
        : undefined;

      const scores: Record<string, string> = {};
      const dnsMap: Record<string, boolean> = {};
      const pctScores: number[] = [];

      subjectCols.forEach(({ idx: colIdx, name: sub }) => {
        const valRaw = parts[colIdx] || '';
        if (isDnsToken(valRaw)) {
          dnsMap[sub] = true;
          scores[sub] = 'DNS';
        } else {
          const num = parseFloat(valRaw);
          if (!isNaN(num)) {
            const clamped = Math.max(0, Math.min(activeMax, Math.round(num * 10) / 10));
            scores[sub] = String(clamped);
            pctScores.push((clamped / activeMax) * 100);
          } else {
            scores[sub] = '';
          }
        }
      });

      const avgPct =
        pctScores.length > 0
          ? Math.round((pctScores.reduce((a, b) => a + b, 0) / pctScores.length) * 10) / 10
          : 0;
      const g = dbStore.convertScoreToGrade(avgPct);

      return {
        student_id: matchedStudent ? matchedStudent.student_id : 0,
        admission_no: matchedStudent ? matchedStudent.admission_no : identifier,
        full_name: matchedStudent
          ? `${matchedStudent.first_name} ${matchedStudent.last_name}`
          : classMismatch
          ? `Blocked (${parts[classIdx]})`
          : nameFallback || `Unmatched (${identifier})`,
        scores,
        did_not_sit_map: dnsMap,
        average: avgPct,
        overallGrade: pctScores.length > 0 ? g.grade : '-',
        matched: Boolean(matchedStudent),
        mismatchReason: classMismatch
          ? `Wrong class "${parts[classIdx]}" — blocked to keep classes isolated`
          : !matchedStudent
          ? 'Not in target class'
          : undefined,
      };
    });

    setMultiParsedRows(rows);
  };

  // Canonical 1:1 export/template format matching exportClassMasterSpreadsheetCsv
  const handleDownloadMultiSubjectTemplate = () => {
    const targetClass = classes.find((c) => c.class_id === multiClassId);
    const classLabel = formatClassLabelForCsv(targetClass) || `Class_${multiClassId}`;
    const classStudents = allStudents.filter((s) => s.class_id === multiClassId);
    const classSubjects = dbStore.getClassSubjects(multiClassId);
    const subNames =
      classSubjects.length > 0
        ? classSubjects.map((s) => s.name)
        : ['MATHEMATICS', 'SCIENCE', 'ENGLISH', 'SOCIAL STUDIES'];

    const header = [
      '#',
      'Admission No',
      'Student Full Name',
      'Class',
      'Term',
      ...subNames,
      'Total Marks',
      'Average %',
      'Overall Grade',
      'Best 6 Points',
      'Division',
    ];

    const dataRows = classStudents.map((st, idx) => {
      const numericVals: number[] = [];
      const pointsList: number[] = [];
      const subCells = subNames.map((subName) => {
        const existing = dbStore
          .getSubjectScores(multiTerm, multiClassId, subName)
          .find((rec) => rec.student_id === st.student_id);
        if (!existing) return '';
        if (multiTargetCol) {
          if (existing.did_not_sit || existing.assessment_dns?.[multiTargetCol.id]) return 'DNS';
          const val = existing.assessment_scores?.[multiTargetCol.id];
          if (val !== undefined && val !== null) {
            numericVals.push(Number(val));
            return val;
          }
          return '';
        }
        if (existing.did_not_sit) return 'DNS';
        if (existing.final_score !== null && existing.final_score !== undefined) {
          numericVals.push(existing.final_score);
          pointsList.push(dbStore.convertScoreToGrade(existing.final_score).points);
          return existing.final_score;
        }
        return '';
      });

      const total =
        numericVals.length > 0
          ? Math.round(numericVals.reduce((a, b) => a + b, 0) * 10) / 10
          : '';
      const avg =
        numericVals.length > 0
          ? Math.round(
              (numericVals.reduce((a, b) => a + b, 0) / numericVals.length / multiMaxMarks) * 1000
            ) / 10
          : '';
      const overallGrade = typeof avg === 'number' ? dbStore.convertScoreToGrade(avg).grade : '';
      const best6 =
        pointsList.length > 0
          ? [...pointsList]
              .sort((a, b) => a - b)
              .slice(0, 6)
              .reduce((a, b) => a + b, 0)
          : '';
      const division =
        pointsList.length === 0
          ? 'Pending'
          : typeof best6 === 'number' && best6 <= 16
          ? 'Distinction'
          : typeof best6 === 'number' && best6 <= 28
          ? 'Merit'
          : 'Pass';

      return [
        idx + 1,
        st.admission_no,
        `${st.first_name} ${st.last_name}`.trim(),
        classLabel,
        multiTerm,
        ...subCells,
        total,
        avg,
        overallGrade,
        best6,
        division,
      ];
    });

    const targetLabel = multiTargetCol ? multiTargetCol.label : 'Class_Master';
    const filename = `Results_${safeFileSlug(targetLabel)}_${safeFileSlug(classLabel)}_${safeFileSlug(multiTerm)}.csv`;
    triggerCsvDownload(filename, [header, ...dataRows]);
  };

  const handleSaveMultiSubjectMarks = () => {
    const validRows = multiParsedRows.filter((r) => r.matched);
    if (validRows.length === 0 || multiDetectedSubjects.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Please paste or load valid multi-subject data before saving.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const payloadRows = validRows.map((r) => {
        const numScoresMap: Record<string, number | null> = {};
        Object.entries(r.scores).forEach(([subj, val]) => {
          const num = parseFloat(val);
          numScoresMap[subj] = isNaN(num) ? null : num;
        });

        return {
          student_identifier: r.admission_no,
          scores: numScoresMap,
          did_not_sit_map: r.did_not_sit_map,
        };
      });

      const res = dbStore.bulkImportMultiSubjectMarks({
        class_id: multiClassId,
        term: multiTerm,
        subjects: multiDetectedSubjects,
        assessment_col_id: multiAssessmentId === '__overall__' ? null : multiAssessmentId,
        rows: payloadRows,
      });

      if (res.success) {
        const testLabel = multiTargetCol ? `${multiTargetCol.label} ` : '';
        const msg = `Successfully committed ${res.totalScoresSaved} ${testLabel}scores across ${res.studentsUpdated} pupils! Criteria totals & report cards updated.`;
        setStatusMessage({ type: 'success', text: msg });
        if (onSuccess) onSuccess(msg);
        setTimeout(() => onClose(), 1600);
      } else {
        setStatusMessage({
          type: 'error',
          text: `Save issue: ${res.errors.join(', ')}`,
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Error saving multi-subject marks: ${err.message || 'Unknown error'}`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ----------------------------------------------------
  // TAB 3: PARSE & EXECUTE PUPILS BULK IMPORT (CANONICAL FORMAT)
  // ----------------------------------------------------
  const parsePupilsContent = (text: string, classId: number) => {
    const rows = parsePupilsCsvImport({
      rawText: text,
      targetClassId: classId,
      classes,
      strictClassIsolation: true,
    });
    setParsedPupils(rows);
  };

  const handlePupilsTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setPupilsRawText(val);
    parsePupilsContent(val, pupilsTargetClassId);
  };

  const handlePupilsClassChange = (newClassId: number) => {
    setPupilsTargetClassId(newClassId);
    if (pupilsRawText) {
      parsePupilsContent(pupilsRawText, newClassId);
    }
  };

  const handleLoadSamplePupils = () => {
    const targetClassObj = classes.find((c) => c.class_id === pupilsTargetClassId);
    const sampleCsv = generateCanonicalPupilsCsvTemplate(targetClassObj);
    setPupilsRawText(sampleCsv);
    parsePupilsContent(sampleCsv, pupilsTargetClassId);
    setStatusMessage({
      type: 'success',
      text: `Loaded sample pupil records for ${formatClassLabelForCsv(targetClassObj) || 'selected class'} in canonical export format!`,
    });
  };

  const handleDownloadPupilsTemplate = () => {
    const targetClassObj = classes.find((c) => c.class_id === pupilsTargetClassId);
    const templateCsv = generateCanonicalPupilsCsvTemplate(targetClassObj);
    const lines = templateCsv.split(/\r?\n/).map((l) => parseDelimitedLine(l, ','));
    const classSlug = safeFileSlug(formatClassLabelForCsv(targetClassObj) || 'Class');
    triggerCsvDownload(`Pupils_Import_Template_${classSlug}.csv`, lines);
  };

  const handleExportCurrentClassPupils = () => {
    const targetClassObj = classes.find((c) => c.class_id === pupilsTargetClassId);
    const classStudents = allStudents.filter((s) => s.class_id === pupilsTargetClassId);
    const classLabel = formatClassLabelForCsv(targetClassObj) || `Class_${pupilsTargetClassId}`;
    const res = exportPupilsCsv({
      students: classStudents,
      classes,
      users: dbStore.getUsers(),
      classLabel,
    });
    setStatusMessage({
      type: 'success',
      text: `Exported ${res.rowCount} pupils from ${classLabel} to ${res.filename} (same format used for import).`,
    });
  };

  const handlePupilsFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (content) {
        setPupilsRawText(content);
        parsePupilsContent(content, pupilsTargetClassId);
      }
    };
    reader.readAsText(file);
  };

  const handleExecutePupilsImport = () => {
    const validRows = parsedPupils.filter((r) => r.isValid);
    if (validRows.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'No valid pupil rows to enroll. Check class/section match and pupil names.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = validRows.map((r) => ({
        first_name: r.first_name,
        last_name: r.last_name,
        admission_no: r.admission_no,
        gender: r.gender,
        dob: r.dob,
        class_id: pupilsTargetClassId,
        parent_name: r.parent_name,
        email: r.email,
        address: r.address,
      }));

      const res = dbStore.bulkImportStudents(payload);

      setAllStudents(dbStore.getStudents());
      const targetClassObj = classes.find((c) => c.class_id === pupilsTargetClassId);
      const classLabel = formatClassLabelForCsv(targetClassObj) || 'selected class';
      if (res.count === 0 && res.errors.length > 0) {
        setStatusMessage({
          type: 'error',
          text: `Import blocked: ${res.errors.slice(0, 3).join(' ')}`,
        });
        return;
      }
      const errNote = res.errors.length > 0 ? ` (${res.errors.length} skipped: ${res.errors[0]})` : '';
      const msg = `Successfully enrolled ${res.count} pupils into ${classLabel}!${errNote}`;
      setStatusMessage({ type: 'success', text: msg });
      if (onSuccess) onSuccess(msg);

      if (res.errors.length === 0) {
        setTimeout(() => {
          onClose();
        }, 1600);
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Enrollment error: ${err.message || 'Unknown error'}`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ----------------------------------------------------
  // TAB 4: BULK IMPORT EXAM MARKS BY EXAM SCHEDULE
  // ----------------------------------------------------
  const handleExecuteExamMarksImport = () => {
    if (!examMarksRawText.trim()) {
      setStatusMessage({
        type: 'error',
        text: 'Please paste exam marks data (e.g. Admission No, Marks)',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = dbStore.bulkImportExamMarks(selectedScheduleExamId, examMarksRawText);
      setExamImportResult(res);

      if (res.imported > 0) {
        const msg = `Successfully imported marks for ${res.imported} candidates into examination record!`;
        setStatusMessage({ type: 'success', text: msg });
        if (onSuccess) onSuccess(msg);
      } else {
        setStatusMessage({
          type: 'error',
          text: `No marks imported. Errors: ${res.errors.slice(0, 3).join(', ')}`,
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Exam import error: ${err.message || 'Unknown error'}`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-5xl my-4 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-md">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <span>Fast Bulk Upload Hub</span>
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 rounded">
                  ALL TESTS &amp; EXAMS
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Bulk upload Test 1, Test 2, Midterm, End of Term, multi-test sheets, multi-subject matrices, and pupils
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Global Tabs Navigation */}
        <div className="flex items-center justify-between px-6 py-2.5 border-b border-slate-200 bg-slate-100/70 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setActiveTab('marks')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'marks'
                  ? 'bg-white text-indigo-900 shadow-2xs font-bold border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
              }`}
            >
              <Award className="w-4 h-4 text-indigo-600" />
              <span>Single Subject Marks</span>
              <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] rounded font-mono font-bold">
                Tests / Exams
              </span>
            </button>

            <button
              onClick={() => setActiveTab('multi_subject')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'multi_subject'
                  ? 'bg-white text-purple-900 shadow-2xs font-bold border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
              }`}
            >
              <Layers className="w-4 h-4 text-purple-600" />
              <span>Multi-Subject Class Sheet</span>
              <span className="px-1.5 py-0.5 bg-purple-100 text-purple-800 text-[10px] rounded font-mono font-bold">
                All Subjects
              </span>
            </button>

            {canBulkPupils && (
              <button
                onClick={() => setActiveTab('pupils')}
                className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  activeTab === 'pupils'
                    ? 'bg-white text-emerald-900 shadow-2xs font-bold border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Users className="w-4 h-4 text-emerald-600" />
                <span>Bulk Upload Pupils</span>
                <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] rounded font-mono font-bold">
                  Class Enroll
                </span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('exams')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'exams'
                  ? 'bg-white text-blue-900 shadow-2xs font-bold border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
              }`}
            >
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>Exam Schedule Marks</span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Copy &amp; Paste directly from Excel or Google Sheets</span>
          </div>
        </div>

        {/* Status Notification Banner */}
        {statusMessage && (
          <div
            className={`px-6 py-2.5 text-xs flex items-center justify-between border-b shrink-0 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200 font-medium'
                : 'bg-rose-50 text-rose-900 border-rose-200 font-medium'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button
              onClick={() => setStatusMessage(null)}
              className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer"
            >
              &times;
            </button>
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 text-xs space-y-5">
          {/* ======================================================== */}
          {/* TAB 1: BULK SINGLE-SUBJECT MARKS & TESTS                 */}
          {/* ======================================================== */}
          {activeTab === 'marks' && (
            <div className="space-y-4">
              {/* Configuration Ribbon */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      1. Target Class Cohort *
                    </label>
                    <select
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(Number(e.target.value))}
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500"
                    >
                      {classesGroupedBySection.map((grp) => (
                        <optgroup key={grp.division} label={`${grp.division} Section`}>
                          {grp.items.map((cls) => (
                            <option key={cls.class_id} value={cls.class_id}>
                              {cls.class_name} ({cls.section})
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      2. {selectedClassDivision === 'ALL' ? '' : `${selectedClassDivision} `}Subject *
                    </label>
                    <select
                      value={selectedSubject}
                      onChange={(e) => setSelectedSubject(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500"
                    >
                      {divisionSubjects.map((sub) => (
                        <option key={sub.id || sub.name} value={sub.name}>
                          {sub.name} ({sub.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      3. Academic Year &amp; Term *
                    </label>
                    <YearTermSelector
                      value={selectedTerm}
                      onChange={setSelectedTerm}
                      compact
                      selectClassName="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      4. Optional Linked Exam
                    </label>
                    <select
                      value={linkedExamId}
                      onChange={(e) =>
                        setLinkedExamId(e.target.value === 'none' ? 'none' : Number(e.target.value))
                      }
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="none">-- Continuous Assessment / Term Only --</option>
                      {allExams
                        .filter((ex) => ex.class_id === selectedClassId)
                        .map((ex) => (
                          <option key={ex.exam_id} value={ex.exam_id}>
                            {ex.title} ({ex.subject})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* Test / Assessment Selector + Quick Add */}
                <div className="pt-3 border-t border-slate-200/80 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="font-semibold text-slate-700">
                      5. Test / Assessment Type to Bulk Upload *
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {QUICK_TEST_PRESETS.filter(
                        (p) =>
                          !assessmentCols.some(
                            (c) => c.label.trim().toUpperCase() === p.label
                          )
                      ).map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            handleQuickAddTestColumn(
                              preset.label,
                              preset.max_marks,
                              preset.category,
                              'single'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white hover:bg-indigo-50 border border-dashed border-indigo-300 text-indigo-700 font-semibold text-[11px] cursor-pointer transition-colors"
                          title={`Add ${preset.label} (Max ${preset.max_marks}) to ${selectedTerm}`}
                        >
                          <Plus className="w-3 h-3" />
                          <span>
                            {preset.label} ({preset.max_marks})
                          </span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setShowCustomTestForm((v) => !v)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 font-semibold text-[11px] cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Custom Test</span>
                      </button>
                    </div>
                  </div>

                  {/* Selectable Test Chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {assessmentCols.map((col) => {
                      const active = selectedAssessmentId === col.id;
                      const isEot = isEndOfTermColumn(col);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => setSelectedAssessmentId(col.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                            active
                              ? isEot
                                ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                                : 'bg-blue-600 text-white border-blue-600 shadow-xs'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/40'
                          }`}
                        >
                          <span>{col.label}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                              active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            /{col.max_marks}
                          </span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setSelectedAssessmentId('__all_tests__')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                        isAllTestsMatrix
                          ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                          : 'bg-white text-purple-800 border-purple-300 hover:bg-purple-50'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>All Tests Together (Multi-Column Sheet)</span>
                    </button>
                  </div>

                  {/* Inline Custom Test Creator */}
                  {showCustomTestForm && (
                    <form
                      onSubmit={handleCreateCustomTest}
                      className="p-2.5 bg-white border border-indigo-200 rounded-lg flex flex-wrap items-end gap-2"
                    >
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                          Test Name (e.g. MIDTERM, QUIZ 1)
                        </label>
                        <input
                          type="text"
                          required
                          value={customTestLabel}
                          onChange={(e) => setCustomTestLabel(e.target.value)}
                          placeholder="e.g. MIDTERM"
                          className="px-2.5 py-1 border border-slate-300 rounded text-xs font-semibold text-slate-900 w-44"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                          Max Marks
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="500"
                          required
                          value={customTestMaxMarks}
                          onChange={(e) => setCustomTestMaxMarks(e.target.value)}
                          className="px-2.5 py-1 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 w-24"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                          Category
                        </label>
                        <select
                          value={customTestCategory}
                          onChange={(e) =>
                            setCustomTestCategory(e.target.value as 'ca' | 'end_of_term')
                          }
                          className="px-2.5 py-1 border border-slate-300 rounded text-xs font-semibold text-slate-900"
                        >
                          <option value="ca">Continuous Assessment / Test</option>
                          <option value="end_of_term">End of Term Exam</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-bold text-xs cursor-pointer"
                      >
                        Create &amp; Select
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCustomTestForm(false)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-semibold text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Quick Actions & Fast Paste Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleDownloadMarksTemplate}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-800 font-semibold border border-slate-200 cursor-pointer shadow-2xs transition-colors"
                    title="Download blank or pre-filled CSV template for the selected test(s)"
                  >
                    <Download className="w-3.5 h-3.5 text-indigo-600" />
                    <span>
                      Download{' '}
                      {isAllTestsMatrix
                        ? 'All-Tests Template'
                        : `${targetAssessmentCol?.label} Template`}
                    </span>
                  </button>

                  <button
                    onClick={() => marksFileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-800 font-semibold border border-slate-200 cursor-pointer shadow-2xs transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Upload CSV / TXT</span>
                  </button>
                  <input
                    type="file"
                    ref={marksFileInputRef}
                    accept=".csv,.txt"
                    onChange={handleMarksFileUpload}
                    className="hidden"
                  />

                  <button
                    onClick={handleAutofillIntelligentComments}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-900 font-semibold cursor-pointer transition-colors"
                    title="Generate intelligent pedagogy remarks based on marks entered"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-700" />
                    <span>Auto-Generate Remarks</span>
                  </button>

                  <button
                    onClick={() => setShowPasteBox(!showPasteBox)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{showPasteBox ? 'Hide Paste Drawer' : 'Show Paste Drawer'}</span>
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    placeholder="Search pupil or admission..."
                    value={marksFilterSearch}
                    onChange={(e) => setMarksFilterSearch(e.target.value)}
                    className="pl-8 pr-3 py-1 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 w-48 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Fast Paste Drawer */}
              {showPasteBox && (
                <div className="p-4 bg-slate-900 text-slate-100 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white text-xs flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        <span>
                          Fast Excel / Google Sheets Paste ·{' '}
                          {isAllTestsMatrix
                            ? 'All Tests Matrix'
                            : `${targetAssessmentCol?.label} (0–${targetAssessmentCol?.max_marks})`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isAllTestsMatrix ? (
                          <>
                            Paste columns with header row matching your tests:{' '}
                            <code>
                              Admission No,{' '}
                              {assessmentCols.map((c) => c.label).join(', ')}
                            </code>
                            . Type <code>DNS</code> for any missed test without affecting other tests.
                          </>
                        ) : (
                          <>
                            Accepts: <strong>1)</strong> Single column of marks (e.g.{' '}
                            {Math.min(18, targetAssessmentCol?.max_marks || 20)}, DNS,{' '}
                            {Math.min(15, targetAssessmentCol?.max_marks || 20)}), OR{' '}
                            <strong>2)</strong> <code>Admission No, Score (or DNS), Optional Remark</code>.
                            Existing scores in other tests remain untouched.
                          </>
                        )}
                      </p>
                    </div>
                    <button
                      onClick={() => setShowPasteBox(false)}
                      className="text-slate-400 hover:text-white font-bold cursor-pointer"
                    >
                      &times;
                    </button>
                  </div>

                  <textarea
                    rows={4}
                    value={bulkMarksPasteText}
                    onChange={(e) => setBulkMarksPasteText(e.target.value)}
                    placeholder={
                      isAllTestsMatrix
                        ? `Admission No, ${assessmentCols.map((c) => c.label).join(', ')}\nSTU-2026-0101, ${assessmentCols.map((c) => Math.round(c.max_marks * 0.8)).join(', ')}\nSTU-2026-0102, ${assessmentCols.map((c, i) => (i === 0 ? 'DNS' : Math.round(c.max_marks * 0.7))).join(', ')}`
                        : `Example 1 (Single column of ${targetAssessmentCol?.label} marks in roster order):\n${Math.round((targetAssessmentCol?.max_marks || 20) * 0.85)}\nDNS\n${Math.round((targetAssessmentCol?.max_marks || 20) * 0.7)}\n\nExample 2 (Admission No and ${targetAssessmentCol?.label} Score):\nSTU-2026-0101, ${Math.round((targetAssessmentCol?.max_marks || 20) * 0.85)}\nSTU-2026-0102, DNS`
                    }
                    className="w-full p-3 font-mono text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">
                      {bulkMarksPasteText.split(/\r?\n/).filter(Boolean).length} lines detected in paste buffer
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setBulkMarksPasteText('')}
                        className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded font-semibold cursor-pointer"
                      >
                        Clear
                      </button>
                      <button
                        onClick={handleApplyPastedMarks}
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg cursor-pointer flex items-center gap-1.5 shadow-md"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Apply Pasted Scores to Class Roster</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Live Statistics Ribbon */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-3 bg-white border border-slate-200 rounded-xl">
                  <div className="text-[11px] text-slate-500 font-medium">
                    {isAllTestsMatrix ? 'Pupils Entered' : `${targetAssessmentCol?.label} Entered`}
                  </div>
                  <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                    {marksStats.enteredCount} / {marksStats.totalStudents}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {marksStats.totalStudents - marksStats.enteredCount} unentered
                  </div>
                </div>

                <div className="p-3 bg-white border border-slate-200 rounded-xl">
                  <div className="text-[11px] text-slate-500 font-medium">Class Average</div>
                  <div className="text-xl font-bold font-mono text-indigo-700 mt-0.5">
                    {isAllTestsMatrix
                      ? `${marksStats.average}%`
                      : `${marksStats.average}/${marksStats.maxMarks}`}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {isAllTestsMatrix ? 'Final score avg' : `${marksStats.averagePct}% normalized`}
                  </div>
                </div>

                <div className="p-3 bg-white border border-slate-200 rounded-xl">
                  <div className="text-[11px] text-slate-500 font-medium">Pass Rate (≥40%)</div>
                  <div className="text-xl font-bold font-mono text-emerald-600 mt-0.5">
                    {marksStats.passRate}%
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {marksStats.passedCount} pupils passing
                  </div>
                </div>

                <div className="p-3 bg-white border border-slate-200 rounded-xl">
                  <div className="text-[11px] text-slate-500 font-medium">Highest Mark</div>
                  <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                    {isAllTestsMatrix
                      ? `${marksStats.highest}%`
                      : `${marksStats.highest}/${marksStats.maxMarks}`}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Class peak score</div>
                </div>

                <div className="p-3 bg-white border border-slate-200 rounded-xl">
                  <div className="text-[11px] text-slate-500 font-medium">Lowest Mark</div>
                  <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                    {isAllTestsMatrix
                      ? `${marksStats.lowest}%`
                      : `${marksStats.lowest}/${marksStats.maxMarks}`}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Floor score</div>
                </div>

                <div className="p-3 bg-white border border-slate-200 rounded-xl">
                  <div className="text-[11px] text-slate-500 font-medium">Did Not Sit (DNS)</div>
                  <div className="text-xl font-bold font-mono text-rose-600 mt-0.5">
                    {marksStats.dnsCount}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {isAllTestsMatrix ? 'Pupils w/ DNS test' : `For ${targetAssessmentCol?.label}`}
                  </div>
                </div>
              </div>

              {/* Interactive Roster Marks Spreadsheet Grid */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-xs">
                    Class Cohort Roster ({filteredRoster.length} Pupils) ·{' '}
                    {isAllTestsMatrix
                      ? 'All Term Tests Matrix'
                      : `${targetAssessmentCol?.label} (Out of ${targetAssessmentCol?.max_marks})`}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Auto-recalculates CA%, Final Mark &amp; ECZ Grade from school criteria
                  </span>
                </div>

                <div className="overflow-x-auto max-h-[360px]">
                  <table data-marks-grid="true" className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-semibold sticky top-0 z-10 text-[11px] uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-3 w-10 text-center">#</th>
                        <th className="py-2.5 px-3 w-32">Admission No</th>
                        <th className="py-2.5 px-3 min-w-[160px]">Pupil Full Name</th>

                        {!isAllTestsMatrix && targetAssessmentCol ? (
                          <>
                            <th className="py-2.5 px-3 w-32 text-center">
                              {targetAssessmentCol.label} (0-{targetAssessmentCol.max_marks})
                            </th>
                            <th className="py-2.5 px-3 w-20 text-center">DNS</th>
                            <th className="py-2.5 px-3 w-24 text-center">Test %</th>
                          </>
                        ) : (
                          <>
                            {assessmentCols.map((col) => (
                              <th
                                key={col.id}
                                className="py-2.5 px-2.5 text-center min-w-[115px]"
                              >
                                {col.label} (/{col.max_marks})
                              </th>
                            ))}
                            <th className="py-2.5 px-2.5 w-20 text-center">CA %</th>
                          </>
                        )}

                        <th className="py-2.5 px-3 w-24 text-center">Final / Grade</th>
                        <th className="py-2.5 px-3 min-w-[180px]">Teacher Feedback / Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {filteredRoster.map((entry, index) => {
                        const activeColId = targetAssessmentCol?.id || '';
                        const activeRaw = activeColId ? entry.assessment_scores[activeColId] || '' : '';
                        const activeNum = parseFloat(activeRaw);
                        const hasActiveScore = !isNaN(activeNum) && activeRaw !== '';
                        const activeDns = activeColId ? Boolean(entry.assessment_dns[activeColId]) : false;
                        const activePct =
                          targetAssessmentCol && hasActiveScore && targetAssessmentCol.max_marks > 0
                            ? Math.round((activeNum / targetAssessmentCol.max_marks) * 100)
                            : null;

                        return (
                          <tr
                            key={entry.student_id}
                            className={`hover:bg-indigo-50/40 transition-colors ${
                              activeDns ? 'bg-rose-50/30' : 'bg-white'
                            }`}
                          >
                            <td className="py-2 px-3 text-center text-slate-400 font-sans">
                              {index + 1}
                            </td>
                            <td className="py-2 px-3 text-slate-600 font-bold">
                              {entry.admission_no}
                            </td>
                            <td className="py-2 px-3 font-sans font-semibold text-slate-900">
                              {entry.full_name}
                            </td>

                            {!isAllTestsMatrix && targetAssessmentCol ? (
                              <>
                                <td className="py-2 px-3 text-center">
                                  <input
                                    type="number"
                                    min="0"
                                    max={targetAssessmentCol.max_marks}
                                    step="0.5"
                                    disabled={activeDns}
                                    placeholder="--"
                                    data-mark-entry="score"
                                    onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                    value={activeRaw}
                                    onChange={(e) =>
                                      handleColScoreChange(
                                        entry.student_id,
                                        targetAssessmentCol.id,
                                        e.target.value
                                      )
                                    }
                                    className={`w-20 text-center py-1 px-2 border rounded-md font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                                      activeDns
                                        ? 'bg-slate-100 text-slate-400 border-slate-200'
                                        : hasActiveScore
                                        ? (activePct ?? 0) >= 75
                                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                          : (activePct ?? 0) >= 50
                                          ? 'border-blue-300 bg-blue-50 text-blue-900'
                                          : 'border-amber-300 bg-amber-50 text-amber-900'
                                        : 'border-slate-300 bg-white text-slate-800'
                                    }`}
                                  />
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <input
                                    type="checkbox"
                                    checked={activeDns}
                                    onChange={() =>
                                      handleToggleColDns(entry.student_id, targetAssessmentCol.id)
                                    }
                                    className="w-4 h-4 text-rose-600 rounded cursor-pointer"
                                    title={`Mark Did Not Sit for ${targetAssessmentCol.label} only`}
                                  />
                                </td>
                                <td className="py-2 px-3 text-center font-bold">
                                  {activeDns ? (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 font-sans">
                                      DNS
                                    </span>
                                  ) : activePct !== null ? (
                                    <span className="text-indigo-700">{activePct}%</span>
                                  ) : (
                                    <span className="text-slate-300">--</span>
                                  )}
                                </td>
                              </>
                            ) : (
                              <>
                                {assessmentCols.map((col) => {
                                  const valStr = entry.assessment_scores[col.id] || '';
                                  const colDns = Boolean(entry.assessment_dns[col.id]);
                                  return (
                                    <td key={col.id} className="py-2 px-2 text-center">
                                      <div className="flex items-center justify-center gap-1">
                                        <input
                                          type="number"
                                          min="0"
                                          max={col.max_marks}
                                          step="0.5"
                                          disabled={colDns}
                                          placeholder={colDns ? 'DNS' : '--'}
                                          data-mark-entry="score"
                                          onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                          value={colDns ? '' : valStr}
                                          onChange={(e) =>
                                            handleColScoreChange(
                                              entry.student_id,
                                              col.id,
                                              e.target.value
                                            )
                                          }
                                          className={`w-14 text-center py-1 px-1 border rounded text-xs font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                                            colDns
                                              ? 'bg-rose-50 text-rose-400 border-rose-200'
                                              : valStr !== ''
                                              ? 'border-indigo-300 bg-indigo-50/40 text-slate-900'
                                              : 'border-slate-300 bg-white text-slate-800'
                                          }`}
                                        />
                                        <button
                                          type="button"
                                          onClick={() => handleToggleColDns(entry.student_id, col.id)}
                                          className={`px-1.5 py-1 rounded text-[9px] font-sans font-bold border cursor-pointer transition-colors ${
                                            colDns
                                              ? 'bg-rose-600 text-white border-rose-600'
                                              : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-rose-50 hover:text-rose-700'
                                          }`}
                                          title={`Toggle Did Not Sit for ${col.label}`}
                                        >
                                          DNS
                                        </button>
                                      </div>
                                    </td>
                                  );
                                })}
                                <td className="py-2 px-2.5 text-center font-bold text-slate-700">
                                  {entry.ca_pct !== null ? `${entry.ca_pct}%` : '--'}
                                </td>
                              </>
                            )}

                            <td className="py-2 px-3 text-center font-sans">
                              {entry.computed_final !== null ? (
                                <div className="flex items-center justify-center gap-1">
                                  <span className="font-mono font-bold text-slate-800">
                                    {entry.computed_final}%
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                      entry.grade === '1' || entry.grade === '2'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : entry.grade === '3' ||
                                          entry.grade === '4' ||
                                          entry.grade === '5' ||
                                          entry.grade === '6'
                                        ? 'bg-blue-100 text-blue-800'
                                        : entry.grade === '7' || entry.grade === '8'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    G{entry.grade}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-300">--</span>
                              )}
                            </td>

                            <td className="py-2 px-3 font-sans">
                              <input
                                type="text"
                                placeholder="Optional teacher remark..."
                                data-mark-entry="comment"
                                onKeyDown={(e) => handleMarkInputEnter(e, 'comment')}
                                value={entry.remarks}
                                onChange={(e) =>
                                  handleRemarkChange(entry.student_id, e.target.value)
                                }
                                className="w-full py-1 px-2.5 border border-slate-200 rounded text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Bottom Save Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200">
                <div className="text-xs text-slate-500">
                  <strong className="text-slate-800">{marksStats.saveableCount}</strong>{' '}
                  {isAllTestsMatrix
                    ? 'pupil multi-test records'
                    : `${targetAssessmentCol?.label} entries`}{' '}
                  ready for <strong className="text-indigo-800">{selectedSubject}</strong> (
                  {selectedTerm}).
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={onClose}
                    className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveAllRosterMarks}
                    disabled={isSubmitting || marksStats.saveableCount === 0}
                    className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-white font-bold shadow-md cursor-pointer transition-all ${
                      isSubmitting || marksStats.saveableCount === 0
                        ? 'bg-slate-300 cursor-not-allowed'
                        : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20'
                    }`}
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Saving Test Marks...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>
                          Save &amp; Commit{' '}
                          {isAllTestsMatrix ? 'All Tests' : targetAssessmentCol?.label}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: MULTI-SUBJECT FULL CLASS MATRIX                   */}
          {/* ======================================================== */}
          {activeTab === 'multi_subject' && (
            <div className="space-y-4">
              <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-xl space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        1. Target Class Cohort *
                      </label>
                      <select
                        value={multiClassId}
                        onChange={(e) => {
                          const nextId = Number(e.target.value);
                          setMultiClassId(nextId);
                          if (multiRawText) parseMultiSubjectText(multiRawText, nextId, multiMaxMarks);
                        }}
                        className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-purple-500"
                      >
                        {classesGroupedBySection.map((grp) => (
                          <optgroup key={grp.division} label={`${grp.division} Section`}>
                            {grp.items.map((cls) => (
                              <option key={cls.class_id} value={cls.class_id}>
                                {cls.class_name} ({cls.section})
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        2. Academic Year &amp; Term *
                      </label>
                      <YearTermSelector
                        value={multiTerm}
                        onChange={setMultiTerm}
                        compact
                        selectClassName="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-purple-500"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        3. Target Test / Assessment *
                      </label>
                      <select
                        value={multiAssessmentId}
                        onChange={(e) => {
                          const nextColId = e.target.value;
                          setMultiAssessmentId(nextColId);
                          const matched = multiAssessmentCols.find((c) => c.id === nextColId);
                          const nextMax = matched ? matched.max_marks : 100;
                          if (multiRawText) parseMultiSubjectText(multiRawText, multiClassId, nextMax);
                        }}
                        className="px-3 py-1.5 bg-white border border-purple-300 rounded-lg text-purple-950 font-bold focus:ring-2 focus:ring-purple-500"
                      >
                        <option value="__overall__">Overall Final Score (0-100)</option>
                        {multiAssessmentCols.map((col) => (
                          <option key={col.id} value={col.id}>
                            {col.label} (Max {col.max_marks})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleDownloadMultiSubjectTemplate}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-800 font-semibold border border-slate-200 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-purple-600" />
                      <span>
                        Download {multiTargetCol ? `${multiTargetCol.label} ` : ''}Matrix (.csv)
                      </span>
                    </button>

                    <button
                      onClick={() => multiFileInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-800 font-semibold border border-slate-200 cursor-pointer transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5 text-purple-600" />
                      <span>Upload CSV</span>
                    </button>
                    <input
                      type="file"
                      ref={multiFileInputRef}
                      accept=".csv,.txt"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (evt) => {
                          const content = evt.target?.result as string;
                          if (content) {
                            setMultiRawText(content);
                            parseMultiSubjectText(content, multiClassId, multiMaxMarks);
                          }
                        };
                        reader.readAsText(file);
                      }}
                      className="hidden"
                    />
                  </div>
                </div>

                {/* Quick Add Missing Tests for Multi-Subject */}
                {QUICK_TEST_PRESETS.some(
                  (p) => !multiAssessmentCols.some((c) => c.label.trim().toUpperCase() === p.label)
                ) && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-purple-200/70">
                    <span className="text-[11px] font-semibold text-purple-900 mr-1">
                      Quick-add test to {multiTerm}:
                    </span>
                    {QUICK_TEST_PRESETS.filter(
                      (p) =>
                        !multiAssessmentCols.some((c) => c.label.trim().toUpperCase() === p.label)
                    ).map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          handleQuickAddTestColumn(
                            preset.label,
                            preset.max_marks,
                            preset.category,
                            'multi'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-purple-100 border border-purple-300 text-purple-800 font-semibold text-[11px] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>
                          {preset.label} ({preset.max_marks})
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Paste Text Area */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 flex items-center gap-2">
                    <span>
                      Paste Class Multi-Subject Spreadsheet for{' '}
                      <strong className="text-purple-800">
                        {multiTargetCol
                          ? `${multiTargetCol.label} (0–${multiMaxMarks})`
                          : 'Overall Score (0–100)'}
                      </strong>
                    </span>
                  </label>
                  {multiParsedRows.length > 0 && (
                    <span className="text-[11px] font-bold text-purple-700">
                      {multiParsedRows.filter((r) => r.matched).length} pupils matched ·{' '}
                      {multiDetectedSubjects.length} subjects detected
                    </span>
                  )}
                </div>

                <textarea
                  rows={5}
                  value={multiRawText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMultiRawText(val);
                    parseMultiSubjectText(val, multiClassId, multiMaxMarks);
                  }}
                  placeholder={`Admission No, MATHEMATICS, SCIENCE, ENGLISH, SOCIAL STUDIES\nSTU-2026-0101, ${Math.round(multiMaxMarks * 0.85)}, ${Math.round(multiMaxMarks * 0.78)}, ${Math.round(multiMaxMarks * 0.92)}, ${Math.round(multiMaxMarks * 0.8)}\nSTU-2026-0102, ${Math.round(multiMaxMarks * 0.7)}, DNS, ${Math.round(multiMaxMarks * 0.75)}, ${Math.round(multiMaxMarks * 0.72)}`}
                  className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Preview Table */}
              {multiParsedRows.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                  <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="font-bold text-slate-800 text-xs">
                      Multi-Subject Preview ·{' '}
                      {multiTargetCol
                        ? `${multiTargetCol.label} (Max ${multiMaxMarks})`
                        : 'Overall Final (100)'}{' '}
                      ({multiParsedRows.length} rows)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Preserves other tests &amp; updates criteria totals automatically
                    </span>
                  </div>

                  <div className="overflow-x-auto max-h-[300px]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-700 font-semibold sticky top-0 text-[11px]">
                        <tr>
                          <th className="py-2.5 px-3 w-10 text-center">#</th>
                          <th className="py-2.5 px-3 w-32">Adm No</th>
                          <th className="py-2.5 px-3 min-w-[150px]">Student Name</th>
                          {multiDetectedSubjects.map((sub, sIdx) => (
                            <th key={sIdx} className="py-2.5 px-2.5 text-center min-w-[80px]">
                              {sub}
                            </th>
                          ))}
                          <th className="py-2.5 px-3 text-center w-20">Avg %</th>
                          <th className="py-2.5 px-3 text-center w-20">Grade</th>
                          <th className="py-2.5 px-3 text-center w-24">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {multiParsedRows.map((row, idx) => (
                          <tr
                            key={idx}
                            className={row.matched ? 'hover:bg-slate-50/60' : 'bg-rose-50/50'}
                          >
                            <td className="py-2 px-3 text-center text-slate-400 font-sans">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3 text-slate-700 font-bold">
                              {row.admission_no}
                            </td>
                            <td className="py-2 px-3 font-sans font-semibold text-slate-900">
                              {row.full_name}
                            </td>
                            {multiDetectedSubjects.map((sub, sIdx) => (
                              <td key={sIdx} className="py-2 px-2.5 text-center font-bold">
                                {row.did_not_sit_map[sub] ? (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-sans">
                                    DNS
                                  </span>
                                ) : row.scores[sub] ? (
                                  row.scores[sub]
                                ) : (
                                  <span className="text-slate-300">--</span>
                                )}
                              </td>
                            ))}
                            <td className="py-2 px-3 text-center font-bold text-indigo-700">
                              {row.average}%
                            </td>
                            <td className="py-2 px-3 text-center font-sans">
                              {row.overallGrade !== '-' ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800">
                                  Grade {row.overallGrade}
                                </span>
                              ) : (
                                '--'
                              )}
                            </td>
                            <td className="py-2 px-3 text-center font-sans">
                              {row.matched ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Matched</span>
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800"
                                  title={row.mismatchReason || 'Unmatched'}
                                >
                                  <span>{row.mismatchReason ? 'Blocked' : 'Unmatched'}</span>
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Bottom Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200">
                <div className="text-xs text-slate-500">
                  {multiParsedRows.filter((r) => r.matched).length} pupils matched across{' '}
                  {multiDetectedSubjects.length} subjects
                  {multiTargetCol ? ` for ${multiTargetCol.label}` : ''}.
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={onClose}
                    className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveMultiSubjectMarks}
                    disabled={isSubmitting || multiParsedRows.filter((r) => r.matched).length === 0}
                    className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-white font-bold shadow-md cursor-pointer transition-all ${
                      isSubmitting || multiParsedRows.filter((r) => r.matched).length === 0
                        ? 'bg-slate-300 cursor-not-allowed'
                        : 'bg-purple-600 hover:bg-purple-500 shadow-purple-600/20'
                    }`}
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Saving All Subjects...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>
                          Save Multi-Subject{' '}
                          {multiTargetCol ? multiTargetCol.label : 'Marks'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 3: BULK PUPILS ENROLLMENT                             */}
          {/* ======================================================== */}
          {activeTab === 'pupils' && (
            <div className="space-y-4">
              {/* Target Class & Actions */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    Assign Enrolled Pupils To Cohort Class * (Section Partitioned)
                  </label>
                  <select
                    value={pupilsTargetClassId}
                    onChange={(e) => handlePupilsClassChange(Number(e.target.value))}
                    className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                  >
                    {classesGroupedBySection.map((grp) => (
                      <optgroup key={grp.division} label={`${grp.division} Section`}>
                        {grp.items.map((cls) => (
                          <option key={cls.class_id} value={cls.class_id}>
                            {cls.class_name} ({cls.section}) · Room {cls.room_number || '101'}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleExportCurrentClassPupils}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-800 font-semibold border border-slate-300 cursor-pointer transition-colors"
                    title="Export current class pupils in the exact canonical CSV format used for bulk import"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Export Class (.csv)</span>
                  </button>

                  <button
                    onClick={handleLoadSamplePupils}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold border border-emerald-200 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Load Sample Pupils</span>
                  </button>

                  <button
                    onClick={handleDownloadPupilsTemplate}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-800 font-semibold border border-slate-200 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Download Template (.csv)</span>
                  </button>

                  <button
                    onClick={() => pupilsFileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer transition-colors shadow-2xs"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload CSV File</span>
                  </button>
                  <input
                    type="file"
                    ref={pupilsFileInputRef}
                    accept=".csv,.txt"
                    onChange={handlePupilsFileUpload}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Paste Text Area */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-semibold text-slate-700 flex flex-wrap items-center gap-2">
                    <span>Paste Pupil Roster Data (Same 10-Column Format as Export)</span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {CANONICAL_PUPILS_CSV_HEADERS.join(', ')}
                    </span>
                  </label>
                  {parsedPupils.length > 0 && (
                    <span className="text-[11px] font-bold text-emerald-700">
                      {parsedPupils.filter((p) => p.isValid).length} valid ·{' '}
                      {parsedPupils.filter((p) => !p.isValid).length} blocked/invalid
                    </span>
                  )}
                </div>

                <textarea
                  rows={5}
                  value={pupilsRawText}
                  onChange={handlePupilsTextChange}
                  placeholder={`${CANONICAL_PUPILS_CSV_HEADERS.join(',')}\nSTU-2026-0201,Mutale,Mwamba,Male,2010-03-12,SECONDARY,${formatClassLabelForCsv(classes.find((c) => c.class_id === pupilsTargetClassId)) || 'FORM 2 (Green)'},Joseph Mwamba,mutale.mwamba@student.edu,+260 97 1234567 / Downtown`}
                  className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Parsed Live Table Preview */}
              {parsedPupils.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                  <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="font-bold text-slate-800 text-xs">
                      Enrollment Roster Preview ({parsedPupils.length} records parsed)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Enforces Section &amp; Class isolation automatically
                    </span>
                  </div>

                  <div className="overflow-x-auto max-h-[300px]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-700 font-semibold sticky top-0 text-[11px]">
                        <tr>
                          <th className="py-2 px-3 w-10 text-center">#</th>
                          <th className="py-2 px-3">Admission No</th>
                          <th className="py-2 px-3">Pupil Full Name</th>
                          <th className="py-2 px-3">Gender / DOB</th>
                          <th className="py-2 px-3">Section · Class</th>
                          <th className="py-2 px-3">Guardian &amp; Email</th>
                          <th className="py-2 px-3 text-center">Validation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedPupils.map((pupil, idx) => (
                          <tr key={idx} className={pupil.isValid ? 'hover:bg-slate-50/60' : 'bg-rose-50/60'}>
                            <td className="py-2 px-3 text-center text-slate-400">{idx + 1}</td>
                            <td className="py-2 px-3 font-mono text-indigo-700 font-medium">
                              {pupil.admission_no}
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-900">
                              {pupil.first_name} {pupil.last_name}
                            </td>
                            <td className="py-2 px-3">
                              <div>{pupil.gender}</div>
                              <div className="font-mono text-[10px] text-slate-500">{pupil.dob}</div>
                            </td>
                            <td className="py-2 px-3">
                              <div className="text-[10px] font-bold text-indigo-700 uppercase">
                                {pupil.section_name || 'SECTION'}
                              </div>
                              <div className="text-[11px] font-medium text-slate-700">{pupil.class_name}</div>
                            </td>
                            <td className="py-2 px-3">
                              <div className="text-slate-700">{pupil.parent_name || 'Guardian'}</div>
                              <div className="font-mono text-[10px] text-slate-500">{pupil.email}</div>
                            </td>
                            <td className="py-2 px-3 text-center">
                              {pupil.isValid ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Ready</span>
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 max-w-[200px] truncate"
                                  title={pupil.message}
                                >
                                  <span>{pupil.message}</span>
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Bottom Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200">
                <div className="text-xs text-slate-500">
                  {parsedPupils.filter((p) => p.isValid).length} ready to enroll in target class.
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={onClose}
                    className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleExecutePupilsImport}
                    disabled={isSubmitting || parsedPupils.filter((p) => p.isValid).length === 0}
                    className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-white font-bold shadow-md cursor-pointer transition-all ${
                      isSubmitting || parsedPupils.filter((p) => p.isValid).length === 0
                        ? 'bg-slate-300 cursor-not-allowed'
                        : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20'
                    }`}
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Enrolling Pupils...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Enroll All {parsedPupils.filter((p) => p.isValid).length} Pupils</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 4: BULK EXAM MARKS BY SCHEDULE                       */}
          {/* ======================================================== */}
          {activeTab === 'exams' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="w-full sm:w-auto min-w-0">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Select Scheduled Examination *
                    </label>
                    <select
                      value={selectedScheduleExamId}
                      onChange={(e) => setSelectedScheduleExamId(Number(e.target.value))}
                      className="w-full sm:w-auto sm:min-w-[280px] max-w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-blue-500"
                    >
                      {allExams.map((ex) => (
                        <option key={ex.exam_id} value={ex.exam_id}>
                          {ex.title} · {ex.subject} ({ex.class_name || 'Class'}) · Max {ex.total_marks} pts
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="text-right">
                    <span className="text-[11px] text-slate-500 block">Total Scheduled Exams</span>
                    <span className="font-bold text-slate-800 text-sm">{allExams.length} in registry</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700">
                    Paste Candidate Exam Marks (e.g. <code>Admission No, Marks, Remarks</code>)
                  </label>
                  <button
                    onClick={() => {
                      const ex = allExams.find((e) => e.exam_id === selectedScheduleExamId);
                      const classStudents = allStudents.filter((s) => s.class_id === ex?.class_id);
                      const sampleText = classStudents
                        .slice(0, 5)
                        .map((s, idx) => `${s.admission_no}, ${80 - idx * 5}, Well prepared`)
                        .join('\n');
                      setExamMarksRawText(sampleText);
                    }}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                  >
                    Load Sample Roster Candidates
                  </button>
                </div>

                <textarea
                  rows={6}
                  value={examMarksRawText}
                  onChange={(e) => setExamMarksRawText(e.target.value)}
                  placeholder={`STU-2026-0101, 85, Excellent mathematical reasoning\nSTU-2026-0102, 72, Good attempt\nSTU-2026-0103, 58, Solid foundational knowledge`}
                  className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {examImportResult && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="font-bold text-slate-800">
                    Import Summary: {examImportResult.imported} candidate marks processed
                  </div>
                  {examImportResult.errors.length > 0 && (
                    <div className="text-[11px] text-rose-700 space-y-0.5 max-h-24 overflow-y-auto">
                      {examImportResult.errors.map((err, i) => (
                        <div key={i}>&bull; {err}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Action Bar */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  onClick={onClose}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleExecuteExamMarksImport}
                  disabled={isSubmitting || !examMarksRawText.trim()}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-white font-bold shadow-md cursor-pointer transition-all ${
                    isSubmitting || !examMarksRawText.trim()
                      ? 'bg-slate-300 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/20'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Importing Exam Marks...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Import Exam Marks</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
