import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Calculator,
  ListChecks,
  LayoutTemplate,
  RefreshCw,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  CheckCircle2,
  X,
  Edit3,
  Check,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AssessmentColumn,
  CaCalculationMode,
  EczStandardPreset,
  SchoolClass,
  FinalMarkFormula,
  MarksCalculationCriteria,
  ReportCardColumnConfig,
  ReportTotalBasis,
  ScoreScaleMode,
} from '../../types';
import { dbStore } from '../../services/dbStore';
import {
  buildCriteriaExampleWalkthrough,
  convert150ToPercent,
  convertPercentTo150,
  convertScoreBetweenScales,
  formatCriteriaSummary,
  getEczGradeDescriptor,
  isEndOfTermColumn,
} from '../../services/marksCriteria';
import { AdminPasswordConfirmModal } from '../modals/AdminPasswordConfirmModal';

interface AssessmentRowsAndCriteriaPanelProps {
  variant?: 'light' | 'dark';
  activeTerm?: string;
  availableClasses?: SchoolClass[];
  defaultClassId?: number;
  onClose?: () => void;
  onChanged?: () => void;
}

type PanelTab = 'rules' | 'tests' | 'layout';
type CriteriaScope = 'single' | 'range' | 'all';

function getClassSortRank(c: SchoolClass): [number, number, string] {
  const name = `${c.class_name || ''}`.trim().toLowerCase();
  const sec = `${c.section || ''}`.trim().toLowerCase();
  if (name.includes('baby') || name.includes('nursery')) return [0, 1, sec];
  if (name.includes('middle') || name.includes('ece')) return [0, 2, sec];
  if (name.includes('reception') || name.includes('pre')) return [0, 3, sec];
  const gradeMatch = name.match(/grade\s*(\d+)/i);
  if (gradeMatch) return [1, Number(gradeMatch[1]), sec];
  const formMatch = name.match(/form\s*(\d+)/i);
  if (formMatch) return [2, Number(formMatch[1]), sec];
  const numMatch = name.match(/(\d+)/);
  if (numMatch) return [3, Number(numMatch[1]), sec];
  return [4, 0, `${name} ${sec}`];
}

function sortClassesNaturally(list: SchoolClass[]): SchoolClass[] {
  return [...list].sort((a, b) => {
    const ra = getClassSortRank(a);
    const rb = getClassSortRank(b);
    if (ra[0] !== rb[0]) return ra[0] - rb[0];
    if (ra[1] !== rb[1]) return ra[1] - rb[1];
    return ra[2].localeCompare(rb[2]);
  });
}

