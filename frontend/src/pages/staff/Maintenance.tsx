import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Bot, Plus, User as UserIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Select } from '@/components/ui/form';
import { ErrorState, LoadingRows, PageHeader } from '@/components/ui/feedback';
import { TicketDialog, NewTicketDialog } from '@/components/maintenance/TicketDialogs';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import type { Ticket, TicketPriority, TicketStatus, User } from '@/lib/types';

export const COLUMNS: TicketStatus[] = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED'];
export const PRIORITY_VARIANT: Record<TicketPriority, BadgeVariant> = { LOW: 'muted', MEDIUM: 'info', HIGH: 'warning', CRITICAL: 'danger' };

const PRIO_BAR: Record<string, string> = { CRITICAL: 'bg-danger', HIGH: 'bg-warning', MEDIUM: 'bg-accent', LOW: 'bg-subtle-foreground' };

export default function Maintenance() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [assignee, setAssignee] = useState('');
  const [priority, setPriority] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [dragOver, setDragOver] = useState<TicketStatus | null>(null);
  const q = useQuery({ queryKey: ['tickets', assignee], queryFn: () => api<Ticket[]>('/maintenance/tickets', { query: { assignedTo: assignee } }), refetchInterval: 30_000 });
  const techs = useQuery({ queryKey: ['technicians'], queryFn: () => api<User[]>('/users/technicians') });
  const move = useMutation({
    mutationFn: ({ id, status }: { id: number; status: TicketStatus }) => api(`/maintenance/tickets/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tickets'] }),
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const tickets = (q.data || []).filter((x) => !priority || x.priority === priority);

  const drop = (status: TicketStatus, e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(null);
    const id = Number(e.dataTransfer.getData('text/plain'));
    const tk = tickets.find((x) => x.id === id);
    if (tk && tk.status !== status) move.mutate({ id, status });
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t('maintenance.title')} actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />{t('maintenance.new')}</Button>} />
      <div className="flex flex-wrap gap-2">
        <Select aria-label={t('maintenance.assignee')} className="w-auto" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="">{t('maintenance.assignee')}: {t('common.all')}</option>
          {user && <option value={user.id}>{t('maintenance.mine')}</option>}
          {techs.data?.filter((x) => x.id !== user?.id).map((x) => <option key={x.id} value={x.id}>{x.firstName} {x.lastName}</option>)}
        </Select>
        <Select aria-label={t('maintenance.priority')} className="w-auto" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">{t('maintenance.priority')}: {t('common.all')}</option>
          {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((p) => <option key={p} value={p}>{t(`maintenance.priorities.${p}`)}</option>)}
        </Select>
      </div>
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const items = tickets.filter((x) => x.status === col);
            return (
              <section key={col} aria-label={t(`maintenance.status.${col}`)}
                onDragOver={(e) => { e.preventDefault(); setDragOver(col); }} onDragLeave={() => setDragOver(null)} onDrop={(e) => drop(col, e)}
                className={`flex min-h-48 flex-col rounded-xl border bg-surface p-3 transition-colors duration-150 ${dragOver === col ? 'border-primary bg-primary/6' : 'border-border'}`}>
                <h2 className="mb-3 flex items-center justify-between px-1"><span className="eyebrow">{t(`maintenance.status.${col}`)}</span><span className="num rounded-[4px] bg-interactive px-1.5 py-0.5 text-[11px]">{items.length}</span></h2>
                <ul className="flex flex-1 flex-col gap-2">
                  {items.map((tk) => (
                    <li key={tk.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', String(tk.id))}>
                      <button type="button" onClick={() => setOpenId(tk.id)} className={`relative w-full cursor-grab overflow-hidden rounded-lg border border-border bg-card p-3 pl-4 text-left transition-colors duration-150 hover:border-input active:cursor-grabbing`}>
                        <span className={`absolute inset-y-0 left-0 w-[3px] ${PRIO_BAR[tk.priority]}`} aria-hidden />
                        <div className="mb-1 flex items-start justify-between gap-2">
                          <p className="text-sm font-medium leading-snug">{tk.title}</p>
                          <Badge variant={PRIORITY_VARIANT[tk.priority]}>{t(`maintenance.priorities.${tk.priority}`)}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{tk.stationName} · {tk.stationCity}{tk.connectorNumber ? ` · #${tk.connectorNumber}` : ''}</p>
                        {tk.errorCode && <p className="mt-1.5 inline-block rounded-[4px] border border-danger/30 bg-danger/8 px-1.5 py-px font-mono text-[11px] text-danger">{tk.errorCode}</p>}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">{tk.autoGenerated ? <Bot className="h-3 w-3" /> : <UserIcon className="h-3 w-3" />}{tk.assignedToName ?? t('maintenance.unassigned')}</span>
                          <span className="num whitespace-nowrap">{dateTime(tk.createdAt)}</span>
                        </div>
                      </button>
                    </li>
                  ))}
                  {!items.length && <li className="py-6 text-center text-xs text-muted-foreground">{t('common.empty')}</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      <TicketDialog id={openId} onClose={() => setOpenId(null)} technicians={techs.data || []} />
      <NewTicketDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
