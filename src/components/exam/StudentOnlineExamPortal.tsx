import React, { useState, useEffect, useRef } from 'react';
import {
  Laptop,
  Clock,
  Award,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Flag,
  RotateCcw,
  Sparkles,
  Eye,
  Check,
  X,
  Printer,
  BookOpen,
  ArrowLeft,
  Send,
  LayoutGrid,
  Save,
  Lock,
  CalendarClock,
  Shuffle,
  ShieldAlert,
  ShieldCheck,
  Maximize2,
  Camera,
  CameraOff,
  Mic,
  MicOff,
  RefreshCw,
} from 'lucide-react';
import { dbStore, formatObjectiveAnswerDisplay, resolveObjectiveOptionIndex } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import {
  CheatingViolationType,
  ExamCheatingIncident,
  OnlineExam,
  OnlineExamQuestion,
  OnlineExamSubmission,
  Student,
} from '../../types';
import { YearTermSelector } from '../common/YearTermSelector';

interface StudentOnlineExamPortalProps {
  student: Student;
  targetExamId?: string | null;
  onTargetExamConsumed?: () => void;
}

const parseScheduleBoundary = (raw: string | undefined, boundary: 'start' | 'end'): number | null => {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}${boundary === 'start' ? 'T00:00:00' : 'T23:59:59'}`
    : trimmed;
  const ms = new Date(normalized).getTime();
  return Number.isNaN(ms) ? null : ms;
};

const formatScheduleBadge = (raw?: string): string => {
  if (!raw) return '';
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) ? `${raw.trim()}T00:00` : raw.trim();
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getExamWindowState = (exam: OnlineExam): { state: 'open' | 'upcoming' | 'expired'; label: string } => {
  const now = Date.now();
  const startMs = parseScheduleBoundary(exam.start_date, 'start');
  const endMs = parseScheduleBoundary(exam.end_date, 'end');
  if (startMs && now < startMs) {
    return { state: 'upcoming', label: `Opens ${formatScheduleBadge(exam.start_date)}` };
  }
  if (endMs && now > endMs) {
    return { state: 'expired', label: `Closed ${formatScheduleBadge(exam.end_date)}` };
  }
  if (endMs) {
    return { state: 'open', label: `Closes ${formatScheduleBadge(exam.end_date)}` };
  }
  return { state: 'open', label: '' };
};

const hashSeed = (input: string): number => {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const seededShuffle = <T,>(items: T[], seedInput: string): T[] => {
  const copy = [...items];
  let seed = hashSeed(seedInput) || 1;
  const nextRand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const prepareCandidateExam = (exam: OnlineExam, studentId: number, attemptNumber: number): OnlineExam => {
  const baseSeed = `${exam.exam_id}:${studentId}:${attemptNumber}`;
  let preparedQuestions = (exam.questions || []).map((q) => {
    const clonedOpts = q.options ? [...q.options] : undefined;
    let resolvedCorrect = q.correct_answer;
    if (q.question_type === 'multiple_choice' && clonedOpts && clonedOpts.length > 0) {
      const idx = resolveObjectiveOptionIndex(clonedOpts, q.correct_answer);
      if (idx !== -1 && clonedOpts[idx]?.trim()) {
        resolvedCorrect = clonedOpts[idx].trim();
      }
      if (exam.shuffle_options) {
        return {
          ...q,
          options: seededShuffle(clonedOpts, `${baseSeed}:${q.question_id}`),
          correct_answer: resolvedCorrect,
        };
      }
    }
    return {
      ...q,
      options: clonedOpts,
      correct_answer: resolvedCorrect,
    };
  });

  if (exam.shuffle_questions) {
    preparedQuestions = seededShuffle(preparedQuestions, baseSeed);
  }

  return {
    ...exam,
    questions: preparedQuestions,
  };
};

const draftStorageKey = (examId: string, studentId: number) => `ryn_cbt_draft_${examId}_${studentId}`;
const activeTabLockKey = (examId: string, studentId: number) => `ryn_cbt_active_lock_${examId}_${studentId}`;

const VIRTUAL_CAMERA_PATTERNS = [
  'obs',
  'virtual',
  'snap camera',
  'manycam',
  'droidcam',
  'iriun',
  'epoccam',
  'xsplit',
  'chromacam',
  'camtwist',
  'vcam',
  'ndi',
  'youcam',
  'splitcam',
];

const isVirtualCameraLabel = (label?: string): boolean => {
  const norm = (label || '').trim().toLowerCase();
  if (!norm) return false;
  return VIRTUAL_CAMERA_PATTERNS.some((pat) => norm.includes(pat));
};

const sanitizeQuestionsForDraft = (questions: OnlineExamQuestion[]): OnlineExamQuestion[] =>
  questions.map((q) => ({
    question_id: q.question_id,
    question_text: q.question_text,
    question_type: q.question_type,
    points: q.points,
    options: q.options ? [...q.options] : undefined,
    correct_answer: '',
    auto_mark_short_answer: q.auto_mark_short_answer,
    syllabus_unit: q.syllabus_unit,
    learning_outcome: q.learning_outcome,
  }));

const rehydrateDraftQuestions = (
  draftQuestions: OnlineExamQuestion[],
  sourceExam: OnlineExam
): OnlineExamQuestion[] => {
  const allExams = dbStore.getOnlineExams();
  const lookupPool: OnlineExamQuestion[] = [
    ...(sourceExam.questions || []),
    ...(sourceExam.reserve_questions || []),
    ...allExams.flatMap((e) => [...(e.questions || []), ...(e.reserve_questions || [])]),
  ];
  const byId = new Map<string, OnlineExamQuestion>();
  const byText = new Map<string, OnlineExamQuestion>();
  lookupPool.forEach((q) => {
    if (q.question_id) byId.set(q.question_id, q);
    if (q.question_text) byText.set(q.question_text.trim().toLowerCase(), q);
  });

  return draftQuestions.map((dq) => {
    const baseId = dq.question_id.includes('_swap_')
      ? dq.question_id.split('_swap_')[0]
      : dq.question_id;
    const cleanText = dq.question_text.replace(/^\[Integrity Replacement Check\]\s*/i, '').trim().toLowerCase();
    const matched = byId.get(dq.question_id) || byId.get(baseId) || byText.get(cleanText);
    return {
      ...dq,
      correct_answer: matched?.correct_answer ?? dq.correct_answer ?? '',
      explanation: matched?.explanation ?? dq.explanation,
    };
  });
};

const computeDraftSignature = (
  examId: string,
  studentId: number,
  timeRemainingSeconds: number,
  incidentsCount: number,
  swapsCount: number,
  answersCount: number
): string => {
  const raw = `${examId}|${studentId}|${timeRemainingSeconds}|${incidentsCount}|${swapsCount}|${answersCount}|RYN_CBT_SIG_V2`;
  return hashSeed(raw).toString(36);
};

interface ExamDraftPayload {
  answers: Record<string, string>;
  flaggedQuestions: Record<string, boolean>;
  timeRemainingSeconds: number;
  cheatingIncidents?: ExamCheatingIncident[];
  presentedQuestions?: OnlineExamQuestion[];
  questionSwapsCount?: number;
  savedAt: string;
  integrity_sig?: string;
  tampered?: boolean;
}

const pickRedFlagReplacementQuestion = (
  currentExam: OnlineExam,
  compromisedQ: OnlineExamQuestion,
  usedIds: Set<string>,
  swapSequence: number
): OnlineExamQuestion => {
  const sameSubject = (subj?: string) =>
    (subj || '').trim().toUpperCase() === (currentExam.subject || '').trim().toUpperCase();
  const normalizedCurrentText = compromisedQ.question_text.trim().toLowerCase();

  const candidatePools: OnlineExamQuestion[] = [];

  // 1. Explicit reserve pool on this exam
  if (Array.isArray(currentExam.reserve_questions)) {
    candidatePools.push(...currentExam.reserve_questions);
  }

  // 2. Other exams in the same subject, then any other exams in dbStore
  const allExams = dbStore.getOnlineExams();
  const sameSubjectExamQs = allExams
    .filter((e) => e.exam_id !== currentExam.exam_id && sameSubject(e.subject))
    .flatMap((e) => e.questions || []);
  candidatePools.push(...sameSubjectExamQs);

  // 3. Fallback: any unused questions from other published/available exams across subjects
  const crossSubjectQs = allExams
    .filter((e) => e.exam_id !== currentExam.exam_id && !sameSubject(e.subject))
    .flatMap((e) => e.questions || []);
  candidatePools.push(...crossSubjectQs);

  const uniqueCandidate = candidatePools.find((cand) => {
    if (!cand || !cand.question_text) return false;
    const baseId = String(cand.question_id || '');
    const textNorm = cand.question_text.trim().toLowerCase();
    return (
      !usedIds.has(baseId) &&
      textNorm !== normalizedCurrentText &&
      !Array.from(usedIds).some((id) => id.startsWith(`${baseId}_swap_`))
    );
  });

  if (uniqueCandidate) {
    const newId = `${uniqueCandidate.question_id}_swap_${swapSequence}_${Date.now().toString(36)}`;
    const clonedOptions = uniqueCandidate.options ? [...uniqueCandidate.options] : undefined;
    return {
      ...uniqueCandidate,
      question_id: newId,
      points: compromisedQ.points,
      options:
        uniqueCandidate.question_type === 'multiple_choice' && clonedOptions && clonedOptions.length > 1
          ? seededShuffle(clonedOptions, `${currentExam.exam_id}:${newId}`)
          : clonedOptions,
    };
  }

  // Fallback variant when no external pool question exists: create a fresh alternate check/variant
  const variantId = `${compromisedQ.question_id}_swap_${swapSequence}_${Date.now().toString(36)}`;
  if (compromisedQ.question_type === 'multiple_choice' && compromisedQ.options && compromisedQ.options.length > 1) {
    return {
      ...compromisedQ,
      question_id: variantId,
      question_text: `[Integrity Replacement Check] ${compromisedQ.question_text}`,
      options: seededShuffle([...compromisedQ.options], `${variantId}:${swapSequence}`),
    };
  }
  return {
    ...compromisedQ,
    question_id: variantId,
    question_text: `[Integrity Replacement Check] ${compromisedQ.question_text}`,
  };
};

const readExamDraft = (examId: string, studentId: number): ExamDraftPayload | null => {
  try {
    const raw = localStorage.getItem(draftStorageKey(examId, studentId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.answers !== 'object') return null;
    const expectedSig = computeDraftSignature(
      examId,
      studentId,
      Number(parsed.timeRemainingSeconds) || 0,
      Array.isArray(parsed.cheatingIncidents) ? parsed.cheatingIncidents.length : 0,
      Number(parsed.questionSwapsCount || 0),
      Object.keys(parsed.answers || {}).length
    );
    const tampered = Boolean(parsed.integrity_sig && parsed.integrity_sig !== expectedSig);
    return { ...(parsed as ExamDraftPayload), tampered };
  } catch {
    return null;
  }
};

const writeExamDraft = (examId: string, studentId: number, payload: ExamDraftPayload) => {
  try {
    const sanitizedPresented = payload.presentedQuestions
      ? sanitizeQuestionsForDraft(payload.presentedQuestions)
      : undefined;
    const sig = computeDraftSignature(
      examId,
      studentId,
      Number(payload.timeRemainingSeconds) || 0,
      Array.isArray(payload.cheatingIncidents) ? payload.cheatingIncidents.length : 0,
      Number(payload.questionSwapsCount || 0),
      Object.keys(payload.answers || {}).length
    );
    localStorage.setItem(
      draftStorageKey(examId, studentId),
      JSON.stringify({
        ...payload,
        presentedQuestions: sanitizedPresented,
        integrity_sig: sig,
      })
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
};

const clearExamDraft = (examId: string, studentId: number) => {
  try {
    localStorage.removeItem(draftStorageKey(examId, studentId));
  } catch {
    // Ignore
  }
};

export const StudentOnlineExamPortal: React.FC<StudentOnlineExamPortalProps> = ({
  student,
  targetExamId = null,
  onTargetExamConsumed,
}) => {
  const [exams, setExams] = useState<OnlineExam[]>(() => dbStore.getOnlineExams());
  const [submissions, setSubmissions] = useState<OnlineExamSubmission[]>(() =>
    dbStore.getStudentExamSubmissions(student.student_id)
  );

  // CBT Active Exam Session State
  const [activeExam, setActiveExam] = useState<OnlineExam | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<string, boolean>>({});
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showSubmitConfirmModal, setShowSubmitConfirmModal] = useState<boolean>(false);
  const [showExitConfirmModal, setShowExitConfirmModal] = useState<boolean>(false);
  const [showMobileNavigator, setShowMobileNavigator] = useState<boolean>(false);
  const [draftSavedLabel, setDraftSavedLabel] = useState<string | null>(null);
  const [reviewSubmission, setReviewSubmission] = useState<OnlineExamSubmission | null>(null);
  const [redoRequestExam, setRedoRequestExam] = useState<OnlineExam | null>(null);
  const [redoRequestReason, setRedoRequestReason] = useState<string>('');
  const [portalNotice, setPortalNotice] = useState<string | null>(null);
  const [cheatingIncidents, setCheatingIncidents] = useState<ExamCheatingIncident[]>([]);
  const [cheatingAlert, setCheatingAlert] = useState<{
    title: string;
    message: string;
    violationCount: number;
    maxWarnings: number;
    questionReplaced?: boolean;
  } | null>(null);
  const [isFullscreenActive, setIsFullscreenActive] = useState<boolean>(false);
  const [fullscreenLockRequired, setFullscreenLockRequired] = useState<boolean>(false);
  const [questionSwapNotice, setQuestionSwapNotice] = useState<string | null>(null);

  // Pre-exam Camera & Microphone Verification Gate
  const [pendingProctorGate, setPendingProctorGate] = useState<{
    exam: OnlineExam;
    preparedExam: OnlineExam;
    savedDraft: ExamDraftPayload | null;
  } | null>(null);
  const [proctorMediaStatus, setProctorMediaStatus] = useState<{
    checking: boolean;
    cameraActive: boolean;
    microphoneActive: boolean;
    errorMessage: string | null;
  }>({
    checking: false,
    cameraActive: false,
    microphoneActive: false,
    errorMessage: null,
  });
  const [micLevel, setMicLevel] = useState<number>(0);
  const [cameraVerifiedDuringExam, setCameraVerifiedDuringExam] = useState<boolean>(false);
  const [micVerifiedDuringExam, setMicVerifiedDuringExam] = useState<boolean>(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const activeExamRef = useRef<OnlineExam | null>(activeExam);
  const answersRef = useRef<Record<string, string>>(answers);
  const flaggedRef = useRef<Record<string, boolean>>(flaggedQuestions);
  const timeRemainingRef = useRef<number>(timeRemainingSeconds);
  const isSubmittingRef = useRef<boolean>(isSubmitting);
  const cheatingIncidentsRef = useRef<ExamCheatingIncident[]>(cheatingIncidents);
  const currentQuestionIndexRef = useRef<number>(currentQuestionIndex);
  const lastFocusViolationAtRef = useRef<number>(0);
  const lastKeyViolationAtRef = useRef<number>(0);
  const lastMediaViolationAtRef = useRef<number>(0);
  const lastAudioViolationAtRef = useRef<number>(0);
  const lastResizeViolationAtRef = useRef<number>(0);
  const lastEnvViolationAtRef = useRef<number>(0);
  const enteredFullscreenRef = useRef<boolean>(false);
  const examGraceUntilRef = useRef<number>(0);
  const sessionTabIdRef = useRef<string>(`tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const usedQuestionIdsRef = useRef<Set<string>>(new Set());
  const questionSwapsCountRef = useRef<number>(0);

  // Live Camera & Microphone Refs
  const proctorStreamRef = useRef<MediaStream | null>(null);
  const gateVideoRef = useRef<HTMLVideoElement | null>(null);
  const examVideoRef = useRef<HTMLVideoElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const brightnessCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevFrameSampleRef = useRef<Uint8ClampedArray | null>(null);
  const darkFrameStreakRef = useRef<number>(0);
  const staticFrameStreakRef = useRef<number>(0);
  const noFaceStreakRef = useRef<number>(0);
  const loudFrameStreakRef = useRef<number>(0);
  const baselineWallStartRef = useRef<number>(0);
  const baselinePerfStartRef = useRef<number>(0);
  const cameraVerifiedRef = useRef<boolean>(false);
  const micVerifiedRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  activeExamRef.current = activeExam;
  answersRef.current = answers;
  flaggedRef.current = flaggedQuestions;
  timeRemainingRef.current = timeRemainingSeconds;
  isSubmittingRef.current = isSubmitting;
  cheatingIncidentsRef.current = cheatingIncidents;
  currentQuestionIndexRef.current = currentQuestionIndex;
  cameraVerifiedRef.current = cameraVerifiedDuringExam;
  micVerifiedRef.current = micVerifiedDuringExam;

  const lastActiveTermRef = useRef<string>(dbStore.getCurrentTerm());
  const [selectedTermFilter, setSelectedTermFilter] = useState<string>(() => dbStore.getCurrentTerm());

  useEffect(() => {
    const unsub = dbStore.subscribe(() => {
      const nextActive = dbStore.getCurrentTerm();
      if (nextActive !== lastActiveTermRef.current) {
        setSelectedTermFilter((prev) =>
          prev !== 'all' && dbStore.normalizeTermKey(prev) === dbStore.normalizeTermKey(lastActiveTermRef.current)
            ? nextActive
            : prev
        );
        lastActiveTermRef.current = nextActive;
      }
      setExams(dbStore.getOnlineExams());
      setSubmissions(dbStore.getStudentExamSubmissions(student.student_id));
    });
    return () => unsub();
  }, [student.student_id]);

  const stopProctorMedia = () => {
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
      analyserRef.current = null;
    }
    if (proctorStreamRef.current) {
      proctorStreamRef.current.getTracks().forEach((t) => {
        t.onended = null;
        t.onmute = null;
        t.stop();
      });
      proctorStreamRef.current = null;
    }
    if (gateVideoRef.current) gateVideoRef.current.srcObject = null;
    if (examVideoRef.current) examVideoRef.current.srcObject = null;
    setMicLevel(0);
    setCameraVerifiedDuringExam(false);
    setMicVerifiedDuringExam(false);
    darkFrameStreakRef.current = 0;
    loudFrameStreakRef.current = 0;
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopProctorMedia();
    };
  }, []);

  const initializeAudioAnalyser = (stream: MediaStream) => {
    try {
      if (audioContextRef.current) {
        void audioContextRef.current.close().catch(() => {});
      }
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);
      audioContextRef.current = ctx;
      analyserRef.current = analyser;
    } catch {
      // AudioContext creation may fail silently on restricted audio hardware
    }
  };

  const requestProctoringDevices = async (exam: OnlineExam): Promise<boolean> => {
    const needCamera = exam.proctoring_enabled !== false && exam.require_camera_proctoring !== false;
    const needMic = exam.proctoring_enabled !== false && exam.require_microphone_proctoring !== false;
    if (!needCamera && !needMic) return true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setProctorMediaStatus({
        checking: false,
        cameraActive: false,
        microphoneActive: false,
        errorMessage: 'Browser media access (camera & microphone) is unavailable in this context. Please use a modern browser over HTTPS.',
      });
      return false;
    }

    setProctorMediaStatus({
      checking: true,
      cameraActive: false,
      microphoneActive: false,
      errorMessage: null,
    });

    try {
      stopProctorMedia();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: needCamera ? { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } } : false,
        audio: needMic
          ? { echoCancellation: true, noiseSuppression: false, autoGainControl: true }
          : false,
      });

      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      proctorStreamRef.current = stream;
      const vTracks = stream.getVideoTracks();
      const aTracks = stream.getAudioTracks();
      const virtualCamDetected = needCamera && vTracks.some((vt) => isVirtualCameraLabel(vt.label));
      const camOk = !needCamera || (vTracks.length > 0 && vTracks[0].readyState === 'live' && !virtualCamDetected);
      const micOk = !needMic || (aTracks.length > 0 && aTracks[0].readyState === 'live');
      const extendedDisplayDetected =
        Boolean((window.screen as unknown as { isExtended?: boolean })?.isExtended);

      if (needMic && aTracks.length > 0) {
        initializeAudioAnalyser(stream);
      }

      if (gateVideoRef.current && vTracks.length > 0 && !virtualCamDetected) {
        gateVideoRef.current.srcObject = stream;
        void gateVideoRef.current.play().catch(() => {});
      }
      if (examVideoRef.current && vTracks.length > 0 && !virtualCamDetected) {
        examVideoRef.current.srcObject = stream;
        void examVideoRef.current.play().catch(() => {});
      }

      if (virtualCamDetected) {
        stream.getTracks().forEach((t) => t.stop());
        proctorStreamRef.current = null;
      }

      setCameraVerifiedDuringExam(camOk);
      setMicVerifiedDuringExam(micOk);
      setProctorMediaStatus({
        checking: false,
        cameraActive: camOk,
        microphoneActive: micOk,
        errorMessage: virtualCamDetected
          ? `Virtual camera software detected ("${vTracks[0]?.label || 'Virtual Cam'}"). Disable OBS/virtual cameras and select a real physical webcam.`
          : extendedDisplayDetected
          ? 'Secondary / extended monitor detected. Please disconnect external displays before starting this proctored exam.'
          : !camOk || !micOk
          ? 'Both camera and open microphone are required to monitor this exam.'
          : null,
      });
      return camOk && micOk && !virtualCamDetected;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Permission denied';
      setProctorMediaStatus({
        checking: false,
        cameraActive: false,
        microphoneActive: false,
        errorMessage:
          msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('notallowed')
            ? 'Camera or Microphone permission was blocked. Please allow both Camera and Microphone access in your browser bar and click Retry.'
            : `Unable to access camera/microphone (${msg}). Ensure a working camera and microphone are connected and unlocked.`,
      });
      return false;
    }
  };

  // Attach live stream whenever gate or exam video element mounts
  useEffect(() => {
    const stream = proctorStreamRef.current;
    if (!stream) return;
    if (gateVideoRef.current && gateVideoRef.current.srcObject !== stream) {
      gateVideoRef.current.srcObject = stream;
      void gateVideoRef.current.play().catch(() => {});
    }
    if (examVideoRef.current && examVideoRef.current.srcObject !== stream) {
      examVideoRef.current.srcObject = stream;
      void examVideoRef.current.play().catch(() => {});
    }
  }, [pendingProctorGate, activeExam]);

  // Live microphone audio meter polling while in gate or active exam
  useEffect(() => {
    if (!pendingProctorGate && !activeExam) return;
    const interval = setInterval(() => {
      const analyser = analyserRef.current;
      if (!analyser) return;
      const data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteTimeDomainData(data);
      let sumSq = 0;
      for (let i = 0; i < data.length; i++) {
        const norm = (data[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / data.length);
      const scaled = Math.min(100, Math.round(rms * 320));
      setMicLevel(scaled);
    }, 150);
    return () => clearInterval(interval);
  }, [pendingProctorGate, activeExam]);

  // Handle live countdown timer + periodic localStorage autosave
  useEffect(() => {
    if (!activeExam) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setTimeRemainingSeconds((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          timeRemainingRef.current = 0;
          if (!isSubmittingRef.current && activeExamRef.current) {
            performSubmission();
          }
          return 0;
        }
        const next = prev - 1;
        timeRemainingRef.current = next;
        if (next % 10 === 0 && activeExamRef.current) {
          const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          writeExamDraft(activeExamRef.current.exam_id, student.student_id, {
            answers: answersRef.current,
            flaggedQuestions: flaggedRef.current,
            timeRemainingSeconds: next,
            cheatingIncidents: cheatingIncidentsRef.current,
            presentedQuestions: activeExamRef.current.questions,
            questionSwapsCount: questionSwapsCountRef.current,
            savedAt: nowLabel,
          });
          setDraftSavedLabel(`Saved ${nowLabel}`);
        }
        return next;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activeExam, student.student_id]);

  // Immediate draft persistence whenever candidate answers, flags, or triggers integrity state
  useEffect(() => {
    if (!activeExam) return;
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    writeExamDraft(activeExam.exam_id, student.student_id, {
      answers,
      flaggedQuestions,
      timeRemainingSeconds: timeRemainingRef.current,
      cheatingIncidents,
      presentedQuestions: activeExam.questions,
      questionSwapsCount: questionSwapsCountRef.current,
      savedAt: nowLabel,
    });
    setDraftSavedLabel(`Saved ${nowLabel}`);
  }, [activeExam, answers, flaggedQuestions, cheatingIncidents, student.student_id]);

  const recordViolationRef = useRef<((type: CheatingViolationType, details: string) => void) | null>(null);

  // Anti-Cheating CBT Proctoring Listeners (Window, Multi-Tab, DevTools, Camera AI, Open Microphone, & Red-Flag Question Replacement)
  useEffect(() => {
    if (!activeExam || activeExam.proctoring_enabled === false) {
      recordViolationRef.current = null;
      return;
    }

    const captureSnapshot = (): string | undefined => {
      try {
        const video = examVideoRef.current;
        if (!video || video.readyState < 2 || video.videoWidth === 0) return undefined;
        const canvas = document.createElement('canvas');
        canvas.width = 120;
        canvas.height = 90;
        const ctx = canvas.getContext('2d');
        if (!ctx) return undefined;
        ctx.drawImage(video, 0, 0, 120, 90);
        return canvas.toDataURL('image/jpeg', 0.4);
      } catch {
        return undefined;
      }
    };

    const getSeverity = (type: CheatingViolationType): 'critical' | 'high' | 'medium' => {
      switch (type) {
        case 'devtools_open':
        case 'multi_tab_session':
        case 'multiple_faces_detected':
        case 'virtual_camera':
        case 'static_camera_feed':
        case 'tampering_detected':
        case 'ai_paste_injection':
          return 'critical';
        case 'tab_switch':
        case 'window_blur':
        case 'window_minimized':
        case 'fullscreen_exit':
        case 'camera_off':
        case 'camera_blocked':
        case 'no_face_detected':
        case 'microphone_off':
        case 'multiple_monitors':
        case 'print_or_capture_attempt':
          return 'high';
        default:
          return 'medium';
      }
    };

    const recordViolation = (type: CheatingViolationType, details: string) => {
      const current = activeExamRef.current;
      if (!current || current.proctoring_enabled === false || isSubmittingRef.current) return;

      const now = Date.now();
      if (type === 'tab_switch' || type === 'window_blur') {
        if (now - lastFocusViolationAtRef.current < 1800) return;
        lastFocusViolationAtRef.current = now;
      } else if (
        type === 'copy_paste_attempt' ||
        type === 'ai_paste_injection' ||
        type === 'devtools_shortcut' ||
        type === 'print_or_capture_attempt' ||
        type === 'context_menu'
      ) {
        if (now - lastKeyViolationAtRef.current < 1200) return;
        lastKeyViolationAtRef.current = now;
      } else if (
        type === 'camera_off' ||
        type === 'camera_blocked' ||
        type === 'virtual_camera' ||
        type === 'no_face_detected' ||
        type === 'multiple_faces_detected' ||
        type === 'static_camera_feed' ||
        type === 'microphone_off'
      ) {
        if (now - lastMediaViolationAtRef.current < 7000) return;
        lastMediaViolationAtRef.current = now;
      } else if (type === 'microphone_noise') {
        if (now - lastAudioViolationAtRef.current < 8000) return;
        lastAudioViolationAtRef.current = now;
      } else if (type === 'window_minimized') {
        if (now - lastResizeViolationAtRef.current < 2500) return;
        lastResizeViolationAtRef.current = now;
      } else if (
        type === 'devtools_open' ||
        type === 'multi_tab_session' ||
        type === 'multiple_monitors' ||
        type === 'tampering_detected'
      ) {
        if (now - lastEnvViolationAtRef.current < 6000) return;
        lastEnvViolationAtRef.current = now;
      }

      const activeIdx = Math.max(0, Math.min(current.questions.length - 1, currentQuestionIndexRef.current ?? 0));
      const compromisedQ = current.questions[activeIdx];
      let replacedQuestionText: string | undefined;
      let nextExamState = current;
      let nextAnswers = answersRef.current;

      // On ANY red flag: replace the active question so compromised question cannot be exploited
      if (current.change_question_on_red_flag !== false && compromisedQ) {
        questionSwapsCountRef.current += 1;
        const replacement = pickRedFlagReplacementQuestion(
          current,
          compromisedQ,
          usedQuestionIdsRef.current,
          questionSwapsCountRef.current
        );
        usedQuestionIdsRef.current.add(replacement.question_id);
        const updatedQuestions = [...current.questions];
        updatedQuestions[activeIdx] = replacement;
        nextExamState = { ...current, questions: updatedQuestions };
        activeExamRef.current = nextExamState;
        setActiveExam(nextExamState);

        // Clear any unsubmitted draft answer tied to the old compromised question ID
        if (nextAnswers[compromisedQ.question_id] !== undefined) {
          const copyAns = { ...nextAnswers };
          delete copyAns[compromisedQ.question_id];
          nextAnswers = copyAns;
          answersRef.current = copyAns;
          setAnswers(copyAns);
        }

        replacedQuestionText = replacement.question_text;
        setQuestionSwapNotice(
          `Red Flag detected: Question ${activeIdx + 1} was automatically changed to a new question.`
        );
      }

      const snapshotDataUrl =
        cheatingIncidentsRef.current.length < 8 ? captureSnapshot() : undefined;

      const incident: ExamCheatingIncident = {
        incident_id: `inc_${now}_${Math.random().toString(36).slice(2, 6)}`,
        type,
        severity: getSeverity(type),
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        question_index: activeIdx,
        question_number: activeIdx + 1,
        question_id: compromisedQ?.question_id,
        question_changed_to: replacedQuestionText ? replacedQuestionText.slice(0, 120) : undefined,
        snapshot_data_url: snapshotDataUrl,
        details: replacedQuestionText
          ? `${details} (Question ${activeIdx + 1} automatically replaced.)`
          : details,
      };

      const nextIncidents = [...cheatingIncidentsRef.current, incident];
      cheatingIncidentsRef.current = nextIncidents;
      setCheatingIncidents(nextIncidents);

      const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      writeExamDraft(nextExamState.exam_id, student.student_id, {
        answers: nextAnswers,
        flaggedQuestions: flaggedRef.current,
        timeRemainingSeconds: timeRemainingRef.current,
        cheatingIncidents: nextIncidents,
        presentedQuestions: nextExamState.questions,
        questionSwapsCount: questionSwapsCountRef.current,
        savedAt: nowLabel,
      });

      const maxWarnings = Math.max(1, Number(nextExamState.max_cheating_warnings) || 3);
      if (nextExamState.auto_submit_on_cheating !== false && nextIncidents.length > maxWarnings) {
        setCheatingAlert(null);
        setFullscreenLockRequired(false);
        setPortalNotice(
          `"${nextExamState.title}" was automatically submitted after ${nextIncidents.length} exam integrity violations exceeded the allowed ${maxWarnings} warning(s).`
        );
        performSubmission({ autoSubmittedForCheating: true });
        return;
      }

      setCheatingAlert({
        title: `Red Flag Alert (${nextIncidents.length} of ${maxWarnings})`,
        message: details,
        violationCount: nextIncidents.length,
        maxWarnings,
        questionReplaced: Boolean(replacedQuestionText),
      });
    };

    recordViolationRef.current = recordViolation;

    // 1. Single-Tab / Concurrent Session Lock (BroadcastChannel + localStorage heartbeat)
    const lockKey = activeTabLockKey(activeExam.exam_id, student.student_id);
    const myTabId = sessionTabIdRef.current;
    let bc: BroadcastChannel | null = null;
    try {
      localStorage.setItem(lockKey, JSON.stringify({ tabId: myTabId, ts: Date.now() }));
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(`ryn_cbt_lock_${activeExam.exam_id}_${student.student_id}`);
        bc.postMessage({ type: 'CLAIM_EXAM_TAB', tabId: myTabId });
        bc.onmessage = (ev) => {
          if (ev?.data?.tabId && ev.data.tabId !== myTabId) {
            recordViolation(
              'multi_tab_session',
              'Another browser tab or window opened this exam simultaneously. Only one active exam session is allowed.'
            );
          }
        };
      }
    } catch {
      // Ignore BroadcastChannel/storage unavailability
    }

    const handleStorageLock = (e: StorageEvent) => {
      if (e.key === lockKey && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed?.tabId && parsed.tabId !== myTabId) {
            recordViolation(
              'multi_tab_session',
              'Duplicate exam session detected in another tab or window.'
            );
          }
        } catch {
          // Ignore malformed lock payload
        }
      }
    };

    // 2. Focus, Tab Switch, Resize, Fullscreen & Print Guards
    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordViolation(
          'tab_switch',
          'You minimized the browser window or switched tabs during an active proctored exam.'
        );
      }
    };

    const handleWindowBlur = () => {
      if (Date.now() < examGraceUntilRef.current) return;
      recordViolation(
        'window_blur',
        'Exam focus was lost (clicked outside the test screen or switched applications).'
      );
    };

    const handleWindowResize = () => {
      const current = activeExamRef.current;
      if (!current || isSubmittingRef.current) return;
      // Check docked DevTools even while in fullscreen
      if (
        window.outerWidth >= 640 &&
        (window.outerWidth - window.innerWidth > 220 || window.outerHeight - window.innerHeight > 240)
      ) {
        recordViolation(
          'devtools_open',
          'Browser Developer Tools / Inspector pane detected open during the examination.'
        );
      }
      if (current.enforce_fullscreen === false || document.fullscreenElement) return;
      const availW = window.screen?.availWidth || window.innerWidth;
      const availH = window.screen?.availHeight || window.innerHeight;
      if (window.outerWidth < availW * 0.78 || window.outerHeight < availH * 0.72) {
        recordViolation(
          'window_minimized',
          'Exam window was resized or minimized below locked fullscreen proportions.'
        );
        setFullscreenLockRequired(true);
      }
    };

    const handleFullscreenChange = () => {
      const fsActive = Boolean(document.fullscreenElement);
      setIsFullscreenActive(fsActive);
      if (fsActive) {
        enteredFullscreenRef.current = true;
        setFullscreenLockRequired(false);
      } else if (
        enteredFullscreenRef.current &&
        activeExamRef.current &&
        activeExamRef.current.enforce_fullscreen !== false &&
        !isSubmittingRef.current
      ) {
        setFullscreenLockRequired(true);
        recordViolation(
          'fullscreen_exit',
          'Fullscreen mode was exited — minimizing or leaving fullscreen is prohibited during this exam.'
        );
      }
    };

    // 3. Clipboard, Drag/Drop, Text Selection, Context Menu, Print & Keystroke Guards
    const handleClipboard = (e: ClipboardEvent) => {
      e.preventDefault();
      recordViolation(
        e.type === 'paste' ? 'ai_paste_injection' : 'copy_paste_attempt',
        `Blocked ${e.type} attempt inside the proctored CBT examination window.`
      );
    };

    const handleDragOrDrop = (e: DragEvent) => {
      e.preventDefault();
      recordViolation(
        e.type === 'drop' ? 'ai_paste_injection' : 'copy_paste_attempt',
        `Blocked ${e.type} content transfer inside the proctored exam.`
      );
    };

    const handleSelectStart = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toUpperCase();
      if (tag !== 'TEXTAREA' && tag !== 'INPUT') {
        e.preventDefault();
      }
    };

    const handleBeforePrint = () => {
      recordViolation(
        'print_or_capture_attempt',
        'Attempted to print or export the exam page during an active sitting.'
      );
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      recordViolation(
        'context_menu',
        'Right-click / context menu is disabled during proctored CBT exams.'
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = (e.key || '').toUpperCase();
      const hasModifier = e.ctrlKey || e.metaKey;

      if (
        e.key === 'F12' ||
        e.key === 'F11' ||
        e.key === 'F5' ||
        (hasModifier && e.shiftKey && ['I', 'J', 'C', 'K'].includes(key)) ||
        (hasModifier && ['U', 'M', 'H', 'N', 'T', 'W', 'R', 'F', 'G'].includes(key))
      ) {
        e.preventDefault();
        recordViolation(
          'devtools_shortcut',
          `Blocked restricted browser/window shortcut (${e.key.startsWith('F') ? e.key : `${e.ctrlKey ? 'Ctrl' : 'Cmd'}+${e.shiftKey ? 'Shift+' : ''}${key}`}).`
        );
        return;
      }

      if (
        e.key === 'PrintScreen' ||
        (hasModifier && ['P', 'S'].includes(key)) ||
        (e.metaKey && e.shiftKey && ['S', '3', '4', '5'].includes(key))
      ) {
        e.preventDefault();
        recordViolation(
          'print_or_capture_attempt',
          'Screen capture, print, or save-page shortcut blocked during proctored CBT sitting.'
        );
        return;
      }

      if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        recordViolation('tab_switch', 'Blocked application-switching shortcut (Alt+Tab) during exam.');
        return;
      }

      if (e.key === 'Escape' && document.fullscreenElement) {
        e.preventDefault();
      }

      if (hasModifier && ['C', 'V', 'X'].includes(key)) {
        e.preventDefault();
        recordViolation(
          key === 'V' ? 'ai_paste_injection' : 'copy_paste_attempt',
          `Blocked clipboard keyboard shortcut (${e.ctrlKey ? 'Ctrl' : 'Cmd'}+${key}) during exam.`
        );
        return;
      }

      const targetTag = (e.target as HTMLElement | null)?.tagName?.toUpperCase();
      if (hasModifier && key === 'A' && targetTag !== 'TEXTAREA' && targetTag !== 'INPUT') {
        e.preventDefault();
        recordViolation('copy_paste_attempt', 'Blocked Select-All on exam question paper.');
      }
    };

    // 4. Camera & Microphone Track Listeners
    const stream = proctorStreamRef.current;
    const needCam = activeExam.require_camera_proctoring !== false;
    const needMic = activeExam.require_microphone_proctoring !== false;

    if (stream) {
      stream.getVideoTracks().forEach((vt) => {
        if (needCam && isVirtualCameraLabel(vt.label)) {
          recordViolation(
            'virtual_camera',
            `Virtual camera device detected ("${vt.label}"). Switch to a physical webcam.`
          );
        }
        vt.onended = () => {
          setCameraVerifiedDuringExam(false);
          if (needCam) {
            recordViolation('camera_off', 'Webcam feed was stopped or disconnected during the exam.');
          }
        };
        vt.onmute = () => {
          setCameraVerifiedDuringExam(false);
          if (needCam) {
            recordViolation('camera_off', 'Webcam feed was muted or blocked during the exam.');
          }
        };
      });
      stream.getAudioTracks().forEach((at) => {
        at.onended = () => {
          setMicVerifiedDuringExam(false);
          if (needMic) {
            recordViolation('microphone_off', 'Microphone was disconnected or turned off during the exam.');
          }
        };
        at.onmute = () => {
          setMicVerifiedDuringExam(false);
          if (needMic) {
            recordViolation('microphone_off', 'Microphone was muted during the exam.');
          }
        };
      });
    }

    // 5. Environment & Focus Integrity Polling (Focus, DevTools, Multi-Monitor, Clock Tamper, Single-Tab Heartbeat)
    const environmentMonitorTimer = setInterval(() => {
      const current = activeExamRef.current;
      if (!current || current.proctoring_enabled === false || isSubmittingRef.current) return;

      // Heartbeat single-tab lock
      try {
        localStorage.setItem(lockKey, JSON.stringify({ tabId: myTabId, ts: Date.now() }));
      } catch {
        // Ignore
      }

      // Focus check (catches overlay apps / spotlights that bypass blur events)
      if (Date.now() > examGraceUntilRef.current && !document.hasFocus() && !document.hidden) {
        recordViolation(
          'window_blur',
          'Browser window lost active input focus (external app or floating overlay detected).'
        );
      }

      // Docked DevTools heuristic
      if (
        window.outerWidth >= 640 &&
        (window.outerWidth - window.innerWidth > 220 || window.outerHeight - window.innerHeight > 240)
      ) {
        recordViolation(
          'devtools_open',
          'Browser Developer Tools / Inspector detected open during active exam.'
        );
      }

      // Extended / multiple displays check
      if (Boolean((window.screen as unknown as { isExtended?: boolean })?.isExtended)) {
        recordViolation(
          'multiple_monitors',
          'Extended / secondary monitor detected — disconnect external displays immediately.'
        );
      }

      // Picture-in-Picture guard
      if (document.pictureInPictureElement) {
        void document.exitPictureInPicture().catch(() => {});
        recordViolation(
          'print_or_capture_attempt',
          'Picture-in-Picture overlay detected and closed during exam.'
        );
      }

      // System clock manipulation check (monotonic vs wall clock)
      if (baselineWallStartRef.current > 0 && baselinePerfStartRef.current > 0) {
        const wallDelta = Date.now() - baselineWallStartRef.current;
        const perfDelta = performance.now() - baselinePerfStartRef.current;
        if (Math.abs(wallDelta - perfDelta) > 15000) {
          baselineWallStartRef.current = Date.now();
          baselinePerfStartRef.current = performance.now();
          recordViolation(
            'tampering_detected',
            'System clock jump / timer manipulation detected during examination.'
          );
        }
      }
    }, 1500);

    // 6. Periodic Camera AI Check (Obstruction, Static Spoof, Face Absence, Multiple Faces) & Mic Presence
    const FaceDetectorCtor = (
      window as unknown as {
        FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => {
          detect: (img: HTMLVideoElement) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
        };
      }
    ).FaceDetector;
    const faceDetector = FaceDetectorCtor
      ? new FaceDetectorCtor({ fastMode: true, maxDetectedFaces: 4 })
      : null;

    const mediaMonitorTimer = setInterval(() => {
      const current = activeExamRef.current;
      if (!current || current.proctoring_enabled === false || isSubmittingRef.current) return;
      const activeStream = proctorStreamRef.current;

      if (needCam) {
        const vt = activeStream?.getVideoTracks()[0];
        if (!vt || vt.readyState !== 'live' || !vt.enabled || vt.muted) {
          setCameraVerifiedDuringExam(false);
          recordViolation('camera_off', 'Camera is turned off or unavailable while writing the test.');
        } else if (isVirtualCameraLabel(vt.label)) {
          setCameraVerifiedDuringExam(false);
          recordViolation(
            'virtual_camera',
            `Virtual camera software detected ("${vt.label}"). Only a real physical webcam is allowed.`
          );
        } else {
          setCameraVerifiedDuringExam(true);
          const video = examVideoRef.current;
          if (video && video.readyState >= 2 && video.videoWidth > 0) {
            if (!brightnessCanvasRef.current) {
              brightnessCanvasRef.current = document.createElement('canvas');
              brightnessCanvasRef.current.width = 64;
              brightnessCanvasRef.current.height = 48;
            }
            const ctx = brightnessCanvasRef.current.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, 64, 48);
              const pixels = ctx.getImageData(0, 0, 64, 48).data;
              const pixelCount = 64 * 48;
              let lumaSum = 0;
              let lumaSqSum = 0;
              let frameDiffSum = 0;
              const prevPixels = prevFrameSampleRef.current;

              for (let i = 0; i < pixels.length; i += 4) {
                const luma = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
                lumaSum += luma;
                lumaSqSum += luma * luma;
                if (prevPixels && prevPixels.length === pixels.length) {
                  frameDiffSum +=
                    (Math.abs(pixels[i] - prevPixels[i]) +
                      Math.abs(pixels[i + 1] - prevPixels[i + 1]) +
                      Math.abs(pixels[i + 2] - prevPixels[i + 2])) /
                    3;
                }
              }

              const avgLuma = lumaSum / pixelCount;
              const lumaVariance = lumaSqSum / pixelCount - avgLuma * avgLuma;
              const meanFrameDiff = prevPixels ? frameDiffSum / pixelCount : 10;
              prevFrameSampleRef.current = new Uint8ClampedArray(pixels);

              // Covered lens or pointed at blank wall/uniform surface
              if (avgLuma < 10 || lumaVariance < 10) {
                darkFrameStreakRef.current += 1;
                if (darkFrameStreakRef.current >= 2) {
                  darkFrameStreakRef.current = 0;
                  recordViolation(
                    'camera_blocked',
                    'Webcam lens appears covered, blocked, or pointed at a blank surface — keep your face visible.'
                  );
                }
              } else {
                darkFrameStreakRef.current = 0;
              }

              // Frozen / static photo spoof check
              if (prevPixels && meanFrameDiff < 0.45 && avgLuma >= 10) {
                staticFrameStreakRef.current += 1;
                if (staticFrameStreakRef.current >= 4) {
                  staticFrameStreakRef.current = 0;
                  recordViolation(
                    'static_camera_feed',
                    'Static or frozen camera feed detected (possible photo or looped video spoof).'
                  );
                }
              } else {
                staticFrameStreakRef.current = 0;
              }
            }

            // Native FaceDetector API check (when browser supports it)
            if (faceDetector) {
              void faceDetector
                .detect(video)
                .then((faces) => {
                  if (!activeExamRef.current || isSubmittingRef.current) return;
                  if (faces.length === 0) {
                    noFaceStreakRef.current += 1;
                    if (noFaceStreakRef.current >= 2) {
                      noFaceStreakRef.current = 0;
                      recordViolation(
                        'no_face_detected',
                        'Candidate face not visible in webcam frame — stay seated and face the screen.'
                      );
                    }
                  } else {
                    noFaceStreakRef.current = 0;
                    if (faces.length > 1) {
                      recordViolation(
                        'multiple_faces_detected',
                        `Detected ${faces.length} faces in the webcam frame — examinations must be written alone.`
                      );
                    }
                  }
                })
                .catch(() => {});
            }
          }
        }
      }

      if (needMic) {
        const at = activeStream?.getAudioTracks()[0];
        if (!at || at.readyState !== 'live' || !at.enabled || at.muted) {
          setMicVerifiedDuringExam(false);
          recordViolation('microphone_off', 'Microphone was muted or disabled — microphone must stay open during the test.');
        } else {
          setMicVerifiedDuringExam(true);
        }
      }
    }, 2500);

    // 7. High-Frequency Speech & Voice-Band Analysis on Open Microphone
    const audioMonitorTimer = setInterval(() => {
      if (!needMic || isSubmittingRef.current) return;
      const analyser = analyserRef.current;
      if (!analyser) return;
      const data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteTimeDomainData(data);
      let sumSq = 0;
      for (let i = 0; i < data.length; i++) {
        const norm = (data[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / data.length);
      const scaled = Math.min(100, Math.round(rms * 320));

      const freqData = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(freqData);
      // Human speech energy concentrated across mid-low bins (roughly bins 2..28 for 256 FFT)
      let speechEnergy = 0;
      const endBin = Math.min(freqData.length, 28);
      for (let b = 2; b < endBin; b++) {
        speechEnergy += freqData[b];
      }
      const avgSpeechEnergy = speechEnergy / Math.max(1, endBin - 2);

      if (scaled >= 24 || (scaled >= 15 && avgSpeechEnergy >= 48)) {
        loudFrameStreakRef.current += 1;
        if (loudFrameStreakRef.current >= 6) {
          loudFrameStreakRef.current = 0;
          recordViolation(
            'microphone_noise',
            'Voice, whispering, or external coaching audio detected on the open microphone during the exam.'
          );
        }
      } else {
        loudFrameStreakRef.current = Math.max(0, loudFrameStreakRef.current - 1);
      }
    }, 250);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('resize', handleWindowResize);
    window.addEventListener('storage', handleStorageLock);
    window.addEventListener('beforeprint', handleBeforePrint);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('copy', handleClipboard);
    document.addEventListener('cut', handleClipboard);
    document.addEventListener('paste', handleClipboard);
    document.addEventListener('dragstart', handleDragOrDrop);
    document.addEventListener('drop', handleDragOrDrop);
    document.addEventListener('selectstart', handleSelectStart);
    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      recordViolationRef.current = null;
      if (bc) {
        try {
          bc.close();
        } catch {
          // Ignore
        }
      }
      clearInterval(environmentMonitorTimer);
      clearInterval(mediaMonitorTimer);
      clearInterval(audioMonitorTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('storage', handleStorageLock);
      window.removeEventListener('beforeprint', handleBeforePrint);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('copy', handleClipboard);
      document.removeEventListener('cut', handleClipboard);
      document.removeEventListener('paste', handleClipboard);
      document.removeEventListener('dragstart', handleDragOrDrop);
      document.removeEventListener('drop', handleDragOrDrop);
      document.removeEventListener('selectstart', handleSelectStart);
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [activeExam, student.student_id]);

  // Filter exams applicable to student's class & selected term
  const classExams = exams.filter((e) => {
    if (e.status === 'draft') return false; // Students cannot see draft exams
    if (student.class_id && e.class_id !== student.class_id) return false;
    if (selectedTermFilter !== 'all') {
      const examTerm = e.term || dbStore.getCurrentTerm();
      if (dbStore.normalizeTermKey(examTerm) !== dbStore.normalizeTermKey(selectedTermFilter)) {
        return false;
      }
    }
    return true;
  });

  const getStudentSubmissionForExam = (examId: string): OnlineExamSubmission | undefined => {
    return submissions.find((s) => s.exam_id === examId);
  };

  const launchActiveExamSession = async (
    preparedExam: OnlineExam,
    savedDraft: ExamDraftPayload | null,
    fromUserGesture = false
  ) => {
    const restoredQuestions =
      savedDraft?.presentedQuestions && savedDraft.presentedQuestions.length === preparedExam.questions.length
        ? rehydrateDraftQuestions(savedDraft.presentedQuestions, preparedExam)
        : preparedExam.questions;

    const effectiveExam: OnlineExam = {
      ...preparedExam,
      questions: restoredQuestions,
    };

    const safeMinutes = Math.max(1, Number(effectiveExam.duration_minutes) || 30);
    const initialAnswers = savedDraft?.answers || {};
    const initialFlagged = savedDraft?.flaggedQuestions || {};
    const initialIncidents: ExamCheatingIncident[] = Array.isArray(savedDraft?.cheatingIncidents)
      ? [...savedDraft.cheatingIncidents]
      : [];

    if (savedDraft?.tampered) {
      initialIncidents.push({
        incident_id: `inc_tamper_${Date.now()}`,
        type: 'tampering_detected',
        severity: 'critical',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        question_number: 1,
        details: 'Exam local draft storage integrity check failed (suspected timer or draft tampering).',
      });
    }

    let initialSeconds = savedDraft && !savedDraft.tampered
      ? Math.max(5, Math.min(safeMinutes * 60, Number(savedDraft.timeRemainingSeconds) || safeMinutes * 60))
      : safeMinutes * 60;

    try {
      const serverSession = await apiClient.startCbtExamSession(effectiveExam.exam_id);
      if (serverSession.success && typeof serverSession.remaining_seconds === 'number') {
        initialSeconds = Math.max(0, Math.min(initialSeconds, serverSession.remaining_seconds));
      }
    } catch {
      // Offline / local fallback keeps client timer
    }

    usedQuestionIdsRef.current = new Set(effectiveExam.questions.map((q) => q.question_id));
    questionSwapsCountRef.current = Number(savedDraft?.questionSwapsCount || 0);

    if (fromUserGesture && effectiveExam.proctoring_enabled !== false && effectiveExam.enforce_fullscreen !== false) {
      await handleEnterExamFullscreen();
    }

    setPendingProctorGate(null);
    setReviewSubmission(null);
    setShowMobileNavigator(false);
    setCheatingAlert(null);
    setFullscreenLockRequired(false);
    setQuestionSwapNotice(null);
    lastFocusViolationAtRef.current = 0;
    lastKeyViolationAtRef.current = 0;
    lastMediaViolationAtRef.current = 0;
    lastAudioViolationAtRef.current = 0;
    lastResizeViolationAtRef.current = 0;
    lastEnvViolationAtRef.current = 0;
    examGraceUntilRef.current = Date.now() + 2500;
    baselineWallStartRef.current = Date.now();
    baselinePerfStartRef.current = performance.now();
    prevFrameSampleRef.current = null;
    darkFrameStreakRef.current = 0;
    staticFrameStreakRef.current = 0;
    noFaceStreakRef.current = 0;
    loudFrameStreakRef.current = 0;
    enteredFullscreenRef.current = Boolean(document.fullscreenElement);
    setIsFullscreenActive(Boolean(document.fullscreenElement));
    setCheatingIncidents(initialIncidents);
    cheatingIncidentsRef.current = initialIncidents;
    setActiveExam(effectiveExam);
    activeExamRef.current = effectiveExam;
    setCurrentQuestionIndex(0);
    setAnswers(initialAnswers);
    answersRef.current = initialAnswers;
    setFlaggedQuestions(initialFlagged);
    flaggedRef.current = initialFlagged;
    setTimeRemainingSeconds(initialSeconds);
    timeRemainingRef.current = initialSeconds;
    if (savedDraft) {
      setDraftSavedLabel(`Resumed (${savedDraft.savedAt})`);
    } else {
      setDraftSavedLabel(null);
    }
  };

  const startExam = (exam: OnlineExam, forceRetake = false) => {
    const windowInfo = getExamWindowState(exam);
    const existing = getStudentSubmissionForExam(exam.exam_id);
    if (existing) {
      if (!forceRetake) {
        // If already submitted and not explicitly retaking, open review
        setReviewSubmission(existing);
        return;
      }
      if (exam.status === 'closed' || windowInfo.state !== 'open') {
        setPortalNotice(
          windowInfo.state === 'upcoming'
            ? `"${exam.title}" is not open yet (${windowInfo.label}).`
            : `The sitting window for "${exam.title}" is closed.`
        );
        return;
      }
      if (exam.allow_retake === false) {
        setPortalNotice('Self-retake is disabled for this exam. Ask your teacher to reset your answers if a rewrite is needed.');
        return;
      }
      if (exam.require_redo_approval !== false && existing.redo_request_status !== 'approved') {
        setReviewSubmission(null);
        setRedoRequestReason('');
        setRedoRequestExam(exam);
        return;
      }
    } else if (exam.status === 'closed' || windowInfo.state !== 'open') {
      setPortalNotice(
        windowInfo.state === 'upcoming'
          ? `"${exam.title}" has not opened yet (${windowInfo.label}).`
          : `The deadline for "${exam.title}" has passed.`
      );
      return;
    }

    if (!exam.questions || exam.questions.length === 0) {
      setPortalNotice(`"${exam.title}" currently has no questions configured. Contact your teacher.`);
      return;
    }

    if (!existing && exam.topic_id) {
      const linkedTopic = dbStore.getSyllabusTopicById(exam.topic_id);
      if (linkedTopic?.require_study_before_exam) {
        const prog = dbStore.getStudentTopicProgress(student.student_id, linkedTopic.topic_id)[0];
        if (prog?.status !== 'studied' && prog?.status !== 'tested') {
          setPortalNotice(
            `Please complete studying the module "${linkedTopic.title}" in Study Materials or Syllabus Focus before writing this end-of-module exam.`
          );
          return;
        }
      }
    }

    if (exam.proctoring_enabled !== false) {
      try {
        const rawLock = localStorage.getItem(activeTabLockKey(exam.exam_id, student.student_id));
        if (rawLock) {
          const parsedLock = JSON.parse(rawLock);
          if (
            parsedLock?.tabId &&
            parsedLock.tabId !== sessionTabIdRef.current &&
            Date.now() - Number(parsedLock.ts || 0) < 12000
          ) {
            setPortalNotice(
              `This exam ("${exam.title}") is already active in another browser tab or window. Close the other session first.`
            );
            return;
          }
        }
      } catch {
        // Ignore storage read failure
      }
    }

    const attemptNo = (existing?.attempt_number || 0) + 1;
    const preparedExam = prepareCandidateExam(exam, student.student_id, attemptNo);
    const savedDraft = readExamDraft(exam.exam_id, student.student_id);

    const needsMediaGate =
      exam.proctoring_enabled !== false &&
      (exam.require_camera_proctoring !== false ||
        exam.require_microphone_proctoring !== false ||
        exam.enforce_fullscreen !== false);

    if (needsMediaGate) {
      setReviewSubmission(null);
      setPendingProctorGate({ exam, preparedExam, savedDraft });
      void requestProctoringDevices(exam);
      return;
    }

    void launchActiveExamSession(preparedExam, savedDraft, true);
  };

  useEffect(() => {
    if (!targetExamId) return;
    const target = exams.find((e) => e.exam_id === targetExamId && e.status !== 'draft');
    onTargetExamConsumed?.();
    if (!target) {
      setPortalNotice('The linked end-of-module exam is not published yet. Contact your teacher.');
      return;
    }
    startExam(target);
  }, [targetExamId, exams]);

  const handleOpenRedoRequestModal = (exam: OnlineExam) => {
    setReviewSubmission(null);
    setRedoRequestReason('');
    setRedoRequestExam(exam);
  };

  const handleSubmitRedoRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!redoRequestExam) return;
    const updated = dbStore.requestOnlineExamRedo({
      examId: redoRequestExam.exam_id,
      studentId: student.student_id,
      reason: redoRequestReason,
    });
    const examTitle = redoRequestExam.title;
    setRedoRequestExam(null);
    setRedoRequestReason('');
    if (updated) {
      setSubmissions(dbStore.getStudentExamSubmissions(student.student_id));
      setPortalNotice(`Redo request sent for "${examTitle}". You will be able to rewrite once your teacher approves it.`);
    }
  };

  const handleSelectAnswer = (questionId: string, answer: string) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: answer,
    }));
  };

  const toggleFlagQuestion = (questionId: string) => {
    setFlaggedQuestions((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  const performSubmission = async (options?: { autoSubmittedForCheating?: boolean }) => {
    const currentExam = activeExamRef.current;
    if (!currentExam || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    const totalSeconds = Math.max(1, Number(currentExam.duration_minutes) || 30) * 60;
    const timeSpent = Math.max(1, totalSeconds - timeRemainingRef.current);
    const wasCamVerified = cameraVerifiedRef.current;
    const wasMicVerified = micVerifiedRef.current;
    const answersSnapshot = { ...answersRef.current };
    const incidentsSnapshot = [...cheatingIncidentsRef.current];

    let submission = dbStore.submitOnlineExam({
      exam_id: currentExam.exam_id,
      student_id: student.student_id,
      student_name: `${student.first_name} ${student.last_name}`,
      admission_no: student.admission_no,
      class_id: student.class_id || 1,
      class_name: student.class_name || 'Assigned Class',
      answers: answersSnapshot,
      time_spent_seconds: timeSpent,
      cheating_incidents: incidentsSnapshot,
      auto_submitted_for_cheating: Boolean(options?.autoSubmittedForCheating),
      presented_questions: [...currentExam.questions],
      question_swaps_count: questionSwapsCountRef.current,
      camera_verified: wasCamVerified,
      microphone_verified: wasMicVerified,
    });

    try {
      const serverRes = await apiClient.submitCbtExamServer({
        exam_id: currentExam.exam_id,
        submission_id: submission.submission_id,
        answers: answersSnapshot,
        time_spent_seconds: timeSpent,
        tab_switch_count: incidentsSnapshot.length,
      });
      if (serverRes.success && serverRes.submission) {
        const overlaid = dbStore.applyServerCbtSubmission(submission.submission_id, serverRes.submission);
        if (overlaid) {
          submission = overlaid;
        }
      }
    } catch {
      // Offline / local fallback keeps local submission queued for sync
    }

    clearExamDraft(currentExam.exam_id, student.student_id);
    try {
      localStorage.removeItem(activeTabLockKey(currentExam.exam_id, student.student_id));
    } catch {
      // Ignore
    }
    stopProctorMedia();
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    enteredFullscreenRef.current = false;
    setIsFullscreenActive(false);
    setFullscreenLockRequired(false);
    setQuestionSwapNotice(null);
    isSubmittingRef.current = false;
    setIsSubmitting(false);
    setShowSubmitConfirmModal(false);
    setShowMobileNavigator(false);
    setCheatingAlert(null);
    setCheatingIncidents([]);
    cheatingIncidentsRef.current = [];
    questionSwapsCountRef.current = 0;
    setDraftSavedLabel(null);
    activeExamRef.current = null;
    setActiveExam(null);
    if (timerRef.current) clearInterval(timerRef.current);

    // Open scorecard immediately
    setReviewSubmission(submission);
  };

  const handleEnterExamFullscreen = async () => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        enteredFullscreenRef.current = true;
        setIsFullscreenActive(true);
        setFullscreenLockRequired(false);
      }
    } catch {
      // Some embedded iframe environments block fullscreen APIs silently
    }
  };

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // --- RENDER CBT ACTIVE EXAM TAKING SCREEN ---
  if (activeExam) {
    const currentQ = activeExam.questions[currentQuestionIndex];
    const totalQ = activeExam.questions.length;
    const answeredCount = Object.keys(answers).filter((k) => (answers[k] || '').trim() !== '').length;
    const isUnder5Mins = timeRemainingSeconds < 300;

    return (
      <>
        <div className="print:hidden fixed inset-0 z-50 bg-slate-900 text-white flex flex-col overflow-hidden pt-12 pb-0 md:pt-0 md:pb-12">
        {/* CBT Header */}
        <header className="relative bg-slate-950 border-b border-slate-800 px-3 sm:px-6 pt-3.5 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="absolute top-0 inset-x-0 h-[3px] zambia-flag-bar" aria-hidden="true" />
          <div className="flex items-center space-x-2.5 sm:space-x-4 min-w-0">
            <button
              type="button"
              onClick={() => setShowExitConfirmModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#DE2010] hover:bg-rose-600 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
              title="Exit Exam Screen"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Exit</span>
            </button>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#198A00]/25 border border-[#198A00]/45 flex items-center justify-center text-[#EF7D00] shrink-0">
              <Laptop className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-bold text-white flex flex-wrap items-center gap-2">
                <span className="truncate">{activeExam.title}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-[#198A00]/25 border border-[#198A00]/45 text-emerald-300 font-mono shrink-0">
                  {activeExam.subject}
                </span>
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Candidate: <span className="text-slate-200 font-medium">{student.first_name} {student.last_name}</span> ({student.admission_no}) | Class: {student.class_name || 'Senior'}
              </p>
            </div>
          </div>

          {/* Timer Display, Proctoring Status & Mobile Navigator Toggle */}
          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            {activeExam.proctoring_enabled !== false && (
              <>
                {activeExam.require_camera_proctoring !== false && (
                  <span
                    className={`hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold ${
                      cameraVerifiedDuringExam
                        ? 'bg-emerald-950/70 border-emerald-700/50 text-emerald-300'
                        : 'bg-rose-950/80 border-rose-500/60 text-rose-300'
                    }`}
                    title="Camera must stay on while writing this test"
                  >
                    {cameraVerifiedDuringExam ? (
                      <Camera className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <CameraOff className="w-3.5 h-3.5 text-rose-400" />
                    )}
                    <span>{cameraVerifiedDuringExam ? 'CAM ON' : 'CAM OFF'}</span>
                  </span>
                )}
                {activeExam.require_microphone_proctoring !== false && (
                  <span
                    className={`hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold ${
                      micVerifiedDuringExam
                        ? 'bg-emerald-950/70 border-emerald-700/50 text-emerald-300'
                        : 'bg-rose-950/80 border-rose-500/60 text-rose-300'
                    }`}
                    title="Microphone must stay open during this test"
                  >
                    {micVerifiedDuringExam ? (
                      <Mic className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <MicOff className="w-3.5 h-3.5 text-rose-400" />
                    )}
                    <span>{micVerifiedDuringExam ? 'MIC OPEN' : 'MIC OFF'}</span>
                  </span>
                )}
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                    cheatingIncidents.length === 0
                      ? 'bg-emerald-950/70 border-emerald-700/50 text-emerald-300'
                      : 'bg-rose-950/80 border-rose-500/60 text-rose-300'
                  }`}
                  title="Anti-cheating proctoring monitors camera, open microphone, window minimizing, tab switches, and restricted shortcuts."
                >
                  {cheatingIncidents.length === 0 ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                  )}
                  <span>
                    {cheatingIncidents.length === 0
                      ? 'Proctoring Active'
                      : `${cheatingIncidents.length}/${Math.max(1, Number(activeExam.max_cheating_warnings) || 3)} Red Flag(s)`}
                  </span>
                </span>
                {!isFullscreenActive && (
                  <button
                    type="button"
                    onClick={() => void handleEnterExamFullscreen()}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#198A00] hover:bg-[#136800] border border-[#198A00] text-white text-[11px] font-semibold rounded-lg cursor-pointer"
                    title="Lock exam into fullscreen mode (no minimizing)"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Lock Fullscreen</span>
                  </button>
                )}
              </>
            )}
            {draftSavedLabel && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-[11px] font-medium">
                <Save className="w-3 h-3" />
                <span>{draftSavedLabel}</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowMobileNavigator(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl cursor-pointer"
              title="Open Question Navigator"
            >
              <LayoutGrid className="w-4 h-4 text-indigo-400" />
              <span>
                {answeredCount}/{totalQ}
              </span>
            </button>
            <div
              className={`flex items-center space-x-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border font-mono text-sm sm:text-lg font-bold ${
                isUnder5Mins
                  ? 'bg-rose-950/80 border-rose-500/50 text-rose-300'
                  : 'bg-slate-800/80 border-slate-700 text-amber-300'
              }`}
            >
              <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>{formatTimer(timeRemainingSeconds)}</span>
            </div>

            <button
              onClick={() => setShowSubmitConfirmModal(true)}
              className="px-3.5 sm:px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl shadow-lg transition-all flex items-center space-x-2 text-xs sm:text-sm whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Finish &amp; Submit</span>
            </button>
          </div>
        </header>

        {/* CBT Main Exam Body (Protected with forensic watermark & print-hiding) */}
        <div className="flex-1 flex overflow-hidden relative print:hidden">
          {/* Forensic Candidate Watermark Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none fixed inset-0 z-10 overflow-hidden opacity-[0.045] flex flex-wrap items-center justify-center gap-12 -rotate-24"
          >
            {Array.from({ length: 12 }).map((_, wmIdx) => (
              <span key={wmIdx} className="text-xs font-mono font-bold tracking-widest uppercase text-white whitespace-nowrap">
                {student.first_name} {student.last_name} · {student.admission_no} · {activeExam.exam_id}
              </span>
            ))}
          </div>
          {/* Main Question Panel */}
          <div className="flex-1 p-4 sm:p-6 md:p-8 overflow-y-auto flex flex-col justify-between bg-slate-900 relative z-20">
            {currentQ ? (
              <div className="max-w-4xl mx-auto w-full space-y-5 sm:space-y-6">
                {/* Question Info & Flag Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
                  <div className="flex items-center space-x-3">
                    <span className="text-sm font-semibold text-indigo-400 uppercase tracking-wider">
                      Question {currentQuestionIndex + 1} of {totalQ}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-300">
                      {currentQ.question_type === 'multiple_choice'
                        ? 'Multiple Choice'
                        : currentQ.question_type === 'true_false'
                        ? 'True / False'
                        : 'Short Written Response'}
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-800/50 font-medium">
                      {currentQ.points} Points
                    </span>
                  </div>

                  <button
                    onClick={() => toggleFlagQuestion(currentQ.question_id)}
                    className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      flaggedQuestions[currentQ.question_id]
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{flaggedQuestions[currentQ.question_id] ? 'Flagged for Review' : 'Flag Question'}</span>
                  </button>
                </div>

                {/* Always-visible Live Proctoring Camera & Open Mic Strip */}
                {activeExam.proctoring_enabled !== false &&
                  (activeExam.require_camera_proctoring !== false ||
                    activeExam.require_microphone_proctoring !== false) && (
                    <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {activeExam.require_camera_proctoring !== false && (
                          <div className="relative w-20 h-14 rounded-lg overflow-hidden bg-slate-900 border border-slate-700 shrink-0">
                            <video
                              ref={examVideoRef}
                              autoPlay
                              muted
                              playsInline
                              className="w-full h-full object-cover scale-x-[-1]"
                            />
                            {!cameraVerifiedDuringExam && (
                              <div className="absolute inset-0 bg-rose-950/85 flex flex-col items-center justify-center text-rose-300 text-[9px] font-bold">
                                <CameraOff className="w-3.5 h-3.5 mb-0.5" />
                                <span>CAM OFF</span>
                              </div>
                            )}
                            <span className="absolute top-1 left-1 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                          </div>
                        )}
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-200">
                            <span>Live Exam Proctoring</span>
                            {questionSwapsCountRef.current > 0 && (
                              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold">
                                {questionSwapsCountRef.current} Question Swapped
                              </span>
                            )}
                          </div>
                          {activeExam.require_microphone_proctoring !== false && (
                            <div className="flex items-center gap-2 text-[11px] text-slate-400">
                              <span className="inline-flex items-center gap-1 shrink-0">
                                {micVerifiedDuringExam ? (
                                  <Mic className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <MicOff className="w-3 h-3 text-rose-400" />
                                )}
                                <span>Mic {micVerifiedDuringExam ? 'Open' : 'Off'}:</span>
                              </span>
                              <div className="w-28 h-2 bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full transition-all duration-150 ${
                                    micLevel >= 32 ? 'bg-amber-400' : 'bg-emerald-400'
                                  }`}
                                  style={{ width: `${Math.max(6, micLevel)}%` }}
                                />
                              </div>
                            </div>
                          )}
                          <p className="text-[10px] text-slate-400">
                            Do not minimize window or mute camera/mic. Any red flag changes the active question.
                          </p>
                        </div>
                      </div>

                      {(!cameraVerifiedDuringExam || !micVerifiedDuringExam) && (
                        <button
                          type="button"
                          onClick={() => void requestProctoringDevices(activeExam)}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg cursor-pointer shrink-0"
                        >
                          Reconnect Camera &amp; Mic
                        </button>
                      )}
                    </div>
                  )}

                {/* Question Swapped Notification Banner */}
                {questionSwapNotice && (
                  <div className="bg-amber-500/15 border border-amber-400/50 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-200">
                    <div className="flex items-center gap-2 font-semibold">
                      <RefreshCw className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>{questionSwapNotice}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuestionSwapNotice(null)}
                      className="text-amber-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Question Text */}
                <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-6 shadow-inner select-none">
                  <p className="text-lg md:text-xl font-medium text-slate-100 whitespace-pre-line leading-relaxed">
                    {currentQ.question_text}
                  </p>
                </div>

                {/* Options / Answer Input */}
                <div className="space-y-3 pt-2">
                  {currentQ.question_type === 'multiple_choice' && currentQ.options && (
                    <div className="grid grid-cols-1 gap-3">
                      {currentQ.options.map((opt, oIdx) => {
                        const optLetter = String.fromCharCode(65 + oIdx);
                        const answerValue = opt.trim() ? opt : optLetter;
                        const savedVal = answers[currentQ.question_id];
                        const isSelected =
                          savedVal === answerValue ||
                          savedVal === optLetter ||
                          (!!savedVal && resolveObjectiveOptionIndex(currentQ.options, savedVal) === oIdx);
                        return (
                          <button
                            key={oIdx}
                            onClick={() => handleSelectAnswer(currentQ.question_id, answerValue)}
                            className={`w-full text-left p-4 rounded-xl border flex items-center space-x-4 transition-all ${
                              isSelected
                                ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-md shadow-indigo-900/20 ring-1 ring-indigo-500'
                                : 'bg-slate-800/40 border-slate-700/80 hover:bg-slate-800 text-slate-300'
                            }`}
                          >
                            <span
                              className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${
                                isSelected
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-700 text-slate-300'
                              }`}
                            >
                              {optLetter}
                            </span>
                            <span className="flex-1 text-base">{opt}</span>
                            {isSelected && <Check className="w-5 h-5 text-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentQ.question_type === 'true_false' && (
                    <div className="grid grid-cols-2 gap-4">
                      {['True', 'False'].map((choice) => {
                        const isSelected = answers[currentQ.question_id] === choice;
                        return (
                          <button
                            key={choice}
                            onClick={() => handleSelectAnswer(currentQ.question_id, choice)}
                            className={`py-6 px-4 rounded-2xl border text-center font-bold text-lg transition-all flex flex-col items-center justify-center space-y-2 ${
                              isSelected
                                ? choice === 'True'
                                  ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/50'
                                  : 'bg-rose-600/20 border-rose-500 text-rose-300 ring-2 ring-rose-500/50'
                                : 'bg-slate-800/40 border-slate-700 hover:bg-slate-800 text-slate-300'
                            }`}
                          >
                            <span className="text-xl">{choice}</span>
                            {isSelected && (
                              <span className="text-xs font-normal opacity-80">Selected Choice</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentQ.question_type === 'short_answer' && (
                    <div className="space-y-2">
                      <label className="text-xs text-slate-400 font-medium">
                        Type your written response below (paste, drag-drop &amp; auto-fill extensions are blocked):
                      </label>
                      <textarea
                        value={answers[currentQ.question_id] || ''}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        data-gramm="false"
                        data-gramm_editor="false"
                        data-enable-grammarly="false"
                        onPaste={(e) => {
                          e.preventDefault();
                          recordViolationRef.current?.(
                            'ai_paste_injection',
                            'Blocked pasting external text into the written answer box.'
                          );
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          recordViolationRef.current?.(
                            'ai_paste_injection',
                            'Blocked dropping external text into the written answer box.'
                          );
                        }}
                        onChange={(e) => {
                          const prevVal = answers[currentQ.question_id] || '';
                          const nextVal = e.target.value;
                          if (activeExam.proctoring_enabled !== false && nextVal.length - prevVal.length > 25) {
                            recordViolationRef.current?.(
                              'ai_paste_injection',
                              'Sudden bulk text insertion (AI browser extension, macro, or clipboard bypass) detected and blocked.'
                            );
                            return;
                          }
                          handleSelectAnswer(currentQ.question_id, nextVal);
                        }}
                        placeholder="Type concise structured response here..."
                        rows={6}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl p-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
                      />
                      <p className="text-xs text-slate-500 text-right">
                        Character count: {(answers[currentQ.question_id] || '').length}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {/* Bottom Question Controls */}
            <div className="max-w-4xl mx-auto w-full pt-5 sm:pt-6 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <button
                disabled={currentQuestionIndex === 0}
                onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl text-slate-300 flex items-center space-x-2 text-sm font-medium transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <div className="text-xs text-slate-400">
                Progress: <span className="text-slate-200 font-semibold">{answeredCount}</span> of {totalQ} Answered
              </div>

              {currentQuestionIndex < totalQ - 1 ? (
                <button
                  onClick={() => setCurrentQuestionIndex((prev) => Math.min(totalQ - 1, prev + 1))}
                  className="px-5 py-2 bg-[#198A00] hover:bg-[#136800] rounded-xl text-white flex items-center space-x-2 text-sm font-semibold transition-colors shadow-md shadow-emerald-950/40"
                >
                  <span>Next Question</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={() => setShowSubmitConfirmModal(true)}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-white flex items-center space-x-2 text-sm font-semibold transition-colors shadow-md shadow-emerald-900/30"
                >
                  <span>Review & Finish</span>
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Right Question Palette & Navigator */}
          <aside className="w-72 bg-slate-950 border-l border-slate-800 p-5 flex-col justify-between hidden lg:flex min-h-0">
            <div className="flex-1 min-h-0 flex flex-col">
              <h3 className="text-sm font-bold text-slate-300 mb-1 shrink-0">Question Navigator</h3>
              <p className="text-xs text-slate-500 mb-4 shrink-0">Jump directly to any assessment item:</p>

              {/* Status Legend */}
              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 mb-4 pb-4 border-b border-slate-800 shrink-0">
                <div className="flex items-center space-x-1.5">
                  <span className="w-3 h-3 rounded bg-emerald-600"></span>
                  <span>Answered</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-3 h-3 rounded bg-amber-500"></span>
                  <span>Flagged</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-3 h-3 rounded bg-slate-800 border border-slate-700"></span>
                  <span>Unanswered</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-3 h-3 rounded ring-2 ring-indigo-400 bg-indigo-600/30"></span>
                  <span>Current</span>
                </div>
              </div>

              {/* Palette Grid */}
              <div className="grid grid-cols-4 gap-2 overflow-y-auto pr-1 pb-2">
                {activeExam.questions.map((q, idx) => {
                  const isAnswered = (answers[q.question_id] || '').trim() !== '';
                  const isFlagged = !!flaggedQuestions[q.question_id];
                  const isCurrent = idx === currentQuestionIndex;

                  let bgClass = 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700';
                  if (isAnswered) bgClass = 'bg-emerald-600/30 border-emerald-500/50 text-emerald-300 font-bold';
                  if (isFlagged) bgClass = 'bg-amber-500/30 border-amber-500/50 text-amber-300 font-bold';

                  return (
                    <button
                      key={q.question_id}
                      onClick={() => setCurrentQuestionIndex(idx)}
                      className={`h-10 rounded-xl border flex items-center justify-center text-xs transition-all relative ${bgClass} ${
                        isCurrent ? 'ring-2 ring-indigo-400 shadow-md shadow-indigo-500/30' : ''
                      }`}
                    >
                      <span>{idx + 1}</span>
                      {isFlagged && (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-amber-400 rounded-full" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Submit Widget */}
            <div className="pt-4 border-t border-slate-800">
              <button
                onClick={() => setShowSubmitConfirmModal(true)}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition-all shadow-lg flex items-center justify-center space-x-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Final Submission</span>
              </button>
            </div>
          </aside>
        </div>

        {/* Submission Confirmation Modal */}
        {showSubmitConfirmModal && (
          <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 text-white shadow-2xl">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-center mb-2">Submit Assessment?</h3>
              <p className="text-sm text-slate-300 text-center mb-6">
                Are you sure you want to finish and submit your exam? You will not be able to change your answers after submission.
              </p>

              <div className="bg-slate-950 rounded-xl p-4 mb-6 space-y-2 text-sm border border-slate-800">
                <div className="flex justify-between text-slate-400">
                  <span>Total Questions:</span>
                  <span className="font-semibold text-white">{totalQ}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Answered:</span>
                  <span className="font-semibold text-emerald-400">{answeredCount}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Unanswered:</span>
                  <span className="font-semibold text-rose-400">{totalQ - answeredCount}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Flagged for Review:</span>
                  <span className="font-semibold text-amber-400">
                    {Object.values(flaggedQuestions).filter(Boolean).length}
                  </span>
                </div>
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={() => setShowSubmitConfirmModal(false)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl text-sm transition-colors"
                >
                  Return to Exam
                </button>
                <button
                  disabled={isSubmitting}
                  onClick={() => performSubmission()}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-sm transition-colors shadow-lg shadow-emerald-900/30 flex items-center justify-center space-x-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSubmitting ? 'Submitting...' : 'Confirm Submit'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Question Navigator Slide-Over Drawer */}
        {showMobileNavigator && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowMobileNavigator(false);
            }}
            className="lg:hidden fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex justify-end"
          >
            <div className="w-80 max-w-full bg-slate-950 border-l border-slate-800 p-5 flex flex-col justify-between h-full">
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">Question Navigator</h3>
                    <p className="text-[11px] text-slate-400">
                      {answeredCount} of {totalQ} answered
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMobileNavigator(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 mb-4 pb-3 border-b border-slate-800">
                  <div className="flex items-center space-x-1.5">
                    <span className="w-3 h-3 rounded bg-emerald-600"></span>
                    <span>Answered</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <span className="w-3 h-3 rounded bg-amber-500"></span>
                    <span>Flagged</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <span className="w-3 h-3 rounded bg-slate-800 border border-slate-700"></span>
                    <span>Unanswered</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <span className="w-3 h-3 rounded ring-2 ring-indigo-400 bg-indigo-600/30"></span>
                    <span>Current</span>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-2 overflow-y-auto pr-1 pb-3">
                  {activeExam.questions.map((q, idx) => {
                    const isAnswered = (answers[q.question_id] || '').trim() !== '';
                    const isFlagged = !!flaggedQuestions[q.question_id];
                    const isCurrent = idx === currentQuestionIndex;

                    let bgClass = 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700';
                    if (isAnswered) bgClass = 'bg-emerald-600/30 border-emerald-500/50 text-emerald-300 font-bold';
                    if (isFlagged) bgClass = 'bg-amber-500/30 border-amber-500/50 text-amber-300 font-bold';

                    return (
                      <button
                        key={q.question_id}
                        type="button"
                        onClick={() => {
                          setCurrentQuestionIndex(idx);
                          setShowMobileNavigator(false);
                        }}
                        className={`h-10 rounded-xl border flex items-center justify-center text-xs transition-all relative cursor-pointer ${bgClass} ${
                          isCurrent ? 'ring-2 ring-indigo-400 shadow-md shadow-indigo-500/30' : ''
                        }`}
                      >
                        <span>{idx + 1}</span>
                        {isFlagged && (
                          <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-amber-400 rounded-full" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileNavigator(false);
                    setShowSubmitConfirmModal(true);
                  }}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Review &amp; Submit</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Exit Exam Confirmation Modal */}
        {showExitConfirmModal && (
          <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 text-white shadow-2xl space-y-4">
              <h3 className="text-lg font-bold text-center">Pause or Exit Exam?</h3>
              <p className="text-xs sm:text-sm text-slate-300 text-center">
                Your progress ({answeredCount} of {totalQ} answered) is saved locally on this device so you can resume where you left off.
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowExitConfirmModal(false)}
                  className="w-full py-2.5 bg-[#198A00] hover:bg-[#136800] text-white font-semibold rounded-xl text-xs sm:text-sm cursor-pointer"
                >
                  Continue Exam
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (timerRef.current) clearInterval(timerRef.current);
                    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    writeExamDraft(activeExam.exam_id, student.student_id, {
                      answers: answersRef.current,
                      flaggedQuestions: flaggedRef.current,
                      timeRemainingSeconds: timeRemainingRef.current,
                      cheatingIncidents: cheatingIncidentsRef.current,
                      presentedQuestions: activeExam.questions,
                      questionSwapsCount: questionSwapsCountRef.current,
                      savedAt: nowLabel,
                    });
                    stopProctorMedia();
                    try {
                      localStorage.removeItem(activeTabLockKey(activeExam.exam_id, student.student_id));
                    } catch {
                      // Ignore
                    }
                    if (typeof document !== 'undefined' && document.fullscreenElement) {
                      void document.exitFullscreen().catch(() => {});
                    }
                    enteredFullscreenRef.current = false;
                    setIsFullscreenActive(false);
                    setFullscreenLockRequired(false);
                    setQuestionSwapNotice(null);
                    setShowExitConfirmModal(false);
                    setShowMobileNavigator(false);
                    setActiveExam(null);
                    setPortalNotice(`Draft saved for "${activeExam.title}". Click Resume Draft when ready.`);
                  }}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold rounded-xl text-xs sm:text-sm cursor-pointer"
                >
                  Save Draft &amp; Exit (Resume Later)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (timerRef.current) clearInterval(timerRef.current);
                    clearExamDraft(activeExam.exam_id, student.student_id);
                    try {
                      localStorage.removeItem(activeTabLockKey(activeExam.exam_id, student.student_id));
                    } catch {
                      // Ignore
                    }
                    prevFrameSampleRef.current = null;
                    stopProctorMedia();
                    if (typeof document !== 'undefined' && document.fullscreenElement) {
                      void document.exitFullscreen().catch(() => {});
                    }
                    enteredFullscreenRef.current = false;
                    setIsFullscreenActive(false);
                    setFullscreenLockRequired(false);
                    setQuestionSwapNotice(null);
                    questionSwapsCountRef.current = 0;
                    setCheatingIncidents([]);
                    cheatingIncidentsRef.current = [];
                    setShowExitConfirmModal(false);
                    setShowMobileNavigator(false);
                    setDraftSavedLabel(null);
                    setActiveExam(null);
                  }}
                  className="w-full py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 font-semibold rounded-xl text-xs cursor-pointer transition-colors"
                >
                  Discard Unsaved Draft &amp; Exit
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Fullscreen / Window Minimize Blocker Overlay */}
        {fullscreenLockRequired &&
          activeExam.proctoring_enabled !== false &&
          activeExam.enforce_fullscreen !== false && (
            <div className="fixed inset-0 z-[65] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4">
              <div className="bg-slate-900 border-2 border-[#EF7D00] rounded-2xl max-w-md w-full p-6 text-white shadow-2xl space-y-4 text-center">
                <div className="w-12 h-12 rounded-full bg-[#EF7D00]/20 border border-[#EF7D00]/50 text-[#EF7D00] flex items-center justify-center mx-auto">
                  <Maximize2 className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-extrabold">Window Minimized or Fullscreen Exited</h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Minimizing or shrinking the exam window is not permitted. The active question has been logged and replaced for security. Re-enter fullscreen to continue writing your test.
                </p>
                <button
                  type="button"
                  onClick={() => void handleEnterExamFullscreen()}
                  className="w-full py-3 bg-[#198A00] hover:bg-[#136800] text-white font-bold rounded-xl text-xs sm:text-sm cursor-pointer transition-colors flex items-center justify-center gap-2"
                >
                  <Maximize2 className="w-4 h-4" />
                  <span>Re-enter Fullscreen &amp; Continue Exam</span>
                </button>
              </div>
            </div>
          )}

        {/* Anti-Cheating Warning Modal Overlay */}
        {cheatingAlert && (
          <div className="fixed inset-0 z-[70] bg-rose-950/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border-2 border-rose-500 rounded-2xl max-w-md w-full p-6 text-white shadow-2xl space-y-4">
              <div className="w-12 h-12 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-400 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="text-center space-y-1.5">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[11px] font-bold uppercase tracking-wider">
                  Red Flag Proctoring Alert
                </span>
                <h3 className="text-lg font-extrabold text-white">{cheatingAlert.title}</h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {cheatingAlert.message}
                </p>
              </div>
              {cheatingAlert.questionReplaced && (
                <div className="p-3 bg-amber-500/15 border border-amber-400/40 rounded-xl text-xs text-amber-200 text-center font-semibold flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Question Changed: The active question was automatically replaced.</span>
                </div>
              )}
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-[11px] text-amber-300 text-center leading-relaxed">
                This incident (and webcam status) has been logged for your teacher.{' '}
                {activeExam.auto_submit_on_cheating !== false
                  ? `Exceeding ${cheatingAlert.maxWarnings} warning(s) will automatically submit your exam.`
                  : 'Keep camera on, microphone open, and stay in fullscreen.'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setCheatingAlert(null);
                  if (activeExam.enforce_fullscreen !== false && !document.fullscreenElement) {
                    void handleEnterExamFullscreen();
                  }
                }}
                className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs sm:text-sm cursor-pointer transition-colors"
              >
                I Understand — Return to Exam
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="hidden print:flex min-h-screen items-center justify-center p-12 text-center bg-white text-slate-900">
        <div className="max-w-md space-y-2 border-2 border-slate-900 p-8 rounded-xl">
          <h2 className="text-xl font-extrabold uppercase">Printing Disabled</h2>
          <p className="text-sm font-medium">
            Printing, exporting, or saving exam pages is strictly prohibited during an active proctored CBT examination.
          </p>
        </div>
      </div>
      </>
    );
  }

  // --- RENDER MAIN EXAMS LIST FOR STUDENT ---
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#071f08] via-[#124508] to-slate-950 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="absolute top-0 inset-x-0 h-[3px] zambia-flag-bar" aria-hidden="true" />
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#198A00]/25 text-emerald-200 border border-[#198A00]/45 text-xs font-semibold">
            <Laptop className="w-3.5 h-3.5 text-[#EF7D00]" />
            <span>Computer-Based Testing (CBT) Portal</span>
          </div>
          <h2 className="text-2xl font-bold">Online Assessments &amp; Examinations</h2>
          <p className="text-slate-300 text-sm max-w-xl">
            Sit scheduled computer-based examinations, track live countdown timers, and review instant automated results and teacher grading.
          </p>
        </div>

        <div className="bg-black/35 border border-[#198A00]/40 rounded-xl p-4 flex items-center space-x-4">
          <Award className="w-8 h-8 text-[#EF7D00] flex-shrink-0" />
          <div>
            <div className="text-xs text-emerald-300 font-medium">Completed CBTs</div>
            <div className="text-xl font-bold text-white">{submissions.length} Assessments</div>
          </div>
        </div>
      </div>

      {portalNotice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{portalNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setPortalNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Available Exams Grid */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#198A00]" />
            <span>Scheduled Online Examinations ({classExams.length})</span>
          </h3>
          <YearTermSelector
            value={selectedTermFilter}
            onChange={setSelectedTermFilter}
            allowAll
            allLabel="All Terms (History)"
            label="Term:"
            compact
          />
        </div>

        {classExams.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Laptop className="w-6 h-6" />
            </div>
            <h4 className="text-base font-bold text-slate-800 mb-1">No Active Online Exams</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              There are currently no scheduled computer-based tests for your class ({student.class_name || 'Assigned Class'}). Check back when faculty publishes your assessments.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {classExams.map((exam) => {
              const sub = getStudentSubmissionForExam(exam.exam_id);
              const isSubmitted = !!sub;
              const isClosed = exam.status === 'closed';
              const windowInfo = getExamWindowState(exam);
              const hasDraft = !!readExamDraft(exam.exam_id, student.student_id);
              const sittingBlocked = isClosed || windowInfo.state !== 'open';
              const scoreHidden = sub && exam.show_results_immediately === false && sub.status !== 'marked';

              return (
                <div
                  key={exam.exam_id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden"
                >
                  <div className="p-5 space-y-4">
                    {/* Header Badges */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 uppercase tracking-wide">
                          {exam.subject}
                        </span>
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {exam.term || dbStore.getCurrentTerm()}
                        </span>
                      </div>
                      {isSubmitted ? (
                        <span className="inline-flex items-center space-x-1 text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Submitted</span>
                        </span>
                      ) : isClosed || windowInfo.state === 'expired' ? (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                          {windowInfo.state === 'expired' ? 'Deadline Passed' : 'Closed'}
                        </span>
                      ) : windowInfo.state === 'upcoming' ? (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                          Upcoming
                        </span>
                      ) : hasDraft ? (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 font-semibold">
                          Draft Saved
                        </span>
                      ) : (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                          Ready to Take
                        </span>
                      )}
                    </div>

                    {/* Title & Description */}
                    <div>
                      <h4 className="font-bold text-slate-900 text-base leading-snug">{exam.title}</h4>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{exam.instructions}</p>
                      {(windowInfo.label || exam.shuffle_questions || exam.shuffle_options || exam.proctoring_enabled !== false) && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {windowInfo.label && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                windowInfo.state === 'upcoming'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : windowInfo.state === 'expired'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-slate-50 text-slate-600 border-slate-200'
                              }`}
                            >
                              <CalendarClock className="w-3 h-3" />
                              <span>{windowInfo.label}</span>
                            </span>
                          )}
                          {(exam.shuffle_questions || exam.shuffle_options) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              <Shuffle className="w-3 h-3" />
                              <span>Randomized</span>
                            </span>
                          )}
                          {exam.proctoring_enabled !== false && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <ShieldCheck className="w-3 h-3" />
                              <span>
                                {exam.require_camera_proctoring !== false || exam.require_microphone_proctoring !== false
                                  ? 'Cam & Mic Proctored'
                                  : 'Proctored'}
                              </span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Details Pill grid */}
                    <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-center">
                      <div className="bg-slate-50 rounded-lg p-2">
                        <div className="text-[10px] text-slate-400 font-medium">Duration</div>
                        <div className="text-xs font-bold text-slate-800 flex items-center justify-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{exam.duration_minutes}m</span>
                        </div>
                      </div>
                      <div className="bg-slate-50 rounded-lg p-2">
                        <div className="text-[10px] text-slate-400 font-medium">Questions</div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5">
                          {exam.questions.length} Items
                        </div>
                      </div>
                      <div className="bg-slate-50 rounded-lg p-2">
                        <div className="text-[10px] text-slate-400 font-medium">Pass Mark</div>
                        <div className="text-xs font-bold text-indigo-600 mt-0.5">
                          {exam.passing_percentage}%
                        </div>
                      </div>
                    </div>

                    {/* Previous Result Snippet if taken */}
                    {sub && (
                      <div className="space-y-2">
                        {scoreHidden ? (
                          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 flex items-center justify-between gap-2">
                            <div>
                              <div className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                                <Lock className="w-3.5 h-3.5 text-amber-700" />
                                <span>Submitted · Awaiting Score Release</span>
                              </div>
                              <div className="text-[11px] text-amber-800 mt-0.5">
                                Attempt #{sub.attempt_number || 1} recorded on {sub.submitted_at}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-3 flex items-center justify-between">
                            <div>
                              <div className="text-[11px] font-medium text-emerald-800">
                                Your Score · Attempt #{sub.attempt_number || 1}
                              </div>
                              <div className="text-base font-bold text-emerald-700 font-mono tabular-nums">
                                {sub.total_score} / {exam.total_marks} ({sub.percentage}%)
                              </div>
                            </div>
                            <div className="text-right">
                              <span
                                className={`text-xs px-2 py-0.5 rounded font-bold ${
                                  sub.percentage >= exam.passing_percentage
                                    ? 'bg-emerald-200 text-emerald-900'
                                    : 'bg-rose-200 text-rose-900'
                                }`}
                              >
                                {sub.percentage >= exam.passing_percentage ? 'PASSED' : 'RETAKE ADVISED'}
                              </span>
                              <div className="text-[10px] text-slate-400 mt-1">
                                {sub.status === 'marked' ? 'Teacher Graded' : 'Auto Graded'}
                              </div>
                            </div>
                          </div>
                        )}

                        {sub.redo_request_status === 'pending' && (
                          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
                            <div className="font-bold flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>Redo Request Pending Teacher Approval</span>
                            </div>
                            {sub.redo_request_reason && (
                              <p className="mt-0.5 text-amber-800 line-clamp-2">Reason: {sub.redo_request_reason}</p>
                            )}
                          </div>
                        )}

                        {sub.redo_request_status === 'approved' && (
                          <div className="p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl text-[11px] text-emerald-900">
                            <div className="font-bold flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>Redo Approved by {sub.redo_reviewed_by || 'Teacher'}</span>
                            </div>
                            {sub.redo_teacher_note && (
                              <p className="mt-0.5 text-emerald-800">Note: {sub.redo_teacher_note}</p>
                            )}
                          </div>
                        )}

                        {sub.redo_request_status === 'rejected' && (
                          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-[11px] text-rose-900">
                            <div className="font-bold flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                              <span>Redo Request Declined by {sub.redo_reviewed_by || 'Teacher'}</span>
                            </div>
                            {sub.redo_teacher_note && (
                              <p className="mt-0.5 text-rose-800">Note: {sub.redo_teacher_note}</p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Action Button */}
                  <div className="p-4 bg-slate-50 border-t border-slate-100">
                    {isSubmitted ? (
                      <div className="flex flex-col sm:flex-row items-stretch gap-2">
                        <button
                          onClick={() => setReviewSubmission(sub)}
                          className="flex-1 py-2.5 px-3 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>{scoreHidden ? 'View Status' : 'Review Result'}</span>
                        </button>
                        {!sittingBlocked && exam.allow_retake !== false && (() => {
                          const requiresApproval = exam.require_redo_approval !== false;
                          const redoStatus = sub.redo_request_status || 'none';

                          if (!requiresApproval) {
                            return (
                              <button
                                onClick={() => startExam(exam, true)}
                                className="flex-1 py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <RotateCcw className="w-4 h-4 shrink-0" />
                                <span>Retake Test</span>
                              </button>
                            );
                          }

                          if (redoStatus === 'approved') {
                            return (
                              <button
                                onClick={() => startExam(exam, true)}
                                className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <RotateCcw className="w-4 h-4 shrink-0" />
                                <span>Start Approved Redo</span>
                              </button>
                            );
                          }

                          if (redoStatus === 'pending') {
                            return (
                              <button
                                type="button"
                                disabled
                                className="flex-1 py-2.5 px-3 bg-amber-100 text-amber-800 border border-amber-300 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-not-allowed whitespace-nowrap"
                              >
                                <Clock className="w-4 h-4 shrink-0" />
                                <span>Pending Approval</span>
                              </button>
                            );
                          }

                          return (
                            <button
                              type="button"
                              onClick={() => handleOpenRedoRequestModal(exam)}
                              className="flex-1 py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                            >
                              <Send className="w-3.5 h-3.5 shrink-0" />
                              <span>{redoStatus === 'rejected' ? 'Request Redo Again' : 'Request Redo Exam'}</span>
                            </button>
                          );
                        })()}
                      </div>
                    ) : (
                      <button
                        disabled={sittingBlocked}
                        onClick={() => startExam(exam)}
                        className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-xs flex items-center justify-center space-x-2 transition-colors shadow-md shadow-indigo-600/20 cursor-pointer"
                      >
                        <Laptop className="w-4 h-4" />
                        <span>
                          {isClosed
                            ? 'Exam Closed'
                            : windowInfo.state === 'upcoming'
                            ? windowInfo.label
                            : windowInfo.state === 'expired'
                            ? 'Exam Window Closed'
                            : hasDraft
                            ? 'Resume Saved Draft'
                            : 'Start Online Exam Now'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Result Review Modal */}
      {reviewSubmission && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setReviewSubmission(null);
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            {/* Modal Header */}
            <div className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50 rounded-t-2xl">
              <div className="flex items-center space-x-2.5 sm:space-x-3">
                <button
                  type="button"
                  onClick={() => setReviewSubmission(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back / Exit</span>
                </button>
                <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">Exam Performance Scorecard</h3>
                  <p className="text-xs text-slate-500">
                    Candidate: {reviewSubmission.student_name} ({reviewSubmission.admission_no})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReviewSubmission(null)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {(() => {
                const examObj = exams.find((e) => e.exam_id === reviewSubmission.exam_id);
                const hideScoreUntilMarked = examObj?.show_results_immediately === false && reviewSubmission.status !== 'marked';

                if (hideScoreUntilMarked) {
                  return (
                    <div className="rounded-2xl p-6 border bg-amber-50 border-amber-200 text-amber-950 space-y-3 text-center">
                      <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                        <Lock className="w-6 h-6" />
                      </div>
                      <h4 className="text-lg font-extrabold">Submission Recorded — Score Withheld</h4>
                      <p className="text-xs text-amber-900 max-w-md mx-auto leading-relaxed">
                        Your answers for <strong>{examObj?.title || 'this assessment'}</strong> were submitted successfully on{' '}
                        <strong>{reviewSubmission.submitted_at}</strong>. Scores and answer keys are hidden until your teacher marks and releases results.
                      </p>
                    </div>
                  );
                }

                const isPass = examObj ? reviewSubmission.percentage >= examObj.passing_percentage : true;

                return (
                  <>
                    <div
                      className={`rounded-2xl p-6 border flex flex-col sm:flex-row items-center justify-between gap-6 ${
                        isPass
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                          : 'bg-rose-50 border-rose-200 text-rose-950'
                      }`}
                    >
                      <div className="space-y-1 text-center sm:text-left">
                        <div className="text-xs font-semibold uppercase tracking-wider opacity-75">
                          {examObj?.title || 'Online Exam'}
                        </div>
                        <div className="text-3xl font-black">
                          {reviewSubmission.total_score} Points ({reviewSubmission.percentage}%)
                        </div>
                        <p className="text-xs opacity-80">
                          Auto Score: {reviewSubmission.auto_score} pts | Manual Score: {reviewSubmission.manual_score} pts
                        </p>
                      </div>

                      <div className="flex flex-col items-center sm:items-end space-y-1">
                        <span
                          className={`text-sm px-4 py-1.5 rounded-full font-bold shadow-sm ${
                            isPass ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                          }`}
                        >
                          {isPass ? 'EXAM PASSED' : 'NEEDS IMPROVEMENT'}
                        </span>
                        <span className="text-xs text-slate-500">
                          Status: {reviewSubmission.status === 'marked' ? 'Verified by Faculty' : 'Automated Evaluation'}
                        </span>
                      </div>
                    </div>

                    {(reviewSubmission.auto_submitted_for_cheating ||
                      (reviewSubmission.cheating_violations_count || 0) > 0) && (
                      <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-3">
                        <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <div className="text-xs text-rose-900 space-y-1">
                          <div className="font-bold flex flex-wrap items-center gap-2">
                            <span>
                              {reviewSubmission.auto_submitted_for_cheating
                                ? 'Auto-Submitted by Anti-Cheating Monitor'
                                : `Proctoring Integrity Alerts Recorded (${reviewSubmission.cheating_violations_count})`}
                            </span>
                            {typeof reviewSubmission.integrity_risk_score === 'number' && reviewSubmission.integrity_risk_score > 0 && (
                              <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold">
                                Integrity Risk: {reviewSubmission.integrity_risk_score}%
                              </span>
                            )}
                          </div>
                          <p className="text-rose-800">
                            {reviewSubmission.cheating_violations_count || 0} red flag violation(s)
                            {(reviewSubmission.critical_violations_count || 0) > 0
                              ? ` (${reviewSubmission.critical_violations_count} critical)`
                              : ''}{' '}
                            were logged during this sitting and attached to your submission report.
                            {(reviewSubmission.question_swaps_count || 0) > 0 &&
                              ` ${reviewSubmission.question_swaps_count} question(s) were automatically replaced due to red flags.`}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Teacher General Feedback if any */}
                    {reviewSubmission.teacher_general_feedback && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-1">
                        <div className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-amber-600" />
                          <span>Teacher Feedback & General Remarks:</span>
                        </div>
                        <p className="text-xs text-amber-900 whitespace-pre-line leading-relaxed">
                          {reviewSubmission.teacher_general_feedback}
                        </p>
                        {reviewSubmission.marked_by && (
                          <div className="text-[11px] text-amber-700 pt-1 font-medium">
                            Evaluated by: {reviewSubmission.marked_by}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Question By Question Analysis */}
                    {(reviewSubmission.presented_questions?.length || examObj) && (
                      <div className="space-y-4">
                        <h4 className="text-sm font-bold text-slate-800">Detailed Response Review</h4>

                        {(reviewSubmission.presented_questions?.length
                          ? reviewSubmission.presented_questions
                          : examObj?.questions || []
                        ).map((q, idx) => {
                          const studentAns = reviewSubmission.answers?.[q.question_id] || '(No Answer)';
                          const grading = reviewSubmission.question_scores?.[q.question_id];
                          const isCorrect = grading ? grading.score === q.points : false;

                          return (
                            <div
                              key={q.question_id}
                              className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-700">Question {idx + 1}</span>
                                <span
                                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                                    isCorrect
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : grading && grading.score > 0
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  Score: {grading?.score || 0} / {q.points} pts
                                </span>
                              </div>

                              <p className="text-sm text-slate-800 font-medium">{q.question_text}</p>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                                <div className="bg-white rounded-lg p-2.5 border border-slate-200">
                                  <span className="text-slate-400 block text-[10px] font-semibold uppercase">Your Answer</span>
                                  <span className="font-semibold text-slate-800 mt-0.5 block">
                                    {formatObjectiveAnswerDisplay(q, studentAns)}
                                  </span>
                                </div>
                                <div className="bg-white rounded-lg p-2.5 border border-slate-200">
                                  <span className="text-slate-400 block text-[10px] font-semibold uppercase">Correct Answer / Model</span>
                                  <span className="font-semibold text-emerald-700 mt-0.5 block">
                                    {formatObjectiveAnswerDisplay(q, q.correct_answer)}
                                  </span>
                                </div>
                              </div>

                              {grading?.teacher_feedback && (
                                <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-2 text-xs text-indigo-900">
                                  <span className="font-bold">Faculty Comment: </span>
                                  {grading.teacher_feedback}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="shrink-0 px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-between items-center gap-2 rounded-b-2xl">
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const examObj = exams.find((e) => e.exam_id === reviewSubmission.exam_id);
                  const hideScoreUntilMarked = examObj?.show_results_immediately === false && reviewSubmission.status !== 'marked';
                  if (hideScoreUntilMarked) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-4 py-2 bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-colors cursor-pointer"
                    >
                      <Printer className="w-4 h-4 text-slate-500" />
                      <span>Print Scorecard</span>
                    </button>
                  );
                })()}

                {(() => {
                  const examObj = exams.find((e) => e.exam_id === reviewSubmission.exam_id);
                  if (!examObj || examObj.status === 'closed' || getExamWindowState(examObj).state !== 'open' || examObj.allow_retake === false) return null;
                  const requiresApproval = examObj.require_redo_approval !== false;
                  const redoStatus = reviewSubmission.redo_request_status || 'none';

                  if (!requiresApproval) {
                    return (
                      <button
                        type="button"
                        onClick={() => startExam(examObj, true)}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Retake Exam</span>
                      </button>
                    );
                  }

                  if (redoStatus === 'approved') {
                    return (
                      <button
                        type="button"
                        onClick={() => startExam(examObj, true)}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Start Approved Redo</span>
                      </button>
                    );
                  }

                  if (redoStatus === 'pending') {
                    return (
                      <span className="px-4 py-2 bg-amber-100 text-amber-800 border border-amber-300 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
                        <Clock className="w-4 h-4" />
                        <span>Redo Pending Teacher Approval</span>
                      </span>
                    );
                  }

                  return (
                    <button
                      type="button"
                      onClick={() => handleOpenRedoRequestModal(examObj)}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{redoStatus === 'rejected' ? 'Request Redo Again' : 'Request Redo Exam'}</span>
                    </button>
                  );
                })()}
              </div>

              <button
                type="button"
                onClick={() => setReviewSubmission(null)}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back / Exit Review</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Request Exam Redo Modal */}
      {redoRequestExam && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setRedoRequestExam(null);
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitRedoRequest}
            className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Send className="w-4 h-4 text-indigo-300" />
                <h3 className="text-sm font-bold">Request Exam Redo</h3>
              </div>
              <button
                type="button"
                onClick={() => setRedoRequestExam(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-950">
                <div className="font-bold">{redoRequestExam.title}</div>
                <div className="text-[11px] text-indigo-700 mt-0.5">
                  Subject: {redoRequestExam.subject} · Approval from your teacher is required before you can rewrite this exam.
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Reason for Requesting Redo
                </label>
                <textarea
                  rows={3}
                  value={redoRequestReason}
                  onChange={(e) => setRedoRequestReason(e.target.value)}
                  placeholder="e.g., Network connection dropped during the test, or requesting a second attempt to improve my score..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRedoRequestExam(null)}
                className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Request to Teacher</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pre-Exam Camera, Open Microphone & Fullscreen Readiness Gate */}
      {pendingProctorGate && (() => {
        const gExam = pendingProctorGate.exam;
        const needCam = gExam.require_camera_proctoring !== false;
        const needMic = gExam.require_microphone_proctoring !== false;
        const hasExtendedDisplay = Boolean((window.screen as unknown as { isExtended?: boolean })?.isExtended);
        const canStart =
          !proctorMediaStatus.checking &&
          !hasExtendedDisplay &&
          (!needCam || proctorMediaStatus.cameraActive) &&
          (!needMic || proctorMediaStatus.microphoneActive);

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-bold">Proctored Exam Readiness Check</h3>
                    <p className="text-[11px] text-slate-300 truncate max-w-xs">{gExam.title}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopProctorMedia();
                    setPendingProctorGate(null);
                  }}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {needCam && (
                  <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-slate-800 h-44 sm:h-48">
                    <video
                      ref={gateVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-full h-full object-cover scale-x-[-1]"
                    />
                    {!proctorMediaStatus.cameraActive && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs gap-2 p-4 text-center">
                        <CameraOff className="w-7 h-7 text-rose-400" />
                        <span>
                          {proctorMediaStatus.checking
                            ? 'Requesting camera & microphone permission...'
                            : 'Camera feed required to write this test.'}
                        </span>
                      </div>
                    )}
                    {proctorMediaStatus.cameraActive && (
                      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-600/90 text-white text-[11px] font-bold">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Camera Active</span>
                      </span>
                    )}
                  </div>
                )}

                {needMic && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span className="inline-flex items-center gap-1.5">
                        {proctorMediaStatus.microphoneActive ? (
                          <Mic className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <MicOff className="w-4 h-4 text-rose-600" />
                        )}
                        <span>Open Microphone Monitor</span>
                      </span>
                      <span className={proctorMediaStatus.microphoneActive ? 'text-emerald-700' : 'text-rose-700'}>
                        {proctorMediaStatus.microphoneActive ? 'OPEN & ACTIVE' : 'WAITING FOR PERMISSION'}
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-150 ${
                          micLevel >= 32 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.max(4, micLevel)}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5 space-y-1.5 text-xs text-indigo-950">
                  <div className="font-bold text-indigo-900">Mandatory Zero-Cheat Exam Rules:</div>
                  <ul className="space-y-1 text-[11px] text-indigo-900">
                    <li>• Physical camera must remain unobstructed &amp; ON (virtual cameras, static photos, face absence, or multiple people are flagged).</li>
                    <li>• Microphone must stay OPEN to detect talking, whispering, or coaching audio.</li>
                    <li>• Fullscreen, single-tab &amp; single-monitor lock enforced — switching tabs, opening DevTools, or resizing triggers a red flag.</li>
                    <li>• Copy/paste, right-click, AI auto-fill extensions, drag-drop, and screenshots/printing are blocked.</li>
                    <li>• Any red flag automatically replaces the active question and logs webcam evidence for your teacher.</li>
                  </ul>
                </div>

                {hasExtendedDisplay && (
                  <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 font-semibold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>
                      Secondary / Extended Display Detected: Disconnect all external monitors or projectors and retry before starting this exam.
                    </span>
                  </div>
                )}

                {proctorMediaStatus.errorMessage && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium">
                    {proctorMediaStatus.errorMessage}
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void requestProctoringDevices(gExam)}
                  disabled={proctorMediaStatus.checking}
                  className="px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${proctorMediaStatus.checking ? 'animate-spin' : ''}`} />
                  <span>Retry Camera &amp; Mic</span>
                </button>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      stopProctorMedia();
                      setPendingProctorGate(null);
                    }}
                    className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={() =>
                      void launchActiveExamSession(
                        pendingProctorGate.preparedExam,
                        pendingProctorGate.savedDraft,
                        true
                      )
                    }
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Enter Fullscreen &amp; Begin Exam</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
