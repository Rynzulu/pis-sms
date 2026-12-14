import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  BookOpen,
  Search,
  Sparkles,
  Award,
  Check,
  Eye,
  Plus,
  ShieldCheck,
  CheckCircle2,
  Library,
  Link2,
  Upload,
  X,
  FileText,
  Trash2,
} from 'lucide-react';
import {
  ZambiaPublicationItem,
  ZambiaResourceType,
  ZambiaEducationLevel,
  SchoolClass,
  GradeResourceAttachment,
} from '../../types';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const ZambiaPublicationReaderModal = lazyWithRetry(
  () => import('./ZambiaPublicationReaderModal').then((m) => ({ default: m.ZambiaPublicationReaderModal })),
  { moduleName: 'Publication Reader' }
);
const SyllabusToTestModal = lazyWithRetry(
  () => import('../exam/SyllabusToTestModal').then((m) => ({ default: m.SyllabusToTestModal })),
  { moduleName: 'Syllabus Test Generator' }
);

interface ZambiaCurriculumHubModuleProps {
  classId?: number;
  onOpenTopicInSyllabus?: (topicId: string) => void;
}

export const ZambiaCurriculumHubModule: React.FC<ZambiaCurriculumHubModuleProps> = ({
  classId,
  onOpenTopicInSyllabus,
}) => {
  const { currentRole, currentUser, teacherProfile, studentProfile } = useAuth();
  const [classes, setClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const [subjectsList, setSubjectsList] = useState(() => dbStore.getSubjects());
  const [selectedGradeClassId, setSelectedGradeClassId] = useState<number | 'all'>(() => {
    if (classId && classId > 0) return classId;
    if (currentRole === 'student' && studentProfile?.class_id) return studentProfile.class_id;
    return 'all';
  });

  useEffect(() => {
    if (classId && classId > 0) {
      setSelectedGradeClassId(classId);
    } else if (currentRole === 'student' && studentProfile?.class_id) {
      setSelectedGradeClassId(studentProfile.class_id);
    }
  }, [classId, currentRole, studentProfile?.class_id]);

  const effectiveClassId = useMemo(() => {
    if (classId && classId > 0) return classId;
    if (currentRole === 'student' && studentProfile?.class_id) return studentProfile.class_id;
    return selectedGradeClassId === 'all' ? undefined : Number(selectedGradeClassId);
  }, [classId, currentRole, studentProfile?.class_id, selectedGradeClassId]);

  const activeGradeClass = useMemo(
    () => (effectiveClassId ? classes.find((c) => Number(c.class_id) === Number(effectiveClassId)) : undefined),
    [classes, effectiveClassId]
  );

  const [rawPublications, setRawPublications] = useState<ZambiaPublicationItem[]>(() =>
    dbStore.getZambiaPublications()
  );
  const [attachments, setAttachments] = useState<GradeResourceAttachment[]>(() =>
    dbStore.getGradeResourceAttachments({ sourceKind: 'zambia_publication' })
  );

  useEffect(() => {
    const unsub = dbStore.subscribe(() => {
      setRawPublications(dbStore.getZambiaPublications());
      setClasses(dbStore.getClasses());
      setSubjectsList(dbStore.getSubjects());
      setAttachments(dbStore.getGradeResourceAttachments({ sourceKind: 'zambia_publication' }));
    });
    return () => unsub();
  }, []);

  const publications = useMemo(() => {
    if (!effectiveClassId) return rawPublications;
    return dbStore.getZambiaPublications({ classId: effectiveClassId });
  }, [rawPublications, effectiveClassId]);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<ZambiaResourceType | 'all'>('all');
  const [selectedLevel, setSelectedLevel] = useState<ZambiaEducationLevel | 'all'>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');

  // Reader Modal State
  const [activeReadingItem, setActiveReadingItem] = useState<ZambiaPublicationItem | null>(null);

  // Adopt State
  const [adoptingItemId, setAdoptingItemId] = useState<string | null>(null);
  const [adoptClassId, setAdoptClassId] = useState<number>(effectiveClassId || classes[0]?.class_id || 1);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' } | null>(null);

  // Attach to Grade(s) Modal State
  const [attachModalItem, setAttachModalItem] = useState<ZambiaPublicationItem | null>(null);
  const [attachClassIds, setAttachClassIds] = useState<Array<number | 'all'>>([]);
  const [attachNotes, setAttachNotes] = useState('');

  // Upload Custom Book / CDC Syllabus Modal State
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadType, setUploadType] = useState<ZambiaResourceType>('syllabus');
  const [uploadLevel, setUploadLevel] = useState<ZambiaEducationLevel>('senior_secondary');
  const [uploadSubject, setUploadSubject] = useState<string>(subjectsList[0]?.name || 'MATHEMATICS');
  const [uploadOfficialCode, setUploadOfficialCode] = useState('');
  const [uploadPublisher, setUploadPublisher] = useState('Curriculum Development Centre (CDC) Zambia');
  const [uploadAuthor, setUploadAuthor] = useState('Ministry of Education Zambia');
  const [uploadGradeLabels, setUploadGradeLabels] = useState('Grade 10, Grade 11, Grade 12');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadFileSize, setUploadFileSize] = useState('');
  const [uploadFileData, setUploadFileData] = useState('');
  const [uploadExternalUrl, setUploadExternalUrl] = useState('');
  const [uploadClassIds, setUploadClassIds] = useState<Array<number | 'all'>>([]);
  const [uploadAndCreateTest, setUploadAndCreateTest] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [testGenPublication, setTestGenPublication] = useState<ZambiaPublicationItem | null>(null);
  const uploadFileRef = useRef<HTMLInputElement>(null);

  const isStaff =
    currentRole === 'superadmin' ||
    currentRole === 'admin' ||
    currentRole === 'headteacher' ||
    currentRole === 'deputy_headteacher' ||
    currentRole === 'senior_teacher' ||
    currentRole === 'teacher';

  const currentActorName = useMemo(() => {
    if (teacherProfile) return `${teacherProfile.first_name} ${teacherProfile.last_name}`.trim();
    return currentUser?.privileges?.full_name || currentUser?.username || 'Academic Staff';
  }, [teacherProfile, currentUser]);

  const showNotification = (message: string, type: 'success' | 'info' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3500);
  };

  // Distinct Subjects from dataset (filtered to active class when grade-scoped)
  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    publications.forEach((p) => {
      if (p.subject && p.subject !== 'GENERAL CURRICULUM') {
        if (!effectiveClassId || dbStore.isSubjectCompatibleWithClass(p.subject, effectiveClassId)) {
          set.add(p.subject);
        }
      }
    });
    return Array.from(set).sort();
  }, [publications, effectiveClassId]);

  useEffect(() => {
    if (selectedSubject !== 'all' && !availableSubjects.includes(selectedSubject)) {
      setSelectedSubject('all');
    }
  }, [availableSubjects, selectedSubject]);

  useEffect(() => {
    if (effectiveClassId) {
      setAdoptClassId(effectiveClassId);
    }
  }, [effectiveClassId]);

  // Filtered List
  const filteredPublications = useMemo(() => {
    return publications.filter((item) => {
      if (selectedType !== 'all' && item.resource_type !== selectedType) return false;
      if (selectedLevel !== 'all' && item.education_level !== selectedLevel && item.education_level !== 'all_levels') {
        return false;
      }
      if (selectedSubject !== 'all') {
        if (item.subject !== selectedSubject && item.subject !== 'GENERAL CURRICULUM') {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const inTitle = item.title.toLowerCase().includes(q);
        const inDesc = item.description.toLowerCase().includes(q);
        const inCode = item.official_code?.toLowerCase().includes(q);
        const inPublisher = item.publisher.toLowerCase().includes(q);
        const inAuthor = item.author_or_institution.toLowerCase().includes(q);
        const inSubject = item.subject.toLowerCase().includes(q);
        const inCompetencies = item.key_competencies_covered?.some((c) => c.toLowerCase().includes(q));
        if (!inTitle && !inDesc && !inCode && !inPublisher && !inAuthor && !inSubject && !inCompetencies) {
          return false;
        }
      }
      return true;
    });
  }, [publications, selectedType, selectedLevel, selectedSubject, searchQuery]);

  // Statistics
  const counts = useMemo(() => {
    const syllabi = publications.filter((p) => p.resource_type === 'syllabus' || p.resource_type === 'curriculum_framework').length;
    const books = publications.filter((p) => p.resource_type === 'approved_book').length;
    const journals = publications.filter((p) => p.resource_type === 'academic_journal').length;
    const policy = publications.filter((p) => p.resource_type === 'policy_document' || p.resource_type === 'teachers_guide').length;
    const exams = publications.filter((p) => p.resource_type === 'ecz_past_paper').length;
    return { syllabi, books, journals, policy, exams, total: publications.length };
  }, [publications]);

  const handleAdopt = (item: ZambiaPublicationItem, targetClassId: number) => {
    const newTopic = dbStore.adoptZambiaPublicationAsSyllabusTopic(item.id, targetClassId);
    setAdoptingItemId(null);
    if (newTopic) {
      void apiClient.pushStateToMysql(dbStore.getState());
      showNotification(`Adopted "${item.title.split(' - ')[0]}" to ${newTopic.class_name}!`);
      if (onOpenTopicInSyllabus) {
        onOpenTopicInSyllabus(newTopic.topic_id);
      }
    }
  };

  const openAttachModal = (item: ZambiaPublicationItem) => {
    setAttachModalItem(item);
    const existingClassIds = dbStore
      .getGradeResourceAttachments({ resourceId: item.id, sourceKind: 'zambia_publication' })
      .map((a) => a.class_id);
    if (existingClassIds.length > 0) {
      setAttachClassIds(existingClassIds);
    } else {
      const matched = dbStore.getMatchingClassIdsForGradeLabels(item.grade_levels);
      setAttachClassIds(matched.length > 0 ? matched : []);
    }
    setAttachNotes('');
  };

  const toggleAttachClassId = (cid: number | 'all') => {
    setAttachClassIds((prev) => {
      if (cid === 'all') {
        return prev.includes('all') ? [] : ['all'];
      }
      const withoutAll = prev.filter((x) => x !== 'all');
      if (withoutAll.includes(cid)) {
        return withoutAll.filter((x) => x !== cid);
      }
      return [...withoutAll, cid];
    });
  };

  const handleSaveAttachments = (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachModalItem || attachClassIds.length === 0) return;
    const created = dbStore.attachResourceToClasses({
      resource_id: attachModalItem.id,
      source_kind: 'zambia_publication',
      title: attachModalItem.title,
      subject: attachModalItem.subject,
      resource_type: attachModalItem.resource_type,
      official_code: attachModalItem.official_code,
      classIds: attachClassIds,
      attached_by: currentActorName,
      notes: attachNotes,
    });
    void apiClient.pushStateToMysql(dbStore.getState());
    setAttachModalItem(null);
    showNotification(
      `Attached "${attachModalItem.title.split(' - ')[0]}" to ${created.length} grade/class cohort${created.length === 1 ? '' : 's'}.`
    );
  };

  const handleDetachAttachment = (attachmentId: string) => {
    if (dbStore.removeGradeResourceAttachment(attachmentId)) {
      void apiClient.pushStateToMysql(dbStore.getState());
      showNotification('Removed grade resource attachment.', 'info');
    }
  };

  const openUploadModal = () => {
    setUploadTitle('');
    setUploadType('syllabus');
    setUploadLevel('senior_secondary');
    setUploadSubject(subjectsList[0]?.name || 'MATHEMATICS');
    setUploadOfficialCode('');
    setUploadPublisher('Curriculum Development Centre (CDC) Zambia');
    setUploadAuthor('Ministry of Education Zambia');
    setUploadGradeLabels('Grade 10, Grade 11, Grade 12');
    setUploadDescription('');
    setUploadFileName('');
    setUploadFileSize('');
    setUploadFileData('');
    setUploadExternalUrl('');
    setUploadClassIds(dbStore.getMatchingClassIdsForGradeLabels(['Grade 10', 'Grade 11', 'Grade 12']));
    setUploadAndCreateTest(false);
    setUploadError(null);
    setShowUploadModal(true);
  };

  const handleUploadFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (file.size > 3 * 1024 * 1024) {
      setUploadError('File exceeds 3 MB storage limit. Please upload a smaller PDF/document or provide a link.');
      return;
    }
    const sizeFormatted =
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    setUploadFileName(file.name);
    setUploadFileSize(sizeFormatted);
    const reader = new FileReader();
    reader.onload = () => {
      setUploadFileData(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCustomPublication = (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    if (!uploadTitle.trim()) {
      setUploadError('Please enter a title for the book or CDC syllabus.');
      return;
    }
    const gradeLevels = uploadGradeLabels
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const finalGrades = gradeLevels.length > 0 ? gradeLevels : ['All Grades'];

    const createdPub = dbStore.addCustomZambiaPublication({
      title: uploadTitle.trim(),
      resource_type: uploadType,
      education_level: uploadLevel,
      subject: uploadSubject.trim() || 'GENERAL CURRICULUM',
      grade_levels: finalGrades,
      publication_year: new Date().getFullYear(),
      publisher: uploadPublisher.trim() || 'Curriculum Development Centre (CDC) Zambia',
      official_code: uploadOfficialCode.trim() || undefined,
      author_or_institution: uploadAuthor.trim() || currentActorName,
      edition: 'School Repository Edition',
      status: 'official_approved',
      description:
        uploadDescription.trim() ||
        `Uploaded ${uploadType === 'syllabus' ? 'CDC Syllabus' : 'Book / Reference'} assigned for ${finalGrades.join(', ')}.`,
      recommended_for_teachers: true,
      recommended_for_pupils: true,
      file_format: uploadType === 'syllabus' ? 'Curriculum Syllabus Book' : 'PDF Document',
      file_size: uploadFileSize || undefined,
      attachment_name: uploadFileName || undefined,
      attachment_size: uploadFileSize || undefined,
      attachment_data: uploadFileData || undefined,
      external_url: uploadExternalUrl.trim() || undefined,
    });

    if (uploadClassIds.length > 0) {
      dbStore.attachResourceToClasses({
        resource_id: createdPub.id,
        source_kind: 'zambia_publication',
        title: createdPub.title,
        subject: createdPub.subject,
        resource_type: createdPub.resource_type,
        official_code: createdPub.official_code,
        classIds: uploadClassIds,
        attached_by: currentActorName,
      });
    }

    void apiClient.pushStateToMysql(dbStore.getState());
    setShowUploadModal(false);
    showNotification(
      uploadClassIds.length > 0
        ? `Added "${createdPub.title}" and attached to ${uploadClassIds.length} grade/class cohort(s).`
        : `Added "${createdPub.title}" to the curriculum repository.`
    );
    if (uploadAndCreateTest) {
      setTestGenPublication(createdPub);
    }
  };

  const getBadge = (type: ZambiaResourceType) => {
    switch (type) {
      case 'syllabus':
        return { label: 'CDC Syllabus', bg: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
      case 'curriculum_framework':
        return { label: 'ZECF Framework', bg: 'bg-blue-50 text-blue-800 border-blue-200' };
      case 'approved_book':
        return { label: 'Approved Textbook', bg: 'bg-indigo-50 text-indigo-800 border-indigo-200' };
      case 'academic_journal':
        return { label: 'ZAJE Journal', bg: 'bg-purple-50 text-purple-800 border-purple-200' };
      case 'policy_document':
        return { label: 'National Policy', bg: 'bg-amber-50 text-amber-800 border-amber-200' };
      case 'ecz_past_paper':
        return { label: 'ECZ Specimen Exam', bg: 'bg-rose-50 text-rose-800 border-rose-200' };
      case 'teachers_guide':
        return { label: 'CDC Teacher Guide', bg: 'bg-teal-50 text-teal-800 border-teal-200' };
      default:
        return { label: 'MoE Resource', bg: 'bg-slate-50 text-slate-800 border-slate-200' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-800 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-2 border border-emerald-600 animate-in slide-in-from-top-4">
          <CheckCircle2 className="w-5 h-5 text-emerald-300" />
          <span className="text-sm font-semibold">{notification.message}</span>
        </div>
      )}

      {/* Official MoE Zambia Institutional Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white rounded-2xl p-6 sm:p-8 shadow-xl border border-emerald-800/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 h-full w-24 opacity-15 flex">
          <div className="w-6 h-full bg-red-600" />
          <div className="w-6 h-full bg-black" />
          <div className="w-6 h-full bg-amber-500" />
          <div className="w-6 h-full bg-emerald-600" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-emerald-600 text-white text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full flex items-center gap-1.5 shadow-xs">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Republic of Zambia</span>
              </span>
              <span className="text-emerald-300 text-xs font-semibold">
                Ministry of Education Official Repository
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Curricula, Publications, Books &amp; Syllabi Library
            </h1>

            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Direct official access to Curriculum Development Centre (CDC) syllabus specifications, Zambia Educational
              Publishing House (ZEPH) approved textbooks, Examinations Council of Zambia (ECZ) specimen papers, and
              grade-attached learning books.
            </p>

            <div className="flex items-center gap-3 pt-2 text-xs text-emerald-300/90 flex-wrap">
              <span className="flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Syllabus D (4024)</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Science 5124 / Chem 5070 / Bio 5090</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Civic Ed 2030 &amp; English 1121</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>{attachments.length} Grade Attachment(s)</span>
              </span>
            </div>

            {isStaff && (
              <div className="pt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openUploadModal}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Upload Book / CDC Syllabus to Grade</span>
                </button>
              </div>
            )}
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 gap-3 w-full md:w-auto flex-shrink-0">
            <div className="bg-slate-800/80 border border-emerald-700/40 p-3.5 rounded-xl text-center">
              <span className="block text-2xl font-black text-emerald-400">{counts.syllabi}</span>
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">Official Syllabi</span>
            </div>
            <div className="bg-slate-800/80 border border-emerald-700/40 p-3.5 rounded-xl text-center">
              <span className="block text-2xl font-black text-indigo-400">{counts.books}</span>
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">Approved Books</span>
            </div>
            <div className="bg-slate-800/80 border border-emerald-700/40 p-3.5 rounded-xl text-center">
              <span className="block text-2xl font-black text-purple-400">{counts.journals}</span>
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">ZAJE Journals</span>
            </div>
            <div className="bg-slate-800/80 border border-emerald-700/40 p-3.5 rounded-xl text-center">
              <span className="block text-2xl font-black text-rose-400">{counts.exams}</span>
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">ECZ Exam Guides</span>
            </div>
          </div>
        </div>
      </div>

      {/* Controls & Filters Bar */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by publication title, CDC syllabus code (e.g. 4024, 5090), ZEPH author, or keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-slate-50/50"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-semibold"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {!classId && currentRole !== 'student' ? (
              <select
                value={selectedGradeClassId}
                onChange={(e) =>
                  setSelectedGradeClassId(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="w-full sm:w-auto text-xs sm:text-sm border border-emerald-300 rounded-xl px-3 py-2 bg-emerald-50/60 text-emerald-950 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">All Classes / Grades</option>
                {classes.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} {c.section ? `(${c.section})` : ''}
                  </option>
                ))}
              </select>
            ) : activeGradeClass ? (
              <div className="px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-semibold">
                Syllabus Scope: {activeGradeClass.class_name}
              </div>
            ) : null}

            {!effectiveClassId && (
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value as any)}
                className="w-full sm:w-auto text-xs sm:text-sm border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">All Educational Tiers</option>
                <option value="senior_secondary">Senior Secondary (Grades 10 - 12)</option>
                <option value="junior_secondary">Junior Secondary (Grades 8 - 9)</option>
                <option value="primary">Primary School (Grades 1 - 7)</option>
                <option value="early_childhood">Early Childhood Education (ECE)</option>
                <option value="tertiary_teacher">Teacher Education / Research</option>
              </select>
            )}

            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full sm:w-auto text-xs sm:text-sm border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">All Subjects</option>
              {availableSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 text-xs">
          {[
            { key: 'all', label: 'All Resources', count: counts.total },
            { key: 'syllabus', label: 'CDC Syllabi', count: counts.syllabi },
            { key: 'approved_book', label: 'Approved Textbooks', count: counts.books },
            { key: 'academic_journal', label: 'ZAJE Journals', count: counts.journals },
            { key: 'policy_document', label: 'Policy & CA Guidelines', count: counts.policy },
            { key: 'ecz_past_paper', label: 'ECZ Specimen Exams', count: counts.exams },
          ].map((tab) => {
            const isActive = selectedType === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setSelectedType(tab.key as any)}
                className={`px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                    isActive ? 'bg-emerald-800 text-emerald-100' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Publications Grid */}
      {filteredPublications.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
          <Library className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No matching Ministry publications found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Try adjusting your search criteria, selecting &quot;All Educational Tiers&quot;, or removing subject filters.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedType('all');
              setSelectedLevel('all');
              setSelectedSubject('all');
            }}
            className="mt-4 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPublications.map((item) => {
            const badge = getBadge(item.resource_type);
            const isAdoptingThis = adoptingItemId === item.id;
            const itemAttachments = attachments.filter((a) => a.resource_id === item.id);

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col overflow-hidden group"
              >
                {/* Card Header */}
                <div className="p-5 pb-3 border-b border-slate-100">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${badge.bg}`}
                    >
                      {badge.label}
                    </span>
                    {item.official_code && (
                      <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {item.official_code}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-slate-900 group-hover:text-emerald-800 transition-colors line-clamp-2">
                    {item.title}
                  </h3>

                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-700">{item.publisher}</span>
                    <span>•</span>
                    <span>{item.publication_year}</span>
                    {item.edition && (
                      <>
                        <span>•</span>
                        <span className="text-slate-400">{item.edition}</span>
                      </>
                    )}
                  </p>
                </div>

                {/* Card Body */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                    {item.description}
                  </p>

                  {/* Cohort & Examination Links */}
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="font-semibold text-slate-700">Target Cohort:</span>
                      <span className="font-medium text-emerald-800">{item.grade_levels.join(', ')}</span>
                    </div>

                    {item.attachment_name && (
                      <div className="flex items-center gap-1.5 text-[11px] text-indigo-700 bg-indigo-50 px-2.5 py-1.5 rounded-lg border border-indigo-200">
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate font-medium">
                          {item.attachment_name} {item.attachment_size ? `(${item.attachment_size})` : ''}
                        </span>
                      </div>
                    )}

                    {item.ecz_examination_link && (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                        <Award className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                        <span className="truncate">{item.ecz_examination_link}</span>
                      </div>
                    )}

                    {/* Attached Grades Chips */}
                    {itemAttachments.length > 0 && (
                      <div className="pt-1 space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                          Attached to Grade(s):
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {itemAttachments.map((att) => (
                            <span
                              key={att.attachment_id}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-900 border border-emerald-200 px-2 py-0.5 rounded-md"
                            >
                              <Link2 className="w-2.5 h-2.5 text-emerald-600" />
                              <span>{att.class_name}</span>
                              {isStaff && (
                                <button
                                  type="button"
                                  onClick={() => handleDetachAttachment(att.attachment_id)}
                                  className="ml-0.5 text-emerald-700 hover:text-rose-600 cursor-pointer"
                                  title={`Detach from ${att.class_name}`}
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Competencies Preview */}
                  {item.key_competencies_covered && item.key_competencies_covered.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {item.key_competencies_covered.slice(0, 2).map((comp, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium truncate max-w-[200px]"
                        >
                          {comp}
                        </span>
                      ))}
                      {item.key_competencies_covered.length > 2 && (
                        <span className="text-[10px] text-slate-400 px-1 py-0.5">
                          +{item.key_competencies_covered.length - 2} more
                        </span>
                      )}
                    </div>
                  )}

                  {/* Inline Adopt Class Selector */}
                  {isAdoptingThis && (
                    <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl space-y-2 animate-in fade-in">
                      <span className="text-[11px] font-bold text-emerald-950 block">
                        Select Target Class for Adoption:
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          value={adoptClassId}
                          onChange={(e) => setAdoptClassId(Number(e.target.value))}
                          className="flex-1 text-xs border border-emerald-300 rounded-lg p-1.5 bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        >
                          {classes.map((c) => (
                            <option key={c.class_id} value={c.class_id}>
                              {c.class_name} {c.section ? `(${c.section})` : ''}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleAdopt(item, adoptClassId)}
                          className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-colors shadow-xs cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => setAdoptingItemId(null)}
                          className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Card Actions */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5 flex-wrap">
                    <button
                      onClick={() => setActiveReadingItem(item)}
                      className="flex-1 px-3 py-2 bg-slate-900 hover:bg-emerald-950 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Read</span>
                    </button>

                    {isStaff && (
                      <button
                        type="button"
                        onClick={() => openAttachModal(item)}
                        className="px-2.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        title="Attach CDC Syllabus or Book to Grade(s)"
                      >
                        <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Attach Grade</span>
                      </button>
                    )}

                    {isStaff && !isAdoptingThis && (
                      <button
                        onClick={() => setAdoptingItemId(item.id)}
                        className="px-2.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        title="Adopt into Class Syllabus Focus"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Adopt</span>
                      </button>
                    )}

                    {isStaff && (
                      <button
                        type="button"
                        onClick={() => setTestGenPublication(item)}
                        className="px-2.5 py-2 bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        title="Create an Online CBT Test directly from this syllabus / book"
                      >
                        <FileText className="w-3.5 h-3.5 text-amber-700" />
                        <span>Create Test</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reader Modal */}
      {activeReadingItem && (
        <LazyModuleBoundary name="Publication Reader" modal>
          <ZambiaPublicationReaderModal
            publication={activeReadingItem}
            onClose={() => setActiveReadingItem(null)}
            onAdoptSuccess={(title) => {
              showNotification(`Adopted "${title}" into active syllabus!`);
            }}
          />
        </LazyModuleBoundary>
      )}

      {/* Attach CDC Syllabus / Book to Grade(s) Modal */}
      {attachModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-8">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="truncate">Attach Resource to Appropriate Grade(s)</span>
                </h3>
                <p className="text-[11px] text-slate-300 truncate mt-0.5">{attachModalItem.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setAttachModalItem(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAttachments} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-800">Recommended Target Grades:</div>
                  <div className="text-emerald-700 font-medium">{attachModalItem.grade_levels.join(', ')}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const matched = dbStore.getMatchingClassIdsForGradeLabels(attachModalItem.grade_levels);
                      setAttachClassIds(matched.length > 0 ? matched : ['all']);
                    }}
                    className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold cursor-pointer"
                  >
                    Auto-Match Grades
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAttachClassId('all')}
                    className={`px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer ${
                      attachClassIds.includes('all')
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    All Grades
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-2">
                  Select School Classes / Grades ({attachClassIds.length} selected):
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto p-2 border border-slate-200 rounded-xl bg-slate-50/50">
                  {classes.map((cls) => {
                    const checked = attachClassIds.includes('all') || attachClassIds.includes(cls.class_id);
                    return (
                      <label
                        key={cls.class_id}
                        className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAttachClassId(cls.class_id)}
                          className="rounded border-slate-300 text-emerald-600"
                        />
                        <span className="truncate">
                          {cls.class_name} {cls.section ? `(${cls.section})` : ''}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-800 mb-1">Teacher Assignment Note (Optional):</label>
                <input
                  type="text"
                  value={attachNotes}
                  onChange={(e) => setAttachNotes(e.target.value)}
                  placeholder="e.g. Prescribed textbook for Term 2 revision, Chapters 1-4"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAttachModalItem(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={attachClassIds.length === 0}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold cursor-pointer"
                >
                  Attach to Selected Grade(s)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Book / CDC Syllabus to Grade Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden my-6">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-bold">Upload Book or CDC Syllabus &amp; Assign to Grade(s)</h3>
                  <p className="text-[11px] text-slate-300">
                    Attach any CDC curriculum syllabus, textbook, or reader to appropriate school classes
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomPublication} className="p-5 overflow-y-auto space-y-4 text-xs">
              {uploadError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg font-medium">
                  {uploadError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">Resource Type *</label>
                  <select
                    value={uploadType}
                    onChange={(e) => setUploadType(e.target.value as ZambiaResourceType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    <option value="syllabus">CDC Official Syllabus</option>
                    <option value="approved_book">Approved Textbook / Book</option>
                    <option value="teachers_guide">CDC Teacher Guide</option>
                    <option value="ecz_past_paper">ECZ Past / Specimen Paper</option>
                    <option value="curriculum_framework">Curriculum Framework</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 mb-1">Education Level</label>
                  <select
                    value={uploadLevel}
                    onChange={(e) => setUploadLevel(e.target.value as ZambiaEducationLevel)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    <option value="senior_secondary">Senior Secondary (Grades 10 - 12)</option>
                    <option value="junior_secondary">Junior Secondary (Grades 8 - 9)</option>
                    <option value="primary">Primary School (Grades 1 - 7)</option>
                    <option value="early_childhood">Early Childhood (ECE)</option>
                    <option value="all_levels">All School Levels</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-800 mb-1">Book / Syllabus Title *</label>
                <input
                  type="text"
                  required
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="e.g. CDC Mathematics Syllabus Grades 10-12 or Progress in Biology Grade 11"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">Subject *</label>
                  <select
                    value={uploadSubject}
                    onChange={(e) => setUploadSubject(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    <option value="GENERAL CURRICULUM">GENERAL CURRICULUM</option>
                    {subjectsList.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">CDC / ISBN Code</label>
                  <input
                    type="text"
                    value={uploadOfficialCode}
                    onChange={(e) => setUploadOfficialCode(e.target.value)}
                    placeholder="e.g. CDC-4024 / ISBN"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">Target Grade Labels</label>
                  <input
                    type="text"
                    value={uploadGradeLabels}
                    onChange={(e) => setUploadGradeLabels(e.target.value)}
                    placeholder="Grade 10, Grade 11"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">Publisher / Institution</label>
                  <input
                    type="text"
                    value={uploadPublisher}
                    onChange={(e) => setUploadPublisher(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">Author / Compiler</label>
                  <input
                    type="text"
                    value={uploadAuthor}
                    onChange={(e) => setUploadAuthor(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-800 mb-1">Description / Syllabus Scope</label>
                <textarea
                  rows={2}
                  value={uploadDescription}
                  onChange={(e) => setUploadDescription(e.target.value)}
                  placeholder="Summary of topics, chapters covered, or CDC examination focus..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              {/* File Upload or Link */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-bold text-slate-800">Attach PDF / Book File or External Link</span>
                  {uploadFileName && (
                    <span className="text-[11px] font-mono text-emerald-700 flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" />
                      {uploadFileName} ({uploadFileSize})
                      <button
                        type="button"
                        onClick={() => {
                          setUploadFileName('');
                          setUploadFileSize('');
                          setUploadFileData('');
                        }}
                        className="text-rose-600 hover:text-rose-800 ml-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    ref={uploadFileRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.epub"
                    onChange={handleUploadFileSelected}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => uploadFileRef.current?.click()}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg font-semibold text-slate-700 cursor-pointer shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{uploadFileName ? 'Replace File' : 'Upload PDF / Book File'}</span>
                  </button>
                  <input
                    type="url"
                    value={uploadExternalUrl}
                    onChange={(e) => setUploadExternalUrl(e.target.value)}
                    placeholder="Or paste CDC / textbook URL (https://...)"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
                  />
                </div>
              </div>

              {/* Immediate Class/Grade Assignment */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-slate-800">
                    Attach Immediately to Appropriate Grade(s) ({uploadClassIds.length} selected):
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const labels = uploadGradeLabels
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean);
                        setUploadClassIds(dbStore.getMatchingClassIdsForGradeLabels(labels));
                      }}
                      className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Auto-Match from Grade Labels
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() =>
                        setUploadClassIds((prev) => (prev.includes('all') ? [] : ['all']))
                      }
                      className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                    >
                      {uploadClassIds.includes('all') ? 'Clear All' : 'All Grades'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-2 border border-slate-200 rounded-xl bg-slate-50/50">
                  {classes.map((cls) => {
                    const checked = uploadClassIds.includes('all') || uploadClassIds.includes(cls.class_id);
                    return (
                      <label
                        key={cls.class_id}
                        className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${
                          checked
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setUploadClassIds((prev) => {
                              const withoutAll = prev.filter((x) => x !== 'all');
                              return withoutAll.includes(cls.class_id)
                                ? withoutAll.filter((x) => x !== cls.class_id)
                                : [...withoutAll, cls.class_id];
                            })
                          }
                          className="rounded border-slate-300 text-emerald-600"
                        />
                        <span className="truncate">{cls.class_name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-xl cursor-pointer font-semibold text-amber-950">
                <input
                  type="checkbox"
                  checked={uploadAndCreateTest}
                  onChange={(e) => setUploadAndCreateTest(e.target.checked)}
                  className="rounded border-amber-300 text-amber-600"
                />
                <span>Also generate an Online CBT Test from this syllabus immediately after saving</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  Save &amp; Attach to Grade(s)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {testGenPublication && (
        <LazyModuleBoundary name="Syllabus Test Generator" modal>
          <SyllabusToTestModal
            onClose={() => setTestGenPublication(null)}
            userRole={currentRole === 'teacher' ? 'teacher' : 'admin'}
            currentUserName={currentActorName}
            teacherId={teacherProfile?.teacher_id}
            defaultClassId={
              dbStore.getMatchingClassIdsForGradeLabels(testGenPublication.grade_levels)[0] ||
              classes[0]?.class_id ||
              1
            }
            defaultSubject={testGenPublication.subject}
            initialPublication={testGenPublication}
            onTestPublished={(exam) => {
              setTestGenPublication(null);
              showNotification(
                `Published online test "${exam.title}" (${exam.questions.length} questions, ${exam.total_marks} marks) from "${testGenPublication.title}".`
              );
            }}
          />
        </LazyModuleBoundary>
      )}
    </div>
  );
};
