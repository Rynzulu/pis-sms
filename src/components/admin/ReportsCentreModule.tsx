import React, { useState } from 'react';
import {
  Award,
  Banknote,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Download,
  FileSpreadsheet,
  History,
  Printer,
  Users,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { exportPupilsCsv } from '../../services/pupilsCsv';
import {
  CsvCell,
  exportDetailedEnteredResultsCsv,
  safeFileSlug,
  triggerCsvDownload,
} from '../../services/resultsSpreadsheetExport';
import { useAuth } from '../../context/AuthContext';
import { YearTermSelector } from '../common/YearTermSelector';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const PrintableReportCardModal = lazyWithRetry(
  () => import('../modals/PrintableReportCardModal').then((m) => ({ default: m.PrintableReportCardModal })),
  { moduleName: 'Printable Report Cards' }
);

interface ReportsCentreModuleProps {
  onOpenIDCards: () => void;
  onNavigateTab: (tabKey: string) => void;
}

export const ReportsCentreModule: React.FC<ReportsCentreModuleProps> = ({
  onOpenIDCards,
  onNavigateTab,
}) => {
  const { currentUser, currentRole } = useAuth();
  const isAdminOnly = currentRole === 'superadmin' || currentRole === 'admin';
  const canViewFeeReports =
    isAdminOnly ||
    dbStore.isUserAuthorized(currentUser, 'can_view_fees') ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_finance');

  const classes = dbStore.getClasses();
  const students = dbStore.getStudents();
  const users = dbStore.getUsers();
  const availableTerms = dbStore.getAvailableTerms();

  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedTerm, setSelectedTerm] = useState<string>(() => dbStore.getCurrentTerm());
  const [showReportCards, setShowReportCards] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const selectedNumericClassId: number | 'all' =
    selectedClassId === 'all' ? 'all' : Number(selectedClassId);

  const targetStudents =
    selectedNumericClassId === 'all'
      ? students
      : students.filter((s) => s.class_id === selectedNumericClassId);

  const selectedClassObj =
    selectedNumericClassId === 'all'
      ? undefined
      : classes.find((c) => c.class_id === selectedNumericClassId);
  const selectedClassLabel = selectedClassObj
    ? `${selectedClassObj.class_name}_${selectedClassObj.section}`
    : 'All_Classes';

  const handleExportMarksCsv = () => {
    const assessmentCols = dbStore.getAssessmentColumns(selectedTerm);
    const res = exportDetailedEnteredResultsCsv({
      classId: selectedNumericClassId,
      term: selectedTerm,
      classes,
      students,
      assessmentCols,
    });
    flashNotice(`Exported ${res.rowCount} result record(s) to ${res.filename}.`);
  };

  const handleExportRosterCsv = () => {
    exportPupilsCsv({
      students: targetStudents,
      classes,
      users,
      classLabel: selectedClassLabel,
    });
    flashNotice(`Exported ${targetStudents.length} learner record(s) for ${selectedClassLabel.replace(/_/g, ' ')}.`);
  };

  const handleExportFeesCsv = () => {
    const fees = dbStore.getFees();
    const filteredFees = fees.filter((f) => {
      const stu = students.find((s) => s.student_id === f.student_id);
      if (selectedNumericClassId !== 'all' && stu?.class_id !== selectedNumericClassId) return false;
      const fTerm = f.term || dbStore.getCurrentTerm();
      return dbStore.normalizeTermKey(fTerm) === dbStore.normalizeTermKey(selectedTerm);
    });
    const header: CsvCell[] = [
      'Fee ID',
      'Admission No',
      'Student Name',
      'Class',
      'Term',
      'Fee Title',
      'Total Billed (ZMW)',
      'Amount Paid (ZMW)',
      'Balance (ZMW)',
      'Status',
      'Due Date',
    ];
    const rows: CsvCell[][] = filteredFees.map((f) => {
      const stu = students.find((s) => s.student_id === f.student_id);
      const cls = stu ? classes.find((c) => c.class_id === stu.class_id) : undefined;
      const total = Number(f.total_amount) || 0;
      const paid = Number(f.paid_amount) || 0;
      return [
        f.fee_id,
        f.admission_no,
        `${f.first_name || ''} ${f.last_name || ''}`.trim(),
        cls ? `${cls.class_name} (${cls.section})` : stu?.class_name || '',
        f.term || selectedTerm,
        f.title,
        total.toFixed(2),
        paid.toFixed(2),
        Math.max(0, total - paid).toFixed(2),
        f.status.toUpperCase(),
        f.due_date,
      ];
    });
    const filename = `Fee_Collection_${safeFileSlug(selectedClassLabel)}_${safeFileSlug(selectedTerm)}.csv`;
    triggerCsvDownload(filename, [header, ...rows]);
    flashNotice(`Exported ${rows.length} fee invoice row(s) to ${filename}.`);
  };

  const handleExportAttendanceCsv = () => {
    const attendance = dbStore.getAttendance();
    const header: CsvCell[] = [
      'Admission No',
      'Student Name',
      'Class',
      'Present Days',
      'Absent Days',
      'Late Days',
      'Total Marked',
      'Attendance Rate %',
    ];
    const rows: CsvCell[][] = targetStudents.map((st) => {
      const stuAtt = attendance.filter((a) => a.student_id === st.student_id);
      const present = stuAtt.filter((a) => a.status === 'present').length;
      const absent = stuAtt.filter((a) => a.status === 'absent').length;
      const late = stuAtt.filter((a) => a.status === 'late').length;
      const total = stuAtt.length;
      const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 100;
      return [
        st.admission_no,
        `${st.first_name} ${st.last_name}`,
        st.class_name || '',
        present,
        absent,
        late,
        total,
        rate,
      ];
    });
    const filename = `Attendance_Summary_${safeFileSlug(selectedClassLabel)}_${safeFileSlug(selectedTerm)}.csv`;
    triggerCsvDownload(filename, [header, ...rows]);
    flashNotice(`Exported attendance summary for ${rows.length} learner(s) to ${filename}.`);
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Report Scope Selector */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">School Reports Centre</h3>
          <p className="text-xs text-slate-500">
            Generate official terminal report cards, exam master sheets, fee statements, attendance exports, and ID badges
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Class Scope
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-slate-800 font-semibold bg-white"
            >
              <option value="all">All Classes ({students.length} Pupils)</option>
              {classes.map((c) => (
                <option key={c.class_id} value={String(c.class_id)}>
                  {c.class_name} ({c.section})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Academic Year &amp; Term
            </label>
            <YearTermSelector
              value={selectedTerm}
              onChange={setSelectedTerm}
              availableTerms={availableTerms}
              compact
            />
          </div>
        </div>
      </div>

      {/* 6 Operational Report Generator Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="p-5 bg-white rounded-xl border border-slate-200 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Printer className="w-4 h-4 text-indigo-600" />
              <span>Terminal Report Cards (PDF / Print)</span>
            </div>
            <p className="text-xs text-slate-500">
              Print or export single-student, whole-class, or bulk report cards using each class&rsquo;s isolated layout &amp; grading scale.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowReportCards(true)}
              className="flex-1 py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              Open Print Cards
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('exams_preview')}
              className="py-2 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Live Editor
            </button>
          </div>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Exam Results Spreadsheet (.csv)</span>
            </div>
            <p className="text-xs text-slate-500">
              Export entered subject marks, assessment breakdown columns, grades, and teacher remarks for {selectedTerm}.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportMarksCsv}
            className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Results CSV</span>
          </button>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Users className="w-4 h-4 text-sky-600" />
              <span>Student Directory Export (.csv)</span>
            </div>
            <p className="text-xs text-slate-500">
              Export active learner rolls, admission numbers, guardians, and class placements ({targetStudents.length} learners in scope).
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportRosterCsv}
            className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Learner Roster</span>
          </button>
        </div>

        {canViewFeeReports && (
          <div className="p-5 bg-white rounded-xl border border-slate-200 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Banknote className="w-4 h-4 text-amber-600" />
                <span>Tuition &amp; Fee Collection Report</span>
              </div>
              <p className="text-xs text-slate-500">
                Download ZMW billed totals, paid amounts, outstanding balances, and invoice status for {selectedTerm}.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportFeesCsv}
              className="w-full py-2 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-amber-600" />
              <span>Export Fee Ledger CSV</span>
            </button>
          </div>
        )}

        <div className="p-5 bg-white rounded-xl border border-slate-200 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <CalendarCheck className="w-4 h-4 text-teal-600" />
              <span>Learner Attendance Summary</span>
            </div>
            <p className="text-xs text-slate-500">
              Export present, absent, late counts and attendance percentages across all marked register sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportAttendanceCsv}
            className="w-full py-2 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-teal-600" />
            <span>Export Attendance CSV</span>
          </button>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <CreditCard className="w-4 h-4 text-purple-600" />
              <span>{isAdminOnly ? 'ID Cards, Analytics & Audit Logs' : 'Academic Performance & Analytics'}</span>
            </div>
            <p className="text-xs text-slate-500">
              {isAdminOnly
                ? 'Launch batch printable Student ID / Meal Badges or open performance distribution & security audit logs.'
                : 'Open examination performance analytics and learner grade distributions.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAdminOnly && (
              <button
                type="button"
                onClick={onOpenIDCards}
                className="flex-1 py-2 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                ID Badges
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('exams')}
              className="py-2 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
            >
              <Award className="w-3.5 h-3.5 text-indigo-600" />
              <span>Exams</span>
            </button>
            {isAdminOnly && (
              <button
                type="button"
                onClick={() => onNavigateTab('audit_logs')}
                className="py-2 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <History className="w-3.5 h-3.5 text-slate-600" />
                <span>Audit</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ECZ & Ministry Statutory Exports */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900">ECZ &amp; Ministry Statutory Exports (Formula-Safe CSV)</h4>
            <p className="text-xs text-slate-500">
              Generate Examinations Council of Zambia (ECZ) Candidate Entry Registers, School-Based Assessment (SBA) Broadsheets, and Official Attendance Registers for {selectedClassLabel.replace(/_/g, ' ')} ({selectedTerm}).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => {
              const sys = dbStore.getSystemInfo();
              const header: CsvCell[] = [
                'Centre No',
                'Academic Year',
                'Admission / Candidate No',
                'Surname',
                'First Name',
                'Gender',
                'Date of Birth',
                'Grade / Class',
                'Guardian Name',
                'Guardian Phone',
              ];
              const rows: CsvCell[][] = targetStudents.map((st) => {
                const cls = classes.find((c) => c.class_id === st.class_id);
                return [
                  sys.center_no || 'RYN-001',
                  sys.academic_year || '2026',
                  st.admission_no,
                  st.last_name,
                  st.first_name,
                  st.gender || 'Unspecified',
                  st.dob || '',
                  cls ? `${cls.class_name} (${cls.section})` : st.class_name || '',
                  st.parent_name || '',
                  dbStore.extractGuardianPhone(st),
                ];
              });
              const filename = `ECZ_Candidate_Entry_Register_${safeFileSlug(selectedClassLabel)}_${safeFileSlug(sys.academic_year || '2026')}.csv`;
              triggerCsvDownload(filename, [header, ...rows]);
              flashNotice(`Exported ECZ Candidate Entry Register (${rows.length} learners) to ${filename}.`);
            }}
            className="flex items-center justify-between gap-3 p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-xs font-bold text-indigo-950">ECZ Candidate Entry Register</div>
              <div className="text-[11px] text-indigo-700 mt-0.5">Centre No, Candidate IDs, DOB &amp; Guardian contacts</div>
            </div>
            <Download className="w-4 h-4 text-indigo-700 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              const allScores = dbStore
                .getSubjectScores()
                .filter((m) => dbStore.normalizeTermKey(m.term) === dbStore.normalizeTermKey(selectedTerm));
              const targetIdsSet = new Set(targetStudents.map((s) => Number(s.student_id)));
              const scopedScores = allScores.filter((m) => targetIdsSet.has(Number(m.student_id)));
              const subjects = Array.from(new Set(scopedScores.map((s) => s.subject_name))).sort();
              const header: CsvCell[] = [
                'Candidate / Admission No',
                'Learner Full Name',
                'Gender',
                'Class',
                ...subjects.flatMap((sub) => [`${sub} Score %`, `${sub} Grade`]),
                'Overall Average %',
              ];
              const rows: CsvCell[][] = targetStudents.map((st) => {
                const cls = classes.find((c) => c.class_id === st.class_id);
                const stScores = scopedScores.filter((s) => Number(s.student_id) === Number(st.student_id));
                const avg =
                  stScores.length > 0
                    ? Math.round((stScores.reduce((acc, s) => acc + (Number(s.final_score) || 0), 0) / stScores.length) * 10) / 10
                    : '';
                return [
                  st.admission_no,
                  `${st.last_name} ${st.first_name}`,
                  st.gender || '',
                  cls ? `${cls.class_name} (${cls.section})` : st.class_name || '',
                  ...subjects.flatMap((sub) => {
                    const match = stScores.find((s) => s.subject_name === sub);
                    return [match?.final_score ?? '', match?.grade || ''];
                  }),
                  avg,
                ];
              });
              const filename = `ECZ_SBA_Broadsheet_${safeFileSlug(selectedClassLabel)}_${safeFileSlug(selectedTerm)}.csv`;
              triggerCsvDownload(filename, [header, ...rows]);
              flashNotice(`Exported ECZ SBA Broadsheet (${rows.length} learners, ${subjects.length} subjects) to ${filename}.`);
            }}
            className="flex items-center justify-between gap-3 p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-xs font-bold text-emerald-950">ECZ SBA Broadsheet</div>
              <div className="text-[11px] text-emerald-700 mt-0.5">All subjects matrix, ECZ grades &amp; learner averages</div>
            </div>
            <Download className="w-4 h-4 text-emerald-700 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              const att = dbStore.getAttendance();
              const targetIdsSet = new Set(targetStudents.map((s) => Number(s.student_id)));
              const scopedAtt = att.filter((a) => targetIdsSet.has(Number(a.student_id)));
              const recentDates = Array.from(new Set(scopedAtt.map((a) => a.date))).sort().slice(-15);
              const header: CsvCell[] = [
                'Admission No',
                'Learner Full Name',
                'Class',
                'Gender',
                'Present',
                'Absent',
                'Late',
                'Rate %',
                ...recentDates,
              ];
              const rows: CsvCell[][] = targetStudents.map((st) => {
                const cls = classes.find((c) => c.class_id === st.class_id);
                const recs = scopedAtt.filter((a) => Number(a.student_id) === Number(st.student_id));
                const present = recs.filter((r) => r.status === 'present').length;
                const absent = recs.filter((r) => r.status === 'absent').length;
                const late = recs.filter((r) => r.status === 'late').length;
                const rate = recs.length > 0 ? Math.round(((present + late) / recs.length) * 100) : 100;
                return [
                  st.admission_no,
                  `${st.first_name} ${st.last_name}`,
                  cls ? `${cls.class_name} (${cls.section})` : st.class_name || '',
                  st.gender || '',
                  present,
                  absent,
                  late,
                  `${rate}%`,
                  ...recentDates.map((dt) => {
                    const match = recs.find((r) => r.date === dt);
                    return match ? match.status.charAt(0).toUpperCase() : '-';
                  }),
                ];
              });
              const filename = `Official_Attendance_Register_${safeFileSlug(selectedClassLabel)}_${safeFileSlug(selectedTerm)}.csv`;
              triggerCsvDownload(filename, [header, ...rows]);
              flashNotice(`Exported Official Class Attendance Register (${rows.length} learners) to ${filename}.`);
            }}
            className="flex items-center justify-between gap-3 p-4 rounded-xl border border-teal-200 bg-teal-50/50 hover:bg-teal-50 text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-xs font-bold text-teal-950">Official Class Attendance Register</div>
              <div className="text-[11px] text-teal-700 mt-0.5">MoE session-by-session register &amp; attendance rates</div>
            </div>
            <Download className="w-4 h-4 text-teal-700 shrink-0" />
          </button>
        </div>
      </div>

      {/* 7. SCHOOL ANALYTICS & CUSTOM REPORT BUILDER */}
      {(() => {
        type CustomDataset =
          | 'students'
          | 'attendance'
          | 'marks'
          | 'fees_refunds'
          | 'discipline'
          | 'library_loans'
          | 'inventory'
          | 'placement';

        const datasetColumns: Record<CustomDataset, { key: string; label: string }[]> = {
          students: [
            { key: 'admission_no', label: 'Admission No' },
            { key: 'name', label: 'Full Name' },
            { key: 'class_name', label: 'Class' },
            { key: 'gender', label: 'Gender' },
            { key: 'guardian_name', label: 'Guardian' },
            { key: 'guardian_phone', label: 'Guardian Phone' },
          ],
          attendance: [
            { key: 'admission_no', label: 'Admission No' },
            { key: 'name', label: 'Student' },
            { key: 'class_name', label: 'Class' },
            { key: 'present', label: 'Present' },
            { key: 'absent', label: 'Absent' },
            { key: 'late', label: 'Late' },
            { key: 'rate', label: 'Rate %' },
          ],
          marks: [
            { key: 'admission_no', label: 'Admission No' },
            { key: 'name', label: 'Student' },
            { key: 'class_name', label: 'Class' },
            { key: 'subject', label: 'Subject' },
            { key: 'score', label: 'Score %' },
            { key: 'grade', label: 'Grade' },
          ],
          fees_refunds: [
            { key: 'admission_no', label: 'Admission No' },
            { key: 'name', label: 'Student' },
            { key: 'title', label: 'Invoice' },
            { key: 'billed', label: 'Billed (ZMW)' },
            { key: 'paid', label: 'Paid (ZMW)' },
            { key: 'refunded', label: 'Refunded (ZMW)' },
            { key: 'balance', label: 'Balance (ZMW)' },
            { key: 'status', label: 'Status' },
          ],
          discipline: [
            { key: 'incident_date', label: 'Date' },
            { key: 'student_name', label: 'Student' },
            { key: 'class_name', label: 'Class' },
            { key: 'category', label: 'Category' },
            { key: 'severity', label: 'Severity' },
            { key: 'title', label: 'Summary' },
            { key: 'status', label: 'Status' },
          ],
          library_loans: [
            { key: 'book_title', label: 'Book Title' },
            { key: 'borrower_name', label: 'Borrower' },
            { key: 'borrower_code', label: 'Code' },
            { key: 'issue_date', label: 'Issued' },
            { key: 'due_date', label: 'Due Date' },
            { key: 'status', label: 'Status' },
          ],
          inventory: [
            { key: 'asset_code', label: 'Asset Code' },
            { key: 'name', label: 'Item Name' },
            { key: 'category', label: 'Category' },
            { key: 'location', label: 'Location' },
            { key: 'quantity', label: 'Qty' },
            { key: 'unit_cost', label: 'Unit Cost (ZMW)' },
            { key: 'condition', label: 'Condition' },
          ],
          placement: [
            { key: 'student_name', label: 'Student' },
            { key: 'graduation_year', label: 'Cohort Year' },
            { key: 'pathway', label: 'Pathway' },
            { key: 'institution_name', label: 'Institution' },
            { key: 'program_name', label: 'Programme' },
            { key: 'scholarship_status', label: 'Funding' },
            { key: 'status', label: 'Status' },
          ],
        };

        return (
          <CustomAnalyticsPanel
            classes={classes}
            students={students}
            targetStudents={targetStudents}
            selectedNumericClassId={selectedNumericClassId}
            selectedTerm={selectedTerm}
            selectedClassLabel={selectedClassLabel}
            canViewFeeReports={canViewFeeReports}
            datasetColumns={datasetColumns}
            onFlash={flashNotice}
          />
        );
      })()}

      {showReportCards && (
        <LazyModuleBoundary name="Printable Report Cards" modal>
          <PrintableReportCardModal
            student={targetStudents[0]}
            initialTerm={selectedTerm}
            onClose={() => setShowReportCards(false)}
          />
        </LazyModuleBoundary>
      )}
    </div>
  );
};

