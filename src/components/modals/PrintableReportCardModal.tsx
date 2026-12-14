import React, { useState, useEffect } from 'react';
import {
  Printer,
  X,
  Sliders,
  Lock,
  Unlock,
  Download,
  Users,
  CheckCircle2,
  FileText,
  Loader2,
  ArrowLeft,
  Trash2,
  Plus,
  RotateCcw,
  Edit3,
  Check,
  FolderDown,
  Award,
  Globe,
} from 'lucide-react';
import { Student, SystemInfo, AssessmentColumn, ResultLockConfig, GradingPolicyRule } from '../../types';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import { logResultDownloadEvent } from '../../services/auditLogger';
import { downloadHtmlReportCardsAsPdf, saveHtmlReportCardsToFolder } from '../../services/pdfGenerator';
import {
  getReportTableColumnWidths,
  getReportColumnTotalIndex,
  getReportColumnDisplayCell,
} from '../../services/marksCriteria';
import { ReportCardLayoutControls } from '../exam/ReportCardLayoutControls';
import { YearTermSelector } from '../common/YearTermSelector';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const AssessmentRowsAndCriteriaPanel = lazyWithRetry(
  () => import('../exam/AssessmentRowsAndCriteriaPanel').then((m) => ({ default: m.AssessmentRowsAndCriteriaPanel })),
  { moduleName: 'Assessment Rows & Criteria' }
);

interface PrintableReportCardModalProps {
  student?: Student;
  initialTerm?: string;
  onClose: () => void;
}

const extractTermAndYear = (termLabel: string, fallbackYear: string) => {
  const upper = String(termLabel || '').trim().toUpperCase();
  const termMatch = upper.match(/TERM\s*([1-3])/i);
  const yearMatch = upper.match(/(20\d{2})/);
  return {
    termDisplay: termMatch ? termMatch[1] : (termLabel || '2'),
    yearDisplay: yearMatch ? yearMatch[1] : (fallbackYear || '2026'),
  };
};

// Subcomponent: Individual Printable Document Layout
interface ReportDocumentProps {
  student: Student;
  termLabel: string;
  systemInfo: SystemInfo;
  resultLock: ResultLockConfig;
  isRestrictedForLearner: boolean;
  canConfigureRows?: boolean;
  isTeacherTermLocked?: boolean;
  showInlineControls?: boolean;
  policyId?: string | null;
  onRefresh?: () => void;
  onNotify?: (msg: string) => void;
}

