import { useEffect } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/form';
import { api } from '@/lib/api';
import type { Operator, StationDetail, Tariff } from '@/lib/types';

const num = (min: number, max: number) => z.coerce.number().min(min).max(max);

export function stationSchema(isNew: boolean) {
  return z.object({
    code: z.string().trim().regex(/^[A-Za-z0-9_-]{1,32}$/),
    name: z.string().trim().min(1).max(160),
    manufacturer: z.string().trim().max(80).optional(),
    model: z.string().trim().max(80).optional(),
    serialNumber: z.string().trim().max(64).optional(),
    ocppId: z.string().trim().regex(/^[A-Za-z0-9_.-]{1,48}$/),
    firmwareVersion: z.string().trim().max(48).optional(),
    country: z.string().trim().length(2),
    city: z.string().trim().min(1).max(80),
    address: z.string().trim().min(1).max(200),
    latitude: num(-90, 90),
    longitude: num(-180, 180),
    maxPowerKw: num(1, 2000),
    openingHours: z.string().trim().min(1).max(80),
    operatorId: z.string().optional(),
    tariffId: z.string().min(1),
    imageUrl: z.string().trim().max(300).regex(/^(https?:\/\/.*)?$/).optional(),
    description: z.string().max(2000).optional(),
    supportedFeatures: z.string().max(300).optional(),
    isPublic: z.boolean(),
    ocppPassword: isNew ? z.string().min(8).max(72) : z.union([z.literal(''), z.string().min(8).max(72)]).optional(),
    connectors: z.array(z.object({ connectorNumber: num(1, 20), typeCode: z.string().min(1), maxPowerKw: num(1, 1000) })),
  });
}
export type StationFormValues = z.infer<ReturnType<typeof stationSchema>>;
type StationFormInput = z.input<ReturnType<typeof stationSchema>>;

export function toForm(s: StationDetail | null): StationFormValues {
  if (!s) return { code: '', name: '', ocppId: '', country: 'BG', city: '', address: '', latitude: 42.6977, longitude: 23.3219, maxPowerKw: 50, openingHours: '24/7',
    operatorId: '', tariffId: '', isPublic: true, supportedFeatures: 'Core,RemoteTrigger,Reservation', ocppPassword: '', connectors: [{ connectorNumber: 1, typeCode: 'CCS2', maxPowerKw: 50 }] };
  return { code: s.code, name: s.name, manufacturer: s.manufacturer ?? '', model: s.model ?? '', serialNumber: s.serialNumber ?? '', ocppId: s.ocppId ?? '',
    firmwareVersion: s.firmwareVersion ?? '', country: s.country, city: s.city, address: s.address, latitude: s.latitude, longitude: s.longitude, maxPowerKw: s.maxPowerKw,
    openingHours: s.openingHours, operatorId: s.operatorId ? String(s.operatorId) : '', tariffId: s.tariff ? String(s.tariff.id) : '', imageUrl: s.imageUrl ?? '',
    description: s.description ?? '', supportedFeatures: s.supportedFeatures.join(','), isPublic: s.isPublic, ocppPassword: '', connectors: [] };
}

export function toRequest(v: StationFormValues, isNew: boolean) {
  const blank = (x?: string) => (x && x.trim() ? x.trim() : null);
  return {
    ...v, manufacturer: blank(v.manufacturer), model: blank(v.model), serialNumber: blank(v.serialNumber), firmwareVersion: blank(v.firmwareVersion),
    imageUrl: blank(v.imageUrl), description: blank(v.description), supportedFeatures: blank(v.supportedFeatures),
    operatorId: v.operatorId ? Number(v.operatorId) : null, tariffId: Number(v.tariffId), ocppPassword: blank(v.ocppPassword),
    connectors: isNew ? v.connectors : null,
  };
}

