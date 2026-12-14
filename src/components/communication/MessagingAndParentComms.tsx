import React, { useEffect, useMemo, useState } from 'react';
import {
  MessageCircle,
  Send,
  Plus,
  Search,
  UserCheck,
  Users,
  Inbox,
  SendHorizonal,
  CheckCheck,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import {
  InternalMessage,
  ParentTeacherMessage,
  User,
} from '../../types';

interface MessagingAndParentCommsProps {
  mode: 'internal_messaging' | 'parent_communication';
  currentUser: User;
  onDataChanged?: () => void;
}

export const MessagingAndParentComms: React.FC<MessagingAndParentCommsProps> = ({
  mode,
  currentUser,
  onDataChanged,
}) => {
  const isStaff = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'].includes(
    currentUser.role
  );
  const currentActorName =
    currentUser.privileges?.full_name || currentUser.username || 'User';

  // =========================================================================
  // 3. INTERNAL MESSAGING STATE
  // =========================================================================
  const contacts = useMemo(() => {
    return dbStore
      .getCommunicationContacts(currentUser)
      .filter((c) => Number(c.user_id) !== Number(currentUser.id));
  }, [currentUser]);

  const [internalMessages, setInternalMessages] = useState<InternalMessage[]>(() =>
    dbStore.getInternalMessages(currentUser.id)
  );
  const [mailboxFilter, setMailboxFilter] = useState<'all' | 'inbox' | 'sent'>('all');
  const [imSearch, setImSearch] = useState('');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [showComposeIm, setShowComposeIm] = useState(false);

  // Compose Internal Message Fields
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<number[]>([]);
  const [contactFilter, setContactFilter] = useState('');
  const [imSubject, setImSubject] = useState('');
  const [imBody, setImBody] = useState('');
  const [imPriority, setImPriority] = useState<'normal' | 'important'>('normal');
  const [replyText, setReplyText] = useState('');
  const [imFeedback, setImFeedback] = useState<string | null>(null);

  // Build threads grouped by thread_id
  const imThreads = useMemo(() => {
    const byThread = new Map<string, InternalMessage[]>();
    internalMessages.forEach((m) => {
      const list = byThread.get(m.thread_id) || [];
      list.push(m);
      byThread.set(m.thread_id, list);
    });

    const threads = Array.from(byThread.entries()).map(([threadId, msgs]) => {
      const sorted = [...msgs].sort((a, b) => a.created_at.localeCompare(b.created_at));
      const latest = sorted[sorted.length - 1];
      const first = sorted[0];
      const hasUnread = sorted.some(
        (m) =>
          (m.recipient_user_ids || []).includes(Number(currentUser.id)) &&
          !(m.read_by_user_ids || []).includes(Number(currentUser.id))
      );
      const isInbox = sorted.some((m) => (m.recipient_user_ids || []).includes(Number(currentUser.id)));
      const isSent = sorted.some((m) => Number(m.sender_user_id) === Number(currentUser.id));
      return {
        thread_id: threadId,
        subject: first.subject,
        priority: sorted.some((m) => m.priority === 'important') ? 'important' : 'normal',
        messages: sorted,
        latest,
        hasUnread,
        isInbox,
        isSent,
      };
    });

    const q = imSearch.trim().toLowerCase();
    return threads
      .filter((t) => {
        if (mailboxFilter === 'inbox' && !t.isInbox) return false;
        if (mailboxFilter === 'sent' && !t.isSent) return false;
        if (!q) return true;
        return (
          t.subject.toLowerCase().includes(q) ||
          t.latest.body.toLowerCase().includes(q) ||
          t.latest.sender_name.toLowerCase().includes(q) ||
          t.latest.recipient_names.join(' ').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.latest.created_at.localeCompare(a.latest.created_at));
  }, [internalMessages, mailboxFilter, imSearch, currentUser.id]);

  const activeThread = imThreads.find((t) => t.thread_id === selectedThreadId) || imThreads[0] || null;

  useEffect(() => {
    if (mode === 'internal_messaging' && activeThread && activeThread.hasUnread) {
      dbStore.markInternalThreadRead(activeThread.thread_id, currentUser.id);
      setInternalMessages(dbStore.getInternalMessages(currentUser.id));
      onDataChanged?.();
    }
  }, [mode, activeThread?.thread_id, activeThread?.hasUnread, currentUser.id]);

  const handleToggleRecipient = (userId: number) => {
    setSelectedRecipientIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleCreateInternalThread = (e: React.FormEvent) => {
    e.preventDefault();
    setImFeedback(null);
    if (selectedRecipientIds.length === 0) {
      setImFeedback('Select at least one recipient from the directory.');
      return;
    }
    if (!imSubject.trim() || !imBody.trim()) {
      setImFeedback('Subject and message content are required.');
      return;
    }
    const chosen = contacts.filter((c) => selectedRecipientIds.includes(c.user_id));
    const created = dbStore.sendInternalMessage({
      subject: imSubject.trim(),
      body: imBody.trim(),
      sender_user_id: currentUser.id,
      sender_name: currentActorName,
      sender_role: currentUser.role,
      recipient_user_ids: chosen.map((c) => c.user_id),
      recipient_names: chosen.map((c) => c.display_name),
      priority: imPriority,
    });
    setInternalMessages(dbStore.getInternalMessages(currentUser.id));
    setSelectedThreadId(created.thread_id);
    setShowComposeIm(false);
    setSelectedRecipientIds([]);
    setImSubject('');
    setImBody('');
    setImPriority('normal');
    onDataChanged?.();
  };

  const handleReplyInternalThread = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    const participantIds = new Set<number>();
    const participantNames = new Map<number, string>();
    activeThread.messages.forEach((m) => {
      if (Number(m.sender_user_id) !== Number(currentUser.id)) {
        participantIds.add(Number(m.sender_user_id));
        participantNames.set(Number(m.sender_user_id), m.sender_name);
      }
      (m.recipient_user_ids || []).forEach((rid, idx) => {
        if (Number(rid) !== Number(currentUser.id)) {
          participantIds.add(Number(rid));
          if (m.recipient_names?.[idx]) {
            participantNames.set(Number(rid), m.recipient_names[idx]);
          }
        }
      });
    });

    const recipientIds = Array.from(participantIds);
    const recipientNames = recipientIds.map(
      (id) => participantNames.get(id) || contacts.find((c) => c.user_id === id)?.display_name || `User #${id}`
    );

    dbStore.sendInternalMessage({
      thread_id: activeThread.thread_id,
      subject: activeThread.subject,
      body: replyText.trim(),
      sender_user_id: currentUser.id,
      sender_name: currentActorName,
      sender_role: currentUser.role,
      recipient_user_ids: recipientIds.length > 0 ? recipientIds : [currentUser.id],
      recipient_names: recipientNames.length > 0 ? recipientNames : [currentActorName],
    });
    setReplyText('');
    setInternalMessages(dbStore.getInternalMessages(currentUser.id));
    onDataChanged?.();
  };

  // =========================================================================
  // 4. PARENT COMMUNICATION (TEACHER <-> PARENT BY STUDENT) STATE
  // =========================================================================
  const allStudents = useMemo(() => dbStore.getStudents(), []);
  const allTeachers = useMemo(() => dbStore.getTeachers(), []);
  const allClasses = useMemo(() => dbStore.getClasses(), []);
  const myTeacherProfile = useMemo(
    () => allTeachers.find((t) => Number(t.user_id) === Number(currentUser.id)),
    [allTeachers, currentUser.id]
  );

  const visibleStudentsForParentComms = useMemo(() => {
    if (currentUser.role === 'parent') {
      return allStudents.filter((s) => Number(s.parent_id) === Number(currentUser.id));
    }
    if (currentUser.role === 'teacher' && currentUser.privileges?.only_assigned_classes && myTeacherProfile) {
      const assignedClassIds = new Set(
        allClasses
          .filter((c) => Number(c.class_teacher_id) === Number(myTeacherProfile.teacher_id))
          .map((c) => Number(c.class_id))
      );
      if (assignedClassIds.size > 0) {
        return allStudents.filter((s) => s.class_id && assignedClassIds.has(Number(s.class_id)));
      }
    }
    return allStudents;
  }, [allStudents, allClasses, currentUser, myTeacherProfile]);

  const [ptMessages, setPtMessages] = useState<ParentTeacherMessage[]>(() =>
    dbStore.getParentTeacherMessages(
      currentUser.role === 'parent'
        ? {
            parentUserId: currentUser.id,
            studentIds: visibleStudentsForParentComms.map((s) => s.student_id),
          }
        : undefined
    )
  );
  const [ptSearch, setPtSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<number>(
    visibleStudentsForParentComms[0]?.student_id || 0
  );
  const [selectedTeacherIdForParent, setSelectedTeacherIdForParent] = useState<number>(
    allTeachers[0]?.user_id || 0
  );
  const [ptSubject, setPtSubject] = useState('');
  const [ptBody, setPtBody] = useState('');

  const filteredPtStudents = useMemo(() => {
    const q = ptSearch.trim().toLowerCase();
    return visibleStudentsForParentComms.filter((s) => {
      if (!q) return true;
      const fullName = `${s.first_name} ${s.last_name}`.toLowerCase();
      return (
        fullName.includes(q) ||
        (s.class_name || '').toLowerCase().includes(q) ||
        (s.parent_name || '').toLowerCase().includes(q) ||
        s.admission_no.toLowerCase().includes(q)
      );
    });
  }, [visibleStudentsForParentComms, ptSearch]);

  const activeStudent =
    visibleStudentsForParentComms.find((s) => Number(s.student_id) === Number(selectedStudentId)) ||
    filteredPtStudents[0] ||
    null;

  const activeStudentMessages = useMemo(() => {
    if (!activeStudent) return [];
    return ptMessages
      .filter((m) => Number(m.student_id) === Number(activeStudent.student_id))
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }, [ptMessages, activeStudent]);

  useEffect(() => {
    if (mode === 'parent_communication' && activeStudent) {
      const hasUnread = activeStudentMessages.some(
        (m) => !(m.read_by_user_ids || []).includes(Number(currentUser.id))
      );
      if (hasUnread) {
        dbStore.markParentMessagesReadForStudent(activeStudent.student_id, currentUser.id);
        setPtMessages(
          dbStore.getParentTeacherMessages(
            currentUser.role === 'parent'
              ? {
                  parentUserId: currentUser.id,
                  studentIds: visibleStudentsForParentComms.map((s) => s.student_id),
                }
              : undefined
          )
        );
        onDataChanged?.();
      }
    }
  }, [mode, activeStudent?.student_id, activeStudentMessages.length, currentUser.id]);

  const handleSendParentTeacherMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent || !ptBody.trim()) return;
    const chosenTeacher = allTeachers.find((t) => Number(t.user_id) === Number(selectedTeacherIdForParent));
    const classObj = allClasses.find((c) => Number(c.class_id) === Number(activeStudent.class_id));
    const classTeacher = allTeachers.find((t) => Number(t.teacher_id) === Number(classObj?.class_teacher_id));

    dbStore.sendParentTeacherMessage({
      student_id: activeStudent.student_id,
      student_name: `${activeStudent.first_name} ${activeStudent.last_name}`.trim(),
      class_name: activeStudent.class_name || classObj?.class_name,
      parent_user_id: currentUser.role === 'parent' ? currentUser.id : activeStudent.parent_id,
      parent_name:
        currentUser.role === 'parent'
          ? currentActorName
          : activeStudent.parent_name || 'Parent / Guardian',
      teacher_user_id: isStaff
        ? currentUser.id
        : chosenTeacher?.user_id || classTeacher?.user_id || null,
      teacher_name: isStaff
        ? currentActorName
        : chosenTeacher
        ? `${chosenTeacher.first_name} ${chosenTeacher.last_name}`.trim()
        : classTeacher
        ? `${classTeacher.first_name} ${classTeacher.last_name}`.trim()
        : 'Class Teacher',
      sender_user_id: currentUser.id,
      sender_name: currentActorName,
      sender_role: currentUser.role,
      subject: ptSubject.trim() || `${activeStudent.first_name} ${activeStudent.last_name} Update`,
      body: ptBody.trim(),
    });
    setPtBody('');
    setPtSubject('');
    setPtMessages(
      dbStore.getParentTeacherMessages(
        currentUser.role === 'parent'
          ? {
              parentUserId: currentUser.id,
              studentIds: visibleStudentsForParentComms.map((s) => s.student_id),
            }
          : undefined
      )
    );
    onDataChanged?.();
  };

  // =========================================================================
  // RENDER: INTERNAL MESSAGING
  // =========================================================================
  if (mode === 'internal_messaging') {
    const unreadCount = imThreads.filter((t) => t.hasUnread).length;
    const filteredContacts = contacts.filter((c) => {
      const q = contactFilter.trim().toLowerCase();
      if (!q) return true;
      return (
        c.display_name.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        (c.subtitle || '').toLowerCase().includes(q)
      );
    });

    return (
      <div className="space-y-4">
        {/* Top Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Inbox className="w-5 h-5 text-slate-800" />
            <div>
              <h3 className="text-base font-bold text-slate-900">School Internal Messaging</h3>
              <p className="text-xs text-slate-500">
                Direct communication threads across school leadership, teachers, parents, and students ·{' '}
                <span className="font-mono font-semibold text-slate-700">{unreadCount} unread</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex border border-slate-200 rounded-lg p-0.5 bg-slate-50">
              {(['all', 'inbox', 'sent'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setMailboxFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize whitespace-nowrap shrink-0 transition-colors ${
                    mailboxFilter === tab
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowComposeIm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {showComposeIm ? 'Cancel' : 'New Message'}
            </button>
          </div>
        </div>

        {/* Compose Form */}
        {showComposeIm && (
          <form
            onSubmit={handleCreateInternalThread}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">Compose New Message</h4>
              <span className="text-xs font-mono text-slate-500">
                {selectedRecipientIds.length} recipient(s) selected
              </span>
            </div>

            {imFeedback && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                {imFeedback}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label className="text-xs font-semibold text-slate-700">Select Recipients</label>
                <input
                  type="text"
                  value={contactFilter}
                  onChange={(e) => setContactFilter(e.target.value)}
                  placeholder="Filter contacts by name or role..."
                  className="px-2.5 py-1 text-xs border border-slate-200 rounded-md w-60 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-lg">
                {filteredContacts.length === 0 ? (
                  <div className="col-span-full text-xs text-slate-500 py-3 text-center">
                    No matching contacts available.
                  </div>
                ) : (
                  filteredContacts.map((c) => {
                    const checked = selectedRecipientIds.includes(c.user_id);
                    return (
                      <label
                        key={c.user_id}
                        className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs transition-colors ${
                          checked
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleRecipient(c.user_id)}
                          className="accent-slate-900"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold truncate">{c.display_name}</div>
                          <div className={`text-[11px] truncate ${checked ? 'text-slate-300' : 'text-slate-500'}`}>
                            {c.role.replace(/_/g, ' ')}
                            {c.subtitle ? ` · ${c.subtitle}` : ''}
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  value={imSubject}
                  onChange={(e) => setImSubject(e.target.value)}
                  placeholder="Enter message subject..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                <select
                  value={imPriority}
                  onChange={(e) => setImPriority(e.target.value as 'normal' | 'important')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
              <textarea
                rows={4}
                value={imBody}
                onChange={(e) => setImBody(e.target.value)}
                placeholder="Write your message..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                Send Internal Message
              </button>
            </div>
          </form>
        )}

        {/* Two-Pane Mailbox */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-3 flex flex-col max-h-[540px]">
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={imSearch}
                onChange={(e) => setImSearch(e.target.value)}
                placeholder="Search threads..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
              {imThreads.length === 0 ? (
                <div className="py-14 text-center text-sm text-slate-500">
                  No internal messages found.
                </div>
              ) : (
                imThreads.map((thread) => {
                  const selected = activeThread?.thread_id === thread.thread_id;
                  return (
                    <button
                      key={thread.thread_id}
                      type="button"
                      onClick={() => setSelectedThreadId(thread.thread_id)}
                      className={`w-full text-left p-3 rounded-lg transition-colors ${
                        selected ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`text-sm line-clamp-1 ${thread.hasUnread ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>
                          {thread.subject}
                        </span>
                        {thread.priority === 'important' && (
                          <span className="text-xs font-semibold text-red-700 shrink-0">Important</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 line-clamp-1">
                        {thread.latest.sender_name}: {thread.latest.body}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                        <span>{thread.messages.length} msg</span>
                        <span>{new Date(thread.latest.created_at).toLocaleDateString()}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-col min-h-[460px] max-h-[540px]">
            {!activeThread ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-sm">
                <MessageCircle className="w-8 h-8 text-slate-300 mb-2" />
                Select a conversation thread or start a new message.
              </div>
            ) : (
              <>
                <div className="border-b border-slate-200 pb-3 mb-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-base font-bold text-slate-900">{activeThread.subject}</h4>
                    {activeThread.priority === 'important' && (
                      <span className="text-xs font-semibold text-red-700">Important Thread</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Participants: {activeThread.latest.sender_name} · {activeThread.latest.recipient_names.join(', ')}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                  {activeThread.messages.map((m) => {
                    const isMine = Number(m.sender_user_id) === Number(currentUser.id);
                    return (
                      <div
                        key={m.message_id}
                        className={`p-3.5 rounded-xl border ${
                          isMine
                            ? 'bg-slate-900 text-white border-slate-900 ml-8'
                            : 'bg-slate-50 text-slate-900 border-slate-200 mr-8'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold">
                            {m.sender_name}{' '}
                            <span className={isMine ? 'text-slate-300 font-normal' : 'text-slate-500 font-normal'}>
                              · {m.sender_role.replace(/_/g, ' ')}
                            </span>
                          </span>
                          <span className={`text-[11px] font-mono ${isMine ? 'text-slate-300' : 'text-slate-500'}`}>
                            {new Date(m.created_at).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-sm whitespace-pre-wrap leading-relaxed">{m.body}</div>
                        {isMine && (m.read_by_user_ids?.length || 0) > 1 && (
                          <div className="mt-1.5 flex items-center justify-end gap-1 text-[11px] text-slate-300">
                            <CheckCheck className="w-3.5 h-3.5" />
                            Read
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleReplyInternalThread} className="mt-4 pt-3 border-t border-slate-200 flex gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply to this thread..."
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0"
                  >
                    <SendHorizonal className="w-4 h-4" />
                    Reply
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: PARENT COMMUNICATION (TEACHER <-> PARENT)
  // =========================================================================
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <UserCheck className="w-5 h-5 text-slate-800" />
          <div>
            <h3 className="text-base font-bold text-slate-900">Parent-Teacher Communication</h3>
            <p className="text-xs text-slate-500">
              Dedicated learner-linked dialogue connecting teachers and parents/guardians
            </p>
          </div>
        </div>
        <div className="text-xs font-mono text-slate-600 tabular-nums">
          {visibleStudentsForParentComms.length} linked pupil(s)
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Student / Family Selector */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-3 flex flex-col max-h-[540px]">
          <div className="relative mb-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={ptSearch}
              onChange={(e) => setPtSearch(e.target.value)}
              placeholder="Search pupil, class, or parent..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
            {filteredPtStudents.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No linked learner profiles found.
              </div>
            ) : (
              filteredPtStudents.map((stu) => {
                const stuMsgs = ptMessages.filter((m) => Number(m.student_id) === Number(stu.student_id));
                const unread = stuMsgs.filter((m) => !(m.read_by_user_ids || []).includes(Number(currentUser.id))).length;
                const active = activeStudent?.student_id === stu.student_id;
                return (
                  <button
                    key={stu.student_id}
                    type="button"
                    onClick={() => setSelectedStudentId(stu.student_id)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      active ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {stu.first_name} {stu.last_name}
                      </span>
                      {unread > 0 && (
                        <span className="text-xs font-bold text-emerald-700 font-mono tabular-nums shrink-0">
                          {unread} new
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 truncate">
                      {stu.class_name || 'Class unassigned'} · Guardian: {stu.parent_name || 'Unlinked'}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono mt-1">
                      {stu.admission_no} · {stuMsgs.length} message(s)
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Conversation View */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-col min-h-[460px] max-h-[540px]">
          {!activeStudent ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-sm">
              <Users className="w-8 h-8 text-slate-300 mb-2" />
              Select a pupil to view or start a parent-teacher conversation.
            </div>
          ) : (
            <>
              <div className="border-b border-slate-200 pb-3 mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    {activeStudent.first_name} {activeStudent.last_name} ({activeStudent.admission_no})
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeStudent.class_name || 'Class'} · Parent/Guardian: {activeStudent.parent_name || 'On file'}
                  </p>
                </div>
                {currentUser.role === 'parent' && allTeachers.length > 0 && (
                  <select
                    value={selectedTeacherIdForParent}
                    onChange={(e) => setSelectedTeacherIdForParent(Number(e.target.value))}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {allTeachers.map((t) => (
                      <option key={t.teacher_id} value={t.user_id}>
                        To: {t.first_name} {t.last_name} ({t.subject})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {activeStudentMessages.length === 0 ? (
                  <div className="py-14 text-center text-sm text-slate-500">
                    No messages logged yet for {activeStudent.first_name}. Send a note below to begin.
                  </div>
                ) : (
                  activeStudentMessages.map((m) => {
                    const isMine = Number(m.sender_user_id) === Number(currentUser.id);
                    return (
                      <div
                        key={m.message_id}
                        className={`p-3.5 rounded-xl border ${
                          isMine
                            ? 'bg-slate-900 text-white border-slate-900 ml-8'
                            : 'bg-slate-50 text-slate-900 border-slate-200 mr-8'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold">
                            {m.sender_name}{' '}
                            <span className={isMine ? 'text-slate-300 font-normal' : 'text-slate-500 font-normal'}>
                              · {m.sender_role.replace(/_/g, ' ')}
                            </span>
                          </span>
                          <span className={`text-[11px] font-mono ${isMine ? 'text-slate-300' : 'text-slate-500'}`}>
                            {new Date(m.created_at).toLocaleString()}
                          </span>
                        </div>
                        {m.subject && (
                          <div className={`text-xs font-semibold mb-1 ${isMine ? 'text-slate-200' : 'text-slate-700'}`}>
                            {m.subject}
                          </div>
                        )}
                        <div className="text-sm whitespace-pre-wrap leading-relaxed">{m.body}</div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSendParentTeacherMessage} className="mt-4 pt-3 border-t border-slate-200 space-y-2">
                <input
                  type="text"
                  value={ptSubject}
                  onChange={(e) => setPtSubject(e.target.value)}
                  placeholder="Topic (optional, e.g. Homework Progress / Attendance)"
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={ptBody}
                    onChange={(e) => setPtBody(e.target.value)}
                    placeholder={`Write message about ${activeStudent.first_name}...`}
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    Send
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
