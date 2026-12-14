import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Printer,
  Download,
  Edit3,
  Eye,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Users,
  Building2,
  Save,
  ArrowLeft,
  Loader2,
  Lock,
  Sliders,
  ListPlus,
  Trash2,
  Plus,
  RotateCcw,
  FileSpreadsheet,
  Award,
  Globe,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { Student, SchoolClass, SystemInfo, ReportCardColumnConfig, GradingPolicyRule } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { logResultDownloadEvent } from '../../services/auditLogger';
import { downloadHtmlReportCardsAsPdf } from '../../services/pdfGenerator';
import {
  computeSubjectMarksFromCriteria,
  isEndOfTermColumn,
  getReportTableColumnWidths,
  getReportColumnTotalIndex,
  getReportColumnDisplayCell,
  resolveReportScaleMax,
} from '../../services/marksCriteria';
import { ReportCardLayoutControls } from './ReportCardLayoutControls';
import { AssessmentRowsAndCriteriaPanel } from './AssessmentRowsAndCriteriaPanel';
import { exportDetailedEnteredResultsCsv } from '../../services/resultsSpreadsheetExport';
import { handleMarkInputEnter } from '../../utils/markInputNavigation';
import { YearTermSelector } from '../common/YearTermSelector';

interface LiveResultPreviewEditorProps {
  userRole?: 'admin' | 'teacher' | 'student' | 'parent';
  initialStudentId?: number;
  initialClassId?: number;
  onBack?: () => void;
}

const extractLiveTermAndYear = (termLabel: string, fallbackYear: string) => {
  const upper = String(termLabel || '').trim().toUpperCase();
  const termMatch = upper.match(/TERM\s*([1-3])/i);
  const yearMatch = upper.match(/(20\d{2})/);
  return {
    termDisplay: termMatch ? termMatch[1] : (termLabel || '2'),
    yearDisplay: yearMatch ? yearMatch[1] : (fallbackYear || '2026'),
  };
};

