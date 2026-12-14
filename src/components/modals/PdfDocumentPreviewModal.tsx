import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Printer,
  FileText,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { LearningMaterial } from '../../types';
import { dbStore } from '../../services/dbStore';
import { downloadElementAsPdf } from '../../services/pdfGenerator';

interface PdfDocumentPreviewModalProps {
  material: LearningMaterial;
  onClose: () => void;
  schoolName?: string;
}

export const PdfDocumentPreviewModal: React.FC<PdfDocumentPreviewModalProps> = ({
  material,
  onClose,
  schoolName = 'RYN ACADEMY',
}) => {
  const isHomework = material.type === 'homework';
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const isDirectPdf =
        material.attachment_data &&
        (material.attachment_data.startsWith('data:application/pdf') ||
          (material.attachment_data.startsWith('/uploads/') &&
            material.attachment_data.toLowerCase().endsWith('.pdf')));
      if (isDirectPdf && material.attachment_data) {
        const link = document.createElement('a');
        link.href = material.attachment_data;
        link.download = material.attachment_name || `${material.title.replace(/\s+/g, '_')}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        const contentEl = document.getElementById('pdf-document-printable-content');
        if (contentEl) {
          await downloadElementAsPdf(contentEl, `${material.title.replace(/\s+/g, '_')}.pdf`);
        }
      }
    } catch (e) {
      console.error('PDF download error:', e);
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const isPdfDataUrl = Boolean(
    material.attachment_data &&
      (material.attachment_data.startsWith('data:application/pdf') ||
        (material.attachment_data.startsWith('/uploads/') &&
          material.attachment_data.toLowerCase().endsWith('.pdf')))
  );

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6"
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back / Exit</span>
            </button>
            <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-tight truncate">
                  {material.attachment_name || `${material.title}.pdf`}
                </h3>
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
                  {material.type.replace('_', ' ')}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                {material.subject} · {material.class_name || 'Enrolled Learners'} · Posted by {material.teacher_name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload}
              disabled={isDownloading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              title="Download as PDF document"
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
              ) : (
                <Download className="w-3.5 h-3.5 text-slate-600" />
              )}
              <span className="hidden sm:inline">{isDownloading ? 'Generating...' : 'Download PDF'}</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              title="Print Document"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">Print</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
              aria-label="Close Preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Document Content View */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 bg-slate-100/60">
          {isPdfDataUrl ? (
            <div className="w-full h-[650px] bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs">
              <iframe
                src={material.attachment_data}
                className="w-full h-full border-0"
                title={material.title}
              />
            </div>
          ) : (
            /* High-Fidelity Printable Document View */
            <div id="pdf-document-printable-content" className="max-w-3xl mx-auto bg-white rounded-xl border border-slate-200 p-8 sm:p-10 shadow-xs space-y-6 print:m-0 print:p-0 print:border-none print:shadow-none">
              {/* Official Document Header */}
              <div className="text-center pb-6 border-b-2 border-slate-900">
                <div className="text-xs uppercase tracking-widest font-semibold text-slate-500 mb-1">
                  Republic of Zambia · Ministry of Education
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase">
                  {schoolName}
                </h1>
                <div className="flex items-center justify-center gap-2 text-xs font-bold text-indigo-700 uppercase tracking-wider mt-1">
                  <span>{material.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span>{material.type.replace('_', ' ').toUpperCase()} RESOURCE</span>
                  <span aria-hidden="true">·</span>
                  <span>{material.term || dbStore.getCurrentTerm()}</span>
                </div>
              </div>

              {/* Document Metadata Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-700">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Class / Cohort</span>
                  <strong className="text-slate-900">{material.class_name || 'All Learners'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Teacher / Author</span>
                  <strong className="text-slate-900">{material.teacher_name}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                    {isHomework ? 'Submission Deadline' : 'Date Issued'}
                  </span>
                  <strong className={isHomework ? 'text-rose-700 font-mono' : 'text-slate-900'}>
                    {isHomework ? (material.due_date || 'Ongoing') : ((material.created_at || '').split('T')[0].split(' ')[0] || 'Issued')}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                    {isHomework ? 'Total Points' : 'Document Format'}
                  </span>
                  <strong className="text-slate-900 font-mono">
                    {isHomework ? `${material.max_points || 20} Marks` : 'PDF Document'}
                  </strong>
                </div>
              </div>

              {/* Title & Core Topic */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Document Topic &amp; Subject Matter
                </div>
                <h2 className="text-lg font-bold text-slate-900 leading-snug">
                  {material.title}
                </h2>
              </div>

              {/* Instructions / Learning Guide */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  {isHomework ? 'Questions & Assignment Instructions' : 'Notes & Key Learning Points'}
                </div>
                <div className="p-5 bg-white border border-slate-200 rounded-lg text-xs leading-relaxed text-slate-800 whitespace-pre-wrap font-sans">
                  {material.description}
                </div>
              </div>

              {/* File Attachment Information */}
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-xs text-slate-900">
                      {material.attachment_name || 'Study_Document_Handout.pdf'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Format: Portable Document Format (PDF) · Size: {material.attachment_size || '1.8 MB'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleDownload}
                  className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Attached File</span>
                </button>
              </div>

              {/* Document Footer Notice */}
              <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>
                  Official Academic Material · Academic Year {material.academic_year || '2025-2026'}
                </span>
                <span className="font-mono">
                  Doc Ref: {material.material_id}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Modal Bottom Action Bar */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-slate-500">
            Press <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-[10px] font-mono">Esc</kbd> or click Back / Exit to return.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back / Exit Preview</span>
          </button>
        </div>
      </div>
    </div>
  );
};
