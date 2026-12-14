import React, { useEffect, useState, useCallback } from 'react';
import { WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [queueCount, setQueueCount] = useState<number>(() => dbStore.getOfflineQueueCount());
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncDoneBanner, setSyncDoneBanner] = useState<string | null>(null);

  useEffect(() => {
    setQueueCount(dbStore.getOfflineQueueCount());
    return dbStore.subscribeOfflineQueue((count) => {
      setQueueCount(count);
    });
  }, []);

  const handleSyncQueue = useCallback(async () => {
    if (!isOnline || isSyncing || dbStore.getOfflineQueueCount() === 0) return;
    setIsSyncing(true);
    try {
      const res = await dbStore.flushOfflineQueue((snapshot) => apiClient.pushStateToMysql(snapshot));
      if (res.success && res.flushed > 0) {
        setSyncDoneBanner(`Synced ${res.flushed} queued change(s)`);
        window.setTimeout(() => setSyncDoneBanner(null), 3500);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, isSyncing]);

  useEffect(() => {
    if (isOnline && queueCount > 0) {
      void handleSyncQueue();
    }
  }, [isOnline, queueCount, handleSyncQueue]);

  if (isOnline && queueCount === 0 && !syncDoneBanner) return null;

  if (syncDoneBanner && isOnline && queueCount === 0) {
    return (
      <div
        role="status"
        className="fixed bottom-4 md:bottom-12 left-4 z-[80] print:hidden flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-lg border border-emerald-400"
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{syncDoneBanner}</span>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div
        role="status"
        className="fixed bottom-4 md:bottom-12 left-4 z-[80] print:hidden flex items-center gap-2 rounded-lg bg-[#EF7D00] px-3 py-2 text-xs font-semibold text-slate-950 shadow-lg border border-amber-400"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        <span>
          Offline Mode — Cached data active
          {queueCount > 0 ? ` (${queueCount} queued)` : ''}.
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="fixed bottom-4 md:bottom-12 left-4 z-[80] print:hidden flex items-center gap-2.5 rounded-lg bg-sky-700 px-3 py-2 text-xs font-semibold text-white shadow-lg border border-sky-400"
    >
      <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
      <span>{queueCount} offline edit(s) pending sync</span>
      <button
        type="button"
        onClick={handleSyncQueue}
        disabled={isSyncing}
        data-testid="offline-sync-now-btn"
        className="rounded bg-white/20 hover:bg-white/30 px-2 py-0.5 text-[11px] font-bold transition-colors disabled:opacity-60"
      >
        {isSyncing ? 'Syncing…' : 'Sync Now'}
      </button>
    </div>
  );
};
