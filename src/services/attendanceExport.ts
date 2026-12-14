import {
  AttendanceRecord,
  AttendanceStatus,
  HrAttendanceRecord,
  HrAttendanceStatus,
  HrEmployee,
  SchoolClass,
  Student,
  SystemInfo,
} from '../types';
import { dbStore } from './dbStore';
import { CsvCell, safeFileSlug, triggerCsvDownload } from './resultsSpreadsheetExport';

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMonthLabel(monthIso: string): string {
  const [yrStr, moStr] = String(monthIso || '').split('-');
  const yr = Number(yrStr);
  const mo = Number(moStr);
  if (!Number.isFinite(yr) || !Number.isFinite(mo) || mo < 1 || mo > 12) {
    return monthIso || 'Current Month';
  }
  const dt = new Date(yr, mo - 1, 1);
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function chunkArray<T>(items: T[], firstPageSize: number, nextPageSize: number): T[][] {
  if (items.length === 0) return [[]];
  const pages: T[][] = [];
  pages.push(items.slice(0, firstPageSize));
  let idx = firstPageSize;
  while (idx < items.length) {
    pages.push(items.slice(idx, idx + nextPageSize));
    idx += nextPageSize;
  }
  return pages;
}

function getScopeStudents(
  students: Student[],
  classId: number | 'all',
  classes: SchoolClass[]
): { scopedStudents: Student[]; classLabel: string } {
  const activePool = students.filter(
    (s) => s.status !== 'graduated' && s.status !== 'withdrawn' && s.status !== 'transferred'
  );
  if (classId === 'all') {
    return {
      scopedStudents: [...activePool].sort((a, b) => {
        const clsCmp = `${a.class_name || ''}`.localeCompare(`${b.class_name || ''}`);
        if (clsCmp !== 0) return clsCmp;
        return `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`);
      }),
      classLabel: 'All Classes (School-Wide)',
    };
  }
  const clsObj = classes.find((c) => c.class_id === classId);
  const classLabel = clsObj
    ? `${clsObj.class_name}${clsObj.section ? ` (${clsObj.section})` : ''}`
    : `Class #${classId}`;
  return {
    scopedStudents: activePool
      .filter((s) => s.class_id === classId)
      .sort((a, b) => `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`)),
    classLabel,
  };
}

function buildPageShellHtml(params: {
  systemInfo: SystemInfo;
  reportTitle: string;
  reportSubtitle: string;
  metaPairs: Array<{ label: string; value: string }>;
  kpiBoxesHtml?: string;
  bodyHtml: string;
  pageNumber: number;
  totalPages: number;
  showSignatures?: boolean;
}): string {
  const {
    systemInfo,
    reportTitle,
    reportSubtitle,
    metaPairs,
    kpiBoxesHtml = '',
    bodyHtml,
    pageNumber,
    totalPages,
    showSignatures = false,
  } = params;

  const schoolName = systemInfo.school_name || 'RYN SCHOOL MANAGEMENT SYSTEM';
  const addressLine = systemInfo.address || '';
  const contactLine = systemInfo.phone || '';
  const logoUrl = systemInfo.logo_url || '';
  const generatedAt = new Date().toLocaleString();

  const logoHtml = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" alt="School Crest" width="54" height="54" style="width: 54px; height: 54px; object-fit: contain; display: block;" />`
    : `<div style="width: 48px; height: 48px; border: 1.5px solid #198A00; background: #ecfdf5; color: #198A00; font-weight: 700; font-size: 20px; line-height: 46px; text-align: center; border-radius: 6px;">${escapeHtml(
        schoolName.charAt(0).toUpperCase()
      )}</div>`;

  const metaCells = metaPairs
    .map(
      (m) => `
      <td style="padding: 4px 8px; vertical-align: top;">
        <div style="font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.04em;">${escapeHtml(
          m.label
        )}</div>
        <div style="font-size: 11px; color: #0f172a; font-weight: 700; margin-top: 1px;">${escapeHtml(
          m.value
        )}</div>
      </td>`
    )
    .join('');

  const signatureBlock = showSignatures
    ? `
      <table style="width: 100%; border-collapse: collapse; margin-top: 18px; table-layout: fixed;">
        <tr>
          <td style="width: 45%; padding-top: 22px; border-bottom: 1px solid #94a3b8;"></td>
          <td style="width: 10%;"></td>
          <td style="width: 45%; padding-top: 22px; border-bottom: 1px solid #94a3b8;"></td>
        </tr>
        <tr>
          <td style="padding-top: 4px; font-size: 9.5px; color: #475569; font-weight: 600;">Class Teacher / Register Officer</td>
          <td></td>
          <td style="padding-top: 4px; font-size: 9.5px; color: #475569; font-weight: 600;">Headteacher / Administration Stamp</td>
        </tr>
      </table>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(reportTitle)} - ${escapeHtml(schoolName)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: Arial, Helvetica, sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .report-sheet {
      width: 794px;
      margin: 0 auto;
      background: #ffffff;
      padding: 18px 22px;
    }
  </style>
</head>
<body>
  <div class="report-sheet">
    <!-- Subtle Zambian National Ribbon -->
    <table style="width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 10px;">
      <tr>
        <td style="width: 70%; height: 4px; background-color: #198A00; padding: 0;"></td>
        <td style="width: 10%; height: 4px; background-color: #DE2010; padding: 0;"></td>
        <td style="width: 10%; height: 4px; background-color: #000000; padding: 0;"></td>
        <td style="width: 10%; height: 4px; background-color: #EF7D00; padding: 0;"></td>
      </tr>
    </table>

    <!-- School Header -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 8px;">
      <tr>
        <td style="width: 64px; vertical-align: middle;">${logoHtml}</td>
        <td style="vertical-align: middle; padding-left: 10px;">
          <div style="font-size: 15px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.02em;">${escapeHtml(
            schoolName
          )}</div>
          ${
            addressLine || contactLine
              ? `<div style="font-size: 10px; color: #475569; margin-top: 2px;">${escapeHtml(
                  [addressLine, contactLine].filter(Boolean).join(' · ')
                )}</div>`
              : ''
          }
          <div style="font-size: 13px; font-weight: 800; color: #198A00; margin-top: 4px;">${escapeHtml(
            reportTitle
          )}</div>
          <div style="font-size: 10px; color: #334155; margin-top: 1px;">${escapeHtml(reportSubtitle)}</div>
        </td>
        <td style="width: 140px; text-align: right; vertical-align: top; font-size: 9px; color: #64748b;">
          <div style="font-weight: 700; color: #0f172a;">Page ${pageNumber} of ${totalPages}</div>
          <div style="margin-top: 2px;">Generated:</div>
          <div>${escapeHtml(generatedAt)}</div>
        </td>
      </tr>
    </table>

    <!-- Metadata Bar -->
    <table style="width: 100%; border-collapse: collapse; background: #f8fafc; border: 1px solid #e2e8f0; border-top: 2px solid #198A00; margin-bottom: 10px; table-layout: fixed;">
      <tr>${metaCells}</tr>
    </table>

    ${kpiBoxesHtml}
    ${bodyHtml}
    ${signatureBlock}
  </div>
</body>
</html>`;
}

