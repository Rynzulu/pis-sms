export interface TimetableEntryLike {
  timetable_id: number;
  class_id: number;
  day_of_week: string;
  period_number: number;
  start_time: string;
  end_time: string;
  subject: string;
  room?: string;
  teacher_id?: number;
  campus_id?: string;
}

export interface TimetableConflict {
  conflict_id: string;
  type: 'teacher_double_booking' | 'room_double_booking' | 'class_slot_duplicate';
  day_of_week: string;
  period_number: number;
  resource_label: string;
  message: string;
  entry_ids: number[];
  class_ids: number[];
}

export interface AutoScheduleSubjectNeed {
  subject: string;
  teacher_id?: number;
  room?: string;
  periods_per_week: number;
}

export function detectTimetableConflicts(
  entries: TimetableEntryLike[],
  lookup?: {
    teacherNames?: Record<number, string>;
    classNames?: Record<number, string>;
  }
): TimetableConflict[] {
  const conflicts: TimetableConflict[] = [];
  const byTeacherSlot = new Map<string, TimetableEntryLike[]>();
  const byRoomSlot = new Map<string, TimetableEntryLike[]>();
  const byClassSlot = new Map<string, TimetableEntryLike[]>();

  for (const e of entries || []) {
    if (!e || !e.day_of_week || !e.period_number) continue;
    const slotKey = `${e.day_of_week}::${e.period_number}`;

    const clsKey = `${e.class_id}::${slotKey}`;
    const clsList = byClassSlot.get(clsKey) || [];
    clsList.push(e);
    byClassSlot.set(clsKey, clsList);

    if (e.teacher_id != null && Number(e.teacher_id) > 0) {
      const tKey = `${e.teacher_id}::${slotKey}`;
      const tList = byTeacherSlot.get(tKey) || [];
      tList.push(e);
      byTeacherSlot.set(tKey, tList);
    }

    const cleanRoom = String(e.room || '').trim().toLowerCase();
    if (cleanRoom) {
      const rKey = `${cleanRoom}::${slotKey}`;
      const rList = byRoomSlot.get(rKey) || [];
      rList.push(e);
      byRoomSlot.set(rKey, rList);
    }
  }

  for (const [, list] of byTeacherSlot.entries()) {
    const distinctClasses = new Set(list.map((i) => i.class_id));
    if (list.length > 1 && distinctClasses.size > 1) {
      const first = list[0];
      const tName = (first.teacher_id && lookup?.teacherNames?.[first.teacher_id]) || `Teacher #${first.teacher_id}`;
      const clsLabels = list.map((i) => lookup?.classNames?.[i.class_id] || `Class #${i.class_id}`).join(' & ');
      conflicts.push({
        conflict_id: `t_${first.teacher_id}_${first.day_of_week}_${first.period_number}`,
        type: 'teacher_double_booking',
        day_of_week: first.day_of_week,
        period_number: first.period_number,
        resource_label: tName,
        message: `${tName} is double-booked on ${first.day_of_week} Period ${first.period_number} (${clsLabels}).`,
        entry_ids: list.map((i) => i.timetable_id),
        class_ids: Array.from(distinctClasses),
      });
    }
  }

  for (const [, list] of byRoomSlot.entries()) {
    const distinctClasses = new Set(list.map((i) => i.class_id));
    if (list.length > 1 && distinctClasses.size > 1) {
      const first = list[0];
      const roomLabel = first.room || 'Room';
      const clsLabels = list.map((i) => lookup?.classNames?.[i.class_id] || `Class #${i.class_id}`).join(' & ');
      conflicts.push({
        conflict_id: `r_${roomLabel}_${first.day_of_week}_${first.period_number}`,
        type: 'room_double_booking',
        day_of_week: first.day_of_week,
        period_number: first.period_number,
        resource_label: roomLabel,
        message: `Room "${roomLabel}" is double-booked on ${first.day_of_week} Period ${first.period_number} (${clsLabels}).`,
        entry_ids: list.map((i) => i.timetable_id),
        class_ids: Array.from(distinctClasses),
      });
    }
  }

  for (const [, list] of byClassSlot.entries()) {
    if (list.length > 1) {
      const first = list[0];
      const cName = lookup?.classNames?.[first.class_id] || `Class #${first.class_id}`;
      conflicts.push({
        conflict_id: `c_${first.class_id}_${first.day_of_week}_${first.period_number}`,
        type: 'class_slot_duplicate',
        day_of_week: first.day_of_week,
        period_number: first.period_number,
        resource_label: cName,
        message: `${cName} has ${list.length} lessons overlapping on ${first.day_of_week} Period ${first.period_number}.`,
        entry_ids: list.map((i) => i.timetable_id),
        class_ids: [first.class_id],
      });
    }
  }

  return conflicts;
}

