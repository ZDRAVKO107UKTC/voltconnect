import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { EmptyState, LoadingRows, PageHeader } from '@/components/ui/feedback';
import { ConnectorStatusBadge } from '@/components/ui/status';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import type { Connector, StationDetail, StationSummary } from '@/lib/types';

interface Edit { stationId: number; connector: Connector | null; connectorNumber: string; typeCode: string; maxPowerKw: string }

export default function ConnectorsAdmin() {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const qc = useQueryClient();
  const [stationId, setStationId] = useState('');
  const [edit, setEdit] = useState<Edit | null>(null);
  const [del, setDel] = useState<Connector | null>(null);
  const stations = useQuery({ queryKey: ['stations', 'managed'], queryFn: () => api<StationSummary[]>('/stations/managed') });
  const sid = stationId || (stations.data?.[0] ? String(stations.data[0].id) : '');
  const detail = useQuery({ queryKey: ['station', Number(sid)], queryFn: () => api<StationDetail>(`/stations/${sid}`), enabled: !!sid, refetchInterval: 15_000 });
  const types = useQuery({ queryKey: ['connector-types'], queryFn: () => api<{ code: string; name: string }[]>('/connectors/types') });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['station'] }); void qc.invalidateQueries({ queryKey: ['stations'] }); };

  const save = useMutation({
    mutationFn: (e: Edit) => {
      const body = { connectorNumber: Number(e.connectorNumber), typeCode: e.typeCode, maxPowerKw: Number(e.maxPowerKw) };
      return e.connector ? api(`/connectors/${e.connector.id}`, { method: 'PUT', body }) : api(`/stations/${e.stationId}/connectors`, { method: 'POST', body });
    },
    onSuccess: () => { toast.success(t('common.saved')); setEdit(null); refresh(); },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api(`/connectors/${id}`, { method: 'DELETE' }),
    onSuccess: () => { setDel(null); refresh(); },
    onError: (e) => { toast.error(errorMessage(e, t)); setDel(null); },
  });
  const s = detail.data;
  return (
    <div className="space-y-6">
      <PageHeader title={t('stationsAdmin.connectorsTitle')} actions={
        <Select aria-label={t('common.station')} className="w-72" value={sid} onChange={(e) => setStationId(e.target.value)}>
          {stations.data?.map((x) => <option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}
        </Select>} />
      {stations.data && !stations.data.length && <EmptyState title={t('common.empty')} />}
      {detail.isLoading ? <LoadingRows /> : s && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base"><Link to={`/stations/${s.id}`} className="hover:text-primary">{s.name}</Link></CardTitle>
            {isAdmin && <Button size="sm" onClick={() => setEdit({ stationId: s.id, connector: null, connectorNumber: String(s.connectors.length + 1), typeCode: 'TYPE_2', maxPowerKw: '22' })}><Plus className="h-4 w-4" />{t('stationsAdmin.addConnector')}</Button>}</CardHeader>
          <CardContent className="p-0">
            <Table>
              <THead><Tr><Th>{t('stationsAdmin.number')}</Th><Th>{t('stationsAdmin.type')}</Th><Th>AC/DC</Th><Th className="text-right">kW</Th><Th>{t('common.status')}</Th><Th>{t('maintenance.errorCode')}</Th><Th>{t('station.since')}</Th><Th /></Tr></THead>
              <TBody>{s.connectors.map((c) => (
                <Tr key={c.id}>
                  <Td>#{c.connectorNumber}</Td><Td>{c.typeName}</Td><Td>{c.currentType}</Td><Td className="text-right">{c.maxPowerKw}</Td>
                  <Td><ConnectorStatusBadge status={c.status} /></Td><Td className="text-xs">{c.errorCode ?? '—'}</Td><Td className="whitespace-nowrap text-xs">{dateTime(c.statusUpdatedAt)}</Td>
                  <Td className="whitespace-nowrap text-right">{isAdmin && <>
                    <Button size="icon" variant="ghost" aria-label={t('common.edit')} onClick={() => setEdit({ stationId: s.id, connector: c, connectorNumber: String(c.connectorNumber), typeCode: c.typeCode, maxPowerKw: String(c.maxPowerKw) })}><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" aria-label={t('common.delete')} onClick={() => setDel(c)}><Trash2 className="h-4 w-4 text-danger" /></Button></>}</Td>
                </Tr>
              ))}</TBody>
            </Table>
          </CardContent>
        </Card>
      )}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title={edit?.connector ? t('common.edit') : t('stationsAdmin.addConnector')}
        footer={<><Button variant="ghost" onClick={() => setEdit(null)}>{t('common.cancel')}</Button><Button loading={save.isPending} onClick={() => edit && save.mutate(edit)}>{t('common.save')}</Button></>}>
        {edit && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t('stationsAdmin.number')} htmlFor="ce-n"><Input id="ce-n" type="number" min={1} max={20} value={edit.connectorNumber} onChange={(e) => setEdit({ ...edit, connectorNumber: e.target.value })} /></Field>
            <Field label={t('stationsAdmin.type')} htmlFor="ce-t"><Select id="ce-t" value={edit.typeCode} onChange={(e) => setEdit({ ...edit, typeCode: e.target.value })}>{types.data?.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}</Select></Field>
            <Field label={t('stationsAdmin.power')} htmlFor="ce-p"><Input id="ce-p" type="number" min={1} max={1000} value={edit.maxPowerKw} onChange={(e) => setEdit({ ...edit, maxPowerKw: e.target.value })} /></Field>
          </div>
        )}
      </Dialog>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={t('common.delete')} description={t('stationsAdmin.deleteConnectorConfirm')} destructive
        loading={remove.isPending} onConfirm={() => del && remove.mutate(del.id)} />
    </div>
  );
}
