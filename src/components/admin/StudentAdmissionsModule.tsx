import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  CheckCircle2,
  Clock,
  Search,
  Trash2,
  X,
  FileCheck,
  GraduationCap,
  ClipboardCheck,
  BookOpen,
  Calculator,
  AlertTriangle,
} from 'lucide-react';
import { AdmissionStatus, SchoolClass, StudentAdmission } from '../../types';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import {
  PublicEntranceExamPaper,
  validateCompulsoryExamAnswers,
} from '../../utils/entranceExam';

interface StudentAdmissionsModuleProps {
  onEnrolled?: (message: string) => void;
}

const STATUS_BADGE: Record<AdmissionStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  reviewed: 'bg-sky-50 text-sky-800 border-sky-200',
  accepted: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  enrolled: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  waitlisted: 'bg-slate-100 text-slate-700 border-slate-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
};

export const StudentAdmissionsModule: React.FC<StudentAdmissionsModuleProps> = ({ onEnrolled }) => {
  const { currentUser } = useAuth();
  const [admissions, setAdmissions] = useState<StudentAdmission[]>(() => dbStore.getStudentAdmissions());
  const [classes, setClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const [statusFilter, setStatusFilter] = useState<AdmissionStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [warningNotice, setWarningNotice] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [reviewingAdm, setReviewingAdm] = useState<StudentAdmission | null>(null);
  const [reviewStatus, setReviewStatus] = useState<AdmissionStatus>('reviewed');
  const [reviewNotes, setReviewNotes] = useState('');

  // Administer Entrance Exam Modal (walk-in / offline applicant support)
  const [examModalAdm, setExamModalAdm] = useState<StudentAdmission | null>(null);
  const [examPaper, setExamPaper] = useState<PublicEntranceExamPaper | null>(null);
  const [examAnswers, setExamAnswers] = useState<Record<string, string>>({});
  const [examError, setExamError] = useState<string | null>(null);
  const [examMissingIds, setExamMissingIds] = useState<string[]>([]);

  // Enrolment guard prompt when exam is still pending
  const [blockedEnrolAdm, setBlockedEnrolAdm] = useState<StudentAdmission | null>(null);

  // New admission form
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Female');
  const [dob, setDob] = useState('2013-04-12');
  const [applyingClassId, setApplyingClassId] = useState<number>(() => classes[0]?.class_id || 1);
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [address, setAddress] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [medicalNotes, setMedicalNotes] = useState('');

  const refresh = () => {
    setAdmissions(dbStore.getStudentAdmissions());
    const nextClasses = dbStore.getClasses();
    setClasses(nextClasses);
    if (nextClasses.length > 0 && !nextClasses.some((c) => c.class_id === applyingClassId)) {
      setApplyingClassId(nextClasses[0].class_id);
    }
  };

  useEffect(() => {
    return dbStore.subscribe(refresh);
  }, []);

  const flashNotice = (msg: string) => {
    setWarningNotice(null);
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 5000);
  };

  const flashWarning = (msg: string) => {
    setNotice(null);
    setWarningNotice(msg);
    window.setTimeout(() => setWarningNotice(null), 5000);
  };

  const reviewerName = String(currentUser?.privileges?.full_name || currentUser?.username || 'Admissions Office');

  const openExamModal = (adm: StudentAdmission) => {
    const paper = dbStore.getApplicantEntranceExamPaper(adm.admission_id);
    if (!paper) return;
    setExamModalAdm(adm);
    setExamPaper(paper);
    setExamAnswers({});
    setExamError(null);
    setExamMissingIds([]);
    setBlockedEnrolAdm(null);
  };

  const handleAdminSubmitExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examModalAdm || !examPaper) return;
    const validation = validateCompulsoryExamAnswers(examPaper, examAnswers);
    if (!validation.valid) {
      setExamMissingIds([...validation.missingReadingIds, ...validation.missingCalculationIds]);
      setExamError(validation.message || 'Both Reading and Calculation sections are compulsory.');
      return;
    }
    const res = dbStore.submitApplicantEntranceExam(examModalAdm.admission_id, examAnswers);
    if (!res.success) {
      setExamError(res.message);
      return;
    }
    setExamModalAdm(null);
    setExamPaper(null);
    refresh();
    flashNotice(res.message);
  };

  const handleSubmitApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !guardianName.trim() || !guardianPhone.trim()) return;
    const created = dbStore.addStudentAdmission({
      first_name: firstName,
      last_name: lastName,
      gender,
      dob,
      applying_class_id: Number(applyingClassId),
      guardian_name: guardianName,
      guardian_phone: guardianPhone,
      guardian_email: guardianEmail || undefined,
      previous_school: previousSchool || undefined,
      address: address || undefined,
      blood_group: bloodGroup,
      medical_notes: medicalNotes || undefined,
    });
    setFirstName('');
    setLastName('');
    setGuardianName('');
    setGuardianPhone('');
    setGuardianEmail('');
    setPreviousSchool('');
    setAddress('');
    setMedicalNotes('');
    setShowNewModal(false);
    refresh();
    flashNotice(
      `Application ${created.application_no} recorded. Applicant must complete their compulsory grade-level Reading & Calculation entrance exam.`
    );
  };

  const handleEnrol = (adm: StudentAdmission, overridePendingExam = false) => {
    const res = dbStore.enrolStudentFromAdmission(adm.admission_id, reviewerName, overridePendingExam);
    if (!res) return;
    if ('blockedReason' in res) {
      setBlockedEnrolAdm(adm);
      flashWarning(res.blockedReason);
      return;
    }
    setBlockedEnrolAdm(null);
    refresh();
    const msg = `${res.student.first_name} ${res.student.last_name} enrolled (${res.student.admission_no}) into ${adm.applying_class_name || 'assigned class'}.`;
    flashNotice(msg);
    onEnrolled?.(msg);
  };

  const handleSaveReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingAdm) return;
    dbStore.updateStudentAdmissionStatus(reviewingAdm.admission_id, reviewStatus, reviewNotes, reviewerName);
    setReviewingAdm(null);
    refresh();
    flashNotice(`Updated ${reviewingAdm.application_no} to ${reviewStatus.toUpperCase()}.`);
  };

  const filtered = admissions.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      `${a.first_name} ${a.last_name}`.toLowerCase().includes(q) ||
      a.application_no.toLowerCase().includes(q) ||
      a.guardian_name.toLowerCase().includes(q) ||
      (a.applying_class_name || '').toLowerCase().includes(q)
    );
  });

  const pendingCount = admissions.filter((a) => a.status === 'pending' || a.status === 'reviewed').length;
  const acceptedCount = admissions.filter((a) => a.status === 'accepted').length;
  const enrolledCount = admissions.filter((a) => a.status === 'enrolled').length;
  const examCompletedCount = admissions.filter((a) => a.entrance_exam_status === 'completed').length;

  return (
    <div className="space-y-5">
      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {warningNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{warningNotice}</span>
          </span>
          <button type="button" onClick={() => setWarningNotice(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500">Total Applications</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">{admissions.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{examCompletedCount} completed entrance exam</div>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500">Pending &amp; In Review</div>
          <div className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1">{pendingCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Awaiting placement decision</div>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500">Accepted (Ready to Enrol)</div>
          <div className="text-2xl font-bold text-indigo-700 font-mono tabular-nums mt-1">{acceptedCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Approved for admission</div>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500">Enrolled Learners</div>
          <div className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">{enrolledCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Converted to student records</div>
        </div>
      </div>

      {/* Main Admissions Registry */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Student Admissions &amp; Compulsory Entrance Exam Pipeline</h3>
            <p className="text-xs text-slate-500">
              Every new applicant writes a grade-appropriate online exam with compulsory Reading and Calculation sections before enrolment
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>New Application</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search applicant name, application no, guardian, or target grade..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 text-[11px] font-semibold">
            {(['all', 'pending', 'reviewed', 'accepted', 'enrolled', 'waitlisted', 'rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md capitalize cursor-pointer transition-colors ${
                  statusFilter === st ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3">Application No</th>
                <th className="py-2.5 px-3">Applicant</th>
                <th className="py-2.5 px-3">Target Class</th>
                <th className="py-2.5 px-3">Entrance Exam (Reading &amp; Calc)</th>
                <th className="py-2.5 px-3">Guardian Contact</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No applications match the selected status or search filter.
                  </td>
                </tr>
              ) : (
                filtered.map((adm) => {
                  const examDone = adm.entrance_exam_status === 'completed';
                  return (
                    <tr key={adm.admission_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-slate-900 tabular-nums">{adm.application_no}</div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">{adm.application_date}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">
                          {adm.first_name} {adm.last_name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {adm.gender} · DOB: <span className="font-mono tabular-nums">{adm.dob}</span>
                          {adm.previous_school ? ` · From ${adm.previous_school}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-slate-800">{adm.applying_class_name || `Class #${adm.applying_class_id}`}</span>
                        {adm.entrance_exam_band && (
                          <div className="text-[10px] text-slate-400 font-mono">{adm.entrance_exam_band}</div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {examDone ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                  adm.entrance_exam_passed
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {adm.entrance_exam_percentage ?? 0}% · {adm.entrance_exam_passed ? 'Pass' : 'Review'}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                              Read: {adm.entrance_exam_reading_percentage ?? 0}% · Calc: {adm.entrance_exam_calculation_percentage ?? 0}%
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col items-start gap-1">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                              <Clock className="w-3 h-3" />
                              Pending Exam
                            </span>
                            <button
                              type="button"
                              onClick={() => openExamModal(adm)}
                              className="text-[10px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ClipboardCheck className="w-3 h-3" />
                              <span>Administer Exam</span>
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-800">{adm.guardian_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">{adm.guardian_phone}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${STATUS_BADGE[adm.status]}`}>
                          {adm.status === 'pending' && <Clock className="w-3 h-3" />}
                          {adm.status}
                        </span>
                        {adm.enrolled_admission_no && (
                          <div className="text-[10px] font-mono text-emerald-700 mt-1">
                            Reg: {adm.enrolled_admission_no}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              setReviewingAdm(adm);
                              setReviewStatus(adm.status);
                              setReviewNotes(adm.review_notes || '');
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                          >
                            <FileCheck className="w-3 h-3 text-indigo-600" />
                            <span>Review</span>
                          </button>
                          {adm.status !== 'enrolled' && adm.status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => handleEnrol(adm)}
                              className={`px-2.5 py-1 rounded-lg text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 ${
                                examDone ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-slate-500 hover:bg-slate-600'
                              }`}
                              title={
                                examDone
                                  ? 'Enrol applicant into assigned class'
                                  : 'Entrance exam pending (Reading & Calculation required)'
                              }
                            >
                              <GraduationCap className="w-3 h-3" />
                              <span>Accept &amp; Enrol</span>
                            </button>
                          )}
                          {confirmDeleteId === adm.admission_id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.deleteStudentAdmission(adm.admission_id);
                                  setConfirmDeleteId(null);
                                  refresh();
                                }}
                                className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-slate-600 text-[10px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(adm.admission_id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                              title="Delete Application"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending Entrance Exam Enrolment Guard Modal */}
      {blockedEnrolAdm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-amber-100 text-amber-700 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-slate-900 text-sm">Compulsory Entrance Exam Pending</h3>
                <p className="text-xs text-slate-600">
                  <strong>
                    {blockedEnrolAdm.first_name} {blockedEnrolAdm.last_name}
                  </strong>{' '}
                  ({blockedEnrolAdm.application_no}) has not yet completed the grade-matched{' '}
                  <strong>Reading &amp; Calculation</strong> entrance exam for{' '}
                  <strong>{blockedEnrolAdm.applying_class_name}</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBlockedEnrolAdm(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleEnrol(blockedEnrolAdm, true)}
                className="px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold cursor-pointer"
              >
                Override &amp; Enrol Anyway
              </button>
              <button
                type="button"
                onClick={() => openExamModal(blockedEnrolAdm)}
                className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Administer Exam Now</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Administer Walk-In Grade Entrance Exam Modal */}
      {examModalAdm && examPaper && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-2xl p-5 space-y-4 my-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Entrance Exam · {examModalAdm.first_name} {examModalAdm.last_name} ({examModalAdm.application_no})
                </h3>
                <p className="text-xs text-slate-500">
                  {examModalAdm.applying_class_name} · {examPaper.band_label} · Both Reading &amp; Calculation are compulsory
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setExamModalAdm(null);
                  setExamPaper(null);
                }}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdminSubmitExam} className="space-y-4 text-xs">
              {examPaper.sections.map((sec) => (
                <div key={sec.section} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      {sec.section === 'reading' ? (
                        <BookOpen className="w-4 h-4 text-indigo-600" />
                      ) : (
                        <Calculator className="w-4 h-4 text-emerald-600" />
                      )}
                      <div>
                        <h4 className="font-bold text-slate-900">{sec.title}</h4>
                        <p className="text-[11px] text-slate-500">{sec.instructions}</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold uppercase">
                      Compulsory
                    </span>
                  </div>

                  {sec.reading_passage && (
                    <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 space-y-1">
                      {sec.reading_passage_title && (
                        <div className="font-bold text-slate-900">{sec.reading_passage_title}</div>
                      )}
                      <p className="leading-relaxed text-slate-800">{sec.reading_passage}</p>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {sec.questions.map((q, qIdx) => {
                      const selected = examAnswers[q.question_id] || '';
                      const isMissing = examMissingIds.includes(q.question_id) && !selected;
                      return (
                        <div
                          key={q.question_id}
                          className={`p-3 rounded-lg border space-y-2 ${
                            isMissing ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200 bg-slate-50/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {qIdx + 1}. {q.prompt}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 shrink-0">{q.marks} pts</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt) => (
                              <label
                                key={opt}
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer ${
                                  selected === opt
                                    ? 'bg-indigo-50 border-indigo-500 text-indigo-950 font-semibold'
                                    : 'bg-white border-slate-200 text-slate-700'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`admin_${q.question_id}`}
                                  value={opt}
                                  checked={selected === opt}
                                  onChange={() => {
                                    setExamAnswers((prev) => ({ ...prev, [q.question_id]: opt }));
                                    setExamMissingIds((prev) => prev.filter((id) => id !== q.question_id));
                                  }}
                                />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {examError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                  {examError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setExamModalAdm(null);
                    setExamPaper(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  Grade &amp; Save Exam Results
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Admission Application Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-xl bg-white rounded-xl border border-slate-200 shadow-xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Record Student Admission Application</h3>
                <p className="text-xs text-slate-500">Creates a tracked application ready for grade-level entrance examination and enrolment</p>
              </div>
              <button type="button" onClick={() => setShowNewModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitApplication} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Gender *</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Date of Birth *</label>
                  <input
                    type="date"
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Applying Class *</label>
                  <select
                    value={applyingClassId}
                    onChange={(e) => setApplyingClassId(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    {classes.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} ({c.section})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Guardian Name *</label>
                  <input
                    type="text"
                    required
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Guardian Phone *</label>
                  <input
                    type="text"
                    required
                    placeholder="+260..."
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Guardian Email</label>
                  <input
                    type="email"
                    value={guardianEmail}
                    onChange={(e) => setGuardianEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Previous School</label>
                  <input
                    type="text"
                    value={previousSchool}
                    onChange={(e) => setPreviousSchool(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Blood Group</label>
                  <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg">
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Residential Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Medical / Special Notes</label>
                <input
                  type="text"
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                  placeholder="Optional allergies, transport needs, or transfer letter info"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  Save Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Review Status Modal */}
      {reviewingAdm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Review Application · {reviewingAdm.application_no}
                </h3>
                <p className="text-xs text-slate-500">
                  {reviewingAdm.first_name} {reviewingAdm.last_name} &middot; {reviewingAdm.applying_class_name}
                </p>
              </div>
              <button type="button" onClick={() => setReviewingAdm(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-semibold text-slate-800">Compulsory Entrance Exam Summary</div>
              {reviewingAdm.entrance_exam_status === 'completed' ? (
                <>
                  <div className="font-mono text-slate-700">
                    Overall: <strong>{reviewingAdm.entrance_exam_percentage ?? 0}%</strong> · Reading:{' '}
                    {reviewingAdm.entrance_exam_reading_percentage ?? 0}% · Calculation:{' '}
                    {reviewingAdm.entrance_exam_calculation_percentage ?? 0}%
                  </div>
                  <div className="text-slate-600">{reviewingAdm.entrance_exam_recommendation}</div>
                </>
              ) : (
                <div className="text-amber-700 font-medium">
                  Pending — Applicant has not yet written compulsory Reading &amp; Calculation entrance exam.
                </div>
              )}
            </div>
            <form onSubmit={handleSaveReview} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Admission Decision</label>
                <select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value as AdmissionStatus)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  <option value="pending">Pending</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="accepted">Accepted</option>
                  <option value="waitlisted">Waitlisted</option>
                  <option value="rejected">Rejected</option>
                  {reviewingAdm.status === 'enrolled' && <option value="enrolled">Enrolled</option>}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Review Notes</label>
                <textarea
                  rows={3}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Interview outcome, transfer letter verification, placement note..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReviewingAdm(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  Save Decision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

