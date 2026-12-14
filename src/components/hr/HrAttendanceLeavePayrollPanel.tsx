import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  Trash2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import {
  exportHrDailyAttendanceCsv,
  exportHrDailyAttendancePdf,
  exportHrMonthlyAttendanceCsv,
  exportHrMonthlyAttendancePdf,
  HrDailyRowInput,
} from '../../services/attendanceExport';
import {
  HrAttendanceStatus,
  HrEmployee,
  HrLeaveRequest,
  HrLeaveStatus,
  HrLeaveType,
  HrModuleKey,
  PayslipRecord,
  StaffPayrollProfile,
} from '../../types';

interface HrAttendanceLeavePayrollPanelProps {
  activeModule: Extract<HrModuleKey, 'hr_attendance' | 'hr_leave' | 'hr_payroll' | 'hr_payslips'>;
  currentUserId?: number;
  actorName: string;
  selfServiceOnly?: boolean;
  onDataChanged: () => void;
}

const LEAVE_TYPES: HrLeaveType[] = [
  'Annual Leave',
  'Sick Leave',
  'Maternity / Paternity',
  'Study Leave',
  'Compassionate',
  'Unpaid Leave',
];

const fmtZmw = (val: number) =>
  `K${(Number(val) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const HrAttendanceLeavePayrollPanel: React.FC<HrAttendanceLeavePayrollPanelProps> = ({
  activeModule,
  currentUserId,
  actorName,
  selfServiceOnly = false,
  onDataChanged,
}) => {
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const employees = dbStore.getHrEmployees(false);
  const myEmployee: HrEmployee | undefined = useMemo(
    () => (currentUserId ? dbStore.getHrEmployeeByUserId(currentUserId) : undefined),
    [currentUserId, employees]
  );

  // ---------------- Employee Attendance State ----------------
  const todayStr = new Date().toISOString().split('T')[0];
  const [attDate, setAttDate] = useState(todayStr);
  const [attMonth, setAttMonth] = useState(todayStr.slice(0, 7));
  const [attViewMode, setAttViewMode] = useState<'daily' | 'monthly'>('daily');
  const [exportingAttKey, setExportingAttKey] = useState<'daily_pdf' | 'monthly_pdf' | null>(null);
  const [attDraft, setAttDraft] = useState<
    Record<
      string,
      {
        status: HrAttendanceStatus;
        check_in_time: string;
        check_out_time: string;
        remarks: string;
      }
    >
  >({});

  // ---------------- Leave Management State ----------------
  const [leaveFilter, setLeaveFilter] = useState<'all' | HrLeaveStatus>('all');
  const [leaveForm, setLeaveForm] = useState({
    employee_id: myEmployee?.employee_id || employees[0]?.employee_id || '',
    leave_type: 'Annual Leave' as HrLeaveType,
    start_date: todayStr,
    end_date: todayStr,
    reason: '',
  });
  const [balanceEmpId, setBalanceEmpId] = useState<string>(
    myEmployee?.employee_id || employees[0]?.employee_id || ''
  );
  const [reviewingLeaveId, setReviewingLeaveId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  // ---------------- Payroll & Payslips State ----------------
  const [payPeriod, setPayPeriod] = useState(todayStr.slice(0, 7));
  const [editingProfile, setEditingProfile] = useState<StaffPayrollProfile | null>(null);
  const [confirmDeleteProfId, setConfirmDeleteProfId] = useState<string | null>(null);
  const [confirmDeletePayslipId, setConfirmDeletePayslipId] = useState<string | null>(null);
  const [payingSlipId, setPayingSlipId] = useState<string | null>(null);
  const [paymentRefInput, setPaymentRefInput] = useState('');
  const [previewPayslip, setPreviewPayslip] = useState<PayslipRecord | null>(null);

  const systemInfo = dbStore.getSystemInfo();
  const payrollProfiles = dbStore.getStaffPayrollProfiles();
  const allPayslips = dbStore.getPayslips(payPeriod === 'all' ? undefined : payPeriod);

  // ---------------- Attendance Helpers ----------------
  const existingDayRecords = useMemo(() => dbStore.getHrAttendance({ date: attDate }), [attDate, employees]);
  const monthlySummaries = useMemo(() => dbStore.getHrMonthlyAttendanceSummary(attMonth), [attMonth, employees]);
  const myAttendanceHistory = useMemo(
    () =>
      selfServiceOnly
        ? dbStore.getHrAttendance({
            employeeId: myEmployee?.employee_id,
            userId: currentUserId,
          })
        : [],
    [selfServiceOnly, myEmployee, currentUserId]
  );

  const getRowDraft = (empId: string) => {
    if (attDraft[empId]) return attDraft[empId];
    const saved = existingDayRecords.find((r) => r.employee_id === empId);
    return {
      status: (saved?.status || 'present') as HrAttendanceStatus,
      check_in_time: saved?.check_in_time || '07:30',
      check_out_time: saved?.check_out_time || '16:00',
      remarks: saved?.remarks || '',
    };
  };

  const updateRowDraft = (
    empId: string,
    patch: Partial<{ status: HrAttendanceStatus; check_in_time: string; check_out_time: string; remarks: string }>
  ) => {
    const base = getRowDraft(empId);
    setAttDraft((prev) => ({
      ...prev,
      [empId]: { ...base, ...patch },
    }));
  };

  const handleMarkAllPresent = () => {
    const next: typeof attDraft = { ...attDraft };
    employees.forEach((emp) => {
      const cur = getRowDraft(emp.employee_id);
      next[emp.employee_id] = { ...cur, status: 'present', check_in_time: cur.check_in_time || '07:30' };
    });
    setAttDraft(next);
  };

  const handleSaveAttendance = () => {
    const batch = employees.map((emp) => {
      const d = getRowDraft(emp.employee_id);
      return {
        employee_id: emp.employee_id,
        status: d.status,
        check_in_time: d.status === 'absent' || d.status === 'on_leave' ? '' : d.check_in_time,
        check_out_time: d.status === 'absent' || d.status === 'on_leave' ? '' : d.check_out_time,
        remarks: d.remarks,
      };
    });
    dbStore.saveHrAttendanceBatch(batch, attDate, actorName);
    setAttDraft({});
    onDataChanged();
    setNotice({ tone: 'success', text: `Saved daily attendance roll call for ${employees.length} staff on ${attDate}.` });
  };

  const buildDailyExportRows = (): HrDailyRowInput[] =>
    employees.map((emp) => {
      const draft = getRowDraft(emp.employee_id);
      return {
        employee: emp,
        status: draft.status,
        check_in_time: draft.check_in_time,
        check_out_time: draft.check_out_time,
        remarks: draft.remarks,
      };
    });

  const handleExportDailyCsv = () => {
    const res = exportHrDailyAttendanceCsv({
      date: attDate,
      rows: buildDailyExportRows(),
      schoolName: systemInfo.school_name,
    });
    setNotice({ tone: 'success', text: `Exported daily staff attendance (${res.rowCount} staff) to ${res.filename}.` });
  };

  const handleExportDailyPdf = async () => {
    setExportingAttKey('daily_pdf');
    try {
      const res = await exportHrDailyAttendancePdf({
        date: attDate,
        rows: buildDailyExportRows(),
        systemInfo,
      });
      setNotice({
        tone: 'success',
        text: `Downloaded daily staff attendance PDF (${res.pageCount} page${res.pageCount > 1 ? 's' : ''}): ${res.filename}.`,
      });
    } catch (err) {
      console.error('Daily staff attendance PDF export failed:', err);
      setNotice({ tone: 'error', text: 'Failed to generate daily staff attendance PDF.' });
    } finally {
      setExportingAttKey(null);
    }
  };

  const handleExportMonthlyCsv = () => {
    const res = exportHrMonthlyAttendanceCsv({
      month: attMonth,
      summaries: monthlySummaries,
      records: dbStore.getHrAttendance({ monthPrefix: attMonth }),
      schoolName: systemInfo.school_name,
    });
    setNotice({ tone: 'success', text: `Exported monthly staff attendance (${res.rowCount} staff) to ${res.filename}.` });
  };

  const handleExportMonthlyPdf = async () => {
    setExportingAttKey('monthly_pdf');
    try {
      const res = await exportHrMonthlyAttendancePdf({
        month: attMonth,
        summaries: monthlySummaries,
        systemInfo,
      });
      setNotice({
        tone: 'success',
        text: `Downloaded monthly staff attendance PDF (${res.pageCount} page${res.pageCount > 1 ? 's' : ''}): ${res.filename}.`,
      });
    } catch (err) {
      console.error('Monthly staff attendance PDF export failed:', err);
      setNotice({ tone: 'error', text: 'Failed to generate monthly staff attendance PDF.' });
    } finally {
      setExportingAttKey(null);
    }
  };

  // ---------------- Leave Helpers ----------------
  const visibleLeaves = useMemo(() => {
    const base = selfServiceOnly
      ? dbStore.getHrLeaveRequests({
          employeeId: myEmployee?.employee_id,
          userId: currentUserId,
          status: leaveFilter,
        })
      : dbStore.getHrLeaveRequests({ status: leaveFilter });
    return base;
  }, [selfServiceOnly, myEmployee, currentUserId, leaveFilter, employees]);

  const leaveBalances = useMemo(() => {
    const targetId = selfServiceOnly ? myEmployee?.employee_id || '' : balanceEmpId;
    return targetId ? dbStore.getEmployeeLeaveBalances(targetId) : [];
  }, [selfServiceOnly, myEmployee, balanceEmpId, visibleLeaves]);

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmpId = selfServiceOnly ? myEmployee?.employee_id || '' : leaveForm.employee_id;
    if (!targetEmpId || !leaveForm.reason.trim()) {
      setNotice({ tone: 'error', text: 'Select an employee record and provide a leave reason.' });
      return;
    }
    if (leaveForm.end_date < leaveForm.start_date) {
      setNotice({ tone: 'error', text: 'End date cannot be earlier than start date.' });
      return;
    }
    const created = dbStore.submitHrLeaveRequest({
      employee_id: targetEmpId,
      leave_type: leaveForm.leave_type,
      start_date: leaveForm.start_date,
      end_date: leaveForm.end_date,
      reason: leaveForm.reason,
    });
    if (created) {
      await apiClient.submitHrLeaveAction({
        action: 'submit',
        leave_id: created.leave_id,
        employee_id: targetEmpId,
        leave_type: created.leave_type,
        start_date: created.start_date,
        end_date: created.end_date,
        reason: created.reason,
      });
      setLeaveForm((prev) => ({ ...prev, reason: '' }));
      onDataChanged();
      setNotice({
        tone: 'success',
        text: `Submitted ${created.leave_type} request (${created.days_count} day${created.days_count > 1 ? 's' : ''}) for ${created.employee_name}.`,
      });
    }
  };

  const handleLeaveDecision = async (leave: HrLeaveRequest, decision: 'approved' | 'rejected' | 'cancelled') => {
    dbStore.reviewHrLeaveRequest(leave.leave_id, decision, actorName, reviewNotes);
    await apiClient.submitHrLeaveAction({
      action: decision === 'cancelled' ? 'cancel' : decision,
      leave_id: leave.leave_id,
      notes: reviewNotes,
    });
    setReviewingLeaveId(null);
    setReviewNotes('');
    onDataChanged();
    setNotice({ tone: 'success', text: `Leave request marked as ${decision}.` });
  };

  // ---------------- Payroll & Payslip Helpers ----------------
  const scopedPayslips = useMemo(() => {
    if (!selfServiceOnly) return allPayslips;
    return allPayslips.filter(
      (ps) =>
        (currentUserId && Number(ps.user_id) === Number(currentUserId)) ||
        (myEmployee && (ps.employee_id === myEmployee.employee_id || ps.employee_code === myEmployee.employee_code))
    );
  }, [allPayslips, selfServiceOnly, currentUserId, myEmployee]);

  const handleSyncHrToPayroll = () => {
    const res = dbStore.syncHrEmployeesToPayroll();
    onDataChanged();
    setNotice({
      tone: 'success',
      text:
        res.addedCount > 0
          ? `Added ${res.addedCount} new staff member(s) to ZMW payroll (${res.totalCount} total profiles).`
          : `All ${employees.length} active HR employees are already linked to payroll.`,
    });
  };

  const handleRunMonthlyPayroll = () => {
    const res = dbStore.generateMonthlyPayrollBatch(payPeriod, actorName);
    onDataChanged();
    setNotice({
      tone: 'success',
      text: `Payroll batch ${payPeriod}: generated ${res.createdCount} payslip(s), skipped ${res.skippedCount} existing.`,
    });
  };

  const handleSavePayrollProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfile) return;
    dbStore.upsertStaffPayrollProfile(editingProfile);
    setEditingProfile(null);
    onDataChanged();
    setNotice({ tone: 'success', text: `Saved ZMW salary structure for ${editingProfile.employee_name}.` });
  };

  const applyZambianStatutoryDefaults = (prof: StaffPayrollProfile): StaffPayrollProfile => {
    const basic = Number(prof.basic_salary) || 0;
    const napsa = Number(Math.min(basic * 0.05, 1708.2).toFixed(2));
    const nhima = Number((basic * 0.01).toFixed(2));
    return { ...prof, napsa_deduction: napsa, nhima_deduction: nhima };
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            notice.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs font-semibold underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* 1. EMPLOYEE ATTENDANCE                                              */}
      {/* =================================================================== */}
      {activeModule === 'hr_attendance' && (
        <div className="space-y-4">
          {selfServiceOnly ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <CalendarCheck2 className="w-4 h-4 text-blue-600" />
                    My Attendance Record
                  </h3>
                  <p className="text-xs text-slate-500">Check-in & punctuality history recorded by school administration.</p>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                  {myAttendanceHistory.length} Day(s) Logged
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Check-In</th>
                      <th className="py-2.5 px-3">Check-Out</th>
                      <th className="py-2.5 px-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myAttendanceHistory.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          No attendance logs recorded for your profile yet.
                        </td>
                      </tr>
                    ) : (
                      myAttendanceHistory.map((r) => (
                        <tr key={r.record_id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">{r.date}</td>
                          <td className="py-2.5 px-3 capitalize font-semibold">{r.status.replace('_', ' ')}</td>
                          <td className="py-2.5 px-3 font-mono">{r.check_in_time || '—'}</td>
                          <td className="py-2.5 px-3 font-mono">{r.check_out_time || '—'}</td>
                          <td className="py-2.5 px-3 text-slate-600">{r.remarks || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAttViewMode('daily')}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 ${
                      attViewMode === 'daily'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Daily Roll Call
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttViewMode('monthly')}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 ${
                      attViewMode === 'monthly'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Monthly Summary
                  </button>
                </div>

                {attViewMode === 'daily' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={attDate}
                      onChange={(e) => {
                        setAttDate(e.target.value);
                        if (e.target.value) setAttMonth(e.target.value.slice(0, 7));
                        setAttDraft({});
                      }}
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg font-mono bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleExportDailyCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-emerald-200 rounded-lg text-emerald-900 bg-white hover:bg-emerald-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                      Daily CSV
                    </button>
                    <button
                      type="button"
                      disabled={exportingAttKey === 'daily_pdf'}
                      onClick={handleExportDailyPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-rose-200 rounded-lg text-rose-900 bg-white hover:bg-rose-50 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {exportingAttKey === 'daily_pdf' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-rose-600" />
                      )}
                      Daily PDF
                    </button>
                    <button
                      type="button"
                      onClick={handleMarkAllPresent}
                      className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Mark All Present
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveAttendance}
                      className="px-4 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Save Roll Call
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="month"
                      value={attMonth}
                      onChange={(e) => setAttMonth(e.target.value)}
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg font-mono bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleExportMonthlyCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-emerald-200 rounded-lg text-emerald-900 bg-white hover:bg-emerald-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-600" />
                      Monthly CSV
                    </button>
                    <button
                      type="button"
                      disabled={exportingAttKey === 'monthly_pdf'}
                      onClick={handleExportMonthlyPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {exportingAttKey === 'monthly_pdf' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      Monthly PDF
                    </button>
                  </div>
                )}
              </div>

              {attViewMode === 'daily' ? (
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                        <th className="py-3 px-4">Employee</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Check-In</th>
                        <th className="py-3 px-4">Check-Out</th>
                        <th className="py-3 px-4">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {employees.map((emp) => {
                        const row = getRowDraft(emp.employee_id);
                        return (
                          <tr key={emp.employee_id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4">
                              <p className="font-bold text-slate-900">
                                {emp.first_name} {emp.last_name}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500">
                                {emp.employee_code} · {emp.staff_category}
                              </p>
                            </td>
                            <td className="py-2.5 px-4 text-slate-700">{emp.department_name || 'Unassigned'}</td>
                            <td className="py-2.5 px-4">
                              <select
                                value={row.status}
                                onChange={(e) =>
                                  updateRowDraft(emp.employee_id, { status: e.target.value as HrAttendanceStatus })
                                }
                                className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-semibold"
                              >
                                <option value="present">Present</option>
                                <option value="late">Late</option>
                                <option value="half_day">Half Day</option>
                                <option value="on_leave">On Leave</option>
                                <option value="absent">Absent</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-4">
                              <input
                                type="time"
                                value={row.check_in_time}
                                disabled={row.status === 'absent' || row.status === 'on_leave'}
                                onChange={(e) => updateRowDraft(emp.employee_id, { check_in_time: e.target.value })}
                                className="px-2 py-1 border border-slate-300 rounded font-mono disabled:bg-slate-100"
                              />
                            </td>
                            <td className="py-2.5 px-4">
                              <input
                                type="time"
                                value={row.check_out_time}
                                disabled={row.status === 'absent' || row.status === 'on_leave'}
                                onChange={(e) => updateRowDraft(emp.employee_id, { check_out_time: e.target.value })}
                                className="px-2 py-1 border border-slate-300 rounded font-mono disabled:bg-slate-100"
                              />
                            </td>
                            <td className="py-2.5 px-4">
                              <input
                                type="text"
                                value={row.remarks}
                                onChange={(e) => updateRowDraft(emp.employee_id, { remarks: e.target.value })}
                                placeholder="Optional note..."
                                className="w-full min-w-[140px] px-2.5 py-1 border border-slate-300 rounded"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                        <th className="py-3 px-4">Employee</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4 text-right">Present</th>
                        <th className="py-3 px-4 text-right">Late</th>
                        <th className="py-3 px-4 text-right">Half Day</th>
                        <th className="py-3 px-4 text-right">On Leave</th>
                        <th className="py-3 px-4 text-right">Absent</th>
                        <th className="py-3 px-4 text-right">Logged</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {monthlySummaries.map((s) => (
                        <tr key={s.employee.employee_id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4">
                            <span className="font-bold text-slate-900">
                              {s.employee.first_name} {s.employee.last_name}
                            </span>{' '}
                            <span className="font-mono text-slate-500">({s.employee.employee_code})</span>
                          </td>
                          <td className="py-2.5 px-4 text-slate-600">{s.employee.department_name || '—'}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                            {s.present}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-amber-700 tabular-nums">{s.late}</td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums">{s.half_day}</td>
                          <td className="py-2.5 px-4 text-right font-mono text-blue-700 tabular-nums">{s.on_leave}</td>
                          <td className="py-2.5 px-4 text-right font-mono text-rose-700 tabular-nums">{s.absent}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums">{s.total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* 2. LEAVE MANAGEMENT                                                 */}
      {/* =================================================================== */}
      {activeModule === 'hr_leave' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 space-y-4">
            <form onSubmit={handleSubmitLeave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-blue-600" />
                Submit Staff Leave Request
              </h3>

              {!selfServiceOnly && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Employee *</label>
                  <select
                    value={leaveForm.employee_id}
                    onChange={(e) => {
                      setLeaveForm({ ...leaveForm, employee_id: e.target.value });
                      setBalanceEmpId(e.target.value);
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {employees.map((emp) => (
                      <option key={emp.employee_id} value={emp.employee_id}>
                        {emp.first_name} {emp.last_name} ({emp.employee_code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Type</label>
                <select
                  value={leaveForm.leave_type}
                  onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value as HrLeaveType })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {LEAVE_TYPES.map((lt) => (
                    <option key={lt} value={lt}>
                      {lt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={leaveForm.start_date}
                    onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    required
                    value={leaveForm.end_date}
                    onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason / Cover Plan *</label>
                <textarea
                  rows={3}
                  required
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  placeholder="Describe leave reason and lesson/duty cover arrangement..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
              >
                Submit Leave Application
              </button>
            </form>

            {/* Annual Leave Entitlements */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Leave Balances ({new Date().getFullYear()})
                </h4>
                {!selfServiceOnly && (
                  <select
                    value={balanceEmpId}
                    onChange={(e) => setBalanceEmpId(e.target.value)}
                    className="px-2 py-1 text-xs border border-slate-200 rounded bg-white max-w-[180px]"
                  >
                    {employees.map((e) => (
                      <option key={e.employee_id} value={e.employee_id}>
                        {e.first_name} {e.last_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="space-y-2">
                {leaveBalances.map((b) => (
                  <div
                    key={b.leave_type}
                    className="flex items-center justify-between text-xs border border-slate-100 rounded-lg px-3 py-2 bg-slate-50/70"
                  >
                    <span className="font-semibold text-slate-800">{b.leave_type}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      Used {b.used_days}/{b.annual_allowance}d ·{' '}
                      <strong className="text-slate-900">{b.remaining_days}d left</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">
                Leave Applications ({visibleLeaves.length})
              </h4>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'pending', 'approved', 'rejected', 'cancelled'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setLeaveFilter(st)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded border capitalize whitespace-nowrap shrink-0 ${
                      leaveFilter === st
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {visibleLeaves.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">No leave requests match this filter.</div>
              ) : (
                visibleLeaves.map((lv) => {
                  const statusClass =
                    lv.status === 'approved'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : lv.status === 'rejected'
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : lv.status === 'cancelled'
                      ? 'border-slate-200 bg-slate-100 text-slate-600'
                      : 'border-amber-200 bg-amber-50 text-amber-800';
                  return (
                    <div key={lv.leave_id} className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {lv.employee_name}{' '}
                            <span className="text-xs font-mono font-normal text-slate-500">
                              ({lv.employee_code})
                            </span>
                          </p>
                          <p className="text-xs text-slate-600">
                            {lv.leave_type} · <span className="font-mono">{lv.start_date}</span> to{' '}
                            <span className="font-mono">{lv.end_date}</span> ({lv.days_count} day
                            {lv.days_count > 1 ? 's' : ''})
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 text-[11px] font-semibold border rounded uppercase ${statusClass}`}>
                          {lv.status}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                        {lv.reason}
                      </p>

                      {lv.reviewed_by && (
                        <p className="text-[11px] text-slate-500">
                          Reviewed by <strong>{lv.reviewed_by}</strong>
                          {lv.reviewer_notes ? ` — "${lv.reviewer_notes}"` : ''}
                        </p>
                      )}

                      {lv.status === 'pending' && (
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          {!selfServiceOnly && reviewingLeaveId === lv.leave_id ? (
                            <div className="w-full flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={reviewNotes}
                                onChange={(e) => setReviewNotes(e.target.value)}
                                placeholder="Approval/rejection note (optional)"
                                className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                              <button
                                type="button"
                                onClick={() => handleLeaveDecision(lv, 'approved')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleLeaveDecision(lv, 'rejected')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-rose-600 text-white rounded-lg"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => setReviewingLeaveId(null)}
                                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              {!selfServiceOnly && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewingLeaveId(lv.leave_id);
                                    setReviewNotes('');
                                  }}
                                  className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg"
                                >
                                  Review Decision
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleLeaveDecision(lv, 'cancelled')}
                                className="px-3 py-1.5 text-xs font-semibold border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
                              >
                                Cancel Request
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3. PAYROLL MANAGEMENT (SYNCED WITH FINANCE MODULE)                  */}
      {/* =================================================================== */}
      {activeModule === 'hr_payroll' && !selfServiceOnly && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-blue-600" />
                Staff Salary & Payroll Profiles ({payrollProfiles.length})
              </h3>
              <p className="text-xs text-slate-500">
                Unified with Finance Bursary payroll (ZMW). Edit basic pay, allowances, NAPSA (5%), NHIMA (1%), and PAYE.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSyncHrToPayroll}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sync HR Staff ({employees.length})
              </button>
              <button
                type="button"
                onClick={handleRunMonthlyPayroll}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                Process {payPeriod} Payslips
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Payout Channel</th>
                  <th className="py-3 px-4 text-right">Basic Pay</th>
                  <th className="py-3 px-4 text-right">Allowances</th>
                  <th className="py-3 px-4 text-right">NAPSA / NHIMA / PAYE</th>
                  <th className="py-3 px-4 text-right">Net Salary</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payrollProfiles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      No payroll profiles configured yet. Click "Sync HR Staff" above to initialize salaries for active staff.
                    </td>
                  </tr>
                ) : (
                  payrollProfiles.map((prof) => {
                    const allowances =
                      (Number(prof.housing_allowance) || 0) +
                      (Number(prof.transport_allowance) || 0) +
                      (Number(prof.responsibility_allowance) || 0);
                    const gross = (Number(prof.basic_salary) || 0) + allowances;
                    const ded =
                      (Number(prof.napsa_deduction) || 0) +
                      (Number(prof.nhima_deduction) || 0) +
                      (Number(prof.paye_tax) || 0) +
                      (Number(prof.other_deductions) || 0);
                    const net = Math.max(0, gross - ded);
                    return (
                      <tr key={prof.profile_id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4">
                          <p className="font-bold text-slate-900">{prof.employee_name}</p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {prof.employee_code} · {prof.role_title}
                          </p>
                        </td>
                        <td className="py-2.5 px-4">
                          <p className="font-medium text-slate-800">{prof.payment_method}</p>
                          <p className="text-[11px] font-mono text-slate-500">{prof.account_or_mobile}</p>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtZmw(prof.basic_salary)}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtZmw(allowances)}</td>
                        <td className="py-2.5 px-4 text-right font-mono text-rose-700 tabular-nums">
                          -{fmtZmw(ded)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-700 tabular-nums">
                          {fmtZmw(net)}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingProfile({ ...prof })}
                              className="p-1.5 border border-slate-200 rounded hover:bg-slate-100 text-slate-700"
                              title="Edit salary structure"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteProfId === prof.profile_id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.deleteStaffPayrollProfile(prof.profile_id);
                                  setConfirmDeleteProfId(null);
                                  onDataChanged();
                                }}
                                className="px-2 py-1 text-[11px] font-semibold bg-rose-600 text-white rounded"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProfId(prof.profile_id)}
                                className="p-1.5 border border-rose-200 rounded hover:bg-rose-50 text-rose-700"
                                title="Remove payroll profile"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 4. PAYSLIP MANAGEMENT                                               */}
      {/* =================================================================== */}
      {activeModule === 'hr_payslips' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {selfServiceOnly ? 'My Monthly Payslips' : 'Employee Payslips & Salary Disbursements'}
              </h3>
              <p className="text-xs text-slate-500">
                {selfServiceOnly
                  ? 'Inspect earnings, statutory deductions, and print official salary statements.'
                  : 'Generate monthly ZMW payslips, record bank/mobile money payout references, and print statements.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={payPeriod === 'all' ? todayStr.slice(0, 7) : payPeriod}
                onChange={(e) => setPayPeriod(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg font-mono bg-white"
              />
              <button
                type="button"
                onClick={() => setPayPeriod(payPeriod === 'all' ? todayStr.slice(0, 7) : 'all')}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
              >
                {payPeriod === 'all' ? 'Current Month' : 'Show All Months'}
              </button>
              {!selfServiceOnly && payPeriod !== 'all' && (
                <button
                  type="button"
                  onClick={handleRunMonthlyPayroll}
                  className="px-4 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg whitespace-nowrap shrink-0"
                >
                  Generate {payPeriod} Payslips
                </button>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                  <th className="py-3 px-4">Period & Staff</th>
                  <th className="py-3 px-4 text-right">Gross Pay</th>
                  <th className="py-3 px-4 text-right">Deductions</th>
                  <th className="py-3 px-4 text-right">Net Pay</th>
                  <th className="py-3 px-4">Status / Ref</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedPayslips.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No payslips found for {payPeriod === 'all' ? 'any period' : payPeriod}.
                    </td>
                  </tr>
                ) : (
                  scopedPayslips.map((ps) => (
                    <tr key={ps.payslip_id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4">
                        <p className="font-bold text-slate-900">{ps.employee_name}</p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {ps.pay_period} · {ps.employee_code} · {ps.role_title}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtZmw(ps.gross_pay)}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-rose-700 tabular-nums">
                        -{fmtZmw(ps.total_deductions)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {fmtZmw(ps.net_pay)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border uppercase ${
                            ps.status === 'paid'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {ps.status}
                        </span>
                        {ps.reference_no && (
                          <span className="block text-[11px] font-mono text-slate-500 mt-0.5">
                            Ref: {ps.reference_no}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewPayslip(ps)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded hover:bg-slate-100 text-slate-700"
                          >
                            <Printer className="w-3 h-3" />
                            View / Print
                          </button>
                          {!selfServiceOnly && ps.status !== 'paid' && (
                            <>
                              {payingSlipId === ps.payslip_id ? (
                                <div className="inline-flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={paymentRefInput}
                                    onChange={(e) => setPaymentRefInput(e.target.value)}
                                    placeholder="Tx Ref"
                                    className="w-24 px-2 py-1 text-xs border border-slate-300 rounded font-mono"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      dbStore.updatePayslipStatus(ps.payslip_id, 'paid', paymentRefInput);
                                      setPayingSlipId(null);
                                      setPaymentRefInput('');
                                      onDataChanged();
                                    }}
                                    className="px-2 py-1 text-xs font-semibold bg-emerald-600 text-white rounded"
                                  >
                                    Pay
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPayingSlipId(ps.payslip_id);
                                    setPaymentRefInput('');
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 text-white rounded hover:bg-emerald-700"
                                >
                                  Mark Paid
                                </button>
                              )}
                            </>
                          )}
                          {!selfServiceOnly && (
                            confirmDeletePayslipId === ps.payslip_id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.deletePayslip(ps.payslip_id);
                                  setConfirmDeletePayslipId(null);
                                  onDataChanged();
                                }}
                                className="px-2 py-1 text-xs font-semibold bg-rose-600 text-white rounded"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePayslipId(ps.payslip_id)}
                                className="p-1.5 border border-rose-200 rounded hover:bg-rose-50 text-rose-700"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ---------------- Edit Salary Modal ---------------- */}
      {editingProfile && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePayrollProfile}
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-bold text-slate-900">
                Payroll Setup · {editingProfile.employee_name}
              </h4>
              <button
                type="button"
                onClick={() => setEditingProfile(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Basic Salary (ZMW)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editingProfile.basic_salary}
                  onChange={(e) =>
                    setEditingProfile({ ...editingProfile, basic_salary: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Housing Allowance (ZMW)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editingProfile.housing_allowance}
                  onChange={(e) =>
                    setEditingProfile({ ...editingProfile, housing_allowance: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Transport Allowance (ZMW)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editingProfile.transport_allowance}
                  onChange={(e) =>
                    setEditingProfile({ ...editingProfile, transport_allowance: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Responsibility Allowance (ZMW)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editingProfile.responsibility_allowance}
                  onChange={(e) =>
                    setEditingProfile({ ...editingProfile, responsibility_allowance: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">NAPSA Deduction (ZMW)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editingProfile.napsa_deduction}
                  onChange={(e) =>
                    setEditingProfile({ ...editingProfile, napsa_deduction: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">NHIMA Deduction (ZMW)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editingProfile.nhima_deduction}
                  onChange={(e) =>
                    setEditingProfile({ ...editingProfile, nhima_deduction: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">PAYE Tax (ZMW)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editingProfile.paye_tax}
                  onChange={(e) => setEditingProfile({ ...editingProfile, paye_tax: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Other Deductions (ZMW)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editingProfile.other_deductions}
                  onChange={(e) =>
                    setEditingProfile({ ...editingProfile, other_deductions: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payment Channel</label>
                <select
                  value={editingProfile.payment_method}
                  onChange={(e) =>
                    setEditingProfile({
                      ...editingProfile,
                      payment_method: e.target.value as StaffPayrollProfile['payment_method'],
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="MTN Mobile Money">MTN Mobile Money</option>
                  <option value="Airtel Money">Airtel Money</option>
                  <option value="Zamtel Kwacha">Zamtel Kwacha</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bank Account / Mobile Number</label>
                <input
                  type="text"
                  value={editingProfile.account_or_mobile}
                  onChange={(e) => setEditingProfile({ ...editingProfile, account_or_mobile: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingProfile(applyZambianStatutoryDefaults(editingProfile))}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
              >
                Auto-Calc 5% NAPSA & 1% NHIMA
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(null)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Save Payroll Profile
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ---------------- Printable Payslip Statement Modal ---------------- */}
      {previewPayslip && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {systemInfo?.school_name || 'School Management System'}
                </p>
                <h4 className="text-lg font-bold text-slate-900">Official Salary Payslip</h4>
                <p className="text-xs font-mono text-slate-500">
                  Pay Period: {previewPayslip.pay_period} · ID: {previewPayslip.payslip_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPayslip(null)}
                className="p-1 text-slate-400 hover:text-slate-700 print:hidden"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-lg p-3 border border-slate-200">
              <div>
                <span className="text-slate-500">Employee:</span>{' '}
                <strong className="text-slate-900">{previewPayslip.employee_name}</strong>
              </div>
              <div>
                <span className="text-slate-500">Staff Code:</span>{' '}
                <span className="font-mono font-semibold">{previewPayslip.employee_code}</span>
              </div>
              <div>
                <span className="text-slate-500">Role:</span> <span>{previewPayslip.role_title}</span>
              </div>
              <div>
                <span className="text-slate-500">Payment:</span>{' '}
                <span>
                  {previewPayslip.payment_method} ({previewPayslip.account_or_mobile})
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5 border border-slate-200 rounded-lg p-3">
                <p className="font-bold uppercase tracking-wider text-slate-500 mb-2">Earnings (ZMW)</p>
                <div className="flex justify-between">
                  <span>Basic Salary</span>
                  <span className="font-mono tabular-nums">{fmtZmw(previewPayslip.basic_salary)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Housing Allowance</span>
                  <span className="font-mono tabular-nums">{fmtZmw(previewPayslip.housing_allowance)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Transport Allowance</span>
                  <span className="font-mono tabular-nums">{fmtZmw(previewPayslip.transport_allowance)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Responsibility</span>
                  <span className="font-mono tabular-nums">{fmtZmw(previewPayslip.responsibility_allowance)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-slate-900">
                  <span>Gross Pay</span>
                  <span className="font-mono tabular-nums">{fmtZmw(previewPayslip.gross_pay)}</span>
                </div>
              </div>

              <div className="space-y-1.5 border border-slate-200 rounded-lg p-3">
                <p className="font-bold uppercase tracking-wider text-slate-500 mb-2">Deductions (ZMW)</p>
                <div className="flex justify-between">
                  <span>NAPSA (5%)</span>
                  <span className="font-mono tabular-nums">{fmtZmw(previewPayslip.napsa_deduction)}</span>
                </div>
                <div className="flex justify-between">
                  <span>NHIMA (1%)</span>
                  <span className="font-mono tabular-nums">{fmtZmw(previewPayslip.nhima_deduction)}</span>
                </div>
                <div className="flex justify-between">
                  <span>PAYE Tax</span>
                  <span className="font-mono tabular-nums">{fmtZmw(previewPayslip.paye_tax)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Other Deductions</span>
                  <span className="font-mono tabular-nums">{fmtZmw(previewPayslip.other_deductions)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-rose-700">
                  <span>Total Deductions</span>
                  <span className="font-mono tabular-nums">-{fmtZmw(previewPayslip.total_deductions)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-slate-900 text-white px-4 py-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-300">Net Take-Home Pay</p>
                <p className="text-xs text-slate-300">
                  Status: <span className="uppercase font-semibold text-white">{previewPayslip.status}</span>
                  {previewPayslip.reference_no ? ` · Ref ${previewPayslip.reference_no}` : ''}
                </p>
              </div>
              <p className="text-xl font-bold font-mono tabular-nums">{fmtZmw(previewPayslip.net_pay)}</p>
            </div>

            <div className="flex justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Payslip
              </button>
              <button
                type="button"
                onClick={() => setPreviewPayslip(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
