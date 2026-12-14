import {
  AssessmentColumn,
  EczDivisionBand,
  MarksCalculationCriteria,
  ReportCardColumnConfig,
  SchoolClass,
  ScoreScaleMode,
} from '../types';

export interface EczPolicyTemplateSpec {
  id: EczDivisionBand;
  title: string;
  shortLabel: string;
  gradeRangeLabel: string;
  description: string;
  suggestedMinGrade?: number;
  suggestedMaxGrade?: number;
  suggestedSection?: 'ECE' | 'PRIMARY' | 'SECONDARY';
  criteria: MarksCalculationCriteria;
}

export const ECZ_DIVISION_POLICY_PRESETS: Record<EczDivisionBand, EczPolicyTemplateSpec> = {
  ecz_ece: {
    id: 'ecz_ece',
    title: 'ECZ Early Childhood (ECE)',
    shortLabel: 'ECE (Baby – Reception)',
    gradeRangeLabel: 'Baby – Reception',
    suggestedSection: 'ECE',
    description: 'Continuous assessment & end-of-term marks shown out of 100 across all learning areas.',
    criteria: {
      ca_mode: 'weighted_sum',
      ca_best_n: 2,
      final_formula: 'weighted_ca_eot',
      ca_weight_pct: 40,
      eot_weight_pct: 60,
      total_basis: 'all_subjects',
      best_subjects_count: 6,
      show_assessment_rows_on_report: false,
      include_eot_in_report_rows: false,
      score_scale_mode: '150_to_percent',
      entered_max_marks: 100,
      report_max_marks: 100,
      ecz_standard_preset: 'ecz_secondary_100',
    },
  },
  ecz_lower_primary: {
    id: 'ecz_lower_primary',
    title: 'ECZ Lower Primary (Grade 1–4)',
    shortLabel: 'Grade 1–4',
    gradeRangeLabel: 'Grade 1 – Grade 4',
    suggestedMinGrade: 1,
    suggestedMaxGrade: 4,
    suggestedSection: 'PRIMARY',
    description: 'ECZ Lower Primary standard: marks entered /100 converted to ECZ Primary /150 scale with all core subjects counted.',
    criteria: {
      ca_mode: 'weighted_sum',
      ca_best_n: 2,
      final_formula: 'weighted_ca_eot',
      ca_weight_pct: 40,
      eot_weight_pct: 60,
      total_basis: 'all_subjects',
      best_subjects_count: 6,
      show_assessment_rows_on_report: false,
      include_eot_in_report_rows: false,
      score_scale_mode: 'percent_to_150',
      entered_max_marks: 100,
      report_max_marks: 150,
      ecz_standard_preset: 'ecz_primary_150',
    },
  },
  ecz_upper_primary_150: {
    id: 'ecz_upper_primary_150',
    title: 'ECZ Upper Primary (Grade 5–7 · /150 Scale)',
    shortLabel: 'Grade 5–7 (/150)',
    gradeRangeLabel: 'Grade 5 – Grade 7',
    suggestedMinGrade: 5,
    suggestedMaxGrade: 7,
    suggestedSection: 'PRIMARY',
    description: 'ECZ Grade 7 Composite standard: marks entered /100 converted to /150 per subject, Best 6 subjects out of 900.',
    criteria: {
      ca_mode: 'weighted_sum',
      ca_best_n: 2,
      final_formula: 'weighted_ca_eot',
      ca_weight_pct: 40,
      eot_weight_pct: 60,
      total_basis: 'best_n',
      best_subjects_count: 6,
      show_assessment_rows_on_report: false,
      include_eot_in_report_rows: false,
      score_scale_mode: 'percent_to_150',
      entered_max_marks: 100,
      report_max_marks: 150,
      ecz_standard_preset: 'ecz_primary_150',
    },
  },
  ecz_junior_secondary: {
    id: 'ecz_junior_secondary',
    title: 'ECZ Junior Secondary (Grade 8–9 / Form 1–2)',
    shortLabel: 'Grade 8–9',
    gradeRangeLabel: 'Grade 8 – Grade 9',
    suggestedMinGrade: 8,
    suggestedMaxGrade: 9,
    suggestedSection: 'SECONDARY',
    description: 'ECZ Junior Secondary standard: 100% scale with 9-point ECZ grades (1 Distinction – 9 Unsatisfactory) and Best 6 subjects.',
    criteria: {
      ca_mode: 'weighted_sum',
      ca_best_n: 2,
      final_formula: 'weighted_ca_eot',
      ca_weight_pct: 40,
      eot_weight_pct: 60,
      total_basis: 'best_n',
      best_subjects_count: 6,
      show_assessment_rows_on_report: false,
      include_eot_in_report_rows: false,
      score_scale_mode: '150_to_percent',
      entered_max_marks: 100,
      report_max_marks: 100,
      ecz_standard_preset: 'ecz_secondary_100',
    },
  },
  ecz_senior_secondary: {
    id: 'ecz_senior_secondary',
    title: 'ECZ Senior Secondary (Grade 10–12 / Form 3–5)',
    shortLabel: 'Grade 10–12',
    gradeRangeLabel: 'Grade 10 – Grade 12',
    suggestedMinGrade: 10,
    suggestedMaxGrade: 12,
    suggestedSection: 'SECONDARY',
    description: 'ECZ School Certificate standard: 100% scale, Best 6 subjects for ECZ Division 1–4 & 9-point grading.',
    criteria: {
      ca_mode: 'weighted_sum',
      ca_best_n: 2,
      final_formula: 'weighted_ca_eot',
      ca_weight_pct: 40,
      eot_weight_pct: 60,
      total_basis: 'best_n',
      best_subjects_count: 6,
      show_assessment_rows_on_report: false,
      include_eot_in_report_rows: false,
      score_scale_mode: '150_to_percent',
      entered_max_marks: 100,
      report_max_marks: 100,
      ecz_standard_preset: 'ecz_secondary_100',
    },
  },
  custom: {
    id: 'custom',
    title: 'Custom Class-Range ECZ Policy',
    shortLabel: 'Custom Range',
    gradeRangeLabel: 'Custom Class Range',
    description: 'Define custom Entered vs. Report Card max marks and CA/Exam weighting for any selected classes.',
    criteria: {
      ca_mode: 'weighted_sum',
      ca_best_n: 2,
      final_formula: 'weighted_ca_eot',
      ca_weight_pct: 40,
      eot_weight_pct: 60,
      total_basis: 'best_n',
      best_subjects_count: 6,
      show_assessment_rows_on_report: false,
      include_eot_in_report_rows: false,
      score_scale_mode: 'custom_scale',
      entered_max_marks: 100,
      report_max_marks: 100,
      ecz_standard_preset: 'custom_conversion',
    },
  },
};

