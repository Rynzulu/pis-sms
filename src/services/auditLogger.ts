import { ResultDownloadActionType, User, UserRole } from '../types';
import { dbStore } from './dbStore';
import { apiClient } from './apiClient';

export type AuditDownloadActionAlias =
  | ResultDownloadActionType
  | 'folder_zip'
  | 'print'
  | 'csv_export';

function normalizeDownloadActionType(action: AuditDownloadActionAlias): ResultDownloadActionType {
  if (action === 'folder_zip') return 'class_folder_zip';
  if (action === 'print') return 'print_slip';
  if (action === 'csv_export') return 'csv_spreadsheet';
  return action;
}

export function logResultDownloadEvent(params: {
  user: User | null | undefined;
  role: UserRole;
  action: AuditDownloadActionAlias;
  target_label: string;
  target_class_id?: number | 'all' | null;
  target_student_id?: number;
  target_student_name?: string;
  target_admission_no?: string;
  target_class_name?: string;
  term?: string;
  record_count?: number;
}): void {
  const actorName = params.user?.privileges?.full_name || params.user?.username || String(params.role);
  const actorUsername = params.user?.username || String(params.role);
  const actionType = normalizeDownloadActionType(params.action);
  const termValue = params.term || dbStore.getCurrentTerm();
  const numericClassId =
    typeof params.target_class_id === 'number' ? params.target_class_id : undefined;
  const resolvedClassName =
    params.target_class_name ||
    (numericClassId !== undefined
      ? (() => {
          const cls = dbStore.getClasses().find((c) => c.class_id === numericClassId);
          return cls ? `${cls.class_name} ${cls.section}`.trim() : undefined;
        })()
      : undefined);

  dbStore.recordResultDownload({
    downloaded_by_user_id: params.user?.id,
    downloaded_by_username: actorUsername,
    downloaded_by_name: actorName,
    downloaded_by_role: String(params.user?.role || params.role),
    action_type: actionType,
    target_student_id: params.target_student_id,
    target_student_name: params.target_student_name,
    target_admission_no: params.target_admission_no,
    target_class_name: resolvedClassName,
    student_count: params.record_count ?? 1,
    term: termValue,
    details: params.target_label,
  });

  void apiClient.logResultDownload({
    action_type: actionType,
    target_student_id: params.target_student_id,
    target_student_name: params.target_student_name,
    target_admission_no: params.target_admission_no,
    target_class_name: resolvedClassName,
    student_count: params.record_count ?? 1,
    term: termValue,
    details: params.target_label,
  });
}