export function autoScheduleClassConflictFree(params: {
  classId: number;
  existingAllEntries: TimetableEntryLike[];
  days: string[];
  slots: Array<{ period_number: number; start_time: string; end_time: string; is_break?: boolean }>;
  subjectsNeeded: AutoScheduleSubjectNeed[];
  nextTimetableIdStart?: number;
  campusId?: string;
}): {
  scheduledEntries: TimetableEntryLike[];
  unplacedCount: number;
} {
  const otherEntries = (params.existingAllEntries || []).filter((e) => e.class_id !== params.classId);
  const teacherBusy = new Set<string>();
  const roomBusy = new Set<string>();

  for (const e of otherEntries) {
    if (e.teacher_id != null && e.teacher_id > 0) {
      teacherBusy.add(`${e.teacher_id}::${e.day_of_week}::${e.period_number}`);
    }
    const cleanRoom = String(e.room || '').trim().toLowerCase();
    if (cleanRoom) {
      roomBusy.add(`${cleanRoom}::${e.day_of_week}::${e.period_number}`);
    }
  }

  const lessonSlots = params.slots.filter((s) => !s.is_break);
  const classSlotUsed = new Set<string>();
  const scheduledEntries: TimetableEntryLike[] = [];
  let nextId = params.nextTimetableIdStart ?? 10000;
  let unplacedCount = 0;

  // Build round-robin queue so subjects spread evenly across the week
  const queue: Array<{ subject: string; teacher_id?: number; room?: string }> = [];
  const remaining = params.subjectsNeeded.map((s) => ({ ...s, left: Math.max(0, s.periods_per_week) }));
  let added = true;
  while (added) {
    added = false;
    for (const item of remaining) {
      if (item.left > 0) {
        queue.push({ subject: item.subject, teacher_id: item.teacher_id, room: item.room });
        item.left -= 1;
        added = true;
      }
    }
  }

  // Candidate slot order spreads periods across days before doubling up same day
  const candidateSlots: Array<{ day: string; slot: { period_number: number; start_time: string; end_time: string } }> = [];
  for (const slot of lessonSlots) {
    for (const day of params.days) {
      candidateSlots.push({ day, slot });
    }
  }

  for (const item of queue) {
    let placed = false;
    for (const cand of candidateSlots) {
      const cKey = `${cand.day}::${cand.slot.period_number}`;
      if (classSlotUsed.has(cKey)) continue;
      if (item.teacher_id != null && item.teacher_id > 0) {
        if (teacherBusy.has(`${item.teacher_id}::${cKey}`)) continue;
      }
      const cleanRoom = String(item.room || '').trim().toLowerCase();
      if (cleanRoom && roomBusy.has(`${cleanRoom}::${cKey}`)) continue;

      classSlotUsed.add(cKey);
      if (item.teacher_id != null && item.teacher_id > 0) {
        teacherBusy.add(`${item.teacher_id}::${cKey}`);
      }
      if (cleanRoom) {
        roomBusy.add(`${cleanRoom}::${cKey}`);
      }

      scheduledEntries.push({
        timetable_id: nextId++,
        class_id: params.classId,
        day_of_week: cand.day,
        period_number: cand.slot.period_number,
        start_time: cand.slot.start_time,
        end_time: cand.slot.end_time,
        subject: item.subject,
        room: item.room,
        teacher_id: item.teacher_id,
        campus_id: params.campusId,
      });
      placed = true;
      break;
    }
    if (!placed) unplacedCount += 1;
  }

  return { scheduledEntries, unplacedCount };
}
