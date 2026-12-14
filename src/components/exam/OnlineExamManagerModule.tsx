import React, { useState, useEffect } from 'react';
import {
  Laptop,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  Clock,
  Award,
  AlertCircle,
  FileCheck,
  Filter,
  Send,
  HelpCircle,
  BarChart2,
  X,
  Printer,
  Sparkles,
  Upload,
  FileText,
  FileUp,
  Loader2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Copy,
  Users,
  BarChart3,
  CalendarClock,
  Shuffle,
  EyeOff,
  Play,
  Square,
  ShieldAlert,
  ShieldCheck,
  Camera,
  Mic,
  Maximize2,
  RefreshCw,
} from 'lucide-react';
import {
  dbStore,
  canAutoMarkShortAnswer,
  formatObjectiveAnswerDisplay,
  isObjectiveAnswerCorrect,
  normalizeQuestionCorrectAnswer,
  resolveObjectiveOptionIndex,
} from '../../services/dbStore';
import {
  parseExamDocumentFile,
  parseExamTextToQuestions,
  ParsedExamDocumentResult,
} from '../../services/examDocumentParser';
import { exportCbtExamResultsCsv } from '../../services/resultsSpreadsheetExport';
import { logResultDownloadEvent } from '../../services/auditLogger';
import type { SyllabusToTestEditorDraft } from './SyllabusToTestModal';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const SyllabusToTestModal = lazyWithRetry(
  () => import('./SyllabusToTestModal').then((m) => ({ default: m.SyllabusToTestModal })),
  { moduleName: 'Syllabus Test Generator' }
);
import {
  OnlineExam,
  OnlineExamQuestion,
  OnlineExamSubmission,
  QuestionType,
  SchoolClass,
  SubjectDefinition,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import { YearTermSelector } from '../common/YearTermSelector';

interface OnlineExamManagerModuleProps {
  userRole: 'admin' | 'teacher' | 'student' | 'parent';
  assignedClassIds?: number[];
  currentUserName?: string;
}

const toDateTimeLocalInputValue = (val?: string): string => {
  if (!val) return '';
  const trimmed = val.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) return trimmed.slice(0, 16);
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return `${trimmed}T08:00`;
  return trimmed.slice(0, 16);
};

