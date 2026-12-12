import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/form';
import { ErrorState, LoadingRows, PageHeader, Pagination } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import type { AuditLog, Page } from '@/lib/types';

interface OcppRow { id: number; stationId: number | null; ocppId: string | null; direction: string; messageType: string; uniqueId: string; action: string | null; payload: string; createdAt: string }
interface ContactRow { id: number; name: string; email: string; subject: string; message: string; createdAt: string }
type Tab = 'audit' | 'ocpp' | 'contact';

export default function SystemLogs() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('audit');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const dq = useDebounced(search);
  const audit = useQuery({ queryKey: ['audit', dq, page], queryFn: () => api<Page<AuditLog>>('/admin/audit-logs', { query: { q: dq, page, size: 25 } }), enabled: tab === 'audit', placeholderData: (p) => p });
  const ocpp = useQuery({ queryKey: ['admin-ocpp'], queryFn: () => api<OcppRow[]>('/admin/ocpp-messages', { query: { size: 200 } }), enabled: tab === 'ocpp', refetchInterval: tab === 'ocpp' ? 10_000 : false });
  const contact = useQuery({ queryKey: ['contact-messages'], queryFn: () => api<ContactRow[]>('/admin/contact-messages'), enabled: tab === 'contact' });
  const active = tab === 'audit' ? audit : tab === 'ocpp' ? ocpp : contact;
  const ocppRows = (ocpp.data || []).filter((m) => !dq || `${m.ocppId} ${m.action} ${m.payload}`.toLowerCase().includes(dq.toLowerCase()));

  return (
    <div className="space-y-6">
      <PageHeader title={t('logs.title')} />
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" className="flex rounded-md border p-0.5">
          {(['audit', 'ocpp', 'contact'] as Tab[]).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setPage(0); }}
              className={`rounded px-3 py-1.5 text-sm ${tab === k ? 'bg-primary text-primary-foreground' : ''}`}>{t(`logs.${k}`)}</button>
          ))}
        </div>
        {tab !== 'contact' && (
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder={t('common.search')} aria-label={t('common.search')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
          </div>
        )}
      </div>
      {active.isLoading ? <LoadingRows /> : active.isError ? <ErrorState error={active.error} onRetry={() => active.refetch()} /> : (
        <Card className="overflow-x-auto">
          {tab === 'audit' && audit.data && (
            <>
              <Table>
                <THead><Tr><Th>{t('common.date')}</Th><Th>{t('logs.user')}</Th><Th>{t('logs.action')}</Th><Th>{t('logs.entity')}</Th><Th>{t('common.details')}</Th><Th>{t('logs.ip')}</Th></Tr></THead>
                <TBody>{audit.data.content.map((a) => (
                  <Tr key={a.id}>
                    <Td className="whitespace-nowrap text-xs">{dateTime(a.createdAt)}</Td>
                    <Td className="text-xs">{a.userEmail ?? t('logs.system')}</Td>
                    <Td><Badge>{a.action}</Badge></Td>
                    <Td className="text-xs">{a.entityType}{a.entityId && ` #${a.entityId}`}</Td>
                    <Td className="max-w-sm truncate text-xs" title={a.details ?? ''}>{a.details}</Td>
                    <Td className="font-mono text-xs">{a.ipAddress}</Td>
                  </Tr>
                ))}</TBody>
              </Table>
              <Pagination page={audit.data.page} totalPages={audit.data.totalPages} onChange={setPage} />
            </>
          )}
          {tab === 'ocpp' && (
            <Table>
              <THead><Tr><Th>{t('common.date')}</Th><Th>{t('station.ocppId')}</Th><Th>{t('logs.direction')}</Th><Th>{t('logs.action')}</Th><Th>{t('logs.payload')}</Th></Tr></THead>
              <TBody>{ocppRows.map((m) => (
                <Tr key={m.id}>
                  <Td className="whitespace-nowrap text-xs">{dateTime(m.createdAt)}</Td>
                  <Td className="font-mono text-xs">{m.ocppId}</Td>
                  <Td><Badge variant={m.direction === 'IN' ? 'info' : 'accent'}>{m.direction}</Badge></Td>
                  <Td className="text-sm">{m.action ?? m.messageType}</Td>
                  <Td><code className="block max-w-lg truncate text-xs" title={m.payload}>{m.payload}</code></Td>
                </Tr>
              ))}</TBody>
            </Table>
          )}
          {tab === 'contact' && (contact.data?.length ? (
            <ul className="divide-y">{contact.data.map((c) => (
              <li key={c.id} className="space-y-1 p-4">
                <p className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-medium">{c.subject}</span><span className="text-xs text-muted-foreground">{dateTime(c.createdAt)}</span></p>
                <p className="text-xs text-muted-foreground">{c.name} · {c.email}</p>
                <p className="whitespace-pre-wrap text-sm">{c.message}</p>
              </li>
            ))}</ul>
          ) : <p className="p-6 text-center text-sm text-muted-foreground">{t('common.empty')}</p>)}
        </Card>
      )}
    </div>
  );
}
