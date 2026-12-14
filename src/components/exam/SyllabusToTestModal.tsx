import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileUp,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Target,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  canAutoMarkShortAnswer,
  dbStore,
  normalizeQuestionCorrectAnswer,
  resolveObjectiveOptionIndex,
} from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import {
  buildMaterialSyllabusText,
  buildPublicationSyllabusText,
  extractOfflineQuestionsFromSyllabus,
  extractSyllabusTopicsFromText,
  extractTextFromSyllabusFile,
  interpretSyllabusOffline,
  SyllabusDifficulty,
  SyllabusQuestionMix,
} from '../../services/syllabusTestGenerator';
import {
  LearningMaterial,
  OnlineExam,
  OnlineExamQuestion,
  QuestionType,
  SchoolClass,
  SubjectDefinition,
  SyllabusInterpretation,
  SyllabusNoteSection,
  ZambiaEducationLevel,
  ZambiaPublicationItem,
} from '../../types';

export interface SyllabusToTestEditorDraft {
  title: string;
  subject: string;
  classId: number;
  durationMinutes: number;
  passingPercentage: number;
  instructions: string;
  questions: OnlineExamQuestion[];
  allowRetake: boolean;
  requireRedoApproval: boolean;
}

interface SyllabusToTestModalProps {
  onClose: () => void;
  userRole: 'admin' | 'teacher' | 'student' | 'parent';
  currentUserName: string;
  teacherId?: number;
  defaultClassId?: number;
  defaultSubject?: string;
  initialPublication?: ZambiaPublicationItem | null;
  initialMaterial?: LearningMaterial | null;
  initialSyllabusTitle?: string;
  initialSyllabusText?: string;
  onTestPublished: (
    exam: OnlineExam,
    extras?: { savedSyllabusTitle?: string; linkedTopicTitle?: string }
  ) => void;
  onOpenInQuestionEditor?: (draft: SyllabusToTestEditorDraft) => void;
}

function inferEducationLevel(className: string): ZambiaEducationLevel {
  const upper = (className || '').toUpperCase();
  if (/GRADE\s*(10|11|12)|FORM\s*(3|4|5)/.test(upper)) return 'senior_secondary';
  if (/GRADE\s*(8|9)|FORM\s*(1|2)/.test(upper)) return 'junior_secondary';
  if (/GRADE\s*[1-7]/.test(upper)) return 'primary';
  if (/NURSERY|RECEPTION|ECE/.test(upper)) return 'early_childhood';
  return 'senior_secondary';
}

