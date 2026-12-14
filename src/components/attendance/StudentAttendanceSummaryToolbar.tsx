import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
} from 'lucide-react';
import { AttendanceRecord, AttendanceStatus, SchoolClass, Student } from '../../types';
import { dbStore } from '../../services/dbStore';
import {
  buildStudentDailyAttendanceSummary,
  buildStudentMonthlyAttendanceSummary,
  exportStudentDailyAttendanceCsv,
  exportStudentDailyAttendancePdf,
  exportStudentMonthlyAttendanceCsv,
  exportStudentMonthlyAttendancePdf,
} from '../../services/attendanceExport';

interface StudentAttendanceSummaryToolbarProps {
  classId: number;
  classes: SchoolClass[];
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  selectedDate: string;
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  viewMode: 'daily' | 'monthly';
  onChangeViewMode: (mode: 'daily' | 'monthly') => void;
  allowAllClasses?: boolean;
  term?: string;
  liveOverrides?: Record<number, { status: AttendanceStatus; remarks?: string }>;
  onNotify?: (msg: string) => void;
}

export const StudentAttendanceSummaryToolbar: React.FC<StudentAttendanceSummaryToolbarProps> = ({
  classId,
  classes,
  students,
  attendanceRecords,
  selectedDate,
  selectedMonth,
  onChangeMonth,
  viewMode,
  onChangeViewMode,
  allowAllClasses = false,
  term,
  liveOverrides,
  onNotify,
}) => {
  const [exportScopeAll, setExportScopeAll] = useState(false);
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const effectiveClassId: number | 'all' =
    allowAllClasses && exportScopeAll ? 'all' : classId;

  const dailySummary = useMemo(
    () =>
      buildStudentDailyAttendanceSummary({
        date: selectedDate,
        classId: effectiveClassId,
        classes,
        students,
        attendanceRecords,
        liveOverrides: effectiveClassId === 'all' ? undefined : liveOverrides,
      }),
    [selectedDate, effectiveClassId, classes, students, attendanceRecords, liveOverrides]
  );

  const monthlySummary = useMemo(
    () =>
      buildStudentMonthlyAttendanceSummary({
        month: selectedMonth,
        classId: effectiveClassId,
        classes,
        students,
        attendanceRecords,
      }),
    [selectedMonth, effectiveClassId, classes, students, attendanceRecords]
  );

  const activeTerm = term || dbStore.getCurrentTerm();

  const handleDailyCsv = () => {
    const res = exportStudentDailyAttendanceCsv({
      summary: dailySummary,
      term: activeTerm,
    });
    onNotify?.(`Exported daily attendance summary (${res.rowCount} learners) to ${res.filename}.`);
  };

  const handleDailyPdf = async () => {
    setExportingKey('daily_pdf');
    try {
      const res = await exportStudentDailyAttendancePdf({
        summary: dailySummary,
        term: activeTerm,
      });
      onNotify?.(`Downloaded daily attendance PDF (${res.pageCount} page${res.pageCount > 1 ? 's' : ''}): ${res.filename}.`);
    } catch (err) {
      console.error('Daily attendance PDF export failed:', err);
      onNotify?.('Failed to generate daily attendance PDF. Please try again.');
    } finally {
      setExportingKey(null);
    }
  };

  const handleMonthlyCsv = () => {
    const res = exportStudentMonthlyAttendanceCsv({
      summary: monthlySummary,
      term: activeTerm,
    });
    onNotify?.(`Exported monthly attendance summary (${res.rowCount} learners) to ${res.filename}.`);
  };

  const handleMonthlyPdf = async () => {
    setExportingKey('monthly_pdf');
    try {
      const res = await exportStudentMonthlyAttendancePdf({
        summary: monthlySummary,
        term: activeTerm,
      });
      onNotify?.(`Downloaded monthly attendance PDF (${res.pageCount} page${res.pageCount > 1 ? 's' : ''}): ${res.filename}.`);
    } catch (err) {
      console.error('Monthly attendance PDF export failed:', err);
      onNotify?.('Failed to generate monthly attendance PDF. Please try again.');
    } finally {
      setExportingKey(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Control Strip: View Switcher + Scope + Month Picker + Direct CSV/PDF Exports */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Daily / Monthly View Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => onChangeViewMode('daily')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                  viewMode === 'daily'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Daily Register</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('monthly')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                  viewMode === 'monthly'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Monthly Summary</span>
              </button>
            </div>

            {allowAllClasses && (
              <select
                aria-label="Attendance export scope"
                value={exportScopeAll ? 'all' : 'selected'}
                onChange={(e) => setExportScopeAll(e.target.value === 'all')}
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-semibold"
              >
                <option value="selected">Selected Class Only</option>
                <option value="all">All Classes (School-Wide)</option>
              </select>
            )}

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase">Month:</span>
              <input
                type="month"
                aria-label="Attendance summary month"
                value={selectedMonth}
                onChange={(e) => onChangeMonth(e.target.value)}
                className="px-2.5 py-1 border border-slate-200 rounded-lg bg-white text-slate-800 font-mono text-xs"
              />
            </div>
          </div>

          {/* Direct Daily & Monthly CSV / PDF Export Actions */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={handleDailyCsv}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-900 font-semibold cursor-pointer transition-colors"
              title={`Export Daily Attendance Summary CSV for ${selectedDate}`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Daily CSV</span>
            </button>
            <button
              type="button"
              disabled={exportingKey === 'daily_pdf'}
              onClick={handleDailyPdf}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-900 font-semibold cursor-pointer transition-colors disabled:opacity-60"
              title={`Download Daily Attendance Summary PDF for ${selectedDate}`}
            >
              {exportingKey === 'daily_pdf' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-rose-600" />
              )}
              <span>Daily PDF</span>
            </button>

            <span className="hidden sm:inline-block w-px h-5 bg-slate-300 mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={handleMonthlyCsv}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-teal-200 bg-white hover:bg-teal-50 text-teal-900 font-semibold cursor-pointer transition-colors"
              title={`Export Monthly Attendance Summary CSV for ${monthlySummary.monthLabel}`}
            >
              <Download className="w-3.5 h-3.5 text-teal-600" />
              <span>Monthly CSV</span>
            </button>
            <button
              type="button"
              disabled={exportingKey === 'monthly_pdf'}
              onClick={handleMonthlyPdf}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer transition-colors disabled:opacity-60"
              title={`Download Monthly Attendance Summary PDF for ${monthlySummary.monthLabel}`}
            >
              {exportingKey === 'monthly_pdf' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span>Monthly PDF</span>
            </button>
          </div>
        </div>

        {/* Live Summary Strip */}
        {viewMode === 'daily' ? (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-200/80 text-xs">
            <div className="bg-white rounded-lg border border-slate-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-slate-500">Learners</div>
              <div className="text-sm font-bold font-mono tabular-nums text-slate-900">{dailySummary.totalStudents}</div>
            </div>
            <div className="bg-white rounded-lg border border-emerald-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-emerald-700">Present</div>
              <div className="text-sm font-bold font-mono tabular-nums text-emerald-700">{dailySummary.present}</div>
            </div>
            <div className="bg-white rounded-lg border border-rose-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-rose-700">Absent</div>
              <div className="text-sm font-bold font-mono tabular-nums text-rose-700">{dailySummary.absent}</div>
            </div>
            <div className="bg-white rounded-lg border border-amber-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-amber-700">Late</div>
              <div className="text-sm font-bold font-mono tabular-nums text-amber-700">{dailySummary.late}</div>
            </div>
            <div className="bg-white rounded-lg border border-blue-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-blue-700">Excused</div>
              <div className="text-sm font-bold font-mono tabular-nums text-blue-700">{dailySummary.excused}</div>
            </div>
            <div className="bg-white rounded-lg border border-slate-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-slate-500">Daily Rate</div>
              <div className="text-sm font-bold font-mono tabular-nums text-[#198A00]">
                {dailySummary.attendanceRatePct}%
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-200/80 text-xs">
            <div className="bg-white rounded-lg border border-slate-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-slate-500">Learners</div>
              <div className="text-sm font-bold font-mono tabular-nums text-slate-900">{monthlySummary.totalStudents}</div>
            </div>
            <div className="bg-white rounded-lg border border-slate-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-slate-500">Days Logged</div>
              <div className="text-sm font-bold font-mono tabular-nums text-slate-900">{monthlySummary.recordedDaysCount}</div>
            </div>
            <div className="bg-white rounded-lg border border-emerald-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-emerald-700">Present Marks</div>
              <div className="text-sm font-bold font-mono tabular-nums text-emerald-700">{monthlySummary.totalPresent}</div>
            </div>
            <div className="bg-white rounded-lg border border-rose-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-rose-700">Absent Marks</div>
              <div className="text-sm font-bold font-mono tabular-nums text-rose-700">{monthlySummary.totalAbsent}</div>
            </div>
            <div className="bg-white rounded-lg border border-amber-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-amber-700">Late / Excused</div>
              <div className="text-sm font-bold font-mono tabular-nums text-amber-700">
                {monthlySummary.totalLate + monthlySummary.totalExcused}
              </div>
            </div>
            <div className="bg-white rounded-lg border border-slate-200 px-3 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-slate-500">Monthly Rate</div>
              <div className="text-sm font-bold font-mono tabular-nums text-[#198A00]">
                {monthlySummary.overallRatePct !== null ? `${monthlySummary.overallRatePct}%` : '—'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Monthly Summary Table Preview */}
      {viewMode === 'monthly' && (
        <div className="space-y-4">
          <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Admission No</th>
                  <th className="py-2.5 px-3">Learner</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3 text-right">Present</th>
                  <th className="py-2.5 px-3 text-right">Absent</th>
                  <th className="py-2.5 px-3 text-right">Late</th>
                  <th className="py-2.5 px-3 text-right">Excused</th>
                  <th className="py-2.5 px-3 text-right">Days Logged</th>
                  <th className="py-2.5 px-3 text-right">Rate %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlySummary.rows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-500">
                      No learners found in this scope.
                    </td>
                  </tr>
                ) : (
                  monthlySummary.rows.map((r, idx) => (
                    <tr key={r.student_id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{r.admission_no}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{r.full_name}</td>
                      <td className="py-2.5 px-3 text-slate-600">{r.class_label}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {r.present}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-700 tabular-nums">
                        {r.absent}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-amber-700 tabular-nums">
                        {r.late}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-blue-700 tabular-nums">
                        {r.excused}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 tabular-nums">
                        {r.daysLogged}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                        {r.attendanceRatePct !== null ? (
                          <span
                            className={
                              r.attendanceRatePct >= 85
                                ? 'text-emerald-700'
                                : r.attendanceRatePct >= 70
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }
                          >
                            {r.attendanceRatePct}%
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {monthlySummary.classBreakdown.length > 1 && (
            <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Class-by-Class Summary ({monthlySummary.monthLabel})
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/60 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px]">
                    <th className="py-2 px-3">Class</th>
                    <th className="py-2 px-3 text-right">Learners</th>
                    <th className="py-2 px-3 text-right">Present</th>
                    <th className="py-2 px-3 text-right">Absent</th>
                    <th className="py-2 px-3 text-right">Late</th>
                    <th className="py-2 px-3 text-right">Excused</th>
                    <th className="py-2 px-3 text-right">Rate %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlySummary.classBreakdown.map((cb) => (
                    <tr key={cb.classLabel}>
                      <td className="py-2 px-3 font-semibold text-slate-900">{cb.classLabel}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{cb.learnersCount}</td>
                      <td className="py-2 px-3 text-right font-mono text-emerald-700 tabular-nums">{cb.present}</td>
                      <td className="py-2 px-3 text-right font-mono text-rose-700 tabular-nums">{cb.absent}</td>
                      <td className="py-2 px-3 text-right font-mono text-amber-700 tabular-nums">{cb.late}</td>
                      <td className="py-2 px-3 text-right font-mono text-blue-700 tabular-nums">{cb.excused}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {cb.ratePct !== null ? `${cb.ratePct}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