export const DEFAULT_MARKS_CALCULATION_CRITERIA: MarksCalculationCriteria = {
  ca_mode: 'weighted_sum',
  ca_best_n: 2,
  final_formula: 'weighted_ca_eot',
  ca_weight_pct: 40,
  eot_weight_pct: 60,
  total_basis: 'best_n',
  best_subjects_count: 6,
  show_assessment_rows_on_report: false,
  include_eot_in_report_rows: false,
  score_scale_mode: 'auto',
  entered_max_marks: 100,
  report_max_marks: 100,
  ecz_standard_preset: 'ecz_secondary_100',
};

export function convertPercentTo150(percent: number): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.max(0, Math.min(150, Math.round((percent / 100) * 150)));
}

export function convert150ToPercent(score150: number): number {
  if (!Number.isFinite(score150)) return 0;
  return Math.max(0, Math.min(100, Math.round(((score150 / 150) * 100) * 10) / 10));
}

export function convertScoreBetweenScales(
  enteredScore: number,
  enteredMax: number,
  reportMax: number
): number {
  if (!Number.isFinite(enteredScore) || !Number.isFinite(enteredMax) || !Number.isFinite(reportMax)) {
    return 0;
  }
  if (enteredMax <= 0 || reportMax <= 0) return Math.max(0, enteredScore);
  const clamped = Math.max(0, Math.min(enteredMax, enteredScore));
  const scaled = (clamped / enteredMax) * reportMax;
  return reportMax >= 120 ? Math.round(scaled) : Math.round(scaled * 10) / 10;
}

export function getEczGradeDescriptor(percent: number): {
  grade: string;
  label: string;
  points: number;
} {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  if (pct >= 75) return { grade: '1', label: 'Distinction', points: 1 };
  if (pct >= 70) return { grade: '2', label: 'Distinction', points: 2 };
  if (pct >= 65) return { grade: '3', label: 'Merit', points: 3 };
  if (pct >= 60) return { grade: '4', label: 'Merit', points: 4 };
  if (pct >= 55) return { grade: '5', label: 'Credit', points: 5 };
  if (pct >= 50) return { grade: '6', label: 'Credit', points: 6 };
  if (pct >= 45) return { grade: '7', label: 'Satisfactory', points: 7 };
  if (pct >= 40) return { grade: '8', label: 'Satisfactory', points: 8 };
  return { grade: '9', label: 'Unsatisfactory', points: 9 };
}

export function resolveReportScaleMax(
  isPrimaryStudent: boolean,
  criteria?: MarksCalculationCriteria | null
): number | null {
  const mode = criteria?.score_scale_mode;
  if (mode === 'raw') return null;
  if (mode === 'custom_scale' && criteria?.report_max_marks && criteria.report_max_marks > 0) {
    return criteria.report_max_marks;
  }
  if (mode === 'percent_to_150') return 150;
  if (mode === '150_to_percent') return 100;
  return isPrimaryStudent ? 150 : 100;
}

export function resolveUse150Scale(
  isPrimaryStudent: boolean,
  criteria?: MarksCalculationCriteria | null
): boolean {
  const mode = criteria?.score_scale_mode;
  if (mode === 'raw') return false;
  if (mode === 'custom_scale') {
    return Number(criteria?.report_max_marks) === 150;
  }
  if (mode === 'percent_to_150') return true;
  if (mode === '150_to_percent') return false;
  return isPrimaryStudent;
}

