import { AssessmentColumn, OnlineExam, OnlineExamSubmission, SchoolClass, Student, SubjectScoreRecord } from '../types';
import { dbStore } from './dbStore';
import { isEndOfTermDns } from './marksCriteria';

export type CsvCell = string | number | boolean | null | undefined;

export function safeFileSlug(value: string): string {
  return String(value || 'export')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'export';
}

export function escapeCsvCell(value: CsvCell): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'YES' : 'NO';
  }
  let text = String(value);
  // Mitigate Excel formula injection on non-numeric strings starting with =, +, -, @, tab, or CR
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsvString(rows: CsvCell[][]): string {
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function triggerCsvDownload(filename: string, rows: CsvCell[][]): void {
  const csv = `\uFEFF${buildCsvString(rows)}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ClassMasterExportCell {
  score: number | null;
  did_not_sit: boolean;
  grade: string;
  points: number;
  standard: string;
}

export interface ClassMasterExportRow {
  student_id: number;
  student_name: string;
  admission_no: string;
  subjectScores: Record<string, ClassMasterExportCell>;
  totalMarks: number;
  average: number;
  overallGrade: string;
  best6Points: number;
  division: string;
}

export function exportClassMasterSpreadsheetCsv(params: {
  classLabel: string;
  term: string;
  subjectNames: string[];
  rows: ClassMasterExportRow[];
}): { filename: string; rowCount: number } {
  const { classLabel, term, subjectNames, rows } = params;
  const header: CsvCell[] = [
    '#',
    'Admission No',
    'Student Full Name',
    'Class',
    'Term',
    ...subjectNames,
    'Total Marks',
    'Average %',
    'Overall Grade',
    'Best 6 Points',
    'Division',
  ];

  const dataRows: CsvCell[][] = rows.map((row, idx) => {
    const subjectCells: CsvCell[] = subjectNames.map((subName) => {
      const cell = row.subjectScores[subName.toUpperCase()];
      if (!cell) return '';
      if (cell.did_not_sit) return 'DNS';
      return cell.score !== null && cell.score !== undefined ? cell.score : '';
    });

    const isPending = row.division === 'Pending';
    return [
      idx + 1,
      row.admission_no,
      row.student_name,
      classLabel,
      term,
      ...subjectCells,
      isPending ? '' : row.totalMarks,
      isPending ? '' : row.average,
      row.overallGrade === '—' ? '' : row.overallGrade,
      isPending ? '' : row.best6Points,
      row.division,
    ];
  });

  const filename = `Results_Class_Master_${safeFileSlug(classLabel)}_${safeFileSlug(term)}.csv`;
  triggerCsvDownload(filename, [header, ...dataRows]);
  return { filename, rowCount: dataRows.length };
}

export function exportDetailedEnteredResultsCsv(params: {
  classId: number | 'all';
  term: string;
  classes: SchoolClass[];
  students: Student[];
  assessmentCols: AssessmentColumn[];
}): { filename: string; rowCount: number } {
  const { classId, term, classes, students, assessmentCols } = params;
  const targetStudents =
    classId === 'all' ? students : students.filter((s) => s.class_id === classId);
  const allScores =
    classId === 'all'
      ? dbStore.getSubjectScores(term)
      : dbStore.getSubjectScores(term, classId);

  const studentMap = new Map<number, Student>();
  targetStudents.forEach((st) => studentMap.set(st.student_id, st));

  const classLabel =
    classId === 'all'
      ? 'All_Classes'
      : (() => {
          const cls = classes.find((c) => c.class_id === classId);
          return cls ? `${cls.class_name} ${cls.section}`.trim() : `Class_${classId}`;
        })();

  const header: CsvCell[] = [
    '#',
    'Admission No',
    'Student Full Name',
    'Class',
    'Term',
    'Subject',
    'Status',
    ...assessmentCols.map((c) => `${c.label} (${c.max_marks})`),
    'Final Marks (100)',
    'Grade',
    'Standard',
    'Teacher Comment',
  ];

  const hasEnteredData = (rec: SubjectScoreRecord): boolean => {
    if (rec.did_not_sit) return true;
    const dnsValues = Object.values(rec.assessment_dns || {});
    if (dnsValues.some(Boolean)) return true;
    const hasColScore = assessmentCols.some(
      (c) =>
        !rec.assessment_dns?.[c.id] &&
        rec.assessment_scores?.[c.id] !== null &&
        rec.assessment_scores?.[c.id] !== undefined
    );
    if (hasColScore) return true;
    return rec.final_score !== null && rec.final_score !== undefined;
  };

  const enteredRecords = allScores
    .filter((rec) => studentMap.has(rec.student_id) && hasEnteredData(rec))
    .sort((a, b) => {
      const stuA = studentMap.get(a.student_id);
      const stuB = studentMap.get(b.student_id);
      const clsCmp = `${stuA?.class_name || ''}`.localeCompare(`${stuB?.class_name || ''}`);
      if (clsCmp !== 0) return clsCmp;
      const admCmp = `${stuA?.admission_no || ''}`.localeCompare(`${stuB?.admission_no || ''}`);
      if (admCmp !== 0) return admCmp;
      return a.subject_name.localeCompare(b.subject_name);
    });

  const dataRows: CsvCell[][] = enteredRecords.map((rec, idx) => {
    const stu = studentMap.get(rec.student_id)!;
    const clsObj = classes.find((c) => c.class_id === stu.class_id);
    const stuClass = clsObj
      ? `${clsObj.class_name} ${clsObj.section}`.trim()
      : `${stu.class_name || ''} ${stu.section || ''}`.trim();
    const assessmentDns = rec.assessment_dns || {};
    const eotDns = rec.did_not_sit || isEndOfTermDns(assessmentCols, assessmentDns);

    const colCells: CsvCell[] = assessmentCols.map((col) => {
      if (rec.did_not_sit || assessmentDns[col.id]) return 'DNS';
      const val = rec.assessment_scores?.[col.id];
      return val !== null && val !== undefined ? val : '';
    });

    const hasAnyColNumeric =
      !rec.did_not_sit &&
      (assessmentCols.some(
        (c) =>
          !assessmentDns[c.id] &&
          rec.assessment_scores?.[c.id] !== null &&
          rec.assessment_scores?.[c.id] !== undefined
      ) ||
        (!eotDns &&
          rec.assessment_scores?.end_of_term_150 !== null &&
          rec.assessment_scores?.end_of_term_150 !== undefined) ||
        (!Object.values(assessmentDns).some(Boolean) &&
          rec.final_score !== undefined &&
          rec.final_score !== null));

    const finalScore = rec.did_not_sit
      ? 'DNS'
      : hasAnyColNumeric && rec.final_score !== null && rec.final_score !== undefined
      ? rec.final_score
      : '';

    const gradeInfo = rec.did_not_sit
      ? { grade: 'DNS', standard: 'DID NOT SIT' }
      : typeof finalScore === 'number'
      ? dbStore.convertScoreToGrade(finalScore)
      : { grade: rec.grade || '', standard: rec.standard || 'PENDING' };

    return [
      idx + 1,
      stu.admission_no,
      `${stu.first_name} ${stu.last_name}`.trim(),
      stuClass,
      term,
      rec.subject_name,
      rec.did_not_sit ? 'DNS' : 'Sat',
      ...colCells,
      finalScore,
      gradeInfo.grade === '—' ? '' : gradeInfo.grade,
      gradeInfo.standard,
      rec.teacher_comment || '',
    ];
  });

  const filename = `Results_Entered_Detailed_${safeFileSlug(classLabel)}_${safeFileSlug(term)}.csv`;
  if (dataRows.length === 0) {
    return { filename, rowCount: 0 };
  }
  triggerCsvDownload(filename, [header, ...dataRows]);
  return { filename, rowCount: dataRows.length };
}

export interface SingleSubjectExportRow {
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

export function exportSingleSubjectResultsCsv(params: {
  classLabel: string;
  subjectName: string;
  term: string;
  assessmentCols: AssessmentColumn[];
  rows: SingleSubjectExportRow[];
}): { filename: string; rowCount: number } {
  const { classLabel, subjectName, term, assessmentCols, rows } = params;
  const header: CsvCell[] = [
    '#',
    'Admission No',
    'Student Full Name',
    'Class',
    'Subject',
    'Term',
    'Status',
    ...assessmentCols.map((c) => `${c.label} (${c.max_marks})`),
    'Final Marks (100)',
    'Grade',
    'Standard',
    'Teacher Comment',
  ];

  const dataRows: CsvCell[][] = rows.map((row, idx) => {
    const colCells: CsvCell[] = assessmentCols.map((col) => {
      if (row.did_not_sit || row.assessment_dns[col.id]) return 'DNS';
      const val = row.assessment_scores[col.id];
      return val !== null && val !== undefined ? val : '';
    });

    return [
      idx + 1,
      row.admission_no,
      row.student_name,
      classLabel,
      subjectName,
      term,
      row.did_not_sit ? 'DNS' : 'Sat',
      ...colCells,
      row.did_not_sit ? 'DNS' : row.final_score !== null && row.final_score !== undefined ? row.final_score : '',
      row.grade === '—' ? '' : row.grade,
      row.standard,
      row.teacher_comment || '',
    ];
  });

  const filename = `Results_${safeFileSlug(subjectName)}_${safeFileSlug(classLabel)}_${safeFileSlug(term)}.csv`;
  triggerCsvDownload(filename, [header, ...dataRows]);
  return { filename, rowCount: dataRows.length };
}

export interface MultiSubjectExportRow {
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

export function exportMultiSubjectLearnerResultsCsv(params: {
  studentName: string;
  admissionNo: string;
  classLabel: string;
  term: string;
  assessmentCols: AssessmentColumn[];
  rows: MultiSubjectExportRow[];
}): { filename: string; rowCount: number } {
  const { studentName, admissionNo, classLabel, term, assessmentCols, rows } = params;
  const header: CsvCell[] = [
    '#',
    'Admission No',
    'Student Full Name',
    'Class',
    'Term',
    'Subject',
    'Type',
    'Status',
    ...assessmentCols.map((c) => `${c.label} (${c.max_marks})`),
    'Final Marks (100)',
    'Grade',
    'Standard',
    'Subject Remarks',
  ];

  const dataRows: CsvCell[][] = rows.map((row, idx) => {
    const colCells: CsvCell[] = assessmentCols.map((col) => {
      if (row.did_not_sit || row.assessment_dns[col.id]) return 'DNS';
      const val = row.assessment_scores[col.id];
      return val !== null && val !== undefined ? val : '';
    });

    return [
      idx + 1,
      admissionNo,
      studentName,
      classLabel,
      term,
      row.subject_name,
      row.is_elective ? 'Elective' : 'Core',
      row.did_not_sit ? 'DNS' : 'Sat',
      ...colCells,
      row.did_not_sit ? 'DNS' : row.final_score !== null && row.final_score !== undefined ? row.final_score : '',
      row.grade === '—' ? '' : row.grade,
      row.standard,
      row.teacher_comment || '',
    ];
  });

  const filename = `Results_Learner_${safeFileSlug(studentName)}_${safeFileSlug(term)}.csv`;
  triggerCsvDownload(filename, [header, ...dataRows]);
  return { filename, rowCount: dataRows.length };
}

export function exportCbtExamResultsCsv(params: {
  exam: OnlineExam;
  submissions: OnlineExamSubmission[];
}): { filename: string; rowCount: number } {
  const { exam, submissions } = params;
  const header: CsvCell[] = [
    '#',
    'Admission No',
    'Candidate Name',
    'Class',
    'Exam Title',
    'Subject',
    'Term',
    'Submitted At',
    'Score',
    'Total Marks',
    'Percentage %',
    'Result Status',
    'Marking Status',
    'Redo Status',
  ];

  const dataRows: CsvCell[][] = submissions.map((sub, idx) => {
    const passed = Number(sub.percentage) >= Number(exam.passing_percentage || 50);
    return [
      idx + 1,
      sub.admission_no,
      sub.student_name,
      sub.class_name || exam.class_name || '',
      exam.title,
      exam.subject,
      exam.term || '',
      sub.submitted_at,
      sub.total_score,
      exam.total_marks,
      sub.percentage,
      passed ? 'PASS' : 'NEEDS IMPROVEMENT',
      sub.status === 'marked' ? 'Marked' : 'Awaiting Grading',
      sub.redo_request_status && sub.redo_request_status !== 'none' ? sub.redo_request_status : '',
    ];
  });

  const filename = `CBT_Results_${safeFileSlug(exam.title)}_${safeFileSlug(exam.class_name || 'Class')}.csv`;
  triggerCsvDownload(filename, [header, ...dataRows]);
  return { filename, rowCount: dataRows.length };
}
