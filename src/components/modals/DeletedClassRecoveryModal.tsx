import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  RotateCcw,
  Database,
  Search,
  Users,
  GraduationCap,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { RecoverableClassCandidate, SectionDivision } from '../../types';

interface DeletedClassRecoveryModalProps {
  onClose: () => void;
  onRecovered: (message: string) => void;
  initialSearch?: string;
}

interface UnassignedStudentInfo {
  student_id: number;
  first_name: string;
  last_name: string;
  admission_no: string;
  clues: string[];
  suggested_class_name?: string;
  suggested_section?: string;
}

interface CandidateDraft {
  className: string;
  section: string;
  division: SectionDivision;
  selectedStudentIds: number[];
  restoreSubjects: boolean;
  includeExtraUnassigned: boolean;
}

export const DeletedClassRecoveryModal: React.FC<DeletedClassRecoveryModalProps> = ({
  onClose,
  onRecovered,
  initialSearch = '',
}) => {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [activeTab, setActiveTab] = useState<'candidates' | 'pupils'>('candidates');
  const [isScanningDb, setIsScanningDb] = useState(false);
  const [dbSourceLabel, setDbSourceLabel] = useState<string>('Local Browser Store');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [confirmDiscardArchiveId, setConfirmDiscardArchiveId] = useState<string | null>(null);

  const [archives, setArchives] = useState<RecoverableClassCandidate[]>([]);
  const [forensicCandidates, setForensicCandidates] = useState<RecoverableClassCandidate[]>([]);
  const [unassignedStudents, setUnassignedStudents] = useState<UnassignedStudentInfo[]>([]);
  const [drafts, setDrafts] = useState<Record<string, CandidateDraft>>({});

  // Manual pupil-driven class recreation form state
  const [selectedUnassignedIds, setSelectedUnassignedIds] = useState<number[]>([]);
  const [manualClassName, setManualClassName] = useState('');
  const [manualSection, setManualSection] = useState('A');
  const [manualDivision, setManualDivision] = useState<SectionDivision>('PRIMARY');

  const buildInitialDrafts = (
    archList: RecoverableClassCandidate[],
    forensicList: RecoverableClassCandidate[]
  ): Record<string, CandidateDraft> => {
    const next: Record<string, CandidateDraft> = {};
    [...archList, ...forensicList].forEach((c) => {
      const prechecked = c.matched_students
        .filter((m) => m.currently_unassigned)
        .map((m) => m.student_id);
      const div = (c.section_division as SectionDivision) || 'PRIMARY';
      next[c.key] = {
        className: c.class_name,
        section: c.section || 'A',
        division: div === 'ECE' || div === 'PRIMARY' || div === 'SECONDARY' ? div : 'PRIMARY',
        selectedStudentIds:
          prechecked.length > 0 ? prechecked : c.matched_student_ids.slice(0, 60),
        restoreSubjects: true,
        includeExtraUnassigned: false,
      };
    });
    return next;
  };

  const runDatabaseScan = async () => {
    setIsScanningDb(true);
    setFeedbackError(null);

    const local = dbStore.discoverRecoverableClassesFromDatabase();
    let mergedArchives = [...local.archives];
    let mergedForensic = [...local.forensicCandidates];
    let mergedUnassigned = [...local.unassignedStudents];
    setDbSourceLabel('Local Browser Store');

    try {
      const remote = await apiClient.fetchRecoverableClassesFromDatabase();
      if (remote.reachable && remote.success) {
        setDbSourceLabel(
          remote.source === 'postgres+node_json'
            ? 'Live PostgreSQL + Server Database'
            : remote.source === 'mysql+snapshot'
            ? 'Live MySQL Database'
            : 'Live Server Database'
        );

        // Merge server archives not already present locally
        const localArchIds = new Set(
          mergedArchives.map((a) => String(a.archive_id || a.class_id || a.key))
        );
        remote.archives.forEach((ra) => {
          const idKey = String(ra.archive_id || ra.class_id || ra.key);
          if (!localArchIds.has(idKey)) {
            mergedArchives.push(ra);
            localArchIds.add(idKey);
          }
        });

        // Merge server forensic candidates not already matched locally
        const knownKeys = new Set(
          [...mergedArchives, ...mergedForensic].map((c) =>
            c.class_id
              ? `cid:${c.class_id}`
              : `cname:${c.class_name.toLowerCase()}::${(c.section || '').toLowerCase()}`
          )
        );
        remote.forensicCandidates.forEach((rc) => {
          const sig = rc.class_id
            ? `cid:${rc.class_id}`
            : `cname:${rc.class_name.toLowerCase()}::${(rc.section || '').toLowerCase()}`;
          if (!knownKeys.has(sig)) {
            mergedForensic.push(rc);
            knownKeys.add(sig);
          }
        });

        // Enrich unassigned students with any remote clues
        const remoteBySid = new Map(remote.unassignedStudents.map((u) => [u.student_id, u]));
        const localSidSet = new Set(mergedUnassigned.map((u) => u.student_id));
        mergedUnassigned = mergedUnassigned.map((lu) => {
          const ru = remoteBySid.get(lu.student_id);
          if (!ru) return lu;
          return {
            ...lu,
            clues: Array.from(new Set([...(lu.clues || []), ...(ru.clues || [])])),
            suggested_class_name: lu.suggested_class_name || ru.suggested_class_name,
            suggested_section: lu.suggested_section || ru.suggested_section,
          };
        });
        remote.unassignedStudents.forEach((ru) => {
          if (!localSidSet.has(ru.student_id)) {
            mergedUnassigned.push(ru);
          }
        });
      }
    } catch {
      // Keep local scan if server scan fails
    }

    setArchives(mergedArchives);
    setForensicCandidates(mergedForensic);
    setUnassignedStudents(mergedUnassigned);
    setDrafts(buildInitialDrafts(mergedArchives, mergedForensic));

    // Pre-select unassigned students if none selected yet and clues suggest a class
    if (mergedArchives.length === 0 && mergedForensic.length === 0 && mergedUnassigned.length > 0) {
      setActiveTab('pupils');
    }
    setIsScanningDb(false);
  };

  useEffect(() => {
    void runDatabaseScan();
  }, []);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const candidateMatchesQuery = (c: RecoverableClassCandidate): boolean => {
    if (!normalizedQuery) return true;
    if (c.class_name.toLowerCase().includes(normalizedQuery)) return true;
    if ((c.section || '').toLowerCase().includes(normalizedQuery)) return true;
    if ((c.class_teacher_name || '').toLowerCase().includes(normalizedQuery)) return true;
    if (c.evidence_sources.some((ev) => ev.toLowerCase().includes(normalizedQuery))) return true;
    return c.matched_students.some(
      (st) =>
        `${st.first_name} ${st.last_name}`.toLowerCase().includes(normalizedQuery) ||
        (st.admission_no || '').toLowerCase().includes(normalizedQuery)
    );
  };

  const filteredArchives = useMemo(
    () => archives.filter(candidateMatchesQuery),
    [archives, normalizedQuery]
  );
  const filteredForensic = useMemo(
    () => forensicCandidates.filter(candidateMatchesQuery),
    [forensicCandidates, normalizedQuery]
  );
  const filteredUnassigned = useMemo(() => {
    if (!normalizedQuery) return unassignedStudents;
    return unassignedStudents.filter(
      (s) =>
        `${s.first_name} ${s.last_name}`.toLowerCase().includes(normalizedQuery) ||
        (s.admission_no || '').toLowerCase().includes(normalizedQuery) ||
        (s.suggested_class_name || '').toLowerCase().includes(normalizedQuery) ||
        s.clues.some((cl) => cl.toLowerCase().includes(normalizedQuery))
    );
  }, [unassignedStudents, normalizedQuery]);

  const updateDraft = (key: string, patch: Partial<CandidateDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {
          className: '',
          section: 'A',
          division: 'PRIMARY' as SectionDivision,
          selectedStudentIds: [],
          restoreSubjects: true,
          includeExtraUnassigned: false,
        }),
        ...patch,
      },
    }));
  };

  const toggleDraftStudent = (key: string, studentId: number) => {
    const cur = drafts[key]?.selectedStudentIds || [];
    const next = cur.includes(studentId)
      ? cur.filter((id) => id !== studentId)
      : [...cur, studentId];
    updateDraft(key, { selectedStudentIds: next });
  };

  const handleRestoreCandidate = (candidate: RecoverableClassCandidate) => {
    setFeedbackError(null);
    const draft = drafts[candidate.key];
    const cleanName = (draft?.className || candidate.class_name || '').trim();
    const cleanSection = (draft?.section || candidate.section || 'A').trim() || 'A';

    if (!cleanName) {
      setFeedbackError('Please enter a valid Class Name before restoring.');
      return;
    }

    const result =
      candidate.source === 'archive' && candidate.archive_id
        ? dbStore.restoreDeletedClass(candidate.archive_id, {
            className: cleanName,
            section: cleanSection,
            studentIds: draft?.selectedStudentIds,
            restoreSubjects: draft?.restoreSubjects ?? true,
          })
        : dbStore.recreateRecoveredClass({
            class_id: candidate.class_id,
            class_name: cleanName,
            section: cleanSection,
            room_number: candidate.room_number,
            capacity: candidate.capacity,
            batch_name: candidate.batch_name,
            academic_year: candidate.academic_year,
            shift: candidate.shift,
            section_division: draft?.division || candidate.section_division,
            class_teacher_id: candidate.class_teacher_id,
            class_teacher_name: candidate.class_teacher_name,
            campus_id: candidate.campus_id,
            description: candidate.description,
            studentIds: draft?.selectedStudentIds || candidate.matched_student_ids,
          });

    if (!result.success) {
      setFeedbackError(result.message);
      return;
    }

    onRecovered(result.message);
    onClose();
  };

  const handleManualRecreateFromPupils = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);

    if (!manualClassName.trim()) {
      setFeedbackError('Enter the class name you want to recreate or create for these pupils.');
      return;
    }
    if (selectedUnassignedIds.length === 0) {
      setFeedbackError('Select at least one unassigned pupil to assign into the recreated class.');
      return;
    }

    const result = dbStore.recreateRecoveredClass({
      class_name: manualClassName.trim(),
      section: manualSection.trim() || 'A',
      section_division: manualDivision,
      capacity: Math.max(35, selectedUnassignedIds.length + 5),
      studentIds: selectedUnassignedIds,
    });

    if (!result.success) {
      setFeedbackError(result.message);
      return;
    }

    onRecovered(result.message);
    onClose();
  };

  const toggleManualPupil = (studentId: number) => {
    setSelectedUnassignedIds((prev) => {
      const next = prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId];

      // Auto-fill suggested class name from first selected pupil's DB clue if manual name is empty
      if (!manualClassName.trim() && next.length > 0) {
        const firstWithClue = unassignedStudents.find(
          (u) => next.includes(u.student_id) && u.suggested_class_name
        );
        if (firstWithClue?.suggested_class_name) {
          setManualClassName(firstWithClue.suggested_class_name);
          if (firstWithClue.suggested_section) {
            setManualSection(firstWithClue.suggested_section);
          }
        }
      }
      return next;
    });
  };

  const totalCandidates = filteredArchives.length + filteredForensic.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl my-4 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-100 text-indigo-700 shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Deleted Class Recovery &amp; Database Finder
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Recover deleted classes from the recycle archive or scan exams, marks, fee invoices, and pupil history when you have forgotten a class name.
              </p>
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                <Database className="w-3 h-3" />
                <span>Source: {dbSourceLabel}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Tabs */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-white space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by pupil name, admission no, remembered class clue, or exam..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="button"
              onClick={() => void runDatabaseScan()}
              disabled={isScanningDb}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 ${isScanningDb ? 'animate-spin' : ''}`} />
              <span>{isScanningDb ? 'Scanning Database...' : 'Re-scan Database'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('candidates')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                activeTab === 'candidates'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Recovered Classes &amp; DB Clues</span>
              <span
                className={`px-1.5 py-0.2 rounded font-mono text-[10px] ${
                  activeTab === 'candidates' ? 'bg-indigo-500 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {archives.length + forensicCandidates.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pupils')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                activeTab === 'pupils'
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Unassigned Pupils Pool</span>
              <span
                className={`px-1.5 py-0.2 rounded font-mono text-[10px] ${
                  activeTab === 'pupils' ? 'bg-teal-500 text-white' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {unassignedStudents.length}
              </span>
            </button>
          </div>

          {feedbackError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{feedbackError}</span>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 bg-slate-50/50">
          {activeTab === 'candidates' ? (
            <>
              {totalCandidates === 0 ? (
                <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-3">
                  <Database className="w-10 h-10 text-slate-300 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-800">
                    {archives.length + forensicCandidates.length === 0
                      ? 'No deleted classes or orphaned class clues matched in the database'
                      : 'No deleted classes match your current search filter'}
                  </h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    {unassignedStudents.length > 0
                      ? `You currently have ${unassignedStudents.length} unassigned pupil(s). Switch to the Unassigned Pupils Pool tab to select those pupils by name and recreate their class directly.`
                      : 'Whenever a class is deleted from now on, a full recovery snapshot is saved here automatically.'}
                  </p>
                  {unassignedStudents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('pupils')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Open Unassigned Pupils ({unassignedStudents.length})</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {/* 1. Recycle Archive Entries */}
                  {filteredArchives.map((cand) => {
                    const draft = drafts[cand.key];
                    const selectedSet = new Set(draft?.selectedStudentIds || []);
                    const extraUnassigned = draft?.includeExtraUnassigned
                      ? unassignedStudents.filter(
                          (u) => !cand.matched_students.some((m) => m.student_id === u.student_id)
                        )
                      : [];

                    return (
                      <div
                        key={cand.key}
                        className="bg-white rounded-2xl border border-indigo-200 p-4 sm:p-5 shadow-2xs space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-bold uppercase">
                                Saved Recycle Archive
                              </span>
                              {cand.deleted_at && (
                                <span className="text-[11px] text-slate-500 font-mono">
                                  Deleted {new Date(cand.deleted_at).toLocaleString()}
                                </span>
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 mt-1.5">
                              {cand.class_name} ({cand.section})
                              {cand.class_id ? (
                                <span className="ml-2 text-[11px] font-mono text-slate-400">
                                  ID #{cand.class_id}
                                </span>
                              ) : null}
                            </h4>
                            <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                              {cand.class_teacher_name && <span>Teacher: {cand.class_teacher_name}</span>}
                              {cand.room_number && <span>Room: {cand.room_number}</span>}
                              {cand.batch_name && <span>Batch: {cand.batch_name}</span>}
                              {cand.former_subject_assignments?.length ? (
                                <span className="inline-flex items-center gap-1 text-indigo-700 font-medium">
                                  <BookOpen className="w-3 h-3" />
                                  {cand.former_subject_assignments.length} subject allocations saved
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {cand.archive_id && (
                            <div>
                              {confirmDiscardArchiveId === cand.archive_id ? (
                                <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg text-[11px]">
                                  <span className="text-rose-800 font-semibold">Discard archive?</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      dbStore.permanentlyDeleteArchivedClass(cand.archive_id!);
                                      setConfirmDiscardArchiveId(null);
                                      void runDatabaseScan();
                                    }}
                                    className="px-2 py-0.5 bg-rose-600 text-white rounded font-bold cursor-pointer"
                                  >
                                    Yes
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDiscardArchiveId(null)}
                                    className="px-2 py-0.5 bg-white border border-slate-200 rounded cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDiscardArchiveId(cand.archive_id!)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Discard</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Editable Class Fields */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Class Name *
                            </label>
                            <input
                              type="text"
                              value={draft?.className ?? cand.class_name}
                              onChange={(e) => updateDraft(cand.key, { className: e.target.value })}
                              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Section / Stream *
                            </label>
                            <input
                              type="text"
                              value={draft?.section ?? cand.section}
                              onChange={(e) => updateDraft(cand.key, { section: e.target.value })}
                              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Division
                            </label>
                            <select
                              value={draft?.division ?? 'PRIMARY'}
                              onChange={(e) =>
                                updateDraft(cand.key, { division: e.target.value as SectionDivision })
                              }
                              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                            >
                              <option value="ECE">ECE</option>
                              <option value="PRIMARY">PRIMARY</option>
                              <option value="SECONDARY">SECONDARY</option>
                            </select>
                          </div>
                        </div>

                        {/* Matched Pupils Checkboxes */}
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-700">
                              Former Class Pupils ({selectedSet.size} selected to re-link)
                            </span>
                            {unassignedStudents.some(
                              (u) => !cand.matched_students.some((m) => m.student_id === u.student_id)
                            ) && (
                              <label className="inline-flex items-center gap-1.5 text-[11px] text-indigo-700 font-medium cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(draft?.includeExtraUnassigned)}
                                  onChange={(e) =>
                                    updateDraft(cand.key, { includeExtraUnassigned: e.target.checked })
                                  }
                                  className="rounded text-indigo-600"
                                />
                                <span>Show other unassigned pupils</span>
                              </label>
                            )}
                          </div>

                          {cand.matched_students.length === 0 && extraUnassigned.length === 0 ? (
                            <p className="text-xs text-slate-500 italic">
                              No former pupils were recorded in this class. You can still restore the empty class.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                              {cand.matched_students.map((st) => (
                                <label
                                  key={st.student_id}
                                  className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                                    selectedSet.has(st.student_id)
                                      ? 'bg-indigo-50/70 border-indigo-300'
                                      : 'bg-slate-50 border-slate-200'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedSet.has(st.student_id)}
                                    onChange={() => toggleDraftStudent(cand.key, st.student_id)}
                                    className="mt-0.5 rounded text-indigo-600"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-semibold text-slate-900 truncate">
                                      {st.first_name} {st.last_name}
                                    </div>
                                    <div className="text-[10px] text-slate-500 font-mono">
                                      {st.admission_no} ·{' '}
                                      <span
                                        className={
                                          st.currently_unassigned ? 'text-amber-700 font-semibold' : ''
                                        }
                                      >
                                        {st.current_class_label}
                                      </span>
                                    </div>
                                  </div>
                                </label>
                              ))}

                              {extraUnassigned.map((u) => (
                                <label
                                  key={`extra-${u.student_id}`}
                                  className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                                    selectedSet.has(u.student_id)
                                      ? 'bg-teal-50/70 border-teal-300'
                                      : 'bg-white border-dashed border-slate-300'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedSet.has(u.student_id)}
                                    onChange={() => toggleDraftStudent(cand.key, u.student_id)}
                                    className="mt-0.5 rounded text-teal-600"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-semibold text-slate-900 truncate">
                                      {u.first_name} {u.last_name}
                                    </div>
                                    <div className="text-[10px] text-amber-700 font-mono">
                                      {u.admission_no} · Unassigned
                                    </div>
                                  </div>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                          {cand.former_subject_assignments?.length ? (
                            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={draft?.restoreSubjects ?? true}
                                onChange={(e) =>
                                  updateDraft(cand.key, { restoreSubjects: e.target.checked })
                                }
                                className="rounded text-indigo-600"
                              />
                              <span>Restore {cand.former_subject_assignments.length} subject allocations</span>
                            </label>
                          ) : (
                            <span />
                          )}

                          <button
                            type="button"
                            onClick={() => handleRestoreCandidate(cand)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>
                              Restore Class &amp; Re-Link ({selectedSet.size} Pupil
                              {selectedSet.size === 1 ? '' : 's'})
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* 2. Database Forensic Scan Results (Classes deleted before archiving) */}
                  {filteredForensic.map((cand) => {
                    const draft = drafts[cand.key];
                    const selectedSet = new Set(draft?.selectedStudentIds || []);
                    const extraUnassigned = draft?.includeExtraUnassigned
                      ? unassignedStudents.filter(
                          (u) => !cand.matched_students.some((m) => m.student_id === u.student_id)
                        )
                      : [];

                    return (
                      <div
                        key={cand.key}
                        className="bg-white rounded-2xl border border-amber-200 p-4 sm:p-5 shadow-2xs space-y-4"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold uppercase">
                              Found in Database History
                            </span>
                            {cand.class_id && (
                              <span className="text-[11px] font-mono text-slate-500">
                                Former ID #{cand.class_id}
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 mt-1.5">
                            {cand.class_name} ({cand.section})
                          </h4>
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {cand.evidence_sources.map((ev) => (
                              <span
                                key={ev}
                                className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-medium"
                              >
                                {ev}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-amber-50/50 p-3 rounded-xl border border-amber-200/80">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              Class Name to Recreate *
                            </label>
                            <input
                              type="text"
                              value={draft?.className ?? cand.class_name}
                              onChange={(e) => updateDraft(cand.key, { className: e.target.value })}
                              placeholder="Confirm or rename class"
                              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              Section / Stream *
                            </label>
                            <input
                              type="text"
                              value={draft?.section ?? cand.section}
                              onChange={(e) => updateDraft(cand.key, { section: e.target.value })}
                              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              Division
                            </label>
                            <select
                              value={draft?.division ?? 'PRIMARY'}
                              onChange={(e) =>
                                updateDraft(cand.key, { division: e.target.value as SectionDivision })
                              }
                              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                            >
                              <option value="ECE">ECE</option>
                              <option value="PRIMARY">PRIMARY</option>
                              <option value="SECONDARY">SECONDARY</option>
                            </select>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-700">
                              Matched Pupils from DB Records ({selectedSet.size} selected)
                            </span>
                            {unassignedStudents.some(
                              (u) => !cand.matched_students.some((m) => m.student_id === u.student_id)
                            ) && (
                              <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-800 font-medium cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(draft?.includeExtraUnassigned)}
                                  onChange={(e) =>
                                    updateDraft(cand.key, { includeExtraUnassigned: e.target.checked })
                                  }
                                  className="rounded text-amber-600"
                                />
                                <span>Include other unassigned pupils</span>
                              </label>
                            )}
                          </div>

                          {cand.matched_students.length === 0 && extraUnassigned.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Clue found in non-pupil records (exams/timetable/fees). Tick "Include other unassigned pupils" above or switch to the Unassigned Pupils Pool tab if needed.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                              {cand.matched_students.map((st) => (
                                <label
                                  key={st.student_id}
                                  className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                                    selectedSet.has(st.student_id)
                                      ? 'bg-amber-50 border-amber-300'
                                      : 'bg-slate-50 border-slate-200'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedSet.has(st.student_id)}
                                    onChange={() => toggleDraftStudent(cand.key, st.student_id)}
                                    className="mt-0.5 rounded text-amber-600"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-semibold text-slate-900 truncate">
                                      {st.first_name} {st.last_name}
                                    </div>
                                    <div className="text-[10px] text-slate-500 font-mono">
                                      {st.admission_no} ·{' '}
                                      <span
                                        className={
                                          st.currently_unassigned ? 'text-amber-700 font-semibold' : ''
                                        }
                                      >
                                        {st.current_class_label}
                                      </span>
                                    </div>
                                  </div>
                                </label>
                              ))}

                              {extraUnassigned.map((u) => (
                                <label
                                  key={`extra-f-${u.student_id}`}
                                  className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                                    selectedSet.has(u.student_id)
                                      ? 'bg-teal-50/70 border-teal-300'
                                      : 'bg-white border-dashed border-slate-300'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedSet.has(u.student_id)}
                                    onChange={() => toggleDraftStudent(cand.key, u.student_id)}
                                    className="mt-0.5 rounded text-teal-600"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-semibold text-slate-900 truncate">
                                      {u.first_name} {u.last_name}
                                    </div>
                                    <div className="text-[10px] text-amber-700 font-mono">
                                      {u.admission_no} · Unassigned
                                    </div>
                                  </div>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex justify-end pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => handleRestoreCandidate(cand)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              Recreate Class &amp; Assign ({selectedSet.size} Pupil
                              {selectedSet.size === 1 ? '' : 's'})
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* TAB 2: UNASSIGNED PUPILS POOL */
            <form onSubmit={handleManualRecreateFromPupils} className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-teal-600" />
                      <span>Recreate Class from Unassigned Pupils</span>
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pick the pupils whose class was deleted. Any database clues (exams, fees, marks) appear next to their name automatically.
                    </p>
                  </div>
                  {filteredUnassigned.length > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          const allIds = filteredUnassigned.map((u) => u.student_id);
                          setSelectedUnassignedIds(allIds);
                          const hint = filteredUnassigned.find((u) => u.suggested_class_name);
                          if (!manualClassName.trim() && hint?.suggested_class_name) {
                            setManualClassName(hint.suggested_class_name);
                            if (hint.suggested_section) setManualSection(hint.suggested_section);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold cursor-pointer"
                      >
                        Select All Visible ({filteredUnassigned.length})
                      </button>
                      {selectedUnassignedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedUnassignedIds([])}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {filteredUnassigned.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                    {unassignedStudents.length === 0
                      ? 'All pupils are currently assigned to an active class.'
                      : 'No unassigned pupils match your search filter.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                    {filteredUnassigned.map((stu) => {
                      const checked = selectedUnassignedIds.includes(stu.student_id);
                      return (
                        <label
                          key={stu.student_id}
                          className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'bg-teal-50 border-teal-400'
                              : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleManualPupil(stu.student_id)}
                            className="mt-0.5 rounded text-teal-600"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900">
                              {stu.first_name} {stu.last_name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {stu.admission_no}
                            </div>
                            {stu.clues.length > 0 ? (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {stu.clues.slice(0, 3).map((cl) => (
                                  <span
                                    key={cl}
                                    className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-medium"
                                  >
                                    {cl}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <div className="mt-1 text-[10px] text-slate-400">
                                No previous class tag recorded
                              </div>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Recovered / New Class Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={manualClassName}
                      onChange={(e) => setManualClassName(e.target.value)}
                      placeholder="e.g. Grade 5, Baby Class"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Section / Stream *
                    </label>
                    <input
                      type="text"
                      required
                      value={manualSection}
                      onChange={(e) => setManualSection(e.target.value)}
                      placeholder="e.g. A, Red"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      School Division *
                    </label>
                    <select
                      value={manualDivision}
                      onChange={(e) => setManualDivision(e.target.value as SectionDivision)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      <option value="ECE">ECE (Early Childhood)</option>
                      <option value="PRIMARY">PRIMARY (Grades 1–7)</option>
                      <option value="SECONDARY">SECONDARY (Grades 8–12)</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={selectedUnassignedIds.length === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      Recreate Class &amp; Assign ({selectedUnassignedIds.length} Pupil
                      {selectedUnassignedIds.length === 1 ? '' : 's'})
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