export function normalizeMarksCalculationCriteria(
  partial?: Partial<MarksCalculationCriteria> | null
): MarksCalculationCriteria {
  const d = DEFAULT_MARKS_CALCULATION_CRITERIA;
  if (!partial) return { ...d };

  const caMode =
    partial.ca_mode === 'weighted_sum' ||
    partial.ca_mode === 'equal_average' ||
    partial.ca_mode === 'best_n' ||
    partial.ca_mode === 'custom_weights'
      ? partial.ca_mode
      : d.ca_mode;

  const finalFormula =
    partial.final_formula === 'weighted_ca_eot' ||
    partial.final_formula === 'direct_sum' ||
    partial.final_formula === 'end_of_term_only'
      ? partial.final_formula
      : d.final_formula;

  const totalBasis =
    partial.total_basis === 'best_n' || partial.total_basis === 'all_subjects'
      ? partial.total_basis
      : d.total_basis;

  const scoreScaleMode: ScoreScaleMode =
    partial.score_scale_mode === 'percent_to_150' ||
    partial.score_scale_mode === '150_to_percent' ||
    partial.score_scale_mode === 'raw' ||
    partial.score_scale_mode === 'custom_scale' ||
    partial.score_scale_mode === 'auto'
      ? partial.score_scale_mode
      : d.score_scale_mode || 'auto';

  const clampInt = (v: unknown, fb: number, min: number, max: number) => {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return fb;
    return Math.max(min, Math.min(max, n));
  };

  const defaultEnteredMax = scoreScaleMode === '150_to_percent' ? 150 : 100;
  const defaultReportMax = scoreScaleMode === 'percent_to_150' ? 150 : 100;
  const enteredMax = clampInt(partial.entered_max_marks, defaultEnteredMax, 1, 1000);
  const reportMax = clampInt(partial.report_max_marks, defaultReportMax, 1, 1000);

  const eczPreset =
    partial.ecz_standard_preset === 'ecz_primary_150' ||
    partial.ecz_standard_preset === 'ecz_secondary_100' ||
    partial.ecz_standard_preset === 'ecz_raw_exact' ||
    partial.ecz_standard_preset === 'custom_conversion'
      ? partial.ecz_standard_preset
      : scoreScaleMode === 'raw'
      ? 'ecz_raw_exact'
      : scoreScaleMode === 'percent_to_150'
      ? 'ecz_primary_150'
      : scoreScaleMode === 'custom_scale'
      ? 'custom_conversion'
      : 'ecz_secondary_100';

  return {
    ca_mode: caMode,
    ca_best_n: clampInt(partial.ca_best_n, d.ca_best_n, 1, 10),
    final_formula: finalFormula,
    ca_weight_pct: clampInt(partial.ca_weight_pct, d.ca_weight_pct, 0, 100),
    eot_weight_pct: clampInt(partial.eot_weight_pct, d.eot_weight_pct, 0, 100),
    total_basis: totalBasis,
    best_subjects_count: clampInt(partial.best_subjects_count, d.best_subjects_count, 1, 12),
    show_assessment_rows_on_report: Boolean(
      partial.show_assessment_rows_on_report ?? d.show_assessment_rows_on_report
    ),
    include_eot_in_report_rows: Boolean(
      partial.include_eot_in_report_rows ?? d.include_eot_in_report_rows
    ),
    score_scale_mode: scoreScaleMode,
    entered_max_marks: enteredMax,
    report_max_marks: reportMax,
    ecz_standard_preset: eczPreset,
  };
}

export function isEndOfTermColumn(col: AssessmentColumn): boolean {
  if (col.category === 'end_of_term') return true;
  if (col.category === 'ca') return false;
  const lbl = String(col.label || '').toUpperCase();
  const id = String(col.id || '').toLowerCase();
  return id.includes('end') || lbl.includes('END') || lbl.includes('EXAM');
}

export function isEndOfTermDns(
  cols: AssessmentColumn[],
  assessmentDns?: Record<string, boolean>
): boolean {
  if (!assessmentDns) return false;
  if (assessmentDns.end_of_term === true) return true;
  const endCol = cols.find(isEndOfTermColumn);
  return Boolean(endCol && assessmentDns[endCol.id] === true);
}

export function computeContinuousAssessmentPct(
  assessmentScores: Record<string, number | null> | undefined,
  cols: AssessmentColumn[],
  criteria: MarksCalculationCriteria,
  assessmentDns?: Record<string, boolean>
): number | null {
  if (!assessmentScores) return null;
  const caCols = cols.filter((c) => !isEndOfTermColumn(c));

  const enteredCa = caCols
    .map((c) => {
      if (assessmentDns?.[c.id] === true) return null;
      const raw = assessmentScores[c.id];
      const num = raw === null || raw === undefined ? NaN : Number(raw);
      return Number.isFinite(num) && c.max_marks > 0
        ? { col: c, score: num, max: c.max_marks, pct: (num / c.max_marks) * 100 }
        : null;
    })
    .filter((item): item is { col: AssessmentColumn; score: number; max: number; pct: number } => item !== null);

  if (enteredCa.length > 0) {
    if (criteria.ca_mode === 'equal_average') {
      const avg = enteredCa.reduce((sum, item) => sum + item.pct, 0) / enteredCa.length;
      return Math.max(0, Math.min(100, Math.round(avg)));
    }
    if (criteria.ca_mode === 'best_n') {
      const top = [...enteredCa]
        .sort((a, b) => b.pct - a.pct)
        .slice(0, Math.max(1, criteria.ca_best_n));
      const avg = top.reduce((sum, item) => sum + item.pct, 0) / top.length;
      return Math.max(0, Math.min(100, Math.round(avg)));
    }
    if (criteria.ca_mode === 'custom_weights') {
      let weightedSum = 0;
      let totalWeight = 0;
      enteredCa.forEach((item) => {
        const w =
          item.col.weight_pct !== undefined && item.col.weight_pct > 0
            ? item.col.weight_pct
            : item.max;
        weightedSum += item.pct * w;
        totalWeight += w;
      });
      if (totalWeight > 0) {
        return Math.max(0, Math.min(100, Math.round(weightedSum / totalWeight)));
      }
    }
    // Default 'weighted_sum': total CA obtained / total CA max
    const obtained = enteredCa.reduce((s, i) => s + i.score, 0);
    const maxSum = enteredCa.reduce((s, i) => s + i.max, 0);
    if (maxSum > 0) {
      return Math.max(0, Math.min(100, Math.round((obtained / maxSum) * 100)));
    }
  }

  if (assessmentDns?.ca_pct === true) return null;
  const anyCaDns = caCols.some((c) => assessmentDns?.[c.id] === true);
  if (anyCaDns && enteredCa.length === 0) return null;

  const directCa = assessmentScores.ca_pct;
  if (directCa !== undefined && directCa !== null && Number.isFinite(Number(directCa))) {
    return Math.max(0, Math.min(100, Math.round(Number(directCa))));
  }

  return null;
}

