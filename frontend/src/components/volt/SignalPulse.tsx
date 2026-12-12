import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { CommStatus } from '@/lib/types';

export type SignalState = 'online' | 'unstable' | 'offline' | 'fault';

/** Maps backend communication + fault info onto a signal state. "Unstable" = online but heartbeat older than 2 intervals. */
export function signalFrom(comm: CommStatus, opts: { faulted?: boolean; lastHeartbeatAt?: string | null; heartbeatSeconds?: number } = {}): SignalState {
  if (comm !== 'ONLINE') return 'offline';
  if (opts.faulted) return 'fault';
  if (opts.lastHeartbeatAt) {
    const age = (Date.now() - new Date(opts.lastHeartbeatAt).getTime()) / 1000;
    if (age > (opts.heartbeatSeconds ?? 60) * 2) return 'unstable';
  }
  return 'online';
}

const COLOR: Record<SignalState, string> = {
  online: 'hsl(var(--success))', unstable: 'hsl(var(--warning))', offline: 'hsl(var(--subtle-foreground))', fault: 'hsl(var(--danger))',
};

/**
 * Communication indicator. Each state has its own shape (filled dot with ripple, blinking half-dot,
 * hollow ring, triangle) so it is distinguishable without colour.
 */
export function SignalPulse({ state, label = true, className }: { state: SignalState; label?: boolean; className?: string }) {
  const { t } = useTranslation();
  const c = COLOR[state];
  return (
    <span className={cn('inline-flex items-center gap-2 text-xs font-semibold', className)} style={{ color: c }}>
      <span className="relative inline-flex h-3 w-3 items-center justify-center" aria-hidden>
        {state === 'online' && <>
          <span className="absolute inset-0 rounded-full" style={{ background: c, animation: 'vgPulse 1.8s ease-out infinite' }} />
          <span className="relative h-2 w-2 rounded-full" style={{ background: c }} />
        </>}
        {state === 'unstable' && (
          <svg viewBox="0 0 12 12" className="h-3 w-3" style={{ animation: 'vgBlink 1.1s ease-in-out infinite' }}>
            <circle cx="6" cy="6" r="4.2" fill="none" stroke={c} strokeWidth="1.6" /><path d="M6 1.8a4.2 4.2 0 0 1 0 8.4z" fill={c} />
          </svg>
        )}
        {state === 'offline' && <span className="h-2.5 w-2.5 rounded-full border-2" style={{ borderColor: c }} />}
        {state === 'fault' && <svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M6 1 11.2 10.5H.8z" fill={c} /><path d="M6 4.6v2.6M6 8.7v.1" stroke="hsl(var(--background))" strokeWidth="1.3" strokeLinecap="round" /></svg>}
      </span>
      {label ? <span>{t(`volt.signal.${state}`)}</span> : <span className="sr-only">{t(`volt.signal.${state}`)}</span>}
    </span>
  );
}
