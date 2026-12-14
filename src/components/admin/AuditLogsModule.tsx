import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Download,
  FileSpreadsheet,
  History,
  LogIn,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  FolderArchive,
  FileText,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import {
  LoginAuditEntry,
  ResultDownloadActionType,
  ResultDownloadLogEntry,
} from '../../types';
import { AdminPasswordConfirmModal } from '../modals/AdminPasswordConfirmModal';

type AuditSubTab = 'logins' | 'downloads';

const ACTION_META: Record<
  ResultDownloadActionType,
  { label: string; badgeCls: string }
> = {
  single_pdf: {
    label: 'Single Report PDF',
    badgeCls: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  class_folder_zip: {
    label: 'Class Folder / ZIP',
    badgeCls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  batch_pdf: {
    label: 'Batch PDF Pack',
    badgeCls: 'bg-purple-100 text-purple-800 border-purple-200',
  },
  print_slip: {
    label: 'Printed Report Card',
    badgeCls: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  csv_spreadsheet: {
    label: 'Results CSV Sheet',
    badgeCls: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  cbt_csv: {
    label: 'CBT Results CSV',
    badgeCls: 'bg-teal-100 text-teal-800 border-teal-200',
  },
};

function formatExactDateTime(iso: string): { dateStr: string; timeStr: string } {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) {
    return { dateStr: iso || '—', timeStr: '' };
  }
  return {
    dateStr: dt.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }),
    timeStr: dt.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }),
  };
}

function isWithinHours(iso: string, hours: number): boolean {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return false;
  return Date.now() - t <= hours * 3600 * 1000;
}

