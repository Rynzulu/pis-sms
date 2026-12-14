import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { SchoolClass, SubjectAssignment, SubjectDefinition, Teacher } from '../../types';
import { dbStore } from '../../services/dbStore';
import { SubjectCombinationsModule } from '../subject/SubjectCombinationsModule';

export const SubjectManagementModule: React.FC<{ initialSubView?: 'catalogue' | 'allocations' }> = ({
  initialSubView,
}) => {
  const [subView, setSubView] = useState<'catalogue' | 'allocations'>(initialSubView || 'catalogue');

  useEffect(() => {
    if (initialSubView) {
      setSubView(initialSubView);
    }
  }, [initialSubView]);

  const [subjects, setSubjects] = useState<SubjectDefinition[]>(() => dbStore.getSubjects());
  const [classes, setClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const [teachers, setTeachers] = useState<Teacher[]>(() => dbStore.getTeachers());
  const [assignments, setAssignments] = useState<SubjectAssignment[]>(() => dbStore.getSubjectAssignments());
  const [tAllocTeacherId, setTAllocTeacherId] = useState<number>(() => teachers[0]?.teacher_id || 0);
  const [tAllocClassId, setTAllocClassId] = useState<number>(() => classes[0]?.class_id || 0);
  const [tAllocSubject, setTAllocSubject] = useState<string>(() => subjects[0]?.name || 'MATHEMATICS');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add/Edit Subject Modal
  const [showModal, setShowModal] = useState(false);
  const [editingSub, setEditingSub] = useState<SubjectDefinition | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [department, setDepartment] = useState('Secondary');
  const [educationLevel, setEducationLevel] = useState<SubjectDefinition['education_level']>('SENIOR_SECONDARY');
  const [isElective, setIsElective] = useState(false);

  // Quick Allocate to Class Modal
  const [allocateSub, setAllocateSub] = useState<SubjectDefinition | null>(null);
  const [allocClassId, setAllocClassId] = useState<number>(() => classes[0]?.class_id || 1);
  const [allocTeacherId, setAllocTeacherId] = useState<number | ''>('');
  const [allocIsElective, setAllocIsElective] = useState(false);

  const refresh = () => {
    setSubjects(dbStore.getSubjects());
    const nextClasses = dbStore.getClasses();
    const nextTeachers = dbStore.getTeachers();
    setClasses(nextClasses);
    setTeachers(nextTeachers);
    setAssignments(dbStore.getSubjectAssignments());
    if (nextClasses.length > 0 && !nextClasses.some((c) => c.class_id === allocClassId)) {
      setAllocClassId(nextClasses[0].class_id);
    }
    if (nextClasses.length > 0 && !nextClasses.some((c) => c.class_id === tAllocClassId)) {
      setTAllocClassId(nextClasses[0].class_id);
    }
    if (nextTeachers.length > 0 && !nextTeachers.some((t) => t.teacher_id === tAllocTeacherId)) {
      setTAllocTeacherId(nextTeachers[0].teacher_id);
    }
  };

  const tAllocTeacherObj = teachers.find((t) => Number(t.teacher_id) === Number(tAllocTeacherId));
  const tAllocCompatibleClasses = classes.filter((c) => {
    if (!tAllocTeacherObj?.section_division || tAllocTeacherObj.section_division === 'ALL') return true;
    return dbStore.getClassDivision(c) === String(tAllocTeacherObj.section_division).toUpperCase().trim();
  });
  const effectiveTAllocClassId = tAllocCompatibleClasses.some((c) => Number(c.class_id) === Number(tAllocClassId))
    ? Number(tAllocClassId)
    : tAllocCompatibleClasses[0]?.class_id || 0;
  const effectiveTAllocClassDiv = effectiveTAllocClassId
    ? dbStore.getClassDivision(effectiveTAllocClassId)
    : tAllocTeacherObj?.section_division && tAllocTeacherObj.section_division !== 'ALL'
    ? (String(tAllocTeacherObj.section_division).toUpperCase().trim() as 'ECE' | 'PRIMARY' | 'SECONDARY')
    : 'ALL';
  const tAllocCompatibleSubjects = dbStore.getSubjectsForDivision(effectiveTAllocClassDiv);
  const effectiveTAllocSubject = tAllocCompatibleSubjects.some(
    (s) => s.name.toUpperCase() === tAllocSubject.toUpperCase()
  )
    ? tAllocSubject
    : tAllocCompatibleSubjects[0]?.name || '';

  const allocSubDivision = allocateSub
    ? allocateSub.education_level === 'ALL'
      ? 'ALL'
      : dbStore.getSubjectDivision(allocateSub)
    : 'ALL';
  const modalCompatibleClasses = classes.filter(
    (c) => allocSubDivision === 'ALL' || dbStore.getClassDivision(c) === allocSubDivision
  );
  const modalCompatibleTeachers = teachers.filter(
    (t) =>
      allocSubDivision === 'ALL' ||
      !t.section_division ||
      t.section_division === 'ALL' ||
      String(t.section_division).toUpperCase().trim() === allocSubDivision
  );
  const effectiveAllocClassId = modalCompatibleClasses.some((c) => Number(c.class_id) === Number(allocClassId))
    ? Number(allocClassId)
    : modalCompatibleClasses[0]?.class_id || 0;

  useEffect(() => {
    return dbStore.subscribe(refresh);
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const openCreateModal = () => {
    setEditingSub(null);
    setName('');
    setCode('');
    setDepartment('Secondary');
    setEducationLevel('SENIOR_SECONDARY');
    setIsElective(false);
    setShowModal(true);
  };

  const openEditModal = (sub: SubjectDefinition) => {
    setEditingSub(sub);
    setName(sub.name);
    setCode(sub.code);
    setDepartment(sub.department);
    setEducationLevel(sub.education_level || 'SENIOR_SECONDARY');
    setIsElective(sub.is_elective);
    setShowModal(true);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;
    if (editingSub) {
      dbStore.updateSubjectDefinition(editingSub.id, {
        name: name.trim(),
        code: code.trim(),
        department: department.trim(),
        education_level: educationLevel,
        is_elective: isElective,
      });
      flashNotice(`Updated subject "${name.trim().toUpperCase()}".`);
    } else {
      dbStore.addSubject({
        name: name.trim(),
        code: code.trim(),
        department: department.trim(),
        education_level: educationLevel,
        is_elective: isElective,
      });
      flashNotice(`Created subject "${name.trim().toUpperCase()}".`);
    }
    setShowModal(false);
    refresh();
  };

  const handleAllocateSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocateSub || !effectiveAllocClassId) return;
    const cls = classes.find((c) => c.class_id === Number(effectiveAllocClassId));
    const clsDiv = cls ? dbStore.getClassDivision(cls) : 'ALL';
    if (!dbStore.isSubjectCompatibleWithDivision(allocateSub, clsDiv)) {
      flashNotice(`Blocked: ${allocateSub.name} cannot be allocated to a ${clsDiv} class.`);
      return;
    }
    dbStore.assignSubjectToClass(
      Number(effectiveAllocClassId),
      allocateSub.name,
      typeof allocTeacherId === 'number' ? allocTeacherId : undefined,
      allocIsElective
    );
    setAllocateSub(null);
    refresh();
    flashNotice(`Allocated ${allocateSub.name} to ${cls ? `${cls.class_name} (${cls.section})` : 'selected class'}.`);
  };

  const filtered = subjects.filter((s) => {
    if (levelFilter !== 'ALL' && (s.education_level || 'SENIOR_SECONDARY') !== levelFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q)
    );
  });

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

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">Subject Management &amp; Curriculum Allocation</h3>
          <p className="text-xs text-slate-500">
            Create curriculum subjects, assign compulsory or elective streams, and allocate subjects to classes
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setSubView('catalogue')}
            className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
              subView === 'catalogue' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Subject Catalogue ({subjects.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('allocations')}
            className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              subView === 'allocations' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
            <span>Teacher &amp; Class Allocations</span>
          </button>
        </div>
      </div>

      {subView === 'allocations' ? (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Allocate Subjects to Teachers</h4>
              <p className="text-xs text-slate-500">
                Assign teachers to specific classes and subjects (strictly respects ECE / Primary / Secondary section divisions).
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!tAllocTeacherId || !effectiveTAllocClassId || !effectiveTAllocSubject) return;
                const teacherObj = teachers.find((t) => Number(t.teacher_id) === Number(tAllocTeacherId));
                const classObj = classes.find((c) => Number(c.class_id) === Number(effectiveTAllocClassId));
                const clsDiv = classObj ? dbStore.getClassDivision(classObj) : 'ALL';
                if (teacherObj?.section_division && teacherObj.section_division !== 'ALL' && classObj) {
                  if (clsDiv !== teacherObj.section_division) {
                    flashNotice(
                      `Blocked: ${teacherObj.first_name} ${teacherObj.last_name} is assigned to ${teacherObj.section_division} section, not ${clsDiv}.`
                    );
                    return;
                  }
                }
                if (!dbStore.isSubjectCompatibleWithDivision(effectiveTAllocSubject, clsDiv)) {
                  flashNotice(
                    `Blocked: ${effectiveTAllocSubject} does not belong to the ${clsDiv} curriculum.`
                  );
                  return;
                }
                dbStore.assignTeacherSubject(Number(tAllocTeacherId), Number(effectiveTAllocClassId), effectiveTAllocSubject);
                refresh();
                flashNotice(`Allocated ${effectiveTAllocSubject} to ${teacherObj?.first_name || 'Teacher'}.`);
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs"
            >
              <select
                value={tAllocTeacherId}
                onChange={(e) => {
                  const nextTid = Number(e.target.value);
                  setTAllocTeacherId(nextTid);
                  const tObj = teachers.find((t) => Number(t.teacher_id) === nextTid);
                  const nextClasses = classes.filter(
                    (c) =>
                      !tObj?.section_division ||
                      tObj.section_division === 'ALL' ||
                      dbStore.getClassDivision(c) === String(tObj.section_division).toUpperCase().trim()
                  );
                  const nextCid = nextClasses[0]?.class_id || 0;
                  setTAllocClassId(nextCid);
                  if (nextCid) {
                    const nextDivSubs = dbStore.getSubjectsForDivision(dbStore.getClassDivision(nextCid));
                    if (nextDivSubs[0]) setTAllocSubject(nextDivSubs[0].name);
                  }
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg font-medium"
              >
                {teachers.map((t) => (
                  <option key={t.teacher_id} value={t.teacher_id}>
                    {t.first_name} {t.last_name} ({t.section_division || 'ALL'})
                  </option>
                ))}
              </select>
              <select
                value={effectiveTAllocClassId}
                onChange={(e) => {
                  const nextCid = Number(e.target.value);
                  setTAllocClassId(nextCid);
                  const nextDivSubs = dbStore.getSubjectsForDivision(dbStore.getClassDivision(nextCid));
                  if (!nextDivSubs.some((s) => s.name.toUpperCase() === tAllocSubject.toUpperCase())) {
                    setTAllocSubject(nextDivSubs[0]?.name || '');
                  }
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg font-medium"
              >
                {tAllocCompatibleClasses.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    [{dbStore.getClassDivision(c)}] {c.class_name} ({c.section})
                  </option>
                ))}
              </select>
              <select
                value={effectiveTAllocSubject}
                onChange={(e) => setTAllocSubject(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg font-medium"
              >
                {tAllocCompatibleSubjects.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!tAllocTeacherId || !effectiveTAllocClassId || !effectiveTAllocSubject}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-semibold rounded-lg cursor-pointer"
              >
                Assign Subject
              </button>
            </form>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                    <th className="py-2 px-3">Teacher</th>
                    <th className="py-2 px-3">Class</th>
                    <th className="py-2 px-3">Subject</th>
                    <th className="py-2 px-3 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignments.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
                        No teacher-subject allocations configured yet.
                      </td>
                    </tr>
                  ) : (
                    assignments.map((a) => (
                      <tr key={a.assignment_id} className="hover:bg-slate-50/60">
                        <td className="py-2 px-3 font-semibold text-slate-900">{a.teacher_name || `Teacher #${a.teacher_id}`}</td>
                        <td className="py-2 px-3 text-slate-600">{a.class_name ? `${a.class_name} (${a.section || ''})` : `Class #${a.class_id}`}</td>
                        <td className="py-2 px-3 font-medium text-indigo-800">{a.subject_name}</td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.removeTeacherSubjectAssignment(a.assignment_id);
                              refresh();
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Remove allocation"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <SubjectCombinationsModule userRole="admin" />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search subjects by name, ECZ/curriculum code, or department..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg text-slate-700 font-medium"
              >
                <option value="ALL">All Education Levels</option>
                <option value="ECE">ECE</option>
                <option value="PRIMARY">Primary</option>
                <option value="JUNIOR_SECONDARY">Junior Secondary</option>
                <option value="SENIOR_SECONDARY">Senior Secondary</option>
              </select>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create Subject</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Subject Name</th>
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Level</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{sub.name}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-700 tabular-nums">{sub.code}</td>
                    <td className="py-2.5 px-3 text-slate-600">{sub.department}</td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-600">
                      {(sub.education_level || 'SENIOR_SECONDARY').replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                          sub.is_elective
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        }`}
                      >
                        {sub.is_elective ? 'Elective' : 'Compulsory'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setAllocateSub(sub);
                            setAllocIsElective(sub.is_elective);
                            setAllocTeacherId('');
                            const subDiv =
                              sub.education_level === 'ALL' ? 'ALL' : dbStore.getSubjectDivision(sub);
                            const matchingClasses = classes.filter(
                              (c) => subDiv === 'ALL' || dbStore.getClassDivision(c) === subDiv
                            );
                            if (matchingClasses[0]) {
                              setAllocClassId(matchingClasses[0].class_id);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-semibold cursor-pointer"
                        >
                          Allocate Class
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(sub)}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 rounded cursor-pointer"
                          title="Edit Subject"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === sub.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.deleteSubjectDefinition(sub.id);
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
                            onClick={() => setConfirmDeleteId(sub.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            title="Delete Subject"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Subject Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingSub ? `Edit Subject · ${editingSub.name}` : 'Create Curriculum Subject'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSubject} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">Subject Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. COMPUTER STUDIES"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Code *</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. CS402"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Education Level</label>
                  <select
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value as SubjectDefinition['education_level'])}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="ECE">ECE</option>
                    <option value="PRIMARY">Primary</option>
                    <option value="JUNIOR_SECONDARY">Junior Secondary</option>
                    <option value="SENIOR_SECONDARY">Senior Secondary</option>
                    <option value="ALL">All Levels</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input type="checkbox" checked={isElective} onChange={(e) => setIsElective(e.target.checked)} className="rounded border-slate-300 text-indigo-600" />
                <span>Mark as Elective Subject (unchecked = Compulsory)</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer">
                  Save Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Allocate Subject to Class Modal */}
      {allocateSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Allocate Subject to Class</h3>
                <p className="text-xs text-slate-500">
                  {allocateSub.name} ({allocateSub.code})
                </p>
              </div>
              <button type="button" onClick={() => setAllocateSub(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAllocateSubject} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Target Class ({allocSubDivision === 'ALL' ? 'All Divisions' : `${allocSubDivision} Division Only`})
                </label>
                <select
                  value={effectiveAllocClassId}
                  onChange={(e) => setAllocClassId(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  {modalCompatibleClasses.length === 0 ? (
                    <option value={0}>No {allocSubDivision} classes created yet</option>
                  ) : (
                    modalCompatibleClasses.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        [{dbStore.getClassDivision(c)}] {c.class_name} ({c.section})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Subject Teacher (Optional)</label>
                <select value={allocTeacherId} onChange={(e) => setAllocTeacherId(e.target.value ? Number(e.target.value) : '')} className="w-full px-3 py-2 border border-slate-200 rounded-lg">
                  <option value="">-- Unassigned / Department --</option>
                  {modalCompatibleTeachers.map((t) => (
                    <option key={t.teacher_id} value={t.teacher_id}>
                      {t.first_name} {t.last_name} ({t.subject})
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input type="checkbox" checked={allocIsElective} onChange={(e) => setAllocIsElective(e.target.checked)} className="rounded border-slate-300 text-indigo-600" />
                <span>Elective for this class</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAllocateSub(null)} className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!effectiveAllocClassId}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white font-semibold cursor-pointer"
                >
                  Allocate to Class
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
