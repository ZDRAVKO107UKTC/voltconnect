import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Pencil, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { Checkbox, Field, Input, Select } from '@/components/ui/form';
import { ErrorState, LoadingRows, PageHeader, Pagination } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { date } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { useDebounced } from '@/lib/useDebounced';
import type { Operator, Page, Role, User } from '@/lib/types';

const ROLES: Role[] = ['CUSTOMER', 'OPERATOR', 'TECHNICIAN', 'ADMIN'];

export default function UsersAdmin() {
  const { t } = useTranslation();
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(0);
  const [edit, setEdit] = useState<{ user: User; roles: Role[]; enabled: boolean; operatorId: string } | null>(null);
  const dq = useDebounced(search);
  const q = useQuery({ queryKey: ['users', dq, role, page], queryFn: () => api<Page<User>>('/users', { query: { q: dq, role, page, size: 20 } }), placeholderData: (p) => p });
  const operators = useQuery({ queryKey: ['operators'], queryFn: () => api<Operator[]>('/users/operators') });
  const save = useMutation({
    mutationFn: () => api<User>(`/users/${edit!.user.id}`, { method: 'PUT', body: { roles: edit!.roles, enabled: edit!.enabled, operatorId: edit!.operatorId ? Number(edit!.operatorId) : null } }),
    onSuccess: () => { toast.success(t('common.saved')); setEdit(null); void qc.invalidateQueries({ queryKey: ['users'] }); },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const toggleRole = (r: Role) => edit && setEdit({ ...edit, roles: edit.roles.includes(r) ? edit.roles.filter((x) => x !== r) : [...edit.roles, r] });

  return (
    <div className="space-y-6">
      <PageHeader title={t('usersAdmin.title')} description={q.data ? `${q.data.totalElements}` : undefined} />
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder={t('usersAdmin.search')} aria-label={t('common.search')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </div>
        <Select aria-label={t('usersAdmin.roles')} className="w-auto" value={role} onChange={(e) => { setRole(e.target.value); setPage(0); }}>
          <option value="">{t('usersAdmin.roles')}: {t('common.all')}</option>
          {ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
        </Select>
      </div>
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <Card>
          <Table>
            <THead><Tr><Th>{t('auth.firstName')}</Th><Th>{t('auth.email')}</Th><Th>{t('usersAdmin.roles')}</Th><Th>{t('usersAdmin.operator')}</Th><Th>{t('common.status')}</Th><Th>{t('profile.memberSince')}</Th><Th /></Tr></THead>
            <TBody>{q.data?.content.map((u) => (
              <Tr key={u.id}>
                <Td className="font-medium">{u.firstName} {u.lastName}{u.demo && <Badge variant="warning" className="ml-2">{t('common.demo')}</Badge>}</Td>
                <Td className="text-sm">{u.email}</Td>
                <Td><div className="flex flex-wrap gap-1">{u.roles.map((r) => <Badge key={r} variant="accent">{t(`role.${r}`)}</Badge>)}</div></Td>
                <Td className="text-xs">{operators.data?.find((o) => o.id === u.operatorId)?.name ?? '—'}</Td>
                <Td><Badge variant={u.enabled ? 'success' : 'muted'}>{u.enabled ? t('usersAdmin.enabled') : t('usersAdmin.disabled')}</Badge></Td>
                <Td className="whitespace-nowrap text-xs">{date(u.createdAt)}</Td>
                <Td className="text-right">
                  <Button size="icon" variant="ghost" aria-label={t('common.edit')} disabled={u.id === me?.id}
                    onClick={() => setEdit({ user: u, roles: u.roles, enabled: u.enabled, operatorId: u.operatorId ? String(u.operatorId) : '' })}><Pencil className="h-4 w-4" /></Button>
                </Td>
              </Tr>
            ))}</TBody>
          </Table>
          {q.data && <Pagination page={q.data.page} totalPages={q.data.totalPages} onChange={setPage} />}
        </Card>
      )}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title={t('usersAdmin.editTitle')}
        description={edit ? `${edit.user.firstName} ${edit.user.lastName} · ${edit.user.email}` : undefined}
        footer={<><Button variant="ghost" onClick={() => setEdit(null)}>{t('common.cancel')}</Button><Button disabled={!edit?.roles.length} loading={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button></>}>
        {edit && (
          <div className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium">{t('usersAdmin.roles')}</legend>
              {ROLES.map((r) => <Checkbox key={r} label={t(`role.${r}`)} checked={edit.roles.includes(r)} onChange={() => toggleRole(r)} />)}
            </fieldset>
            {edit.roles.includes('OPERATOR') && (
              <Field label={t('usersAdmin.operator')} htmlFor="ue-op">
                <Select id="ue-op" value={edit.operatorId} onChange={(e) => setEdit({ ...edit, operatorId: e.target.value })}>
                  <option value="">—</option>{operators.data?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </Select>
              </Field>
            )}
            <Checkbox label={t('usersAdmin.enabled')} checked={edit.enabled} onChange={(e) => setEdit({ ...edit, enabled: e.target.checked })} />
          </div>
        )}
      </Dialog>
    </div>
  );
}
