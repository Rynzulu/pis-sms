import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Layers,
  Search,
  Check,
  X,
  Send,
  Compass,
  Route,
  AlertTriangle,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import {
  AcademicPathway,
  SubjectCombinationBatch,
  SchoolClass,
  SubjectDefinition,
  SectionDivision,
} from '../../types';
import { useAuth } from '../../context/AuthContext';

interface SubjectCombinationsModuleProps {
  userRole?: 'teacher' | 'admin';
}

export const SubjectCombinationsModule: React.FC<SubjectCombinationsModuleProps> = ({
  userRole = 'teacher',
}) => {
  const { teacherProfile, currentUser } = useAuth();

  const getScopedClasses = () =>
    userRole === 'teacher'
      ? teacherProfile
        ? dbStore.getTeacherClasses(teacherProfile.teacher_id)
        : []
      : dbStore.getClasses();

  const [pathways, setPathways] = useState<AcademicPathway[]>(() => dbStore.getAcademicPathways());
  const [combinations, setCombinations] = useState<SubjectCombinationBatch[]>(
    () => dbStore.getSubjectCombinations()
  );
  const [classes, setClasses] = useState<SchoolClass[]>(getScopedClasses);
  const [allSubjects, setAllSubjects] = useState<SubjectDefinition[]>(() => dbStore.getSubjects());

  const [searchQuery, setSearchQuery] = useState('');
  const [filterDivision, setFilterDivision] = useState<'ALL' | SectionDivision>('ALL');
  const [filterPathwayId, setFilterPathwayId] = useState<string>('all');
  const [filterStream, setFilterStream] = useState<string>('all');
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Inline delete confirmations (no window.confirm in iframe)
  const [pendingDeletePathwayId, setPendingDeletePathwayId] = useState<string | null>(null);
  const [pendingDeleteCombId, setPendingDeleteCombId] = useState<string | null>(null);

  // Modal State: Create / Edit Academic Pathway
  const [isPathwayModalOpen, setIsPathwayModalOpen] = useState(false);
  const [editingPathway, setEditingPathway] = useState<AcademicPathway | null>(null);
  const [pwName, setPwName] = useState('');
  const [pwCode, setPwCode] = useState('');
  const [pwDivision, setPwDivision] = useState<'SECONDARY' | 'PRIMARY' | 'COLLEGE' | 'ALL'>('SECONDARY');
  const [pwDesc, setPwDesc] = useState('');
  const [pwCareerTracks, setPwCareerTracks] = useState('');
  const [pwSelectedComboIds, setPwSelectedComboIds] = useState<string[]>([]);

  // Modal State: Create / Edit Combination
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCombination, setEditingCombination] = useState<SubjectCombinationBatch | null>(null);

  // Combination Form Fields
  const [combName, setCombName] = useState('');
  const [combCode, setCombCode] = useState('');
  const [combDivision, setCombDivision] = useState<SectionDivision>('SECONDARY');
  const [combPathwayId, setCombPathwayId] = useState<string>('');
  const [combStream, setCombStream] = useState<
    'Sciences' | 'Arts & Humanities' | 'Commercial & Business' | 'Technical & Applied' | 'General'
  >('Sciences');
  const [combYear, setCombYear] = useState(() => dbStore.getSystemInfo().academic_year || '2026');
  const [combDesc, setCombDesc] = useState('');
  const [selectedCompulsory, setSelectedCompulsory] = useState<string[]>([]);
  const [selectedElectives, setSelectedElectives] = useState<string[]>([]);
  const [customSubjectInput, setCustomSubjectInput] = useState('');
  const [targetClassIds, setTargetClassIds] = useState<number[]>([]);

  // Apply to Class Modal State
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [combToApply, setCombToApply] = useState<SubjectCombinationBatch | null>(null);
  const [selectedClassToApply, setSelectedClassToApply] = useState<number>(classes[0]?.class_id || 0);

  const refreshData = () => {
    setPathways(dbStore.getAcademicPathways());
    setCombinations(dbStore.getSubjectCombinations());
    const nextClasses = getScopedClasses();
    setClasses(nextClasses);
    setSelectedClassToApply((prev) =>
      nextClasses.length > 0 && !nextClasses.some((c) => c.class_id === prev)
        ? nextClasses[0].class_id
        : nextClasses.length === 0
        ? 0
        : prev
    );
    setAllSubjects(dbStore.getSubjects());
  };

  useEffect(() => {
    const unsub = dbStore.subscribe(refreshData);
    return () => unsub();
  }, [userRole, teacherProfile?.teacher_id]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const resolveCombinationDivision = (comb: SubjectCombinationBatch): SectionDivision => {
    if (comb.education_division) return comb.education_division;
    const parentPathway = pathways.find(
      (p) => p.pathway_id === comb.pathway_id || p.combination_ids?.includes(comb.combination_id)
    );
    if (parentPathway && parentPathway.division !== 'ALL') {
      return parentPathway.division;
    }
    const text = `${comb.name} ${comb.code} ${comb.description || ''}`.toLowerCase();
    if (text.includes('primary') || text.includes('psle') || text.includes('grade 1') || text.includes('grade 7')) {
      return 'PRIMARY';
    }
    if (text.includes('ece') || text.includes('nursery') || text.includes('reception')) {
      return 'ECE';
    }
    return 'SECONDARY';
  };

  const getParentPathwayForCombination = (comb: SubjectCombinationBatch): AcademicPathway | undefined => {
    return pathways.find(
      (p) => p.pathway_id === comb.pathway_id || p.combination_ids?.includes(comb.combination_id)
    );
  };

  // --- ACADEMIC PATHWAY HANDLERS ---
  const handleOpenCreatePathway = () => {
    setEditingPathway(null);
    setPwName('');
    setPwCode(`PATH-${Math.floor(100 + Math.random() * 900)}`);
    setPwDivision(filterDivision === 'PRIMARY' ? 'PRIMARY' : 'SECONDARY');
    setPwDesc('');
    setPwCareerTracks('');
    setPwSelectedComboIds([]);
    setIsPathwayModalOpen(true);
  };

  const handleOpenEditPathway = (pw: AcademicPathway) => {
    setEditingPathway(pw);
    setPwName(pw.name);
    setPwCode(pw.code);
    setPwDivision(pw.division);
    setPwDesc(pw.description || '');
    setPwCareerTracks((pw.career_tracks || []).join(', '));
    setPwSelectedComboIds(dbStore.getCombinationsForPathway(pw.pathway_id).map((c) => c.combination_id));
    setIsPathwayModalOpen(true);
  };

  const handleTogglePathwayCombo = (combinationId: string) => {
    setPwSelectedComboIds((prev) =>
      prev.includes(combinationId) ? prev.filter((id) => id !== combinationId) : [...prev, combinationId]
    );
  };

  const handleSavePathway = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwName.trim()) {
      showToast('Academic Pathway title is required.', 'error');
      return;
    }
    const careerTracksList = pwCareerTracks
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingPathway) {
      dbStore.updateAcademicPathway(editingPathway.pathway_id, {
        name: pwName.trim(),
        code: pwCode.trim() || editingPathway.code,
        division: pwDivision,
        description: pwDesc.trim(),
        career_tracks: careerTracksList,
        combination_ids: pwSelectedComboIds,
      });
      showToast(`Academic Pathway "${pwName.trim()}" updated with ${pwSelectedComboIds.length} subject combination(s).`);
    } else {
      dbStore.createAcademicPathway({
        name: pwName.trim(),
        code: pwCode.trim() || `PATH-${Date.now().toString().slice(-3)}`,
        division: pwDivision,
        description: pwDesc.trim(),
        career_tracks: careerTracksList,
        combination_ids: pwSelectedComboIds,
      });
      showToast(`Academic Pathway "${pwName.trim()}" created.`);
    }
    setIsPathwayModalOpen(false);
    refreshData();
  };

  const handleConfirmDeletePathway = (pw: AcademicPathway) => {
    dbStore.deleteAcademicPathway(pw.pathway_id);
    if (filterPathwayId === pw.pathway_id) {
      setFilterPathwayId('all');
    }
    setPendingDeletePathwayId(null);
    showToast(`Academic Pathway "${pw.name}" removed. Constituent combinations remain intact.`);
    refreshData();
  };

  // --- SUBJECT COMBINATION HANDLERS ---
  const handleOpenCreate = (presetPathwayId?: string) => {
    const chosenDivision: SectionDivision =
      filterDivision !== 'ALL' ? filterDivision : 'SECONDARY';
    const matchingPathway =
      (presetPathwayId && pathways.find((p) => p.pathway_id === presetPathwayId)) ||
      pathways.find((p) => p.division === chosenDivision || p.division === 'ALL');

    const effectiveDivision: SectionDivision =
      matchingPathway && matchingPathway.division !== 'ALL'
        ? matchingPathway.division
        : chosenDivision;

    setEditingCombination(null);
    setCombName('');
    setCombCode(`COMB-${Math.floor(10 + Math.random() * 90)}`);
    setCombDivision(effectiveDivision);
    setCombPathwayId(matchingPathway?.pathway_id || '');
    setCombStream(effectiveDivision === 'PRIMARY' ? 'General' : 'Sciences');
    setCombYear(dbStore.getSystemInfo().academic_year || '2026');
    setCombDesc('');
    if (effectiveDivision === 'PRIMARY') {
      setSelectedCompulsory([
        'ENGLISH LANGUAGE (PRIMARY)',
        'MATHEMATICS (PRIMARY)',
        'INTEGRATED SCIENCE (PRIMARY)',
        'SOCIAL STUDIES (PRIMARY)',
      ]);
      setSelectedElectives(['CREATIVE AND TECHNOLOGY STUDIES (CTS)']);
    } else if (effectiveDivision === 'ECE') {
      setSelectedCompulsory(['PRE-LITERACY & LANGUAGE ACTIVITIES', 'PRE-NUMERACY & MATH CONCEPTS']);
      setSelectedElectives(['CREATIVE & OUTDOOR PHYSICAL PLAY']);
    } else {
      setSelectedCompulsory(['MATHEMATICS', 'ENGLISH LANGUAGE', 'CIVIC EDUCATION']);
      setSelectedElectives(['COMPUTER STUDIES']);
    }
    setTargetClassIds([]);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (comb: SubjectCombinationBatch) => {
    const resolvedDiv = resolveCombinationDivision(comb);
    const parentPw = getParentPathwayForCombination(comb);
    setEditingCombination(comb);
    setCombName(comb.name);
    setCombCode(comb.code);
    setCombDivision(resolvedDiv);
    setCombPathwayId(comb.pathway_id || parentPw?.pathway_id || '');
    setCombStream(comb.stream);
    setCombYear(comb.academic_year || dbStore.getSystemInfo().academic_year || '2026');
    setCombDesc(comb.description || '');
    setSelectedCompulsory(comb.compulsory_subjects || []);
    setSelectedElectives(comb.elective_options || []);
    setTargetClassIds(comb.target_class_ids || []);
    setIsModalOpen(true);
  };

  const handleDivisionChangeInModal = (nextDiv: SectionDivision) => {
    setCombDivision(nextDiv);
    // Keep pathway consistent if current pathway belongs strictly to another division
    const curPw = pathways.find((p) => p.pathway_id === combPathwayId);
    if (curPw && curPw.division !== 'ALL' && curPw.division !== nextDiv) {
      const compatible = pathways.find((p) => p.division === nextDiv || p.division === 'ALL');
      setCombPathwayId(compatible?.pathway_id || '');
    }
    // Filter out subjects that strictly belong to another division when creating new combination
    if (!editingCombination) {
      const allowedNames = new Set(
        dbStore.getSubjectsForDivision(nextDiv).map((s) => s.name.toUpperCase())
      );
      setSelectedCompulsory((prev) => prev.filter((name) => allowedNames.has(name.toUpperCase())));
      setSelectedElectives((prev) => prev.filter((name) => allowedNames.has(name.toUpperCase())));
    }
    // Remove target classes from incompatible divisions
    setTargetClassIds((prev) =>
      prev.filter((cid) => {
        const cls = classes.find((c) => c.class_id === cid);
        return cls ? dbStore.getClassDivision(cls) === nextDiv : true;
      })
    );
  };

  const handleToggleCompulsory = (subjectName: string) => {
    const upper = subjectName.toUpperCase();
    if (selectedCompulsory.includes(upper)) {
      setSelectedCompulsory(selectedCompulsory.filter((s) => s !== upper));
    } else {
      setSelectedCompulsory([...selectedCompulsory, upper]);
      setSelectedElectives(selectedElectives.filter((s) => s !== upper));
    }
  };

  const handleToggleElective = (subjectName: string) => {
    const upper = subjectName.toUpperCase();
    if (selectedElectives.includes(upper)) {
      setSelectedElectives(selectedElectives.filter((s) => s !== upper));
    } else {
      setSelectedElectives([...selectedElectives, upper]);
      setSelectedCompulsory(selectedCompulsory.filter((s) => s !== upper));
    }
  };

  const handleAddCustomSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customSubjectInput.trim()) return;
    const name = customSubjectInput.trim().toUpperCase();
    if (!selectedCompulsory.includes(name) && !selectedElectives.includes(name)) {
      setSelectedCompulsory([...selectedCompulsory, name]);
      if (!allSubjects.some((s) => s.name.toUpperCase() === name)) {
        dbStore.addSubject({
          name,
          code: name.substring(0, 3) + '101',
          is_elective: false,
          department:
            combDivision === 'PRIMARY'
              ? 'Primary Curriculum'
              : combDivision === 'ECE'
              ? 'Early Childhood (ECE)'
              : 'Secondary Curriculum',
          education_level:
            combDivision === 'PRIMARY'
              ? 'PRIMARY'
              : combDivision === 'ECE'
              ? 'ECE'
              : 'SENIOR_SECONDARY',
        });
      }
    }
    setCustomSubjectInput('');
  };

  const handleToggleTargetClass = (classId: number) => {
    if (targetClassIds.includes(classId)) {
      setTargetClassIds(targetClassIds.filter((id) => id !== classId));
    } else {
      setTargetClassIds([...targetClassIds, classId]);
    }
  };

  const handleSaveCombination = (e: React.FormEvent) => {
    e.preventDefault();
    if (!combName.trim()) {
      showToast('Combination name is required.', 'error');
      return;
    }
    if (selectedCompulsory.length === 0) {
      showToast('Please select at least one compulsory subject for the batch.', 'error');
      return;
    }

    const author = teacherProfile
      ? `${teacherProfile.first_name} ${teacherProfile.last_name}`
      : currentUser?.username || 'Teacher Faculty';

    if (editingCombination) {
      dbStore.updateSubjectCombination(editingCombination.combination_id, {
        name: combName.trim(),
        code: combCode.trim(),
        education_division: combDivision,
        pathway_id: combPathwayId || undefined,
        stream: combStream,
        academic_year: combYear,
        description: combDesc.trim(),
        compulsory_subjects: selectedCompulsory,
        elective_options: selectedElectives,
        target_class_ids: targetClassIds,
      });
      showToast(`Subject combination "${combName}" updated successfully.`);
    } else {
      dbStore.createSubjectCombination({
        name: combName.trim(),
        code: combCode.trim() || `COMB-${Date.now().toString().slice(-3)}`,
        education_division: combDivision,
        pathway_id: combPathwayId || undefined,
        stream: combStream,
        academic_year: combYear,
        description: combDesc.trim(),
        compulsory_subjects: selectedCompulsory,
        elective_options: selectedElectives,
        target_class_ids: targetClassIds,
        created_by: author,
      });
      showToast(`Subject combination "${combName}" created and ready for class assignment.`);
    }

    setIsModalOpen(false);
    refreshData();
  };

  const handleConfirmDeleteCombination = (comb: SubjectCombinationBatch) => {
    dbStore.deleteSubjectCombination(comb.combination_id);
    setPendingDeleteCombId(null);
    showToast(`Subject combination "${comb.name}" deleted.`);
    refreshData();
  };

  const handleOpenApplyModal = (comb: SubjectCombinationBatch) => {
    const combDiv = resolveCombinationDivision(comb);
    const compatibleClasses = classes.filter((c) => dbStore.getClassDivision(c) === combDiv);
    const candidateClasses = compatibleClasses.length > 0 ? compatibleClasses : classes;
    setCombToApply(comb);
    setSelectedClassToApply(candidateClasses[0]?.class_id || 0);
    setApplyModalOpen(true);
  };

  const handleExecuteApplyToClass = () => {
    if (!combToApply || !selectedClassToApply) return;
    const res = dbStore.applyCombinationToClass(combToApply.combination_id, selectedClassToApply);
    if (res.success) {
      showToast(res.message);
    } else {
      showToast(res.message, 'error');
    }
    setApplyModalOpen(false);
    refreshData();
  };

  // Filtered Academic Pathways
  const filteredPathways = useMemo(() => {
    return pathways.filter((pw) => {
      if (filterDivision === 'ALL') return true;
      return pw.division === 'ALL' || pw.division === filterDivision;
    });
  }, [pathways, filterDivision]);

  // Filtered Subject Combinations
  const filteredCombinations = useMemo(() => {
    return combinations.filter((c) => {
      const q = searchQuery.toLowerCase();
      const div = resolveCombinationDivision(c);
      const parentPw = getParentPathwayForCombination(c);
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q)) ||
        (parentPw && parentPw.name.toLowerCase().includes(q)) ||
        c.compulsory_subjects.some((s) => s.toLowerCase().includes(q)) ||
        (c.created_by && c.created_by.toLowerCase().includes(q));

      const matchesDivision = filterDivision === 'ALL' || div === filterDivision;
      const matchesPathway =
        filterPathwayId === 'all' ||
        c.pathway_id === filterPathwayId ||
        parentPw?.pathway_id === filterPathwayId;
      const matchesStream = filterStream === 'all' || c.stream === filterStream;

      return matchesSearch && matchesDivision && matchesPathway && matchesStream;
    });
  }, [combinations, pathways, searchQuery, filterDivision, filterPathwayId, filterStream]);

  // Division-separated Subject Options for Combination Modal (Primary & Secondary stay strictly separate)
  const divisionScopedSubjects = useMemo(() => {
    const pool = dbStore.getSubjectsForDivision(combDivision);
    return Array.from(
      new Set([
        ...pool.map((s) => s.name.toUpperCase()),
        ...selectedCompulsory,
        ...selectedElectives,
      ])
    ).sort();
  }, [allSubjects, combDivision, selectedCompulsory, selectedElectives]);

  // Division-separated Classes for Combination Modal & Apply Modal
  const modalCompatibleClasses = useMemo(() => {
    const matched = classes.filter((c) => dbStore.getClassDivision(c) === combDivision);
    return matched.length > 0 ? matched : classes;
  }, [classes, combDivision]);

  const applyCompatibleClasses = useMemo(() => {
    if (!combToApply) return classes;
    const div = resolveCombinationDivision(combToApply);
    const matched = classes.filter((c) => dbStore.getClassDivision(c) === div);
    return matched.length > 0 ? matched : classes;
  }, [combToApply, classes, pathways]);

  // Eligible combinations inside Pathway Create/Edit modal (separated by pwDivision)
  const pathwayModalCombinations = useMemo(() => {
    return combinations.filter((c) => {
      if (pwDivision === 'ALL') return true;
      return resolveCombinationDivision(c) === pwDivision;
    });
  }, [combinations, pwDivision, pathways]);

  const divisionBadgeClass = (div: SectionDivision | 'ALL') => {
    if (div === 'PRIMARY') return 'bg-sky-50 text-sky-800 border-sky-200';
    if (div === 'ECE') return 'bg-pink-50 text-pink-800 border-pink-200';
    if (div === 'SECONDARY') return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs transition-all shadow-sm ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-600 ml-4 cursor-pointer"
          >
            &times;
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-200 text-indigo-700">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                Academic Pathways &amp; Subject Combinations
              </h2>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 rounded">
                DIVISION-SEPARATED CURRICULUM
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Academic Pathways constitute specific Subject Combinations, cleanly separating Secondary, Primary, and ECE curriculum pools.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={handleOpenCreatePathway}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            <Route className="w-4 h-4" />
            <span>New Academic Pathway</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenCreate(filterPathwayId !== 'all' ? filterPathwayId : undefined)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Subject Combination</span>
          </button>
        </div>
      </div>

      {/* Division Switcher & Filter Bar */}
      <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-3 text-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Division Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 font-semibold mr-1">Division:</span>
            {(
              [
                { key: 'ALL', label: 'All Divisions' },
                { key: 'SECONDARY', label: 'Secondary School' },
                { key: 'PRIMARY', label: 'Primary School' },
                { key: 'ECE', label: 'Early Childhood (ECE)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setFilterDivision(tab.key);
                  setFilterPathwayId('all');
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  filterDivision === tab.key
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500 font-medium">Stream:</span>
            <select
              value={filterStream}
              onChange={(e) => setFilterStream(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Academic Streams</option>
              <option value="Sciences">Sciences (STEM)</option>
              <option value="Arts & Humanities">Arts &amp; Humanities</option>
              <option value="Commercial & Business">Commercial &amp; Business</option>
              <option value="Technical & Applied">Technical &amp; Applied</option>
              <option value="General">General Curriculum</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pathway, combination name, code, subject, or creator..."
              className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Pathway Filter:</span>
            <select
              value={filterPathwayId}
              onChange={(e) => setFilterPathwayId(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 max-w-xs"
            >
              <option value="all">All Academic Pathways ({filteredPathways.length})</option>
              {filteredPathways.map((pw) => (
                <option key={pw.pathway_id} value={pw.pathway_id}>
                  {pw.name} ({pw.division})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* SECTION 1: ACADEMIC PATHWAYS (CONSTITUTED BY SUBJECT COMBINATIONS) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Route className="w-4 h-4 text-indigo-600" />
              <span>Academic Pathways &amp; Constituent Subject Combinations</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Select a pathway to filter its subject combinations below, or assign combinations directly to each pathway.
            </p>
          </div>
          {filterPathwayId !== 'all' && (
            <button
              type="button"
              onClick={() => setFilterPathwayId('all')}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 bg-indigo-50 px-3 py-1 rounded-lg cursor-pointer self-start"
            >
              Show All Pathways
            </button>
          )}
        </div>

        {filteredPathways.length === 0 ? (
          <div className="p-6 text-center bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500">
            No academic pathways configured for this division yet. Click &ldquo;New Academic Pathway&rdquo; to create one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPathways.map((pw) => {
              const memberCombos = dbStore.getCombinationsForPathway(pw.pathway_id);
              const isActiveFilter = filterPathwayId === pw.pathway_id;
              const isConfirmingDelete = pendingDeletePathwayId === pw.pathway_id;

              return (
                <div
                  key={pw.pathway_id}
                  onClick={() =>
                    setFilterPathwayId((prev) => (prev === pw.pathway_id ? 'all' : pw.pathway_id))
                  }
                  className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                    isActiveFilter
                      ? 'border-indigo-500 bg-indigo-50/40 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 bg-slate-50/40 hover:bg-white hover:border-indigo-300'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${divisionBadgeClass(
                            pw.division
                          )}`}
                        >
                          {pw.division}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-100 text-slate-700 rounded">
                          {pw.code}
                        </span>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenEditPathway(pw)}
                          className="p-1 text-slate-400 hover:text-indigo-600 rounded hover:bg-slate-100 cursor-pointer"
                          title="Edit Pathway & Constituent Combinations"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {!isConfirmingDelete ? (
                          <button
                            type="button"
                            onClick={() => setPendingDeletePathwayId(pw.pathway_id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                            title="Delete Pathway"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                            <button
                              type="button"
                              onClick={() => handleConfirmDeletePathway(pw)}
                              className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeletePathwayId(null)}
                              className="text-[10px] text-slate-500 hover:text-slate-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 mt-2">{pw.name}</h4>
                    {pw.description && (
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{pw.description}</p>
                    )}

                    {pw.career_tracks && pw.career_tracks.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {pw.career_tracks.map((track, idx) => (
                          <span
                            key={idx}
                            className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] text-slate-600"
                          >
                            {track}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Constituent Subject Combinations inside this Pathway */}
                  <div
                    className="pt-2.5 border-t border-slate-200/80 space-y-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-500">
                      <span>Constituted Subject Combinations ({memberCombos.length})</span>
                      <button
                        type="button"
                        onClick={() => handleOpenCreate(pw.pathway_id)}
                        className="text-indigo-600 hover:text-indigo-800 font-bold cursor-pointer"
                      >
                        + Add Batch
                      </button>
                    </div>
                    {memberCombos.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {memberCombos.map((mc) => (
                          <button
                            key={mc.combination_id}
                            type="button"
                            onClick={() => handleOpenEdit(mc)}
                            className="px-2 py-0.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 rounded text-[11px] font-semibold cursor-pointer transition text-left"
                            title="Click to edit combination"
                          >
                            {mc.code}: {mc.name}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic block">
                        No subject combinations linked yet.
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: COMBINATIONS GRID */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span>
              Subject Combination Batches ({filteredCombinations.length})
            </span>
          </h3>
          {filterDivision !== 'ALL' && (
            <span className="text-xs font-semibold text-slate-500">
              Showing {filterDivision} curriculum subjects only
            </span>
          )}
        </div>

        {filteredCombinations.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-xs text-slate-500 space-y-2">
            <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="font-semibold text-slate-700">No subject combinations match your filters</div>
            <p>Adjust the division/pathway filters or create a new Subject Combination Batch.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredCombinations.map((comb) => {
              const streamColor =
                comb.stream === 'Sciences'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : comb.stream === 'Commercial & Business'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : comb.stream === 'Technical & Applied'
                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                  : 'bg-purple-50 text-purple-800 border-purple-200';

              const combDiv = resolveCombinationDivision(comb);
              const parentPathway = getParentPathwayForCombination(comb);
              const targetClassesList = classes.filter((c) =>
                comb.target_class_ids?.includes(c.class_id)
              );
              const isConfirmingDelete = pendingDeleteCombId === comb.combination_id;

              return (
                <div
                  key={comb.combination_id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 hover:border-indigo-300 transition-all shadow-2xs hover:shadow-xs flex flex-col justify-between"
                >
                  <div>
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${divisionBadgeClass(
                              combDiv
                            )}`}
                          >
                            {combDiv}
                          </span>
                          <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${streamColor}`}>
                            {comb.stream}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-100 text-slate-700 rounded">
                            {comb.code}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mt-1.5">{comb.name}</h3>
                        {parentPathway && (
                          <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 bg-indigo-50/80 border border-indigo-100 rounded text-[10px] font-semibold text-indigo-800">
                            <Route className="w-3 h-3 text-indigo-600" />
                            <span>Pathway: {parentPathway.name}</span>
                          </div>
                        )}
                      </div>

                      <span className="text-[11px] font-mono text-slate-400 shrink-0">
                        {comb.academic_year || '2026'}
                      </span>
                    </div>

                    {comb.description && (
                      <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                        {comb.description}
                      </p>
                    )}

                    {/* Subjects breakdown */}
                    <div className="mt-4 space-y-3 pt-3 border-t border-slate-100 text-xs">
                      {/* Compulsory */}
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 uppercase mb-1.5">
                          <span className="flex items-center gap-1.5 text-indigo-700">
                            <Check className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Compulsory Core Subjects ({comb.compulsory_subjects.length})</span>
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {comb.compulsory_subjects.map((sub, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-1 bg-indigo-50 border border-indigo-200/80 text-indigo-900 rounded-lg text-[11px] font-medium"
                            >
                              {sub}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Electives */}
                      {comb.elective_options && comb.elective_options.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 uppercase mb-1.5">
                            <span className="flex items-center gap-1.5 text-slate-500">
                              <Layers className="w-3.5 h-3.5 text-slate-400" />
                              <span>Elective Options ({comb.elective_options.length})</span>
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {comb.elective_options.map((sub, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-1 bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-[11px]"
                              >
                                {sub}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Target Classes */}
                      <div className="pt-2">
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                          Assigned To Classes ({targetClassesList.length})
                        </span>
                        {targetClassesList.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {targetClassesList.map((tc) => (
                              <span
                                key={tc.class_id}
                                className="px-2 py-0.5 bg-slate-100 rounded text-[11px] font-semibold text-slate-800"
                              >
                                {tc.class_name} ({tc.section})
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            Not currently assigned to any class yet.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Toolbar */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenApplyModal(comb)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Apply To Class</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-slate-400 mr-2">
                        By: {comb.created_by || 'Faculty'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(comb)}
                        className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                        title="Edit Combination"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {!isConfirmingDelete ? (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteCombId(comb.combination_id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Delete Combination"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                          <AlertTriangle className="w-3 h-3 text-rose-600" />
                          <button
                            type="button"
                            onClick={() => handleConfirmDeleteCombination(comb)}
                            className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteCombId(null)}
                            className="text-[10px] text-slate-500 hover:text-slate-700 ml-1 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL 0: CREATE / EDIT ACADEMIC PATHWAY */}
      {isPathwayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-xl my-8 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
              <div className="flex items-center gap-2">
                <Route className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  {editingPathway ? 'Edit Academic Pathway' : 'Create Academic Pathway'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPathwayModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePathway} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pathway Title *</label>
                  <input
                    type="text"
                    required
                    value={pwName}
                    onChange={(e) => setPwName(e.target.value)}
                    placeholder="e.g. Natural Sciences & STEM Pathway"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Code</label>
                  <input
                    type="text"
                    required
                    value={pwCode}
                    onChange={(e) => setPwCode(e.target.value)}
                    placeholder="e.g. PATH-STEM"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Education Division *</label>
                  <select
                    value={pwDivision}
                    onChange={(e) => setPwDivision(e.target.value as 'SECONDARY' | 'PRIMARY' | 'ALL')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  >
                    <option value="SECONDARY">Secondary School (Forms / Grades 8–12)</option>
                    <option value="PRIMARY">Primary School (Grades 1–7)</option>
                    <option value="ALL">All Divisions</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Career / Progression Tracks</label>
                  <input
                    type="text"
                    value={pwCareerTracks}
                    onChange={(e) => setPwCareerTracks(e.target.value)}
                    placeholder="Comma-separated (e.g. Medicine, Engineering)"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={pwDesc}
                  onChange={(e) => setPwDesc(e.target.value)}
                  placeholder="Describe the academic goals and subject combinations constituted under this pathway."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Subject Combinations Constituted in this Pathway ({pwSelectedComboIds.length} selected)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {pathwayModalCombinations.map((c) => {
                    const checked = pwSelectedComboIds.includes(c.combination_id);
                    return (
                      <label
                        key={c.combination_id}
                        className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-950 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleTogglePathwayCombo(c.combination_id)}
                          className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{c.name}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {c.code} · {c.compulsory_subjects.length} Core
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPathwayModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-md cursor-pointer"
                >
                  {editingPathway ? 'Save Pathway' : 'Create Pathway'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 1: CREATE / EDIT SUBJECT COMBINATION */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-2xl my-8 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  {editingCombination ? 'Edit Subject Combination' : 'Create Subject Combination Batch'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCombination} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Combination Title *</label>
                  <input
                    type="text"
                    required
                    value={combName}
                    onChange={(e) => setCombName(e.target.value)}
                    placeholder="e.g. Pure Sciences Track, Upper Primary PSLE"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Code / Identifier</label>
                  <input
                    type="text"
                    required
                    value={combCode}
                    onChange={(e) => setCombCode(e.target.value)}
                    placeholder="e.g. SCI-01, PRI-PSLE"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Education Division *</label>
                  <select
                    value={combDivision}
                    onChange={(e) => handleDivisionChangeInModal(e.target.value as SectionDivision)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  >
                    <option value="SECONDARY">Secondary School (Forms / Grades 8–12)</option>
                    <option value="PRIMARY">Primary School (Grades 1–7)</option>
                    <option value="ECE">Early Childhood (ECE)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Parent Academic Pathway</label>
                  <select
                    value={combPathwayId}
                    onChange={(e) => setCombPathwayId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  >
                    <option value="">-- Unassigned / Standalone --</option>
                    {pathways
                      .filter((p) => p.division === 'ALL' || p.division === combDivision)
                      .map((p) => (
                        <option key={p.pathway_id} value={p.pathway_id}>
                          {p.name} ({p.code})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Academic Stream</label>
                  <select
                    value={combStream}
                    onChange={(e) => setCombStream(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  >
                    <option value="Sciences">Sciences (Natural Sciences &amp; STEM)</option>
                    <option value="Arts & Humanities">Arts &amp; Social Humanities</option>
                    <option value="Commercial & Business">Commercial &amp; Business Studies</option>
                    <option value="Technical & Applied">Technical &amp; Applied Sciences</option>
                    <option value="General">General Curriculum</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Academic Year</label>
                  <input
                    type="text"
                    value={combYear}
                    onChange={(e) => setCombYear(e.target.value)}
                    placeholder="2026"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Syllabus Overview / Notes</label>
                <textarea
                  rows={2}
                  value={combDesc}
                  onChange={(e) => setCombDesc(e.target.value)}
                  placeholder="e.g. Rigorous combination preparing learners for national examinations."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              {/* Subject Selection Area (Division-Separated) */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">
                      Select {combDivision} Curriculum Subjects
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Showing {combDivision} subjects only so Primary and Secondary curricula remain separate.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-bold uppercase text-indigo-700 shrink-0">
                    {combDivision} Only
                  </span>
                </div>

                {/* Quick Add Custom Subject */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customSubjectInput}
                    onChange={(e) => setCustomSubjectInput(e.target.value)}
                    placeholder={`Add custom ${combDivision.toLowerCase()} subject...`}
                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSubject}
                    className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold rounded-xl cursor-pointer"
                  >
                    Add Subject
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 max-h-48 overflow-y-auto pr-1">
                  {divisionScopedSubjects.map((subName) => {
                    const isCompulsory = selectedCompulsory.includes(subName);
                    const isElective = selectedElectives.includes(subName);

                    return (
                      <div
                        key={subName}
                        className={`p-2 rounded-xl border flex flex-col justify-between transition-colors ${
                          isCompulsory
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-950 font-semibold'
                            : isElective
                            ? 'bg-blue-50 border-blue-300 text-blue-950 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <span className="text-xs font-semibold text-slate-900 leading-snug break-words">{subName}</span>
                        <div className="flex items-center gap-1 mt-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleCompulsory(subName)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                              isCompulsory
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                            }`}
                          >
                            Core
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleElective(subName)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                              isElective
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                            }`}
                          >
                            Elective
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-200">
                  <span>Selected Core: <strong className="text-indigo-700">{selectedCompulsory.length}</strong></span>
                  <span>Selected Electives: <strong className="text-blue-700">{selectedElectives.length}</strong></span>
                </div>
              </div>

              {/* Assign to Target Classes (Filtered to Matching Division) */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Pre-allocate to {combDivision} Classes (Optional)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {modalCompatibleClasses.map((c) => {
                    const isChecked = targetClassIds.includes(c.class_id);
                    return (
                      <label
                        key={c.class_id}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-900 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleTargetClass(c.class_id)}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="truncate">
                          {c.class_name} ({c.section})
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-md cursor-pointer"
                >
                  {editingCombination ? 'Save Changes' : 'Create Subject Combination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: APPLY COMBINATION TO CLASS */}
      {applyModalOpen && combToApply && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Send className="w-4 h-4 text-indigo-600" />
                <span>Apply Combination to Class Curriculum</span>
              </h3>
              <button
                type="button"
                onClick={() => setApplyModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-900 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm">{combToApply.name}</span>
                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-white border border-indigo-200 rounded">
                  {resolveCombinationDivision(combToApply)}
                </span>
              </div>
              <div className="text-[11px] text-indigo-700">
                Will register {combToApply.compulsory_subjects.length} core and {combToApply.elective_options?.length || 0} elective subjects directly to the selected class.
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Select Destination {resolveCombinationDivision(combToApply)} Class *
              </label>
              <select
                value={selectedClassToApply}
                onChange={(e) => setSelectedClassToApply(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              >
                {applyCompatibleClasses.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} · {c.section} ({c.room_number || 'Room 101'})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setApplyModalOpen(false)}
                className="px-3 py-1.5 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteApplyToClass}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-md cursor-pointer"
              >
                Confirm Allocation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
