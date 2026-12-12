import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { tokenStore } from './api';
import type { Notification } from './types';

type Listener = (type: string, data: unknown) => void;
const listeners = new Set<Listener>();

export type LinkState = 'connecting' | 'open' | 'closed';
let linkState: LinkState = 'connecting';
const linkSubs = new Set<() => void>();
function setLink(s: LinkState) { linkState = s; linkSubs.forEach((f) => f()); }
/** Current state of the /ws/events connection (drives the shell's live indicator). */
export function useLinkState() {
  return useSyncExternalStore((cb) => { linkSubs.add(cb); return () => { linkSubs.delete(cb); }; }, () => linkState, () => linkState);
}

export function onRealtime(fn: Listener) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Keeps one WebSocket to /ws/events and turns server events into React Query invalidations. */
export function useRealtime(userId: number | null | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    let ws: WebSocket | null = null;
    let closed = false;
    let retry: ReturnType<typeof setTimeout>;
    let invalidateTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      // VITE_WS_URL (e.g. wss://api.example.com) is set when the API runs on another host than the page (Vercel + Railway).
      const base = (import.meta.env.VITE_WS_URL as string | undefined)?.replace(/\/$/, '') || `${proto}://${location.host}`;
      const token = tokenStore.get();
      setLink('connecting');
      ws = new WebSocket(`${base}/ws/events${token ? `?token=${encodeURIComponent(token)}` : ''}`);
      ws.onopen = () => setLink('open');
      ws.onmessage = (ev) => {
        let msg: { type: string; data: unknown };
        try { msg = JSON.parse(ev.data); } catch { return; }
        listeners.forEach((l) => l(msg.type, msg.data));
        if (msg.type === 'station.updated') {
          // Batch frequent station updates into one refetch.
          if (!invalidateTimer) {
            invalidateTimer = setTimeout(() => {
              invalidateTimer = null;
              void qc.invalidateQueries({ queryKey: ['stations'] });
              void qc.invalidateQueries({ queryKey: ['station'] });
              void qc.invalidateQueries({ queryKey: ['analytics', 'overview'] });
            }, 1500);
          }
        } else if (msg.type.startsWith('session.')) {
          void qc.invalidateQueries({ queryKey: ['sessions'] });
          if (msg.type === 'session.completed') void qc.invalidateQueries({ queryKey: ['payments'] });
        } else if (msg.type === 'notification') {
          const n = msg.data as Notification;
          toast(n.title, { description: n.message });
          void qc.invalidateQueries({ queryKey: ['notifications'] });
        }
      };
      ws.onclose = () => { setLink('closed'); if (!closed) retry = setTimeout(connect, 4000); };
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      if (invalidateTimer) clearTimeout(invalidateTimer);
      ws?.close();
    };
  }, [userId, qc]);
}
