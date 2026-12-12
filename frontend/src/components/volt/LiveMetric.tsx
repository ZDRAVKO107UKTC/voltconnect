import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'default' | 'volt' | 'accent' | 'warning' | 'danger' | 'success';
const TONE: Record<Tone, string> = {
  default: 'text-foreground', volt: 'text-volt', accent: 'text-accent', warning: 'text-warning', danger: 'text-danger', success: 'text-success',
};

/**
 * Telemetry readout: mono caption, large tabular value with a separate unit, optional hint.
 * `size` scales the numeral; the unit stays small so the number carries the hierarchy.
 */
export function LiveMetric({ label, value, unit, hint, tone = 'default', size = 'md', className, icon }: {
  label: ReactNode; value: ReactNode; unit?: ReactNode; hint?: ReactNode; tone?: Tone; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string; icon?: ReactNode;
}) {
  const sz = { sm: 'text-xl', md: 'text-[1.75rem]', lg: 'text-[2.4rem]', xl: 'text-[3.25rem] sm:text-[4rem]' }[size];
  return (
    <div className={cn('min-w-0', className)}>
      <p className="eyebrow flex items-center gap-1.5 [&_svg]:h-3.5 [&_svg]:w-3.5">{icon}{label}</p>
      <p className={cn('num mt-1.5 flex items-baseline gap-1.5 font-medium leading-none', sz, TONE[tone])}>
        <span className="truncate">{value}</span>
        {unit && <span className="text-[0.42em] font-normal text-muted-foreground">{unit}</span>}
      </p>
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