function statusPillHtml(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized === 'present') {
    return '<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#dcfce7;color:#166534;font-weight:700;font-size:9px;text-transform:uppercase;">Present</span>';
  }
  if (normalized === 'absent') {
    return '<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#ffe4e6;color:#9f1239;font-weight:700;font-size:9px;text-transform:uppercase;">Absent</span>';
  }
  if (normalized === 'late') {
    return '<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#fef3c7;color:#92400e;font-weight:700;font-size:9px;text-transform:uppercase;">Late</span>';
  }
  if (normalized === 'excused') {
    return '<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:9px;text-transform:uppercase;">Excused</span>';
  }
  if (normalized === 'half_day') {
    return '<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#e0e7ff;color:#3730a3;font-weight:700;font-size:9px;text-transform:uppercase;">Half Day</span>';
  }
  if (normalized === 'on_leave') {
    return '<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#f3e8ff;color:#6b21a8;font-weight:700;font-size:9px;text-transform:uppercase;">On Leave</span>';
  }
  return '<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#f1f5f9;color:#475569;font-weight:700;font-size:9px;text-transform:uppercase;">Unmarked</span>';
}

// =============================================================================
// 1. STUDENT DAILY ATTENDANCE SUMMARY
// =============================================================================

export interface StudentDailyRow {
  student_id: number;
  admission_no: string;
  full_name: string;
  gender: string;
  class_label: string;
  status: AttendanceStatus | 'unmarked';
  remarks: string;
}

export interface StudentDailySummary {
  date: string;
  classLabel: string;
  totalStudents: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  unmarked: number;
  attendanceRatePct: number;
  rows: StudentDailyRow[];
}

export function buildStudentDailyAttendanceSummary(params: {
  date: string;
  classId: number | 'all';
  classes: SchoolClass[];
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  liveOverrides?: Record<number, { status: AttendanceStatus; remarks?: string }>;
}): StudentDailySummary {
  const { date, classId, classes, students, attendanceRecords, liveOverrides } = params;
  const { scopedStudents, classLabel } = getScopeStudents(students, classId, classes);
  const classMap = new Map<number, SchoolClass>();
  classes.forEach((c) => classMap.set(c.class_id, c));

  const dayMap = new Map<number, AttendanceRecord>();
  attendanceRecords
    .filter((a) => a.date === date)
    .forEach((a) => dayMap.set(Number(a.student_id), a));

  let present = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;
  let unmarked = 0;

  const rows: StudentDailyRow[] = scopedStudents.map((st) => {
    const override = liveOverrides?.[st.student_id];
    const saved = dayMap.get(Number(st.student_id));
    const status: AttendanceStatus | 'unmarked' = override?.status || saved?.status || 'unmarked';
    const remarks = override?.remarks ?? saved?.remarks ?? '';

    if (status === 'present') present++;
    else if (status === 'absent') absent++;
    else if (status === 'late') late++;
    else if (status === 'excused') excused++;
    else unmarked++;

    const cls = st.class_id ? classMap.get(st.class_id) : undefined;
    const stuClassLabel = cls
      ? `${cls.class_name}${cls.section ? ` (${cls.section})` : ''}`
      : `${st.class_name || ''} ${st.section ? `(${st.section})` : ''}`.trim() || 'Unassigned';

    return {
      student_id: st.student_id,
      admission_no: st.admission_no || '',
      full_name: `${st.first_name} ${st.last_name}`.trim(),
      gender: st.gender || '',
      class_label: stuClassLabel,
      status,
      remarks,
    };
  });

  const markedCount = present + absent + late + excused;
  const attendanceRatePct =
    markedCount > 0 ? Math.round(((present + late) / markedCount) * 100) : 0;

  return {
    date,
    classLabel,
    totalStudents: rows.length,
    present,
    absent,
    late,
    excused,
    unmarked,
    attendanceRatePct,
    rows,
  };
}

export function exportStudentDailyAttendanceCsv(params: {
  summary: StudentDailySummary;
  schoolName?: string;
  term?: string;
}): { filename: string; rowCount: number } {
  const { summary, schoolName = dbStore.getSystemInfo().school_name, term = dbStore.getCurrentTerm() } = params;
  const rows: CsvCell[][] = [
    ['DAILY STUDENT ATTENDANCE SUMMARY REPORT'],
    ['School', schoolName, 'Date', summary.date],
    ['Class / Scope', summary.classLabel, 'Academic Term', term],
    [
      'Total Learners',
      summary.totalStudents,
      'Present',
      summary.present,
      'Absent',
      summary.absent,
      'Late',
      summary.late,
      'Excused',
      summary.excused,
      'Unmarked',
      summary.unmarked,
      'Attendance Rate %',
      `${summary.attendanceRatePct}%`,
    ],
    [],
    ['#', 'Admission No', 'Learner Full Name', 'Gender', 'Class', 'Date', 'Status', 'Remarks / Excuse'],
    ...summary.rows.map((r, idx) => [
      idx + 1,
      r.admission_no,
      r.full_name,
      r.gender,
      r.class_label,
      summary.date,
      r.status.toUpperCase(),
      r.remarks,
    ]),
  ];

  const filename = `Daily_Attendance_Summary_${safeFileSlug(summary.classLabel)}_${safeFileSlug(summary.date)}.csv`;
  triggerCsvDownload(filename, rows);
  return { filename, rowCount: summary.rows.length };
}