function escapeCsvCell(v: unknown): string {
  const str = String(v ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

export const AuditLogsModule: React.FC = () => {
  const [subTab, setSubTab] = useState<AuditSubTab>('logins');
  const [loginLogs, setLoginLogs] = useState<LoginAuditEntry[]>(() =>
    dbStore.getLoginAuditLogs()
  );
  const [downloadLogs, setDownloadLogs] = useState<ResultDownloadLogEntry[]>(() =>
    dbStore.getResultDownloadLogs()
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [loginStatusFilter, setLoginStatusFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [downloadTypeFilter, setDownloadTypeFilter] = useState<string>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingClearScope, setPendingClearScope] = useState<'logins' | 'downloads' | null>(null);

  const syncFromLocalStore = () => {
    setLoginLogs(dbStore.getLoginAuditLogs());
    setDownloadLogs(dbStore.getResultDownloadLogs());
  };

  const refreshFromServer = async (showFeedback = false) => {
    setIsRefreshing(true);
    try {
      const res = await apiClient.fetchAuditLogs();
      if (res.success) {
        dbStore.replaceAuditLogsFromServer({
          login_audit_logs: res.login_audit_logs,
          result_download_logs: res.result_download_logs,
        });
        syncFromLocalStore();
        if (showFeedback) {
          setNotice('Audit logs refreshed from server.');
          setTimeout(() => setNotice(null), 2500);
        }
      } else if (showFeedback) {
        syncFromLocalStore();
        setNotice(res.message || 'Showing locally cached audit trail (server unreachable).');
        setTimeout(() => setNotice(null), 3000);
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void refreshFromServer(false);
    return dbStore.subscribe(syncFromLocalStore);
  }, []);

  const stats = useMemo(() => {
    const logins24h = loginLogs.filter((l) => isWithinHours(l.timestamp, 24)).length;
    const failedCount = loginLogs.filter((l) => l.status === 'failed').length;
    const downloads24h = downloadLogs.filter((d) => isWithinHours(d.timestamp, 24)).length;
    const batchCount = downloadLogs.filter(
      (d) => d.action_type === 'class_folder_zip' || d.action_type === 'batch_pdf'
    ).length;
    return {
      totalLogins: loginLogs.length,
      logins24h,
      failedCount,
      totalDownloads: downloadLogs.length,
      downloads24h,
      batchCount,
    };
  }, [loginLogs, downloadLogs]);

  const filteredLogins = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return loginLogs.filter((item) => {
      if (loginStatusFilter !== 'all' && item.status !== loginStatusFilter) return false;
      if (!q) return true;
      return (
        item.username.toLowerCase().includes(q) ||
        (item.display_name || '').toLowerCase().includes(q) ||
        (item.role || '').toLowerCase().includes(q) ||
        (item.portal || '').toLowerCase().includes(q) ||
        (item.ip_address || '').toLowerCase().includes(q) ||
        (item.user_agent || '').toLowerCase().includes(q)
      );
    });
  }, [loginLogs, searchTerm, loginStatusFilter]);

  const filteredDownloads = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return downloadLogs.filter((item) => {
      if (downloadTypeFilter !== 'all' && item.action_type !== downloadTypeFilter) return false;
      if (!q) return true;
      const targetStr = [item.details, item.target_student_name, item.target_class_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return (
        item.downloaded_by_username.toLowerCase().includes(q) ||
        (item.downloaded_by_name || '').toLowerCase().includes(q) ||
        targetStr.includes(q) ||
        (item.term || '').toLowerCase().includes(q) ||
        (item.downloaded_by_role || '').toLowerCase().includes(q)
      );
    });
  }, [downloadLogs, searchTerm, downloadTypeFilter]);

  const handleExportCsv = () => {
    const lines: string[] = [];
    if (subTab === 'logins') {
      lines.push(
        ['Date', 'Time', 'Username', 'Display Name', 'Role', 'Status', 'Portal', 'Device / IP']
          .map(escapeCsvCell)
          .join(',')
      );
      filteredLogins.forEach((l) => {
        const { dateStr, timeStr } = formatExactDateTime(l.timestamp);
        lines.push(
          [
            dateStr,
            timeStr,
            l.username,
            l.display_name || '',
            l.role || '',
            l.status.toUpperCase(),
            l.portal || '',
            l.ip_address || l.user_agent || '',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });
    } else {
      lines.push(
        ['Date', 'Time', 'Downloaded By', 'Username', 'Role', 'Action', 'Target', 'Term', 'Records']
          .map(escapeCsvCell)
          .join(',')
      );
      filteredDownloads.forEach((d) => {
        const { dateStr, timeStr } = formatExactDateTime(d.timestamp);
        const targetDisplay =
          d.details || d.target_student_name || d.target_class_name || 'Result Export';
        lines.push(
          [
            dateStr,
            timeStr,
            d.downloaded_by_name || d.downloaded_by_username,
            d.downloaded_by_username,
            d.downloaded_by_role,
            ACTION_META[d.action_type]?.label || d.action_type,
            targetDisplay,
            d.term || '',
            d.student_count ?? 1,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ryn_${subTab}_audit_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmedClear = async () => {
    if (!pendingClearScope) return;
    const clearScope: 'login' | 'download' =
      pendingClearScope === 'logins' ? 'login' : 'download';
    setPendingClearScope(null);
    dbStore.clearAuditLogs(clearScope);
    await apiClient.clearAuditLogs(clearScope);
    syncFromLocalStore();
    setNotice(
      clearScope === 'login'
        ? 'Cleared login activity log.'
        : 'Cleared result download audit log.'
    );
    setTimeout(() => setNotice(null), 3000);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-indigo-600" />
            <span>Access &amp; Result Download Audit Trail</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track exact login timestamps across portals and see who downloaded, exported, or printed pupil results.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshFromServer(true)}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh Logs</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setPendingClearScope(subTab)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear {subTab === 'logins' ? 'Login' : 'Download'} Logs</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
          {notice}
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Logins (Last 24h)</span>
            <LogIn className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            {stats.logins24h}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {stats.totalLogins} total recorded logins
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Failed Attempts</span>
            {stats.failedCount > 0 ? (
              <ShieldAlert className="w-4 h-4 text-rose-600" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            )}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            {stats.failedCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {stats.failedCount === 0 ? 'No failed sign-ins recorded' : 'Review failed login rows'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Result Downloads (24h)</span>
            <Download className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            {stats.downloads24h}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {stats.totalDownloads} total downloads &amp; prints
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Folder / Batch Exports</span>
            <FolderArchive className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            {stats.batchCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Multi-pupil PDF &amp; ZIP folders
          </div>
        </div>
      </div>

      {/* Sub-Tabs & Filters */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setSubTab('logins')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                subTab === 'logins'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span>Login Activity ({loginLogs.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('downloads')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                subTab === 'downloads'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Result Downloads ({downloadLogs.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={
                  subTab === 'logins'
                    ? 'Search user, role, IP...'
                    : 'Search staff, pupil, class, term...'
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 w-56"
              />
            </div>

            {subTab === 'logins' ? (
              <select
                value={loginStatusFilter}
                onChange={(e) => setLoginStatusFilter(e.target.value as 'all' | 'success' | 'failed')}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 font-medium"
              >
                <option value="all">All Statuses</option>
                <option value="success">Successful Only</option>
                <option value="failed">Failed Only</option>
              </select>
            ) : (
              <select
                value={downloadTypeFilter}
                onChange={(e) => setDownloadTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 font-medium"
              >
                <option value="all">All Actions</option>
                <option value="single_pdf">Single Report PDF</option>
                <option value="class_folder_zip">Class Folder / ZIP</option>
                <option value="batch_pdf">Batch PDF Pack</option>
                <option value="print_slip">Printed Report Card</option>
                <option value="csv_spreadsheet">Results CSV Sheet</option>
                <option value="cbt_csv">CBT Results CSV</option>
              </select>
            )}
          </div>
        </div>

        {/* Table Body */}
        {subTab === 'logins' ? (
          <div className="overflow-x-auto">
            {filteredLogins.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                <Activity className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                No login activity entries match your filter yet.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-4 font-bold">Date &amp; Exact Time</th>
                    <th className="py-2.5 px-4 font-bold">Account</th>
                    <th className="py-2.5 px-4 font-bold">Role</th>
                    <th className="py-2.5 px-4 font-bold">Status</th>
                    <th className="py-2.5 px-4 font-bold">Portal</th>
                    <th className="py-2.5 px-4 font-bold">Device / IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogins.map((entry) => {
                    const { dateStr, timeStr } = formatExactDateTime(entry.timestamp);
                    return (
                      <tr key={entry.log_id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-700">
                          <span className="font-semibold text-slate-900">{dateStr}</span>{' '}
                          <span className="text-indigo-700 font-bold">{timeStr}</span>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {entry.display_name || entry.username}
                          </div>
                          <div className="text-[11px] text-slate-500">@{entry.username}</div>
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px] capitalize">
                            {(entry.role || 'unknown').replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
                          {entry.status === 'success' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold text-[11px]">
                              <ShieldCheck className="w-3 h-3" />
                              Success
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold text-[11px]">
                              <ShieldAlert className="w-3 h-3" />
                              Failed
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 uppercase font-mono text-[11px] text-slate-600">
                          {entry.portal || 'node'}
                        </td>
                        <td className="py-2.5 px-4 text-[11px] text-slate-500 max-w-[260px] truncate" title={entry.ip_address || entry.user_agent}>
                          {entry.ip_address || entry.user_agent || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            {filteredDownloads.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                <FileText className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                No result downloads or prints have been logged yet.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-4 font-bold">Date &amp; Exact Time</th>
                    <th className="py-2.5 px-4 font-bold">Downloaded By</th>
                    <th className="py-2.5 px-4 font-bold">Action / Format</th>
                    <th className="py-2.5 px-4 font-bold">Pupil / Class Target</th>
                    <th className="py-2.5 px-4 font-bold">Term</th>
                    <th className="py-2.5 px-4 font-bold text-right">Records</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDownloads.map((item) => {
                    const { dateStr, timeStr } = formatExactDateTime(item.timestamp);
                    const meta = ACTION_META[item.action_type] || ACTION_META.single_pdf;
                    const targetDisplay =
                      item.details || item.target_student_name || item.target_class_name || 'Result Export';
                    return (
                      <tr key={item.log_id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-700">
                          <span className="font-semibold text-slate-900">{dateStr}</span>{' '}
                          <span className="text-emerald-700 font-bold">{timeStr}</span>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {item.downloaded_by_name || item.downloaded_by_username}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            @{item.downloaded_by_username} ·{' '}
                            <span className="capitalize">
                              {item.downloaded_by_role.replace(/_/g, ' ')}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-semibold text-[11px] ${meta.badgeCls}`}
                          >
                            {item.action_type === 'print_slip' ? (
                              <Printer className="w-3 h-3" />
                            ) : item.action_type === 'class_folder_zip' ? (
                              <FolderArchive className="w-3 h-3" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-800">
                          {targetDisplay}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{item.term || '—'}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-800 tabular-nums">
                          {item.student_count ?? 1}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      <AdminPasswordConfirmModal
        isOpen={pendingClearScope !== null}
        title={
          pendingClearScope === 'logins'
            ? 'Clear Login Activity Log'
            : 'Clear Result Download Audit Log'
        }
        description={
          pendingClearScope === 'logins'
            ? 'Enter your administrator password to clear recorded login timestamps.'
            : 'Enter your administrator password to clear recorded result download history.'
        }
        confirmLabel="Clear Logs"
        onClose={() => setPendingClearScope(null)}
        onVerified={handleConfirmedClear}
      />
    </div>
  );
};
