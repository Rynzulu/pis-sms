import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileText,
  Upload,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Eye,
  Trash2,
  Edit2,
  BookOpen,
  Sparkles,
  Paperclip,
  Check,
  X,
  FileCheck,
  Send,
  Lock,
  Laptop,
  ShieldCheck,
  ChevronRight,
  MessageSquare,
  RotateCcw,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import {
  extractOfflineQuestionsFromSyllabus,
  extractTextFromAttachmentDataUrl,
  extractTextFromSyllabusFile,
  interpretSyllabusOffline,
} from '../../services/syllabusTestGenerator';
import {
  LearningMaterial,
  LearningMaterialType,
  OnlineExam,
  StudentHomeworkSubmission,
  StudentTopicProgress,
  SchoolClass,
  SectionDivision,
  SubjectDefinition,
  Student,
  SyllabusFocusTopic,
  SyllabusNoteSection,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import { YearTermSelector } from '../common/YearTermSelector';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const PdfDocumentPreviewModal = lazyWithRetry(
  () => import('../modals/PdfDocumentPreviewModal').then((m) => ({ default: m.PdfDocumentPreviewModal })),
  { moduleName: 'PDF Document Preview' }
);
const SyllabusToTestModal = lazyWithRetry(
  () => import('../exam/SyllabusToTestModal').then((m) => ({ default: m.SyllabusToTestModal })),
  { moduleName: 'Syllabus Test Generator' }
);

interface LearningMaterialsModuleProps {
  forcedRole?: 'teacher' | 'student' | 'parent' | 'admin';
  studentId?: number;
  classId?: number;
  sectionDivision?: 'ALL' | SectionDivision;
  subjectFilter?: string;
  initialTypeFilter?: 'all' | 'homework' | 'notes' | 'document' | 'past_paper' | 'book' | 'syllabus' | 'study_module';
  onOpenOnlineExam?: (examId: string) => void;
}

export const LearningMaterialsModule: React.FC<LearningMaterialsModuleProps> = ({
  forcedRole,
  studentId,
  classId,
  sectionDivision,
  subjectFilter,
  initialTypeFilter,
  onOpenOnlineExam,
}) => {
  const { currentRole, currentUser, teacherProfile, studentProfile } = useAuth();
  const effectiveRole = forcedRole || (currentRole === 'superadmin' || currentRole === 'headteacher' || currentRole === 'deputy_headteacher' || currentRole === 'senior_teacher' ? 'admin' : currentRole);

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

  const [materials, setMaterials] = useState<LearningMaterial[]>(() => dbStore.getLearningMaterials());
  const [submissions, setSubmissions] = useState<StudentHomeworkSubmission[]>(() => dbStore.getHomeworkSubmissions());
  const [classes, setClasses] = useState<SchoolClass[]>(getScopedClasses);
  const [subjects, setSubjects] = useState<SubjectDefinition[]>(() => dbStore.getSubjects());
  const [students, setStudents] = useState<Student[]>(getScopedStudents);
  const [onlineExams, setOnlineExams] = useState<OnlineExam[]>(() => dbStore.getOnlineExams());
  const [syllabusTopics, setSyllabusTopics] = useState<SyllabusFocusTopic[]>(() => dbStore.getSyllabusTopics());
  const [progressRefreshTick, setProgressRefreshTick] = useState<number>(0);
  const systemInfo = dbStore.getSystemInfo();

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
      setMaterials(dbStore.getLearningMaterials());
      setSubmissions(dbStore.getHomeworkSubmissions());
      setOnlineExams(dbStore.getOnlineExams());
      setSyllabusTopics(dbStore.getSyllabusTopics());
      setProgressRefreshTick((n) => n + 1);
      const nextClasses = getScopedClasses();
      setClasses(nextClasses);
      setSubjects(dbStore.getSubjects());
      setStudents(getScopedStudents());
      setSelectedClassId((prev) =>
        prev !== 'all' && nextClasses.length > 0 && !nextClasses.some((c) => c.class_id === prev)
          ? nextClasses[0].class_id
          : prev
      );
    });
    return () => unsub();
  }, [effectiveRole, teacherProfile?.teacher_id]);

  // Filters State
  const [typeFilter, setTypeFilter] = useState<'all' | 'homework' | 'notes' | 'document' | 'past_paper' | 'book' | 'syllabus' | 'study_module'>(
    initialTypeFilter || 'all'
  );

  useEffect(() => {
    if (initialTypeFilter) {
      setTypeFilter(initialTypeFilter);
    }
  }, [initialTypeFilter]);
  const [selectedSectionDivision, setSelectedSectionDivision] = useState<'ALL' | SectionDivision>(() => {
    if (sectionDivision) return sectionDivision;
    if (classId) {
      const target = dbStore.getClasses().find((c) => c.class_id === classId);
      if (target) return dbStore.getClassDivision(target);
    }
    return 'ALL';
  });
  const [selectedClassId, setSelectedClassId] = useState<number | 'all'>(() => {
    if (
      classId &&
      (effectiveRole !== 'teacher' ||
        (teacherProfile && dbStore.canTeacherAccessClass(teacherProfile.teacher_id, classId)))
    ) {
      return classId;
    }
    return 'all';
  });
  const [selectedSubject, setSelectedSubject] = useState<string>(subjectFilter || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'submitted' | 'graded'>('all');

  useEffect(() => {
    if (sectionDivision) {
      setSelectedSectionDivision(sectionDivision);
    }
  }, [sectionDivision]);

  useEffect(() => {
    if (classId !== undefined) {
      if (
        effectiveRole !== 'teacher' ||
        (teacherProfile && dbStore.canTeacherAccessClass(teacherProfile.teacher_id, classId))
      ) {
        setSelectedClassId(classId);
        const cls = classes.find((c) => c.class_id === classId);
        if (cls) {
          setSelectedSectionDivision(dbStore.getClassDivision(cls));
        }
      }
    }
  }, [classId, effectiveRole, teacherProfile?.teacher_id, classes]);

  const sectionVisibleClasses = useMemo(() => {
    if (selectedSectionDivision === 'ALL') return classes;
    return classes.filter((c) => dbStore.getClassDivision(c) === selectedSectionDivision);
  }, [classes, selectedSectionDivision]);

  const activeGradeClassId = useMemo(() => {
    if (effectiveRole === 'student') {
      return classId || studentProfile?.class_id || undefined;
    }
    if (selectedClassId !== 'all') return Number(selectedClassId);
    if (classId) return classId;
    return undefined;
  }, [effectiveRole, classId, studentProfile?.class_id, selectedClassId]);

  const sectionVisibleSubjects = useMemo(() => {
    if (activeGradeClassId) {
      const classSubs = dbStore.getSubjectsForClass(activeGradeClassId);
      if (classSubs.length > 0) return classSubs;
    }
    if (selectedSectionDivision === 'ALL') return subjects;
    const divSubs = dbStore.getSubjectsForDivision(selectedSectionDivision);
    return divSubs.length > 0 ? divSubs : subjects;
  }, [subjects, selectedSectionDivision, activeGradeClassId]);

  useEffect(() => {
    if (
      selectedSubject !== 'all' &&
      !sectionVisibleSubjects.some((s) => s.name.toUpperCase() === selectedSubject.toUpperCase())
    ) {
      setSelectedSubject('all');
    }
  }, [sectionVisibleSubjects, selectedSubject]);

  const sectionGroupedClasses = useMemo(() => {
    const groups: Record<SectionDivision, SchoolClass[]> = {
      ECE: [],
      PRIMARY: [],
      SECONDARY: [],
      COLLEGE: [],
    };
    sectionVisibleClasses.forEach((cls) => {
      groups[dbStore.getClassDivision(cls)].push(cls);
    });
    return (['ECE', 'PRIMARY', 'SECONDARY', 'COLLEGE'] as const)
      .map((division) => ({ division, items: groups[division] }))
      .filter((g) => g.items.length > 0);
  }, [sectionVisibleClasses]);

  // Preview & Distance Learning Module Reader State
  const [previewMaterial, setPreviewMaterial] = useState<LearningMaterial | null>(null);
  const [studyModuleMaterial, setStudyModuleMaterial] = useState<LearningMaterial | null>(null);
  const [studyReaderTab, setStudyReaderTab] = useState<'sections' | 'document'>('sections');
  const [syllabusTestTarget, setSyllabusTestTarget] = useState<{
    material: LearningMaterial | null;
  } | null>(null);

  // Teacher Create/Edit Modal State
  const [showPostModal, setShowPostModal] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<LearningMaterial | null>(null);

  // Form State
  const [postTitle, setPostTitle] = useState('');
  const [postType, setPostType] = useState<LearningMaterialType>('homework');
  const [postSubject, setPostSubject] = useState(teacherProfile?.subject || 'MATHEMATICS');
  const [postClassId, setPostClassId] = useState<number>(classes[0]?.class_id || 0);
  const [postExtraClassIds, setPostExtraClassIds] = useState<Array<number | 'all'>>([]);
  const [postDueDate, setPostDueDate] = useState('');
  const [postMaxPoints, setPostMaxPoints] = useState('25');
  const [postDescription, setPostDescription] = useState('');
  const [postAttachmentName, setPostAttachmentName] = useState('');
  const [postAttachmentSize, setPostAttachmentSize] = useState('');
  const [postAttachmentData, setPostAttachmentData] = useState('');
  const [postExtractedText, setPostExtractedText] = useState('');
  const [isExtractingModuleFile, setIsExtractingModuleFile] = useState(false);
  const [enableModuleExamFlow, setEnableModuleExamFlow] = useState(false);
  const [moduleExamMode, setModuleExamMode] = useState<'auto' | 'link_existing'>('auto');
  const [selectedExistingExamId, setSelectedExistingExamId] = useState('');
  const [moduleExamQuestionCount, setModuleExamQuestionCount] = useState<number>(8);
  const [moduleExamDuration, setModuleExamDuration] = useState<number>(25);
  const [requireStudyBeforeExam, setRequireStudyBeforeExam] = useState<boolean>(true);

  // Submissions Review Modal State (For Teachers)
  const [reviewMaterial, setReviewMaterial] = useState<LearningMaterial | null>(null);
  const [selectedSubmissionToGrade, setSelectedSubmissionToGrade] = useState<StudentHomeworkSubmission | null>(null);
  const [gradeInput, setGradeInput] = useState('');
  const [scoreInput, setScoreInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [feedbackReplyInput, setFeedbackReplyInput] = useState('');

  // Student Homework Submission Modal State
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submittingMaterial, setSubmittingMaterial] = useState<LearningMaterial | null>(null);
  const [studentTextAnswer, setStudentTextAnswer] = useState('');
  const [studentFileName, setStudentFileName] = useState('');
  const [studentFileSize, setStudentFileSize] = useState('');
  const [studentFileData, setStudentFileData] = useState('');

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const studentFileInputRef = useRef<HTMLInputElement>(null);

  // Resolved Current Student
  const currentStudent = useMemo(() => {
    if (studentId) return students.find((s) => s.student_id === studentId);
    if (studentProfile) return studentProfile;
    if (effectiveRole === 'student') return students[0];
    return undefined;
  }, [studentId, studentProfile, students, effectiveRole]);

  const studentTopicProgressList: StudentTopicProgress[] = useMemo(() => {
    if (!currentStudent) return [];
    return dbStore.getStudentTopicProgress(currentStudent.student_id);
  }, [currentStudent, progressRefreshTick]);

  // Handle local file upload for teacher (uploads to server storage with DataURL offline fallback + extracts readable module text)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      showToast('File exceeds the 15 MB upload limit. Please select a smaller document.');
      return;
    }

    const sizeFormatted = file.size > 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.round(file.size / 1024)} KB`;

    setPostAttachmentName(file.name);
    setPostAttachmentSize(sizeFormatted);
    if (!postTitle.trim()) {
      setPostTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
    }

    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });

    if (!dataUrl) {
      showToast(`Could not read "${file.name}". Please check the file and try again.`);
      return;
    }

    // Attempt lightweight server file storage so DB snapshots don't bloat with base64 blobs
    let storedAttachmentUrl = dataUrl;
    const uploadRes = await apiClient.uploadServerFile({
      filename: file.name,
      data_base64: dataUrl,
      mime_type: file.type || 'application/octet-stream',
    });
    if (uploadRes.success && uploadRes.url) {
      storedAttachmentUrl = uploadRes.url;
    }
    setPostAttachmentData(storedAttachmentUrl);

    setIsExtractingModuleFile(true);
    try {
      const extraction = await extractTextFromSyllabusFile(file);
      if (extraction.text && extraction.text.trim()) {
        setPostExtractedText(extraction.text.trim());
        if (!postDescription.trim()) {
          setPostDescription(extraction.text.trim().slice(0, 500));
        }
        showToast(
          `Uploaded "${file.name}" (${sizeFormatted}) and extracted ${extraction.text.trim().length.toLocaleString()} study characters.`
        );
      } else {
        showToast(`Attached document "${file.name}" (${sizeFormatted}) successfully.`);
      }
    } catch {
      showToast(`Attached document "${file.name}" (${sizeFormatted}) successfully.`);
    } finally {
      setIsExtractingModuleFile(false);
    }
  };

  // Handle student submission file upload
  const handleStudentFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      showToast('File exceeds the 15 MB upload limit. Please select a smaller file.');
      return;
    }

    const sizeFormatted = file.size > 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.round(file.size / 1024)} KB`;

    setStudentFileName(file.name);
    setStudentFileSize(sizeFormatted);

    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });

    if (!dataUrl) {
      showToast(`Could not read "${file.name}". Please try selecting the file again.`);
      return;
    }

    let storedFileUrl = dataUrl;
    const uploadRes = await apiClient.uploadServerFile({
      filename: file.name,
      data_base64: dataUrl,
      mime_type: file.type || 'application/octet-stream',
    });
    if (uploadRes.success && uploadRes.url) {
      storedFileUrl = uploadRes.url;
    }
    setStudentFileData(storedFileUrl);
    showToast(`Attached assignment file "${file.name}" (${sizeFormatted}).`);
  };

  // Fast 1-click curriculum template generators
  const applyTemplate = (templateKey: 'math' | 'bio' | 'physics' | 'english') => {
    if (templateKey === 'math') {
      setPostTitle('Algebra & Quadratic Functions Mastery Problem Set');
      setPostType('homework');
      setPostSubject('MATHEMATICS');
      setPostMaxPoints('25');
      const d = new Date();
      d.setDate(d.getDate() + 5);
      setPostDueDate(d.toISOString().split('T')[0]);
      setPostAttachmentName('Math_Form2_Quadratic_Exercise.pdf');
      setPostAttachmentSize('1.6 MB');
      setPostDescription(
        '1. Factorize completely: 2x² + 7x + 3 = 0.\n2. Use the quadratic formula to solve: 3x² - 5x - 2 = 0 to 2 decimal places.\n3. Plot the parabola y = x² - 4x + 3 and state the line of symmetry and minimum turning point.\n4. Show all working steps clearly. Neat handwriting required.'
      );
    } else if (templateKey === 'bio') {
      setPostTitle('Cell Biology & Plant Tissue Histology Revision Summary');
      setPostType('notes');
      setPostSubject('BIOLOGY');
      setPostAttachmentName('Biology_Histology_Comprehensive_Notes.pdf');
      setPostAttachmentSize('3.2 MB');
      setPostDescription(
        'High-yield illustrated summary notes covering:\n- Structural comparison of plant and animal cell organelles under electron microscopy.\n- Mechanism of passive diffusion, facilitated transport, and active ATP ion pumps.\n- Xylem tracheids and phloem sieve tube transpirational pull dynamics.\n- Review before terminal examinations.'
      );
    } else if (templateKey === 'physics') {
      setPostTitle('Optics, Ray Diagrams & Refraction Specimen Past Paper (2025)');
      setPostType('past_paper');
      setPostSubject('PHYSICS');
      setPostAttachmentName('Physics_Optics_Paper2_Specimen_2025.pdf');
      setPostAttachmentSize('2.8 MB');
      setPostDescription(
        'Official specimen examination paper for national syllabus preparation:\n- Section A: Multiple choice ray tracing and Snell’s Law index calculations.\n- Section B: Step-by-step lens formula problem calculations (1/f = 1/u + 1/v).\n- Section C: Critical angle and total internal reflection fiber optic applications.\nComplete with full mark scheme.'
      );
    } else {
      setPostTitle('English Language: Formal Expository Essay Architecture');
      setPostType('document');
      setPostSubject('ENGLISH LANGUAGE');
      setPostAttachmentName('English_Expository_Writing_Guide.pdf');
      setPostAttachmentSize('1.4 MB');
      setPostDescription(
        'Step-by-step guidance handout on:\n- Formulating an unambiguous, argumentative thesis statement in the introductory paragraph.\n- Cohesive paragraph linking using discourse markers (Furthermore, Conversely, Consequently).\n- Evidential backing and maintaining formal scholarly register.\n- Common errors in subject-verb agreement and dangling modifiers.'
      );
    }
  };

  const openCreateModalWithType = (initialType: LearningMaterialType) => {
    setEditingMaterial(null);
    setPostTitle('');
    setPostType(initialType);
    setPostSubject(
      selectedSubject !== 'all' ? selectedSubject : teacherProfile?.subject || 'MATHEMATICS'
    );
    const initClassId =
      selectedClassId !== 'all'
        ? Number(selectedClassId)
        : sectionVisibleClasses[0]?.class_id || classes[0]?.class_id || 1;
    setPostClassId(initClassId);
    setPostExtraClassIds([initClassId]);
    const d = new Date();
    d.setDate(d.getDate() + 7);
    setPostDueDate(d.toISOString().split('T')[0]);
    setPostMaxPoints('20');
    setPostDescription('');
    setPostAttachmentName('');
    setPostAttachmentSize('');
    setPostAttachmentData('');
    setPostExtractedText('');
    setEnableModuleExamFlow(initialType === 'study_module');
    setModuleExamMode('auto');
    setSelectedExistingExamId('');
    setModuleExamQuestionCount(8);
    setModuleExamDuration(25);
    setRequireStudyBeforeExam(true);
    setShowPostModal(true);
  };

  const handleOpenCreateModal = () => openCreateModalWithType('homework');
  const handleOpenCreateModuleModal = () => openCreateModalWithType('study_module');

  const handleOpenEditModal = (mat: LearningMaterial) => {
    setEditingMaterial(mat);
    setPostTitle(mat.title);
    setPostType(mat.type);
    setPostSubject(mat.subject);
    setPostClassId(mat.class_id);
    const existingAtt = dbStore
      .getGradeResourceAttachments({ resourceId: mat.material_id, sourceKind: 'learning_material' })
      .map((a) => a.class_id);
    setPostExtraClassIds(existingAtt.length > 0 ? existingAtt : [mat.class_id]);
    setPostDueDate(mat.due_date || '');
    setPostMaxPoints(mat.max_points ? String(mat.max_points) : '20');
    setPostDescription(mat.description);
    setPostAttachmentName(mat.attachment_name || '');
    setPostAttachmentSize(mat.attachment_size || '');
    setPostAttachmentData(mat.attachment_data || '');
    setPostExtractedText(mat.extracted_text || '');
    setEnableModuleExamFlow(Boolean(mat.type === 'study_module' || mat.linked_exam_id || mat.linked_topic_id));
    setModuleExamMode(mat.linked_exam_id ? 'link_existing' : 'auto');
    setSelectedExistingExamId(mat.linked_exam_id || '');
    setModuleExamQuestionCount(8);
    setModuleExamDuration(25);
    setRequireStudyBeforeExam(mat.require_study_before_exam !== false);
    setShowPostModal(true);
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim()) {
      showToast('Please provide a title for the material.');
      return;
    }

    const targetClass = classes.find((c) => c.class_id === postClassId);
    const targetClassName = targetClass ? `${targetClass.class_name} ${targetClass.section}`.trim() : 'Enrolled Class';
    const actorName = teacherProfile
      ? `${teacherProfile.first_name} ${teacherProfile.last_name}`
      : (currentUser?.username ? currentUser.username.toUpperCase() : 'Subject Instructor');

    let resolvedExtractedText = postExtractedText.trim();
    if (!resolvedExtractedText && postAttachmentData && postAttachmentName) {
      try {
        resolvedExtractedText = (await extractTextFromAttachmentDataUrl(postAttachmentData, postAttachmentName, '')).trim();
      } catch {
        // Ignore extraction failure
      }
    }

    const shouldCreateStudyModule =
      postType === 'study_module' || (postType !== 'homework' && enableModuleExamFlow);

    let savedId = editingMaterial?.material_id || '';
    if (editingMaterial) {
      dbStore.updateLearningMaterial(editingMaterial.material_id, {
        title: postTitle.trim(),
        type: postType,
        subject: postSubject,
        class_id: postClassId,
        class_name: targetClassName,
        due_date: postType === 'homework' ? postDueDate : undefined,
        max_points: postType === 'homework' ? Number(postMaxPoints) || 20 : undefined,
        description: postDescription.trim(),
        attachment_name: postAttachmentName.trim() || `${postTitle.replace(/\s+/g, '_')}.pdf`,
        attachment_size: postAttachmentSize || '1.5 MB',
        attachment_data: postAttachmentData || undefined,
        attachment_type: 'application/pdf',
        extracted_text: resolvedExtractedText || undefined,
        require_study_before_exam: shouldCreateStudyModule ? requireStudyBeforeExam : undefined,
      });
      savedId = editingMaterial.material_id;
    } else {
      const teacherId = teacherProfile?.teacher_id || 1;
      const created = dbStore.addLearningMaterial({
        title: postTitle.trim(),
        type: postType,
        subject: postSubject,
        class_id: postClassId,
        class_name: targetClassName,
        teacher_id: teacherId,
        teacher_name: actorName,
        due_date: postType === 'homework' ? postDueDate : undefined,
        max_points: postType === 'homework' ? Number(postMaxPoints) || 20 : undefined,
        description: postDescription.trim(),
        attachment_name: postAttachmentName.trim() || `${postTitle.replace(/\s+/g, '_')}.pdf`,
        attachment_size: postAttachmentSize || '1.8 MB',
        attachment_data: postAttachmentData || undefined,
        attachment_type: 'application/pdf',
        extracted_text: resolvedExtractedText || undefined,
        require_study_before_exam: shouldCreateStudyModule ? requireStudyBeforeExam : undefined,
        academic_year: systemInfo.academic_year || '2025-2026',
        term: dbStore.getCurrentTerm(),
      });
      savedId = created.material_id;
    }

    let linkedExamTitle = '';
    if (shouldCreateStudyModule && savedId) {
      const studyCorpus = [resolvedExtractedText, postDescription.trim(), postTitle.trim()]
        .filter(Boolean)
        .join('\n\n');
      const interp = interpretSyllabusOffline({
        syllabusText: studyCorpus,
        syllabusTitle: postTitle.trim(),
        subjectHint: postSubject,
        gradeHint: targetClassName,
        knownSubjects: subjects.map((s) => s.name),
      });

      const paragraphs = studyCorpus
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter((p) => p.length > 20);

      let noteSections: SyllabusNoteSection[] = (interp.units || []).map((u, idx) => {
        const excerpt = paragraphs[idx] ? `\n\nModule Reading:\n${paragraphs[idx]}` : '';
        return {
          section_id: `mod-sec-${idx + 1}`,
          title: `${idx + 1}. ${u.unit_title}`,
          content:
            u.sub_topics.length > 0
              ? `Key concepts: ${u.sub_topics.join('; ')}.${excerpt}`
              : `${u.core_competencies.join('; ') || u.unit_title}.${excerpt}`,
          key_points: u.learning_outcomes.length > 0 ? u.learning_outcomes : u.sub_topics,
        };
      });

      if (noteSections.length === 0) {
        const chunks = paragraphs.length > 0 ? paragraphs.slice(0, 6) : [postDescription.trim() || postTitle.trim()];
        noteSections = chunks.map((chunk, idx) => ({
          section_id: `mod-read-${idx + 1}`,
          title: chunks.length > 1 ? `Section ${idx + 1}` : `Module Study Notes`,
          content: chunk,
        }));
      }

      const savedTopic = dbStore.saveSyllabusTopic({
        topic_id: editingMaterial?.linked_topic_id,
        title: postTitle.trim(),
        subject: postSubject.toUpperCase(),
        class_id: postClassId,
        class_name: targetClassName,
        teacher_id: teacherProfile?.teacher_id || 1,
        teacher_name: actorName,
        focus_status: 'current_focus',
        syllabus_code: interp.curriculum_code,
        learning_objectives: interp.units.flatMap((u) => u.learning_outcomes).slice(0, 10),
        key_competencies: interp.units.flatMap((u) => u.core_competencies).slice(0, 8),
        summary: postDescription.trim() || interp.executive_summary,
        notes: {
          overview:
            interp.executive_summary ||
            `Distance-learning study module for ${postTitle.trim()}. Complete all sections to unlock the end-of-module exam.`,
          sections: noteSections,
          summary_takeaways: interp.units.flatMap((u) => u.learning_outcomes).slice(0, 6),
          last_updated: new Date().toISOString().split('T')[0],
        },
        linked_material_id: savedId,
        attachment_name: postAttachmentName.trim() || `${postTitle.replace(/\s+/g, '_')}.pdf`,
        attachment_size: postAttachmentSize || '1.8 MB',
        attachment_data: postAttachmentData || undefined,
        attachment_type: 'application/pdf',
        extracted_text: resolvedExtractedText || undefined,
        require_study_before_exam: requireStudyBeforeExam,
      });

      let resolvedExamId = editingMaterial?.linked_exam_id || '';
      if (moduleExamMode === 'link_existing' && selectedExistingExamId) {
        dbStore.linkExamToTopic(savedTopic.topic_id, selectedExistingExamId);
        resolvedExamId = selectedExistingExamId;
        linkedExamTitle = dbStore.getOnlineExamById(selectedExistingExamId)?.title || 'Linked Exam';
      } else if (!resolvedExamId || moduleExamMode === 'auto') {
        const generated = extractOfflineQuestionsFromSyllabus({
          syllabusText: studyCorpus,
          syllabusTitle: postTitle.trim(),
          subject: postSubject,
          gradeLevel: targetClassName,
          interpretation: interp,
          questionCount: Math.max(3, Math.min(30, Number(moduleExamQuestionCount) || 8)),
          questionMix: 'mixed',
        });
        const createdExam = dbStore.createExamForTopic(savedTopic.topic_id, {
          title: `End-of-Module Exam: ${postTitle.trim()}`,
          duration_minutes: Math.max(5, Number(moduleExamDuration) || 25),
          questions: generated.questions,
          instructions: `Complete this proctored end-of-module exam after studying "${postTitle.trim()}". Camera and microphone monitoring remain active in fullscreen.`,
          proctoring_enabled: true,
          require_camera_proctoring: true,
          require_microphone_proctoring: true,
          enforce_fullscreen: true,
          change_question_on_red_flag: true,
        });
        if (createdExam) {
          resolvedExamId = createdExam.exam_id;
          linkedExamTitle = createdExam.title;
        }
      }

      dbStore.updateLearningMaterial(savedId, {
        linked_topic_id: savedTopic.topic_id,
        linked_exam_id: resolvedExamId || undefined,
        module_sections: noteSections,
        extracted_text: resolvedExtractedText || undefined,
        require_study_before_exam: requireStudyBeforeExam,
      });
    }

    const classesToAttach = postExtraClassIds.length > 0 ? postExtraClassIds : [postClassId];
    if (savedId && (postType === 'book' || postType === 'syllabus' || postType === 'study_module' || classesToAttach.length > 1 || classesToAttach.includes('all'))) {
      dbStore.attachResourceToClasses({
        resource_id: savedId,
        source_kind: 'learning_material',
        title: postTitle.trim(),
        subject: postSubject,
        resource_type: postType,
        classIds: classesToAttach,
        attached_by: actorName,
      });
    }

    showToast(
      linkedExamTitle
        ? `Published distance module "${postTitle}" with end-of-module exam "${linkedExamTitle}".`
        : editingMaterial
        ? `Learning material "${postTitle}" successfully updated.`
        : `Posted new ${postType.replace('_', ' ')} "${postTitle}" for ${targetClassName}.`
    );
    setShowPostModal(false);
  };

  const handleDeleteMaterial = (materialId: string, title: string) => {
    dbStore.deleteLearningMaterial(materialId);
    showToast(`Material "${title}" removed.`);
  };

  // Open Review Submissions
  const handleOpenReview = (mat: LearningMaterial) => {
    setReviewMaterial(mat);
    setSelectedSubmissionToGrade(null);
  };

  const handleSelectSubmissionToGrade = (sub: StudentHomeworkSubmission) => {
    setSelectedSubmissionToGrade(sub);
    setScoreInput(sub.score !== undefined ? String(sub.score) : '');
    setGradeInput(sub.grade || 'A');
    setFeedbackInput(sub.teacher_feedback || '');
  };

  const handleSaveGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubmissionToGrade) return;

    const numScore = parseFloat(scoreInput) || 0;
    dbStore.gradeHomeworkSubmission(
      selectedSubmissionToGrade.submission_id,
      gradeInput,
      numScore,
      feedbackInput.trim()
    );

    showToast(`Graded submission for ${selectedSubmissionToGrade.student_name}: ${numScore} pts (${gradeInput}).`);
    setSelectedSubmissionToGrade(null);
  };

  // Open Student Submission Modal
  const handleOpenStudentSubmit = (mat: LearningMaterial) => {
    setSubmittingMaterial(mat);
    const existing = submissions.find(
      (s) => s.material_id === mat.material_id && s.student_id === currentStudent?.student_id
    );
    if (existing) {
      setStudentTextAnswer(existing.submission_text || '');
      setStudentFileName(existing.attachment_name || '');
      setStudentFileSize(existing.attachment_size || '');
      setStudentFileData(existing.attachment_data || '');
    } else {
      setStudentTextAnswer('');
      setStudentFileName('');
      setStudentFileSize('');
      setStudentFileData('');
    }
    setShowSubmitModal(true);
  };

  const handleSaveStudentSubmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingMaterial || !currentStudent) return;

    if (!studentTextAnswer.trim() && !studentFileName) {
      showToast('Please provide written answers or attach a document before turning in.');
      return;
    }

    const existing = submissions.find(
      (s) => s.material_id === submittingMaterial.material_id && s.student_id === currentStudent.student_id
    );
    const nextStatus = existing?.status === 'needs_revision' || existing?.status === 'resubmitted' ? 'resubmitted' : 'submitted';

    dbStore.submitHomework({
      material_id: submittingMaterial.material_id,
      student_id: currentStudent.student_id,
      student_name: `${currentStudent.first_name} ${currentStudent.last_name}`,
      admission_no: currentStudent.admission_no,
      submission_text: studentTextAnswer.trim(),
      attachment_name: studentFileName || undefined,
      attachment_size: studentFileSize || undefined,
      attachment_data: studentFileData || undefined,
      status: nextStatus,
    });

    showToast(
      nextStatus === 'resubmitted'
        ? `Updated & resubmitted assignment "${submittingMaterial.title}".`
        : `Homework assignment "${submittingMaterial.title}" turned in successfully!`
    );
    setShowSubmitModal(false);
  };

  // Filtered List Logic
  const allowedTeacherClassIds = useMemo(
    () => new Set(classes.map((c) => Number(c.class_id))),
    [classes]
  );

  const scopedMaterials = useMemo(() => {
    const classAttachments = dbStore.getGradeResourceAttachments({ sourceKind: 'learning_material' });
    return materials.filter((m) => {
      const attachedClassIds = classAttachments
        .filter((a) => a.resource_id === m.material_id)
        .map((a) => a.class_id);

      // Strict teacher division isolation (ECE / PRIMARY / SECONDARY)
      if (effectiveRole === 'teacher' && teacherProfile) {
        const matchesAllowedPrimary = m.class_id ? allowedTeacherClassIds.has(Number(m.class_id)) : false;
        const matchesAllowedAttached = attachedClassIds.some(
          (cid) => cid !== 'all' && allowedTeacherClassIds.has(Number(cid))
        );
        const isOwnAuthor = m.teacher_id === teacherProfile.teacher_id && allowedTeacherClassIds.size > 0;
        if (!matchesAllowedPrimary && !matchesAllowedAttached && !isOwnAuthor) {
          return false;
        }
      }

      // Role scope: if student, filter strictly to their enrolled class OR explicit compatible grade attachment
      if (effectiveRole === 'student' && currentStudent) {
        const targetClassId = currentStudent.class_id || classId;
        const matchesPrimary =
          targetClassId !== null &&
          targetClassId !== undefined &&
          Number(m.class_id) === Number(targetClassId);
        const matchesAttached =
          (targetClassId !== null &&
            targetClassId !== undefined &&
            attachedClassIds.includes(targetClassId)) ||
          (attachedClassIds.includes('all') &&
            dbStore.isGradeResourceCompatibleWithClass({
              gradeLevelText: m.class_name,
              subject: m.subject,
              targetClassId: targetClassId || undefined,
            }));
        if (!matchesPrimary && !matchesAttached) {
          return false;
        }
        if (
          targetClassId &&
          !dbStore.isGradeResourceCompatibleWithClass({
            gradeLevelText: m.class_name,
            subject: m.subject,
            targetClassId,
          })
        ) {
          return false;
        }
      }

      // Section / Division partition filter (ECE / PRIMARY / SECONDARY)
      if (effectiveRole !== 'student' && selectedSectionDivision !== 'ALL') {
        const matchesSectionPrimary =
          Boolean(m.class_id) && dbStore.getClassDivision(m.class_id) === selectedSectionDivision;
        const matchesSectionAttached = attachedClassIds.some(
          (cid) => cid === 'all' || dbStore.getClassDivision(cid) === selectedSectionDivision
        );
        if (!matchesSectionPrimary && !matchesSectionAttached) {
          return false;
        }
      }

      // Term filter (active term by default, with full historical retention)
      if (selectedTermFilter !== 'all') {
        const matTerm = m.term || dbStore.getCurrentTerm();
        if (dbStore.normalizeTermKey(matTerm) !== dbStore.normalizeTermKey(selectedTermFilter)) {
          return false;
        }
      }

      // Class filter (for teachers/admins) — strict class_id & grade-syllabus compatibility
      if (selectedClassId !== 'all') {
        const matchesPrimary = Number(m.class_id) === Number(selectedClassId);
        const matchesAttached =
          (attachedClassIds.includes('all') &&
            dbStore.isGradeResourceCompatibleWithClass({
              gradeLevelText: m.class_name,
              subject: m.subject,
              targetClassId: Number(selectedClassId),
            })) ||
          attachedClassIds.some((cid) => cid !== 'all' && Number(cid) === Number(selectedClassId));
        if (!matchesPrimary && !matchesAttached) {
          return false;
        }
        if (
          !dbStore.isGradeResourceCompatibleWithClass({
            gradeLevelText: m.class_name,
            subject: m.subject,
            targetClassId: Number(selectedClassId),
          })
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    materials,
    selectedClassId,
    selectedSectionDivision,
    selectedTermFilter,
    effectiveRole,
    teacherProfile,
    allowedTeacherClassIds,
    currentStudent,
    classId,
  ]);

  const filteredMaterials = useMemo(() => {
    return scopedMaterials.filter((m) => {
      // Type filter
      if (typeFilter !== 'all' && m.type !== typeFilter) {
        return false;
      }

      // Subject filter
      if (selectedSubject !== 'all') {
        if (m.subject.toUpperCase() !== selectedSubject.toUpperCase()) {
          return false;
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = m.title.toLowerCase().includes(q);
        const matchesDesc = m.description.toLowerCase().includes(q);
        const matchesSubj = m.subject.toLowerCase().includes(q);
        const matchesTeacher = m.teacher_name.toLowerCase().includes(q);
        if (!matchesTitle && !matchesDesc && !matchesSubj && !matchesTeacher) {
          return false;
        }
      }

      // Status filter for students/parents
      if (effectiveRole === 'student' && currentStudent && statusFilter !== 'all') {
        const sub = submissions.find(
          (s) => s.material_id === m.material_id && s.student_id === currentStudent.student_id
        );
        if (statusFilter === 'pending' && (sub || m.type !== 'homework')) return false;
        if (statusFilter === 'submitted' && (!sub || sub.status !== 'submitted')) return false;
        if (statusFilter === 'graded' && (!sub || sub.status !== 'graded')) return false;
      }

      return true;
    });
  }, [
    scopedMaterials,
    typeFilter,
    selectedSubject,
    searchQuery,
    statusFilter,
    effectiveRole,
    currentStudent,
    submissions,
  ]);

  // Scoped Statistics (never mix numbers across sections/classes when filtered)
  const totalHomework = scopedMaterials.filter((m) => m.type === 'homework').length;
  const totalModules = scopedMaterials.filter((m) => m.type === 'study_module' || Boolean(m.linked_exam_id)).length;
  const totalNotes = scopedMaterials.filter((m) => m.type === 'notes').length;
  const totalDocs = scopedMaterials.filter((m) => m.type === 'document' || m.type === 'past_paper').length;
  const totalBooks = scopedMaterials.filter((m) => m.type === 'book').length;
  const totalSyllabi = scopedMaterials.filter((m) => m.type === 'syllabus').length;

  const scopedMaterialIds = useMemo(
    () => new Set(scopedMaterials.map((m) => m.material_id)),
    [scopedMaterials]
  );
  const scopedSubmissionsCount = useMemo(
    () => submissions.filter((s) => scopedMaterialIds.has(s.material_id)).length,
    [submissions, scopedMaterialIds]
  );

  const studentPendingCount = useMemo(() => {
    if (!currentStudent) return 0;
    return scopedMaterials.filter(
      (m) =>
        m.type === 'homework' &&
        !submissions.some((s) => s.material_id === m.material_id && s.student_id === currentStudent.student_id)
    ).length;
  }, [scopedMaterials, currentStudent, submissions]);

  const studentGradedCount = useMemo(() => {
    if (!currentStudent) return 0;
    return submissions.filter((s) => s.student_id === currentStudent.student_id && s.status === 'graded').length;
  }, [submissions, currentStudent]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 p-4 bg-slate-900 text-white text-xs font-medium rounded-xl shadow-xl flex items-center gap-3 border border-slate-700 animate-in fade-in slide-in-from-top-2 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              {effectiveRole === 'teacher'
                ? 'Teacher Study Center: Distance Modules, Homework & Notes'
                : effectiveRole === 'student'
                ? 'Distance Learning Modules, Homework & Revision Notes'
                : 'Curriculum Modules, Homework & Study Documents'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {effectiveRole === 'teacher'
              ? 'Upload self-paced study modules with automatic end-of-module exams, post homework, and grade learner submissions.'
              : effectiveRole === 'student'
              ? `Study uploaded modules step-by-step and write your end-of-module proctored exam for ${currentStudent?.class_name || 'enrolled cohort'}.`
              : 'Supervise distance learning module distribution, assessments, and curriculum documents across classes.'}
          </p>
        </div>

        {/* Action button for teachers / admins */}
        {(effectiveRole === 'teacher' || effectiveRole === 'admin') && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenCreateModuleModal}
              className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs transition-colors cursor-pointer shrink-0"
              title="Upload a study module for distance learners and automatically attach an end-of-module exam"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Distance Module</span>
            </button>
            <button
              type="button"
              onClick={() => setSyllabusTestTarget({ material: null })}
              className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg shadow-2xs transition-colors cursor-pointer shrink-0"
              title="Upload any syllabus document or select an uploaded syllabus to generate a CBT test"
            >
              <Sparkles className="w-4 h-4" />
              <span>Syllabus to Test</span>
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Post Homework / Notes</span>
            </button>
          </div>
        )}
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {effectiveRole === 'student' ? (
          <>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 block uppercase font-medium">Pending Homework</span>
              <div className="text-2xl font-black text-rose-700 mt-1 font-mono">{studentPendingCount}</div>
              <span className="text-[11px] text-slate-400">Due for submission</span>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 block uppercase font-medium">Graded Tasks</span>
              <div className="text-2xl font-black text-emerald-700 mt-1 font-mono">{studentGradedCount}</div>
              <span className="text-[11px] text-slate-400">Reviewed with scores</span>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 block uppercase font-medium">Study Notes</span>
              <div className="text-2xl font-black text-slate-900 mt-1 font-mono">{totalNotes}</div>
              <span className="text-[11px] text-slate-400">PDF revisions available</span>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 block uppercase font-medium">Past Papers &amp; Guides</span>
              <div className="text-2xl font-black text-indigo-700 mt-1 font-mono">{totalDocs}</div>
              <span className="text-[11px] text-slate-400">Specimens &amp; handouts</span>
            </div>
          </>
        ) : (
          <>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 block uppercase font-medium">Total Resources</span>
              <div className="text-2xl font-black text-slate-900 mt-1 font-mono">{scopedMaterials.length}</div>
              <span className="text-[11px] text-slate-400">
                {selectedClassId !== 'all'
                  ? 'Scoped to selected class'
                  : selectedSectionDivision !== 'ALL'
                  ? `Scoped to ${selectedSectionDivision} section`
                  : 'Active learning items'}
              </span>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 block uppercase font-medium">Homework Tasks</span>
              <div className="text-2xl font-black text-indigo-700 mt-1 font-mono">{totalHomework}</div>
              <span className="text-[11px] text-slate-400">Assignments with deadlines</span>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 block uppercase font-medium">Notes &amp; Guides</span>
              <div className="text-2xl font-black text-slate-900 mt-1 font-mono">{totalNotes + totalDocs}</div>
              <span className="text-[11px] text-slate-400">Lecture notes &amp; specimens</span>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 block uppercase font-medium">Student Submissions</span>
              <div className="text-2xl font-black text-emerald-700 mt-1 font-mono">{scopedSubmissionsCount}</div>
              <span className="text-[11px] text-slate-400">Submissions in current scope</span>
            </div>
          </>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        {/* Section Partition Tabs (Admin / Teacher) */}
        {effectiveRole !== 'student' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">
                Section Partition:
              </span>
              {(['ALL', 'ECE', 'PRIMARY', 'SECONDARY'] as const).map((div) => {
                const countForDiv =
                  div === 'ALL'
                    ? classes.length
                    : classes.filter((c) => dbStore.getClassDivision(c) === div).length;
                if (div !== 'ALL' && countForDiv === 0) return null;
                return (
                  <button
                    key={div}
                    type="button"
                    onClick={() => {
                      setSelectedSectionDivision(div);
                      if (
                        div !== 'ALL' &&
                        selectedClassId !== 'all' &&
                        dbStore.getClassDivision(selectedClassId) !== div
                      ) {
                        setSelectedClassId('all');
                      }
                    }}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md border transition-colors cursor-pointer ${
                      selectedSectionDivision === div
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {div === 'ALL' ? 'All Sections' : `${div} (${countForDiv})`}
                  </button>
                );
              })}
            </div>
            {selectedClassId !== 'all' && (
              <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded border border-indigo-200">
                Isolated to:{' '}
                {classes.find((c) => c.class_id === selectedClassId)?.class_name || `Class #${selectedClassId}`}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Segmented Control Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              onClick={() => setTypeFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                typeFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Types ({scopedMaterials.length})
            </button>
            <button
              onClick={() => setTypeFilter('study_module')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                typeFilter === 'study_module' ? 'bg-white text-emerald-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Distance Modules ({totalModules})
            </button>
            <button
              onClick={() => setTypeFilter('homework')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                typeFilter === 'homework' ? 'bg-white text-indigo-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Homework ({totalHomework})
            </button>
            <button
              onClick={() => setTypeFilter('notes')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                typeFilter === 'notes' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Revision Notes ({totalNotes})
            </button>
            <button
              onClick={() => setTypeFilter('document')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                typeFilter === 'document' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Handouts
            </button>
            <button
              onClick={() => setTypeFilter('past_paper')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                typeFilter === 'past_paper' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Past Papers
            </button>
            <button
              onClick={() => setTypeFilter('book')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                typeFilter === 'book' ? 'bg-white text-emerald-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Books ({totalBooks})
            </button>
            <button
              onClick={() => setTypeFilter('syllabus')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                typeFilter === 'syllabus' ? 'bg-white text-emerald-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              CDC Syllabi ({totalSyllabi})
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-auto sm:min-w-[220px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search topic, subject or instructor..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Secondary Filters: Subject & Class */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
          {effectiveRole !== 'student' && (
            <div className="flex items-center gap-2">
              <label className="text-slate-600 font-medium">Class / Grade:</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">
                  {selectedSectionDivision === 'ALL'
                    ? 'All Classes in Section'
                    : `All ${selectedSectionDivision} Classes`}
                </option>
                {sectionGroupedClasses.map((grp) => (
                  <optgroup key={grp.division} label={`${grp.division} Section`}>
                    {grp.items.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} · {c.section}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-2">
            <label className="text-slate-600 font-medium">Subject:</label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Subjects</option>
              {sectionVisibleSubjects.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <YearTermSelector
            value={selectedTermFilter}
            onChange={setSelectedTermFilter}
            allowAll
            allLabel="All Terms (History)"
            label="Term:"
            compact
          />

          {effectiveRole === 'student' && (
            <div className="flex items-center gap-2">
              <label className="text-slate-600 font-medium">Task Status:</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending Submission</option>
                <option value="submitted">Turned In (Pending Review)</option>
                <option value="graded">Graded with Feedback</option>
              </select>
            </div>
          )}

          <span className="text-slate-400 text-[11px] ml-auto">
            Showing {filteredMaterials.length} resources
          </span>
        </div>
      </div>

      {/* Materials List Cards */}
      {filteredMaterials.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center max-w-lg mx-auto">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-3">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No Learning Materials Found</h3>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            There are currently no homework tasks, revision notes, or PDF documents matching your selected filters.
          </p>
          {(effectiveRole === 'teacher' || effectiveRole === 'admin') && (
            <button
              onClick={handleOpenCreateModal}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Post New Learning Material</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMaterials.map((mat) => {
            const isHomework = mat.type === 'homework';
            const linkedTopic = mat.linked_topic_id
              ? syllabusTopics.find((t) => t.topic_id === mat.linked_topic_id)
              : syllabusTopics.find((t) => t.linked_material_id === mat.material_id);
            const resolvedExamId = mat.linked_exam_id || linkedTopic?.linked_exam_id;
            const linkedExam = resolvedExamId
              ? onlineExams.find((ex) => ex.exam_id === resolvedExamId)
              : undefined;
            const isDistanceModule = mat.type === 'study_module' || Boolean(linkedExam) || Boolean(linkedTopic);

            const topicProgress =
              currentStudent && linkedTopic
                ? studentTopicProgressList.find((p) => p.topic_id === linkedTopic.topic_id)
                : undefined;
            const totalModSections =
              linkedTopic?.notes?.sections?.length || mat.module_sections?.length || 1;
            const completedModSections = topicProgress?.completed_sections?.length || 0;

            const studentSub = currentStudent
              ? submissions.find((s) => s.material_id === mat.material_id && s.student_id === currentStudent.student_id)
              : undefined;

            const matSubmissions = submissions.filter((s) => s.material_id === mat.material_id);
            const pendingGradingCount = matSubmissions.filter((s) => s.status === 'submitted').length;

            return (
              <div
                key={mat.material_id}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between space-y-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  {/* Clean unboxed metadata with dot separators */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-bold text-indigo-700 uppercase tracking-wide">
                      {mat.subject}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px] font-semibold text-slate-700">
                      {mat.class_id ? dbStore.getClassDivision(mat.class_id) : 'SCHOOL'}
                    </span>
                    <span className="font-medium text-slate-700">{mat.class_name || 'Class'}</span>
                    <span aria-hidden="true">·</span>
                    <span className={isDistanceModule ? 'font-semibold text-emerald-700' : 'capitalize'}>
                      {mat.type === 'study_module' ? 'Distance Learning Module' : mat.type.replace('_', ' ')}
                    </span>
                    {isHomework && mat.due_date && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-rose-700 font-semibold">
                          Due: {mat.due_date}
                        </span>
                      </>
                    )}
                    {isHomework && mat.max_points && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-700">{mat.max_points} pts</span>
                      </>
                    )}
                    {!isHomework && linkedExam && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700 font-semibold">
                          End-of-Module Exam ({linkedExam.questions.length} Qs)
                        </span>
                      </>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className="font-bold text-slate-900 text-sm leading-snug">
                    {mat.title}
                  </h3>

                  {/* Description Preview */}
                  <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                    {mat.description}
                  </p>

                  {/* Attached Document File Box */}
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          {mat.attachment_name || `${mat.title}.pdf`}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Module Resource · {mat.attachment_size || '1.8 MB'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => setPreviewMaterial(mat)}
                        className="px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 hover:bg-slate-100 rounded border border-slate-300 transition-colors cursor-pointer flex items-center gap-1"
                        title="Preview Document in browser"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                    </div>
                  </div>

                  {/* Distance Learning Progress Summary Strip (Student Mode) */}
                  {effectiveRole === 'student' && isDistanceModule && (
                    <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-emerald-950">
                          {topicProgress?.status === 'tested'
                            ? `Module Exam Completed · ${topicProgress.test_percentage ?? 0}%`
                            : topicProgress?.status === 'studied'
                            ? 'Module Study Completed · Exam Unlocked'
                            : `Study Progress · ${Math.min(completedModSections, totalModSections)}/${totalModSections} Sections`}
                        </span>
                        {linkedExam && (
                          <span className="font-mono text-[11px] text-emerald-800">
                            {linkedExam.duration_minutes} mins
                          </span>
                        )}
                      </div>
                      <div className="w-full h-1.5 bg-emerald-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all"
                          style={{
                            width: `${
                              topicProgress?.status === 'tested' || topicProgress?.status === 'studied'
                                ? 100
                                : Math.round((completedModSections / Math.max(1, totalModSections)) * 100)
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Learner Submission Feedback Banner (If Student Mode) */}
                  {effectiveRole === 'student' && isHomework && (
                    <div className="text-xs pt-1 space-y-2">
                      {studentSub ? (
                        studentSub.status === 'graded' ? (
                          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-950 space-y-1">
                            <div className="flex items-center justify-between font-bold text-emerald-800">
                              <span className="flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                <span>Graded by Instructor</span>
                              </span>
                              <span className="font-mono text-sm">
                                {studentSub.score} / {mat.max_points || 20} pts ({studentSub.grade})
                              </span>
                            </div>
                            {studentSub.teacher_feedback && (
                              <p className="text-[11px] text-emerald-800 pt-1 border-t border-emerald-200/60 leading-relaxed">
                                <strong>Feedback:</strong> {studentSub.teacher_feedback}
                              </p>
                            )}
                          </div>
                        ) : studentSub.status === 'needs_revision' ? (
                          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-950 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5 font-bold text-rose-800">
                                <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                                <span>Revision Requested by Teacher</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleOpenStudentSubmit(mat)}
                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[11px] font-bold cursor-pointer"
                              >
                                Revise &amp; Resubmit
                              </button>
                            </div>
                            {studentSub.teacher_feedback && (
                              <p className="text-[11px] text-rose-800 leading-relaxed">
                                <strong>Comments:</strong> {studentSub.teacher_feedback}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-[11px] font-medium">
                              <Check className="w-3.5 h-3.5 text-blue-600" />
                              <span>
                                {studentSub.status === 'resubmitted' ? 'Resubmitted' : 'Turned in'} on {studentSub.submitted_at.split(' ')[0]} · Awaiting review
                              </span>
                            </span>
                            <button
                              onClick={() => handleOpenStudentSubmit(mat)}
                              className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
                            >
                              Edit / Resubmit
                            </button>
                          </div>
                        )
                      ) : (
                        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-[11px] font-medium">
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            <span>Pending submission · Due {mat.due_date || 'soon'}</span>
                          </span>
                        </div>
                      )}
                      {studentSub && (studentSub.feedback_comments?.length || 0) > 0 && (
                        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" />
                            <span>Coursework Feedback Thread ({studentSub.feedback_comments!.length})</span>
                          </div>
                          {studentSub.feedback_comments!.slice(-3).map((c) => (
                            <div key={c.comment_id} className="text-[11px] text-slate-700 leading-snug">
                              <span className="font-bold text-slate-900">{c.author_name} ({c.author_role}):</span>{' '}
                              {c.text}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Teacher Submissions Summary Bar */}
                  {(effectiveRole === 'teacher' || effectiveRole === 'admin') && isHomework && (
                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                      <span>
                        Submissions: <strong className="text-slate-900">{matSubmissions.length}</strong> enrolled pupils
                      </span>
                      {pendingGradingCount > 0 ? (
                        <span className="text-amber-700 font-semibold flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-amber-500" />
                          {pendingGradingCount} awaiting grading
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-medium">All reviewed</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Actions Bottom Strip */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-[11px] text-slate-400">
                    By <strong>{mat.teacher_name}</strong> · {mat.created_at.split(' ')[0]}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Student Study Module & Exam Action */}
                    {effectiveRole === 'student' && !isHomework && (
                      <button
                        type="button"
                        onClick={() => {
                          setStudyReaderTab('sections');
                          setStudyModuleMaterial(mat);
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                          linkedExam
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs'
                        }`}
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>{linkedExam ? 'Study Module & Exam' : 'Study Resource'}</span>
                      </button>
                    )}

                    {/* Student Submit Button */}
                    {effectiveRole === 'student' && isHomework && (
                      <button
                        onClick={() => handleOpenStudentSubmit(mat)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                          studentSub
                            ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs'
                        }`}
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{studentSub ? 'Update Submission' : 'Submit Homework'}</span>
                      </button>
                    )}

                    {/* Teacher Review Submissions Button */}
                    {(effectiveRole === 'teacher' || effectiveRole === 'admin') && isHomework && (
                      <button
                        onClick={() => handleOpenReview(mat)}
                        className="px-3 py-1.5 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <FileCheck className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Review Submissions ({matSubmissions.length})</span>
                      </button>
                    )}

                    {/* Create CBT Test from Syllabus / Book / Module / Notes */}
                    {(effectiveRole === 'teacher' || effectiveRole === 'admin') && !isHomework && (
                      <button
                        type="button"
                        onClick={() => setSyllabusTestTarget({ material: mat })}
                        className="px-2.5 py-1.5 text-xs font-bold bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                        title="Generate or customize an End-of-Module Online CBT Exam from this resource"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                        <span>{linkedExam ? 'Rebuild Exam' : 'Create Exam'}</span>
                      </button>
                    )}

                    {/* Teacher Edit & Delete */}
                    {(effectiveRole === 'teacher' || effectiveRole === 'admin') && (
                      <>
                        <button
                          onClick={() => handleOpenEditModal(mat)}
                          className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="Edit Resource"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteMaterial(mat.material_id, mat.title)}
                          className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Delete Resource"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PDF DOCUMENT PREVIEW MODAL */}
      {previewMaterial && (
        <LazyModuleBoundary name="Document Preview" modal>
          <PdfDocumentPreviewModal
            material={previewMaterial}
            onClose={() => setPreviewMaterial(null)}
            schoolName={systemInfo.school_name}
          />
        </LazyModuleBoundary>
      )}

      {/* TEACHER POST MATERIAL MODAL */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/80 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                    {editingMaterial ? 'Edit Learning Resource' : 'Post Homework, Notes or PDF Document'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Publish academic content directly to learners' dashboards
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPostModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Template Starters */}
            {!editingMaterial && (
              <div className="px-6 py-2.5 bg-indigo-50/60 border-b border-indigo-100 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-indigo-900 text-[11px] uppercase tracking-wide flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Curriculum Quick Starters:</span>
                </span>
                <button
                  type="button"
                  onClick={() => applyTemplate('math')}
                  className="px-2 py-1 bg-white hover:bg-indigo-100 text-indigo-900 rounded border border-indigo-200 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  Math Quadratic Homework
                </button>
                <button
                  type="button"
                  onClick={() => applyTemplate('bio')}
                  className="px-2 py-1 bg-white hover:bg-indigo-100 text-indigo-900 rounded border border-indigo-200 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  Biology Cell Revision Notes
                </button>
                <button
                  type="button"
                  onClick={() => applyTemplate('physics')}
                  className="px-2 py-1 bg-white hover:bg-indigo-100 text-indigo-900 rounded border border-indigo-200 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  Physics 2025 Specimen Paper
                </button>
                <button
                  type="button"
                  onClick={() => applyTemplate('english')}
                  className="px-2 py-1 bg-white hover:bg-indigo-100 text-indigo-900 rounded border border-indigo-200 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  English Essay Guide
                </button>
              </div>
            )}

            <form onSubmit={handleSaveMaterial} className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* Material Type Segmented Radio */}
              <div>
                <label className="block font-semibold text-slate-800 mb-1.5">Resource Classification:</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'study_module', label: 'Distance Learning Module' },
                    { id: 'homework', label: 'Homework Task' },
                    { id: 'notes', label: 'Study / Lecture Notes' },
                    { id: 'document', label: 'Syllabus Handout' },
                    { id: 'past_paper', label: 'Past Exam Paper' },
                    { id: 'book', label: 'Book / Textbook' },
                    { id: 'syllabus', label: 'CDC Syllabus' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setPostType(t.id as LearningMaterialType);
                        if (t.id === 'study_module') {
                          setEnableModuleExamFlow(true);
                        } else if (t.id === 'homework') {
                          setEnableModuleExamFlow(false);
                        }
                      }}
                      className={`p-2.5 rounded-lg border text-center transition-colors cursor-pointer font-medium ${
                        postType === t.id
                          ? t.id === 'study_module'
                            ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                            : 'bg-indigo-600 text-white border-indigo-600 font-bold'
                          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title Input */}
              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Resource Title &amp; Topic Name <span className="text-rose-500">*</span>:
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Quadratic Equations & Factoring Problem Set or CDC Biology Syllabus"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                />
              </div>

              {/* Subject & Class Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">Subject:</label>
                  <select
                    value={postSubject}
                    onChange={(e) => setPostSubject(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 mb-1">Primary Target Class:</label>
                  <select
                    value={postClassId}
                    onChange={(e) => {
                      const nextCid = Number(e.target.value);
                      setPostClassId(nextCid);
                      setPostExtraClassIds((prev) =>
                        prev.includes('all') || prev.includes(nextCid) ? prev : [...prev, nextCid]
                      );
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                  >
                    {classes.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} · {c.section}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Multi-Grade / Class Attachment Checkboxes */}
              <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="font-semibold text-emerald-950">
                    Attach to Additional Grades / Classes ({postExtraClassIds.length} selected):
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setPostExtraClassIds((prev) =>
                        prev.includes('all') ? [postClassId] : ['all']
                      )
                    }
                    className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    {postExtraClassIds.includes('all') ? 'Limit to Selected Grades' : 'Assign to All Grades'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {classes.map((c) => {
                    const checked = postExtraClassIds.includes('all') || postExtraClassIds.includes(c.class_id);
                    return (
                      <label
                        key={c.class_id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] cursor-pointer ${
                          checked
                            ? 'bg-emerald-600 text-white border-emerald-600 font-semibold'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setPostExtraClassIds((prev) => {
                              const withoutAll = prev.filter((x) => x !== 'all');
                              return withoutAll.includes(c.class_id)
                                ? withoutAll.filter((x) => x !== c.class_id)
                                : [...withoutAll, c.class_id];
                            })
                          }
                          className="sr-only"
                        />
                        <span>{c.class_name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Due Date & Max Points (For Homework) */}
              {postType === 'homework' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-amber-50/60 border border-amber-200 rounded-lg">
                  <div>
                    <label className="block font-semibold text-amber-900 mb-1">
                      Submission Deadline (Due Date):
                    </label>
                    <input
                      type="date"
                      required
                      value={postDueDate}
                      onChange={(e) => setPostDueDate(e.target.value)}
                      className="w-full px-3 py-1.5 border border-amber-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-amber-900 mb-1">
                      Maximum Assessment Points:
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={postMaxPoints}
                      onChange={(e) => setPostMaxPoints(e.target.value)}
                      className="w-full px-3 py-1.5 border border-amber-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Description / Instructions */}
              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Detailed Learning Instructions / Assignment Questions:
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Describe the learning objectives, specific textbook questions, required working steps, and criteria..."
                  value={postDescription}
                  onChange={(e) => setPostDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs leading-relaxed"
                />
              </div>

              {/* Distance Learning Study & End-of-Module Exam Pipeline */}
              {postType !== 'homework' && (
                <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-lg space-y-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableModuleExamFlow || postType === 'study_module'}
                      onChange={(e) => setEnableModuleExamFlow(e.target.checked)}
                      className="mt-0.5 rounded border-emerald-300 text-emerald-600"
                    />
                    <div>
                      <div className="font-bold text-emerald-950">
                        Enable Distance Learning Study &amp; End-of-Module Exam
                      </div>
                      <p className="text-[11px] text-emerald-800">
                        Converts this upload into an interactive self-paced study module and attaches a proctored CBT exam learners write when they finish studying.
                      </p>
                    </div>
                  </label>

                  {(enableModuleExamFlow || postType === 'study_module') && (
                    <div className="space-y-3 pt-2 border-t border-emerald-200/80">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setModuleExamMode('auto')}
                          className={`p-2.5 rounded-lg border text-left cursor-pointer ${
                            moduleExamMode === 'auto'
                              ? 'bg-white border-emerald-600 text-emerald-950 font-bold shadow-2xs'
                              : 'bg-emerald-50/40 border-emerald-200 text-slate-700'
                          }`}
                        >
                          <div>Auto-Generate Exam from Module</div>
                          <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                            Extracts questions directly from uploaded PDF / DOCX / text
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setModuleExamMode('link_existing')}
                          className={`p-2.5 rounded-lg border text-left cursor-pointer ${
                            moduleExamMode === 'link_existing'
                              ? 'bg-white border-emerald-600 text-emerald-950 font-bold shadow-2xs'
                              : 'bg-emerald-50/40 border-emerald-200 text-slate-700'
                          }`}
                        >
                          <div>Link Existing CBT Exam</div>
                          <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                            Attach a pre-built online test to the end of this module
                          </div>
                        </button>
                      </div>

                      {moduleExamMode === 'auto' ? (
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block font-semibold text-emerald-950 mb-1">Questions Count</label>
                            <input
                              type="number"
                              min={3}
                              max={30}
                              value={moduleExamQuestionCount}
                              onChange={(e) => setModuleExamQuestionCount(Math.max(3, Number(e.target.value) || 8))}
                              className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg bg-white text-slate-900 font-mono"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-emerald-950 mb-1">Exam Duration (mins)</label>
                            <input
                              type="number"
                              min={5}
                              max={180}
                              value={moduleExamDuration}
                              onChange={(e) => setModuleExamDuration(Math.max(5, Number(e.target.value) || 25))}
                              className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg bg-white text-slate-900 font-mono"
                            />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className="block font-semibold text-emerald-950 mb-1">Select Existing CBT Exam:</label>
                          <select
                            value={selectedExistingExamId}
                            onChange={(e) => setSelectedExistingExamId(e.target.value)}
                            className="w-full px-3 py-2 border border-emerald-300 rounded-lg bg-white text-slate-900"
                          >
                            <option value="">-- Choose Published CBT Exam --</option>
                            {onlineExams
                              .filter((ex) => ex.class_id === postClassId || ex.subject.toUpperCase() === postSubject.toUpperCase())
                              .map((ex) => (
                                <option key={ex.exam_id} value={ex.exam_id}>
                                  {ex.title} ({ex.subject} · {ex.questions.length} Qs)
                                </option>
                              ))}
                          </select>
                        </div>
                      )}

                      <label className="inline-flex items-center gap-2 cursor-pointer text-[11px] font-semibold text-emerald-950">
                        <input
                          type="checkbox"
                          checked={requireStudyBeforeExam}
                          onChange={(e) => setRequireStudyBeforeExam(e.target.checked)}
                          className="rounded border-emerald-300 text-emerald-600"
                        />
                        <span>Require learners to complete studying this module before unlocking the exam</span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* Document / PDF Attachment Section */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Paperclip className="w-4 h-4 text-indigo-600" />
                    <span>Upload Module Document (.PDF, .DOCX, .TXT)</span>
                  </span>
                  {postAttachmentName && (
                    <span className="text-[11px] text-slate-500 font-mono">
                      {postAttachmentName} ({postAttachmentSize || '1.8 MB'})
                    </span>
                  )}
                </div>

                {isExtractingModuleFile && (
                  <div className="text-[11px] font-semibold text-indigo-700">
                    Reading document text for distance study view &amp; exam generation...
                  </div>
                )}
                {!isExtractingModuleFile && postExtractedText && (
                  <div className="text-[11px] font-semibold text-emerald-700">
                    Extracted {postExtractedText.length.toLocaleString()} study characters ready for learner reading.
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".pdf,.doc,.docx,.txt,.md"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-medium cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-600" />
                    <span>{postAttachmentName ? 'Replace Attached File' : 'Upload Module File'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const cleanTitle = postTitle.trim() || 'Curriculum_Material';
                      setPostAttachmentName(`${cleanTitle.replace(/\s+/g, '_')}.pdf`);
                      setPostAttachmentSize('2.1 MB');
                      showToast('Generated school assessment PDF attachment.');
                    }}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg text-indigo-900 font-medium cursor-pointer transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Auto-Attach School PDF</span>
                  </button>

                  {postAttachmentName && (
                    <button
                      type="button"
                      onClick={() => {
                        setPostAttachmentName('');
                        setPostAttachmentSize('');
                        setPostAttachmentData('');
                        setPostExtractedText('');
                      }}
                      className="text-xs text-rose-600 hover:text-rose-800 hover:underline p-1 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPostModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isExtractingModuleFile}
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors shadow-2xs cursor-pointer"
                >
                  {editingMaterial
                    ? 'Save Changes'
                    : postType === 'study_module' || enableModuleExamFlow
                    ? 'Publish Module & Exam'
                    : 'Publish to Learners'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TEACHER SUBMISSIONS REVIEW & GRADING MODAL */}
      {reviewMaterial && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/80 shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                    Learner Submissions &amp; Grading Review
                  </h3>
                  <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 font-mono text-[11px] rounded font-bold">
                    {reviewMaterial.subject}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {reviewMaterial.title} · {reviewMaterial.class_name} (Max: {reviewMaterial.max_points || 20} pts)
                </p>
              </div>

              <button
                onClick={() => {
                  setReviewMaterial(null);
                  setSelectedSubmissionToGrade(null);
                }}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-6 text-xs">
              {/* Grading Form Drawer if a submission is selected */}
              {selectedSubmissionToGrade ? (
                <div className="p-5 bg-indigo-50/80 border border-indigo-200 rounded-xl space-y-4 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-3 border-b border-indigo-200">
                    <div>
                      <h4 className="font-bold text-indigo-950 text-sm">
                        Grade Learner: {selectedSubmissionToGrade.student_name} ({selectedSubmissionToGrade.admission_no})
                      </h4>
                      <p className="text-[11px] text-indigo-700">
                        Submitted: {selectedSubmissionToGrade.submitted_at}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSubmissionToGrade(null)}
                      className="text-indigo-600 hover:text-indigo-900 text-xs font-semibold cursor-pointer"
                    >
                      &larr; Back to List
                    </button>
                  </div>

                  {/* Student Answer & File Attachment */}
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      Learner Submitted Answer:
                    </span>
                    <div className="p-3 bg-white border border-indigo-200 rounded-lg text-xs leading-relaxed text-slate-800 whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {selectedSubmissionToGrade.submission_text || 'No text answers entered.'}
                    </div>

                    {selectedSubmissionToGrade.attachment_name && (
                      <div className="p-2.5 bg-white border border-indigo-200 rounded-lg flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-rose-600" />
                          <span className="font-medium text-slate-900">{selectedSubmissionToGrade.attachment_name}</span>
                          <span className="text-[11px] text-slate-400">({selectedSubmissionToGrade.attachment_size || '1.2 MB'})</span>
                        </div>
                        <span className="text-emerald-700 font-semibold text-[11px]">Attachment Verified</span>
                      </div>
                    )}
                  </div>

                  {/* Grade Entry Form */}
                  <form onSubmit={handleSaveGrade} className="space-y-3 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-indigo-950 mb-1">
                          Score Awarded (out of {reviewMaterial.max_points || 20}):
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max={reviewMaterial.max_points || 100}
                          required
                          value={scoreInput}
                          onChange={(e) => {
                            setScoreInput(e.target.value);
                            const val = parseFloat(e.target.value);
                            const max = reviewMaterial.max_points || 20;
                            const pct = (val / max) * 100;
                            if (pct >= 90) setGradeInput('A+');
                            else if (pct >= 80) setGradeInput('A');
                            else if (pct >= 70) setGradeInput('B');
                            else if (pct >= 60) setGradeInput('C');
                            else if (pct >= 50) setGradeInput('D');
                            else setGradeInput('F');
                          }}
                          className="w-full px-3 py-2 bg-white border border-indigo-300 rounded-lg font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-indigo-950 mb-1">Letter Grade:</label>
                        <select
                          value={gradeInput}
                          onChange={(e) => setGradeInput(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-indigo-300 rounded-lg font-bold text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="A+">A+ (Distinction 1)</option>
                          <option value="A">A (Distinction 2)</option>
                          <option value="B">B (Merit)</option>
                          <option value="C">C (Credit)</option>
                          <option value="D">D (Satisfactory)</option>
                          <option value="F">F (Unsatisfactory)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-indigo-950 mb-1">
                        Constructive Teacher Feedback &amp; Correction Comments:
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Excellent quadratic factoring! Remember to include units on the graph."
                        value={feedbackInput}
                        onChange={(e) => setFeedbackInput(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-indigo-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          const msg = feedbackInput.trim() || feedbackReplyInput.trim() || 'Please review teacher notes and resubmit an updated solution.';
                          const actorName = teacherProfile
                            ? `${teacherProfile.first_name} ${teacherProfile.last_name}`.trim()
                            : currentUser?.privileges?.full_name || currentUser?.username || 'Subject Teacher';
                          dbStore.addCourseworkFeedback(
                            selectedSubmissionToGrade.submission_id,
                            { author_name: actorName, author_role: 'teacher', text: msg },
                            'needs_revision'
                          );
                          const refreshed = dbStore.getHomeworkSubmissions().find(
                            (s) => s.submission_id === selectedSubmissionToGrade.submission_id
                          );
                          if (refreshed) setSelectedSubmissionToGrade(refreshed);
                          showToast(`Requested revision from ${selectedSubmissionToGrade.student_name}.`);
                        }}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-800 rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Request Revision</span>
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedSubmissionToGrade(null)}
                          className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-700 font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold cursor-pointer shadow-xs"
                        >
                          Commit Grade &amp; Feedback
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Coursework Feedback Thread & Comments */}
                  <div className="pt-3 border-t border-indigo-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Feedback Thread ({selectedSubmissionToGrade.feedback_comments?.length || 0})</span>
                      </span>
                      {(selectedSubmissionToGrade.revision_count || 0) > 0 && (
                        <span className="text-[11px] font-mono text-indigo-700">
                          Revisions: {selectedSubmissionToGrade.revision_count}
                        </span>
                      )}
                    </div>
                    {(selectedSubmissionToGrade.feedback_comments || []).length > 0 && (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto bg-white border border-indigo-200 rounded-lg p-2.5">
                        {selectedSubmissionToGrade.feedback_comments!.map((c) => (
                          <div key={c.comment_id} className="text-[11px] text-slate-700 border-b last:border-b-0 border-slate-100 pb-1 last:pb-0">
                            <span className="font-bold text-slate-900">{c.author_name} ({c.author_role}):</span>{' '}
                            <span>{c.text}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={feedbackReplyInput}
                        onChange={(e) => setFeedbackReplyInput(e.target.value)}
                        placeholder="Add feedback note or question for the pupil..."
                        className="flex-1 px-3 py-1.5 bg-white border border-indigo-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!feedbackReplyInput.trim()) return;
                          const actorName = teacherProfile
                            ? `${teacherProfile.first_name} ${teacherProfile.last_name}`.trim()
                            : currentUser?.privileges?.full_name || currentUser?.username || 'Subject Teacher';
                          dbStore.addCourseworkFeedback(selectedSubmissionToGrade.submission_id, {
                            author_name: actorName,
                            author_role: 'teacher',
                            text: feedbackReplyInput.trim(),
                          });
                          setFeedbackReplyInput('');
                          const refreshed = dbStore.getHomeworkSubmissions().find(
                            (s) => s.submission_id === selectedSubmissionToGrade.submission_id
                          );
                          if (refreshed) setSelectedSubmissionToGrade(refreshed);
                          showToast('Feedback comment added to submission thread.');
                        }}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                      >
                        Post Comment
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Submissions Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                    Enrolled Class Roster ({classes.find((c) => c.class_id === reviewMaterial.class_id)?.class_name || 'Class'})
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    {submissions.filter((s) => s.material_id === reviewMaterial.material_id).length} turned in
                  </span>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="py-2.5 px-3">Student Name</th>
                        <th className="py-2.5 px-3">Adm No</th>
                        <th className="py-2.5 px-3">Turned In</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Score / Grade</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {students
                        .filter((s) => s.class_id === reviewMaterial.class_id)
                        .map((studentItem) => {
                          const sub = submissions.find(
                            (s) => s.material_id === reviewMaterial.material_id && s.student_id === studentItem.student_id
                          );

                          return (
                            <tr key={studentItem.student_id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-2.5 px-3 font-semibold text-slate-900">
                                {studentItem.first_name} {studentItem.last_name}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-500">
                                {studentItem.admission_no}
                              </td>
                              <td className="py-2.5 px-3 text-slate-500">
                                {sub ? ((sub.submitted_at || '').split('T')[0].split(' ')[0] || 'Submitted') : <span className="text-slate-400 italic">Not submitted</span>}
                              </td>
                              <td className="py-2.5 px-3">
                                {sub ? (
                                  sub.status === 'graded' ? (
                                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Graded</span>
                                    </span>
                                  ) : sub.status === 'needs_revision' ? (
                                    <span className="text-rose-700 font-semibold flex items-center gap-1">
                                      <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                                      <span>Revision Req.</span>
                                    </span>
                                  ) : (
                                    <span className="text-amber-700 font-semibold flex items-center gap-1">
                                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                                      <span>{sub.status === 'resubmitted' ? 'Resubmitted' : 'Submitted'}</span>
                                    </span>
                                  )
                                ) : (
                                  <span className="text-slate-400">Pending</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono">
                                {sub && sub.score !== undefined ? (
                                  <span className="font-bold text-slate-900">
                                    {sub.score} pts ({sub.grade})
                                  </span>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                {sub ? (
                                  <button
                                    onClick={() => handleSelectSubmissionToGrade(sub)}
                                    className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded border border-indigo-200 transition-colors cursor-pointer"
                                  >
                                    {sub.status === 'graded' ? 'Re-Grade' : 'Grade Submission'}
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => {
                                      // Quick mark submission on behalf of student if turned in on paper
                                      dbStore.submitHomework({
                                        material_id: reviewMaterial.material_id,
                                        student_id: studentItem.student_id,
                                        student_name: `${studentItem.first_name} ${studentItem.last_name}`,
                                        admission_no: studentItem.admission_no,
                                        submission_text: 'Turned in physical paper assignment in classroom.',
                                        status: 'submitted',
                                      });
                                      showToast(`Recorded physical assignment for ${studentItem.first_name}.`);
                                    }}
                                    className="text-xs text-slate-500 hover:text-indigo-600 underline cursor-pointer"
                                  >
                                    Record Paper Turn-in
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50/80 flex items-center justify-end shrink-0">
              <button
                onClick={() => setReviewMaterial(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                Close Review
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STUDENT HOMEWORK SUBMIT MODAL */}
      {showSubmitModal && submittingMaterial && currentStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/80 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                    Turn In Homework Assignment
                  </h3>
                  <p className="text-xs text-slate-500">
                    {submittingMaterial.title} · Due: {submittingMaterial.due_date || 'Ongoing'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSubmitModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudentSubmission} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-lg text-indigo-950">
                <div className="font-bold text-xs">Teacher Instructions:</div>
                <p className="text-xs leading-relaxed mt-1 text-indigo-900">
                  {submittingMaterial.description}
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Your Written Solution / Answer Text:
                </label>
                <textarea
                  rows={5}
                  placeholder="Type your answers, step-by-step working, or explanation here..."
                  value={studentTextAnswer}
                  onChange={(e) => setStudentTextAnswer(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs leading-relaxed"
                />
              </div>

              {/* Student File Upload */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <label className="block font-semibold text-slate-800">
                  Attach Completed PDF / Image Answer Sheet:
                </label>
                <input
                  type="file"
                  ref={studentFileInputRef}
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  onChange={handleStudentFileUpload}
                  className="hidden"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => studentFileInputRef.current?.click()}
                    className="flex items-center gap-2 px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-medium cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-600" />
                    <span>{studentFileName ? 'Replace Attached File' : 'Choose File to Attach'}</span>
                  </button>

                  {studentFileName && (
                    <span className="font-mono text-[11px] text-slate-600 truncate">
                      {studentFileName} ({studentFileSize || '1.1 MB'})
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer shadow-xs"
                >
                  Confirm Turn In
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {syllabusTestTarget && (
        <LazyModuleBoundary name="Syllabus Test Generator" modal>
          <SyllabusToTestModal
            onClose={() => setSyllabusTestTarget(null)}
            userRole={effectiveRole === 'admin' ? 'admin' : 'teacher'}
            currentUserName={
              teacherProfile
                ? `${teacherProfile.first_name} ${teacherProfile.last_name}`.trim()
                : currentUser?.privileges?.full_name || currentUser?.username || 'Subject Teacher'
            }
            teacherId={teacherProfile?.teacher_id}
            defaultClassId={
              syllabusTestTarget.material?.class_id ||
              (selectedClassId !== 'all' ? Number(selectedClassId) : classes[0]?.class_id || 1)
            }
            defaultSubject={
              syllabusTestTarget.material?.subject ||
              (selectedSubject !== 'all'
                ? selectedSubject
                : teacherProfile?.subject || 'MATHEMATICS')
            }
            initialMaterial={syllabusTestTarget.material}
            onTestPublished={(exam) => {
              setSyllabusTestTarget(null);
              showToast(
                `Published online test "${exam.title}" (${exam.questions.length} questions, ${exam.total_marks} marks).`
              );
            }}
          />
        </LazyModuleBoundary>
      )}

      {/* DISTANCE LEARNING MODULE STUDY READER & END-OF-MODULE EXAM MODAL */}
      {studyModuleMaterial && (() => {
        const linkedTopic = studyModuleMaterial.linked_topic_id
          ? syllabusTopics.find((t) => t.topic_id === studyModuleMaterial.linked_topic_id)
          : syllabusTopics.find((t) => t.linked_material_id === studyModuleMaterial.material_id);
        const sections: SyllabusNoteSection[] =
          (linkedTopic?.notes?.sections && linkedTopic.notes.sections.length > 0
            ? linkedTopic.notes.sections
            : studyModuleMaterial.module_sections && studyModuleMaterial.module_sections.length > 0
            ? studyModuleMaterial.module_sections
            : [
                {
                  section_id: 'sec-overview',
                  title: `1. ${studyModuleMaterial.title}`,
                  content:
                    studyModuleMaterial.extracted_text ||
                    studyModuleMaterial.description ||
                    'Review the module guide and uploaded attachment carefully.',
                },
              ]);

        const topicIdForProgress = linkedTopic?.topic_id || `mat-topic-${studyModuleMaterial.material_id}`;
        const progressRecord = currentStudent
          ? studentTopicProgressList.find((p) => p.topic_id === topicIdForProgress)
          : undefined;
        const completedIds = new Set(progressRecord?.completed_sections || []);
        const completedCount = sections.filter((s) => completedIds.has(s.section_id)).length;
        const allSectionsStudied =
          progressRecord?.status === 'studied' ||
          progressRecord?.status === 'tested' ||
          completedCount >= sections.length;
        const studyPct = allSectionsStudied
          ? 100
          : Math.round((completedCount / Math.max(1, sections.length)) * 100);

        const resolvedExamId = studyModuleMaterial.linked_exam_id || linkedTopic?.linked_exam_id;
        const linkedExam = resolvedExamId
          ? onlineExams.find((ex) => ex.exam_id === resolvedExamId)
          : undefined;
        const requiresStudyFirst =
          (studyModuleMaterial.require_study_before_exam ?? linkedTopic?.require_study_before_exam ?? true) &&
          Boolean(linkedExam);
        const examUnlocked = !requiresStudyFirst || allSectionsStudied;

        const hasPdfAttachment = Boolean(
          studyModuleMaterial.attachment_data?.startsWith('data:application/pdf') ||
            studyModuleMaterial.attachment_name?.toLowerCase().endsWith('.pdf')
        );
        const hasExtractedText = Boolean(
          studyModuleMaterial.extracted_text?.trim() || linkedTopic?.extracted_text?.trim()
        );

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[93vh] flex flex-col overflow-hidden">
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4 shrink-0">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-emerald-700">
                    <span>{studyModuleMaterial.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>{studyModuleMaterial.class_name || 'Distance Module'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {completedCount}/{sections.length} Sections ({studyPct}%)
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate mt-0.5">
                    {studyModuleMaterial.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setStudyModuleMaterial(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Study Progress Bar & View Switcher */}
              <div className="px-6 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setStudyReaderTab('sections')}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                      studyReaderTab === 'sections'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Study Sections ({sections.length})
                  </button>
                  {(studyModuleMaterial.attachment_data || hasExtractedText) && (
                    <button
                      type="button"
                      onClick={() => setStudyReaderTab('document')}
                      className={`px-3 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                        studyReaderTab === 'document'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Uploaded Module Document
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 min-w-[200px]">
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${studyPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-700 tabular-nums">
                    {studyPct}%
                  </span>
                </div>
              </div>

              {/* Scrollable Study Content */}
              <div className="p-6 overflow-y-auto flex-1 space-y-5 text-xs">
                {studyReaderTab === 'document' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <div className="font-semibold text-slate-800 truncate">
                        {studyModuleMaterial.attachment_name || `${studyModuleMaterial.title}.pdf`}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewMaterial(studyModuleMaterial)}
                          className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg font-semibold text-slate-700 cursor-pointer"
                        >
                          Open Full Print View
                        </button>
                        {currentStudent && !allSectionsStudied && (
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.markTopicStudied(currentStudent.student_id, topicIdForProgress);
                              setProgressRefreshTick((n) => n + 1);
                              showToast('Marked module document as studied.');
                            }}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold cursor-pointer"
                          >
                            Mark Document Studied
                          </button>
                        )}
                      </div>
                    </div>

                    {studyModuleMaterial.attachment_data && hasPdfAttachment && (
                      <iframe
                        title={studyModuleMaterial.attachment_name || 'Module PDF'}
                        src={studyModuleMaterial.attachment_data}
                        className="w-full h-[460px] rounded-xl border border-slate-200 bg-slate-100"
                      />
                    )}

                    {hasExtractedText && (
                      <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 leading-relaxed whitespace-pre-wrap text-sm">
                        {studyModuleMaterial.extracted_text || linkedTopic?.extracted_text}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {(linkedTopic?.notes?.overview || studyModuleMaterial.description) && (
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                        <div className="font-bold text-slate-900">Module Overview</div>
                        <p className="text-slate-700 leading-relaxed text-sm">
                          {linkedTopic?.notes?.overview || studyModuleMaterial.description}
                        </p>
                      </div>
                    )}

                    {sections.map((sec, idx) => {
                      const isDone = allSectionsStudied || completedIds.has(sec.section_id);
                      return (
                        <div
                          key={sec.section_id || idx}
                          className={`p-5 rounded-xl border space-y-3 transition-colors ${
                            isDone
                              ? 'bg-emerald-50/40 border-emerald-200'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <h4 className="font-bold text-slate-900 text-sm">
                              {sec.title}
                            </h4>
                            {currentStudent && (
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.markTopicSectionCompleted(
                                    currentStudent.student_id,
                                    topicIdForProgress,
                                    sec.section_id,
                                    sections.length
                                  );
                                  setProgressRefreshTick((n) => n + 1);
                                }}
                                className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer shrink-0 flex items-center gap-1 ${
                                  isDone
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{isDone ? 'Section Studied' : 'Mark Section Studied'}</span>
                              </button>
                            )}
                          </div>

                          <p className="text-slate-700 leading-relaxed whitespace-pre-line text-sm">
                            {sec.content}
                          </p>

                          {sec.key_points && sec.key_points.length > 0 && (
                            <ul className="space-y-1 pt-2 border-t border-slate-100 text-slate-700">
                              {sec.key_points.map((kp, kIdx) => (
                                <li key={kIdx} className="flex items-start gap-2">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{kp}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}

                {/* End-of-Module Exam Assessment Card */}
                {linkedExam && (
                  <div className="p-5 bg-slate-900 text-white rounded-xl space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>End-of-Module Proctored Assessment</span>
                        </div>
                        <h4 className="text-base font-bold">{linkedExam.title}</h4>
                        <p className="text-xs text-slate-300">
                          {linkedExam.questions.length} questions · {linkedExam.duration_minutes} mins · Pass mark {linkedExam.passing_percentage}% · Camera, mic &amp; fullscreen proctored
                        </p>
                      </div>

                      {examUnlocked ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (currentStudent) {
                              dbStore.markTopicStudied(currentStudent.student_id, topicIdForProgress);
                            }
                            setStudyModuleMaterial(null);
                            if (onOpenOnlineExam) {
                              onOpenOnlineExam(linkedExam.exam_id);
                            } else {
                              showToast(`Open the Online CBT Exams tab to write "${linkedExam.title}".`);
                            }
                          }}
                          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg cursor-pointer flex items-center justify-center gap-2 shrink-0"
                        >
                          <Laptop className="w-4 h-4" />
                          <span>Write End-of-Module Exam</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      ) : (
                        <div className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-amber-300 font-semibold flex items-center gap-2 shrink-0">
                          <Lock className="w-4 h-4" />
                          <span>Complete all {sections.length} sections to unlock</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Footer */}
              <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
                <button
                  type="button"
                  onClick={() => setStudyModuleMaterial(null)}
                  className="px-4 py-2 font-semibold text-slate-700 hover:bg-slate-200/70 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Close Reader
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {currentStudent && !allSectionsStudied && (
                    <button
                      type="button"
                      onClick={() => {
                        dbStore.markTopicStudied(currentStudent.student_id, topicIdForProgress);
                        setProgressRefreshTick((n) => n + 1);
                        showToast('All module sections marked as studied!');
                      }}
                      className="px-4 py-2 font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg cursor-pointer"
                    >
                      Mark All Sections Studied
                    </button>
                  )}

                  {linkedExam && examUnlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        if (currentStudent) {
                          dbStore.markTopicStudied(currentStudent.student_id, topicIdForProgress);
                        }
                        setStudyModuleMaterial(null);
                        if (onOpenOnlineExam) {
                          onOpenOnlineExam(linkedExam.exam_id);
                        } else {
                          showToast(`Open the Online CBT Exams tab to write "${linkedExam.title}".`);
                        }
                      }}
                      className="px-4 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer flex items-center gap-1.5"
                    >
                      <Laptop className="w-3.5 h-3.5" />
                      <span>Proceed to Exam</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
