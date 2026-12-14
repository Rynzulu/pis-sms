import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Copy,
  Lock,
  MoveRight,
  X,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { SchoolClass, SubjectDefinition } from '../../types';
import { YearTermSelector } from '../common/YearTermSelector';

interface MigrateMarksModalProps {
  availableClasses: SchoolClass[];
  subjects: SubjectDefinition[];
  defaultClassId: number;
  defaultSubjectName: string;
  defaultTerm: string;
  userRole: 'admin' | 'teacher';
  teacherId?: number;
  onClose: () => void;
  onMigrated: (summaryMessage: string) => void;
}

export const MigrateMarksModal: React.FC<MigrateMarksModalProps> = ({
  availableClasses,
  subjects,
  defaultClassId,
  defaultSubjectName,
  defaultTerm,
  userRole,
  teacherId,
  onClose,
  onMigrated,
}) => {
  const availableTerms = useMemo(() => {
    const terms = dbStore.getAvailableTerms();
    if (defaultTerm && !terms.includes(defaultTerm)) {
      return [defaultTerm, ...terms];
    }
    return terms;
  }, [defaultTerm]);

  const [activeMode, setActiveMode] = useState<'subject' | 'test'>('subject');

  // Shared class scope ('all' = all accessible classes for this user)
  const initialClassScope = availableClasses.some((c) => c.class_id === defaultClassId)
    ? String(defaultClassId)
    : availableClasses[0]
    ? String(availableClasses[0].class_id)
    : 'all';
  const [classScope, setClassScope] = useState<string>(initialClassScope);

  // Subject -> Subject state
  const [subTerm, setSubTerm] = useState<string>(defaultTerm || dbStore.getCurrentTerm());
  const [sourceSubject, setSourceSubject] = useState<string>(
    defaultSubjectName || subjects[0]?.name || 'MATHEMATICS'
  );
  const [targetSubject, setTargetSubject] = useState<string>(() => {
    const alt = subjects.find(
      (s) => s.name.toUpperCase() !== (defaultSubjectName || '').toUpperCase()
    );
    return alt?.name || subjects[0]?.name || 'ENGLISH';
  });
  const [subTestFilter, setSubTestFilter] = useState<string>('ALL');
  const [subActionMode, setSubActionMode] = useState<'move' | 'copy'>('move');
  const [subConflictPolicy, setSubConflictPolicy] = useState<'overwrite' | 'fill_empty'>('overwrite');
  const [ensureTargetOnClass, setEnsureTargetOnClass] = useState<boolean>(true);

  // Test -> Test state
  const [sourceTerm, setSourceTerm] = useState<string>(defaultTerm || dbStore.getCurrentTerm());
  const [targetTerm, setTargetTerm] = useState<string>(defaultTerm || dbStore.getCurrentTerm());
  const sourceTestCols = useMemo(() => dbStore.getAssessmentColumns(sourceTerm), [sourceTerm]);
  const targetTestCols = useMemo(() => dbStore.getAssessmentColumns(targetTerm), [targetTerm]);

  const [sourceTestId, setSourceTestId] = useState<string>(
    () => sourceTestCols[0]?.id || 'test_1'
  );
  const [targetTestId, setTargetTestId] = useState<string>(
    () => targetTestCols[1]?.id || targetTestCols[0]?.id || 'test_2'
  );
  const [testSubjectFilter, setTestSubjectFilter] = useState<string>('ALL');
  const [testActionMode, setTestActionMode] = useState<'move' | 'copy'>('move');
  const [testConflictPolicy, setTestConflictPolicy] = useState<'overwrite' | 'fill_empty'>('overwrite');
  const [scaleProportionally, setScaleProportionally] = useState<boolean>(true);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Keep selected test IDs valid when terms change
  const resolvedSourceTestId = sourceTestCols.some((c) => c.id === sourceTestId)
    ? sourceTestId
    : sourceTestCols[0]?.id || '';
  const resolvedTargetTestId = targetTestCols.some((c) => c.id === targetTestId)
    ? targetTestId
    : targetTestCols[1]?.id || targetTestCols[0]?.id || '';

  // Compute strictly scoped classIds (never unscoped for teachers)
  const scopedClassIds = useMemo(() => {
    if (classScope !== 'all') {
      const numId = Number(classScope);
      if (availableClasses.some((c) => c.class_id === numId)) {
        return [numId];
      }
      return availableClasses.map((c) => c.class_id);
    }
    if (userRole === 'teacher') {
      return availableClasses.map((c) => c.class_id);
    }
    return undefined;
  }, [classScope, availableClasses, userRole]);

  // Subject choices filtered by class division (Primary vs Secondary) & teacher assignments
  const selectableSubjects = useMemo(() => {
    const classSubNames = new Set<string>();
    const targetClsList =
      classScope !== 'all'
        ? availableClasses.filter((c) => c.class_id === Number(classScope))
        : availableClasses;
    targetClsList.forEach((c) => {
      dbStore.getClassSubjects(c.class_id).forEach((s) => classSubNames.add(s.name.toUpperCase()));
    });

    const scopeDivisions = new Set(
      targetClsList.map((c) => dbStore.getClassDivision(c))
    );
    const divisionPool =
      scopeDivisions.size === 1
        ? dbStore.getSubjectsForDivision(Array.from(scopeDivisions)[0])
        : subjects;
    let baseList = divisionPool.length > 0 ? divisionPool : subjects;
    let hasExplicitTeacherSubjects = false;
    if (userRole === 'teacher' && teacherId) {
      const assignments = dbStore.getSubjectAssignments().filter(
        (a) =>
          a.teacher_id === teacherId &&
          (classScope === 'all'
            ? availableClasses.some((c) => c.class_id === a.class_id)
            : a.class_id === Number(classScope))
      );
      if (assignments.length > 0) {
        const assignedSet = new Set(assignments.map((a) => a.subject_name.toUpperCase()));
        const filtered = baseList.filter((s) => assignedSet.has(s.name.toUpperCase()));
        if (filtered.length > 0) {
          baseList = filtered;
          hasExplicitTeacherSubjects = true;
        }
      }
    }
    if (classSubNames.size > 0 && !hasExplicitTeacherSubjects) {
      return [...baseList].sort((a, b) => {
        const aIn = classSubNames.has(a.name.toUpperCase()) ? 0 : 1;
        const bIn = classSubNames.has(b.name.toUpperCase()) ? 0 : 1;
        return aIn - bIn || a.name.localeCompare(b.name);
      });
    }
    return baseList;
  }, [subjects, availableClasses, classScope, userRole, teacherId]);

  const resolvedSourceSubject = selectableSubjects.some(
    (s) => s.name.toUpperCase() === sourceSubject.toUpperCase()
  )
    ? sourceSubject
    : selectableSubjects[0]?.name || sourceSubject;
  const targetSubjectPool = useMemo(() => {
    if (userRole === 'teacher') return selectableSubjects;
    if (classScope !== 'all') {
      const div = dbStore.getClassDivision(Number(classScope));
      const divSubs = dbStore.getSubjectsForDivision(div);
      return divSubs.length > 0 ? divSubs : selectableSubjects;
    }
    return subjects;
  }, [userRole, selectableSubjects, classScope, subjects]);
  const resolvedTargetSubject = targetSubjectPool.some(
    (s) => s.name.toUpperCase() === targetSubject.toUpperCase()
  )
    ? targetSubject
    : targetSubjectPool.find((s) => s.name.toUpperCase() !== resolvedSourceSubject.toUpperCase())?.name ||
      targetSubjectPool[0]?.name ||
      targetSubject;
  const scopedSubjectNamesForTest =
    testSubjectFilter !== 'ALL'
      ? [testSubjectFilter]
      : userRole === 'teacher' && selectableSubjects.length < subjects.length
      ? selectableSubjects.map((s) => s.name)
      : undefined;

  const subTermCols = useMemo(() => dbStore.getAssessmentColumns(subTerm), [subTerm]);

  // Lock checks for teachers
  const isLockedError = useMemo(() => {
    if (userRole === 'admin') return null;
    if (activeMode === 'subject') {
      const lock = dbStore.getResultLock(subTerm);
      if (lock.locked_for_teachers) {
        return `Results for ${subTerm} are locked by Administration.`;
      }
      return null;
    }
    const tgtLock = dbStore.getResultLock(targetTerm);
    if (tgtLock.locked_for_teachers) {
      return `Results for ${targetTerm} are locked by Administration.`;
    }
    if (testActionMode === 'move') {
      const srcLock = dbStore.getResultLock(sourceTerm);
      if (srcLock.locked_for_teachers) {
        return `Results for ${sourceTerm} are locked by Administration (cannot move/clear source marks).`;
      }
    }
    return null;
  }, [userRole, activeMode, subTerm, sourceTerm, targetTerm, testActionMode]);

  // Dry-run live preview
  const previewResult = useMemo(() => {
    if (userRole === 'teacher' && (!scopedClassIds || scopedClassIds.length === 0)) {
      return { updated: 0, skipped: 0, clearedSource: 0, totalScanned: 0, previews: [] };
    }
    if (activeMode === 'subject') {
      return dbStore.migrateMarksBetweenSubjects({
        term: subTerm,
        sourceSubject: resolvedSourceSubject,
        targetSubject: resolvedTargetSubject,
        classIds: scopedClassIds,
        testColId: subTestFilter,
        mode: subActionMode,
        conflictPolicy: subConflictPolicy,
        ensureTargetSubjectOnClass: ensureTargetOnClass,
        dryRun: true,
      });
    }
    return dbStore.migrateMarksBetweenTests({
      sourceTerm,
      targetTerm,
      sourceTestId: resolvedSourceTestId,
      targetTestId: resolvedTargetTestId,
      classIds: scopedClassIds,
      subjectNames: scopedSubjectNamesForTest,
      mode: testActionMode,
      conflictPolicy: testConflictPolicy,
      scaleProportionally,
      dryRun: true,
    });
  }, [
    userRole,
    scopedClassIds,
    activeMode,
    subTerm,
    resolvedSourceSubject,
    resolvedTargetSubject,
    subTestFilter,
    subActionMode,
    subConflictPolicy,
    ensureTargetOnClass,
    sourceTerm,
    targetTerm,
    resolvedSourceTestId,
    resolvedTargetTestId,
    scopedSubjectNamesForTest,
    testActionMode,
    testConflictPolicy,
    scaleProportionally,
  ]);

  const srcTestColObj = sourceTestCols.find((c) => c.id === resolvedSourceTestId);
  const tgtTestColObj = targetTestCols.find((c) => c.id === resolvedTargetTestId);
  const hasDifferentMaxMarks =
    Boolean(srcTestColObj && tgtTestColObj && srcTestColObj.max_marks !== tgtTestColObj.max_marks);

  const isSameSelection =
    activeMode === 'subject'
      ? resolvedSourceSubject.trim().toUpperCase() === resolvedTargetSubject.trim().toUpperCase()
      : dbStore.normalizeTermKey(sourceTerm) === dbStore.normalizeTermKey(targetTerm) &&
        resolvedSourceTestId === resolvedTargetTestId;

  const canExecute =
    !isLockedError &&
    !isSameSelection &&
    previewResult.updated > 0 &&
    (userRole !== 'teacher' || (scopedClassIds !== undefined && scopedClassIds.length > 0));

  const handleExecuteMigration = () => {
    setErrorMsg(null);
    if (isLockedError) {
      setErrorMsg(isLockedError);
      return;
    }
    if (isSameSelection) {
      setErrorMsg(
        activeMode === 'subject'
          ? 'Source and target subjects must be different.'
          : 'Source and target tests must be different.'
      );
      return;
    }

    if (activeMode === 'subject') {
      const res = dbStore.migrateMarksBetweenSubjects({
        term: subTerm,
        sourceSubject: resolvedSourceSubject,
        targetSubject: resolvedTargetSubject,
        classIds: scopedClassIds,
        testColId: subTestFilter,
        mode: subActionMode,
        conflictPolicy: subConflictPolicy,
        ensureTargetSubjectOnClass: ensureTargetOnClass,
        dryRun: false,
      });
      const testLabel =
        subTestFilter === 'ALL'
          ? 'all tests'
          : subTermCols.find((c) => c.id === subTestFilter)?.label || subTestFilter;
      onMigrated(
        `${subActionMode === 'move' ? 'Moved' : 'Copied'} ${res.updated} mark record(s) (${testLabel}) from ${resolvedSourceSubject} to ${resolvedTargetSubject} in ${subTerm}${
          res.skipped > 0 ? ` (${res.skipped} skipped)` : ''
        }.`
      );
      return;
    }

    const res = dbStore.migrateMarksBetweenTests({
      sourceTerm,
      targetTerm,
      sourceTestId: resolvedSourceTestId,
      targetTestId: resolvedTargetTestId,
      classIds: scopedClassIds,
      subjectNames: scopedSubjectNamesForTest,
      mode: testActionMode,
      conflictPolicy: testConflictPolicy,
      scaleProportionally,
      dryRun: false,
    });
    const srcLbl = srcTestColObj?.label || resolvedSourceTestId;
    const tgtLbl = tgtTestColObj?.label || resolvedTargetTestId;
    onMigrated(
      `${testActionMode === 'move' ? 'Moved' : 'Copied'} ${res.updated} mark(s) from ${srcLbl} (${sourceTerm}) to ${tgtLbl} (${targetTerm})${
        res.skipped > 0 ? ` (${res.skipped} skipped)` : ''
      }.`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
              <ArrowRightLeft className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">Migrate Marks Between Subjects or Tests</h3>
              <p className="text-xs text-slate-300">
                Move or copy entered marks across subjects or between assessment tests with automatic recalculation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 pt-4 pb-3 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-white shadow-2xs">
            <button
              type="button"
              onClick={() => {
                setActiveMode('subject');
                setErrorMsg(null);
              }}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                activeMode === 'subject'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Subject &rarr; Subject</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveMode('test');
                setErrorMsg(null);
              }}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                activeMode === 'test'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Test &rarr; Test</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[11px] font-bold text-slate-600 uppercase">Class Scope:</label>
            <select
              value={classScope}
              onChange={(e) => setClassScope(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="all">
                {userRole === 'teacher'
                  ? `All My Accessible Classes (${availableClasses.length})`
                  : `All School Classes (${availableClasses.length})`}
              </option>
              {availableClasses.map((c) => (
                <option key={c.class_id} value={String(c.class_id)}>
                  {c.class_name} {c.section}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {isLockedError && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{isLockedError}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {activeMode === 'subject' ? (
            <div className="space-y-4">
              {/* Term + Which Test */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Academic Term
                  </label>
                  <YearTermSelector
                    value={subTerm}
                    onChange={setSubTerm}
                    availableTerms={availableTerms}
                    compact
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Marks Scope to Migrate
                  </label>
                  <select
                    value={subTestFilter}
                    onChange={(e) => setSubTestFilter(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="ALL">All Tests &amp; Final Exam Marks (Full Subject)</option>
                    {subTermCols.map((c) => (
                      <option key={c.id} value={c.id}>
                        Only {c.label} (out of {c.max_marks})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Source -> Target Subject */}
              <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-end gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    From Source Subject
                  </label>
                  <select
                    value={resolvedSourceSubject}
                    onChange={(e) => setSourceSubject(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {selectableSubjects.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name} ({s.code || 'SUB'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="hidden md:flex items-center justify-center pb-2 text-indigo-600">
                  <ArrowRight className="w-5 h-5" />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    To Target Subject
                  </label>
                  <select
                    value={resolvedTargetSubject}
                    onChange={(e) => setTargetSubject(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {targetSubjectPool.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name} ({s.code || 'SUB'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Options */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1.5">
                    Migration Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSubActionMode('move')}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        subActionMode === 'move'
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <MoveRight className="w-3.5 h-3.5" />
                      <span>Move (Clear Source)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubActionMode('copy')}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        subActionMode === 'copy'
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy (Keep Source)</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1.5">
                    If Target Already Has Marks
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSubConflictPolicy('overwrite')}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        subConflictPolicy === 'overwrite'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Overwrite Target
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubConflictPolicy('fill_empty')}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        subConflictPolicy === 'fill_empty'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Skip Existing (Empty Only)
                    </button>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={ensureTargetOnClass}
                  onChange={(e) => setEnsureTargetOnClass(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  Automatically enable target subject (<strong>{resolvedTargetSubject}</strong>) on affected classes if not already assigned
                </span>
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Subject filter */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Subject Filter
                </label>
                <select
                  value={testSubjectFilter}
                  onChange={(e) => setTestSubjectFilter(e.target.value)}
                  className="w-full sm:w-80 px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="ALL">All Subjects in Selected Classes</option>
                  {selectableSubjects.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name} ({s.code || 'SUB'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Source Term/Test -> Target Term/Test */}
              <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-end gap-3">
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Source Term
                    </label>
                    <YearTermSelector
                      value={sourceTerm}
                      onChange={setSourceTerm}
                      availableTerms={availableTerms}
                      compact
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      From Source Test
                    </label>
                    <select
                      value={resolvedSourceTestId}
                      onChange={(e) => setSourceTestId(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {sourceTestCols.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label} (Max: {c.max_marks})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="hidden md:flex items-center justify-center pb-2 text-indigo-600">
                  <ArrowRight className="w-5 h-5" />
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Target Term
                    </label>
                    <YearTermSelector
                      value={targetTerm}
                      onChange={setTargetTerm}
                      availableTerms={availableTerms}
                      compact
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      To Target Test
                    </label>
                    <select
                      value={resolvedTargetTestId}
                      onChange={(e) => setTargetTestId(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {targetTestCols.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label} (Max: {c.max_marks})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Options */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1.5">
                    Migration Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTestActionMode('move')}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        testActionMode === 'move'
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <MoveRight className="w-3.5 h-3.5" />
                      <span>Move (Clear Source)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestActionMode('copy')}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        testActionMode === 'copy'
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy (Keep Source)</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1.5">
                    If Target Test Already Has Marks
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTestConflictPolicy('overwrite')}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        testConflictPolicy === 'overwrite'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Overwrite Target
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestConflictPolicy('fill_empty')}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        testConflictPolicy === 'fill_empty'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Skip Existing (Empty Only)
                    </button>
                  </div>
                </div>
              </div>

              {hasDifferentMaxMarks && srcTestColObj && tgtTestColObj && (
                <label className="flex items-center gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={scaleProportionally}
                    onChange={(e) => setScaleProportionally(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>
                    Scale marks proportionally from <strong>/{srcTestColObj.max_marks}</strong> to{' '}
                    <strong>/{tgtTestColObj.max_marks}</strong> (unchecked keeps raw mark clamped to max)
                  </span>
                </label>
              )}
            </div>
          )}

          {/* Validation notice if same source & target */}
          {isSameSelection && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {activeMode === 'subject'
                  ? 'Select two different subjects to migrate marks between them.'
                  : 'Select a different source and target test (or different terms) to migrate marks.'}
              </span>
            </div>
          )}

          {/* Live Dry-Run Preview */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                Live Preview ({previewResult.totalScanned} record{previewResult.totalScanned === 1 ? '' : 's'} matched)
              </span>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="text-emerald-700">
                  Will Migrate: <strong>{previewResult.updated}</strong>
                </span>
                {previewResult.skipped > 0 && (
                  <span className="text-amber-700">
                    Will Skip: <strong>{previewResult.skipped}</strong>
                  </span>
                )}
              </div>
            </div>

            {previewResult.previews.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {isSameSelection
                  ? 'Choose distinct source and target options above to preview marks.'
                  : 'No entered marks or DNS records match the selected source criteria.'}
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Learner</th>
                      <th className="py-2 px-3 font-semibold">Class</th>
                      <th className="py-2 px-3 font-semibold">Subject</th>
                      <th className="py-2 px-3 font-semibold">Source</th>
                      <th className="py-2 px-3 font-semibold">Target Before</th>
                      <th className="py-2 px-3 font-semibold">Target After</th>
                      <th className="py-2 px-3 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewResult.previews.slice(0, 60).map((row, idx) => (
                      <tr key={`${row.student_id}-${row.subject_name}-${idx}`} className="hover:bg-slate-50/70">
                        <td className="py-1.5 px-3 font-medium text-slate-900">
                          {row.student_name}{' '}
                          <span className="text-[10px] text-slate-400 font-mono">({row.admission_no})</span>
                        </td>
                        <td className="py-1.5 px-3 text-slate-600">{row.class_label}</td>
                        <td className="py-1.5 px-3 font-semibold text-slate-700">{row.subject_name}</td>
                        <td className="py-1.5 px-3 font-mono text-indigo-700 font-semibold">{row.source_value}</td>
                        <td className="py-1.5 px-3 font-mono text-slate-500">{row.target_before}</td>
                        <td className="py-1.5 px-3 font-mono font-bold text-emerald-700">{row.target_after}</td>
                        <td className="py-1.5 px-3">
                          {row.status === 'migrate' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" />
                              Migrate
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-amber-700">Skipped</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {previewResult.previews.length > 60 && (
                  <div className="px-3 py-2 text-[11px] text-slate-500 bg-slate-50 border-t border-slate-100 text-center">
                    Showing first 60 of {previewResult.previews.length} matched records.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500">
            {(activeMode === 'subject' ? subActionMode : testActionMode) === 'move'
              ? 'Move clears the migrated mark from the source and recalculates final scores.'
              : 'Copy preserves source marks and recalculates target final scores.'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExecuteMigration}
              disabled={!canExecute}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-colors ${
                canExecute
                  ? 'bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer shadow-xs'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed'
              }`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>
                {(activeMode === 'subject' ? subActionMode : testActionMode) === 'move'
                  ? `Move ${previewResult.updated} Mark${previewResult.updated === 1 ? '' : 's'}`
                  : `Copy ${previewResult.updated} Mark${previewResult.updated === 1 ? '' : 's'}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
