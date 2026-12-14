import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  Edit2,
  Printer,
  Sparkles,
  UserCheck,
  CheckCircle2,
  Coffee,
  UtensilsCrossed,
  SlidersHorizontal,
  RotateCcw,
  X,
  AlertTriangle,
  Wand2,
  Users,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import {
  PtmSlot,
  SchoolClass,
  Teacher,
  TimetableEntry,
  SubjectDefinition,
  TimetablePeriodSlot,
  TimetableSlotType,
} from '../../types';
import { TimetableConflict } from '../../utils/timetableSolver';
import { AdminPasswordConfirmModal } from '../modals/AdminPasswordConfirmModal';

interface TimetableManagementModuleProps {
  userRole?: 'admin' | 'teacher' | 'student' | 'parent';
  defaultClassId?: number;
  lockClassSelection?: boolean;
}

export const TimetableManagementModule: React.FC<TimetableManagementModuleProps> = ({
  userRole = 'admin',
  defaultClassId,
  lockClassSelection = false,
}) => {
  const { currentUser, teacherProfile } = useAuth();
  const getScopedClasses = () =>
    userRole === 'teacher'
      ? teacherProfile
        ? dbStore.getTeacherClasses(teacherProfile.teacher_id)
        : []
      : dbStore.getClasses();

  const [classes, setClasses] = useState<SchoolClass[]>(getScopedClasses);
  const [teachers, setTeachers] = useState<Teacher[]>(dbStore.getTeachers());
  const [subjects, setSubjects] = useState<SubjectDefinition[]>(dbStore.getSubjects());
  const [selectedClassId, setSelectedClassId] = useState<number>(() => {
    const initial = getScopedClasses();
    if (defaultClassId && initial.some((c) => c.class_id === defaultClassId)) return defaultClassId;
    return initial[0]?.class_id || 0;
  });
  const [timetableEntries, setTimetableEntries] = useState<TimetableEntry[]>([]);
  const [periodSlots, setPeriodSlots] = useState<TimetablePeriodSlot[]>(() =>
    dbStore.getTimetableSlots(defaultClassId || getScopedClasses()[0]?.class_id || 1)
  );
  const [notification, setNotification] = useState<string | null>(null);

  // Modal State: Create / Edit Scheduled Entry
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [formDay, setFormDay] = useState<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday'>('Monday');
  const [formPeriod, setFormPeriod] = useState<number>(1);
  const [formStartTime, setFormStartTime] = useState('08:00');
  const [formEndTime, setFormEndTime] = useState('08:45');
  const [formSubject, setFormSubject] = useState('');
  const [formSlotType, setFormSlotType] = useState<TimetableSlotType>('lesson');
  const [formTeacherId, setFormTeacherId] = useState<number | ''>('');
  const [formRoom, setFormRoom] = useState('Room 101');

  // Modal State: Manage Periods / Break & Lunch Slots
  const [isManagePeriodsOpen, setIsManagePeriodsOpen] = useState(false);
  const [slotScope, setSlotScope] = useState<'school' | 'class'>('school');
  const [newSlotType, setNewSlotType] = useState<TimetableSlotType>('lesson');
  const [newSlotLabel, setNewSlotLabel] = useState('');
  const [newSlotStart, setNewSlotStart] = useState('14:45');
  const [newSlotEnd, setNewSlotEnd] = useState('15:30');
  const [editingSlotPeriod, setEditingSlotPeriod] = useState<number | null>(null);
  const [editSlotDraft, setEditSlotDraft] = useState<{ label: string; start: string; end: string; slot_type: TimetableSlotType }>({
    label: '',
    start: '08:00',
    end: '08:45',
    slot_type: 'lesson',
  });
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => void;
  } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [conflicts, setConflicts] = useState<TimetableConflict[]>([]);
  const [ptmSlots, setPtmSlots] = useState<PtmSlot[]>(() => dbStore.getPtmSlots());
  const [showPtmScheduler, setShowPtmScheduler] = useState(false);
  const [ptmDate, setPtmDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [ptmStart, setPtmStart] = useState('14:00');
  const [ptmEnd, setPtmEnd] = useState('14:30');
  const [ptmLocation, setPtmLocation] = useState('Main Staffroom / Hall');
  const [ptmTeacherId, setPtmTeacherId] = useState<string>('');

  const canEdit =
    userRole === 'admin' ||
    (userRole === 'teacher' && dbStore.isUserAuthorized(currentUser, 'can_manage_timetable'));

  const daysOfWeek: ('Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday')[] = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
  ];

  useEffect(() => {
    if (defaultClassId !== undefined && defaultClassId !== null) {
      if (classes.length === 0 || classes.some((c) => c.class_id === defaultClassId)) {
        setSelectedClassId(defaultClassId);
      }
    }
  }, [defaultClassId, classes]);

  const refreshTimetable = () => {
    const nextClasses = getScopedClasses();
    setClasses(nextClasses);
    const activeCid =
      nextClasses.length > 0 && !nextClasses.some((c) => c.class_id === selectedClassId)
        ? nextClasses[0].class_id
        : selectedClassId;
    if (activeCid !== selectedClassId) {
      setSelectedClassId(activeCid);
    }
    setTeachers(dbStore.getTeachers());
    setSubjects(dbStore.getSubjects());
    setTimetableEntries(activeCid ? dbStore.getTimetable(activeCid) : []);
    setPeriodSlots(dbStore.getTimetableSlots(activeCid || 1));
    setConflicts(dbStore.getTimetableConflicts());
    setPtmSlots(dbStore.getPtmSlots());
  };

  useEffect(() => {
    refreshTimetable();
    const unsub = dbStore.subscribe(refreshTimetable);
    return () => unsub();
  }, [selectedClassId, userRole, teacherProfile?.teacher_id]);

  const selectedClass = classes.find((c) => c.class_id === selectedClassId) || classes[0];

  const handleAutoScheduleConflictFree = () => {
    if (!selectedClassId) return;
    const res = dbStore.autoScheduleTimetableForClass(selectedClassId);
    refreshTimetable();
    notify(
      `Conflict-free scheduler placed ${res.scheduledCount} lesson(s)${
        res.unplacedCount > 0 ? ` (${res.unplacedCount} slot(s) skipped to avoid teacher clashes)` : ''
      }.`
    );
  };

  const handleCreatePtmSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTeacher =
      teachers.find((t) => Number(t.teacher_id) === Number(ptmTeacherId)) ||
      teacherProfile ||
      teachers[0];
    if (!resolvedTeacher) return;
    dbStore.createPtmSlot({
      teacher_id: resolvedTeacher.teacher_id,
      teacher_name: `${resolvedTeacher.first_name} ${resolvedTeacher.last_name}`.trim(),
      date: ptmDate,
      start_time: ptmStart,
      end_time: ptmEnd,
      venue: ptmLocation.trim() || 'Main Staffroom',
    });
    refreshTimetable();
    notify(`Created PTM consultation slot for ${resolvedTeacher.first_name} ${resolvedTeacher.last_name} on ${ptmDate}.`);
  };

  const notify = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3200);
  };

  const handleOpenAdd = (
    day?: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday',
    period?: number
  ) => {
    setEditingEntry(null);
    setFormDay(day || 'Monday');
    const firstLessonSlot = periodSlots.find((s) => s.slot_type === 'lesson') || periodSlots[0];
    const targetPeriod = period ?? firstLessonSlot?.period ?? 1;
    setFormPeriod(targetPeriod);
    const pInfo = periodSlots.find((p) => p.period === targetPeriod);
    if (pInfo) {
      setFormStartTime(pInfo.start);
      setFormEndTime(pInfo.end);
      setFormSlotType(pInfo.slot_type);
      if (pInfo.slot_type === 'break') {
        setFormSubject(pInfo.label.toUpperCase() || 'MORNING BREAK');
      } else if (pInfo.slot_type === 'lunch') {
        setFormSubject(pInfo.label.toUpperCase() || 'LUNCH BREAK');
      } else {
        const classSubs = dbStore.getClassSubjects(selectedClassId);
        setFormSubject(classSubs[0]?.name || 'MATHEMATICS');
      }
    } else {
      const classSubs = dbStore.getClassSubjects(selectedClassId);
      setFormSubject(classSubs[0]?.name || 'MATHEMATICS');
      setFormSlotType('lesson');
    }
    const compatible = selectedClass
      ? teachers.filter((t) => {
          const div = String(t.section_division || '').toUpperCase().trim();
          return div === 'ALL' || div === dbStore.getClassDivision(selectedClass);
        })
      : teachers;
    setFormTeacherId(compatible[0]?.teacher_id || '');
    setFormRoom(selectedClass?.room_number || 'Room 101');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setFormDay(entry.day_of_week);
    setFormPeriod(entry.period_number);
    setFormStartTime(entry.start_time);
    setFormEndTime(entry.end_time);
    setFormSubject(entry.subject);
    const matchingSlot = periodSlots.find((p) => p.period === entry.period_number);
    setFormSlotType(entry.slot_type || matchingSlot?.slot_type || 'lesson');
    setFormTeacherId(entry.teacher_id || '');
    setFormRoom(entry.room || selectedClass?.room_number || 'Room 101');
    setIsModalOpen(true);
  };

  const handleSavePeriod = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSubject =
      formSlotType === 'break'
        ? formSubject.trim() || 'SHORT BREAK'
        : formSlotType === 'lunch'
        ? formSubject.trim() || 'LUNCH BREAK'
        : formSubject.trim();
    if (!resolvedSubject) return;

    const teacher = teachers.find((t) => t.teacher_id === Number(formTeacherId));
    const teacherName =
      formSlotType === 'lesson'
        ? teacher
          ? `${teacher.first_name} ${teacher.last_name}`
          : 'Faculty'
        : 'Supervision / Break';

    if (editingEntry) {
      dbStore.updateTimetableEntry(editingEntry.timetable_id, {
        day_of_week: formDay,
        period_number: Number(formPeriod),
        start_time: formStartTime,
        end_time: formEndTime,
        subject: resolvedSubject.toUpperCase(),
        slot_type: formSlotType,
        teacher_id: formSlotType === 'lesson' && formTeacherId ? Number(formTeacherId) : undefined,
        teacher_name: teacherName,
        room: formSlotType === 'lesson' ? formRoom : formSlotType === 'lunch' ? 'Dining Hall' : 'Courtyard',
      });
      notify(`Updated slot: ${resolvedSubject.toUpperCase()} on ${formDay}.`);
    } else {
      dbStore.addTimetableEntry({
        class_id: selectedClassId,
        day_of_week: formDay,
        period_number: Number(formPeriod),
        start_time: formStartTime,
        end_time: formEndTime,
        subject: resolvedSubject.toUpperCase(),
        slot_type: formSlotType,
        teacher_id: formSlotType === 'lesson' && formTeacherId ? Number(formTeacherId) : undefined,
        teacher_name: teacherName,
        room: formSlotType === 'lesson' ? formRoom : formSlotType === 'lunch' ? 'Dining Hall' : 'Courtyard',
      });
      notify(`Added ${formSlotType} slot: ${resolvedSubject.toUpperCase()} on ${formDay}.`);
    }

    setIsModalOpen(false);
    refreshTimetable();
  };

  const handleDeleteEntry = (id: number) => {
    setConfirmDialog({
      title: 'Remove Timetable Entry',
      message: 'Remove this scheduled item from the timetable?',
      confirmLabel: 'Remove Entry',
      onConfirm: () => {
        dbStore.deleteTimetableEntry(id);
        refreshTimetable();
        notify('Timetable entry removed.');
      },
    });
  };

  const handleAddPeriodSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlotStart || !newSlotEnd) return;
    const defaultLabel =
      newSlotType === 'lunch'
        ? 'Lunch Break'
        : newSlotType === 'break'
        ? 'Short Break'
        : `Period ${periodSlots.filter((s) => s.slot_type === 'lesson').length + 1}`;
    const targetClassId = slotScope === 'class' ? selectedClassId : undefined;
    dbStore.addTimetableSlot(
      {
        label: newSlotLabel.trim() || defaultLabel,
        start: newSlotStart,
        end: newSlotEnd,
        slot_type: newSlotType,
      },
      targetClassId
    );
    setNewSlotLabel('');
    refreshTimetable();
    notify(`Added ${newSlotType} column (${newSlotStart} – ${newSlotEnd}).`);
  };

  const handleRemovePeriodSlot = (slot: TimetablePeriodSlot) => {
    const affectedCount = timetableEntries.filter((t) => Number(t.period_number) === Number(slot.period)).length;
    const msg =
      affectedCount > 0
        ? `Remove "${slot.label}" (${slot.start} – ${slot.end})? This will also clear ${affectedCount} scheduled cell(s) in this period.`
        : `Remove "${slot.label}" (${slot.start} – ${slot.end}) column from the timetable?`;
    setConfirmDialog({
      title: 'Remove Period Column',
      message: msg,
      confirmLabel: 'Remove Period',
      onConfirm: () => {
        const targetClassId = slotScope === 'class' ? selectedClassId : undefined;
        dbStore.removeTimetableSlot(slot.period, targetClassId);
        refreshTimetable();
        notify(`Removed "${slot.label}" from timetable periods.`);
      },
    });
  };

  const handleSaveSlotEdit = (period: number) => {
    const targetClassId = slotScope === 'class' ? selectedClassId : undefined;
    const nextSlots = periodSlots.map((s) =>
      s.period === period
        ? {
            ...s,
            label: editSlotDraft.label.trim() || s.label,
            start: editSlotDraft.start,
            end: editSlotDraft.end,
            slot_type: editSlotDraft.slot_type,
          }
        : s
    );
    dbStore.saveTimetableSlots(nextSlots, targetClassId);
    setEditingSlotPeriod(null);
    refreshTimetable();
    notify('Period slot updated.');
  };

  const handleResetDefaultSlots = () => {
    setPendingConfirm({
      title: 'Restore Default Timetable Periods',
      description:
        'Restore the default 7 teaching periods plus Morning Break and Lunch Break? Existing custom period timings will be replaced.',
      confirmLabel: 'Restore Default Periods',
      action: () => {
        dbStore.resetTimetableSlots(slotScope === 'class' ? selectedClassId : undefined);
        refreshTimetable();
        notify('Default periods, Break, and Lunch slots restored.');
      },
    });
  };

  const handleGenerateStandardSchedule = () => {
    if (timetableEntries.length > 0) {
      setPendingConfirm({
        title: `Regenerate Weekly Timetable (${selectedClass?.class_name || 'Class'})`,
        description: `This will replace the current scheduled lessons for ${selectedClass?.class_name} across all configured lesson periods (keeping Break and Lunch slots intact).`,
        confirmLabel: 'Regenerate Timetable',
        action: () => {
          dbStore.generateStandardTimetable(selectedClassId);
          refreshTimetable();
          notify(`Generated weekly timetable for ${selectedClass?.class_name} (${selectedClass?.section}).`);
        },
      });
      return;
    }

    dbStore.generateStandardTimetable(selectedClassId);
    refreshTimetable();
    notify(`Generated weekly timetable for ${selectedClass?.class_name} (${selectedClass?.section}).`);
  };

  const getEntry = (day: string, periodNumber: number) => {
    return timetableEntries.find(
      (e) => e.day_of_week === day && Number(e.period_number) === Number(periodNumber)
    );
  };

  const getSubjectColor = (subjectName: string, slotType?: TimetableSlotType) => {
    const s = subjectName.toUpperCase();
    if (slotType === 'lunch' || s.includes('LUNCH')) return 'bg-emerald-50 border-emerald-200 text-emerald-950';
    if (slotType === 'break' || s.includes('BREAK') || s.includes('RECESS'))
      return 'bg-amber-50 border-amber-200 text-amber-950';
    if (s.includes('MATH')) return 'bg-blue-50 border-blue-200 text-blue-900';
    if (s.includes('PHYSIC') || s.includes('CHEM') || s.includes('BIO') || s.includes('SCI'))
      return 'bg-emerald-50 border-emerald-200 text-emerald-900';
    if (s.includes('ENG') || s.includes('LIT')) return 'bg-purple-50 border-purple-200 text-purple-900';
    if (s.includes('HIST') || s.includes('GEO') || s.includes('CIVIC'))
      return 'bg-amber-50 border-amber-200 text-amber-900';
    if (s.includes('COMP') || s.includes('TECH')) return 'bg-cyan-50 border-cyan-200 text-cyan-900';
    if (s.includes('ART') || s.includes('MUSIC')) return 'bg-pink-50 border-pink-200 text-pink-900';
    if (s.includes('PE') || s.includes('SPORT') || s.includes('PHYSICAL'))
      return 'bg-orange-50 border-orange-200 text-orange-900';
    return 'bg-slate-50 border-slate-200 text-slate-900';
  };

  const lessonCount = periodSlots.filter((s) => s.slot_type === 'lesson').length;
  const breakLunchCount = periodSlots.filter((s) => s.slot_type === 'break' || s.slot_type === 'lunch').length;

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="p-5 bg-white rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-indigo-600" />
              <span>Weekly Timetable &amp; Period Schedule</span>
            </h2>
            <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-mono tabular-nums font-semibold rounded">
              {lessonCount} Lessons · {breakLunchCount} Break/Lunch
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {canEdit
              ? 'Schedule subjects across weekdays, add or remove lesson periods, and configure Break & Lunch slots.'
              : 'Weekly class lesson timetable including morning break and lunch intervals.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => {
                  setSlotScope(dbStore.getSystemInfo()?.class_timetable_slots?.[selectedClassId] ? 'class' : 'school');
                  setIsManagePeriodsOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-700" />
                <span>Manage Periods, Break &amp; Lunch</span>
              </button>

              <button
                type="button"
                onClick={handleGenerateStandardSchedule}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Automatically populate lesson periods for class based on assigned curriculum"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>Auto-Fill Lessons</span>
              </button>

              <button
                type="button"
                onClick={handleAutoScheduleConflictFree}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Automatically assign subjects without overlapping teacher or room schedules"
              >
                <Wand2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>Auto-Schedule Conflict-Free</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPtmScheduler((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                <span>PTM Slots ({ptmSlots.length})</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenAdd()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Lesson / Slot</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-slate-600" />
            <span>Print Timetable</span>
          </button>
        </div>
      </div>

      {conflicts.length > 0 && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-900 rounded-xl text-xs space-y-1.5">
          <div className="font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Timetable Clash Detector: {conflicts.length} scheduling conflict(s) detected across classes</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-rose-800">
            {conflicts.slice(0, 4).map((c, idx) => (
              <li key={idx}>
                {c.day_of_week} Period {c.period_number}: {c.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {showPtmScheduler && (userRole === 'admin' || userRole === 'teacher') && (
        <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Parent-Teacher Consultation (PTM) Slot Scheduler</h3>
              <p className="text-[11px] text-slate-500">
                Publish consultation windows that parents can book directly from their portal.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPtmScheduler(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleCreatePtmSlot} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Teacher</label>
              <select
                value={ptmTeacherId || String(teacherProfile?.teacher_id || teachers[0]?.teacher_id || '')}
                onChange={(e) => setPtmTeacherId(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {teachers.map((t) => (
                  <option key={t.teacher_id} value={t.teacher_id}>
                    {t.first_name} {t.last_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={ptmDate}
                onChange={(e) => setPtmDate(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Start – End</label>
              <div className="flex gap-1">
                <input
                  type="time"
                  required
                  value={ptmStart}
                  onChange={(e) => setPtmStart(e.target.value)}
                  className="w-1/2 px-2 py-2 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="time"
                  required
                  value={ptmEnd}
                  onChange={(e) => setPtmEnd(e.target.value)}
                  className="w-1/2 px-2 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Venue / Link</label>
              <input
                type="text"
                value={ptmLocation}
                onChange={(e) => setPtmLocation(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer"
            >
              Publish PTM Slot
            </button>
          </form>
          {ptmSlots.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
              {ptmSlots.slice(0, 9).map((slot) => (
                <div key={slot.slot_id} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{slot.teacher_name}</div>
                    <div className="font-mono text-[11px] text-slate-600">
                      {slot.date} · {slot.start_time}–{slot.end_time}
                    </div>
                    <div className="text-[11px] text-slate-500">{slot.venue || 'Main Hall'}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      slot.status === 'booked'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-indigo-100 text-indigo-800'
                    }`}
                  >
                    {slot.status === 'booked' ? `Booked (${slot.booked_by_parent_name || 'Parent'})` : 'Open'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {notification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Class Selector & Summary Bar */}
      <div className="p-4 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <label className="font-bold text-slate-700 whitespace-nowrap">Class Schedule:</label>
          {lockClassSelection ? (
            <span className="px-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-900 font-bold">
              {selectedClass?.class_name} · {selectedClass?.section}
            </span>
          ) : (
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(Number(e.target.value))}
              className="px-3 py-1.5 border border-slate-300 rounded-lg bg-slate-50 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {classes.map((c) => (
                <option key={c.class_id} value={c.class_id}>
                  {c.class_name} · {c.section} ({c.room_number || 'Room 101'} &ndash; {c.section_division || 'General'})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-500 text-[11px]">
          <div>
            Room: <strong className="text-slate-800">{selectedClass?.room_number || 'Room 101'}</strong>
          </div>
          <div>
            Class Teacher:{' '}
            <strong className="text-slate-800">
              {selectedClass?.class_teacher_name || 'Assigned Faculty'}
            </strong>
          </div>
          <div>
            Scheduled Lessons: <strong className="font-mono tabular-nums text-indigo-600">{timetableEntries.length}</strong>
          </div>
        </div>
      </div>

      {/* Timetable Grid View */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3 w-28 text-center bg-slate-100/80 border-r border-slate-200">
                  Day / Time
                </th>
                {periodSlots.map((p) => {
                  const isBreak = p.slot_type === 'break';
                  const isLunch = p.slot_type === 'lunch';
                  return (
                    <th
                      key={p.period}
                      className={`py-2.5 px-2.5 text-center border-r border-slate-200/80 group relative ${
                        isLunch
                          ? 'bg-emerald-50/70 text-emerald-900 min-w-[105px]'
                          : isBreak
                          ? 'bg-amber-50/70 text-amber-900 min-w-[105px]'
                          : 'min-w-[130px]'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 font-bold">
                        {isBreak && <Coffee className="w-3 h-3 text-amber-600 shrink-0" />}
                        {isLunch && <UtensilsCrossed className="w-3 h-3 text-emerald-600 shrink-0" />}
                        <span>{p.label}</span>
                      </div>
                      <div className="font-mono tabular-nums text-[9px] text-slate-500 font-normal mt-0.5">
                        {p.start} - {p.end}
                      </div>
                      {canEdit && periodSlots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePeriodSlot(p)}
                          title={`Remove ${p.label} column`}
                          className="absolute top-1 right-1 p-1 rounded text-slate-300 hover:text-rose-600 hover:bg-rose-50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {daysOfWeek.map((day) => (
                <tr key={day} className="hover:bg-slate-50/40 transition-colors">
                  <td className="py-3 px-3 font-bold text-slate-900 bg-slate-50/70 border-r border-slate-200 text-center">
                    {day}
                  </td>
                  {periodSlots.map((p) => {
                    const entry = getEntry(day, p.period);
                    const isBreakOrLunchSlot = p.slot_type === 'break' || p.slot_type === 'lunch';
                    const cellConflict = entry
                      ? conflicts.find((c) => c.entry_ids.includes(entry.timetable_id))
                      : undefined;

                    return (
                      <td
                        key={`${day}_${p.period}`}
                        className={`py-2 px-2 border-r border-slate-100 align-top h-24 group relative ${
                          p.slot_type === 'lunch'
                            ? 'bg-emerald-50/20'
                            : p.slot_type === 'break'
                            ? 'bg-amber-50/20'
                            : ''
                        }`}
                      >
                        {entry ? (
                          <div
                            className={`h-full p-2.5 rounded-lg border flex flex-col justify-between transition-shadow hover:shadow-xs ${
                              cellConflict
                                ? 'bg-rose-50 border-rose-400 text-rose-950 ring-1 ring-rose-400'
                                : getSubjectColor(entry.subject, entry.slot_type || p.slot_type)
                            }`}
                            title={cellConflict ? cellConflict.message : entry.subject}
                          >
                            <div>
                              <div className="font-bold text-xs leading-snug break-words flex items-center gap-1" title={entry.subject}>
                                {cellConflict && <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />}
                                <span>{entry.subject}</span>
                              </div>
                              <div className="text-[10px] text-slate-600 truncate mt-0.5 flex items-center gap-1">
                                <UserCheck className="w-3 h-3 shrink-0 text-slate-400" />
                                <span>{entry.teacher_name || 'Faculty'}</span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[9px] text-slate-500 font-mono pt-1 border-t border-slate-200/50 mt-1">
                              <span>{entry.room || 'Room 101'}</span>
                              {canEdit && (
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(entry)}
                                    className="p-0.5 text-slate-600 hover:text-indigo-600 cursor-pointer"
                                    title="Edit Slot"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteEntry(entry.timetable_id)}
                                    className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                                    title="Remove Entry"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        ) : isBreakOrLunchSlot ? (
                          <div
                            className={`h-full rounded-lg border flex flex-col items-center justify-center p-2 text-center ${
                              p.slot_type === 'lunch'
                                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                                : 'bg-amber-50/80 border-amber-200 text-amber-900'
                            }`}
                          >
                            {p.slot_type === 'lunch' ? (
                              <UtensilsCrossed className="w-4 h-4 text-emerald-600 mb-1" />
                            ) : (
                              <Coffee className="w-4 h-4 text-amber-600 mb-1" />
                            )}
                            <span className="text-[10px] font-bold uppercase tracking-wide leading-tight">
                              {p.label}
                            </span>
                            <span className="text-[9px] font-mono tabular-nums opacity-75 mt-0.5">
                              {p.start}–{p.end}
                            </span>
                          </div>
                        ) : (
                          <div className="h-full border border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center p-2 text-slate-300 hover:border-indigo-300 hover:bg-indigo-50/20 transition-all">
                            {canEdit ? (
                              <button
                                type="button"
                                onClick={() => handleOpenAdd(day, p.period)}
                                className="w-full h-full flex flex-col items-center justify-center text-slate-400 hover:text-indigo-600 cursor-pointer"
                                title={`Add lesson on ${day} ${p.label}`}
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span className="text-[9px] mt-0.5 font-medium">Add</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-300 italic">Free</span>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MANAGE PERIODS / BREAK & LUNCH MODAL */}
      {isManagePeriodsOpen && canEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-2xl my-8 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-indigo-600" />
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    Configure Timetable Periods, Break &amp; Lunch Slots
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Add new teaching periods, insert Break or Lunch intervals, or remove periods.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsManagePeriodsOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs max-h-[75vh] overflow-y-auto">
              {/* Scope Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="font-semibold text-slate-700">Apply Period Changes To:</div>
                <div className="inline-flex rounded-lg bg-slate-200/70 p-1">
                  <button
                    type="button"
                    onClick={() => setSlotScope('school')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      slotScope === 'school' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    All Classes (School-Wide)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlotScope('class')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      slotScope === 'class' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {selectedClass?.class_name} {selectedClass?.section} Only
                  </button>
                </div>
              </div>

              {/* Add New Slot Form */}
              <form onSubmit={handleAddPeriodSlot} className="p-4 bg-indigo-50/50 border border-indigo-200 rounded-xl space-y-3">
                <div className="font-bold text-indigo-950">Add New Timetable Column / Slot</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Slot Type</label>
                    <select
                      value={newSlotType}
                      onChange={(e) => {
                        const val = e.target.value as TimetableSlotType;
                        setNewSlotType(val);
                        if (val === 'break' && !newSlotLabel) setNewSlotLabel('Morning Break');
                        if (val === 'lunch' && !newSlotLabel) setNewSlotLabel('Lunch Break');
                      }}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-semibold"
                    >
                      <option value="lesson">Teaching Period</option>
                      <option value="break">Short Break</option>
                      <option value="lunch">Lunch Break</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Label</label>
                    <input
                      type="text"
                      value={newSlotLabel}
                      onChange={(e) => setNewSlotLabel(e.target.value)}
                      placeholder={
                        newSlotType === 'lunch'
                          ? 'Lunch Break'
                          : newSlotType === 'break'
                          ? 'Morning Break'
                          : `Period ${periodSlots.filter((s) => s.slot_type === 'lesson').length + 1}`
                      }
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Start Time</label>
                    <input
                      type="time"
                      required
                      value={newSlotStart}
                      onChange={(e) => setNewSlotStart(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">End Time</label>
                    <input
                      type="time"
                      required
                      value={newSlotEnd}
                      onChange={(e) => setNewSlotEnd(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-mono text-slate-900"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add {newSlotType === 'lesson' ? 'Period' : newSlotType === 'break' ? 'Break Slot' : 'Lunch Slot'}</span>
                  </button>
                </div>
              </form>

              {/* Existing Slots List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Active Daily Columns ({periodSlots.length})</span>
                  <button
                    type="button"
                    onClick={handleResetDefaultSlots}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-indigo-600 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset to Default</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {periodSlots.map((slot) => {
                    const isEditingThis = editingSlotPeriod === slot.period;
                    return (
                      <div key={slot.period} className="p-3 bg-white flex flex-wrap items-center justify-between gap-2">
                        {isEditingThis ? (
                          <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2">
                            <select
                              value={editSlotDraft.slot_type}
                              onChange={(e) => setEditSlotDraft({ ...editSlotDraft, slot_type: e.target.value as TimetableSlotType })}
                              className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold"
                            >
                              <option value="lesson">Lesson</option>
                              <option value="break">Break</option>
                              <option value="lunch">Lunch</option>
                            </select>
                            <input
                              type="text"
                              value={editSlotDraft.label}
                              onChange={(e) => setEditSlotDraft({ ...editSlotDraft, label: e.target.value })}
                              className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold"
                            />
                            <input
                              type="time"
                              value={editSlotDraft.start}
                              onChange={(e) => setEditSlotDraft({ ...editSlotDraft, start: e.target.value })}
                              className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-mono"
                            />
                            <input
                              type="time"
                              value={editSlotDraft.end}
                              onChange={(e) => setEditSlotDraft({ ...editSlotDraft, end: e.target.value })}
                              className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-mono"
                            />
                          </div>
                        ) : (
                          <div className="flex items-center gap-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                slot.slot_type === 'lunch'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : slot.slot_type === 'break'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-indigo-100 text-indigo-900'
                              }`}
                            >
                              {slot.slot_type}
                            </span>
                            <div>
                              <div className="font-bold text-slate-900">{slot.label}</div>
                              <div className="text-[11px] font-mono tabular-nums text-slate-500">
                                {slot.start} – {slot.end}
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5">
                          {isEditingThis ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSaveSlotEdit(slot.period)}
                                className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSlotPeriod(null)}
                                className="px-2.5 py-1 border border-slate-200 text-slate-600 rounded-lg font-semibold text-[11px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSlotPeriod(slot.period);
                                  setEditSlotDraft({
                                    label: slot.label,
                                    start: slot.start,
                                    end: slot.end,
                                    slot_type: slot.slot_type,
                                  });
                                }}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer"
                                title="Edit Period"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={periodSlots.length <= 1}
                                onClick={() => handleRemovePeriodSlot(slot)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 rounded-lg cursor-pointer"
                                title="Remove Period Column"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setIsManagePeriodsOpen(false)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Lesson or Slot Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-md my-8 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  {editingEntry ? 'Edit Scheduled Slot' : 'Add Scheduled Period / Slot'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePeriod} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Weekday *</label>
                  <select
                    value={formDay}
                    onChange={(e) => setFormDay(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {daysOfWeek.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Period Slot *</label>
                  <select
                    value={formPeriod}
                    onChange={(e) => {
                      const pNum = Number(e.target.value);
                      setFormPeriod(pNum);
                      const std = periodSlots.find((p) => p.period === pNum);
                      if (std) {
                        setFormStartTime(std.start);
                        setFormEndTime(std.end);
                        setFormSlotType(std.slot_type);
                        if (std.slot_type === 'break') setFormSubject(std.label.toUpperCase());
                        if (std.slot_type === 'lunch') setFormSubject(std.label.toUpperCase());
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {periodSlots.map((p) => (
                      <option key={p.period} value={p.period}>
                        {p.label} ({p.start} - {p.end})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Slot Type</label>
                  <select
                    value={formSlotType}
                    onChange={(e) => {
                      const nextType = e.target.value as TimetableSlotType;
                      setFormSlotType(nextType);
                      if (nextType === 'break') setFormSubject('SHORT BREAK');
                      if (nextType === 'lunch') setFormSubject('LUNCH BREAK');
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="lesson">Lesson</option>
                    <option value="break">Break</option>
                    <option value="lunch">Lunch</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Time</label>
                  <input
                    type="time"
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">End Time</label>
                  <input
                    type="time"
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {formSlotType === 'lesson' ? (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Subject Curriculum * ({selectedClass ? `${dbStore.getClassDivision(selectedClass)} Only` : 'All'})
                    </label>
                    {(() => {
                      const divSubjects = selectedClass
                        ? dbStore.getSubjectsForDivision(dbStore.getClassDivision(selectedClass))
                        : subjects;
                      return (
                        <select
                          value={
                            divSubjects.some((s) => s.name === formSubject)
                              ? formSubject
                              : divSubjects[0]?.name || ''
                          }
                          onChange={(e) => setFormSubject(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          {divSubjects.map((sub) => (
                            <option key={sub.id} value={sub.name}>
                              {sub.name} ({sub.code})
                            </option>
                          ))}
                        </select>
                      );
                    })()}
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Assigned Instructor / Teacher</label>
                    <select
                      value={formTeacherId}
                      onChange={(e) => setFormTeacherId(e.target.value ? Number(e.target.value) : '')}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">-- Faculty / Unassigned --</option>
                      {teachers
                        .filter((t) => {
                          if (!selectedClass) return true;
                          const targetDiv = dbStore.getClassDivision(selectedClass);
                          const div = String(t.section_division || '').toUpperCase().trim();
                          return div === 'ALL' || div === targetDiv || Number(t.teacher_id) === Number(formTeacherId);
                        })
                        .map((t) => (
                          <option key={t.teacher_id} value={t.teacher_id}>
                            {t.first_name} {t.last_name} ({t.subject})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Classroom / Lab Location</label>
                    <input
                      type="text"
                      value={formRoom}
                      onChange={(e) => setFormRoom(e.target.value)}
                      placeholder="e.g. Room 101, Science Lab 2, Gym"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Break / Lunch Title *</label>
                  <input
                    type="text"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    placeholder={formSlotType === 'lunch' ? 'LUNCH BREAK' : 'MORNING BREAK'}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg shadow-sm cursor-pointer transition-colors"
                >
                  {editingEntry ? 'Update Slot' : 'Add to Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AdminPasswordConfirmModal
        isOpen={pendingConfirm !== null}
        title={pendingConfirm?.title || 'Confirm Reset'}
        description={pendingConfirm?.description || ''}
        confirmLabel={pendingConfirm?.confirmLabel || 'Confirm & Proceed'}
        onClose={() => setPendingConfirm(null)}
        onVerified={() => {
          if (pendingConfirm) {
            pendingConfirm.action();
          }
        }}
      />

      {confirmDialog && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-rose-50/70 flex items-center justify-between">
              <h4 className="font-bold text-sm text-rose-950">{confirmDialog.title}</h4>
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-xs text-slate-600 leading-relaxed">
              {confirmDialog.message}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog(null);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
