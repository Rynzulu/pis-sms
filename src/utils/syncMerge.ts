export interface SyncRecordMeta {
  updated_at?: string;
  created_at?: string;
  timestamp?: string;
  _deleted?: boolean;
  deleted_at?: string;
}

export interface OfflineMutation {
  mutation_id: string;
  entity_type: string;
  action: 'upsert' | 'delete';
  record_id?: string | number;
  payload?: any;
  timestamp: string;
  attempts: number;
  last_error?: string;
}

const TIMESTAMP_FIELDS = [
  'updated_at',
  'verified_at',
  'submitted_at',
  'graded_at',
  'recorded_at',
  'reviewed_at',
  'paid_at',
  'timestamp',
  'published_at',
  'sent_at',
  'created_at',
];

export function extractRecordTimestampMs(record: any): number {
  if (!record || typeof record !== 'object') return 0;
  for (const field of TIMESTAMP_FIELDS) {
    const val = record[field];
    if (typeof val === 'string' && val.trim()) {
      const parsed = Date.parse(val);
      if (!Number.isNaN(parsed)) return parsed;
    }
  }
  return 0;
}

/**
 * Deterministic record-level merge using `updated_at` (and fallback timestamps) plus `_deleted` tombstones.
 * Prevents concurrent clients from silently wiping another user's newly added or updated records.
 */
export function mergeCollectionByKey<T extends Record<string, any>>(
  baseItems: T[] | undefined | null,
  incomingItems: T[] | undefined | null,
  getKey: (item: T) => string | null | undefined,
  options?: { pruneDeletedOlderThanMs?: number }
): T[] {
  const base = Array.isArray(baseItems) ? baseItems : [];
  const incoming = Array.isArray(incomingItems) ? incomingItems : [];
  const map = new Map<string, T>();

  for (const item of base) {
    if (!item || typeof item !== 'object') continue;
    const k = getKey(item);
    if (!k) continue;
    map.set(String(k), item);
  }

  for (const inc of incoming) {
    if (!inc || typeof inc !== 'object') continue;
    const k = getKey(inc);
    if (!k) continue;
    const keyStr = String(k);
    const existing = map.get(keyStr);

    if (!existing) {
      map.set(keyStr, inc);
      continue;
    }

    const existingTs = extractRecordTimestampMs(existing);
    const incomingTs = extractRecordTimestampMs(inc);

    // Tombstone handling: a newer deletion wins; a newer non-deleted edit resurrects or updates
    if (incomingTs > existingTs) {
      map.set(keyStr, inc);
    } else if (incomingTs === existingTs) {
      // Tie-breaker: merge fields cleanly keeping incoming changes while preserving existing non-empty fields if omitted
      if (inc._deleted && !existing._deleted) {
        map.set(keyStr, inc);
      } else if (!inc._deleted) {
        map.set(keyStr, { ...existing, ...inc });
      }
    }
    // If existingTs > incomingTs, keep existing (the newer server/remote mutation wins!)
  }

  const now = Date.now();
  const maxAge = options?.pruneDeletedOlderThanMs;
  const result: T[] = [];
  for (const val of map.values()) {
    if (val._deleted && maxAge !== undefined) {
      const ts = extractRecordTimestampMs(val);
      if (ts > 0 && now - ts > maxAge) continue;
    }
    result.push(val);
  }
  return result;
}

