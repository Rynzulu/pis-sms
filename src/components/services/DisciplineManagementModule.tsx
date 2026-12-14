import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import {
  DisciplineCategory,
  DisciplineRecord,
  DisciplineSeverity,
  SchoolClass,
  Student,
} from '../../types';

interface DisciplineManagementModuleProps {
  userRole: 'admin' | 'teacher' | 'student' | 'parent';
  studentId?: number;
  studentIds?: number[];
  allowedClassIds?: number[];
}

const CATEGORIES: DisciplineCategory[] = [
  'Conduct',
  'Attendance',
  'Academic Integrity',
  'Uniform & Dress Code',
  'Merit / Commendation',
];

const SEVERITIES: DisciplineSeverity[] = ['Commendation', 'Low', 'Moderate', 'High'];

export const DisciplineManagementModule: React.FC<DisciplineManagementModuleProps> = ({
  userRole,
  studentId,
  studentIds,
  allowedClassIds,
}) => {
  const { currentUser } = useAuth();
  const isStaff = userRole === 'admin' || userRole === 'teacher';

  const [records, setRecords] = useState<DisciplineRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [formStudentId, setFormStudentId] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [formCategory, setFormCategory] = useState<DisciplineCategory>('Conduct');
  const [formSeverity, setFormSeverity] = useState<DisciplineSeverity>('Moderate');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formAction, setFormAction] = useState('');
  const [formNotifyParent, setFormNotifyParent] = useState(true);

  const loadData = () => {
    const allStudents = dbStore.getActiveStudents();
    const scopedStudents =
      userRole === 'teacher' && allowedClassIds && allowedClassIds.length > 0
        ? allStudents.filter((s) => s.class_id != null && allowedClassIds.includes(Number(s.class_id)))
        : allStudents;
    setStudents(scopedStudents);
    setClasses(dbStore.getClasses());

    if (userRole === 'student' && studentId) {
      setRecords(dbStore.getDisciplineRecords({ studentId }));
    } else if (userRole === 'parent') {
      const idSet = new Set((studentIds || (studentId ? [studentId] : [])).map(Number));
      setRecords(dbStore.getDisciplineRecords().filter((r) => idSet.has(Number(r.student_id))));
    } else if (userRole === 'teacher' && allowedClassIds && allowedClassIds.length > 0) {
      setRecords(dbStore.getDisciplineRecords({ classIds: allowedClassIds }));
    } else {
      setRecords(dbStore.getDisciplineRecords());
    }
  };

  useEffect(() => {
    loadData();
    return dbStore.subscribe(loadData);
  }, [userRole, studentId, studentIds?.join(','), allowedClassIds?.join(',')]);

  useEffect(() => {
    if (!formStudentId && students.length > 0) {
      setFormStudentId(String(students[0].student_id));
    }
  }, [students, formStudentId]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (severityFilter !== 'all' && r.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (
        q &&
        !r.student_name.toLowerCase().includes(q) &&
        !r.admission_no.toLowerCase().includes(q) &&
        !r.title.toLowerCase().includes(q) &&
        !r.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [records, searchQuery, severityFilter, statusFilter]);

  const stats = useMemo(() => {
    const openCount = records.filter((r) => r.status === 'open').length;
    const highCount = records.filter((r) => r.severity === 'High' && r.status === 'open').length;
    const meritCount = records.filter((r) => r.severity === 'Commendation').length;
    return { total: records.length, openCount, highCount, meritCount };
  }, [records]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStaff || !formStudentId || !formTitle.trim()) return;
    const created = dbStore.addDisciplineRecord({
      student_id: Number(formStudentId),
      incident_date: formDate,
      category: formCategory,
      severity: formSeverity,
      title: formTitle.trim(),
      description: formDescription.trim() || formTitle.trim(),
      action_taken: formAction.trim() || (formSeverity === 'Commendation' ? 'Merit logged on learner file' : 'Counseling & verbal caution'),
      parent_notified: formNotifyParent,
      recorded_by_user_id: Number(currentUser?.id || 0),
      recorded_by_name: currentUser?.privileges?.full_name || currentUser?.username || 'Staff',
    });
    if (created) {
      setFormTitle('');
      setFormDescription('');
      setFormAction('');
      setShowForm(false);
      flashNotice(`Recorded ${created.severity.toLowerCase()} entry for ${created.student_name}.`);
    }
  };

  const severityBadgeClass = (sev: DisciplineSeverity) => {
    if (sev === 'Commendation') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (sev === 'High') return 'bg-rose-50 text-rose-700 border-rose-200';
    if (sev === 'Moderate') return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            {isStaff ? 'Student Discipline & Conduct Register' : 'Discipline & Conduct History'}
          </h3>
          <p className="text-xs text-slate-500">
            {isStaff
              ? 'Log behavioral incidents, merit commendations, corrective actions, and guardian notifications.'
              : 'Official school conduct notes, merit commendations, and case resolution history.'}
          </p>
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showForm ? 'Close Form' : 'Record Conduct Entry'}</span>
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Entries</div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-mono tabular-nums">{stats.total}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Open Cases</div>
          <div className="text-xl font-bold text-amber-700 mt-1 font-mono tabular-nums">{stats.openCount}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">High Severity Open</div>
          <div className="text-xl font-bold text-rose-700 mt-1 font-mono tabular-nums">{stats.highCount}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Commendations</div>
          <div className="text-xl font-bold text-emerald-700 mt-1 font-mono tabular-nums">{stats.meritCount}</div>
        </div>
      </div>

      {/* Staff Add Form */}
      {isStaff && showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h4 className="text-sm font-bold text-slate-900">New Conduct / Merit Record</h4>
            <span className="text-[11px] text-slate-500">
              {userRole === 'teacher' ? 'Scoped to your assigned classes' : 'School-wide register'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Student</label>
              <select
                value={formStudentId}
                onChange={(e) => setFormStudentId(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                {students.map((s) => {
                  const cls = classes.find((c) => c.class_id === s.class_id);
                  return (
                    <option key={s.student_id} value={String(s.student_id)}>
                      {s.first_name} {s.last_name} ({s.admission_no}) — {cls ? `${cls.class_name} ${cls.section}` : s.class_name}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Category</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as DisciplineCategory)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Severity / Type</label>
              <select
                value={formSeverity}
                onChange={(e) => setFormSeverity(e.target.value as DisciplineSeverity)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                {SEVERITIES.map((sv) => (
                  <option key={sv} value={sv}>{sv}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Incident / Merit Title</label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g. Late arrival / Science Olympiad commendation"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Incident Date</label>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Action Taken</label>
              <input
                type="text"
                value={formAction}
                onChange={(e) => setFormAction(e.target.value)}
                placeholder="e.g. Guidance session / Written warning"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>
          </div>
          <div className="text-xs">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Details &amp; Context</label>
            <textarea
              rows={2}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Factual observation and follow-up notes..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formNotifyParent}
                onChange={(e) => setFormNotifyParent(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Visible / Guardian Notified</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                Save Conduct Record
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Toolbar & Table */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, admission no, or note..."
              className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-slate-800"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 font-medium"
            >
              <option value="all">All Severities</option>
              {SEVERITIES.map((sv) => (
                <option key={sv} value={sv}>{sv}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'open' | 'resolved')}
              className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
            <Award className="w-8 h-8 text-emerald-500 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">No conduct entries recorded</p>
            <p className="text-xs text-slate-500">
              {isStaff
                ? 'Good standing across filtered learners. Use Record Conduct Entry to log a commendation or incident.'
                : 'Your school conduct record is clear with zero unresolved disciplinary incidents.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Date</th>
                  {isStaff && <th className="py-2.5 px-3">Student</th>}
                  <th className="py-2.5 px-3">Category &amp; Summary</th>
                  <th className="py-2.5 px-3">Severity</th>
                  <th className="py-2.5 px-3">Action Taken</th>
                  <th className="py-2.5 px-3">Status</th>
                  {isStaff && <th className="py-2.5 px-3 text-right">Manage</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((rec) => (
                  <tr key={rec.discipline_id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {rec.incident_date}
                    </td>
                    {isStaff && (
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{rec.student_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {rec.admission_no} · {rec.class_name}
                        </div>
                      </td>
                    )}
                    <td className="py-2.5 px-3 max-w-xs">
                      <div className="font-semibold text-slate-900">{rec.title}</div>
                      <div className="text-[11px] text-slate-500">{rec.category} — {rec.description}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${severityBadgeClass(rec.severity)}`}>
                        {rec.severity === 'High' && <ShieldAlert className="w-3 h-3" />}
                        {rec.severity === 'Moderate' && <AlertTriangle className="w-3 h-3" />}
                        {rec.severity === 'Commendation' && <Award className="w-3 h-3" />}
                        {rec.severity}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 text-xs">{rec.action_taken}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${
                          rec.status === 'resolved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                    {isStaff && (
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const next = rec.status === 'open' ? 'resolved' : 'open';
                              dbStore.updateDisciplineStatus(rec.discipline_id, next);
                              flashNotice(`Marked entry "${rec.title}" as ${next}.`);
                            }}
                            className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            {rec.status === 'open' ? 'Resolve' : 'Reopen'}
                          </button>
                          {userRole === 'admin' && (
                            confirmDeleteId === rec.discipline_id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.deleteDisciplineRecord(rec.discipline_id);
                                  setConfirmDeleteId(null);
                                  flashNotice('Deleted discipline entry.');
                                }}
                                className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(rec.discipline_id)}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Delete record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