export function computeRawSubjectMarks(
  assessmentScores: Record<string, number | null> | undefined,
  cols: AssessmentColumn[],
  criteria: MarksCalculationCriteria,
  assessmentDns?: Record<string, boolean>
): {
  rawCaSum: number | null;
  rawEotScore: number | null;
  rawFinalScore: number | null;
  rawMaxPossible: number | null;
} {
  if (!assessmentScores) {
    return { rawCaSum: null, rawEotScore: null, rawFinalScore: null, rawMaxPossible: null };
  }
  const caCols = cols.filter((c) => !isEndOfTermColumn(c));
  const eotCols = cols.filter((c) => isEndOfTermColumn(c));

  let caSum = 0;
  let caMax = 0;
  let hasCa = false;
  caCols.forEach((col) => {
    if (assessmentDns?.[col.id] === true) return;
    const val = assessmentScores[col.id];
    if (val !== undefined && val !== null && Number.isFinite(Number(val))) {
      hasCa = true;
      caSum += Number(val);
      caMax += Math.max(0, Number(col.max_marks) || 0);
    }
  });
  if (!hasCa && !assessmentDns?.ca_pct) {
    const directCaRaw = assessmentScores.ca_raw ?? assessmentScores.ca_pct;
    if (directCaRaw !== undefined && directCaRaw !== null && Number.isFinite(Number(directCaRaw))) {
      hasCa = true;
      caSum = Number(directCaRaw);
      caMax = 100;
    }
  }

  let eotSum = 0;
  let eotMax = 0;
  let hasEot = false;
  if (!isEndOfTermDns(cols, assessmentDns)) {
    eotCols.forEach((col) => {
      if (assessmentDns?.[col.id] === true) return;
      const val = assessmentScores[col.id];
      if (val !== undefined && val !== null && Number.isFinite(Number(val))) {
        hasEot = true;
        eotSum += Number(val);
        eotMax += Math.max(0, Number(col.max_marks) || 0);
      }
    });
    if (!hasEot) {
      const directEot = assessmentScores.end_of_term;
      if (directEot !== undefined && directEot !== null && Number.isFinite(Number(directEot))) {
        hasEot = true;
        eotSum = Number(directEot);
        eotMax = 100;
      }
    }
  }

  const round1 = (n: number) => Math.round(n * 10) / 10;
  const rawCaSum = hasCa ? round1(caSum) : null;
  const rawEotScore = hasEot ? round1(eotSum) : null;

  let rawFinalScore: number | null = null;
  let rawMaxPossible: number | null = null;
  if (criteria.final_formula === 'end_of_term_only') {
    if (rawEotScore !== null) {
      rawFinalScore = rawEotScore;
      rawMaxPossible = eotMax > 0 ? eotMax : null;
    } else if (rawCaSum !== null) {
      rawFinalScore = rawCaSum;
      rawMaxPossible = caMax > 0 ? caMax : null;
    }
  } else if (rawCaSum !== null && rawEotScore !== null) {
    rawFinalScore = round1(rawCaSum + rawEotScore);
    rawMaxPossible = caMax + eotMax > 0 ? caMax + eotMax : null;
  } else if (rawEotScore !== null) {
    rawFinalScore = rawEotScore;
    rawMaxPossible = eotMax > 0 ? eotMax : null;
  } else if (rawCaSum !== null) {
    rawFinalScore = rawCaSum;
    rawMaxPossible = caMax > 0 ? caMax : null;
  }

  return { rawCaSum, rawEotScore, rawFinalScore, rawMaxPossible };
}

