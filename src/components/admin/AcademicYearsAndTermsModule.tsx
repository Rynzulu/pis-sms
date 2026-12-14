import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Edit2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { AcademicYear, TermRolloverLog } from '../../types';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { SchoolCalendarModule } from '../calendar/SchoolCalendarModule';
import { YearTermSelector } from '../common/YearTermSelector';

export const AcademicYearsAndTermsModule: React.FC<{ initialSubView?: 'years' | 'calendar' | 'rollover' }> = ({
  initialSubView,
}) => {
  const { currentUser } = useAuth();
  const actorName = currentUser?.privileges?.full_name || currentUser?.username || 'Administration';
  const [subView, setSubView] = useState<'years' | 'calendar' | 'rollover'>(initialSubView || 'years');

  useEffect(() => {
    if (initialSubView) {
      setSubView(initialSubView);
    }
  }, [initialSubView]);
  const [years, setYears] = useState<AcademicYear[]>(() => dbStore.getAcademicYears());
  const [systemInfo, setSystemInfo] = useState(() => dbStore.getSystemInfo());
  const [selectedControlYear, setSelectedControlYear] = useState<string>(() =>
    dbStore.extractYearFromTerm(dbStore.getSystemInfo().academic_year || dbStore.getCurrentTerm())
  );
  const controlYearOptions = React.useMemo(() => dbStore.getAvailableAcademicYearNames(), [years, systemInfo]);
  const termsForControlYear = React.useMemo(
    () => dbStore.getTermsForAcademicYear(selectedControlYear),
    [selectedControlYear]
  );
  const [rolloverLogs, setRolloverLogs] = useState<TermRolloverLog[]>(() => dbStore.getTermRolloverLogs());
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Guided Term Rollover Wizard state
  const suggestNextTerm = (curr: string): string => {
    const low = curr.toLowerCase();
    if (low.includes('term 1')) return 'Term 2';
    if (low.includes('term 2')) return 'Term 3';
    return 'Term 1';
  };
  const [rollStep, setRollStep] = useState<1 | 2 | 3>(1);
  const [fromTerm, setFromTerm] = useState(() => dbStore.getCurrentTerm());
  const [toTerm, setToTerm] = useState(() => suggestNextTerm(dbStore.getCurrentTerm()));
  const [fromYear, setFromYear] = useState(() => dbStore.getSystemInfo().academic_year || '2026');
  const [toYear, setToYear] = useState(() => dbStore.getSystemInfo().academic_year || '2026');
  const [lockMarksOpt, setLockMarksOpt] = useState(true);
  const [carryArrearsOpt, setCarryArrearsOpt] = useState(true);
  const [generateInvoicesOpt, setGenerateInvoicesOpt] = useState(true);
  const [defaultInvAmount, setDefaultInvAmount] = useState('2500');
  const [promoteYearOpt, setPromoteYearOpt] = useState(false);
  const [rolloverConfirmed, setRolloverConfirmed] = useState(false);
  const [rolloverExecuting, setRolloverExecuting] = useState(false);
  const [lastRolloverResult, setLastRolloverResult] = useState<TermRolloverLog | null>(null);

  // Add / Edit Year Modal
  const [showYearModal, setShowYearModal] = useState(false);
  const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);
  const [yearName, setYearName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentTerm, setCurrentTerm] = useState('Term 1');
  const [status, setStatus] = useState<AcademicYear['status']>('active');
  const [isActive, setIsActive] = useState(true);
  const [description, setDescription] = useState('');
  const [nextTermBegins, setNextTermBegins] = useState(() => dbStore.getSystemInfo().next_term_begins || '');

  const refresh = () => {
    setYears(dbStore.getAcademicYears());
    const info = dbStore.getSystemInfo();
    setSystemInfo(info);
    setNextTermBegins(info.next_term_begins || '');
    setRolloverLogs(dbStore.getTermRolloverLogs());
  };

  useEffect(() => {
    return dbStore.subscribe(refresh);
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const openCreateModal = () => {
    const nextYr = String(new Date().getFullYear() + 1);
    setEditingYear(null);
    setYearName(nextYr);
    setStartDate(`${nextYr}-01-12`);
    setEndDate(`${nextYr}-12-04`);
    setCurrentTerm('Term 1');
    setStatus('upcoming');
    setIsActive(false);
    setDescription('');
    setShowYearModal(true);
  };

  const openEditModal = (yr: AcademicYear) => {
    setEditingYear(yr);
    setYearName(yr.year_name);
    setStartDate(yr.start_date);
    setEndDate(yr.end_date);
    setCurrentTerm(yr.current_term || 'Term 1');
    setStatus(yr.status);
    setIsActive(yr.is_active);
    setDescription(yr.description || '');
    setShowYearModal(true);
  };

  const handleSaveYear = (e: React.FormEvent) => {
    e.preventDefault();
    if (!yearName.trim()) return;
    if (editingYear) {
      dbStore.updateAcademicYear(editingYear.year_id, {
        year_name: yearName.trim(),
        start_date: startDate,
        end_date: endDate,
        current_term: currentTerm,
        status,
        is_active: isActive,
        description: description.trim() || undefined,
      });
      flashNotice(`Academic year "${yearName.trim()}" updated.`);
    } else {
      dbStore.addAcademicYear({
        year_name: yearName.trim(),
        start_date: startDate,
        end_date: endDate,
        current_term: currentTerm,
        status,
        is_active: isActive,
        description: description.trim() || undefined,
      });
      flashNotice(`Academic year "${yearName.trim()}" added.`);
    }
    setShowYearModal(false);
    refresh();
  };

  const handleSwitchTerm = (term: string) => {
    dbStore.updateSystemInfo({ current_term: term });
    refresh();
    flashNotice(`Active school term switched to ${term} (${systemInfo.academic_year}).`);
  };

  const handleSaveNextTermDate = (e: React.FormEvent) => {
    e.preventDefault();
    dbStore.updateSystemInfo({ next_term_begins: nextTermBegins.trim() });
    refresh();
    flashNotice(`Next term reopening date updated to "${nextTermBegins.trim()}".`);
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header & View Switcher */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">Academic Years, Terms &amp; School Calendar</h3>
          <p className="text-xs text-slate-500">
            Configure active academic years, term transitions, reopening dates, and key term dates
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setSubView('years')}
            className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
              subView === 'years' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Years &amp; Terms ({years.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setRollStep(1);
              setRolloverConfirmed(false);
              setSubView('rollover');
            }}
            className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              subView === 'rollover' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-600" />
            <span>Term Rollover Wizard</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('calendar')}
            className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              subView === 'calendar' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            <span>Academic Calendar</span>
          </button>
        </div>
      </div>

      {subView === 'calendar' ? (
        <SchoolCalendarModule />
      ) : subView === 'rollover' ? (
        (() => {
          const dryRunPreview = dbStore.executeGuidedTermRollover({
            from_term: fromTerm,
            to_term: toTerm,
            from_academic_year: fromYear,
            to_academic_year: toYear,
            executed_by: actorName,
            lock_completed_term_marks: lockMarksOpt,
            carry_forward_arrears: carryArrearsOpt,
            generate_next_term_invoices: generateInvoicesOpt,
            default_invoice_amount: Number(defaultInvAmount) || 2500,
            promote_next_academic_year: promoteYearOpt,
            dry_run: true,
          }).preview;

          const handleExecuteRollover = async () => {
            if (!rolloverConfirmed) return;
            setRolloverExecuting(true);
            try {
              const res = dbStore.executeGuidedTermRollover({
                from_term: fromTerm,
                to_term: toTerm,
                from_academic_year: fromYear,
                to_academic_year: toYear,
                executed_by: actorName,
                lock_completed_term_marks: lockMarksOpt,
                carry_forward_arrears: carryArrearsOpt,
                generate_next_term_invoices: generateInvoicesOpt,
                default_invoice_amount: Number(defaultInvAmount) || 2500,
                promote_next_academic_year: promoteYearOpt,
                dry_run: false,
              });
              await apiClient.pushStateToMysql(dbStore.getState()).catch(() => {});
              await apiClient.logTermRollover(res.log).catch(() => {});
              setLastRolloverResult(res.log);
              setRollStep(3);
              refresh();
              flashNotice(`Completed guided rollover from ${fromTerm} (${fromYear}) to ${toTerm} (${toYear}).`);
            } finally {
              setRolloverExecuting(false);
            }
          };

          return (
            <div className="space-y-5">
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Guided Term &amp; Academic Year Rollover Wizard</h4>
                    <p className="text-xs text-slate-500">
                      Safely seal completed marks, promote cohorts if ending a year, carry forward fee arrears, and generate next-term ZMW tuition invoices.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className={`px-2.5 py-1 rounded-md ${rollStep === 1 ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      1. Configure
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    <span className={`px-2.5 py-1 rounded-md ${rollStep === 2 ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      2. Preview &amp; Confirm
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    <span className={`px-2.5 py-1 rounded-md ${rollStep === 3 ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      3. Complete
                    </span>
                  </div>
                </div>

                {rollStep === 1 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Completed Term</label>
                        <input
                          type="text"
                          value={fromTerm}
                          onChange={(e) => setFromTerm(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Next Active Year &amp; Term</label>
                        <YearTermSelector
                          value={toTerm}
                          onChange={(val) => {
                            setToTerm(val);
                            setToYear(dbStore.extractYearFromTerm(val));
                          }}
                          compact
                          selectClassName="px-2.5 py-2 border border-slate-200 rounded-lg font-semibold bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Current Academic Year</label>
                        <input
                          type="text"
                          value={fromYear}
                          onChange={(e) => setFromYear(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Target Academic Year</label>
                        <input
                          type="text"
                          value={toYear}
                          onChange={(e) => setToYear(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={lockMarksOpt}
                          onChange={(e) => setLockMarksOpt(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300 text-indigo-600"
                        />
                        <div>
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-amber-600" />
                            <span>Seal Completed Term Marks</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Locks teacher mark editing for {fromTerm} so terminal grades remain tamper-proof.
                          </p>
                        </div>
                      </label>

                      <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={carryArrearsOpt}
                          onChange={(e) => setCarryArrearsOpt(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300 text-indigo-600"
                        />
                        <div>
                          <div className="font-bold text-slate-900">Carry Forward Unpaid Fee Arrears</div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Transfers unpaid {fromTerm} balances into consolidated Arrears B/F invoices in {toTerm}.
                          </p>
                        </div>
                      </label>

                      <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={generateInvoicesOpt}
                          onChange={(e) => setGenerateInvoicesOpt(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300 text-indigo-600"
                        />
                        <div className="flex-1">
                          <div className="font-bold text-slate-900">Generate Next-Term Tuition Invoices</div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Uses active Fee Structures (or fallback ZMW amount below) for active pupils.
                          </p>
                          {generateInvoicesOpt && (
                            <div className="mt-2 flex items-center gap-2">
                              <span className="text-[11px] text-slate-600">Fallback Tuition (ZMW):</span>
                              <input
                                type="number"
                                min="0"
                                step="50"
                                value={defaultInvAmount}
                                onChange={(e) => setDefaultInvAmount(e.target.value)}
                                className="w-28 px-2 py-1 border border-slate-200 rounded bg-white font-mono"
                              />
                            </div>
                          )}
                        </div>
                      </label>

                      <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={promoteYearOpt}
                          onChange={(e) => setPromoteYearOpt(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300 text-indigo-600"
                        />
                        <div>
                          <div className="font-bold text-slate-900">Promote Cohorts to Next Grade / Form</div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Enable only at end-of-year transitions to advance classes (e.g. Grade 1 &rarr; Grade 2, terminal grade &rarr; Graduated).
                          </p>
                        </div>
                      </label>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRolloverConfirmed(false);
                          setRollStep(2);
                        }}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg cursor-pointer"
                      >
                        <span>Review Rollover Impact</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {rollStep === 2 && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                      <div className="font-bold text-sm">
                        Transition Preview: {fromTerm} ({fromYear}) &rarr; {toTerm} ({toYear})
                      </div>
                      <p className="text-xs text-amber-800 mt-0.5">
                        Review the exact ledger and enrollment counts below before executing.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                        <div className="text-[11px] text-slate-500 font-semibold">Term Marks Sealed</div>
                        <div className="text-xl font-bold text-slate-900 font-mono mt-1">{dryRunPreview.locks_applied}</div>
                      </div>
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                        <div className="text-[11px] text-slate-500 font-semibold">Arrears Carried Forward</div>
                        <div className="text-xl font-bold text-amber-700 font-mono mt-1">
                          K {dryRunPreview.arrears_carried_zmw.toLocaleString('en-ZM', { minimumFractionDigits: 2 })}
                        </div>
                        <div className="text-[11px] text-slate-500">{dryRunPreview.arrears_carried_count} pupil(s)</div>
                      </div>
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                        <div className="text-[11px] text-slate-500 font-semibold">New Term Invoices</div>
                        <div className="text-xl font-bold text-emerald-700 font-mono mt-1">{dryRunPreview.invoices_generated}</div>
                      </div>
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                        <div className="text-[11px] text-slate-500 font-semibold">Cohort Promotions</div>
                        <div className="text-xl font-bold text-indigo-700 font-mono mt-1">
                          {dryRunPreview.students_promoted} / {dryRunPreview.students_graduated}
                        </div>
                        <div className="text-[11px] text-slate-500">Promoted / Graduated</div>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={rolloverConfirmed}
                        onChange={(e) => setRolloverConfirmed(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      <span>I have verified these figures and confirm switching the active school term to {toTerm} ({toYear}).</span>
                    </label>

                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        onClick={() => setRollStep(1)}
                        className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700 font-semibold cursor-pointer hover:bg-slate-50"
                      >
                        Back to Options
                      </button>
                      <button
                        type="button"
                        disabled={!rolloverConfirmed || rolloverExecuting}
                        onClick={() => void handleExecuteRollover()}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white font-bold rounded-lg cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>{rolloverExecuting ? 'Executing Rollover...' : 'Execute Guided Term Rollover'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {rollStep === 3 && lastRolloverResult && (
                  <div className="space-y-4">
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-emerald-950 text-sm">
                          Rollover Complete: Active Term is now {lastRolloverResult.to_term} ({lastRolloverResult.to_academic_year})
                        </div>
                        <p className="text-emerald-800 mt-1">
                          Generated {lastRolloverResult.invoices_generated_count} tuition invoice(s), carried forward {lastRolloverResult.arrears_carried_count} arrears balance(s) (K {Number(lastRolloverResult.arrears_carried_zmw || 0).toFixed(2)}), promoted {lastRolloverResult.promoted_count} learner(s), and saved the audit log.
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSubView('years')}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
                      >
                        Return to Years &amp; Terms
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Rollover Audit History */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
                <h4 className="text-sm font-bold text-slate-900">Term Rollover Audit History ({rolloverLogs.length})</h4>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3">Transition</th>
                        <th className="py-2 px-3 text-right">Invoices</th>
                        <th className="py-2 px-3 text-right">Arrears B/F</th>
                        <th className="py-2 px-3 text-right">Promoted</th>
                        <th className="py-2 px-3">Executed By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rolloverLogs.map((rl) => (
                        <tr key={rl.rollover_id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                            {String(rl.performed_at || '').slice(0, 16).replace('T', ' ')}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-900">
                            {rl.from_term} ({rl.from_academic_year}) &rarr; {rl.to_term} ({rl.to_academic_year})
                          </td>
                          <td className="py-2 px-3 text-right font-mono">{rl.invoices_generated_count}</td>
                          <td className="py-2 px-3 text-right font-mono">
                            {rl.arrears_carried_count} (K {Number(rl.arrears_carried_zmw || 0).toFixed(2)})
                          </td>
                          <td className="py-2 px-3 text-right font-mono">{rl.promoted_count}</td>
                          <td className="py-2 px-3 text-slate-600">{rl.performed_by}</td>
                        </tr>
                      ))}
                      {rolloverLogs.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-500">
                            No term rollovers executed yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Academic Years Table */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">Configured Academic Years</h4>
                <p className="text-xs text-slate-500">Set the active academic year governing attendance, mark sheets, and fee ledgers</p>
              </div>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Academic Year</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Academic Year</th>
                    <th className="py-2.5 px-3">Period</th>
                    <th className="py-2.5 px-3">Term</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {years.map((yr) => (
                    <tr key={yr.year_id} className={yr.is_active ? 'bg-indigo-50/40' : 'hover:bg-slate-50/60'}>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 font-mono tabular-nums">{yr.year_name}</div>
                        {yr.description && <div className="text-[11px] text-slate-500">{yr.description}</div>}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600 tabular-nums">
                        {yr.start_date} &rarr; {yr.end_date}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">{yr.current_term}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                            yr.is_active
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : yr.status === 'upcoming'
                              ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {yr.is_active ? 'Active' : yr.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {!yr.is_active && (
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.setActiveAcademicYear(yr.year_id);
                                refresh();
                                flashNotice(`Activated academic year ${yr.year_name}.`);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Set Active
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(yr)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 rounded cursor-pointer"
                            title="Edit Academic Year"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {!yr.is_active && (
                            confirmDeleteId === yr.year_id ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    dbStore.deleteAcademicYear(yr.year_id);
                                    setConfirmDeleteId(null);
                                    refresh();
                                  }}
                                  className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-0.5 border border-slate-200 rounded text-[10px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(yr.year_id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                title="Delete Academic Year"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active Term Control Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Active Term &amp; Reopening Control</h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Current Year: <strong className="text-slate-900 font-mono tabular-nums">{systemInfo.academic_year}</strong>
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  1. Academic Year
                </div>
                <select
                  aria-label="Academic Year for Active Term"
                  value={selectedControlYear}
                  onChange={(e) => setSelectedControlYear(e.target.value)}
                  className="px-2.5 py-1 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 bg-slate-50"
                >
                  {controlYearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                2. Select Active School Term ({selectedControlYear})
              </div>
              <div className="grid grid-cols-1 gap-2">
                {termsForControlYear.map((term) => {
                  const active = dbStore.isTermActive(term);
                  return (
                    <button
                      key={term}
                      type="button"
                      onClick={() => handleSwitchTerm(term)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                      }`}
                    >
                      <span>{term}</span>
                      {active ? (
                        <span className="text-[10px] font-mono uppercase">Active Term</span>
                      ) : (
                        <span className="text-[10px] text-slate-400">Switch &rarr;</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSaveNextTermDate} className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <label className="block font-semibold text-slate-700">Next Term Reopening Date (Printed on Report Cards)</label>
              <input
                type="text"
                value={nextTermBegins}
                onChange={(e) => setNextTermBegins(e.target.value)}
                placeholder="e.g. Monday, 11th May 2026"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
              >
                Save Reopening Date
              </button>
            </form>
          </div>
        </div>
      )}

      {showYearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingYear ? `Edit Academic Year · ${editingYear.year_name}` : 'Create Academic Year'}
              </h3>
              <button type="button" onClick={() => setShowYearModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveYear} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Year Label *</label>
                  <input
                    type="text"
                    required
                    value={yearName}
                    onChange={(e) => setYearName(e.target.value)}
                    placeholder="e.g. 2027"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Current Term</label>
                  <select
                    value={currentTerm}
                    onChange={(e) => setCurrentTerm(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    {['Term 1', 'Term 2', 'Term 3'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Start Date</label>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">End Date</label>
                  <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value as AcademicYear['status'])} className="w-full px-3 py-2 border border-slate-200 rounded-lg">
                    <option value="active">Active</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 pt-5 cursor-pointer font-semibold text-slate-700">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="rounded border-slate-300 text-indigo-600" />
                  <span>Set as Active Year</span>
                </label>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional academic year note"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowYearModal(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer">
                  Save Year
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