interface CustomAnalyticsPanelProps {
  classes: ReturnType<typeof dbStore.getClasses>;
  students: ReturnType<typeof dbStore.getStudents>;
  targetStudents: ReturnType<typeof dbStore.getStudents>;
  selectedNumericClassId: number | 'all';
  selectedTerm: string;
  selectedClassLabel: string;
  canViewFeeReports: boolean;
  datasetColumns: Record<
    'students' | 'attendance' | 'marks' | 'fees_refunds' | 'discipline' | 'library_loans' | 'inventory' | 'placement',
    { key: string; label: string }[]
  >;
  onFlash: (msg: string) => void;
}

const CustomAnalyticsPanel: React.FC<CustomAnalyticsPanelProps> = ({
  classes,
  students,
  targetStudents,
  selectedNumericClassId,
  selectedTerm,
  selectedClassLabel,
  canViewFeeReports,
  datasetColumns,
  onFlash,
}) => {
  type DatasetKey = keyof typeof datasetColumns;
  const [dataset, setDataset] = useState<DatasetKey>('students');
  const [selectedCols, setSelectedCols] = useState<string[]>(() =>
    datasetColumns.students.map((c) => c.key)
  );

  const handleDatasetChange = (next: DatasetKey) => {
    setDataset(next);
    setSelectedCols(datasetColumns[next].map((c) => c.key));
  };

  const toggleCol = (key: string) => {
    setSelectedCols((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((k) => k !== key) : prev) : [...prev, key]
    );
  };

  // School Analytics KPIs
  const attendanceAll = dbStore.getAttendance();
  const targetIds = new Set(targetStudents.map((s) => s.student_id));
  const scopedAtt = attendanceAll.filter((a) => targetIds.has(a.student_id));
  const attRate =
    scopedAtt.length > 0
      ? Math.round((scopedAtt.filter((a) => a.status === 'present' || a.status === 'late').length / scopedAtt.length) * 100)
      : 100;

  const feesAll = dbStore.getFees().filter((f) => targetIds.has(f.student_id));
  const feeBilled = feesAll.reduce((s, f) => s + (Number(f.total_amount) || 0), 0);
  const feePaid = feesAll.reduce((s, f) => s + (Number(f.paid_amount) || 0), 0);
  const feeRate = feeBilled > 0 ? Math.round((feePaid / feeBilled) * 100) : 0;

  const refundsAll = dbStore.getFeeRefunds().filter((r) => targetIds.has(r.student_id) && r.status === 'processed');
  const totalRefunded = refundsAll.reduce((s, r) => s + (Number(r.amount) || 0), 0);

  const marksAll = dbStore
    .getSubjectScores()
    .filter((m) => targetIds.has(m.student_id) && dbStore.normalizeTermKey(m.term) === dbStore.normalizeTermKey(selectedTerm));
  const passCount = marksAll.filter((m) => (Number(m.final_score) || 0) >= 50).length;
  const passRate = marksAll.length > 0 ? Math.round((passCount / marksAll.length) * 100) : 0;

  const maleCount = targetStudents.filter((s) => String(s.gender || '').toLowerCase() === 'male').length;
  const femaleCount = targetStudents.filter((s) => String(s.gender || '').toLowerCase() === 'female').length;

  const disciplineOpen = dbStore.getDisciplineRecords().filter((d) => targetIds.has(d.student_id) && d.status === 'open').length;
  const activeLoans = dbStore.getLibraryLoans().filter((l) => l.status !== 'returned').length;

  const buildRows = (): Record<string, CsvCell>[] => {
    if (dataset === 'students') {
      const allUsers = dbStore.getUsers();
      return targetStudents.map((s) => {
        const cls = classes.find((c) => c.class_id === s.class_id);
        const guardian = s.parent_id ? allUsers.find((u) => Number(u.id) === Number(s.parent_id)) : undefined;
        return {
          admission_no: s.admission_no,
          name: `${s.first_name} ${s.last_name}`,
          class_name: cls ? `${cls.class_name} (${cls.section})` : s.class_name || '',
          gender: s.gender || 'Unspecified',
          guardian_name: s.parent_name || guardian?.privileges?.full_name || guardian?.username || '',
          guardian_phone: guardian?.email || '',
        };
      });
    }
    if (dataset === 'attendance') {
      return targetStudents.map((s) => {
        const recs = attendanceAll.filter((a) => a.student_id === s.student_id);
        const present = recs.filter((r) => r.status === 'present').length;
        const absent = recs.filter((r) => r.status === 'absent').length;
        const late = recs.filter((r) => r.status === 'late').length;
        const rate = recs.length > 0 ? Math.round(((present + late) / recs.length) * 100) : 100;
        return {
          admission_no: s.admission_no,
          name: `${s.first_name} ${s.last_name}`,
          class_name: s.class_name || '',
          present,
          absent,
          late,
          rate: `${rate}%`,
        };
      });
    }
    if (dataset === 'marks') {
      return marksAll.map((m) => {
        const stu = students.find((s) => s.student_id === m.student_id);
        return {
          admission_no: stu?.admission_no || '',
          name: stu ? `${stu.first_name} ${stu.last_name}` : String(m.student_id),
          class_name: stu?.class_name || '',
          subject: m.subject_name,
          score: m.final_score ?? 0,
          grade: m.grade || '',
        };
      });
    }
    if (dataset === 'fees_refunds') {
      const refunds = dbStore.getFeeRefunds();
      return feesAll.map((f) => {
        const refAmt = refunds
          .filter((r) => Number(r.fee_id) === Number(f.fee_id) && r.status === 'processed')
          .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
        const total = Number(f.total_amount) || 0;
        const paid = Number(f.paid_amount) || 0;
        return {
          admission_no: f.admission_no,
          name: `${f.first_name || ''} ${f.last_name || ''}`.trim(),
          title: f.title,
          billed: total.toFixed(2),
          paid: paid.toFixed(2),
          refunded: refAmt.toFixed(2),
          balance: Math.max(0, total - paid).toFixed(2),
          status: f.status.toUpperCase(),
        };
      });
    }
    if (dataset === 'discipline') {
      return dbStore
        .getDisciplineRecords(selectedNumericClassId === 'all' ? undefined : { classIds: [selectedNumericClassId] })
        .map((d) => ({
          incident_date: d.incident_date,
          student_name: d.student_name,
          class_name: d.class_name,
          category: d.category,
          severity: d.severity,
          title: d.title,
          status: d.status.toUpperCase(),
        }));
    }
    if (dataset === 'library_loans') {
      return dbStore.getLibraryLoans().map((l) => ({
        book_title: l.book_title,
        borrower_name: l.borrower_name,
        borrower_code: l.borrower_code,
        issue_date: l.issue_date,
        due_date: l.due_date,
        status: l.status.toUpperCase(),
      }));
    }
    if (dataset === 'inventory') {
      return dbStore.getInventoryItems().map((i) => ({
        asset_code: i.asset_code,
        name: i.name,
        category: i.category,
        location: i.location,
        quantity: i.quantity,
        unit_cost: i.unit_cost_zmw.toFixed(2),
        condition: i.condition,
      }));
    }
    return dbStore.getPlacementRecords().map((p) => ({
      student_name: p.student_name,
      graduation_year: p.graduation_year,
      pathway: p.pathway,
      institution_name: p.institution_name,
      program_name: p.program_name,
      scholarship_status: p.scholarship_status,
      status: p.status,
    }));
  };

  const rows = buildRows();
  const activeCols = datasetColumns[dataset].filter((c) => selectedCols.includes(c.key));

  const handleExportCustomCsv = () => {
    const header = activeCols.map((c) => c.label);
    const csvRows = rows.map((r) => activeCols.map((c) => r[c.key] ?? ''));
    const filename = `Custom_${dataset}_${safeFileSlug(selectedClassLabel)}_${safeFileSlug(selectedTerm)}.csv`;
    triggerCsvDownload(filename, [header, ...csvRows]);
    onFlash(`Exported ${csvRows.length} custom ${dataset.replace('_', ' ')} row(s) to ${filename}.`);
  };

  return (
    <div className="space-y-5">
      {/* School Analytics Snapshot */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-slate-900">School Analytics &amp; Performance Overview</h4>
            <p className="text-xs text-slate-500">
              Live metrics for {selectedClassLabel.replace(/_/g, ' ')} · {selectedTerm}
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Gender Split: {maleCount} M / {femaleCount} F ({targetStudents.length} Total)
          </span>
        </div>

        <div className={`grid grid-cols-2 ${canViewFeeReports ? 'lg:grid-cols-5' : 'lg:grid-cols-3'} gap-3`}>
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-[10px] font-bold uppercase text-slate-500">Attendance Rate</div>
            <div className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-1">{attRate}%</div>
            <div className="h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-teal-600" style={{ width: `${attRate}%` }} />
            </div>
          </div>
          {canViewFeeReports && (
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
              <div className="text-[10px] font-bold uppercase text-slate-500">Fee Collection</div>
              <div className="text-lg font-bold text-emerald-700 font-mono tabular-nums mt-1">{feeRate}%</div>
              <div className="h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
                <div className="h-full bg-emerald-600" style={{ width: `${feeRate}%` }} />
              </div>
            </div>
          )}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-[10px] font-bold uppercase text-slate-500">Subject Pass Rate</div>
            <div className="text-lg font-bold text-indigo-700 font-mono tabular-nums mt-1">{passRate}%</div>
            <div className="text-[11px] text-slate-500 mt-1">{marksAll.length} scores logged</div>
          </div>
          {canViewFeeReports && (
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
              <div className="text-[10px] font-bold uppercase text-slate-500">Refunds Processed</div>
              <div className="text-lg font-bold text-rose-700 font-mono tabular-nums mt-1">
                K {totalRefunded.toLocaleString('en-ZM', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">{refundsAll.length} refund(s)</div>
            </div>
          )}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-[10px] font-bold uppercase text-slate-500">Services Activity</div>
            <div className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-1">
              {disciplineOpen} / {activeLoans}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Open Discipline / Library Loans</div>
          </div>
        </div>
      </div>

      {/* Custom Report Builder */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Custom Report Builder</h4>
            <p className="text-xs text-slate-500">
              Select a school dataset, choose the exact columns to include, preview live rows, and export CSV.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={!canViewFeeReports && dataset === 'fees_refunds' ? 'students' : dataset}
              onChange={(e) => handleDatasetChange(e.target.value as DatasetKey)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold text-slate-800"
            >
              <option value="students">Students Directory</option>
              <option value="attendance">Attendance Register</option>
              <option value="marks">Exam Marks &amp; Grades</option>
              {canViewFeeReports && <option value="fees_refunds">Fee Balances &amp; Refunds</option>}
              <option value="discipline">Discipline &amp; Conduct</option>
              <option value="library_loans">Library Circulation</option>
              <option value="inventory">Inventory &amp; Assets</option>
              <option value="placement">Career Placement</option>
            </select>
            <button
              type="button"
              onClick={handleExportCustomCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Custom CSV ({rows.length})</span>
            </button>
          </div>
        </div>

        {/* Column Checkboxes */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mr-1">Columns:</span>
          {datasetColumns[dataset].map((col) => {
            const active = selectedCols.includes(col.key);
            return (
              <label
                key={col.key}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border cursor-pointer select-none ${
                  active
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-800 font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleCol(col.key)}
                  className="rounded border-slate-300"
                />
                <span>{col.label}</span>
              </label>
            );
          })}
        </div>

        {/* Preview Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                {activeCols.map((col) => (
                  <th key={col.key} className="py-2.5 px-3">{col.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.slice(0, 20).map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {activeCols.map((col) => (
                    <td key={col.key} className="py-2 px-3 text-slate-700 font-mono text-[11px]">
                      {String(row[col.key] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={activeCols.length} className="py-6 text-center text-slate-500">
                    No records match the current class/term scope for this dataset.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {rows.length > 20 && (
          <p className="text-[11px] text-slate-500">
            Showing first 20 of {rows.length} rows. Click Export Custom CSV to download all rows.
          </p>
        )}
      </div>
    </div>
  );
};