export function computeSubjectMarksFromCriteria(
  assessmentScores: Record<string, number | null> | undefined,
  cols: AssessmentColumn[],
  criteria: MarksCalculationCriteria,
  options?: { isPrimary?: boolean; assessmentDns?: Record<string, boolean> }
): {
  caPct: number | null;
  eotPct: number | null;
  finalScore: number | null;
  endOfTermPrimary150: number | null;
  rawCaSum: number | null;
  rawEotScore: number | null;
  rawFinalScore: number | null;
} {
  if (!assessmentScores) {
    return {
      caPct: null,
      eotPct: null,
      finalScore: null,
      endOfTermPrimary150: null,
      rawCaSum: null,
      rawEotScore: null,
      rawFinalScore: null,
    };
  }

  const dns = options?.assessmentDns;
  const caPct = computeContinuousAssessmentPct(assessmentScores, cols, criteria, dns);
  const endCol = cols.find(isEndOfTermColumn);
  const eotMarkedDns = isEndOfTermDns(cols, dns);

  // Determine End-of-Term percentage & Primary 150 scale
  let eotPct: number | null = null;
  let endOfTermPrimary150: number | null = null;

  if (!eotMarkedDns) {
    const direct150 = assessmentScores.end_of_term_150;
    const endColVal =
      endCol && assessmentScores[endCol.id] !== undefined && assessmentScores[endCol.id] !== null
        ? Number(assessmentScores[endCol.id])
        : NaN;

    if (Number.isFinite(endColVal) && endCol && endCol.max_marks > 0) {
      eotPct = Math.max(0, Math.min(100, (endColVal / endCol.max_marks) * 100));
      endOfTermPrimary150 =
        endCol.max_marks === 150
          ? Math.max(0, Math.min(150, Math.round(endColVal)))
          : Math.max(0, Math.min(150, Math.round((endColVal / endCol.max_marks) * 150)));
    } else if (direct150 !== undefined && direct150 !== null && Number.isFinite(Number(direct150))) {
      const clamped150 = Math.max(0, Math.min(150, Math.round(Number(direct150))));
      endOfTermPrimary150 = clamped150;
      eotPct = Math.max(0, Math.min(100, (clamped150 / 150) * 100));
    } else if (
      assessmentScores.end_of_term !== undefined &&
      assessmentScores.end_of_term !== null &&
      Number.isFinite(Number(assessmentScores.end_of_term))
    ) {
      const rawEot = Number(assessmentScores.end_of_term);
      eotPct = Math.max(0, Math.min(100, rawEot));
      endOfTermPrimary150 = Math.max(0, Math.min(150, Math.round((eotPct / 100) * 150)));
    }
  }

  // Compute Final Subject Score (0 - 100)
  let finalScore: number | null = null;

  if (criteria.final_formula === 'direct_sum') {
    let obtainedSum = 0;
    let enteredMaxSum = 0;
    let hasAny = false;
    cols.forEach((col) => {
      if (dns?.[col.id] === true) return;
      const val = assessmentScores[col.id];
      if (val !== undefined && val !== null && Number.isFinite(Number(val))) {
        hasAny = true;
        obtainedSum += Number(val);
        enteredMaxSum += Math.max(1, col.max_marks);
      }
    });
    if (hasAny) {
      const configuredTotalMax = cols.reduce((acc, c) => acc + Math.max(0, c.max_marks), 0);
      if (configuredTotalMax === 100) {
        finalScore = Math.max(0, Math.min(100, Math.round(obtainedSum * 10) / 10));
      } else if (enteredMaxSum > 0) {
        finalScore = Math.max(0, Math.min(100, Math.round((obtainedSum / enteredMaxSum) * 1000) / 10));
      }
    }
  } else if (criteria.final_formula === 'end_of_term_only') {
    if (eotPct !== null) {
      finalScore = Math.round(eotPct * 10) / 10;
    } else if (!eotMarkedDns && caPct !== null) {
      finalScore = Math.round(caPct * 10) / 10;
    }
  } else {
    // 'weighted_ca_eot'
    if (caPct !== null && eotPct !== null) {
      const totalW = criteria.ca_weight_pct + criteria.eot_weight_pct;
      if (totalW > 0) {
        finalScore = Math.round(((caPct * criteria.ca_weight_pct + eotPct * criteria.eot_weight_pct) / totalW) * 10) / 10;
      } else {
        finalScore = Math.round(eotPct * 10) / 10;
      }
    } else if (eotPct !== null) {
      finalScore = Math.round(eotPct * 10) / 10;
    } else if (caPct !== null) {
      finalScore = Math.round(caPct * 10) / 10;
    }
  }

  if (finalScore !== null) {
    finalScore = Math.max(0, Math.min(100, finalScore));
    if (!eotMarkedDns) {
      if (criteria.score_scale_mode === 'percent_to_150') {
        endOfTermPrimary150 = convertPercentTo150(finalScore);
      } else if (endOfTermPrimary150 === null && options?.isPrimary) {
        endOfTermPrimary150 = convertPercentTo150(finalScore);
      }
    }
  }

  const rawMarks = computeRawSubjectMarks(assessmentScores, cols, criteria, dns);
  return {
    caPct,
    eotPct,
    finalScore,
    endOfTermPrimary150,
    rawCaSum: rawMarks.rawCaSum,
    rawEotScore: rawMarks.rawEotScore,
    rawFinalScore: rawMarks.rawFinalScore,
  };
}

const NUMBER_WORDS: Record<number, string> = {
  1: 'one',
  2: 'two',
  3: 'three',
  4: 'four',
  5: 'five',
  6: 'six',
  7: 'seven',
  8: 'eight',
  9: 'nine',
  10: 'ten',
  11: 'eleven',
  12: 'twelve',
};

export function formatReportTotalNote(criteria: MarksCalculationCriteria): string {
  if (criteria.total_basis === 'all_subjects') {
    return 'Note that the Total is calculated from all enrolled Subjects';
  }
  const n = Math.max(1, Math.min(12, criteria.best_subjects_count || 6));
  const word = NUMBER_WORDS[n] || String(n);
  return n === 1
    ? 'Note that the Total is calculated from the best Subject'
    : `Note that the Total is calculated from the best ${word} Subjects`;
}

export function formatCriteriaSummary(
  criteria: MarksCalculationCriteria,
  cols: AssessmentColumn[]
): string {
  const caCols = cols.filter((c) => !isEndOfTermColumn(c));
  const caLabels = caCols.length > 0 ? caCols.map((c) => c.label).join(', ') : 'Class Tests';

  const totalRule =
    criteria.total_basis === 'all_subjects'
      ? 'All subjects'
      : `Best ${criteria.best_subjects_count} subject${criteria.best_subjects_count === 1 ? '' : 's'}`;

  const scaleNote =
    criteria.score_scale_mode === 'raw'
      ? ' · Report Card: Exact entered marks (no conversion)'
      : criteria.score_scale_mode === 'custom_scale' && criteria.report_max_marks
      ? ` · Conversion: Entered /${criteria.entered_max_marks || 100} → Report Card /${criteria.report_max_marks}`
      : criteria.score_scale_mode === 'percent_to_150'
      ? ' · ECZ Primary Scale: Convert % → Out of 150'
      : criteria.score_scale_mode === '150_to_percent'
      ? ' · ECZ Secondary Scale: Convert Out of 150 → %'
      : ' · ECZ Auto (Primary /150 · Secondary /100%)';

  if (criteria.final_formula === 'end_of_term_only') {
    return `End of Term Exam (100%) · Total: ${totalRule}${scaleNote}`;
  }

  if (criteria.final_formula === 'direct_sum') {
    return `Sum of Tests & Exam · Total: ${totalRule}${scaleNote}`;
  }

  const caRule =
    criteria.ca_mode === 'equal_average'
      ? `Average of ${caLabels}`
      : criteria.ca_mode === 'best_n'
      ? `Best ${criteria.ca_best_n} of ${caLabels}`
      : criteria.ca_mode === 'custom_weights'
      ? `Custom weights on ${caLabels}`
      : `Sum of ${caLabels}`;

  return `${criteria.ca_weight_pct}% CA (${caRule}) + ${criteria.eot_weight_pct}% Exam · Total: ${totalRule}${scaleNote}`;
}

