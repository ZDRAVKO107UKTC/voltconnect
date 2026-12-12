import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CalendarCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/form';
import { ErrorState, LoadingRows, PageHeader } from '@/components/ui/feedback';
import { ConnectorStatusBadge } from '@/components/ui/status';
import { api } from '@/lib/api';
import { num, time, todayIso } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import type { BookedSlot, Reservation, StationDetail, Vehicle } from '@/lib/types';
import { ConnectorMatrix } from '@/components/volt/ConnectorMatrix';
import { EnergyTicket } from '@/components/volt/EnergyTicket';

const DURATIONS = [15, 30, 45, 60, 90, 120];

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Minutes since local midnight of the selected day, clamped to [0, 1440]. */
function minutesOfDay(instant: string, day: string) {
  const start = new Date(`${day}T00:00:00`).getTime();
  return Math.min(1440, Math.max(0, (new Date(instant).getTime() - start) / 60000));
}

export default function ReservationPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = todayIso();
  const [day, setDay] = useState(today);
  const [connectorId, setConnectorId] = useState('');
  const [start, setStart] = useState(() => {
    const d = new Date(Date.now() + 30 * 60000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(Math.ceil(d.getMinutes() / 15) * 15 % 60).padStart(2, '0')}`;
  });
  const [duration, setDuration] = useState(60);
  const [vehicleId, setVehicleId] = useState('');

  const station = useQuery({ queryKey: ['station', Number(id)], queryFn: () => api<StationDetail>(`/stations/${id}`) });
  const slots = useQuery({ queryKey: ['station', Number(id), 'availability', day], queryFn: () => api<BookedSlot[]>(`/stations/${id}/availability`, { query: { date: day } }) });
  const vehicles = useQuery({ queryKey: ['vehicles'], queryFn: () => api<Vehicle[]>('/vehicles') });

  const startAt = useMemo(() => new Date(`${day}T${start}:00`), [day, start]);
  const endAt = useMemo(() => new Date(startAt.getTime() + duration * 60000), [startAt, duration]);
  const conflict = slots.data?.some((s) => String(s.connectorId) === connectorId && new Date(s.startTime) < endAt && new Date(s.endTime) > startAt);

  const create = useMutation({
    mutationFn: () => api<Reservation>('/reservations', { method: 'POST', body: { connectorId: Number(connectorId), startTime: startAt.toISOString(), endTime: endAt.toISOString(), vehicleId: vehicleId ? Number(vehicleId) : null } }),
    onSuccess: () => { toast.success(t('reservation.created')); void qc.invalidateQueries({ queryKey: ['reservations'] }); navigate('/reservations'); },
    onError: (e) => { toast.error(errorMessage(e, t)); void slots.refetch(); },
  });

  if (station.isLoading) return <LoadingRows rows={6} />;
  if (station.isError || !station.data) return <ErrorState error={station.error} onRetry={() => station.refetch()} />;
  const s = station.data;
  const reservable = s.connectors.filter((c) => !['FAULTED', 'UNAVAILABLE', 'OFFLINE'].includes(c.status));
  const inPast = startAt.getTime() < Date.now();
  const chosen = s.connectors.find((c) => String(c.id) === connectorId);

  return (
    <div className="space-y-6">
      <PageHeader title={`${t('reservation.title')} · ${s.name}`} description={`${s.address}, ${s.city}`}
        actions={<Button variant="ghost" asChild><Link to={`/stations/${s.id}`}>{t('common.back')}</Link></Button>} />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>{t('reservation.details')}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <fieldset>
              <legend className="mb-1.5 text-[13px] font-semibold">{t('reservation.chooseConnector')}</legend>
              <ConnectorMatrix compact items={s.connectors} selectedId={connectorId ? Number(connectorId) : null} onSelect={(c) => setConnectorId(String(c.id))}
                isDisabled={(c) => !reservable.some((r) => r.id === c.id)} />
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('reservation.chooseDate')} htmlFor="rd"><Input id="rd" type="date" min={today} max={addDays(today, 7)} value={day} onChange={(e) => setDay(e.target.value)} /></Field>
              <Field label={t('reservation.start')} htmlFor="rs"><Input id="rs" type="time" step={900} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
            </div>
            <Field label={t('reservation.duration')} htmlFor="rdu">
              <Select id="rdu" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {DURATIONS.map((d) => <option key={d} value={d}>{d} {t('common.minutes')}</option>)}
              </Select>
            </Field>
            <Field label={`${t('station.selectVehicle')} (${t('common.optional')})`} htmlFor="rv">
              <Select id="rv" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                <option value="">—</option>
                {vehicles.data?.map((v) => <option key={v.id} value={v.id}>{v.make} {v.model}</option>)}
              </Select>
            </Field>
            <p className="text-xs text-muted-foreground">{t('reservation.rules')}</p>
            {conflict && <p className="text-sm text-danger">{t('reservation.conflict')}</p>}
            {inPast && <p className="text-sm text-danger">{t('reservation.inPast')}</p>}
            {chosen && !conflict && !inPast && (
              <EnergyTicket title={t('volt.ticket.reservation')} code={s.code} route={{ from: start, to: time(endAt.toISOString()) }}
                fields={[{ label: t('volt.ticket.station'), value: s.name }, { label: t('volt.ticket.connector'), value: `#${chosen.connectorNumber} ${chosen.typeName} · ${num(chosen.maxPowerKw, 0)} kW`, mono: true }, { label: t('reservation.chooseDate'), value: day, mono: true }, { label: t('reservation.duration'), value: `${duration} ${t('common.minutes')}`, mono: true }]} />
            )}
            <Button className="w-full" disabled={!connectorId || conflict || inPast} loading={create.isPending} onClick={() => create.mutate()}>
              <CalendarCheck className="h-4 w-4" />{t('reservation.create')}
            </Button>
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>{t('reservation.booked')} · {day}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {slots.isLoading ? <LoadingRows rows={3} /> : s.connectors.map((c) => {
              const mine = slots.data?.filter((x) => x.connectorId === c.id) || [];
              return (
                <div key={c.id} className="space-y-1">
                  <div className="flex items-center justify-between text-sm"><span>#{c.connectorNumber} · {c.typeName}</span><ConnectorStatusBadge status={c.status} /></div>
                  <div className="relative h-8 overflow-hidden rounded-md border border-border bg-background/60" role="img" aria-label={`${t('reservation.booked')} #${c.connectorNumber}`}>
                    {mine.map((b, i) => {
                      const a = minutesOfDay(b.startTime, day); const z = minutesOfDay(b.endTime, day);
                      return <div key={i} title={`${time(b.startTime)}–${time(b.endTime)}`} className={`absolute inset-y-1 rounded-[4px] ${b.mine ? 'bg-accent/70' : 'bg-warning/60'}`} style={{ left: `${(a / 1440) * 100}%`, width: `${Math.max(0.5, ((z - a) / 1440) * 100)}%` }} />;
                    })}
                    {String(c.id) === connectorId && (() => {
                      const a = minutesOfDay(startAt.toISOString(), day); const z = minutesOfDay(endAt.toISOString(), day);
                      return <div className={`absolute inset-y-0.5 rounded-[4px] border-2 ${conflict ? 'border-danger bg-danger/20' : 'border-primary bg-primary/25'}`} style={{ left: `${(a / 1440) * 100}%`, width: `${((z - a) / 1440) * 100}%` }} />;
                    })()}
                  </div>
                  {mine.length > 0 && <p className="text-xs text-muted-foreground">{mine.map((b) => `${time(b.startTime)}–${time(b.endTime)}${b.mine ? ` (${t('reservation.mine')})` : ''}`).join(', ')}</p>}
                </div>
              );
            })}
            <div className="num flex justify-between text-[10.5px] text-subtle"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
            {slots.data?.length === 0 && <p className="text-sm text-muted-foreground">{t('reservation.noneBooked')}</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
