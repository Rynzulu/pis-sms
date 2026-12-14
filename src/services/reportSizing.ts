import { ReportCardLayoutConfig } from '../types';

export const DEFAULT_REPORT_CARD_LAYOUT: ReportCardLayoutConfig = {
  logoSizePx: 90,
  schoolNamePx: 27,
  addressContactPx: 15,
  sectionTitlePx: 12,
  reportTitlePx: 20,
  metaFontPx: 15,
  tableWidthPct: 100,
  tableHeaderPx: 15,
  subjectFontPt: 13.5,
  scoreFontPt: 13,
  tableRowPadTopPx: 5,
  tableRowPadBottomPx: 9,
  tableLineHeight: 1.3,
  commentsFontPx: 15.5,
  pointsFontPx: 17,
  gradingTitlePx: 12.5,
  gradingTableWidthPx: 280,
  gradingFontPt: 13,
  gradingRowPadTopPx: 5,
  gradingRowPadBottomPx: 9,
  noteFontPx: 14,
  pageMarginMm: 8,
};

function clampVal(val: unknown, fallback: number, min: number, max: number, step = 0.5): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(min, Math.min(max, num));
  return Math.round(clamped / step) * step;
}

export function normalizeReportCardLayout(
  partial?: Partial<ReportCardLayoutConfig> | null
): ReportCardLayoutConfig {
  const d = DEFAULT_REPORT_CARD_LAYOUT;
  if (!partial) return { ...d };
  return {
    logoSizePx: clampVal(partial.logoSizePx, d.logoSizePx, 44, 140, 2),
    schoolNamePx: clampVal(partial.schoolNamePx, d.schoolNamePx, 16, 40, 1),
    addressContactPx: clampVal(partial.addressContactPx, d.addressContactPx, 10, 24, 0.5),
    sectionTitlePx: clampVal(partial.sectionTitlePx, d.sectionTitlePx, 9, 20, 0.5),
    reportTitlePx: clampVal(partial.reportTitlePx, d.reportTitlePx, 14, 32, 1),
    metaFontPx: clampVal(partial.metaFontPx, d.metaFontPx, 10, 22, 0.5),
    tableWidthPct: clampVal(partial.tableWidthPct, d.tableWidthPct, 65, 100, 1),
    tableHeaderPx: clampVal(partial.tableHeaderPx, d.tableHeaderPx, 10, 22, 0.5),
    subjectFontPt: clampVal(partial.subjectFontPt, d.subjectFontPt, 8.5, 20, 0.5),
    scoreFontPt: clampVal(partial.scoreFontPt, d.scoreFontPt, 8.5, 20, 0.5),
    tableRowPadTopPx: clampVal(partial.tableRowPadTopPx, d.tableRowPadTopPx, 2, 18, 1),
    tableRowPadBottomPx: clampVal(partial.tableRowPadBottomPx, d.tableRowPadBottomPx, 2, 20, 1),
    tableLineHeight: clampVal(partial.tableLineHeight, d.tableLineHeight, 1.05, 1.9, 0.05),
    commentsFontPx: clampVal(partial.commentsFontPx, d.commentsFontPx, 10, 22, 0.5),
    pointsFontPx: clampVal(partial.pointsFontPx, d.pointsFontPx, 11, 26, 0.5),
    gradingTitlePx: clampVal(partial.gradingTitlePx, d.gradingTitlePx, 9, 20, 0.5),
    gradingTableWidthPx: clampVal(partial.gradingTableWidthPx, d.gradingTableWidthPx, 180, 560, 10),
    gradingFontPt: clampVal(partial.gradingFontPt, d.gradingFontPt, 8, 18, 0.5),
    gradingRowPadTopPx: clampVal(partial.gradingRowPadTopPx, d.gradingRowPadTopPx, 2, 18, 1),
    gradingRowPadBottomPx: clampVal(partial.gradingRowPadBottomPx, d.gradingRowPadBottomPx, 2, 20, 1),
    noteFontPx: clampVal(partial.noteFontPx, d.noteFontPx, 9, 20, 0.5),
    pageMarginMm: clampVal(partial.pageMarginMm, d.pageMarginMm, 4, 25, 1),
  };
}

export interface PrimaryReportLayoutMetrics {
  containerPaddingPx: number;
  logoSizePx: number;
  schoolTitlePx: number;
  subtitlePx: number;
  reportHeadingPx: number;
  metaFontPx: number;
  tableHeaderPx: number;
  tableBodyPx: number;
  cellPadY: number;
  cellPadX: number;
  commentFontPx: number;
  pointsFontPx: number;
  gradingTableWidthPx: number;
  gradingFontPx: number;
  gradingPadY: number;
  noteFontPx: number;
  sectionGapPx: number;
}

