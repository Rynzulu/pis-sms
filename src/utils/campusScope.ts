export interface CampusScopedUserLike {
  role?: string | null;
  campus_id?: string | null;
  privileges?: {
    can_manage_all_schools?: boolean;
  } | null;
}

export interface TenantRecordLike {
  campus_id?: string | null;
  school_id?: string | null;
  _deleted?: boolean | null;
}

export const DEFAULT_CAMPUS_ID = 'campus_main';

export function normalizeTenantId(value?: string | null): string {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.toUpperCase() === 'ALL') return 'ALL';
  return trimmed;
}

export function getRecordTenantId(record: TenantRecordLike | null | undefined): string {
  if (!record || typeof record !== 'object') return '';
  return normalizeTenantId(record.campus_id ?? record.school_id);
}

export function isPlatformSuperadmin(user?: CampusScopedUserLike | null): boolean {
  if (!user) return false;
  const role = String(user.role || '').trim().toLowerCase();
  if (role === 'superadmin') return true;
  return Boolean(user.privileges?.can_manage_all_schools);
}

export function hasCrossCampusAuthority(user?: CampusScopedUserLike | null): boolean {
  return isPlatformSuperadmin(user);
}

/**
 * Resolves the strict campus scope for a user.
 * - Superadmin or explicit `can_manage_all_schools` can target `requestedCampusId` (or `'ALL'`).
 * - Everyone else is strictly pinned to their assigned `user.campus_id` (or `fallbackCampusId` / `DEFAULT_CAMPUS_ID`).
 */
export function resolveEffectiveCampusId(
  user?: CampusScopedUserLike | null,
  requestedCampusId?: string | null,
  fallbackCampusId: string = DEFAULT_CAMPUS_ID
): string | 'ALL' {
  if (hasCrossCampusAuthority(user)) {
    const req = normalizeTenantId(requestedCampusId);
    return req || 'ALL';
  }
  const assigned = normalizeTenantId(user?.campus_id);
  if (assigned && assigned !== 'ALL') return assigned;
  return normalizeTenantId(fallbackCampusId) || DEFAULT_CAMPUS_ID;
}

export const resolveStrictTenantId = resolveEffectiveCampusId;

export function assertTenantAccess(
  user?: CampusScopedUserLike | null,
  targetTenantId?: string | null
): boolean {
  if (isPlatformSuperadmin(user)) return true;
  const target = normalizeTenantId(targetTenantId);
  if (!target || target === 'ALL') return false;
  const assigned = resolveEffectiveCampusId(user);
  return assigned !== 'ALL' && assigned === target;
}

export function isRecordVisibleInCampus<T extends TenantRecordLike>(
  record: T | null | undefined,
  effectiveCampusId: string | 'ALL',
  allowUnassignedRecords = true
): boolean {
  if (!record) return false;
  const normalizedScope = normalizeTenantId(effectiveCampusId);
  if (normalizedScope === 'ALL') return true;
  const recCampus = getRecordTenantId(record);
  if (!recCampus) return allowUnassignedRecords;
  if (recCampus === 'ALL') return true;
  return recCampus === normalizedScope;
}

export function filterRecordsByCampus<T extends TenantRecordLike>(
  records: T[] | undefined | null,
  effectiveCampusId: string | 'ALL',
  allowUnassignedRecords = true
): T[] {
  if (!Array.isArray(records)) return [];
  const normalizedScope = normalizeTenantId(effectiveCampusId);
  if (!normalizedScope || normalizedScope === 'ALL') return records;
  return records.filter((item) => isRecordVisibleInCampus(item, normalizedScope, allowUnassignedRecords));
}

/**
 * Strict SaaS multi-tenant filter.
 * When `allowUnassigned` is false (default when >1 school tenant exists), records without a matching
 * `campus_id` or tagged with `'ALL'` are excluded so tenants cannot read unassigned or global operational rows.
 */
export function filterRecordsStrictlyByTenant<T extends TenantRecordLike>(
  records: T[] | undefined | null,
  effectiveTenantId: string | 'ALL',
  options?: { allowUnassigned?: boolean; allowGlobalMarker?: boolean }
): T[] {
  if (!Array.isArray(records)) return [];
  const normalizedScope = normalizeTenantId(effectiveTenantId);
  if (!normalizedScope || normalizedScope === 'ALL') return records;
  const allowUnassigned = options?.allowUnassigned ?? false;
  const allowGlobalMarker = options?.allowGlobalMarker ?? false;
  return records.filter((item) => {
    if (!item) return false;
    const recTenant = getRecordTenantId(item);
    if (!recTenant) return allowUnassigned;
    if (recTenant === 'ALL') return allowGlobalMarker;
    return recTenant === normalizedScope;
  });
}

export function stampTenantOwnership<T extends TenantRecordLike>(
  record: T,
  effectiveTenantId: string | 'ALL',
  overwriteMismatch = true
): T {
  const normalizedScope = normalizeTenantId(effectiveTenantId);
  if (!normalizedScope || normalizedScope === 'ALL') return record;
  const existing = getRecordTenantId(record);
  if (!existing || (overwriteMismatch && existing !== normalizedScope)) {
    return { ...record, campus_id: normalizedScope };
  }
  return record;
}

export function enforceCampusPayloadStamp<T extends TenantRecordLike>(
  records: T[] | undefined | null,
  effectiveCampusId: string | 'ALL'
): T[] {
  if (!Array.isArray(records)) return [];
  const normalizedScope = normalizeTenantId(effectiveCampusId);
  if (!normalizedScope || normalizedScope === 'ALL') return records;
  return records.map((rec) => stampTenantOwnership(rec, normalizedScope, true));
}

/**
 * Prevents cross-tenant overwrite or deletion (`_deleted: true`) during state push/sync.
 * Any incoming record whose key already exists in `serverRecords` under a different `campus_id`
 * is silently dropped, and valid incoming records are stamped with `effectiveTenantId`.
 */
export function filterIncomingPayloadByTenant<T extends TenantRecordLike>(params: {
  serverRecords: T[] | undefined | null;
  incomingRecords: T[] | undefined | null;
  keyFn: (record: T) => string;
  effectiveTenantId: string | 'ALL';
}): T[] {
  const { serverRecords, incomingRecords, keyFn, effectiveTenantId } = params;
  if (!Array.isArray(incomingRecords)) return [];
  const normalizedScope = normalizeTenantId(effectiveTenantId);
  if (!normalizedScope || normalizedScope === 'ALL') return incomingRecords;

  const ownerByKey = new Map<string, string>();
  if (Array.isArray(serverRecords)) {
    for (const srv of serverRecords) {
      if (!srv) continue;
      const k = keyFn(srv);
      if (!k) continue;
      const owner = getRecordTenantId(srv);
      if (owner) ownerByKey.set(k, owner);
    }
  }

  const sanitized: T[] = [];
  for (const inc of incomingRecords) {
    if (!inc) continue;
    const k = keyFn(inc);
    const existingOwner = k ? ownerByKey.get(k) : '';
    if (existingOwner && existingOwner !== 'ALL' && existingOwner !== normalizedScope) {
      // Drop attempted cross-tenant overwrite / tombstone deletion
      continue;
    }
    sanitized.push(stampTenantOwnership(inc, normalizedScope, true));
  }
  return sanitized;
}

