import React, { useEffect, useState } from 'react';
import {
  RotateCcw,
  Sliders,
  Type,
  Table as TableIcon,
  Layout,
  Maximize2,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  ArrowLeftRight,
} from 'lucide-react';
import {
  ReportCardLayoutConfig,
  ReportCardColumnConfig,
  SecondaryReportColumnConfig,
  SchoolClass,
} from '../../types';
import { dbStore } from '../../services/dbStore';
import { DEFAULT_REPORT_CARD_LAYOUT } from '../../services/reportSizing';
import { AdminPasswordConfirmModal } from '../modals/AdminPasswordConfirmModal';
import { YearTermSelector } from '../common/YearTermSelector';

interface ReportCardLayoutControlsProps {
  variant?: 'light' | 'dark';
  activeTerm?: string;
  classId?: number | null;
  availableClasses?: SchoolClass[];
  onSelectClassId?: (classId: number | null) => void;
  onChange?: (next: ReportCardLayoutConfig) => void;
}

interface SliderControlDef {
  key: keyof ReportCardLayoutConfig;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
}

const HEADER_CONTROLS: SliderControlDef[] = [
  { key: 'logoSizePx', label: 'School Crest / Logo Size', unit: 'px', min: 44, max: 140, step: 2 },
  { key: 'schoolNamePx', label: 'School Name Font', unit: 'px', min: 16, max: 40, step: 1 },
  { key: 'addressContactPx', label: 'Address & Contact Font', unit: 'px', min: 10, max: 24, step: 0.5 },
  { key: 'sectionTitlePx', label: 'Section Title Font', unit: 'px', min: 9, max: 20, step: 0.5 },
  { key: 'reportTitlePx', label: '"Report Card" Heading', unit: 'px', min: 14, max: 32, step: 1 },
];

const DETAILS_CONTROLS: SliderControlDef[] = [
  { key: 'metaFontPx', label: 'Learner Info (Name / Grade / Term)', unit: 'px', min: 10, max: 22, step: 0.5 },
  { key: 'commentsFontPx', label: 'Teacher / Head Comments & Performance', unit: 'px', min: 10, max: 22, step: 0.5 },
  { key: 'pointsFontPx', label: 'Points Line Font', unit: 'px', min: 11, max: 26, step: 0.5 },
  { key: 'noteFontPx', label: 'Bottom Note Font', unit: 'px', min: 9, max: 20, step: 0.5 },
];

const SUBJECT_TABLE_CONTROLS: SliderControlDef[] = [
  { key: 'tableWidthPct', label: 'Subjects Table Width', unit: '%', min: 65, max: 100, step: 1 },
  { key: 'tableHeaderPx', label: 'Table Header Font', unit: 'px', min: 10, max: 22, step: 0.5 },
  { key: 'subjectFontPt', label: 'Subject Names & TOTAL Font', unit: 'pt', min: 8.5, max: 20, step: 0.5 },
  { key: 'scoreFontPt', label: 'Assessment & Term Scores Font', unit: 'pt', min: 8.5, max: 20, step: 0.5 },
  { key: 'tableRowPadTopPx', label: 'Row Top Padding', unit: 'px', min: 2, max: 18, step: 1 },
  { key: 'tableRowPadBottomPx', label: 'Row Bottom Padding', unit: 'px', min: 2, max: 20, step: 1 },
  { key: 'tableLineHeight', label: 'Row Line Height', unit: 'x', min: 1.05, max: 1.9, step: 0.05 },
];

const GRADING_AND_PAGE_CONTROLS: SliderControlDef[] = [
  { key: 'gradingTableWidthPx', label: 'Grading Scale Table Width', unit: 'px', min: 180, max: 560, step: 10 },
  { key: 'gradingTitlePx', label: 'Grading Scale Heading Font', unit: 'px', min: 9, max: 20, step: 0.5 },
  { key: 'gradingFontPt', label: 'Grading Scale Rows Font', unit: 'pt', min: 8, max: 18, step: 0.5 },
  { key: 'gradingRowPadTopPx', label: 'Grading Scale Row Top Padding', unit: 'px', min: 2, max: 18, step: 1 },
  { key: 'gradingRowPadBottomPx', label: 'Grading Scale Row Bottom Padding', unit: 'px', min: 2, max: 20, step: 1 },
  { key: 'pageMarginMm', label: 'Report Page Margin (All Sides)', unit: 'mm', min: 4, max: 25, step: 1 },
];

