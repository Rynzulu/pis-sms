import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Edit3,
  Trash2,
  Globe,
  FileText,
  Calculator,
  RefreshCw,
  Layers,
  Power,
  X,
  ArrowRight,
  Sparkles,
  Check,
} from 'lucide-react';
import {
  EczDivisionBand,
  EczStandardPreset,
  GradingPolicyRule,
  MarksCalculationCriteria,
  SchoolClass,
  ScoreScaleMode,
} from '../../types';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import {
  ECZ_DIVISION_POLICY_PRESETS,
  convertScoreBetweenScales,
  getEczGradeDescriptor,
  matchClassesForEczBand,
  normalizeMarksCalculationCriteria,
  sortClassesNaturally,
} from '../../services/marksCriteria';

interface GradingPoliciesModuleProps {
  onPolicyChanged?: (message?: string) => void;
}

const ECZ_BAND_ORDER: EczDivisionBand[] = [
  'ecz_lower_primary',
  'ecz_upper_primary_150',
  'ecz_junior_secondary',
  'ecz_senior_secondary',
  'ecz_ece',
  'custom',
];

function summarizePolicyCriteria(criteria: MarksCalculationCriteria): string {
  const entered = criteria.entered_max_marks || (criteria.score_scale_mode === '150_to_percent' ? 150 : 100);
  const report = criteria.report_max_marks || (criteria.score_scale_mode === 'percent_to_150' ? 150 : 100);
  const scaleText =
    criteria.score_scale_mode === 'raw'
      ? 'Exact Raw Marks'
      : criteria.score_scale_mode === 'percent_to_150'
      ? `Entered /${entered} → ECZ /150`
      : criteria.score_scale_mode === '150_to_percent'
      ? `Entered /${entered} → 100%`
      : `Entered /${entered} → Report /${report}`;

  const formulaText =
    criteria.final_formula === 'end_of_term_only'
      ? '100% Exam'
      : criteria.final_formula === 'direct_sum'
      ? 'Direct Sum'
      : `${criteria.ca_weight_pct}% CA + ${criteria.eot_weight_pct}% Exam`;

  const totalText =
    criteria.total_basis === 'all_subjects'
      ? 'All Subjects'
      : `Best ${criteria.best_subjects_count} Subjects`;

  return `${scaleText} · ${formulaText} · ${totalText}`;
}