export async function exportStudentDailyAttendancePdf(params: {
  summary: StudentDailySummary;
  systemInfo?: SystemInfo;
  term?: string;
}): Promise<{ filename: string; pageCount: number }> {
  const { summary, systemInfo = dbStore.getSystemInfo(), term = dbStore.getCurrentTerm() } = params;
  const pages = chunkArray(summary.rows, 25, 32);

  const kpiBoxesHtml = `
    <table style="width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; table-layout: fixed;">
      <tr>
        <td style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#475569;">Learners</div>
          <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${summary.totalStudents}</div>
        </td>
        <td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#065f46;">Present</div>
          <div style="font-size:15px;font-weight:800;color:#047857;margin-top:2px;">${summary.present}</div>
        </td>
        <td style="background:#fff1f2;border:1px solid #fecdd3;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#9f1239;">Absent</div>
          <div style="font-size:15px;font-weight:800;color:#be123c;margin-top:2px;">${summary.absent}</div>
        </td>
        <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#92400e;">Late</div>
          <div style="font-size:15px;font-weight:800;color:#b45309;margin-top:2px;">${summary.late}</div>
        </td>
        <td style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#1e40af;">Excused</div>
          <div style="font-size:15px;font-weight:800;color:#1d4ed8;margin-top:2px;">${summary.excused}</div>
        </td>
        <td style="background:#f0fdf4;border:1px solid #86efac;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#166534;">Rate %</div>
          <div style="font-size:15px;font-weight:800;color:#198A00;margin-top:2px;">${summary.attendanceRatePct}%</div>
        </td>
      </tr>
    </table>
  `;

  let runningIndex = 0;
  const htmlPages = pages.map((pageRows, pageIdx) => {
    const rowsHtml =
      pageRows.length === 0
        ? `<tr><td colspan="6" style="padding: 18px; text-align: center; color: #64748b; font-size: 11px;">No learners found for this selection.</td></tr>`
        : pageRows
            .map((r) => {
              runningIndex++;
              const bg = runningIndex % 2 === 0 ? '#f8fafc' : '#ffffff';
              return `
                <tr style="background:${bg}; border-bottom:1px solid #e2e8f0;">
                  <td style="padding:6px 8px;font-size:10px;color:#64748b;text-align:center;">${runningIndex}</td>
                  <td style="padding:6px 8px;font-size:10px;font-family:monospace;color:#334155;">${escapeHtml(r.admission_no)}</td>
                  <td style="padding:6px 8px;font-size:10.5px;font-weight:700;color:#0f172a;">${escapeHtml(r.full_name)}</td>
                  <td style="padding:6px 8px;font-size:10px;color:#334155;">${escapeHtml(r.class_label)}</td>
                  <td style="padding:6px 8px;text-align:center;">${statusPillHtml(r.status)}</td>
                  <td style="padding:6px 8px;font-size:10px;color:#475569;">${escapeHtml(r.remarks || '—')}</td>
                </tr>
              `;
            })
            .join('');

    const tableHtml = `
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; table-layout: fixed;">
        <thead>
          <tr style="background: #0f172a; color: #ffffff; font-size: 9.5px; text-transform: uppercase;">
            <th style="width: 34px; padding: 7px 6px; text-align: center;">#</th>
            <th style="width: 96px; padding: 7px 8px; text-align: left;">Admission No</th>
            <th style="width: 180px; padding: 7px 8px; text-align: left;">Learner Full Name</th>
            <th style="width: 130px; padding: 7px 8px; text-align: left;">Class</th>
            <th style="width: 82px; padding: 7px 8px; text-align: center;">Status</th>
            <th style="padding: 7px 8px; text-align: left;">Remarks / Excuse</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    return buildPageShellHtml({
      systemInfo,
      reportTitle: 'Daily Student Attendance Summary Report',
      reportSubtitle: `Official Roll Call Register for ${summary.date}`,
      metaPairs: [
        { label: 'Register Date', value: summary.date },
        { label: 'Class / Scope', value: summary.classLabel },
        { label: 'Academic Term', value: term },
        { label: 'Marked / Total', value: `${summary.totalStudents - summary.unmarked} / ${summary.totalStudents}` },
      ],
      kpiBoxesHtml: pageIdx === 0 ? kpiBoxesHtml : '',
      bodyHtml: tableHtml,
      pageNumber: pageIdx + 1,
      totalPages: pages.length,
      showSignatures: pageIdx === pages.length - 1,
    });
  });

  const filename = `Daily_Attendance_Summary_${safeFileSlug(summary.classLabel)}_${safeFileSlug(summary.date)}.pdf`;
  const { downloadHtmlReportCardsAsPdf } = await import('./pdfGenerator');
  await downloadHtmlReportCardsAsPdf(htmlPages, filename, undefined, 8);
  return { filename, pageCount: htmlPages.length };
}

// =============================================================================
// 2. STUDENT MONTHLY ATTENDANCE SUMMARY
// =============================================================================

export interface StudentMonthlyRow {
  student_id: number;
  admission_no: string;
  full_name: string;
  gender: string;
  class_label: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
  daysLogged: number;
  attendanceRatePct: number | null;
  dailyCodes: Record<string, string>;
}

export interface StudentMonthlyClassBreakdown {
  classLabel: string;
  learnersCount: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  ratePct: number | null;
}

export interface StudentMonthlySummary {
  month: string;
  monthLabel: string;
  classLabel: string;
  recordedDates: string[];
  totalStudents: number;
  recordedDaysCount: number;
  totalPresent: number;
  totalAbsent: number;
  totalLate: number;
  totalExcused: number;
  totalEntries: number;
  overallRatePct: number | null;
  rows: StudentMonthlyRow[];
  classBreakdown: StudentMonthlyClassBreakdown[];
}

function statusToShortCode(status: AttendanceStatus): string {
  switch (status) {
    case 'present':
      return 'P';
    case 'absent':
      return 'A';
    case 'late':
      return 'L';
    case 'excused':
      return 'E';
    default:
      return '-';
  }
}

export function buildStudentMonthlyAttendanceSummary(params: {
  month: string; // YYYY-MM
  classId: number | 'all';
  classes: SchoolClass[];
  students: Student[];
  attendanceRecords: AttendanceRecord[];
}): StudentMonthlySummary {
  const { month, classId, classes, students, attendanceRecords } = params;
  const { scopedStudents, classLabel } = getScopeStudents(students, classId, classes);
  const classMap = new Map<number, SchoolClass>();
  classes.forEach((c) => classMap.set(c.class_id, c));

  const studentIds = new Set(scopedStudents.map((s) => Number(s.student_id)));
  const monthRecords = attendanceRecords.filter(
    (a) => a.date.startsWith(month) && studentIds.has(Number(a.student_id))
  );

  const recordedDates = Array.from(new Set(monthRecords.map((a) => a.date))).sort();
  const byStudent = new Map<number, AttendanceRecord[]>();
  monthRecords.forEach((rec) => {
    const sid = Number(rec.student_id);
    const arr = byStudent.get(sid);
    if (arr) arr.push(rec);
    else byStudent.set(sid, [rec]);
  });

  let totalPresent = 0;
  let totalAbsent = 0;
  let totalLate = 0;
  let totalExcused = 0;
  const breakdownMap = new Map<string, { learners: number; p: number; a: number; l: number; e: number }>();

  const rows: StudentMonthlyRow[] = scopedStudents.map((st) => {
    const recs = byStudent.get(Number(st.student_id)) || [];
    const byDate = new Map<string, AttendanceStatus>();
    recs.forEach((r) => byDate.set(r.date, r.status));

    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;
    const dailyCodes: Record<string, string> = {};

    byDate.forEach((status, dt) => {
      dailyCodes[dt] = statusToShortCode(status);
      if (status === 'present') present++;
      else if (status === 'absent') absent++;
      else if (status === 'late') late++;
      else if (status === 'excused') excused++;
    });

    const daysLogged = byDate.size;
    const attendanceRatePct =
      daysLogged > 0 ? Math.round(((present + late) / daysLogged) * 100) : null;

    totalPresent += present;
    totalAbsent += absent;
    totalLate += late;
    totalExcused += excused;

    const cls = st.class_id ? classMap.get(st.class_id) : undefined;
    const stuClassLabel = cls
      ? `${cls.class_name}${cls.section ? ` (${cls.section})` : ''}`
      : `${st.class_name || ''} ${st.section ? `(${st.section})` : ''}`.trim() || 'Unassigned';

    const grp = breakdownMap.get(stuClassLabel) || { learners: 0, p: 0, a: 0, l: 0, e: 0 };
    grp.learners++;
    grp.p += present;
    grp.a += absent;
    grp.l += late;
    grp.e += excused;
    breakdownMap.set(stuClassLabel, grp);

    return {
      student_id: st.student_id,
      admission_no: st.admission_no || '',
      full_name: `${st.first_name} ${st.last_name}`.trim(),
      gender: st.gender || '',
      class_label: stuClassLabel,
      present,
      absent,
      late,
      excused,
      daysLogged,
      attendanceRatePct,
      dailyCodes,
    };
  });

  const totalEntries = totalPresent + totalAbsent + totalLate + totalExcused;
  const overallRatePct =
    totalEntries > 0 ? Math.round(((totalPresent + totalLate) / totalEntries) * 100) : null;

  const classBreakdown: StudentMonthlyClassBreakdown[] = Array.from(breakdownMap.entries()).map(
    ([lbl, d]) => {
      const entries = d.p + d.a + d.l + d.e;
      return {
        classLabel: lbl,
        learnersCount: d.learners,
        present: d.p,
        absent: d.a,
        late: d.l,
        excused: d.e,
        ratePct: entries > 0 ? Math.round(((d.p + d.l) / entries) * 100) : null,
      };
    }
  );

  return {
    month,
    monthLabel: formatMonthLabel(month),
    classLabel,
    recordedDates,
    totalStudents: rows.length,
    recordedDaysCount: recordedDates.length,
    totalPresent,
    totalAbsent,
    totalLate,
    totalExcused,
    totalEntries,
    overallRatePct,
    rows,
    classBreakdown,
  };
}

export function exportStudentMonthlyAttendanceCsv(params: {
  summary: StudentMonthlySummary;
  schoolName?: string;
  term?: string;
}): { filename: string; rowCount: number } {
  const { summary, schoolName = dbStore.getSystemInfo().school_name, term = dbStore.getCurrentTerm() } = params;

  const rows: CsvCell[][] = [
    ['MONTHLY STUDENT ATTENDANCE SUMMARY REPORT'],
    ['School', schoolName, 'Month', `${summary.monthLabel} (${summary.month})`],
    ['Class / Scope', summary.classLabel, 'Academic Term', term],
    [
      'Total Learners',
      summary.totalStudents,
      'Days Recorded',
      summary.recordedDaysCount,
      'Total Present',
      summary.totalPresent,
      'Total Absent',
      summary.totalAbsent,
      'Total Late',
      summary.totalLate,
      'Total Excused',
      summary.totalExcused,
      'Monthly Attendance Rate %',
      summary.overallRatePct !== null ? `${summary.overallRatePct}%` : 'No Logs',
    ],
    [],
    [
      '#',
      'Admission No',
      'Learner Full Name',
      'Gender',
      'Class',
      'Present',
      'Absent',
      'Late',
      'Excused',
      'Days Logged',
      'Attendance Rate %',
      ...summary.recordedDates,
    ],
    ...summary.rows.map((r, idx) => [
      idx + 1,
      r.admission_no,
      r.full_name,
      r.gender,
      r.class_label,
      r.present,
      r.absent,
      r.late,
      r.excused,
      r.daysLogged,
      r.attendanceRatePct !== null ? `${r.attendanceRatePct}%` : '—',
      ...summary.recordedDates.map((dt) => r.dailyCodes[dt] || '-'),
    ]),
  ];

  const filename = `Monthly_Attendance_Summary_${safeFileSlug(summary.classLabel)}_${safeFileSlug(summary.month)}.csv`;
  triggerCsvDownload(filename, rows);
  return { filename, rowCount: summary.rows.length };
}

export async function exportStudentMonthlyAttendancePdf(params: {
  summary: StudentMonthlySummary;
  systemInfo?: SystemInfo;
  term?: string;
}): Promise<{ filename: string; pageCount: number }> {
  const { summary, systemInfo = dbStore.getSystemInfo(), term = dbStore.getCurrentTerm() } = params;
  const pages = chunkArray(summary.rows, 23, 30);

  const kpiBoxesHtml = `
    <table style="width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; table-layout: fixed;">
      <tr>
        <td style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#475569;">Learners</div>
          <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${summary.totalStudents}</div>
        </td>
        <td style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#475569;">Days Logged</div>
          <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${summary.recordedDaysCount}</div>
        </td>
        <td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#065f46;">Present Marks</div>
          <div style="font-size:15px;font-weight:800;color:#047857;margin-top:2px;">${summary.totalPresent}</div>
        </td>
        <td style="background:#fff1f2;border:1px solid #fecdd3;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#9f1239;">Absent Marks</div>
          <div style="font-size:15px;font-weight:800;color:#be123c;margin-top:2px;">${summary.totalAbsent}</div>
        </td>
        <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#92400e;">Late / Excused</div>
          <div style="font-size:15px;font-weight:800;color:#b45309;margin-top:2px;">${summary.totalLate + summary.totalExcused}</div>
        </td>
        <td style="background:#f0fdf4;border:1px solid #86efac;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#166534;">Monthly Rate</div>
          <div style="font-size:15px;font-weight:800;color:#198A00;margin-top:2px;">${
            summary.overallRatePct !== null ? `${summary.overallRatePct}%` : '—'
          }</div>
        </td>
      </tr>
    </table>
  `;

  let runningIndex = 0;
  const htmlPages = pages.map((pageRows, pageIdx) => {
    const rowsHtml =
      pageRows.length === 0
        ? `<tr><td colspan="9" style="padding: 18px; text-align: center; color: #64748b; font-size: 11px;">No learners found for this selection.</td></tr>`
        : pageRows
            .map((r) => {
              runningIndex++;
              const bg = runningIndex % 2 === 0 ? '#f8fafc' : '#ffffff';
              const rateColor =
                r.attendanceRatePct === null
                  ? '#64748b'
                  : r.attendanceRatePct >= 85
                  ? '#15803d'
                  : r.attendanceRatePct >= 70
                  ? '#b45309'
                  : '#be123c';
              return `
                <tr style="background:${bg}; border-bottom:1px solid #e2e8f0;">
                  <td style="padding:5.5px 6px;font-size:10px;color:#64748b;text-align:center;">${runningIndex}</td>
                  <td style="padding:5.5px 6px;font-size:10px;font-family:monospace;color:#334155;">${escapeHtml(r.admission_no)}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#0f172a;">${escapeHtml(r.full_name)}</td>
                  <td style="padding:5.5px 6px;font-size:9.5px;color:#334155;">${escapeHtml(r.class_label)}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#047857;text-align:right;font-family:monospace;">${r.present}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#be123c;text-align:right;font-family:monospace;">${r.absent}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#b45309;text-align:right;font-family:monospace;">${r.late}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#1d4ed8;text-align:right;font-family:monospace;">${r.excused}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#0f172a;text-align:right;font-family:monospace;">${r.daysLogged}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:800;color:${rateColor};text-align:right;font-family:monospace;">${
                    r.attendanceRatePct !== null ? `${r.attendanceRatePct}%` : '—'
                  }</td>
                </tr>
              `;
            })
            .join('');

    const classBreakdownBlock =
      pageIdx === pages.length - 1 && summary.classBreakdown.length > 1
        ? `
        <div style="margin-top: 14px;">
          <div style="font-size: 10px; font-weight: 800; text-transform: uppercase; color: #334155; margin-bottom: 5px;">Class-by-Class Monthly Totals</div>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1;">
            <thead>
              <tr style="background: #f1f5f9; color: #334155; font-size: 9px; text-transform: uppercase;">
                <th style="padding: 5px 8px; text-align: left;">Class</th>
                <th style="padding: 5px 8px; text-align: right;">Learners</th>
                <th style="padding: 5px 8px; text-align: right;">Present</th>
                <th style="padding: 5px 8px; text-align: right;">Absent</th>
                <th style="padding: 5px 8px; text-align: right;">Late</th>
                <th style="padding: 5px 8px; text-align: right;">Excused</th>
                <th style="padding: 5px 8px; text-align: right;">Rate %</th>
              </tr>
            </thead>
            <tbody>
              ${summary.classBreakdown
                .map(
                  (cb) => `
                <tr style="border-top: 1px solid #e2e8f0; font-size: 10px;">
                  <td style="padding: 4.5px 8px; font-weight: 700;">${escapeHtml(cb.classLabel)}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace;">${cb.learnersCount}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace; color: #047857;">${cb.present}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace; color: #be123c;">${cb.absent}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace; color: #b45309;">${cb.late}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace; color: #1d4ed8;">${cb.excused}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace; font-weight: 700;">${
                    cb.ratePct !== null ? `${cb.ratePct}%` : '—'
                  }</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>`
        : '';

    const tableHtml = `
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; table-layout: fixed;">
        <thead>
          <tr style="background: #0f172a; color: #ffffff; font-size: 9px; text-transform: uppercase;">
            <th style="width: 30px; padding: 7px 5px; text-align: center;">#</th>
            <th style="width: 84px; padding: 7px 6px; text-align: left;">Admission</th>
            <th style="width: 162px; padding: 7px 6px; text-align: left;">Learner Full Name</th>
            <th style="width: 112px; padding: 7px 6px; text-align: left;">Class</th>
            <th style="width: 52px; padding: 7px 6px; text-align: right;">Present</th>
            <th style="width: 50px; padding: 7px 6px; text-align: right;">Absent</th>
            <th style="width: 44px; padding: 7px 6px; text-align: right;">Late</th>
            <th style="width: 54px; padding: 7px 6px; text-align: right;">Excused</th>
            <th style="width: 52px; padding: 7px 6px; text-align: right;">Logged</th>
            <th style="width: 54px; padding: 7px 6px; text-align: right;">Rate %</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${classBreakdownBlock}
    `;

    return buildPageShellHtml({
      systemInfo,
      reportTitle: 'Monthly Student Attendance Summary Report',
      reportSubtitle: `Cumulative Attendance Analytics for ${summary.monthLabel}`,
      metaPairs: [
        { label: 'Reporting Month', value: `${summary.monthLabel} (${summary.month})` },
        { label: 'Class / Scope', value: summary.classLabel },
        { label: 'Academic Term', value: term },
        { label: 'Sessions Recorded', value: `${summary.recordedDaysCount} day(s)` },
      ],
      kpiBoxesHtml: pageIdx === 0 ? kpiBoxesHtml : '',
      bodyHtml: tableHtml,
      pageNumber: pageIdx + 1,
      totalPages: pages.length,
      showSignatures: pageIdx === pages.length - 1,
    });
  });

  const filename = `Monthly_Attendance_Summary_${safeFileSlug(summary.classLabel)}_${safeFileSlug(summary.month)}.pdf`;
  const { downloadHtmlReportCardsAsPdf } = await import('./pdfGenerator');
  await downloadHtmlReportCardsAsPdf(htmlPages, filename, undefined, 8);
  return { filename, pageCount: htmlPages.length };
}

// =============================================================================
// 3. HR STAFF DAILY & MONTHLY ATTENDANCE SUMMARY
// =============================================================================

export interface HrDailyRowInput {
  employee: HrEmployee;
  status: HrAttendanceStatus;
  check_in_time: string;
  check_out_time: string;
  remarks: string;
}

export function exportHrDailyAttendanceCsv(params: {
  date: string;
  rows: HrDailyRowInput[];
  schoolName?: string;
}): { filename: string; rowCount: number } {
  const { date, rows, schoolName = dbStore.getSystemInfo().school_name } = params;
  const present = rows.filter((r) => r.status === 'present').length;
  const late = rows.filter((r) => r.status === 'late').length;
  const halfDay = rows.filter((r) => r.status === 'half_day').length;
  const onLeave = rows.filter((r) => r.status === 'on_leave').length;
  const absent = rows.filter((r) => r.status === 'absent').length;

  const csvRows: CsvCell[][] = [
    ['DAILY STAFF ATTENDANCE SUMMARY REPORT'],
    ['School', schoolName, 'Date', date],
    [
      'Total Staff',
      rows.length,
      'Present',
      present,
      'Late',
      late,
      'Half Day',
      halfDay,
      'On Leave',
      onLeave,
      'Absent',
      absent,
    ],
    [],
    ['#', 'Employee Code', 'Employee Name', 'Category', 'Department', 'Status', 'Check-In', 'Check-Out', 'Remarks'],
    ...rows.map((r, idx) => [
      idx + 1,
      r.employee.employee_code,
      `${r.employee.first_name} ${r.employee.last_name}`.trim(),
      r.employee.staff_category || '',
      r.employee.department_name || 'Unassigned',
      r.status.toUpperCase(),
      r.status === 'absent' || r.status === 'on_leave' ? '' : r.check_in_time,
      r.status === 'absent' || r.status === 'on_leave' ? '' : r.check_out_time,
      r.remarks,
    ]),
  ];

  const filename = `Daily_Staff_Attendance_Summary_${safeFileSlug(date)}.csv`;
  triggerCsvDownload(filename, csvRows);
  return { filename, rowCount: rows.length };
}

export async function exportHrDailyAttendancePdf(params: {
  date: string;
  rows: HrDailyRowInput[];
  systemInfo?: SystemInfo;
}): Promise<{ filename: string; pageCount: number }> {
  const { date, rows, systemInfo = dbStore.getSystemInfo() } = params;
  const present = rows.filter((r) => r.status === 'present').length;
  const late = rows.filter((r) => r.status === 'late').length;
  const halfDay = rows.filter((r) => r.status === 'half_day').length;
  const onLeave = rows.filter((r) => r.status === 'on_leave').length;
  const absent = rows.filter((r) => r.status === 'absent').length;

  const pages = chunkArray(rows, 25, 32);

  const kpiBoxesHtml = `
    <table style="width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; table-layout: fixed;">
      <tr>
        <td style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#475569;">Staff</div>
          <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${rows.length}</div>
        </td>
        <td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#065f46;">Present</div>
          <div style="font-size:15px;font-weight:800;color:#047857;margin-top:2px;">${present}</div>
        </td>
        <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#92400e;">Late</div>
          <div style="font-size:15px;font-weight:800;color:#b45309;margin-top:2px;">${late}</div>
        </td>
        <td style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#3730a3;">Half Day</div>
          <div style="font-size:15px;font-weight:800;color:#4338ca;margin-top:2px;">${halfDay}</div>
        </td>
        <td style="background:#faf5ff;border:1px solid #e9d5ff;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#6b21a8;">On Leave</div>
          <div style="font-size:15px;font-weight:800;color:#7e22ce;margin-top:2px;">${onLeave}</div>
        </td>
        <td style="background:#fff1f2;border:1px solid #fecdd3;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#9f1239;">Absent</div>
          <div style="font-size:15px;font-weight:800;color:#be123c;margin-top:2px;">${absent}</div>
        </td>
      </tr>
    </table>
  `;

  let runningIndex = 0;
  const htmlPages = pages.map((pageRows, pageIdx) => {
    const rowsHtml = pageRows
      .map((r) => {
        runningIndex++;
        const bg = runningIndex % 2 === 0 ? '#f8fafc' : '#ffffff';
        const showTimes = r.status !== 'absent' && r.status !== 'on_leave';
        return `
          <tr style="background:${bg};border-bottom:1px solid #e2e8f0;">
            <td style="padding:6px 6px;font-size:10px;color:#64748b;text-align:center;">${runningIndex}</td>
            <td style="padding:6px 6px;font-size:10px;font-family:monospace;color:#334155;">${escapeHtml(r.employee.employee_code)}</td>
            <td style="padding:6px 6px;font-size:10.5px;font-weight:700;color:#0f172a;">${escapeHtml(
              `${r.employee.first_name} ${r.employee.last_name}`.trim()
            )}</td>
            <td style="padding:6px 6px;font-size:10px;color:#334155;">${escapeHtml(
              r.employee.department_name || 'Unassigned'
            )}</td>
            <td style="padding:6px 6px;text-align:center;">${statusPillHtml(r.status)}</td>
            <td style="padding:6px 6px;font-size:10px;font-family:monospace;text-align:center;">${
              showTimes ? escapeHtml(r.check_in_time || '—') : '—'
            }</td>
            <td style="padding:6px 6px;font-size:10px;font-family:monospace;text-align:center;">${
              showTimes ? escapeHtml(r.check_out_time || '—') : '—'
            }</td>
            <td style="padding:6px 6px;font-size:10px;color:#475569;">${escapeHtml(r.remarks || '—')}</td>
          </tr>
        `;
      })
      .join('');

    const tableHtml = `
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; table-layout: fixed;">
        <thead>
          <tr style="background: #0f172a; color: #ffffff; font-size: 9px; text-transform: uppercase;">
            <th style="width: 30px; padding: 7px 5px; text-align: center;">#</th>
            <th style="width: 76px; padding: 7px 6px; text-align: left;">Code</th>
            <th style="width: 150px; padding: 7px 6px; text-align: left;">Staff Member</th>
            <th style="width: 112px; padding: 7px 6px; text-align: left;">Department</th>
            <th style="width: 78px; padding: 7px 6px; text-align: center;">Status</th>
            <th style="width: 62px; padding: 7px 6px; text-align: center;">In</th>
            <th style="width: 62px; padding: 7px 6px; text-align: center;">Out</th>
            <th style="padding: 7px 6px; text-align: left;">Remarks</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    return buildPageShellHtml({
      systemInfo,
      reportTitle: 'Daily Staff Attendance Summary Report',
      reportSubtitle: `Human Resource Roll Call for ${date}`,
      metaPairs: [
        { label: 'Roll Call Date', value: date },
        { label: 'Total Staff', value: String(rows.length) },
        { label: 'Present + Late', value: `${present + late}` },
      ],
      kpiBoxesHtml: pageIdx === 0 ? kpiBoxesHtml : '',
      bodyHtml: tableHtml,
      pageNumber: pageIdx + 1,
      totalPages: pages.length,
      showSignatures: pageIdx === pages.length - 1,
    });
  });

  const filename = `Daily_Staff_Attendance_Summary_${safeFileSlug(date)}.pdf`;
  const { downloadHtmlReportCardsAsPdf } = await import('./pdfGenerator');
  await downloadHtmlReportCardsAsPdf(htmlPages, filename, undefined, 8);
  return { filename, pageCount: htmlPages.length };
}

export interface HrMonthlySummaryRow {
  employee: HrEmployee;
  present: number;
  late: number;
  half_day: number;
  on_leave: number;
  absent: number;
  total: number;
}

export function exportHrMonthlyAttendanceCsv(params: {
  month: string;
  summaries: HrMonthlySummaryRow[];
  records?: HrAttendanceRecord[];
  schoolName?: string;
}): { filename: string; rowCount: number } {
  const { month, summaries, records = [], schoolName = dbStore.getSystemInfo().school_name } = params;
  const monthLabel = formatMonthLabel(month);
  const recordedDates = Array.from(
    new Set(records.filter((r) => r.date.startsWith(month)).map((r) => r.date))
  ).sort();

  const byEmpDate = new Map<string, HrAttendanceStatus>();
  records
    .filter((r) => r.date.startsWith(month))
    .forEach((r) => byEmpDate.set(`${r.employee_id}__${r.date}`, r.status));

  const codeMap: Record<HrAttendanceStatus, string> = {
    present: 'P',
    late: 'L',
    half_day: 'H',
    on_leave: 'LV',
    absent: 'A',
  };

  const totalPresent = summaries.reduce((s, r) => s + r.present, 0);
  const totalLate = summaries.reduce((s, r) => s + r.late, 0);
  const totalAbsent = summaries.reduce((s, r) => s + r.absent, 0);

  const csvRows: CsvCell[][] = [
    ['MONTHLY STAFF ATTENDANCE SUMMARY REPORT'],
    ['School', schoolName, 'Month', `${monthLabel} (${month})`],
    [
      'Total Staff',
      summaries.length,
      'Days Recorded',
      recordedDates.length,
      'Total Present',
      totalPresent,
      'Total Late',
      totalLate,
      'Total Absent',
      totalAbsent,
    ],
    [],
    [
      '#',
      'Employee Code',
      'Employee Name',
      'Department',
      'Present',
      'Late',
      'Half Day',
      'On Leave',
      'Absent',
      'Days Logged',
      'Rate %',
      ...recordedDates,
    ],
    ...summaries.map((s, idx) => {
      const rate = s.total > 0 ? `${Math.round(((s.present + s.late + s.half_day * 0.5) / s.total) * 100)}%` : '—';
      return [
        idx + 1,
        s.employee.employee_code,
        `${s.employee.first_name} ${s.employee.last_name}`.trim(),
        s.employee.department_name || 'Unassigned',
        s.present,
        s.late,
        s.half_day,
        s.on_leave,
        s.absent,
        s.total,
        rate,
        ...recordedDates.map((dt) => {
          const st = byEmpDate.get(`${s.employee.employee_id}__${dt}`);
          return st ? codeMap[st] : '-';
        }),
      ];
    }),
  ];

  const filename = `Monthly_Staff_Attendance_Summary_${safeFileSlug(month)}.csv`;
  triggerCsvDownload(filename, csvRows);
  return { filename, rowCount: summaries.length };
}

export async function exportHrMonthlyAttendancePdf(params: {
  month: string;
  summaries: HrMonthlySummaryRow[];
  systemInfo?: SystemInfo;
}): Promise<{ filename: string; pageCount: number }> {
  const { month, summaries, systemInfo = dbStore.getSystemInfo() } = params;
  const monthLabel = formatMonthLabel(month);
  const totalPresent = summaries.reduce((s, r) => s + r.present, 0);
  const totalLate = summaries.reduce((s, r) => s + r.late, 0);
  const totalLeave = summaries.reduce((s, r) => s + r.on_leave, 0);
  const totalAbsent = summaries.reduce((s, r) => s + r.absent, 0);
  const totalLogs = summaries.reduce((s, r) => s + r.total, 0);
  const ratePct = totalLogs > 0 ? Math.round(((totalPresent + totalLate) / totalLogs) * 100) : null;

  const pages = chunkArray(summaries, 24, 30);

  const kpiBoxesHtml = `
    <table style="width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; table-layout: fixed;">
      <tr>
        <td style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#475569;">Staff</div>
          <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${summaries.length}</div>
        </td>
        <td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#065f46;">Present</div>
          <div style="font-size:15px;font-weight:800;color:#047857;margin-top:2px;">${totalPresent}</div>
        </td>
        <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#92400e;">Late</div>
          <div style="font-size:15px;font-weight:800;color:#b45309;margin-top:2px;">${totalLate}</div>
        </td>
        <td style="background:#faf5ff;border:1px solid #e9d5ff;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#6b21a8;">On Leave</div>
          <div style="font-size:15px;font-weight:800;color:#7e22ce;margin-top:2px;">${totalLeave}</div>
        </td>
        <td style="background:#fff1f2;border:1px solid #fecdd3;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#9f1239;">Absent</div>
          <div style="font-size:15px;font-weight:800;color:#be123c;margin-top:2px;">${totalAbsent}</div>
        </td>
        <td style="background:#f0fdf4;border:1px solid #86efac;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#166534;">Rate %</div>
          <div style="font-size:15px;font-weight:800;color:#198A00;margin-top:2px;">${
            ratePct !== null ? `${ratePct}%` : '—'
          }</div>
        </td>
      </tr>
    </table>
  `;

  let runningIndex = 0;
  const htmlPages = pages.map((pageRows, pageIdx) => {
    const rowsHtml = pageRows
      .map((s) => {
        runningIndex++;
        const bg = runningIndex % 2 === 0 ? '#f8fafc' : '#ffffff';
        const rowRate = s.total > 0 ? Math.round(((s.present + s.late) / s.total) * 100) : null;
        return `
          <tr style="background:${bg};border-bottom:1px solid #e2e8f0;">
            <td style="padding:5.5px 6px;font-size:10px;color:#64748b;text-align:center;">${runningIndex}</td>
            <td style="padding:5.5px 6px;font-size:10px;font-family:monospace;color:#334155;">${escapeHtml(s.employee.employee_code)}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#0f172a;">${escapeHtml(
              `${s.employee.first_name} ${s.employee.last_name}`.trim()
            )}</td>
            <td style="padding:5.5px 6px;font-size:9.5px;color:#334155;">${escapeHtml(
              s.employee.department_name || 'Unassigned'
            )}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#047857;text-align:right;font-family:monospace;">${s.present}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#b45309;text-align:right;font-family:monospace;">${s.late}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;color:#334155;text-align:right;font-family:monospace;">${s.half_day}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;color:#6b21a8;text-align:right;font-family:monospace;">${s.on_leave}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#be123c;text-align:right;font-family:monospace;">${s.absent}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#0f172a;text-align:right;font-family:monospace;">${s.total}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:800;color:#198A00;text-align:right;font-family:monospace;">${
              rowRate !== null ? `${rowRate}%` : '—'
            }</td>
          </tr>
        `;
      })
      .join('');

    const tableHtml = `
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; table-layout: fixed;">
        <thead>
          <tr style="background: #0f172a; color: #ffffff; font-size: 9px; text-transform: uppercase;">
            <th style="width: 28px; padding: 7px 4px; text-align: center;">#</th>
            <th style="width: 72px; padding: 7px 6px; text-align: left;">Code</th>
            <th style="width: 146px; padding: 7px 6px; text-align: left;">Staff Member</th>
            <th style="width: 102px; padding: 7px 6px; text-align: left;">Department</th>
            <th style="width: 48px; padding: 7px 5px; text-align: right;">Present</th>
            <th style="width: 42px; padding: 7px 5px; text-align: right;">Late</th>
            <th style="width: 46px; padding: 7px 5px; text-align: right;">Half</th>
            <th style="width: 48px; padding: 7px 5px; text-align: right;">Leave</th>
            <th style="width: 48px; padding: 7px 5px; text-align: right;">Absent</th>
            <th style="width: 48px; padding: 7px 5px; text-align: right;">Logged</th>
            <th style="width: 50px; padding: 7px 5px; text-align: right;">Rate %</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    return buildPageShellHtml({
      systemInfo,
      reportTitle: 'Monthly Staff Attendance Summary Report',
      reportSubtitle: `Human Resource Monthly Roll Call Summary · ${monthLabel}`,
      metaPairs: [
        { label: 'Reporting Month', value: `${monthLabel} (${month})` },
        { label: 'Staff Count', value: String(summaries.length) },
        { label: 'Total Logs', value: String(totalLogs) },
      ],
      kpiBoxesHtml: pageIdx === 0 ? kpiBoxesHtml : '',
      bodyHtml: tableHtml,
      pageNumber: pageIdx + 1,
      totalPages: pages.length,
      showSignatures: pageIdx === pages.length - 1,
    });
  });

  const filename = `Monthly_Staff_Attendance_Summary_${safeFileSlug(month)}.pdf`;
  const { downloadHtmlReportCardsAsPdf } = await import('./pdfGenerator');
  await downloadHtmlReportCardsAsPdf(htmlPages, filename, undefined, 8);
  return { filename, pageCount: htmlPages.length };
}