export const SyllabusToTestModal: React.FC<SyllabusToTestModalProps> = ({
  onClose,
  userRole,
  currentUserName,
  teacherId,
  defaultClassId,
  defaultSubject,
  initialPublication = null,
  initialMaterial = null,
  initialSyllabusTitle = '',
  initialSyllabusText = '',
  onTestPublished,
  onOpenInQuestionEditor,
}) => {
  const { currentRole, teacherProfile } = useAuth();
  const effectiveRole = userRole || currentRole;
  const resolvedTeacherId = teacherId ?? teacherProfile?.teacher_id;

  const classes: SchoolClass[] = useMemo(() => {
    if (effectiveRole === 'teacher') {
      return resolvedTeacherId ? dbStore.getTeacherClasses(resolvedTeacherId) : [];
    }
    return dbStore.getClasses();
  }, [effectiveRole, resolvedTeacherId]);

  const subjects: SubjectDefinition[] = useMemo(() => dbStore.getSubjects(), []);
  const publications: ZambiaPublicationItem[] = useMemo(
    () => dbStore.getZambiaPublications(),
    []
  );
  const learningMaterials: LearningMaterial[] = useMemo(() => {
    const allowedClassIds = new Set(classes.map((c) => Number(c.class_id)));
    return dbStore
      .getLearningMaterials()
      .filter((m) => {
        if (!['study_module', 'syllabus', 'notes', 'book', 'document', 'past_paper'].includes(m.type)) {
          return false;
        }
        if (effectiveRole === 'teacher' && m.class_id) {
          return allowedClassIds.has(Number(m.class_id));
        }
        return true;
      });
  }, [classes, effectiveRole]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Source / Syllabus state
  const [sourceMode, setSourceMode] = useState<'upload' | 'library'>(() =>
    initialPublication || initialMaterial ? 'library' : 'upload'
  );
  const [selectedLibraryKey, setSelectedLibraryKey] = useState<string>(() => {
    if (initialPublication) return `pub:${initialPublication.id}`;
    if (initialMaterial) return `mat:${initialMaterial.material_id}`;
    return '';
  });
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedFileSize, setUploadedFileSize] = useState<string>('');
  const [uploadedFileDataUrl, setUploadedFileDataUrl] = useState<string>(
    () => initialPublication?.attachment_data || initialMaterial?.attachment_data || ''
  );
  const [syllabusTitle, setSyllabusTitle] = useState<string>(() => {
    if (initialPublication) return initialPublication.title;
    if (initialMaterial) return initialMaterial.title;
    return initialSyllabusTitle;
  });
  const [syllabusText, setSyllabusText] = useState<string>(initialSyllabusText);
  const [isExtractingFile, setIsExtractingFile] = useState<boolean>(false);
  const [fileWarning, setFileWarning] = useState<string | null>(null);
  const [showTextPreview, setShowTextPreview] = useState<boolean>(Boolean(initialSyllabusText));

  // Syllabus Interpretation state
  const [isInterpreting] = useState<boolean>(false);
  const [interpretError, setInterpretError] = useState<string | null>(null);
  const [interpretation, setInterpretation] = useState<SyllabusInterpretation | null>(null);
  const [selectedUnitTitles, setSelectedUnitTitles] = useState<string[]>([]);
  const [expandedUnitIdx, setExpandedUnitIdx] = useState<number | null>(0);
  const [showInterpretationDetails, setShowInterpretationDetails] = useState<boolean>(true);

  // Save & link options
  const [saveSyllabusToLibrary, setSaveSyllabusToLibrary] = useState<boolean>(
    () => !initialPublication && !initialMaterial
  );
  const [createFocusTopic, setCreateFocusTopic] = useState<boolean>(true);

  // Test Configuration state
  const [targetClassId, setTargetClassId] = useState<number>(() => {
    if (defaultClassId && classes.some((c) => c.class_id === defaultClassId)) {
      return defaultClassId;
    }
    if (initialMaterial?.class_id && classes.some((c) => c.class_id === initialMaterial.class_id)) {
      return initialMaterial.class_id;
    }
    return classes[0]?.class_id || 1;
  });
  const [subject, setSubject] = useState<string>(() => {
    const candidate =
      initialPublication?.subject ||
      initialMaterial?.subject ||
      defaultSubject ||
      subjects[0]?.name ||
      'MATHEMATICS';
    const matched = subjects.find((s) => s.name.toUpperCase() === candidate.toUpperCase());
    return matched?.name || subjects[0]?.name || candidate;
  });
  const [focusTopic, setFocusTopic] = useState<string>('');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [questionCountInput, setQuestionCountInput] = useState<string>('10');
  const [questionMix, setQuestionMix] = useState<SyllabusQuestionMix>('mixed');
  const [difficulty, setDifficulty] = useState<SyllabusDifficulty>('standard');
  const [additionalInstructions, setAdditionalInstructions] = useState<string>('');

  // Generation & Review state
  const [isGenerating] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generationSourceLabel, setGenerationSourceLabel] = useState<string>('');
  const [testTitle, setTestTitle] = useState<string>(() => {
    if (initialPublication) return `${initialPublication.title} Assessment`;
    if (initialMaterial) return `${initialMaterial.title} Assessment`;
    if (initialSyllabusTitle) return `${initialSyllabusTitle} Test`;
    return '';
  });
  const [testInstructions, setTestInstructions] = useState<string>(
    '1. Read each syllabus question carefully before choosing or typing your answer.\n2. Manage your time well across all sections.\n3. Objective items auto-mark immediately upon submission.'
  );
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [passingPercentage, setPassingPercentage] = useState<number>(50);
  const [allowRetake, setAllowRetake] = useState<boolean>(true);
  const [requireRedoApproval, setRequireRedoApproval] = useState<boolean>(true);
  const [questions, setQuestions] = useState<OnlineExamQuestion[]>([]);

  const detectedTopics = useMemo(
    () =>
      interpretation?.units?.length
        ? interpretation.units.map((u) => u.unit_title)
        : extractSyllabusTopicsFromText(syllabusText),
    [interpretation, syllabusText]
  );

  const selectedClass = classes.find((c) => c.class_id === Number(targetClassId));
  const gradeLabel = selectedClass
    ? `${selectedClass.class_name}${selectedClass.section ? ` (${selectedClass.section})` : ''}`
    : 'Secondary';

  const applyInterpretationMetadata = (interp: SyllabusInterpretation) => {
    setInterpretation(interp);
    setSelectedUnitTitles([]);
    setExpandedUnitIdx(0);
    setShowInterpretationDetails(true);

    if (interp.detected_title) {
      setSyllabusTitle(interp.detected_title);
    }
    if (interp.detected_subject) {
      const matchedSubj = subjects.find(
        (s) =>
          s.name.toUpperCase() === interp.detected_subject.toUpperCase() ||
          interp.detected_subject.toUpperCase().includes(s.name.toUpperCase())
      );
      if (matchedSubj) setSubject(matchedSubj.name);
    }
    if (interp.detected_grade_level) {
      const matchedClassIds = dbStore.getMatchingClassIdsForGradeLabels([
        interp.detected_grade_level,
      ]);
      if (matchedClassIds.length > 0) {
        setTargetClassId(matchedClassIds[0]);
      }
    }
    if (interp.extracted_text_digest && syllabusText.trim().length < 100) {
      setSyllabusText(interp.extracted_text_digest);
    }
    if (interp.recommended_assessment) {
      setTestTitle(interp.recommended_assessment.suggested_test_title || `${interp.detected_title} Test`);
      setDurationMinutes(interp.recommended_assessment.suggested_duration_minutes || 30);
      setQuestionMix(interp.recommended_assessment.recommended_mix || 'mixed');
      setDifficulty(interp.recommended_assessment.recommended_difficulty || 'standard');
      if (interp.recommended_assessment.teaching_notes && !additionalInstructions.trim()) {
        setAdditionalInstructions(interp.recommended_assessment.teaching_notes);
      }
    }
  };

  const runInterpretSyllabus = async (opts: {
    text: string;
    title: string;
    subjectHint?: string;
    gradeHint?: string;
    dataUrl?: string;
  }) => {
    if (!opts.text.trim() && !opts.title.trim()) return;
    setInterpretError(null);
    const structural = interpretSyllabusOffline({
      syllabusText: opts.text || opts.title,
      syllabusTitle: opts.title,
      subjectHint: opts.subjectHint,
      gradeHint: opts.gradeHint,
      knownSubjects: subjects.map((s) => s.name),
    });
    applyInterpretationMetadata(structural);
  };

  // Load initial library resource text & interpret automatically
  useEffect(() => {
    let active = true;
    const hydrateInitial = async () => {
      if (initialPublication) {
        setIsExtractingFile(true);
        try {
          const text = await buildPublicationSyllabusText(initialPublication);
          if (!active) return;
          setSyllabusText(text);
          await runInterpretSyllabus({
            text,
            title: initialPublication.title,
            subjectHint: initialPublication.subject,
            gradeHint: initialPublication.grade_levels.join(', '),
            dataUrl: initialPublication.attachment_data,
          });
        } finally {
          if (active) setIsExtractingFile(false);
        }
      } else if (initialMaterial) {
        setIsExtractingFile(true);
        try {
          const text = await buildMaterialSyllabusText(initialMaterial);
          if (!active) return;
          setSyllabusText(text);
          await runInterpretSyllabus({
            text,
            title: initialMaterial.title,
            subjectHint: initialMaterial.subject,
            gradeHint: initialMaterial.class_name,
            dataUrl: initialMaterial.attachment_data,
          });
        } finally {
          if (active) setIsExtractingFile(false);
        }
      } else if (initialSyllabusText.trim()) {
        await runInterpretSyllabus({
          text: initialSyllabusText,
          title: initialSyllabusTitle || 'Syllabus',
          subjectHint: defaultSubject,
        });
      }
    };
    void hydrateInitial();
    return () => {
      active = false;
    };
  }, [initialPublication, initialMaterial, initialSyllabusText]);

  const handleSelectLibraryResource = async (key: string) => {
    setSelectedLibraryKey(key);
    setGenerationError(null);
    setInterpretError(null);
    setFileWarning(null);
    setQuestions([]);
    setGenerationSourceLabel('');
    if (!key) {
      setInterpretation(null);
      setSelectedUnitTitles([]);
      return;
    }

    setIsExtractingFile(true);
    try {
      if (key.startsWith('pub:')) {
        const id = key.slice(4);
        const pub = publications.find((p) => p.id === id);
        if (pub) {
          setSyllabusTitle(pub.title);
          setUploadedFileDataUrl(pub.attachment_data || '');
          setTestTitle(`${pub.title} Assessment`);
          const matchedSubj = subjects.find(
            (s) => s.name.toUpperCase() === pub.subject.toUpperCase()
          );
          if (matchedSubj) setSubject(matchedSubj.name);
          const matchedClassIds = dbStore.getMatchingClassIdsForGradeLabels(pub.grade_levels);
          if (matchedClassIds.length > 0) setTargetClassId(matchedClassIds[0]);
          setSaveSyllabusToLibrary(false);
          const text = await buildPublicationSyllabusText(pub);
          setSyllabusText(text);
          await runInterpretSyllabus({
            text,
            title: pub.title,
            subjectHint: pub.subject,
            gradeHint: pub.grade_levels.join(', '),
            dataUrl: pub.attachment_data,
          });
        }
      } else if (key.startsWith('mat:')) {
        const id = key.slice(4);
        const mat = learningMaterials.find((m) => m.material_id === id);
        if (mat) {
          setSyllabusTitle(mat.title);
          setUploadedFileDataUrl(mat.attachment_data || '');
          setTestTitle(`${mat.title} Assessment`);
          const matchedSubj = subjects.find(
            (s) => s.name.toUpperCase() === mat.subject.toUpperCase()
          );
          if (matchedSubj) setSubject(matchedSubj.name);
          if (mat.class_id && classes.some((c) => c.class_id === mat.class_id)) {
            setTargetClassId(mat.class_id);
          }
          setSaveSyllabusToLibrary(false);
          const text = await buildMaterialSyllabusText(mat);
          setSyllabusText(text);
          await runInterpretSyllabus({
            text,
            title: mat.title,
            subjectHint: mat.subject,
            gradeHint: mat.class_name,
            dataUrl: mat.attachment_data,
          });
        }
      }
    } finally {
      setIsExtractingFile(false);
    }
  };

  const handleUploadSyllabusFile = async (file: File | undefined | null) => {
    if (!file) return;
    setIsExtractingFile(true);
    setGenerationError(null);
    setInterpretError(null);
    setFileWarning(null);
    setInterpretation(null);
    setSelectedUnitTitles([]);
    setQuestions([]);
    setGenerationSourceLabel('');
    try {
      const subjectNames = subjects.map((s) => s.name);
      const res = await extractTextFromSyllabusFile(file, subjectNames);
      setUploadedFileName(res.fileName);
      setUploadedFileSize(res.fileSizeLabel);
      setUploadedFileDataUrl(res.dataUrl);
      const cleanName = res.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setSyllabusTitle(cleanName || 'Uploaded Syllabus');
      setTestTitle(`${cleanName || 'Syllabus'} Test`);
      setSyllabusText(res.text);
      setShowTextPreview(false);
      setSaveSyllabusToLibrary(Boolean(res.dataUrl));
      if (res.warning) setFileWarning(res.warning);
      if (res.detectedSubject) setSubject(res.detectedSubject);

      setIsExtractingFile(false);
      await runInterpretSyllabus({
        text: res.text,
        title: cleanName || res.fileName,
        subjectHint: res.detectedSubject || subject,
        gradeHint: gradeLabel,
        dataUrl: res.dataUrl,
      });
    } catch (err: any) {
      setGenerationError(err?.message || 'Could not extract text from syllabus file.');
      setIsExtractingFile(false);
    }
  };

  const handleRunOfflineInterpretation = () => {
    if (!syllabusText.trim() && !syllabusTitle.trim()) {
      setInterpretError(
        'No readable text is available for offline structural parsing. Paste syllabus text or upload a text-based PDF/Word file.'
      );
      return;
    }
    setInterpretError(null);
    const offlineInterp = interpretSyllabusOffline({
      syllabusText,
      syllabusTitle,
      subjectHint: subject,
      gradeHint: gradeLabel,
      knownSubjects: subjects.map((s) => s.name),
    });
    applyInterpretationMetadata(offlineInterp);
  };

  const toggleUnitSelection = (unitTitle: string) => {
    setSelectedUnitTitles((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === unitTitle.toLowerCase());
      if (exists) {
        return prev.filter((t) => t.toLowerCase() !== unitTitle.toLowerCase());
      }
      return [...prev, unitTitle];
    });
  };

  const effectiveQuestionCount = Math.max(
    1,
    Math.round(Number(questionCountInput) || Number(questionCount) || 10)
  );

  const handleGenerateOfflineDraft = () => {
    if (!syllabusText.trim() && !syllabusTitle.trim() && !interpretation) {
      setGenerationError(
        'Please upload a syllabus file or paste syllabus content before extracting draft questions.'
      );
      return;
    }
    setQuestionCount(effectiveQuestionCount);
    setQuestionCountInput(String(effectiveQuestionCount));
    const generated = extractOfflineQuestionsFromSyllabus({
      syllabusText: syllabusText || syllabusTitle,
      syllabusTitle: syllabusTitle || `${subject} Syllabus`,
      subject,
      gradeLevel: gradeLabel,
      focusTopic: focusTopic.trim() || undefined,
      selectedUnitTitles,
      interpretation,
      questionCount: effectiveQuestionCount,
      questionMix,
    });
    setGenerationError(null);
    setTestTitle(generated.title);
    setTestInstructions(generated.instructions);
    setDurationMinutes(generated.suggestedDurationMinutes);
    setQuestions(generated.questions);
    setGenerationSourceLabel(generated.sourceLabel);
  };

  const handleAddBlankQuestion = () => {
    const newQ: OnlineExamQuestion = {
      question_id: `sq-man-${Date.now()}-${questions.length + 1}`,
      question_text: '',
      question_type: 'multiple_choice',
      points: 2,
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correct_answer: 'Option A',
      explanation: '',
    };
    setQuestions((prev) => [...prev, newQ]);
  };

  const persistOptionalSyllabusAndTopic = (savedExam: OnlineExam) => {
    let savedSyllabusTitle: string | undefined;
    let linkedTopicTitle: string | undefined;

    if (saveSyllabusToLibrary && (syllabusText.trim() || uploadedFileDataUrl)) {
      const cleanTitle = syllabusTitle.trim() || `${subject} Syllabus`;
      const toc = detectedTopics.length > 0 ? detectedTopics : undefined;
      const pub = dbStore.addCustomZambiaPublication({
        title: cleanTitle,
        resource_type: 'syllabus',
        education_level: inferEducationLevel(selectedClass?.class_name || ''),
        subject: subject.toUpperCase(),
        grade_levels: [selectedClass?.class_name || gradeLabel],
        publication_year: new Date().getFullYear(),
        publisher: 'School Uploaded Syllabus',
        official_code: interpretation?.curriculum_code,
        author_or_institution: currentUserName,
        status: 'official_approved',
        description:
          interpretation?.executive_summary ||
          syllabusText.slice(0, 320).trim() ||
          `Teacher uploaded syllabus for ${subject} (${gradeLabel}).`,
        table_of_contents: toc,
        key_competencies_covered: interpretation?.units?.flatMap((u) => u.core_competencies),
        sample_extract: {
          chapter_or_article:
            selectedUnitTitles.join(', ') || focusTopic.trim() || 'Interpreted Syllabus Content',
          content: syllabusText.slice(0, 4000) || interpretation?.executive_summary || cleanTitle,
          key_takeaways: toc || [],
        },
        file_format: 'Curriculum Syllabus Book',
        attachment_name: uploadedFileName || `${cleanTitle}.txt`,
        attachment_size: uploadedFileSize || undefined,
        attachment_data: uploadedFileDataUrl || undefined,
        recommended_for_teachers: true,
        recommended_for_pupils: true,
      });

      dbStore.attachResourceToClasses({
        resource_id: pub.id,
        source_kind: 'zambia_publication',
        title: pub.title,
        subject: pub.subject,
        resource_type: pub.resource_type,
        official_code: pub.official_code,
        classIds: [Number(targetClassId)],
        attached_by: currentUserName,
        notes: `Uploaded alongside online test "${savedExam.title}"`,
      });
      savedSyllabusTitle = pub.title;
    }

    if (createFocusTopic) {
      const activeUnits =
        interpretation?.units && selectedUnitTitles.length > 0
          ? interpretation.units.filter((u) =>
              selectedUnitTitles.some((t) => t.toLowerCase() === u.unit_title.toLowerCase())
            )
          : interpretation?.units || [];

      const topicName =
        selectedUnitTitles.length === 1
          ? selectedUnitTitles[0]
          : focusTopic.trim() ||
            syllabusTitle.trim() ||
            `${subject} Distance Learning Module`;

      const objectives = activeUnits
        .flatMap((u) => u.learning_outcomes)
        .filter(Boolean);
      const competencies = activeUnits
        .flatMap((u) => u.core_competencies)
        .filter(Boolean);

      const cleanSyllabusText = syllabusText.trim();
      const textParagraphs = cleanSyllabusText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter((p) => p.length > 20);

      let noteSections: SyllabusNoteSection[] = activeUnits.map((u, idx) => {
        const excerpt = textParagraphs[idx] ? `\n\nModule Reading Excerpt:\n${textParagraphs[idx]}` : '';
        const unitSummary =
          u.sub_topics.length > 0
            ? `Sub-topics covered: ${u.sub_topics.join('; ')}. Cognitive focus: ${u.cognitive_focus}.${excerpt}`
            : `Core competencies: ${u.core_competencies.join('; ') || u.unit_title}.${excerpt}`;
        return {
          section_id: `sec-${idx + 1}`,
          title: `${idx + 1}. ${u.unit_title}`,
          content: unitSummary,
          key_points: u.learning_outcomes.length > 0 ? u.learning_outcomes : u.sub_topics,
        };
      });

      if (noteSections.length === 0 && cleanSyllabusText) {
        const chunks = textParagraphs.length > 0 ? textParagraphs.slice(0, 6) : [cleanSyllabusText.slice(0, 2500)];
        noteSections = chunks.map((chunk, idx) => ({
          section_id: `sec-read-${idx + 1}`,
          title: chunks.length > 1 ? `Section ${idx + 1}: Study Reading` : `Module Reading: ${topicName}`,
          content: chunk,
          key_points: detectedTopics.slice(idx * 2, idx * 2 + 3),
        }));
      }

      const resolvedAttachmentName =
        uploadedFileName || initialMaterial?.attachment_name || initialPublication?.attachment_name || `${topicName.replace(/\s+/g, '_')}.pdf`;
      const resolvedAttachmentSize =
        uploadedFileSize || initialMaterial?.attachment_size || initialPublication?.attachment_size || undefined;
      const resolvedAttachmentData =
        uploadedFileDataUrl || initialMaterial?.attachment_data || initialPublication?.attachment_data || undefined;
      const resolvedExtractedText = cleanSyllabusText.slice(0, 30000) || undefined;

      const noteDataPayload =
        noteSections.length > 0
          ? {
              overview:
                interpretation?.executive_summary ||
                `Complete distance-learning study guide for ${topicName}. Review each section carefully before writing the end-of-module exam.`,
              sections: noteSections,
              summary_takeaways: objectives.slice(0, 8),
              study_tips: interpretation?.recommended_assessment?.teaching_notes,
              last_updated: new Date().toISOString().split('T')[0],
            }
          : undefined;

      let linkedMaterialId = initialMaterial?.material_id;
      if (!linkedMaterialId && (sourceMode === 'upload' || cleanSyllabusText || resolvedAttachmentData)) {
        const createdMat = dbStore.addLearningMaterial({
          title: topicName,
          description:
            interpretation?.executive_summary ||
            cleanSyllabusText.slice(0, 280) ||
            `Distance learning study module with end-of-module exam "${savedExam.title}".`,
          type: 'study_module',
          subject: subject.toUpperCase(),
          class_id: Number(targetClassId),
          teacher_id: resolvedTeacherId || 1,
          teacher_name: currentUserName,
          attachment_name: resolvedAttachmentName,
          attachment_size: resolvedAttachmentSize || '1.4 MB',
          attachment_data: resolvedAttachmentData,
          attachment_type: 'application/pdf',
          extracted_text: resolvedExtractedText,
          module_sections: noteSections,
          linked_exam_id: savedExam.exam_id,
          require_study_before_exam: true,
        });
        linkedMaterialId = createdMat.material_id;
      }

      const createdTopic = dbStore.saveSyllabusTopic({
        title: topicName,
        subject: subject.toUpperCase(),
        class_id: Number(targetClassId),
        term: dbStore.getCurrentTerm(),
        syllabus_code: interpretation?.curriculum_code,
        teacher_id: resolvedTeacherId || 1,
        teacher_name: currentUserName,
        focus_status: 'current_focus',
        learning_objectives:
          objectives.length > 0
            ? objectives
            : detectedTopics.length > 0
            ? detectedTopics
            : [`Master key competencies in ${topicName}`],
        key_competencies:
          competencies.length > 0
            ? competencies
            : ['Curriculum knowledge and problem-solving application'],
        summary:
          interpretation?.executive_summary ||
          cleanSyllabusText.slice(0, 260) ||
          `Distance-learning module linked to end-of-module exam "${savedExam.title}".`,
        notes: noteDataPayload,
        linked_exam_id: savedExam.exam_id,
        linked_material_id: linkedMaterialId,
        attachment_name: resolvedAttachmentName,
        attachment_size: resolvedAttachmentSize,
        attachment_data: resolvedAttachmentData,
        attachment_type: initialMaterial?.attachment_type || 'application/pdf',
        extracted_text: resolvedExtractedText,
        require_study_before_exam: true,
      });

      if (linkedMaterialId) {
        dbStore.updateLearningMaterial(linkedMaterialId, {
          linked_topic_id: createdTopic.topic_id,
          linked_exam_id: savedExam.exam_id,
          extracted_text: resolvedExtractedText,
          module_sections: noteSections,
          require_study_before_exam: true,
        });
      }

      dbStore.linkExamToTopic(createdTopic.topic_id, savedExam.exam_id);
      linkedTopicTitle = createdTopic.title;
    }

    return { savedSyllabusTitle, linkedTopicTitle };
  };

  const validateAndNormalizeDraftQuestions = (requireStrict: boolean): OnlineExamQuestion[] | null => {
    const nonEmpty = questions.filter((q) => q.question_text.trim().length > 0);
    if (nonEmpty.length === 0) {
      setGenerationError('Add or generate at least one valid question first.');
      return null;
    }

    const sanitized: OnlineExamQuestion[] = [];
    for (let i = 0; i < nonEmpty.length; i++) {
      const q = nonEmpty[i];
      const safePoints = Math.max(1, Math.round(Number(q.points) || 1));

      if (q.question_type === 'multiple_choice') {
        const cleanOpts = (q.options || []).map((o) => o.trim()).filter(Boolean);
        if (requireStrict && cleanOpts.length < 2) {
          setGenerationError(`Question #${i + 1} needs at least 2 non-empty multiple choice options.`);
          return null;
        }
        const matchedIdx = resolveObjectiveOptionIndex(cleanOpts, q.correct_answer);
        if (requireStrict && matchedIdx === -1) {
          setGenerationError(`Question #${i + 1} needs a correct answer option selected.`);
          return null;
        }
        sanitized.push(
          normalizeQuestionCorrectAnswer({
            ...q,
            points: safePoints,
            options: requireStrict ? cleanOpts : q.options,
          })
        );
      } else if (q.question_type === 'true_false') {
        sanitized.push(
          normalizeQuestionCorrectAnswer({
            ...q,
            points: safePoints,
            options: ['True', 'False'],
            correct_answer: q.correct_answer === 'False' ? 'False' : 'True',
          })
        );
      } else {
        sanitized.push(
          normalizeQuestionCorrectAnswer({
            ...q,
            points: safePoints,
          })
        );
      }
    }

    setGenerationError(null);
    return sanitized;
  };

  const handlePublishTestNow = () => {
    const validQuestions = validateAndNormalizeDraftQuestions(true);
    if (!validQuestions) return;

    const resolvedClassId = Number(targetClassId) || classes[0]?.class_id || 1;
    const totalMarks = validQuestions.reduce((sum, q) => sum + Math.max(1, Number(q.points) || 1), 0);
    const savedExam = dbStore.saveOnlineExam({
      title: testTitle.trim() || `${syllabusTitle || subject} Test`,
      subject: subject.toUpperCase(),
      class_id: resolvedClassId,
      term: dbStore.getCurrentTerm(),
      duration_minutes: Math.max(5, Number(durationMinutes) || 30),
      total_marks: totalMarks,
      passing_percentage: Math.max(1, Math.min(100, Number(passingPercentage) || 50)),
      instructions: testInstructions.trim() || 'Answer all questions carefully.',
      status: 'published',
      allow_retake: allowRetake,
      require_redo_approval: requireRedoApproval,
      shuffle_questions: true,
      shuffle_options: true,
      proctoring_enabled: true,
      require_camera_proctoring: true,
      require_microphone_proctoring: true,
      enforce_fullscreen: true,
      change_question_on_red_flag: true,
      auto_submit_on_cheating: true,
      max_cheating_warnings: 3,
      created_by: currentUserName,
      questions: validQuestions,
    });

    const extras = persistOptionalSyllabusAndTopic(savedExam);
    void apiClient.pushStateToMysql(dbStore.getState());
    onTestPublished(savedExam, extras);
  };

  const handleOpenInEditor = () => {
    if (!onOpenInQuestionEditor) return;
    const validQuestions = validateAndNormalizeDraftQuestions(false);
    if (!validQuestions) return;
    onOpenInQuestionEditor({
      title: testTitle.trim() || `${syllabusTitle || subject} Test`,
      subject: subject.toUpperCase(),
      classId: Number(targetClassId) || classes[0]?.class_id || 1,
      durationMinutes: Math.max(5, Number(durationMinutes) || 30),
      passingPercentage: Math.max(1, Math.min(100, Number(passingPercentage) || 50)),
      instructions: testInstructions.trim() || 'Answer all questions carefully.',
      questions: validQuestions,
      allowRetake,
      requireRedoApproval,
    });
  };

  const totalDraftMarks = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[93vh] flex flex-col overflow-hidden my-4">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/25 rounded-xl border border-indigo-400/30">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Read Syllabus, Interpret Outcomes &amp; Create Test</h3>
              <p className="text-[11px] text-indigo-200">
                The system reads uploaded PDFs (including scanned pages), Word (.docx), or saved CDC syllabi, interprets their units &amp; outcomes, and creates aligned CBT tests
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-indigo-200 hover:text-white p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
          {/* Source Switcher */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setSourceMode('upload')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    sourceMode === 'upload'
                      ? 'bg-white text-indigo-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>Upload Syllabus File</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('library')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    sourceMode === 'library'
                      ? 'bg-white text-indigo-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Use Saved / CDC Syllabus</span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isInterpreting || isExtractingFile || (!syllabusText.trim() && !syllabusTitle.trim())}
                  onClick={handleRunOfflineInterpretation}
                  className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isInterpreting ? 'animate-spin' : ''}`} />
                  <span>Analyze Syllabus Structure</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTextPreview((v) => !v)}
                  className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                >
                  {showTextPreview
                    ? 'Hide Raw Text'
                    : syllabusText.trim()
                    ? `Raw Text (${syllabusText.length.toLocaleString()} chars)`
                    : 'Paste Syllabus Text'}
                </button>
              </div>
            </div>

            {sourceMode === 'upload' ? (
              <div className="border-2 border-dashed border-indigo-300 bg-indigo-50/40 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    {isExtractingFile || isInterpreting ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Upload className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">
                      {uploadedFileName
                        ? `${uploadedFileName} (${uploadedFileSize})`
                        : 'Select PDF (.pdf), Word (.docx), Text (.txt/.md), or Page Image (.png/.jpg)'}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {isExtractingFile
                        ? 'Extracting document structure...'
                        : isInterpreting
                        ? 'System is reading and interpreting syllabus units, outcomes, and subject alignment...'
                        : interpretation
                        ? `Interpreted ${interpretation.units.length} unit(s) · ${interpretation.detected_subject} (${interpretation.detected_grade_level})`
                        : 'Max 15 MB · Automatically reads syllabus tables, topics, and specific learning outcomes'}
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                    onChange={(e) => {
                      void handleUploadSyllabusFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isExtractingFile}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl cursor-pointer transition shadow-xs"
                  >
                    {isExtractingFile
                      ? 'Reading File...'
                      : uploadedFileName
                      ? 'Replace Syllabus'
                      : 'Upload Syllabus'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                <label className="block font-bold text-slate-800">
                  Select an Existing CDC Curriculum Syllabus or Uploaded School Resource:
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedLibraryKey}
                    onChange={(e) => void handleSelectLibraryResource(e.target.value)}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-medium"
                  >
                    <option value="">-- Choose a syllabus or textbook resource --</option>
                    <optgroup label="CDC & Ministry Syllabi / Textbooks">
                      {publications.map((pub) => (
                        <option key={`pub:${pub.id}`} value={`pub:${pub.id}`}>
                          [{pub.subject}] {pub.title} ({pub.grade_levels.join(', ')})
                        </option>
                      ))}
                    </optgroup>
                    {learningMaterials.length > 0 && (
                      <optgroup label="Teacher Uploaded Syllabi, Notes & Books">
                        {learningMaterials.map((mat) => (
                          <option key={`mat:${mat.material_id}`} value={`mat:${mat.material_id}`}>
                            [{mat.subject}] {mat.title} ({mat.class_name || 'All'})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  {(isExtractingFile || isInterpreting) && (
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
                  )}
                </div>
              </div>
            )}

            {fileWarning && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-[11px]">
                {fileWarning}
              </div>
            )}

            {showTextPreview && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-bold text-slate-800">
                    Syllabus Content (Editable raw text or pasted curriculum outline)
                  </label>
                  <button
                    type="button"
                    disabled={!syllabusText.trim() || isInterpreting}
                    onClick={handleRunOfflineInterpretation}
                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold rounded-lg text-[11px] cursor-pointer"
                  >
                    Analyze Pasted Text
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={syllabusText}
                  onChange={(e) => setSyllabusText(e.target.value)}
                  placeholder="Paste syllabus topics, units, table rows, learning outcomes, definitions, or curriculum outline here..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-slate-900 font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            )}

            {/* Interpret Error Banner */}
            {interpretError && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-950 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2 flex-1 min-w-[240px]">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span className="text-[11px] font-medium">{interpretError}</span>
                </div>
                {syllabusText.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={handleRunOfflineInterpretation}
                    className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold rounded-lg cursor-pointer shrink-0"
                  >
                    Run Offline Structural Interpreter
                  </button>
                )}
              </div>
            )}

            {/* Syllabus Interpretation Panel */}
            {isInterpreting && !interpretation && (
              <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl flex items-center gap-3 text-indigo-900">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600 shrink-0" />
                <div>
                  <div className="font-bold">Reading &amp; Interpreting Syllabus...</div>
                  <div className="text-[11px] text-indigo-700">
                    Analyzing curriculum units, sub-topics, specific learning outcomes, competencies, and recommended exam rigor.
                  </div>
                </div>
              </div>
            )}

            {interpretation && (
              <div className="border border-emerald-200 bg-emerald-50/40 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-emerald-900 text-white flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Target className="w-4 h-4 text-emerald-300 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold truncate">
                        Interpreted Syllabus: {interpretation.detected_title}
                      </div>
                      <div className="text-[10px] text-emerald-200 flex flex-wrap items-center gap-2">
                        <span>Subject: {interpretation.detected_subject}</span>
                        <span>·</span>
                        <span>Level: {interpretation.detected_grade_level}</span>
                        {interpretation.curriculum_code && (
                          <>
                            <span>·</span>
                            <span className="font-mono">{interpretation.curriculum_code}</span>
                          </>
                        )}
                        <span>·</span>
                        <span>{interpretation.source_label}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowInterpretationDetails((v) => !v)}
                    className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-700 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {showInterpretationDetails ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Collapse</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Show {interpretation.units.length} Unit(s)</span>
                      </>
                    )}
                  </button>
                </div>

                {showInterpretationDetails && (
                  <div className="p-4 space-y-3">
                    <p className="text-xs text-slate-700 leading-relaxed bg-white p-3 rounded-lg border border-emerald-200/70">
                      <strong className="text-emerald-900">Syllabus Scope Interpretation:</strong>{' '}
                      {interpretation.executive_summary}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-emerald-700" />
                        <span>
                          Interpreted Units ({interpretation.units.length}) — click to select specific units to test, or leave unselected to test the entire syllabus:
                        </span>
                      </span>
                      {selectedUnitTitles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedUnitTitles([])}
                          className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                        >
                          Reset to All Units ({interpretation.units.length})
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                      {interpretation.units.map((unit, uIdx) => {
                        const isSelected = selectedUnitTitles.some(
                          (t) => t.toLowerCase() === unit.unit_title.toLowerCase()
                        );
                        const isExpanded = expandedUnitIdx === uIdx;
                        return (
                          <div
                            key={`${unit.unit_title}-${uIdx}`}
                            className={`rounded-xl border p-3 bg-white transition ${
                              isSelected
                                ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                                : 'border-slate-200 hover:border-emerald-300'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => toggleUnitSelection(unit.unit_title)}
                                className="flex items-start gap-2 text-left flex-1 cursor-pointer"
                              >
                                <span
                                  className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                    isSelected
                                      ? 'bg-indigo-600 border-indigo-600 text-white'
                                      : 'border-slate-300 bg-white'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3 h-3" />}
                                </span>
                                <span className="font-bold text-slate-900 leading-snug">
                                  {uIdx + 1}. {unit.unit_title}
                                </span>
                              </button>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold capitalize">
                                  {unit.cognitive_focus}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedUnitIdx(isExpanded ? null : uIdx)
                                  }
                                  className="text-[10px] font-bold text-indigo-700 hover:underline px-1 cursor-pointer"
                                >
                                  {isExpanded ? 'Less' : 'Outcomes'}
                                </button>
                              </div>
                            </div>

                            {!isExpanded && unit.learning_outcomes.length > 0 && (
                              <div className="mt-1.5 pl-6 text-[11px] text-slate-600 line-clamp-1">
                                {unit.learning_outcomes.length} outcome(s): {unit.learning_outcomes[0]}
                              </div>
                            )}

                            {isExpanded && (
                              <div className="mt-2.5 pl-6 space-y-2 text-[11px] border-t border-slate-100 pt-2">
                                {unit.sub_topics.length > 0 && (
                                  <div>
                                    <span className="font-bold text-slate-700">Sub-topics: </span>
                                    <span className="text-slate-600">{unit.sub_topics.join(' · ')}</span>
                                  </div>
                                )}
                                  {unit.learning_outcomes.length > 0 && (
                                  <div>
                                    <div className="font-bold text-emerald-800 mb-0.5">
                                      Specific Learning Outcomes ({unit.learning_outcomes.length}):
                                    </div>
                                    <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                                      {unit.learning_outcomes.map((lo, lIdx) => (
                                        <li key={lIdx}>{lo}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                                {unit.key_terms.length > 0 && (
                                  <div className="flex flex-wrap gap-1 pt-0.5">
                                    {unit.key_terms.map((kt, kIdx) => (
                                      <span
                                        key={kIdx}
                                        className="px-1.5 py-0.5 bg-indigo-50 text-indigo-800 rounded text-[10px] font-medium"
                                      >
                                        {kt}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Generation Config Grid */}
          <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Syllabus Title</label>
                <input
                  type="text"
                  value={syllabusTitle}
                  onChange={(e) => setSyllabusTitle(e.target.value)}
                  placeholder="e.g. Grade 10 Mathematics CDC Syllabus"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subject</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                  {!subjects.some((s) => s.name.toUpperCase() === subject.toUpperCase()) && (
                    <option value={subject}>{subject}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Class / Grade</label>
                <select
                  value={targetClassId}
                  onChange={(e) => setTargetClassId(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  {classes.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name} {c.section ? `(${c.section})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  Additional Focus Topic / Sub-unit Note (Optional)
                </label>
                <input
                  type="text"
                  value={focusTopic}
                  onChange={(e) => setFocusTopic(e.target.value)}
                  placeholder={
                    selectedUnitTitles.length > 0
                      ? `Testing ${selectedUnitTitles.length} selected unit(s)`
                      : 'All interpreted units, or specify e.g. Quadratic Equations'
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Questions (Unlimited)
                </label>
                <div className="space-y-1.5">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={questionCountInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setQuestionCountInput(raw);
                      const parsed = Number(raw);
                      if (Number.isFinite(parsed) && parsed >= 1) {
                        setQuestionCount(Math.round(parsed));
                      }
                    }}
                    onBlur={() => {
                      const safe = Math.max(1, Math.round(Number(questionCountInput) || 10));
                      setQuestionCount(safe);
                      setQuestionCountInput(String(safe));
                    }}
                    placeholder="Any number (e.g. 10, 30, 50, 100)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-semibold"
                  />
                  <div className="flex flex-wrap gap-1">
                    {[5, 10, 20, 30, 50, 100].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setQuestionCount(preset);
                          setQuestionCountInput(String(preset));
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer transition ${
                          questionCount === preset
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Question Mix</label>
                <select
                  value={questionMix}
                  onChange={(e) => setQuestionMix(e.target.value as SyllabusQuestionMix)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  <option value="mixed">Mixed (MCQ + True/False + Short)</option>
                  <option value="mcq_only">Multiple Choice Only (Auto-Marked)</option>
                  <option value="objective_and_theory">Objective + Application Short Answer</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as SyllabusDifficulty)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  <option value="foundation">Foundation Mastery</option>
                  <option value="standard">Standard Assessment</option>
                  <option value="ecz_exam">ECZ National Exam Rigor</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">
                  Teacher Emphasis / Assessment Guidance
                </label>
                <input
                  type="text"
                  value={additionalInstructions}
                  onChange={(e) => setAdditionalInstructions(e.target.value)}
                  placeholder="e.g. Emphasize Term 2 practical applications and calculations with units"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-700">
                {sourceMode === 'upload' && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={saveSyllabusToLibrary}
                      onChange={(e) => setSaveSyllabusToLibrary(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span>Save &amp; attach syllabus to {gradeLabel}</span>
                  </label>
                )}
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={createFocusTopic}
                    onChange={(e) => setCreateFocusTopic(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>Create &amp; link Syllabus Focus Topic</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isGenerating || isExtractingFile || isInterpreting}
                  onClick={handleGenerateOfflineDraft}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl cursor-pointer transition flex items-center gap-2 shadow-sm"
                  title="Build editable draft questions from the analyzed syllabus units, outcomes, and definitions"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>
                    {selectedUnitTitles.length > 0
                      ? `Build Draft Test (${selectedUnitTitles.length} Unit${selectedUnitTitles.length > 1 ? 's' : ''})`
                      : 'Extract Draft Questions from Syllabus'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Error Banner */}
          {generationError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 text-xs font-medium">{generationError}</div>
              </div>
            </div>
          )}

          {/* Review & Edit Generated Questions */}
          {questions.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-emerald-950">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {questions.length} Question(s) Ready · Total {totalDraftMarks} Marks
                  </span>
                  {generationSourceLabel && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-800">
                      {generationSourceLabel}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleAddBlankQuestion}
                  className="px-2.5 py-1 bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Question</span>
                </button>
              </div>

              {/* Exam Metadata Editor */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-white border border-slate-200 rounded-xl p-4">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Online Test Title</label>
                  <input
                    type="text"
                    value={testTitle}
                    onChange={(e) => setTestTitle(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Duration (Mins)</label>
                  <input
                    type="number"
                    min={1}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Math.max(1, Number(e.target.value) || 30))}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pass Mark (%)</label>
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={passingPercentage}
                    onChange={(e) => setPassingPercentage(Number(e.target.value) || 50)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div className="sm:col-span-4 flex flex-wrap items-center gap-5 pt-1 text-[11px] text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={allowRetake}
                      onChange={(e) => setAllowRetake(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span>Allow learners to request test redo</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={requireRedoApproval}
                      onChange={(e) => setRequireRedoApproval(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span>Require teacher approval before redo</span>
                  </label>
                </div>
              </div>

              {/* Individual Questions List */}
              <div className="space-y-3">
                {questions.map((q, idx) => {
                  const selectedOptIndex =
                    q.question_type === 'multiple_choice'
                      ? resolveObjectiveOptionIndex(q.options, q.correct_answer)
                      : -1;

                  return (
                    <div
                      key={q.question_id}
                      className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 bg-indigo-50 text-indigo-800 font-bold rounded text-[11px]">
                            Q{idx + 1}
                          </span>
                          <select
                            value={q.question_type}
                            onChange={(e) => {
                              const nextType = e.target.value as QuestionType;
                              setQuestions((prev) =>
                                prev.map((item, i) => {
                                  if (i !== idx) return item;
                                  if (nextType === 'true_false') {
                                    return {
                                      ...item,
                                      question_type: 'true_false',
                                      options: ['True', 'False'],
                                      correct_answer: 'True',
                                    };
                                  }
                                  if (nextType === 'short_answer') {
                                    return {
                                      ...item,
                                      question_type: 'short_answer',
                                      options: undefined,
                                      correct_answer: item.correct_answer || '',
                                    };
                                  }
                                  const opts =
                                    item.options && item.options.length >= 2
                                      ? [...item.options.slice(0, 4)]
                                      : ['Option A', 'Option B', 'Option C', 'Option D'];
                                  while (opts.length < 4) opts.push(`Option ${opts.length + 1}`);
                                  return {
                                    ...item,
                                    question_type: 'multiple_choice',
                                    options: opts,
                                    correct_answer: opts[0],
                                  };
                                })
                              );
                            }}
                            className="px-2 py-1 border border-slate-200 rounded-lg text-[11px] font-semibold bg-slate-50 text-slate-800"
                          >
                            <option value="multiple_choice">Multiple Choice</option>
                            <option value="true_false">True / False</option>
                            <option value="short_answer">Short Answer</option>
                          </select>
                          {q.syllabus_unit && (
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded text-[10px] font-semibold">
                              Unit: {q.syllabus_unit}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="text-[11px] text-slate-500 font-semibold">Marks:</label>
                          <input
                            type="number"
                            min={1}
                            value={q.points}
                            onChange={(e) => {
                              const pts = Math.max(1, Number(e.target.value) || 1);
                              setQuestions((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, points: pts } : item))
                              );
                            }}
                            className="w-16 px-2 py-1 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 text-center"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setQuestions((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                            title="Delete question"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {q.learning_outcome && (
                        <div className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1 rounded border border-slate-100">
                          <strong className="text-slate-700">Aligned Outcome:</strong> {q.learning_outcome}
                        </div>
                      )}

                      <textarea
                        rows={2}
                        value={q.question_text}
                        onChange={(e) => {
                          const val = e.target.value;
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, question_text: val } : item
                            )
                          );
                        }}
                        placeholder="Enter question stem..."
                        className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-900"
                      />

                      {q.question_type === 'multiple_choice' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(q.options || ['', '', '', '']).map((opt, oIdx) => {
                            const isCorrect = selectedOptIndex === oIdx;
                            return (
                              <div
                                key={oIdx}
                                className={`flex items-center gap-2 p-2 rounded-lg border ${
                                  isCorrect
                                    ? 'bg-emerald-50 border-emerald-300'
                                    : 'bg-slate-50 border-slate-200'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`syl-q-correct-${q.question_id}`}
                                  checked={isCorrect}
                                  onChange={() => {
                                    setQuestions((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? { ...item, correct_answer: opt || String.fromCharCode(65 + oIdx) }
                                          : item
                                      )
                                    );
                                  }}
                                  className="text-emerald-600 cursor-pointer"
                                  title="Mark as correct option"
                                />
                                <span className="font-bold text-slate-500 w-4">
                                  {String.fromCharCode(65 + oIdx)}.
                                </span>
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={(e) => {
                                    const nextVal = e.target.value;
                                    setQuestions((prev) =>
                                      prev.map((item, i) => {
                                        if (i !== idx) return item;
                                        const opts = [...(item.options || [])];
                                        const prevVal = opts[oIdx];
                                        opts[oIdx] = nextVal;
                                        const keepCorrect =
                                          item.correct_answer === prevVal ? nextVal : item.correct_answer;
                                        return { ...item, options: opts, correct_answer: keepCorrect };
                                      })
                                    );
                                  }}
                                  className="flex-1 px-2 py-1 bg-white border border-slate-200 rounded text-xs text-slate-900"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {q.question_type === 'true_false' && (
                        <div className="flex items-center gap-3 text-xs">
                          <span className="font-semibold text-slate-600">Correct Answer:</span>
                          {['True', 'False'].map((tf) => (
                            <label
                              key={tf}
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border cursor-pointer font-bold ${
                                q.correct_answer === tf
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                  : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`syl-tf-${q.question_id}`}
                                checked={q.correct_answer === tf}
                                onChange={() =>
                                  setQuestions((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, correct_answer: tf } : item
                                    )
                                  )
                                }
                              />
                              <span>{tf}</span>
                            </label>
                          ))}
                        </div>
                      )}

                      {q.question_type === 'short_answer' && (
                        <div className="p-2.5 bg-purple-50/70 border border-purple-200 rounded-lg space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-purple-900 text-[11px]">
                              Model Answer / Marking Guide:
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                canAutoMarkShortAnswer(q)
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {canAutoMarkShortAnswer(q) ? 'Auto-Marked' : 'Teacher Graded'}
                            </span>
                          </div>
                          <input
                            type="text"
                            value={q.correct_answer || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, correct_answer: val } : item
                                )
                              );
                            }}
                            placeholder="Expected short answer or grading key..."
                            className="w-full px-2.5 py-1 bg-white border border-purple-200 rounded text-xs text-slate-900"
                          />
                        </div>
                      )}

                      <div>
                        <input
                          type="text"
                          value={q.explanation || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, explanation: val } : item
                              )
                            );
                          }}
                          placeholder="Marking key / feedback explanation shown after grading..."
                          className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-700"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold rounded-xl cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenInQuestionEditor && (
              <button
                type="button"
                disabled={questions.length === 0}
                onClick={handleOpenInEditor}
                className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 disabled:opacity-40 text-indigo-800 font-bold rounded-xl cursor-pointer transition-colors"
              >
                Open in Full Question Editor
              </button>
            )}
            <button
              type="button"
              disabled={questions.length === 0}
              onClick={handlePublishTestNow}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold rounded-xl cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Publish Online Test Now</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