export const GradingPoliciesModule: React.FC<GradingPoliciesModuleProps> = ({
  onPolicyChanged,
}) => {
  const { currentUser } = useAuth();
  const [policies, setPolicies] = useState<GradingPolicyRule[]>(() => dbStore.getGradingPolicies());
  const [classes, setClasses] = useState<SchoolClass[]>(() => sortClassesNaturally(dbStore.getClasses()));

  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [policyToDelete, setPolicyToDelete] = useState<GradingPolicyRule | null>(null);

  // Editor state
  const [isEditing, setIsEditing] = useState(false);
  const [editingPolicyId, setEditingPolicyId] = useState<string | undefined>(undefined);
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formBand, setFormBand] = useState<EczDivisionBand>('ecz_lower_primary');
  const [formRangeLabel, setFormRangeLabel] = useState('');
  const [formFromClassId, setFormFromClassId] = useState<number>(0);
  const [formToClassId, setFormToClassId] = useState<number>(0);
  const [formClassIds, setFormClassIds] = useState<number[]>([]);
  const [formScope, setFormScope] = useState<'global' | 'local'>('global');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formCriteria, setFormCriteria] = useState<MarksCalculationCriteria>(
    ECZ_DIVISION_POLICY_PRESETS.ecz_lower_primary.criteria
  );
  const [sampleScoreInput, setSampleScoreInput] = useState('75');

  useEffect(() => {
    const sync = () => {
      setPolicies(dbStore.getGradingPolicies());
      setClasses(sortClassesNaturally(dbStore.getClasses()));
    };
    sync();
    return dbStore.subscribe(sync);
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setErrorMsg(null);
    if (onPolicyChanged) onPolicyChanged(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  // Coverage analysis across classes
  const coverageSummary = useMemo(() => {
    const activeGlobal = policies.filter((p) => p.is_active && p.apply_scope === 'global');
    const classCoverageMap = new Map<number, GradingPolicyRule[]>();
    classes.forEach((c) => classCoverageMap.set(c.class_id, []));
    activeGlobal.forEach((p) => {
      p.class_ids.forEach((cid) => {
        if (classCoverageMap.has(cid)) {
          classCoverageMap.get(cid)!.push(p);
        }
      });
    });

    const coveredCount = Array.from(classCoverageMap.values()).filter((arr) => arr.length > 0).length;
    const overlappingClasses = Array.from(classCoverageMap.entries())
      .filter(([, arr]) => arr.length > 1)
      .map(([cid, arr]) => ({
        classObj: classes.find((c) => c.class_id === cid),
        policies: arr,
      }));

    return {
      totalClasses: classes.length,
      coveredCount,
      uncoveredCount: Math.max(0, classes.length - coveredCount),
      globalPolicyCount: activeGlobal.length,
      localPolicyCount: policies.filter((p) => p.apply_scope === 'local').length,
      overlappingClasses,
    };
  }, [policies, classes]);

  const computeRangeLabel = (selectedIds: number[]): string => {
    if (selectedIds.length === 0) return 'No classes selected';
    const matched = classes.filter((c) => selectedIds.includes(c.class_id));
    if (matched.length === 0) return `${selectedIds.length} class(es)`;
    if (matched.length === 1) return `${matched[0].class_name} ${matched[0].section}`.trim();
    const first = matched[0];
    const last = matched[matched.length - 1];
    return `${first.class_name} – ${last.class_name}`;
  };

  const applyRangeEndpoints = (fromId: number, toId: number) => {
    setFormFromClassId(fromId);
    setFormToClassId(toId);
    const i1 = classes.findIndex((c) => c.class_id === fromId);
    const i2 = classes.findIndex((c) => c.class_id === toId);
    if (i1 === -1 || i2 === -1) return;
    const start = Math.min(i1, i2);
    const end = Math.max(i1, i2);
    const sliceIds = classes.slice(start, end + 1).map((c) => c.class_id);
    setFormClassIds(sliceIds);
    setFormRangeLabel(computeRangeLabel(sliceIds));
  };

  const openEditorWithBand = (band: EczDivisionBand) => {
    const spec = ECZ_DIVISION_POLICY_PRESETS[band];
    const matched = matchClassesForEczBand(classes, band);
    const targetClasses = matched.length > 0 ? matched : classes.slice(0, Math.min(2, classes.length));
    const ids = targetClasses.map((c) => c.class_id);

    setEditingPolicyId(undefined);
    setFormBand(band);
    setFormName(spec.title);
    setFormDescription(spec.description);
    setFormClassIds(ids);
    setFormFromClassId(targetClasses[0]?.class_id || 0);
    setFormToClassId(targetClasses[targetClasses.length - 1]?.class_id || 0);
    setFormRangeLabel(ids.length > 0 ? computeRangeLabel(ids) : spec.gradeRangeLabel);
    setFormScope('global');
    setFormIsActive(true);
    setFormCriteria(normalizeMarksCalculationCriteria(spec.criteria));
    setSampleScoreInput('75');
    setErrorMsg(null);
    setIsEditing(true);
  };

  const openEditExisting = (policy: GradingPolicyRule) => {
    const sortedTarget = classes.filter((c) => policy.class_ids.includes(c.class_id));
    setEditingPolicyId(policy.policy_id);
    setFormBand(policy.ecz_standard_level || 'custom');
    setFormName(policy.name);
    setFormDescription(policy.description || '');
    setFormClassIds(policy.class_ids);
    setFormFromClassId(policy.range_from_class_id || sortedTarget[0]?.class_id || 0);
    setFormToClassId(
      policy.range_to_class_id || sortedTarget[sortedTarget.length - 1]?.class_id || 0
    );
    setFormRangeLabel(policy.grade_range_label || computeRangeLabel(policy.class_ids));
    setFormScope(policy.apply_scope);
    setFormIsActive(policy.is_active);
    setFormCriteria(normalizeMarksCalculationCriteria(policy.criteria));
    setSampleScoreInput(
      String(Math.min(75, policy.criteria.entered_max_marks || 100))
    );
    setErrorMsg(null);
    setIsEditing(true);
  };

  const handleBandChangeInEditor = (band: EczDivisionBand) => {
    setFormBand(band);
    const spec = ECZ_DIVISION_POLICY_PRESETS[band];
    setFormCriteria(normalizeMarksCalculationCriteria(spec.criteria));
    if (!editingPolicyId) {
      setFormName(spec.title);
      setFormDescription(spec.description);
      const matched = matchClassesForEczBand(classes, band);
      if (matched.length > 0) {
        const ids = matched.map((c) => c.class_id);
        setFormClassIds(ids);
        setFormFromClassId(matched[0].class_id);
        setFormToClassId(matched[matched.length - 1].class_id);
        setFormRangeLabel(computeRangeLabel(ids));
      }
    }
  };

  const toggleSingleClassInForm = (cid: number) => {
    setFormClassIds((prev) => {
      const next = prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid];
      setFormRangeLabel(computeRangeLabel(next));
      return next;
    });
  };

  const updateFormConversionScale = (enteredMax: number, reportMax: number, modeOverride?: ScoreScaleMode) => {
    const cleanEntered = Math.max(1, Math.min(1000, Math.round(enteredMax) || 100));
    const cleanReport = Math.max(1, Math.min(1000, Math.round(reportMax) || 100));

    let mode: ScoreScaleMode = modeOverride || 'custom_scale';
    let preset: EczStandardPreset = 'custom_conversion';

    if (mode !== 'raw') {
      if (cleanEntered === 100 && cleanReport === 150) {
        mode = 'percent_to_150';
        preset = 'ecz_primary_150';
      } else if (cleanEntered === 150 && cleanReport === 100) {
        mode = '150_to_percent';
        preset = 'ecz_secondary_100';
      } else if (cleanEntered === 100 && cleanReport === 100) {
        mode = '150_to_percent';
        preset = 'ecz_secondary_100';
      } else {
        mode = 'custom_scale';
        preset = 'custom_conversion';
      }
    } else {
      preset = 'ecz_raw_exact';
    }

    setFormCriteria((prev) =>
      normalizeMarksCalculationCriteria({
        ...prev,
        score_scale_mode: mode,
        ecz_standard_preset: preset,
        entered_max_marks: cleanEntered,
        report_max_marks: cleanReport,
      })
    );
  };

  const handleSavePolicy = (alsoRecalculate = false) => {
    if (!formName.trim()) {
      setErrorMsg('Please enter a policy name (e.g. "Lower Primary (Grade 1–4)").');
      return;
    }
    if (formScope === 'global' && formClassIds.length === 0) {
      setErrorMsg('Select at least one class in the class range for a Global Grading Policy.');
      return;
    }

    const saved = dbStore.saveGradingPolicy({
      policy_id: editingPolicyId,
      name: formName.trim(),
      description: formDescription.trim() || undefined,
      grade_range_label: formRangeLabel.trim() || computeRangeLabel(formClassIds),
      range_from_class_id: formFromClassId || formClassIds[0] || undefined,
      range_to_class_id: formToClassId || formClassIds[formClassIds.length - 1] || undefined,
      class_ids: formClassIds,
      ecz_standard_level: formBand,
      apply_scope: formScope,
      is_active: formIsActive,
      criteria: normalizeMarksCalculationCriteria(formCriteria),
      updated_by: currentUser?.username || 'Admin',
    });

    let recalcCount = 0;
    if (alsoRecalculate && saved.class_ids.length > 0) {
      recalcCount = dbStore.recalculateAllSubjectMarksFromCriteria(undefined, saved.class_ids);
    }

    setIsEditing(false);
    setEditingPolicyId(undefined);
    flashNotice(
      alsoRecalculate
        ? `Saved "${saved.name}" (${saved.apply_scope === 'global' ? 'Global' : 'Local Preset'}) and recalculated ${recalcCount} subject mark record(s).`
        : `Saved "${saved.name}" (${saved.apply_scope === 'global' ? 'Applied Globally for its class range' : 'Saved as Local Report Preset'}).`
    );
  };

  const handleToggleScope = (policy: GradingPolicyRule) => {
    const nextScope: 'global' | 'local' = policy.apply_scope === 'global' ? 'local' : 'global';
    if (nextScope === 'global' && policy.class_ids.length === 0) {
      setErrorMsg(`Edit "${policy.name}" to assign at least one class before applying it globally.`);
      return;
    }
    dbStore.saveGradingPolicy({
      ...policy,
      apply_scope: nextScope,
      is_active: true,
      updated_by: currentUser?.username || 'Admin',
    });
    flashNotice(
      nextScope === 'global'
        ? `"${policy.name}" is now applied globally to ${policy.class_ids.length} class(es).`
        : `"${policy.name}" switched to Local Report Preset (available on-demand in Report Generation).`
    );
  };

  const handleToggleActive = (policy: GradingPolicyRule) => {
    const nextActive = !policy.is_active;
    dbStore.saveGradingPolicy({
      ...policy,
      is_active: nextActive,
      updated_by: currentUser?.username || 'Admin',
    });
    flashNotice(
      nextActive
        ? `Activated "${policy.name}".`
        : `Paused "${policy.name}". Affected classes will use the next active policy or school default.`
    );
  };

  const handleApplyGloballyAndRecalc = (policy: GradingPolicyRule) => {
    const updated = dbStore.applyGradingPolicyGlobally(policy.policy_id, 'class_range');
    if (!updated) return;
    const count =
      updated.class_ids.length > 0
        ? dbStore.recalculateAllSubjectMarksFromCriteria(undefined, updated.class_ids)
        : 0;
    flashNotice(
      `Applied "${updated.name}" globally across ${updated.class_ids.length} class(es)${
        count > 0 ? ` and recalculated ${count} saved mark record(s)` : ''
      }.`
    );
  };

  const handleConfirmDelete = () => {
    if (!policyToDelete) return;
    const deletedName = policyToDelete.name;
    dbStore.deleteGradingPolicy(policyToDelete.policy_id);
    setPolicyToDelete(null);
    flashNotice(`Removed grading policy "${deletedName}".`);
  };

  // Interactive tester calculation
  const enteredMax = Math.max(
    1,
    Number(formCriteria.entered_max_marks) ||
      (formCriteria.score_scale_mode === '150_to_percent' ? 150 : 100)
  );
  const reportMax = Math.max(
    1,
    Number(formCriteria.report_max_marks) ||
      (formCriteria.score_scale_mode === 'percent_to_150' ? 150 : 100)
  );
  const parsedSample = Number(sampleScoreInput);
  const safeSample = Number.isFinite(parsedSample)
    ? Math.max(0, Math.min(enteredMax, parsedSample))
    : 0;
  const convertedSample =
    formCriteria.score_scale_mode === 'raw'
      ? safeSample
      : convertScoreBetweenScales(safeSample, enteredMax, reportMax);
  const samplePct = enteredMax > 0 ? Math.round((safeSample / enteredMax) * 100) : 0;
  const sampleGrade = getEczGradeDescriptor(samplePct);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-2xs">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-700 shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Grading Policies &amp; ECZ Class-Range Conversion
              </h3>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 rounded">
                ECZ STANDARD
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
              Define mark conversion rules for specific class ranges (such as Grade 1–4 or Grade 5–7) following ECZ standards. Mark a policy as <strong>Global</strong> to apply it school-wide for its class range, or save it as a <strong>Local Preset</strong> to apply on-demand during report generation.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openEditorWithBand('custom')}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-2xs transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Grading Policy</span>
        </button>
      </div>

      {/* Feedback banners */}
      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-900 rounded-xl text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-700 hover:text-rose-950 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Quick-Add ECZ Range Templates */}
      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>Quick-Create Standard ECZ Class-Range Policy</span>
          </span>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <span>
              Global Policies: <strong className="text-slate-900">{coverageSummary.globalPolicyCount}</strong>
            </span>
            <span>·</span>
            <span>
              Local Presets: <strong className="text-slate-900">{coverageSummary.localPolicyCount}</strong>
            </span>
            <span>·</span>
            <span>
              Classes Covered Globally:{' '}
              <strong className="text-emerald-700">
                {coverageSummary.coveredCount}/{coverageSummary.totalClasses}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['ecz_lower_primary', 'ecz_upper_primary_150', 'ecz_junior_secondary', 'ecz_senior_secondary', 'ecz_ece'] as EczDivisionBand[]).map(
            (band) => {
              const spec = ECZ_DIVISION_POLICY_PRESETS[band];
              const matchedCount = matchClassesForEczBand(classes, band).length;
              return (
                <button
                  key={band}
                  type="button"
                  onClick={() => openEditorWithBand(band)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-lg text-xs font-semibold text-slate-800 hover:text-indigo-900 transition cursor-pointer shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{spec.shortLabel}</span>
                  {matchedCount > 0 && (
                    <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-mono">
                      {matchedCount} cls
                    </span>
                  )}
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Overlap Warning */}
      {coverageSummary.overlappingClasses.length > 0 && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-bold">Overlapping Global Class-Range Policies Detected</div>
            <p className="text-[11px] text-amber-800">
              {coverageSummary.overlappingClasses
                .map(
                  (o) =>
                    `${o.classObj?.class_name || ''} ${o.classObj?.section || ''} (${o.policies
                      .map((p) => p.name)
                      .join(' & ')})`
                )
                .join('; ')}
              . When multiple active Global policies include the same class, the most recently updated policy applies.
            </p>
          </div>
        </div>
      )}

      {/* Policy Editor Panel */}
      {isEditing && (
        <div className="border-2 border-indigo-200 bg-indigo-50/30 rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-indigo-100 pb-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                {editingPolicyId ? 'Edit Grading Policy' : 'Define ECZ Class-Range Grading Policy'}
              </h4>
              <p className="text-[11px] text-slate-500">
                Configure ECZ conversion scale, target class range, and whether this rule applies globally or as a local report preset.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsEditing(false);
                setEditingPolicyId(undefined);
              }}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-white rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Step 1: Name, ECZ Standard Band & Scope */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Policy Name *</label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. ECZ Lower Primary (Grade 1–4)"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">ECZ Standard Band</label>
              <select
                value={formBand}
                onChange={(e) => handleBandChangeInEditor(e.target.value as EczDivisionBand)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {ECZ_BAND_ORDER.map((band) => (
                  <option key={band} value={band}>
                    {ECZ_DIVISION_POLICY_PRESETS[band].title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Policy Description / Note (Optional)
              </label>
              <input
                type="text"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Notes on how this ECZ conversion rule should be used"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Step 2: Target Class Range */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-indigo-600" />
                <span>Target Class Range</span>
                <span className="px-2 py-0.5 bg-indigo-50 text-indigo-800 border border-indigo-200 rounded text-[10.5px] font-semibold">
                  {formClassIds.length} {formClassIds.length === 1 ? 'class' : 'classes'} selected
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const matched = matchClassesForEczBand(classes, formBand);
                    if (matched.length > 0) {
                      const ids = matched.map((c) => c.class_id);
                      setFormClassIds(ids);
                      setFormFromClassId(matched[0].class_id);
                      setFormToClassId(matched[matched.length - 1].class_id);
                      setFormRangeLabel(computeRangeLabel(ids));
                    }
                  }}
                  className="px-2 py-1 text-[11px] font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg cursor-pointer"
                >
                  Auto-Match Band Classes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const allIds = classes.map((c) => c.class_id);
                    setFormClassIds(allIds);
                    if (classes.length > 0) {
                      setFormFromClassId(classes[0].class_id);
                      setFormToClassId(classes[classes.length - 1].class_id);
                    }
                    setFormRangeLabel('All Classes');
                  }}
                  className="px-2 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg cursor-pointer"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormClassIds([]);
                    setFormRangeLabel('Custom Selection');
                  }}
                  className="px-2 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {classes.length > 0 ? (
              <>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex items-center gap-1.5">
                    <span className="text-slate-500 font-medium">From:</span>
                    <select
                      value={formFromClassId}
                      onChange={(e) => applyRangeEndpoints(Number(e.target.value), formToClassId)}
                      className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold text-slate-900"
                    >
                      {classes.map((c) => (
                        <option key={c.class_id} value={c.class_id}>
                          {c.class_name} {c.section}
                        </option>
                      ))}
                    </select>
                  </label>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  <label className="inline-flex items-center gap-1.5">
                    <span className="text-slate-500 font-medium">To:</span>
                    <select
                      value={formToClassId}
                      onChange={(e) => applyRangeEndpoints(formFromClassId, Number(e.target.value))}
                      className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold text-slate-900"
                    >
                      {classes.map((c) => (
                        <option key={c.class_id} value={c.class_id}>
                          {c.class_name} {c.section}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="inline-flex items-center gap-1.5 ml-auto">
                    <span className="text-slate-500 font-medium">Range Label:</span>
                    <input
                      type="text"
                      value={formRangeLabel}
                      onChange={(e) => setFormRangeLabel(e.target.value)}
                      placeholder="e.g. Grade 1 – Grade 4"
                      className="px-2.5 py-1 bg-slate-50 border border-slate-300 rounded-lg font-semibold text-slate-800 w-44"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {classes.map((c) => {
                    const checked = formClassIds.includes(c.class_id);
                    return (
                      <button
                        key={c.class_id}
                        type="button"
                        onClick={() => toggleSingleClassInForm(c.class_id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                          checked
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                        <span>
                          {c.class_name} {c.section}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-[11px] text-slate-500">
                No classes configured yet. You can still save this policy as a Local Report Preset and link classes later.
              </p>
            )}
          </div>

          {/* Step 3: Mark Conversion Criteria & Live Preview */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-emerald-600" />
                <span>ECZ Mark Conversion Criteria (Marks Entered vs. Report Card)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => updateFormConversionScale(100, 150)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    formCriteria.score_scale_mode === 'percent_to_150'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  ECZ Primary (/100 → /150)
                </button>
                <button
                  type="button"
                  onClick={() => updateFormConversionScale(100, 100)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    formCriteria.score_scale_mode === '150_to_percent' &&
                    (formCriteria.entered_max_marks || 100) === 100
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  ECZ Secondary (/100 → 100%)
                </button>
                <button
                  type="button"
                  onClick={() => updateFormConversionScale(150, 100)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    formCriteria.score_scale_mode === '150_to_percent' &&
                    formCriteria.entered_max_marks === 150
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  /150 → 100%
                </button>
                <button
                  type="button"
                  onClick={() => updateFormConversionScale(enteredMax, reportMax, 'raw')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    formCriteria.score_scale_mode === 'raw'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Exact Raw Marks
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-700 uppercase">
                  Marks Entered Out Of
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    disabled={formCriteria.score_scale_mode === 'raw'}
                    value={enteredMax}
                    onChange={(e) =>
                      updateFormConversionScale(Number(e.target.value), reportMax)
                    }
                    className="w-24 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold tabular-nums disabled:opacity-50"
                  />
                  <span className="text-[11px] text-slate-500">
                    {formCriteria.score_scale_mode === 'raw' ? 'Raw mode active' : 'Teacher markbook scale'}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-700 uppercase">
                  Shown on Report Card Out Of
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    disabled={formCriteria.score_scale_mode === 'raw'}
                    value={reportMax}
                    onChange={(e) =>
                      updateFormConversionScale(enteredMax, Number(e.target.value))
                    }
                    className="w-24 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold tabular-nums disabled:opacity-50"
                  />
                  <span className="text-[11px] text-slate-500">
                    {formCriteria.score_scale_mode === 'raw' ? 'No conversion' : 'Official report scale'}
                  </span>
                </div>
              </div>

              {/* Live Conversion Check */}
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-900 uppercase">
                    Live ECZ Preview
                  </span>
                  <span className="px-1.5 py-0.5 bg-white border border-emerald-200 rounded text-[10px] font-bold text-emerald-800">
                    Grade {sampleGrade.grade} · {sampleGrade.label}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={enteredMax}
                    value={sampleScoreInput}
                    onChange={(e) => setSampleScoreInput(e.target.value)}
                    className="w-16 px-2 py-1 bg-white border border-emerald-300 rounded-lg font-bold text-center tabular-nums"
                  />
                  <span className="text-slate-500 font-semibold">/ {enteredMax}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-700" />
                  <span className="font-extrabold text-emerald-900 text-sm tabular-nums">
                    {formCriteria.score_scale_mode === 'raw'
                      ? `${convertedSample} (raw)`
                      : `${convertedSample} / ${reportMax}`}
                  </span>
                </div>
              </div>
            </div>

            {/* CA / EOT & Total Subjects */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Final Mark Formula</label>
                <select
                  value={formCriteria.final_formula}
                  onChange={(e) =>
                    setFormCriteria((prev) =>
                      normalizeMarksCalculationCriteria({
                        ...prev,
                        final_formula: e.target.value as any,
                      })
                    )
                  }
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold"
                >
                  <option value="weighted_ca_eot">Weighted CA + Exam</option>
                  <option value="end_of_term_only">100% End of Term Exam</option>
                  <option value="direct_sum">Direct Sum of Tests</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">CA Weight (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={formCriteria.final_formula !== 'weighted_ca_eot'}
                  value={formCriteria.ca_weight_pct}
                  onChange={(e) => {
                    const ca = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                    setFormCriteria((prev) =>
                      normalizeMarksCalculationCriteria({
                        ...prev,
                        ca_weight_pct: ca,
                        eot_weight_pct: 100 - ca,
                      })
                    );
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold tabular-nums disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Exam Weight (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={formCriteria.final_formula !== 'weighted_ca_eot'}
                  value={formCriteria.eot_weight_pct}
                  onChange={(e) => {
                    const eot = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                    setFormCriteria((prev) =>
                      normalizeMarksCalculationCriteria({
                        ...prev,
                        eot_weight_pct: eot,
                        ca_weight_pct: 100 - eot,
                      })
                    );
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold tabular-nums disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Report Total Rule</label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={formCriteria.total_basis}
                    onChange={(e) =>
                      setFormCriteria((prev) =>
                        normalizeMarksCalculationCriteria({
                          ...prev,
                          total_basis: e.target.value as any,
                        })
                      )
                    }
                    className="flex-1 px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold"
                  >
                    <option value="best_n">Best N</option>
                    <option value="all_subjects">All Subjects</option>
                  </select>
                  {formCriteria.total_basis === 'best_n' && (
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={formCriteria.best_subjects_count}
                      onChange={(e) =>
                        setFormCriteria((prev) =>
                          normalizeMarksCalculationCriteria({
                            ...prev,
                            best_subjects_count: Number(e.target.value) || 6,
                          })
                        )
                      }
                      className="w-14 px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-center tabular-nums"
                      title="Number of best subjects counted"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Step 4: Global vs Local Application Scope */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <button
              type="button"
              onClick={() => setFormScope('global')}
              className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                formScope === 'global'
                  ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-200'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-emerald-600" />
                  <span>Apply Globally (Auto-Applied School-Wide)</span>
                </span>
                {formScope === 'global' && (
                  <span className="px-1.5 py-0.5 bg-emerald-600 text-white rounded text-[10px] font-bold">
                    SELECTED
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-600">
                Automatically governs marks entry, terminal report cards, PDF exports, and learner/parent views for every class in this range.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setFormScope('local')}
              className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                formScope === 'local'
                  ? 'bg-indigo-50 border-indigo-400 ring-2 ring-indigo-200'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span>Local Report Preset Only (On-Demand)</span>
                </span>
                {formScope === 'local' && (
                  <span className="px-1.5 py-0.5 bg-indigo-600 text-white rounded text-[10px] font-bold">
                    SELECTED
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-600">
                Does not alter live global marks. Available to pick locally inside Report Preview &amp; Print/PDF generation for specific batches.
              </p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-indigo-100">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formIsActive}
                onChange={(e) => setFormIsActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Policy Active</span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setEditingPolicyId(undefined);
                }}
                className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSavePolicy(false)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-2xs cursor-pointer"
              >
                {editingPolicyId ? 'Save Policy Changes' : 'Save Policy'}
              </button>
              {formScope === 'global' && formClassIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleSavePolicy(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-2xs cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Save &amp; Recalculate Class Marks</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Configured Policies List */}
      {policies.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-300 rounded-2xl space-y-2">
          <Award className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-slate-800">
            No Custom Grading Policies Defined Yet
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Use the quick-create ECZ templates above (such as Grade 1–4 or Grade 5–7) or click <strong>New Grading Policy</strong> to define conversion rules for specific class ranges.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {policies.map((policy) => {
            const pEntered =
              policy.criteria.entered_max_marks ||
              (policy.criteria.score_scale_mode === '150_to_percent' ? 150 : 100);
            const pReport =
              policy.criteria.report_max_marks ||
              (policy.criteria.score_scale_mode === 'percent_to_150' ? 150 : 100);
            const demoScore = Math.min(pEntered, Math.round(pEntered * 0.75));
            const demoConverted =
              policy.criteria.score_scale_mode === 'raw'
                ? demoScore
                : convertScoreBetweenScales(demoScore, pEntered, pReport);
            const assignedClasses = classes.filter((c) => policy.class_ids.includes(c.class_id));

            return (
              <div
                key={policy.policy_id}
                className={`rounded-2xl border p-4 space-y-3 transition ${
                  !policy.is_active
                    ? 'bg-slate-50/70 border-slate-200 opacity-75'
                    : policy.apply_scope === 'global'
                    ? 'bg-white border-emerald-200 shadow-2xs'
                    : 'bg-white border-indigo-200 shadow-2xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="font-bold text-sm text-slate-900">{policy.name}</h4>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                          policy.apply_scope === 'global'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {policy.apply_scope === 'global' ? 'Global' : 'Local Preset'}
                      </span>
                      {!policy.is_active && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700 uppercase">
                          Paused
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold text-indigo-700">
                      {policy.grade_range_label || computeRangeLabel(policy.class_ids)} ·{' '}
                      {assignedClasses.length}{' '}
                      {assignedClasses.length === 1 ? 'class' : 'classes'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(policy)}
                      className={`p-1.5 rounded-lg border text-xs cursor-pointer transition ${
                        policy.is_active
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
                      }`}
                      title={policy.is_active ? 'Pause policy' : 'Activate policy'}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditExisting(policy)}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                      title="Edit policy"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPolicyToDelete(policy)}
                      className="p-1.5 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 cursor-pointer"
                      title="Delete policy"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {policy.description && (
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {policy.description}
                  </p>
                )}

                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-slate-800">
                    {summarizePolicyCriteria(policy.criteria)}
                  </span>
                  <span className="px-2 py-0.5 bg-white border border-slate-200 rounded font-mono font-bold text-slate-700">
                    {demoScore}/{pEntered} →{' '}
                    {policy.criteria.score_scale_mode === 'raw'
                      ? `${demoConverted} raw`
                      : `${demoConverted}/${pReport}`}
                  </span>
                </div>

                {assignedClasses.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {assignedClasses.map((c) => (
                      <span
                        key={c.class_id}
                        className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10.5px] font-medium"
                      >
                        {c.class_name} {c.section}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleToggleScope(policy)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold cursor-pointer"
                  >
                    {policy.apply_scope === 'global' ? (
                      <>
                        <FileText className="w-3 h-3 text-indigo-600" />
                        <span>Switch to Local Preset</span>
                      </>
                    ) : (
                      <>
                        <Globe className="w-3 h-3 text-emerald-600" />
                        <span>Promote to Global</span>
                      </>
                    )}
                  </button>

                  {policy.class_ids.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleApplyGloballyAndRecalc(policy)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg font-bold cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Apply Globally &amp; Recalculate</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* React Delete Confirmation Modal */}
      {policyToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-rose-100 text-rose-700 rounded-xl shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Delete Grading Policy?</h4>
                <p className="text-xs text-slate-600 mt-1">
                  Remove <strong>{policyToDelete.name}</strong>? Classes using this policy will fall back to the school default criteria.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPolicyToDelete(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-lg cursor-pointer"
              >
                Delete Policy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
