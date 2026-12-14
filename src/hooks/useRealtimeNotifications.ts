import { useEffect, useRef } from 'react';
import { apiClient } from '../services/apiClient';
import { dbStore } from '../services/dbStore';

interface RealtimeNotificationOptions {
  enabled: boolean;
  onSyncNeeded?: () => void;
  onNotice?: (title: string, body: string) => void;
}

export function useRealtimeNotifications({
  enabled,
  onSyncNeeded,
  onNotice,
}: RealtimeNotificationOptions) {
  const onSyncRef = useRef(onSyncNeeded);
  const onNoticeRef = useRef(onNotice);
  onSyncRef.current = onSyncNeeded;
  onNoticeRef.current = onNotice;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return;
    }
    const streamUrl = apiClient.getRealtimeStreamUrl();
    if (!streamUrl) return;

    let es: EventSource | null = null;
    try {
      es = new EventSource(streamUrl);
    } catch {
      return;
    }

    const triggerPull = async () => {
      if (onSyncRef.current) {
        onSyncRef.current();
        return;
      }
      const res = await apiClient.pullStateFromMysql();
      if (res.success && !res.unchanged && res.data) {
        dbStore.importFromMysqlData(res.data);
      }
    };

    const emitBrowserNotice = (title: string, body: string) => {
      if (onNoticeRef.current) {
        onNoticeRef.current(title, body);
      }
      if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
        try {
          new Notification(title, { body });
        } catch {
          // Ignore environments blocking Notification constructor
        }
      }
    };

    es.addEventListener('state_updated', () => {
      void triggerPull();
    });

    es.addEventListener('notice', (evt) => {
      void triggerPull();
      try {
        const data = JSON.parse((evt as MessageEvent).data || '{}');
        if (data?.subject || data?.title) {
          emitBrowserNotice('RYN School Notice', String(data.subject || data.title));
        }
      } catch {}
    });

    es.addEventListener('fee_receipt', (evt) => {
      void triggerPull();
      try {
        const data = JSON.parse((evt as MessageEvent).data || '{}');
        if (data?.receipt_no) {
          emitBrowserNotice('Fee Payment Update', `Receipt ${data.receipt_no} (${data.status || 'updated'})`);
        }
      } catch {}
    });

    es.addEventListener('admission_inquiry', () => {
      void triggerPull();
    });

    return () => {
      es?.close();
    };
  }, [enabled]);
}
