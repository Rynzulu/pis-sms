import React from 'react';
import { dbStore } from '../../services/dbStore';

interface YearTermSelectorProps {
  value: string;
  onChange: (newTerm: string) => void;
  allowAll?: boolean;
  allLabel?: string;
  compact?: boolean;
  label?: string;
  yearLabel?: string;
  termLabel?: string;
  className?: string;
  selectClassName?: string;
  disabled?: boolean;
  /** Optional explicit list of terms (years will be derived cleanly) */
  availableTerms?: string[];
}

/**
 * Enforces selecting an Academic Year first, and then displays strictly 3 terms
 * (TERM 1, TERM 2, TERM 3) belonging to that selected Academic Year.
 */
export const YearTermSelector: React.FC<YearTermSelectorProps> = ({
  value,
  onChange,
  allowAll = false,
  allLabel = 'All Years & Terms',
  compact = false,
  label,
  yearLabel,
  termLabel,
  className = '',
  selectClassName = '',
  disabled = false,
  availableTerms,
}) => {
  const years = React.useMemo(() => {
    const baseYears = dbStore.getAvailableAcademicYearNames();
    if (!availableTerms || availableTerms.length === 0) return baseYears;
    const set = new Set<string>(baseYears);
    availableTerms.forEach((t) => {
      const y = dbStore.extractYearFromTerm(t);
      if (y) set.add(y);
    });
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [availableTerms]);

  const activeFallback = dbStore.getCurrentTerm();
  const isAll = allowAll && (value === 'all' || value === 'ALL' || !value);

  const selectedYear = React.useMemo(() => {
    if (isAll) return 'all';
    const extracted = dbStore.extractYearFromTerm(value || activeFallback);
    if (years.includes(extracted)) return extracted;
    return years[0] || extracted || '2026';
  }, [isAll, value, activeFallback, years]);

  const termsForYear = React.useMemo(() => {
    if (selectedYear === 'all') return [];
    return dbStore.getTermsForAcademicYear(selectedYear);
  }, [selectedYear]);

  const selectedTermValue = React.useMemo(() => {
    if (isAll) return 'all';
    const upper = dbStore.normalizeTermKey(value || activeFallback);
    if (termsForYear.includes(upper)) return upper;
    // Match Term 1 / 2 / 3 index
    const m = upper.match(/TERM\s*([123])/i);
    if (m && termsForYear[Number(m[1]) - 1]) {
      return termsForYear[Number(m[1]) - 1];
    }
    return termsForYear[0] || `TERM 1 ${selectedYear}`;
  }, [isAll, value, activeFallback, termsForYear, selectedYear]);

  const handleYearChange = (newYear: string) => {
    if (newYear === 'all') {
      onChange('all');
      return;
    }
    const nextTerms = dbStore.getTermsForAcademicYear(newYear);
    const currentNumMatch = String(value || activeFallback).match(/TERM\s*([123])/i);
    const termIdx = currentNumMatch ? Math.min(Math.max(Number(currentNumMatch[1]) - 1, 0), 2) : 0;
    onChange(nextTerms[termIdx] || nextTerms[0]);
  };

  const baseSelectCls = selectClassName
    ? selectClassName
    : compact
    ? 'px-2.5 py-1.5 border border-slate-300 rounded-md text-xs font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500'
    : 'px-3 py-2 border border-slate-300 rounded-md text-sm font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500';

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {label && (
        <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider mr-0.5">
          {label}
        </span>
      )}
      <div className="flex items-center gap-1.5">
        {yearLabel && (
          <span className="text-[11px] font-semibold text-slate-500 uppercase">{yearLabel}</span>
        )}
        <select
          aria-label={yearLabel || 'Academic Year'}
          value={selectedYear}
          disabled={disabled}
          onChange={(e) => handleYearChange(e.target.value)}
          className={baseSelectCls}
        >
          {allowAll && <option value="all">{allLabel}</option>}
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      {selectedYear !== 'all' && (
        <div className="flex items-center gap-1.5">
          {termLabel && (
            <span className="text-[11px] font-semibold text-slate-500 uppercase">{termLabel}</span>
          )}
          <select
            aria-label={termLabel || 'Academic Term (3 Terms)'}
            value={selectedTermValue}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            className={baseSelectCls}
          >
            {termsForYear.map((t, idx) => (
              <option key={t} value={t}>
                Term {idx + 1} ({selectedYear})
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
};
