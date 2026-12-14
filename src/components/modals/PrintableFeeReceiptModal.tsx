import React, { useEffect, useState } from 'react';
import { Printer, X, CheckCircle2, Download, Loader2, ArrowLeft } from 'lucide-react';
import { FeeRecord } from '../../types';
import { dbStore } from '../../services/dbStore';
import { downloadElementAsPdf } from '../../services/pdfGenerator';

interface PrintableFeeReceiptModalProps {
  fee: FeeRecord;
  onClose: () => void;
}

export const PrintableFeeReceiptModal: React.FC<PrintableFeeReceiptModalProps> = ({ fee, onClose }) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const receiptEl = document.querySelector('.printable-fee-receipt-body') as HTMLElement | null;
    if (!receiptEl) return;
    setIsDownloading(true);
    try {
      const receiptNumber = fee.receipt_no || `REC-${fee.fee_id.toString().padStart(4, '0')}`;
      const filename = `Fee_Receipt_${receiptNumber}_${fee.first_name || 'Student'}_${fee.last_name || 'Receipt'}.pdf`;
      await downloadElementAsPdf(receiptEl, filename);
    } catch (e) {
      console.error('PDF receipt download error:', e);
    } finally {
      setIsDownloading(false);
    }
  };

  useEffect(() => {
    document.body.classList.add('print-modal-active');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('print-modal-active');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const totalAmount = Number(fee.total_amount) || 0;
  const paidAmount = Number(fee.paid_amount) || 0;
  const balance = Math.max(0, totalAmount - paidAmount);
  const systemInfo = dbStore.getSchoolInfoForStudent(fee.student_id);
  const schoolName = systemInfo.school_name || 'RYN Academy';

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="printable-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs print:static print:inset-auto print:p-0 print:m-0 print:bg-white print:overflow-visible print:block print:w-full print:h-auto"
    >
      <div className="printable-modal-card relative w-full max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 print:static print:w-full print:max-w-none print:max-h-none print:block print:my-0 print:border-none print:shadow-none print:rounded-none print:overflow-visible">
        {/* Top Action Bar (Pinned & Hidden during printing) */}
        <div className="print:hidden shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back / Exit</span>
            </button>
            <span className="text-sm font-semibold tracking-wide">Official Fee Receipt</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isDownloading}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors cursor-pointer"
            >
              {isDownloading ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{isDownloading ? 'Generating...' : 'Download PDF'}</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Receipt</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div className="printable-fee-receipt-body flex-1 overflow-y-auto p-5 sm:p-10 print:p-0 print:overflow-visible bg-white">
          {/* Header */}
          <div className="flex items-center justify-between border-b-2 border-slate-900 pb-5 mb-6">
            <div className="flex items-center gap-3">
              {systemInfo.logo_url ? (
                <img
                  src={systemInfo.logo_url}
                  alt="School Crest"
                  className="w-16 h-16 object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xl uppercase">
                  {schoolName.charAt(0)}
                </div>
              )}
              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900 uppercase">
                  {schoolName}
                </h2>
                <p className="text-xs text-slate-600 font-medium">Finance &amp; Bursary Division</p>
                <p className="text-[11px] text-slate-400">{systemInfo.address} {systemInfo.center_no ? `· ${systemInfo.center_no}` : ''}</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs uppercase font-bold text-slate-500 block">Receipt Number</span>
              <span className="text-sm font-mono font-bold text-slate-900">{fee.receipt_no || `REC-2026-${fee.fee_id.toString().padStart(4, '0')}`}</span>
              <p className="text-xs text-slate-500 mt-1">Date: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</p>
            </div>
          </div>

          {/* Student Dossier */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs mb-6">
            <div>
              <span className="text-slate-500 uppercase block font-medium">Billed To (Student)</span>
              <span className="text-sm font-bold text-slate-900">{fee.first_name} {fee.last_name}</span>
              <span className="text-slate-500 block font-mono mt-0.5">Adm No: {fee.admission_no}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 uppercase block font-medium">Academic Placement</span>
              <span className="font-semibold text-slate-900">{fee.class_name || 'Grade 10'} · {fee.section || 'Section A'}</span>
              <span className="text-slate-500 block mt-0.5">Payment Status: <strong className="uppercase text-slate-800">{fee.status}</strong></span>
            </div>
          </div>

          {/* Breakdown Table */}
          <table className="w-full text-xs border-collapse mb-6">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100 text-slate-700 uppercase font-semibold">
                <th className="py-2.5 px-3 text-left">Item Description</th>
                <th className="py-2.5 px-3 text-center">Due Date</th>
                <th className="py-2.5 px-3 text-right">Total Invoiced</th>
                <th className="py-2.5 px-3 text-right">Amount Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-900">{fee.title}</td>
                <td className="py-3 px-3 text-center text-slate-600">{fee.due_date}</td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">K {totalAmount.toFixed(2)}</td>
                <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">K {paidAmount.toFixed(2)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-900 font-bold bg-slate-50">
                <td colSpan={2} className="py-2.5 px-3 text-slate-700 uppercase">Settlement Balance Remaining</td>
                <td colSpan={2} className="py-2.5 px-3 text-right font-mono tabular-nums text-base text-slate-900">
                  K {balance.toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Payment confirmation tag */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs mb-8">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Payment authenticated and recorded in ZMW institutional ledger.</span>
            </div>
            <span className="font-semibold uppercase tracking-wider font-mono text-[11px]">
              {fee.payment_channel || 'Cash / Bank Transfer'}
              {fee.reference_no ? ` · Ref: ${fee.reference_no}` : ''}
            </span>
          </div>

          {/* Authorized Signature */}
          <div className="grid grid-cols-2 gap-8 pt-6 border-t border-slate-200 text-xs">
            <div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                This document serves as an official receipt from {schoolName}. Retain this copy for your tax and school enrollment verification records.
              </p>
            </div>
            <div className="text-right flex flex-col items-end">
              <div className="w-48 h-10 border-b border-slate-400 flex items-end justify-center pb-1 italic text-slate-600">
                Martha Higgins
              </div>
              <span className="block mt-1 font-semibold text-slate-700">Authorized Bursar Officer</span>
              <span className="text-[11px] text-slate-400">{schoolName} Bursary &amp; Accounts Dept</span>
            </div>
          </div>
        </div>

        <div className="print:hidden shrink-0 px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">Press Esc or click Back / Exit to leave receipt.</span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back / Exit</span>
          </button>
        </div>
      </div>
    </div>
  );
};
