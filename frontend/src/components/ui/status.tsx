import { useTranslation } from 'react-i18next';
import { Badge, type BadgeVariant } from './badge';
import type { CommStatus, ConnectorStatus, MarkerStatus, OperationalStatus } from '@/lib/types';
import { MARKER_COLORS } from '@/lib/format';
import { MARKER_GLYPH } from '@/components/map/markerGlyph';
import { cn } from '@/lib/utils';

const CONNECTOR_VARIANT: Record<ConnectorStatus, BadgeVariant> = {
  AVAILABLE: 'success', PREPARING: 'accent', CHARGING: 'info', RESERVED: 'warning', SUSPENDED: 'accent', FINISHING: 'accent',
  FAULTED: 'danger', UNAVAILABLE: 'muted', OFFLINE: 'muted',
};

export function ConnectorStatusBadge({ status }: { status: ConnectorStatus }) {
  const { t } = useTranslation();
  return <Badge dot variant={CONNECTOR_VARIANT[status]}>{t(`connectorStatus.${status}`)}</Badge>;
}

export function CommBadge({ status }: { status: CommStatus }) {
  const { t } = useTranslation();
  const online = status === 'ONLINE';
  return (
    <Badge variant={online ? 'success' : 'muted'}>
      <span className={cn('h-1.5 w-1.5 rounded-full', online ? 'animate-pulse-dot bg-success' : 'bg-muted-foreground/60')} aria-hidden />
      {t(`comm.${status}`)}
    </Badge>
  );
}

export function OperationalBadge({ status }: { status: OperationalStatus }) {
  const { t } = useTranslation();
  return <Badge dot variant={status === 'ACTIVE' ? 'success' : status === 'MAINTENANCE' ? 'warning' : 'muted'}>{t(`operational.${status}`)}</Badge>;
}

/** Coloured disc with the same glyph as the map marker. */
export function MarkerDot({ status, className = '' }: { status: MarkerStatus; className?: string }) {
  return (
    <span className={cn('inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] text-background', className)} style={{ background: MARKER_COLORS[status] }} aria-hidden>
      <svg viewBox="0 0 24 24" className="h-[65%] w-[65%]" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round"><path d={MARKER_GLYPH[status]} /></svg>
    </span>
  );
}
