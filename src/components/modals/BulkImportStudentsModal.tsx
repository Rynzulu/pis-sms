import React, { useMemo, useState, useRef } from 'react';
import {
  X,
  Upload,
  CheckCircle2,
  AlertCircle,
  Download,
  Users,
  Copy,
  Check,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { SchoolClass } from '../../types';
import { useAuth } from '../../context/AuthContext';
import {
  CANONICAL_PUPILS_CSV_HEADERS,
  exportPupilsCsv,
  formatClassLabelForCsv,
  generateCanonicalPupilsCsvTemplate,
  ParsedPupilCsvRow,
  parsePupilsCsvImport,
} from '../../services/pupilsCsv';

interface BulkImportStudentsModalProps {
  classes?: SchoolClass[];
  defaultClassId?: number;
  onClose: () => void;
  onImported: () => void;
}

export const BulkImportStudentsModal: React.FC<BulkImportStudentsModalProps> = ({
  classes: propClasses,
  defaultClassId,
  onClose,
  onImported,
}) => {
  const { currentRole, teacherProfile } = useAuth();
  const classes = useMemo(() => {
    const base = propClasses ?? dbStore.getClasses();
    if (currentRole === 'teacher') {
      if (!teacherProfile) return [];
      const allowedIds = new Set(dbStore.getTeacherClasses(teacherProfile.teacher_id).map((c) => c.class_id));
      return base.filter((c) => allowedIds.has(c.class_id));
    }
    return base;
  }, [propClasses, currentRole, teacherProfile]);

  const [selectedClassId, setSelectedClassId] = useState<number>(() => {
    if (defaultClassId && classes.some((c) => c.class_id === defaultClassId)) return defaultClassId;
    return classes[0]?.class_id || 0;
  });
  const [strictClassMatch, setStrictClassMatch] = useState(true);
  const [rawText, setRawText] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<ParsedPupilCsvRow[]>([]);
  const [copiedSample, setCopiedSample] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [importSummary, setImportSummary] = useState<{ count: number; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedClassObj = useMemo(
    () => classes.find((c) => c.class_id === selectedClassId) || classes[0],
    [classes, selectedClassId]
  );

  const parseContent = (content: string, fallbackClassId: number, strictFlag = strictClassMatch) => {
    const rows = parsePupilsCsvImport({
      rawText: content,
      targetClassId: fallbackClassId,
      classes,
      strictClassIsolation: strictFlag,
    });
    setParsedRows(rows);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setRawText(text);
    parseContent(text, selectedClassId);
  };

  const handleClassChange = (newClassId: number) => {
    setSelectedClassId(newClassId);
    if (rawText) {
      parseContent(rawText, newClassId);
    }
  };

  const handleLoadSample = () => {
    const sample = generateCanonicalPupilsCsvTemplate(selectedClassObj);
    setRawText(sample);
    parseContent(sample, selectedClassId);
  };

  const handleCopySample = () => {
    const sample = generateCanonicalPupilsCsvTemplate(selectedClassObj);
    navigator.clipboard.writeText(sample);
    setCopiedSample(true);
    setTimeout(() => setCopiedSample(false), 2000);
  };

  const handleDownloadTemplate = () => {
    const sample = generateCanonicalPupilsCsvTemplate(selectedClassObj);
    const blob = new Blob([`\uFEFF${sample}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (selectedClassObj?.class_name || 'class').replace(/[^a-zA-Z0-9]+/g, '_');
    a.download = `Pupils_Import_Template_${slug}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentClassPupils = () => {
    if (!selectedClassObj) return;
    const classStudents = dbStore.getStudentsByClass(selectedClassObj.class_id);
    exportPupilsCsv({
      students: classStudents,
      classes,
      users: dbStore.getUsers(),
      classLabel: formatClassLabelForCsv(selectedClassObj),
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (content) {
        setRawText(content);
        parseContent(content, selectedClassId);
      }
    };
    reader.onerror = () => {
      setRawText('');
    };
    reader.readAsText(file);
  };

  const handleExecuteImport = () => {
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) return;

    setIsProcessing(true);

    try {
      const payload = validRows.map((r) => ({
        first_name: r.first_name,
        last_name: r.last_name,
        admission_no: r.admission_no,
        gender: r.gender,
        dob: r.dob,
        class_id: r.class_id,
        parent_name: r.parent_name,
        parent_phone: r.parent_phone,
        email: r.email,
        address: r.address,
      }));

      const result = dbStore.bulkImportStudents(payload);

      setImportSummary({
        count: result.count,
        message: `Successfully processed ${result.count} pupils for ${selectedClassObj?.class_name || 'class'}. Each new pupil can sign in with their username or Admission No (password: password123).${result.errors.length > 0 ? ` (${result.errors.length} skipped due to cross-class duplicate IDs)` : ''}`,
      });

      onImported();
      setTimeout(() => {
        onClose();
      }, 2400);
    } catch (err) {
      console.error('Bulk import error:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl my-4 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <span>Bulk Import &amp; Export Class Pupils</span>
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 rounded border border-indigo-200">
                  UNIFIED CSV FORMAT
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Export and import use the exact same column structure with strict class data isolation
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
          {/* Success Banner */}
          {importSummary && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3 text-emerald-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold">{importSummary.message}</p>
                <p className="text-[11px] text-emerald-700">Closing window and updating class roster...</p>
              </div>
            </div>
          )}

          {/* Configuration & Quick Tools */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block font-semibold text-slate-700">
                Target Class Cohort (Isolated) *
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => handleClassChange(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {classes.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    [{dbStore.getClassDivision(c)}] {c.class_name} · {c.section} ({c.room_number || 'Room 101'})
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={strictClassMatch}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setStrictClassMatch(checked);
                    if (rawText) parseContent(rawText, selectedClassId, checked);
                  }}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Reject CSV rows whose Class column belongs to a different class</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-700">Matching Export &amp; Template Tools</label>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={handleExportCurrentClassPupils}
                  className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl font-semibold transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export This Class (.csv)</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Template (.csv)</span>
                </button>

                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Load Sample</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopySample}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium transition-colors cursor-pointer"
                >
                  {copiedSample ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSample ? 'Copied!' : 'Copy CSV'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Paste Area & File Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700 flex items-center gap-2">
                <span>Paste Student Data (CSV / TSV / Exported Class Sheet)</span>
                {parsedRows.length > 0 && (
                  <span className="font-mono text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded text-[11px]">
                    {validCount} valid entries detected
                  </span>
                )}
              </label>

              <div>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".csv,.txt,.tsv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload .CSV File</span>
                </button>
              </div>
            </div>

            <textarea
              rows={5}
              value={rawText}
              onChange={handleTextChange}
              placeholder={generateCanonicalPupilsCsvTemplate(selectedClassObj)}
              className="w-full p-3 font-mono text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 resize-y"
            />
            <p className="text-[11px] text-slate-500">
              Standard Export &amp; Import Columns: <code className="font-mono text-slate-700">{CANONICAL_PUPILS_CSV_HEADERS.join(', ')}</code>
            </p>
          </div>

          {/* Parsed Preview Table */}
          {parsedRows.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-800 text-xs flex items-center gap-2">
                  <span>Batch Validation Preview ({parsedRows.length} Rows)</span>
                </h4>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    <span>{validCount} Valid</span>
                  </span>
                  {parsedRows.length - validCount > 0 && (
                    <span className="text-rose-600 font-semibold flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 text-rose-500" />
                      <span>{parsedRows.length - validCount} Blocked / Incomplete</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold sticky top-0">
                    <tr>
                      <th className="py-2 px-3 w-8">#</th>
                      <th className="py-2 px-3">Admission ID</th>
                      <th className="py-2 px-3">Student Name</th>
                      <th className="py-2 px-3">Gender</th>
                      <th className="py-2 px-3">Section / Class</th>
                      <th className="py-2 px-3">Guardian</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.map((r, i) => (
                      <tr
                        key={i}
                        className={r.isValid ? 'hover:bg-slate-50' : 'bg-rose-50/50 text-rose-900'}
                      >
                        <td className="py-2 px-3 font-mono text-slate-400">{i + 1}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">{r.admission_no}</td>
                        <td className="py-2 px-3 font-semibold text-slate-900">
                          {r.first_name} {r.last_name}
                        </td>
                        <td className="py-2 px-3 text-slate-700">{r.gender}</td>
                        <td className="py-2 px-3 text-slate-700">{r.section_name ? `${r.section_name} · ` : ''}{r.class_name}</td>
                        <td className="py-2 px-3 text-slate-600">
                          <div>{r.parent_name || 'N/A'}</div>
                          {r.parent_phone && <div className="font-mono text-[10px] text-indigo-700">{r.parent_phone}</div>}
                        </td>
                        <td className="py-2 px-3">
                          {r.isValid ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 text-[11px] font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Ready</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-600 text-[11px] font-medium">
                              <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                              <span>{r.message}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={validCount === 0 || isProcessing}
            onClick={handleExecuteImport}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer disabled:cursor-not-allowed"
          >
            <Upload className="w-4 h-4" />
            <span>
              {isProcessing
                ? 'Enrolling Pupils...'
                : `Confirm & Import ${validCount > 0 ? `${validCount} Students` : ''}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