export interface CriteriaExampleWalkthrough {
  usingDefaultSampleTests: boolean;
  sampleInputs: {
    id: string;
    label: string;
    score: number;
    maxMarks: number;
    category: 'ca' | 'end_of_term';
    pct: number;
    weightPct?: number;
  }[];
  caPct: number | null;
  caExplanation: string;
  eotPct: number | null;
  eotExplanation: string;
  finalScore: number | null;
  converted150Score: number | null;
  displayResultLabel: string;
  scaleExplanation: string;
  finalExplanation: string;
  reportTotalRuleText: string;
}

export function buildCriteriaExampleWalkthrough(
  criteria: MarksCalculationCriteria,
  cols: AssessmentColumn[]
): CriteriaExampleWalkthrough {
  const hasAnyCols = cols.length > 0;
  const sampleCols: AssessmentColumn[] = hasAnyCols
    ? cols
    : [
        { id: 'sample_t1', label: 'TEST 1', max_marks: 20, category: 'ca', weight_pct: 20 },
        { id: 'sample_t2', label: 'TEST 2', max_marks: 20, category: 'ca', weight_pct: 20 },
        { id: 'sample_eot', label: 'END OF TERM', max_marks: 60, category: 'end_of_term', weight_pct: 60 },
      ];

  const caRatios = [0.8, 0.6, 0.9, 0.7, 0.85];
  let caIdx = 0;
  const sampleScores: Record<string, number | null> = {};
  const sampleInputs: CriteriaExampleWalkthrough['sampleInputs'] = [];

  sampleCols.forEach((col) => {
    const isEot = isEndOfTermColumn(col);
    const max = Math.max(1, Number(col.max_marks) || 20);
    const ratio = isEot ? 0.75 : caRatios[caIdx++ % caRatios.length];
    const score = Math.max(1, Math.min(max, Math.round(max * ratio)));
    sampleScores[col.id] = score;
    sampleInputs.push({
      id: col.id,
      label: col.label,
      score,
      maxMarks: max,
      category: isEot ? 'end_of_term' : 'ca',
      pct: Math.round((score / max) * 100),
      weightPct: col.weight_pct,
    });
  });

  const computed = computeSubjectMarksFromCriteria(sampleScores, sampleCols, criteria, {
    isPrimary: criteria.score_scale_mode === 'percent_to_150',
  });
  const caItems = sampleInputs.filter((s) => s.category === 'ca');
  const eotItems = sampleInputs.filter((s) => s.category === 'end_of_term');

  let caExplanation = 'No class tests set up yet — using direct C.A score if entered.';
  if (criteria.final_formula === 'end_of_term_only') {
    caExplanation = 'Skipped — Final mark uses only the End of Term Exam.';
  } else if (criteria.final_formula === 'direct_sum') {
    caExplanation =
      caItems.length > 0
        ? `Class test marks (${caItems.map((i) => `${i.score}/${i.maxMarks}`).join(' + ')}) are added directly with the exam.`
        : 'All marks are added directly without a separate Class Tests step.';
  } else if (caItems.length > 0 && computed.caPct !== null) {
    if (criteria.ca_mode === 'equal_average') {
      caExplanation = `Average of ${caItems.map((i) => `${i.pct}%`).join(' and ')} = ${computed.caPct}%`;
    } else if (criteria.ca_mode === 'best_n') {
      const top = [...caItems].sort((a, b) => b.pct - a.pct).slice(0, Math.max(1, criteria.ca_best_n));
      caExplanation = `Best ${top.length}: ${top.map((i) => `${i.label} (${i.pct}%)`).join(', ')} = ${computed.caPct}%`;
    } else if (criteria.ca_mode === 'custom_weights') {
      caExplanation = `Weighted by each test's custom % (${caItems
        .map((i) => `${i.pct}%×${i.weightPct && i.weightPct > 0 ? i.weightPct : i.maxMarks}`)
        .join(', ')}) = ${computed.caPct}%`;
    } else {
      const obtained = caItems.reduce((s, i) => s + i.score, 0);
      const totalMax = caItems.reduce((s, i) => s + i.maxMarks, 0);
      caExplanation = `${obtained} out of ${totalMax} total marks = ${computed.caPct}%`;
    }
  }

  let eotExplanation = 'No End of Term exam column added yet.';
  if (eotItems.length > 0 && computed.eotPct !== null) {
    const firstEot = eotItems[0];
    eotExplanation = `${firstEot.score} out of ${firstEot.maxMarks} = ${Math.round(computed.eotPct)}%`;
  }

  let finalExplanation = 'Add at least one test or exam to see the final mark calculation.';
  if (computed.finalScore !== null) {
    if (criteria.final_formula === 'end_of_term_only') {
      finalExplanation = `Takes 100% of End of Term (${computed.eotPct !== null ? Math.round(computed.eotPct) : computed.finalScore}%) = ${computed.finalScore}%`;
    } else if (criteria.final_formula === 'direct_sum') {
      const obtainedAll = sampleInputs.reduce((s, i) => s + i.score, 0);
      const maxAll = sampleInputs.reduce((s, i) => s + i.maxMarks, 0);
      finalExplanation = `${obtainedAll} out of ${maxAll} combined marks = ${computed.finalScore}%`;
    } else if (computed.caPct !== null && computed.eotPct !== null) {
      const totalW = criteria.ca_weight_pct + criteria.eot_weight_pct;
      if (totalW > 0) {
        finalExplanation = `(${computed.caPct}% × ${criteria.ca_weight_pct}%) + (${Math.round(computed.eotPct)}% × ${criteria.eot_weight_pct}%)${
          totalW !== 100 ? ` ÷ ${totalW}%` : ''
        } = ${computed.finalScore}%`;
      }
    } else if (computed.eotPct !== null) {
      finalExplanation = `Only End of Term score entered so far = ${computed.finalScore}%`;
    } else if (computed.caPct !== null) {
      finalExplanation = `Only Class Tests entered so far = ${computed.finalScore}%`;
    }
  }

  const converted150Score =
    computed.finalScore !== null ? convertPercentTo150(computed.finalScore) : null;

  let displayResultLabel = computed.finalScore !== null ? `${computed.finalScore}%` : '—';
  let scaleExplanation = '';
  if (criteria.score_scale_mode === 'raw') {
    const rawMarks = computeRawSubjectMarks(sampleScores, sampleCols, criteria);
    if (criteria.final_formula !== 'end_of_term_only' && caItems.length > 0) {
      caExplanation = `Raw class test marks added as entered: ${caItems.map((i) => i.score).join(' + ')} = ${rawMarks.rawCaSum ?? 0}`;
    }
    if (eotItems.length > 0 && rawMarks.rawEotScore !== null) {
      eotExplanation = `Raw End of Term mark kept exactly as entered: ${rawMarks.rawEotScore}`;
    }
    if (rawMarks.rawFinalScore !== null) {
      displayResultLabel = String(rawMarks.rawFinalScore);
      if (criteria.final_formula === 'end_of_term_only') {
        finalExplanation = `Takes End of Term mark directly as entered: ${rawMarks.rawFinalScore}`;
      } else if (rawMarks.rawCaSum !== null && rawMarks.rawEotScore !== null) {
        finalExplanation = `Raw marks added as entered: ${rawMarks.rawCaSum} + ${rawMarks.rawEotScore} = ${rawMarks.rawFinalScore}`;
      } else {
        finalExplanation = `Raw entered mark kept as ${rawMarks.rawFinalScore}`;
      }
      scaleExplanation = 'Marks stay raw as entered without converting to % or /150.';
    }
  } else if (computed.finalScore !== null && converted150Score !== null) {
    if (criteria.score_scale_mode === 'custom_scale' && criteria.report_max_marks) {
      const scaledCustom = convertScoreBetweenScales(computed.finalScore, 100, criteria.report_max_marks);
      displayResultLabel = `${scaledCustom} / ${criteria.report_max_marks}`;
      scaleExplanation = `Converted from ${computed.finalScore}% to Report Card scale (/${criteria.report_max_marks}) = ${scaledCustom} / ${criteria.report_max_marks}.`;
    } else if (criteria.score_scale_mode === 'percent_to_150') {
      displayResultLabel = `${converted150Score} / 150`;
      scaleExplanation = `ECZ Primary scale: ${computed.finalScore}% × 150 ÷ 100 = ${converted150Score} / 150.`;
    } else if (criteria.score_scale_mode === '150_to_percent') {
      displayResultLabel = `${computed.finalScore}%`;
      scaleExplanation = `ECZ Secondary scale: ${converted150Score} ÷ 150 × 100 = ${convert150ToPercent(converted150Score)}%.`;
    } else {
      displayResultLabel = `${computed.finalScore}%`;
      scaleExplanation = `ECZ Automatic: Primary (Grades 1–7) converts ${computed.finalScore}% → ${converted150Score} / 150; Secondary shows ${computed.finalScore}%.`;
    }
  }

  const reportTotalRuleText =
    criteria.total_basis === 'all_subjects'
      ? 'Every subject the pupil takes is added into their report total.'
      : `Only the pupil's best ${criteria.best_subjects_count} subject${
          criteria.best_subjects_count === 1 ? '' : 's'
        } count toward their report total and position.`;

  return {
    usingDefaultSampleTests: !hasAnyCols,
    sampleInputs,
    caPct: computed.caPct,
    caExplanation,
    eotPct: computed.eotPct,
    eotExplanation,
    finalScore: computed.finalScore,
    converted150Score,
    displayResultLabel,
    scaleExplanation,
    finalExplanation,
    reportTotalRuleText,
  };
}