export const LiveResultPreviewEditor: React.FC<LiveResultPreviewEditorProps> = ({
  userRole = 'admin',
  initialStudentId,
  initialClassId,
  onBack,
}) => {
  const { currentRole, currentUser, teacherProfile } = useAuth();
  const effectiveRole = userRole || currentRole;
  const isReadOnly = effectiveRole === 'student' || effectiveRole === 'parent';
  const isAdminLayoutEditor =
    currentRole === 'superadmin' ||
    currentRole === 'admin' ||
    currentRole === 'headteacher' ||
    effectiveRole === 'admin';
  const canConfigureCriteria =
    isAdminLayoutEditor ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_report_rows');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [showLayoutControls, setShowLayoutControls] = useState(false);
  const [showCriteriaControls, setShowCriteriaControls] = useState(false);
  const [quickTestLabel, setQuickTestLabel] = useState('');
  const [quickTestMax, setQuickTestMax] = useState<number>(20);
  const [quickTestCategory, setQuickTestCategory] = useState<'ca' | 'end_of_term'>('ca');
  const [quickSubjectLabel, setQuickSubjectLabel] = useState('');

  // Teacher subject assignment permissions check
  const teacherAssignments = useMemo(() => {
    if (effectiveRole !== 'teacher' || !teacherProfile) return [];
    return dbStore.getSubjectAssignments().filter((sa) => sa.teacher_id === teacherProfile.teacher_id);
  }, [effectiveRole, teacherProfile]);

  const isSubjectAssignedToTeacher = (classId?: number | null, subjectName?: string): boolean => {
    if (effectiveRole !== 'teacher') return true; // Administrators have master oversight
    if (!classId || !subjectName) return false;
    return teacherAssignments.some(
      (a) => a.class_id === classId && a.subject_name.toUpperCase() === subjectName.toUpperCase()
    );
  };

  // State
  const [allClasses, setAllClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const [allStudents, setAllStudents] = useState<Student[]>(() => dbStore.getStudents());
  const classes = useMemo(() => {
    if (effectiveRole === 'teacher') {
      return teacherProfile ? dbStore.getTeacherClasses(teacherProfile.teacher_id) : [];
    }
    return allClasses;
  }, [allClasses, effectiveRole, teacherProfile]);
  const students = useMemo(() => {
    if (effectiveRole === 'teacher') {
      if (!teacherProfile) return [];
      const allowedIds = new Set(classes.map((c) => c.class_id));
      return allStudents.filter((s) => s.class_id != null && allowedIds.has(s.class_id));
    }
    return allStudents;
  }, [allStudents, classes, effectiveRole, teacherProfile]);

  const initialPrimaryStudent = useMemo(() => {
    if (initialStudentId) {
      return students.find((s) => s.student_id === initialStudentId) || students[0];
    }
    return (
      students.find((s) => s.first_name.includes('Regina')) ||
      students.find((s) => dbStore.isPrimaryStudent(s.student_id)) ||
      students[0]
    );
  }, [students, initialStudentId]);

  const [selectedClassId, setSelectedClassId] = useState<number | 'all'>(() => {
    if (initialClassId !== undefined) return initialClassId;
    if (effectiveRole === 'teacher' && classes.length > 0) return classes[0].class_id;
    if (initialPrimaryStudent?.class_id) return initialPrimaryStudent.class_id;
    const primaryCls = classes.find((c) => dbStore.isPrimaryClass(c));
    return primaryCls ? primaryCls.class_id : 'all';
  });
  const lastActiveTermRef = React.useRef<string>(dbStore.getCurrentTerm());
  const [term, setTerm] = useState<string>(() => dbStore.getCurrentTerm());

  // Mode: 'preview' (clean printable document) or 'edit' (WYSIWYG live inputs directly on the sheet)
  const [mode, setMode] = useState<'preview' | 'edit'>('edit');
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('saved');
  const [lastSavedTime, setLastSavedTime] = useState<string>('just now');
  const [notification, setNotification] = useState<string | null>(null);

  // Active student
  const filteredStudents = useMemo(() => {
    if (selectedClassId === 'all') return students;
    return students.filter((s) => s.class_id === selectedClassId);
  }, [students, selectedClassId]);

  const [selectedStudentId, setSelectedStudentId] = useState<number>(() => {
    if (initialStudentId && students.some((s) => s.student_id === initialStudentId)) return initialStudentId;
    return initialPrimaryStudent ? initialPrimaryStudent.student_id : (students[0]?.student_id || 1);
  });

  useEffect(() => {
    if (
      effectiveRole === 'teacher' &&
      selectedClassId !== 'all' &&
      classes.length > 0 &&
      !classes.some((c) => c.class_id === selectedClassId)
    ) {
      setSelectedClassId(classes[0].class_id);
    }
  }, [classes, selectedClassId, effectiveRole]);

  // Ensure selectedStudentId exists in filtered list if possible
  useEffect(() => {
    if (filteredStudents.length > 0 && !filteredStudents.some((s) => s.student_id === selectedStudentId)) {
      setSelectedStudentId(filteredStudents[0].student_id);
    }
  }, [filteredStudents, selectedStudentId]);

  // Subscribe to dbStore updates
  const [, setTick] = useState(0);
  const [systemInfo, setSystemInfo] = useState<SystemInfo>(() => dbStore.getSystemInfo());
  const [gradingPolicies, setGradingPolicies] = useState<GradingPolicyRule[]>(() => dbStore.getGradingPolicies());
  const [localPolicyId, setLocalPolicyId] = useState<string>('');
  const refresh = () => {
    const nextActive = dbStore.getCurrentTerm();
    if (nextActive !== lastActiveTermRef.current) {
      setTerm((prev) =>
        dbStore.normalizeTermKey(prev) === dbStore.normalizeTermKey(lastActiveTermRef.current) ? nextActive : prev
      );
      lastActiveTermRef.current = nextActive;
    }
    setAllClasses(dbStore.getClasses());
    setAllStudents(dbStore.getStudents());
    setSystemInfo(dbStore.getSystemInfo());
    setGradingPolicies(dbStore.getGradingPolicies());
    setTick((t) => t + 1);
  };

  useEffect(() => {
    return dbStore.subscribe(refresh);
  }, []);

  const activeStudent = students.find((s) => s.student_id === selectedStudentId) || students[0];
  const activeStudentSchool = activeStudent ? dbStore.getSchoolInfoForStudent(activeStudent.student_id) : dbStore.getSchoolInfo();
  const activeClassScopeId =
    activeStudent?.class_id ?? (selectedClassId !== 'all' ? Number(selectedClassId) : null);
  const activeLayout = dbStore.getReportCardLayout(activeClassScopeId);
  const assessmentColumns = dbStore.getAssessmentColumns(term);
  const resultLock = dbStore.getResultLock(term);
  const isTeacherTermLocked = effectiveRole === 'teacher' && resultLock.locked_for_teachers;

  // Load current scholastic report (respecting Global class policy or Local report-session policy)
  const report = dbStore.getOfficialScholasticReport(
    activeStudent?.student_id || 1,
    term,
    localPolicyId ? { policyId: localPolicyId } : undefined
  );

  // Editable local state for General Remarks & Conduct
  const [generalTeacherComment, setGeneralTeacherComment] = useState<string>(report.teacherComment);
  const [generalHeadComment, setGeneralHeadComment] = useState<string>(report.headComment);
  const [conduct, setConduct] = useState<string>(report.conduct);

  // Sync general remarks when active student or term changes
  useEffect(() => {
    if (activeStudent) {
      const rep = dbStore.getOfficialScholasticReport(
        activeStudent.student_id,
        term,
        localPolicyId ? { policyId: localPolicyId } : undefined
      );
      setGeneralTeacherComment(rep.teacherComment);
      setGeneralHeadComment(rep.headComment);
      setConduct(rep.conduct);
    }
  }, [selectedStudentId, term, activeStudent, localPolicyId]);

  // Student Navigation: Previous / Next
  const currentIndex = filteredStudents.findIndex((s) => s.student_id === selectedStudentId);
  const handlePrevStudent = () => {
    if (currentIndex > 0) {
      setSelectedStudentId(filteredStudents[currentIndex - 1].student_id);
    } else if (filteredStudents.length > 0) {
      setSelectedStudentId(filteredStudents[filteredStudents.length - 1].student_id);
    }
  };

  const handleNextStudent = () => {
    if (currentIndex < filteredStudents.length - 1) {
      setSelectedStudentId(filteredStudents[currentIndex + 1].student_id);
    } else if (filteredStudents.length > 0) {
      setSelectedStudentId(filteredStudents[0].student_id);
    }
  };

  // Unified Report Card Live Score Update (CA % + End of Term)
  const handleUnifiedScoreChange = (
    subjectName: string,
    field: 'ca_pct' | 'end_of_term',
    newValue: number | null,
    isPrimaryReport: boolean
  ) => {
    if (!activeStudent || isReadOnly || isTeacherTermLocked) return;
    if (effectiveRole === 'teacher' && !isSubjectAssignedToTeacher(activeStudent.class_id, subjectName)) {
      setNotification(`Permission Denied: You are only permitted to enter marks for classes and subjects assigned to you.`);
      setTimeout(() => setNotification(null), 3500);
      return;
    }
    setAutoSaveStatus('saving');

    const currentSub = report.subjects.find((s) => s.subject.toUpperCase() === subjectName.toUpperCase());
    const nextDns: Record<string, boolean> = { ...(currentSub?.assessmentDns || {}) };
    const hasNumericNew = newValue !== null && !Number.isNaN(newValue);

    if (hasNumericNew) {
      if (field === 'ca_pct') {
        delete nextDns.ca_pct;
      } else if (field === 'end_of_term') {
        delete nextDns.end_of_term;
        assessmentColumns.filter(isEndOfTermColumn).forEach((c) => {
          delete nextDns[c.id];
        });
      }
    }

    const nextCaPct =
      field === 'ca_pct'
        ? !hasNumericNew
          ? null
          : report.isRawScale
          ? Math.max(0, Math.round(newValue! * 10) / 10)
          : Math.max(0, Math.min(100, Math.round(newValue!)))
        : report.isRawScale
        ? (currentSub?.continuousAssessmentRaw ?? currentSub?.continuousAssessmentPct ?? null)
        : currentSub?.continuousAssessmentPct ?? null;

    if (isPrimaryReport) {
      const nextEnd150 =
        field === 'end_of_term'
          ? !hasNumericNew
            ? null
            : Math.max(0, Math.min(150, Math.round(newValue!)))
          : currentSub?.endOfTermPrimary150 ?? null;

      const updatedAssessments: Record<string, number | null> = {
        ca_pct: nextCaPct,
        end_of_term_150: nextEnd150,
      };
      assessmentColumns.forEach((c) => {
        if (field === 'end_of_term' && isEndOfTermColumn(c)) {
          updatedAssessments[c.id] =
            nextEnd150 !== null
              ? Math.round(((nextEnd150 / 150) * c.max_marks) * 100) / 100
              : null;
        } else {
          const existingVal = currentSub?.assessmentValues[c.id];
          updatedAssessments[c.id] = typeof existingVal === 'number' ? existingVal : null;
        }
      });

      const hasAnyColValue = Object.values(updatedAssessments).some(
        (v) => v !== null && v !== undefined && Number.isFinite(Number(v))
      );
      const hasAnyDns = Object.values(nextDns).some(Boolean);

      if (!hasAnyColValue && !hasAnyDns) {
        dbStore.deleteStudentSubjectMark(activeStudent.student_id, subjectName, term);
        setAutoSaveStatus('saved');
        setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        refresh();
        return;
      }

      const computed = computeSubjectMarksFromCriteria(
        updatedAssessments,
        assessmentColumns,
        report.marksCriteria,
        { isPrimary: true, assessmentDns: nextDns }
      );
      const normalizedFinalPct =
        computed.finalScore !== null
          ? computed.finalScore
          : nextEnd150 !== null
          ? Math.round((nextEnd150 / 150) * 1000) / 10
          : nextCaPct !== null
          ? nextCaPct
          : null;

      dbStore.autoSaveStudentSubjectMark({
        student_id: activeStudent.student_id,
        subject_name: subjectName,
        term,
        final_score: normalizedFinalPct,
        did_not_sit: false,
        assessment_dns: nextDns,
        assessment_scores: updatedAssessments,
      });
    } else {
      const nextEnd100 =
        field === 'end_of_term'
          ? !hasNumericNew
            ? null
            : report.isRawScale
            ? Math.max(0, Math.round(newValue! * 10) / 10)
            : Math.max(0, Math.min(100, Math.round(newValue!)))
          : currentSub?.marksNumeric ?? null;

      const updatedAssessments: Record<string, number | null> = {
        ca_pct: nextCaPct,
        ...(report.isRawScale ? { ca_raw: nextCaPct } : {}),
      };
      assessmentColumns.forEach((c) => {
        const existingVal = currentSub?.assessmentValues[c.id];
        if (isEndOfTermColumn(c)) {
          if (report.isRawScale) {
            updatedAssessments[c.id] = nextEnd100;
          } else {
            updatedAssessments[c.id] = nextEnd100 !== null ? Math.round((nextEnd100 / 100) * c.max_marks) : null;
          }
        } else {
          updatedAssessments[c.id] = typeof existingVal === 'number' ? existingVal : null;
        }
      });
      if (report.isRawScale && field === 'end_of_term') {
        updatedAssessments.end_of_term = nextEnd100;
      }

      const hasAnyColValue = Object.values(updatedAssessments).some(
        (v) => v !== null && v !== undefined && Number.isFinite(Number(v))
      );
      const hasAnyDns = Object.values(nextDns).some(Boolean);

      if (!hasAnyColValue && !hasAnyDns && nextEnd100 === null) {
        dbStore.deleteStudentSubjectMark(activeStudent.student_id, subjectName, term);
        setAutoSaveStatus('saved');
        setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        refresh();
        return;
      }

      const computed = computeSubjectMarksFromCriteria(
        updatedAssessments,
        assessmentColumns,
        report.marksCriteria,
        { isPrimary: false, assessmentDns: nextDns }
      );
      const finalScore =
        nextEnd100 !== null
          ? nextEnd100
          : computed.finalScore !== null
          ? computed.finalScore
          : nextCaPct;

      dbStore.autoSaveStudentSubjectMark({
        student_id: activeStudent.student_id,
        subject_name: subjectName,
        term,
        final_score: finalScore,
        did_not_sit: false,
        assessment_dns: nextDns,
        assessment_scores: updatedAssessments,
      });
    }

    setAutoSaveStatus('saved');
    setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    refresh();
  };

  // Breakdown / Test Column Score Update (e.g. Test 1, Test 2, End of Term) with criteria auto-calculation
  const handleBreakdownScoreChange = (
    subjectName: string,
    colId: string,
    newValue: number | null,
    maxMarks: number,
    isPrimaryReport: boolean
  ) => {
    if (!activeStudent || isReadOnly || isTeacherTermLocked) return;
    if (effectiveRole === 'teacher' && !isSubjectAssignedToTeacher(activeStudent.class_id, subjectName)) {
      setNotification(`Permission Denied: You are only permitted to enter marks for classes and subjects assigned to you.`);
      setTimeout(() => setNotification(null), 3500);
      return;
    }
    setAutoSaveStatus('saving');

    const currentSub = report.subjects.find((s) => s.subject.toUpperCase() === subjectName.toUpperCase());
    const nextDns: Record<string, boolean> = { ...(currentSub?.assessmentDns || {}) };
    const updatedAssessments: Record<string, number | null> = {};
    assessmentColumns.forEach((c) => {
      const existingVal = currentSub?.assessmentValues[c.id];
      updatedAssessments[c.id] = typeof existingVal === 'number' ? existingVal : null;
    });

    const hasNumericNew = newValue !== null && !Number.isNaN(newValue);
    const clampedVal = !hasNumericNew
      ? null
      : Math.max(0, Math.min(maxMarks, Math.round(newValue! * 10) / 10));
    updatedAssessments[colId] = clampedVal;

    const editedCol = assessmentColumns.find((c) => c.id === colId);
    const editedIsEot = editedCol ? isEndOfTermColumn(editedCol) : false;

    if (hasNumericNew) {
      delete nextDns[colId];
      if (editedIsEot) {
        delete nextDns.end_of_term;
      } else {
        delete nextDns.ca_pct;
      }
    }

    if (
      isPrimaryReport &&
      !editedIsEot &&
      !nextDns.end_of_term &&
      currentSub?.endOfTermPrimary150 !== null &&
      currentSub?.endOfTermPrimary150 !== undefined
    ) {
      updatedAssessments.end_of_term_150 = currentSub.endOfTermPrimary150;
    }

    const computed = computeSubjectMarksFromCriteria(
      updatedAssessments,
      assessmentColumns,
      report.marksCriteria,
      { isPrimary: isPrimaryReport, assessmentDns: nextDns }
    );
    const hasAnyDns = Object.values(nextDns).some(Boolean);

    if (computed.caPct === null && computed.eotPct === null && computed.finalScore === null && !hasAnyDns) {
      dbStore.deleteStudentSubjectMark(activeStudent.student_id, subjectName, term);
    } else {
      updatedAssessments.ca_pct = computed.caPct;
      if (isPrimaryReport) {
        updatedAssessments.end_of_term_150 = computed.endOfTermPrimary150;
      }
      dbStore.autoSaveStudentSubjectMark({
        student_id: activeStudent.student_id,
        subject_name: subjectName,
        term,
        final_score: computed.finalScore,
        did_not_sit: false,
        assessment_dns: nextDns,
        assessment_scores: updatedAssessments,
      });
    }

    setAutoSaveStatus('saved');
    setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    refresh();
  };

  // Save General Remarks
  const handleSaveGeneralRemarks = () => {
    if (!activeStudent || isReadOnly || isTeacherTermLocked) return;
    dbStore.saveStudentReportRemarks(activeStudent.student_id, term, {
      teacher_comment: generalTeacherComment,
      head_comment: generalHeadComment,
      days_present: report.daysPresent,
      total_days: report.totalDays,
      conduct: conduct.trim(),
    });

    setNotification('Saved general remarks and conduct evaluation.');
    refresh();
    setTimeout(() => setNotification(null), 3500);
  };

  // --- DOWNLOAD ENGINE: SINGLE AND MULTI (BATCH) ---
  const generateReportCardsHtml = (studentsList: Student[], bundleTitle: string) => {
    const schoolName = systemInfo.school_name || 'RYN ACADEMY';
    const serifFont = `'Times New Roman', Times, Georgia, serif`;
    const sansFont = `Arial, Helvetica, sans-serif`;
    const firstStudentClassId = studentsList[0]?.class_id ?? activeClassScopeId;
    const baseLayout = dbStore.getReportCardLayout(firstStudentClassId);

    const cardsHtml = studentsList
      .map((studentItem, idx) => {
        const studentReport = dbStore.getOfficialScholasticReport(
          studentItem.student_id,
          term,
          localPolicyId ? { policyId: localPolicyId } : undefined
        );
        const st = studentReport.student || studentItem;
        const layout = dbStore.getReportCardLayout(st.class_id ?? studentItem.class_id);
        const logoColWidth = Math.max(76, layout.logoSizePx + 22);
        const fallbackCrestSize = Math.max(40, layout.logoSizePx - 8);
        const subjectCellPad = `${layout.tableRowPadTopPx}px 12px ${layout.tableRowPadBottomPx}px 10px`;
        const scoreCellPad = `${layout.tableRowPadTopPx}px 8px ${layout.tableRowPadBottomPx}px 8px`;
        const subRowSubjectPad = `${Math.max(2, layout.tableRowPadTopPx - 2)}px 12px ${Math.max(2, layout.tableRowPadBottomPx - 4)}px 22px`;
        const subRowScorePad = `${Math.max(2, layout.tableRowPadTopPx - 2)}px 8px ${Math.max(2, layout.tableRowPadBottomPx - 4)}px 8px`;
        const subRowFontPt = Math.max(7.5, layout.subjectFontPt - 2);
        const subRowScoreFontPt = Math.max(7.5, layout.scoreFontPt - 1.5);
        const gradingLabelPad = `${layout.gradingRowPadTopPx}px 12px ${layout.gradingRowPadBottomPx}px 10px`;
        const gradingRangePad = `${layout.gradingRowPadTopPx}px 8px ${layout.gradingRowPadBottomPx}px 8px`;
        const gradingRangeFontPt = Math.max(8, layout.gradingFontPt - 0.5);

        const studentSchool = dbStore.getSchoolInfoForStudent(studentItem.student_id);
        const stSchoolName = studentSchool.school_name || systemInfo.school_name || 'RYN ACADEMY';
        const academicYear = studentSchool.academic_year || systemInfo.academic_year || '2026';
        const logoUrl = studentSchool.logo_url || systemInfo.logo_url;
        const addressLine = studentSchool.address || systemInfo.address || '';
        const contactLine = studentSchool.phone || systemInfo.phone || '';
        const isLast = idx === studentsList.length - 1;

        const { termDisplay, yearDisplay } = extractLiveTermAndYear(term, academicYear);
        const hasMarks = studentReport.subjects.some((s) => s.hasScore || s.didNotSit || s.hasAnyTestDns);
        const totalRowBg = studentReport.subjects.length % 2 === 0 ? '#d2edf9' : '#ffffff';
        const reportCols = studentReport.reportColumns || dbStore.getReportCardColumns(term, st.class_id);
        const { subjectWidthPct, colWidthPcts } = getReportTableColumnWidths(reportCols);
        const totalColIdx = getReportColumnTotalIndex(reportCols, assessmentColumns);
        const reportColTargetIds = new Set(
          reportCols.filter((c) => c.kind === 'assessment').map((c) => c.col_id || c.id)
        );

        const logoHtml = logoUrl
          ? `<img src="${logoUrl}" alt="School Crest" width="${layout.logoSizePx}" height="${layout.logoSizePx}" style="width: ${layout.logoSizePx}px; height: ${layout.logoSizePx}px; max-width: ${layout.logoSizePx + 8}px; max-height: ${layout.logoSizePx}px; object-fit: contain; display: block; margin: 0 auto;" />`
          : `<div style="width: ${fallbackCrestSize}px; height: ${fallbackCrestSize}px; border: 1px solid #1e3a8a; background: #eff6ff; color: #1e3a8a; line-height: ${fallbackCrestSize - 2}px; text-align: center; font-family: ${serifFont}; font-size: ${Math.round(fallbackCrestSize * 0.36)}px; font-weight: 700; margin: 0 auto;">${stSchoolName.charAt(0)}</div>`;

        const colgroupHtml = `
          <col style="width: ${subjectWidthPct}%;" />
          ${colWidthPcts.map((w) => `<col style="width: ${w}%;" />`).join('')}
        `;

        const headersHtml = reportCols
          .map((col, cIdx) => {
            const w = colWidthPcts[cIdx] ?? 24;
            const headerLabel =
              col.label === 'CONTINUOUS ASSESSMENT' ? 'CONTINUOUS<br/>ASSESSMENT' : col.label;
            return `<th style="width: ${w}%; padding: 6px 8px 9px 8px; text-align: center; vertical-align: bottom; line-height: 1.3;">${headerLabel}</th>`;
          })
          .join('');

        const rowsHtml = studentReport.subjects
          .map((sub, rIdx) => {
            const rowBg = rIdx % 2 === 0 ? '#d2edf9' : '#ffffff';
            const cellsHtml = reportCols
              .map((col) => {
                const cell = getReportColumnDisplayCell(col, sub, studentReport.isPrimary, assessmentColumns);
                const cellColor = cell.isDns
                  ? '#be123c'
                  : col.kind === 'ca_summary'
                  ? '#3f4894'
                  : '#4b2c85';
                const cellWeight = col.kind === 'ca_summary' && !cell.isDns ? 600 : 700;
                return `<td style="padding: ${scoreCellPad}; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${layout.scoreFontPt}pt; font-weight: ${cellWeight}; line-height: ${layout.tableLineHeight}; color: ${cellColor}; text-align: center;">${cell.text}</td>`;
              })
              .join('');

            const visibleBreakdown = sub.breakdownRows.filter(
              (br) => !reportColTargetIds.has(br.id)
            );
            const breakdownHtml =
              studentReport.marksCriteria.show_assessment_rows_on_report &&
              !sub.didNotSit &&
              visibleBreakdown.length > 0
                ? visibleBreakdown
                    .map((br) => {
                      const subBg = rIdx % 2 === 0 ? '#eef7fc' : '#f8fafc';
                      const subCellsHtml = reportCols
                        .map((col) => {
                          let cellText = '';
                          let isSubDns = false;
                          if (col.kind === 'ca_summary' && br.category === 'ca') {
                            if (br.didNotSit) {
                              cellText = 'DNS';
                              isSubDns = true;
                            } else {
                              cellText = br.score !== null ? `${br.score}/${br.maxMarks} (${br.pct}%)` : '—';
                            }
                          } else if (col.kind === 'eot_summary' && br.category === 'end_of_term') {
                            if (br.didNotSit) {
                              cellText = 'DNS';
                              isSubDns = true;
                            } else {
                              cellText = br.score !== null ? `${br.score}/${br.maxMarks}` : '—';
                            }
                          } else if (col.kind === 'assessment' && (col.col_id || col.id) === br.id) {
                            if (br.didNotSit) {
                              cellText = 'DNS';
                              isSubDns = true;
                            } else {
                              cellText = br.score !== null ? `${br.score}/${br.maxMarks}` : '—';
                            }
                          }
                          return `<td style="padding: ${subRowScorePad}; border-bottom: 1px solid #e2e8f0; vertical-align: middle; font-family: ${sansFont}; font-size: ${subRowScoreFontPt}pt; font-weight: ${isSubDns ? 700 : 600}; line-height: ${layout.tableLineHeight}; color: ${isSubDns ? '#be123c' : '#475569'}; text-align: center;">${cellText}</td>`;
                        })
                        .join('');
                      return `
                        <tr style="background: ${subBg}; border-bottom: 1px solid #e2e8f0;">
                          <td style="padding: ${subRowSubjectPad}; border-right: 1px solid #4f81bd; border-bottom: 1px solid #e2e8f0; vertical-align: middle; font-family: ${sansFont}; font-size: ${subRowFontPt}pt; font-weight: 600; line-height: ${layout.tableLineHeight}; color: #334155; text-align: left;">&#8627; ${br.label} <span style="color: #64748b; font-weight: 400;">(Max ${br.maxMarks})</span></td>
                          ${subCellsHtml}
                        </tr>
                      `;
                    })
                    .join('')
                : '';
            return `
              <tr style="background: ${rowBg}; border-bottom: 1px solid #d1d5db;">
                <td style="padding: ${subjectCellPad}; border-right: 1px solid #4f81bd; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${layout.subjectFontPt}pt; font-weight: 700; font-style: italic; line-height: ${layout.tableLineHeight}; color: #005a87; text-align: left; white-space: normal; word-break: normal; overflow-wrap: break-word;">${sub.primaryDisplayName}</td>
                ${cellsHtml}
              </tr>
              ${breakdownHtml}
            `;
          })
          .join('');

        const totalCellsHtml = reportCols
          .map((_, cIdx) => {
            if (cIdx === totalColIdx) {
              return `<td style="padding: ${scoreCellPad}; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${layout.scoreFontPt}pt; font-weight: 700; line-height: ${layout.tableLineHeight}; color: #000000; text-align: center;">${hasMarks ? studentReport.reportTotalPoints : '—'}</td>`;
            }
            return `<td style="padding: ${scoreCellPad}; border-bottom: 1px solid #d1d5db; vertical-align: middle;"></td>`;
          })
          .join('');

        const gradingRowsHtml = studentReport.reportGradingScale
          .map((row, rIdx) => {
            const bg = rIdx % 2 === 1 ? '#d9edd9' : '#ffffff';
            const labelColor = rIdx === 0 ? '#6d3b9e' : '#2e7d32';
            const rangeColor = rIdx === 1 ? '#1b5e20' : '#4b2c85';
            const rangeWeight = rIdx === 0 ? 400 : 700;
            return `
              <tr style="background: ${bg}; border-bottom: 1px solid #d1d5db;">
                <td style="width: 54%; padding: ${gradingLabelPad}; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${layout.gradingFontPt}pt; line-height: ${layout.tableLineHeight}; color: ${labelColor}; font-weight: 400; white-space: normal; overflow-wrap: break-word;">${row.label}</td>
                <td style="width: 46%; padding: ${gradingRangePad}; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${gradingRangeFontPt}pt; line-height: ${layout.tableLineHeight}; color: ${rangeColor}; font-weight: ${rangeWeight}; text-align: left;">${row.range}</td>
              </tr>
            `;
          })
          .join('');

        return `
          <div class="report-sheet primary-report-sheet ${!isLast ? 'page-break' : ''}" style="background: #ffffff; padding: ${layout.pageMarginMm}mm; margin: 0 auto; border: none; font-family: ${serifFont}; color: #000000; --report-main-table-width: ${layout.tableWidthPct}%; --report-grading-table-width: ${layout.gradingTableWidthPx}px;">
            <table style="width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 8px;">
              <tr>
                <td style="width: 70%; height: 4px; background-color: #198A00; padding: 0;"></td>
                <td style="width: 10%; height: 4px; background-color: #DE2010; padding: 0;"></td>
                <td style="width: 10%; height: 4px; background-color: #000000; padding: 0;"></td>
                <td style="width: 10%; height: 4px; background-color: #EF7D00; padding: 0;"></td>
              </tr>
            </table>
            <div style="text-align: center;">
              <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
                <tr>
                  <td style="width: ${logoColWidth}px; vertical-align: middle; text-align: center; padding: 0 6px 0 0;">
                    ${logoHtml}
                  </td>
                  <td style="vertical-align: middle; text-align: center; padding: 0 8px;">
                    <h1 style="font-family: ${serifFont}; font-size: ${layout.schoolNamePx}px; font-weight: 700; color: #0f2a68; text-transform: uppercase; letter-spacing: 0.015em; line-height: 1.18; margin: 0;">
                      ${stSchoolName}
                    </h1>
                  </td>
                  <td style="width: ${logoColWidth}px; vertical-align: middle; text-align: center; padding: 0 0 0 6px;">
                    ${
                      st.passport_photo_url
                        ? `<img src="${st.passport_photo_url}" alt="Learner Photo" width="54" height="70" style="width: 54px; height: 70px; object-fit: cover; border: 1px solid #4f81bd; border-radius: 4px; display: block; margin: 0 auto;" />`
                        : '&nbsp;'
                    }
                  </td>
                </tr>
              </table>
              ${addressLine ? `<p style="font-family: ${serifFont}; font-size: ${layout.addressContactPx}px; font-weight: 500; line-height: 1.3; color: #2563eb; margin: 3px 0 0 0;">${addressLine}</p>` : ''}
              ${contactLine ? `<p style="font-family: ${serifFont}; font-size: ${layout.addressContactPx}px; font-weight: 400; line-height: 1.3; color: #000000; margin: 1px 0 0 0;">Contact: ${contactLine}</p>` : ''}
              <p style="font-family: ${serifFont}; font-size: ${layout.sectionTitlePx}px; font-weight: 700; text-decoration: underline; line-height: 1.35; color: #000000; margin: 3px 0 0 0;">${studentReport.reportSectionTitle}</p>
              <h2 style="font-family: ${serifFont}; font-size: ${layout.reportTitlePx}px; font-weight: 700; line-height: 1.25; color: #000000; margin: 6px 0 10px 0;">Report Card</h2>
            </div>

            <div style="border-top: 1.5px solid #198A00; height: 0; margin-bottom: 10px;"></div>

            <table style="width: 100%; border-collapse: collapse; font-family: ${sansFont}; font-size: ${layout.metaFontPx}px; color: #000000;">
              <tr>
                <td style="width: 46%; padding: 2px 4px; vertical-align: top; text-align: left;">
                  Child's Name: <strong style="text-transform: uppercase; font-weight: 700;">${st.first_name} ${st.last_name}</strong>
                </td>
                <td style="width: 32%; padding: 2px 4px; vertical-align: top; text-align: left;">
                  Grade: <strong style="text-transform: uppercase; font-weight: 700;">${studentReport.reportGradeDisplay}</strong>
                </td>
                <td style="width: 22%; padding: 2px 4px; vertical-align: top; text-align: left; line-height: 1.4;">
                  <div>YEAR: <strong style="font-weight: 700;">${yearDisplay}</strong></div>
                  <div>TERM: <strong style="font-weight: 700;">${termDisplay}</strong></div>
                </td>
              </tr>
            </table>

            <div style="margin: 4px 0 12px 0;">
              <div style="border-top: 1.5px solid #198A00; height: 0; margin-bottom: 2px;"></div>
              <div style="border-top: 1px solid #EF7D00; height: 0;"></div>
            </div>

            <table data-main-marks-table="true" style="width: ${layout.tableWidthPct}%; margin: 0 auto 14px auto; border: 1px solid #4f81bd; border-collapse: collapse; table-layout: fixed;">
              <colgroup>
                ${colgroupHtml}
              </colgroup>
              <thead>
                <tr style="background: #ffffff; border-bottom: 1px solid #4f81bd; font-family: ${serifFont}; font-size: ${layout.tableHeaderPx}px; font-weight: 700; font-style: italic; color: #000000;">
                  <th style="width: ${subjectWidthPct}%; padding: 6px 10px 9px 10px; text-align: left; vertical-align: bottom; border-right: 1px solid #4f81bd; line-height: 1.3;">SUBJECT</th>
                  ${headersHtml}
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
                ${
                  studentReport.showTotalRow !== false
                    ? `<tr style="border-top: 1px solid #4f81bd; border-bottom: 1px solid #d1d5db; background: ${totalRowBg};">
                  <td style="padding: ${subjectCellPad}; border-right: 1px solid #4f81bd; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${layout.subjectFontPt}pt; font-weight: 700; font-style: italic; line-height: ${layout.tableLineHeight}; color: #000000; text-align: left;">TOTAL</td>
                  ${totalCellsHtml}
                </tr>`
                    : ''
                }
              </tbody>
            </table>

            <div style="padding: 0 8px; font-family: ${serifFont}; font-size: ${layout.commentsFontPx}px; line-height: 1.4; color: #000000;">
              <div style="margin-bottom: 8px;">
                <strong style="font-weight: 700;">Teachers’ Comment:</strong> <span>${studentReport.teacherComment}</span>
              </div>
              <div style="margin-bottom: 8px;">
                <strong style="font-weight: 700;">Headteachers:</strong> <span>${studentReport.headComment}</span>
              </div>
              <div style="margin-bottom: 8px;">
                <strong style="font-weight: 700;">Performance:</strong>
                <span style="color: #dc2626; font-weight: 400; margin-left: 10px;">${hasMarks ? `${studentReport.reportPerformancePct}%` : '—'}</span>
              </div>
              <div style="margin-bottom: 10px;">
                <strong style="color: #dc2626; text-decoration: underline; font-size: ${layout.pointsFontPx}px; font-weight: 700;">Points:&nbsp;&nbsp;${hasMarks ? studentReport.reportTotalPoints : 'Pending'}</strong>
              </div>

              <div style="margin-top: 4px;">
                <div style="font-family: ${serifFont}; font-size: ${layout.gradingTitlePx}px; font-weight: 700; text-transform: uppercase; color: #000000; margin-bottom: 4px; padding-left: 4px;">GRADING SCALE</div>
                <table class="report-grading-scale-table" style="width: ${layout.gradingTableWidthPx}px; max-width: 100%; border-collapse: collapse; table-layout: fixed; font-family: ${sansFont}; border-top: 3px solid #198A00;">
                  <colgroup>
                    <col style="width: 54%;" />
                    <col style="width: 46%;" />
                  </colgroup>
                  <tbody>
                    ${gradingRowsHtml}
                  </tbody>
                </table>
              </div>

              <p style="margin: 14px 0 0 0; font-family: ${sansFont}; font-style: italic; font-size: ${layout.noteFontPx}px; color: #198A00;">
                ${studentReport.reportTotalNote}
              </p>
            </div>
          </div>
        `;
      })
      .join('\n');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${bundleTitle} - ${schoolName}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background: #ffffff;
      margin: 0;
      padding: 0;
      color: #000000;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .report-sheet {
      max-width: 794px;
      margin: 0 auto;
      background: #ffffff;
      padding: ${baseLayout.pageMarginMm}mm;
      border: none;
      border-radius: 0;
      box-shadow: none;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .page-break {
      page-break-after: always;
      break-after: page;
    }
    @media print {
      @page {
        size: A4 portrait;
        margin: ${baseLayout.pageMarginMm}mm;
      }
      body {
        background: white !important;
        padding: 0 !important;
      }
      .report-sheet {
        max-width: 100% !important;
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      .page-break {
        page-break-after: always !important;
        break-after: page !important;
      }
      .report-sheet:last-child {
        page-break-after: auto !important;
        break-after: auto !important;
      }
    }
  </style>
</head>
<body>
  <div style="max-width: 794px; margin: 0 auto;">
    ${cardsHtml}
  </div>
</body>
</html>`;
  };

  // 1. Single PDF Download: Current Student (full-width print layout so phone screens never clip the card)
  const handleDownloadSingle = async () => {
    if (!activeStudent) return;
    const safeTerm = term.replace(/\s+/g, '_');
    const safeName = `${activeStudent.first_name}_${activeStudent.last_name}`.replace(/\s+/g, '_');
    const filename = `Report_Card_${safeName}_${safeTerm}.pdf`;

    setIsGeneratingPdf(true);
    setNotification(`Generating high-resolution PDF report card for ${activeStudent.first_name} ${activeStudent.last_name}...`);

    try {
      const html = generateReportCardsHtml([activeStudent], `Official Report Card - ${activeStudent.first_name} ${activeStudent.last_name}`);
      await downloadHtmlReportCardsAsPdf([html], filename, undefined, activeLayout.pageMarginMm);
      logResultDownloadEvent({
        user: currentUser,
        role: currentRole,
        action: 'single_pdf',
        target_label: `${activeStudent.first_name} ${activeStudent.last_name} (${activeStudent.class_name || ''})`,
        target_class_id: activeStudent.class_id ?? null,
        term,
        record_count: 1,
      });
      setNotification(`Downloaded PDF report card for ${activeStudent.first_name} ${activeStudent.last_name}.`);
    } catch (err) {
      console.error('PDF generation error:', err);
      setNotification('Error generating PDF report card. Please try again.');
    } finally {
      setIsGeneratingPdf(false);
      setTimeout(() => setNotification(null), 3500);
    }
  };

  // 2. Multi PDF Download: All Students in Current Class Batch
  const handleDownloadClassMulti = async () => {
    if (filteredStudents.length === 0) return;
    const targetClass = classes.find((c) => c.class_id === selectedClassId);
    const className = targetClass ? `${targetClass.class_name}_${targetClass.section}`.replace(/\s+/g, '_') : 'Class_Batch';
    const safeTerm = term.replace(/\s+/g, '_');
    const filename = `Batch_Report_Cards_${className}_${safeTerm}_(${filteredStudents.length}_Learners).pdf`;

    setIsGeneratingPdf(true);
    setNotification(`Compiling class batch PDF report cards (0/${filteredStudents.length})...`);

    try {
      const cardsHtmls = filteredStudents.map((st) => generateReportCardsHtml([st], `Report Card - ${st.first_name} ${st.last_name}`));
      await downloadHtmlReportCardsAsPdf(
        cardsHtmls,
        filename,
        (cur, total) => {
          setNotification(`Compiling class batch PDF: ${cur} of ${total} report cards rendered...`);
        },
        activeLayout.pageMarginMm
      );
      logResultDownloadEvent({
        user: currentUser,
        role: currentRole,
        action: 'batch_pdf',
        target_label: `${targetClass ? `${targetClass.class_name} ${targetClass.section}` : 'Class Batch'} (${filteredStudents.length} learners)`,
        target_class_id: selectedClassId,
        term,
        record_count: filteredStudents.length,
      });
      setNotification(`Downloaded class batch PDF bundle containing ${filteredStudents.length} learner report cards.`);
    } catch (err) {
      console.error('Class batch PDF error:', err);
      setNotification('Error generating batch PDF. Please retry.');
    } finally {
      setIsGeneratingPdf(false);
      setTimeout(() => setNotification(null), 4000);
    }
  };

  // 3. Multi PDF Download: All School Students
  const handleDownloadSchoolMulti = async () => {
    if (students.length === 0) return;
    const safeTerm = term.replace(/\s+/g, '_');
    const filename = `Complete_School_Report_Cards_${safeTerm}_(${students.length}_Learners).pdf`;

    setIsGeneratingPdf(true);
    setNotification(`Compiling complete school PDF registry (0/${students.length})...`);

    try {
      const cardsHtmls = students.map((st) => generateReportCardsHtml([st], `Report Card - ${st.first_name} ${st.last_name}`));
      await downloadHtmlReportCardsAsPdf(
        cardsHtmls,
        filename,
        (cur, total) => {
          setNotification(`Compiling all school PDF: ${cur} of ${total} report cards rendered...`);
        },
        activeLayout.pageMarginMm
      );
      logResultDownloadEvent({
        user: currentUser,
        role: currentRole,
        action: 'batch_pdf',
        target_label: `Complete School Batch (${students.length} learners)`,
        term,
        record_count: students.length,
      });
      setNotification(`Downloaded complete school registry PDF bundle (${students.length} students).`);
    } catch (err) {
      console.error('All school PDF error:', err);
      setNotification('Error generating all school PDF. Please retry.');
    } finally {
      setIsGeneratingPdf(false);
      setTimeout(() => setNotification(null), 4000);
    }
  };

  // Single Print
  const handlePrintSingle = () => {
    if (activeStudent) {
      logResultDownloadEvent({
        user: currentUser,
        role: currentRole,
        action: 'print',
        target_label: `${activeStudent.first_name} ${activeStudent.last_name} (${activeStudent.class_name || ''})`,
        target_class_id: activeStudent.class_id ?? null,
        term,
        record_count: 1,
      });
    }
    window.print();
  };

  // Export Entered Results Spreadsheet (.csv)
  const handleExportResultsSpreadsheet = () => {
    const res = exportDetailedEnteredResultsCsv({
      classId: selectedClassId,
      term,
      classes,
      students,
      assessmentCols: assessmentColumns,
    });
    if (res.rowCount === 0) {
      setNotification(`No entered results found yet for ${term}.`);
      setTimeout(() => setNotification(null), 3500);
      return;
    }
    const targetClass = classes.find((c) => c.class_id === selectedClassId);
    logResultDownloadEvent({
      user: currentUser,
      role: currentRole,
      action: 'csv_export',
      target_label: `${targetClass ? `${targetClass.class_name} ${targetClass.section}` : 'Class'} Results CSV`,
      target_class_id: selectedClassId,
      term,
      record_count: res.rowCount,
    });
    setNotification(`Exported ${res.filename} (${res.rowCount} entered subject results).`);
    setTimeout(() => setNotification(null), 3500);
  };

  if (isReadOnly && resultLock.locked_for_learners) {
    return (
      <div className="bg-white rounded-2xl border-2 border-amber-200 p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-4">
        <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">
          Results Pending Headteacher / Admin Authorization
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          {resultLock.locked_reason || 'Terminal examination scores and report cards are withheld until officially authorized and released by the Headteacher or School Administrator.'}
        </p>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        )}
      </div>
    );
  }

  if (!activeStudent) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-4">
        <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <Users className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">No Enrolled Pupils Found</h3>
        <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          Enroll at least one pupil or adjust your class filter before previewing or editing terminal report cards.
        </p>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2 shadow-xs print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* TOP COMMAND BAR: Filters + Interactive Mode Toggle + Download Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4 print:hidden">
        {/* Row 1: Title & Mode Toggle */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-xs shrink-0"
                  title="Exit Results Preview & Return"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back / Exit</span>
                </button>
              )}
              <span className="p-1.5 bg-indigo-50 text-indigo-700 rounded-lg">
                <FileText className="w-4 h-4" />
              </span>
              <h2 className="font-bold text-slate-900 text-base">
                Results Preview &amp; Live In-Place Editor
              </h2>
              <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] font-mono font-bold rounded-full">
                WYSIWYG
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              View official scholastic cards exactly as they print, and edit marks, test scores, and remarks directly on the document in real time.
            </p>
          </div>

          {/* Mode Switcher Pill */}
          <div className="flex items-center gap-2 shrink-0">
            {!isReadOnly && (
              <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-100 text-xs shadow-2xs">
                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    mode === 'edit'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Interactive Edit Mode</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('preview')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    mode === 'preview'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Print Preview Mode</span>
                </button>
              </div>
            )}

            {/* Live Auto-Save Pill */}
            {!isReadOnly && mode === 'edit' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800">
                <span className={`w-2 h-2 rounded-full ${autoSaveStatus === 'saving' ? 'bg-amber-500 animate-ping' : 'bg-emerald-500'}`} />
                <span>
                  {autoSaveStatus === 'saving' ? 'Saving...' : `Saved (${lastSavedTime})`}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Selectors & Navigation Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs">
          {/* Class, Term & Student Selectors */}
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 w-full">
            {/* Class Selector */}
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-slate-400 font-medium shrink-0">Cohort:</span>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500 max-w-full"
              >
                <option value="all">All School Classes</option>
                {classes.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} · {c.section}
                  </option>
                ))}
              </select>
            </div>

            {/* Year & Term Selector */}
            <div className="flex items-center gap-1 min-w-0">
              <YearTermSelector
                value={term}
                onChange={setTerm}
                compact
                selectClassName="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500 max-w-full"
              />
            </div>

            {/* Student Selector Dropdown with Next / Prev */}
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-300 rounded-lg p-0.5 max-w-full min-w-0">
              <button
                type="button"
                onClick={handlePrevStudent}
                className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded cursor-pointer shrink-0"
                title="Previous Learner (Left Arrow)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(Number(e.target.value))}
                className="px-2 py-1 bg-transparent text-slate-900 font-bold focus:outline-none cursor-pointer min-w-0 max-w-[200px] sm:max-w-xs truncate"
              >
                {filteredStudents.map((s, idx) => (
                  <option key={s.student_id} value={s.student_id}>
                    #{idx + 1}: {s.first_name} {s.last_name} ({s.admission_no})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleNextStudent}
                className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded cursor-pointer shrink-0"
                title="Next Learner (Right Arrow)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Row 3: GRADING POLICY BAR (GLOBAL AUTO OR LOCAL REPORT OVERRIDE) */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
              <Award className="w-3.5 h-3.5 text-emerald-600" />
              <span>Grading Policy:</span>
            </span>
            <select
              value={localPolicyId}
              onChange={(e) => setLocalPolicyId(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500 max-w-xs"
              title="Use the Global policy configured for each class range, or apply any Grading Policy locally for this report session"
            >
              <option value="">Follow Global Policy (Auto by Class Range)</option>
              {gradingPolicies.map((p) => (
                <option key={p.policy_id} value={p.policy_id}>
                  {p.name} ({p.apply_scope === 'global' ? 'Global' : 'Local Preset'})
                </option>
              ))}
            </select>
            <span
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                localPolicyId
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {localPolicyId ? (
                <>
                  <FileText className="w-3 h-3" />
                  <span>Local Override: {report.appliedGradingPolicy?.name || 'Local Policy'}</span>
                </>
              ) : (
                <>
                  <Globe className="w-3 h-3" />
                  <span>Active Global: {report.appliedGradingPolicy?.name || 'School Default'}</span>
                </>
              )}
            </span>
          </div>

          {localPolicyId && isAdminLayoutEditor && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const updated = dbStore.applyGradingPolicyGlobally(localPolicyId, 'class_range');
                  if (updated) {
                    setLocalPolicyId('');
                    refresh();
                    setNotification(`Applied "${updated.name}" globally for its class range.`);
                    setTimeout(() => setNotification(null), 3500);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-bold cursor-pointer transition"
              >
                <Globe className="w-3 h-3" />
                <span>Apply Policy Globally</span>
              </button>
              <button
                type="button"
                onClick={() => setLocalPolicyId('')}
                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold cursor-pointer"
              >
                Reset to Global
              </button>
            </div>
          )}
        </div>

        {/* Row 4: MULTI & SINGLE DOWNLOAD CONTROLS BAR */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 p-3 rounded-xl">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Download className="w-4 h-4 text-indigo-600" />
            <span>Report Card Downloads:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* SINGLE DOWNLOAD PDF BUTTON */}
            <button
              type="button"
              onClick={handleDownloadSingle}
              disabled={isGeneratingPdf}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              title="Download high-resolution official PDF document for the active learner"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
              ) : (
                <Download className="w-3.5 h-3.5 text-indigo-600" />
              )}
              <span>Download PDF Single (Active Learner)</span>
            </button>

            {/* MULTI DOWNLOAD: CLASS BATCH PDF */}
            <button
              type="button"
              onClick={handleDownloadClassMulti}
              disabled={isGeneratingPdf}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              title="Download multi-page PDF bundle with page breaks for all learners in this class"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              ) : (
                <Users className="w-3.5 h-3.5" />
              )}
              <span>Download PDF Class Batch ({filteredStudents.length})</span>
            </button>

            {/* MULTI DOWNLOAD: COMPLETE SCHOOL PDF */}
            <button
              type="button"
              onClick={handleDownloadSchoolMulti}
              disabled={isGeneratingPdf}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              title="Download complete multi-page PDF document bundle for the entire school registry"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              ) : (
                <Building2 className="w-3.5 h-3.5" />
              )}
              <span>Download PDF All School ({students.length})</span>
            </button>

            {/* PRINT BUTTON */}
            <button
              type="button"
              onClick={handlePrintSingle}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              title="Open browser print / PDF dialog"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Sheet</span>
            </button>

            {!isReadOnly && (
              <button
                type="button"
                onClick={handleExportResultsSpreadsheet}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                title="Download Excel-compatible CSV spreadsheet of all results entered"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Export Results (.csv)</span>
              </button>
            )}

            {/* ADMIN FONT & TABLE SIZE CUSTOMIZER BUTTON */}
            {isAdminLayoutEditor && (
              <button
                type="button"
                onClick={() => setShowLayoutControls((prev) => !prev)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                  showLayoutControls
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200'
                }`}
                title="Adjust font sizes and table dimensions for every component on the report card"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Font &amp; Table Sizes</span>
              </button>
            )}

            {/* ASSESSMENT ROWS (TEST 1, TEST 2) & MARKS CALCULATION CRITERIA BUTTON */}
            {canConfigureCriteria ? (
              <button
                type="button"
                onClick={() => setShowCriteriaControls((prev) => !prev)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                  showCriteriaControls
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                }`}
                title="Choose how marks are calculated and manage tests or report card columns"
              >
                <ListPlus className="w-3.5 h-3.5" />
                <span>Marks Rules &amp; Tests ({assessmentColumns.length})</span>
              </button>
            ) : effectiveRole === 'teacher' ? (
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200"
                title="Only administrators or teachers granted 'Add & Remove Report Card Rows' permission by Admin can add or remove rows"
              >
                <Lock className="w-3 h-3 text-slate-400" />
                <span>Rows Locked by Admin</span>
              </span>
            ) : null}
          </div>
        </div>

        {/* Dynamic @page margin override for live print */}
        <style>{`@media print { @page { size: portrait; margin: ${activeLayout.pageMarginMm}mm; } }`}</style>

        {/* Admin Font & Table Sizing Panel */}
        {isAdminLayoutEditor && showLayoutControls && (
          <div className="pt-3 border-t border-slate-200">
            <ReportCardLayoutControls
              variant="light"
              activeTerm={term}
              classId={activeClassScopeId}
              availableClasses={classes}
              onChange={refresh}
            />
          </div>
        )}

        {/* Assessment Rows & Marks Criteria Panel */}
        {canConfigureCriteria && showCriteriaControls && (
          <div className="pt-3 border-t border-slate-200">
            <AssessmentRowsAndCriteriaPanel
              variant="light"
              activeTerm={term}
              availableClasses={classes}
              defaultClassId={
                activeStudent?.class_id ??
                (selectedClassId !== 'all' ? Number(selectedClassId) : undefined)
              }
              onClose={() => setShowCriteriaControls(false)}
              onChanged={refresh}
            />
          </div>
        )}
      </div>

      {/* THE LIVE REPORT CARD SHEET CONTAINER */}
      <div className="bg-slate-100 px-2 pb-4 pt-1 sm:px-6 sm:pb-6 sm:pt-1 rounded-2xl border border-slate-200 overflow-x-auto max-w-full print:bg-white print:p-0 print:border-none print:rounded-none">
        {isTeacherTermLocked && (
          <div className="max-w-4xl mx-auto mb-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2 print:hidden">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Results Locked for {term}:</strong> Teachers cannot edit marks for {term} until an administrator unlocks this term.
            </span>
          </div>
        )}

        {(() => {
          const { termDisplay, yearDisplay } = extractLiveTermAndYear(
            term,
            activeStudentSchool.academic_year || systemInfo.academic_year || '2026'
          );
          const hasMarks = report.subjects.some((s) => s.hasScore || s.didNotSit || s.hasAnyTestDns);
          const addressLine = activeStudentSchool.address || systemInfo.address || '';
          const contactLine = activeStudentSchool.phone || systemInfo.phone || '';
          const logoUrl = activeStudentSchool.logo_url || systemInfo.logo_url;
          const schoolTitle = activeStudentSchool.school_name || systemInfo.school_name || 'RYN ACADEMY';
          const totalRowBlue = report.subjects.length % 2 === 0;
          const serifFont = `'Times New Roman', Times, Georgia, serif`;
          const sansFont = `Arial, Helvetica, sans-serif`;
          const layout = activeLayout;
          const logoColWidth = Math.max(76, layout.logoSizePx + 22);
          const fallbackCrestSize = Math.max(40, layout.logoSizePx - 8);
          const subjectCellPad = `${layout.tableRowPadTopPx}px 12px ${layout.tableRowPadBottomPx}px 10px`;
          const scoreCellPad = `${layout.tableRowPadTopPx}px 8px ${layout.tableRowPadBottomPx}px 8px`;
          const subRowSubjectPad = `${Math.max(2, layout.tableRowPadTopPx - 2)}px 12px ${Math.max(2, layout.tableRowPadBottomPx - 4)}px 22px`;
          const subRowScorePad = `${Math.max(2, layout.tableRowPadTopPx - 2)}px 8px ${Math.max(2, layout.tableRowPadBottomPx - 4)}px 8px`;
          const subRowFontPt = Math.max(7.5, layout.subjectFontPt - 2);
          const subRowScoreFontPt = Math.max(7.5, layout.scoreFontPt - 1.5);
          const gradingLabelPad = `${layout.gradingRowPadTopPx}px 12px ${layout.gradingRowPadBottomPx}px 10px`;
          const gradingRangePad = `${layout.gradingRowPadTopPx}px 8px ${layout.gradingRowPadBottomPx}px 8px`;
          const gradingRangeFontPt = Math.max(8, layout.gradingFontPt - 0.5);
          const reportColumns: ReportCardColumnConfig[] =
            report.reportColumns || dbStore.getReportCardColumns(term, activeClassScopeId);
          const { subjectWidthPct, colWidthPcts } = getReportTableColumnWidths(reportColumns);
          const totalColIdx = getReportColumnTotalIndex(reportColumns, assessmentColumns);
          const reportColTargetIds = new Set(
            reportColumns.filter((c) => c.kind === 'assessment').map((c) => c.col_id || c.id)
          );

          const handleToggleDNS = (subjectName: string, currentDNS: boolean) => {
            if (!activeStudent || isReadOnly || isTeacherTermLocked) return;
            if (effectiveRole === 'teacher' && !isSubjectAssignedToTeacher(activeStudent.class_id, subjectName)) {
              setNotification(`Permission Denied: You are only permitted to enter marks for classes and subjects assigned to you.`);
              setTimeout(() => setNotification(null), 3500);
              return;
            }
            setAutoSaveStatus('saving');
            const currentSub = report.subjects.find((s) => s.subject.toUpperCase() === subjectName.toUpperCase());
            const preservedScores: Record<string, number | null> = {};
            assessmentColumns.forEach((c) => {
              const v = currentSub?.assessmentValues[c.id];
              preservedScores[c.id] = typeof v === 'number' ? v : null;
            });
            dbStore.autoSaveStudentSubjectMark({
              student_id: activeStudent.student_id,
              subject_name: subjectName,
              term,
              final_score: currentDNS ? (currentSub?.marksNumeric ?? null) : 0,
              did_not_sit: !currentDNS,
              assessment_dns: currentSub?.assessmentDns || {},
              assessment_scores: preservedScores,
            });
            setAutoSaveStatus('saved');
            setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
            refresh();
          };

          const handleToggleTestDNS = (
            subjectName: string,
            colKey: string,
            currentTestDns: boolean,
            isPrimaryReport: boolean
          ) => {
            if (!activeStudent || isReadOnly || isTeacherTermLocked) return;
            if (effectiveRole === 'teacher' && !isSubjectAssignedToTeacher(activeStudent.class_id, subjectName)) {
              setNotification(`Permission Denied: You are only permitted to enter marks for classes and subjects assigned to you.`);
              setTimeout(() => setNotification(null), 3500);
              return;
            }
            setAutoSaveStatus('saving');

            const currentSub = report.subjects.find((s) => s.subject.toUpperCase() === subjectName.toUpperCase());
            const nextDns: Record<string, boolean> = { ...(currentSub?.assessmentDns || {}) };
            const updatedAssessments: Record<string, number | null> = {};
            assessmentColumns.forEach((c) => {
              const v = currentSub?.assessmentValues[c.id];
              updatedAssessments[c.id] = typeof v === 'number' ? v : null;
            });
            if (currentSub?.continuousAssessmentPct !== null && currentSub?.continuousAssessmentPct !== undefined) {
              updatedAssessments.ca_pct = currentSub.continuousAssessmentPct;
            }
            if (isPrimaryReport && currentSub?.endOfTermPrimary150 !== null && currentSub?.endOfTermPrimary150 !== undefined) {
              updatedAssessments.end_of_term_150 = currentSub.endOfTermPrimary150;
            } else if (!isPrimaryReport && currentSub?.marksNumeric !== null && currentSub?.marksNumeric !== undefined) {
              updatedAssessments.end_of_term = currentSub.marksNumeric;
            }

            const markDnsOn = !currentTestDns;
            if (colKey === 'ca_pct') {
              if (markDnsOn) {
                nextDns.ca_pct = true;
                updatedAssessments.ca_pct = null;
                assessmentColumns.filter((c) => !isEndOfTermColumn(c)).forEach((c) => {
                  nextDns[c.id] = true;
                  updatedAssessments[c.id] = null;
                });
              } else {
                delete nextDns.ca_pct;
                assessmentColumns.filter((c) => !isEndOfTermColumn(c)).forEach((c) => {
                  delete nextDns[c.id];
                });
              }
            } else if (colKey === 'end_of_term') {
              if (markDnsOn) {
                nextDns.end_of_term = true;
                updatedAssessments.end_of_term = null;
                updatedAssessments.end_of_term_150 = null;
                assessmentColumns.filter(isEndOfTermColumn).forEach((c) => {
                  nextDns[c.id] = true;
                  updatedAssessments[c.id] = null;
                });
              } else {
                delete nextDns.end_of_term;
                assessmentColumns.filter(isEndOfTermColumn).forEach((c) => {
                  delete nextDns[c.id];
                });
              }
            } else {
              const matchedCol = assessmentColumns.find((c) => c.id === colKey);
              const colIsEot = matchedCol ? isEndOfTermColumn(matchedCol) : false;
              if (markDnsOn) {
                nextDns[colKey] = true;
                updatedAssessments[colKey] = null;
                if (colIsEot) {
                  nextDns.end_of_term = true;
                  updatedAssessments.end_of_term = null;
                  updatedAssessments.end_of_term_150 = null;
                }
              } else {
                delete nextDns[colKey];
                if (colIsEot) {
                  delete nextDns.end_of_term;
                } else {
                  delete nextDns.ca_pct;
                }
              }
            }

            const computed = computeSubjectMarksFromCriteria(
              updatedAssessments,
              assessmentColumns,
              report.marksCriteria,
              { isPrimary: isPrimaryReport, assessmentDns: nextDns }
            );
            const hasAnyDns = Object.values(nextDns).some(Boolean);

            if (computed.caPct === null && computed.eotPct === null && computed.finalScore === null && !hasAnyDns) {
              dbStore.deleteStudentSubjectMark(activeStudent.student_id, subjectName, term);
            } else {
              updatedAssessments.ca_pct = computed.caPct;
              if (isPrimaryReport) {
                updatedAssessments.end_of_term_150 = computed.endOfTermPrimary150;
              }
              dbStore.autoSaveStudentSubjectMark({
                student_id: activeStudent.student_id,
                subject_name: subjectName,
                term,
                final_score: computed.finalScore,
                did_not_sit: false,
                assessment_dns: nextDns,
                assessment_scores: updatedAssessments,
              });
            }

            setAutoSaveStatus('saved');
            setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
            refresh();
          };

          return (
            <div className="w-[794px] min-w-[794px] print:w-full print:min-w-0 print:max-w-full mx-auto bg-white shadow-md border-0 overflow-hidden print:border-none print:shadow-none print:rounded-none">
              <div
                className="bg-white print:p-0 text-[#000000] printable-report-sheet report-sheet primary-report-sheet"
                style={
                  {
                    padding: `${layout.pageMarginMm}mm`,
                    fontFamily: serifFont,
                    color: '#000000',
                    '--report-main-table-width': `${layout.tableWidthPct}%`,
                    '--report-grading-table-width': `${layout.gradingTableWidthPx}px`,
                  } as React.CSSProperties
                }
              >
                {/* Subtle Zambian National Ribbon Accent */}
                <table
                  style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', marginBottom: '8px' }}
                  aria-hidden="true"
                >
                  <tbody>
                    <tr>
                      <td style={{ width: '70%', height: '4px', backgroundColor: '#198A00', padding: 0 }} />
                      <td style={{ width: '10%', height: '4px', backgroundColor: '#DE2010', padding: 0 }} />
                      <td style={{ width: '10%', height: '4px', backgroundColor: '#000000', padding: 0 }} />
                      <td style={{ width: '10%', height: '4px', backgroundColor: '#EF7D00', padding: 0 }} />
                    </tr>
                  </tbody>
                </table>

                {/* Top Centered Header */}
                <div className="text-center">
                  <table
                    className="report-header-table w-full border-collapse"
                    style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}
                  >
                    <tbody>
                      <tr>
                        <td style={{ width: `${logoColWidth}px`, verticalAlign: 'middle', textAlign: 'center', padding: '0 6px 0 0' }}>
                          {logoUrl ? (
                            <img
                              src={logoUrl}
                              alt="School Crest"
                              width={layout.logoSizePx}
                              height={layout.logoSizePx}
                              className="object-contain mx-auto block"
                              style={{
                                width: `${layout.logoSizePx}px`,
                                height: `${layout.logoSizePx}px`,
                                maxWidth: `${layout.logoSizePx + 8}px`,
                                maxHeight: `${layout.logoSizePx}px`,
                              }}
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div
                              className="border border-[#1e3a8a] bg-[#eff6ff] text-[#1e3a8a] flex items-center justify-center font-bold mx-auto"
                              style={{
                                width: `${fallbackCrestSize}px`,
                                height: `${fallbackCrestSize}px`,
                                fontSize: `${Math.round(fallbackCrestSize * 0.36)}px`,
                                fontFamily: serifFont,
                              }}
                            >
                              {schoolTitle.charAt(0)}
                            </div>
                          )}
                        </td>
                        <td style={{ verticalAlign: 'middle', textAlign: 'center', padding: '0 8px' }}>
                          <h1
                            className="uppercase m-0"
                            style={{
                              fontFamily: serifFont,
                              fontSize: `${layout.schoolNamePx}px`,
                              fontWeight: 700,
                              color: '#0f2a68',
                              letterSpacing: '0.015em',
                              lineHeight: 1.18,
                              margin: 0,
                            }}
                          >
                            {schoolTitle}
                          </h1>
                        </td>
                        <td style={{ width: `${logoColWidth}px`, verticalAlign: 'middle', textAlign: 'center', padding: '0 0 0 6px' }}>
                          {activeStudent?.passport_photo_url ? (
                            <img
                              src={activeStudent.passport_photo_url}
                              alt={`${activeStudent.first_name} ${activeStudent.last_name}`}
                              width={54}
                              height={70}
                              className="object-cover mx-auto block"
                              style={{
                                width: '54px',
                                height: '70px',
                                border: '1px solid #4f81bd',
                                borderRadius: '4px',
                              }}
                            />
                          ) : null}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {addressLine && (
                    <p
                      className="m-0"
                      style={{
                        fontFamily: serifFont,
                        fontSize: `${layout.addressContactPx}px`,
                        fontWeight: 500,
                        lineHeight: 1.3,
                        color: '#2563eb',
                        marginTop: '3px',
                      }}
                    >
                      {addressLine}
                    </p>
                  )}
                  {contactLine && (
                    <p
                      className="m-0"
                      style={{
                        fontFamily: serifFont,
                        fontSize: `${layout.addressContactPx}px`,
                        fontWeight: 400,
                        lineHeight: 1.3,
                        color: '#000000',
                        marginTop: '1px',
                      }}
                    >
                      Contact: {contactLine}
                    </p>
                  )}
                  <p
                    className="m-0"
                    style={{
                      fontFamily: serifFont,
                      fontSize: `${layout.sectionTitlePx}px`,
                      fontWeight: 700,
                      textDecoration: 'underline',
                      lineHeight: 1.35,
                      color: '#000000',
                      marginTop: '3px',
                    }}
                  >
                    {report.reportSectionTitle}
                  </p>
                  <h2
                    className="m-0"
                    style={{
                      fontFamily: serifFont,
                      fontSize: `${layout.reportTitlePx}px`,
                      fontWeight: 700,
                      lineHeight: 1.25,
                      color: '#000000',
                      textShadow: '0px 1px 2px rgba(0, 0, 0, 0.20)',
                      marginTop: '6px',
                      marginBottom: '10px',
                    }}
                  >
                    Report Card
                  </h2>
                </div>

                {/* Single Top Zambian Green Rule */}
                <div style={{ borderTop: '1.5px solid #198A00', height: 0, marginBottom: '10px' }} />

                {/* Metadata Row */}
                <table
                  className="w-full border-collapse"
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontFamily: sansFont,
                    fontSize: `${layout.metaFontPx}px`,
                    color: '#000000',
                  }}
                >
                  <tbody>
                    <tr>
                      <td style={{ width: '46%', padding: '2px 4px', verticalAlign: 'top', textAlign: 'left' }}>
                        <span>Child&apos;s Name: </span>
                        <strong className="uppercase" style={{ fontWeight: 700 }}>
                          {activeStudent?.first_name} {activeStudent?.last_name}
                        </strong>
                      </td>
                      <td style={{ width: '32%', padding: '2px 4px', verticalAlign: 'top', textAlign: 'left' }}>
                        <span>Grade: </span>
                        <strong className="uppercase" style={{ fontWeight: 700 }}>
                          {report.reportGradeDisplay}
                        </strong>
                      </td>
                      <td style={{ width: '22%', padding: '2px 4px', verticalAlign: 'top', textAlign: 'left', lineHeight: 1.4 }}>
                        <div>
                          <span>YEAR: </span>
                          <strong style={{ fontWeight: 700 }}>{yearDisplay}</strong>
                        </div>
                        <div>
                          <span>TERM: </span>
                          <strong style={{ fontWeight: 700 }}>{termDisplay}</strong>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Bottom Double Zambian Green & Copper-Orange Rule */}
                <div style={{ marginTop: '4px', marginBottom: '12px' }}>
                  <div style={{ borderTop: '1.5px solid #198A00', height: 0, marginBottom: '2px' }} />
                  <div style={{ borderTop: '1px solid #EF7D00', height: 0 }} />
                </div>

                {!isReadOnly && !isTeacherTermLocked && mode === 'edit' && (
                  <div className="mb-3 p-2.5 bg-indigo-50 border border-indigo-200 rounded-lg text-indigo-900 font-sans text-xs flex items-center justify-between print:hidden">
                    <div className="flex items-center gap-2">
                      <Edit3 className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>
                        <strong>Live Report Card Editor:</strong>{' '}
                        {report.isRawScale
                          ? 'Enter raw marks directly below (kept exactly as entered with no conversion).'
                          : `Enter Continuous Assessment (%) and End of Term (shown out of ${
                              resolveReportScaleMax(report.isPrimary, report.marksCriteria) ??
                              (report.isPrimary ? 150 : 100)
                            }) directly below.`}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded border border-indigo-300">
                      {report.isRawScale
                        ? report.marksCriteria.total_basis === 'all_subjects'
                          ? 'ALL SUBJECTS RAW SUM'
                          : `BEST ${report.marksCriteria.best_subjects_count} RAW SUM`
                        : report.marksCriteria.total_basis === 'all_subjects'
                        ? 'ALL SUBJECTS TOTAL'
                        : `BEST ${report.marksCriteria.best_subjects_count} = ${
                            report.marksCriteria.best_subjects_count *
                            (resolveReportScaleMax(report.isPrimary, report.marksCriteria) ??
                              (report.isPrimary ? 150 : 100))
                          } PTS`}
                    </span>
                  </div>
                )}

                {/* Dynamic Results Table */}
                <div style={{ marginBottom: '14px' }}>
                  <table
                    data-main-marks-table="true"
                    data-marks-grid="true"
                    className="border-collapse"
                    style={{
                      border: '1px solid #4f81bd',
                      width: `${layout.tableWidthPct}%`,
                      margin: '0 auto',
                      borderCollapse: 'collapse',
                      tableLayout: 'fixed',
                    }}
                  >
                    <colgroup>
                      <col style={{ width: `${subjectWidthPct}%` }} />
                      {colWidthPcts.map((w, wIdx) => (
                        <col key={wIdx} style={{ width: `${w}%` }} />
                      ))}
                    </colgroup>
                    <thead>
                      <tr
                        style={{
                          backgroundColor: '#ffffff',
                          borderBottom: '1px solid #4f81bd',
                          fontFamily: serifFont,
                          fontSize: `${layout.tableHeaderPx}px`,
                          fontWeight: 700,
                          fontStyle: 'italic',
                          color: '#000000',
                        }}
                      >
                        <th
                          className="text-left align-bottom"
                          style={{
                            width: `${subjectWidthPct}%`,
                            padding: '6px 10px 9px 10px',
                            borderRight: '1px solid #4f81bd',
                            lineHeight: 1.3,
                          }}
                        >
                          SUBJECT
                        </th>
                        {reportColumns.map((col, cIdx) => {
                          const w = colWidthPcts[cIdx] ?? 24;
                          return (
                            <th
                              key={col.id}
                              className="text-center align-bottom"
                              style={{
                                width: `${w}%`,
                                padding: '6px 8px 9px 8px',
                                lineHeight: 1.3,
                              }}
                            >
                              <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                                {mode === 'edit' && !isReadOnly && !isTeacherTermLocked && canConfigureCriteria && cIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      dbStore.moveReportCardColumn(cIdx, cIdx - 1, term, activeClassScopeId);
                                      refresh();
                                    }}
                                    className="px-0.5 text-indigo-500 hover:text-indigo-700 font-sans not-italic cursor-pointer print:hidden shrink-0"
                                    title={`Move "${col.label}" left`}
                                  >
                                    &larr;
                                  </button>
                                )}
                                <span>
                                  {col.label === 'CONTINUOUS ASSESSMENT' ? (
                                    <>
                                      CONTINUOUS
                                      <br />
                                      ASSESSMENT
                                    </>
                                  ) : (
                                    col.label
                                  )}
                                </span>
                                {mode === 'edit' && !isReadOnly && !isTeacherTermLocked && canConfigureCriteria && cIdx < reportColumns.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      dbStore.moveReportCardColumn(cIdx, cIdx + 1, term, activeClassScopeId);
                                      refresh();
                                    }}
                                    className="px-0.5 text-indigo-500 hover:text-indigo-700 font-sans not-italic cursor-pointer print:hidden shrink-0"
                                    title={`Move "${col.label}" right`}
                                  >
                                    &rarr;
                                  </button>
                                )}
                                {mode === 'edit' && !isReadOnly && !isTeacherTermLocked && canConfigureCriteria && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      dbStore.removeReportCardColumn(col.id, term, activeClassScopeId);
                                      setNotification(`Removed "${col.label}" column for this class in ${term}.`);
                                      setTimeout(() => setNotification(null), 2500);
                                      refresh();
                                    }}
                                    className="p-0.5 text-rose-400 hover:text-rose-600 rounded cursor-pointer print:hidden shrink-0"
                                    title={`Remove "${col.label}" column for this class`}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {report.subjects.map((sub, idx) => {
                        const isDNS = sub.didNotSit;
                        const isSubjectAllowed = isSubjectAssignedToTeacher(activeStudent?.class_id, sub.subject);
                        const canEditRow = mode === 'edit' && !isReadOnly && !isTeacherTermLocked && isSubjectAllowed;
                        const rowBg = idx % 2 === 0 ? '#d2edf9' : '#ffffff';
                        const visibleBreakdown = sub.breakdownRows.filter(
                          (br) => !reportColTargetIds.has(br.id)
                        );

                        return (
                          <React.Fragment key={idx}>
                            <tr
                              style={{
                                backgroundColor: rowBg,
                                borderBottom: '1px solid #d1d5db',
                              }}
                            >
                              <td
                                className="text-left"
                                style={{
                                  padding: subjectCellPad,
                                  borderRight: '1px solid #4f81bd',
                                  borderBottom: '1px solid #d1d5db',
                                  verticalAlign: 'middle',
                                  fontFamily: sansFont,
                                  fontSize: `${layout.subjectFontPt}pt`,
                                  fontWeight: 700,
                                  fontStyle: 'italic',
                                  lineHeight: layout.tableLineHeight,
                                  color: '#005a87',
                                  whiteSpace: 'normal',
                                  wordBreak: 'normal',
                                  overflowWrap: 'break-word',
                                }}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="min-w-0 flex-1 break-words">{sub.primaryDisplayName}</span>
                                  <div className="flex items-center gap-1.5 shrink-0 print:hidden">
                                    {canEditRow && (
                                      <label
                                        className="flex items-center gap-1 text-[10px] font-sans font-normal not-italic text-slate-500 cursor-pointer"
                                        title="Mark entire subject Did Not Sit"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={isDNS}
                                          onChange={() => handleToggleDNS(sub.subject, isDNS)}
                                          className="rounded border-slate-300 text-rose-600 w-3 h-3 cursor-pointer"
                                        />
                                        <span className={isDNS ? 'text-rose-600 font-bold' : ''}>All DNS</span>
                                      </label>
                                    )}
                                    {mode === 'edit' && !isReadOnly && !isTeacherTermLocked && canConfigureCriteria && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          dbStore.removeReportSubjectRowForTerm(term, sub.subject, activeClassScopeId);
                                          setNotification(`Removed "${sub.primaryDisplayName}" row for ${term}.`);
                                          setTimeout(() => setNotification(null), 2500);
                                          refresh();
                                        }}
                                        className="p-0.5 text-rose-400 hover:text-rose-600 rounded cursor-pointer"
                                        title={`Remove ${sub.primaryDisplayName} row from ${term} report card`}
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </td>
                              {reportColumns.map((col) => {
                                const displayCell = getReportColumnDisplayCell(
                                  col,
                                  sub,
                                  report.isPrimary,
                                  assessmentColumns
                                );
                                const matchedCol =
                                  col.kind === 'assessment'
                                    ? assessmentColumns.find(
                                        (a) =>
                                          a.id === (col.col_id || col.id) ||
                                          a.label.toUpperCase() === col.label.toUpperCase()
                                      )
                                    : undefined;
                                const targetColId = matchedCol?.id || col.col_id || col.id;
                                const colDnsKey =
                                  col.kind === 'ca_summary'
                                    ? 'ca_pct'
                                    : col.kind === 'eot_summary'
                                    ? 'end_of_term'
                                    : targetColId;
                                const colSpecificDns =
                                  col.kind === 'ca_summary'
                                    ? Boolean(sub.isCaDns && !isDNS)
                                    : col.kind === 'eot_summary'
                                    ? Boolean(sub.isEotDns && !isDNS)
                                    : Boolean(sub.assessmentDns?.[targetColId]);
                                const isColDns = isDNS || displayCell.isDns;
                                const endMax = report.isRawScale ? 1000 : report.isPrimary ? 150 : 100;
                                const endRaw = report.isPrimary && !report.isRawScale ? sub.endOfTermPrimary150 : sub.marksNumeric;
                                const rawColVal = sub.assessmentValues?.[targetColId];
                                const numericColVal = typeof rawColVal === 'number' ? rawColVal : '';

                                return (
                                  <td
                                    key={col.id}
                                    className="text-center"
                                    style={{
                                      padding: scoreCellPad,
                                      borderBottom: '1px solid #d1d5db',
                                      verticalAlign: 'middle',
                                      fontFamily: sansFont,
                                      fontSize: `${layout.scoreFontPt}pt`,
                                      fontWeight: col.kind === 'ca_summary' && !isColDns ? 600 : 700,
                                      lineHeight: layout.tableLineHeight,
                                      color: isColDns
                                        ? '#be123c'
                                        : col.kind === 'ca_summary'
                                        ? '#3f4894'
                                        : '#4b2c85',
                                    }}
                                  >
                                    {canEditRow ? (
                                      <>
                                        <div className="flex flex-col items-center gap-0.5 print:hidden">
                                          {isColDns ? (
                                            <span className="text-rose-600 font-bold text-xs px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200">
                                              DNS
                                            </span>
                                          ) : col.kind === 'ca_summary' ? (
                                            <div className="inline-flex items-center gap-0.5">
                                              <input
                                                type="number"
                                                min="0"
                                                max={report.isRawScale ? 1000 : 100}
                                                placeholder="-"
                                                data-mark-entry="score"
                                                onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                                value={
                                                  report.isRawScale
                                                    ? (sub.continuousAssessmentRaw ?? sub.continuousAssessmentPct ?? '')
                                                    : (sub.continuousAssessmentPct ?? '')
                                                }
                                                onChange={(e) =>
                                                  handleUnifiedScoreChange(
                                                    sub.subject,
                                                    'ca_pct',
                                                    e.target.value === '' ? null : Number(e.target.value),
                                                    report.isPrimary
                                                  )
                                                }
                                                className="w-14 text-center py-0.5 px-1 bg-white border border-indigo-300 rounded font-semibold text-[#3f4894] focus:outline-none focus:border-indigo-500 text-xs"
                                              />
                                              {!report.isRawScale && <span className="text-xs">%</span>}
                                            </div>
                                          ) : col.kind === 'eot_summary' ? (
                                            <input
                                              type="number"
                                              min="0"
                                              max={endMax}
                                              placeholder="—"
                                              data-mark-entry="score"
                                              onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                              value={endRaw ?? ''}
                                              onChange={(e) =>
                                                handleUnifiedScoreChange(
                                                  sub.subject,
                                                  'end_of_term',
                                                  e.target.value === '' ? null : Number(e.target.value),
                                                  report.isPrimary
                                                )
                                              }
                                              className="w-16 text-center py-0.5 px-1 bg-white border-2 border-indigo-400 rounded font-bold text-[#4b2c85] focus:outline-none focus:border-indigo-600 text-xs"
                                            />
                                          ) : (
                                            <div className="inline-flex items-center gap-0.5">
                                              <input
                                                type="number"
                                                min="0"
                                                max={matchedCol?.max_marks || 100}
                                                step="0.5"
                                                placeholder="—"
                                                data-mark-entry="score"
                                                onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                                value={numericColVal}
                                                onChange={(e) =>
                                                  handleBreakdownScoreChange(
                                                    sub.subject,
                                                    targetColId,
                                                    e.target.value === '' ? null : Number(e.target.value),
                                                    matchedCol?.max_marks || 100,
                                                    report.isPrimary
                                                  )
                                                }
                                                className="w-14 text-center py-0.5 px-1 bg-white border border-indigo-300 rounded font-bold text-[#4b2c85] focus:outline-none focus:border-indigo-600 text-xs"
                                              />
                                              {matchedCol && (
                                                <span className="text-[10px] text-slate-500 font-sans font-normal">
                                                  /{matchedCol.max_marks}
                                                </span>
                                              )}
                                            </div>
                                          )}
                                          {!isDNS && (
                                            <label
                                              className="inline-flex items-center gap-1 text-[9px] font-sans font-medium not-italic text-slate-500 cursor-pointer"
                                              title={`Mark only ${col.label} as Did Not Sit`}
                                            >
                                              <input
                                                type="checkbox"
                                                checked={colSpecificDns}
                                                onChange={() =>
                                                  handleToggleTestDNS(
                                                    sub.subject,
                                                    colDnsKey,
                                                    colSpecificDns,
                                                    report.isPrimary
                                                  )
                                                }
                                                className="rounded border-slate-300 text-rose-600 w-2.5 h-2.5 cursor-pointer"
                                              />
                                              <span className={colSpecificDns ? 'text-rose-600 font-bold' : ''}>
                                                DNS
                                              </span>
                                            </label>
                                          )}
                                        </div>
                                        <span className="hidden print:inline">{displayCell.text}</span>
                                      </>
                                    ) : (
                                      displayCell.text
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                            {report.marksCriteria.show_assessment_rows_on_report &&
                              !isDNS &&
                              visibleBreakdown.map((br) => (
                                <tr
                                  key={`${idx}-${br.id}`}
                                  style={{
                                    backgroundColor: idx % 2 === 0 ? '#eef7fc' : '#f8fafc',
                                    borderBottom: '1px solid #e2e8f0',
                                  }}
                                >
                                  <td
                                    className="text-left"
                                    style={{
                                      padding: subRowSubjectPad,
                                      borderRight: '1px solid #4f81bd',
                                      borderBottom: '1px solid #e2e8f0',
                                      verticalAlign: 'middle',
                                      fontFamily: sansFont,
                                      fontSize: `${subRowFontPt}pt`,
                                      fontWeight: 600,
                                      lineHeight: layout.tableLineHeight,
                                      color: '#334155',
                                    }}
                                  >
                                    <div className="flex items-center justify-between gap-1.5">
                                      <span>
                                        &#8627; {br.label}{' '}
                                        <span style={{ color: '#64748b', fontWeight: 400 }}>
                                          (Max {br.maxMarks})
                                        </span>
                                      </span>
                                      {mode === 'edit' && !isReadOnly && !isTeacherTermLocked && canConfigureCriteria && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            dbStore.removeAssessmentColumn(br.id, term);
                                            setNotification(`Removed "${br.label}" test row for ${term}.`);
                                            setTimeout(() => setNotification(null), 2500);
                                            refresh();
                                          }}
                                          className="p-0.5 text-rose-400 hover:text-rose-600 rounded cursor-pointer print:hidden shrink-0"
                                          title={`Remove "${br.label}" test row for ${term}`}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                  {reportColumns.map((col, cIdx) => {
                                    const belongsHere =
                                      (col.kind === 'ca_summary' && br.category === 'ca') ||
                                      (col.kind === 'eot_summary' && br.category === 'end_of_term') ||
                                      (col.kind === 'assessment' && (col.col_id || col.id) === br.id) ||
                                      (cIdx === 0 &&
                                        !reportColumns.some(
                                          (rc) =>
                                            (rc.kind === 'ca_summary' && br.category === 'ca') ||
                                            (rc.kind === 'eot_summary' && br.category === 'end_of_term')
                                        ));
                                    return (
                                      <td
                                        key={col.id}
                                        className="text-center"
                                        style={{
                                          padding: subRowScorePad,
                                          borderBottom: '1px solid #e2e8f0',
                                          verticalAlign: 'middle',
                                          fontFamily: sansFont,
                                          fontSize: `${subRowScoreFontPt}pt`,
                                          fontWeight: br.didNotSit ? 700 : 600,
                                          lineHeight: layout.tableLineHeight,
                                          color: br.didNotSit ? '#be123c' : '#475569',
                                        }}
                                      >
                                        {belongsHere ? (
                                          canEditRow ? (
                                            <>
                                              <div className="inline-flex items-center gap-1.5 print:hidden">
                                                {br.didNotSit ? (
                                                  <span className="text-rose-600 font-bold text-[10px]">DNS</span>
                                                ) : (
                                                  <div className="inline-flex items-center gap-0.5">
                                                    <input
                                                      type="number"
                                                      min="0"
                                                      max={br.maxMarks}
                                                      step="0.5"
                                                      placeholder="—"
                                                      data-mark-entry="score"
                                                      onKeyDown={(e) => handleMarkInputEnter(e, 'score')}
                                                      value={br.score ?? ''}
                                                      onChange={(e) =>
                                                        handleBreakdownScoreChange(
                                                          sub.subject,
                                                          br.id,
                                                          e.target.value === '' ? null : Number(e.target.value),
                                                          br.maxMarks,
                                                          report.isPrimary
                                                        )
                                                      }
                                                      className="w-14 text-center py-0.5 px-1 bg-white border border-slate-300 rounded text-[11px] font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
                                                    />
                                                    <span className="text-[10px] text-slate-500 font-sans">
                                                      /{br.maxMarks}
                                                    </span>
                                                  </div>
                                                )}
                                                <label className="inline-flex items-center gap-0.5 text-[9px] text-slate-500 cursor-pointer">
                                                  <input
                                                    type="checkbox"
                                                    checked={br.didNotSit}
                                                    onChange={() =>
                                                      handleToggleTestDNS(
                                                        sub.subject,
                                                        br.id,
                                                        br.didNotSit,
                                                        report.isPrimary
                                                      )
                                                    }
                                                    className="rounded border-slate-300 text-rose-600 w-2.5 h-2.5 cursor-pointer"
                                                  />
                                                  <span className={br.didNotSit ? 'text-rose-600 font-bold' : ''}>
                                                    DNS
                                                  </span>
                                                </label>
                                              </div>
                                              <span className="hidden print:inline">
                                                {br.didNotSit
                                                  ? 'DNS'
                                                  : br.score !== null
                                                  ? report.isRawScale
                                                    ? String(br.score)
                                                    : br.category === 'ca'
                                                    ? `${br.score}/${br.maxMarks} (${br.pct}%)`
                                                    : `${br.score}/${br.maxMarks}`
                                                  : '—'}
                                              </span>
                                            </>
                                          ) : br.didNotSit ? (
                                            'DNS'
                                          ) : br.score !== null ? (
                                            report.isRawScale ? (
                                              String(br.score)
                                            ) : br.category === 'ca' ? (
                                              `${br.score}/${br.maxMarks} (${br.pct}%)`
                                            ) : (
                                              `${br.score}/${br.maxMarks}`
                                            )
                                          ) : (
                                            '—'
                                          )
                                        ) : null}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                          </React.Fragment>
                        );
                      })}
                      {report.showTotalRow !== false && (
                        <tr
                          style={{
                            borderTop: '1px solid #4f81bd',
                            borderBottom: '1px solid #d1d5db',
                            backgroundColor: totalRowBlue ? '#d2edf9' : '#ffffff',
                          }}
                        >
                          <td
                            className="text-left uppercase"
                            style={{
                              padding: subjectCellPad,
                              borderRight: '1px solid #4f81bd',
                              borderBottom: '1px solid #d1d5db',
                              verticalAlign: 'middle',
                              fontFamily: sansFont,
                              fontSize: `${layout.subjectFontPt}pt`,
                              fontWeight: 700,
                              fontStyle: 'italic',
                              lineHeight: layout.tableLineHeight,
                              color: '#000000',
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span>TOTAL</span>
                              {mode === 'edit' && !isReadOnly && !isTeacherTermLocked && canConfigureCriteria && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    dbStore.setShowTotalRowForTerm(term, false, activeClassScopeId);
                                    setNotification(`Removed TOTAL row for this class in ${term}.`);
                                    setTimeout(() => setNotification(null), 2500);
                                    refresh();
                                  }}
                                  className="p-0.5 text-rose-400 hover:text-rose-600 rounded cursor-pointer print:hidden shrink-0"
                                  title={`Remove TOTAL row for this class (${term})`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                          {reportColumns.map((col, cIdx) => (
                            <td
                              key={col.id}
                              className={cIdx === totalColIdx ? 'text-center' : undefined}
                              style={{
                                padding: scoreCellPad,
                                borderBottom: '1px solid #d1d5db',
                                verticalAlign: 'middle',
                                ...(cIdx === totalColIdx
                                  ? {
                                      fontFamily: sansFont,
                                      fontSize: `${layout.scoreFontPt}pt`,
                                      fontWeight: 700,
                                      lineHeight: layout.tableLineHeight,
                                      color: '#000000',
                                    }
                                  : {}),
                              }}
                            >
                              {cIdx === totalColIdx ? (hasMarks ? report.reportTotalPoints : '—') : null}
                            </td>
                          ))}
                        </tr>
                      )}
                    </tbody>
                  </table>

                  {/* Inline Period Columns & Rows Controls (Admin or Teacher with Admin Permission) */}
                  {mode === 'edit' && !isReadOnly && !isTeacherTermLocked && canConfigureCriteria && (
                    <div
                      className="mt-2.5 mx-auto p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/60 font-sans text-[11px] space-y-2 print:hidden"
                      style={{ width: `${layout.tableWidthPct}%` }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-emerald-950">
                          Report Card Columns &amp; Rows ({activeStudent?.class_name ? `${activeStudent.class_name} · ` : ''}{term}):
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.restoreDefaultReportCardColumns(term, activeClassScopeId);
                              refresh();
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Default Columns</span>
                          </button>
                          {report.showTotalRow === false && (
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.setShowTotalRowForTerm(term, true, activeClassScopeId);
                                refresh();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Restore TOTAL Row</span>
                            </button>
                          )}
                          {((report.excludedReportSubjects && report.excludedReportSubjects.length > 0) || report.showTotalRow === false) && (
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.resetTermReportRowsConfig(term, activeClassScopeId);
                                refresh();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Restore Subject Rows</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Add / Remove Report Card Columns */}
                      <div className="flex flex-wrap items-center gap-1.5 pb-1.5 border-b border-emerald-200/70">
                        <span className="text-[10px] font-bold uppercase text-slate-600">Add Column:</span>
                        {!reportColumns.some((c) => c.kind === 'ca_summary') && (
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.addReportCardColumn(
                                { id: '__ca__', label: 'CONTINUOUS ASSESSMENT', kind: 'ca_summary' },
                                term,
                                activeClassScopeId
                              );
                              refresh();
                            }}
                            className="px-2 py-0.5 rounded bg-white hover:bg-indigo-50 border border-indigo-300 text-indigo-900 font-semibold cursor-pointer"
                          >
                            + CONTINUOUS ASSESSMENT
                          </button>
                        )}
                        {[
                          { label: 'TEST 1', max: 20, cat: 'ca' as const },
                          { label: 'TEST 2', max: 20, cat: 'ca' as const },
                          { label: 'MIDTERM', max: 30, cat: 'ca' as const },
                          { label: 'END OF TERM', max: 150, cat: 'end_of_term' as const },
                        ]
                          .filter((p) => !reportColumns.some((c) => c.label.toUpperCase() === p.label))
                          .map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                dbStore.ensureTestColumnAndAddToReport(
                                  preset.label,
                                  preset.max,
                                  preset.cat,
                                  term,
                                  activeClassScopeId
                                );
                                refresh();
                              }}
                              className="px-2 py-0.5 rounded bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-semibold cursor-pointer"
                            >
                              + {preset.label}
                            </button>
                          ))}
                        {!reportColumns.some((c) => c.kind === 'eot_summary') && (
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.addReportCardColumn(
                                { id: '__eot__', label: 'END OF TERM', kind: 'eot_summary' },
                                term,
                                activeClassScopeId
                              );
                              refresh();
                            }}
                            className="px-2 py-0.5 rounded bg-white hover:bg-indigo-50 border border-indigo-300 text-indigo-900 font-semibold cursor-pointer"
                          >
                            + END OF TERM SUMMARY
                          </button>
                        )}
                        {assessmentColumns
                          .filter(
                            (ac) =>
                              !reportColumns.some(
                                (rc) =>
                                  (rc.col_id && rc.col_id === ac.id) ||
                                  rc.id === ac.id ||
                                  rc.label.toUpperCase() === ac.label.toUpperCase()
                              )
                          )
                          .map((ac) => (
                            <button
                              key={ac.id}
                              type="button"
                              onClick={() => {
                                dbStore.addReportCardColumn(
                                  {
                                    id: ac.id,
                                    label: ac.label,
                                    kind: 'assessment',
                                    col_id: ac.id,
                                  },
                                  term,
                                  activeClassScopeId
                                );
                                refresh();
                              }}
                              className="px-2 py-0.5 rounded bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-semibold cursor-pointer"
                            >
                              + {ac.label}
                            </button>
                          ))}
                      </div>

                      {/* Quick-add Test Row */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase text-slate-600">Custom Test:</span>
                        <input
                          type="text"
                          placeholder="Custom test (e.g. TEST 3)"
                          value={quickTestLabel}
                          onChange={(e) => setQuickTestLabel(e.target.value)}
                          className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] w-36"
                        />
                        <select
                          value={quickTestCategory}
                          onChange={(e) => setQuickTestCategory(e.target.value as 'ca' | 'end_of_term')}
                          className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[11px]"
                        >
                          <option value="ca">C.A Test</option>
                          <option value="end_of_term">End of Term</option>
                        </select>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={quickTestMax}
                          onChange={(e) => setQuickTestMax(Number(e.target.value))}
                          className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[11px] w-14 text-center font-mono"
                          title="Max marks"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const label = quickTestLabel.trim();
                            if (!label) return;
                            dbStore.ensureTestColumnAndAddToReport(
                              label,
                              Math.max(1, Number(quickTestMax) || 20),
                              quickTestCategory,
                              term,
                              activeClassScopeId
                            );
                            setQuickTestLabel('');
                            refresh();
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add as Column</span>
                        </button>
                      </div>

                      {/* Quick-add / restore Subject Row */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-emerald-200/70">
                        <span className="text-[10px] font-bold uppercase text-slate-600">Add Subject Row:</span>
                        <input
                          type="text"
                          placeholder="Subject or test row name..."
                          value={quickSubjectLabel}
                          onChange={(e) => setQuickSubjectLabel(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && quickSubjectLabel.trim()) {
                              e.preventDefault();
                              dbStore.addReportSubjectRowForTerm(
                                term,
                                quickSubjectLabel.trim(),
                                activeStudent?.student_id,
                                activeClassScopeId
                              );
                              setQuickSubjectLabel('');
                              refresh();
                            }
                          }}
                          className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] w-44"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!quickSubjectLabel.trim()) return;
                            dbStore.addReportSubjectRowForTerm(
                              term,
                              quickSubjectLabel.trim(),
                              activeStudent?.student_id,
                              activeClassScopeId
                            );
                            setQuickSubjectLabel('');
                            refresh();
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Subject Row</span>
                        </button>
                        {report.excludedReportSubjects &&
                          report.excludedReportSubjects.map((subName) => (
                            <button
                              key={subName}
                              type="button"
                              onClick={() => {
                                dbStore.addReportSubjectRowForTerm(
                                  term,
                                  subName,
                                  activeStudent?.student_id,
                                  activeClassScopeId
                                );
                                refresh();
                              }}
                              className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[10px] font-semibold cursor-pointer"
                              title="Click to restore removed subject row"
                            >
                              + {subName}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Comments, Performance, Points & Grading Scale */}
                <div
                  style={{
                    padding: '0 8px',
                    fontFamily: serifFont,
                    fontSize: `${layout.commentsFontPx}px`,
                    lineHeight: 1.4,
                    color: '#000000',
                  }}
                >
                  <div style={{ marginBottom: '8px' }}>
                    <strong style={{ fontWeight: 700 }}>Teachers&rsquo; Comment:</strong>{' '}
                    <span>{generalTeacherComment || report.teacherComment}</span>
                  </div>
                  <div style={{ marginBottom: '8px' }}>
                    <strong style={{ fontWeight: 700 }}>Headteachers:</strong>{' '}
                    <span>{generalHeadComment || report.headComment}</span>
                  </div>
                  <div style={{ marginBottom: '8px' }}>
                    <strong style={{ fontWeight: 700 }}>Performance:</strong>
                    <span style={{ color: '#dc2626', fontWeight: 400, marginLeft: '10px' }}>
                      {hasMarks ? `${report.reportPerformancePct}%` : '—'}
                    </span>
                  </div>
                  <div style={{ marginBottom: '10px' }}>
                    <strong
                      style={{
                        color: '#dc2626',
                        fontSize: `${layout.pointsFontPx}px`,
                        fontWeight: 700,
                        textDecoration: 'underline',
                      }}
                    >
                      Points:&nbsp;&nbsp;{hasMarks ? report.reportTotalPoints : 'Pending'}
                    </strong>
                  </div>

                  <div style={{ marginTop: '4px' }}>
                    <div
                      className="uppercase"
                      style={{
                        fontFamily: serifFont,
                        fontSize: `${layout.gradingTitlePx}px`,
                        fontWeight: 700,
                        color: '#000000',
                        marginBottom: '4px',
                        paddingLeft: '4px',
                      }}
                    >
                      GRADING SCALE
                    </div>
                    <table
                      className="report-grading-scale-table border-collapse"
                      style={{
                        width: `${layout.gradingTableWidthPx}px`,
                        maxWidth: '100%',
                        borderCollapse: 'collapse',
                        tableLayout: 'fixed',
                        fontFamily: sansFont,
                        borderTop: '3px solid #198A00',
                      }}
                    >
                      <colgroup>
                        <col style={{ width: '54%' }} />
                        <col style={{ width: '46%' }} />
                      </colgroup>
                      <tbody>
                        {report.reportGradingScale.map((row, rIdx) => {
                          const bg = rIdx % 2 === 1 ? '#d9edd9' : '#ffffff';
                          const labelColor = rIdx === 0 ? '#6d3b9e' : '#2e7d32';
                          const rangeColor = rIdx === 1 ? '#1b5e20' : '#4b2c85';
                          const rangeWeight = rIdx === 0 ? 400 : 700;
                          return (
                            <tr
                              key={row.label}
                              style={{
                                backgroundColor: bg,
                                borderBottom: '1px solid #d1d5db',
                              }}
                            >
                              <td
                                style={{
                                  width: '54%',
                                  padding: gradingLabelPad,
                                  borderBottom: '1px solid #d1d5db',
                                  verticalAlign: 'middle',
                                  fontFamily: sansFont,
                                  fontSize: `${layout.gradingFontPt}pt`,
                                  lineHeight: layout.tableLineHeight,
                                  color: labelColor,
                                  fontWeight: 400,
                                  whiteSpace: 'normal',
                                  overflowWrap: 'break-word',
                                }}
                              >
                                {row.label}
                              </td>
                              <td
                                style={{
                                  width: '46%',
                                  padding: gradingRangePad,
                                  borderBottom: '1px solid #d1d5db',
                                  verticalAlign: 'middle',
                                  fontFamily: sansFont,
                                  fontSize: `${gradingRangeFontPt}pt`,
                                  lineHeight: layout.tableLineHeight,
                                  color: rangeColor,
                                  fontWeight: rangeWeight,
                                  textAlign: 'left',
                                }}
                              >
                                {row.range}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <p
                    className="m-0"
                    style={{
                      marginTop: '14px',
                      fontFamily: sansFont,
                      fontStyle: 'italic',
                      fontSize: `${layout.noteFontPx}px`,
                      color: '#198A00',
                    }}
                  >
                    {report.reportTotalNote}
                  </p>
                </div>

                {mode === 'edit' && !isReadOnly && (
                  <div className="mt-5 font-sans text-xs border border-indigo-200 rounded-lg p-3.5 bg-indigo-50/40 space-y-3 print:hidden">
                    <div>
                      <span className="font-bold text-slate-800 block mb-1">Edit Teachers&apos; Comment:</span>
                      <textarea
                        rows={2}
                        value={generalTeacherComment}
                        onChange={(e) => setGeneralTeacherComment(e.target.value)}
                        className="w-full p-2 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <span className="font-bold text-slate-800 block mb-1">Edit Headteachers Comment:</span>
                      <textarea
                        rows={2}
                        value={generalHeadComment}
                        onChange={(e) => setGeneralHeadComment(e.target.value)}
                        className="w-full p-2 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleSaveGeneralRemarks}
                        className="flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Comments</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* QUICK CLASS ROSTER STRIP (FOOTER) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3 print:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-600" />
            <h3 className="font-bold text-slate-900 text-xs">
              Quick Cohort Roster ({filteredStudents.length} Learners in {classes.find((c) => c.class_id === selectedClassId)?.class_name || 'Selected Group'})
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            Click any learner to switch report card preview &amp; editor
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {filteredStudents.map((st) => {
            const stReport = dbStore.getOfficialScholasticReport(
              st.student_id,
              term,
              localPolicyId ? { policyId: localPolicyId } : undefined
            );
            const isSelected = st.student_id === selectedStudentId;

            return (
              <button
                key={st.student_id}
                type="button"
                onClick={() => setSelectedStudentId(st.student_id)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-xs text-slate-900 truncate">
                  {st.first_name} {st.last_name}
                </div>
                <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">
                  {st.admission_no}
                </div>
                <div className="flex items-center justify-between mt-1 text-[11px] font-bold">
                  <span className={stReport.division === 'Pending' ? 'text-slate-400' : stReport.average >= 60 ? 'text-emerald-700' : 'text-amber-700'}>
                    {stReport.division === 'Pending' ? '—' : `${stReport.average}%`}
                  </span>
                  <span className="text-indigo-900 text-[10px] font-mono">
                    {stReport.division}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
