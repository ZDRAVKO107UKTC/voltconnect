import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/** Segmented free/total meter; the numeric label carries the meaning, colour only reinforces it. */
export function AvailabilityMeter({ available, total, label, className }: { available: number; total: number; label?: string; className?: string }) {
  const { t } = useTranslation();
  const ratio = total ? available / total : 0;
  const tone = available === 0 ? 'bg-muted-foreground/40' : ratio >= 0.5 ? 'bg-volt' : 'bg-warning';
  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex items-center justify-between text-xs">
        {label && <span className="opacity-75">{label}</span>}
        <span className="ml-auto num font-medium">{available}/{total} {t('map.free')}</span>
      </div>
      <div className="flex gap-0.5" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={available} aria-label={`${available}/${total} ${t('map.free')}`}>
        {Array.from({ length: Math.max(total, 1) }).map((_, i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-[1px]', i < available ? tone : 'bg-border')} />
        ))}
      </div>
    </div>
  );
}