export function getReportTableColumnWidths(reportCols: ReportCardColumnConfig[]): {
  subjectWidthPct: number;
  colWidthPcts: number[];
} {
  const n = reportCols.length;
  if (n === 0) return { subjectWidthPct: 100, colWidthPcts: [] };
  if (n === 1) return { subjectWidthPct: 65, colWidthPcts: [35] };
  if (n === 2) return { subjectWidthPct: 50, colWidthPcts: [26, 24] };
  const subjectWidthPct = Math.max(28, 100 - n * 15);
  const each = Number(((100 - subjectWidthPct) / n).toFixed(2));
  return {
    subjectWidthPct,
    colWidthPcts: reportCols.map(() => each),
  };
}

export function getReportColumnTotalIndex(
  reportCols: ReportCardColumnConfig[],
  assessmentCols: AssessmentColumn[]
): number {
  if (reportCols.length === 0) return -1;
  const eotSummaryIdx = reportCols.findIndex((c) => c.kind === 'eot_summary');
  if (eotSummaryIdx !== -1) return eotSummaryIdx;
  const eotColIdx = reportCols.findIndex((c) => {
    if (c.kind !== 'assessment') return false;
    const matched = assessmentCols.find((a) => a.id === (c.col_id || c.id));
    return matched ? isEndOfTermColumn(matched) : c.label.toUpperCase().includes('END');
  });
  if (eotColIdx !== -1) return eotColIdx;
  return reportCols.length - 1;
}

