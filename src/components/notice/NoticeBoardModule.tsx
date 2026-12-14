import React, { useState, useEffect } from 'react';
import {
  Bell,
  Pin,
  Plus,
  Trash2,
  Edit2,
  Search,
  CheckCircle2,
  Users,
  School,
  Clock,
  Printer,
  X,
  Send,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { SchoolNotice, NoticeCategory, NoticePriority, SchoolClass, Student, User } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface NoticeBoardModuleProps {
  forcedClassId?: number | null;
  readOnly?: boolean;
  viewerRole?: string;
  parentUserId?: number | null;
  linkedStudentIds?: number[];
  allowedClassIds?: number[];
}

export const NoticeBoardModule: React.FC<NoticeBoardModuleProps> = ({
  forcedClassId,
  readOnly = false,
  viewerRole,
  parentUserId,
  linkedStudentIds,
  allowedClassIds,
}) => {
  const { currentUser, currentRole, teacherProfile } = useAuth();
  const effectiveRole = viewerRole || currentRole;
  const effectiveParentId = parentUserId ?? (effectiveRole === 'parent' ? currentUser?.id ?? null : null);

  const [notices, setNotices] = useState<SchoolNotice[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [parentUsers, setParentUsers] = useState<User[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'everyone' | 'classes' | 'parents'>(
    forcedClassId && !effectiveParentId ? 'all' : 'all'
  );
  const [selectedClassFilter, setSelectedClassFilter] = useState<number | 'all'>(
    forcedClassId && effectiveRole === 'student' ? forcedClassId : 'all'
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [noticeToEdit, setNoticeToEdit] = useState<SchoolNotice | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formCategory, setFormCategory] = useState<NoticeCategory>('academic');
  const [formPriority, setFormPriority] = useState<NoticePriority>('normal');
  const [formTargetType, setFormTargetType] = useState<'everyone' | 'class' | 'parent'>('everyone');
  const [formTargetClassId, setFormTargetClassId] = useState<number>(1);
  const [formParentPickerMode, setFormParentPickerMode] = useState<'by_parent' | 'by_student'>('by_parent');
  const [formTargetParentId, setFormTargetParentId] = useState<number | ''>('');
  const [formTargetStudentId, setFormTargetStudentId] = useState<number | ''>('');
  const [formIsPinned, setFormIsPinned] = useState(false);

  const isLeadership = [
    'superadmin',
    'admin',
    'headteacher',
    'deputy_headteacher',
    'senior_teacher',
  ].includes(effectiveRole);
  const isTeacher = effectiveRole === 'teacher';
  const isStudent = effectiveRole === 'student';
  const canPostNotice = !readOnly && (isLeadership || isTeacher);

  const syncData = () => {
    const teacherAllowedClasses = isTeacher
      ? teacherProfile
        ? dbStore.getTeacherClasses(teacherProfile.teacher_id)
        : []
      : null;
    const effectiveAllowedClassIds =
      allowedClassIds ?? (teacherAllowedClasses ? teacherAllowedClasses.map((c) => c.class_id) : undefined);

    const scopedNotices = dbStore.getNotices({
      classId: forcedClassId ?? undefined,
      classIds: effectiveAllowedClassIds,
      role: effectiveRole,
      parentUserId: effectiveParentId,
      studentIds: linkedStudentIds,
    });
    setNotices(scopedNotices);

    const allCls = dbStore.getClasses();
    const scopedClasses = effectiveAllowedClassIds
      ? allCls.filter((c) => effectiveAllowedClassIds.includes(c.class_id))
      : allCls;
    setClasses(scopedClasses);

    const allStuds = dbStore.getStudents();
    const scopedStudents = effectiveAllowedClassIds
      ? allStuds.filter((s) => s.class_id && effectiveAllowedClassIds.includes(s.class_id))
      : allStuds;
    setStudents(scopedStudents);

    const allParents = dbStore.getUsers().filter((u) => u.role === 'parent');
    if (effectiveAllowedClassIds) {
      const allowedParentIds = new Set(
        scopedStudents.map((s) => s.parent_id).filter((id): id is number => Boolean(id))
      );
      setParentUsers(allParents.filter((p) => allowedParentIds.has(p.id)));
    } else {
      setParentUsers(allParents);
    }
  };

  useEffect(() => {
    syncData();
    return dbStore.subscribe(syncData);
  }, [forcedClassId, effectiveRole, effectiveParentId, teacherProfile?.teacher_id, JSON.stringify(linkedStudentIds || []), JSON.stringify(allowedClassIds || [])]);

  const getParentDisplayName = (u: User): string => {
    const privName = u.privileges?.full_name;
    if (privName && privName.trim()) return privName.trim();
    const linkedKids = students.filter((s) => s.parent_id === u.id);
    if (linkedKids[0]?.parent_name) return linkedKids[0].parent_name;
    return u.username;
  };

  // Filter notices
  const filteredNotices = notices.filter((n) => {
    // Tab filter
    if (activeTab === 'everyone' && n.target_type !== 'everyone') return false;
    if (activeTab === 'classes' && n.target_type !== 'class') return false;
    if (activeTab === 'parents' && n.target_type !== 'parent') return false;

    // Specific class filter
    if (selectedClassFilter !== 'all') {
      if (n.target_type === 'class' && n.target_class_id !== selectedClassFilter) return false;
      if (activeTab === 'classes' && n.target_type !== 'class') return false;
    }

    // Category
    if (selectedCategory !== 'all' && n.category !== selectedCategory) return false;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = n.title.toLowerCase().includes(q);
      const matchContent = n.content.toLowerCase().includes(q);
      const matchAuthor = n.author_name.toLowerCase().includes(q);
      const matchClass = n.target_class_name?.toLowerCase().includes(q);
      const matchParent = n.target_parent_name?.toLowerCase().includes(q);
      const matchStudent = n.target_student_name?.toLowerCase().includes(q);
      if (!matchTitle && !matchContent && !matchAuthor && !matchClass && !matchParent && !matchStudent) return false;
    }

    return true;
  });

  const handleOpenCreate = () => {
    setFormTitle('');
    setFormContent('');
    setFormCategory('academic');
    setFormPriority('normal');
    setFormTargetType(forcedClassId ? 'class' : 'everyone');
    setFormTargetClassId(forcedClassId || (classes[0]?.class_id || 1));
    setFormParentPickerMode('by_parent');
    setFormTargetParentId(parentUsers[0]?.id || '');
    const firstStudentWithParent = students.find((s) => s.parent_id);
    setFormTargetStudentId(firstStudentWithParent?.student_id || students[0]?.student_id || '');
    setFormIsPinned(false);
    setNoticeToEdit(null);
    setShowCreateModal(true);
  };

  const handleOpenEdit = (notice: SchoolNotice) => {
    setNoticeToEdit(notice);
    setFormTitle(notice.title);
    setFormContent(notice.content);
    setFormCategory(notice.category);
    setFormPriority(notice.priority);
    setFormTargetType(notice.target_type);
    setFormTargetClassId(notice.target_class_id || (classes[0]?.class_id || 1));
    setFormParentPickerMode(notice.target_student_id && !notice.target_parent_id ? 'by_student' : 'by_parent');
    setFormTargetParentId(notice.target_parent_id || parentUsers[0]?.id || '');
    setFormTargetStudentId(notice.target_student_id || students[0]?.student_id || '');
    setFormIsPinned(notice.is_pinned);
    setShowCreateModal(true);
  };

  const handleSubmitNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) {
      setNotification('Please fill out both notice title and content.');
      setTimeout(() => setNotification(null), 3500);
      return;
    }

    const targetClassObj = classes.find((c) => c.class_id === formTargetClassId);
    const targetClassName =
      formTargetType === 'class' && targetClassObj
        ? `${targetClassObj.class_name} ${targetClassObj.section}`
        : undefined;

    let resolvedParentId: number | null = null;
    let resolvedParentName: string | undefined;
    let resolvedStudentId: number | null = null;
    let resolvedStudentName: string | undefined;

    if (formTargetType === 'parent') {
      if (formParentPickerMode === 'by_parent') {
        const parentObj = parentUsers.find((p) => p.id === Number(formTargetParentId));
        if (!parentObj) {
          setNotification('Please select a parent / guardian account.');
          setTimeout(() => setNotification(null), 3500);
          return;
        }
        resolvedParentId = parentObj.id;
        resolvedParentName = getParentDisplayName(parentObj);
        const linkedChildren = students.filter((s) => s.parent_id === parentObj.id);
        if (linkedChildren.length === 1) {
          resolvedStudentId = linkedChildren[0].student_id;
          resolvedStudentName = `${linkedChildren[0].first_name} ${linkedChildren[0].last_name}`;
        }
      } else {
        const studentObj = students.find((s) => s.student_id === Number(formTargetStudentId));
        if (!studentObj) {
          setNotification('Please select a pupil.');
          setTimeout(() => setNotification(null), 3500);
          return;
        }
        if (!studentObj.parent_id) {
          setNotification(`${studentObj.first_name} ${studentObj.last_name} does not have a linked parent login yet.`);
          setTimeout(() => setNotification(null), 4000);
          return;
        }
        resolvedStudentId = studentObj.student_id;
        resolvedStudentName = `${studentObj.first_name} ${studentObj.last_name}`;
        const parentObj = parentUsers.find((p) => p.id === studentObj.parent_id);
        resolvedParentId = studentObj.parent_id;
        resolvedParentName = parentObj ? getParentDisplayName(parentObj) : (studentObj.parent_name || 'Parent / Guardian');
      }
    }

    const authorName =
      teacherProfile
        ? `${teacherProfile.first_name} ${teacherProfile.last_name}`
        : currentUser?.username === 'superadmin'
        ? 'Superadmin Authority'
        : currentUser?.username === 'admin'
        ? 'Campus Administration'
        : currentUser?.username === 'headteacher'
        ? 'Headteacher'
        : (currentUser?.privileges?.full_name || currentUser?.username || 'Faculty Desk');

    const authorRole =
      effectiveRole === 'superadmin'
        ? 'Superadmin'
        : effectiveRole === 'headteacher'
        ? 'Head Teacher'
        : effectiveRole === 'teacher'
        ? `Instructor (${teacherProfile?.subject || 'Faculty'})`
        : 'School Administration';

    const payload = {
      title: formTitle.trim(),
      content: formContent.trim(),
      category: formCategory,
      priority: formPriority,
      target_type: formTargetType,
      target_class_id: formTargetType === 'class' ? formTargetClassId : null,
      target_class_name: targetClassName,
      target_parent_id: formTargetType === 'parent' ? resolvedParentId : null,
      target_parent_name: formTargetType === 'parent' ? resolvedParentName : undefined,
      target_student_id: formTargetType === 'parent' ? resolvedStudentId : null,
      target_student_name: formTargetType === 'parent' ? resolvedStudentName : undefined,
      is_pinned: formIsPinned,
    };

    if (noticeToEdit) {
      dbStore.updateNotice(noticeToEdit.notice_id, payload);
      setNotification('Notice announcement updated successfully.');
    } else {
      dbStore.addNotice({
        ...payload,
        author_name: authorName,
        author_role: authorRole,
      });
      setNotification(
        formTargetType === 'parent'
          ? `Direct announcement sent to ${resolvedParentName}.`
          : 'New notice announcement published to bulletin board.'
      );
    }

    setShowCreateModal(false);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleDeleteNotice = (noticeId: string) => {
    dbStore.deleteNotice(noticeId);
    setConfirmDeleteId(null);
    setNotification('Notice deleted.');
    setTimeout(() => setNotification(null), 2500);
  };

  const handleTogglePin = (noticeId: string) => {
    dbStore.togglePinNotice(noticeId);
  };

  const getCategoryBadge = (cat: NoticeCategory) => {
    switch (cat) {
      case 'academic':
        return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 text-blue-800">Academic</span>;
      case 'examination':
        return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 text-purple-800">Exam Alert</span>;
      case 'administrative':
        return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-800">Administration</span>;
      case 'sports_extracurricular':
        return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800">Sports &amp; Clubs</span>;
      case 'fees_financial':
        return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">Finance &amp; Fees</span>;
      case 'emergency_alert':
        return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-800">Urgent Notice</span>;
      default:
        return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">Notice</span>;
    }
  };

  const getPriorityBorder = (prio: NoticePriority) => {
    if (prio === 'urgent') return 'border-rose-300 bg-rose-50/40';
    if (prio === 'high') return 'border-amber-300 bg-amber-50/35';
    return 'border-indigo-200/80 bg-white';
  };

  const directParentCount = notices.filter((n) => n.target_type === 'parent').length;
  const selectedStudentObj = students.find((s) => s.student_id === Number(formTargetStudentId));

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                School Notice Board &amp; Announcements
              </h2>
              <p className="text-xs text-slate-500">
                {isStudent
                  ? 'Official announcements for your class and the entire school'
                  : effectiveRole === 'parent'
                  ? 'School-wide circulars, class announcements, and direct messages addressed to you'
                  : 'Publish official announcements to everyone, specific classes, or directly to an individual parent'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canPostNotice && (
            <button
              onClick={handleOpenCreate}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Publish Announcement</span>
            </button>
          )}

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap"
            title="Print Current Notices"
          >
            <Printer className="w-4 h-4" />
            <span>Print Board</span>
          </button>
        </div>
      </div>

      {notification && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Tabs and Filters Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Main Audience Filter Tabs */}
          <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Notices ({notices.length})
            </button>
            <button
              onClick={() => setActiveTab('everyone')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'everyone'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              School-Wide
            </button>
            <button
              onClick={() => setActiveTab('classes')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'classes'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Class Circulars
            </button>
            {!isStudent && (
              <button
                onClick={() => setActiveTab('parents')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'parents'
                    ? 'bg-white text-amber-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Direct to Parent ({directParentCount})
              </button>
            )}
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-auto sm:min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search notices, author, parent..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Second Row: Specific Class & Category Dropdowns */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
          {!isStudent && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-medium">Filter by Class:</span>
              <select
                value={selectedClassFilter}
                onChange={(e) =>
                  setSelectedClassFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none"
              >
                <option value="all">All Classrooms</option>
                {classes.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} · {c.section}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none"
            >
              <option value="all">All Categories</option>
              <option value="academic">Academic Circulars</option>
              <option value="examination">Examination &amp; Tests</option>
              <option value="administrative">Administration &amp; Rules</option>
              <option value="sports_extracurricular">Sports &amp; Extracurricular</option>
              <option value="fees_financial">Fees &amp; Financials</option>
              <option value="emergency_alert">Urgent Alerts</option>
            </select>
          </div>
        </div>
      </div>

      {/* Notices Grid */}
      {filteredNotices.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 space-y-3">
          <Bell className="w-10 h-10 mx-auto text-slate-300" />
          <h4 className="font-bold text-slate-700 text-sm">No notices currently posted</h4>
          <p className="text-xs max-w-md mx-auto text-slate-500">
            There are no announcements matching your selected category and audience filter.
          </p>
          {canPostNotice && (
            <button
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Announcement</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredNotices.map((n) => (
            <div
              key={n.notice_id}
              className={`rounded-2xl border p-5 shadow-2xs space-y-3 flex flex-col justify-between hover:shadow-xs transition-shadow relative ${getPriorityBorder(
                n.priority
              )}`}
            >
              {/* Card Top: Badges and Pin */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {getCategoryBadge(n.category)}
                    {n.target_type === 'everyone' ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 flex items-center gap-1 border border-indigo-200">
                        <Users className="w-3 h-3" />
                        <span>School-Wide</span>
                      </span>
                    ) : n.target_type === 'parent' ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-900 flex items-center gap-1 border border-amber-300">
                        <UserCheck className="w-3 h-3 text-amber-700" />
                        <span>
                          Direct to Parent: {n.target_parent_name || 'Guardian'}
                          {n.target_student_name ? ` (${n.target_student_name})` : ''}
                        </span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 flex items-center gap-1 border border-emerald-200">
                        <School className="w-3 h-3" />
                        <span>{n.target_class_name || 'Class Notice'}</span>
                      </span>
                    )}
                    {n.priority === 'urgent' && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-600 text-white">
                        URGENT
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {canPostNotice && (
                      <button
                        onClick={() => handleTogglePin(n.notice_id)}
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          n.is_pinned
                            ? 'text-amber-600 bg-amber-50'
                            : 'text-slate-300 hover:text-slate-600'
                        }`}
                        title={n.is_pinned ? 'Unpin Notice' : 'Pin to Top'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {n.is_pinned && !canPostNotice && (
                      <span className="p-1 text-amber-600" title="Pinned Announcement">
                        <Pin className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </div>

                {/* Title */}
                <h3 className="font-extrabold text-slate-900 text-sm leading-snug">
                  {n.title}
                </h3>

                {/* Content */}
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                  {n.content}
                </p>
              </div>

              {/* Card Footer: Author & Timestamp & Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-700">
                    By {n.author_name} ({n.author_role})
                  </div>
                  <div className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                    <Clock className="w-3 h-3" />
                    <span>{n.created_at}</span>
                  </div>
                </div>

                {canPostNotice && (
                  <div className="flex items-center gap-1">
                    {confirmDeleteId === n.notice_id ? (
                      <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                        <span className="text-[10px] font-semibold text-rose-800">Delete?</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteNotice(n.notice_id)}
                          className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => handleOpenEdit(n)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                          title="Edit Notice"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(n.notice_id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                          title="Delete Notice"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE / EDIT NOTICE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-sm">
                  {noticeToEdit ? 'Edit Announcement' : 'Publish New Announcement'}
                </h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitNotice} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">Announcement Headline / Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. End of Term Examination Schedule and Venue Details"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Target Audience *</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormTargetType('everyone')}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      formTargetType === 'everyone'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-bold'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="font-bold">Everyone</div>
                    <div className="text-[10px] text-slate-500 font-normal">School-wide notice</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormTargetType('class')}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      formTargetType === 'class'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="font-bold">Specific Class</div>
                    <div className="text-[10px] text-slate-500 font-normal">Single class cohort</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormTargetType('parent')}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      formTargetType === 'parent'
                        ? 'border-amber-600 bg-amber-50 text-amber-950 font-bold'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="font-bold">Specific Parent</div>
                    <div className="text-[10px] text-slate-500 font-normal">Private to guardian</div>
                  </button>
                </div>
              </div>

              {formTargetType === 'class' && (
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Select Specific Class</label>
                  <select
                    value={formTargetClassId}
                    onChange={(e) => setFormTargetClassId(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {classes.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} · {c.section} ({c.room_number || 'Main Classroom'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {formTargetType === 'parent' && (
                <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-amber-950 text-[11px] uppercase tracking-wider">
                      Select Recipient Guardian
                    </span>
                    <div className="inline-flex rounded-lg bg-white border border-amber-200 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setFormParentPickerMode('by_parent')}
                        className={`px-2 py-1 rounded-md cursor-pointer ${
                          formParentPickerMode === 'by_parent'
                            ? 'bg-amber-600 text-white font-bold'
                            : 'text-slate-600'
                        }`}
                      >
                        By Parent Account
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormParentPickerMode('by_student')}
                        className={`px-2 py-1 rounded-md cursor-pointer ${
                          formParentPickerMode === 'by_student'
                            ? 'bg-amber-600 text-white font-bold'
                            : 'text-slate-600'
                        }`}
                      >
                        By Pupil Name
                      </button>
                    </div>
                  </div>

                  {formParentPickerMode === 'by_parent' ? (
                    parentUsers.length === 0 ? (
                      <div className="p-2.5 bg-white border border-amber-200 rounded-lg text-amber-900 flex items-center gap-2 text-[11px]">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>No parent accounts exist yet. Students or Admins can create a parent user first.</span>
                      </div>
                    ) : (
                      <select
                        value={formTargetParentId}
                        onChange={(e) => setFormTargetParentId(e.target.value ? Number(e.target.value) : '')}
                        className="w-full px-3 py-2 border border-amber-300 bg-white rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        {parentUsers.map((p) => {
                          const linkedNames = students
                            .filter((s) => s.parent_id === p.id)
                            .map((s) => `${s.first_name} ${s.last_name}`)
                            .join(', ');
                          return (
                            <option key={p.id} value={p.id}>
                              {getParentDisplayName(p)} (@{p.username})
                              {linkedNames ? ` — Guardian of ${linkedNames}` : ''}
                            </option>
                          );
                        })}
                      </select>
                    )
                  ) : (
                    <div className="space-y-2">
                      <select
                        value={formTargetStudentId}
                        onChange={(e) => setFormTargetStudentId(e.target.value ? Number(e.target.value) : '')}
                        className="w-full px-3 py-2 border border-amber-300 bg-white rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        {students.map((s) => (
                          <option key={s.student_id} value={s.student_id}>
                            {s.first_name} {s.last_name} ({s.class_name})
                            {s.parent_id
                              ? ` — Parent: ${s.parent_name || `User #${s.parent_id}`}`
                              : ' — No parent login linked'}
                          </option>
                        ))}
                      </select>
                      {selectedStudentObj && !selectedStudentObj.parent_id && (
                        <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-[11px] flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {selectedStudentObj.first_name} {selectedStudentObj.last_name} does not have a linked parent account yet.
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-[11px] text-amber-900/80">
                    Only the selected guardian and school staff can view this direct announcement.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as NoticeCategory)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="academic">Academic Circular</option>
                    <option value="examination">Examination &amp; Tests</option>
                    <option value="administrative">Administrative</option>
                    <option value="sports_extracurricular">Sports &amp; Clubs</option>
                    <option value="fees_financial">Fees &amp; Financials</option>
                    <option value="emergency_alert">Emergency Alert</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Priority Level</label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as NoticePriority)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="normal">Normal Priority</option>
                    <option value="high">High Priority</option>
                    <option value="urgent">Urgent Alert</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Notice Content &amp; Instructions *</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Provide detailed information, dates, instructions, or message..."
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="pinNotice"
                  checked={formIsPinned}
                  onChange={(e) => setFormIsPinned(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-0 w-4 h-4 cursor-pointer"
                />
                <label htmlFor="pinNotice" className="text-slate-700 font-semibold cursor-pointer">
                  Pin to top of bulletin board
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition shadow-xs cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{noticeToEdit ? 'Save Changes' : 'Publish Announcement'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

