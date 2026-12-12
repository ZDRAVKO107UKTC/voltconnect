import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Heart, HeartOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingRows, PageHeader } from '@/components/ui/feedback';
import { CommBadge, MarkerDot } from '@/components/ui/status';
import { api } from '@/lib/api';
import { money, num } from '@/lib/format';
import type { StationSummary } from '@/lib/types';

export default function Favorites() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['favorites'], queryFn: () => api<StationSummary[]>('/stations/favorites') });
  const remove = useMutation({ mutationFn: (id: number) => api(`/stations/${id}/favorite`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['favorites'] }) });
  return (
    <div className="space-y-6">
      <PageHeader title={t('favorites.title')} />
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.length ? (
        <EmptyState icon={<Heart className="h-6 w-6" />} title={t('favorites.empty')} action={<Button asChild><Link to="/map">{t('nav.map')}</Link></Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {q.data.map((s) => (
            <Card key={s.id}><CardContent className="space-y-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <Link to={`/stations/${s.id}`} className="flex items-center gap-2 font-semibold hover:text-primary"><MarkerDot status={s.markerStatus} />{s.name}</Link>
                <Button size="icon" variant="ghost" aria-label={t('station.removeFavorite')} onClick={() => remove.mutate(s.id)}><HeartOff className="h-4 w-4" /></Button>
              </div>
              <p className="text-sm text-muted-foreground">{s.address}, {s.city}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <CommBadge status={s.commStatus} />
                <span>{s.connectorsAvailable}/{s.connectorsTotal} {t('map.free')}</span>
                <span>· {num(s.maxPowerKw, 0)} kW</span>
                {s.pricePerKwh != null && <span>· {money(s.pricePerKwh, s.currency)}{t('common.perKwh')}</span>}
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}
    </div>
  );
}
