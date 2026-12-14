import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  BookOpen,
  Award,
  FileText,
  Printer,
  Copy,
  Check,
  Layers,
  GraduationCap,
  ExternalLink,
  Download,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ArrowLeft,
  Link2,
} from 'lucide-react';
import { ZambiaPublicationItem, GradeResourceAttachment } from '../../types';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';

interface ZambiaPublicationReaderModalProps {
  publication: ZambiaPublicationItem;
  onClose: () => void;
  onAdoptSuccess?: (topicTitle: string) => void;
}

export const ZambiaPublicationReaderModal: React.FC<ZambiaPublicationReaderModalProps> = ({
  publication,
  onClose,
  onAdoptSuccess,
}) => {
  const { currentRole, currentUser, teacherProfile } = useAuth();
  const classes = dbStore.getClasses();
  const [copiedCitation, setCopiedCitation] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState<number>(classes[0]?.class_id || 1);
  const [showAdoptBar, setShowAdoptBar] = useState(false);
  const [showAttachBar, setShowAttachBar] = useState(false);
  const [attachClassIds, setAttachClassIds] = useState<Array<number | 'all'>>([]);
  const [existingAttachments, setExistingAttachments] = useState<GradeResourceAttachment[]>(() =>
    dbStore.getGradeResourceAttachments({ resourceId: publication.id, sourceKind: 'zambia_publication' })
  );
  const [isAdopting, setIsAdopting] = useState(false);
  const [adoptMessage, setAdoptMessage] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<'normal' | 'large'>('normal');

  useEffect(() => {
    const unsub = dbStore.subscribe(() => {
      setExistingAttachments(
        dbStore.getGradeResourceAttachments({ resourceId: publication.id, sourceKind: 'zambia_publication' })
      );
    });
    return () => unsub();
  }, [publication.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const isStaff =
    currentRole === 'superadmin' ||
    currentRole === 'admin' ||
    currentRole === 'headteacher' ||
    currentRole === 'deputy_headteacher' ||
    currentRole === 'senior_teacher' ||
    currentRole === 'teacher';

  const actorName = useMemo(() => {
    if (teacherProfile) return `${teacherProfile.first_name} ${teacherProfile.last_name}`.trim();
    return currentUser?.privileges?.full_name || currentUser?.username || 'Academic Staff';
  }, [teacherProfile, currentUser]);

  const openAttachDrawer = () => {
    const nextOpen = !showAttachBar;
    setShowAttachBar(nextOpen);
    if (nextOpen) {
      setShowAdoptBar(false);
      if (existingAttachments.length > 0) {
        setAttachClassIds(existingAttachments.map((a) => a.class_id));
      } else {
        const matched = dbStore.getMatchingClassIdsForGradeLabels(publication.grade_levels);
        setAttachClassIds(matched);
      }
    }
  };

  const handleSaveGradeAttachments = () => {
    if (attachClassIds.length === 0) return;
    const created = dbStore.attachResourceToClasses({
      resource_id: publication.id,
      source_kind: 'zambia_publication',
      title: publication.title,
      subject: publication.subject,
      resource_type: publication.resource_type,
      official_code: publication.official_code,
      classIds: attachClassIds,
      attached_by: actorName,
    });
    void apiClient.pushStateToMysql(dbStore.getState());
    setAdoptMessage(`Attached to ${created.length} grade/class cohort(s)!`);
    setShowAttachBar(false);
    setTimeout(() => setAdoptMessage(null), 3000);
  };

  const formatBadge = (type: string) => {
    switch (type) {
      case 'syllabus':
        return { label: 'Official CDC Syllabus', bg: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
      case 'curriculum_framework':
        return { label: 'National Curriculum Framework', bg: 'bg-blue-50 text-blue-800 border-blue-200' };
      case 'approved_book':
        return { label: 'Ministry Approved Textbook', bg: 'bg-indigo-50 text-indigo-800 border-indigo-200' };
      case 'academic_journal':
        return { label: 'Peer-Reviewed Journal (ZAJE)', bg: 'bg-purple-50 text-purple-800 border-purple-200' };
      case 'policy_document':
        return { label: 'National Education Policy', bg: 'bg-amber-50 text-amber-800 border-amber-200' };
      case 'ecz_past_paper':
        return { label: 'ECZ Specimen & Marking Guide', bg: 'bg-rose-50 text-rose-800 border-rose-200' };
      case 'teachers_guide':
        return { label: 'CDC Teacher Implementation Guide', bg: 'bg-teal-50 text-teal-800 border-teal-200' };
      default:
        return { label: 'Ministry Publication', bg: 'bg-slate-50 text-slate-800 border-slate-200' };
    }
  };

  const badge = formatBadge(publication.resource_type);

  const getCitation = () => {
    return `${publication.author_or_institution} (${publication.publication_year}). ${publication.title} (${publication.edition || 'Official Edition'}). Lusaka: ${publication.publisher}. Code: ${publication.official_code || 'N/A'}.`;
  };

  const handleCopyCitation = () => {
    navigator.clipboard.writeText(getCitation());
    setCopiedCitation(true);
    setTimeout(() => setCopiedCitation(false), 2500);
  };

  const handleAdopt = () => {
    setIsAdopting(true);
    setTimeout(() => {
      const newTopic = dbStore.adoptZambiaPublicationAsSyllabusTopic(
        publication.id,
        selectedClassId
      );
      setIsAdopting(false);
      if (newTopic) {
        void apiClient.pushStateToMysql(dbStore.getState());
        setAdoptMessage(`Successfully adopted as Syllabus Topic for ${newTopic.class_name}!`);
        if (onAdoptSuccess) onAdoptSuccess(newTopic.title);
        setTimeout(() => setAdoptMessage(null), 3000);
      }
    }, 400);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5"
    >
      <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Top Header */}
        <div className="shrink-0 bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white p-4 sm:p-5 border-b border-emerald-900/40 relative">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center flex-shrink-0 text-emerald-400">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${badge.bg}`}>
                    {badge.label}
                  </span>
                  {publication.official_code && (
                    <span className="text-[11px] font-mono font-semibold bg-emerald-900/60 text-emerald-300 px-2 py-0.5 rounded border border-emerald-700/50">
                      {publication.official_code}
                    </span>
                  )}
                  <span className="text-[11px] font-medium text-emerald-300/80 bg-slate-800/60 px-2 py-0.5 rounded">
                    {publication.publication_year}
                  </span>
                  <span className="text-[11px] font-bold text-amber-300 bg-amber-950/40 border border-amber-800/40 px-2 py-0.5 rounded">
                    {publication.status.replace('_', ' ').toUpperCase()}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug">
                  {publication.title}
                </h2>
                <p className="text-xs sm:text-sm text-emerald-200/80 mt-1 flex items-center gap-2 flex-wrap">
                  <span>Published by {publication.publisher}</span>
                  <span>•</span>
                  <span>{publication.author_or_institution}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                title="Back / Exit Reader"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back / Exit</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
                title="Close Reader"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick Toolbar */}
          <div className="mt-4 pt-3 border-t border-emerald-900/30 flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <span className="font-semibold text-emerald-400">Target Cohort:</span>
              <span>{publication.grade_levels.join(', ')}</span>
              <span>•</span>
              <span className="font-semibold text-emerald-400">Subject:</span>
              <span>{publication.subject}</span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setFontSize(fontSize === 'normal' ? 'large' : 'normal')}
                className="px-2.5 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium transition-colors cursor-pointer"
                title="Toggle Text Size"
              >
                Font: {fontSize === 'normal' ? 'Standard' : 'Large'}
              </button>

              <button
                onClick={handleCopyCitation}
                className="px-2.5 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-emerald-300 border border-slate-700 font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Copy Official MoE Citation"
              >
                {copiedCitation ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCitation ? 'Citation Copied' : 'Copy Citation'}</span>
              </button>

              {publication.attachment_data && (
                <a
                  href={publication.attachment_data}
                  download={publication.attachment_name || `${publication.title}.pdf`}
                  className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-medium flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download File</span>
                </a>
              )}

              {publication.external_url && (
                <a
                  href={publication.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Link</span>
                </a>
              )}

              <button
                onClick={handlePrint}
                className="px-2.5 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Print Extract"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>

              {isStaff && (
                <>
                  <button
                    type="button"
                    onClick={openAttachDrawer}
                    className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Attach to Grade(s) ({existingAttachments.length})</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowAdoptBar(!showAdoptBar);
                      setShowAttachBar(false);
                    }}
                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Adopt into Class Syllabus</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Attach to Grade(s) Drawer */}
        {showAttachBar && isStaff && (
          <div className="bg-indigo-50 border-b border-indigo-200 p-3 sm:px-6 space-y-2.5 text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <p className="font-bold text-indigo-950">Attach CDC Syllabus / Book to Appropriate School Grades</p>
                <p className="text-[11px] text-indigo-700">
                  Recommended: {publication.grade_levels.join(', ')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const matched = dbStore.getMatchingClassIdsForGradeLabels(publication.grade_levels);
                    setAttachClassIds(matched.length > 0 ? matched : ['all']);
                  }}
                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold cursor-pointer"
                >
                  Auto-Match Recommended Grades
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAttachClassIds((prev) => (prev.includes('all') ? [] : ['all']))
                  }
                  className="px-2.5 py-1 bg-white border border-indigo-300 text-indigo-800 rounded-lg font-semibold cursor-pointer"
                >
                  {attachClassIds.includes('all') ? 'Uncheck All' : 'Select All Grades'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {classes.map((c) => {
                const checked = attachClassIds.includes('all') || attachClassIds.includes(c.class_id);
                return (
                  <label
                    key={c.class_id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer ${
                      checked
                        ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                        : 'bg-white text-slate-700 border-indigo-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setAttachClassIds((prev) => {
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

            {existingAttachments.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-semibold text-slate-600">Currently attached:</span>
                {existingAttachments.map((att) => (
                  <span
                    key={att.attachment_id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-indigo-200 text-indigo-900 rounded text-[11px]"
                  >
                    <span>{att.class_name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        dbStore.removeGradeResourceAttachment(att.attachment_id);
                        void apiClient.pushStateToMysql(dbStore.getState());
                      }}
                      className="text-rose-500 hover:text-rose-700 cursor-pointer"
                      title="Remove attachment"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAttachBar(false)}
                className="px-3 py-1.5 text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveGradeAttachments}
                disabled={attachClassIds.length === 0}
                className="px-3.5 py-1.5 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-40 text-white rounded-lg font-bold cursor-pointer"
              >
                Save Grade Attachments
              </button>
            </div>
          </div>
        )}

        {/* Adopt into Syllabus Drawer */}
        {showAdoptBar && isStaff && (
          <div className="bg-emerald-50 border-b border-emerald-200 p-3 sm:px-6 flex items-center justify-between flex-wrap gap-3 animate-in slide-in-from-top-2">
            <div className="flex items-center gap-3">
              <GraduationCap className="w-5 h-5 text-emerald-700 flex-shrink-0" />
              <div>
                <p className="text-xs font-bold text-emerald-900">
                  Adopt as Active Syllabus Topic &amp; Study Notes
                </p>
                <p className="text-[11px] text-emerald-700">
                  Creates a verified curriculum unit with CDC learning outcomes and study notes for your pupils.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(Number(e.target.value))}
                className="text-xs border border-emerald-300 bg-white rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
              >
                {classes.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} {c.section ? `(${c.section})` : ''}
                  </option>
                ))}
              </select>

              <button
                onClick={handleAdopt}
                disabled={isAdopting}
                className="text-xs bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
              >
                {isAdopting ? 'Adopting...' : 'Confirm Adoption'}
              </button>
            </div>
          </div>
        )}

        {adoptMessage && (
          <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4" />
            <span>{adoptMessage}</span>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
          {/* Institutional Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div>
              <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">Official Code</span>
              <span className="font-mono font-bold text-slate-800 text-sm">
                {publication.official_code || 'CDC-ZECF'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">Publisher</span>
              <span className="font-medium text-slate-800 truncate block" title={publication.publisher}>
                {publication.publisher}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">ISBN / Doc Ref</span>
              <span className="font-mono text-slate-700 text-xs">
                {publication.isbn_or_issn || 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">ECZ Examination</span>
              <span className="font-semibold text-emerald-700 block truncate" title={publication.ecz_examination_link}>
                {publication.ecz_examination_link || 'National Assessment Standard'}
              </span>
            </div>
          </div>

          {/* Description & Overview */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-emerald-600" />
              <span>Official Executive Overview</span>
            </h3>
            <p className={`text-slate-700 leading-relaxed bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs ${fontSize === 'large' ? 'text-base' : 'text-sm'}`}>
              {publication.description}
            </p>
          </div>

          {/* Table of Contents */}
          {publication.table_of_contents && publication.table_of_contents.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                <span>Curriculum Table of Contents &amp; Scope of Work</span>
              </h3>
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-slate-700">
                  {publication.table_of_contents.map((item, idx) => (
                    <li key={idx} className="hover:text-emerald-800 transition-colors">
                      <span className="font-medium">{item}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {/* Sample Extract / Reading Material */}
          {publication.sample_extract && (
            <div className="bg-emerald-50/40 border-2 border-emerald-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-emerald-200 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                    CDC
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                      Prescribed Extract &amp; Teaching Notes
                    </span>
                    <h4 className="font-bold text-slate-900 text-base sm:text-lg">
                      {publication.sample_extract.chapter_or_article}
                    </h4>
                  </div>
                </div>
                <span className="text-xs bg-emerald-100 text-emerald-800 font-semibold px-2.5 py-1 rounded-full">
                  Authentic Ministry Text
                </span>
              </div>

              {/* Extract Text */}
              <div
                className={`prose max-w-none text-slate-800 whitespace-pre-line leading-relaxed font-sans ${
                  fontSize === 'large' ? 'text-base' : 'text-sm'
                }`}
              >
                {publication.sample_extract.content}
              </div>

              {/* Key Takeaways & Examinations Insights */}
              {publication.sample_extract.key_takeaways && (
                <div className="mt-4 pt-4 border-t border-emerald-200/60">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-900 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Examinations Council of Zambia (ECZ) Key Takeaways &amp; Exam Guidance</span>
                  </h5>
                  <ul className="space-y-1.5">
                    {publication.sample_extract.key_takeaways.map((point, idx) => (
                      <li key={idx} className="text-xs sm:text-sm text-slate-700 flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-2 flex-shrink-0" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Pedagogical Guidance */}
              {publication.sample_extract.pedagogical_guidance && (
                <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-xl text-xs sm:text-sm text-amber-900 flex items-start gap-2.5">
                  <Award className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <span className="font-bold block text-amber-950">Pedagogical Delivery &amp; Lesson Planning:</span>
                    <span>{publication.sample_extract.pedagogical_guidance}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Key Competencies Covered */}
          {publication.key_competencies_covered && publication.key_competencies_covered.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-emerald-600" />
                <span>CDC Core Competencies Developed in Learners</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {publication.key_competencies_covered.map((comp, idx) => (
                  <span
                    key={idx}
                    className="bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{comp}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Citation Banner */}
          <div className="bg-slate-100 p-4 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1.5">
            <span className="font-bold text-slate-800 block">Official Academic Citation:</span>
            <p className="font-mono text-[11px] text-slate-700 bg-white p-2.5 rounded border border-slate-200 select-all">
              {getCitation()}
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 p-4 px-6 border-t border-slate-200 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Republic of Zambia • Ministry of Education Quality Assurance Standards</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back / Exit Reader</span>
            </button>
            {isStaff && (
              <button
                onClick={handleAdopt}
                disabled={isAdopting}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Adopt to Class Syllabus</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
