import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  ArrowRight,
  CheckCircle2,
  Search,
  History,
  Award,
  AlertTriangle,
  UserCheck,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { SchoolClass, Student, GraduationBatchRecord } from '../../types';
import { useAuth } from '../../context/AuthContext';

export const LearnerGraduationModule: React.FC = () => {
  const { currentUser } = useAuth();
  const [classes, setClasses] = useState<SchoolClass[]>(dbStore.getClasses());
  const [students, setStudents] = useState<Student[]>(dbStore.getStudents());
  const [records, setRecords] = useState<GraduationBatchRecord[]>(dbStore.getGraduationRecords());

  const [activeTab, setActiveTab] = useState<'promotion' | 'history' | 'alumni'>('promotion');
  const [selectedSourceClassId, setSelectedSourceClassId] = useState<number>(classes[0]?.class_id || 1);
  const [selectedTargetClassId, setSelectedTargetClassId] = useState<number>(classes[1]?.class_id || 2);
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Mode: 'promote' | 'graduate'
  const [actionMode, setActionMode] = useState<'promote' | 'graduate'>('promote');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [graduationYear, setGraduationYear] = useState('2026');
  const [graduationHonors, setGraduationHonors] = useState('Senior Secondary Leaving Diploma');
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const refreshData = () => {
    setClasses(dbStore.getClasses());
    setStudents(dbStore.getStudents());
    setRecords(dbStore.getGraduationRecords());
  };

  useEffect(() => {
    const unsub = dbStore.subscribe(refreshData);
    return () => unsub();
  }, []);

  const sourceClass = classes.find((c) => c.class_id === selectedSourceClassId) || classes[0];
  const targetClass = classes.find((c) => c.class_id === selectedTargetClassId) || classes[1];

  const sourceStudents = students.filter(
    (s) => s.class_id === selectedSourceClassId && s.status !== 'graduated'
  );

  const filteredSourceStudents = sourceStudents.filter((s) => {
    const full = `${s.first_name} ${s.last_name} ${s.admission_no}`.toLowerCase();
    return full.includes(searchQuery.toLowerCase());
  });

  const handleSelectAll = () => {
    if (selectedStudentIds.length === filteredSourceStudents.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredSourceStudents.map((s) => s.student_id));
    }
  };

  const handleToggleStudent = (id: number) => {
    if (selectedStudentIds.includes(id)) {
      setSelectedStudentIds(selectedStudentIds.filter((sId) => sId !== id));
    } else {
      setSelectedStudentIds([...selectedStudentIds, id]);
    }
  };

  const handleExecutePromotion = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStudentIds.length === 0) {
      setNotification({ message: 'Please select at least one learner to graduate or promote.', type: 'error' });
      return;
    }

    const performer = currentUser?.username || 'School Administration';

    if (actionMode === 'promote') {
      if (selectedSourceClassId === selectedTargetClassId) {
        setNotification({ message: 'Target destination class cannot be the same as the source class.', type: 'error' });
        return;
      }

      const res = dbStore.promoteLearners({
        studentIds: selectedStudentIds,
        fromClassId: selectedSourceClassId,
        targetClassId: selectedTargetClassId,
        academicYear,
        performedBy: performer,
      });

      if (res.success) {
        setNotification({
          message: `Successfully promoted ${res.count} learners from ${sourceClass?.class_name} to ${targetClass?.class_name} for session ${academicYear}.`,
          type: 'success',
        });
        setSelectedStudentIds([]);
        refreshData();
      }
    } else {
      // Graduate as Senior Alumni
      const res = dbStore.graduateLearners({
        studentIds: selectedStudentIds,
        fromClassId: selectedSourceClassId,
        graduationYear,
        honors: graduationHonors,
        performedBy: performer,
      });

      if (res.success) {
        setNotification({
          message: `Officially graduated ${res.count} candidates as Class of ${graduationYear} Alumni!`,
          type: 'success',
        });
        setSelectedStudentIds([]);
        refreshData();
      }
    }

    setTimeout(() => setNotification(null), 4000);
  };

  const graduatedAlumni = students.filter((s) => s.status === 'graduated');

  return (
    <div className="space-y-6">
      {/* Title Banner */}
      <div className="p-5 bg-white rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-indigo-600" />
              <span>Learners Academic Promotion &amp; Graduation Center</span>
            </h2>
            <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-mono font-bold rounded">
              NEXT GRADE ADVANCEMENT
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Advance learners to higher grades/cohorts or graduate senior pupils into the official Alumni Registry.
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            onClick={() => setActiveTab('promotion')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'promotion' ? 'bg-white text-indigo-950 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
            <span>Graduation &amp; Promotion</span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'history' ? 'bg-white text-indigo-950 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5 text-purple-600" />
            <span>Progression Log ({records.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('alumni')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'alumni' ? 'bg-white text-indigo-950 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Award className="w-3.5 h-3.5 text-emerald-600" />
            <span>Alumni Registry ({graduatedAlumni.length})</span>
          </button>
        </div>
      </div>

      {notification && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2 border animate-in fade-in duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* TAB 1: PROMOTION & GRADUATION WORKFLOW */}
      {activeTab === 'promotion' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Source Classroom Student Roster Picker */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Step 1: Select Current Class &amp; Learners</h3>
                <p className="text-xs text-slate-500">Choose the cohort whose pupils are completing their current grade</p>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-700 whitespace-nowrap">Current Class:</label>
                <select
                  value={selectedSourceClassId}
                  onChange={(e) => {
                    setSelectedSourceClassId(Number(e.target.value));
                    setSelectedStudentIds([]);
                  }}
                  className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  {classes.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name} · {c.section} ({c.section_division || 'General'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Filter and Select All Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter student by name or admission ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-semibold cursor-pointer transition-colors"
                >
                  {selectedStudentIds.length === filteredSourceStudents.length && filteredSourceStudents.length > 0
                    ? 'Deselect All'
                    : 'Select All Active'}
                </button>
                <span className="font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">
                  {selectedStudentIds.length} of {sourceStudents.length} selected
                </span>
              </div>
            </div>

            {/* Students Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={
                          selectedStudentIds.length === filteredSourceStudents.length &&
                          filteredSourceStudents.length > 0
                        }
                        onChange={handleSelectAll}
                        className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 cursor-pointer"
                      />
                    </th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Admission ID</th>
                    <th className="py-2.5 px-3">Gender / DOB</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSourceStudents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No active learners found in this class.
                      </td>
                    </tr>
                  ) : (
                    filteredSourceStudents.map((s) => {
                      const isSelected = selectedStudentIds.includes(s.student_id);
                      return (
                        <tr
                          key={s.student_id}
                          onClick={() => handleToggleStudent(s.student_id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-indigo-50/50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleStudent(s.student_id)}
                              className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {s.first_name} {s.last_name}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{s.admission_no}</td>
                          <td className="py-2.5 px-3 text-slate-500">
                            {s.gender} · {s.dob}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 capitalize">
                              {s.status || 'Active'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Promotion & Graduation Action Controller */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Step 2: Destination &amp; Progression Action</h3>
              <p className="text-xs text-slate-500">Configure promotion target grade or senior alumni graduation</p>
            </div>

            {/* Action Toggle */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setActionMode('promote')}
                className={`py-2 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  actionMode === 'promote' ? 'bg-white text-indigo-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
                <span>Next Grade</span>
              </button>
              <button
                type="button"
                onClick={() => setActionMode('graduate')}
                className={`py-2 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  actionMode === 'graduate' ? 'bg-white text-emerald-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                <span>Graduate Alumni</span>
              </button>
            </div>

            <form onSubmit={handleExecutePromotion} className="space-y-4 text-xs">
              {actionMode === 'promote' ? (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Target Destination Class / Grade *
                    </label>
                    <select
                      value={selectedTargetClassId}
                      onChange={(e) => setSelectedTargetClassId(Number(e.target.value))}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {classes
                        .filter((c) => c.class_id !== selectedSourceClassId)
                        .map((c) => (
                          <option key={c.class_id} value={c.class_id}>
                            {c.class_name} · {c.section} (Capacity: {c.capacity})
                          </option>
                        ))}
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Learners will be transferred to {targetClass?.class_name} ({targetClass?.section}) and assigned to the new grade curriculum.
                    </p>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Academic Session Year</label>
                    <input
                      type="text"
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      placeholder="e.g. 2026-2027"
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Conferred Graduation Class Year *
                    </label>
                    <input
                      type="text"
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      placeholder="e.g. 2026"
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Certificate / Honors Title
                    </label>
                    <input
                      type="text"
                      value={graduationHonors}
                      onChange={(e) => setGraduationHonors(e.target.value)}
                      placeholder="e.g. High School Leaving Diploma"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <p className="text-[11px] text-emerald-800 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
                    Graduating learners will be archived from active daily attendance rosters and entered into the permanent School Alumni Registry.
                  </p>
                </>
              )}

              {/* Execution Summary Box */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Selected Candidates:</span>
                  <strong className="text-slate-900 font-mono text-xs">{selectedStudentIds.length}</strong>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>From:</span>
                  <strong className="text-slate-900">{sourceClass?.class_name} ({sourceClass?.section})</strong>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Destination:</span>
                  <strong className="text-indigo-700">
                    {actionMode === 'promote' ? `${targetClass?.class_name} (${targetClass?.section})` : `Class of ${graduationYear} Alumni`}
                  </strong>
                </div>
              </div>

              <button
                type="submit"
                disabled={selectedStudentIds.length === 0}
                className={`w-full py-2.5 px-4 rounded-xl font-bold shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  selectedStudentIds.length === 0
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : actionMode === 'promote'
                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {actionMode === 'promote' ? (
                  <>
                    <ArrowRight className="w-4 h-4" />
                    <span>Promote {selectedStudentIds.length} Learners to Next Grade</span>
                  </>
                ) : (
                  <>
                    <GraduationCap className="w-4 h-4" />
                    <span>Graduate {selectedStudentIds.length} Candidates as Alumni</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: PROGRESSION HISTORY LOG */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div>
            <h3 className="font-bold text-slate-900 text-base">Graduation &amp; Promotion Audit Log</h3>
            <p className="text-xs text-slate-500">
              Chronological log of grade promotions, academic year rollover batches, and senior graduations.
            </p>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {records.map((r) => (
              <div key={r.record_id} className="p-4 hover:bg-slate-50/50 transition-colors space-y-2 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        r.action_type === 'graduated'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-indigo-100 text-indigo-800'
                      }`}
                    >
                      {r.action_type}
                    </span>
                    <strong className="text-slate-900 text-sm">
                      {r.action_type === 'graduated'
                        ? `Graduation: Class of ${r.academic_year}`
                        : `${r.from_class_name} → ${r.target_class_name}`}
                    </strong>
                    <span className="font-mono text-slate-400 text-[11px]">({r.students_count} pupils)</span>
                  </div>

                  <div className="flex items-center gap-2 text-slate-500 text-[11px]">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                    <span>Authorized by: <strong className="text-slate-700">{r.performed_by}</strong></span>
                    <span>&bull;</span>
                    <span className="font-mono text-slate-400">{r.timestamp}</span>
                  </div>
                </div>

                {r.notes && <p className="text-slate-600 text-[11px] italic">{r.notes}</p>}

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400 mr-1">Enrolled Learners:</span>
                  {r.student_names.slice(0, 10).map((name, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 rounded text-[10px]"
                    >
                      {name}
                    </span>
                  ))}
                  {r.student_names.length > 10 && (
                    <span className="text-slate-400 text-[10px]">+{r.student_names.length - 10} more</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ALUMNI REGISTRY */}
      {activeTab === 'alumni' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Official Alumni Directory</h3>
              <p className="text-xs text-slate-500">Graduated scholars with certified school completion records</p>
            </div>
            <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold font-mono">
              Total Alumni: {graduatedAlumni.length}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {graduatedAlumni.length === 0 ? (
              <div className="col-span-3 py-12 text-center text-slate-400">
                No students graduated yet. Select candidates from the promotion tab to graduate.
              </div>
            ) : (
              graduatedAlumni.map((s) => (
                <div
                  key={s.student_id}
                  className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-900 text-sm">
                        {s.first_name} {s.last_name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold font-mono">
                        Class of {s.graduation_year || '2025'}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">ID: {s.admission_no}</div>
                    <div className="text-slate-600 mt-1">Honors: {s.graduation_honors || 'Standard Certificate'}</div>
                    <div className="text-slate-500 text-[11px]">Graduated Date: {s.graduated_at || '2025-11-28'}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