export interface SecondaryReportLayoutMetrics {
  containerPaddingPx: number;
  logoSizePx: number;
  schoolTitlePx: number;
  mottoPx: number;
  contactPx: number;
  bannerFontPx: number;
  bannerPadY: number;
  dossierFontPx: number;
  dossierPadY: number;
  sectionHeaderFontPx: number;
  tableHeaderPx: number;
  tableBodyPx: number;
  cellPadY: number;
  cellPadX: number;
  summaryFontPx: number;
  summaryPadY: number;
  scaleTitlePx: number;
  scaleFontPx: number;
  scaleDescFontPx: number;
  scalePadY: number;
  commentFontPx: number;
  commentPadY: number;
  sectionGapPx: number;
}

function clampFontScale(fontScale?: number): number {
  const numeric = Number(fontScale);
  if (!Number.isFinite(numeric) || numeric <= 0) return 1;
  return Math.max(0.85, Math.min(1.5, numeric));
}

function scalePx(base: number, scale: number): number {
  return Math.round(base * scale * 2) / 2;
}

export function getPrimaryReportMetrics(
  subjectCount: number,
  fontScale = 1
): PrimaryReportLayoutMetrics {
  const n = Math.max(1, subjectCount);
  const scale = clampFontScale(fontScale);
  // Gently taper vertical padding/gaps at larger font sizes so content still fits cleanly on A4
  const gapScale = scale > 1.02 ? Math.max(0.7, 1 - (scale - 1) * 0.5) : 1;
  const widthScale = scale > 1 ? Math.min(1.32, 1 + (scale - 1) * 0.65) : 1;

  let base: PrimaryReportLayoutMetrics;

  if (n <= 6) {
    base = {
      containerPaddingPx: 28,
      logoSizePx: 46,
      schoolTitlePx: 27,
      subtitlePx: 14,
      reportHeadingPx: 22,
      metaFontPx: 15,
      tableHeaderPx: 15,
      tableBodyPx: 16,
      cellPadY: 12,
      cellPadX: 16,
      commentFontPx: 15,
      pointsFontPx: 17,
      gradingTableWidthPx: 330,
      gradingFontPx: 13,
      gradingPadY: 5,
      noteFontPx: 13,
      sectionGapPx: 18,
    };
  } else if (n <= 8) {
    base = {
      containerPaddingPx: 26,
      logoSizePx: 42,
      schoolTitlePx: 25,
      subtitlePx: 13.5,
      reportHeadingPx: 20,
      metaFontPx: 14.5,
      tableHeaderPx: 14.5,
      tableBodyPx: 15,
      cellPadY: 9.5,
      cellPadX: 15,
      commentFontPx: 14.5,
      pointsFontPx: 16,
      gradingTableWidthPx: 310,
      gradingFontPx: 12.5,
      gradingPadY: 4.5,
      noteFontPx: 12.5,
      sectionGapPx: 15,
    };
  } else if (n <= 10) {
    base = {
      containerPaddingPx: 22,
      logoSizePx: 38,
      schoolTitlePx: 23,
      subtitlePx: 12.5,
      reportHeadingPx: 19,
      metaFontPx: 13.5,
      tableHeaderPx: 13.5,
      tableBodyPx: 14,
      cellPadY: 7.5,
      cellPadX: 14,
      commentFontPx: 13.5,
      pointsFontPx: 15,
      gradingTableWidthPx: 290,
      gradingFontPx: 12,
      gradingPadY: 4,
      noteFontPx: 12,
      sectionGapPx: 12,
    };
  } else {
    base = {
      containerPaddingPx: 18,
      logoSizePx: 34,
      schoolTitlePx: 21,
      subtitlePx: 12,
      reportHeadingPx: 18,
      metaFontPx: 12.5,
      tableHeaderPx: 12.5,
      tableBodyPx: 13,
      cellPadY: 5.5,
      cellPadX: 12,
      commentFontPx: 12.5,
      pointsFontPx: 14,
      gradingTableWidthPx: 270,
      gradingFontPx: 11,
      gradingPadY: 3.5,
      noteFontPx: 11.5,
      sectionGapPx: 10,
    };
  }

  return {
    containerPaddingPx: Math.max(12, Math.round(base.containerPaddingPx * gapScale)),
    logoSizePx: Math.round(base.logoSizePx * (1 + (scale - 1) * 0.3)),
    schoolTitlePx: scalePx(base.schoolTitlePx, scale),
    subtitlePx: scalePx(base.subtitlePx, scale),
    reportHeadingPx: scalePx(base.reportHeadingPx, scale),
    metaFontPx: scalePx(base.metaFontPx, scale),
    tableHeaderPx: scalePx(base.tableHeaderPx, scale),
    tableBodyPx: scalePx(base.tableBodyPx, scale),
    cellPadY: Math.max(4, Math.round(base.cellPadY * gapScale * 2) / 2),
    cellPadX: base.cellPadX,
    commentFontPx: scalePx(base.commentFontPx, scale),
    pointsFontPx: scalePx(base.pointsFontPx, scale),
    gradingTableWidthPx: Math.round(base.gradingTableWidthPx * widthScale),
    gradingFontPx: scalePx(base.gradingFontPx, scale),
    gradingPadY: Math.max(3, Math.round(base.gradingPadY * gapScale * 2) / 2),
    noteFontPx: scalePx(base.noteFontPx, scale),
    sectionGapPx: Math.max(8, Math.round(base.sectionGapPx * gapScale)),
  };
}

