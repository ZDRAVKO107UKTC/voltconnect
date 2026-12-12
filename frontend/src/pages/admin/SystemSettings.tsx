import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/form';
import { ErrorState, LoadingRows, PageHeader } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import type { Setting } from '@/lib/types';

interface SystemInfo { profiles: string[]; ocppConnections: number; browserConnections: number; javaVersion: string; usedMemoryMb: number; maxMemoryMb: number; serverTime: string }

function SettingRow({ s }: { s: Setting }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [value, setValue] = useState(s.value);
  const save = useMutation({
    mutationFn: () => api(`/admin/settings/${encodeURIComponent(s.key)}`, { method: 'PUT', body: { value } }),
    onSuccess: () => { toast.success(t('common.saved')); void qc.invalidateQueries({ queryKey: ['settings'] }); },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  return (
    <div className="grid gap-2 border-b py-3 last:border-0 md:grid-cols-[1fr_16rem_auto] md:items-center">
      <div>
        <p className="font-mono text-sm">{s.key}</p>
        <p className="text-xs text-muted-foreground">{s.description} · {dateTime(s.updatedAt)}</p>
      </div>
      <Input aria-label={s.key} value={value} maxLength={500} onChange={(e) => setValue(e.target.value)} />
      <Button size="sm" disabled={value === s.value || !value.trim()} loading={save.isPending} onClick={() => save.mutate()}><Save className="h-4 w-4" />{t('common.save')}</Button>
    </div>
  );
}

export default function SystemSettings() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ['settings'], queryFn: () => api<Setting[]>('/admin/settings') });
  const sys = useQuery({ queryKey: ['system-info'], queryFn: () => api<SystemInfo>('/admin/system'), refetchInterval: 15_000 });
  return (
    <div className="space-y-6">
      <PageHeader title={t('settings.title')} />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle className="text-base">{t('settings.parameters')}</CardTitle></CardHeader>
          <CardContent>
            {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data?.map((s) => <SettingRow key={s.key} s={s} />)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">{t('settings.system')}</CardTitle></CardHeader>
          <CardContent>
            {sys.data ? (
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-muted-foreground">{t('settings.profiles')}</dt><dd className="text-right">{sys.data.profiles.join(', ') || 'default'}</dd>
                <dt className="text-muted-foreground">{t('settings.ocppConnections')}</dt><dd className="text-right">{sys.data.ocppConnections}</dd>
                <dt className="text-muted-foreground">{t('settings.wsClients')}</dt><dd className="text-right">{sys.data.browserConnections}</dd>
                <dt className="text-muted-foreground">Java</dt><dd className="text-right">{sys.data.javaVersion}</dd>
                <dt className="text-muted-foreground">{t('settings.memory')}</dt><dd className="text-right">{sys.data.usedMemoryMb} / {sys.data.maxMemoryMb} MB</dd>
                <dt className="text-muted-foreground">{t('settings.serverTime')}</dt><dd className="text-right">{dateTime(sys.data.serverTime)}</dd>
              </dl>
            ) : sys.isError ? <ErrorState error={sys.error} /> : <LoadingRows rows={4} />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
