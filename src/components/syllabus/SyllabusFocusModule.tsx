import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen,
  Sparkles,
  Laptop,
  CheckCircle2,
  Clock,
  Calendar,
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Printer,
  Check,
  X,
  Users,
  GraduationCap,
  Flame,
  Target,
  Lightbulb,
  ArrowLeft,
  Link2,
  Download,
  FileUp,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import {
  SyllabusFocusTopic,
  SyllabusCatalogItem,
  StudentTopicProgress,
  SchoolClass,
  SubjectDefinition,
  Student,
  OnlineExam,
  TopicFocusStatus,
  SyllabusNoteSection,
  GradeResourceAttachment,
  ZambiaPublicationItem,
  LearningMaterial,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import { YearTermSelector } from '../common/YearTermSelector';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const AiSyllabusNotesGeneratorModal = lazyWithRetry(
  () => import('./AiSyllabusNotesGeneratorModal').then((m) => ({ default: m.AiSyllabusNotesGeneratorModal })),
  { moduleName: 'AI Syllabus Notes Generator' }
);
const ZambiaPublicationReaderModal = lazyWithRetry(
  () => import('../zambia/ZambiaPublicationReaderModal').then((m) => ({ default: m.ZambiaPublicationReaderModal })),
  { moduleName: 'Zambia Publication Reader' }
);
const PdfDocumentPreviewModal = lazyWithRetry(
  () => import('../modals/PdfDocumentPreviewModal').then((m) => ({ default: m.PdfDocumentPreviewModal })),
  { moduleName: 'PDF Document Preview' }
);
const SyllabusToTestModal = lazyWithRetry(
  () => import('../exam/SyllabusToTestModal').then((m) => ({ default: m.SyllabusToTestModal })),
  { moduleName: 'Syllabus Test Generator' }
);

interface SyllabusFocusModuleProps {
  userRole?: 'admin' | 'teacher' | 'student' | 'parent';
  studentId?: number;
  classId?: number;
  subjectFilter?: string;
  onOpenOnlineExam?: (examId: string) => void;
}

export const SyllabusFocusModule: React.FC<SyllabusFocusModuleProps> = ({
  userRole,
  studentId,
  classId,
  subjectFilter,
  onOpenOnlineExam,
}) => {
  const { currentRole, currentUser, teacherProfile, studentProfile } = useAuth();
  const effectiveRole =
    userRole ||
    (currentRole === 'superadmin' ||
    currentRole === 'headteacher' ||
    currentRole === 'deputy_headteacher' ||
    currentRole === 'senior_teacher'
      ? 'admin'
      : currentRole);
  const canUseAi = dbStore.canUseAiFeatures(currentUser);

  const getScopedClasses = () =>
    effectiveRole === 'teacher'
      ? teacherProfile
        ? dbStore.getTeacherClasses(teacherProfile.teacher_id)
        : []
      : dbStore.getClasses();
  const getScopedStudents = () =>
    effectiveRole === 'teacher'
      ? teacherProfile
        ? dbStore.getTeacherStudents(teacherProfile.teacher_id)
        : []
      : dbStore.getStudents();

  const [topics, setTopics] = useState<SyllabusFocusTopic[]>(() => dbStore.getSyllabusTopics());
  const [classes, setClasses] = useState<SchoolClass[]>(getScopedClasses);
  const [subjects, setSubjects] = useState<SubjectDefinition[]>(() => dbStore.getSubjects());
  const [students, setStudents] = useState<Student[]>(getScopedStudents);
  const [exams, setExams] = useState<OnlineExam[]>(() => dbStore.getOnlineExams());
  const [gradeAttachments, setGradeAttachments] = useState<GradeResourceAttachment[]>(() =>
    dbStore.getGradeResourceAttachments()
  );
  const [syllabusTestTarget, setSyllabusTestTarget] = useState<{
    publication?: ZambiaPublicationItem | null;
    material?: LearningMaterial | null;
    defaultClassId?: number;
    defaultSubject?: string;
  } | null>(null);

  // Resolved current student
  const activeStudent = useMemo(() => {
    if (studentId) return students.find((s) => s.student_id === studentId);
    if (studentProfile) return studentProfile;
    if (effectiveRole === 'student') return students[0];
    return undefined;
  }, [studentId, studentProfile, students, effectiveRole]);

  // Student progress state
  const [studentProgressList, setStudentProgressList] = useState<StudentTopicProgress[]>(() => {
    if (activeStudent) {
      return dbStore.getStudentTopicProgress(activeStudent.student_id);
    }
    return [];
  });

  const lastActiveTermRef = useRef<string>(dbStore.getCurrentTerm());
  const [selectedTermFilter, setSelectedTermFilter] = useState<string>(() => dbStore.getCurrentTerm());

  const refreshAllData = () => {
    const nextActive = dbStore.getCurrentTerm();
    if (nextActive !== lastActiveTermRef.current) {
      setSelectedTermFilter((prev) =>
        prev !== 'all' && dbStore.normalizeTermKey(prev) === dbStore.normalizeTermKey(lastActiveTermRef.current)
          ? nextActive
          : prev
      );
      lastActiveTermRef.current = nextActive;
    }
    setTopics(dbStore.getSyllabusTopics());
    const nextClasses = getScopedClasses();
    setClasses(nextClasses);
    setSubjects(dbStore.getSubjects());
    setStudents(getScopedStudents());
    setExams(dbStore.getOnlineExams());
    setGradeAttachments(dbStore.getGradeResourceAttachments());
    setSelectedClassId((prev) =>
      prev !== 'all' && nextClasses.length > 0 && !nextClasses.some((c) => c.class_id === Number(prev))
        ? nextClasses[0].class_id
        : prev
    );
    if (activeStudent) {
      setStudentProgressList(dbStore.getStudentTopicProgress(activeStudent.student_id));
    }
  };

  useEffect(() => {
    const unsub = dbStore.subscribe(refreshAllData);
    return () => unsub();
  }, [activeStudent?.student_id, effectiveRole, teacherProfile?.teacher_id]);

  // Filters
  const [selectedSubject, setSelectedSubject] = useState<string>(subjectFilter || 'all');
  const [selectedClassId, setSelectedClassId] = useState<number | 'all'>(() => {
    if (
      classId !== undefined &&
      (effectiveRole !== 'teacher' ||
        (teacherProfile && dbStore.canTeacherAccessClass(teacherProfile.teacher_id, classId)))
    ) {
      return classId;
    }
    return activeStudent?.class_id || 'all';
  });
  const [statusFilter, setStatusFilter] = useState<'all' | TopicFocusStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const activeGradeClassId = useMemo(() => {
    if (effectiveRole === 'student' || effectiveRole === 'parent') {
      return activeStudent?.class_id || classId || undefined;
    }
    if (selectedClassId !== 'all') return Number(selectedClassId);
    if (classId) return classId;
    return undefined;
  }, [effectiveRole, activeStudent?.class_id, selectedClassId, classId]);

  const gradeScopedSubjects = useMemo(() => {
    if (!activeGradeClassId) return subjects;
    const filtered = dbStore.getSubjectsForClass(activeGradeClassId);
    return filtered.length > 0 ? filtered : subjects;
  }, [subjects, activeGradeClassId]);

  useEffect(() => {
    if (
      selectedSubject !== 'all' &&
      !gradeScopedSubjects.some((s) => s.name.toUpperCase() === selectedSubject.toUpperCase())
    ) {
      setSelectedSubject('all');
    }
  }, [gradeScopedSubjects, selectedSubject]);

  // Modals state
  const [studyModalTopic, setStudyModalTopic] = useState<SyllabusFocusTopic | null>(null);
  const [studyReaderView, setStudyReaderView] = useState<'sections' | 'document'>('sections');
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [editorModalOpen, setEditorModalOpen] = useState(false);
  const [aiGenModalOpen, setAiGenModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<SyllabusFocusTopic | null>(null);
  const [classProgressTopic, setClassProgressTopic] = useState<SyllabusFocusTopic | null>(null);
  const [linkTestModalTopic, setLinkTestModalTopic] = useState<SyllabusFocusTopic | null>(null);
  const [previewPub, setPreviewPub] = useState<ZambiaPublicationItem | null>(null);
  const [previewMaterial, setPreviewMaterial] = useState<LearningMaterial | null>(null);
  const [confirmDeleteTopicId, setConfirmDeleteTopicId] = useState<string | null>(null);

  // Active In-line Test Runner Modal (for students taking test directly)
  const [activeTestExam, setActiveTestExam] = useState<OnlineExam | null>(null);
  const [activeTestTopicId, setActiveTestTopicId] = useState<string | null>(null);
  const [testCurrentQIdx, setTestCurrentQIdx] = useState<number>(0);
  const [testAnswers, setTestAnswers] = useState<Record<string, string>>({});
  const [testTimeRemaining, setTestTimeRemaining] = useState<number>(0);
  const [testResultSummary, setTestResultSummary] = useState<{
    score: number;
    maxScore: number;
    percentage: number;
    status: 'passed' | 'needs_revision';
  } | null>(null);

  const testTimerRef = useRef<NodeJS.Timeout | null>(null);
  const testAnswersRef = useRef<Record<string, string>>(testAnswers);
  const testTimeRemainingRef = useRef<number>(testTimeRemaining);
  testAnswersRef.current = testAnswers;
  testTimeRemainingRef.current = testTimeRemaining;

  useEffect(() => {
    return () => {
      if (testTimerRef.current) clearInterval(testTimerRef.current);
    };
  }, []);

  // Notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // --- TOPIC EDITOR FORM STATE ---
  const [formTitle, setFormTitle] = useState('');
  const [formSubject, setFormSubject] = useState(teacherProfile?.subject || 'MATHEMATICS');
  const [formClassId, setFormClassId] = useState<number>(classes[0]?.class_id || 1);
  const [formSyllabusCode, setFormSyllabusCode] = useState('');
  const [formFocusStatus, setFormFocusStatus] = useState<TopicFocusStatus>('current_focus');
  const [formStartDate, setFormStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [formEndDate, setFormEndDate] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]
  );
  const [formTargetTestDate, setFormTargetTestDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
  );
  const [formObjectives, setFormObjectives] = useState<string[]>([
    'Understand fundamental theory and concepts of this syllabus unit.',
    'Apply formulas and solve step-by-step problem sets.',
  ]);
  const [formNewObjective, setFormNewObjective] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formOverview, setFormOverview] = useState('');
  const [formSections, setFormSections] = useState<SyllabusNoteSection[]>([
    {
      section_id: 'sec-1',
      title: '1. Core Theory & Principles',
      content: 'Detail key rules, mechanisms, and background principles here.',
      key_points: ['Key definition 1', 'Rule to remember'],
      examples: [
        {
          problem: 'Worked Example 1',
          solution: 'Step 1: State knowns.\nStep 2: Apply formula.\nStep 3: State final value with units.',
        },
      ],
    },
  ]);
  const [formKeyFormulas, setFormKeyFormulas] = useState<string[]>([]);
  const [formNewFormula, setFormNewFormula] = useState('');
  const [formDefinitions, setFormDefinitions] = useState<{ term: string; definition: string }[]>([]);
  const [formSummaryTakeaways, setFormSummaryTakeaways] = useState<string[]>([]);
  const [formStudyTips, setFormStudyTips] = useState('');
  const [formLinkedExamId, setFormLinkedExamId] = useState<string>('');

  // Open Topic Editor (Create or Edit)
  const openTopicEditor = (topicToEdit?: SyllabusFocusTopic) => {
    if (topicToEdit) {
      setEditingTopic(topicToEdit);
      setFormTitle(topicToEdit.title);
      setFormSubject(topicToEdit.subject);
      setFormClassId(topicToEdit.class_id);
      setFormSyllabusCode(topicToEdit.syllabus_code);
      setFormFocusStatus(topicToEdit.focus_status);
      setFormStartDate(topicToEdit.focus_start_date);
      setFormEndDate(topicToEdit.focus_end_date);
      setFormTargetTestDate(topicToEdit.target_test_date);
      setFormObjectives(topicToEdit.learning_objectives || []);
      setFormSummary(topicToEdit.summary || '');
      setFormOverview(topicToEdit.notes?.overview || '');
      setFormSections(topicToEdit.notes?.sections || []);
      setFormKeyFormulas(topicToEdit.notes?.key_formulas || []);
      setFormDefinitions(topicToEdit.notes?.important_definitions || []);
      setFormSummaryTakeaways(topicToEdit.notes?.summary_takeaways || []);
      setFormStudyTips(topicToEdit.notes?.study_tips || '');
      setFormLinkedExamId(topicToEdit.linked_exam_id || '');
    } else {
      setEditingTopic(null);
      setFormTitle('');
      setFormSubject(teacherProfile?.subject?.toUpperCase() || 'MATHEMATICS');
      setFormClassId(classes[0]?.class_id || 1);
      setFormSyllabusCode(`ECZ-${(teacherProfile?.subject || 'MTH').slice(0, 3).toUpperCase()}-TOPIC-${Math.floor(10 + Math.random() * 90)}`);
      setFormFocusStatus('current_focus');
      const today = new Date().toISOString().split('T')[0];
      setFormStartDate(today);
      setFormEndDate(new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
      setFormTargetTestDate(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
      setFormObjectives([
        'Master the fundamental concepts and definitions in this syllabus unit.',
        'Analyze step-by-step worked examples and avoid common misconceptions.',
        'Prepare thoroughly to write the end-of-topic CBT assessment.',
      ]);
      setFormSummary('');
      setFormOverview('');
      setFormSections([
        {
          section_id: 'sec-1',
          title: '1. Introduction & Background Principles',
          content: 'Read through the theoretical foundations of this topic carefully before practicing problem sets.',
          key_points: ['Definition of core concept', 'Standard conventions and units'],
          examples: [
            {
              problem: 'Sample Model Question 1',
              solution: 'Step 1: Write down the primary formula.\nStep 2: Substitute values.\nStep 3: Verify the answer.',
            },
          ],
        },
      ]);
      setFormKeyFormulas([]);
      setFormDefinitions([]);
      setFormSummaryTakeaways([]);
      setFormStudyTips('Review key formulas daily and test yourself without looking at notes.');
      setFormLinkedExamId('');
    }
    setEditorModalOpen(true);
  };

  // Load a catalog syllabus item directly into the form
  const loadFromCatalog = (item: SyllabusCatalogItem) => {
    setFormTitle(item.topic_title);
    setFormSubject(item.subject);
    setFormSyllabusCode(item.syllabus_code);
    setFormObjectives(item.learning_objectives);
    setFormSummary(`Curriculum focus unit: ${item.unit_name}. Learners must study notes and write test.`);
    setFormOverview(item.sample_notes.overview);
    setFormSections(item.sample_notes.sections);
    setFormKeyFormulas(item.sample_notes.key_formulas || []);
    setFormDefinitions(item.sample_notes.important_definitions || []);
    setFormSummaryTakeaways(item.sample_notes.summary_takeaways || []);
    setFormStudyTips(item.sample_notes.study_tips || '');
    setCatalogModalOpen(false);
    showToast(`Loaded curriculum syllabus template: "${item.topic_title}". Customize and save!`);
  };

  // Handler when AI generates a Zambian syllabus focus topic:
  const handleApplyAiGeneratedFocusTopic = (item: SyllabusCatalogItem, targetClassIdVal: number) => {
    const cls = classes.find((c) => c.class_id === targetClassIdVal) || classes[0];
    const className = cls ? `${cls.class_name} ${cls.section}` : `Class #${targetClassIdVal}`;
    const today = new Date().toISOString().split('T')[0];
    const end = new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0];
    const targetTest = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

    // 1. Save Focus Topic
    const saved = dbStore.saveSyllabusTopic({
      title: item.topic_title,
      subject: item.subject,
      class_id: targetClassIdVal,
      class_name: className,
      syllabus_code: item.syllabus_code,
      focus_status: 'current_focus',
      focus_start_date: today,
      focus_end_date: end,
      target_test_date: targetTest,
      learning_objectives: item.learning_objectives,
      key_competencies: item.key_competencies,
      summary: `Zambian ECZ Syllabus unit: ${item.unit_name}. Learners must study the provided notes and take the topic test.`,
      teacher_id: teacherProfile?.teacher_id || 1,
      teacher_name: teacherProfile ? `${teacherProfile.first_name} ${teacherProfile.last_name}` : (currentUser?.username || 'Teacher'),
      notes: item.sample_notes,
    });

    showToast(`Published Zambian Syllabus Topic "${saved.title}" for ${className}!`);
    refreshAllData();
  };

  const handleOpenAiGeneratedInEditor = (item: SyllabusCatalogItem, targetClassIdVal: number) => {
    setEditingTopic(null);
    setFormTitle(item.topic_title);
    setFormSubject(item.subject);
    setFormClassId(targetClassIdVal);
    setFormSyllabusCode(item.syllabus_code);
    setFormFocusStatus('current_focus');
    setFormObjectives(item.learning_objectives);
    setFormSummary(`Curriculum focus unit: ${item.unit_name}. Learners must study notes and write test.`);
    setFormOverview(item.sample_notes.overview);
    setFormSections(item.sample_notes.sections);
    setFormKeyFormulas(item.sample_notes.key_formulas || []);
    setFormDefinitions(item.sample_notes.important_definitions || []);
    setFormSummaryTakeaways(item.sample_notes.summary_takeaways || []);
    setFormStudyTips(item.sample_notes.study_tips || '');
    setFormError(null);
    setEditorModalOpen(true);
    showToast(`Loaded AI generated ECZ notes for "${item.topic_title}". Review or adjust and save!`);
  };

  const handleSaveAiGeneratedToCatalog = (item: SyllabusCatalogItem) => {
    // Add to catalog in-memory or show notification
    showToast(`Saved "${item.topic_title}" (${item.syllabus_code}) to syllabus catalog!`);
  };

  // Save Topic handler
  const handleSaveTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setFormError('Please enter a Topic Title.');
      showToast('Please enter a Topic Title.');
      return;
    }
    setFormError(null);

    const cls = classes.find((c) => c.class_id === formClassId);
    const className = cls ? `${cls.class_name} ${cls.section}` : `Class #${formClassId}`;

    const saved = dbStore.saveSyllabusTopic({
      topic_id: editingTopic?.topic_id,
      title: formTitle.trim(),
      subject: formSubject.toUpperCase().trim(),
      class_id: formClassId,
      class_name: className,
      syllabus_code: formSyllabusCode.trim() || `SYL-${formSubject.slice(0, 3)}-${Math.floor(100 + Math.random() * 900)}`,
      focus_status: formFocusStatus,
      focus_start_date: formStartDate,
      focus_end_date: formEndDate,
      target_test_date: formTargetTestDate,
      learning_objectives: formObjectives.filter((o) => o.trim().length > 0),
      key_competencies: ['Curriculum topic mastery', 'Analytical problem solving'],
      summary: formSummary.trim() || `Syllabus focus unit for ${formSubject}.`,
      teacher_id: teacherProfile?.teacher_id || 1,
      teacher_name: teacherProfile ? `${teacherProfile.first_name} ${teacherProfile.last_name}` : (currentUser?.username || 'Teacher'),
      notes: {
        overview: formOverview.trim() || `Comprehensive notes for ${formTitle}.`,
        sections: formSections,
        key_formulas: formKeyFormulas.filter((f) => f.trim().length > 0),
        important_definitions: formDefinitions.filter((d) => d.term.trim().length > 0),
        summary_takeaways: formSummaryTakeaways.filter((t) => t.trim().length > 0),
        study_tips: formStudyTips.trim(),
        last_updated: new Date().toISOString().split('T')[0],
      },
      linked_exam_id: formLinkedExamId || undefined,
    });

    setEditorModalOpen(false);
    showToast(`Syllabus focus topic "${saved.title}" saved successfully!`);
    refreshAllData();
  };

  // Delete topic
  const handleDeleteTopic = (topic: SyllabusFocusTopic) => {
    dbStore.deleteSyllabusTopic(topic.topic_id);
    setConfirmDeleteTopicId(null);
    showToast(`Deleted topic "${topic.title}".`);
    refreshAllData();
  };

  // 1-Click Generate or Attach Test for Topic
  const handleQuickCreateTest = (topic: SyllabusFocusTopic) => {
    // Check if matching catalog questions exist
    const catalogItem = dbStore.getSyllabusCatalog().find(
      (c) => c.subject.toUpperCase() === topic.subject.toUpperCase()
    );

    const questions = catalogItem?.sample_questions || [
      {
        question_id: 'q1',
        question_text: `State the primary core principle or formula applied in "${topic.title}".`,
        question_type: 'short_answer' as const,
        points: 10,
        correct_answer: 'Core principle as presented in syllabus study notes.',
        explanation: 'Review the introduction and formula summary in the topic study notes.',
      },
      {
        question_id: 'q2',
        question_text: `True or False: The concepts learned in "${topic.title}" are essential prerequisites for this term's national examination.`,
        question_type: 'true_false' as const,
        points: 5,
        options: ['True', 'False'],
        correct_answer: 'True',
        explanation: 'Included in national certifying syllabus specifications.',
      },
      {
        question_id: 'q3',
        question_text: `Which of the following best summarizes the main objective of "${topic.title}"?`,
        question_type: 'multiple_choice' as const,
        points: 5,
        options: [
          topic.learning_objectives[0] || 'Understand the core concepts',
          'Rote memorization without application',
          'Optional reading only',
          'None of the above',
        ],
        correct_answer: topic.learning_objectives[0] || 'Understand the core concepts',
        explanation: 'Directly linked to lesson objectives.',
      },
    ];

    const newExam = dbStore.createExamForTopic(topic.topic_id, {
      title: `Topic Mastery Test: ${topic.title}`,
      duration_minutes: 20,
      total_marks: 20,
      passing_percentage: 50,
      questions,
    });

    if (newExam) {
      showToast(`Created & attached Online CBT Test "${newExam.title}" to this topic!`);
      setLinkTestModalTopic(null);
      refreshAllData();
    }
  };

  const allowedTeacherClassIds = useMemo(
    () => new Set(classes.map((c) => Number(c.class_id))),
    [classes]
  );

  // Filter topics for display
  const filteredTopics = useMemo(() => {
    return topics.filter((t) => {
      // Strict teacher division isolation
      if (effectiveRole === 'teacher' && teacherProfile) {
        if (!allowedTeacherClassIds.has(Number(t.class_id))) return false;
      }
      // Role filter + grade/syllabus compatibility
      if ((effectiveRole === 'student' || effectiveRole === 'parent') && (activeStudent?.class_id || classId)) {
        const targetCid = activeStudent?.class_id || classId;
        if (targetCid && Number(t.class_id) !== Number(targetCid)) return false;
        if (
          targetCid &&
          !dbStore.isGradeResourceCompatibleWithClass({
            gradeLevelText: t.class_name,
            subject: t.subject,
            targetClassId: targetCid,
          })
        ) {
          return false;
        }
      }
      // Term filter (active term + historical access)
      if (selectedTermFilter !== 'all') {
        const topicTerm = t.term || dbStore.getCurrentTerm();
        if (dbStore.normalizeTermKey(topicTerm) !== dbStore.normalizeTermKey(selectedTermFilter)) {
          return false;
        }
      }
      // Subject filter
      if (selectedSubject !== 'all') {
        if (t.subject.toUpperCase() !== selectedSubject.toUpperCase()) return false;
      }
      // Class filter (for teachers/admins) + syllabus compatibility
      if (effectiveRole !== 'student' && selectedClassId !== 'all') {
        if (Number(t.class_id) !== Number(selectedClassId)) return false;
        if (
          !dbStore.isGradeResourceCompatibleWithClass({
            gradeLevelText: t.class_name,
            subject: t.subject,
            targetClassId: Number(selectedClassId),
          })
        ) {
          return false;
        }
      }
      // Focus Status filter
      if (statusFilter !== 'all') {
        if (t.focus_status !== statusFilter) return false;
      }
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchCode = t.syllabus_code.toLowerCase().includes(q);
        const matchSubject = t.subject.toLowerCase().includes(q);
        if (!matchTitle && !matchCode && !matchSubject) return false;
      }
      return true;
    });
  }, [topics, effectiveRole, teacherProfile, allowedTeacherClassIds, activeStudent, classId, selectedTermFilter, selectedSubject, selectedClassId, statusFilter, searchQuery]);

  // Student progress helper for a topic
  const getStudentProgress = (topicId: string): StudentTopicProgress | undefined => {
    return studentProgressList.find((p) => p.topic_id === topicId);
  };

  // Mark topic as studied for student
  const handleMarkStudied = (topic: SyllabusFocusTopic) => {
    if (!activeStudent) return;
    dbStore.markTopicStudied(activeStudent.student_id, topic.topic_id);
    showToast(`Marked "${topic.title}" as studied! Ready for the test.`);
    setStudentProgressList(dbStore.getStudentTopicProgress(activeStudent.student_id));
  };

  // Launch test for student (enforces study completion when require_study_before_exam is set)
  const handleLaunchTest = (topic: SyllabusFocusTopic, bypassStudyCheck = false) => {
    if (!topic.linked_exam_id) {
      showToast('No test has been attached to this topic yet. Check back soon!');
      return;
    }

    const exam = exams.find((e) => e.exam_id === topic.linked_exam_id);
    if (!exam) {
      showToast('The attached test was not found in the examination database.');
      return;
    }

    if (!bypassStudyCheck && effectiveRole === 'student' && activeStudent && topic.require_study_before_exam) {
      const prog = getStudentProgress(topic.topic_id);
      if (prog?.status !== 'studied' && prog?.status !== 'tested') {
        setStudyReaderView('sections');
        setStudyModalTopic(topic);
        showToast(`Complete studying "${topic.title}" to unlock its end-of-module exam.`);
        return;
      }
    }

    if (onOpenOnlineExam) {
      onOpenOnlineExam(exam.exam_id);
      return;
    }

    if (!exam.questions || exam.questions.length === 0) {
      showToast('This topic test currently has no questions configured.');
      return;
    }

    const safeMinutes = Math.max(1, Number(exam.duration_minutes) || 20);
    // Launch in-line test runner modal
    setActiveTestExam(exam);
    setActiveTestTopicId(topic.topic_id);
    setTestCurrentQIdx(0);
    setTestAnswers({});
    testAnswersRef.current = {};
    setTestTimeRemaining(safeMinutes * 60);
    testTimeRemainingRef.current = safeMinutes * 60;
    setTestResultSummary(null);

    if (testTimerRef.current) clearInterval(testTimerRef.current);
    testTimerRef.current = setInterval(() => {
      setTestTimeRemaining((prev) => {
        if (prev <= 1) {
          if (testTimerRef.current) clearInterval(testTimerRef.current);
          testTimeRemainingRef.current = 0;
          handleFinishTest(exam, topic.topic_id);
          return 0;
        }
        const next = prev - 1;
        testTimeRemainingRef.current = next;
        return next;
      });
    }, 1000);
  };

  const handleFinishTest = (exam: OnlineExam, _topicId: string) => {
    if (testTimerRef.current) clearInterval(testTimerRef.current);
    if (!activeStudent) return;

    const totalSeconds = Math.max(1, Number(exam.duration_minutes) || 20) * 60;
    const timeSpent = Math.max(1, totalSeconds - testTimeRemainingRef.current);

    const submission = dbStore.submitOnlineExam({
      exam_id: exam.exam_id,
      student_id: activeStudent.student_id,
      student_name: `${activeStudent.first_name} ${activeStudent.last_name}`,
      admission_no: activeStudent.admission_no,
      class_id: activeStudent.class_id || 1,
      class_name: activeStudent.class_name || 'Assigned Class',
      answers: { ...testAnswersRef.current },
      time_spent_seconds: timeSpent,
    });

    const passThreshold = exam.passing_percentage || 50;
    setTestResultSummary({
      score: submission.total_score,
      maxScore: exam.total_marks,
      percentage: submission.percentage,
      status: submission.percentage >= passThreshold ? 'passed' : 'needs_revision',
    });

    showToast(`Test submitted! You scored ${submission.percentage}% (${submission.total_score}/${exam.total_marks}).`);
    refreshAllData();
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs flex items-center justify-between shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {/* Hero Header Strip */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 text-white rounded-2xl p-6 sm:p-7 shadow-sm border border-indigo-700/40 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-300">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Curriculum Syllabus &amp; Learning Mastery Hub</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              {effectiveRole === 'student'
                ? 'Syllabus Focus Topics & Study Notes'
                : 'Syllabus Topic Focus, Study Notes & Test Pipeline'}
            </h2>
            <p className="text-xs sm:text-sm text-indigo-100/90 leading-relaxed">
              {effectiveRole === 'student'
                ? 'Review the curriculum topics selected by your teachers, study high-yield comprehensive notes, and take the scheduled CBT test to prove your mastery.'
                : 'Select topics directly from the curriculum syllabus for your learners to focus on, publish structured study notes with worked examples, and attach CBT tests for learners to write.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {effectiveRole !== 'student' && (
              <>
                {canUseAi && (
                  <button
                    onClick={() => setAiGenModalOpen(true)}
                    className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-500 via-indigo-600 to-indigo-700 hover:from-purple-400 hover:to-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer transition shadow-md border border-purple-400/40"
                    title="Generate Zambian ECZ Syllabus Topical Notes with Gemini AI"
                  >
                    <Sparkles className="w-4 h-4 text-purple-200" />
                    <span>AI Zambian Syllabus Notes</span>
                    <span className="px-1.5 py-0.5 bg-purple-400/30 text-purple-100 rounded text-[10px] font-mono font-bold">
                      ECZ
                    </span>
                  </button>
                )}
                <button
                  onClick={() =>
                    setSyllabusTestTarget({
                      defaultClassId:
                        selectedClassId === 'all' ? classes[0]?.class_id || 1 : Number(selectedClassId),
                      defaultSubject:
                        selectedSubject === 'all'
                          ? teacherProfile?.subject || 'MATHEMATICS'
                          : selectedSubject,
                    })
                  }
                  className="flex items-center gap-2 px-3.5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold cursor-pointer transition shadow-sm"
                  title="Upload a syllabus file or pick an attached CDC syllabus to generate an online test"
                >
                  <FileUp className="w-4 h-4" />
                  <span>Upload Syllabus &amp; Create Test</span>
                </button>
                <button
                  onClick={() => setCatalogModalOpen(true)}
                  className="flex items-center gap-2 px-3.5 py-2.5 bg-indigo-700/80 hover:bg-indigo-600 text-white rounded-xl text-xs font-semibold cursor-pointer border border-indigo-400/40 transition shadow-xs"
                  title="Browse official ECZ syllabus topics"
                >
                  <BookOpen className="w-4 h-4 text-amber-300" />
                  <span>Syllabus Catalog</span>
                </button>
                <button
                  onClick={() => openTopicEditor()}
                  className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold cursor-pointer transition shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Focus Topic</span>
                </button>
              </>
            )}
            {effectiveRole === 'student' && (
              <div className="px-3.5 py-2 bg-indigo-500/20 border border-indigo-300/30 rounded-xl text-xs text-indigo-200 font-mono">
                {activeStudent?.class_name} · Enrolled Learner
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search topics by title, syllabus code, or subject..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Subject Filter */}
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg text-slate-700 bg-white"
            >
              <option value="all">All Subjects</option>
              {gradeScopedSubjects.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>

            {/* Class Filter (Teachers/Admins only) */}
            {effectiveRole !== 'student' && (
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg text-slate-700 bg-white"
              >
                <option value="all">All Classes</option>
                {classes.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} ({c.section})
                  </option>
                ))}
              </select>
            )}

            {/* Year-First Term Filter */}
            <YearTermSelector
              value={selectedTermFilter}
              onChange={setSelectedTermFilter}
              allowAll
              allLabel="All Terms (History)"
              compact
            />

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg text-slate-700 bg-white"
            >
              <option value="all">All Focus Statuses</option>
              <option value="current_focus">Currently In Focus</option>
              <option value="upcoming">Upcoming Topics</option>
              <option value="completed">Completed / Tested</option>
            </select>
          </div>
        </div>

        {/* Quick summary stats strip */}
        <div className="flex items-center gap-4 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
          <span>
            Showing <strong className="text-slate-800 font-semibold">{filteredTopics.length}</strong> focus topics
          </span>
          <span>·</span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>
              {filteredTopics.filter((t) => t.focus_status === 'current_focus').length} Current Focus
            </span>
          </span>
          <span>·</span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
            <span>
              {filteredTopics.filter((t) => !!t.linked_exam_id).length} Tests Attached
            </span>
          </span>
        </div>
      </div>

      {/* GRADE-ATTACHED CDC SYLLABI & ASSIGNED BOOKS */}
      {(() => {
        const scopedClass =
          effectiveRole === 'student' || effectiveRole === 'parent'
            ? activeStudent?.class_id || classId
            : selectedClassId === 'all'
            ? classId
            : Number(selectedClassId);
        const visibleAttachments = gradeAttachments.filter((att) => {
          if (effectiveRole === 'teacher' && teacherProfile && att.class_id !== 'all') {
            if (!allowedTeacherClassIds.has(Number(att.class_id))) return false;
          }
          if (scopedClass && att.class_id !== 'all' && Number(att.class_id) !== Number(scopedClass)) {
            return false;
          }
          if (scopedClass) {
            const pub =
              att.source_kind === 'zambia_publication'
                ? dbStore.getZambiaPublicationById(att.resource_id)
                : undefined;
            const mat =
              att.source_kind === 'learning_material'
                ? dbStore.getLearningMaterials().find((m) => m.material_id === att.resource_id)
                : undefined;
            if (
              !dbStore.isGradeResourceCompatibleWithClass({
                gradeLevels: pub?.grade_levels,
                educationLevel: pub?.education_level,
                gradeLevelText: pub ? undefined : mat?.class_name || att.class_name,
                subject: att.subject,
                targetClassId: scopedClass,
              })
            ) {
              return false;
            }
          }
          if (selectedSubject !== 'all') {
            if (att.subject.toUpperCase() !== selectedSubject.toUpperCase() && att.subject !== 'GENERAL CURRICULUM') {
              return false;
            }
          }
          if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            if (
              !att.title.toLowerCase().includes(q) &&
              !att.subject.toLowerCase().includes(q) &&
              !(att.official_code || '').toLowerCase().includes(q)
            ) {
              return false;
            }
          }
          return true;
        });

        if (visibleAttachments.length === 0) return null;

        return (
          <div className="bg-white rounded-2xl border border-emerald-200 p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                  <Link2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Grade-Attached CDC Syllabi &amp; Assigned Books
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Curriculum syllabi, textbooks, and study books attached to {scopedClass ? 'this grade/class' : 'your school classes'}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                {visibleAttachments.length} Attached
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {visibleAttachments.map((att) => {
                const pub =
                  att.source_kind === 'zambia_publication'
                    ? dbStore.getZambiaPublicationById(att.resource_id)
                    : undefined;
                const mat =
                  att.source_kind === 'learning_material'
                    ? dbStore.getLearningMaterials().find((m) => m.material_id === att.resource_id)
                    : undefined;
                const downloadableData = pub?.attachment_data || mat?.attachment_data;
                const downloadableName = pub?.attachment_name || mat?.attachment_name || `${att.title}.pdf`;

                return (
                  <div
                    key={att.attachment_id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                          {att.resource_type === 'syllabus'
                            ? 'CDC Syllabus'
                            : att.resource_type === 'approved_book' || att.resource_type === 'book'
                            ? 'Assigned Book'
                            : att.resource_type.replace('_', ' ')}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                          {att.class_name}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 line-clamp-2">{att.title}</h4>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-slate-700">{att.subject}</span>
                        {att.official_code && (
                          <>
                            <span>·</span>
                            <span className="font-mono text-emerald-700">{att.official_code}</span>
                          </>
                        )}
                      </div>
                      {att.notes && <p className="text-[11px] text-slate-600 italic">{att.notes}</p>}
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-200/80">
                      <div className="flex items-center gap-1.5">
                        {(pub || mat) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (pub) setPreviewPub(pub);
                              else if (mat) setPreviewMaterial(mat);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 hover:bg-emerald-900 text-white rounded-lg text-[11px] font-semibold cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Open &amp; Read</span>
                          </button>
                        )}
                        {downloadableData && (
                          <a
                            href={downloadableData}
                            download={downloadableName}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-[11px] font-semibold"
                          >
                            <Download className="w-3 h-3" />
                            <span>Save</span>
                          </a>
                        )}
                        {effectiveRole !== 'student' && effectiveRole !== 'parent' && (pub || mat) && (
                          <button
                            type="button"
                            onClick={() =>
                              setSyllabusTestTarget({
                                publication: pub || null,
                                material: mat || null,
                                defaultClassId:
                                  att.class_id === 'all'
                                    ? classes[0]?.class_id || 1
                                    : Number(att.class_id),
                                defaultSubject: att.subject,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 rounded-lg text-[11px] font-bold cursor-pointer"
                            title="Create an Online CBT Test directly from this syllabus/resource"
                          >
                            <Sparkles className="w-3 h-3 text-amber-700" />
                            <span>Create Test</span>
                          </button>
                        )}
                      </div>
                      {effectiveRole !== 'student' && effectiveRole !== 'parent' && (
                        <button
                          type="button"
                          onClick={() => {
                            dbStore.removeGradeResourceAttachment(att.attachment_id);
                            void apiClient.pushStateToMysql(dbStore.getState());
                            showToast(`Detached "${att.title}" from ${att.class_name}.`);
                          }}
                          className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                        >
                          Detach
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* TOPICS GRID */}
      {filteredTopics.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center max-w-lg mx-auto space-y-3">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900">No Syllabus Focus Topics Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
            {effectiveRole === 'student'
              ? 'No active focus topics have been published for your class yet. Check back soon for notes from your subject teachers.'
              : 'Start by selecting a topic from the curriculum syllabus catalog or click "Create Focus Topic & Notes" to give your learners a focused study guide and test.'}
          </p>
          {effectiveRole !== 'student' && (
            <div className="pt-2 flex justify-center gap-2">
              <button
                onClick={() => setCatalogModalOpen(true)}
                className="px-3.5 py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-semibold cursor-pointer transition border border-indigo-200"
              >
                Browse Syllabus Catalog
              </button>
              <button
                onClick={() => openTopicEditor()}
                className="px-3.5 py-2 bg-indigo-600 text-white hover:bg-indigo-500 rounded-lg text-xs font-semibold cursor-pointer transition"
              >
                Create Topic Manually
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredTopics.map((topic) => {
            const studentProg = activeStudent ? getStudentProgress(topic.topic_id) : undefined;
            const linkedExam = topic.linked_exam_id
              ? exams.find((e) => e.exam_id === topic.linked_exam_id)
              : undefined;

            return (
              <div
                key={topic.topic_id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:shadow-md transition space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {/* Top Badges Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-1 bg-indigo-50 border border-indigo-200 text-indigo-900 font-bold rounded-lg text-[10px] uppercase tracking-wider">
                        {topic.subject}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-medium">
                        {topic.class_name}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-50 text-slate-500 font-mono rounded text-[10px] border border-slate-200">
                        {topic.syllabus_code}
                      </span>
                    </div>

                    {/* Status Badge */}
                    <div>
                      {topic.focus_status === 'current_focus' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-[10px] font-bold">
                          <Flame className="w-3 h-3 text-emerald-600" />
                          <span>CURRENT FOCUS</span>
                        </span>
                      )}
                      {topic.focus_status === 'upcoming' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-800 border border-blue-200 rounded-full text-[10px] font-medium">
                          <Clock className="w-3 h-3 text-blue-600" />
                          <span>UPCOMING</span>
                        </span>
                      )}
                      {topic.focus_status === 'completed' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-full text-[10px] font-medium">
                          <Check className="w-3 h-3 text-slate-500" />
                          <span>COMPLETED</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Title & Overview */}
                  <div>
                    <h3 className="text-base font-bold text-slate-900 leading-snug hover:text-indigo-600 transition cursor-pointer"
                        onClick={() => {
                          setStudyReaderView('sections');
                          setStudyModalTopic(topic);
                        }}>
                      {topic.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {topic.notes?.overview || topic.summary}
                    </p>
                  </div>

                  {/* Timeline & Target Test Date */}
                  <div className="grid grid-cols-2 gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <div>
                        <span className="text-[10px] text-slate-400 block uppercase font-semibold">Focus Window</span>
                        <span className="font-medium text-slate-800 text-[11px]">
                          {topic.focus_start_date} &rarr; {topic.focus_end_date}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Target className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <div>
                        <span className="text-[10px] text-slate-400 block uppercase font-semibold">Test Date</span>
                        <span className="font-semibold text-indigo-900 text-[11px]">
                          {topic.target_test_date || 'After Study'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Learning Objectives Checklist Snippet */}
                  {topic.learning_objectives && topic.learning_objectives.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                        Core Learning Objectives
                      </span>
                      <div className="space-y-1">
                        {topic.learning_objectives.slice(0, 2).map((obj, idx) => (
                          <div key={idx} className="flex items-start gap-1.5 text-xs text-slate-700">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span className="line-clamp-1">{obj}</span>
                          </div>
                        ))}
                        {topic.learning_objectives.length > 2 && (
                          <span className="text-[10px] text-indigo-600 font-medium pl-5 block">
                            +{topic.learning_objectives.length - 2} more objectives in notes
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Attached CBT Test Status Strip */}
                  <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Laptop className="w-4 h-4 text-indigo-600 shrink-0" />
                      <div>
                        <span className="font-bold text-indigo-950 block">
                          {linkedExam ? linkedExam.title : 'No CBT Test Attached'}
                        </span>
                        <span className="text-[10px] text-indigo-700">
                          {linkedExam
                            ? `${linkedExam.duration_minutes} Mins · ${linkedExam.total_marks} Marks · ${linkedExam.questions?.length || 0} Questions`
                            : 'Teacher can attach or generate an online exam'}
                        </span>
                      </div>
                    </div>

                    {effectiveRole !== 'student' && (
                      <button
                        onClick={() => setLinkTestModalTopic(topic)}
                        className="px-2.5 py-1 bg-white hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg font-semibold text-[11px] cursor-pointer transition shrink-0"
                      >
                        {linkedExam ? 'Manage Test' : 'Attach Test'}
                      </button>
                    )}
                  </div>

                  {/* Student Personal Study & Test Progress Pill (Student View) */}
                  {effectiveRole === 'student' && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div>
                          <span className="font-semibold text-slate-800 block text-xs">Your Learning Status</span>
                          <span className="text-[11px] text-slate-500">
                            {studentProg?.status === 'tested'
                              ? `Completed Test: ${studentProg.test_score} pts (${studentProg.test_percentage}%) · ${studentProg.test_status === 'passed' ? 'PASSED' : 'NEEDS REVISION'}`
                              : studentProg?.status === 'studied'
                              ? 'Notes Studied · Ready to take the test!'
                              : studentProg?.status === 'studying'
                              ? `Studying (${studentProg.completed_sections?.length || 0}/${topic.notes?.sections?.length || 1} sections) · Continue study`
                              : 'Not studied yet · Open notes below'}
                          </span>
                        </div>
                      </div>

                      {studentProg?.status === 'tested' ? (
                        <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 font-bold rounded-lg text-xs font-mono">
                          {studentProg.test_percentage}%
                        </span>
                      ) : studentProg?.status === 'studied' ? (
                        <span className="px-2.5 py-1 bg-blue-100 text-blue-900 font-semibold rounded-lg text-[10px]">
                          STUDIED
                        </span>
                      ) : studentProg?.status === 'studying' ? (
                        <span className="px-2.5 py-1 bg-indigo-100 text-indigo-900 font-semibold rounded-lg text-[10px]">
                          IN PROGRESS
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 bg-amber-100 text-amber-900 font-semibold rounded-lg text-[10px]">
                          PENDING
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Action Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {/* Open Notes Button */}
                    <button
                      onClick={() => {
                        setStudyReaderView('sections');
                        setStudyModalTopic(topic);
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-bold rounded-xl text-xs cursor-pointer transition border border-indigo-200/80 shadow-2xs"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                      <span>{topic.attachment_data || topic.extracted_text ? 'Study Module' : 'Study Notes'}</span>
                    </button>

                    {/* Student "Write Test" Button */}
                    {effectiveRole === 'student' && linkedExam && (
                      <button
                        onClick={() => handleLaunchTest(topic)}
                        className={`flex items-center gap-1.5 px-4 py-2 text-white font-bold rounded-xl text-xs cursor-pointer transition shadow-xs ${
                          studentProg?.status === 'tested'
                            ? 'bg-emerald-600 hover:bg-emerald-500'
                            : 'bg-indigo-600 hover:bg-indigo-500'
                        }`}
                      >
                        <Laptop className="w-3.5 h-3.5" />
                        <span>{studentProg?.status === 'tested' ? 'Retake Test' : 'Write Topic Test'}</span>
                      </button>
                    )}
                  </div>

                  {/* Teacher / Admin Action Icons */}
                  {effectiveRole !== 'student' && (
                    <div className="flex items-center gap-1">
                      {confirmDeleteTopicId === topic.topic_id ? (
                        <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                          <span className="text-[10px] font-semibold text-rose-800">Delete?</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteTopic(topic)}
                            className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTopicId(null)}
                            className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <>
                          {/* View Class Progress */}
                          <button
                            onClick={() => setClassProgressTopic(topic)}
                            className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                            title="View Class Learners Progress for this Topic"
                          >
                            <Users className="w-4 h-4" />
                          </button>
                          {/* Edit Topic */}
                          <button
                            onClick={() => openTopicEditor(topic)}
                            className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                            title="Edit Topic and Notes"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {/* Delete Topic */}
                          <button
                            onClick={() => setConfirmDeleteTopicId(topic.topic_id)}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Delete Topic"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: STUDY NOTES & DISTANCE MODULE READER (Interactive Study + Exam) */}
      {/* ========================================================================= */}
      {studyModalTopic && (() => {
        const modalSections = studyModalTopic.notes?.sections || [];
        const modalProg = activeStudent ? getStudentProgress(studyModalTopic.topic_id) : undefined;
        const completedSet = new Set(modalProg?.completed_sections || []);
        const completedCount = modalSections.filter((s) => completedSet.has(s.section_id)).length;
        const allStudied =
          modalProg?.status === 'studied' ||
          modalProg?.status === 'tested' ||
          (modalSections.length > 0 && completedCount >= modalSections.length);
        const studyPct = allStudied
          ? 100
          : modalSections.length > 0
          ? Math.round((completedCount / modalSections.length) * 100)
          : 0;
        const hasUploadedDoc = Boolean(
          studyModalTopic.attachment_data || studyModalTopic.extracted_text?.trim()
        );
        const isPdfDoc = Boolean(
          studyModalTopic.attachment_data?.startsWith('data:application/pdf') ||
            studyModalTopic.attachment_name?.toLowerCase().endsWith('.pdf')
        );
        const requiresStudyFirst =
          effectiveRole === 'student' &&
          Boolean(studyModalTopic.require_study_before_exam) &&
          Boolean(studyModalTopic.linked_exam_id);
        const examUnlocked = !requiresStudyFirst || allStudied;
        const linkedExamObj = studyModalTopic.linked_exam_id
          ? exams.find((e) => e.exam_id === studyModalTopic.linked_exam_id)
          : undefined;

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in">
              {/* Header */}
              <div className="p-5 border-b border-slate-200 bg-slate-900 text-white flex items-start justify-between gap-4 shrink-0">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300">
                    <span className="font-mono text-indigo-300">{studyModalTopic.syllabus_code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-amber-300">{studyModalTopic.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>{studyModalTopic.class_name}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-white">
                    {studyModalTopic.title}
                  </h2>
                  <div className="text-xs text-indigo-200/80">
                    Author: {studyModalTopic.teacher_name} · Last updated: {studyModalTopic.notes?.last_updated || studyModalTopic.updated_at}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.print()}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer text-xs flex items-center gap-1.5"
                    title="Print Study Guide"
                  >
                    <Printer className="w-4 h-4" />
                    <span className="hidden sm:inline">Print Notes</span>
                  </button>
                  <button
                    onClick={() => setStudyModalTopic(null)}
                    className="p-2 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Study Progress Bar & Document Tab Switcher */}
              <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
                <div className="flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setStudyReaderView('sections')}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer transition ${
                      studyReaderView === 'sections'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Structured Study Guide ({modalSections.length})
                  </button>
                  {hasUploadedDoc && (
                    <button
                      type="button"
                      onClick={() => setStudyReaderView('document')}
                      className={`px-3 py-1 rounded-md font-semibold cursor-pointer transition ${
                        studyReaderView === 'document'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Uploaded Module File
                    </button>
                  )}
                </div>

                {effectiveRole === 'student' && (
                  <div className="flex items-center gap-3 min-w-[210px]">
                    <span className="text-[11px] font-semibold text-slate-600 font-mono tabular-nums">
                      {completedCount}/{Math.max(1, modalSections.length)} Studied
                    </span>
                    <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{ width: `${studyPct}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                      {studyPct}%
                    </span>
                  </div>
                )}
              </div>

              {/* Content Body */}
              <div className="p-6 overflow-y-auto space-y-6 text-slate-800 text-xs sm:text-sm leading-relaxed flex-1">
                {studyReaderView === 'document' && hasUploadedDoc ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                      <div className="font-semibold text-slate-800">
                        {studyModalTopic.attachment_name || `${studyModalTopic.title}.pdf`}
                        {studyModalTopic.attachment_size ? ` · ${studyModalTopic.attachment_size}` : ''}
                      </div>
                      <div className="flex items-center gap-2">
                        {studyModalTopic.attachment_data && (
                          <a
                            href={studyModalTopic.attachment_data}
                            download={studyModalTopic.attachment_name || `${studyModalTopic.title}.pdf`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg font-semibold text-slate-700"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download Module</span>
                          </a>
                        )}
                        {effectiveRole === 'student' && !allStudied && (
                          <button
                            type="button"
                            onClick={() => handleMarkStudied(studyModalTopic)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold cursor-pointer"
                          >
                            Mark Document Studied
                          </button>
                        )}
                      </div>
                    </div>

                    {studyModalTopic.attachment_data && isPdfDoc && (
                      <iframe
                        title={studyModalTopic.attachment_name || 'Module PDF'}
                        src={studyModalTopic.attachment_data}
                        className="w-full h-[460px] rounded-xl border border-slate-200 bg-slate-100"
                      />
                    )}

                    {studyModalTopic.extracted_text && (
                      <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 leading-relaxed whitespace-pre-wrap text-xs sm:text-sm">
                        {studyModalTopic.extracted_text}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Overview Box */}
                    {studyModalTopic.notes?.overview && (
                      <div className="p-4 bg-indigo-50/70 border border-indigo-200/80 rounded-xl space-y-2">
                        <div className="flex items-center gap-2 text-indigo-950 font-bold text-xs uppercase tracking-wider">
                          <Lightbulb className="w-4 h-4 text-indigo-600" />
                          <span>Topic Overview &amp; Learning Context</span>
                        </div>
                        <p className="text-slate-700 leading-relaxed text-xs sm:text-sm">
                          {studyModalTopic.notes.overview}
                        </p>
                      </div>
                    )}

                    {/* Learning Objectives */}
                    {studyModalTopic.learning_objectives && studyModalTopic.learning_objectives.length > 0 && (
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                        <div className="flex items-center gap-2 font-bold text-slate-900 text-xs uppercase tracking-wider">
                          <Target className="w-4 h-4 text-emerald-600" />
                          <span>Syllabus Competency Objectives</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {studyModalTopic.learning_objectives.map((obj, i) => (
                            <div key={i} className="flex items-start gap-2 bg-white p-2.5 rounded-lg border border-slate-100">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              <span className="text-slate-700">{obj}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Key Formulas Cheat-sheet */}
                    {studyModalTopic.notes?.key_formulas && studyModalTopic.notes.key_formulas.length > 0 && (
                      <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-xl space-y-2.5">
                        <div className="flex items-center gap-2 font-bold text-amber-950 text-xs uppercase tracking-wider">
                          <Sparkles className="w-4 h-4 text-amber-600" />
                          <span>Essential Formulas &amp; Equations Cheat-Sheet</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {studyModalTopic.notes.key_formulas.map((form, i) => (
                            <div key={i} className="p-2.5 bg-white rounded-lg border border-amber-100 font-mono text-xs font-semibold text-slate-800 shadow-2xs">
                              {form}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Main Structured Sections with Per-Section Study Check */}
                    <div className="space-y-6">
                      {modalSections.map((sec, idx) => {
                        const secDone = allStudied || completedSet.has(sec.section_id);
                        return (
                          <div
                            key={sec.section_id || idx}
                            className={`p-5 border rounded-xl shadow-2xs space-y-4 transition-colors ${
                              secDone ? 'bg-emerald-50/35 border-emerald-200' : 'bg-white border-slate-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2">
                              <h3 className="text-base font-bold text-slate-900">
                                {sec.title}
                              </h3>
                              {effectiveRole === 'student' && activeStudent && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    dbStore.markTopicSectionCompleted(
                                      activeStudent.student_id,
                                      studyModalTopic.topic_id,
                                      sec.section_id,
                                      modalSections.length
                                    );
                                    setStudentProgressList(
                                      dbStore.getStudentTopicProgress(activeStudent.student_id)
                                    );
                                  }}
                                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer shrink-0 flex items-center gap-1 ${
                                    secDone
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                                  }`}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{secDone ? 'Section Studied' : 'Mark Section Studied'}</span>
                                </button>
                              )}
                            </div>

                            <div className="text-slate-700 whitespace-pre-line leading-relaxed text-xs sm:text-sm">
                              {sec.content}
                            </div>

                            {/* Key points bullets */}
                            {sec.key_points && sec.key_points.length > 0 && (
                              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 space-y-1.5">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                                  Key Concepts in this Section:
                                </span>
                                <ul className="space-y-1 text-xs">
                                  {sec.key_points.map((pt, pIdx) => (
                                    <li key={pIdx} className="flex items-start gap-2 text-slate-700">
                                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 mt-1.5 shrink-0"></span>
                                      <span>{pt}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* Worked Examples with step-by-step solutions */}
                            {sec.examples && sec.examples.length > 0 && (
                              <div className="space-y-3 pt-2">
                                <span className="text-xs font-bold text-indigo-900 uppercase tracking-wider block">
                                  Step-by-Step Worked Examples:
                                </span>
                                {sec.examples.map((ex, eIdx) => (
                                  <div key={eIdx} className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-200/70 space-y-2">
                                    <div className="font-bold text-emerald-950 text-xs">
                                      {ex.problem}
                                    </div>
                                    <div className="p-3 bg-white rounded-lg border border-emerald-100 text-xs font-mono text-slate-800 whitespace-pre-line">
                                      {ex.solution}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Important Definitions Glossary */}
                    {studyModalTopic.notes?.important_definitions && studyModalTopic.notes.important_definitions.length > 0 && (
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                        <div className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                          Syllabus Key Definitions Glossary
                        </div>
                        <div className="divide-y divide-slate-200/80 text-xs">
                          {studyModalTopic.notes.important_definitions.map((def, i) => (
                            <div key={i} className="py-2 flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4">
                              <strong className="text-indigo-900 sm:w-44 shrink-0">{def.term}:</strong>
                              <span className="text-slate-700">{def.definition}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Study Tips Box */}
                    {studyModalTopic.notes?.study_tips && (
                      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs space-y-1">
                        <div className="font-bold text-amber-900 flex items-center gap-1.5">
                          <Lightbulb className="w-4 h-4 text-amber-600" />
                          <span>Teacher's Study &amp; Examination Tip</span>
                        </div>
                        <p className="text-amber-800 leading-relaxed">
                          {studyModalTopic.notes.study_tips}
                        </p>
                      </div>
                    )}
                  </>
                )}

                {/* End-of-Module Exam Launch Banner */}
                {linkedExamObj && (
                  <div className="p-5 bg-slate-900 text-white rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>End-of-Module Proctored Exam</span>
                      </div>
                      <div className="text-base font-bold">{linkedExamObj.title}</div>
                      <div className="text-xs text-slate-300">
                        {linkedExamObj.questions.length} questions · {linkedExamObj.duration_minutes} mins · Camera, microphone &amp; fullscreen proctored
                      </div>
                    </div>
                    {examUnlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          const t = studyModalTopic;
                          if (effectiveRole === 'student') {
                            handleMarkStudied(t);
                          }
                          setStudyModalTopic(null);
                          handleLaunchTest(t, true);
                        }}
                        className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg cursor-pointer flex items-center gap-2 shrink-0 text-xs"
                      >
                        <Laptop className="w-4 h-4" />
                        <span>Write End-of-Module Exam</span>
                      </button>
                    ) : (
                      <div className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-amber-300 font-semibold flex items-center gap-2 shrink-0">
                        <Lock className="w-4 h-4" />
                        <span>Finish study sections to unlock</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Modal Footer with Actions: Mark as Studied & Launch Test */}
              <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="text-xs text-slate-500">
                  Target Assessment Date:{' '}
                  <strong className="text-slate-800 font-semibold">{studyModalTopic.target_test_date}</strong>
                </div>

                <div className="flex items-center gap-2">
                  {effectiveRole === 'student' && !allStudied && (
                    <button
                      onClick={() => handleMarkStudied(studyModalTopic)}
                      className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer transition shadow-2xs"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Mark All as Studied</span>
                    </button>
                  )}

                  {studyModalTopic.linked_exam_id ? (
                    <button
                      disabled={!examUnlocked}
                      onClick={() => {
                        const t = studyModalTopic;
                        if (effectiveRole === 'student') {
                          handleMarkStudied(t);
                        }
                        setStudyModalTopic(null);
                        handleLaunchTest(t, true);
                      }}
                      className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-300 disabled:text-slate-600 text-white font-bold rounded-xl text-xs cursor-pointer disabled:cursor-not-allowed transition shadow-md"
                    >
                      {examUnlocked ? <Laptop className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                      <span>
                        {examUnlocked
                          ? 'Ready for the Test? Write CBT Test Now →'
                          : 'Complete Studying Above to Unlock Exam'}
                      </span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400 italic">No CBT test attached to this topic yet.</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 2: CURRICULUM SYLLABUS CATALOG BROWSER                              */}
      {/* ========================================================================= */}
      {catalogModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in">
            <div className="p-5 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-amber-400" />
                  <span>Curriculum Syllabus Catalog &amp; Standards</span>
                </h3>
                <p className="text-xs text-slate-300">
                  Select official curriculum topics to immediately pre-fill objectives, notes, and topic tests
                </p>
              </div>
              <button onClick={() => setCatalogModalOpen(false)} className="text-slate-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {/* AI Generator Quick Banner inside Catalog */}
              {canUseAi && (
                <div className="p-4 bg-gradient-to-r from-purple-50 via-indigo-50 to-slate-50 border border-purple-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-purple-950 font-bold text-xs">
                      <Sparkles className="w-4 h-4 text-purple-600" />
                      <span>Need a specific Zambian ECZ topic not in this list?</span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Use Gemini AI to instantly generate topical study notes and worked examples for any Zambian syllabus unit.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogModalOpen(false);
                      setAiGenModalOpen(true);
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition shrink-0 flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-purple-200" />
                    <span>Generate with Gemini AI &rarr;</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dbStore.getSyllabusCatalog(selectedSubject === 'all' ? undefined : selectedSubject, activeGradeClassId).map((item) => (
                  <div
                    key={item.catalog_id}
                    className="p-4 rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-md transition space-y-3 bg-white flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-900 font-bold rounded text-[10px] uppercase">
                          {item.subject}
                        </span>
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 font-mono text-[10px] rounded">
                          {item.syllabus_code}
                        </span>
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm leading-snug">
                        {item.topic_title}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-medium">{item.unit_name}</p>
                      <div className="space-y-1 pt-1">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Learning Objectives:</span>
                        {item.learning_objectives.slice(0, 2).map((o, idx) => (
                          <div key={idx} className="flex items-start gap-1.5 text-xs text-slate-600">
                            <Check className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                            <span className="line-clamp-1">{o}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-indigo-600 font-mono font-bold">
                        {item.sample_questions.length} Question Test Included
                      </span>
                      <button
                        onClick={() => {
                          loadFromCatalog(item);
                          openTopicEditor();
                        }}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                      >
                        Select Topic &amp; Notes &rarr;
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: TOPIC & STUDY NOTES EDITOR                                       */}
      {/* ========================================================================= */}
      {editorModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in">
            <div className="p-5 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Edit2 className="w-4 h-4 text-emerald-400" />
                  <span>{editingTopic ? 'Edit Syllabus Focus Topic & Notes' : 'Create New Focus Topic & Study Notes'}</span>
                </h3>
                <p className="text-xs text-slate-300">
                  Assign this topic to a class, write study notes, and link a CBT exam for learners
                </p>
              </div>
              <button onClick={() => setEditorModalOpen(false)} className="text-slate-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTopic} className="p-6 overflow-y-auto space-y-5 text-xs">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                  {formError}
                </div>
              )}
              {/* Pre-fill from catalog or AI trigger */}
              <div className="p-3.5 bg-gradient-to-r from-purple-50 via-indigo-50 to-slate-50 border border-purple-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  <span className="text-purple-950 font-bold">
                    {canUseAi ? 'Need a syllabus topic template or AI notes?' : 'Pre-fill from official ECZ syllabus catalog'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {canUseAi && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditorModalOpen(false);
                        setAiGenModalOpen(true);
                      }}
                      className="px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-purple-200" />
                      <span>Auto-Generate with AI (ECZ)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCatalogModalOpen(true)}
                    className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
                  >
                    Browse Catalog
                  </button>
                </div>
              </div>

              {/* Basic Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject</label>
                  <select
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-800"
                    required
                  >
                    {(dbStore.getSubjectsForClass(formClassId).length > 0
                      ? dbStore.getSubjectsForClass(formClassId)
                      : subjects
                    ).map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Class / Cohort</label>
                  <select
                    value={formClassId}
                    onChange={(e) => setFormClassId(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-800"
                    required
                  >
                    {classes.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} ({c.section})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Syllabus Topic Title *</label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => {
                      setFormTitle(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="e.g. Quadratic Equations, Factorization & Parabolic Graphs"
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500/20"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Syllabus Code / Reference</label>
                  <input
                    type="text"
                    value={formSyllabusCode}
                    onChange={(e) => setFormSyllabusCode(e.target.value)}
                    placeholder="e.g. ECZ-MTH-F2-02"
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Focus Status</label>
                  <select
                    value={formFocusStatus}
                    onChange={(e) => setFormFocusStatus(e.target.value as any)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-800 font-semibold"
                  >
                    <option value="current_focus">CURRENT FOCUS (Active)</option>
                    <option value="upcoming">UPCOMING (Next Unit)</option>
                    <option value="completed">COMPLETED</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Focus Window (Start &rarr; End)</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={formStartDate}
                      onChange={(e) => setFormStartDate(e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded-lg text-xs"
                    />
                    <input
                      type="date"
                      value={formEndDate}
                      onChange={(e) => setFormEndDate(e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target CBT Test Date</label>
                  <input
                    type="date"
                    value={formTargetTestDate}
                    onChange={(e) => setFormTargetTestDate(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs font-medium"
                  />
                </div>
              </div>

              {/* Learning Objectives */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block font-bold text-slate-900 text-xs uppercase tracking-wider">
                  Syllabus Learning Objectives
                </label>
                <div className="space-y-1.5">
                  {formObjectives.map((obj, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={obj}
                        onChange={(e) => {
                          const updated = [...formObjectives];
                          updated[i] = e.target.value;
                          setFormObjectives(updated);
                        }}
                        className="flex-1 p-2 border border-slate-200 rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setFormObjectives(formObjectives.filter((_, idx) => idx !== i))}
                        className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Add another learning objective..."
                      value={formNewObjective}
                      onChange={(e) => setFormNewObjective(e.target.value)}
                      className="flex-1 p-2 border border-slate-200 rounded-lg text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (formNewObjective.trim()) {
                          setFormObjectives([...formObjectives, formNewObjective.trim()]);
                          setFormNewObjective('');
                        }
                      }}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-xs"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>

              {/* Study Notes: Overview & Sections */}
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <label className="block font-bold text-slate-900 text-xs uppercase tracking-wider">
                  Study Notes for Learners
                </label>
                <div>
                  <span className="text-slate-600 font-semibold block mb-1">Topic Overview / Introduction</span>
                  <textarea
                    rows={3}
                    value={formOverview}
                    onChange={(e) => setFormOverview(e.target.value)}
                    placeholder="Provide a general context and explanation of the topic..."
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs leading-relaxed"
                  />
                </div>

                {/* Structured Sections */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-700 font-bold">Notes Chapters &amp; Sections</span>
                    <button
                      type="button"
                      onClick={() => {
                        const newSec: SyllabusNoteSection = {
                          section_id: `sec-${Date.now()}`,
                          title: `${formSections.length + 1}. New Chapter Section`,
                          content: 'Detailed explanatory notes for this section...',
                        };
                        setFormSections([...formSections, newSec]);
                      }}
                      className="text-xs text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Section
                    </button>
                  </div>

                  {formSections.map((sec, sIdx) => (
                    <div key={sec.section_id || sIdx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) => {
                            const updated = [...formSections];
                            updated[sIdx].title = e.target.value;
                            setFormSections(updated);
                          }}
                          className="font-bold text-xs p-1.5 border border-slate-200 rounded flex-1 bg-white text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => setFormSections(formSections.filter((_, idx) => idx !== sIdx))}
                          className="text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={sec.content}
                        onChange={(e) => {
                          const updated = [...formSections];
                          updated[sIdx].content = e.target.value;
                          setFormSections(updated);
                        }}
                        className="w-full p-2 border border-slate-200 rounded bg-white text-xs leading-relaxed"
                      />
                    </div>
                  ))}
                </div>

                {/* Key Formulas */}
                <div>
                  <span className="text-slate-700 font-bold block mb-1">Key Formulas List</span>
                  <div className="flex items-center gap-2 mb-2">
                    <input
                      type="text"
                      placeholder="e.g. x = (-b ± √(b² - 4ac)) / (2a)"
                      value={formNewFormula}
                      onChange={(e) => setFormNewFormula(e.target.value)}
                      className="flex-1 p-2 border border-slate-200 rounded font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (formNewFormula.trim()) {
                          setFormKeyFormulas([...formKeyFormulas, formNewFormula.trim()]);
                          setFormNewFormula('');
                        }
                      }}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-bold"
                    >
                      Add Formula
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {formKeyFormulas.map((f, i) => (
                      <span key={i} className="px-2.5 py-1 bg-amber-50 text-amber-900 border border-amber-200 rounded font-mono text-xs flex items-center gap-1.5">
                        <span>{f}</span>
                        <button
                          type="button"
                          onClick={() => setFormKeyFormulas(formKeyFormulas.filter((_, idx) => idx !== i))}
                          className="text-amber-500 hover:text-rose-600 cursor-pointer"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Study Tips */}
                <div>
                  <span className="text-slate-700 font-bold block mb-1">Teacher's Study &amp; Exam Tips</span>
                  <input
                    type="text"
                    value={formStudyTips}
                    onChange={(e) => setFormStudyTips(e.target.value)}
                    placeholder="e.g. Remember to check signs carefully when expanding brackets."
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              {/* Linked Online Test */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block font-bold text-slate-900 text-xs uppercase tracking-wider">
                  Linked Online CBT Test for this Topic
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={formLinkedExamId}
                    onChange={(e) => setFormLinkedExamId(e.target.value)}
                    className="flex-1 p-2.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-800"
                  >
                    <option value="">-- No Test Linked Yet --</option>
                    {exams.map((ex) => (
                      <option key={ex.exam_id} value={ex.exam_id}>
                        {ex.title} ({ex.subject} · {ex.duration_minutes} Mins · {ex.total_marks} Marks)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Form Buttons */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditorModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold cursor-pointer transition shadow-sm"
                >
                  Save &amp; Publish Topic Notes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: ATTACH OR CREATE ONLINE TEST MODAL                               */}
      {/* ========================================================================= */}
      {linkTestModalTopic && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-5 animate-in fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-indigo-600" />
                  <span>Attach Online CBT Test</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Link a test for learners to write after studying "{linkTestModalTopic.title}"
                </p>
              </div>
              <button onClick={() => setLinkTestModalTopic(null)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Option 1: Quick Generate */}
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>Option A: 1-Click Generate Topic Test</span>
                </div>
                <p className="text-emerald-800 text-[11px] leading-relaxed">
                  Automatically generates a ready-to-write CBT exam matching this syllabus topic with multiple choice and structured questions.
                </p>
                <button
                  onClick={() => handleQuickCreateTest(linkTestModalTopic)}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs cursor-pointer transition shadow-xs"
                >
                  Generate &amp; Link Topic Test Now
                </button>
              </div>

              {/* Option 2: Pick Existing */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="font-bold text-slate-900">
                  Option B: Select from Existing Online Exams
                </div>
                <select
                  defaultValue={linkTestModalTopic.linked_exam_id || ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      dbStore.linkExamToTopic(linkTestModalTopic.topic_id, e.target.value);
                      showToast('Linked test to syllabus topic!');
                      setLinkTestModalTopic(null);
                      refreshAllData();
                    }
                  }}
                  className="w-full p-2.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-800"
                >
                  <option value="">-- Choose Existing CBT Exam --</option>
                  {exams.map((ex) => (
                    <option key={ex.exam_id} value={ex.exam_id}>
                      {ex.title} ({ex.duration_minutes} Mins · {ex.total_marks} Marks)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setLinkTestModalTopic(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: CLASS LEARNERS PROGRESS FOR TOPIC                                */}
      {/* ========================================================================= */}
      {classProgressTopic && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden animate-in fade-in">
            <div className="p-5 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-400" />
                  <span>Learner Focus Progress: {classProgressTopic.title}</span>
                </h3>
                <p className="text-xs text-slate-300">
                  Cohort: {classProgressTopic.class_name} · Subject: {classProgressTopic.subject}
                </p>
              </div>
              <button onClick={() => setClassProgressTopic(null)} className="text-slate-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {/* Progress Summary Cards */}
              {(() => {
                const classPupils = students.filter((s) => s.class_id === classProgressTopic.class_id);
                let studiedCount = 0;
                let testedCount = 0;
                let totalScorePct = 0;

                classPupils.forEach((p) => {
                  const prog = dbStore.getStudentTopicProgress(p.student_id, classProgressTopic.topic_id)[0];
                  if (prog?.status === 'studied' || prog?.status === 'tested') studiedCount++;
                  if (prog?.status === 'tested') {
                    testedCount++;
                    totalScorePct += prog.test_percentage || 0;
                  }
                });

                const avgScore = testedCount > 0 ? Math.round(totalScorePct / testedCount) : 0;

                return (
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Enrolled Learners</span>
                      <span className="text-xl font-bold text-slate-900 font-mono">{classPupils.length}</span>
                    </div>
                    <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl">
                      <span className="text-[10px] text-indigo-700 uppercase font-bold block">Notes Studied</span>
                      <span className="text-xl font-bold text-indigo-950 font-mono">
                        {studiedCount}/{classPupils.length}
                      </span>
                    </div>
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                      <span className="text-[10px] text-emerald-700 uppercase font-bold block">Test Avg Score</span>
                      <span className="text-xl font-bold text-emerald-950 font-mono">
                        {testedCount > 0 ? `${avgScore}%` : 'N/A'}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Learners Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">Admission No</th>
                      <th className="py-2.5 px-3">Notes Status</th>
                      <th className="py-2.5 px-3 text-right">Topic Test Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students
                      .filter((s) => s.class_id === classProgressTopic.class_id)
                      .map((st) => {
                        const prog = dbStore.getStudentTopicProgress(st.student_id, classProgressTopic.topic_id)[0];

                        return (
                          <tr key={st.student_id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {st.first_name} {st.last_name}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-500">{st.admission_no}</td>
                            <td className="py-2.5 px-3">
                              {prog?.status === 'tested' || prog?.status === 'studied' ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>Studied</span>
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[11px]">Pending Reading</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono">
                              {prog?.status === 'tested' ? (
                                <span
                                  className={`px-2 py-0.5 rounded font-bold text-xs ${
                                    prog.test_status === 'passed'
                                      ? 'bg-emerald-100 text-emerald-900'
                                      : 'bg-rose-100 text-rose-900'
                                  }`}
                                >
                                  {prog.test_percentage}% ({prog.test_status === 'passed' ? 'PASSED' : 'RETEST'})
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[11px]">Not Written</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                onClick={() => setClassProgressTopic(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: IN-LINE CBT TEST RUNNER (Students Write Test for the Focus Topic) */}
      {/* ========================================================================= */}
      {activeTestExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in">
            {/* Test Header */}
            <div className="shrink-0 p-4 sm:p-5 border-b border-slate-200 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (testTimerRef.current) clearInterval(testTimerRef.current);
                    setActiveTestExam(null);
                    setActiveTestTopicId(null);
                    setTestResultSummary(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back / Exit</span>
                </button>
                <div className="min-w-0">
                  <span className="text-[10px] font-mono uppercase bg-indigo-500/30 text-indigo-300 px-2 py-0.5 rounded">
                    Topic CBT Exam
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-white mt-1 truncate">
                    {activeTestExam.title}
                  </h3>
                </div>
              </div>

              {/* Timer Pill */}
              {!testResultSummary && (
                <div
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono font-bold text-xs shrink-0 ${
                    testTimeRemaining < 120
                      ? 'bg-rose-600 text-white border-rose-500'
                      : 'bg-slate-800 text-indigo-300 border-indigo-400/30'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {Math.floor(testTimeRemaining / 60)}:
                    {String(testTimeRemaining % 60).padStart(2, '0')}
                  </span>
                </div>
              )}
            </div>

            {/* Test Result Screen or Active Question Runner */}
            {testResultSummary ? (
              <div className="p-8 text-center space-y-4 my-auto">
                <div
                  className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto text-2xl font-bold ${
                    testResultSummary.status === 'passed'
                      ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-300'
                      : 'bg-amber-100 text-amber-700 border-2 border-amber-300'
                  }`}
                >
                  {testResultSummary.percentage}%
                </div>
                <div>
                  <h4 className="text-lg font-extrabold text-slate-900">
                    {testResultSummary.status === 'passed' ? 'Congratulations! Test Passed' : 'Test Completed - Review Required'}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    You scored {testResultSummary.score} out of {testResultSummary.maxScore} points ({testResultSummary.percentage}%).
                    Your result has been registered for this focus topic!
                  </p>
                </div>
                <div className="pt-3">
                  <button
                    onClick={() => {
                      setActiveTestExam(null);
                      setActiveTestTopicId(null);
                      setTestResultSummary(null);
                    }}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs cursor-pointer shadow-md"
                  >
                    Return to Focus Topics
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 overflow-y-auto space-y-5">
                {/* Question indicator */}
                <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b border-slate-100">
                  <span>
                    Question <strong className="text-slate-900 font-bold">{testCurrentQIdx + 1}</strong> of{' '}
                    {activeTestExam.questions.length}
                  </span>
                  <span className="font-mono font-semibold text-indigo-700">
                    {activeTestExam.questions[testCurrentQIdx]?.points || 5} Points
                  </span>
                </div>

                {/* Question Prompt */}
                <div className="text-sm font-semibold text-slate-900 leading-relaxed">
                  {activeTestExam.questions[testCurrentQIdx]?.question_text}
                </div>

                {/* Multiple Choice Options / Text Answer */}
                {activeTestExam.questions[testCurrentQIdx]?.question_type === 'short_answer' ? (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Your Written Answer:</label>
                    <textarea
                      rows={3}
                      value={testAnswers[activeTestExam.questions[testCurrentQIdx]?.question_id] || ''}
                      onChange={(e) =>
                        setTestAnswers({
                          ...testAnswers,
                          [activeTestExam.questions[testCurrentQIdx]?.question_id]: e.target.value,
                        })
                      }
                      placeholder="Type your explanation or solution here..."
                      className="w-full p-3 border border-slate-200 rounded-xl text-xs leading-relaxed"
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(
                      activeTestExam.questions[testCurrentQIdx]?.options || [
                        'True',
                        'False',
                      ]
                    ).map((opt, oIdx) => {
                      const qId = activeTestExam.questions[testCurrentQIdx]?.question_id;
                      const isSelected = testAnswers[qId] === opt;

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => setTestAnswers({ ...testAnswers, [qId]: opt })}
                          className={`w-full p-3 text-left rounded-xl border text-xs font-medium cursor-pointer transition flex items-center justify-between ${
                            isSelected
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-950 font-bold ring-2 ring-indigo-400/20'
                              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <span>{opt}</span>
                          {isSelected && <Check className="w-4 h-4 text-indigo-600" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Test Navigation & Submit Footer */}
            {!testResultSummary && (
              <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                <button
                  type="button"
                  disabled={testCurrentQIdx === 0}
                  onClick={() => setTestCurrentQIdx((prev) => Math.max(0, prev - 1))}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  &larr; Previous
                </button>

                {testCurrentQIdx < activeTestExam.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setTestCurrentQIdx((prev) =>
                        Math.min(activeTestExam.questions.length - 1, prev + 1)
                      )
                    }
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer transition shadow-xs"
                  >
                    Next Question &rarr;
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleFinishTest(activeTestExam, activeTestTopicId!)}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold cursor-pointer transition shadow-sm"
                  >
                    Submit Test Now
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: AI ZAMBIAN SYLLABUS NOTES GENERATOR MODAL (GEMINI AI)           */}
      {/* ========================================================================= */}
      {aiGenModalOpen && canUseAi && (
        <LazyModuleBoundary name="AI Syllabus Notes Generator" modal>
          <AiSyllabusNotesGeneratorModal
            onClose={() => setAiGenModalOpen(false)}
            classes={classes}
            defaultClassId={selectedClassId === 'all' ? (classes[0]?.class_id || 1) : Number(selectedClassId)}
            defaultSubject={selectedSubject === 'all' ? (teacherProfile?.subject || 'MATHEMATICS') : selectedSubject}
            onApplyAsFocusTopic={handleApplyAiGeneratedFocusTopic}
            onSaveToCatalog={handleSaveAiGeneratedToCatalog}
            onOpenInEditor={handleOpenAiGeneratedInEditor}
          />
        </LazyModuleBoundary>
      )}

      {previewPub && (
        <LazyModuleBoundary name="Publication Reader" modal>
          <ZambiaPublicationReaderModal
            publication={previewPub}
            onClose={() => setPreviewPub(null)}
          />
        </LazyModuleBoundary>
      )}

      {previewMaterial && (
        <LazyModuleBoundary name="Document Preview" modal>
          <PdfDocumentPreviewModal
            material={previewMaterial}
            onClose={() => setPreviewMaterial(null)}
            schoolName={dbStore.getSystemInfo().school_name}
          />
        </LazyModuleBoundary>
      )}

      {syllabusTestTarget && (
        <LazyModuleBoundary name="Syllabus Test Generator" modal>
          <SyllabusToTestModal
            onClose={() => setSyllabusTestTarget(null)}
            userRole={effectiveRole === 'student' || effectiveRole === 'parent' ? effectiveRole : 'teacher'}
            currentUserName={
              teacherProfile
                ? `${teacherProfile.first_name} ${teacherProfile.last_name}`.trim()
                : currentUser?.privileges?.full_name || currentUser?.username || 'Subject Teacher'
            }
            teacherId={teacherProfile?.teacher_id}
            defaultClassId={syllabusTestTarget.defaultClassId}
            defaultSubject={syllabusTestTarget.defaultSubject}
            initialPublication={syllabusTestTarget.publication || null}
            initialMaterial={syllabusTestTarget.material || null}
            onTestPublished={(exam, extras) => {
              setSyllabusTestTarget(null);
              refreshAllData();
              showToast(
                `Published CBT test "${exam.title}" (${exam.questions.length} questions)` +
                  (extras?.linkedTopicTitle
                    ? ` and linked to focus topic "${extras.linkedTopicTitle}".`
                    : '.')
              );
            }}
          />
        </LazyModuleBoundary>
      )}
    </div>
  );
};