export function getSecondaryReportMetrics(
  subjectCount: number,
  assessmentColCount = 3,
  fontScale = 1
): SecondaryReportLayoutMetrics {
  const n = Math.max(1, subjectCount);
  const wideCols = assessmentColCount >= 4;
  const scale = clampFontScale(fontScale);
  const gapScale = scale > 1.02 ? Math.max(0.7, 1 - (scale - 1) * 0.5) : 1;

  let base: SecondaryReportLayoutMetrics;

  if (n <= 7) {
    base = {
      containerPaddingPx: 24,
      logoSizePx: 66,
      schoolTitlePx: 24,
      mottoPx: 12.5,
      contactPx: 11,
      bannerFontPx: 15.5,
      bannerPadY: 9,
      dossierFontPx: 12.5,
      dossierPadY: 10,
      sectionHeaderFontPx: 12.5,
      tableHeaderPx: wideCols ? 10.5 : 11,
      tableBodyPx: 13,
      cellPadY: 10,
      cellPadX: wideCols ? 7 : 10,
      summaryFontPx: 12,
      summaryPadY: 9,
      scaleTitlePx: 11,
      scaleFontPx: 10,
      scaleDescFontPx: 8.5,
      scalePadY: 5.5,
      commentFontPx: 13,
      commentPadY: 13,
      sectionGapPx: 15,
    };
  } else if (n <= 10) {
    base = {
      containerPaddingPx: 22,
      logoSizePx: 60,
      schoolTitlePx: 22.5,
      mottoPx: 12,
      contactPx: 10.5,
      bannerFontPx: 14.5,
      bannerPadY: 8,
      dossierFontPx: 11.5,
      dossierPadY: 8.5,
      sectionHeaderFontPx: 11.5,
      tableHeaderPx: wideCols ? 10 : 10.5,
      tableBodyPx: 12,
      cellPadY: 7.5,
      cellPadX: wideCols ? 6 : 8.5,
      summaryFontPx: 11.5,
      summaryPadY: 7.5,
      scaleTitlePx: 10,
      scaleFontPx: 9.5,
      scaleDescFontPx: 8,
      scalePadY: 4.5,
      commentFontPx: 12,
      commentPadY: 11,
      sectionGapPx: 12,
    };
  } else {
    base = {
      containerPaddingPx: 18,
      logoSizePx: 54,
      schoolTitlePx: 21,
      mottoPx: 11,
      contactPx: 9.5,
      bannerFontPx: 13.5,
      bannerPadY: 7,
      dossierFontPx: 11,
      dossierPadY: 7,
      sectionHeaderFontPx: 11,
      tableHeaderPx: 9.5,
      tableBodyPx: 11,
      cellPadY: 5.5,
      cellPadX: wideCols ? 5 : 7,
      summaryFontPx: 10.5,
      summaryPadY: 6,
      scaleTitlePx: 9.5,
      scaleFontPx: 8.8,
      scaleDescFontPx: 7.3,
      scalePadY: 4,
      commentFontPx: 11.5,
      commentPadY: 9.5,
      sectionGapPx: 10,
    };
  }

  return {
    containerPaddingPx: Math.max(12, Math.round(base.containerPaddingPx * gapScale)),
    logoSizePx: Math.round(base.logoSizePx * (1 + (scale - 1) * 0.25)),
    schoolTitlePx: scalePx(base.schoolTitlePx, scale),
    mottoPx: scalePx(base.mottoPx, scale),
    contactPx: scalePx(base.contactPx, scale),
    bannerFontPx: scalePx(base.bannerFontPx, scale),
    bannerPadY: Math.max(5, Math.round(base.bannerPadY * gapScale)),
    dossierFontPx: scalePx(base.dossierFontPx, scale),
    dossierPadY: Math.max(6, Math.round(base.dossierPadY * gapScale)),
    sectionHeaderFontPx: scalePx(base.sectionHeaderFontPx, scale),
    tableHeaderPx: scalePx(base.tableHeaderPx, scale),
    tableBodyPx: scalePx(base.tableBodyPx, scale),
    cellPadY: Math.max(4, Math.round(base.cellPadY * gapScale * 2) / 2),
    cellPadX: base.cellPadX,
    summaryFontPx: scalePx(base.summaryFontPx, scale),
    summaryPadY: Math.max(5, Math.round(base.summaryPadY * gapScale)),
    scaleTitlePx: scalePx(base.scaleTitlePx, scale),
    scaleFontPx: scalePx(base.scaleFontPx, scale),
    scaleDescFontPx: scalePx(base.scaleDescFontPx, scale),
    scalePadY: Math.max(3, Math.round(base.scalePadY * gapScale * 2) / 2),
    commentFontPx: scalePx(base.commentFontPx, scale),
    commentPadY: Math.max(7, Math.round(base.commentPadY * gapScale)),
    sectionGapPx: Math.max(7, Math.round(base.sectionGapPx * gapScale)),
  };
}