const formatScheduleShort = (val?: string): string => {
  if (!val) return '';
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(val.trim()) ? `${val.trim()}T00:00` : val.trim();
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return val;
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const OnlineExamManagerModule: React.FC<OnlineExamManagerModuleProps> = ({
  userRole,
  assignedClassIds = [],
  currentUserName = 'Faculty Instructor',
}) => {
  const { teacherProfile, currentUser, currentRole } = useAuth();
  const [exams, setExams] = useState<OnlineExam[]>(() => dbStore.getOnlineExams());
  const [allClasses, setAllClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const [subjects, setSubjects] = useState<SubjectDefinition[]>(() => dbStore.getSubjects());
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');
  const lastActiveTermRef = React.useRef<string>(dbStore.getCurrentTerm());
  const [selectedTermFilter, setSelectedTermFilter] = useState<string>(() => dbStore.getCurrentTerm());
  const [notification, setNotification] = useState<string | null>(null);

  const classes = React.useMemo(() => {
    if (userRole === 'teacher') {
      if (teacherProfile) return dbStore.getTeacherClasses(teacherProfile.teacher_id);
      if (assignedClassIds.length > 0) return allClasses.filter((c) => assignedClassIds.includes(c.class_id));
      return [];
    }
    return allClasses;
  }, [allClasses, userRole, teacherProfile, assignedClassIds]);

  // Modal states
  const [showEditorModal, setShowEditorModal] = useState<boolean>(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [examToDelete, setExamToDelete] = useState<OnlineExam | null>(null);
  const [printableExamPaper, setPrintableExamPaper] = useState<{ exam: OnlineExam; showAnswers: boolean } | null>(null);

  // Form states for exam editor
  const [formTitle, setFormTitle] = useState('');
  const [formSubject, setFormSubject] = useState('');
  const [formClassId, setFormClassId] = useState<number>(classes[0]?.class_id || 1);
  const [formTerm, setFormTerm] = useState<string>(() => dbStore.getCurrentTerm());
  const [formDuration, setFormDuration] = useState<number>(30);
  const [formPassingScore, setFormPassingScore] = useState<number>(50);
  const [formInstructions, setFormInstructions] = useState('');
  const [formStatus, setFormStatus] = useState<'draft' | 'published' | 'closed'>('published');
  const [formStartDate, setFormStartDate] = useState<string>('');
  const [formEndDate, setFormEndDate] = useState<string>('');
  const [formAllowRetake, setFormAllowRetake] = useState<boolean>(true);
  const [formRequireRedoApproval, setFormRequireRedoApproval] = useState<boolean>(true);
  const [formShuffleQuestions, setFormShuffleQuestions] = useState<boolean>(false);
  const [formShuffleOptions, setFormShuffleOptions] = useState<boolean>(false);
  const [formShowResultsImmediately, setFormShowResultsImmediately] = useState<boolean>(true);
  const [formProctoringEnabled, setFormProctoringEnabled] = useState<boolean>(true);
  const [formRequireCameraProctoring, setFormRequireCameraProctoring] = useState<boolean>(true);
  const [formRequireMicrophoneProctoring, setFormRequireMicrophoneProctoring] = useState<boolean>(true);
  const [formEnforceFullscreen, setFormEnforceFullscreen] = useState<boolean>(true);
  const [formChangeQuestionOnRedFlag, setFormChangeQuestionOnRedFlag] = useState<boolean>(true);
  const [formMaxCheatingWarnings, setFormMaxCheatingWarnings] = useState<number>(3);
  const [formAutoSubmitOnCheating, setFormAutoSubmitOnCheating] = useState<boolean>(true);
  const [formQuestions, setFormQuestions] = useState<OnlineExamQuestion[]>([]);

  // Submissions & Marking state
  const [selectedExamForMarking, setSelectedExamForMarking] = useState<OnlineExam | null>(null);
  const [markingSubView, setMarkingSubView] = useState<'submissions' | 'missing' | 'analytics'>('submissions');
  const [integrityFilter, setIntegrityFilter] = useState<'all' | 'flagged' | 'warning' | 'clean'>('all');
  const [submissions, setSubmissions] = useState<OnlineExamSubmission[]>([]);
  const [markingSubmission, setMarkingSubmission] = useState<OnlineExamSubmission | null>(null);
  const [manualScores, setManualScores] = useState<Record<string, number>>({});
  const [questionFeedbacks, setQuestionFeedbacks] = useState<Record<string, string>>({});
  const [generalFeedback, setGeneralFeedback] = useState<string>('');
  const [commitToGradebook, setCommitToGradebook] = useState<boolean>(true);
  const [confirmResitSubmissionId, setConfirmResitSubmissionId] = useState<string | null>(null);
  const [confirmResetInModal, setConfirmResetInModal] = useState<boolean>(false);
  const [redoTeacherNotes, setRedoTeacherNotes] = useState<Record<string, string>>({});

  // Word / PDF Import Converter state
  const [showDocImportModal, setShowDocImportModal] = useState<boolean>(false);
  const [showSyllabusToTestModal, setShowSyllabusToTestModal] = useState<boolean>(false);
  const [docImportMode, setDocImportMode] = useState<'new' | 'append_to_editor'>('new');
  const [isParsingDoc, setIsParsingDoc] = useState<boolean>(false);
  const [docImportError, setDocImportError] = useState<string | null>(null);
  const [docFileName, setDocFileName] = useState<string>('');
  const [docPasteText, setDocPasteText] = useState<string>('');
  const [parsedDoc, setParsedDoc] = useState<ParsedExamDocumentResult | null>(null);
  const [importTitle, setImportTitle] = useState<string>('');
  const [importSubject, setImportSubject] = useState<string>('');
  const [importClassId, setImportClassId] = useState<number>(classes[0]?.class_id || 1);
  const [importDuration, setImportDuration] = useState<number>(30);
  const [importPassing, setImportPassing] = useState<number>(50);
  const [importAllowRetake, setImportAllowRetake] = useState<boolean>(true);
  const [importRequireRedoApproval, setImportRequireRedoApproval] = useState<boolean>(true);
  const [importQuestions, setImportQuestions] = useState<OnlineExamQuestion[]>([]);

  // Extract Online Exam Marks to Report Modal state
  const [extractModalExam, setExtractModalExam] = useState<OnlineExam | null>(null);
  const [extractTerm, setExtractTerm] = useState<string>(() => dbStore.getCurrentTerm());
  const [extractRenamedTest, setExtractRenamedTest] = useState<string>('');
  const [extractAlsoRenameExam, setExtractAlsoRenameExam] = useState<boolean>(false);
  const [extractTargetMode, setExtractTargetMode] = useState<'new_custom' | 'existing'>('new_custom');
  const [extractTargetColumnId, setExtractTargetColumnId] = useState<string>('');
  const [extractColumnCategory, setExtractColumnCategory] = useState<'ca' | 'end_of_term'>('ca');
  const [extractScaleMode, setExtractScaleMode] = useState<'keep_exam_max' | 'fit_target_max' | 'percentage_100'>('keep_exam_max');
  const [extractCustomMax, setExtractCustomMax] = useState<number>(20);
  const [extractAddToReportCard, setExtractAddToReportCard] = useState<boolean>(true);
  const [extractMarkMissingDns, setExtractMarkMissingDns] = useState<boolean>(false);
  const [extractSelectedStudentIds, setExtractSelectedStudentIds] = useState<number[]>([]);
  const [extractError, setExtractError] = useState<string | null>(null);

  const refreshData = () => {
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
    setAllClasses(dbStore.getClasses());
    setSubjects(dbStore.getSubjects());
    if (selectedExamForMarking) {
      const latestExam = dbStore.getOnlineExamById(selectedExamForMarking.exam_id);
      if (latestExam) {
        setSelectedExamForMarking(latestExam);
      }
      setSubmissions(dbStore.getOnlineExamSubmissions(selectedExamForMarking.exam_id));
    }
  };

  useEffect(() => {
    const unsub = dbStore.subscribe(refreshData);
    return () => unsub();
  }, [selectedExamForMarking]);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  // Filter exams by teacher division/classes, class filter, and term filter
  const visibleExams = exams.filter((e) => {
    if (userRole === 'teacher') {
      const allowedSet = new Set(classes.map((c) => c.class_id));
      if (!allowedSet.has(e.class_id)) return false;
    }
    if (selectedClassFilter !== 'all') {
      if (e.class_id !== Number(selectedClassFilter)) return false;
    }
    if (selectedTermFilter !== 'all') {
      const examTerm = e.term || dbStore.getCurrentTerm();
      if (dbStore.normalizeTermKey(examTerm) !== dbStore.normalizeTermKey(selectedTermFilter)) {
        return false;
      }
    }
    return true;
  });

  // Open modal to create a new exam
  const handleOpenCreateExam = () => {
    setEditingExamId(null);
    setFormTitle('');
    setFormSubject(subjects[0]?.name || 'MATHEMATICS');
    setFormClassId(classes[0]?.class_id || 1);
    setFormTerm(
      selectedTermFilter !== 'all' ? selectedTermFilter : dbStore.getCurrentTerm()
    );
    setFormDuration(30);
    setFormPassingScore(50);
    setFormInstructions(
      '1. Read each question carefully before answering.\n2. Timed assessment; answer all questions before time expires.\n3. Results are processed instantly for objective questions.'
    );
    setFormStatus('published');
    setFormStartDate('');
    setFormEndDate('');
    setFormAllowRetake(true);
    setFormRequireRedoApproval(true);
    setFormShuffleQuestions(false);
    setFormShuffleOptions(false);
    setFormShowResultsImmediately(true);
    setFormProctoringEnabled(true);
    setFormRequireCameraProctoring(true);
    setFormRequireMicrophoneProctoring(true);
    setFormEnforceFullscreen(true);
    setFormChangeQuestionOnRedFlag(true);
    setFormMaxCheatingWarnings(3);
    setFormAutoSubmitOnCheating(true);
    setFormQuestions([
      {
        question_id: `q_${Date.now()}_1`,
        question_text: '',
        question_type: 'multiple_choice',
        points: 5,
        options: ['', '', '', ''],
        correct_answer: '',
        explanation: '',
      },
    ]);
    setShowEditorModal(true);
  };

  // Open modal to edit existing exam
  const handleOpenEditExam = (exam: OnlineExam) => {
    setEditingExamId(exam.exam_id);
    setFormTitle(exam.title);
    setFormSubject(exam.subject);
    setFormClassId(exam.class_id);
    setFormTerm(exam.term || dbStore.getCurrentTerm());
    setFormDuration(exam.duration_minutes);
    setFormPassingScore(exam.passing_percentage);
    setFormInstructions(exam.instructions);
    setFormStatus(exam.status);
    setFormStartDate(toDateTimeLocalInputValue(exam.start_date));
    setFormEndDate(exam.end_date ? toDateTimeLocalInputValue(exam.end_date) : '');
    setFormAllowRetake(exam.allow_retake !== false);
    setFormRequireRedoApproval(exam.require_redo_approval !== false);
    setFormShuffleQuestions(Boolean(exam.shuffle_questions));
    setFormShuffleOptions(Boolean(exam.shuffle_options));
    setFormShowResultsImmediately(exam.show_results_immediately !== false);
    setFormProctoringEnabled(exam.proctoring_enabled !== false);
    setFormRequireCameraProctoring(exam.require_camera_proctoring !== false);
    setFormRequireMicrophoneProctoring(exam.require_microphone_proctoring !== false);
    setFormEnforceFullscreen(exam.enforce_fullscreen !== false);
    setFormChangeQuestionOnRedFlag(exam.change_question_on_red_flag !== false);
    setFormMaxCheatingWarnings(Math.max(1, Number(exam.max_cheating_warnings) || 3));
    setFormAutoSubmitOnCheating(exam.auto_submit_on_cheating !== false);
    const cloned: OnlineExamQuestion[] = JSON.parse(JSON.stringify(exam.questions || []));
    setFormQuestions(
      cloned.map((q) => {
        const norm = normalizeQuestionCorrectAnswer(q);
        if (norm.question_type === 'multiple_choice') {
          const opts = [...(norm.options || [])];
          while (opts.length < 4) opts.push('');
          return { ...norm, options: opts.slice(0, 4) };
        }
        return norm;
      })
    );
    setShowEditorModal(true);
  };

  // Word / PDF Import Handlers
  const handleOpenDocImportModal = (mode: 'new' | 'append_to_editor' = 'new') => {
    setDocImportMode(mode);
    setDocImportError(null);
    setDocFileName('');
    setDocPasteText('');
    setParsedDoc(null);
    setImportTitle('');
    setImportSubject(subjects[0]?.name || 'MATHEMATICS');
    setImportClassId(classes[0]?.class_id || 1);
    setImportDuration(30);
    setImportPassing(50);
    setImportAllowRetake(true);
    setImportRequireRedoApproval(true);
    setImportQuestions([]);
    setShowDocImportModal(true);
  };

  const applyParsedDocResult = (result: ParsedExamDocumentResult) => {
    setParsedDoc(result);
    setDocPasteText(result.rawText);
    setImportTitle(result.title || 'Imported Online Test');
    if (result.subject && subjects.some((s) => s.name.toUpperCase() === result.subject!.toUpperCase())) {
      const matched = subjects.find((s) => s.name.toUpperCase() === result.subject!.toUpperCase());
      setImportSubject(matched?.name || result.subject);
    } else {
      setImportSubject(subjects[0]?.name || 'MATHEMATICS');
    }
    setImportDuration(result.durationMinutes || 30);
    setImportPassing(result.passingPercentage || 50);
    setImportQuestions(result.questions.map(normalizeQuestionCorrectAnswer));
  };

  const handleDocFileChange = async (file: File | undefined | null) => {
    if (!file) return;
    setIsParsingDoc(true);
    setDocImportError(null);
    setDocFileName(file.name);
    try {
      const subjectNames = subjects.map((s) => s.name);
      const parsed = await parseExamDocumentFile(file, subjectNames);
      applyParsedDocResult(parsed);
    } catch (err: any) {
      setDocImportError(err?.message || 'Could not extract questions from this document.');
      setParsedDoc(null);
      setImportQuestions([]);
    } finally {
      setIsParsingDoc(false);
    }
  };

  const handleParsePastedDocText = () => {
    if (!docPasteText.trim()) {
      setDocImportError('Please paste exam questions or upload a Word (.docx) / PDF (.pdf) file first.');
      return;
    }
    setDocImportError(null);
    const lines = docPasteText
      .split(/\r?\n/)
      .map((l) => ({ text: l.trim() }))
      .filter((l) => l.text.length > 0);
    const parsed = parseExamTextToQuestions(
      lines,
      docFileName || 'Pasted Test Document',
      subjects.map((s) => s.name)
    );
    applyParsedDocResult(parsed);
  };

  const handleDownloadSampleTemplate = () => {
    const sample = [
      'Form 2 Mathematics Mid-Term Assessment',
      'Subject: MATHEMATICS',
      'Duration: 40 minutes',
      'Pass Mark: 50%',
      '',
      '1. What is the value of 15 + 27? (5 marks)',
      'A) 32',
      'B) 42',
      'C) 44',
      'D) 52',
      'Answer: B',
      '',
      '2. Solve for x: 3x = 18 [5 marks]',
      'A) 4   B) 5   C) 6   D) 9',
      'Answer: C',
      '',
      '3. A prime number has exactly two factors: 1 and itself. (True/False) [5 marks]',
      'Answer: True',
      '',
      '4. Explain how to find the perimeter of a rectangle. [10 marks]',
      'Answer: Add twice the length and twice the width: P = 2(L + W).',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-online-test-format.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendImportedToEditor = () => {
    if (importQuestions.length === 0) {
      setDocImportError('No questions were detected to import.');
      return;
    }

    const paddedQuestions = importQuestions.map((q) => {
      if (q.question_type === 'multiple_choice') {
        const opts = [...(q.options || [])];
        while (opts.length < 4) opts.push('');
        return { ...q, options: opts.slice(0, 4) };
      }
      return q;
    });

    if (docImportMode === 'append_to_editor' && showEditorModal) {
      setFormQuestions((prev) => [
        ...prev.filter((q) => q.question_text.trim() !== ''),
        ...paddedQuestions,
      ]);
      setShowDocImportModal(false);
      showToast(`Added ${paddedQuestions.length} question(s) from document into the exam editor.`);
      return;
    }

    setEditingExamId(null);
    setFormTitle(importTitle.trim() || 'Imported Online Assessment');
    setFormSubject(importSubject || subjects[0]?.name || 'MATHEMATICS');
    setFormClassId(Number(importClassId) || classes[0]?.class_id || 1);
    setFormTerm(selectedTermFilter !== 'all' ? selectedTermFilter : dbStore.getCurrentTerm());
    setFormDuration(Number(importDuration) || 30);
    setFormPassingScore(Number(importPassing) || 50);
    setFormInstructions(
      parsedDoc?.instructions ||
        '1. Read each question carefully before answering.\n2. Timed assessment; answer all questions before time expires.\n3. Results are processed instantly for objective questions.'
    );
    setFormStatus('published');
    setFormStartDate('');
    setFormEndDate('');
    setFormAllowRetake(importAllowRetake);
    setFormRequireRedoApproval(importRequireRedoApproval);
    setFormShuffleQuestions(false);
    setFormShuffleOptions(false);
    setFormShowResultsImmediately(true);
    setFormQuestions(paddedQuestions);
    setShowDocImportModal(false);
    setShowEditorModal(true);
    showToast(`Loaded ${paddedQuestions.length} converted questions into the editor. Review and click Save.`);
  };

  const handlePublishImportedExam = () => {
    if (!importTitle.trim()) {
      setDocImportError('Please provide a title for the converted online test.');
      return;
    }
    if (importQuestions.length === 0) {
      setDocImportError('No questions found to publish.');
      return;
    }

    for (let i = 0; i < importQuestions.length; i++) {
      const q = importQuestions[i];
      if (!q.question_text.trim()) {
        setDocImportError(`Question #${i + 1} text is empty.`);
        return;
      }
      if (q.question_type === 'multiple_choice') {
        const nonEmptyOpts = (q.options || []).map((o) => o.trim()).filter(Boolean);
        if (nonEmptyOpts.length < 2) {
          setDocImportError(`Question #${i + 1} needs at least 2 options.`);
          return;
        }
        const matchedIdx = resolveObjectiveOptionIndex(nonEmptyOpts, q.correct_answer);
        if (matchedIdx === -1) {
          setDocImportError(
            `Question #${i + 1} does not have a correct answer selected yet. Select the correct option below or click "Open in Question Editor".`
          );
          return;
        }
      }
    }

    const cleanedQuestions = importQuestions.map((q) => {
      if (q.question_type === 'multiple_choice') {
        const cleanedOpts = (q.options || []).map((o) => o.trim()).filter(Boolean);
        return normalizeQuestionCorrectAnswer({ ...q, options: cleanedOpts });
      }
      return normalizeQuestionCorrectAnswer(q);
    });

    const saved = dbStore.saveOnlineExam({
      title: importTitle.trim(),
      subject: importSubject || subjects[0]?.name || 'MATHEMATICS',
      class_id: Number(importClassId) || classes[0]?.class_id || 1,
      term: selectedTermFilter !== 'all' ? selectedTermFilter : dbStore.getCurrentTerm(),
      duration_minutes: Number(importDuration) || 30,
      passing_percentage: Number(importPassing) || 50,
      instructions:
        parsedDoc?.instructions ||
        '1. Read each question carefully before answering.\n2. Timed assessment; answer all questions before time expires.',
      status: 'published',
      allow_retake: importAllowRetake,
      require_redo_approval: importRequireRedoApproval,
      created_by: currentUserName,
      questions: cleanedQuestions,
    });

    setShowDocImportModal(false);
    refreshData();
    showToast(`Converted & published "${saved.title}" with ${saved.questions.length} questions (${saved.total_marks} Marks).`);
  };

  // Add question to editor
  const handleAddQuestion = (type: QuestionType) => {
    const newQ: OnlineExamQuestion = {
      question_id: `q_${Date.now()}_${formQuestions.length + 1}`,
      question_text: '',
      question_type: type,
      points: type === 'short_answer' ? 10 : 5,
      options: type === 'multiple_choice' ? ['', '', '', ''] : (type === 'true_false' ? ['True', 'False'] : undefined),
      correct_answer: type === 'true_false' ? 'True' : '',
      explanation: '',
    };
    setFormQuestions([...formQuestions, newQ]);
  };

  const handleUpdateQuestion = (index: number, updates: Partial<OnlineExamQuestion>) => {
    const updated = [...formQuestions];
    updated[index] = { ...updated[index], ...updates };
    setFormQuestions(updated);
  };

  const handleRemoveQuestion = (index: number) => {
    if (formQuestions.length <= 1) {
      showToast('Exam must have at least one question.');
      return;
    }
    const updated = formQuestions.filter((_, i) => i !== index);
    setFormQuestions(updated);
  };

  // Save Exam
  const handleSaveExam = () => {
    if (!formTitle.trim()) {
      showToast('Please enter an exam title.');
      return;
    }
    if (!formSubject) {
      showToast('Please select a subject.');
      return;
    }
    if (formQuestions.length === 0) {
      showToast('Please add at least one question.');
      return;
    }

    // Validate questions
    for (let i = 0; i < formQuestions.length; i++) {
      const q = formQuestions[i];
      if (!q.question_text.trim()) {
        showToast(`Question #${i + 1} text is empty.`);
        return;
      }
      if (q.question_type === 'multiple_choice') {
        const nonEmptyOpts = (q.options || []).map((opt) => opt.trim()).filter(Boolean);
        if (nonEmptyOpts.length < 2) {
          showToast(`Question #${i + 1}: Please provide at least 2 multiple choice options.`);
          return;
        }
        const matchedIdx = resolveObjectiveOptionIndex(nonEmptyOpts, q.correct_answer);
        if (matchedIdx === -1) {
          showToast(`Question #${i + 1}: Click the circle next to the correct option (A, B, C, or D) to set the right answer.`);
          return;
        }
      }
      if (q.question_type === 'true_false' && !q.correct_answer.trim()) {
        showToast(`Question #${i + 1}: Please choose True or False as the correct answer.`);
        return;
      }
    }

    const sanitizedQuestions = formQuestions.map((q) => {
      if (q.question_type === 'multiple_choice') {
        const nonEmptyOpts = (q.options || []).map((opt) => opt.trim()).filter(Boolean);
        return normalizeQuestionCorrectAnswer({ ...q, options: nonEmptyOpts });
      }
      return normalizeQuestionCorrectAnswer(q);
    });

    if (formStartDate && formEndDate && new Date(formEndDate).getTime() <= new Date(formStartDate).getTime()) {
      showToast('Closing Date & Time must be after Start Date & Time.');
      return;
    }

    const saved = dbStore.saveOnlineExam({
      exam_id: editingExamId || undefined,
      title: formTitle.trim(),
      subject: formSubject,
      class_id: Number(formClassId),
      term: formTerm || dbStore.getCurrentTerm(),
      duration_minutes: Number(formDuration) || 30,
      passing_percentage: Number(formPassingScore) || 50,
      instructions: formInstructions.trim(),
      status: formStatus,
      start_date: formStartDate.trim() || undefined,
      end_date: formEndDate.trim() || undefined,
      allow_retake: formAllowRetake,
      require_redo_approval: formRequireRedoApproval,
      shuffle_questions: formShuffleQuestions,
      shuffle_options: formShuffleOptions,
      show_results_immediately: formShowResultsImmediately,
      proctoring_enabled: formProctoringEnabled,
      require_camera_proctoring: formProctoringEnabled && formRequireCameraProctoring,
      require_microphone_proctoring: formProctoringEnabled && formRequireMicrophoneProctoring,
      enforce_fullscreen: formProctoringEnabled && formEnforceFullscreen,
      change_question_on_red_flag: formProctoringEnabled && formChangeQuestionOnRedFlag,
      max_cheating_warnings: Math.max(1, Number(formMaxCheatingWarnings) || 3),
      auto_submit_on_cheating: formAutoSubmitOnCheating,
      created_by: currentUserName,
      questions: sanitizedQuestions,
    });

    setShowEditorModal(false);
    refreshData();
    showToast(`Successfully saved exam: "${saved.title}" with ${saved.questions.length} questions (${saved.total_marks} Marks)`);
  };

  const handleDeleteExam = (exam: OnlineExam) => {
    setExamToDelete(exam);
  };

  const handleConfirmDeleteExam = () => {
    if (!examToDelete) return;
    dbStore.deleteOnlineExam(examToDelete.exam_id);
    if (selectedExamForMarking?.exam_id === examToDelete.exam_id) {
      setSelectedExamForMarking(null);
    }
    const deletedTitle = examToDelete.title;
    setExamToDelete(null);
    refreshData();
    showToast(`Deleted exam: ${deletedTitle}`);
  };

  const handleDuplicateExam = (exam: OnlineExam) => {
    const copy = dbStore.duplicateOnlineExam(exam.exam_id, currentUserName);
    if (!copy) return;
    refreshData();
    showToast(`Duplicated "${exam.title}" as draft "${copy.title}".`);
  };

  const handleToggleExamStatus = (exam: OnlineExam) => {
    const nextStatus: 'published' | 'closed' = exam.status === 'published' ? 'closed' : 'published';
    const updated = dbStore.setOnlineExamStatus(exam.exam_id, nextStatus);
    if (!updated) return;
    refreshData();
    showToast(
      nextStatus === 'published'
        ? `"${exam.title}" is now Published — learners can sit this exam.`
        : `"${exam.title}" is now Closed — no new sittings allowed.`
    );
  };

  // Open Marking Suite for an exam
  const handleOpenMarking = (exam: OnlineExam) => {
    setSelectedExamForMarking(exam);
    setMarkingSubView('submissions');
    const subs = dbStore.getOnlineExamSubmissions(exam.exam_id);
    setSubmissions(subs);
  };

  const handleRegradeObjectiveSubmissions = () => {
    if (!selectedExamForMarking) return;
    const count = dbStore.regradeExamSubmissions(selectedExamForMarking.exam_id);
    refreshData();
    showToast(
      count > 0
        ? `Re-graded objective questions across ${count} candidate ${count === 1 ? 'submission' : 'submissions'} using the current answer key.`
        : 'No submissions found to re-grade.'
    );
  };

  const handleAllowPupilResit = (sub: OnlineExamSubmission) => {
    const removed = dbStore.resetOnlineExamSubmission(sub.submission_id);
    setConfirmResitSubmissionId(null);
    setConfirmResetInModal(false);
    if (markingSubmission?.submission_id === sub.submission_id) {
      setMarkingSubmission(null);
    }
    if (!removed) return;
    refreshData();
    const targetExam = exams.find((e) => e.exam_id === removed.exam_id) || selectedExamForMarking;
    const isClosed = targetExam?.status === 'closed';
    showToast(
      `Answers reset for ${removed.student_name} (${removed.admission_no}). They can now rewrite the test` +
        (isClosed ? ' (Note: change exam status from Closed to Published so they can start it).' : '.')
    );
  };

  const handleReviewRedoRequest = (sub: OnlineExamSubmission, decision: 'approved' | 'rejected') => {
    const note = redoTeacherNotes[sub.submission_id] || '';
    const updated = dbStore.reviewOnlineExamRedoRequest({
      submissionId: sub.submission_id,
      decision,
      reviewedBy: currentUserName,
      teacherNote: note,
    });
    if (!updated) return;
    setRedoTeacherNotes((prev) => {
      const next = { ...prev };
      delete next[sub.submission_id];
      return next;
    });
    refreshData();
    const targetExam = exams.find((e) => e.exam_id === updated.exam_id) || selectedExamForMarking;
    const isClosed = targetExam?.status === 'closed';
    showToast(
      decision === 'approved'
        ? `Approved redo request for ${updated.student_name}. They can now rewrite the exam` +
            (isClosed ? ' (change exam status from Closed to Published so they can start).' : '.')
        : `Declined redo request for ${updated.student_name}.`
    );
  };

  // Open Candidate Marking Modal
  const handleStartMarkingCandidate = (sub: OnlineExamSubmission) => {
    setConfirmResetInModal(false);
    setMarkingSubmission(sub);
    const initialScores: Record<string, number> = {};
    const initialFeedbacks: Record<string, string> = {};

    const candidateQuestions = sub.presented_questions?.length
      ? sub.presented_questions
      : selectedExamForMarking?.questions || [];

    candidateQuestions.forEach((q) => {
      const detail = sub.question_scores?.[q.question_id];
      initialScores[q.question_id] = detail ? detail.score : 0;
      initialFeedbacks[q.question_id] = detail?.teacher_feedback || '';
    });

    setManualScores(initialScores);
    setQuestionFeedbacks(initialFeedbacks);
    setGeneralFeedback(sub.teacher_general_feedback || 'Candidate demonstrated sound understanding of tested topics.');
    setCommitToGradebook(true);
  };

  // Save manual scores and finalize
  const handleSaveCandidateMarking = () => {
    if (!markingSubmission || !selectedExamForMarking) return;

    const candidateQuestions = markingSubmission.presented_questions?.length
      ? markingSubmission.presented_questions
      : selectedExamForMarking.questions;

    // Save individual question scores
    candidateQuestions.forEach((q) => {
      const score = manualScores[q.question_id] !== undefined ? manualScores[q.question_id] : 0;
      const feedback = questionFeedbacks[q.question_id] || '';
      dbStore.gradeSubmissionQuestion(markingSubmission.submission_id, q.question_id, score, feedback);
    });

    // Finalize marking & commit to official continuous assessment if checked
    const updated = dbStore.finalizeSubmissionMarking(
      markingSubmission.submission_id,
      currentUserName,
      generalFeedback,
      commitToGradebook
    );

    setMarkingSubmission(null);
    refreshData();
    showToast(
      `Marking finalized for ${updated?.student_name || 'student'}! Score: ${updated?.total_score}/${selectedExamForMarking.total_marks} (${updated?.percentage}%).` +
        (commitToGradebook ? ' Recorded into official gradebook.' : '')
    );
  };

  const handleOpenExtractModal = (exam: OnlineExam) => {
    const defaultTerm = exam.term || dbStore.getCurrentTerm();
    const termCols = dbStore.getAssessmentColumns(defaultTerm);
    const examSubs = dbStore.getOnlineExamSubmissions(exam.exam_id);
    const titleUpper = exam.title.trim().toUpperCase();
    const isEndTitle = titleUpper.includes('END OF TERM') || titleUpper.includes('FINAL EXAM');

    setExtractModalExam(exam);
    setExtractTerm(defaultTerm);
    setExtractRenamedTest(titleUpper);
    setExtractAlsoRenameExam(false);
    setExtractTargetMode('new_custom');
    setExtractTargetColumnId(termCols[0]?.id || '');
    setExtractColumnCategory(isEndTitle ? 'end_of_term' : 'ca');
    setExtractScaleMode('keep_exam_max');
    setExtractCustomMax(Math.max(1, Number(exam.total_marks) || 20));
    setExtractAddToReportCard(true);
    setExtractMarkMissingDns(false);
    setExtractSelectedStudentIds(examSubs.map((s) => s.student_id));
    setExtractError(null);
  };

  const handleConfirmExtractMarks = () => {
    if (!extractModalExam) return;
    if (!extractRenamedTest.trim()) {
      setExtractError('Please enter the test name to appear on the report card.');
      return;
    }

    const examSubs = dbStore.getOnlineExamSubmissions(extractModalExam.exam_id);
    if (extractSelectedStudentIds.length === 0 && !extractMarkMissingDns) {
      setExtractError(
        examSubs.length === 0
          ? 'No candidates have submitted this online test yet. Wait for learners to submit or check "Mark non-submitting learners as DNS".'
          : 'Please select at least one candidate to extract marks.'
      );
      return;
    }

    const res = dbStore.extractOnlineExamMarksToReport({
      examId: extractModalExam.exam_id,
      term: extractTerm,
      renamedTestLabel: extractRenamedTest.trim(),
      alsoRenameOnlineExam: extractAlsoRenameExam,
      targetColumnMode: extractTargetMode,
      targetColumnId: extractTargetColumnId,
      columnCategory: extractColumnCategory,
      scaleMode: extractScaleMode,
      customMaxMarks: extractCustomMax,
      addColumnToReportCard: extractAddToReportCard,
      markMissingAsDns: extractMarkMissingDns,
      selectedStudentIds: extractSelectedStudentIds,
    });

    if (!res.success) {
      setExtractError(res.error || 'Could not extract marks to report.');
      return;
    }

    setExtractModalExam(null);
    refreshData();
    showToast(
      `Extracted ${res.extractedCount} mark(s)${
        res.dnsCount > 0 ? ` and marked ${res.dnsCount} non-submitter(s) as DNS` : ''
      } into "${res.column?.label}" (Max ${res.column?.max_marks}) for ${res.term} Report Card.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-semibold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notification}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-emerald-600 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main CBT Header Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 rounded-xl p-5 text-white shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="p-1.5 bg-indigo-500/20 rounded-md border border-indigo-400/30">
              <Laptop className="w-5 h-5 text-indigo-300" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">
              Computer-Based Testing (CBT) &amp; Automated Marking Suite
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight">Online Examinations Management</h2>
          <p className="text-xs text-indigo-200/80 mt-1 max-w-2xl">
            Author interactive online exams with multiple choice, true/false, and open reasoning questions. Learners sit examinations digitally with a live timer, while objective questions auto-mark instantly and scores seamlessly commit to the official terminal gradebook.
          </p>
        </div>

        {(userRole === 'admin' || userRole === 'teacher') && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSyllabusToTestModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-all shadow-sm shrink-0 cursor-pointer whitespace-nowrap"
              title="Upload any syllabus document (PDF, Word, Text) or pick a CDC syllabus to create an editable CBT test"
            >
              <Sparkles className="w-4 h-4" />
              <span>Create Test from Syllabus</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenDocImportModal('new')}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-lg transition-all shadow-sm shrink-0 cursor-pointer whitespace-nowrap"
            >
              <FileUp className="w-4 h-4" />
              <span>Upload Word / PDF Test</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCreateExam}
              className="flex items-center gap-2 px-4 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs rounded-lg transition-all shadow-sm shrink-0 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Author New CBT Exam</span>
            </button>
          </div>
        )}
      </div>

      {/* View Toggle / Breadcrumb when marking an exam */}
      {selectedExamForMarking ? (() => {
        const nonSubmitters = dbStore.getNonSubmittingStudentsForExam(selectedExamForMarking.exam_id);
        const totalSubs = submissions.length;
        const pctList = submissions.map((s) => Number(s.percentage) || 0).sort((a, b) => a - b);
        const meanPct = totalSubs > 0 ? Math.round((pctList.reduce((a, b) => a + b, 0) / totalSubs) * 10) / 10 : 0;
        const medianPct =
          totalSubs === 0
            ? 0
            : totalSubs % 2 === 1
            ? pctList[Math.floor(totalSubs / 2)]
            : Math.round(((pctList[totalSubs / 2 - 1] + pctList[totalSubs / 2]) / 2) * 10) / 10;
        const highestPct = totalSubs > 0 ? pctList[totalSubs - 1] : 0;
        const lowestPct = totalSubs > 0 ? pctList[0] : 0;
        const passCount = submissions.filter((s) => s.percentage >= selectedExamForMarking.passing_percentage).length;
        const passRatePct = totalSubs > 0 ? Math.round((passCount / totalSubs) * 100) : 0;
        const avgTimeSec =
          totalSubs > 0
            ? Math.round(submissions.reduce((sum, s) => sum + (Number(s.time_spent_seconds) || 0), 0) / totalSubs)
            : 0;

        return (
        <div className="space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
            <div className="flex items-start sm:items-center gap-3">
              <button
                onClick={() => setSelectedExamForMarking(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
              >
                &larr; Back to Exams
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{selectedExamForMarking.title}</h3>
                  <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-mono text-[10px] rounded border border-indigo-200 font-semibold">
                    {selectedExamForMarking.subject}
                  </span>
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] rounded font-semibold">
                    {selectedExamForMarking.class_name}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-0.5">
                  <span>Duration: {selectedExamForMarking.duration_minutes} Mins</span>
                  <span>Total Marks: {selectedExamForMarking.total_marks}</span>
                  <span>Questions: {selectedExamForMarking.questions.length}</span>
                  <span>Passing Score: {selectedExamForMarking.passing_percentage}%</span>
                  {(selectedExamForMarking.start_date || selectedExamForMarking.end_date) && (
                    <span className="text-indigo-700 font-medium">
                      Window: {selectedExamForMarking.start_date ? formatScheduleShort(selectedExamForMarking.start_date) : 'Open'} →{' '}
                      {selectedExamForMarking.end_date ? formatScheduleShort(selectedExamForMarking.end_date) : 'No deadline'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPrintableExamPaper({ exam: selectedExamForMarking, showAnswers: false })}
                className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                title="Open print-ready exam paper & teacher answer key"
              >
                <Printer className="w-3.5 h-3.5 text-slate-500" />
                <span>Print Paper / Key</span>
              </button>
              {(userRole === 'admin' || userRole === 'teacher') && (
                <button
                  type="button"
                  onClick={() => handleOpenExtractModal(selectedExamForMarking)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                  title="Extract candidate marks into the official report card with an option to rename the test"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Extract Marks to Report</span>
                </button>
              )}
              {(userRole === 'admin' || userRole === 'teacher') && submissions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const res = exportCbtExamResultsCsv({
                      exam: selectedExamForMarking,
                      submissions,
                    });
                    logResultDownloadEvent({
                      user: currentUser,
                      role: currentRole || userRole,
                      action: 'cbt_csv',
                      target_label: `${selectedExamForMarking.title} (${selectedExamForMarking.class_name || ''})`,
                      target_class_id: selectedExamForMarking.class_id ?? null,
                      term: selectedExamForMarking.term || dbStore.getCurrentTerm(),
                      record_count: res.rowCount,
                    });
                    setNotification(`Exported ${res.filename} (${res.rowCount} submissions).`);
                    setTimeout(() => setNotification(null), 3500);
                  }}
                  className="px-3 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                  title="Download Excel-compatible CSV spreadsheet of candidate CBT scores"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Export Results (.csv)</span>
                </button>
              )}
              {submissions.length > 0 && (
                <button
                  type="button"
                  onClick={handleRegradeObjectiveSubmissions}
                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  title="Recalculate MCQ and True/False marks using the current answer key"
                >
                  Re-Run Auto-Marking
                </button>
              )}
            </div>
          </div>

          {/* Sub-navigation Tabs inside Exam Marking */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-2 shadow-2xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMarkingSubView('submissions')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  markingSubView === 'submissions'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FileCheck className="w-3.5 h-3.5" />
                <span>Submitted Candidates ({submissions.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setMarkingSubView('missing')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  markingSubView === 'missing'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Not Yet Submitted ({nonSubmitters.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setMarkingSubView('analytics')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  markingSubView === 'analytics'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Performance &amp; Item Analysis</span>
              </button>
            </div>

            <div className="flex items-center gap-2 px-2">
              <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-full">
                {submissions.filter((s) => s.status === 'marked').length} Marked
              </span>
              {submissions.filter((s) => s.status === 'submitted').length > 0 && (
                <span className="px-2.5 py-1 bg-amber-100 text-amber-800 text-[11px] font-bold rounded-full">
                  {submissions.filter((s) => s.status === 'submitted').length} Awaiting Short-Answer Grading
                </span>
              )}
            </div>
          </div>

          {markingSubView === 'missing' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
              <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-amber-50/40">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-600" />
                  <span>Enrolled Pupils Who Have Not Submitted ({nonSubmitters.length})</span>
                </h4>
                <span className="text-[11px] text-slate-600">
                  Class Roster: {selectedExamForMarking.class_name || `Class #${selectedExamForMarking.class_id}`}
                </span>
              </div>

              {nonSubmitters.length === 0 ? (
                <div className="p-10 text-center text-slate-500">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-800">All Enrolled Learners Have Submitted!</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Every active pupil in {selectedExamForMarking.class_name} has completed this CBT assessment.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold">
                        <th className="py-3 px-4">#</th>
                        <th className="py-3 px-4">Pupil Name</th>
                        <th className="py-3 px-4">Admission No</th>
                        <th className="py-3 px-4">Gender</th>
                        <th className="py-3 px-4">Guardian / Contact</th>
                        <th className="py-3 px-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {nonSubmitters.map((st, idx) => (
                        <tr key={st.student_id} className="hover:bg-amber-50/20">
                          <td className="py-2.5 px-4 font-mono text-slate-400">{idx + 1}</td>
                          <td className="py-2.5 px-4 font-bold text-slate-900">
                            {st.first_name} {st.last_name}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-600">{st.admission_no}</td>
                          <td className="py-2.5 px-4 text-slate-600">{st.gender}</td>
                          <td className="py-2.5 px-4 text-slate-600">
                            {st.parent_name || st.email || '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Not Yet Submitted
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {markingSubView === 'analytics' && (
            <div className="space-y-4">
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Completion</div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {totalSubs}/{totalSubs + nonSubmitters.length}
                  </div>
                  <div className="text-[11px] text-slate-500">{nonSubmitters.length} pending</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Mean Score</div>
                  <div className="text-xl font-black text-indigo-700 mt-1">{meanPct}%</div>
                  <div className="text-[11px] text-slate-500">Median {medianPct}%</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Pass Rate</div>
                  <div className="text-xl font-black text-emerald-700 mt-1">{passRatePct}%</div>
                  <div className="text-[11px] text-slate-500">
                    {passCount}/{totalSubs} passed (≥{selectedExamForMarking.passing_percentage}%)
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Highest</div>
                  <div className="text-xl font-black text-emerald-700 mt-1">{highestPct}%</div>
                  <div className="text-[11px] text-slate-500">Top sitting</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Lowest</div>
                  <div className="text-xl font-black text-rose-700 mt-1">{lowestPct}%</div>
                  <div className="text-[11px] text-slate-500">Needs support</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Avg Duration</div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {Math.floor(avgTimeSec / 60)}m {avgTimeSec % 60}s
                  </div>
                  <div className="text-[11px] text-slate-500">of {selectedExamForMarking.duration_minutes}m limit</div>
                </div>
              </div>

              {/* Question-by-Question Item Difficulty Analysis */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-indigo-600" />
                    <span>Question-by-Question Item Difficulty &amp; Accuracy</span>
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    Based on {totalSubs} submitted candidate script{totalSubs === 1 ? '' : 's'}
                  </span>
                </div>

                {totalSubs === 0 ? (
                  <div className="p-10 text-center text-slate-500 text-xs">
                    Analytics will appear here as soon as learners submit attempts for this exam.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold">
                          <th className="py-2.5 px-4">Q#</th>
                          <th className="py-2.5 px-4">Question</th>
                          <th className="py-2.5 px-4">Type</th>
                          <th className="py-2.5 px-4 text-center">Avg Marks</th>
                          <th className="py-2.5 px-4 text-center">Full-Mark Accuracy</th>
                          <th className="py-2.5 px-4 text-right">Difficulty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedExamForMarking.questions.map((q, idx) => {
                          let fullCorrect = 0;
                          let earnedSum = 0;
                          submissions.forEach((s) => {
                            const detail = s.question_scores?.[q.question_id];
                            const pts = detail ? Number(detail.score) || 0 : 0;
                            earnedSum += pts;
                            if (pts >= q.points) fullCorrect += 1;
                          });
                          const accPct = Math.round((fullCorrect / totalSubs) * 100);
                          const avgPts = Math.round((earnedSum / totalSubs) * 10) / 10;
                          const diffLabel = accPct >= 75 ? 'Easy' : accPct >= 45 ? 'Moderate' : 'Challenging';
                          const diffClass =
                            accPct >= 75
                              ? 'bg-emerald-100 text-emerald-800'
                              : accPct >= 45
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800';

                          return (
                            <tr key={q.question_id} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-4 font-bold text-slate-700">Q{idx + 1}</td>
                              <td className="py-2.5 px-4 max-w-md">
                                <div className="font-medium text-slate-900 line-clamp-2">{q.question_text}</div>
                              </td>
                              <td className="py-2.5 px-4 text-slate-600 uppercase text-[10px] font-semibold">
                                {q.question_type.replace('_', ' ')}
                              </td>
                              <td className="py-2.5 px-4 text-center font-mono font-semibold text-slate-800">
                                {avgPts} / {q.points}
                              </td>
                              <td className="py-2.5 px-4">
                                <div className="flex items-center justify-center gap-2">
                                  <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        accPct >= 75 ? 'bg-emerald-500' : accPct >= 45 ? 'bg-amber-500' : 'bg-rose-500'
                                      }`}
                                      style={{ width: `${accPct}%` }}
                                    />
                                  </div>
                                  <span className="font-bold text-slate-800 tabular-nums w-10 text-right">{accPct}%</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${diffClass}`}>
                                  {diffLabel}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Submissions List Table */}
          {markingSubView === 'submissions' && (() => {
            const getResolvedIntegrity = (sub: OnlineExamSubmission) => {
              const vCount = Number(sub.cheating_violations_count || sub.cheating_incidents?.length || 0);
              const critCount = Number(sub.critical_violations_count || 0);
              const status: 'clean' | 'warning' | 'flagged' =
                sub.integrity_status ||
                (sub.auto_submitted_for_cheating || critCount > 0 || vCount >= 3
                  ? 'flagged'
                  : vCount > 0
                  ? 'warning'
                  : 'clean');
              return { vCount, critCount, status, riskScore: Number(sub.integrity_risk_score || 0) };
            };

            const flaggedTotal = submissions.filter((s) => getResolvedIntegrity(s).status === 'flagged').length;
            const warningTotal = submissions.filter((s) => getResolvedIntegrity(s).status === 'warning').length;
            const cleanTotal = submissions.filter((s) => getResolvedIntegrity(s).status === 'clean').length;
            const filteredSubmissions = submissions.filter((s) => {
              if (integrityFilter === 'all') return true;
              return getResolvedIntegrity(s).status === integrityFilter;
            });

            return (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <FileCheck className="w-4 h-4 text-indigo-600" />
                  <span>Candidate Exam Submissions &amp; Marking Sheets</span>
                </h4>
                <span className="text-[11px] text-slate-500">
                  Click "Mark &amp; Review" to inspect candidate responses, webcam captures, and integrity logs.
                </span>
              </div>

              {submissions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setIntegrityFilter('all')}
                    className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
                      integrityFilter === 'all'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    All ({submissions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setIntegrityFilter('flagged')}
                    className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
                      integrityFilter === 'flagged'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    Flagged ({flaggedTotal})
                  </button>
                  <button
                    type="button"
                    onClick={() => setIntegrityFilter('warning')}
                    className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
                      integrityFilter === 'warning'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    Alerts ({warningTotal})
                  </button>
                  <button
                    type="button"
                    onClick={() => setIntegrityFilter('clean')}
                    className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
                      integrityFilter === 'clean'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    Clean ({cleanTotal})
                  </button>
                </div>
              )}
            </div>

            {submissions.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <Laptop className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">No submissions received yet for this exam</p>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  Enrolled learners in {selectedExamForMarking.class_name} will appear here once they complete their CBT assessment through their Student Portal.
                </p>
              </div>
            ) : filteredSubmissions.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-xs">
                No candidate submissions match the selected integrity filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-3 px-4">Candidate Name</th>
                      <th className="py-3 px-4">Admission No</th>
                      <th className="py-3 px-4">Submitted At</th>
                      <th className="py-3 px-4">Time Spent</th>
                      <th className="py-3 px-4 text-center">Auto Objective Score</th>
                      <th className="py-3 px-4 text-center">Manual Open Score</th>
                      <th className="py-3 px-4 text-center">Total Score</th>
                      <th className="py-3 px-4 text-center">Percentage</th>
                      <th className="py-3 px-4 text-center">Integrity</th>
                      <th className="py-3 px-4 text-center">Marking Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSubmissions.map((sub) => {
                      const isPassing = sub.percentage >= selectedExamForMarking.passing_percentage;
                      const { vCount: violationsCount, critCount, status: integrityStatus, riskScore } = getResolvedIntegrity(sub);
                      return (
                        <tr key={sub.submission_id} className="hover:bg-indigo-50/30 transition-colors">
                          <td className="py-3 px-4 font-bold text-slate-900">{sub.student_name}</td>
                          <td className="py-3 px-4 font-mono text-slate-600">{sub.admission_no}</td>
                          <td className="py-3 px-4 text-slate-600">{sub.submitted_at}</td>
                          <td className="py-3 px-4 text-slate-600">
                            {Math.floor(sub.time_spent_seconds / 60)}m {sub.time_spent_seconds % 60}s
                          </td>
                          <td className="py-3 px-4 text-center font-semibold text-indigo-700">
                            {sub.auto_score} pts
                          </td>
                          <td className="py-3 px-4 text-center font-semibold text-slate-700">
                            {sub.manual_score} pts
                          </td>
                          <td className="py-3 px-4 text-center font-bold text-slate-900">
                            {sub.total_score} / {selectedExamForMarking.total_marks}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`px-2 py-0.5 rounded font-bold ${
                                isPassing ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {sub.percentage}%
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {integrityStatus === 'flagged' || sub.auto_submitted_for_cheating ? (
                                <span
                                  title={`${violationsCount} cheating alert(s) detected`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200"
                                >
                                  <ShieldAlert className="w-3 h-3" /> Flagged ({violationsCount})
                                </span>
                              ) : integrityStatus === 'warning' || violationsCount > 0 ? (
                                <span
                                  title={`${violationsCount} integrity alert(s) detected`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200"
                                >
                                  <ShieldAlert className="w-3 h-3" /> {violationsCount} Alert{violationsCount === 1 ? '' : 's'}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <ShieldCheck className="w-3 h-3" /> Clean
                                </span>
                              )}
                              {riskScore > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[9px] font-bold">
                                  Risk: {riskScore}%{critCount > 0 ? ` (${critCount} Crit)` : ''}
                                </span>
                              )}
                              {sub.auto_submitted_for_cheating && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-bold uppercase tracking-wide">
                                  Auto-Submitted
                                </span>
                              )}
                              {(sub.question_swaps_count || 0) > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 text-[9px] font-bold">
                                  {sub.question_swaps_count} Q-Swap{sub.question_swaps_count === 1 ? '' : 's'}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {sub.status === 'marked' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                  <CheckCircle2 className="w-3 h-3" /> Marked
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                  <Clock className="w-3 h-3" /> Needs Grading
                                </span>
                              )}
                              {sub.redo_request_status === 'pending' && (
                                <span
                                  title={sub.redo_request_reason || 'Learner requested redo'}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200"
                                >
                                  <RotateCcw className="w-2.5 h-2.5" /> Redo Requested
                                </span>
                              )}
                              {sub.redo_request_status === 'approved' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Redo Approved
                                </span>
                              )}
                              {sub.redo_request_status === 'rejected' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                  Redo Declined
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {(userRole === 'admin' || userRole === 'teacher') && sub.redo_request_status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleReviewRedoRequest(sub, 'approved')}
                                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded transition-colors cursor-pointer inline-flex items-center gap-1"
                                    title={`Approve redo request${sub.redo_request_reason ? ': ' + sub.redo_request_reason : ''}`}
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Approve Redo</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleReviewRedoRequest(sub, 'rejected')}
                                    className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs rounded transition-colors cursor-pointer"
                                    title="Decline redo request"
                                  >
                                    Decline
                                  </button>
                                </>
                              )}
                              {confirmResitSubmissionId === sub.submission_id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleAllowPupilResit(sub)}
                                    className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded transition-colors cursor-pointer"
                                    title="Clear this pupil's submitted answers so they can rewrite the test"
                                  >
                                    Confirm Reset
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmResitSubmissionId(null)}
                                    className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded transition-colors cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  {(userRole === 'admin' || userRole === 'teacher') && (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmResitSubmissionId(sub.submission_id)}
                                      className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold text-xs rounded transition-colors cursor-pointer inline-flex items-center gap-1"
                                      title="Reset this pupil's submitted answers so they can rewrite the test"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>Reset Answers</span>
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleStartMarkingCandidate(sub)}
                                    className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded transition-colors shadow-2xs cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    <span>Mark &amp; Review</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
            );
          })()}
        </div>
        );
      })() : (
        /* Regular Exams Dashboard View */
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-white border border-slate-200 rounded-xl shadow-2xs">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <Filter className="w-4 h-4 text-slate-500 shrink-0" />
              <label className="text-xs font-semibold text-slate-700 whitespace-nowrap">Filter Class:</label>
              <select
                value={selectedClassFilter}
                onChange={(e) => setSelectedClassFilter(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
              >
                <option value="all">All Allowed Classes</option>
                {classes.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} {c.section}
                  </option>
                ))}
              </select>

              <YearTermSelector
                value={selectedTermFilter}
                onChange={setSelectedTermFilter}
                allowAll
                allLabel="All Terms (History)"
                label="Term:"
                compact
              />
            </div>

            <div className="text-xs text-slate-500 font-medium">
              Showing {visibleExams.length} Online {visibleExams.length === 1 ? 'Exam' : 'Exams'}
            </div>
          </div>

          {/* Pending Learner Redo Requests Approval Queue */}
          {(userRole === 'admin' || userRole === 'teacher') && (() => {
            const visibleExamMap = new Map<string, OnlineExam>();
            visibleExams.forEach((ex) => visibleExamMap.set(ex.exam_id, ex));
            const pendingRequests = dbStore
              .getPendingRedoRequests()
              .filter((sub) => visibleExamMap.has(sub.exam_id));

            if (pendingRequests.length === 0) return null;

            return (
              <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-4 space-y-3 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 bg-amber-100 text-amber-800 rounded-lg border border-amber-200">
                      <RotateCcw className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-xs font-bold text-amber-950 uppercase tracking-wide">
                        Learner Exam Redo Requests Pending Approval ({pendingRequests.length})
                      </h3>
                      <p className="text-[11px] text-amber-800">
                        Learners cannot rewrite these exams until you approve their request below.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {pendingRequests.map((req) => {
                    const reqExam = visibleExamMap.get(req.exam_id);
                    return (
                      <div
                        key={req.submission_id}
                        className="bg-white border border-amber-200 rounded-lg p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900">{req.student_name}</span>
                            <span className="font-mono text-[11px] text-slate-500">({req.admission_no})</span>
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[10px] font-bold">
                              {reqExam?.title || 'Online Exam'}
                            </span>
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-semibold">
                              Score: {req.total_score}/{reqExam?.total_marks || '-'} ({req.percentage}%)
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            <span className="font-semibold text-slate-700">Reason:</span>{' '}
                            {req.redo_request_reason || 'No reason provided'}
                            {req.redo_requested_at && (
                              <span className="text-slate-400 ml-2">· Requested {req.redo_requested_at}</span>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <input
                            type="text"
                            value={redoTeacherNotes[req.submission_id] || ''}
                            onChange={(e) =>
                              setRedoTeacherNotes((prev) => ({
                                ...prev,
                                [req.submission_id]: e.target.value,
                              }))
                            }
                            placeholder="Optional teacher note..."
                            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 w-44"
                          />
                          <button
                            type="button"
                            onClick={() => handleReviewRedoRequest(req, 'approved')}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve Redo</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewRedoRequest(req, 'rejected')}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs rounded-lg cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Exam Cards Grid */}
          {visibleExams.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-500">
              <Laptop className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-800">No Online CBT Exams Registered</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Click "Author New CBT Exam" above to create an online computer-based exam for any subject with interactive questions and automatic marking.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleExams.map((exam) => {
                const examSubmissions = dbStore.getOnlineExamSubmissions(exam.exam_id);
                const pendingCount = examSubmissions.filter((s) => s.status === 'submitted').length;
                const pendingRedoCount = examSubmissions.filter((s) => s.redo_request_status === 'pending').length;
                const flaggedIntegrityCount = examSubmissions.filter(
                  (s) =>
                    Number(s.cheating_violations_count || s.cheating_incidents?.length || 0) > 0 ||
                    s.integrity_status === 'flagged' ||
                    s.integrity_status === 'warning'
                ).length;

                return (
                  <div
                    key={exam.exam_id}
                    className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 text-[10px] font-bold rounded border border-indigo-200">
                          {exam.subject}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                            exam.status === 'published'
                              ? 'bg-emerald-100 text-emerald-800'
                              : exam.status === 'draft'
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {exam.status.toUpperCase()}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">{exam.title}</h3>
                      <p className="text-xs font-semibold text-slate-600 mt-1">{exam.class_name || `Class #${exam.class_id}`}</p>

                      <div className="grid grid-cols-2 gap-2 mt-3 p-2.5 bg-slate-50 rounded-lg text-xs border border-slate-100">
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{exam.duration_minutes} Mins</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <Award className="w-3.5 h-3.5 text-indigo-500" />
                          <span>{exam.total_marks} Total Marks</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                          <span>{exam.questions?.length || 0} Questions</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <BarChart2 className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Pass: {exam.passing_percentage}%</span>
                        </div>
                      </div>

                      {/* Submissions count badge */}
                      <div className="mt-3 flex items-center justify-between text-xs text-slate-600 px-1">
                        <span>Candidate Sittings:</span>
                        <div className="flex items-center gap-1 font-semibold flex-wrap justify-end">
                          <span className="text-slate-900 font-bold">{examSubmissions.length} submitted</span>
                          {pendingCount > 0 && (
                            <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 text-[10px] rounded font-bold">
                              {pendingCount} to mark
                            </span>
                          )}
                          {pendingRedoCount > 0 && (
                            <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] rounded font-bold">
                              {pendingRedoCount} redo req
                            </span>
                          )}
                          {flaggedIntegrityCount > 0 && (
                            <span className="px-1.5 py-0.5 bg-rose-100 text-rose-800 text-[10px] rounded font-bold inline-flex items-center gap-0.5">
                              <ShieldAlert className="w-2.5 h-2.5" />
                              {flaggedIntegrityCount} flagged
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 px-1">
                        <span>Learner Redo Policy:</span>
                        <span
                          className={`font-semibold ${
                            exam.allow_retake === false
                              ? 'text-slate-500'
                              : exam.require_redo_approval !== false
                              ? 'text-indigo-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {exam.allow_retake === false
                            ? 'Teacher Reset Only'
                            : exam.require_redo_approval !== false
                            ? 'Requires Approval'
                            : 'Open Retakes'}
                        </span>
                      </div>

                      {(exam.start_date || exam.end_date || exam.shuffle_questions || exam.shuffle_options || exam.show_results_immediately === false) && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 px-1">
                          {(exam.start_date || exam.end_date) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium border border-slate-200">
                              <CalendarClock className="w-3 h-3 text-indigo-500" />
                              <span>
                                {exam.end_date
                                  ? `Closes ${formatScheduleShort(exam.end_date)}`
                                  : `From ${formatScheduleShort(exam.start_date)}`}
                              </span>
                            </span>
                          )}
                          {(exam.shuffle_questions || exam.shuffle_options) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold border border-indigo-200">
                              <Shuffle className="w-3 h-3" />
                              <span>Shuffled</span>
                            </span>
                          )}
                          {exam.show_results_immediately === false && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-semibold border border-amber-200">
                              <EyeOff className="w-3 h-3" />
                              <span>Score Withheld</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenMarking(exam)}
                          className="flex-1 py-1.5 px-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                        >
                          <FileCheck className="w-3.5 h-3.5" />
                          <span>Marking ({examSubmissions.length})</span>
                        </button>

                        {(userRole === 'admin' || userRole === 'teacher') && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleExamStatus(exam)}
                              title={exam.status === 'published' ? 'Close Exam (Pause Sittings)' : 'Publish Exam for Pupils'}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                exam.status === 'published'
                                  ? 'text-amber-600 hover:bg-amber-50'
                                  : 'text-emerald-600 hover:bg-emerald-50'
                              }`}
                            >
                              {exam.status === 'published' ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintableExamPaper({ exam, showAnswers: false })}
                              title="Print Question Paper & Answer Key"
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateExam(exam)}
                              title="Duplicate Exam as Draft"
                              className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleOpenEditExam(exam)}
                              title="Edit Questions & Settings"
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteExam(exam)}
                              title="Delete Exam"
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>

                      {(userRole === 'admin' || userRole === 'teacher') && (
                        <button
                          type="button"
                          onClick={() => handleOpenExtractModal(exam)}
                          className="w-full py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Extract Marks to Report (Rename Test)</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: Exam Authoring / Question Builder Modal */}
      {showEditorModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in duration-200">
            {/* Modal Header */}
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="p-2 bg-indigo-500/20 rounded-lg">
                  <Laptop className="w-5 h-5 text-indigo-300" />
                </span>
                <div>
                  <h3 className="text-base font-bold">
                    {editingExamId ? 'Edit Online CBT Examination' : 'Author New Online CBT Examination'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    Configure parameters, test duration, questions, options, and model answers.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowEditorModal(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              {/* Exam Settings Section */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                <div className="md:col-span-3">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Exam Title *</label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Form 2 Mid-Term Mathematics Assessment"
                    className="w-full text-xs font-semibold px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subject *</label>
                  <select
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-medium"
                  >
                    {subjects.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Target Class *</label>
                  <select
                    value={formClassId}
                    onChange={(e) => setFormClassId(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-medium"
                  >
                    {classes.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} {c.section}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-medium"
                  >
                    <option value="published">Published (Learners Can Sit)</option>
                    <option value="draft">Draft (Hidden from Learners)</option>
                    <option value="closed">Closed (No New Sittings)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Duration (Minutes)</label>
                  <input
                    type="number"
                    min={1}
                    value={formDuration}
                    onChange={(e) => setFormDuration(Math.max(1, Number(e.target.value) || 30))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Passing Score (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={formPassingScore}
                    onChange={(e) => setFormPassingScore(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Exam Term</label>
                  <YearTermSelector
                    value={formTerm}
                    onChange={setFormTerm}
                    compact
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Open Window (Start Date &amp; Time)
                  </label>
                  <input
                    type="datetime-local"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Closing Deadline (End Date &amp; Time)
                  </label>
                  <input
                    type="datetime-local"
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-medium"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Instructions for Learners</label>
                  <textarea
                    rows={2}
                    value={formInstructions}
                    onChange={(e) => setFormInstructions(e.target.value)}
                    placeholder="Provide exam guidelines, calculator policy, etc."
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                  />
                </div>

                <div className="md:col-span-3 pt-1 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 bg-white border border-slate-200 rounded-lg">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={formShuffleQuestions}
                        onChange={(e) => setFormShuffleQuestions(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <span>Shuffle Questions Per Candidate</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={formShuffleOptions}
                        onChange={(e) => setFormShuffleOptions(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <span>Shuffle A–D Answer Choices</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={formShowResultsImmediately}
                        onChange={(e) => setFormShowResultsImmediately(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <span>Show Score Immediately on Submit</span>
                    </label>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formAllowRetake}
                      onChange={(e) => setFormAllowRetake(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <span>Allow Learners to Request Redo / Retake Exam</span>
                  </label>
                  {formAllowRetake && (
                    <label className="flex items-center gap-2 text-xs font-semibold text-indigo-800 cursor-pointer select-none ml-6">
                      <input
                        type="checkbox"
                        checked={formRequireRedoApproval}
                        onChange={(e) => setFormRequireRedoApproval(e.target.checked)}
                        className="w-4 h-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <span>Require Teacher Approval Before Learner Can Redo</span>
                    </label>
                  )}
                  <p className="text-[11px] text-slate-500 ml-6">
                    {!formAllowRetake
                      ? 'Learners cannot request retakes on their own; only a teacher can reset a pupil’s answers for a rewrite.'
                      : formRequireRedoApproval
                      ? 'Learners must submit a redo request and wait for teacher approval before they can rewrite the exam.'
                      : 'Learners can retake this CBT test immediately after viewing their result without waiting for approval.'}
                  </p>

                  {/* Anti-Cheating / Proctoring Settings */}
                  <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={formProctoringEnabled}
                          onChange={(e) => setFormProctoringEnabled(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <span>Enable Strict Anti-Cheating &amp; Proctoring Enforcement</span>
                      </label>
                    </div>
                    {formProctoringEnabled && (
                      <div className="space-y-3 pl-6 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formRequireCameraProctoring}
                              onChange={(e) => setFormRequireCameraProctoring(e.target.checked)}
                              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                            <Camera className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>Require Live Camera ON</span>
                          </label>
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formRequireMicrophoneProctoring}
                              onChange={(e) => setFormRequireMicrophoneProctoring(e.target.checked)}
                              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                            <Mic className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>Require Open Microphone Monitor</span>
                          </label>
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formEnforceFullscreen}
                              onChange={(e) => setFormEnforceFullscreen(e.target.checked)}
                              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                            <Maximize2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>Lock Fullscreen (No Minimizing)</span>
                          </label>
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formChangeQuestionOnRedFlag}
                              onChange={(e) => setFormChangeQuestionOnRedFlag(e.target.checked)}
                              className="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                            />
                            <RefreshCw className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Auto-Change Question on Any Red Flag</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Max Warnings Before Flag / Auto-Submit
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={formMaxCheatingWarnings}
                              onChange={(e) =>
                                setFormMaxCheatingWarnings(Math.max(1, Math.min(10, Number(e.target.value) || 3)))
                              }
                              className="w-28 text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 font-semibold"
                            />
                          </div>
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-rose-800 cursor-pointer select-none pt-3 sm:pt-4">
                            <input
                              type="checkbox"
                              checked={formAutoSubmitOnCheating}
                              onChange={(e) => setFormAutoSubmitOnCheating(e.target.checked)}
                              className="w-4 h-4 rounded border-rose-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                            />
                            <span>Auto-Submit Exam When Warnings Exceeded</span>
                          </label>
                        </div>
                        <div className="p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-lg text-[11px] text-emerald-900 leading-relaxed">
                          <span className="font-bold">Zero-Cheat Guards Enforced:</span> Virtual camera blocker, face presence &amp; frozen-feed check, speech-band audio monitor, single-tab &amp; single-monitor lock, DevTools detection, AI paste/auto-fill &amp; clipboard blocking, signed anti-tamper drafts, print deterrent, and candidate screen watermark.
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Questions Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Examination Questions ({formQuestions.length})
                    </h4>
                    <p className="text-xs text-slate-500">
                      Total Points:{' '}
                      <span className="font-bold text-indigo-700">
                        {formQuestions.reduce((sum, q) => sum + (Number(q.points) || 0), 0)} Marks
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenDocImportModal('append_to_editor')}
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg transition-colors border border-slate-300 cursor-pointer flex items-center gap-1"
                    >
                      <FileUp className="w-3.5 h-3.5 text-indigo-600" /> Import Word / PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('multiple_choice')}
                      className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold rounded-lg transition-colors border border-indigo-200 cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Multiple Choice
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('true_false')}
                      className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold rounded-lg transition-colors border border-emerald-200 cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> True / False
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('short_answer')}
                      className="px-2.5 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 font-semibold rounded-lg transition-colors border border-purple-200 cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Short Answer
                    </button>
                  </div>
                </div>

                {/* Question Items */}
                <div className="space-y-4">
                  {formQuestions.map((q, idx) => (
                    <div
                      key={q.question_id || idx}
                      className="p-4 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-xs">
                            {idx + 1}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                            {q.question_type.replace('_', ' ')}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <label className="text-[11px] font-bold text-slate-600">Points:</label>
                            <input
                              type="number"
                              min={1}
                              value={q.points}
                              onChange={(e) => handleUpdateQuestion(idx, { points: Math.max(1, Number(e.target.value) || 1) })}
                              className="w-14 px-2 py-1 text-xs border border-slate-300 rounded font-bold text-center"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveQuestion(idx)}
                            className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                            title="Remove Question"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Question Text */}
                      <div>
                        <textarea
                          rows={2}
                          value={q.question_text}
                          onChange={(e) => handleUpdateQuestion(idx, { question_text: e.target.value })}
                          placeholder={`Enter question #${idx + 1} text...`}
                          className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                        />
                      </div>

                      {/* Multiple Choice Options */}
                      {q.question_type === 'multiple_choice' && (() => {
                        const opts = q.options || ['', '', '', ''];
                        const selectedOptIdx = resolveObjectiveOptionIndex(opts, q.correct_answer);
                        return (
                          <div className="space-y-2 pt-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[11px] font-bold text-slate-600">
                                Options (Type all 4 choices, then click the radio circle beside the correct answer):
                              </p>
                              {selectedOptIdx !== -1 && opts[selectedOptIdx]?.trim() ? (
                                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                  Correct Answer: {String.fromCharCode(65 + selectedOptIdx)} — {opts[selectedOptIdx]}
                                </span>
                              ) : (
                                <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                  Select the correct answer circle below
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {opts.map((opt, optIdx) => {
                                const letter = String.fromCharCode(65 + optIdx);
                                const isChecked = selectedOptIdx === optIdx && opt.trim() !== '';
                                return (
                                  <div
                                    key={optIdx}
                                    className={`flex items-center gap-2 p-2 rounded-lg border transition-colors ${
                                      isChecked ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-300' : 'bg-slate-50 border-slate-200'
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`correct_${q.question_id}`}
                                      checked={isChecked}
                                      onChange={() => {
                                        if (!opt.trim()) {
                                          showToast(`Type the text for Option ${letter} first, then click the circle to mark it as the correct answer.`);
                                          return;
                                        }
                                        handleUpdateQuestion(idx, { correct_answer: opt });
                                      }}
                                      title={`Mark Option ${letter} as correct answer`}
                                      className="accent-emerald-600 w-4 h-4 cursor-pointer shrink-0"
                                    />
                                    <span
                                      className={`w-6 h-6 rounded flex items-center justify-center text-[11px] font-bold shrink-0 ${
                                        isChecked ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                                      }`}
                                    >
                                      {letter}
                                    </span>
                                    <input
                                      type="text"
                                      value={opt}
                                      onChange={(e) => {
                                        const newOptions = [...opts];
                                        const oldVal = newOptions[optIdx];
                                        newOptions[optIdx] = e.target.value;
                                        const updates: Partial<OnlineExamQuestion> = { options: newOptions };
                                        if (oldVal.trim() !== '' && selectedOptIdx === optIdx) {
                                          updates.correct_answer = e.target.value;
                                        }
                                        handleUpdateQuestion(idx, updates);
                                      }}
                                      placeholder={`Enter Option ${letter}...`}
                                      className="flex-1 text-xs bg-transparent border-0 focus:outline-none font-medium min-w-0"
                                    />
                                    {isChecked && (
                                      <span className="text-[10px] font-bold text-emerald-700 shrink-0">
                                        Correct
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {/* True / False Options */}
                      {q.question_type === 'true_false' && (
                        <div className="flex items-center gap-4 pt-1">
                          <span className="text-[11px] font-bold text-slate-600">Correct Answer:</span>
                          <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold">
                            <input
                              type="radio"
                              name={`tf_${q.question_id}`}
                              value="True"
                              checked={q.correct_answer === 'True'}
                              onChange={() => handleUpdateQuestion(idx, { correct_answer: 'True' })}
                              className="accent-indigo-600"
                            />
                            <span>True</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold">
                            <input
                              type="radio"
                              name={`tf_${q.question_id}`}
                              value="False"
                              checked={q.correct_answer === 'False'}
                              onChange={() => handleUpdateQuestion(idx, { correct_answer: 'False' })}
                              className="accent-indigo-600"
                            />
                            <span>False</span>
                          </label>
                        </div>
                      )}

                      {/* Short Answer Model Answer */}
                      {q.question_type === 'short_answer' && (() => {
                        const isAutoShort = canAutoMarkShortAnswer(q);
                        return (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="block text-[11px] font-bold text-slate-600">
                                Correct One-Word / Short Answer (or Model Rubric):
                              </label>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                                  isAutoShort
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {isAutoShort ? 'Auto-Marked on Submit' : 'Manual Teacher Grading'}
                              </span>
                            </div>
                            <textarea
                              rows={2}
                              value={q.correct_answer}
                              onChange={(e) => handleUpdateQuestion(idx, { correct_answer: e.target.value })}
                              placeholder="Enter one-word answer (e.g. Lusaka), number (e.g. 42), alternatives (CO2 | carbon dioxide), or long rubric..."
                              className="w-full text-xs px-3 py-1.5 border border-purple-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-purple-50/30"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isAutoShort}
                                  disabled={!q.correct_answer.trim()}
                                  onChange={(e) =>
                                    handleUpdateQuestion(idx, { auto_mark_short_answer: e.target.checked })
                                  }
                                  className="accent-emerald-600 w-3.5 h-3.5 cursor-pointer disabled:opacity-40"
                                />
                                <span>Auto-mark exact / one-word answer</span>
                              </label>
                              <span>
                                Case &amp; punctuation insensitive; separate multiple accepted answers with <code className="font-mono bg-slate-100 px-1 rounded">|</code> or <code className="font-mono bg-slate-100 px-1 rounded">/</code>.
                              </span>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Explanation (Optional) */}
                      <div>
                        <input
                          type="text"
                          value={q.explanation || ''}
                          onChange={(e) => handleUpdateQuestion(idx, { explanation: e.target.value })}
                          placeholder="Optional answer rationale / pedagogical explanation shown after grading"
                          className="w-full text-[11px] text-slate-600 px-3 py-1.5 border border-slate-200 rounded-md focus:outline-none bg-slate-50/50"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowEditorModal(false)}
                className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveExam}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-colors shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Save &amp; Register CBT Exam</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Interactive Candidate Marking Modal */}
      {markingSubmission && selectedExamForMarking && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in duration-200">
            {/* Header */}
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="p-2 bg-indigo-500/20 rounded-lg">
                  <Award className="w-5 h-5 text-indigo-300" />
                </span>
                <div>
                  <h3 className="text-base font-bold">Candidate Marking Sheet: {markingSubmission.student_name}</h3>
                  <div className="flex items-center gap-3 text-xs text-slate-300 mt-0.5">
                    <span>Admission: {markingSubmission.admission_no}</span>
                    <span>Class: {markingSubmission.class_name}</span>
                    <span>
                      Time: {Math.floor(markingSubmission.time_spent_seconds / 60)}m {markingSubmission.time_spent_seconds % 60}s
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setMarkingSubmission(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              {/* Score Summary Card */}
              <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold text-indigo-900 uppercase">Assessment Details</div>
                  <div className="text-sm font-bold text-indigo-950 mt-0.5">{selectedExamForMarking.title}</div>
                  <div className="text-xs text-indigo-700">
                    Subject: {selectedExamForMarking.subject} | Max Marks: {selectedExamForMarking.total_marks}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[11px] font-bold text-indigo-800 uppercase">Current Total</div>
                  <div className="text-2xl font-black text-indigo-950">
                    {Object.values(manualScores).reduce((a, b) => a + Number(b || 0), 0)} / {selectedExamForMarking.total_marks}
                  </div>
                  <div className="text-xs font-bold text-indigo-600">
                    {Math.round(
                      (Object.values(manualScores).reduce((a, b) => a + Number(b || 0), 0) /
                        Math.max(1, Number(selectedExamForMarking.total_marks) || 0)) *
                        100
                    )}
                    %
                  </div>
                </div>
              </div>

              {/* Exam Integrity & Cheating Detection Report */}
              {(() => {
                const incidents = markingSubmission.cheating_incidents || [];
                const violationCount = Number(markingSubmission.cheating_violations_count ?? incidents.length);
                const criticalCount = Number(markingSubmission.critical_violations_count || 0);
                const riskScore = Number(markingSubmission.integrity_risk_score || 0);
                const status =
                  markingSubmission.integrity_status ||
                  (markingSubmission.auto_submitted_for_cheating || criticalCount > 0 || violationCount >= 3
                    ? 'flagged'
                    : violationCount > 0
                    ? 'warning'
                    : 'clean');
                const typeLabel = (t: string) => {
                  switch (t) {
                    case 'tab_switch':
                      return 'Tab Switch / Window Hidden';
                    case 'window_blur':
                      return 'Window Focus Lost';
                    case 'window_minimized':
                      return 'Window Minimized / Resized';
                    case 'fullscreen_exit':
                      return 'Fullscreen Exited';
                    case 'camera_off':
                      return 'Camera Turned Off';
                    case 'camera_blocked':
                      return 'Camera Lens Obstructed';
                    case 'virtual_camera':
                      return 'Virtual Camera Blocked';
                    case 'no_face_detected':
                      return 'No Face Visible on Camera';
                    case 'multiple_faces_detected':
                      return 'Multiple Faces on Camera';
                    case 'static_camera_feed':
                      return 'Frozen / Spoofed Camera Feed';
                    case 'microphone_off':
                      return 'Microphone Muted / Off';
                    case 'microphone_noise':
                      return 'Speech / Whispering Detected';
                    case 'copy_paste_attempt':
                      return 'Copy / Cut / Drag Blocked';
                    case 'ai_paste_injection':
                      return 'Paste / AI Auto-Fill Blocked';
                    case 'context_menu':
                      return 'Right-Click Blocked';
                    case 'devtools_shortcut':
                      return 'Restricted Shortcut Blocked';
                    case 'devtools_open':
                      return 'DevTools / Inspector Open';
                    case 'multi_tab_session':
                      return 'Duplicate Tab / Concurrent Session';
                    case 'multiple_monitors':
                      return 'Secondary Monitor Detected';
                    case 'print_or_capture_attempt':
                      return 'Print / Screen Capture Blocked';
                    case 'tampering_detected':
                      return 'Draft / Clock Tampering Detected';
                    default:
                      return t;
                  }
                };
                const severityBadge = (sev?: string) => {
                  if (sev === 'critical') {
                    return 'bg-rose-600 text-white';
                  }
                  if (sev === 'high') {
                    return 'bg-amber-500 text-white';
                  }
                  return 'bg-slate-200 text-slate-800';
                };

                return (
                  <div
                    className={`rounded-xl border p-4 space-y-3 ${
                      status === 'flagged' || markingSubmission.auto_submitted_for_cheating
                        ? 'bg-rose-50/70 border-rose-200'
                        : status === 'warning' || violationCount > 0
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-emerald-50/60 border-emerald-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {violationCount > 0 ? (
                          <ShieldAlert
                            className={`w-4 h-4 ${
                              status === 'flagged' ? 'text-rose-600' : 'text-amber-600'
                            }`}
                          />
                        ) : (
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        )}
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                          Exam Integrity &amp; Proctoring Log
                        </h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        {riskScore > 0 && (
                          <span
                            className={`px-2 py-0.5 rounded ${
                              riskScore >= 60 ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'
                            }`}
                          >
                            Risk Score: {riskScore}%
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                          Total Alerts: {violationCount}
                          {criticalCount > 0 ? ` (${criticalCount} Critical)` : ''}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                          Tab/Focus Switches: {markingSubmission.tab_switch_count || 0}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                          Copy/Paste/DevTools: {markingSubmission.copy_paste_attempts || 0}
                        </span>
                        {markingSubmission.camera_verified !== undefined && (
                          <span
                            className={`px-2 py-0.5 rounded border inline-flex items-center gap-1 ${
                              markingSubmission.camera_verified
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-rose-50 border-rose-200 text-rose-800'
                            }`}
                          >
                            <Camera className="w-3 h-3" />
                            <span>{markingSubmission.camera_verified ? 'Cam Verified' : 'Cam Off/Issue'}</span>
                          </span>
                        )}
                        {markingSubmission.microphone_verified !== undefined && (
                          <span
                            className={`px-2 py-0.5 rounded border inline-flex items-center gap-1 ${
                              markingSubmission.microphone_verified
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-rose-50 border-rose-200 text-rose-800'
                            }`}
                          >
                            <Mic className="w-3 h-3" />
                            <span>{markingSubmission.microphone_verified ? 'Mic Open' : 'Mic Issue'}</span>
                          </span>
                        )}
                        {(markingSubmission.question_swaps_count || 0) > 0 && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900">
                            Questions Swapped: {markingSubmission.question_swaps_count}
                          </span>
                        )}
                        {markingSubmission.auto_submitted_for_cheating && (
                          <span className="px-2 py-0.5 rounded bg-rose-600 text-white">
                            Auto-Submitted for Violations
                          </span>
                        )}
                      </div>
                    </div>

                    {incidents.length === 0 ? (
                      <p className="text-xs text-emerald-800 font-medium">
                        Clean sitting verified — physical camera, face &amp; voice monitor remained valid with zero tab switches, DevTools, multi-monitor, or clipboard attempts.
                      </p>
                    ) : (
                      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                        <table className="w-full text-left text-[11px] border-collapse">
                          <thead>
                            <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold">
                              <th className="py-1.5 px-3">#</th>
                              <th className="py-1.5 px-3">Q#</th>
                              <th className="py-1.5 px-3">Severity</th>
                              <th className="py-1.5 px-3">Violation Type</th>
                              <th className="py-1.5 px-3">Time</th>
                              <th className="py-1.5 px-3">Details &amp; Capture</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {incidents.map((inc, i) => (
                              <tr key={inc.incident_id || i}>
                                <td className="py-1.5 px-3 font-mono text-slate-400">{i + 1}</td>
                                <td className="py-1.5 px-3 font-bold text-slate-700">
                                  {inc.question_number ? `Q${inc.question_number}` : '—'}
                                </td>
                                <td className="py-1.5 px-3">
                                  <span
                                    className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${severityBadge(
                                      inc.severity
                                    )}`}
                                  >
                                    {inc.severity || 'high'}
                                  </span>
                                </td>
                                <td className="py-1.5 px-3 font-semibold text-rose-700">
                                  {typeLabel(inc.type)}
                                </td>
                                <td className="py-1.5 px-3 font-mono text-slate-500">{inc.timestamp}</td>
                                <td className="py-1.5 px-3 text-slate-700">
                                  <div className="flex items-start justify-between gap-2">
                                    <div>
                                      <div>{inc.details}</div>
                                      {inc.question_changed_to && (
                                        <div className="text-[10px] text-amber-800 font-semibold mt-0.5">
                                          Replaced with: "{inc.question_changed_to}"
                                        </div>
                                      )}
                                    </div>
                                    {inc.snapshot_data_url && (
                                      <img
                                        src={inc.snapshot_data_url}
                                        alt="Proctor violation capture"
                                        className="w-14 h-10 rounded object-cover border border-slate-300 shrink-0"
                                      />
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Question By Question Marking */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Question Responses &amp; Scoring Rubric
                </h4>

                {(markingSubmission.presented_questions?.length
                  ? markingSubmission.presented_questions
                  : selectedExamForMarking.questions
                ).map((q, idx) => {
                  const rawStudentAns = markingSubmission.answers?.[q.question_id] || '';
                  const studentAnsDisplay = rawStudentAns ? formatObjectiveAnswerDisplay(q, rawStudentAns) : '(No response provided)';
                  const isAuto =
                    q.question_type === 'multiple_choice' ||
                    q.question_type === 'true_false' ||
                    canAutoMarkShortAnswer(q);
                  const isCorrect = isAuto && isObjectiveAnswerCorrect(q, rawStudentAns);
                  const score = manualScores[q.question_id] ?? (isCorrect ? q.points : 0);

                  return (
                    <div
                      key={q.question_id}
                      className={`p-4 rounded-xl border transition-colors ${
                        isAuto
                          ? isCorrect
                            ? 'bg-emerald-50/40 border-emerald-200'
                            : 'bg-rose-50/40 border-rose-200'
                          : 'bg-white border-slate-200 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-slate-800 text-white font-bold flex items-center justify-center text-[10px]">
                            {idx + 1}
                          </span>
                          <span className="font-bold text-slate-900 text-xs">{q.question_text}</span>
                        </div>
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-bold shrink-0">
                          Max: {q.points} Pts
                        </span>
                      </div>

                      {/* Candidate Answer */}
                      <div className="mt-2 p-2.5 bg-white rounded-lg border border-slate-200">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-0.5">
                          Candidate Submitted Response:
                        </span>
                        <p
                          className={`text-xs font-bold ${
                            isAuto ? (isCorrect ? 'text-emerald-700' : 'text-rose-700') : 'text-slate-900'
                          }`}
                        >
                          {studentAnsDisplay}
                        </p>
                      </div>

                      {/* Model Answer for open or incorrect objective */}
                      <div className="mt-2 text-xs text-slate-600 space-y-1">
                        <div>
                          <span className="font-bold text-slate-700">Official Correct / Model Answer: </span>
                          <span className="font-semibold text-emerald-800">
                            {formatObjectiveAnswerDisplay(q, q.correct_answer)}
                          </span>
                        </div>
                        {q.explanation && (
                          <div className="text-[11px] text-slate-500 italic">Rationale: {q.explanation}</div>
                        )}
                      </div>

                      {/* Scoring & Feedback Input */}
                      <div className="mt-3 pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-bold text-slate-700">Awarded Points:</label>
                          <input
                            type="number"
                            min={0}
                            max={q.points}
                            value={score}
                            onChange={(e) => {
                              const val = Math.max(0, Math.min(q.points, Number(e.target.value) || 0));
                              setManualScores({ ...manualScores, [q.question_id]: val });
                            }}
                            className="w-16 px-2 py-1 text-xs font-bold text-center border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                          <span className="text-slate-400 font-bold">/ {q.points}</span>
                          {isAuto && (
                            <span className="text-[10px] text-slate-400 italic">
                              (Auto-marked by system)
                            </span>
                          )}
                        </div>

                        <div className="flex-1 w-full sm:w-auto">
                          <input
                            type="text"
                            value={questionFeedbacks[q.question_id] || ''}
                            onChange={(e) =>
                              setQuestionFeedbacks({
                                ...questionFeedbacks,
                                [q.question_id]: e.target.value,
                              })
                            }
                            placeholder="Add specific instructor feedback on this question..."
                            className="w-full text-xs px-2.5 py-1 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* General Feedback & Commit Checkbox */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Overall Examiner Remarks &amp; Recommendations
                  </label>
                  <textarea
                    rows={2}
                    value={generalFeedback}
                    onChange={(e) => setGeneralFeedback(e.target.value)}
                    placeholder="Provide overarching appraisal of learner performance..."
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                  />
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={commitToGradebook}
                    onChange={(e) => setCommitToGradebook(e.target.checked)}
                    className="accent-indigo-600 w-4 h-4 cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Commit Official Score into Student Gradebook
                    </span>
                    <span className="text-[11px] text-slate-500 block">
                      Syncs calculated percentage immediately into the student's continuous assessment terminal report card for {selectedExamForMarking.subject}.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmResetInModal(false);
                    setMarkingSubmission(null);
                  }}
                  className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                {(userRole === 'admin' || userRole === 'teacher') && (
                  confirmResetInModal ? (
                    <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-lg">
                      <span className="text-[11px] font-semibold text-amber-900">Clear answers so pupil rewrites?</span>
                      <button
                        type="button"
                        onClick={() => handleAllowPupilResit(markingSubmission)}
                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded cursor-pointer"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetInModal(false)}
                        className="px-2 py-1 bg-white border border-slate-300 text-slate-700 font-semibold text-xs rounded cursor-pointer"
                      >
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetInModal(true)}
                      className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                      title="Reset all answers for this pupil so they can rewrite the exam"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Answers (Rewrite)</span>
                    </button>
                  )
                )}
              </div>

              <button
                type="button"
                onClick={handleSaveCandidateMarking}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-colors shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Finalize Marking &amp; Record Results</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WORD / PDF TO ONLINE TEST CONVERTER MODAL */}
      {showDocImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-500/20 text-emerald-300 rounded-xl border border-emerald-400/30">
                  <FileUp className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">Convert Word (.docx) or PDF Exam to Online CBT Test</h3>
                  <p className="text-[11px] text-slate-300">
                    Upload a formatted Word or PDF test paper to automatically extract questions, choices, marks, and answer keys.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDocImportModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
              {/* Upload Zone + Format Guide */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <label className="lg:col-span-2 flex flex-col items-center justify-center p-6 border-2 border-dashed border-indigo-300 hover:border-indigo-500 bg-indigo-50/40 rounded-xl cursor-pointer transition-colors text-center">
                  <input
                    type="file"
                    accept=".docx,.doc,.pdf,.txt"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      handleDocFileChange(f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  {isParsingDoc ? (
                    <div className="flex flex-col items-center gap-2 text-indigo-700">
                      <Loader2 className="w-8 h-8 animate-spin" />
                      <span className="font-bold text-xs">Extracting questions from {docFileName}...</span>
                    </div>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-indigo-600 mb-2" />
                      <div className="font-bold text-slate-900 text-sm">
                        {docFileName ? `Selected: ${docFileName}` : 'Click to Upload Word (.docx) or PDF (.pdf)'}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 max-w-md">
                        Supports numbered questions (<span className="font-mono">1.</span> / <span className="font-mono">Q1.</span>), options (<span className="font-mono">A) B) C) D)</span>), True/False, Short Answer, marks (<span className="font-mono">[5 marks]</span>), and <span className="font-mono">Answer: B</span> or trailing Answer Key.
                      </p>
                    </>
                  )}
                </label>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col justify-between space-y-3">
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-1.5 mb-1.5">
                      <FileText className="w-4 h-4 text-indigo-600" />
                      <span>Supported Answer Key Formats</span>
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-600 list-disc list-inside">
                      <li>Line below question: <code className="font-mono bg-white px-1 rounded">Answer: B</code></li>
                      <li>Asterisk on option: <code className="font-mono bg-white px-1 rounded">*B) 42</code></li>
                      <li>Bolded option text in Word</li>
                      <li>Answer Key section at end of file</li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadSampleTemplate}
                    className="w-full py-1.5 px-3 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Sample Format</span>
                  </button>
                </div>
              </div>

              {docImportError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{docImportError}</span>
                </div>
              )}

              {/* Optional Paste / Edit Raw Text Area */}
              <details className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <summary className="font-bold text-slate-700 cursor-pointer select-none">
                  Paste or Edit Extracted Document Text (Optional)
                </summary>
                <div className="mt-3 space-y-2">
                  <textarea
                    rows={5}
                    value={docPasteText}
                    onChange={(e) => setDocPasteText(e.target.value)}
                    placeholder={'1. What is 2 + 2?\nA) 3\nB) 4\nC) 5\nD) 6\nAnswer: B'}
                    className="w-full p-2.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleParsePastedDocText}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Re-Parse Text into Questions
                    </button>
                  </div>
                </div>
              </details>

              {/* Parsed Preview */}
              {parsedDoc && (
                <div className="space-y-4">
                  {parsedDoc.warnings.length > 0 && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Review Notes ({parsedDoc.warnings.length})</span>
                      </div>
                      <ul className="list-disc list-inside text-[11px] space-y-0.5">
                        {parsedDoc.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {docImportMode === 'new' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Exam Title *</label>
                        <input
                          type="text"
                          value={importTitle}
                          onChange={(e) => setImportTitle(e.target.value)}
                          className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Subject *</label>
                        <select
                          value={importSubject}
                          onChange={(e) => setImportSubject(e.target.value)}
                          className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-medium"
                        >
                          {subjects.map((s) => (
                            <option key={s.name} value={s.name}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Target Class *</label>
                        <select
                          value={importClassId}
                          onChange={(e) => setImportClassId(Number(e.target.value))}
                          className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-medium"
                        >
                          {classes.map((c) => (
                            <option key={c.class_id} value={c.class_id}>
                              {c.class_name} {c.section}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Duration (Mins)</label>
                        <input
                          type="number"
                          min={1}
                          value={importDuration}
                          onChange={(e) => setImportDuration(Math.max(1, Number(e.target.value) || 30))}
                          className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Pass Mark (%)</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={importPassing}
                          onChange={(e) => setImportPassing(Number(e.target.value) || 50)}
                          className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold"
                        />
                      </div>
                      <div className="sm:col-span-2 flex flex-col justify-center gap-1.5 pt-2">
                        <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={importAllowRetake}
                            onChange={(e) => setImportAllowRetake(e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 cursor-pointer"
                          />
                          <span>Allow learners to request redo / re-do test</span>
                        </label>
                        {importAllowRetake && (
                          <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-indigo-800 cursor-pointer ml-6">
                            <input
                              type="checkbox"
                              checked={importRequireRedoApproval}
                              onChange={(e) => setImportRequireRedoApproval(e.target.checked)}
                              className="w-3.5 h-3.5 rounded border-indigo-300 text-indigo-600 cursor-pointer"
                            />
                            <span>Require teacher approval before redo</span>
                          </label>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Extracted Questions Preview List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-900">
                        Converted Questions ({importQuestions.length})
                      </h4>
                      <span className="text-xs font-semibold text-indigo-700">
                        Total: {importQuestions.reduce((sum, q) => sum + (Number(q.points) || 0), 0)} Marks
                      </span>
                    </div>

                    {importQuestions.map((q, idx) => {
                      const opts = q.options || [];
                      const selectedIdx =
                        q.question_type === 'multiple_choice'
                          ? resolveObjectiveOptionIndex(opts, q.correct_answer)
                          : -1;

                      return (
                        <div
                          key={q.question_id || idx}
                          className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-[11px]">
                                {idx + 1}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold uppercase text-slate-700">
                                {q.question_type.replace('_', ' ')}
                              </span>
                              <span className="text-[11px] font-semibold text-slate-500">
                                {q.points} pts
                              </span>
                            </div>

                            {q.question_type === 'multiple_choice' && selectedIdx === -1 && (
                              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                                Click correct answer below
                              </span>
                            )}
                          </div>

                          <p className="font-semibold text-slate-900">{q.question_text}</p>

                          {q.question_type === 'multiple_choice' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                              {opts.map((opt, optIdx) => {
                                if (!opt.trim()) return null;
                                const letter = String.fromCharCode(65 + optIdx);
                                const isSel = selectedIdx === optIdx;
                                return (
                                  <label
                                    key={optIdx}
                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                                      isSel
                                        ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold'
                                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`import_ans_${q.question_id}`}
                                      checked={isSel}
                                      onChange={() => {
                                        const updated = [...importQuestions];
                                        updated[idx] = { ...updated[idx], correct_answer: opt };
                                        setImportQuestions(updated);
                                      }}
                                      className="accent-emerald-600 cursor-pointer"
                                    />
                                    <span className="font-mono font-bold">{letter}.</span>
                                    <span className="flex-1">{opt}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}

                          {q.question_type === 'true_false' && (
                            <div className="flex items-center gap-4 pt-1">
                              <span className="text-[11px] font-bold text-slate-600">Correct Answer:</span>
                              {(['True', 'False'] as const).map((tf) => (
                                <label key={tf} className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                                  <input
                                    type="radio"
                                    name={`import_tf_${q.question_id}`}
                                    checked={q.correct_answer === tf}
                                    onChange={() => {
                                      const updated = [...importQuestions];
                                      updated[idx] = { ...updated[idx], correct_answer: tf };
                                      setImportQuestions(updated);
                                    }}
                                    className="accent-emerald-600 cursor-pointer"
                                  />
                                  <span>{tf}</span>
                                </label>
                              ))}
                            </div>
                          )}

                          {q.question_type === 'short_answer' && (
                            <div className="space-y-1.5 bg-purple-50/70 border border-purple-200 rounded-lg p-2.5 text-[11px]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-purple-900">Correct One-Word / Model Answer:</span>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    canAutoMarkShortAnswer(q)
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {canAutoMarkShortAnswer(q) ? 'Auto-Marked' : 'Manual Grading'}
                                </span>
                              </div>
                              <input
                                type="text"
                                value={q.correct_answer || ''}
                                onChange={(e) => {
                                  const updated = [...importQuestions];
                                  updated[idx] = { ...updated[idx], correct_answer: e.target.value };
                                  setImportQuestions(updated);
                                }}
                                placeholder="Type one-word / exact answer (or leave blank for manual grading)..."
                                className="w-full px-2.5 py-1 bg-white border border-purple-200 rounded text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowDocImportModal(false)}
                className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={importQuestions.length === 0}
                  onClick={handleSendImportedToEditor}
                  className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 disabled:opacity-40 text-indigo-800 font-bold rounded-xl cursor-pointer transition-colors"
                >
                  {docImportMode === 'append_to_editor' ? 'Add to Current Exam' : 'Open in Question Editor'}
                </button>
                {docImportMode === 'new' && (
                  <button
                    type="button"
                    disabled={importQuestions.length === 0}
                    onClick={handlePublishImportedExam}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold rounded-xl cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Publish Online Test Now</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EXTRACT ONLINE EXAM MARKS TO REPORT CARD MODAL (WITH RENAME OPTION) */}
      {extractModalExam && (() => {
        const examSubs = dbStore.getOnlineExamSubmissions(extractModalExam.exam_id);
        const termCols = dbStore.getAssessmentColumns(extractTerm);
        const examMax = Math.max(1, Number(extractModalExam.total_marks) || 100);
        const selectedTargetCol = termCols.find((c) => c.id === extractTargetColumnId);
        const effectiveTargetMax =
          extractScaleMode === 'percentage_100'
            ? 100
            : extractScaleMode === 'keep_exam_max'
            ? examMax
            : extractTargetMode === 'existing' && selectedTargetCol
            ? selectedTargetCol.max_marks
            : Math.max(1, Number(extractCustomMax) || examMax);

        const computePreviewMark = (sub: OnlineExamSubmission): number => {
          if (extractScaleMode === 'percentage_100') {
            return Math.max(0, Math.min(100, Number(sub.percentage) || 0));
          }
          if (extractScaleMode === 'keep_exam_max') {
            return Math.max(0, Math.min(effectiveTargetMax, Math.round((Number(sub.total_score) || 0) * 10) / 10));
          }
          return Math.max(
            0,
            Math.min(
              effectiveTargetMax,
              Math.round(((Number(sub.total_score) || 0) / examMax) * effectiveTargetMax * 10) / 10
            )
          );
        };

        const ungradedCount = examSubs.filter((s) => s.status === 'submitted').length;
        const termOptions = Array.from(
          new Set([
            ...dbStore.getAvailableTerms(),
            dbStore.getCurrentTerm(),
            extractModalExam.term || dbStore.getCurrentTerm(),
          ])
        );
        const classStudentsCount = dbStore.getStudents().filter((st) => st.class_id === extractModalExam.class_id).length;
        const missingCount = Math.max(0, classStudentsCount - examSubs.length);

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
              {/* Header */}
              <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-emerald-500/20 text-emerald-300 rounded-xl border border-emerald-400/30">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold">Extract Online Exam Marks to Report Card</h3>
                    <p className="text-[11px] text-slate-300">
                      {extractModalExam.title} · {extractModalExam.subject} · {extractModalExam.class_name} (Out of {examMax} Marks)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setExtractModalExam(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
                {extractError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{extractError}</span>
                  </div>
                )}

                {ungradedCount > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>{ungradedCount}</strong> submission(s) still have ungraded open/short-answer questions. Objective marks are included automatically, or you can mark them first in Submissions &amp; Marking.
                    </span>
                  </div>
                )}

                {/* Step 1: Rename Test & Term */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Test Name on Report Card (Rename Test) *
                      </label>
                      <input
                        type="text"
                        value={extractRenamedTest}
                        onChange={(e) => setExtractRenamedTest(e.target.value)}
                        placeholder="e.g. TEST 1, QUIZ 2, MIDTERM, END OF TERM"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className="text-[10px] font-semibold uppercase text-slate-500">Quick Rename:</span>
                        {['TEST 1', 'TEST 2', 'TEST 3', 'MIDTERM', 'QUIZ 1', 'END OF TERM'].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setExtractRenamedTest(preset);
                              setExtractColumnCategory(preset === 'END OF TERM' ? 'end_of_term' : 'ca');
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer transition-colors ${
                              extractRenamedTest.trim().toUpperCase() === preset
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white hover:bg-emerald-50 text-slate-700 border-slate-300'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Report Card Term / Period
                      </label>
                      <YearTermSelector
                        value={extractTerm}
                        onChange={(nextTerm) => {
                          setExtractTerm(nextTerm);
                          const nextCols = dbStore.getAssessmentColumns(nextTerm);
                          setExtractTargetColumnId(nextCols[0]?.id || '');
                        }}
                        availableTerms={termOptions}
                        compact
                      />
                      <label className="inline-flex items-center gap-1.5 mt-2.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={extractAlsoRenameExam}
                          onChange={(e) => setExtractAlsoRenameExam(e.target.checked)}
                          className="accent-emerald-600 rounded cursor-pointer"
                        />
                        <span>Also rename online exam title to match</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Step 2: Destination Column & Scaling */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
                    <div className="font-bold text-slate-900">Destination Column on Report Card</div>
                    <div className="space-y-2">
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="extractTargetMode"
                          checked={extractTargetMode === 'new_custom'}
                          onChange={() => setExtractTargetMode('new_custom')}
                          className="mt-0.5 accent-emerald-600 cursor-pointer"
                        />
                        <div>
                          <span className="font-semibold text-slate-900 block">
                            Create / Use Column "{extractRenamedTest.trim().toUpperCase() || 'ONLINE TEST'}"
                          </span>
                          <span className="text-[11px] text-slate-500">
                            Adds or updates this named test row and column for {extractTerm}.
                          </span>
                        </div>
                      </label>

                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="extractTargetMode"
                          checked={extractTargetMode === 'existing'}
                          onChange={() => setExtractTargetMode('existing')}
                          disabled={termCols.length === 0}
                          className="mt-0.5 accent-emerald-600 cursor-pointer"
                        />
                        <div className="flex-1">
                          <span className="font-semibold text-slate-900 block">
                            Extract Into Existing Period Test Column (and rename if edited)
                          </span>
                          {extractTargetMode === 'existing' && termCols.length > 0 && (
                            <select
                              value={extractTargetColumnId}
                              onChange={(e) => {
                                const cid = e.target.value;
                                setExtractTargetColumnId(cid);
                                const matched = termCols.find((c) => c.id === cid);
                                if (matched) {
                                  setExtractColumnCategory(matched.category === 'end_of_term' ? 'end_of_term' : 'ca');
                                }
                              }}
                              className="mt-1.5 w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                            >
                              {termCols.map((col) => (
                                <option key={col.id} value={col.id}>
                                  {col.label} (Max {col.max_marks} · {col.category === 'end_of_term' ? 'End of Term' : 'C.A'})
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </label>
                    </div>

                    {extractTargetMode === 'new_custom' && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Assessment Category
                        </label>
                        <select
                          value={extractColumnCategory}
                          onChange={(e) => setExtractColumnCategory(e.target.value as 'ca' | 'end_of_term')}
                          className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                        >
                          <option value="ca">Continuous Assessment (C.A Test)</option>
                          <option value="end_of_term">End of Term Exam</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
                    <div className="font-bold text-slate-900">Marks Scaling &amp; Report Options</div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="extractScaleMode"
                          checked={extractScaleMode === 'keep_exam_max'}
                          onChange={() => setExtractScaleMode('keep_exam_max')}
                          className="accent-emerald-600 cursor-pointer"
                        />
                        <span className="font-medium text-slate-800">
                          Keep actual online exam score (out of <strong>{examMax}</strong>)
                        </span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="extractScaleMode"
                          checked={extractScaleMode === 'percentage_100'}
                          onChange={() => setExtractScaleMode('percentage_100')}
                          className="accent-emerald-600 cursor-pointer"
                        />
                        <span className="font-medium text-slate-800">
                          Convert to percentage (out of <strong>100%</strong>)
                        </span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="extractScaleMode"
                          checked={extractScaleMode === 'fit_target_max'}
                          onChange={() => setExtractScaleMode('fit_target_max')}
                          className="accent-emerald-600 cursor-pointer"
                        />
                        <span className="font-medium text-slate-800">
                          Scale proportionally to custom max marks:
                        </span>
                        {extractTargetMode === 'new_custom' ? (
                          <input
                            type="number"
                            min={1}
                            max={200}
                            value={extractCustomMax}
                            onChange={(e) => {
                              setExtractScaleMode('fit_target_max');
                              setExtractCustomMax(Math.max(1, Number(e.target.value) || 20));
                            }}
                            className="w-16 px-2 py-0.5 border border-slate-300 rounded text-center font-mono font-bold"
                          />
                        ) : (
                          <span className="font-mono font-bold text-indigo-700">
                            {selectedTargetCol?.max_marks || 20}
                          </span>
                        )}
                      </label>
                    </div>

                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                        <input
                          type="checkbox"
                          checked={extractAddToReportCard}
                          onChange={(e) => setExtractAddToReportCard(e.target.checked)}
                          className="accent-emerald-600 w-3.5 h-3.5 cursor-pointer"
                        />
                        <span>Display "{extractRenamedTest.trim().toUpperCase() || 'TEST'}" as a column on Printable Report Card</span>
                      </label>

                      {missingCount > 0 && (
                        <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                          <input
                            type="checkbox"
                            checked={extractMarkMissingDns}
                            onChange={(e) => setExtractMarkMissingDns(e.target.checked)}
                            className="accent-rose-600 w-3.5 h-3.5 cursor-pointer"
                          />
                          <span>
                            Mark <strong>{missingCount}</strong> non-submitting class pupil(s) as <strong>DNS</strong> for this test only
                          </span>
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                {/* Step 3: Candidate Preview Table */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                    <span className="font-bold text-slate-800">
                      Candidate Marks to Extract ({extractSelectedStudentIds.length} of {examSubs.length} selected)
                    </span>
                    {examSubs.length > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setExtractSelectedStudentIds(examSubs.map((s) => s.student_id))}
                          className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                        >
                          Select All
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => setExtractSelectedStudentIds([])}
                          className="text-[11px] font-semibold text-slate-600 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>

                  {examSubs.length === 0 ? (
                    <div className="p-6 text-center text-slate-500">
                      No learners have submitted "{extractModalExam.title}" yet.
                    </div>
                  ) : (
                    <div className="max-h-56 overflow-y-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                          <tr>
                            <th className="py-2 px-3 w-8"></th>
                            <th className="py-2 px-3">Learner Name</th>
                            <th className="py-2 px-3">Admission No</th>
                            <th className="py-2 px-3 text-center">Online Score</th>
                            <th className="py-2 px-3 text-center">Status</th>
                            <th className="py-2 px-3 text-right">
                              Report Mark ({extractRenamedTest.trim().toUpperCase() || 'TEST'})
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {examSubs.map((sub) => {
                            const checked = extractSelectedStudentIds.includes(sub.student_id);
                            const previewVal = computePreviewMark(sub);
                            return (
                              <tr key={sub.submission_id} className={checked ? 'bg-emerald-50/30' : 'opacity-60'}>
                                <td className="py-2 px-3">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setExtractSelectedStudentIds((prev) =>
                                          prev.includes(sub.student_id) ? prev : [...prev, sub.student_id]
                                        );
                                      } else {
                                        setExtractSelectedStudentIds((prev) =>
                                          prev.filter((id) => id !== sub.student_id)
                                        );
                                      }
                                    }}
                                    className="accent-emerald-600 cursor-pointer"
                                  />
                                </td>
                                <td className="py-2 px-3 font-semibold text-slate-900">{sub.student_name}</td>
                                <td className="py-2 px-3 font-mono text-slate-600">{sub.admission_no}</td>
                                <td className="py-2 px-3 text-center font-semibold">
                                  {sub.total_score} / {examMax} ({sub.percentage}%)
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      sub.status === 'marked'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {sub.status === 'marked' ? 'Marked' : 'Needs Grading'}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-emerald-800">
                                  {previewVal} / {effectiveTargetMax}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setExtractModalExam(null)}
                  className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmExtractMarks}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>
                    Extract {extractSelectedStudentIds.length} Mark{extractSelectedStudentIds.length === 1 ? '' : 's'} to Report
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {showSyllabusToTestModal && (
        <LazyModuleBoundary name="Syllabus Test Generator" modal>
          <SyllabusToTestModal
            onClose={() => setShowSyllabusToTestModal(false)}
            userRole={userRole}
            currentUserName={currentUserName}
            teacherId={teacherProfile?.teacher_id}
            defaultClassId={
              selectedClassFilter !== 'all'
                ? Number(selectedClassFilter)
                : classes[0]?.class_id || 1
            }
            onTestPublished={(exam, extras) => {
              setShowSyllabusToTestModal(false);
              refreshData();
              showToast(
                `Published syllabus test "${exam.title}" (${exam.questions.length} questions, ${exam.total_marks} marks)` +
                  (extras?.savedSyllabusTitle
                    ? ` and saved "${extras.savedSyllabusTitle}" to class syllabus.`
                    : '.')
              );
            }}
            onOpenInQuestionEditor={(draft: SyllabusToTestEditorDraft) => {
              setShowSyllabusToTestModal(false);
              setEditingExamId(null);
              setFormTitle(draft.title);
              setFormSubject(draft.subject);
              setFormClassId(draft.classId);
              setFormTerm(selectedTermFilter !== 'all' ? selectedTermFilter : dbStore.getCurrentTerm());
              setFormDuration(draft.durationMinutes);
              setFormPassingScore(draft.passingPercentage);
              setFormInstructions(draft.instructions);
              setFormStatus('published');
              setFormStartDate('');
              setFormEndDate('');
              setFormAllowRetake(draft.allowRetake);
              setFormRequireRedoApproval(draft.requireRedoApproval);
              setFormShuffleQuestions(false);
              setFormShuffleOptions(false);
              setFormShowResultsImmediately(true);
              setFormProctoringEnabled(true);
              setFormMaxCheatingWarnings(3);
              setFormAutoSubmitOnCheating(true);
            setFormQuestions(draft.questions);
            setShowEditorModal(true);
            showToast(`Loaded ${draft.questions.length} syllabus question(s) into the exam editor.`);
          }}
        />
        </LazyModuleBoundary>
      )}

      {/* Delete Exam Confirmation Modal (Replaces browser confirm) */}
      {examToDelete && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setExamToDelete(null);
          }}
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-rose-100 text-rose-700 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Delete Online CBT Exam?</h3>
                <p className="text-xs text-slate-500">This removes the test paper and all candidate submissions.</p>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 font-semibold">
              {examToDelete.title} ({examToDelete.subject} · {examToDelete.class_name || `Class #${examToDelete.class_id}`})
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setExamToDelete(null)}
                className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteExam}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Delete Exam &amp; Submissions
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Question Paper & Teacher Answer Key Modal */}
      {printableExamPaper && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setPrintableExamPaper(null);
          }}
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div className="flex items-center gap-2.5">
                <Printer className="w-4 h-4 text-indigo-300" />
                <div>
                  <h3 className="text-sm font-bold">
                    {printableExamPaper.showAnswers ? 'Teacher Mark Scheme & Answer Key' : 'Printable Student Question Paper'}
                  </h3>
                  <p className="text-[11px] text-slate-300">{printableExamPaper.exam.title}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPrintableExamPaper((prev) => (prev ? { ...prev, showAnswers: !prev.showAnswers } : null))
                  }
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {printableExamPaper.showAnswers ? 'Hide Answer Key (Student Copy)' : 'Show Answer Key (Teacher Copy)'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Paper</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintableExamPaper(null)}
                  className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 overflow-y-auto space-y-5 text-slate-900 bg-white">
              <div className="border-b-2 border-slate-900 pb-4 text-center space-y-1">
                <div className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  {dbStore.getSystemInfo().school_name}
                </div>
                <h2 className="text-lg font-extrabold uppercase tracking-tight">{printableExamPaper.exam.title}</h2>
                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-semibold text-slate-700 pt-1">
                  <span>Subject: {printableExamPaper.exam.subject}</span>
                  <span>Class: {printableExamPaper.exam.class_name || `Class #${printableExamPaper.exam.class_id}`}</span>
                  <span>Duration: {printableExamPaper.exam.duration_minutes} Minutes</span>
                  <span>Total Marks: {printableExamPaper.exam.total_marks}</span>
                </div>
                {printableExamPaper.showAnswers && (
                  <div className="inline-block mt-2 px-3 py-0.5 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded text-[11px] font-bold uppercase">
                    Confidential — Teacher Mark Scheme &amp; Answer Key
                  </div>
                )}
              </div>

              {!printableExamPaper.showAnswers && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs border border-slate-300 rounded-lg p-3">
                  <div>
                    <span className="font-bold">Candidate Name:</span> _______________________________________
                  </div>
                  <div>
                    <span className="font-bold">Admission No:</span> _______________________
                  </div>
                </div>
              )}

              {printableExamPaper.exam.instructions && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs whitespace-pre-line">
                  <span className="font-bold block mb-1 uppercase text-[11px] text-slate-600">Instructions to Candidates:</span>
                  {printableExamPaper.exam.instructions}
                </div>
              )}

              <div className="space-y-5">
                {printableExamPaper.exam.questions.map((q, idx) => (
                  <div key={q.question_id} className="space-y-2 pb-3 border-b border-slate-100 last:border-b-0">
                    <div className="flex items-start justify-between gap-4 text-xs sm:text-sm">
                      <p className="font-semibold text-slate-900 whitespace-pre-line">
                        <span className="font-extrabold mr-1.5">{idx + 1}.</span>
                        {q.question_text}
                      </p>
                      <span className="font-mono text-xs font-bold text-slate-600 shrink-0">[{q.points} mks]</span>
                    </div>

                    {q.question_type === 'multiple_choice' && q.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-5 text-xs">
                        {q.options.map((opt, oIdx) => {
                          const letter = String.fromCharCode(65 + oIdx);
                          const isCorrect =
                            printableExamPaper.showAnswers &&
                            resolveObjectiveOptionIndex(q.options || [], q.correct_answer) === oIdx;
                          return (
                            <div
                              key={oIdx}
                              className={`px-2 py-1 rounded ${
                                isCorrect ? 'bg-emerald-50 border border-emerald-300 font-bold text-emerald-900' : 'text-slate-700'
                              }`}
                            >
                              <span className="font-bold mr-1.5">{letter})</span>
                              <span>{opt}</span>
                              {isCorrect && <span className="ml-2 text-[10px] uppercase text-emerald-700">(Correct)</span>}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {q.question_type === 'true_false' && (
                      <div className="pl-5 text-xs flex items-center gap-6 text-slate-700">
                        <span className={printableExamPaper.showAnswers && q.correct_answer === 'True' ? 'font-bold text-emerald-800 underline' : ''}>
                          [ &nbsp; ] True
                        </span>
                        <span className={printableExamPaper.showAnswers && q.correct_answer === 'False' ? 'font-bold text-emerald-800 underline' : ''}>
                          [ &nbsp; ] False
                        </span>
                      </div>
                    )}

                    {q.question_type === 'short_answer' && !printableExamPaper.showAnswers && (
                      <div className="pl-5 space-y-2 pt-1">
                        <div className="border-b border-dashed border-slate-300 h-5" />
                        <div className="border-b border-dashed border-slate-300 h-5" />
                      </div>
                    )}

                    {printableExamPaper.showAnswers && (
                      <div className="ml-5 p-2 bg-emerald-50/70 border border-emerald-200 rounded text-[11px] text-emerald-900 space-y-0.5">
                        <div>
                          <span className="font-bold">Answer Key:</span> {formatObjectiveAnswerDisplay(q, q.correct_answer)}
                        </div>
                        {q.explanation && (
                          <div className="text-slate-600 italic">Rationale: {q.explanation}</div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
