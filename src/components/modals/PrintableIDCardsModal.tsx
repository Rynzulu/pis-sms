import React, { useMemo, useState, useEffect } from 'react';
import {
  Printer,
  X,
  CreditCard,
  UtensilsCrossed,
  Bed,
  ShieldCheck,
  Download,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { Student, SchoolClass } from '../../types';
import { downloadElementAsPdf } from '../../services/pdfGenerator';
import { useAuth } from '../../context/AuthContext';

interface PrintableIDCardsModalProps {
  initialClassId?: number;
  initialStudentId?: number;
  onClose: () => void;
}

export const PrintableIDCardsModal: React.FC<PrintableIDCardsModalProps> = ({
  initialClassId,
  initialStudentId,
  onClose,
}) => {
  const { currentRole, teacherProfile } = useAuth();
  const classes = useMemo<SchoolClass[]>(() => {
    if (currentRole === 'teacher') {
      return teacherProfile ? dbStore.getTeacherClasses(teacherProfile.teacher_id) : [];
    }
    return dbStore.getClasses();
  }, [currentRole, teacherProfile]);
  const [selectedClassId, setSelectedClassId] = useState<number | 'all'>(() => {
    if (initialClassId && classes.some((c) => c.class_id === initialClassId)) return initialClassId;
    return 'all';
  });
  const students = useMemo<Student[]>(() => {
    if (currentRole === 'teacher') {
      return teacherProfile ? dbStore.getTeacherStudents(teacherProfile.teacher_id) : [];
    }
    return dbStore.getStudents();
  }, [currentRole, teacherProfile]);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const systemInfo = dbStore.getSystemInfo();
  const campus = dbStore.getActiveCampus();

  const schoolName = campus?.name || systemInfo.school_name || 'RYN ACADEMY';
  const motto = campus?.motto || systemInfo.motto || 'Strive for Excellence and Moral Integrity';
  const academicYear = systemInfo.academic_year || '2025-2026';
  const logoUrl = campus?.logo_url || systemInfo.logo_url;

  // Filter students
  const filteredStudents = students.filter((s) => {
    if (initialStudentId) return s.student_id === initialStudentId;
    if (selectedClassId === 'all') return true;
    return s.class_id === selectedClassId;
  });

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const gridEl = document.querySelector('.printable-id-cards-grid') as HTMLElement | null;
    if (!gridEl) return;
    setIsDownloading(true);
    try {
      const filename = `Student_ID_Cards_Batch_(${filteredStudents.length}_Learners).pdf`;
      await downloadElementAsPdf(gridEl, filename);
    } catch (e) {
      console.error('ID cards PDF error:', e);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 printable-modal-overlay"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden printable-modal-card">
        {/* Header (Pinned & Hidden on print) */}
        <div className="print:hidden shrink-0 p-3 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back / Exit</span>
            </button>
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex flex-wrap items-center gap-2">
                <span>Student ID &amp; Meal Badge Card Sheets</span>
                <span className="px-2 py-0.5 text-[10px] font-mono bg-indigo-100 text-indigo-800 rounded font-bold">
                  A4 BATCH
                </span>
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="all">All Classes ({students.length} Learners)</option>
              {classes.map((c) => (
                <option key={c.class_id} value={c.class_id}>
                  {c.class_name} {c.section}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isDownloading ? 'Generating...' : 'Download PDF Badges'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Badge Sheets</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Card Grid Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100 print:bg-white print:p-0">
          <div className="printable-id-cards-grid grid grid-cols-1 md:grid-cols-2 gap-4 print:gap-3 max-w-4xl mx-auto bg-white p-4 rounded-xl">
            {filteredStudents.map((st) => {
              const cls = classes.find((c) => c.class_id === st.class_id);
              const hostelAlloc = dbStore.getHostelAllocations().find((h) => h.student_id === st.student_id);
              const mealCard = dbStore.getMealCards().find((m) => m.student_id === st.student_id);

              return (
                <div
                  key={st.student_id}
                  className="bg-white border border-slate-300 rounded-xl overflow-hidden shadow-xs print:shadow-none print:border-slate-800 print:break-inside-avoid relative flex flex-col justify-between"
                  style={{ minHeight: '230px' }}
                >
                  {/* Top Header Strip with Crest & School Name */}
                  <div className="bg-slate-900 text-white px-3.5 py-2 flex items-center justify-between gap-2 border-b border-slate-800 shrink-0">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {logoUrl ? (
                        <img src={logoUrl} alt="Crest" decoding="async" className="w-6 h-6 object-contain rounded bg-white p-0.5 shrink-0" />
                      ) : (
                        <div className="w-6 h-6 rounded bg-indigo-500 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                          KB
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-[11px] uppercase tracking-wide leading-tight truncate">
                          {schoolName}
                        </div>
                        <div className="text-[9px] text-slate-300 italic leading-tight truncate">
                          &ldquo;{motto}&rdquo;
                        </div>
                      </div>
                    </div>
                    <span className="text-[9px] font-mono font-bold bg-slate-800 text-indigo-300 px-1.5 py-0.5 rounded border border-slate-700 shrink-0">
                      ID CARD
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="p-3.5 flex gap-3.5 items-start flex-1">
                    {/* Photo / Passport Portrait */}
                    <div className="w-20 h-24 rounded-lg bg-slate-100 border border-slate-300 flex flex-col items-center justify-center shrink-0 relative overflow-hidden">
                      {st.passport_photo_url ? (
                        <img
                          src={st.passport_photo_url}
                          alt={`${st.first_name} ${st.last_name}`}
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <>
                          <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-sm uppercase">
                            {st.first_name[0]}{st.last_name[0]}
                          </div>
                          <span className="text-[8px] font-semibold text-slate-400 mt-1 uppercase">Official Photo</span>
                        </>
                      )}
                      <div className="absolute bottom-0 inset-x-0 bg-slate-900/90 text-white text-[7px] text-center py-0.5 font-bold uppercase tracking-wider">
                        {st.gender}
                      </div>
                    </div>

                    {/* Student Meta Details */}
                    <div className="flex-1 space-y-1 text-slate-800">
                      <div>
                        <div className="font-extrabold text-[13px] text-slate-950 uppercase leading-snug">
                          {st.first_name} {st.last_name}
                        </div>
                        <div className="text-[10px] font-mono font-bold text-indigo-700">
                          {st.admission_no}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] pt-1">
                        <div>
                          <span className="text-slate-400 font-medium">Class: </span>
                          <strong className="text-slate-800 uppercase font-semibold">
                            {cls ? `${cls.class_name} ${cls.section}` : 'Unassigned'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-400 font-medium">DOB: </span>
                          <strong className="text-slate-800 font-mono">{st.dob || '2010-01-01'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400 font-medium">Blood: </span>
                          <strong className="text-slate-800 font-bold">{st.blood_group || 'O+'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400 font-medium">Session: </span>
                          <strong className="text-slate-800 font-mono">{academicYear}</strong>
                        </div>
                      </div>

                      {/* Subsystem Badges: Boarding Hostel & Dining Hall */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                        {hostelAlloc ? (
                          <span className="inline-flex items-center gap-1 text-[8.5px] bg-blue-50 text-blue-800 border border-blue-200 px-1.5 py-0.5 rounded font-semibold">
                            <Bed className="w-2.5 h-2.5" />
                            <span>{hostelAlloc.block_name} ({hostelAlloc.room_number}/{hostelAlloc.bed_number})</span>
                          </span>
                        ) : (
                          <span className="text-[8.5px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium">
                            Day Scholar
                          </span>
                        )}

                        {mealCard ? (
                          <span className="inline-flex items-center gap-1 text-[8.5px] bg-orange-50 text-orange-800 border border-orange-200 px-1.5 py-0.5 rounded font-semibold">
                            <UtensilsCrossed className="w-2.5 h-2.5" />
                            <span>{mealCard.meal_plan.split(' ')[0]} Meal Pass</span>
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Bottom Verification & Barcode Mockup Strip */}
                  <div className="bg-slate-50 border-t border-slate-200 px-3.5 py-1.5 flex items-center justify-between text-[8px] text-slate-500 font-mono">
                    <div className="flex items-center gap-1 font-sans">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      <span>OFFICIAL VALID IDENTIFICATION · PROPERTY OF ACADEMY</span>
                    </div>
                    <div className="font-mono tracking-widest text-[9px] font-bold text-slate-800">
                      ||| | | |||| | ||| {st.student_id.toString().padStart(4, '0')}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredStudents.length === 0 && (
            <div className="text-center py-12 text-slate-400 text-xs">
              No student records found for the selected filter.
            </div>
          )}
        </div>

        {/* Footer info bar */}
        <div className="print:hidden shrink-0 p-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div>
            Showing <strong>{filteredStudents.length}</strong> learner badges.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1 text-indigo-600 font-bold hover:text-indigo-800 cursor-pointer px-2 py-1"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print (Ctrl+P)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back / Exit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
