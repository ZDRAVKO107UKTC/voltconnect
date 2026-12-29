import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { Checkbox, Field, Input } from '@/components/ui/form';
import { ErrorState, LoadingRows, PageHeader } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import type { Tariff } from '@/lib/types';

const price = z.coerce.number().min(0).max(999999);
const schema = z.object({
  name: z.string().trim().min(1).max(80),
  pricePerKwh: price,
  pricePerMinute: price,
  startFee: price,
  idleFeePerMinute: price,
  idleGraceMinutes: z.coerce.number().int().min(0).max(240),
  nightPricePerKwh: z.union([z.literal(''), price]),
  nightStart: z.string(),
  nightEnd: z.string(),
  active: z.boolean(),
}).refine((v) => (v.nightPricePerKwh === '') === (v.nightStart === '') && (v.nightStart === '') === (v.nightEnd === ''), { path: ['nightPricePerKwh'], message: 'night' });
type F = z.infer<typeof schema>;

const toForm = (x: Tariff | null): F => (x
  ? { name: x.name, pricePerKwh: x.pricePerKwh, pricePerMinute: x.pricePerMinute, startFee: x.startFee, idleFeePerMinute: x.idleFeePerMinute,
    idleGraceMinutes: x.idleGraceMinutes, nightPricePerKwh: x.nightPricePerKwh ?? '', nightStart: x.nightStart?.slice(0, 5) ?? '', nightEnd: x.nightEnd?.slice(0, 5) ?? '', active: x.active }
  : { name: '', pricePerKwh: 0.45, pricePerMinute: 0, startFee: 0, idleFeePerMinute: 0, idleGraceMinutes: 15, nightPricePerKwh: '', nightStart: '', nightEnd: '', active: true });

export default function TariffsAdmin() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Tariff | 'new' | null>(null);
  const q = useQuery({ queryKey: ['tariffs'], queryFn: () => api<Tariff[]>('/tariffs') });
  const form = useForm<z.input<typeof schema>, unknown, F>({ resolver: zodResolver(schema) });
  const open = (x: Tariff | 'new') => { setEditing(x); form.reset(toForm(x === 'new' ? null : x)); };
  const save = useMutation({
    mutationFn: (v: F) => {
      const body = { ...v, nightPricePerKwh: v.nightPricePerKwh === '' ? null : v.nightPricePerKwh, nightStart: v.nightStart || null, nightEnd: v.nightEnd || null };
      return editing === 'new' ? api('/tariffs', { method: 'POST', body }) : api(`/tariffs/${(editing as Tariff).id}`, { method: 'PUT', body });
    },
    onSuccess: () => { toast.success(t('common.saved')); setEditing(null); void qc.invalidateQueries({ queryKey: ['tariffs'] }); },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const e = form.formState.errors;
  const r = form.register;
  const submit = form.handleSubmit((v) => save.mutate(v));

  return (
    <div className="space-y-6">
      <PageHeader title={t('tariffsAdmin.title')} description={t('tariffsAdmin.historyNote')}
        actions={<Button onClick={() => open('new')}><Plus className="h-4 w-4" />{t('tariffsAdmin.new')}</Button>} />
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <Card>
          <Table>
            <THead><Tr>
              <Th>{t('tariffsAdmin.name')}</Th><Th className="text-right">{t('tariffsAdmin.pricePerKwh')}</Th><Th className="text-right">{t('tariffsAdmin.pricePerMinute')}</Th>
              <Th className="text-right">{t('tariffsAdmin.startFee')}</Th><Th className="text-right">{t('tariffsAdmin.idleFee')}</Th><Th>{t('station.night')}</Th><Th>{t('common.status')}</Th><Th />
            </Tr></THead>
            <TBody>{q.data?.map((x) => (
              <Tr key={x.id}>
                <Td className="font-medium">{x.name}</Td>
                <Td className="text-right tabular-nums">{money(x.pricePerKwh, x.currency)}</Td>
                <Td className="text-right tabular-nums">{money(x.pricePerMinute, x.currency)}</Td>
                <Td className="text-right tabular-nums">{money(x.startFee, x.currency)}</Td>
                <Td className="text-right tabular-nums">{money(x.idleFeePerMinute, x.currency)} <span className="text-xs text-muted-foreground">({x.idleGraceMinutes} {t('common.minutes')})</span></Td>
                <Td className="text-xs">{x.nightPricePerKwh != null ? `${money(x.nightPricePerKwh, x.currency)} · ${x.nightStart?.slice(0, 5)}–${x.nightEnd?.slice(0, 5)}` : '—'}</Td>
                <Td><Badge variant={x.active ? 'success' : 'muted'}>{x.active ? t('tariffsAdmin.active') : t('usersAdmin.disabled')}</Badge></Td>
                <Td className="text-right"><Button size="icon" variant="ghost" aria-label={t('common.edit')} onClick={() => open(x)}><Pencil className="h-4 w-4" /></Button></Td>
              </Tr>
            ))}</TBody>
          </Table>
        </Card>
      )}
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title={editing === 'new' ? t('tariffsAdmin.new') : t('common.edit')}
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button><Button loading={save.isPending} onClick={submit}>{t('common.save')}</Button></>}>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={submit}>
          <Field label={t('tariffsAdmin.name')} htmlFor="tf-n" error={e.name && t('auth.required')} className="sm:col-span-2"><Input id="tf-n" {...r('name')} /></Field>
          <Field label={`${t('tariffsAdmin.pricePerKwh')} (EUR)`} htmlFor="tf-k" error={e.pricePerKwh && t('common.invalid')}><Input id="tf-k" type="number" step="0.0001" {...r('pricePerKwh')} /></Field>
          <Field label={t('tariffsAdmin.pricePerMinute')} htmlFor="tf-m" error={e.pricePerMinute && t('common.invalid')}><Input id="tf-m" type="number" step="0.0001" {...r('pricePerMinute')} /></Field>
          <Field label={t('tariffsAdmin.startFee')} htmlFor="tf-s" error={e.startFee && t('common.invalid')}><Input id="tf-s" type="number" step="0.01" {...r('startFee')} /></Field>
          <Field label={t('tariffsAdmin.idleFee')} htmlFor="tf-i" error={e.idleFeePerMinute && t('common.invalid')}><Input id="tf-i" type="number" step="0.0001" {...r('idleFeePerMinute')} /></Field>
          <Field label={t('tariffsAdmin.grace')} htmlFor="tf-g" error={e.idleGraceMinutes && t('common.invalid')}><Input id="tf-g" type="number" {...r('idleGraceMinutes')} /></Field>
          <Field label={t('tariffsAdmin.night')} htmlFor="tf-np" error={e.nightPricePerKwh && t('tariffsAdmin.nightRule')}><Input id="tf-np" type="number" step="0.0001" {...r('nightPricePerKwh')} /></Field>
          <Field label={t('tariffsAdmin.nightStart')} htmlFor="tf-ns"><Input id="tf-ns" type="time" {...r('nightStart')} /></Field>
          <Field label={t('tariffsAdmin.nightEnd')} htmlFor="tf-ne"><Input id="tf-ne" type="time" {...r('nightEnd')} /></Field>
          <div className="sm:col-span-2"><Checkbox label={t('tariffsAdmin.active')} {...r('active')} /></div>
        </form>
      </Dialog>
    </div>
  );
}
