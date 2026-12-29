import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Car, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { EmptyState, ErrorState, LoadingRows, PageHeader } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { Vehicle } from '@/lib/types';

interface ConnectorTypeDto { code: string; name: string }

export default function Vehicles() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Vehicle | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Vehicle | null>(null);
  const q = useQuery({ queryKey: ['vehicles'], queryFn: () => api<Vehicle[]>('/vehicles') });
  const types = useQuery({ queryKey: ['connector-types'], queryFn: () => api<ConnectorTypeDto[]>('/connectors/types'), staleTime: 300_000 });

  const schema = z.object({
    make: z.string().trim().min(1, t('auth.required')).max(60),
    model: z.string().trim().min(1, t('auth.required')).max(60),
    licensePlate: z.string().trim().max(16).optional(),
    batteryCapacityKwh: z.union([z.literal(''), z.coerce.number().min(1).max(300)]).optional(),
    connectorTypeCode: z.string().optional(),
  });
  type F = z.infer<typeof schema>;
  const form = useForm<z.input<typeof schema>, unknown, F>({ resolver: zodResolver(schema) });
  const open = (v: Vehicle | 'new') => {
    setEditing(v);
    form.reset(v === 'new' ? { make: '', model: '', licensePlate: '', batteryCapacityKwh: '', connectorTypeCode: '' }
      : { make: v.make, model: v.model, licensePlate: v.licensePlate ?? '', batteryCapacityKwh: v.batteryCapacityKwh ?? '', connectorTypeCode: v.connectorTypeCode ?? '' });
  };
  const save = useMutation({
    mutationFn: (f: F) => {
      const body = { ...f, licensePlate: f.licensePlate || null, batteryCapacityKwh: f.batteryCapacityKwh === '' ? null : f.batteryCapacityKwh, connectorTypeCode: f.connectorTypeCode || null };
      return editing && editing !== 'new' ? api(`/vehicles/${editing.id}`, { method: 'PUT', body }) : api('/vehicles', { method: 'POST', body });
    },
    onSuccess: () => { toast.success(t('common.saved')); setEditing(null); void qc.invalidateQueries({ queryKey: ['vehicles'] }); },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const del = useMutation({
    mutationFn: (id: number) => api(`/vehicles/${id}`, { method: 'DELETE' }),
    onSuccess: () => { setDeleting(null); void qc.invalidateQueries({ queryKey: ['vehicles'] }); },
    onError: (e) => { toast.error(errorMessage(e, t)); setDeleting(null); },
  });
  const e = form.formState.errors;

  return (
    <div className="space-y-6">
      <PageHeader title={t('vehicles.title')} actions={<Button onClick={() => open('new')}><Plus className="h-4 w-4" />{t('vehicles.add')}</Button>} />
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.length ? (
        <EmptyState icon={<Car className="h-6 w-6" />} title={t('vehicles.empty')} action={<Button onClick={() => open('new')}>{t('vehicles.add')}</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {q.data.map((v) => (
            <Card key={v.id}><CardContent className="flex items-start justify-between gap-3 p-5">
              <div>
                <p className="flex items-center gap-2 font-semibold"><Car className="h-4 w-4 text-primary" />{v.make} {v.model}</p>
                <p className="mt-1 text-sm text-muted-foreground">{[v.licensePlate, v.batteryCapacityKwh && `${v.batteryCapacityKwh} kWh`, v.connectorTypeCode].filter(Boolean).join(' · ') || '—'}</p>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" aria-label={t('common.edit')} onClick={() => open(v)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" aria-label={t('common.delete')} onClick={() => setDeleting(v)}><Trash2 className="h-4 w-4 text-danger" /></Button>
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title={editing === 'new' ? t('vehicles.add') : t('common.edit')}
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button><Button loading={save.isPending} onClick={form.handleSubmit((f) => save.mutate(f))}>{t('common.save')}</Button></>}>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={form.handleSubmit((f) => save.mutate(f))}>
          <Field label={t('vehicles.make')} htmlFor="vm" error={e.make?.message}><Input id="vm" {...form.register('make')} /></Field>
          <Field label={t('vehicles.model')} htmlFor="vmo" error={e.model?.message}><Input id="vmo" {...form.register('model')} /></Field>
          <Field label={t('vehicles.plate')} htmlFor="vp" error={e.licensePlate?.message}><Input id="vp" {...form.register('licensePlate')} /></Field>
          <Field label={t('vehicles.battery')} htmlFor="vb" error={e.batteryCapacityKwh?.message}><Input id="vb" type="number" step="0.1" {...form.register('batteryCapacityKwh')} /></Field>
          <Field label={t('vehicles.connector')} htmlFor="vc" className="sm:col-span-2">
            <Select id="vc" {...form.register('connectorTypeCode')}><option value="">—</option>{types.data?.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select>
          </Field>
        </form>
      </Dialog>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={t('common.delete')} description={t('vehicles.deleteConfirm')} destructive
        loading={del.isPending} onConfirm={() => deleting && del.mutate(deleting.id)} />
    </div>
  );
}