export const ReportCardLayoutControls: React.FC<ReportCardLayoutControlsProps> = ({
  variant = 'light',
  activeTerm,
  classId,
  availableClasses,
  onSelectClassId,
  onChange,
}) => {
  const [classesList, setClassesList] = useState<SchoolClass[]>(() =>
    availableClasses && availableClasses.length > 0 ? availableClasses : dbStore.getClasses()
  );
  const [scopedClassId, setScopedClassId] = useState<number | null>(() =>
    classId !== undefined ? classId : null
  );
  const [layout, setLayout] = useState<ReportCardLayoutConfig>(() =>
    dbStore.getReportCardLayout(classId !== undefined ? classId : null)
  );
  const availableTerms = dbStore.getAvailableTerms();
  const [selectedTerm, setSelectedTerm] = useState<string>(
    () => activeTerm || dbStore.getCurrentTerm()
  );
  const [primaryCols, setPrimaryCols] = useState<ReportCardColumnConfig[]>(() =>
    dbStore.getReportCardColumns(activeTerm || dbStore.getCurrentTerm(), classId !== undefined ? classId : null)
  );
  const [secondaryCols, setSecondaryCols] = useState<SecondaryReportColumnConfig[]>(() =>
    dbStore.getSecondaryReportColumns(activeTerm || dbStore.getCurrentTerm(), classId !== undefined ? classId : null)
  );
  const [dragPrimaryIdx, setDragPrimaryIdx] = useState<number | null>(null);
  const [dragSecondaryIdx, setDragSecondaryIdx] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => void;
  } | null>(null);

  useEffect(() => {
    if (availableClasses && availableClasses.length > 0) {
      setClassesList(availableClasses);
    }
  }, [availableClasses]);

  useEffect(() => {
    if (classId !== undefined) {
      setScopedClassId(classId);
    }
  }, [classId]);

  useEffect(() => {
    if (activeTerm) {
      setSelectedTerm(activeTerm);
    }
  }, [activeTerm]);

  useEffect(() => {
    setLayout(dbStore.getReportCardLayout(scopedClassId));
    setPrimaryCols(dbStore.getReportCardColumns(selectedTerm, scopedClassId));
    setSecondaryCols(dbStore.getSecondaryReportColumns(selectedTerm, scopedClassId));
  }, [selectedTerm, scopedClassId]);

  useEffect(() => {
    return dbStore.subscribe(() => {
      if (!availableClasses || availableClasses.length === 0) {
        setClassesList(dbStore.getClasses());
      }
      setLayout(dbStore.getReportCardLayout(scopedClassId));
      setPrimaryCols(dbStore.getReportCardColumns(selectedTerm, scopedClassId));
      setSecondaryCols(dbStore.getSecondaryReportColumns(selectedTerm, scopedClassId));
    });
  }, [selectedTerm, scopedClassId, availableClasses]);

  const activeClassObj = classesList.find((c) => c.class_id === scopedClassId);
  const activeScopeLabel = activeClassObj
    ? `${activeClassObj.class_name} ${activeClassObj.section}`.trim()
    : 'School Default (All Uncustomized Classes)';
  const hasCustomLayout = scopedClassId ? dbStore.hasClassReportCardLayoutOverride(scopedClassId) : false;

  const handleScopeChange = (nextId: number | null) => {
    setScopedClassId(nextId);
    if (onSelectClassId) onSelectClassId(nextId);
  };

  const handleUpdate = (key: keyof ReportCardLayoutConfig, value: number) => {
    const next = dbStore.updateReportCardLayout({ [key]: value }, scopedClassId);
    setLayout(next);
    if (onChange) onChange(next);
  };

  const applyPreset = (preset: 'compact' | 'standard' | 'large') => {
    const patch: Partial<ReportCardLayoutConfig> =
      preset === 'compact'
        ? {
            ...DEFAULT_REPORT_CARD_LAYOUT,
            logoSizePx: 72,
            schoolNamePx: 23,
            addressContactPx: 13,
            reportTitlePx: 18,
            metaFontPx: 13.5,
            tableWidthPct: 96,
            tableHeaderPx: 13,
            subjectFontPt: 11.5,
            scoreFontPt: 11,
            tableRowPadTopPx: 4,
            tableRowPadBottomPx: 6,
            commentsFontPx: 13.5,
            pointsFontPx: 15,
            gradingTableWidthPx: 250,
            gradingFontPt: 11,
            gradingRowPadTopPx: 4,
            gradingRowPadBottomPx: 6,
            noteFontPx: 12,
          }
        : preset === 'large'
        ? {
            ...DEFAULT_REPORT_CARD_LAYOUT,
            logoSizePx: 104,
            schoolNamePx: 30,
            addressContactPx: 16.5,
            reportTitlePx: 22,
            metaFontPx: 16.5,
            tableWidthPct: 100,
            tableHeaderPx: 16.5,
            subjectFontPt: 15,
            scoreFontPt: 14.5,
            tableRowPadTopPx: 6,
            tableRowPadBottomPx: 11,
            commentsFontPx: 17,
            pointsFontPx: 19,
            gradingTableWidthPx: 320,
            gradingFontPt: 14.5,
            gradingRowPadTopPx: 6,
            gradingRowPadBottomPx: 11,
            noteFontPx: 15.5,
          }
        : { ...DEFAULT_REPORT_CARD_LAYOUT };

    const next = dbStore.updateReportCardLayout(patch, scopedClassId);
    setLayout(next);
    if (onChange) onChange(next);
  };

  const handleReset = () => {
    setPendingConfirm({
      title: scopedClassId
        ? `Reset ${activeScopeLabel} Layout to School Default`
        : 'Reset School Default Report Card Sizing & Fonts',
      description: scopedClassId
        ? `This clears the custom sizing/fonts on ${activeScopeLabel} so it inherits the School Default layout without affecting any other class.`
        : 'This resets the School Default report card sizing, margins, and font controls back to defaults.',
      confirmLabel: 'Reset Layout',
      action: () => {
        const next = dbStore.resetReportCardLayout(scopedClassId);
        setLayout(next);
        if (onChange) onChange(next);
      },
    });
  };

  const handleApplyToAllClasses = () => {
    setPendingConfirm({
      title: `Copy ${activeScopeLabel} Layout to All Classes`,
      description: `This copies the current sizing and fonts from ${activeScopeLabel} to every class in the school.`,
      confirmLabel: 'Copy to All Classes',
      action: () => {
        dbStore.applyReportCardLayoutToAllClasses(scopedClassId);
        setLayout(dbStore.getReportCardLayout(scopedClassId));
        if (onChange) onChange(dbStore.getReportCardLayout(scopedClassId));
      },
    });
  };

  const handleMovePrimaryCol = (fromIdx: number, toIdx: number) => {
    dbStore.moveReportCardColumn(fromIdx, toIdx, selectedTerm, scopedClassId);
    setPrimaryCols(dbStore.getReportCardColumns(selectedTerm, scopedClassId));
    if (onChange) onChange(layout);
  };

  const handleMoveSecondaryCol = (fromIdx: number, toIdx: number) => {
    dbStore.moveSecondaryReportCardColumn(fromIdx, toIdx, selectedTerm, scopedClassId);
    setSecondaryCols(dbStore.getSecondaryReportColumns(selectedTerm, scopedClassId));
    if (onChange) onChange(layout);
  };

  const isDark = variant === 'dark';

  const cardClass = isDark
    ? 'bg-slate-800/80 border border-slate-700 rounded-xl p-3'
    : 'bg-slate-50 border border-slate-200 rounded-xl p-3.5';

  const headingClass = isDark
    ? 'text-[11px] font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5 mb-2.5'
    : 'text-[11px] font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5 mb-2.5';

  const labelClass = isDark ? 'text-[11px] text-slate-300 font-medium' : 'text-[11px] text-slate-700 font-medium';
  const inputClass = isDark
    ? 'w-16 px-1.5 py-0.5 text-[11px] font-mono text-right bg-slate-900 border border-slate-600 text-white rounded focus:outline-none focus:ring-1 focus:ring-indigo-400'
    : 'w-16 px-1.5 py-0.5 text-[11px] font-mono text-right bg-white border border-slate-300 text-slate-900 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500';
  const unitClass = isDark ? 'text-[10px] text-slate-400 w-5' : 'text-[10px] text-slate-500 w-5';

  const renderGroup = (title: string, icon: React.ReactNode, items: SliderControlDef[]) => (
    <div className={cardClass}>
      <div className={headingClass}>
        {icon}
        <span>{title}</span>
      </div>
      <div className="space-y-2">
        {items.map((item) => {
          const current = layout[item.key];
          return (
            <div key={item.key} className="space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <label className={labelClass}>{item.label}</label>
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    min={item.min}
                    max={item.max}
                    step={item.step}
                    value={current}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) handleUpdate(item.key, v);
                    }}
                    className={inputClass}
                  />
                  <span className={unitClass}>{item.unit}</span>
                </div>
              </div>
              <input
                type="range"
                min={item.min}
                max={item.max}
                step={item.step}
                value={current}
                onChange={(e) => handleUpdate(item.key, parseFloat(e.target.value))}
                className="w-full h-1.5 accent-indigo-500 cursor-pointer"
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Sliders className={`w-4 h-4 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
          <span className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Report Card Sizing, Font &amp; Column Order
          </span>
          <select
            value={scopedClassId ?? ''}
            onChange={(e) => handleScopeChange(e.target.value ? Number(e.target.value) : null)}
            aria-label="Class scope for report card layout"
            className={`px-2 py-1 text-[11px] font-semibold rounded border ${
              isDark
                ? 'bg-slate-900 border-indigo-500/70 text-indigo-200'
                : 'bg-indigo-50 border-indigo-200 text-indigo-900'
            }`}
          >
            <option value="">School Default (Uncustomized Classes)</option>
            {classesList.map((c) => (
              <option key={c.class_id} value={c.class_id}>
                Class Only: {c.class_name} {c.section}
                {dbStore.hasClassReportCardLayoutOverride(c.class_id) ? ' (Custom)' : ''}
              </option>
            ))}
          </select>
          <span className={`text-[10.5px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {scopedClassId
              ? hasCustomLayout
                ? `Isolated layout for ${activeScopeLabel}`
                : `Inherits School Default until edited (${activeScopeLabel})`
              : 'Edits School Default only'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`text-[10px] uppercase font-semibold mr-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Quick Presets:
          </span>
          <button
            type="button"
            onClick={() => applyPreset('compact')}
            className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
              isDark
                ? 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
            }`}
          >
            Compact
          </button>
          <button
            type="button"
            onClick={() => applyPreset('standard')}
            className="px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer transition-colors bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            Standard
          </button>
          <button
            type="button"
            onClick={() => applyPreset('large')}
            className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
              isDark
                ? 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
            }`}
          >
            Large Text
          </button>
          {classesList.length > 1 && (
            <button
              type="button"
              onClick={handleApplyToAllClasses}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                isDark
                  ? 'bg-slate-700 hover:bg-slate-600 text-indigo-200 border border-slate-600'
                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
              }`}
            >
              Copy to All Classes
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
              isDark
                ? 'bg-rose-900/50 hover:bg-rose-800/70 text-rose-200 border border-rose-700/60'
                : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>{scopedClassId && hasCustomLayout ? 'Reset Class' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {/* Admin Column Order Manager (Drag-and-drop or Arrow Buttons) */}
      <div className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className={`${headingClass} mb-0`}>
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>
              Report Card Column Order ({scopedClassId ? activeScopeLabel : 'School Default'})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <YearTermSelector
              value={selectedTerm}
              onChange={setSelectedTerm}
              availableTerms={availableTerms}
              compact
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Term / Primary Report Sheet Columns */}
          <div
            className={`p-2.5 rounded-lg border space-y-2 ${
              isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                Printable Report Columns ({selectedTerm})
              </span>
              <button
                type="button"
                onClick={() =>
                  setPendingConfirm({
                    title: `Restore Default Printable Columns (${selectedTerm})`,
                    description: scopedClassId
                      ? `This restores the default report card column order for ${activeScopeLabel} in ${selectedTerm} without changing other classes.`
                      : `This restores the school default report card column order for ${selectedTerm}.`,
                    confirmLabel: 'Restore Default Order',
                    action: () => {
                      dbStore.restoreDefaultReportCardColumns(selectedTerm, scopedClassId);
                      setPrimaryCols(dbStore.getReportCardColumns(selectedTerm, scopedClassId));
                      if (onChange) onChange(layout);
                    },
                  })
                }
                className="text-[10px] font-semibold text-indigo-500 hover:text-indigo-400 underline cursor-pointer"
              >
                Restore Default Order
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-2 py-1 rounded border text-[10.5px] font-bold ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-400'
                    : 'bg-slate-100 border-slate-200 text-slate-500'
                }`}
                title="Subject column always stays first"
              >
                1. SUBJECT (Fixed)
              </span>
              {primaryCols.map((col, idx) => (
                <div
                  key={col.id}
                  draggable
                  onDragStart={() => setDragPrimaryIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragPrimaryIdx !== null && dragPrimaryIdx !== idx) {
                      handleMovePrimaryCol(dragPrimaryIdx, idx);
                    }
                    setDragPrimaryIdx(null);
                  }}
                  onDragEnd={() => setDragPrimaryIdx(null)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10.5px] font-bold select-none cursor-grab active:cursor-grabbing ${
                    dragPrimaryIdx === idx ? 'opacity-50 ring-2 ring-indigo-500' : ''
                  } ${
                    isDark
                      ? 'bg-slate-800 border-slate-600 text-slate-100'
                      : 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
                  }`}
                >
                  <GripVertical className="w-3 h-3 opacity-50 shrink-0" />
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMovePrimaryCol(idx, idx - 1)}
                    className="p-0.5 opacity-60 hover:opacity-100 disabled:opacity-20 cursor-pointer"
                    title="Move column left"
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <span>{idx + 2}. {col.label}</span>
                  <button
                    type="button"
                    disabled={idx === primaryCols.length - 1}
                    onClick={() => handleMovePrimaryCol(idx, idx + 1)}
                    className="p-0.5 opacity-60 hover:opacity-100 disabled:opacity-20 cursor-pointer"
                    title="Move column right"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Secondary / Portal Summary Table Columns */}
          <div
            className={`p-2.5 rounded-lg border space-y-2 ${
              isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                Secondary Summary Table Columns ({selectedTerm})
              </span>
              <button
                type="button"
                onClick={() =>
                  setPendingConfirm({
                    title: `Restore Default Summary Columns (${selectedTerm})`,
                    description: scopedClassId
                      ? `This restores the default summary table column order for ${activeScopeLabel} in ${selectedTerm} without changing other classes.`
                      : `This restores the school default secondary summary table column order for ${selectedTerm}.`,
                    confirmLabel: 'Restore Default Order',
                    action: () => {
                      dbStore.restoreDefaultSecondaryReportColumns(selectedTerm, scopedClassId);
                      setSecondaryCols(dbStore.getSecondaryReportColumns(selectedTerm, scopedClassId));
                      if (onChange) onChange(layout);
                    },
                  })
                }
                className="text-[10px] font-semibold text-indigo-500 hover:text-indigo-400 underline cursor-pointer"
              >
                Restore Default Order
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-2 py-1 rounded border text-[10.5px] font-bold ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-400'
                    : 'bg-slate-100 border-slate-200 text-slate-500'
                }`}
                title="Subject column always stays first"
              >
                1. SUBJECT (Fixed)
              </span>
              {secondaryCols.map((col, idx) => (
                <div
                  key={col.id}
                  draggable
                  onDragStart={() => setDragSecondaryIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragSecondaryIdx !== null && dragSecondaryIdx !== idx) {
                      handleMoveSecondaryCol(dragSecondaryIdx, idx);
                    }
                    setDragSecondaryIdx(null);
                  }}
                  onDragEnd={() => setDragSecondaryIdx(null)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10.5px] font-bold select-none cursor-grab active:cursor-grabbing ${
                    dragSecondaryIdx === idx ? 'opacity-50 ring-2 ring-indigo-500' : ''
                  } ${
                    isDark
                      ? 'bg-slate-800 border-slate-600 text-slate-100'
                      : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                  }`}
                >
                  <GripVertical className="w-3 h-3 opacity-50 shrink-0" />
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveSecondaryCol(idx, idx - 1)}
                    className="p-0.5 opacity-60 hover:opacity-100 disabled:opacity-20 cursor-pointer"
                    title="Move column left"
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <span>{idx + 2}. {col.label}</span>
                  <button
                    type="button"
                    disabled={idx === secondaryCols.length - 1}
                    onClick={() => handleMoveSecondaryCol(idx, idx + 1)}
                    className="p-0.5 opacity-60 hover:opacity-100 disabled:opacity-20 cursor-pointer"
                    title="Move column right"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {renderGroup('Header & Crest', <Maximize2 className="w-3.5 h-3.5" />, HEADER_CONTROLS)}
        {renderGroup('Subjects Table & Size', <TableIcon className="w-3.5 h-3.5" />, SUBJECT_TABLE_CONTROLS)}
        {renderGroup('Details & Remarks', <Type className="w-3.5 h-3.5" />, DETAILS_CONTROLS)}
        {renderGroup('Grading Scale & Page', <Layout className="w-3.5 h-3.5" />, GRADING_AND_PAGE_CONTROLS)}
      </div>

      <AdminPasswordConfirmModal
        isOpen={pendingConfirm !== null}
        title={pendingConfirm?.title || 'Confirm Reset'}
        description={pendingConfirm?.description || ''}
        confirmLabel={pendingConfirm?.confirmLabel || 'Confirm Reset'}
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
