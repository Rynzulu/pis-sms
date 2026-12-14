import React, { useMemo, useState } from 'react';
import {
  BellRing,
  FileText,
  ClipboardList,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Upload,
  Search,
  CalendarClock,
  MessageSquare,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import {
  EventReminder,
  SchoolTask,
  SchoolTaskPriority,
  SchoolTaskStatus,
  SharedDocument,
  SharedDocumentCategory,
  User,
  UserRole,
} from '../../types';

interface RemindersDocsTasksPanelProps {
  mode: 'reminders' | 'documents' | 'tasks';
  currentUser: User;
  userClassIds?: number[];
  onDataChanged?: () => void;
}

const isSafeDocumentHref = (rawUrl: string): boolean => {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  if (
    /^data:(application\/pdf|text\/plain|text\/csv|image\/png|image\/jpeg|image\/webp|application\/msword|application\/vnd\.openxmlformats)/i.test(
      trimmed
    )
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const RemindersDocsTasksPanel: React.FC<RemindersDocsTasksPanelProps> = ({
  mode,
  currentUser,
  userClassIds = [],
  onDataChanged,
}) => {
  const isStaff = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'].includes(
    currentUser.role
  );
  const isLeadership = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher'].includes(
    currentUser.role
  );
  const actorName = currentUser.privileges?.full_name || currentUser.username || 'User';
  const classes = useMemo(() => dbStore.getClasses(), []);
  const contacts = useMemo(() => dbStore.getCommunicationContacts(currentUser), [currentUser]);
  const calendarEvents = useMemo(() => dbStore.getCalendarEvents(), []);

  // =========================================================================
  // 9. EVENT REMINDERS
  // =========================================================================
  const [reminders, setReminders] = useState<EventReminder[]>(() =>
    dbStore.getEventReminders({ userId: currentUser.id, role: currentUser.role, classIds: userClassIds })
  );
  const [reminderFilter, setReminderFilter] = useState<'upcoming' | 'completed' | 'all'>('upcoming');
  const [showRemForm, setShowRemForm] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remNotes, setRemNotes] = useState('');
  const [remDate, setRemDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [remTime, setRemTime] = useState('08:00');
  const [remPriority, setRemPriority] = useState<EventReminder['priority']>('normal');
  const [remAudience, setRemAudience] = useState<EventReminder['audience']>('personal');
  const [remClassId, setRemClassId] = useState<number>(classes[0]?.class_id || 0);
  const [remEventId, setRemEventId] = useState<string>('');
  const [confirmDeleteRemId, setConfirmDeleteRemId] = useState<string | null>(null);

  const refreshReminders = () => {
    setReminders(dbStore.getEventReminders({ userId: currentUser.id, role: currentUser.role, classIds: userClassIds }));
  };

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remDate) return;
    const linkedEv = calendarEvents.find((ev) => ev.event_id === remEventId);
    dbStore.addEventReminder({
      title: remTitle.trim(),
      notes: remNotes.trim() || undefined,
      remind_date: remDate,
      remind_time: remTime || undefined,
      priority: remPriority,
      audience: isStaff ? remAudience : 'personal',
      target_class_id: isStaff && remAudience === 'class' ? remClassId : null,
      linked_event_id: linkedEv?.event_id || null,
      linked_event_title: linkedEv?.title,
      created_by_user_id: currentUser.id,
      created_by_name: actorName,
    });
    setRemTitle('');
    setRemNotes('');
    setRemEventId('');
    setShowRemForm(false);
    refreshReminders();
    onDataChanged?.();
  };

  // =========================================================================
  // 10. DOCUMENTS SHARING
  // =========================================================================
  const [documents, setDocuments] = useState<SharedDocument[]>(() =>
    dbStore.getSharedDocuments({ role: currentUser.role, classIds: userClassIds })
  );
  const [docSearch, setDocSearch] = useState('');
  const [docCategoryFilter, setDocCategoryFilter] = useState<string>('all');
  const [showDocForm, setShowDocForm] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docDesc, setDocDesc] = useState('');
  const [docCategory, setDocCategory] = useState<SharedDocumentCategory>('Circular');
  const [docAudience, setDocAudience] = useState<SharedDocument['audience']>('everyone');
  const [docClassId, setDocClassId] = useState<number>(classes[0]?.class_id || 0);
  const [docUrlInput, setDocUrlInput] = useState('');
  const [docFileName, setDocFileName] = useState('');
  const [docFileType, setDocFileType] = useState('Link');
  const [docFileSize, setDocFileSize] = useState('External Link');
  const [docError, setDocError] = useState<string | null>(null);
  const [confirmDeleteDocId, setConfirmDeleteDocId] = useState<string | null>(null);

  const refreshDocuments = () => {
    setDocuments(dbStore.getSharedDocuments({ role: currentUser.role, classIds: userClassIds }));
  };

  const handleDocumentFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDocError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setDocError('Uploaded document must be 2 MB or smaller (use an external URL for larger files).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!isSafeDocumentHref(result)) {
        setDocError('Unsupported file format. Upload PDF, Word/Excel, text/CSV, or PNG/JPG images.');
        return;
      }
      setDocUrlInput(result);
      setDocFileName(file.name);
      setDocFileType(file.type || 'Document');
      const kb = Math.max(1, Math.round(file.size / 1024));
      setDocFileSize(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
      if (!docTitle.trim()) {
        setDocTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadDocument = (e: React.FormEvent) => {
    e.preventDefault();
    setDocError(null);
    if (!docTitle.trim() || !docUrlInput.trim()) {
      setDocError('Document title and either an uploaded file or valid document URL are required.');
      return;
    }
    if (!isSafeDocumentHref(docUrlInput)) {
      setDocError('Document URL must begin with https:// or http:// (or be an uploaded PDF/Office/image file).');
      return;
    }
    const cls = classes.find((c) => Number(c.class_id) === Number(docClassId));
    dbStore.addSharedDocument({
      title: docTitle.trim(),
      description: docDesc.trim() || undefined,
      category: docCategory,
      audience: docAudience,
      target_class_id: docAudience === 'class' ? docClassId : null,
      target_class_name: docAudience === 'class' ? cls?.class_name : undefined,
      file_name: docFileName || docTitle.trim(),
      file_type: docFileType,
      file_size_label: docFileSize,
      file_url: docUrlInput.trim(),
      uploaded_by_user_id: currentUser.id,
      uploaded_by_name: actorName,
    });
    setDocTitle('');
    setDocDesc('');
    setDocUrlInput('');
    setDocFileName('');
    setDocFileType('Link');
    setDocFileSize('External Link');
    setShowDocForm(false);
    refreshDocuments();
    onDataChanged?.();
  };

  // =========================================================================
  // 11. TASKS MANAGEMENT
  // =========================================================================
  const [tasks, setTasks] = useState<SchoolTask[]>(() =>
    dbStore.getSchoolTasks({ userId: currentUser.id, role: currentUser.role, classIds: userClassIds })
  );
  const [taskStatusFilter, setTaskStatusFilter] = useState<'all' | SchoolTaskStatus>('all');
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState<SchoolTaskPriority>('medium');
  const [taskDueDate, setTaskDueDate] = useState(() => new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [assigneeScope, setAssigneeScope] = useState<'user' | 'role' | 'class'>('user');
  const [assignedUserId, setAssignedUserId] = useState<number>(contacts[0]?.user_id || currentUser.id);
  const [assignedRole, setAssignedRole] = useState<UserRole>('teacher');
  const [assignedClassId, setAssignedClassId] = useState<number>(classes[0]?.class_id || 0);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<string | null>(null);

  const refreshTasks = () => {
    setTasks(dbStore.getSchoolTasks({ userId: currentUser.id, role: currentUser.role, classIds: userClassIds }));
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const chosenContact = contacts.find((c) => Number(c.user_id) === Number(assignedUserId));
    const chosenClass = classes.find((c) => Number(c.class_id) === Number(assignedClassId));
    dbStore.addSchoolTask({
      title: taskTitle.trim(),
      description: taskDesc.trim(),
      priority: taskPriority,
      status: 'todo',
      progress_pct: 0,
      due_date: taskDueDate,
      assignee_scope: assigneeScope,
      assignee_user_ids: assigneeScope === 'user' ? [Number(assignedUserId)] : [],
      assignee_names:
        assigneeScope === 'user'
          ? [chosenContact?.display_name || `User #${assignedUserId}`]
          : assigneeScope === 'role'
          ? [`All ${assignedRole.replace(/_/g, ' ')}s`]
          : [chosenClass?.class_name || 'Class'],
      assignee_role: assigneeScope === 'role' ? assignedRole : undefined,
      target_class_id: assigneeScope === 'class' ? assignedClassId : null,
      target_class_name: assigneeScope === 'class' ? chosenClass?.class_name : undefined,
      created_by_user_id: currentUser.id,
      created_by_name: actorName,
    });
    setTaskTitle('');
    setTaskDesc('');
    setShowTaskForm(false);
    refreshTasks();
    onDataChanged?.();
  };

  const handleUpdateTask = (
    taskId: string,
    updates: { status?: SchoolTaskStatus; progress_pct?: number; commentText?: string }
  ) => {
    dbStore.updateSchoolTaskStatus(taskId, {
      ...updates,
      authorUserId: currentUser.id,
      authorName: actorName,
    });
    if (updates.commentText) {
      setCommentInputs((prev) => ({ ...prev, [taskId]: '' }));
    }
    refreshTasks();
    onDataChanged?.();
  };

  // =========================================================================
  // RENDER: REMINDERS
  // =========================================================================
  if (mode === 'reminders') {
    const todayIso = new Date().toISOString().slice(0, 10);
    const filteredReminders = reminders.filter((r) => {
      const done = (r.completed_by_user_ids || []).includes(currentUser.id);
      if (reminderFilter === 'upcoming') return !done;
      if (reminderFilter === 'completed') return done;
      return true;
    });

    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BellRing className="w-5 h-5 text-slate-800" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Event Reminders</h3>
              <p className="text-xs text-slate-500">
                Set personal or school-wide reminders and link directly to important school calendar dates
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex border border-slate-200 rounded-lg p-0.5 bg-slate-50">
              {(['upcoming', 'completed', 'all'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setReminderFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize whitespace-nowrap shrink-0 ${
                    reminderFilter === tab ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowRemForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {showRemForm ? 'Cancel' : 'Set Reminder'}
            </button>
          </div>
        </div>

        {showRemForm && (
          <form onSubmit={handleAddReminder} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h4 className="text-sm font-bold text-slate-900">Create Event Reminder</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reminder Title</label>
                <input
                  type="text"
                  value={remTitle}
                  onChange={(e) => setRemTitle(e.target.value)}
                  placeholder="e.g. Submit Term 2 Mark Sheets / Uniform Inspection"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                <select
                  value={remPriority}
                  onChange={(e) => setRemPriority(e.target.value as EventReminder['priority'])}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={remDate}
                  onChange={(e) => setRemDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Time</label>
                <input
                  type="time"
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              {isStaff && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Visibility</label>
                  <select
                    value={remAudience}
                    onChange={(e) => setRemAudience(e.target.value as EventReminder['audience'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="personal">Personal Only</option>
                    <option value="everyone">Everyone</option>
                    <option value="staff">Staff Only</option>
                    <option value="teachers">Teachers Only</option>
                    <option value="parents">Parents Only</option>
                    <option value="students">Students Only</option>
                    <option value="class">Specific Class</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Link Calendar Event</label>
                <select
                  value={remEventId}
                  onChange={(e) => setRemEventId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">None (Standalone)</option>
                  {calendarEvents.slice(0, 30).map((ev) => (
                    <option key={ev.event_id} value={ev.event_id}>
                      {ev.start_date} · {ev.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {isStaff && remAudience === 'class' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Class</label>
                <select
                  value={remClassId}
                  onChange={(e) => setRemClassId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes (optional)</label>
              <input
                type="text"
                value={remNotes}
                onChange={(e) => setRemNotes(e.target.value)}
                placeholder="Preparation checklist or venue details..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
              >
                Save Reminder
              </button>
            </div>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {filteredReminders.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No reminders in this view.
            </div>
          ) : (
            filteredReminders.map((rem) => {
              const done = (rem.completed_by_user_ids || []).includes(currentUser.id);
              const overdue = !done && rem.remind_date < todayIso;
              const canDelete = isLeadership || Number(rem.created_by_user_id) === Number(currentUser.id);

              return (
                <div key={rem.reminder_id} className="p-4 flex items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      dbStore.toggleEventReminderCompleted(rem.reminder_id, currentUser.id);
                      refreshReminders();
                      onDataChanged?.();
                    }}
                    className="mt-0.5 text-slate-500 hover:text-slate-900 shrink-0"
                    title={done ? 'Mark pending' : 'Mark completed'}
                  >
                    {done ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <Circle className="w-5 h-5" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-sm font-bold ${done ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                        {rem.title}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          rem.priority === 'urgent'
                            ? 'text-red-700'
                            : rem.priority === 'high'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        · {rem.priority}
                      </span>
                      {overdue && <span className="text-xs font-semibold text-red-700">· Overdue</span>}
                    </div>
                    {rem.notes && <p className="text-xs text-slate-600 mt-1">{rem.notes}</p>}
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-mono text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="w-3.5 h-3.5" />
                        {rem.remind_date} {rem.remind_time || ''}
                      </span>
                      <span>Audience: {rem.audience}</span>
                      {rem.linked_event_title && <span>Event: {rem.linked_event_title}</span>}
                      <span>By {rem.created_by_name}</span>
                    </div>
                  </div>

                  {canDelete && (
                    <div className="shrink-0">
                      {confirmDeleteRemId === rem.reminder_id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.deleteEventReminder(rem.reminder_id);
                              setConfirmDeleteRemId(null);
                              refreshReminders();
                              onDataChanged?.();
                            }}
                            className="px-2 py-1 text-xs font-semibold bg-red-600 text-white rounded"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRemId(null)}
                            className="px-2 py-1 text-xs border border-slate-200 rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRemId(rem.reminder_id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                          title="Delete reminder"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: DOCUMENTS SHARING
  // =========================================================================
  if (mode === 'documents') {
    const filteredDocs = documents.filter((d) => {
      if (docCategoryFilter !== 'all' && d.category !== docCategoryFilter) return false;
      const q = docSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        (d.description || '').toLowerCase().includes(q) ||
        d.file_name.toLowerCase().includes(q)
      );
    });

    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-slate-800" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Shared School Documents</h3>
              <p className="text-xs text-slate-500">
                Upload and distribute official circulars, policies, forms, meeting minutes, and newsletters
              </p>
            </div>
          </div>
          {isStaff && (
            <button
              type="button"
              onClick={() => setShowDocForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              {showDocForm ? 'Cancel' : 'Upload & Share Document'}
            </button>
          )}
        </div>

        {showDocForm && isStaff && (
          <form onSubmit={handleUploadDocument} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h4 className="text-sm font-bold text-slate-900">Upload or Link Shared Document</h4>
            {docError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">{docError}</div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Document Title</label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="e.g. Term 2 Fee Schedule PDF"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as SharedDocumentCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Circular">Circular</option>
                  <option value="Policy">Policy</option>
                  <option value="Form">Form</option>
                  <option value="Academic">Academic</option>
                  <option value="Minutes">Minutes</option>
                  <option value="Newsletter">Newsletter</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Audience</label>
                <select
                  value={docAudience}
                  onChange={(e) => setDocAudience(e.target.value as SharedDocument['audience'])}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="everyone">Everyone</option>
                  <option value="staff">Staff Only</option>
                  <option value="teachers">Teachers Only</option>
                  <option value="parents">Parents Only</option>
                  <option value="students">Students Only</option>
                  <option value="class">Specific Class</option>
                </select>
              </div>
            </div>

            {docAudience === 'class' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                <select
                  value={docClassId}
                  onChange={(e) => setDocClassId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Upload File (max 2 MB)</label>
                <input
                  type="file"
                  accept=".pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                  onChange={handleDocumentFileSelect}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-900 file:text-white file:font-semibold hover:file:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Or External Document URL</label>
                <input
                  type="url"
                  value={docUrlInput.startsWith('data:') ? '' : docUrlInput}
                  onChange={(e) => {
                    setDocUrlInput(e.target.value);
                    setDocFileName(docTitle || 'External Resource');
                    setDocFileType('External Link');
                    setDocFileSize('Web URL');
                  }}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description (optional)</label>
              <input
                type="text"
                value={docDesc}
                onChange={(e) => setDocDesc(e.target.value)}
                placeholder="Summary of document instructions or applicability..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-slate-500">
                {docFileName ? `Ready: ${docFileName} (${docFileSize})` : 'Select a file or paste URL'}
              </span>
              <button
                type="submit"
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
              >
                Share Document
              </button>
            </div>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="Search shared documents..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <select
              value={docCategoryFilter}
              onChange={(e) => setDocCategoryFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
            >
              <option value="all">All Categories</option>
              <option value="Circular">Circular</option>
              <option value="Policy">Policy</option>
              <option value="Form">Form</option>
              <option value="Academic">Academic</option>
              <option value="Minutes">Minutes</option>
              <option value="Newsletter">Newsletter</option>
            </select>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No shared documents match your current filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredDocs.map((doc) => {
                const safeHref = isSafeDocumentHref(doc.file_url);
                const isDataUri = doc.file_url.startsWith('data:');
                const canDelete = isLeadership || Number(doc.uploaded_by_user_id) === Number(currentUser.id);

                return (
                  <div key={doc.document_id} className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-slate-500">
                        {doc.category} · {doc.audience === 'class' ? doc.target_class_name : doc.audience} · {doc.file_size_label}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 mt-1">{doc.title}</h4>
                      {doc.description && <p className="text-xs text-slate-600 mt-1">{doc.description}</p>}
                      <div className="text-[11px] font-mono text-slate-400 mt-2">
                        {doc.file_name} · Uploaded by {doc.uploaded_by_name} on {new Date(doc.uploaded_at).toLocaleDateString()}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      {safeHref ? (
                        <a
                          href={doc.file_url}
                          download={isDataUri ? doc.file_name : undefined}
                          target={isDataUri ? undefined : '_blank'}
                          rel={isDataUri ? undefined : 'noopener noreferrer'}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 hover:underline whitespace-nowrap shrink-0"
                        >
                          {isDataUri ? <Download className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                          {isDataUri ? 'Download File' : 'Open Document'}
                        </a>
                      ) : (
                        <span className="text-xs text-red-600">Blocked unsafe link</span>
                      )}

                      {canDelete && isStaff && (
                        <div>
                          {confirmDeleteDocId === doc.document_id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.deleteSharedDocument(doc.document_id);
                                  setConfirmDeleteDocId(null);
                                  refreshDocuments();
                                  onDataChanged?.();
                                }}
                                className="px-2 py-1 text-xs font-semibold bg-red-600 text-white rounded"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteDocId(null)}
                                className="px-2 py-1 text-xs border border-slate-200 rounded"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteDocId(doc.document_id)}
                              className="p-1 text-red-600 hover:bg-red-50 rounded"
                              title="Remove document"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: TASKS MANAGEMENT
  // =========================================================================
  const filteredTasks = tasks.filter((t) =>
    taskStatusFilter === 'all' ? true : t.status === taskStatusFilter
  );
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length;
  const todoCount = tasks.filter((t) => t.status === 'todo').length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">To Do</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{todoCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">In Progress</div>
          <div className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">{inProgressCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Completed</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">{completedCount}</div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ClipboardList className="w-5 h-5 text-slate-800" />
          <div>
            <h3 className="text-base font-bold text-slate-900">School Tasks & Action Tracking</h3>
            <p className="text-xs text-slate-500">
              Assign duties to staff, roles, or classes and monitor live completion progress
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex border border-slate-200 rounded-lg p-0.5 bg-slate-50">
            {(['all', 'todo', 'in_progress', 'completed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTaskStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize whitespace-nowrap shrink-0 ${
                  taskStatusFilter === tab ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
          {isStaff && (
            <button
              type="button"
              onClick={() => setShowTaskForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {showTaskForm ? 'Cancel' : 'Assign Task'}
            </button>
          )}
        </div>
      </div>

      {showTaskForm && isStaff && (
        <form onSubmit={handleCreateTask} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h4 className="text-sm font-bold text-slate-900">Assign New Task</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Task Title</label>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g. Audit Grade 9 Science Exam Scripts"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as SchoolTaskPriority)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assign To Scope</label>
              <select
                value={assigneeScope}
                onChange={(e) => setAssigneeScope(e.target.value as 'user' | 'role' | 'class')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="user">Specific Person</option>
                <option value="role">User Role</option>
                <option value="class">Entire Class</option>
              </select>
            </div>

            {assigneeScope === 'user' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assignee</label>
                <select
                  value={assignedUserId}
                  onChange={(e) => setAssignedUserId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {contacts.map((c) => (
                    <option key={c.user_id} value={c.user_id}>
                      {c.display_name} ({c.role.replace(/_/g, ' ')})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {assigneeScope === 'role' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Role</label>
                <select
                  value={assignedRole}
                  onChange={(e) => setAssignedRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="teacher">Teachers</option>
                  <option value="senior_teacher">Senior Teachers</option>
                  <option value="admin">Admins</option>
                  <option value="parent">Parents</option>
                  <option value="student">Students</option>
                </select>
              </div>
            )}

            {assigneeScope === 'class' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Class</label>
                <select
                  value={assignedClassId}
                  onChange={(e) => setAssignedClassId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Task Instructions</label>
            <textarea
              rows={3}
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              placeholder="Clear deliverables and checkpoints..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
            >
              Create & Assign Task
            </button>
          </div>
        </form>
      )}

      {filteredTasks.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
          No tasks in this status view.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredTasks.map((task) => {
            const canDelete = isLeadership || Number(task.created_by_user_id) === Number(currentUser.id);
            const draftComment = commentInputs[task.task_id] || '';
            return (
              <div key={task.task_id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-slate-500">
                      Assigned: {task.assignee_names.join(', ')} · Priority:{' '}
                      <span
                        className={
                          task.priority === 'urgent'
                            ? 'text-red-700 font-bold'
                            : task.priority === 'high'
                            ? 'text-amber-700 font-bold'
                            : 'text-slate-700 font-semibold'
                        }
                      >
                        {task.priority}
                      </span>{' '}
                      · Due: {task.due_date}
                    </div>
                    <h4 className="text-base font-bold text-slate-900 mt-1">{task.title}</h4>
                    {task.description && <p className="text-sm text-slate-600 mt-1">{task.description}</p>}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={task.status}
                      onChange={(e) =>
                        handleUpdateTask(task.task_id, {
                          status: e.target.value as SchoolTaskStatus,
                        })
                      }
                      className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                    {canDelete && isStaff && (
                      confirmDeleteTaskId === task.task_id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.deleteSchoolTask(task.task_id);
                              setConfirmDeleteTaskId(null);
                              refreshTasks();
                              onDataChanged?.();
                            }}
                            className="px-2 py-1 text-xs font-semibold bg-red-600 text-white rounded"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTaskId(null)}
                            className="px-2 py-1 text-xs border border-slate-200 rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTaskId(task.task_id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 border border-red-200 rounded-lg"
                          title="Delete task"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Progress Bar + Slider */}
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex-1 min-w-[200px]">
                    <div className="flex items-center justify-between text-xs font-mono text-slate-600 mb-1">
                      <span>Completion Progress</span>
                      <span className="font-bold tabular-nums">{task.progress_pct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={task.progress_pct}
                      onChange={(e) => {
                        const pct = Number(e.target.value);
                        handleUpdateTask(task.task_id, {
                          progress_pct: pct,
                          status: pct >= 100 ? 'completed' : pct > 0 ? 'in_progress' : 'todo',
                        });
                      }}
                      className="w-full accent-slate-900"
                    />
                  </div>
                </div>

                {/* Task Progress Comments */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  {task.comments.length > 0 && (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {task.comments.map((c) => (
                        <div key={c.comment_id} className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-start justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-900">{c.author_name}: </span>
                            <span className="text-slate-700">{c.text}</span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-400 shrink-0">
                            {new Date(c.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={draftComment}
                      onChange={(e) => setCommentInputs((prev) => ({ ...prev, [task.task_id]: e.target.value }))}
                      placeholder="Add progress update or note..."
                      className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={!draftComment.trim()}
                      onClick={() => handleUpdateTask(task.task_id, { commentText: draftComment })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Add Note
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
