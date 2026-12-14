import React, { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  History,
  Link2,
  RotateCcw,
  Search,
  Trash2,
  UserMinus,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { HrEmployee, HrExitReason, HrModuleKey } from '../../types';

interface HrSubjectsAndFormerPanelProps {
  activeModule: Extract<HrModuleKey, 'hr_subject_association' | 'hr_former_employees'>;
  currentUserId?: number;
  selfServiceOnly?: boolean;
  onDataChanged: () => void;
}

const EXIT_REASONS: HrExitReason[] = ['Resigned', 'Retired', 'Contract Ended', 'Transferred', 'Terminated'];

export const HrSubjectsAndFormerPanel: React.FC<HrSubjectsAndFormerPanelProps> = ({
  activeModule,
  currentUserId,
  selfServiceOnly = false,
  onDataChanged,
}) => {
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const teachers = dbStore.getTeachers();
  const classes = dbStore.getClasses();
  const subjects = dbStore.getSubjects();
  const assignments = dbStore.getSubjectAssignments();
  const activeEmployees = dbStore.getHrEmployees(false);
  const formerEmployees = dbStore.getFormerEmployees();
  const allLeaveRequests = dbStore.getHrLeaveRequests();

  // ---------------- Subject Association State ----------------
  const [selectedTeacherId, setSelectedTeacherId] = useState<number>(teachers[0]?.teacher_id || 0);
  const [selectedClassId, setSelectedClassId] = useState<number>(classes[0]?.class_id || 0);
  const [selectedSubjectName, setSelectedSubjectName] = useState<string>(subjects[0]?.name || 'MATHEMATICS');
  const [filterTeacherId, setFilterTeacherId] = useState<number | 'all'>('all');
  const [assocSearch, setAssocSearch] = useState('');

  // ---------------- Former Employees State ----------------
  const [formerSearch, setFormerSearch] = useState('');
  const [confirmReinstateId, setConfirmReinstateId] = useState<string | null>(null);
  const [inspectFormer, setInspectFormer] = useState<HrEmployee | null>(null);
  const [quickOffboardEmpId, setQuickOffboardEmpId] = useState('');
  const [quickExitDate, setQuickExitDate] = useState(new Date().toISOString().split('T')[0]);
  const [quickExitReason, setQuickExitReason] = useState<HrExitReason>('Resigned');
  const [quickClearance, setQuickClearance] = useState<'Cleared' | 'Pending Handover'>('Cleared');
  const [quickExitNotes, setQuickExitNotes] = useState('');

  const myTeacher = useMemo(
    () => (currentUserId ? teachers.find((t) => Number(t.user_id) === Number(currentUserId)) : undefined),
    [teachers, currentUserId]
  );

  const selectedTeacher = teachers.find((t) => Number(t.teacher_id) === Number(selectedTeacherId));

  const compatibleClasses = useMemo(() => {
    if (!selectedTeacher || !selectedTeacher.section_division || selectedTeacher.section_division === 'ALL') {
      return classes;
    }
    const targetDiv = String(selectedTeacher.section_division).toUpperCase().trim();
    return classes.filter((c) => dbStore.getClassDivision(c) === targetDiv);
  }, [classes, selectedTeacher]);

  const effectiveClassId = compatibleClasses.some((c) => Number(c.class_id) === Number(selectedClassId))
    ? Number(selectedClassId)
    : compatibleClasses[0]?.class_id || 0;

  const activeAllocationDivision = useMemo(() => {
    if (effectiveClassId) return dbStore.getClassDivision(effectiveClassId);
    if (selectedTeacher?.section_division && selectedTeacher.section_division !== 'ALL') {
      return String(selectedTeacher.section_division).toUpperCase().trim() as 'ECE' | 'PRIMARY' | 'SECONDARY';
    }
    return 'ALL';
  }, [effectiveClassId, selectedTeacher]);

  const compatibleSubjects = useMemo(
    () => dbStore.getSubjectsForDivision(activeAllocationDivision),
    [activeAllocationDivision, subjects]
  );

  const effectiveSubjectName = compatibleSubjects.some(
    (s) => s.name.toUpperCase() === selectedSubjectName.toUpperCase()
  )
    ? selectedSubjectName
    : compatibleSubjects[0]?.name || '';

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      if (selfServiceOnly && myTeacher && Number(a.teacher_id) !== Number(myTeacher.teacher_id)) {
        return false;
      }
      if (!selfServiceOnly && filterTeacherId !== 'all' && Number(a.teacher_id) !== Number(filterTeacherId)) {
        return false;
      }
      if (assocSearch.trim()) {
        const q = assocSearch.toLowerCase();
        const hay = `${a.teacher_name || ''} ${a.class_name || ''} ${a.section || ''} ${a.subject_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assignments, selfServiceOnly, myTeacher, filterTeacherId, assocSearch]);

  const filteredFormer = useMemo(() => {
    if (!formerSearch.trim()) return formerEmployees;
    const q = formerSearch.toLowerCase();
    return formerEmployees.filter((e) =>
      `${e.first_name} ${e.last_name} ${e.employee_code} ${e.role_title} ${e.exit_reason || ''} ${e.department_name || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [formerEmployees, formerSearch]);

  const handleLinkSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeacherId || !effectiveClassId || !effectiveSubjectName) {
      setNotice({ tone: 'error', text: 'Select a teacher, class, and subject to create an association.' });
      return;
    }
    const t = teachers.find((tch) => Number(tch.teacher_id) === Number(selectedTeacherId));
    const classDiv = dbStore.getClassDivision(effectiveClassId);
    if (t?.section_division && t.section_division !== 'ALL' && t.section_division !== classDiv) {
      setNotice({
        tone: 'error',
        text: `Division rule: ${t.first_name} ${t.last_name} is assigned to ${t.section_division} and cannot be linked to a ${classDiv} class.`,
      });
      return;
    }
    if (!dbStore.isSubjectCompatibleWithDivision(effectiveSubjectName, classDiv)) {
      setNotice({
        tone: 'error',
        text: `Division rule: ${effectiveSubjectName} does not belong to the ${classDiv} curriculum.`,
      });
      return;
    }
    dbStore.assignTeacherSubject(selectedTeacherId, effectiveClassId, effectiveSubjectName);
    onDataChanged();
    const cls = classes.find((c) => c.class_id === effectiveClassId);
    setNotice({
      tone: 'success',
      text: `Linked ${t ? `${t.first_name} ${t.last_name}` : 'Teacher'} to ${effectiveSubjectName} (${cls?.class_name || 'Class'} ${cls?.section || ''}).`,
    });
  };

  const handleQuickOffboard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickOffboardEmpId) return;
    const emp = activeEmployees.find((a) => a.employee_id === quickOffboardEmpId);
    dbStore.offboardHrEmployee(quickOffboardEmpId, {
      exit_date: quickExitDate,
      exit_reason: quickExitReason,
      clearance_status: quickClearance,
      exit_notes: quickExitNotes,
    });
    setQuickOffboardEmpId('');
    setQuickExitNotes('');
    onDataChanged();
    setNotice({
      tone: 'success',
      text: `Archived ${emp ? `${emp.first_name} ${emp.last_name}` : 'employee'} under Former Employees.`,
    });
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
      {/* 8. EMPLOYEE SUBJECT ASSOCIATION                                     */}
      {/* =================================================================== */}
      {activeModule === 'hr_subject_association' && (
        <div className="space-y-5">
          {!selfServiceOnly && (
            <form onSubmit={handleLinkSubject} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-blue-600" />
                    Link Teacher to Subject & Class
                  </h3>
                  <p className="text-xs text-slate-500">
                    Associate teaching staff to specific classes and subjects. Division isolation enforces ECE, Primary, and Secondary rules automatically.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Teacher</label>
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => {
                      const tid = Number(e.target.value);
                      setSelectedTeacherId(tid);
                      const nextTeacher = teachers.find((t) => Number(t.teacher_id) === tid);
                      if (nextTeacher?.section_division && nextTeacher.section_division !== 'ALL') {
                        const firstMatch = classes.find(
                          (c) => dbStore.getClassDivision(c) === nextTeacher.section_division
                        );
                        if (firstMatch) {
                          setSelectedClassId(firstMatch.class_id);
                          const divSubs = dbStore.getSubjectsForDivision(dbStore.getClassDivision(firstMatch));
                          if (divSubs[0]) setSelectedSubjectName(divSubs[0].name);
                        }
                      }
                    }}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {teachers.map((t) => (
                      <option key={t.teacher_id} value={t.teacher_id}>
                        {t.first_name} {t.last_name} ({t.section_division || 'ALL'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Compatible Class ({selectedTeacher?.section_division || 'ALL'})
                  </label>
                  <select
                    value={effectiveClassId}
                    onChange={(e) => {
                      const nextCid = Number(e.target.value);
                      setSelectedClassId(nextCid);
                      const divSubs = dbStore.getSubjectsForDivision(dbStore.getClassDivision(nextCid));
                      if (!divSubs.some((s) => s.name.toUpperCase() === selectedSubjectName.toUpperCase())) {
                        setSelectedSubjectName(divSubs[0]?.name || '');
                      }
                    }}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {compatibleClasses.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} {c.section} ({dbStore.getClassDivision(c)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject ({activeAllocationDivision === 'ALL' ? 'All' : `${activeAllocationDivision} Only`})
                  </label>
                  <select
                    value={effectiveSubjectName}
                    onChange={(e) => setSelectedSubjectName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {compatibleSubjects.map((s) => (
                      <option key={s.id || s.name} value={s.name}>
                        {s.name} {s.ecz_code ? `(${s.ecz_code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                >
                  Assign Subject
                </button>
              </div>
            </form>
          )}

          {/* Active Teacher Teaching Load Summary */}
          {!selfServiceOnly && (
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Faculty Teaching Load Overview
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {teachers.map((t) => {
                  const count = assignments.filter((a) => Number(a.teacher_id) === Number(t.teacher_id)).length;
                  return (
                    <button
                      key={t.teacher_id}
                      type="button"
                      onClick={() =>
                        setFilterTeacherId(filterTeacherId === t.teacher_id ? 'all' : t.teacher_id)
                      }
                      className={`text-left rounded-lg border p-3 transition-colors ${
                        filterTeacherId === t.teacher_id
                          ? 'border-blue-500 bg-blue-50/70'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {t.first_name} {t.last_name}
                        </span>
                        <span className="text-xs font-mono font-bold text-blue-700 tabular-nums shrink-0">
                          {count} links
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {t.subject} · {t.section_division || 'ALL'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Assignments Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-slate-600" />
                {selfServiceOnly ? 'My Assigned Subjects & Classes' : 'Subject-to-Teacher Association Registry'} (
                {filteredAssignments.length})
              </h4>
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={assocSearch}
                  onChange={(e) => setAssocSearch(e.target.value)}
                  placeholder="Filter by subject, class, teacher..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                    <th className="py-2.5 px-4">Teacher</th>
                    <th className="py-2.5 px-4">Class & Section</th>
                    <th className="py-2.5 px-4">Division</th>
                    <th className="py-2.5 px-4">Subject</th>
                    <th className="py-2.5 px-4">Type</th>
                    {!selfServiceOnly && <th className="py-2.5 px-4 text-right">Remove</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAssignments.length === 0 ? (
                    <tr>
                      <td colSpan={selfServiceOnly ? 5 : 6} className="py-8 text-center text-slate-500">
                        No subject associations found.
                      </td>
                    </tr>
                  ) : (
                    filteredAssignments.map((sa) => (
                      <tr key={sa.assignment_id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-bold text-slate-900">{sa.teacher_name}</td>
                        <td className="py-2.5 px-4 text-slate-700">
                          {sa.class_name} {sa.section}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">
                          {dbStore.getClassDivision(sa.class_id)}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800">{sa.subject_name}</td>
                        <td className="py-2.5 px-4">
                          {!selfServiceOnly ? (
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.setClassSubjectType(sa.class_id, sa.subject_name, !sa.is_elective);
                                onDataChanged();
                              }}
                              className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                                sa.is_elective
                                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                                  : 'border-slate-200 bg-slate-50 text-slate-700'
                              }`}
                            >
                              {sa.is_elective ? 'Elective' : 'Core / Compulsory'}
                            </button>
                          ) : (
                            <span>{sa.is_elective ? 'Elective' : 'Compulsory'}</span>
                          )}
                        </td>
                        {!selfServiceOnly && (
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.removeTeacherSubjectAssignment(sa.assignment_id);
                                onDataChanged();
                              }}
                              className="p-1.5 border border-rose-200 text-rose-700 rounded hover:bg-rose-50"
                              title="Unlink subject assignment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 9. FORMER EMPLOYEES                                                 */}
      {/* =================================================================== */}
      {activeModule === 'hr_former_employees' && !selfServiceOnly && (
        <div className="space-y-5">
          {/* Quick Offboard Utility */}
          <form onSubmit={handleQuickOffboard} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserMinus className="w-4 h-4 text-rose-600" />
                Offboard / Archive Departing Employee
              </h3>
              <p className="text-xs text-slate-500">
                Record staff separation while preserving complete historical service, attendance, leave, and payroll archives.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Active Employee</label>
                <select
                  value={quickOffboardEmpId}
                  onChange={(e) => setQuickOffboardEmpId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">Select staff member...</option>
                  {activeEmployees.map((e) => (
                    <option key={e.employee_id} value={e.employee_id}>
                      {e.first_name} {e.last_name} ({e.employee_code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Exit Date</label>
                <input
                  type="date"
                  value={quickExitDate}
                  onChange={(e) => setQuickExitDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reason</label>
                <select
                  value={quickExitReason}
                  onChange={(e) => setQuickExitReason(e.target.value as HrExitReason)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {EXIT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Clearance</label>
                <select
                  value={quickClearance}
                  onChange={(e) => setQuickClearance(e.target.value as 'Cleared' | 'Pending Handover')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Cleared">Cleared</option>
                  <option value="Pending Handover">Pending Handover</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={!quickOffboardEmpId}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                Archive Employee
              </button>
            </div>
            <input
              type="text"
              value={quickExitNotes}
              onChange={(e) => setQuickExitNotes(e.target.value)}
              placeholder="Optional handover remarks / reference letter notes..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </form>

          {/* Alumni / Historical Records List */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Archive className="w-4 h-4 text-slate-600" />
                Former Employees Archive ({filteredFormer.length})
              </h4>
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={formerSearch}
                  onChange={(e) => setFormerSearch(e.target.value)}
                  placeholder="Search former staff..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Department & Role</th>
                    <th className="py-3 px-4">Service Period</th>
                    <th className="py-3 px-4">Separation</th>
                    <th className="py-3 px-4">Clearance</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredFormer.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        No former employee records archived yet.
                      </td>
                    </tr>
                  ) : (
                    filteredFormer.map((emp) => (
                      <tr key={emp.employee_id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4">
                          <p className="font-bold text-slate-900">
                            {emp.first_name} {emp.last_name}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500">{emp.employee_code}</p>
                        </td>
                        <td className="py-2.5 px-4">
                          <p className="font-medium text-slate-800">{emp.role_title}</p>
                          <p className="text-[11px] text-slate-500">{emp.department_name || 'Unassigned'}</p>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">
                          {emp.hire_date} → {emp.exit_date || '—'}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800">{emp.exit_reason || 'Separated'}</td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                              emp.clearance_status === 'Cleared'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {emp.clearance_status || 'Pending Handover'}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectFormer(emp)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 rounded hover:bg-slate-100"
                            >
                              <History className="w-3 h-3" />
                              Dossier
                            </button>
                            {confirmReinstateId === emp.employee_id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.reinstateHrEmployee(emp.employee_id);
                                  setConfirmReinstateId(null);
                                  onDataChanged();
                                  setNotice({
                                    tone: 'success',
                                    text: `Reinstated ${emp.first_name} ${emp.last_name} to Active Staff.`,
                                  });
                                }}
                                className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 text-white rounded"
                              >
                                Confirm Reinstate
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmReinstateId(emp.employee_id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-700 rounded hover:bg-blue-100"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Reinstate
                              </button>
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
        </div>
      )}

      {/* Historical Dossier Drawer / Modal */}
      {inspectFormer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg p-5 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Historical Service Dossier · {inspectFormer.first_name} {inspectFormer.last_name}
                </h4>
                <p className="text-xs font-mono text-slate-500">
                  {inspectFormer.employee_code} · {inspectFormer.role_title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectFormer(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-lg p-3.5 border border-slate-200">
              <div>
                <span className="text-slate-500">Hired:</span>{' '}
                <span className="font-mono font-semibold">{inspectFormer.hire_date}</span>
              </div>
              <div>
                <span className="text-slate-500">Exited:</span>{' '}
                <span className="font-mono font-semibold">{inspectFormer.exit_date || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500">Reason:</span>{' '}
                <span className="font-semibold">{inspectFormer.exit_reason || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500">Clearance:</span>{' '}
                <span className="font-semibold">{inspectFormer.clearance_status || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500">NRC / TPIN:</span>{' '}
                <span className="font-mono">{inspectFormer.nrc_number || '—'} / {inspectFormer.tpin_number || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500">Leave Requests Logged:</span>{' '}
                <span className="font-mono font-semibold">
                  {allLeaveRequests.filter((l) => l.employee_id === inspectFormer.employee_id).length}
                </span>
              </div>
            </div>
            {inspectFormer.exit_notes && (
              <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <p className="font-semibold text-slate-500 mb-1">Separation Notes</p>
                <p>{inspectFormer.exit_notes}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