export function StationForm({ id, station, onSubmit }: { id: string; station: StationDetail | null; onSubmit: (v: StationFormValues) => void }) {
  const { t } = useTranslation();
  const isNew = !station;
  const form = useForm<StationFormInput, unknown, StationFormValues>({ resolver: zodResolver(stationSchema(isNew)), defaultValues: toForm(station) });
  useEffect(() => { form.reset(toForm(station)); }, [station, form]);
  const conns = useFieldArray({ control: form.control, name: 'connectors' });
  const tariffs = useQuery({ queryKey: ['tariffs'], queryFn: () => api<Tariff[]>('/tariffs') });
  const operators = useQuery({ queryKey: ['operators'], queryFn: () => api<Operator[]>('/users/operators') });
  const types = useQuery({ queryKey: ['connector-types'], queryFn: () => api<{ code: string; name: string }[]>('/connectors/types') });
  const e = form.formState.errors;
  const r = form.register;
  const err = (x?: { message?: string }) => (x ? x.message || t('common.invalid') : undefined);

  return (
    <form id={id} className="grid gap-3 sm:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <Field label={t('stationsAdmin.code')} htmlFor="sf-code" error={err(e.code)}><Input id="sf-code" {...r('code')} /></Field>
      <Field label={t('stationsAdmin.name')} htmlFor="sf-name" error={err(e.name)}><Input id="sf-name" {...r('name')} /></Field>
      <Field label={t('common.city')} htmlFor="sf-city" error={err(e.city)}><Input id="sf-city" {...r('city')} /></Field>
      <Field label={t('stationsAdmin.address')} htmlFor="sf-addr" error={err(e.address)}><Input id="sf-addr" {...r('address')} /></Field>
      <Field label={t('stationsAdmin.latitude')} htmlFor="sf-lat" error={err(e.latitude)}><Input id="sf-lat" type="number" step="0.000001" {...r('latitude')} /></Field>
      <Field label={t('stationsAdmin.longitude')} htmlFor="sf-lng" error={err(e.longitude)}><Input id="sf-lng" type="number" step="0.000001" {...r('longitude')} /></Field>
      <Field label={t('stationsAdmin.country')} htmlFor="sf-cc" error={err(e.country)}><Input id="sf-cc" maxLength={2} {...r('country')} /></Field>
      <Field label={t('stationsAdmin.maxPower')} htmlFor="sf-pw" error={err(e.maxPowerKw)}><Input id="sf-pw" type="number" {...r('maxPowerKw')} /></Field>
      <Field label={t('stationsAdmin.openingHours')} htmlFor="sf-oh" error={err(e.openingHours)}><Input id="sf-oh" {...r('openingHours')} /></Field>
      <Field label={t('station.tariff')} htmlFor="sf-tar" error={err(e.tariffId)}>
        <Select id="sf-tar" {...r('tariffId')}><option value="">—</option>{tariffs.data?.map((x) => <option key={x.id} value={x.id}>{x.name}{x.active ? '' : ' (inactive)'}</option>)}</Select>
      </Field>
      <Field label={t('station.operator')} htmlFor="sf-op">
        <Select id="sf-op" {...r('operatorId')}><option value="">—</option>{operators.data?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
      </Field>
      <Field label={t('station.ocppId')} htmlFor="sf-ocpp" error={err(e.ocppId)}><Input id="sf-ocpp" {...r('ocppId')} /></Field>
      <Field label={t('stationsAdmin.ocppPassword')} htmlFor="sf-pass" error={err(e.ocppPassword)} hint={isNew ? undefined : t('stationsAdmin.ocppPasswordHint')}>
        <Input id="sf-pass" type="password" autoComplete="new-password" {...r('ocppPassword')} />
      </Field>
      <Field label={t('stationsAdmin.features')} htmlFor="sf-feat" error={err(e.supportedFeatures)}><Input id="sf-feat" {...r('supportedFeatures')} /></Field>
      <Field label={t('station.manufacturer')} htmlFor="sf-man"><Input id="sf-man" {...r('manufacturer')} /></Field>
      <Field label={t('station.model')} htmlFor="sf-mod"><Input id="sf-mod" {...r('model')} /></Field>
      <Field label={t('station.serial')} htmlFor="sf-ser"><Input id="sf-ser" {...r('serialNumber')} /></Field>
      <Field label={t('station.firmware')} htmlFor="sf-fw"><Input id="sf-fw" {...r('firmwareVersion')} /></Field>
      <Field label={t('stationsAdmin.imageUrl')} htmlFor="sf-img" error={err(e.imageUrl)} className="sm:col-span-2"><Input id="sf-img" {...r('imageUrl')} /></Field>
      <Field label={t('stationsAdmin.description')} htmlFor="sf-desc" className="sm:col-span-2"><Textarea id="sf-desc" rows={2} {...r('description')} /></Field>
      <div className="sm:col-span-2"><Checkbox label={t('stationsAdmin.public')} {...r('isPublic')} /></div>
      {isNew && (
        <div className="space-y-2 sm:col-span-2">
          <div className="flex items-center justify-between"><p className="text-sm font-medium">{t('stationsAdmin.connectorsTitle')}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => conns.append({ connectorNumber: conns.fields.length + 1, typeCode: 'TYPE_2', maxPowerKw: 22 })}><Plus className="h-3.5 w-3.5" />{t('stationsAdmin.addConnector')}</Button></div>
          {conns.fields.map((f, i) => (
            <div key={f.id} className="grid grid-cols-[4rem_1fr_6rem_auto] items-center gap-2">
              <Input aria-label={t('stationsAdmin.number')} type="number" {...r(`connectors.${i}.connectorNumber`)} />
              <Select aria-label={t('stationsAdmin.type')} {...r(`connectors.${i}.typeCode`)}>{types.data?.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}</Select>
              <Input aria-label={t('stationsAdmin.power')} type="number" {...r(`connectors.${i}.maxPowerKw`)} />
              <Button type="button" size="icon" variant="ghost" aria-label={t('common.delete')} onClick={() => conns.remove(i)}><Trash2 className="h-4 w-4 text-danger" /></Button>
            </div>
          ))}
        </div>
      )}
    </form>
  );
}