const ReportDocument: React.FC<ReportDocumentProps> = ({
  student,
  termLabel,
  systemInfo,
  resultLock,
  isRestrictedForLearner,
  canConfigureRows = false,
  isTeacherTermLocked = false,
  showInlineControls = false,
  policyId,
  onRefresh,
  onNotify,
}) => {
  const [quickTestLabel, setQuickTestLabel] = useState('');
  const [quickTestMax, setQuickTestMax] = useState<number>(20);
  const [quickTestCategory, setQuickTestCategory] = useState<'ca' | 'end_of_term'>('ca');
  const [quickSubjectLabel, setQuickSubjectLabel] = useState('');
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editingColLabel, setEditingColLabel] = useState('');
  const report = dbStore.getOfficialScholasticReport(
    student.student_id,
    termLabel,
    policyId ? { policyId } : undefined
  );
  const currentStudent = report.student || student;
  const schoolInfo = dbStore.getSchoolInfoForStudent(student.student_id);
  const schoolName = schoolInfo.school_name || systemInfo.school_name || 'RYN ACADEMY';
  const addressLine = schoolInfo.address || systemInfo.address || '';
  const contactLine = schoolInfo.phone || systemInfo.phone || '';
  const academicYear = schoolInfo.academic_year || systemInfo.academic_year || '2026';
  const logoUrl = schoolInfo.logo_url || systemInfo.logo_url;
  const studentLockInfo = dbStore.isResultLockedForStudent(student.student_id, termLabel);

  if (isRestrictedForLearner) {
    const isPersonalHold = studentLockInfo.scope === 'student';
    return (
      <div className="p-8 sm:p-12 bg-white border-2 border-amber-200 rounded-xl max-w-2xl mx-auto text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          {isPersonalHold ? 'Report Card Withheld — Administrative Hold' : 'Report Card Pending Official Authorization'}
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          {studentLockInfo.reason || resultLock.locked_reason || 'Terminal examination results are withheld until officially authorized and released by the Headteacher or School Administrator.'}
        </p>
        <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg py-2 px-4 inline-block">
          {isPersonalHold
            ? 'Please resolve the administrative hold or fee clearance with the Accounts / Admin Office.'
            : 'Please check back once results have been released.'}
        </div>
      </div>
    );
  }

  const { termDisplay, yearDisplay } = extractTermAndYear(termLabel, academicYear);
  const hasMarks = report.subjects.some((s) => s.hasScore || s.didNotSit || s.hasAnyTestDns);
  const totalRowBlue = report.subjects.length % 2 === 0;
  const serifFont = `'Times New Roman', Times, Georgia, serif`;
  const sansFont = `Arial, Helvetica, sans-serif`;
  const layout = dbStore.getReportCardLayout(currentStudent.class_id);
  const logoColWidth = Math.max(76, layout.logoSizePx + 22);
  const fallbackCrestSize = Math.max(40, layout.logoSizePx - 8);
  const subjectCellPad = `${layout.tableRowPadTopPx}px 12px ${layout.tableRowPadBottomPx}px 10px`;
  const scoreCellPad = `${layout.tableRowPadTopPx}px 8px ${layout.tableRowPadBottomPx}px 8px`;
  const subRowSubjectPad = `${Math.max(2, layout.tableRowPadTopPx - 2)}px 12px ${Math.max(2, layout.tableRowPadBottomPx - 4)}px 22px`;
  const subRowScorePad = `${Math.max(2, layout.tableRowPadTopPx - 2)}px 8px ${Math.max(2, layout.tableRowPadBottomPx - 4)}px 8px`;
  const subRowFontPt = Math.max(7.5, layout.subjectFontPt - 2);
  const subRowScoreFontPt = Math.max(7.5, layout.scoreFontPt - 1.5);
  const gradingLabelPad = `${layout.gradingRowPadTopPx}px 12px ${layout.gradingRowPadBottomPx}px 10px`;
  const gradingRangePad = `${layout.gradingRowPadTopPx}px 8px ${layout.gradingRowPadBottomPx}px 8px`;
  const gradingRangeFontPt = Math.max(8, layout.gradingFontPt - 0.5);
  const reportColumns = report.reportColumns || dbStore.getReportCardColumns(termLabel, currentStudent.class_id);
  const assessmentColsForTerm = report.assessmentColumns || dbStore.getAssessmentColumns(termLabel);
  const { subjectWidthPct, colWidthPcts } = getReportTableColumnWidths(reportColumns);
  const totalColIdx = getReportColumnTotalIndex(reportColumns, assessmentColsForTerm);
  const reportColTargetIds = new Set(
    reportColumns.filter((c) => c.kind === 'assessment').map((c) => c.col_id || c.id)
  );

  return (
    <div
      className="printable-report-sheet report-sheet primary-report-sheet bg-white w-[794px] min-w-[794px] print:w-full print:min-w-0 print:max-w-full print:p-0 mx-auto text-[#000000]"
      style={
        {
          padding: `${layout.pageMarginMm}mm`,
          fontFamily: serifFont,
          color: '#000000',
          '--report-main-table-width': `${layout.tableWidthPct}%`,
          '--report-grading-table-width': `${layout.gradingTableWidthPx}px`,
        } as React.CSSProperties
      }
    >
      {/* Subtle Zambian National Ribbon Accent */}
      <table
        style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', marginBottom: '8px' }}
        aria-hidden="true"
      >
        <tbody>
          <tr>
            <td style={{ width: '70%', height: '4px', backgroundColor: '#198A00', padding: 0 }} />
            <td style={{ width: '10%', height: '4px', backgroundColor: '#DE2010', padding: 0 }} />
            <td style={{ width: '10%', height: '4px', backgroundColor: '#000000', padding: 0 }} />
            <td style={{ width: '10%', height: '4px', backgroundColor: '#EF7D00', padding: 0 }} />
          </tr>
        </tbody>
      </table>

      {/* Top Centered Header */}
      <div className="text-center">
        <table
          className="report-header-table w-full border-collapse"
          style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}
        >
          <tbody>
            <tr>
              <td style={{ width: `${logoColWidth}px`, verticalAlign: 'middle', textAlign: 'center', padding: '0 6px 0 0' }}>
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="School Crest"
                    width={layout.logoSizePx}
                    height={layout.logoSizePx}
                    className="object-contain mx-auto block"
                    style={{
                      width: `${layout.logoSizePx}px`,
                      height: `${layout.logoSizePx}px`,
                      maxWidth: `${layout.logoSizePx + 8}px`,
                      maxHeight: `${layout.logoSizePx}px`,
                    }}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    className="border border-[#1e3a8a] bg-[#eff6ff] text-[#1e3a8a] flex items-center justify-center font-bold mx-auto"
                    style={{
                      width: `${fallbackCrestSize}px`,
                      height: `${fallbackCrestSize}px`,
                      fontSize: `${Math.round(fallbackCrestSize * 0.36)}px`,
                      fontFamily: serifFont,
                    }}
                  >
                    {schoolName.charAt(0)}
                  </div>
                )}
              </td>
              <td style={{ verticalAlign: 'middle', textAlign: 'center', padding: '0 8px' }}>
                <h1
                  className="uppercase m-0"
                  style={{
                    fontFamily: serifFont,
                    fontSize: `${layout.schoolNamePx}px`,
                    fontWeight: 700,
                    color: '#0f2a68',
                    letterSpacing: '0.015em',
                    lineHeight: 1.18,
                    margin: 0,
                  }}
                >
                  {schoolName}
                </h1>
              </td>
              <td style={{ width: `${logoColWidth}px`, verticalAlign: 'middle', textAlign: 'center', padding: '0 0 0 6px' }}>
                {currentStudent.passport_photo_url ? (
                  <img
                    src={currentStudent.passport_photo_url}
                    alt={`${currentStudent.first_name} ${currentStudent.last_name}`}
                    width={54}
                    height={70}
                    className="object-cover mx-auto block"
                    style={{
                      width: '54px',
                      height: '70px',
                      border: '1px solid #4f81bd',
                      borderRadius: '4px',
                    }}
                  />
                ) : null}
              </td>
            </tr>
          </tbody>
        </table>

        {addressLine && (
          <p
            className="m-0"
            style={{
              fontFamily: serifFont,
              fontSize: `${layout.addressContactPx}px`,
              fontWeight: 500,
              lineHeight: 1.3,
              color: '#2563eb',
              marginTop: '3px',
            }}
          >
            {addressLine}
          </p>
        )}
        {contactLine && (
          <p
            className="m-0"
            style={{
              fontFamily: serifFont,
              fontSize: `${layout.addressContactPx}px`,
              fontWeight: 400,
              lineHeight: 1.3,
              color: '#000000',
              marginTop: '1px',
            }}
          >
            Contact: {contactLine}
          </p>
        )}
        <p
          className="m-0"
          style={{
            fontFamily: serifFont,
            fontSize: `${layout.sectionTitlePx}px`,
            fontWeight: 700,
            textDecoration: 'underline',
            lineHeight: 1.35,
            color: '#000000',
            marginTop: '3px',
          }}
        >
          {report.reportSectionTitle}
        </p>
        <h2
          className="m-0"
          style={{
            fontFamily: serifFont,
            fontSize: `${layout.reportTitlePx}px`,
            fontWeight: 700,
            lineHeight: 1.25,
            color: '#000000',
            textShadow: '0px 1px 2px rgba(0, 0, 0, 0.20)',
            marginTop: '6px',
            marginBottom: '10px',
          }}
        >
          Report Card
        </h2>
      </div>

      {/* Single Top Zambian Green Rule */}
      <div style={{ borderTop: '1.5px solid #198A00', height: 0, marginBottom: '10px' }} />

      {/* Student Metadata Row */}
      <table
        className="w-full border-collapse"
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontFamily: sansFont,
          fontSize: `${layout.metaFontPx}px`,
          color: '#000000',
        }}
      >
        <tbody>
          <tr>
            <td style={{ width: '46%', padding: '2px 4px', verticalAlign: 'top', textAlign: 'left' }}>
              <span>Child&apos;s Name: </span>
              <strong className="uppercase" style={{ fontWeight: 700 }}>
                {currentStudent.first_name} {currentStudent.last_name}
              </strong>
            </td>
            <td style={{ width: '32%', padding: '2px 4px', verticalAlign: 'top', textAlign: 'left' }}>
              <span>Grade: </span>
              <strong className="uppercase" style={{ fontWeight: 700 }}>
                {report.reportGradeDisplay}
              </strong>
            </td>
            <td style={{ width: '22%', padding: '2px 4px', verticalAlign: 'top', textAlign: 'left', lineHeight: 1.4 }}>
              <div>
                <span>YEAR: </span>
                <strong style={{ fontWeight: 700 }}>{yearDisplay}</strong>
              </div>
              <div>
                <span>TERM: </span>
                <strong style={{ fontWeight: 700 }}>{termDisplay}</strong>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Bottom Double Zambian Green & Copper-Orange Rule */}
      <div style={{ marginTop: '4px', marginBottom: '12px' }}>
        <div style={{ borderTop: '1.5px solid #198A00', height: 0, marginBottom: '2px' }} />
        <div style={{ borderTop: '1px solid #EF7D00', height: 0 }} />
      </div>

      {/* Dynamic Results Table */}
      <div style={{ marginBottom: '14px' }}>
        <table
          data-main-marks-table="true"
          className="border-collapse"
          style={{
            border: '1px solid #4f81bd',
            width: `${layout.tableWidthPct}%`,
            margin: '0 auto',
            borderCollapse: 'collapse',
            tableLayout: 'fixed',
          }}
        >
          <colgroup>
            <col style={{ width: `${subjectWidthPct}%` }} />
            {colWidthPcts.map((w, wIdx) => (
              <col key={wIdx} style={{ width: `${w}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr
              style={{
                backgroundColor: '#ffffff',
                borderBottom: '1px solid #4f81bd',
                fontFamily: serifFont,
                fontSize: `${layout.tableHeaderPx}px`,
                fontWeight: 700,
                fontStyle: 'italic',
                color: '#000000',
              }}
            >
              <th
                className="text-left align-bottom"
                style={{
                  width: `${subjectWidthPct}%`,
                  padding: '6px 10px 9px 10px',
                  borderRight: '1px solid #4f81bd',
                  lineHeight: 1.3,
                }}
              >
                SUBJECT
              </th>
              {reportColumns.map((col, cIdx) => {
                const isEditingCol = editingColId === col.id;
                return (
                  <th
                    key={col.id}
                    className="text-center align-bottom"
                    style={{
                      width: `${colWidthPcts[cIdx] ?? 24}%`,
                      padding: '6px 8px 9px 8px',
                      lineHeight: 1.3,
                    }}
                  >
                    {isEditingCol ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (editingColLabel.trim()) {
                            dbStore.renameReportCardColumn(col.id, editingColLabel, termLabel, currentStudent.class_id);
                            onNotify?.(`Renamed column to "${editingColLabel.trim().toUpperCase()}" for ${currentStudent.class_name || 'this class'} (${termLabel}).`);
                            onRefresh?.();
                          }
                          setEditingColId(null);
                        }}
                        className="inline-flex items-center justify-center gap-1 print:hidden font-sans not-italic"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={editingColLabel}
                          onChange={(e) => setEditingColLabel(e.target.value)}
                          className="px-1.5 py-0.5 text-[11px] font-bold uppercase border border-indigo-400 rounded w-28 text-slate-900 bg-white"
                        />
                        <button
                          type="submit"
                          className="p-0.5 text-emerald-600 hover:text-emerald-700 cursor-pointer"
                          title="Save column name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingColId(null)}
                          className="p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    ) : (
                      <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                        {canConfigureRows && !isTeacherTermLocked && !isRestrictedForLearner && cIdx > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.moveReportCardColumn(cIdx, cIdx - 1, termLabel, currentStudent.class_id);
                              onRefresh?.();
                            }}
                            className="px-0.5 text-indigo-500 hover:text-indigo-700 font-sans not-italic cursor-pointer print:hidden shrink-0"
                            title={`Move "${col.label}" left`}
                          >
                            &larr;
                          </button>
                        )}
                        <span>
                          {col.label === 'CONTINUOUS ASSESSMENT' ? (
                            <>
                              CONTINUOUS
                              <br />
                              ASSESSMENT
                            </>
                          ) : (
                            col.label
                          )}
                        </span>
                        {canConfigureRows && !isTeacherTermLocked && !isRestrictedForLearner && cIdx < reportColumns.length - 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.moveReportCardColumn(cIdx, cIdx + 1, termLabel, currentStudent.class_id);
                              onRefresh?.();
                            }}
                            className="px-0.5 text-indigo-500 hover:text-indigo-700 font-sans not-italic cursor-pointer print:hidden shrink-0"
                            title={`Move "${col.label}" right`}
                          >
                            &rarr;
                          </button>
                        )}
                        {canConfigureRows && !isTeacherTermLocked && !isRestrictedForLearner && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingColId(col.id);
                                setEditingColLabel(col.label);
                              }}
                              className="p-0.5 text-indigo-400 hover:text-indigo-600 rounded cursor-pointer print:hidden shrink-0"
                              title={`Rename "${col.label}" column for ${termLabel}`}
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.removeReportCardColumn(col.id, termLabel, currentStudent.class_id);
                                onNotify?.(`Removed "${col.label}" column for ${currentStudent.class_name || 'this class'} (${termLabel}).`);
                                onRefresh?.();
                              }}
                              className="p-0.5 text-rose-400 hover:text-rose-600 rounded cursor-pointer print:hidden shrink-0"
                              title={`Remove "${col.label}" column for ${termLabel}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {report.subjects.map((sub, idx) => {
              const rowBg = idx % 2 === 0 ? '#d2edf9' : '#ffffff';
              const visibleBreakdown = sub.breakdownRows.filter(
                (br) => !reportColTargetIds.has(br.id)
              );

              return (
                <React.Fragment key={idx}>
                  <tr
                    style={{
                      backgroundColor: rowBg,
                      borderBottom: '1px solid #d1d5db',
                    }}
                  >
                    <td
                      className="text-left"
                      style={{
                        padding: subjectCellPad,
                        borderRight: '1px solid #4f81bd',
                        borderBottom: '1px solid #d1d5db',
                        verticalAlign: 'middle',
                        fontFamily: sansFont,
                        fontSize: `${layout.subjectFontPt}pt`,
                        fontWeight: 700,
                        fontStyle: 'italic',
                        lineHeight: layout.tableLineHeight,
                        color: '#005a87',
                        whiteSpace: 'normal',
                        wordBreak: 'normal',
                        overflowWrap: 'break-word',
                      }}
                    >
                      {canConfigureRows && !isTeacherTermLocked && !isRestrictedForLearner ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="min-w-0 flex-1 break-words">{sub.primaryDisplayName}</span>
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.removeReportSubjectRowForTerm(termLabel, sub.subject, currentStudent.class_id);
                              onNotify?.(`Removed "${sub.primaryDisplayName}" row for ${currentStudent.class_name || 'this class'} (${termLabel}).`);
                              onRefresh?.();
                            }}
                            className="p-0.5 text-rose-400 hover:text-rose-600 rounded cursor-pointer print:hidden shrink-0"
                            title={`Remove ${sub.primaryDisplayName} row from ${termLabel} report card`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        sub.primaryDisplayName
                      )}
                    </td>
                    {reportColumns.map((col) => {
                      const cell = getReportColumnDisplayCell(
                        col,
                        sub,
                        report.isPrimary,
                        assessmentColsForTerm
                      );
                      return (
                        <td
                          key={col.id}
                          className="text-center"
                          style={{
                            padding: scoreCellPad,
                            borderBottom: '1px solid #d1d5db',
                            verticalAlign: 'middle',
                            fontFamily: sansFont,
                            fontSize: `${layout.scoreFontPt}pt`,
                            fontWeight: col.kind === 'ca_summary' && !cell.isDns ? 600 : 700,
                            lineHeight: layout.tableLineHeight,
                            color: cell.isDns
                              ? '#be123c'
                              : col.kind === 'ca_summary'
                              ? '#3f4894'
                              : '#4b2c85',
                          }}
                        >
                          {cell.text}
                        </td>
                      );
                    })}
                  </tr>
                  {report.marksCriteria.show_assessment_rows_on_report &&
                    !sub.didNotSit &&
                    visibleBreakdown.map((br) => (
                      <tr
                        key={`${idx}-${br.id}`}
                        style={{
                          backgroundColor: idx % 2 === 0 ? '#eef7fc' : '#f8fafc',
                          borderBottom: '1px solid #e2e8f0',
                        }}
                      >
                        <td
                          className="text-left"
                          style={{
                            padding: subRowSubjectPad,
                            borderRight: '1px solid #4f81bd',
                            borderBottom: '1px solid #e2e8f0',
                            verticalAlign: 'middle',
                            fontFamily: sansFont,
                            fontSize: `${subRowFontPt}pt`,
                            fontWeight: 600,
                            lineHeight: layout.tableLineHeight,
                            color: '#334155',
                          }}
                        >
                          &#8627; {br.label}{' '}
                          <span style={{ color: '#64748b', fontWeight: 400 }}>
                            (Max {br.maxMarks})
                          </span>
                        </td>
                        {reportColumns.map((col, cIdx) => {
                          let cellText = '';
                          let isSubDns = false;
                          const belongsHere =
                            (col.kind === 'ca_summary' && br.category === 'ca') ||
                            (col.kind === 'eot_summary' && br.category === 'end_of_term') ||
                            (col.kind === 'assessment' && (col.col_id || col.id) === br.id) ||
                            (cIdx === 0 &&
                              !reportColumns.some(
                                (rc) =>
                                  (rc.kind === 'ca_summary' && br.category === 'ca') ||
                                  (rc.kind === 'eot_summary' && br.category === 'end_of_term')
                              ));
                          if (belongsHere) {
                            if (br.didNotSit) {
                              cellText = 'DNS';
                              isSubDns = true;
                            } else if (br.score !== null) {
                              cellText = report.isRawScale
                                ? String(br.score)
                                : br.category === 'ca'
                                ? `${br.score}/${br.maxMarks} (${br.pct}%)`
                                : `${br.score}/${br.maxMarks}`;
                            } else {
                              cellText = '—';
                            }
                          }
                          return (
                            <td
                              key={col.id}
                              className="text-center"
                              style={{
                                padding: subRowScorePad,
                                borderBottom: '1px solid #e2e8f0',
                                verticalAlign: 'middle',
                                fontFamily: sansFont,
                                fontSize: `${subRowScoreFontPt}pt`,
                                fontWeight: isSubDns ? 700 : 600,
                                lineHeight: layout.tableLineHeight,
                                color: isSubDns ? '#be123c' : '#475569',
                              }}
                            >
                              {cellText}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                </React.Fragment>
              );
            })}
            {report.showTotalRow !== false && (
              <tr
                style={{
                  borderTop: '1px solid #4f81bd',
                  borderBottom: '1px solid #d1d5db',
                  backgroundColor: totalRowBlue ? '#d2edf9' : '#ffffff',
                }}
              >
                <td
                  className="text-left uppercase"
                  style={{
                    padding: subjectCellPad,
                    borderRight: '1px solid #4f81bd',
                    borderBottom: '1px solid #d1d5db',
                    verticalAlign: 'middle',
                    fontFamily: sansFont,
                    fontSize: `${layout.subjectFontPt}pt`,
                    fontWeight: 700,
                    fontStyle: 'italic',
                    lineHeight: layout.tableLineHeight,
                    color: '#000000',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>TOTAL</span>
                    {canConfigureRows && !isTeacherTermLocked && !isRestrictedForLearner && (
                      <button
                        type="button"
                        onClick={() => {
                          dbStore.setShowTotalRowForTerm(termLabel, false, currentStudent.class_id);
                          onNotify?.(`Removed TOTAL row for ${currentStudent.class_name || 'this class'} (${termLabel}).`);
                          onRefresh?.();
                        }}
                        className="p-0.5 text-rose-400 hover:text-rose-600 rounded cursor-pointer print:hidden shrink-0"
                        title={`Remove TOTAL row for ${termLabel}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </td>
                {reportColumns.map((col, cIdx) => (
                  <td
                    key={col.id}
                    className={cIdx === totalColIdx ? 'text-center' : undefined}
                    style={{
                      padding: scoreCellPad,
                      borderBottom: '1px solid #d1d5db',
                      verticalAlign: 'middle',
                      ...(cIdx === totalColIdx
                        ? {
                            fontFamily: sansFont,
                            fontSize: `${layout.scoreFontPt}pt`,
                            fontWeight: 700,
                            lineHeight: layout.tableLineHeight,
                            color: '#000000',
                          }
                        : {}),
                    }}
                  >
                    {cIdx === totalColIdx ? (hasMarks ? report.reportTotalPoints : '—') : null}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>

        {showInlineControls && canConfigureRows && !isTeacherTermLocked && !isRestrictedForLearner && (
          <div
            className="mt-2.5 mx-auto p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 font-sans text-[11px] space-y-2 print:hidden"
            style={{ width: `${layout.tableWidthPct}%` }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-emerald-950">
                Report Card Columns &amp; Rows ({currentStudent.class_name ? `${currentStudent.class_name} · ` : ''}{termLabel}):
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    dbStore.restoreDefaultReportCardColumns(termLabel, currentStudent.class_id);
                    onRefresh?.();
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Default Columns</span>
                </button>
                {report.showTotalRow === false && (
                  <button
                    type="button"
                    onClick={() => {
                      dbStore.setShowTotalRowForTerm(termLabel, true, currentStudent.class_id);
                      onRefresh?.();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Restore TOTAL Row</span>
                  </button>
                )}
                {((report.excludedReportSubjects && report.excludedReportSubjects.length > 0) || report.showTotalRow === false) && (
                  <button
                    type="button"
                    onClick={() => {
                      dbStore.resetTermReportRowsConfig(termLabel, currentStudent.class_id);
                      onRefresh?.();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore Subject Rows</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pb-1.5 border-b border-emerald-200/70">
              <span className="text-[10px] font-bold uppercase text-slate-600">Add Column:</span>
              {!reportColumns.some((c) => c.kind === 'ca_summary') && (
                <button
                  type="button"
                  onClick={() => {
                    dbStore.addReportCardColumn(
                      { id: '__ca__', label: 'CONTINUOUS ASSESSMENT', kind: 'ca_summary' },
                      termLabel,
                      currentStudent.class_id
                    );
                    onRefresh?.();
                  }}
                  className="px-2 py-0.5 rounded bg-white hover:bg-indigo-50 border border-indigo-300 text-indigo-900 font-semibold cursor-pointer"
                >
                  + CONTINUOUS ASSESSMENT
                </button>
              )}
              {[
                { label: 'TEST 1', max: 20, cat: 'ca' as const },
                { label: 'TEST 2', max: 20, cat: 'ca' as const },
                { label: 'MIDTERM', max: 30, cat: 'ca' as const },
                { label: 'END OF TERM', max: 150, cat: 'end_of_term' as const },
              ]
                .filter((p) => !reportColumns.some((c) => c.label.toUpperCase() === p.label))
                .map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      dbStore.ensureTestColumnAndAddToReport(
                        preset.label,
                        preset.max,
                        preset.cat,
                        termLabel,
                        currentStudent.class_id
                      );
                      onRefresh?.();
                    }}
                    className="px-2 py-0.5 rounded bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-semibold cursor-pointer"
                  >
                    + {preset.label}
                  </button>
                ))}
              {!reportColumns.some((c) => c.kind === 'eot_summary') && (
                <button
                  type="button"
                  onClick={() => {
                    dbStore.addReportCardColumn(
                      { id: '__eot__', label: 'END OF TERM', kind: 'eot_summary' },
                      termLabel,
                      currentStudent.class_id
                    );
                    onRefresh?.();
                  }}
                  className="px-2 py-0.5 rounded bg-white hover:bg-indigo-50 border border-indigo-300 text-indigo-900 font-semibold cursor-pointer"
                >
                  + END OF TERM SUMMARY
                </button>
              )}
              {assessmentColsForTerm
                .filter(
                  (ac) =>
                    !reportColumns.some(
                      (rc) =>
                        (rc.col_id && rc.col_id === ac.id) ||
                        rc.id === ac.id ||
                        rc.label.toUpperCase() === ac.label.toUpperCase()
                    )
                )
                .map((ac) => (
                  <button
                    key={ac.id}
                    type="button"
                    onClick={() => {
                      dbStore.addReportCardColumn(
                        {
                          id: ac.id,
                          label: ac.label,
                          kind: 'assessment',
                          col_id: ac.id,
                        },
                        termLabel,
                        currentStudent.class_id
                      );
                      onRefresh?.();
                    }}
                    className="px-2 py-0.5 rounded bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-semibold cursor-pointer"
                  >
                    + {ac.label}
                  </button>
                ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-600">Custom Test:</span>
              <input
                type="text"
                placeholder="Custom test (e.g. TEST 3)"
                value={quickTestLabel}
                onChange={(e) => setQuickTestLabel(e.target.value)}
                className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] w-36"
              />
              <select
                value={quickTestCategory}
                onChange={(e) => setQuickTestCategory(e.target.value as 'ca' | 'end_of_term')}
                className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[11px]"
              >
                <option value="ca">C.A Test</option>
                <option value="end_of_term">End of Term</option>
              </select>
              <input
                type="number"
                min={1}
                max={200}
                value={quickTestMax}
                onChange={(e) => setQuickTestMax(Number(e.target.value))}
                className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[11px] w-14 text-center font-mono"
                title="Max marks"
              />
              <button
                type="button"
                onClick={() => {
                  const label = quickTestLabel.trim();
                  if (!label) return;
                  dbStore.ensureTestColumnAndAddToReport(
                    label,
                    Math.max(1, Number(quickTestMax) || 20),
                    quickTestCategory,
                    termLabel,
                    currentStudent.class_id
                  );
                  setQuickTestLabel('');
                  onRefresh?.();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add as Column</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-emerald-200/70">
              <span className="text-[10px] font-bold uppercase text-slate-600">Add Subject Row:</span>
              <input
                type="text"
                placeholder="Subject or test row name..."
                value={quickSubjectLabel}
                onChange={(e) => setQuickSubjectLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && quickSubjectLabel.trim()) {
                    e.preventDefault();
                    dbStore.addReportSubjectRowForTerm(
                      termLabel,
                      quickSubjectLabel.trim(),
                      currentStudent.student_id,
                      currentStudent.class_id
                    );
                    setQuickSubjectLabel('');
                    onRefresh?.();
                  }
                }}
                className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] w-44"
              />
              <button
                type="button"
                onClick={() => {
                  if (!quickSubjectLabel.trim()) return;
                  dbStore.addReportSubjectRowForTerm(
                    termLabel,
                    quickSubjectLabel.trim(),
                    currentStudent.student_id,
                    currentStudent.class_id
                  );
                  setQuickSubjectLabel('');
                  onRefresh?.();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add Subject Row</span>
              </button>
              {report.excludedReportSubjects &&
                report.excludedReportSubjects.map((subName) => (
                  <button
                    key={subName}
                    type="button"
                    onClick={() => {
                      dbStore.addReportSubjectRowForTerm(
                        termLabel,
                        subName,
                        currentStudent.student_id,
                        currentStudent.class_id
                      );
                      onRefresh?.();
                    }}
                    className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[10px] font-semibold cursor-pointer"
                    title="Click to restore removed subject row"
                  >
                    + {subName}
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Comments, Performance, Points & Grading Scale */}
      <div
        style={{
          padding: '0 8px',
          fontFamily: serifFont,
          fontSize: `${layout.commentsFontPx}px`,
          lineHeight: 1.4,
          color: '#000000',
        }}
      >
        <div style={{ marginBottom: '8px' }}>
          <strong style={{ fontWeight: 700 }}>Teachers&rsquo; Comment:</strong>{' '}
          <span>{report.teacherComment}</span>
        </div>
        <div style={{ marginBottom: '8px' }}>
          <strong style={{ fontWeight: 700 }}>Headteachers:</strong>{' '}
          <span>{report.headComment}</span>
        </div>
        <div style={{ marginBottom: '8px' }}>
          <strong style={{ fontWeight: 700 }}>Performance:</strong>
          <span style={{ color: '#dc2626', fontWeight: 400, marginLeft: '10px' }}>
            {hasMarks ? `${report.reportPerformancePct}%` : '—'}
          </span>
        </div>
        <div style={{ marginBottom: '10px' }}>
          <strong
            style={{
              color: '#dc2626',
              fontSize: `${layout.pointsFontPx}px`,
              fontWeight: 700,
              textDecoration: 'underline',
            }}
          >
            Points:&nbsp;&nbsp;{hasMarks ? report.reportTotalPoints : 'Pending'}
          </strong>
        </div>

        <div style={{ marginTop: '4px' }}>
          <div
            className="uppercase"
            style={{
              fontFamily: serifFont,
              fontSize: `${layout.gradingTitlePx}px`,
              fontWeight: 700,
              color: '#000000',
              marginBottom: '4px',
              paddingLeft: '4px',
            }}
          >
            GRADING SCALE
          </div>
          <table
            className="report-grading-scale-table border-collapse"
            style={{
              width: `${layout.gradingTableWidthPx}px`,
              maxWidth: '100%',
              borderCollapse: 'collapse',
              tableLayout: 'fixed',
              fontFamily: sansFont,
              borderTop: '3px solid #198A00',
            }}
          >
            <colgroup>
              <col style={{ width: '54%' }} />
              <col style={{ width: '46%' }} />
            </colgroup>
            <tbody>
              {report.reportGradingScale.map((row, rIdx) => {
                const bg = rIdx % 2 === 1 ? '#d9edd9' : '#ffffff';
                const labelColor = rIdx === 0 ? '#6d3b9e' : '#2e7d32';
                const rangeColor = rIdx === 1 ? '#1b5e20' : '#4b2c85';
                const rangeWeight = rIdx === 0 ? 400 : 700;
                return (
                  <tr
                    key={row.label}
                    style={{
                      backgroundColor: bg,
                      borderBottom: '1px solid #d1d5db',
                    }}
                  >
                    <td
                      style={{
                        width: '54%',
                        padding: gradingLabelPad,
                        borderBottom: '1px solid #d1d5db',
                        verticalAlign: 'middle',
                        fontFamily: sansFont,
                        fontSize: `${layout.gradingFontPt}pt`,
                        lineHeight: layout.tableLineHeight,
                        color: labelColor,
                        fontWeight: 400,
                        whiteSpace: 'normal',
                        overflowWrap: 'break-word',
                      }}
                    >
                      {row.label}
                    </td>
                    <td
                      style={{
                        width: '46%',
                        padding: gradingRangePad,
                        borderBottom: '1px solid #d1d5db',
                        verticalAlign: 'middle',
                        fontFamily: sansFont,
                        fontSize: `${gradingRangeFontPt}pt`,
                        lineHeight: layout.tableLineHeight,
                        color: rangeColor,
                        fontWeight: rangeWeight,
                        textAlign: 'left',
                      }}
                    >
                      {row.range}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p
          className="m-0"
          style={{
            marginTop: '14px',
            fontFamily: sansFont,
            fontStyle: 'italic',
            fontSize: `${layout.noteFontPx}px`,
            color: '#198A00',
          }}
        >
          {report.reportTotalNote}
        </p>
      </div>
    </div>
  );
};

// Helper: Generates self-contained, print-ready HTML bundle of report cards
const generateReportCardsHtml = (
  studentsList: Student[],
  term: string,
  sysInfo: SystemInfo,
  _assessmentCols: AssessmentColumn[],
  _resultLockConfig: ResultLockConfig,
  policyId?: string | null
): string => {
  const schoolName = sysInfo.school_name || 'RYN ACADEMY';
  const serifFont = `'Times New Roman', Times, Georgia, serif`;
  const sansFont = `Arial, Helvetica, sans-serif`;
  const baseLayout = dbStore.getReportCardLayout(studentsList[0]?.class_id);

  const cardsHtml = studentsList
    .map((student, idx) => {
      const report = dbStore.getOfficialScholasticReport(
        student.student_id,
        term,
        policyId ? { policyId } : undefined
      );
      const layout = dbStore.getReportCardLayout(report.student?.class_id ?? student.class_id);
      const logoColWidth = Math.max(76, layout.logoSizePx + 22);
      const fallbackCrestSize = Math.max(40, layout.logoSizePx - 8);
      const subjectCellPad = `${layout.tableRowPadTopPx}px 12px ${layout.tableRowPadBottomPx}px 10px`;
      const scoreCellPad = `${layout.tableRowPadTopPx}px 8px ${layout.tableRowPadBottomPx}px 8px`;
      const subRowSubjectPad = `${Math.max(2, layout.tableRowPadTopPx - 2)}px 12px ${Math.max(2, layout.tableRowPadBottomPx - 4)}px 22px`;
      const subRowScorePad = `${Math.max(2, layout.tableRowPadTopPx - 2)}px 8px ${Math.max(2, layout.tableRowPadBottomPx - 4)}px 8px`;
      const subRowFontPt = Math.max(7.5, layout.subjectFontPt - 2);
      const subRowScoreFontPt = Math.max(7.5, layout.scoreFontPt - 1.5);
      const gradingLabelPad = `${layout.gradingRowPadTopPx}px 12px ${layout.gradingRowPadBottomPx}px 10px`;
      const gradingRangePad = `${layout.gradingRowPadTopPx}px 8px ${layout.gradingRowPadBottomPx}px 8px`;
      const gradingRangeFontPt = Math.max(8, layout.gradingFontPt - 0.5);

      const studentSchool = dbStore.getSchoolInfoForStudent(student.student_id);
      const studentSchoolName = studentSchool.school_name || sysInfo.school_name || 'RYN ACADEMY';
      const studentAcademicYear = studentSchool.academic_year || sysInfo.academic_year || '2026';
      const studentLogoUrl = studentSchool.logo_url || sysInfo.logo_url;
      const addressLine = studentSchool.address || sysInfo.address || '';
      const contactLine = studentSchool.phone || sysInfo.phone || '';
      const isLast = idx === studentsList.length - 1;

      const { termDisplay, yearDisplay } = extractTermAndYear(term, studentAcademicYear);
      const hasMarks = report.subjects.some((s) => s.hasScore || s.didNotSit || s.hasAnyTestDns);
      const totalRowBg = report.subjects.length % 2 === 0 ? '#d2edf9' : '#ffffff';
      const reportCols = report.reportColumns || dbStore.getReportCardColumns(term, student.class_id);
      const assessmentColsForTerm = report.assessmentColumns || dbStore.getAssessmentColumns(term);
      const { subjectWidthPct, colWidthPcts } = getReportTableColumnWidths(reportCols);
      const totalColIdx = getReportColumnTotalIndex(reportCols, assessmentColsForTerm);
      const reportColTargetIds = new Set(
        reportCols.filter((c) => c.kind === 'assessment').map((c) => c.col_id || c.id)
      );

      const logoHtml = studentLogoUrl
        ? `<img src="${studentLogoUrl}" alt="School Crest" width="${layout.logoSizePx}" height="${layout.logoSizePx}" style="width: ${layout.logoSizePx}px; height: ${layout.logoSizePx}px; max-width: ${layout.logoSizePx + 8}px; max-height: ${layout.logoSizePx}px; object-fit: contain; display: block; margin: 0 auto;" />`
        : `<div style="width: ${fallbackCrestSize}px; height: ${fallbackCrestSize}px; border: 1px solid #1e3a8a; background: #eff6ff; color: #1e3a8a; line-height: ${fallbackCrestSize - 2}px; text-align: center; font-family: ${serifFont}; font-size: ${Math.round(fallbackCrestSize * 0.36)}px; font-weight: 700; margin: 0 auto;">${studentSchoolName.charAt(0)}</div>`;

      const colgroupHtml = `
        <col style="width: ${subjectWidthPct}%;" />
        ${colWidthPcts.map((w) => `<col style="width: ${w}%;" />`).join('')}
      `;

      const headersHtml = reportCols
        .map((col, cIdx) => {
          const w = colWidthPcts[cIdx] ?? 24;
          const headerLabel =
            col.label === 'CONTINUOUS ASSESSMENT' ? 'CONTINUOUS<br/>ASSESSMENT' : col.label;
          return `<th style="width: ${w}%; padding: 6px 8px 9px 8px; text-align: center; vertical-align: bottom; line-height: 1.3;">${headerLabel}</th>`;
        })
        .join('');

      const rowsHtml = report.subjects
        .map((sub, rIdx) => {
          const rowBg = rIdx % 2 === 0 ? '#d2edf9' : '#ffffff';
          const cellsHtml = reportCols
            .map((col) => {
              const cell = getReportColumnDisplayCell(col, sub, report.isPrimary, assessmentColsForTerm);
              const cellColor = cell.isDns
                ? '#be123c'
                : col.kind === 'ca_summary'
                ? '#3f4894'
                : '#4b2c85';
              const cellWeight = col.kind === 'ca_summary' && !cell.isDns ? 600 : 700;
              return `<td style="padding: ${scoreCellPad}; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${layout.scoreFontPt}pt; font-weight: ${cellWeight}; line-height: ${layout.tableLineHeight}; color: ${cellColor}; text-align: center;">${cell.text}</td>`;
            })
            .join('');

          const visibleBreakdown = sub.breakdownRows.filter(
            (br) => !reportColTargetIds.has(br.id)
          );
          const breakdownHtml =
            report.marksCriteria.show_assessment_rows_on_report &&
            !sub.didNotSit &&
            visibleBreakdown.length > 0
              ? visibleBreakdown
                  .map((br) => {
                    const subBg = rIdx % 2 === 0 ? '#eef7fc' : '#f8fafc';
                    const subCellsHtml = reportCols
                      .map((col, cIdx) => {
                        let cellText = '';
                        let isSubDns = false;
                        const belongsHere =
                          (col.kind === 'ca_summary' && br.category === 'ca') ||
                          (col.kind === 'eot_summary' && br.category === 'end_of_term') ||
                          (col.kind === 'assessment' && (col.col_id || col.id) === br.id) ||
                          (cIdx === 0 &&
                            !reportCols.some(
                              (rc) =>
                                (rc.kind === 'ca_summary' && br.category === 'ca') ||
                                (rc.kind === 'eot_summary' && br.category === 'end_of_term')
                            ));
                        if (belongsHere) {
                          if (br.didNotSit) {
                            cellText = 'DNS';
                            isSubDns = true;
                          } else if (br.score !== null) {
                            cellText = report.isRawScale
                              ? String(br.score)
                              : br.category === 'ca'
                              ? `${br.score}/${br.maxMarks} (${br.pct}%)`
                              : `${br.score}/${br.maxMarks}`;
                          } else {
                            cellText = '—';
                          }
                        }
                        return `<td style="padding: ${subRowScorePad}; border-bottom: 1px solid #e2e8f0; vertical-align: middle; font-family: ${sansFont}; font-size: ${subRowScoreFontPt}pt; font-weight: ${isSubDns ? 700 : 600}; line-height: ${layout.tableLineHeight}; color: ${isSubDns ? '#be123c' : '#475569'}; text-align: center;">${cellText}</td>`;
                      })
                      .join('');
                    return `
                      <tr style="background: ${subBg}; border-bottom: 1px solid #e2e8f0;">
                        <td style="padding: ${subRowSubjectPad}; border-right: 1px solid #4f81bd; border-bottom: 1px solid #e2e8f0; vertical-align: middle; font-family: ${sansFont}; font-size: ${subRowFontPt}pt; font-weight: 600; line-height: ${layout.tableLineHeight}; color: #334155; text-align: left;">&#8627; ${br.label} <span style="color: #64748b; font-weight: 400;">(Max ${br.maxMarks})</span></td>
                        ${subCellsHtml}
                      </tr>
                    `;
                  })
                  .join('')
              : '';
          return `
            <tr style="background: ${rowBg}; border-bottom: 1px solid #d1d5db;">
              <td style="padding: ${subjectCellPad}; border-right: 1px solid #4f81bd; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${layout.subjectFontPt}pt; font-weight: 700; font-style: italic; line-height: ${layout.tableLineHeight}; color: #005a87; text-align: left; white-space: normal; word-break: normal; overflow-wrap: break-word;">${sub.primaryDisplayName}</td>
              ${cellsHtml}
            </tr>
            ${breakdownHtml}
          `;
        })
        .join('');

      const totalCellsHtml = reportCols
        .map((_, cIdx) => {
          if (cIdx === totalColIdx) {
            return `<td style="padding: ${scoreCellPad}; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${layout.scoreFontPt}pt; font-weight: 700; line-height: ${layout.tableLineHeight}; color: #000000; text-align: center;">${hasMarks ? report.reportTotalPoints : '—'}</td>`;
          }
          return `<td style="padding: ${scoreCellPad}; border-bottom: 1px solid #d1d5db; vertical-align: middle;"></td>`;
        })
        .join('');

      const gradingRowsHtml = report.reportGradingScale
        .map((row, rIdx) => {
          const bg = rIdx % 2 === 1 ? '#d9edd9' : '#ffffff';
          const labelColor = rIdx === 0 ? '#6d3b9e' : '#2e7d32';
          const rangeColor = rIdx === 1 ? '#1b5e20' : '#4b2c85';
          const rangeWeight = rIdx === 0 ? 400 : 700;
          return `
            <tr style="background: ${bg}; border-bottom: 1px solid #d1d5db;">
              <td style="width: 54%; padding: ${gradingLabelPad}; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${layout.gradingFontPt}pt; line-height: ${layout.tableLineHeight}; color: ${labelColor}; font-weight: 400; white-space: normal; overflow-wrap: break-word;">${row.label}</td>
              <td style="width: 46%; padding: ${gradingRangePad}; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${gradingRangeFontPt}pt; line-height: ${layout.tableLineHeight}; color: ${rangeColor}; font-weight: ${rangeWeight}; text-align: left;">${row.range}</td>
            </tr>
          `;
        })
        .join('');

      return `
        <div class="report-sheet primary-report-sheet ${!isLast ? 'page-break' : ''}" style="padding: ${layout.pageMarginMm}mm; font-family: ${serifFont}; color: #000000; background: #ffffff;">
          <table style="width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 8px;">
            <tr>
              <td style="width: 70%; height: 4px; background-color: #198A00; padding: 0;"></td>
              <td style="width: 10%; height: 4px; background-color: #DE2010; padding: 0;"></td>
              <td style="width: 10%; height: 4px; background-color: #000000; padding: 0;"></td>
              <td style="width: 10%; height: 4px; background-color: #EF7D00; padding: 0;"></td>
            </tr>
          </table>
          <div style="text-align: center;">
            <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
              <tr>
                <td style="width: ${logoColWidth}px; vertical-align: middle; text-align: center; padding: 0 6px 0 0;">
                  ${logoHtml}
                </td>
                <td style="vertical-align: middle; text-align: center; padding: 0 8px;">
                  <h1 style="font-family: ${serifFont}; font-size: ${layout.schoolNamePx}px; font-weight: 700; color: #0f2a68; text-transform: uppercase; letter-spacing: 0.015em; line-height: 1.18; margin: 0;">
                    ${studentSchoolName}
                  </h1>
                </td>
                <td style="width: ${logoColWidth}px; vertical-align: middle; text-align: center; padding: 0 0 0 6px;">
                  ${
                    student.passport_photo_url
                      ? `<img src="${student.passport_photo_url}" alt="Learner Photo" width="54" height="70" style="width: 54px; height: 70px; object-fit: cover; border: 1px solid #4f81bd; border-radius: 4px; display: block; margin: 0 auto;" />`
                      : '&nbsp;'
                  }
                </td>
              </tr>
            </table>
            ${addressLine ? `<p style="font-family: ${serifFont}; font-size: ${layout.addressContactPx}px; font-weight: 500; line-height: 1.3; color: #2563eb; margin: 3px 0 0 0;">${addressLine}</p>` : ''}
            ${contactLine ? `<p style="font-family: ${serifFont}; font-size: ${layout.addressContactPx}px; font-weight: 400; line-height: 1.3; color: #000000; margin: 1px 0 0 0;">Contact: ${contactLine}</p>` : ''}
            <p style="font-family: ${serifFont}; font-size: ${layout.sectionTitlePx}px; font-weight: 700; text-decoration: underline; line-height: 1.35; color: #000000; margin: 3px 0 0 0;">${report.reportSectionTitle}</p>
            <h2 style="font-family: ${serifFont}; font-size: ${layout.reportTitlePx}px; font-weight: 700; line-height: 1.25; color: #000000; margin: 6px 0 10px 0;">Report Card</h2>
          </div>

          <div style="border-top: 1.5px solid #198A00; height: 0; margin-bottom: 10px;"></div>

          <table style="width: 100%; border-collapse: collapse; font-family: ${sansFont}; font-size: ${layout.metaFontPx}px; color: #000000;">
            <tr>
              <td style="width: 46%; padding: 2px 4px; vertical-align: top; text-align: left;">
                Child's Name: <strong style="text-transform: uppercase; font-weight: 700;">${student.first_name} ${student.last_name}</strong>
              </td>
              <td style="width: 32%; padding: 2px 4px; vertical-align: top; text-align: left;">
                Grade: <strong style="text-transform: uppercase; font-weight: 700;">${report.reportGradeDisplay}</strong>
              </td>
              <td style="width: 22%; padding: 2px 4px; vertical-align: top; text-align: left; line-height: 1.4;">
                <div>YEAR: <strong style="font-weight: 700;">${yearDisplay}</strong></div>
                <div>TERM: <strong style="font-weight: 700;">${termDisplay}</strong></div>
              </td>
            </tr>
          </table>

          <div style="margin: 4px 0 12px 0;">
            <div style="border-top: 1.5px solid #198A00; height: 0; margin-bottom: 2px;"></div>
            <div style="border-top: 1px solid #EF7D00; height: 0;"></div>
          </div>

          <table data-main-marks-table="true" style="width: ${layout.tableWidthPct}%; margin: 0 auto 14px auto; border: 1px solid #4f81bd; border-collapse: collapse; table-layout: fixed;">
            <colgroup>
              ${colgroupHtml}
            </colgroup>
            <thead>
              <tr style="background: #ffffff; border-bottom: 1px solid #4f81bd; font-family: ${serifFont}; font-size: ${layout.tableHeaderPx}px; font-weight: 700; font-style: italic; color: #000000;">
                <th style="width: ${subjectWidthPct}%; padding: 6px 10px 9px 10px; text-align: left; vertical-align: bottom; border-right: 1px solid #4f81bd; line-height: 1.3;">SUBJECT</th>
                ${headersHtml}
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
              ${
                report.showTotalRow !== false
                  ? `<tr style="border-top: 1px solid #4f81bd; border-bottom: 1px solid #d1d5db; background: ${totalRowBg};">
                <td style="padding: ${subjectCellPad}; border-right: 1px solid #4f81bd; border-bottom: 1px solid #d1d5db; vertical-align: middle; font-family: ${sansFont}; font-size: ${layout.subjectFontPt}pt; font-weight: 700; font-style: italic; line-height: ${layout.tableLineHeight}; color: #000000; text-align: left;">TOTAL</td>
                ${totalCellsHtml}
              </tr>`
                  : ''
              }
            </tbody>
          </table>

          <div style="padding: 0 8px; font-family: ${serifFont}; font-size: ${layout.commentsFontPx}px; line-height: 1.4; color: #000000;">
            <div style="margin-bottom: 8px;">
              <strong style="font-weight: 700;">Teachers’ Comment:</strong> <span>${report.teacherComment}</span>
            </div>
            <div style="margin-bottom: 8px;">
              <strong style="font-weight: 700;">Headteachers:</strong> <span>${report.headComment}</span>
            </div>
            <div style="margin-bottom: 8px;">
              <strong style="font-weight: 700;">Performance:</strong>
              <span style="color: #dc2626; font-weight: 400; margin-left: 10px;">${hasMarks ? `${report.reportPerformancePct}%` : '—'}</span>
            </div>
            <div style="margin-bottom: 10px;">
              <strong style="color: #dc2626; text-decoration: underline; font-size: ${layout.pointsFontPx}px; font-weight: 700;">Points:&nbsp;&nbsp;${hasMarks ? report.reportTotalPoints : 'Pending'}</strong>
            </div>

            <div style="margin-top: 4px;">
              <div style="font-family: ${serifFont}; font-size: ${layout.gradingTitlePx}px; font-weight: 700; text-transform: uppercase; color: #000000; margin-bottom: 4px; padding-left: 4px;">GRADING SCALE</div>
              <table class="report-grading-scale-table" style="width: ${layout.gradingTableWidthPx}px; max-width: 100%; border-collapse: collapse; table-layout: fixed; font-family: ${sansFont}; border-top: 3px solid #198A00;">
                <colgroup>
                  <col style="width: 54%;" />
                  <col style="width: 46%;" />
                </colgroup>
                <tbody>
                  ${gradingRowsHtml}
                </tbody>
              </table>
            </div>

            <p style="margin: 14px 0 0 0; font-family: ${sansFont}; font-style: italic; font-size: ${layout.noteFontPx}px; color: #198A00;">
              ${report.reportTotalNote}
            </p>
          </div>
        </div>
      `;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${schoolName} - Official Report Cards (${term})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: #ffffff;
      color: #0f172a;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .report-sheet {
      max-width: 794px;
      margin: 0 auto;
      background: #ffffff;
      padding: ${baseLayout.pageMarginMm}mm;
      border: none;
      border-radius: 0;
      box-shadow: none;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .page-break {
      page-break-after: always;
      break-after: page;
    }
    @media print {
      @page {
        size: A4 portrait;
        margin: ${baseLayout.pageMarginMm}mm;
      }
      body {
        background: #ffffff !important;
        padding: 0 !important;
      }
      .report-sheet {
        max-width: 100% !important;
        width: 100% !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      .page-break {
        page-break-after: always !important;
        break-after: page !important;
      }
      .report-sheet:last-child {
        margin-bottom: 0 !important;
        page-break-after: auto !important;
        break-after: auto !important;
      }
    }
  </style>
</head>
<body>
  ${cardsHtml}
</body>
</html>`;
};

export const PrintableReportCardModal: React.FC<PrintableReportCardModalProps> = ({
  student: initialStudent,
  initialTerm,
  onClose,
}) => {
  const { currentRole, currentUser, teacherProfile } = useAuth();
  const canAuthorizeResults =
    currentRole === 'superadmin' || currentRole === 'admin' || currentRole === 'headteacher';
  const rawStudents = dbStore.getStudents();
  const rawClasses = dbStore.getClasses();
  const allClasses = React.useMemo(() => {
    if (currentRole === 'teacher' && teacherProfile) {
      return dbStore.getTeacherClasses(teacherProfile.teacher_id);
    }
    return rawClasses;
  }, [rawClasses, currentRole, teacherProfile]);
  const allStudents = React.useMemo(() => {
    if (currentRole === 'teacher' && teacherProfile) {
      const allowedIds = new Set(allClasses.map((c) => c.class_id));
      return rawStudents.filter((s) => s.class_id != null && allowedIds.has(s.class_id));
    }
    return rawStudents;
  }, [rawStudents, allClasses, currentRole, teacherProfile]);
  const systemInfo = dbStore.getSystemInfo();
  const isLearnerViewer = currentRole === 'student' || currentRole === 'parent';

  useEffect(() => {
    document.body.classList.add('print-modal-active');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('print-modal-active');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Active student defaults
  const defaultStudent =
    initialStudent ||
    allStudents.find((s) => s.first_name.includes('Regina')) ||
    allStudents[0];
  const [selectedStudentId, setSelectedStudentId] = useState<number>(defaultStudent ? defaultStudent.student_id : 1);
  const [termLabel, setTermLabel] = useState(initialTerm || dbStore.getCurrentTerm());

  // Scope: 'single' | 'class' | 'all'
  const [scope, setScope] = useState<'single' | 'class' | 'all'>('single');
  const [selectedClassId, setSelectedClassId] = useState<number | 'all'>(
    defaultStudent && defaultStudent.class_id !== null ? defaultStudent.class_id : 'all'
  );

  const canConfigureRows =
    canAuthorizeResults ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_report_rows');

  // Column & layout management toggles
  const [showColumnManager, setShowColumnManager] = useState(false);
  const [showLayoutControls, setShowLayoutControls] = useState(false);

  // Download notification toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // Subscribe to changes
  const [, setTick] = useState(0);
  const [gradingPolicies, setGradingPolicies] = useState<GradingPolicyRule[]>(() => dbStore.getGradingPolicies());
  const [localPolicyId, setLocalPolicyId] = useState<string>('');
  const refresh = () => {
    setGradingPolicies(dbStore.getGradingPolicies());
    setTick((t) => t + 1);
  };

  useEffect(() => {
    return dbStore.subscribe(() => {
      setGradingPolicies(dbStore.getGradingPolicies());
      setTick((t) => t + 1);
    });
  }, []);

  const assessmentColumns = dbStore.getAssessmentColumns(termLabel);
  const resultLock = dbStore.getResultLock(termLabel);
  const targetStudents: Student[] = React.useMemo(() => {
    if (scope === 'single') {
      const single = allStudents.find((s) => s.student_id === selectedStudentId) || defaultStudent;
      return single ? [single] : [];
    }
    if (scope === 'class') {
      if (selectedClassId === 'all') return allStudents;
      return allStudents.filter((s) => s.class_id === selectedClassId);
    }
    return allStudents;
  }, [scope, selectedStudentId, selectedClassId, allStudents, defaultStudent]);

  const activeClassScopeId =
    scope === 'class' && selectedClassId !== 'all'
      ? Number(selectedClassId)
      : targetStudents[0]?.class_id ?? null;
  const activeLayout = dbStore.getReportCardLayout(activeClassScopeId);

  const isRestrictedForLearner =
    isLearnerViewer &&
    (resultLock.locked_for_learners ||
      (targetStudents.length > 0 &&
        targetStudents.every((s) => dbStore.isResultLockedForStudent(s.student_id, termLabel).locked)));

  // Direct print trigger
  const handlePrint = () => {
    if (isRestrictedForLearner) return;
    const targetLabel =
      scope === 'single' && targetStudents[0]
        ? `${targetStudents[0].first_name} ${targetStudents[0].last_name} (${targetStudents[0].admission_no || ''})`
        : scope === 'class' && selectedClassId !== 'all'
        ? (() => {
            const c = allClasses.find((cl) => cl.class_id === Number(selectedClassId));
            return c ? `${c.class_name} ${c.section}` : `Class #${selectedClassId}`;
          })()
        : `Batch (${targetStudents.length} learners)`;
    logResultDownloadEvent({
      user: currentUser,
      role: currentRole,
      action: 'print',
      target_label: targetLabel,
      target_class_id: scope === 'class' && selectedClassId !== 'all' ? Number(selectedClassId) : targetStudents[0]?.class_id ?? null,
      term: termLabel,
      record_count: targetStudents.length || 1,
    });
    window.print();
  };

  // Switch to batch mode and print all
  const handleBatchPrint = () => {
    if (isRestrictedForLearner) return;
    logResultDownloadEvent({
      user: currentUser,
      role: currentRole,
      action: 'print',
      target_label: `All School Learners (${allStudents.length})`,
      term: termLabel,
      record_count: allStudents.length,
    });
    setScope('all');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  // Download multiple report cards into a dedicated folder of individual student PDFs
  const handleDownloadAll = async (targetList = allStudents, customFolderName?: string) => {
    if (isRestrictedForLearner || !targetList.length) return;
    if (targetList.length === 1) {
      const single = targetList[0];
      const safeTerm = termLabel.replace(/\s+/g, '_');
      const finalFilename = `Report_Card_${single.admission_no || single.student_id}_${single.first_name}_${single.last_name}_${safeTerm}.pdf`;
      setIsGeneratingPdf(true);
      setToastMessage(`Generating official PDF report card for ${single.first_name} ${single.last_name}...`);
      try {
        const cardHtml = generateReportCardsHtml([single], termLabel, systemInfo, assessmentColumns, resultLock, localPolicyId || null);
        await downloadHtmlReportCardsAsPdf([cardHtml], finalFilename, undefined, activeLayout.pageMarginMm);
        logResultDownloadEvent({
          user: currentUser,
          role: currentRole,
          action: 'single_pdf',
          target_label: `${single.first_name} ${single.last_name} (${single.class_name || ''})`,
          target_class_id: single.class_id ?? null,
          term: termLabel,
          record_count: 1,
        });
        setToastMessage(`Downloaded PDF report card for ${single.first_name} ${single.last_name}.`);
      } catch (e) {
        console.error('Single PDF download error:', e);
        setToastMessage('Error generating PDF report card. Please try again.');
      } finally {
        setIsGeneratingPdf(false);
        setTimeout(() => setToastMessage(null), 4000);
      }
      return;
    }

    setIsGeneratingPdf(true);
    const safeTerm = termLabel.replace(/\s+/g, '_');
    const selectedClassObj =
      scope === 'class' && selectedClassId !== 'all'
        ? allClasses.find((c) => c.class_id === Number(selectedClassId))
        : undefined;
    const classLabelPart = selectedClassObj
      ? `${selectedClassObj.class_name}_${selectedClassObj.section}`.replace(/\s+/g, '_')
      : 'All_Classes';
    const folderName = customFolderName || `Report_Cards_${classLabelPart}_${safeTerm}`;

    setToastMessage(`Creating folder "${folderName}" with ${targetList.length} individual PDF report cards...`);

    try {
      const items = targetList.map((s) => {
        const admPart = s.admission_no ? `${s.admission_no}_` : '';
        return {
          html: generateReportCardsHtml([s], termLabel, systemInfo, assessmentColumns, resultLock, localPolicyId || null),
          filename: `${admPart}${s.first_name}_${s.last_name}_${safeTerm}.pdf`,
        };
      });
      const res = await saveHtmlReportCardsToFolder({
        items,
        folderName,
        zipFilename: `${folderName}.zip`,
        progressCallback: (cur, total) => {
          setToastMessage(`Saving PDF ${cur} of ${total} into folder "${folderName}"...`);
        },
        marginMm: activeLayout.pageMarginMm,
      });
      logResultDownloadEvent({
        user: currentUser,
        role: currentRole,
        action: 'folder_zip',
        target_label: `${selectedClassObj ? `${selectedClassObj.class_name} ${selectedClassObj.section}` : 'All Classes'} (${res.fileCount} PDFs)`,
        target_class_id: selectedClassObj?.class_id ?? null,
        term: termLabel,
        record_count: res.fileCount,
      });
      setToastMessage(
        res.mode === 'directory'
          ? `Saved ${res.fileCount} individual PDFs into folder "${res.folderName}".`
          : `Downloaded folder archive "${res.folderName}.zip" containing ${res.fileCount} individual pupil PDFs.`
      );
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        setToastMessage('Folder export cancelled.');
      } else {
        console.error('Batch folder PDF download error:', e);
        setToastMessage('Error creating report cards folder. Please try again.');
      }
    } finally {
      setIsGeneratingPdf(false);
      setTimeout(() => setToastMessage(null), 4500);
    }
  };

  // Download single active card as PDF using full-width print layout (works identically on phone and desktop)
  const handleDownloadSingle = async () => {
    if (isRestrictedForLearner) return;
    const single = allStudents.find((s) => s.student_id === selectedStudentId) || defaultStudent;
    if (!single) return;
    const safeTerm = termLabel.replace(/\s+/g, '_');
    const finalFilename = `Report_Card_${single.first_name}_${single.last_name}_${safeTerm}.pdf`;

    setIsGeneratingPdf(true);
    setToastMessage(`Generating official PDF report card for ${single.first_name} ${single.last_name}...`);

    try {
      const cardHtml = generateReportCardsHtml([single], termLabel, systemInfo, assessmentColumns, resultLock, localPolicyId || null);
      await downloadHtmlReportCardsAsPdf([cardHtml], finalFilename, undefined, activeLayout.pageMarginMm);
      logResultDownloadEvent({
        user: currentUser,
        role: currentRole,
        action: 'single_pdf',
        target_label: `${single.first_name} ${single.last_name} (${single.class_name || ''})`,
        target_class_id: single.class_id ?? null,
        term: termLabel,
        record_count: 1,
      });
      setToastMessage(`Downloaded PDF report card for ${single.first_name} ${single.last_name}.`);
    } catch (e) {
      console.error('Single PDF download error:', e);
      setToastMessage('Error generating PDF report card. Please try again.');
    } finally {
      setIsGeneratingPdf(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  };


  const handleToggleLearnerLock = () => {
    if (!canAuthorizeResults) return;
    const nextLocked = !resultLock.locked_for_learners;
    dbStore.updateResultLock(
      {
        locked_for_learners: nextLocked,
        locked_reason: nextLocked
          ? `Results for ${termLabel} are withheld pending official authorization and release by Headteacher or Administrator.`
          : `Results for ${termLabel} are officially authorized and released for learner & parent viewing.`,
        authorized_by: currentUser?.username || currentRole,
        authorized_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
      },
      termLabel
    );
    refresh();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="printable-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs print:static print:inset-auto print:p-0 print:m-0 print:bg-white print:overflow-visible print:block print:w-full print:h-auto"
    >
      <div className="printable-modal-card relative w-full max-w-5xl max-h-[92vh] flex flex-col bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 print:static print:w-full print:max-w-none print:max-h-none print:block print:my-0 print:border-none print:shadow-none print:rounded-none print:overflow-visible">
        {/* Top Control Bar (Pinned & Hidden when printed) */}
        <div className="print:hidden shrink-0 px-3 sm:px-6 py-3 bg-slate-900 text-white border-b border-slate-800 space-y-2.5">
          {/* Row 1: Exit/Back, Title, Scope Tabs, and Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-xs shrink-0"
                title="Exit Terminal Report Preview"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back / Exit</span>
              </button>

              <span className="text-xs font-bold tracking-wide uppercase text-slate-300 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span>Terminal Reports</span>
              </span>

              {/* Scope Segmented Control */}
              <div className="inline-flex items-center p-0.5 bg-slate-800 border border-slate-700 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setScope('single')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    scope === 'single'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Single Learner
                </button>
                <button
                  type="button"
                  onClick={() => setScope('class')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    scope === 'class'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Class Batch
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    scope === 'all'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  All ({allStudents.length})
                </button>
              </div>

              {/* Year & Term Selector */}
              <YearTermSelector
                value={termLabel}
                onChange={setTermLabel}
                compact
                selectClassName="px-2.5 py-1 text-xs bg-slate-800 border border-slate-700 text-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-400"
              />
            </div>

            {/* Action Buttons: Download Single & Multi, Batch Print, and Close */}
            <div className="flex flex-wrap items-center gap-2">
              {!isRestrictedForLearner && (
                <>
                  {/* SINGLE DOWNLOAD PDF BUTTON */}
                  <button
                    type="button"
                    onClick={handleDownloadSingle}
                    disabled={isGeneratingPdf}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors cursor-pointer border border-slate-700 shadow-2xs"
                    title="Download official PDF report card document for the selected learner"
                  >
                    {isGeneratingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-indigo-400" />
                    )}
                    <span>Download PDF Single</span>
                  </button>

                  {/* MULTI DOWNLOAD: CLASS BATCH FOLDER */}
                  {scope === 'class' && currentRole !== 'student' && currentRole !== 'parent' && (
                    <button
                      type="button"
                      onClick={() => handleDownloadAll(targetStudents)}
                      disabled={isGeneratingPdf}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-700 hover:bg-indigo-600 text-white rounded-lg transition-colors cursor-pointer shadow-sm"
                      title={`Create a folder containing ${targetStudents.length} individual student PDF report cards`}
                    >
                      {isGeneratingPdf ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                      ) : (
                        <FolderDown className="w-3.5 h-3.5" />
                      )}
                      <span>Download Folder (Class · {targetStudents.length})</span>
                    </button>
                  )}

                  {/* MULTI DOWNLOAD: ALL SCHOOL REPORT CARDS FOLDER */}
                  {currentRole !== 'student' && currentRole !== 'parent' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDownloadAll(allStudents, `Report_Cards_All_Students_${termLabel.replace(/\s+/g, '_')}`)}
                        disabled={isGeneratingPdf}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors cursor-pointer shadow-sm"
                        title={`Download a folder containing all ${allStudents.length} individual pupil report card PDFs`}
                      >
                        {isGeneratingPdf ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                        ) : (
                          <FolderDown className="w-3.5 h-3.5" />
                        )}
                        <span>Download Folder (All · {allStudents.length})</span>
                      </button>

                      {/* Batch Print All to PDF */}
                      <button
                        type="button"
                        onClick={handleBatchPrint}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg transition-colors cursor-pointer"
                        title="Open browser print dialog with all student report cards"
                      >
                        <Users className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Print All ({allStudents.length})</span>
                      </button>
                    </>
                  )}

                  {/* Print Current View */}
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors cursor-pointer shadow-sm"
                    title="Print currently displayed report card(s)"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / PDF</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Row 2: Secondary Filters & Settings (Student/Class Selector, Columns, Locks) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {/* Single Student Selector */}
              {scope === 'single' && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 text-[11px]">Select Learner:</span>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(Number(e.target.value))}
                    className="px-2.5 py-1 text-xs bg-slate-800 border border-slate-700 text-white rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-400 font-medium"
                  >
                    {allStudents.map((s) => (
                      <option key={s.student_id} value={s.student_id}>
                        {s.first_name} {s.last_name} ({s.class_name} · {s.section})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleDownloadSingle}
                    disabled={isGeneratingPdf}
                    className="text-indigo-400 hover:text-indigo-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer ml-1"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download PDF Card</span>
                  </button>
                </div>
              )}

              {/* Class Selector for Class Batch */}
              {scope === 'class' && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 text-[11px]">Filter Class:</span>
                  <select
                    value={selectedClassId}
                    onChange={(e) =>
                      setSelectedClassId(e.target.value === 'all' ? 'all' : Number(e.target.value))
                    }
                    className="px-2.5 py-1 text-xs bg-slate-800 border border-slate-700 text-white rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-400 font-medium"
                  >
                    <option value="all">All Classes ({allStudents.length} Students)</option>
                    {allClasses.map((c) => {
                      const count = allStudents.filter((s) => s.class_id === c.class_id).length;
                      return (
                        <option key={c.class_id} value={c.class_id}>
                          {c.class_name} · {c.section} ({count} Students)
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDownloadAll(targetStudents)}
                    disabled={isGeneratingPdf}
                    className="text-indigo-400 hover:text-indigo-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer ml-1"
                  >
                    <FolderDown className="w-3 h-3" />
                    <span>Download Class Folder ({targetStudents.length})</span>
                  </button>
                </div>
              )}

              {scope === 'all' && (
                <div className="text-slate-400 text-[11px] flex items-center gap-2">
                  <span>Displaying all {allStudents.length} official reports sequentially.</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-emerald-400">Page breaks enforced automatically in print dialog.</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canAuthorizeResults && (
                <button
                  type="button"
                  onClick={() => setShowLayoutControls((prev) => !prev)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer border ${
                    showLayoutControls
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                  }`}
                  title="Customize font sizes and table dimensions for every report card component"
                >
                  <Sliders className="w-3 h-3 text-indigo-300" />
                  <span>Font &amp; Table Sizes</span>
                </button>
              )}

              {/* Assessment Rows & Marks Calculation Criteria Button */}
              {canConfigureRows && (
                <button
                  type="button"
                  onClick={() => setShowColumnManager(!showColumnManager)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer border ${
                    showColumnManager
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                  title="Choose how marks are calculated and manage tests or report card columns"
                >
                  <Sliders className="w-3 h-3 text-indigo-300" />
                  <span>Marks Rules &amp; Tests ({assessmentColumns.length})</span>
                </button>
              )}

              {/* Grading Policy Selector (Global Auto vs Local Report Preset) */}
              {!isLearnerViewer && (
                <div className="flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <select
                    value={localPolicyId}
                    onChange={(e) => setLocalPolicyId(e.target.value)}
                    className="px-2 py-1 text-xs bg-slate-800 border border-slate-700 text-white rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-400 font-medium max-w-[200px]"
                    title="Follow Global class-range policy or apply a Grading Policy locally to this report batch"
                  >
                    <option value="">Policy: Global (Auto)</option>
                    {gradingPolicies.map((p) => (
                      <option key={p.policy_id} value={p.policy_id}>
                        Local: {p.name}
                      </option>
                    ))}
                  </select>
                  {localPolicyId && canAuthorizeResults && (
                    <button
                      type="button"
                      onClick={() => {
                        const updated = dbStore.applyGradingPolicyGlobally(localPolicyId, 'class_range');
                        if (updated) {
                          setLocalPolicyId('');
                          refresh();
                          setToastMessage(`Applied "${updated.name}" globally for its class range.`);
                          setTimeout(() => setToastMessage(null), 3500);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md cursor-pointer"
                      title="Promote this locally previewed policy to Global for its class range"
                    >
                      <Globe className="w-3 h-3" />
                      <span>Apply Globally</span>
                    </button>
                  )}
                </div>
              )}

              {/* Head / Admin Result Release Authorization Toggle (Term-Scoped) */}
              {canAuthorizeResults && (
                <button
                  type="button"
                  onClick={handleToggleLearnerLock}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer border ${
                    resultLock.locked_for_learners
                      ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                      : 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                  }`}
                  title={`Authorize or withhold ${termLabel} result visibility for pupils and parents`}
                >
                  {resultLock.locked_for_learners ? (
                    <>
                      <Lock className="w-3 h-3 text-rose-400" />
                      <span>{termLabel}: Locked (Click to Unlock)</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3 h-3 text-emerald-400" />
                      <span>{termLabel}: Released</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Dynamic @page margin override so browser print reflects Admin setting */}
        <style>{`@media print { @page { size: portrait; margin: ${activeLayout.pageMarginMm}mm; } }`}</style>

        {/* Admin Report Card Layout & Font Size Controls Drawer */}
        {canAuthorizeResults && showLayoutControls && (
          <div className="print:hidden p-4 bg-slate-900 border-b border-slate-700 max-h-[45vh] overflow-y-auto">
            <ReportCardLayoutControls
              variant="dark"
              activeTerm={termLabel}
              classId={activeClassScopeId}
              availableClasses={allClasses}
              onChange={refresh}
            />
          </div>
        )}

        {/* Download Success Toast */}
        {toastMessage && (
          <div className="print:hidden px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-emerald-600 hover:text-emerald-800 font-bold"
            >
              &times;
            </button>
          </div>
        )}

        {/* Assessment Rows & Marks Criteria Drawer */}
        {canConfigureRows && showColumnManager && (
          <div className="print:hidden p-4 bg-slate-900 border-b border-slate-700 max-h-[54vh] overflow-y-auto">
            <LazyModuleBoundary name="Assessment Rows & Criteria" compact>
              <AssessmentRowsAndCriteriaPanel
                variant="dark"
                activeTerm={termLabel}
                availableClasses={allClasses}
                defaultClassId={
                  scope === 'class' && selectedClassId !== 'all'
                    ? Number(selectedClassId)
                    : targetStudents[0]?.class_id ?? undefined
                }
                onClose={() => setShowColumnManager(false)}
                onChanged={refresh}
              />
            </LazyModuleBoundary>
          </div>
        )}

        {/* Printable Content Body (Scrollable inside modal so header/exit bar never leaves screen) */}
        <div className="flex-1 overflow-y-auto overflow-x-auto bg-slate-100/50 print:bg-white print:overflow-visible px-3 pb-6 pt-1 sm:px-8 sm:pb-8 sm:pt-1 print:p-0">
          {scope === 'single' ? (
            targetStudents[0] ? (
              <ReportDocument
                student={targetStudents[0]}
                termLabel={termLabel}
                systemInfo={systemInfo}
                resultLock={resultLock}
                isRestrictedForLearner={isRestrictedForLearner}
                canConfigureRows={canConfigureRows}
                isTeacherTermLocked={currentRole === 'teacher' && resultLock.locked_for_teachers}
                showInlineControls
                policyId={localPolicyId || null}
                onRefresh={refresh}
                onNotify={(msg) => {
                  setToastMessage(msg);
                  setTimeout(() => setToastMessage(null), 2500);
                }}
              />
            ) : (
              <div className="text-center py-12 text-slate-500 text-xs">
                No student selected or found in records.
              </div>
            )
          ) : (
            /* Batch Multi-Student List with Print Page Breaks */
            <div className="space-y-8 print:space-y-0">
              {targetStudents.map((st, index) => (
                <div
                  key={st.student_id}
                  className={`printable-report-page ${
                    index < targetStudents.length - 1 ? 'print:break-after-page' : ''
                  }`}
                >
                  <ReportDocument
                    student={st}
                    termLabel={termLabel}
                    systemInfo={systemInfo}
                    resultLock={resultLock}
                    isRestrictedForLearner={
                      isRestrictedForLearner ||
                      (isLearnerViewer && dbStore.isResultLockedForStudent(st.student_id, termLabel).locked)
                    }
                    canConfigureRows={canConfigureRows}
                    isTeacherTermLocked={currentRole === 'teacher' && resultLock.locked_for_teachers}
                    showInlineControls={index === 0}
                    policyId={localPolicyId || null}
                    onRefresh={refresh}
                    onNotify={(msg) => {
                      setToastMessage(msg);
                      setTimeout(() => setToastMessage(null), 2500);
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Bottom Footer with Exit Button */}
        <div className="print:hidden shrink-0 px-4 sm:px-6 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">
            Press <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-[10px] font-mono">Esc</kbd> or click Back / Exit to leave preview.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back / Exit Preview</span>
          </button>
        </div>
      </div>
    </div>
  );
};
