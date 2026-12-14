import React, { useEffect, useMemo, useState } from 'react';
import {
  Video,
  Plus,
  Play,
  Calendar,
  Clock,
  Users,
  Trash2,
  Edit2,
  CheckCircle2,
  Radio,
  Search,
  ExternalLink,
  X,
  ClipboardCheck,
  Square,
  RotateCcw,
  PenTool,
  ArrowLeft,
  RefreshCw,
  Eye,
  EyeOff,
  Lock,
  UserCheck,
  UserX,
  Hourglass,
  Film,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import {
  LiveLesson,
  LiveLessonProvider,
  LiveLessonStatus,
  LiveMeetingType,
  LessonRecording,
  Student,
} from '../../types';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const LiveClassroomRoom = lazyWithRetry(
  () => import('./LiveClassroomRoom').then((m) => ({ default: m.LiveClassroomRoom })),
  { moduleName: 'Live Classroom Room' }
);
const ClassroomWhiteboard = lazyWithRetry(
  () => import('./ClassroomWhiteboard').then((m) => ({ default: m.ClassroomWhiteboard })),
  { moduleName: 'Classroom Whiteboard' }
);

interface LiveVideoLessonsModuleProps {
  userRole: 'admin' | 'teacher' | 'student' | 'parent';
  defaultClassId?: number;
  parentClassIds?: number[];
  studentProfile?: Student;
  readOnly?: boolean;
  initialView?: 'lessons' | 'whiteboard';
}

export const LiveVideoLessonsModule: React.FC<LiveVideoLessonsModuleProps> = ({
  userRole,
  defaultClassId,
  parentClassIds,
  studentProfile,
  readOnly = false,
  initialView = 'lessons',
}) => {
  const { currentUser, teacherProfile } = useAuth();
  const isStaff = (userRole === 'admin' || userRole === 'teacher') && !readOnly;
  const isLeadership = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher'].includes(
    currentUser?.role || userRole
  );

  const [, setTick] = useState(0);
  useEffect(() => dbStore.subscribe(() => setTick((t) => t + 1)), []);

  // Periodic background sync so pupils, parents, and staff see newly started sessions & whiteboard authorization immediately
  const [isRefreshing, setIsRefreshing] = useState(false);
  const pullAndApplyServerState = async () => {
    const res = await apiClient.pullStateFromMysql();
    if (res.success && res.initialized !== false && !res.unchanged && res.data) {
      dbStore.importFromMysqlData(res.data);
    }
    return res;
  };

  useEffect(() => {
    let active = true;
    const syncNow = () => {
      if (!active) return;
      void pullAndApplyServerState();
    };
    syncNow();
    const interval = window.setInterval(syncNow, 4000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const pushStateImmediate = () => {
    if (userRole === 'student') {
      void apiClient.pushStudentActivity({
        live_lesson_attendance: dbStore.getLiveLessonAttendance(),
        live_lesson_join_requests: dbStore.getLiveLessonJoinRequests(),
      });
      return;
    }
    if (isStaff) {
      void apiClient.pushStateToMysql(dbStore.getState());
    }
  };

  const classes =
    userRole === 'teacher'
      ? teacherProfile
        ? dbStore.getTeacherClasses(teacherProfile.teacher_id)
        : []
      : dbStore.getClasses();
  const subjects = dbStore.getSubjects();
  const allowedTeacherClassIds = useMemo(
    () => (userRole === 'teacher' ? classes.map((c) => c.class_id) : undefined),
    [userRole, classes]
  );

  const [viewMode, setViewMode] = useState<'lessons' | 'whiteboard' | 'replays'>(initialView);
  const [serverRecordings, setServerRecordings] = useState<LessonRecording[]>([]);
  useEffect(() => {
    setViewMode(initialView);
  }, [initialView]);

  useEffect(() => {
    void apiClient.fetchLessonRecordings().then((res) => {
      if (res.recordings.length > 0) {
        setServerRecordings(res.recordings);
      }
    });
  }, []);

  const mergedRecordings = useMemo(() => {
    const map = new Map<string, LessonRecording>();
    for (const r of [...serverRecordings, ...dbStore.getLessonRecordings()]) {
      if (r && r.recording_id && !map.has(r.recording_id)) {
        map.set(r.recording_id, r);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      String(b.recorded_at || '').localeCompare(String(a.recorded_at || ''))
    );
  }, [serverRecordings]);

  const sharedBoard = dbStore.getSharedWhiteboard();

  const [statusFilter, setStatusFilter] = useState<'all' | LiveLessonStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | LiveMeetingType>('all');
  const [classFilter, setClassFilter] = useState<string>(
    userRole === 'student' && studentProfile?.class_id
      ? String(studentProfile.class_id)
      : 'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [roomJoinError, setRoomJoinError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Active live classroom modal
  const [activeRoomLesson, setActiveRoomLesson] = useState<LiveLesson | null>(null);

  // Attendance roster modal
  const [attendanceLesson, setAttendanceLesson] = useState<LiveLesson | null>(null);

  // Join requests review modal (Host)
  const [requestsLesson, setRequestsLesson] = useState<LiveLesson | null>(null);

  // Inline delete confirm
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create / Edit Lesson modal state
  const [showLessonModal, setShowLessonModal] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [launchImmediatelyAfterSave, setLaunchImmediatelyAfterSave] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [formMeetingType, setFormMeetingType] = useState<LiveMeetingType>('class_lesson');
  const [formTitle, setFormTitle] = useState('');
  const [formSubject, setFormSubject] = useState(
    teacherProfile?.subject || subjects[0]?.name || 'MATHEMATICS'
  );
  const [formClassId, setFormClassId] = useState<number>(
    defaultClassId && (classes.length === 0 || classes.some((c) => c.class_id === defaultClassId))
      ? defaultClassId
      : classes[0]?.class_id ?? 0
  );
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formTime, setFormTime] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [formDuration, setFormDuration] = useState('45');
  const [formProvider, setFormProvider] = useState<LiveLessonProvider>(() =>
    apiClient.getActiveBackendMode() === 'php' ? 'jitsi_meet' : 'built_in_webrtc'
  );
  const [formExternalUrl, setFormExternalUrl] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formAllowCam, setFormAllowCam] = useState(true);
  const [formAllowMic, setFormAllowMic] = useState(true);
  const [formAllowScreenShare, setFormAllowScreenShare] = useState(true);
  const [formAllowWhiteboardView, setFormAllowWhiteboardView] = useState(false);
  const [formAllowWhiteboard, setFormAllowWhiteboard] = useState(false);
  const [formAllowChat, setFormAllowChat] = useState(true);
  const [formRequireJoinApproval, setFormRequireJoinApproval] = useState(true);

  const displayName = useMemo(() => {
    if (studentProfile) {
      return `${studentProfile.first_name} ${studentProfile.last_name}`.trim();
    }
    if (teacherProfile) {
      return `${teacherProfile.first_name} ${teacherProfile.last_name}`.trim();
    }
    return currentUser?.privileges?.full_name || currentUser?.username || 'Participant';
  }, [studentProfile, teacherProfile, currentUser]);

  const scopedClassId =
    userRole === 'student' && studentProfile?.class_id
      ? studentProfile.class_id
      : classFilter !== 'all'
      ? Number(classFilter)
      : undefined;

  const isWhiteboardAuthorizedForViewer = isStaff || dbStore.isWhiteboardAuthorizedForStudent(scopedClassId);

  const allLessons = dbStore.getLiveLessons(scopedClassId, {
    viewerRole: userRole,
    parentClassIds,
    allowedClassIds: allowedTeacherClassIds,
    meetingType: typeFilter,
  });

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allLessons.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (q) {
        const hay = `${l.title} ${l.subject} ${l.class_name || ''} ${l.teacher_name} ${l.room_code}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allLessons, statusFilter, searchQuery]);

  const liveCount = allLessons.filter((l) => l.status === 'live').length;
  const scheduledCount = allLessons.filter((l) => l.status === 'scheduled').length;
  const endedCount = allLessons.filter((l) => l.status === 'ended').length;

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const isHostForLesson = (lesson: LiveLesson): boolean => {
    if (!isStaff) return false;
    const mType = lesson.meeting_type || 'class_lesson';
    if (mType === 'staff_meeting') {
      return (
        isLeadership ||
        (lesson.host_user_id !== undefined && lesson.host_user_id === currentUser?.id) ||
        (lesson.teacher_id !== undefined && teacherProfile?.teacher_id === lesson.teacher_id)
      );
    }
    return true;
  };

  const canJoinLesson = (lesson: LiveLesson): boolean => {
    const mType = lesson.meeting_type || 'class_lesson';
    if (userRole === 'student') {
      if (mType === 'staff_meeting' || mType === 'parent_meeting') return false;
      if (studentProfile?.class_id && Number(lesson.class_id) > 0 && Number(lesson.class_id) !== Number(studentProfile.class_id)) {
        return false;
      }
      return true;
    }
    if (userRole === 'parent') {
      return mType === 'parent_meeting' || mType === 'all_school';
    }
    return true;
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await pullAndApplyServerState();
    setIsRefreshing(false);
    showToast('Live sessions and whiteboard state refreshed.');
  };

  const openCreateModal = (instantLive: boolean, presetType: LiveMeetingType = 'class_lesson') => {
    const now = new Date();
    setEditingLessonId(null);
    setLaunchImmediatelyAfterSave(instantLive);
    setFormError(null);
    setFormMeetingType(presetType);
    if (presetType === 'staff_meeting') {
      setFormTitle(instantLive ? 'Staff Briefing & Coordination Meeting' : '');
      setFormSubject('Staff Meeting');
      setFormClassId(0);
    } else if (presetType === 'parent_meeting') {
      setFormTitle(instantLive ? 'Parent-Teacher Consultation Meeting' : '');
      setFormSubject('Parent Consultation');
      setFormClassId(0);
    } else if (presetType === 'all_school') {
      setFormTitle(instantLive ? 'All-School Live Assembly' : '');
      setFormSubject('School Assembly');
      setFormClassId(0);
    } else {
      setFormTitle(instantLive ? `Live ${teacherProfile?.subject || 'Class'} Lesson` : '');
      setFormSubject(teacherProfile?.subject || subjects[0]?.name || 'MATHEMATICS');
      setFormClassId(defaultClassId || (classFilter !== 'all' ? Number(classFilter) : classes[0]?.class_id || 1));
    }
    setFormDate(now.toISOString().slice(0, 10));
    setFormTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    setFormDuration('45');
    setFormProvider(apiClient.getActiveBackendMode() === 'php' ? 'jitsi_meet' : 'built_in_webrtc');
    setFormExternalUrl('');
    setFormNotes('');
    setFormAllowCam(true);
    setFormAllowMic(true);
    setFormAllowScreenShare(true);
    setFormAllowWhiteboardView(false);
    setFormAllowWhiteboard(false);
    setFormAllowChat(true);
    setFormRequireJoinApproval(presetType === 'class_lesson');
    setShowLessonModal(true);
  };

  const openEditModal = (lesson: LiveLesson) => {
    setEditingLessonId(lesson.lesson_id);
    setLaunchImmediatelyAfterSave(false);
    setFormError(null);
    const mType = lesson.meeting_type || 'class_lesson';
    setFormMeetingType(mType);
    setFormTitle(lesson.title);
    setFormSubject(lesson.subject);
    setFormClassId(lesson.class_id);
    setFormDate(lesson.scheduled_date);
    setFormTime(lesson.start_time);
    setFormDuration(String(lesson.duration_minutes || 45));
    setFormProvider(lesson.provider);
    setFormExternalUrl(lesson.external_url || '');
    setFormNotes(lesson.notes || '');
    setFormAllowCam(lesson.allow_student_camera !== false);
    setFormAllowMic(lesson.allow_student_mic !== false);
    setFormAllowScreenShare(lesson.allow_student_screen_share !== false);
    setFormAllowWhiteboardView(lesson.allow_whiteboard_view === true);
    setFormAllowWhiteboard(lesson.allow_student_whiteboard === true);
    setFormAllowChat(lesson.allow_chat !== false);
    setFormRequireJoinApproval(mType === 'class_lesson' ? lesson.require_join_approval !== false : lesson.require_join_approval === true);
    setShowLessonModal(true);
  };

  const handleSaveLesson = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formTitle.trim()) {
      setFormError('Please enter a title.');
      return;
    }
    if (formMeetingType === 'class_lesson' && (!formClassId || Number(formClassId) <= 0)) {
      setFormError('Please select a specific Target Class so this live lesson is customised for that class.');
      return;
    }
    if (formProvider === 'external_link') {
      const trimmedUrl = formExternalUrl.trim();
      if (!trimmedUrl || !/^https?:\/\//i.test(trimmedUrl)) {
        setFormError('Please enter a valid meeting URL starting with http:// or https://.');
        return;
      }
    }

    const effectiveSubject =
      formMeetingType === 'staff_meeting'
        ? 'Staff Meeting'
        : formMeetingType === 'parent_meeting'
        ? 'Parent Meeting'
        : formMeetingType === 'all_school'
        ? 'School Assembly'
        : formSubject;

    const saved = dbStore.saveLiveLesson({
      lesson_id: editingLessonId || undefined,
      meeting_type: formMeetingType,
      title: formTitle.trim(),
      subject: effectiveSubject,
      class_id: formMeetingType === 'staff_meeting' || formMeetingType === 'all_school' ? 0 : Number(formClassId),
      teacher_id: teacherProfile?.teacher_id,
      host_user_id: currentUser?.id,
      teacher_name: displayName,
      scheduled_date: formDate,
      start_time: formTime,
      duration_minutes: Math.max(10, parseInt(formDuration, 10) || 45),
      status: launchImmediatelyAfterSave ? 'live' : undefined,
      provider: formProvider,
      external_url: formProvider === 'external_link' ? formExternalUrl.trim() : undefined,
      notes: formNotes.trim() || undefined,
      allow_student_camera: formAllowCam,
      allow_student_mic: formAllowMic,
      allow_student_screen_share: formAllowScreenShare,
      allow_whiteboard_view: formAllowWhiteboardView,
      allow_student_whiteboard: formAllowWhiteboard,
      allow_chat: formAllowChat,
      require_join_approval: formRequireJoinApproval,
    });

    pushStateImmediate();
    setShowLessonModal(false);
    if (launchImmediatelyAfterSave) {
      setActiveRoomLesson(saved);
    } else {
      showToast(editingLessonId ? 'Session schedule updated.' : 'Session scheduled and synced.');
    }
  };

  const handleRequestToJoinLesson = (lesson: LiveLesson, openWaitingRoomAfter = false) => {
    if (!currentUser?.id) return;
    dbStore.requestJoinLiveLesson(lesson.lesson_id, {
      user_id: currentUser.id,
      student_id: studentProfile?.student_id,
      student_name: displayName,
      admission_no: studentProfile?.admission_no,
      class_id: studentProfile?.class_id ?? undefined,
    });
    pushStateImmediate();
    if (openWaitingRoomAfter && lesson.provider === 'built_in_webrtc') {
      setActiveRoomLesson(lesson);
    } else {
      showToast(`Join request sent to ${lesson.teacher_name}. You can enter once approved.`);
    }
  };

  const handleEnterLesson = (lesson: LiveLesson, goLiveIfScheduled = false) => {
    let targetLesson = lesson;
    if (isHostForLesson(lesson) && goLiveIfScheduled && lesson.status !== 'live') {
      const updated = dbStore.setLiveLessonStatus(lesson.lesson_id, 'live');
      if (updated) {
        targetLesson = updated;
        pushStateImmediate();
      }
    }

    const mType = lesson.meeting_type || 'class_lesson';
    const needsApproval =
      userRole === 'student' &&
      mType === 'class_lesson' &&
      lesson.require_join_approval !== false &&
      Boolean(currentUser?.id);

    if (needsApproval && currentUser?.id) {
      const existingReq = dbStore.getLiveLessonJoinRequestForUser(lesson.lesson_id, currentUser.id);
      if (existingReq?.status !== 'approved') {
        dbStore.requestJoinLiveLesson(lesson.lesson_id, {
          user_id: currentUser.id,
          student_id: studentProfile?.student_id,
          student_name: displayName,
          admission_no: studentProfile?.admission_no,
          class_id: studentProfile?.class_id ?? undefined,
        });
        pushStateImmediate();
        if (lesson.provider !== 'built_in_webrtc') {
          showToast(`Join request sent to ${lesson.teacher_name}. Access unlocks after teacher approval.`);
          return;
        }
      }
    }

    if (userRole === 'student' && studentProfile) {
      const existingReq = currentUser?.id
        ? dbStore.getLiveLessonJoinRequestForUser(lesson.lesson_id, currentUser.id)
        : undefined;
      if (!needsApproval || existingReq?.status === 'approved') {
        dbStore.recordLiveLessonAttendance(lesson.lesson_id, studentProfile);
        pushStateImmediate();
      }
    }
    setActiveRoomLesson(targetLesson);
  };

  const handleJoinByRoomCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoomJoinError(null);
    const code = roomCodeInput.trim();
    if (!code) {
      setRoomJoinError('Enter a room code (e.g. RYN-ABC123).');
      return;
    }
    let found = dbStore.getLiveLessonByRoomCode(code);
    if (!found) {
      await pullAndApplyServerState();
      found = dbStore.getLiveLessonByRoomCode(code);
    }
    if (!found) {
      setRoomJoinError(`No live or scheduled session found with code "${code.toUpperCase()}". Ask your teacher to refresh or confirm the code.`);
      return;
    }
    if (!canJoinLesson(found)) {
      setRoomJoinError('This room is restricted to another audience (e.g., Staff or another class).');
      return;
    }
    if (found.status === 'ended') {
      setRoomJoinError('This session has already ended.');
      return;
    }
    setRoomCodeInput('');
    handleEnterLesson(found, false);
  };

  const handleEndLessonFromList = (lessonId: string) => {
    dbStore.setLiveLessonStatus(lessonId, 'ended');
    pushStateImmediate();
    showToast('Session marked as ended.');
  };

  const handleDeleteLesson = (lessonId: string) => {
    dbStore.deleteLiveLesson(lessonId);
    pushStateImmediate();
    setConfirmDeleteId(null);
    showToast('Session deleted.');
  };

  const meetingTypeLabel = (t?: LiveMeetingType) => {
    if (t === 'staff_meeting') return 'Staff Meeting';
    if (t === 'parent_meeting') return 'Parent Meeting';
    if (t === 'all_school') return 'All-School Session';
    return 'Class Lesson';
  };

  const providerLabel = (p: LiveLessonProvider) => {
    if (p === 'built_in_webrtc') return 'Built-in Video Classroom';
    if (p === 'jitsi_meet') return 'Embedded Jitsi Room';
    return 'External Meeting Link';
  };

  const attendanceRecords = attendanceLesson
    ? dbStore.getLiveLessonAttendance(attendanceLesson.lesson_id)
    : [];
  const attendanceClassStudents = attendanceLesson
    ? Number(attendanceLesson.class_id) === 0
      ? dbStore.getStudents()
      : dbStore.getStudents().filter((s) => Number(s.class_id) === Number(attendanceLesson.class_id))
    : [];
  const joinedStudentIds = new Set(attendanceRecords.map((r) => Number(r.student_id)));

  if (viewMode === 'whiteboard') {
    if (!isWhiteboardAuthorizedForViewer) {
      return (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-lg mx-auto space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Whiteboard Not Authorized Yet</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            The classroom whiteboard is currently hidden and can only be viewed when a teacher authorizes student access.
          </p>
          <button
            type="button"
            onClick={() => setViewMode('lessons')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Live Video Lessons</span>
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <PenTool className="w-5 h-5 text-indigo-600" />
              <span>Interactive Classroom Whiteboard</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {isStaff
                ? 'Sketch diagrams, solve equations, and control whether pupils are authorized to view or draw on this shared board.'
                : 'Teacher-authorized shared whiteboard. View lesson notes and diagrams prepared by your teacher.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isStaff && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const nextAuth = !sharedBoard.authorized_for_students;
                    dbStore.updateSharedWhiteboard({
                      authorized_for_students: nextAuth,
                      authorized_by: displayName,
                    });
                    pushStateImmediate();
                    showToast(
                      nextAuth
                        ? 'Pupils are now authorized to view this whiteboard.'
                        : 'Whiteboard hidden from pupils.'
                    );
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap border transition-colors ${
                    sharedBoard.authorized_for_students
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-700'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                  }`}
                >
                  {sharedBoard.authorized_for_students ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {sharedBoard.authorized_for_students
                      ? 'Visible to Pupils (Authorized)'
                      : 'Authorize Pupils to View'}
                  </span>
                </button>

                {sharedBoard.authorized_for_students && (
                  <button
                    type="button"
                    onClick={() => {
                      dbStore.updateSharedWhiteboard({
                        allow_student_draw: !sharedBoard.allow_student_draw,
                        authorized_by: displayName,
                      });
                      pushStateImmediate();
                    }}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap border ${
                      sharedBoard.allow_student_draw
                        ? 'bg-indigo-50 text-indigo-900 border-indigo-300'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    <span>
                      {sharedBoard.allow_student_draw ? 'Pupil Drawing: Allowed' : 'Pupil Drawing: View Only'}
                    </span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => setViewMode('lessons')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Live Video Lessons</span>
            </button>
          </div>
        </div>

        <LazyModuleBoundary name="Classroom Whiteboard">
          <ClassroomWhiteboard
            mode="standalone"
            items={sharedBoard.items}
            background={sharedBoard.background}
            canDraw={isStaff || sharedBoard.allow_student_draw}
            isHost={isStaff}
            allowPupilDraw={sharedBoard.allow_student_draw}
            authorId={currentUser?.id}
            authorName={displayName}
            onAddItem={(item) => {
              const current = dbStore.getSharedWhiteboard();
              if (current.items.some((i) => i.id === item.id)) return;
              dbStore.updateSharedWhiteboard({ items: [...current.items, item] });
              pushStateImmediate();
            }}
            onRemoveItem={(itemId) => {
              const current = dbStore.getSharedWhiteboard();
              dbStore.updateSharedWhiteboard({
                items: current.items.filter((i) => i.id !== itemId),
              });
              pushStateImmediate();
            }}
            onUndo={() => {
              const current = dbStore.getSharedWhiteboard();
              dbStore.updateSharedWhiteboard({ items: current.items.slice(0, -1) });
              pushStateImmediate();
            }}
            onClear={() => {
              dbStore.updateSharedWhiteboard({ items: [] });
              pushStateImmediate();
            }}
            onChangeBackground={(bg) => {
              dbStore.updateSharedWhiteboard({ background: bg });
              pushStateImmediate();
            }}
          />
        </LazyModuleBoundary>
      </div>
    );
  }

  if (viewMode === 'replays') {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Film className="w-5 h-5 text-indigo-600" />
              <span>Recorded Lesson Replays Archive</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Absent pupils and parents can stream recorded live lessons and review saved class sessions anytime.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void apiClient.fetchLessonRecordings().then((res) => setServerRecordings(res.recordings));
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync Replays</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('lessons')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Live Lessons</span>
            </button>
          </div>
        </div>

        {mergedRecordings.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
            <Film className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-800">No Lesson Recordings Yet</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Hosts can click &ldquo;Record Lesson&rdquo; inside any live video classroom to save a replay video here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mergedRecordings.map((rec) => (
              <div key={rec.recording_id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs flex flex-col">
                <video
                  controls
                  preload="metadata"
                  src={rec.video_url}
                  className="w-full aspect-video bg-slate-950"
                />
                <div className="p-4 space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-slate-900 text-sm">{rec.title}</h4>
                    <span className="font-mono text-indigo-700 font-semibold shrink-0">
                      {Math.floor(rec.duration_seconds / 60)}m {rec.duration_seconds % 60}s
                    </span>
                  </div>
                  <div className="text-slate-600">
                    {rec.subject} {rec.class_name ? `· ${rec.class_name}` : ''} · Recorded by {rec.teacher_name}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {new Date(rec.recorded_at).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Video className="w-5 h-5 text-indigo-600" />
            <span>
              {userRole === 'parent'
                ? 'Live Parent Meetings & School Assemblies'
                : 'Video Conferencing, Live Lessons & Meetings'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {isStaff
              ? 'Host live class lessons, staff coordination meetings, and parent consultations with camera, audio, screen share, and teacher-authorized whiteboard.'
              : userRole === 'parent'
              ? 'Join live parent-teacher meetings, consultations, and school assemblies scheduled by teachers or administration.'
              : 'Join live video classes, wait in scheduled rooms, and view the whiteboard when authorized by your teacher.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            title="Sync latest live sessions from server"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-600' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void apiClient.fetchLessonRecordings().then((res) => setServerRecordings(res.recordings));
              setViewMode('replays');
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Film className="w-3.5 h-3.5 text-indigo-600" />
            <span>Recorded Replays ({mergedRecordings.length})</span>
          </button>

          {isWhiteboardAuthorizedForViewer && (
            <button
              type="button"
              onClick={() => setViewMode('whiteboard')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <PenTool className="w-3.5 h-3.5 text-emerald-600" />
              <span>Open Whiteboard</span>
            </button>
          )}
          {isStaff && (
            <>
              <button
                type="button"
                onClick={() => openCreateModal(true, 'staff_meeting')}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span>Staff Meeting</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateModal(true, 'parent_meeting')}
                className="flex items-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Users className="w-3.5 h-3.5 text-emerald-200" />
                <span>Parent Meeting</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateModal(false, 'class_lesson')}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                <span>Schedule</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateModal(true, 'class_lesson')}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Start Live Lesson</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Quick Join by Room Code Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs">
          <div className="font-bold text-slate-900">Have a Room Code from your Teacher?</div>
          <div className="text-slate-500">Enter the session code (e.g. RYN-ABC123) to join directly from laptop or phone.</div>
        </div>
        <form onSubmit={handleJoinByRoomCode} className="flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={roomCodeInput}
            onChange={(e) => {
              setRoomCodeInput(e.target.value);
              setRoomJoinError(null);
            }}
            placeholder="Room code (e.g. RYN-XXXXXX)"
            className="px-3 py-1.5 text-xs font-mono uppercase border border-slate-300 rounded-lg bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-48"
          />
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Join Room
          </button>
        </form>
      </div>

      {roomJoinError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs">
          {roomJoinError}
        </div>
      )}

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase font-semibold text-slate-500 tracking-wide">Live Now</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
              {liveCount}
            </div>
          </div>
          <Radio className="w-5 h-5 text-emerald-600" />
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase font-semibold text-slate-500 tracking-wide">Upcoming Scheduled</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-indigo-700 mt-1">
              {scheduledCount}
            </div>
          </div>
          <Calendar className="w-5 h-5 text-indigo-600" />
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase font-semibold text-slate-500 tracking-wide">Completed Sessions</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-800 mt-1">
              {endedCount}
            </div>
          </div>
          <Clock className="w-5 h-5 text-slate-500" />
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'live', 'scheduled', 'ended'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st === 'all'
                  ? `All (${allLessons.length})`
                  : st === 'live'
                  ? `Live (${liveCount})`
                  : st === 'scheduled'
                  ? `Scheduled (${scheduledCount})`
                  : `Ended (${endedCount})`}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isStaff && (
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Classes &amp; Meetings</option>
                {classes.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} ({c.section})
                  </option>
                ))}
              </select>
            )}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, host or code..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-52"
              />
            </div>
          </div>
        </div>

        {/* Meeting Type Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          {(
            userRole === 'student'
              ? (['all', 'class_lesson', 'all_school'] as const)
              : userRole === 'parent'
              ? (['all', 'parent_meeting', 'all_school'] as const)
              : (['all', 'class_lesson', 'staff_meeting', 'parent_meeting', 'all_school'] as const)
          ).map((mt) => (
            <button
              key={mt}
              type="button"
              onClick={() => setTypeFilter(mt)}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                typeFilter === mt
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {mt === 'all' ? 'All Audiences' : meetingTypeLabel(mt)}
            </button>
          ))}
        </div>
      </div>

      {/* Lesson List */}
      {filteredLessons.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
          <Video className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-slate-800">No Live Sessions or Meetings Found</div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {isStaff
              ? 'Click "Start Live Lesson", "Staff Meeting", or "Parent Meeting" to launch a live video room right now.'
              : 'No active or scheduled sessions match your filter. Tap Refresh or enter a Room Code above if your teacher just started a room.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {filteredLessons.map((lesson) => {
            const lessonAttendance = dbStore.getLiveLessonAttendance(lesson.lesson_id);
            const lessonJoinRequests = dbStore.getLiveLessonJoinRequests(lesson.lesson_id);
            const pendingJoinCount = lessonJoinRequests.filter((r) => r.status === 'pending').length;
            const myJoinRequest =
              userRole === 'student' && currentUser?.id
                ? dbStore.getLiveLessonJoinRequestForUser(lesson.lesson_id, currentUser.id)
                : undefined;
            const isLive = lesson.status === 'live';
            const isEnded = lesson.status === 'ended';
            const hostOfSession = isHostForLesson(lesson);
            const mType = lesson.meeting_type || 'class_lesson';
            const pupilRequiresApproval =
              userRole === 'student' && mType === 'class_lesson' && lesson.require_join_approval !== false;

            return (
              <div
                key={lesson.lesson_id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wide ${
                        isLive
                          ? 'text-emerald-700'
                          : isEnded
                          ? 'text-slate-500'
                          : 'text-indigo-700'
                      }`}
                    >
                      {isLive ? '● LIVE NOW' : isEnded ? 'ENDED' : 'SCHEDULED'}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                        mType === 'staff_meeting'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : mType === 'parent_meeting'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : mType === 'all_school'
                          ? 'bg-purple-50 text-purple-800 border-purple-200'
                          : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                      }`}
                    >
                      {meetingTypeLabel(mType)}
                    </span>
                    {mType === 'class_lesson' && lesson.require_join_approval !== false && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                        Join Request Required
                      </span>
                    )}
                    <h4 className="text-sm font-bold text-slate-900 truncate">{lesson.title}</h4>
                  </div>

                  <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-slate-800">{lesson.subject}</span>
                    <span>·</span>
                    <span>{lesson.class_name || (lesson.class_id === 0 ? 'All Classes' : `Class #${lesson.class_id}`)}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">
                      {lesson.scheduled_date} {lesson.start_time}
                    </span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{lesson.duration_minutes} min</span>
                    <span>·</span>
                    <span>Host: {lesson.teacher_name}</span>
                    <span>·</span>
                    <span>{providerLabel(lesson.provider)}</span>
                    <span>·</span>
                    <span className="font-mono text-slate-500">Code: {lesson.room_code}</span>
                  </div>

                  {lesson.notes && (
                    <p className="text-xs text-slate-500 line-clamp-2">{lesson.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {/* Host Join Requests Button */}
                  {hostOfSession && (lessonJoinRequests.length > 0 || lesson.require_join_approval !== false) && mType === 'class_lesson' && !isEnded && (
                    <button
                      type="button"
                      onClick={() => setRequestsLesson(lesson)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        pendingJoinCount > 0
                          ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <UserCheck className={`w-3.5 h-3.5 ${pendingJoinCount > 0 ? 'text-amber-600' : 'text-slate-500'}`} />
                      <span>Requests</span>
                      <span className={`font-mono tabular-nums px-1.5 rounded text-[11px] font-bold ${pendingJoinCount > 0 ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-600'}`}>
                        {pendingJoinCount}
                      </span>
                    </button>
                  )}

                  {/* Attendance Count */}
                  {isStaff && mType === 'class_lesson' && (
                    <button
                      type="button"
                      onClick={() => setAttendanceLesson(lesson)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5 text-indigo-600" />
                      <span className="font-mono tabular-nums">{lessonAttendance.length}</span>
                      <span>Joined</span>
                    </button>
                  )}

                  {/* Join / Go Live Actions */}
                  {hostOfSession ? (
                    <>
                      {isLive ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleEnterLesson(lesson, false)}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>{mType === 'class_lesson' ? 'Rejoin Classroom' : 'Rejoin Meeting'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEndLessonFromList(lesson.lesson_id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Square className="w-3.5 h-3.5" />
                            <span>End</span>
                          </button>
                        </>
                      ) : isEnded ? (
                        <button
                          type="button"
                          onClick={() => handleEnterLesson(lesson, true)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Restart</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleEnterLesson(lesson, true)}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Go Live &amp; Enter</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditModal(lesson)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                        title="Edit Session"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      {confirmDeleteId === lesson.lesson_id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteLesson(lesson.lesson_id)}
                            className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded text-slate-500 hover:text-slate-800 text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(lesson.lesson_id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete Session"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </>
                  ) : !isEnded ? (
                    pupilRequiresApproval ? (
                      myJoinRequest?.status === 'approved' ? (
                        lesson.provider === 'external_link' && lesson.external_url ? (
                          <a
                            href={lesson.external_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (studentProfile) {
                                dbStore.recordLiveLessonAttendance(lesson.lesson_id, studentProfile);
                                pushStateImmediate();
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Approved — Open Lesson Link</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleEnterLesson(lesson, false)}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approved — Enter Classroom</span>
                          </button>
                        )
                      ) : myJoinRequest?.status === 'pending' ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                            <Hourglass className="w-3.5 h-3.5 text-amber-600" />
                            <span>Request Pending Approval...</span>
                          </span>
                          {lesson.provider === 'built_in_webrtc' && (
                            <button
                              type="button"
                              onClick={() => setActiveRoomLesson(lesson)}
                              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              Enter Waiting Room
                            </button>
                          )}
                        </div>
                      ) : myJoinRequest?.status === 'rejected' ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                            <UserX className="w-3.5 h-3.5" />
                            <span>Request Declined</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRequestToJoinLesson(lesson, false)}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Request Again
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRequestToJoinLesson(lesson, lesson.provider === 'built_in_webrtc' && isLive)}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Request to Join Lesson</span>
                        </button>
                      )
                    ) : lesson.provider === 'external_link' && lesson.external_url ? (
                      <a
                        href={lesson.external_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (userRole === 'student' && studentProfile) {
                            dbStore.recordLiveLessonAttendance(lesson.lesson_id, studentProfile);
                            pushStateImmediate();
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold whitespace-nowrap shrink-0 ${
                          isLive ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-indigo-600 hover:bg-indigo-500'
                        }`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>
                          {isLive
                            ? mType === 'class_lesson'
                              ? 'Join Live Lesson'
                              : 'Join Live Meeting'
                            : 'Open Scheduled Link'}
                        </span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleEnterLesson(lesson, false)}
                        className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                          isLive ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-indigo-600 hover:bg-indigo-500'
                        }`}
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>
                          {isLive
                            ? mType === 'class_lesson'
                              ? 'Join Live Lesson'
                              : 'Join Live Meeting'
                            : 'Join Waiting Room'}
                        </span>
                      </button>
                    )
                  ) : (
                    <span className="text-xs font-medium text-slate-400">Session Completed</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Schedule / Instant Lesson Modal */}
      {showLessonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-8">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-bold">
                  {editingLessonId
                    ? 'Edit Live Video Lesson'
                    : launchImmediatelyAfterSave
                    ? 'Start Instant Live Video Lesson'
                    : 'Schedule Live Video Lesson'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowLessonModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLesson} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg">
                  {formError}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Session Audience / Meeting Type *</label>
                <select
                  value={formMeetingType}
                  onChange={(e) => {
                    const nextType = e.target.value as LiveMeetingType;
                    setFormMeetingType(nextType);
                    if (nextType === 'staff_meeting' || nextType === 'all_school') {
                      setFormClassId(0);
                    } else if (nextType === 'parent_meeting') {
                      setFormClassId(0);
                    } else if (formClassId === 0 && classes.length > 0) {
                      setFormClassId(classes[0].class_id);
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="class_lesson">Class Video Lesson (Teacher + Pupils)</option>
                  <option value="staff_meeting">Staff Meeting (Members of Staff)</option>
                  <option value="parent_meeting">Parent Meeting (Staff + Parents / Guardians)</option>
                  <option value="all_school">All-School Assembly (Staff, Pupils &amp; Parents)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {formMeetingType === 'class_lesson' ? 'Lesson Title *' : 'Meeting Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={
                    formMeetingType === 'staff_meeting'
                      ? 'e.g. Weekly Academic Staff Briefing'
                      : formMeetingType === 'parent_meeting'
                      ? 'e.g. Term 2 Parent-Teacher Consultation'
                      : 'e.g. Quadratic Equations — Paper 1 Walkthrough'
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {formMeetingType === 'class_lesson' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Subject *</label>
                      <select
                        value={formSubject}
                        onChange={(e) => setFormSubject(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {subjects.map((s) => (
                          <option key={s.id} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Customised Class *</label>
                      <select
                        required
                        value={formClassId}
                        onChange={(e) => setFormClassId(Number(e.target.value))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {classes.length === 0 && (
                          <option value={0}>No classes assigned</option>
                        )}
                        {classes.map((c) => (
                          <option key={c.class_id} value={c.class_id}>
                            {c.class_name} ({c.section})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {Number(formClassId) > 0 && (() => {
                    const selectedCls = classes.find((c) => Number(c.class_id) === Number(formClassId));
                    const enrolledCount = selectedCls
                      ? dbStore.getStudentsByClass(selectedCls.class_id).length
                      : 0;
                    return selectedCls ? (
                      <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-lg text-[11px] text-[#0F234E] flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Class Room Scope: <strong>{selectedCls.class_name} ({selectedCls.section})</strong> · {enrolledCount} enrolled pupil{enrolledCount === 1 ? '' : 's'}
                        </span>
                        <span className="font-semibold text-indigo-700">
                          Only pupils in this class can request &amp; join
                        </span>
                      </div>
                    ) : null;
                  })()}
                </div>
              ) : formMeetingType === 'parent_meeting' ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Parent Audience Scope</label>
                  <select
                    value={formClassId}
                    onChange={(e) => setFormClassId(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value={0}>All Parents &amp; Guardians</option>
                    {classes.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        Parents of {c.class_name} ({c.section})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
                  <strong>Audience:</strong>{' '}
                  {formMeetingType === 'staff_meeting'
                    ? 'All Teaching & Administrative Staff Members'
                    : 'Entire School (Staff, Pupils & Parents)'}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Time</label>
                  <input
                    type="time"
                    required
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Duration (mins)</label>
                  <input
                    type="number"
                    min={10}
                    max={240}
                    value={formDuration}
                    onChange={(e) => setFormDuration(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Classroom Video Mode</label>
                <select
                  value={formProvider}
                  onChange={(e) => setFormProvider(e.target.value as LiveLessonProvider)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="built_in_webrtc">Built-in RYN Video Classroom (Camera, Screen Share &amp; Chat)</option>
                  <option value="jitsi_meet">Embedded Jitsi Meet Classroom (Recommended for PHP/cPanel)</option>
                  <option value="external_link">External Meeting URL (Google Meet, Zoom, or Teams)</option>
                </select>
              </div>

              {formProvider === 'external_link' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Meeting URL *</label>
                  <input
                    type="url"
                    required
                    value={formExternalUrl}
                    onChange={(e) => setFormExternalUrl(e.target.value)}
                    placeholder="https://meet.google.com/... or https://zoom.us/j/..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono"
                  />
                </div>
              )}

              {formMeetingType === 'class_lesson' && (
                <label className="flex items-center gap-2 p-2.5 bg-indigo-50/70 border border-indigo-200 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRequireJoinApproval}
                    onChange={(e) => setFormRequireJoinApproval(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span className="font-semibold text-indigo-950">
                    Require teacher approval before pupils join this live lesson
                  </span>
                </label>
              )}

              {formProvider === 'built_in_webrtc' && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="font-semibold text-slate-800">Participant &amp; Whiteboard Permissions</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formAllowCam}
                        onChange={(e) => setFormAllowCam(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Allow participant cameras</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formAllowMic}
                        onChange={(e) => setFormAllowMic(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Allow participant microphones</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formAllowScreenShare}
                        onChange={(e) => setFormAllowScreenShare(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Allow participant screen sharing</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formAllowWhiteboardView}
                        onChange={(e) => setFormAllowWhiteboardView(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Authorize whiteboard view on join</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formAllowWhiteboard}
                        onChange={(e) => setFormAllowWhiteboard(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Allow pupils to draw on whiteboard</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formAllowChat}
                        onChange={(e) => setFormAllowChat(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Enable classroom chat</span>
                    </label>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Lesson Agenda / Instructions (Optional)</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Topics to cover, textbook pages, or preparation notes..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowLessonModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer"
                >
                  {editingLessonId
                    ? 'Save Changes'
                    : launchImmediatelyAfterSave
                    ? 'Go Live Now'
                    : 'Schedule Lesson'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attendance Modal */}
      {attendanceLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-8">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Live Lesson Attendance · {attendanceLesson.title}</h3>
                <p className="text-[11px] text-slate-300">
                  {attendanceLesson.class_name} · {attendanceRecords.length} of {attendanceClassStudents.length} pupils joined
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAttendanceLesson(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 max-h-[65vh] overflow-y-auto">
              {attendanceClassStudents.length === 0 && attendanceRecords.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No pupils enrolled in this class or no attendance logged yet.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                      <th className="py-2 px-3">Pupil</th>
                      <th className="py-2 px-3">Admission No</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Joined At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceClassStudents.map((stu) => {
                      const rec = attendanceRecords.find((r) => Number(r.student_id) === Number(stu.student_id));
                      return (
                        <tr key={stu.student_id}>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {stu.first_name} {stu.last_name}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{stu.admission_no}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`font-semibold ${
                                rec ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {rec ? 'Joined' : 'Not Joined'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">
                            {rec ? new Date(rec.joined_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                    {attendanceRecords
                      .filter((r) => !attendanceClassStudents.some((s) => Number(s.student_id) === Number(r.student_id)))
                      .map((r) => (
                        <tr key={r.attendance_key}>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{r.student_name}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{r.admission_no || '—'}</td>
                          <td className="py-2.5 px-3 font-semibold text-emerald-700">Joined</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">
                            {new Date(r.joined_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Joined: {joinedStudentIds.size}</span>
              </span>
              <button
                type="button"
                onClick={() => setAttendanceLesson(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pupil Join Requests Modal (Host) */}
      {requestsLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden my-8">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Pupil Join Requests · {requestsLesson.title}</h3>
                <p className="text-[11px] text-slate-300">
                  Approve or decline learners waiting to enter this live classroom
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequestsLesson(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 max-h-[60vh] overflow-y-auto space-y-2.5 text-xs">
              {(() => {
                const reqs = dbStore.getLiveLessonJoinRequests(requestsLesson.lesson_id);
                const pendingCount = reqs.filter((r) => r.status === 'pending').length;
                if (reqs.length === 0) {
                  return (
                    <div className="py-8 text-center text-slate-500">
                      No pupils have requested to join this lesson yet.
                    </div>
                  );
                }
                return (
                  <>
                    {pendingCount > 0 && (
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                        <span className="font-bold text-amber-800">{pendingCount} pending approval</span>
                        <button
                          type="button"
                          onClick={() => {
                            const n = dbStore.approveAllLiveLessonJoinRequests(requestsLesson.lesson_id, displayName);
                            pushStateImmediate();
                            showToast(`Approved ${n} pupil join request(s).`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                        >
                          Approve All Pending
                        </button>
                      </div>
                    )}
                    {reqs.map((r) => (
                      <div
                        key={r.request_key || r.request_id || `${r.lesson_id}-${r.user_id}`}
                        className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">
                            {r.requester_name || r.student_name || `Learner #${r.user_id}`}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2">
                            {r.admission_no && <span className="font-mono">{r.admission_no}</span>}
                            <span>Requested: {new Date(r.requested_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {r.status === 'pending' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.reviewLiveLessonJoinRequest(requestsLesson.lesson_id, r.user_id, 'approved', displayName, {
                                    student_id: r.student_id,
                                    student_name: r.requester_name || r.student_name,
                                    admission_no: r.admission_no,
                                    class_id: r.class_id,
                                  });
                                  pushStateImmediate();
                                }}
                                className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.reviewLiveLessonJoinRequest(requestsLesson.lesson_id, r.user_id, 'rejected', displayName, {
                                    student_id: r.student_id,
                                    student_name: r.requester_name || r.student_name,
                                    admission_no: r.admission_no,
                                    class_id: r.class_id,
                                  });
                                  pushStateImmediate();
                                }}
                                className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold cursor-pointer"
                              >
                                Decline
                              </button>
                            </>
                          ) : (
                            <span
                              className={`px-2.5 py-1 rounded font-bold uppercase text-[10px] ${
                                r.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {r.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </>
                );
              })()}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setRequestsLesson(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Classroom View */}
      {activeRoomLesson && (() => {
        const syncedRoomLesson =
          allLessons.find((l) => l.lesson_id === activeRoomLesson.lesson_id) || activeRoomLesson;
        return (
          <LazyModuleBoundary name="Live Classroom Room" modal>
            <LiveClassroomRoom
              lesson={syncedRoomLesson}
              displayName={displayName}
              userRole={currentUser?.role || userRole}
              isHost={isHostForLesson(syncedRoomLesson)}
              onClose={() => setActiveRoomLesson(null)}
              onLessonEnded={() => {
                pushStateImmediate();
                showToast('Live session has ended.');
              }}
            />
          </LazyModuleBoundary>
        );
      })()}
    </div>
  );
};