export const AssessmentRowsAndCriteriaPanel: React.FC<AssessmentRowsAndCriteriaPanelProps> = ({
  variant = 'light',
  activeTerm,
  availableClasses,
  defaultClassId,
  onClose,
  onChanged,
}) => {
  const effectiveTerm = activeTerm || dbStore.getCurrentTerm();
  const [allStoreClasses, setAllStoreClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const classesList = useMemo(() => {
    const base =
      availableClasses && availableClasses.length > 0 ? availableClasses : allStoreClasses;
    return sortClassesNaturally(base);
  }, [availableClasses, allStoreClasses]);

  const isRestrictedSubset =
    classesList.length > 0 && classesList.length < allStoreClasses.length;

  const [applyScope, setApplyScope] = useState<CriteriaScope>(() =>
    classesList.length > 0 ? 'single' : 'all'
  );
  const [targetClassId, setTargetClassId] = useState<number>(() => {
    if (defaultClassId && classesList.some((c) => c.class_id === defaultClassId)) {
      return defaultClassId;
    }
    return classesList[0]?.class_id || 0;
  });

  const [rangeFromId, setRangeFromId] = useState<number>(() => classesList[0]?.class_id || 0);
  const [rangeToId, setRangeToId] = useState<number>(
    () => classesList[classesList.length - 1]?.class_id || classesList[0]?.class_id || 0
  );
  const [selectedRangeClassIds, setSelectedRangeClassIds] = useState<number[]>(() =>
    classesList.map((c) => c.class_id)
  );

  // Sync target class if defaultClassId or available classes change
  useEffect(() => {
    if (classesList.length === 0) return;
    if (defaultClassId && classesList.some((c) => c.class_id === defaultClassId)) {
      setTargetClassId((prev) =>
        classesList.some((c) => c.class_id === prev) ? prev : defaultClassId
      );
    } else if (!classesList.some((c) => c.class_id === targetClassId)) {
      setTargetClassId(classesList[0].class_id);
    }
    if (!classesList.some((c) => c.class_id === rangeFromId)) {
      setRangeFromId(classesList[0].class_id);
    }
    if (!classesList.some((c) => c.class_id === rangeToId)) {
      setRangeToId(classesList[classesList.length - 1].class_id);
    }
  }, [classesList, defaultClassId, targetClassId, rangeFromId, rangeToId]);

  const applyClassRange = (fromId: number, toId: number) => {
    setRangeFromId(fromId);
    setRangeToId(toId);
    const idx1 = classesList.findIndex((c) => c.class_id === fromId);
    const idx2 = classesList.findIndex((c) => c.class_id === toId);
    if (idx1 === -1 || idx2 === -1) return;
    const start = Math.min(idx1, idx2);
    const end = Math.max(idx1, idx2);
    setSelectedRangeClassIds(classesList.slice(start, end + 1).map((c) => c.class_id));
  };

  const effectiveClassIdForRead =
    applyScope === 'single' && targetClassId > 0
      ? targetClassId
      : applyScope === 'range' && selectedRangeClassIds[0]
      ? selectedRangeClassIds[0]
      : null;

  const [activeTab, setActiveTab] = useState<PanelTab>('rules');
  const [cols, setCols] = useState<AssessmentColumn[]>(() =>
    dbStore.getAssessmentColumns(effectiveTerm)
  );
  const [reportCols, setReportCols] = useState<ReportCardColumnConfig[]>(() =>
    dbStore.getReportCardColumns(effectiveTerm, effectiveClassIdForRead)
  );
  const [criteria, setCriteria] = useState<MarksCalculationCriteria>(() =>
    dbStore.getMarksCalculationCriteria(effectiveClassIdForRead)
  );
  const [termRowsCfg, setTermRowsCfg] = useState(() =>
    dbStore.getTermReportRowsConfig(effectiveTerm, effectiveClassIdForRead)
  );
  const [hasCustomClassRule, setHasCustomClassRule] = useState<boolean>(() =>
    targetClassId > 0 ? dbStore.hasClassMarksCalculationCriteria(targetClassId) : false
  );

  const [showAdvancedFormula, setShowAdvancedFormula] = useState(false);
  const [showConverter, setShowConverter] = useState(false);
  const [sampleEnteredScore, setSampleEnteredScore] = useState<string>('75');
  const [newLabel, setNewLabel] = useState('');
  const [newMax, setNewMax] = useState<number>(20);
  const [newCategory, setNewCategory] = useState<'ca' | 'end_of_term'>('ca');
  const [newWeight, setNewWeight] = useState<number>(20);
  const [newSubjectRow, setNewSubjectRow] = useState('');
  const [renamingColId, setRenamingColId] = useState<string | null>(null);
  const [renamingColValue, setRenamingColValue] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [converterPct, setConverterPct] = useState<string>('80');
  const [converter150, setConverter150] = useState<string>('120');
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => void;
  } | null>(null);

  const refreshCriteriaState = () => {
    setCriteria(dbStore.getMarksCalculationCriteria(effectiveClassIdForRead));
    setHasCustomClassRule(
      targetClassId > 0 ? dbStore.hasClassMarksCalculationCriteria(targetClassId) : false
    );
  };

  useEffect(() => {
    setCols(dbStore.getAssessmentColumns(effectiveTerm));
    setReportCols(dbStore.getReportCardColumns(effectiveTerm, effectiveClassIdForRead));
    setTermRowsCfg(dbStore.getTermReportRowsConfig(effectiveTerm, effectiveClassIdForRead));
  }, [effectiveTerm, effectiveClassIdForRead]);

  useEffect(() => {
    refreshCriteriaState();
  }, [applyScope, targetClassId, selectedRangeClassIds]);

  useEffect(() => {
    return dbStore.subscribe(() => {
      setAllStoreClasses(dbStore.getClasses());
      setCols(dbStore.getAssessmentColumns(effectiveTerm));
      setReportCols(dbStore.getReportCardColumns(effectiveTerm, effectiveClassIdForRead));
      setTermRowsCfg(dbStore.getTermReportRowsConfig(effectiveTerm, effectiveClassIdForRead));
      refreshCriteriaState();
    });
  }, [effectiveTerm, effectiveClassIdForRead, targetClassId]);

  const isDark = variant === 'dark';

  const exampleWalkthrough = useMemo(
    () => buildCriteriaExampleWalkthrough(criteria, cols),
    [criteria, cols]
  );

  const targetClassObj = classesList.find((c) => c.class_id === targetClassId);
  const targetClassLabel = targetClassObj
    ? `${targetClassObj.class_name} ${targetClassObj.section}`.trim()
    : 'Selected Class';

  const getUpdateOptions = () => {
    if (applyScope === 'single' && targetClassId > 0) {
      return { classId: targetClassId };
    }
    if (applyScope === 'range' && selectedRangeClassIds.length > 0) {
      return { targetClassIds: selectedRangeClassIds };
    }
    if (applyScope === 'all') {
      return isRestrictedSubset
        ? { applyToAll: true, targetClassIds: classesList.map((c) => c.class_id) }
        : { applyToAll: true };
    }
    return {};
  };

  const scopeSummaryLabel =
    applyScope === 'single' && targetClassId > 0
      ? targetClassLabel
      : applyScope === 'range'
      ? `${selectedRangeClassIds.length} ${selectedRangeClassIds.length === 1 ? 'class' : 'classes'} in range`
      : isRestrictedSubset
      ? `All your ${classesList.length} classes`
      : 'All classes (school default)';

  const getReportScopeClassTargets = (): (number | null)[] => {
    if (applyScope === 'single' && targetClassId > 0) return [targetClassId];
    if (applyScope === 'range' && selectedRangeClassIds.length > 0) return selectedRangeClassIds;
    if (applyScope === 'all' && isRestrictedSubset) return classesList.map((c) => c.class_id);
    return [null];
  };

  const applyScopedReportMutation = (fn: (cid: number | null) => void) => {
    const targets = getReportScopeClassTargets();
    targets.forEach((cid) => fn(cid));
    setReportCols(dbStore.getReportCardColumns(effectiveTerm, effectiveClassIdForRead));
    setTermRowsCfg(dbStore.getTermReportRowsConfig(effectiveTerm, effectiveClassIdForRead));
    if (onChanged) onChanged();
  };

  const notify = (msg: string) => {
    setStatusMsg(msg);
    if (onChanged) onChanged();
    setTimeout(() => setStatusMsg(null), 3200);
  };

  const handleCriteriaUpdate = (patch: Partial<MarksCalculationCriteria>, msg?: string) => {
    if (applyScope === 'range' && selectedRangeClassIds.length === 0) {
      notify('Select at least one class in the range before changing rules.');
      return;
    }
    const next = dbStore.updateMarksCalculationCriteria(patch, getUpdateOptions());
    setCriteria(next);
    setHasCustomClassRule(
      targetClassId > 0 ? dbStore.hasClassMarksCalculationCriteria(targetClassId) : false
    );
    if (msg) notify(msg);
    else if (onChanged) onChanged();
  };

  const activeEczProfile: EczStandardPreset = useMemo(() => {
    if (criteria.ecz_standard_preset) return criteria.ecz_standard_preset;
    if (criteria.score_scale_mode === 'raw') return 'ecz_raw_exact';
    if (criteria.score_scale_mode === 'percent_to_150') return 'ecz_primary_150';
    if (criteria.score_scale_mode === 'custom_scale') return 'custom_conversion';
    return 'ecz_secondary_100';
  }, [criteria]);

  const effectiveEnteredMax = Math.max(
    1,
    Number(criteria.entered_max_marks) ||
      (criteria.score_scale_mode === '150_to_percent' ? 150 : 100)
  );
  const effectiveReportMax = Math.max(
    1,
    Number(criteria.report_max_marks) ||
      (criteria.score_scale_mode === 'percent_to_150' ? 150 : 100)
  );

  const handleSelectEczProfile = (profile: EczStandardPreset) => {
    if (profile === 'ecz_primary_150') {
      handleCriteriaUpdate(
        {
          ecz_standard_preset: 'ecz_primary_150',
          score_scale_mode: 'percent_to_150',
          entered_max_marks: 100,
          report_max_marks: 150,
          total_basis: 'best_n',
          best_subjects_count: 6,
        },
        `ECZ Primary Standard (Out of 150 · Best 6) applied to ${scopeSummaryLabel}.`
      );
      setSampleEnteredScore('75');
    } else if (profile === 'ecz_secondary_100') {
      handleCriteriaUpdate(
        {
          ecz_standard_preset: 'ecz_secondary_100',
          score_scale_mode: '150_to_percent',
          entered_max_marks: 100,
          report_max_marks: 100,
          total_basis: 'best_n',
          best_subjects_count: 6,
        },
        `ECZ Secondary Standard (Out of 100% · Best 6) applied to ${scopeSummaryLabel}.`
      );
      setSampleEnteredScore('75');
    } else if (profile === 'ecz_raw_exact') {
      handleCriteriaUpdate(
        {
          ecz_standard_preset: 'ecz_raw_exact',
          score_scale_mode: 'raw',
        },
        `Exact Marks (no conversion) applied to ${scopeSummaryLabel}.`
      );
    } else {
      handleCriteriaUpdate(
        {
          ecz_standard_preset: 'custom_conversion',
          score_scale_mode: 'custom_scale',
          entered_max_marks: effectiveEnteredMax,
          report_max_marks: effectiveReportMax,
        },
        `Custom Conversion (/${effectiveEnteredMax} → /${effectiveReportMax}) enabled for ${scopeSummaryLabel}.`
      );
    }
  };

  const handleApplyConversionScale = (nextEntered: number, nextReport: number, msg?: string) => {
    const cleanEntered = Math.max(1, Math.min(1000, Math.round(nextEntered) || 100));
    const cleanReport = Math.max(1, Math.min(1000, Math.round(nextReport) || 100));
    let mode: ScoreScaleMode = 'custom_scale';
    let preset: EczStandardPreset = 'custom_conversion';

    if (cleanEntered === 100 && cleanReport === 150) {
      mode = 'percent_to_150';
      preset = 'ecz_primary_150';
    } else if (cleanEntered === 150 && cleanReport === 100) {
      mode = '150_to_percent';
      preset = 'ecz_secondary_100';
    }

    handleCriteriaUpdate(
      {
        score_scale_mode: mode,
        ecz_standard_preset: preset,
        entered_max_marks: cleanEntered,
        report_max_marks: cleanReport,
      },
      msg || `Marks entered out of ${cleanEntered} will convert to out of ${cleanReport} on report cards.`
    );
  };

  const handleAddRow = () => {
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    dbStore.addAssessmentColumn(
      {
        label: trimmed,
        max_marks: Math.max(1, Number(newMax) || 20),
        category: newCategory,
        weight_pct: Math.max(0, Number(newWeight) || 0),
      },
      effectiveTerm
    );
    if (newCategory === 'ca' && !criteria.show_assessment_rows_on_report) {
      handleCriteriaUpdate({ show_assessment_rows_on_report: true });
    } else if (
      newCategory === 'end_of_term' &&
      (!criteria.show_assessment_rows_on_report || !criteria.include_eot_in_report_rows)
    ) {
      handleCriteriaUpdate({
        show_assessment_rows_on_report: true,
        include_eot_in_report_rows: true,
      });
    }
    setNewLabel('');
    setCols(dbStore.getAssessmentColumns(effectiveTerm));
    notify(`Added "${trimmed.toUpperCase()}" for ${effectiveTerm}.`);
  };

  const handleQuickAddRow = (
    label: string,
    maxMarks: number,
    category: 'ca' | 'end_of_term' = 'ca'
  ) => {
    const exists = cols.some((c) => c.label.toUpperCase() === label.toUpperCase());
    if (exists) {
      notify(`"${label}" is already in the test list for ${effectiveTerm}.`);
      return;
    }
    const created = dbStore.addAssessmentColumn(
      {
        label,
        max_marks: maxMarks,
        category,
        weight_pct: maxMarks,
      },
      effectiveTerm
    );
    if (category === 'ca') {
      const updated = dbStore.getAssessmentColumns(effectiveTerm);
      const caItems = updated.filter((c) => !isEndOfTermColumn(c));
      const eotItems = updated.filter((c) => isEndOfTermColumn(c));
      dbStore.updateAssessmentColumns([...caItems, ...eotItems], effectiveTerm);
    }
    if (category === 'ca' && !criteria.show_assessment_rows_on_report) {
      handleCriteriaUpdate({ show_assessment_rows_on_report: true });
    } else if (
      category === 'end_of_term' &&
      (!criteria.show_assessment_rows_on_report || !criteria.include_eot_in_report_rows)
    ) {
      handleCriteriaUpdate({
        show_assessment_rows_on_report: true,
        include_eot_in_report_rows: true,
      });
    }
    setCols(dbStore.getAssessmentColumns(effectiveTerm));
    notify(`Added "${created.label}" (out of ${created.max_marks}) for ${effectiveTerm}.`);
  };

  const handleMoveCol = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= cols.length) return;
    const copy = [...cols];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    dbStore.updateAssessmentColumns(copy, effectiveTerm);
    setCols(dbStore.getAssessmentColumns(effectiveTerm));
    if (onChanged) onChanged();
  };

  const handleRecalculate = () => {
    const scopedClassIds =
      applyScope === 'single' && targetClassId > 0
        ? [targetClassId]
        : applyScope === 'range' && selectedRangeClassIds.length > 0
        ? selectedRangeClassIds
        : isRestrictedSubset
        ? classesList.map((c) => c.class_id)
        : undefined;
    const count = dbStore.recalculateAllSubjectMarksFromCriteria(activeTerm, scopedClassIds);
    notify(
      count > 0
        ? `Updated ${count} saved mark record(s) for ${scopeSummaryLabel}.`
        : `Rule saved for ${scopeSummaryLabel}. New marks will follow this rule automatically.`
    );
  };

  const handleResetCriteria = () => {
    if (applyScope === 'single' && targetClassId > 0) {
      const next = dbStore.resetMarksCalculationCriteria({ classId: targetClassId });
      setCriteria(next);
      setHasCustomClassRule(false);
      notify(`${targetClassLabel} now follows the school default rule.`);
      return;
    }

    setPendingConfirm({
      title: 'Reset Marks Calculation Rules',
      description: isRestrictedSubset
        ? `This clears custom rules on your ${classesList.length} classes so they follow the school default.`
        : 'This restores the default school calculation rules and clears per-class custom rules.',
      confirmLabel: 'Reset Rules',
      action: () => {
        const next = dbStore.resetMarksCalculationCriteria(
          isRestrictedSubset
            ? { applyToAll: true, targetClassIds: classesList.map((c) => c.class_id) }
            : { applyToAll: true }
        );
        setCriteria(next);
        setHasCustomClassRule(false);
        notify('Restored default marks calculation rules.');
      },
    });
  };

  const toggleRangeClass = (cid: number) => {
    setSelectedRangeClassIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    );
  };

  // Sample interactive test calculation
  const numericSampleEntered = Number(sampleEnteredScore);
  const validSampleEntered = Number.isFinite(numericSampleEntered)
    ? Math.max(0, Math.min(effectiveEnteredMax, numericSampleEntered))
    : 0;
  const sampleReportValue =
    criteria.score_scale_mode === 'raw'
      ? validSampleEntered
      : convertScoreBetweenScales(validSampleEntered, effectiveEnteredMax, effectiveReportMax);
  const samplePercentEquiv =
    effectiveEnteredMax > 0 ? Math.round((validSampleEntered / effectiveEnteredMax) * 100) : 0;
  const sampleEczGrade = getEczGradeDescriptor(samplePercentEquiv);

  const endTermCol = cols.find(isEndOfTermColumn);

  const containerCls = isDark
    ? 'bg-slate-900 border border-slate-700 text-slate-100 rounded-xl p-4 sm:p-5 space-y-4 text-xs'
    : 'bg-white border border-slate-200 text-slate-800 rounded-xl p-4 sm:p-5 space-y-4 text-xs';

  const dividerCls = isDark ? 'border-slate-800' : 'border-slate-200';
  const mutedCls = isDark ? 'text-slate-400' : 'text-slate-500';
  const subtleSurfaceCls = isDark
    ? 'bg-slate-800/60 border border-slate-700/80'
    : 'bg-slate-50 border border-slate-200';

  const inputCls = isDark
    ? 'px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-600 text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 tabular-nums'
    : 'px-2.5 py-1.5 text-xs bg-white border border-slate-300 text-slate-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums';

  const segBtnCls = (active: boolean) =>
    `px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
      active
        ? 'bg-indigo-600 text-white shadow-2xs'
        : isDark
        ? 'text-slate-300 hover:text-white hover:bg-slate-700/60'
        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
    }`;

  return (
    <div className={containerCls}>
      {/* Compact Header */}
      <div className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b ${dividerCls}`}>
        <div>
          <h4 className={`font-semibold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
            ECZ Marks Conversion &amp; Report Setup
          </h4>
          <p className={`text-[11px] ${mutedCls}`}>
            {effectiveTerm} · Simple entered vs. report card scale &amp; class scope
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRecalculate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
            title="Apply current conversion rule to saved marks in the selected scope"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Recalculate Marks</span>
          </button>
          <button
            type="button"
            onClick={handleResetCriteria}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition-colors ${
              isDark
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {applyScope === 'single' && hasCustomClassRule ? 'Use School Default' : 'Reset'}
            </span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-lg cursor-pointer ${
                isDark
                  ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="Close panel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Class Scope Strip: Single Class | Range of Classes | All Classes */}
      {classesList.length > 0 && (
        <div className={`p-3 rounded-lg space-y-2.5 ${subtleSurfaceCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[11px] font-semibold uppercase tracking-wide ${mutedCls}`}>
                Applies To:
              </span>
              <div
                className={`inline-flex items-center gap-1 p-0.5 rounded-lg ${
                  isDark ? 'bg-slate-900' : 'bg-slate-200/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setApplyScope('single')}
                  className={segBtnCls(applyScope === 'single')}
                >
                  Single Class
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setApplyScope('range');
                    if (selectedRangeClassIds.length === 0 && classesList.length > 0) {
                      applyClassRange(rangeFromId || classesList[0].class_id, rangeToId || classesList[classesList.length - 1].class_id);
                    }
                  }}
                  className={segBtnCls(applyScope === 'range')}
                >
                  Range of Classes
                </button>
                <button
                  type="button"
                  onClick={() => setApplyScope('all')}
                  className={segBtnCls(applyScope === 'all')}
                >
                  {isRestrictedSubset ? 'All My Classes' : 'All Classes'}
                </button>
              </div>

              {applyScope === 'single' && (
                <select
                  value={targetClassId}
                  onChange={(e) => setTargetClassId(Number(e.target.value))}
                  className={`${inputCls} font-semibold`}
                  aria-label="Target class for marks rules"
                >
                  {classesList.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name} {c.section}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className={`text-[11px] ${mutedCls}`}>
              {applyScope === 'single' ? (
                hasCustomClassRule ? (
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    Custom rule for {targetClassLabel}
                  </span>
                ) : (
                  <span>Changes apply only to {targetClassLabel}</span>
                )
              ) : applyScope === 'range' ? (
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {selectedRangeClassIds.length}{' '}
                  {selectedRangeClassIds.length === 1 ? 'class' : 'classes'} in range
                </span>
              ) : (
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  {isRestrictedSubset
                    ? `Updates all ${classesList.length} classes in your section`
                    : 'Updates school-wide default for all classes'}
                </span>
              )}
            </div>
          </div>

          {applyScope === 'range' && (
            <div className="space-y-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <span className={`font-medium ${mutedCls}`}>From Class:</span>
                  <select
                    value={rangeFromId}
                    onChange={(e) => applyClassRange(Number(e.target.value), rangeToId)}
                    className={`${inputCls} font-semibold`}
                  >
                    {classesList.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} {c.section}
                      </option>
                    ))}
                  </select>
                </label>

                <span className={mutedCls}>to</span>

                <label className="inline-flex items-center gap-1.5 text-xs">
                  <span className={`font-medium ${mutedCls}`}>To Class:</span>
                  <select
                    value={rangeToId}
                    onChange={(e) => applyClassRange(rangeFromId, Number(e.target.value))}
                    className={`${inputCls} font-semibold`}
                  >
                    {classesList.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} {c.section}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => setSelectedRangeClassIds(classesList.map((c) => c.class_id))}
                  className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer border ${
                    isDark
                      ? 'bg-slate-800 border-slate-600 text-slate-200 hover:bg-slate-700'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Select All
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {classesList.map((c) => {
                  const checked = selectedRangeClassIds.includes(c.class_id);
                  return (
                    <button
                      key={c.class_id}
                      type="button"
                      onClick={() => toggleRangeClass(c.class_id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : isDark
                          ? 'bg-slate-800 text-slate-300 border-slate-600 hover:border-slate-500'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {checked ? '✓ ' : ''}
                      {c.class_name} {c.section}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Notice */}
      {statusMsg && (
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium ${
            isDark
              ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Segmented Section Tabs */}
      <div
        className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-lg ${
          isDark ? 'bg-slate-800' : 'bg-slate-100'
        }`}
        role="tablist"
        aria-label="Marks criteria sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rules'}
          onClick={() => setActiveTab('rules')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            activeTab === 'rules'
              ? isDark
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-900 shadow-xs'
              : isDark
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          <span>Marks Conversion &amp; ECZ Rule</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tests'}
          onClick={() => setActiveTab('tests')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            activeTab === 'tests'
              ? isDark
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-900 shadow-xs'
              : isDark
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ListChecks className="w-3.5 h-3.5" />
          <span className="tabular-nums">Tests Written ({cols.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'layout'}
          onClick={() => setActiveTab('layout')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            activeTab === 'layout'
              ? isDark
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-900 shadow-xs'
              : isDark
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <LayoutTemplate className="w-3.5 h-3.5" />
          <span>Report Columns &amp; Rows</span>
        </button>
      </div>

      {/* TAB 1: SIMPLE ECZ CONVERSION RULE */}
      {activeTab === 'rules' && (
        <div className="space-y-4">
          {/* 1. ECZ Standard Quick Profiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {(
              [
                {
                  id: 'ecz_primary_150' as const,
                  title: 'ECZ Primary (Grades 1–7)',
                  sub: 'Shows /150 per subject · Best 6 (/900)',
                },
                {
                  id: 'ecz_secondary_100' as const,
                  title: 'ECZ Secondary (Grades 8–12)',
                  sub: 'Shows 100% · ECZ Grade 1–9 · Best 6',
                },
                {
                  id: 'ecz_raw_exact' as const,
                  title: 'Exact Marks As Entered',
                  sub: 'No conversion · keeps raw entered score',
                },
                {
                  id: 'custom_conversion' as const,
                  title: 'Custom Conversion (X → Y)',
                  sub: 'Convert Entered /X → Report Card /Y',
                },
              ]
            ).map((preset) => {
              const isSelected = activeEczProfile === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectEczProfile(preset.id)}
                  className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? isDark
                        ? 'bg-emerald-950/50 border-emerald-500 text-white'
                        : 'bg-emerald-50 border-emerald-600 text-slate-900'
                      : isDark
                      ? 'bg-slate-800/40 border-slate-700 text-slate-200 hover:border-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="font-semibold text-xs leading-snug">{preset.title}</div>
                  <div className={`text-[11px] mt-0.5 ${mutedCls}`}>{preset.sub}</div>
                </button>
              );
            })}
          </div>

          {/* 2. Simple Conversion Box: Marks Entered Out Of vs Marks Shown On Report Card */}
          <div className={`rounded-xl p-4 space-y-4 ${subtleSurfaceCls}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h5 className={`font-semibold text-xs ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Marks Entered vs. Shown on Report Card
                </h5>
                <p className={`text-[11px] mt-0.5 ${mutedCls}`}>
                  Set what teachers enter marks out of, and what the report card displays (following ECZ standards).
                </p>
              </div>
              {endTermCol && endTermCol.max_marks !== effectiveEnteredMax && criteria.score_scale_mode !== 'raw' && (
                <button
                  type="button"
                  onClick={() => {
                    dbStore.updateAssessmentColumn(
                      endTermCol.id,
                      { max_marks: effectiveEnteredMax },
                      effectiveTerm
                    );
                    setCols(dbStore.getAssessmentColumns(effectiveTerm));
                    notify(`Updated "${endTermCol.label}" paper max to /${effectiveEnteredMax} for ${effectiveTerm}.`);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                    isDark
                      ? 'bg-indigo-950/60 border-indigo-700 text-indigo-200 hover:bg-indigo-900/70'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                  }`}
                >
                  Sync {endTermCol.label} Paper Max → /{effectiveEnteredMax}
                </button>
              )}
            </div>

            {criteria.score_scale_mode === 'raw' ? (
              <div
                className={`p-3 rounded-lg border text-xs ${
                  isDark
                    ? 'bg-slate-900/60 border-slate-700 text-slate-200'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <strong>Exact Marks Mode Active:</strong> Every mark entered by a teacher is printed directly on the report card without scaling or conversion.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                <div className="lg:col-span-7 flex flex-wrap items-center gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className={`text-[11px] font-medium ${mutedCls}`}>Marks Entered Out Of</span>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={effectiveEnteredMax}
                      onChange={(e) =>
                        handleApplyConversionScale(
                          Number(e.target.value),
                          effectiveReportMax
                        )
                      }
                      className={`${inputCls} w-28 text-center font-bold text-sm`}
                    />
                  </label>

                  <span className={`pt-4 text-base font-bold ${mutedCls}`} aria-hidden="true">
                    →
                  </span>

                  <label className="flex flex-col gap-1">
                    <span className={`text-[11px] font-medium ${mutedCls}`}>
                      Shown on Report Card Out Of
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={effectiveReportMax}
                      onChange={(e) =>
                        handleApplyConversionScale(
                          effectiveEnteredMax,
                          Number(e.target.value)
                        )
                      }
                      className={`${inputCls} w-28 text-center font-bold text-sm`}
                    />
                  </label>

                  <div className="flex flex-col gap-1 pt-0.5">
                    <span className={`text-[11px] font-medium ${mutedCls}`}>Quick Scales</span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: '50 → 100', e: 50, r: 100 },
                        { label: '60 → 100', e: 60, r: 100 },
                        { label: '100 → 150 (ECZ G1–7)', e: 100, r: 150 },
                        { label: '150 → 100 (ECZ G8–12)', e: 150, r: 100 },
                      ].map((q) => {
                        const isQActive =
                          effectiveEnteredMax === q.e && effectiveReportMax === q.r;
                        return (
                          <button
                            key={q.label}
                            type="button"
                            onClick={() => handleApplyConversionScale(q.e, q.r)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer tabular-nums ${
                              isQActive
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : isDark
                                ? 'bg-slate-800 border-slate-600 text-slate-200 hover:bg-slate-700'
                                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {q.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* ECZ Report Total Basis */}
                <div className="lg:col-span-5">
                  <label
                    className={`block font-semibold text-xs mb-1 ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    ECZ Report Total Calculation
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={criteria.total_basis}
                      onChange={(e) =>
                        handleCriteriaUpdate({ total_basis: e.target.value as ReportTotalBasis })
                      }
                      className={`${inputCls} flex-1`}
                    >
                      <option value="best_n">Best Subjects Only (ECZ Standard = 6)</option>
                      <option value="all_subjects">All Enrolled Subjects</option>
                    </select>
                    {criteria.total_basis === 'best_n' && (
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={criteria.best_subjects_count}
                        onChange={(e) =>
                          handleCriteriaUpdate({ best_subjects_count: Number(e.target.value) })
                        }
                        className={`${inputCls} w-14 text-center font-semibold`}
                        title="Number of best subjects counted toward total"
                      />
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Interactive Live Conversion Check */}
            <div
              className={`rounded-lg px-3.5 py-2.5 border flex flex-wrap items-center justify-between gap-3 ${
                isDark ? 'bg-slate-900/60 border-slate-700' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={`font-semibold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
                  Test Conversion:
                </span>
                <span className={mutedCls}>If teacher enters</span>
                <input
                  type="number"
                  min={0}
                  max={effectiveEnteredMax}
                  value={sampleEnteredScore}
                  onChange={(e) => setSampleEnteredScore(e.target.value)}
                  className={`${inputCls} w-16 text-center font-bold`}
                  aria-label="Sample entered mark"
                />
                <span className={mutedCls}>/ {effectiveEnteredMax}</span>
                <span aria-hidden="true">→</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  Report Card:{' '}
                  {criteria.score_scale_mode === 'raw'
                    ? `${sampleReportValue}`
                    : `${sampleReportValue} / ${effectiveReportMax}`}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                    isDark ? 'bg-indigo-950/70 text-indigo-300' : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  ECZ Grade {sampleEczGrade.grade} · {sampleEczGrade.label}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowAdvancedFormula((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                  isDark
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>CA Weighting &amp; Formula</span>
                {showAdvancedFormula ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>

          {/* 3. Collapsible Advanced Weighting & Formula Options */}
          {showAdvancedFormula && (
            <div className={`rounded-xl p-4 space-y-4 ${subtleSurfaceCls}`}>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className={`font-semibold text-xs ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    How Class Tests Combine with End-of-Term Exam
                  </label>
                  <div
                    className={`inline-flex flex-wrap items-center gap-1 p-0.5 rounded-lg ${
                      isDark ? 'bg-slate-900' : 'bg-slate-200/70'
                    }`}
                  >
                    {(
                      [
                        { id: 'weighted_ca_eot', label: 'Tests % + Exam %' },
                        { id: 'direct_sum', label: 'Add All Raw Marks' },
                        { id: 'end_of_term_only', label: 'Exam Only (100%)' },
                      ] as { id: FinalMarkFormula; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleCriteriaUpdate({ final_formula: opt.id })}
                        className={segBtnCls(criteria.final_formula === opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {criteria.final_formula === 'weighted_ca_eot' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs">
                        <span className={mutedCls}>Class Tests:</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={criteria.ca_weight_pct}
                          onChange={(e) => {
                            const ca = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                            handleCriteriaUpdate({ ca_weight_pct: ca, eot_weight_pct: 100 - ca });
                          }}
                          className={`${inputCls} w-14 text-center font-semibold`}
                        />
                        <span>%</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-xs">
                        <span className={mutedCls}>Exam:</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={criteria.eot_weight_pct}
                          onChange={(e) => {
                            const eot = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                            handleCriteriaUpdate({ eot_weight_pct: eot, ca_weight_pct: 100 - eot });
                          }}
                          className={`${inputCls} w-14 text-center font-semibold`}
                        />
                        <span>%</span>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        [40, 60],
                        [30, 70],
                        [20, 80],
                        [50, 50],
                      ].map(([caW, eotW]) => {
                        const isSplitActive =
                          criteria.ca_weight_pct === caW && criteria.eot_weight_pct === eotW;
                        return (
                          <button
                            key={`${caW}-${eotW}`}
                            type="button"
                            onClick={() =>
                              handleCriteriaUpdate({ ca_weight_pct: caW, eot_weight_pct: eotW })
                            }
                            className={`px-2 py-1 rounded text-[11px] font-semibold tabular-nums cursor-pointer border ${
                              isSplitActive
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : isDark
                                ? 'bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {caW}/{eotW}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className={`grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t ${dividerCls}`}>
                <div className={criteria.final_formula === 'end_of_term_only' ? 'opacity-50' : ''}>
                  <label className={`block font-semibold text-xs mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    How Class Tests Add Up
                  </label>
                  <select
                    value={criteria.ca_mode}
                    disabled={criteria.final_formula === 'end_of_term_only'}
                    onChange={(e) =>
                      handleCriteriaUpdate({ ca_mode: e.target.value as CaCalculationMode })
                    }
                    className={`${inputCls} w-full`}
                  >
                    <option value="weighted_sum">Add marks together (16/20 + 14/20 = 30/40)</option>
                    <option value="equal_average">Average each test equally (%)</option>
                    <option value="best_n">Count highest tests only</option>
                    <option value="custom_weights">Custom % weight per test</option>
                  </select>
                  {criteria.ca_mode === 'best_n' && criteria.final_formula !== 'end_of_term_only' && (
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`text-[11px] ${mutedCls}`}>Best tests to keep:</span>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={criteria.ca_best_n}
                        onChange={(e) => handleCriteriaUpdate({ ca_best_n: Number(e.target.value) })}
                        className={`${inputCls} w-14 text-center py-1`}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className={`block font-semibold text-xs mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Internal Scale Mode
                  </label>
                  <select
                    value={criteria.score_scale_mode || 'auto'}
                    onChange={(e) =>
                      handleCriteriaUpdate({ score_scale_mode: e.target.value as ScoreScaleMode })
                    }
                    className={`${inputCls} w-full`}
                  >
                    <option value="auto">Automatic (Primary /150, Secondary %)</option>
                    <option value="percent_to_150">ECZ Primary (Percent → /150)</option>
                    <option value="150_to_percent">ECZ Secondary (/150 → Percent %)</option>
                    <option value="custom_scale">
                      Custom Scale (/{effectiveEnteredMax} → /{effectiveReportMax})
                    </option>
                    <option value="raw">Raw Marks As Entered (no conversion)</option>
                  </select>
                </div>
              </div>

              {/* Multi-test walkthrough & % <-> 150 reference */}
              <div
                className={`rounded-lg px-3.5 py-2.5 border flex flex-col gap-2 ${
                  isDark ? 'bg-slate-900/50 border-slate-700' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px]">
                    <span className="font-semibold">Walkthrough: </span>
                    <span className={mutedCls}>
                      {exampleWalkthrough.sampleInputs
                        .map((item) => `${item.label} ${item.score}/${item.maxMarks}`)
                        .join(' · ')}{' '}
                      → <strong>{exampleWalkthrough.displayResultLabel}</strong>
                      {exampleWalkthrough.scaleExplanation ? ` (${exampleWalkthrough.scaleExplanation})` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowConverter((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                      isDark
                        ? 'bg-slate-800 border-slate-600 text-slate-200'
                        : 'bg-slate-50 border-slate-300 text-slate-700'
                    }`}
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    <span>% ↔ 150 Table</span>
                  </button>
                </div>

                {showConverter && (
                  <div className={`pt-2 border-t ${dividerCls} flex flex-wrap items-center gap-3`}>
                    <label className="inline-flex items-center gap-1.5 text-xs">
                      <span className={mutedCls}>%:</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={converterPct}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setConverterPct(raw);
                          if (raw === '') setConverter150('');
                          else {
                            const num = Math.max(0, Math.min(100, Number(raw)));
                            if (Number.isFinite(num)) setConverter150(String(convertPercentTo150(num)));
                          }
                        }}
                        className={`${inputCls} w-20 font-semibold`}
                      />
                    </label>
                    <span className={mutedCls}>=</span>
                    <label className="inline-flex items-center gap-1.5 text-xs">
                      <span className={mutedCls}>/150:</span>
                      <input
                        type="number"
                        min={0}
                        max={150}
                        step="1"
                        value={converter150}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setConverter150(raw);
                          if (raw === '') setConverterPct('');
                          else {
                            const num = Math.max(0, Math.min(150, Number(raw)));
                            if (Number.isFinite(num)) setConverterPct(String(convert150ToPercent(num)));
                          }
                        }}
                        className={`${inputCls} w-20 font-semibold`}
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TESTS WRITTEN */}
      {activeTab === 'tests' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h5 className={`text-xs font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                Tests &amp; Exams Written in {effectiveTerm}
              </h5>
              <p className={`text-[11px] ${mutedCls}`}>
                Add, rename, or remove tests depending on what pupils wrote this term.
              </p>
            </div>
            {cols.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setPendingConfirm({
                    title: `Remove All Tests for ${effectiveTerm}`,
                    description: `This removes all ${cols.length} configured test/exam columns for ${effectiveTerm}. You will need to add them again if needed.`,
                    confirmLabel: 'Remove All Tests',
                    action: () => {
                      dbStore.updateAssessmentColumns([], effectiveTerm);
                      setCols([]);
                      notify(`Cleared all tests for ${effectiveTerm}.`);
                    },
                  })
                }
                className="text-xs font-medium text-rose-500 hover:text-rose-600 underline cursor-pointer"
              >
                Remove All Tests
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-xs font-medium mr-1 ${mutedCls}`}>Quick add:</span>
            {[
              { label: 'TEST 1', max: 20, cat: 'ca' as const },
              { label: 'TEST 2', max: 20, cat: 'ca' as const },
              { label: 'TEST 3', max: 20, cat: 'ca' as const },
              { label: 'MIDTERM', max: 30, cat: 'ca' as const },
              { label: 'QUIZ', max: 10, cat: 'ca' as const },
              { label: 'PROJECT', max: 10, cat: 'ca' as const },
              { label: 'END OF TERM', max: 150, cat: 'end_of_term' as const },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleQuickAddRow(item.label, item.max, item.cat)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer border transition-colors tabular-nums ${
                  item.cat === 'end_of_term'
                    ? isDark
                      ? 'bg-emerald-950/60 hover:bg-emerald-900 text-emerald-200 border-emerald-700'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                    : isDark
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                + {item.label} ({item.max})
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {cols.length === 0 ? (
              <div
                className={`p-4 rounded-lg border border-dashed text-center text-xs ${
                  isDark ? 'border-slate-700 text-slate-400' : 'border-slate-300 text-slate-500'
                }`}
              >
                No tests added yet for <strong>{effectiveTerm}</strong>. Click a Quick Add button above or add a custom test below.
              </div>
            ) : (
              cols.map((col, idx) => {
                const isEot = isEndOfTermColumn(col);
                return (
                  <div
                    key={col.id}
                    className={`flex flex-wrap items-center gap-2 p-2.5 rounded-lg border ${
                      isDark ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleMoveCol(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 opacity-60 hover:opacity-100 disabled:opacity-20 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveCol(idx, 1)}
                        disabled={idx === cols.length - 1}
                        className="p-1 opacity-60 hover:opacity-100 disabled:opacity-20 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={col.label}
                      onChange={(e) => {
                        dbStore.updateAssessmentColumn(col.id, { label: e.target.value }, effectiveTerm);
                        setCols(dbStore.getAssessmentColumns(effectiveTerm));
                        if (onChanged) onChanged();
                      }}
                      className={`${inputCls} flex-1 min-w-[140px] font-semibold`}
                      aria-label="Test name"
                    />

                    <select
                      value={isEot ? 'end_of_term' : 'ca'}
                      onChange={(e) => {
                        dbStore.updateAssessmentColumn(
                          col.id,
                          { category: e.target.value as 'ca' | 'end_of_term' },
                          effectiveTerm
                        );
                        setCols(dbStore.getAssessmentColumns(effectiveTerm));
                        if (onChanged) onChanged();
                      }}
                      className={inputCls}
                      title="Test type"
                    >
                      <option value="ca">Class Test (C.A)</option>
                      <option value="end_of_term">End of Term Exam</option>
                    </select>

                    <label className="flex items-center gap-1.5">
                      <span className={`text-[11px] ${mutedCls}`}>Out of</span>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={col.max_marks}
                        onChange={(e) => {
                          dbStore.updateAssessmentColumn(
                            col.id,
                            { max_marks: Number(e.target.value) },
                            effectiveTerm
                          );
                          setCols(dbStore.getAssessmentColumns(effectiveTerm));
                          if (onChanged) onChanged();
                        }}
                        className={`${inputCls} w-16 text-center`}
                        title="Maximum possible marks"
                      />
                    </label>

                    {criteria.ca_mode === 'custom_weights' && !isEot && (
                      <label className="flex items-center gap-1.5">
                        <span className={`text-[11px] ${mutedCls}`}>Weight %</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={col.weight_pct ?? col.max_marks}
                          onChange={(e) => {
                            dbStore.updateAssessmentColumn(
                              col.id,
                              { weight_pct: Number(e.target.value) },
                              effectiveTerm
                            );
                            setCols(dbStore.getAssessmentColumns(effectiveTerm));
                            if (onChanged) onChanged();
                          }}
                          className={`${inputCls} w-16 text-center`}
                          title="Weight percentage"
                        />
                      </label>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        dbStore.removeAssessmentColumn(col.id, effectiveTerm);
                        setCols(dbStore.getAssessmentColumns(effectiveTerm));
                        notify(`Removed "${col.label}" from ${effectiveTerm}.`);
                      }}
                      className="p-1.5 text-rose-500 hover:text-rose-600 cursor-pointer"
                      title={`Remove ${col.label}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className={`flex flex-wrap items-center gap-2 pt-3 border-t ${dividerCls}`}>
            <input
              type="text"
              placeholder="Custom test name (e.g. Lab Practical)"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddRow();
                }
              }}
              className={`${inputCls} flex-1 min-w-[170px]`}
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as 'ca' | 'end_of_term')}
              className={inputCls}
            >
              <option value="ca">Class Test (C.A)</option>
              <option value="end_of_term">End of Term Exam</option>
            </select>
            <label className="flex items-center gap-1.5">
              <span className={`text-[11px] ${mutedCls}`}>Out of:</span>
              <input
                type="number"
                min={1}
                max={200}
                value={newMax}
                onChange={(e) => setNewMax(Number(e.target.value))}
                className={`${inputCls} w-16 text-center`}
              />
            </label>
            {criteria.ca_mode === 'custom_weights' && newCategory === 'ca' && (
              <label className="flex items-center gap-1.5">
                <span className={`text-[11px] ${mutedCls}`}>Weight %:</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newWeight}
                  onChange={(e) => setNewWeight(Number(e.target.value))}
                  className={`${inputCls} w-16 text-center`}
                />
              </label>
            )}
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Test</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: REPORT CARD COLUMNS & ROWS */}
      {activeTab === 'layout' && (
        <div className="space-y-5">
          {/* Score Columns */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h5 className={`text-xs font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                  Score Columns on Report Card ({effectiveTerm} · {scopeSummaryLabel})
                </h5>
                <p className={`text-[11px] ${mutedCls}`}>
                  Reorder, rename, or remove columns shown on report cards for {scopeSummaryLabel} only.
                </p>
              </div>
              <div className="flex items-center gap-3">
                {reportCols.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPendingConfirm({
                        title: `Remove All Report Columns (${effectiveTerm})`,
                        description: `This removes all ${reportCols.length} score columns from the report card layout for ${scopeSummaryLabel} in ${effectiveTerm}.`,
                        confirmLabel: 'Remove All Columns',
                        action: () => {
                          applyScopedReportMutation((cid) => dbStore.setReportCardColumns([], effectiveTerm, cid));
                          notify(`Removed all score columns for ${scopeSummaryLabel} (${effectiveTerm}).`);
                        },
                      })
                    }
                    className="text-xs font-medium text-rose-500 hover:text-rose-600 underline cursor-pointer"
                  >
                    Remove All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setPendingConfirm({
                      title: `Restore Default Columns (${effectiveTerm})`,
                      description: `This resets the report card column layout for ${scopeSummaryLabel} in ${effectiveTerm} back to the school defaults.`,
                      confirmLabel: 'Restore Columns',
                      action: () => {
                        applyScopedReportMutation((cid) => dbStore.restoreDefaultReportCardColumns(effectiveTerm, cid));
                        notify(`Restored default report card columns for ${scopeSummaryLabel} (${effectiveTerm}).`);
                      },
                    })
                  }
                  className="text-xs font-medium text-indigo-500 hover:text-indigo-400 underline cursor-pointer"
                >
                  Restore Defaults
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {reportCols.length === 0 ? (
                <span className={`text-xs italic ${mutedCls}`}>
                  No score columns currently shown for {scopeSummaryLabel} in {effectiveTerm}. Add columns below.
                </span>
              ) : (
                reportCols.map((rCol, rIdx) => {
                  const isRenaming = renamingColId === rCol.id;
                  return (
                    <div
                      key={rCol.id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                        isDark
                          ? 'bg-slate-800 border-slate-600 text-slate-100'
                          : 'bg-slate-50 border-slate-300 text-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={rIdx === 0}
                        onClick={() => {
                          const copy = [...reportCols];
                          const [moved] = copy.splice(rIdx, 1);
                          copy.splice(rIdx - 1, 0, moved);
                          applyScopedReportMutation((cid) => dbStore.setReportCardColumns(copy, effectiveTerm, cid));
                        }}
                        className="opacity-60 hover:opacity-100 disabled:opacity-20 cursor-pointer"
                        title="Move column left"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>

                      {isRenaming ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (renamingColValue.trim()) {
                              applyScopedReportMutation((cid) =>
                                dbStore.renameReportCardColumn(rCol.id, renamingColValue, effectiveTerm, cid)
                              );
                              setCols(dbStore.getAssessmentColumns(effectiveTerm));
                              notify(`Renamed column to "${renamingColValue.trim().toUpperCase()}" for ${scopeSummaryLabel}.`);
                            }
                            setRenamingColId(null);
                          }}
                          className="inline-flex items-center gap-1"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={renamingColValue}
                            onChange={(e) => setRenamingColValue(e.target.value)}
                            className={`${inputCls} w-32 py-0.5 px-2 text-xs font-semibold uppercase`}
                          />
                          <button
                            type="submit"
                            className="text-emerald-600 hover:text-emerald-500 cursor-pointer"
                            title="Save column name"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingColId(null)}
                            className="text-slate-400 hover:text-slate-600 cursor-pointer"
                            title="Cancel rename"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      ) : (
                        <>
                          <span>{rCol.label}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingColId(rCol.id);
                              setRenamingColValue(rCol.label);
                            }}
                            className="text-indigo-500 hover:text-indigo-400 cursor-pointer"
                            title={`Rename ${rCol.label}`}
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={rIdx === reportCols.length - 1}
                        onClick={() => {
                          const copy = [...reportCols];
                          const [moved] = copy.splice(rIdx, 1);
                          copy.splice(rIdx + 1, 0, moved);
                          applyScopedReportMutation((cid) => dbStore.setReportCardColumns(copy, effectiveTerm, cid));
                        }}
                        className="opacity-60 hover:opacity-100 disabled:opacity-20 cursor-pointer"
                        title="Move column right"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          applyScopedReportMutation((cid) => dbStore.removeReportCardColumn(rCol.id, effectiveTerm, cid));
                          notify(`Removed "${rCol.label}" column for ${scopeSummaryLabel} (${effectiveTerm}).`);
                        }}
                        className="text-rose-500 hover:text-rose-600 cursor-pointer"
                        title={`Remove ${rCol.label}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`text-xs font-medium mr-1 ${mutedCls}`}>Add column:</span>
              {!reportCols.some((c) => c.kind === 'ca_summary') && (
                <button
                  type="button"
                  onClick={() => {
                    applyScopedReportMutation((cid) =>
                      dbStore.addReportCardColumn(
                        { id: '__ca__', label: 'CONTINUOUS ASSESSMENT', kind: 'ca_summary' },
                        effectiveTerm,
                        cid
                      )
                    );
                    notify(`Added CONTINUOUS ASSESSMENT column for ${scopeSummaryLabel} (${effectiveTerm}).`);
                  }}
                  className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-medium cursor-pointer"
                >
                  + CONTINUOUS ASSESSMENT
                </button>
              )}
              {[
                { label: 'TEST 1', max: 20, cat: 'ca' as const },
                { label: 'TEST 2', max: 20, cat: 'ca' as const },
                { label: 'TEST 3', max: 20, cat: 'ca' as const },
                { label: 'MIDTERM', max: 30, cat: 'ca' as const },
              ]
                .filter((p) => !reportCols.some((rc) => rc.label.toUpperCase() === p.label))
                .map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      applyScopedReportMutation((cid) =>
                        dbStore.ensureTestColumnAndAddToReport(p.label, p.max, p.cat, effectiveTerm, cid)
                      );
                      setCols(dbStore.getAssessmentColumns(effectiveTerm));
                      notify(`Added ${p.label} column for ${scopeSummaryLabel} (${effectiveTerm}).`);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer border ${
                      isDark
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                        : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                    }`}
                  >
                    + {p.label}
                  </button>
                ))}
              {cols
                .filter(
                  (ac) =>
                    !isEndOfTermColumn(ac) &&
                    !reportCols.some(
                      (rc) =>
                        rc.col_id === ac.id ||
                        rc.id === ac.id ||
                        rc.label.toUpperCase() === ac.label.toUpperCase()
                    )
                )
                .map((ac) => (
                  <button
                    key={ac.id}
                    type="button"
                    onClick={() => {
                      applyScopedReportMutation((cid) =>
                        dbStore.addReportCardColumn(
                          { id: ac.id, label: ac.label, kind: 'assessment', col_id: ac.id },
                          effectiveTerm,
                          cid
                        )
                      );
                      notify(`Added ${ac.label} column for ${scopeSummaryLabel} (${effectiveTerm}).`);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer border ${
                      isDark
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                        : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                    }`}
                  >
                    + {ac.label}
                  </button>
                ))}
              {!reportCols.some((c) => c.kind === 'eot_summary') && (
                <button
                  type="button"
                  onClick={() => {
                    applyScopedReportMutation((cid) =>
                      dbStore.addReportCardColumn(
                        { id: '__eot__', label: 'END OF TERM', kind: 'eot_summary' },
                        effectiveTerm,
                        cid
                      )
                    );
                    notify(`Added END OF TERM column for ${scopeSummaryLabel} (${effectiveTerm}).`);
                  }}
                  className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium cursor-pointer"
                >
                  + END OF TERM
                </button>
              )}
            </div>
          </div>

          {/* Rows Shown */}
          <div className={`pt-4 border-t ${dividerCls} space-y-2.5`}>
            <h5 className={`text-xs font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
              Rows Shown on Report Card ({scopeSummaryLabel})
            </h5>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium">
              <input
                type="checkbox"
                checked={criteria.show_assessment_rows_on_report}
                onChange={(e) =>
                  handleCriteriaUpdate(
                    { show_assessment_rows_on_report: e.target.checked },
                    e.target.checked
                      ? `Individual test rows (Test 1, Test 2, etc.) enabled for ${scopeSummaryLabel}.`
                      : `Only selected report card columns will show for ${scopeSummaryLabel}.`
                  )
                }
                className="w-4 h-4 rounded text-indigo-600"
              />
              <span>Show individual class tests (Test 1, Test 2) under each subject</span>
            </label>

            {criteria.show_assessment_rows_on_report && (
              <label className={`flex items-center gap-2.5 cursor-pointer text-xs pl-6 ${mutedCls}`}>
                <input
                  type="checkbox"
                  checked={criteria.include_eot_in_report_rows}
                  onChange={(e) =>
                    handleCriteriaUpdate({ include_eot_in_report_rows: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span>Also show End of Term row under each subject</span>
              </label>
            )}

            <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium">
              <input
                type="checkbox"
                checked={termRowsCfg.show_total_row}
                onChange={(e) => {
                  applyScopedReportMutation((cid) =>
                    dbStore.setShowTotalRowForTerm(effectiveTerm, e.target.checked, cid)
                  );
                  notify(
                    e.target.checked
                      ? `TOTAL row turned on for ${scopeSummaryLabel} (${effectiveTerm}).`
                      : `TOTAL row hidden for ${scopeSummaryLabel} (${effectiveTerm}).`
                  );
                }}
                className="w-4 h-4 rounded text-indigo-600"
              />
              <span>Show TOTAL summary row at the bottom of the report card</span>
            </label>
          </div>

          {/* Extra Subject or Custom Rows */}
          <div className={`pt-4 border-t ${dividerCls} space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className={`text-xs font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                Extra Subject or Test Rows ({effectiveTerm} · {scopeSummaryLabel})
              </h5>
              {(termRowsCfg.excluded_subjects.length > 0 ||
                termRowsCfg.extra_subjects.length > 0 ||
                !termRowsCfg.show_total_row) && (
                <button
                  type="button"
                  onClick={() =>
                    setPendingConfirm({
                      title: `Restore Default Subject Rows (${effectiveTerm})`,
                      description: `This restores all default subject rows and the TOTAL row on report cards for ${scopeSummaryLabel} in ${effectiveTerm}, clearing custom row exclusions.`,
                      confirmLabel: 'Restore Rows',
                      action: () => {
                        applyScopedReportMutation((cid) => dbStore.resetTermReportRowsConfig(effectiveTerm, cid));
                        notify(`Restored default subject rows for ${scopeSummaryLabel} (${effectiveTerm}).`);
                      },
                    })
                  }
                  className="text-xs font-medium text-indigo-500 hover:text-indigo-400 underline cursor-pointer"
                >
                  Restore Defaults
                </button>
              )}
            </div>

            {termRowsCfg.excluded_subjects.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`text-xs ${mutedCls}`}>Removed for {scopeSummaryLabel}:</span>
                {termRowsCfg.excluded_subjects.map((subName) => (
                  <button
                    key={subName}
                    type="button"
                    onClick={() => {
                      applyScopedReportMutation((cid) =>
                        dbStore.addReportSubjectRowForTerm(effectiveTerm, subName, undefined, cid)
                      );
                      notify(`Restored "${subName}" row for ${scopeSummaryLabel} (${effectiveTerm}).`);
                    }}
                    className="px-2 py-1 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-medium cursor-pointer hover:bg-amber-500/25"
                  >
                    + Restore {subName}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Add subject or extra row (e.g. SPELLING)"
                value={newSubjectRow}
                onChange={(e) => setNewSubjectRow(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newSubjectRow.trim()) {
                    e.preventDefault();
                    const label = newSubjectRow.trim().toUpperCase();
                    applyScopedReportMutation((cid) =>
                      dbStore.addReportSubjectRowForTerm(effectiveTerm, label, undefined, cid)
                    );
                    setNewSubjectRow('');
                    notify(`Added "${label}" row for ${scopeSummaryLabel} (${effectiveTerm}).`);
                  }
                }}
                className={`${inputCls} flex-1 min-w-[200px]`}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSubjectRow.trim()) return;
                  const label = newSubjectRow.trim().toUpperCase();
                  applyScopedReportMutation((cid) =>
                    dbStore.addReportSubjectRowForTerm(effectiveTerm, label, undefined, cid)
                  );
                  setNewSubjectRow('');
                  notify(`Added "${label}" row for ${scopeSummaryLabel} (${effectiveTerm}).`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Concise Active Rule Footer */}
      <div className={`pt-2.5 border-t ${dividerCls} text-[11px] ${mutedCls}`}>
        <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>
          {scopeSummaryLabel}:
        </strong>{' '}
        {formatCriteriaSummary(criteria, cols)}
      </div>

      <AdminPasswordConfirmModal
        isOpen={pendingConfirm !== null}
        title={pendingConfirm?.title || 'Confirm Action'}
        description={pendingConfirm?.description || ''}
        confirmLabel={pendingConfirm?.confirmLabel || 'Confirm & Proceed'}
        onClose={() => setPendingConfirm(null)}
        onVerified={() => {
          if (pendingConfirm) {
            pendingConfirm.action();
          }
        }}
      />
    </div>
  );
};
