import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CalendarPlus, Heart, MapPin, Navigation, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState, LoadingRows, PageHeader } from '@/components/ui/feedback';
import { CommBadge, ConnectorStatusBadge, MarkerDot, OperationalBadge } from '@/components/ui/status';
import { Badge } from '@/components/ui/badge';
import { StartChargingDialog } from '@/components/station/StartChargingDialog';
import { StaffPanel } from '@/components/station/StaffPanel';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateTime, money, navigationUrl, num } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import type { Connector, ConnectorStatus, StationDetail } from '@/lib/types';
import { AvailabilityMeter } from '@/components/map/AvailabilityMeter';
import { StationPhoto } from '@/components/photo/Photo';

const CONNECTOR_ACCENT: Partial<Record<ConnectorStatus, string>> = {
  AVAILABLE: 'ring-success/25', CHARGING: 'ring-info/25', PREPARING: 'ring-accent/25', SUSPENDED: 'ring-accent/25',
  FINISHING: 'ring-accent/25', RESERVED: 'ring-warning/25', FAULTED: 'ring-danger/30',
};

export default function StationDetails() {
  const { id } = useParams();
  const { t } = useTranslation();
  const { user, hasRole } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [startOn, setStartOn] = useState<Connector | null>(null);
  const q = useQuery({ queryKey: ['station', Number(id)], queryFn: () => api<StationDetail>(`/stations/${id}`), refetchInterval: 20_000 });

  const fav = useMutation({
    mutationFn: (on: boolean) => api(`/stations/${id}/favorite`, { method: on ? 'PUT' : 'DELETE' }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['station', Number(id)] }); void qc.invalidateQueries({ queryKey: ['favorites'] }); },
    onError: (e) => toast.error(errorMessage(e, t)),
  });

  if (q.isLoading) return <LoadingRows rows={8} />;
  if (q.isError || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const s = q.data;
  const usable = s.commStatus === 'ONLINE' && s.operationalStatus === 'ACTIVE';
  const tf = s.tariff;
  const isStaff = hasRole('ADMIN', 'OPERATOR', 'TECHNICIAN');

  return (
    <div className="space-y-6">
      <StationPhoto stationId={s.id} className="h-40 rounded-2xl border border-border sm:h-56" />
      <PageHeader
        eyebrow={s.city}
        title={<span className="flex items-center gap-2.5"><MarkerDot status={s.markerStatus} className="h-6 w-6" />{s.name}</span>}
        description={<span className="flex items-center gap-1"><MapPin className="h-4 w-4 shrink-0" aria-hidden />{s.address}, {s.city}</span>}
        actions={<>
          {user && <Button variant="outline" onClick={() => fav.mutate(!s.favorite)} loading={fav.isPending} aria-pressed={s.favorite}>
            <Heart className={`h-4 w-4 ${s.favorite ? 'fill-danger text-danger' : ''}`} />{s.favorite ? t('station.removeFavorite') : t('station.addFavorite')}</Button>}
          <Button variant="outline" asChild><a href={navigationUrl(s.latitude, s.longitude)} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" />{t('map.navigate')}</a></Button>
          {usable && <Button onClick={() => (user ? navigate(`/stations/${s.id}/reserve`) : navigate('/login', { state: { from: `/stations/${s.id}/reserve` } }))}>
            <CalendarPlus className="h-4 w-4" />{t('station.reserve')}</Button>}
        </>}
      />
      <div className="flex flex-wrap gap-2">
        <CommBadge status={s.commStatus} /><OperationalBadge status={s.operationalStatus} />
        <Badge variant="muted">{t(`marker.${s.markerStatus}`)}</Badge>
        {s.demo && <Badge variant="warning">{t('common.demo')}</Badge>}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle>{t('station.connectors')}</CardTitle>
            <AvailabilityMeter className="w-40" available={s.connectors.filter((c) => c.status === 'AVAILABLE').length} total={s.connectors.length} />
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {s.connectors.map((c) => (
              <div key={c.id} className={`flex flex-col gap-3 rounded-lg border border-border bg-background/50 p-4 ring-1 ring-inset ${CONNECTOR_ACCENT[c.status] ?? 'ring-transparent'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">#{c.connectorNumber} · {c.typeName}</p>
                    <p className="text-sm text-muted-foreground"><Zap className="inline h-3.5 w-3.5" /> {num(c.maxPowerKw, 0)} kW · {c.currentType}</p>
                  </div>
                  <ConnectorStatusBadge status={c.status} />
                </div>
                {c.errorCode && c.errorCode !== 'NoError' && <p className="text-xs text-danger">{t('maintenance.errorCode')}: {c.errorCode}</p>}
                <p className="text-xs text-muted-foreground">{t('station.since')} {dateTime(c.statusUpdatedAt)}</p>
                {usable && c.status === 'AVAILABLE' && (
                  user ? <Button size="sm" onClick={() => setStartOn(c)}><Zap className="h-4 w-4" />{t('station.startCharging')}</Button>
                    : <Button size="sm" variant="outline" asChild><Link to="/login" state={{ from: `/stations/${s.id}` }}>{t('station.loginToCharge')}</Link></Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>{t('station.tariff')}</CardTitle></CardHeader>
            <CardContent>
              {tf ? (
                <dl className="grid grid-cols-2 gap-y-2 text-sm">
                  <dt className="text-muted-foreground">{t('map.price')}</dt><dd className="text-right font-semibold">{money(tf.pricePerKwh, tf.currency)}{t('common.perKwh')}</dd>
                  {tf.pricePerMinute > 0 && <><dt className="text-muted-foreground">{t('station.perMinute')}</dt><dd className="text-right">{money(tf.pricePerMinute, tf.currency)}</dd></>}
                  {tf.startFee > 0 && <><dt className="text-muted-foreground">{t('station.startFee')}</dt><dd className="text-right">{money(tf.startFee, tf.currency)}</dd></>}
                  {tf.idleFeePerMinute > 0 && <><dt className="text-muted-foreground">{t('station.idleFee')}</dt><dd className="text-right">{money(tf.idleFeePerMinute, tf.currency)}{t('common.perMin')} ({tf.idleGraceMinutes} {t('station.grace')})</dd></>}
                  {tf.nightPricePerKwh != null && <><dt className="text-muted-foreground">{t('station.night')} {tf.nightStart?.slice(0, 5)}–{tf.nightEnd?.slice(0, 5)}</dt><dd className="text-right">{money(tf.nightPricePerKwh, tf.currency)}{t('common.perKwh')}</dd></>}
                </dl>
              ) : <p className="text-sm text-muted-foreground">—</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{t('station.info')}</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-muted-foreground">{t('map.hours')}</dt><dd className="text-right">{s.openingHours}</dd>
                <dt className="text-muted-foreground">{t('station.maxPower')}</dt><dd className="text-right">{num(s.maxPowerKw, 0)} kW</dd>
                <dt className="text-muted-foreground">{t('station.operator')}</dt><dd className="text-right">{s.operatorName ?? '—'}</dd>
                <dt className="text-muted-foreground">{t('station.manufacturer')}</dt><dd className="text-right">{[s.manufacturer, s.model].filter(Boolean).join(' ') || '—'}</dd>
                <dt className="text-muted-foreground">{t('station.lastSeen')}</dt><dd className="text-right">{dateTime(s.lastHeartbeatAt)}</dd>
                {isStaff && <>
                  <dt className="text-muted-foreground">{t('station.ocppId')}</dt><dd className="text-right font-mono text-xs">{s.ocppId}</dd>
                  <dt className="text-muted-foreground">{t('station.firmware')}</dt><dd className="text-right">{s.firmwareVersion ?? '—'}</dd>
                  <dt className="text-muted-foreground">{t('station.features')}</dt><dd className="text-right text-xs">{s.supportedFeatures.join(', ')}</dd>
                </>}
              </dl>
              {s.description && <p className="mt-3 text-sm text-muted-foreground">{s.description}</p>}
            </CardContent>
          </Card>
        </div>
      </div>

      {isStaff && <StaffPanel station={s} />}
      <StartChargingDialog connector={startOn} onClose={() => setStartOn(null)} />
    </div>
  );
}
