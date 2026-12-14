import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  X,
  GraduationCap,
  ShieldCheck,
  Mail,
  KeyRound,
  Send,
  RotateCcw,
  Search,
  FileText,
  BookOpen,
  Calculator,
  Award,
  ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { PWAInstallButton } from '../common/PWAInstallButton';
import {
  PublicEntranceExamPaper,
  EntranceExamGradeResult,
  validateCompulsoryExamAnswers,
} from '../../utils/entranceExam';
import { DEFAULT_CREST_URL } from '../../data/initialData';
import { CampusBackdrop } from '../common/CampusBackdrop';

interface LoginPortalProps {
  onOpenSetupGuide?: () => void;
}

export const LoginPortal: React.FC<LoginPortalProps> = () => {
  const { login } = useAuth();
  const [systemInfo, setSystemInfo] = useState(() => dbStore.getSystemInfo());
  const [publicTenants, setPublicTenants] = useState<
    Array<{
      campus_id: string;
      name: string;
      code: string;
      motto?: string;
      logo_url?: string;
      logo_removed?: boolean;
      academic_year?: string;
    }>
  >(() =>
    dbStore.getCampuses().map((c) => ({
      campus_id: c.campus_id,
      name: c.name,
      code: c.code,
      motto: c.motto,
      logo_url: c.logo_url,
      logo_removed: c.logo_removed,
      academic_year: c.academic_year,
    }))
  );
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [resetTab, setResetTab] = useState<'email' | 'admin'>('email');
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetReason, setResetReason] = useState('');
  const [emailStep, setEmailStep] = useState<'request' | 'verify'>('request');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetStatus, setResetStatus] = useState<{ type: 'success' | 'error' | 'info'; text: string; unconfigured?: boolean } | null>(null);
  const [isResetBusy, setIsResetBusy] = useState(false);

  // Public Admissions Inquiry & Application Status Modal State
  const [admissionsOpen, setAdmissionsOpen] = useState(false);
  const [admissionsTab, setAdmissionsTab] = useState<'apply' | 'exam' | 'status'>('apply');
  const [admCampuses, setAdmCampuses] = useState<Array<{ campus_id: string; name: string }>>([]);
  const [admClasses, setAdmClasses] = useState<Array<{ class_id: number; class_name: string; section: string; campus_id?: string }>>([]);
  const [admFirstName, setAdmFirstName] = useState('');
  const [admLastName, setAdmLastName] = useState('');
  const [admGender, setAdmGender] = useState<'Male' | 'Female' | 'Other'>('Female');
  const [admDob, setAdmDob] = useState('');
  const [admCampusId, setAdmCampusId] = useState('');
  const [admClassId, setAdmClassId] = useState('');
  const [admGuardianName, setAdmGuardianName] = useState('');
  const [admGuardianPhone, setAdmGuardianPhone] = useState('');
  const [admGuardianEmail, setAdmGuardianEmail] = useState('');
  const [admPrevSchool, setAdmPrevSchool] = useState('');
  const [admBusy, setAdmBusy] = useState(false);
  const [admFeedback, setAdmFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    appNo?: string;
    phone?: string;
    className?: string;
  } | null>(null);
  const [statusAppNo, setStatusAppNo] = useState('');
  const [statusPhoneDigits, setStatusPhoneDigits] = useState('');
  const [statusResult, setStatusResult] = useState<{
    found?: boolean;
    application_no?: string;
    applicant_name?: string;
    applying_class_name?: string;
    status?: string;
    application_date?: string;
    review_notes?: string | null;
    enrolled_admission_no?: string | null;
    entrance_exam_status?: 'pending' | 'completed';
    entrance_exam_band?: string;
    entrance_exam_band_label?: string | null;
    entrance_exam_score?: number | null;
    entrance_exam_total?: number | null;
    entrance_exam_percentage?: number | null;
    entrance_exam_reading_score?: number | null;
    entrance_exam_reading_total?: number | null;
    entrance_exam_reading_percentage?: number | null;
    entrance_exam_calculation_score?: number | null;
    entrance_exam_calculation_total?: number | null;
    entrance_exam_calculation_percentage?: number | null;
    entrance_exam_passed?: boolean | null;
    entrance_exam_recommendation?: string | null;
    message?: string;
  } | null>(null);

  // Applicant Entrance Exam State
  const [examLookupAppNo, setExamLookupAppNo] = useState('');
  const [examLookupPhone, setExamLookupPhone] = useState('');
  const [examBusy, setExamBusy] = useState(false);
  const [examError, setExamError] = useState<string | null>(null);
  const [examSession, setExamSession] = useState<{
    application_no: string;
    applicant_name: string;
    applying_class_name: string;
    entrance_exam_status: 'pending' | 'completed';
    exam?: PublicEntranceExamPaper;
    result?: EntranceExamGradeResult | null;
  } | null>(null);
  const [examAnswers, setExamAnswers] = useState<Record<string, string>>({});
  const [examMissingIds, setExamMissingIds] = useState<string[]>([]);

  const openAdmissionsModal = async (tab: 'apply' | 'exam' | 'status' = 'apply') => {
    setAdmissionsTab(tab);
    setAdmFeedback(null);
    setStatusResult(null);
    setExamError(null);
    setAdmissionsOpen(true);
    const opts = await apiClient.fetchPublicAdmissionsOptions(selectedTenantId || undefined);
    if (opts.campuses.length > 0 || opts.classes.length > 0) {
      setAdmCampuses(opts.campuses);
      setAdmClasses(opts.classes);
      if (selectedTenantId && opts.campuses.some((c) => c.campus_id === selectedTenantId)) {
        setAdmCampusId(selectedTenantId);
      } else if (!admCampusId && opts.campuses[0]) {
        setAdmCampusId(opts.campuses[0].campus_id);
      }
      if (!admClassId && opts.classes[0]) setAdmClassId(String(opts.classes[0].class_id));
    } else {
      const localCampuses = dbStore.getCampuses().map((c) => ({ campus_id: c.campus_id, name: c.name }));
      const localClasses = dbStore.getClasses().map((c) => ({
        class_id: c.class_id,
        class_name: c.class_name,
        section: c.section,
        campus_id: c.campus_id,
      }));
      setAdmCampuses(localCampuses);
      setAdmClasses(localClasses);
      if (!admCampusId && localCampuses[0]) setAdmCampusId(localCampuses[0].campus_id);
      if (!admClassId && localClasses[0]) setAdmClassId(String(localClasses[0].class_id));
    }
  };

  const loadApplicantEntranceExam = async (appNoInput: string, phoneInput: string) => {
    const cleanAppNo = appNoInput.trim().toUpperCase();
    const cleanPhone = phoneInput.replace(/\D/g, '');
    setExamError(null);
    setExamMissingIds([]);
    if (!cleanAppNo || cleanPhone.length < 4) {
      setExamError('Enter your Application Reference Number and at least the last 4 digits of the guardian phone.');
      return;
    }
    setExamLookupAppNo(cleanAppNo);
    setExamLookupPhone(phoneInput.trim());
    setAdmissionsTab('exam');
    setExamBusy(true);
    try {
      const res = await apiClient.fetchPublicEntranceExam(cleanAppNo, cleanPhone);
      if (!res.success || !res.exam) {
        setExamSession(null);
        setExamError(res.message || 'Unable to load entrance exam for that applicant.');
        return;
      }
      setExamAnswers({});
      setExamSession({
        application_no: res.application_no || cleanAppNo,
        applicant_name: res.applicant_name || 'Applicant',
        applying_class_name: res.applying_class_name || '',
        entrance_exam_status: res.entrance_exam_status || 'pending',
        exam: res.exam,
        result: res.result || null,
      });
    } finally {
      setExamBusy(false);
    }
  };

  const handleSubmitEntranceExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examSession?.exam) return;
    setExamError(null);
    const validation = validateCompulsoryExamAnswers(examSession.exam, examAnswers);
    if (!validation.valid) {
      setExamMissingIds([...validation.missingReadingIds, ...validation.missingCalculationIds]);
      setExamError(
        validation.message ||
          'Both Reading and Calculation sections are compulsory. Please answer all questions before submitting.'
      );
      return;
    }
    setExamMissingIds([]);
    setExamBusy(true);
    try {
      const res = await apiClient.submitPublicEntranceExam({
        application_no: examSession.application_no,
        phone: examLookupPhone.replace(/\D/g, ''),
        answers: Object.entries(examAnswers).map(([question_id, answer]) => ({ question_id, answer })),
      });
      if (!res.success && !res.already_completed) {
        setExamError(res.message || 'Unable to submit entrance exam.');
        return;
      }
      setExamSession({
        ...examSession,
        entrance_exam_status: 'completed',
        result: res.result || examSession.result || null,
      });
    } finally {
      setExamBusy(false);
    }
  };

  const handleSubmitAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdmFeedback(null);
    const clsObj = admClasses.find((c) => String(c.class_id) === admClassId);
    if (!admFirstName.trim() || !admLastName.trim() || !admDob || !admGuardianName.trim() || !admGuardianPhone.trim()) {
      setAdmFeedback({ type: 'error', text: 'Please fill in all required applicant and guardian fields.' });
      return;
    }
    const submittedPhone = admGuardianPhone.trim();
    const submittedClassLabel = clsObj ? `${clsObj.class_name} (${clsObj.section})` : undefined;
    setAdmBusy(true);
    try {
      const res = await apiClient.submitPublicAdmissionInquiry({
        first_name: admFirstName.trim(),
        last_name: admLastName.trim(),
        gender: admGender,
        dob: admDob,
        applying_class_id: Number(admClassId) || 1,
        applying_class_name: submittedClassLabel,
        guardian_name: admGuardianName.trim(),
        guardian_phone: submittedPhone,
        guardian_email: admGuardianEmail.trim() || undefined,
        previous_school: admPrevSchool.trim() || undefined,
        campus_id: admCampusId || undefined,
      });
      if (res.success && res.application_no) {
        setAdmFeedback({
          type: 'success',
          text: res.message || 'Admissions application received.',
          appNo: res.application_no,
          phone: submittedPhone,
          className: res.applying_class_name || submittedClassLabel,
        });
        setStatusAppNo(res.application_no);
        setStatusPhoneDigits(submittedPhone);
        setExamLookupAppNo(res.application_no);
        setExamLookupPhone(submittedPhone);
        setAdmFirstName('');
        setAdmLastName('');
        setAdmPrevSchool('');
      } else {
        setAdmFeedback({ type: 'error', text: res.message || 'Unable to submit application.' });
      }
    } finally {
      setAdmBusy(false);
    }
  };

  const handleCheckAdmissionStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusResult(null);
    if (!statusAppNo.trim() || !statusPhoneDigits.trim()) {
      setStatusResult({ found: false, message: 'Enter both Application No and last digits of guardian phone.' });
      return;
    }
    setAdmBusy(true);
    try {
      const res = await apiClient.checkPublicAdmissionStatus(statusAppNo.trim(), statusPhoneDigits.trim());
      setStatusResult(res);
    } finally {
      setAdmBusy(false);
    }
  };

  const openResetModal = (tab: 'email' | 'admin' = 'email') => {
    setResetTab(tab);
    setResetIdentifier(username.trim());
    setResetReason('');
    setEmailStep('request');
    setResetCode('');
    setResetNewPassword('');
    setResetConfirmPassword('');
    setResetStatus(null);
    setIsHelpModalOpen(true);
  };

  const handleSendEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetIdentifier.trim()) {
      setResetStatus({ type: 'error', text: 'Please enter your email address, username, or admission number.' });
      return;
    }
    setIsResetBusy(true);
    setResetStatus(null);
    try {
      const res = await apiClient.requestEmailPasswordReset(resetIdentifier.trim());
      if (res.email_delivery === 'unconfigured') {
        setResetStatus({ type: 'info', text: res.message, unconfigured: true });
      } else if (res.success && res.email_delivery === 'sent') {
        setEmailStep('verify');
        setResetStatus({ type: 'success', text: res.message });
      } else {
        setResetStatus({ type: 'error', text: res.message });
      }
    } finally {
      setIsResetBusy(false);
    }
  };

  const handleConfirmEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(resetCode.trim())) {
      setResetStatus({ type: 'error', text: 'Enter the 6-digit verification code sent to your email.' });
      return;
    }
    if (resetNewPassword.trim().length < 6) {
      setResetStatus({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setResetStatus({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setIsResetBusy(true);
    setResetStatus(null);
    try {
      const res = await apiClient.confirmEmailPasswordReset(resetIdentifier.trim(), resetCode.trim(), resetNewPassword.trim());
      if (res.success) {
        setResetStatus({ type: 'success', text: res.message });
        setUsername(resetIdentifier.trim());
        setPassword('');
        setEmailStep('request');
        setResetCode('');
        setResetNewPassword('');
        setResetConfirmPassword('');
      } else {
        setResetStatus({ type: 'error', text: res.message });
      }
    } finally {
      setIsResetBusy(false);
    }
  };

  const handleRequestAdminReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetIdentifier.trim().length < 2) {
      setResetStatus({ type: 'error', text: 'Please enter your username, email, or admission number.' });
      return;
    }
    setIsResetBusy(true);
    setResetStatus(null);
    try {
      const res = await apiClient.requestAdminPasswordReset(
        resetIdentifier.trim(),
        resetReason.trim(),
        selectedTenantId || undefined
      );
      if (!res.reachable) {
        const localRes = dbStore.submitLocalPasswordResetRequest({
          identifier: resetIdentifier.trim(),
          source: 'login_portal',
          reason: resetReason.trim() || undefined,
          campusId: selectedTenantId || undefined,
        });
        setResetStatus({ type: localRes.success ? 'success' : 'error', text: localRes.message });
      } else {
        setResetStatus({ type: res.success ? 'success' : 'error', text: res.message });
      }
    } finally {
      setIsResetBusy(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await apiClient.fetchPublicBranding();
      if (!active) return;
      if (Array.isArray(res.tenants) && res.tenants.length > 0) {
        setPublicTenants(res.tenants);
        setSelectedTenantId((prev) => prev || res.tenants![0].campus_id);
      }
      if (res.system_info) {
        setSystemInfo((prev) => ({ ...prev, ...res.system_info }));
      }
    })();

    const unsub = dbStore.subscribe(() => {
      setSystemInfo(dbStore.getSystemInfo());
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleSelectPublicTenant = async (campusId: string) => {
    setSelectedTenantId(campusId);
    setAdmCampusId(campusId);
    const localTenant = publicTenants.find((t) => t.campus_id === campusId);
    if (localTenant) {
      setSystemInfo((prev) => ({
        ...prev,
        school_name: localTenant.name || prev.school_name,
        motto: localTenant.motto || prev.motto,
        logo_url: localTenant.logo_url !== undefined ? localTenant.logo_url : prev.logo_url,
        logo_removed: localTenant.logo_removed !== undefined ? Boolean(localTenant.logo_removed) : prev.logo_removed,
        academic_year: localTenant.academic_year || prev.academic_year,
      }));
    }
    const res = await apiClient.fetchPublicBranding(campusId);
    if (res.system_info) {
      setSystemInfo((prev) => ({ ...prev, ...res.system_info }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setErrorMsg('Please enter your User ID, Username, or Email.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    try {
      const res = await login(username, password, rememberMe, selectedTenantId || undefined);
      if (!res.success) {
        setErrorMsg(res.error || 'Authentication failed. Please verify your credentials.');
      } else {
        setSuccessMsg('Sign in successful! Loading your portal...');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const visibleCrestUrl = systemInfo.logo_removed ? '' : (systemInfo.logo_url || DEFAULT_CREST_URL);

  return (
    <div className="relative min-h-screen w-full max-w-full flex flex-col justify-center items-center bg-[#0B1938] px-4 py-8 sm:py-12 overflow-x-hidden antialiased selection:bg-[#1D4ED8] selection:text-white">
      <CampusBackdrop />

      {/* Centered Frosted Glass Card (90% transparent over stable campus photos) */}
      <div className="relative z-10 w-full max-w-[440px] bg-white/10 backdrop-blur-md rounded-xl border border-white/30 shadow-2xl overflow-hidden">
        <div className="h-[3px] w-full zambia-flag-bar" aria-hidden="true" />

        <div className="absolute top-4 right-4 z-10">
          <PWAInstallButton
            iconOnly
            className="!bg-white/85 hover:!bg-[#1D4ED8] !text-[#0F234E] hover:!text-white !border-white/60"
          />
        </div>

        <div className="px-7 sm:px-10 pt-9 pb-8">
          {/* Centered Institutional Crest (only hidden if removed by Superadmin) & School Identity */}
          <div className="flex flex-col items-center text-center">
            {visibleCrestUrl && (
              <div className="w-16 h-16 rounded-xl bg-white/85 p-1.5 shadow-sm flex items-center justify-center overflow-hidden">
                <img
                  src={visibleCrestUrl}
                  alt="School Crest"
                  decoding="async"
                  className="w-full h-full object-contain drop-shadow-xs"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallbackApplied) {
                      img.dataset.fallbackApplied = '1';
                      img.src = DEFAULT_CREST_URL;
                    }
                  }}
                />
              </div>
            )}
            <div className={`${visibleCrestUrl ? 'mt-2.5' : ''} text-xs font-semibold text-white tracking-tight leading-snug drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]`}>
              {systemInfo.school_name || 'School Management System'}
            </div>
            {(systemInfo.motto || systemInfo.academic_year) && (
              <div className="mt-0.5 text-[11px] text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                {systemInfo.motto || 'Excellence, Knowledge and Integrity'}
                {systemInfo.academic_year ? ` · ${systemInfo.academic_year}` : ''}
              </div>
            )}

            <h1 className="mt-4 mb-6 text-2xl sm:text-[26px] font-bold tracking-tight text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
              Welcome back
            </h1>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 p-3 bg-rose-50/95 border border-rose-200 rounded-lg flex items-start gap-2 text-xs text-rose-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span className="leading-relaxed">{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mb-4 p-3 bg-emerald-50/95 border border-emerald-200 rounded-lg flex items-start gap-2 text-xs text-emerald-800"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span className="leading-relaxed">{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {publicTenants.length > 1 && (
              <div>
                <label htmlFor="login-tenant-select" className="sr-only">
                  Select School Portal
                </label>
                <select
                  id="login-tenant-select"
                  value={selectedTenantId}
                  onChange={(e) => void handleSelectPublicTenant(e.target.value)}
                  className="w-full min-h-[46px] px-4 py-2.5 text-sm font-medium bg-white/90 border border-white/60 rounded-lg text-slate-800 focus:outline-none focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 transition cursor-pointer"
                >
                  {publicTenants.map((t) => (
                    <option key={t.campus_id} value={t.campus_id}>
                      {t.name} ({t.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="username-input" className="sr-only">
                User ID, Username, or Email
              </label>
              <input
                id="username-input"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="User ID, Username, or Email"
                className="w-full min-h-[48px] px-4 py-3 text-sm bg-white/90 border border-white/60 rounded-lg text-slate-900 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 transition"
              />
            </div>

            <div className="relative">
              <label htmlFor="password-input" className="sr-only">
                Password
              </label>
              <input
                id="password-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="•••••••• password ••••••••"
                className="w-full min-h-[48px] pl-4 pr-11 py-3 text-sm bg-white/90 border border-white/60 rounded-lg text-slate-900 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 transition"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-700 cursor-pointer transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between pt-0.5 text-xs">
              <label className="flex items-center gap-2 cursor-pointer select-none text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 accent-[#15803D] border-white/60 rounded focus:ring-[#1D4ED8] cursor-pointer"
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => openResetModal('email')}
                className="text-white/95 hover:text-white font-medium cursor-pointer transition-colors whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
              >
                Forgot password?
              </button>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 py-3 px-4 text-white rounded-lg text-sm font-semibold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed bg-[#15803D] hover:bg-[#166534] active:bg-[#14532D] shadow-md"
              >
                {isSubmitting ? (
                  <span>Verifying Credentials...</span>
                ) : (
                  <>
                    <span>Log In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="mt-6 pt-4 border-t border-white/25 flex items-center justify-center">
            <button
              type="button"
              data-testid="public-admissions-btn"
              onClick={() => void openAdmissionsModal('apply')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/95 hover:text-white transition-colors cursor-pointer whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-300" />
              <span>Apply for Admission / Check Application Status</span>
            </button>
          </div>
        </div>
      </div>

      {/* Public Admissions Inquiry, Entrance Exam & Status Tracker Modal */}
      {admissionsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div
            className={`relative w-full ${
              admissionsTab === 'exam' ? 'max-w-3xl' : 'max-w-lg'
            } max-h-[92vh] overflow-y-auto bg-white rounded-xl shadow-2xl border border-slate-200 text-slate-800 transition-all`}
          >
            <div className="h-[3px] w-full zambia-flag-bar" aria-hidden="true" />
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E3A8A]/40 bg-[#0B1938] text-white sticky top-0 z-10">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="w-5 h-5 text-[#4ade80]" />
                <h3 className="font-semibold text-sm">Prospective Student Admissions &amp; Entrance Exam</h3>
              </div>
              <button
                type="button"
                onClick={() => setAdmissionsOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-md cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 pt-4">
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAdmissionsTab('apply');
                    setAdmFeedback(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md font-semibold cursor-pointer transition ${
                    admissionsTab === 'apply' ? 'bg-white text-[#136800] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Apply Online</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdmissionsTab('exam');
                    setExamError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md font-semibold cursor-pointer transition ${
                    admissionsTab === 'exam' ? 'bg-white text-[#136800] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>Entrance Exam</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdmissionsTab('status');
                    setStatusResult(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md font-semibold cursor-pointer transition ${
                    admissionsTab === 'status' ? 'bg-white text-[#136800] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Check Status</span>
                </button>
              </div>
            </div>

            <div className="p-5 text-xs space-y-3.5">
              {admissionsTab === 'apply' ? (
                <form onSubmit={handleSubmitAdmission} className="space-y-3">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 flex items-start gap-2">
                    <ClipboardCheck className="w-4 h-4 text-[#198A00] shrink-0 mt-0.5" />
                    <span>
                      All new applicants write a grade-matched online entrance exam after applying.{' '}
                      <strong className="text-slate-800">Reading and Calculation are compulsory</strong> for every grade.
                    </span>
                  </div>

                  {admFeedback && (
                    <div
                      className={`p-3 rounded-lg border space-y-2 ${
                        admFeedback.type === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-rose-50 border-rose-200 text-rose-800'
                      }`}
                    >
                      <p className="font-semibold">{admFeedback.text}</p>
                      {admFeedback.appNo && (
                        <>
                          <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-emerald-200 font-mono">
                            <span>Reference No:</span>
                            <strong data-testid="admission-ref-code" className="text-[#136800]">{admFeedback.appNo}</strong>
                          </div>
                          {admFeedback.phone && (
                            <button
                              type="button"
                              data-testid="launch-entrance-exam-btn"
                              onClick={() => void loadApplicantEntranceExam(admFeedback.appNo!, admFeedback.phone!)}
                              className="w-full py-2 px-3 rounded-lg bg-[#198A00] hover:bg-[#136800] text-white font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                            >
                              <ClipboardCheck className="w-4 h-4" />
                              <span>Start Compulsory Grade Entrance Exam (Reading &amp; Calculation)</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Pupil First Name *</label>
                      <input
                        type="text"
                        required
                        value={admFirstName}
                        onChange={(e) => setAdmFirstName(e.target.value)}
                        placeholder="e.g. Mutale"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Pupil Last Name *</label>
                      <input
                        type="text"
                        required
                        value={admLastName}
                        onChange={(e) => setAdmLastName(e.target.value)}
                        placeholder="e.g. Banda"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Gender *</label>
                      <select
                        value={admGender}
                        onChange={(e) => setAdmGender(e.target.value as 'Male' | 'Female' | 'Other')}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                      >
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Date of Birth *</label>
                      <input
                        type="date"
                        required
                        value={admDob}
                        onChange={(e) => setAdmDob(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                      />
                    </div>
                    {admCampuses.length > 0 && (
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Preferred Campus</label>
                        <select
                          value={admCampusId}
                          onChange={(e) => {
                            const nextCampus = e.target.value;
                            setAdmCampusId(nextCampus);
                            const matchingClasses = admClasses.filter(
                              (c) => !c.campus_id || c.campus_id === nextCampus
                            );
                            if (matchingClasses[0]) {
                              setAdmClassId(String(matchingClasses[0].class_id));
                            } else {
                              setAdmClassId('');
                            }
                          }}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                        >
                          {admCampuses.map((c) => (
                            <option key={c.campus_id} value={c.campus_id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Applying Grade / Class *</label>
                      <select
                        required
                        value={admClassId}
                        onChange={(e) => setAdmClassId(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                      >
                        {(admCampusId
                          ? admClasses.filter((c) => !c.campus_id || c.campus_id === admCampusId)
                          : admClasses
                        ).map((c) => (
                          <option key={c.class_id} value={String(c.class_id)}>
                            {c.class_name} ({c.section})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Guardian Full Name *</label>
                      <input
                        type="text"
                        required
                        value={admGuardianName}
                        onChange={(e) => setAdmGuardianName(e.target.value)}
                        placeholder="e.g. Grace Banda"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Guardian Phone *</label>
                      <input
                        type="tel"
                        required
                        value={admGuardianPhone}
                        onChange={(e) => setAdmGuardianPhone(e.target.value)}
                        placeholder="e.g. 0977123456"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Guardian Email (Optional)</label>
                      <input
                        type="email"
                        value={admGuardianEmail}
                        onChange={(e) => setAdmGuardianEmail(e.target.value)}
                        placeholder="guardian@example.com"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Previous School (Optional)</label>
                      <input
                        type="text"
                        value={admPrevSchool}
                        onChange={(e) => setAdmPrevSchool(e.target.value)}
                        placeholder="Previous school name"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={admBusy}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#198A00] hover:bg-[#136800] disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{admBusy ? 'Submitting...' : 'Submit Admission Inquiry'}</span>
                    </button>
                  </div>
                </form>
              ) : admissionsTab === 'exam' ? (
                <div className="space-y-4">
                  {/* Lookup bar if no active paper or switching applicant */}
                  {!examSession && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void loadApplicantEntranceExam(examLookupAppNo, examLookupPhone);
                      }}
                      className="space-y-3"
                    >
                      <p className="text-slate-600">
                        Enter your Application Reference Number and Guardian Phone (last 4+ digits) to open your grade-matched entrance examination.{' '}
                        <strong className="text-slate-900">Both Reading and Calculation sections are compulsory.</strong>
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Application Reference *</label>
                          <input
                            type="text"
                            required
                            value={examLookupAppNo}
                            onChange={(e) => setExamLookupAppNo(e.target.value)}
                            placeholder="e.g. APP-2026-1001"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Guardian Phone (last 4+ digits) *</label>
                          <input
                            type="text"
                            required
                            value={examLookupPhone}
                            onChange={(e) => setExamLookupPhone(e.target.value)}
                            placeholder="e.g. 3456"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-slate-900"
                          />
                        </div>
                      </div>
                      {examError && (
                        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                          {examError}
                        </div>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={examBusy}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#198A00] hover:bg-[#136800] disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>{examBusy ? 'Loading Paper...' : 'Open Grade Entrance Exam'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Active Exam or Completed Score Report */}
                  {examSession && (
                    <div className="space-y-4">
                      <div className="p-3.5 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm">{examSession.applicant_name}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[10px] text-emerald-300">
                              {examSession.application_no}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            Applying Class: <strong className="text-white">{examSession.applying_class_name}</strong>
                            {examSession.exam?.band_label ? ` · ${examSession.exam.band_label}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setExamSession(null);
                            setExamError(null);
                          }}
                          className="text-[11px] text-slate-300 hover:text-white underline self-start sm:self-center cursor-pointer"
                        >
                          Switch Applicant
                        </button>
                      </div>

                      {examSession.entrance_exam_status === 'completed' && examSession.result ? (
                        <div
                          data-testid="entrance-exam-result-card"
                          className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              <Award className="w-5 h-5 text-emerald-700" />
                              <div>
                                <h4 className="font-bold text-sm text-emerald-950">Entrance Assessment Completed</h4>
                                <p className="text-[11px] text-emerald-800">{examSession.result.recommended_placement}</p>
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase border ${
                                examSession.result.passed
                                  ? 'bg-emerald-600 text-white border-emerald-700'
                                  : 'bg-amber-100 text-amber-900 border-amber-300'
                              }`}
                            >
                              {examSession.result.passed ? 'Passed' : 'Placement Review'} · {examSession.result.overall_percentage}%
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div className="p-3 rounded-lg bg-white border border-emerald-200">
                              <div className="text-[10px] uppercase font-bold text-slate-500">Compulsory Reading</div>
                              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                                {examSession.result.reading_score} / {examSession.result.reading_total} ({examSession.result.reading_percentage}%)
                              </div>
                            </div>
                            <div className="p-3 rounded-lg bg-white border border-emerald-200">
                              <div className="text-[10px] uppercase font-bold text-slate-500">Compulsory Calculation</div>
                              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                                {examSession.result.calculation_score} / {examSession.result.calculation_total} ({examSession.result.calculation_percentage}%)
                              </div>
                            </div>
                            <div className="p-3 rounded-lg bg-white border border-emerald-200">
                              <div className="text-[10px] uppercase font-bold text-slate-500">Overall Score</div>
                              <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                                {examSession.result.total_score} / {examSession.result.total_possible} ({examSession.result.overall_percentage}%)
                              </div>
                            </div>
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setStatusAppNo(examSession.application_no);
                                setAdmissionsTab('status');
                              }}
                              className="px-3.5 py-2 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                            >
                              View Application Status
                            </button>
                          </div>
                        </div>
                      ) : examSession.exam ? (
                        <form onSubmit={handleSubmitEntranceExam} className="space-y-4">
                          {(() => {
                            const progress = validateCompulsoryExamAnswers(examSession.exam!, examAnswers);
                            return (
                              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                                <div className="flex items-center gap-3 flex-wrap">
                                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                                    <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                                    Reading (Compulsory):{' '}
                                    <span className="font-mono tabular-nums text-indigo-700">
                                      {progress.readingAnswered}/{progress.readingTotal}
                                    </span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                                    <Calculator className="w-3.5 h-3.5 text-emerald-600" />
                                    Calculation (Compulsory):{' '}
                                    <span className="font-mono tabular-nums text-emerald-700">
                                      {progress.calculationAnswered}/{progress.calculationTotal}
                                    </span>
                                  </span>
                                </div>
                                <span className="text-[11px] font-mono text-slate-500">
                                  Code: {examSession.exam!.exam_code}
                                </span>
                              </div>
                            );
                          })()}

                          {examSession.exam.sections.map((sec) => (
                            <div key={sec.section} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                                <div className="flex items-center gap-2">
                                  {sec.section === 'reading' ? (
                                    <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
                                  ) : (
                                    <Calculator className="w-4 h-4 text-emerald-600 shrink-0" />
                                  )}
                                  <div>
                                    <h4 className="font-bold text-slate-900 text-xs">{sec.title}</h4>
                                    <p className="text-[11px] text-slate-500">{sec.instructions}</p>
                                  </div>
                                </div>
                                <span className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold uppercase shrink-0">
                                  Compulsory
                                </span>
                              </div>

                              {sec.reading_passage && (
                                <div className="p-3.5 rounded-lg bg-amber-50/60 border border-amber-200 space-y-1">
                                  {sec.reading_passage_title && (
                                    <div className="font-bold text-slate-900 text-xs">{sec.reading_passage_title}</div>
                                  )}
                                  <p className="text-xs leading-relaxed text-slate-800">{sec.reading_passage}</p>
                                </div>
                              )}

                              <div className="space-y-3">
                                {sec.questions.map((q, qIdx) => {
                                  const selected = examAnswers[q.question_id] || '';
                                  const isMissing = examMissingIds.includes(q.question_id) && !selected;
                                  return (
                                    <div
                                      key={q.question_id}
                                      data-testid={`exam-q-${q.question_id}`}
                                      className={`p-3 rounded-lg border space-y-2 ${
                                        isMissing
                                          ? 'border-rose-400 bg-rose-50/40'
                                          : 'border-slate-200 bg-slate-50/50'
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <span className="font-semibold text-slate-900">
                                          {qIdx + 1}. {q.prompt}
                                        </span>
                                        <span className="text-[10px] font-mono text-slate-500 shrink-0">{q.marks} pts</span>
                                      </div>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {q.options.map((opt) => {
                                          const checked = selected === opt;
                                          return (
                                            <label
                                              key={opt}
                                              className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition text-xs ${
                                                checked
                                                  ? 'bg-emerald-50 border-[#198A00] text-emerald-950 font-semibold'
                                                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                              }`}
                                            >
                                              <input
                                                type="radio"
                                                name={q.question_id}
                                                value={opt}
                                                checked={checked}
                                                onChange={() => {
                                                  setExamAnswers((prev) => ({ ...prev, [q.question_id]: opt }));
                                                  setExamMissingIds((prev) => prev.filter((id) => id !== q.question_id));
                                                }}
                                                className="accent-[#198A00]"
                                              />
                                              <span>{opt}</span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}

                          {examError && (
                            <div
                              data-testid="entrance-exam-error"
                              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold"
                            >
                              {examError}
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] text-slate-500">
                              All Reading &amp; Calculation questions are required to complete your admission file.
                            </span>
                            <button
                              type="submit"
                              data-testid="submit-entrance-exam-btn"
                              disabled={examBusy}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#198A00] hover:bg-[#136800] disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer shrink-0"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>{examBusy ? 'Grading Exam...' : 'Submit Entrance Exam'}</span>
                            </button>
                          </div>
                        </form>
                      ) : null}
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleCheckAdmissionStatus} className="space-y-3">
                  <p className="text-slate-500">
                    Enter your Application Reference Number and the last 4 digits of the guardian phone number used when applying.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Application Reference *</label>
                      <input
                        type="text"
                        required
                        value={statusAppNo}
                        onChange={(e) => setStatusAppNo(e.target.value)}
                        placeholder="e.g. APP-2026-0001"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Guardian Phone (last 4+ digits) *</label>
                      <input
                        type="text"
                        required
                        value={statusPhoneDigits}
                        onChange={(e) => setStatusPhoneDigits(e.target.value)}
                        placeholder="e.g. 3456"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-slate-900"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={admBusy}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>{admBusy ? 'Checking...' : 'Check Application Status'}</span>
                    </button>
                  </div>

                  {statusResult && (
                    <div
                      className={`p-3.5 rounded-lg border space-y-2 ${
                        statusResult.found ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-rose-50 border-rose-200 text-rose-800'
                      }`}
                    >
                      {statusResult.found ? (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="font-bold">{statusResult.applicant_name}</span>
                            <span className="px-2 py-0.5 rounded bg-white border border-emerald-300 font-mono uppercase text-[10px] font-bold">
                              {statusResult.status}
                            </span>
                          </div>
                          <div className="text-[11px]">
                            Ref: <span className="font-mono font-semibold">{statusResult.application_no}</span> · Class: {statusResult.applying_class_name || 'Pending'}
                          </div>
                          <div className="p-2.5 rounded bg-white border border-emerald-200 text-[11px] space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-slate-700">Compulsory Entrance Exam:</span>
                              <span
                                className={`font-bold uppercase text-[10px] ${
                                  statusResult.entrance_exam_status === 'completed' ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {statusResult.entrance_exam_status === 'completed'
                                  ? `Completed (${statusResult.entrance_exam_percentage ?? 0}%)`
                                  : 'Pending (Reading & Calculation Required)'}
                              </span>
                            </div>
                            {statusResult.entrance_exam_status === 'completed' ? (
                              <div className="text-slate-600 font-mono">
                                Reading: {statusResult.entrance_exam_reading_score}/{statusResult.entrance_exam_reading_total} ({statusResult.entrance_exam_reading_percentage}%) · Calculation:{' '}
                                {statusResult.entrance_exam_calculation_score}/{statusResult.entrance_exam_calculation_total} ({statusResult.entrance_exam_calculation_percentage}%)
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void loadApplicantEntranceExam(
                                    statusResult.application_no || statusAppNo,
                                    statusPhoneDigits
                                  )
                                }
                                className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#198A00] hover:bg-[#136800] text-white font-semibold cursor-pointer"
                              >
                                <ClipboardCheck className="w-3.5 h-3.5" />
                                <span>Write Entrance Exam Now</span>
                              </button>
                            )}
                          </div>
                          {statusResult.enrolled_admission_no && (
                            <div className="text-[11px] font-semibold">
                              Assigned Admission No: <span className="font-mono">{statusResult.enrolled_admission_no}</span>
                            </div>
                          )}
                          {statusResult.review_notes && (
                            <p className="text-[11px] text-slate-700">Note: {statusResult.review_notes}</p>
                          )}
                        </>
                      ) : (
                        <p>{statusResult.message || 'No matching application found.'}</p>
                      )}
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Password Reset & Recovery Modal */}
      {isHelpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-xl shadow-2xl border border-slate-200 text-slate-800">
            <div className="h-[3px] w-full zambia-flag-bar" aria-hidden="true" />
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E3A8A]/40 bg-[#0B1938] text-white">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-[#EF7D00]" />
                <h3 className="font-semibold text-sm">Reset Password &amp; Login Assistance</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsHelpModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-md cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 pt-4">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setResetTab('email');
                    setResetStatus(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md font-semibold cursor-pointer transition ${
                    resetTab === 'email' ? 'bg-white text-[#136800] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Reset via Email</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetTab('admin');
                    setResetStatus(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md font-semibold cursor-pointer transition ${
                    resetTab === 'admin' ? 'bg-white text-[#136800] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Request from Admin</span>
                </button>
              </div>
            </div>

            <div className="p-5 text-xs text-slate-600 space-y-3.5 leading-relaxed">
              {resetStatus && (
                <div
                  className={`p-3 rounded-lg border text-xs space-y-2 ${
                    resetStatus.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : resetStatus.type === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <p>{resetStatus.text}</p>
                  {resetStatus.unconfigured && (
                    <button
                      type="button"
                      onClick={() => {
                        setResetTab('admin');
                        setResetStatus(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#198A00] hover:bg-[#136800] text-white rounded-md font-semibold text-[11px] cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>Switch to Request Admin Reset</span>
                    </button>
                  )}
                </div>
              )}

              {resetTab === 'email' ? (
                emailStep === 'request' ? (
                  <form onSubmit={handleSendEmailCode} className="space-y-3">
                    <p className="text-slate-500">
                      Enter your registered email, username, or user ID number. We will email a 6-digit verification code valid for 15 minutes.
                    </p>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Email, Username, or User ID *</label>
                      <input
                        type="text"
                        required
                        value={resetIdentifier}
                        onChange={(e) => setResetIdentifier(e.target.value)}
                        placeholder="e.g. user@school.edu or RYN-2026-0001"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#198A00]"
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => setEmailStep('verify')}
                        className="text-[11px] text-[#198A00] hover:underline font-medium cursor-pointer"
                      >
                        Already have a 6-digit code?
                      </button>
                      <button
                        type="submit"
                        disabled={isResetBusy}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#198A00] hover:bg-[#136800] disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{isResetBusy ? 'Sending...' : 'Send Reset Code'}</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleConfirmEmailCode} className="space-y-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Email, Username, or Admission No *</label>
                      <input
                        type="text"
                        required
                        value={resetIdentifier}
                        onChange={(e) => setResetIdentifier(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">6-Digit Verification Code *</label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">New Password *</label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={resetNewPassword}
                          onChange={(e) => setResetNewPassword(e.target.value)}
                          placeholder="Min 6 chars"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Confirm Password *</label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={resetConfirmPassword}
                          onChange={(e) => setResetConfirmPassword(e.target.value)}
                          placeholder="Repeat password"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => setEmailStep('request')}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Resend code</span>
                      </button>
                      <button
                        type="submit"
                        disabled={isResetBusy}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isResetBusy ? 'Resetting...' : 'Verify & Reset Password'}</span>
                      </button>
                    </div>
                  </form>
                )
              ) : (
                <form onSubmit={handleRequestAdminReset} className="space-y-3">
                  <p className="text-slate-500">
                    Submit a reset request directly to School Administration. An administrator will review and assign you a temporary password.
                  </p>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Your Username, Email, or Admission No *</label>
                    <input
                      type="text"
                      required
                      value={resetIdentifier}
                      onChange={(e) => setResetIdentifier(e.target.value)}
                      placeholder="e.g. RYN-2026-0001 or chileshe"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Note for Admin (Optional)</label>
                    <input
                      type="text"
                      maxLength={250}
                      value={resetReason}
                      onChange={(e) => setResetReason(e.target.value)}
                      placeholder="e.g. Forgot password / Phone number changed"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] text-emerald-950">
                    <strong>Tip for Users:</strong> An authorized account administrator can also issue a temporary reset password from User Management.
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={isResetBusy}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#198A00] hover:bg-[#136800] disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isResetBusy ? 'Submitting...' : 'Send Request to Admin'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setIsHelpModalOpen(false)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