export const SYNC_COLLECTION_KEYS: Record<string, (item: any) => string | null> = {
  campuses: (r) => (r?.campus_id ? String(r.campus_id) : null),
  classes: (r) => (r?.class_id != null ? String(r.class_id) : null),
  teachers: (r) => (r?.teacher_id != null ? String(r.teacher_id) : null),
  students: (r) => (r?.student_id != null ? String(r.student_id) : null),
  subject_assignments: (r) =>
    r?.assignment_id != null
      ? String(r.assignment_id)
      : r?.class_id != null && r?.subject
      ? `${r.class_id}::${String(r.subject).toUpperCase()}`
      : null,
  attendance: (r) =>
    r?.attendance_id != null
      ? String(r.attendance_id)
      : r?.student_id != null && r?.date
      ? `${r.student_id}::${r.date}`
      : null,
  marks: (r) =>
    r?.mark_id != null
      ? String(r.mark_id)
      : r?.student_id != null && r?.subject && r?.term
      ? `${r.student_id}::${String(r.subject).toUpperCase()}::${r.term}`
      : null,
  subject_scores: (r) =>
    r?.score_id
      ? String(r.score_id)
      : r?.student_id != null && r?.subject && r?.term
      ? `${r.student_id}::${String(r.subject).toUpperCase()}::${r.term}`
      : null,
  exams: (r) => (r?.exam_id != null ? String(r.exam_id) : null),
  exam_marks: (r) =>
    r?.exam_mark_id != null
      ? String(r.exam_mark_id)
      : r?.exam_id != null && r?.student_id != null
      ? `${r.exam_id}::${r.student_id}`
      : null,
  fees: (r) => (r?.fee_id != null ? String(r.fee_id) : null),
  fee_transactions: (r) => (r?.transaction_id ? String(r.transaction_id) : null),
  fee_adjustments: (r) => (r?.adjustment_id ? String(r.adjustment_id) : null),
  fee_installment_plans: (r) => (r?.plan_id ? String(r.plan_id) : null),
  timetable: (r) =>
    r?.timetable_id != null
      ? String(r.timetable_id)
      : r?.class_id != null && r?.day_of_week && r?.period_number != null
      ? `${r.class_id}::${r.day_of_week}::${r.period_number}`
      : null,
  learning_materials: (r) => (r?.material_id ? String(r.material_id) : null),
  homework_submissions: (r) => (r?.submission_id ? String(r.submission_id) : null),
  online_exams: (r) => (r?.exam_id ? String(r.exam_id) : null),
  online_exam_submissions: (r) =>
    r?.submission_id
      ? String(r.submission_id)
      : r?.exam_id && r?.student_id != null
      ? `${r.exam_id}::${r.student_id}`
      : null,
  admissions: (r) => (r?.admission_id ? String(r.admission_id) : null),
  notices: (r) => (r?.notice_id ? String(r.notice_id) : null),
  library_books: (r) => (r?.book_id ? String(r.book_id) : null),
  library_loans: (r) => (r?.loan_id ? String(r.loan_id) : null),
  meal_cards: (r) => (r?.card_id ? String(r.card_id) : null),
  hostel_allocations: (r) => (r?.allocation_id ? String(r.allocation_id) : null),
  discipline_records: (r) => (r?.discipline_id ? String(r.discipline_id) : null),
  ptm_slots: (r) => (r?.slot_id ? String(r.slot_id) : null),
  lesson_recordings: (r) => (r?.recording_id ? String(r.recording_id) : null),
  mobile_money_verifications: (r) => (r?.verification_id ? String(r.verification_id) : null),
  general_ledger_entries: (r) => (r?.entry_id ? String(r.entry_id) : null),
  bank_reconciliation_lines: (r) => (r?.line_id ? String(r.line_id) : null),
  clinic_medications: (r) => (r?.medication_id ? String(r.medication_id) : null),
  clinic_visits: (r) => (r?.visit_id ? String(r.visit_id) : null),
  pos_sales: (r) => (r?.sale_id ? String(r.sale_id) : null),
  procurement_suppliers: (r) => (r?.supplier_id ? String(r.supplier_id) : null),
  purchase_orders: (r) => (r?.po_id ? String(r.po_id) : null),
  visitor_logs: (r) => (r?.visitor_id ? String(r.visitor_id) : null),
  guardian_pickup_logs: (r) => (r?.pickup_id ? String(r.pickup_id) : null),
  hardware_attendance_events: (r) => (r?.event_id ? String(r.event_id) : null),
  transport_gps_pings: (r) => (r?.ping_id ? String(r.ping_id) : null),
  zra_fiscal_invoices: (r) => (r?.fiscal_id ? String(r.fiscal_id) : null),
  whatsapp_campaigns: (r) => (r?.campaign_id ? String(r.campaign_id) : null),
  auto_alert_logs: (r) => (r?.alert_id ? String(r.alert_id) : null),
};

export function mergeStateCollectionsRecordLevel<T extends Record<string, any>>(
  baseState: T,
  incomingState: Partial<T>,
  _options?: { deletedKey?: string }
): T {
  const next: Record<string, any> = { ...baseState };
  for (const [key, val] of Object.entries(incomingState)) {
    if (key in SYNC_COLLECTION_KEYS && Array.isArray(val)) {
      const keyFn = SYNC_COLLECTION_KEYS[key];
      const merged = mergeCollectionByKey(baseState[key], val, keyFn);
      next[key] = merged;
    } else if (val !== undefined) {
      next[key] = val;
    }
  }
  return next as T;
}

export function enqueueMutationDeduped(
  queue: OfflineMutation[],
  incoming: Omit<OfflineMutation, 'mutation_id' | 'attempts'> & { mutation_id?: string }
): OfflineMutation[] {
  const item: OfflineMutation = {
    mutation_id: incoming.mutation_id || `mut_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    entity_type: incoming.entity_type,
    action: incoming.action,
    record_id: incoming.record_id,
    payload: incoming.payload,
    timestamp: incoming.timestamp || new Date().toISOString(),
    attempts: 0,
    last_error: incoming.last_error,
  };

  if (item.record_id !== undefined) {
    const filtered = queue.filter(
      (q) => !(q.entity_type === item.entity_type && String(q.record_id) === String(item.record_id))
    );
    return [...filtered, item];
  }
  return [...queue, item];
}