export function getReportColumnDisplayCell(
  col: ReportCardColumnConfig,
  sub: {
    didNotSit: boolean;
    isCaDns?: boolean;
    isEotDns?: boolean;
    isRawScale?: boolean;
    assessmentDns?: Record<string, boolean>;
    assessmentValues?: Record<string, number | string | null>;
    continuousAssessmentPct?: number | null;
    continuousAssessmentRaw?: number | null;
    endOfTermPrimary150?: number | null;
    marksNumeric?: number | null;
  },
  isPrimary: boolean,
  assessmentCols: AssessmentColumn[]
): { text: string; isDns: boolean } {
  if (col.kind === 'ca_summary') {
    if (sub.didNotSit || sub.isCaDns) {
      return { text: 'DNS', isDns: true };
    }
    if (sub.isRawScale) {
      const rawCa = sub.continuousAssessmentRaw ?? sub.continuousAssessmentPct;
      if (rawCa !== null && rawCa !== undefined) {
        return { text: String(rawCa), isDns: false };
      }
      return { text: '-', isDns: false };
    }
    if (sub.continuousAssessmentPct !== null && sub.continuousAssessmentPct !== undefined) {
      return { text: `${sub.continuousAssessmentPct}%`, isDns: false };
    }
    return { text: '-', isDns: false };
  }

  if (col.kind === 'eot_summary') {
    if (sub.didNotSit || sub.isEotDns) {
      return { text: 'DNS', isDns: true };
    }
    const endRaw = isPrimary && !sub.isRawScale ? sub.endOfTermPrimary150 : sub.marksNumeric;
    return {
      text: endRaw !== null && endRaw !== undefined ? String(endRaw) : '—',
      isDns: false,
    };
  }

  const targetId = col.col_id || col.id;
  const matchedCol = assessmentCols.find(
    (a) => a.id === targetId || a.label.toUpperCase() === col.label.toUpperCase()
  );
  const resolvedId = matchedCol?.id || targetId;
  const val = sub.assessmentValues?.[resolvedId];
  const isColDns =
    sub.didNotSit || Boolean(sub.assessmentDns?.[resolvedId]) || val === 'DNS';

  if (isColDns) {
    return { text: 'DNS', isDns: true };
  }
  if (typeof val === 'number') {
    if (sub.isRawScale) {
      return { text: String(val), isDns: false };
    }
    if (matchedCol && isEndOfTermColumn(matchedCol) && isPrimary && matchedCol.max_marks === 150) {
      return { text: String(val), isDns: false };
    }
    if (matchedCol) {
      return { text: `${val}/${matchedCol.max_marks}`, isDns: false };
    }
    return { text: String(val), isDns: false };
  }
  return { text: '—', isDns: false };
}

export function getClassSortRank(c: SchoolClass): [number, number, string] {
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

export function sortClassesNaturally(list: SchoolClass[]): SchoolClass[] {
  return [...list].sort((a, b) => {
    const ra = getClassSortRank(a);
    const rb = getClassSortRank(b);
    if (ra[0] !== rb[0]) return ra[0] - rb[0];
    if (ra[1] !== rb[1]) return ra[1] - rb[1];
    return ra[2].localeCompare(rb[2]);
  });
}

export function extractClassGradeNumber(c: SchoolClass): number | null {
  const name = `${c.class_name || ''}`.trim();
  const gradeMatch = name.match(/grade\s*(\d+)/i);
  if (gradeMatch) return Number(gradeMatch[1]);
  const formMatch = name.match(/form\s*(\d+)/i);
  if (formMatch) {
    // Map Form 1..5 cleanly to Grade 8..12 equivalents
    return Number(formMatch[1]) + 7;
  }
  const numMatch = name.match(/\b(\d+)\b/);
  return numMatch ? Number(numMatch[1]) : null;
}

export function matchClassesForEczBand(
  classes: SchoolClass[],
  band: EczDivisionBand
): SchoolClass[] {
  const sorted = sortClassesNaturally(classes);
  if (band === 'ecz_ece') {
    return sorted.filter((c) => {
      const n = `${c.class_name || ''}`.toLowerCase();
      return (
        c.section_division === 'ECE' ||
        n.includes('baby') ||
        n.includes('nursery') ||
        n.includes('middle') ||
        n.includes('reception') ||
        n.includes('ece')
      );
    });
  }
  const spec = ECZ_DIVISION_POLICY_PRESETS[band];
  if (spec?.suggestedMinGrade !== undefined && spec?.suggestedMaxGrade !== undefined) {
    return sorted.filter((c) => {
      const g = extractClassGradeNumber(c);
      return g !== null && g >= spec.suggestedMinGrade! && g <= spec.suggestedMaxGrade!;
    });
  }
  return [];
}

