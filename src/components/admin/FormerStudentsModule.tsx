import React, { useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  GraduationCap,
  Printer,
  RotateCcw,
  Search,
  UserMinus,
  X,
} from 'lucide-react';
import { GraduationBatchRecord, SchoolClass, Student } from '../../types';
import { dbStore } from '../../services/dbStore';
import { LearnerGraduationModule } from '../graduation/LearnerGraduationModule';

interface FormerStudentsModuleProps {
  onOpenStudentReport?: (student: Student) => void;
}

export const FormerStudentsModule: React.FC<FormerStudentsModuleProps> = ({ onOpenStudentReport }) => {
  const [subView, setSubView] = useState<'registry' | 'graduation'>('registry');
  const [formerStudents, setFormerStudents] = useState<Student[]>(() => dbStore.getFormerStudents());
  const [activeStudents, setActiveStudents] = useState<Student[]>(() =>
    dbStore.getStudents().filter((s) => !s.status || s.status === 'active' || s.status === 'promoted')
  );
  const [classes, setClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const [gradRecords, setGradRecords] = useState<GraduationBatchRecord[]>(() => dbStore.getGraduationRecords());
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  // Archive active learner controls
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiveStudentId, setArchiveStudentId] = useState<number | ''>('');
  const [archiveStatus, setArchiveStatus] = useState<'graduated' | 'transferred' | 'withdrawn' | 'retained'>('transferred');

  // Reinstate modal
  const [reinstateStudent, setReinstateStudent] = useState<Student | null>(null);
  const [reinstateClassId, setReinstateClassId] = useState<number>(() => classes[0]?.class_id || 1);

  const refresh = () => {
    setFormerStudents(dbStore.getFormerStudents());
    const all = dbStore.getStudents();
    setActiveStudents(all.filter((s) => !s.status || s.status === 'active' || s.status === 'promoted'));
    const clsList = dbStore.getClasses();
    setClasses(clsList);
    setGradRecords(dbStore.getGraduationRecords());
    if (clsList.length > 0 && !clsList.some((c) => c.class_id === reinstateClassId)) {
      setReinstateClassId(clsList[0].class_id);
    }
  };

  useEffect(() => {
    return dbStore.subscribe(refresh);
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const filteredFormer = formerStudents.filter((s) => {
    if (statusFilter !== 'all' && s.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      `${s.first_name} ${s.last_name}`.toLowerCase().includes(q) ||
      (s.admission_no || '').toLowerCase().includes(q) ||
      (s.class_name || '').toLowerCase().includes(q) ||
      (s.graduation_year || '').toLowerCase().includes(q)
    );
  });

  const graduatedCount = formerStudents.filter((s) => s.status === 'graduated').length;
  const transferredCount = formerStudents.filter((s) => s.status === 'transferred').length;
  const withdrawnCount = formerStudents.filter((s) => s.status === 'withdrawn').length;

  const handleArchiveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!archiveStudentId) return;
    const updated = dbStore.updateStudentStatus(Number(archiveStudentId), archiveStatus);
    if (updated) {
      setShowArchiveModal(false);
      setArchiveStudentId('');
      refresh();
      flashNotice(`${updated.first_name} ${updated.last_name} moved to Former Students (${archiveStatus}).`);
    }
  };

  const handleReinstateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reinstateStudent) return;
    const updated = dbStore.updateStudentStatus(reinstateStudent.student_id, 'active', Number(reinstateClassId));
    if (updated) {
      setReinstateStudent(null);
      refresh();
      flashNotice(`${updated.first_name} ${updated.last_name} reinstated to active roll.`);
    }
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

      {/* Sub-view Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">Former Students, Alumni &amp; Archived Learners</h3>
          <p className="text-xs text-slate-500">
            Track graduated cohorts, transferred or withdrawn learners, view historical report transcripts, or reinstate students
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setSubView('registry')}
            className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
              subView === 'registry' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Alumni &amp; Archive ({formerStudents.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('graduation')}
            className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              subView === 'graduation' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
            <span>Promote / Graduate Cohort</span>
          </button>
        </div>
      </div>

      {subView === 'graduation' ? (
        <LearnerGraduationModule />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <div className="text-xs font-medium text-slate-500">Total Archived</div>
              <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">{formerStudents.length}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Alumni &amp; exited learners</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <div className="text-xs font-medium text-slate-500">Graduated Alumni</div>
              <div className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">{graduatedCount}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{gradRecords.length} graduation batches logged</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <div className="text-xs font-medium text-slate-500">Transferred Out</div>
              <div className="text-2xl font-bold text-indigo-700 font-mono tabular-nums mt-1">{transferredCount}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Moved to external schools</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <div className="text-xs font-medium text-slate-500">Withdrawn / Retained</div>
              <div className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1">{withdrawnCount}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Archived from active classes</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search alumni by name, admission number, class, or graduation year..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg text-slate-700 font-medium"
                >
                  <option value="all">All Former Statuses</option>
                  <option value="graduated">Graduated</option>
                  <option value="transferred">Transferred</option>
                  <option value="withdrawn">Withdrawn</option>
                  <option value="retained">Retained</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setArchiveStudentId(activeStudents[0]?.student_id || '');
                    setShowArchiveModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  <span>Archive / Transfer Learner</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Learner</th>
                    <th className="py-2.5 px-3">Admission No</th>
                    <th className="py-2.5 px-3">Last Class</th>
                    <th className="py-2.5 px-3">Archive Status</th>
                    <th className="py-2.5 px-3">Year / Honors</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredFormer.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        <Archive className="w-6 h-6 mx-auto mb-2 text-slate-300" />
                        No former or archived learners found. Use &ldquo;Archive / Transfer Learner&rdquo; or &ldquo;Promote / Graduate Cohort&rdquo; to archive records.
                      </td>
                    </tr>
                  ) : (
                    filteredFormer.map((st) => (
                      <tr key={st.student_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">
                            {st.first_name} {st.last_name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Guardian: {st.parent_name || 'N/A'}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-800 tabular-nums">{st.admission_no}</td>
                        <td className="py-3 px-3 text-slate-700">{st.class_name || 'Unassigned'}</td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded border text-[10px] font-bold uppercase bg-slate-100 text-slate-800 border-slate-200">
                            {st.status || 'archived'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          {st.graduation_year || st.graduated_at || 'Recorded'}
                          {st.graduation_honors ? ` · ${st.graduation_honors}` : ''}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {onOpenStudentReport && (
                              <button
                                type="button"
                                onClick={() => onOpenStudentReport(st)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Printer className="w-3 h-3 text-indigo-600" />
                                <span>Transcript</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setReinstateStudent(st);
                                setReinstateClassId(st.class_id || classes[0]?.class_id || 1);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reinstate</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Archive Active Learner Modal */}
      {showArchiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Archive or Transfer Active Learner</h3>
              <button type="button" onClick={() => setShowArchiveModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleArchiveSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Select Active Learner</label>
                <select
                  value={archiveStudentId}
                  onChange={(e) => setArchiveStudentId(e.target.value ? Number(e.target.value) : '')}
                  required
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  <option value="">-- Choose Student --</option>
                  {activeStudents.map((s) => (
                    <option key={s.student_id} value={s.student_id}>
                      {s.first_name} {s.last_name} ({s.admission_no}) · {s.class_name || 'Unassigned'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Exit / Archive Classification</label>
                <select
                  value={archiveStatus}
                  onChange={(e) =>
                    setArchiveStatus(e.target.value as 'graduated' | 'transferred' | 'withdrawn' | 'retained')
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  <option value="transferred">Transferred Out</option>
                  <option value="graduated">Graduated (Alumni)</option>
                  <option value="withdrawn">Withdrawn</option>
                  <option value="retained">Retained</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowArchiveModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                >
                  Archive Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reinstate Modal */}
      {reinstateStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Reinstate Former Student</h3>
                <p className="text-xs text-slate-500">
                  {reinstateStudent.first_name} {reinstateStudent.last_name} ({reinstateStudent.admission_no})
                </p>
              </div>
              <button type="button" onClick={() => setReinstateStudent(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleReinstateSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Assign Active Class</label>
                <select
                  value={reinstateClassId}
                  onChange={(e) => setReinstateClassId(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  {classes.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name} ({c.section})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReinstateStudent(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                >
                  Reinstate to Active Class
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
