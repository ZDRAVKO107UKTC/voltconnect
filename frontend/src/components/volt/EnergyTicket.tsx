import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { VoltMark } from '@/components/brand/VoltMark';
import { cn } from '@/lib/utils';

export interface TicketField { label: ReactNode; value: ReactNode; mono?: boolean }

/**
 * Digital receipt in the shape of a travel ticket: header with code, a perforated tear line,
 * a field grid and a prominent total. Used for completed charging sessions and for reservations.
 */
export function EnergyTicket({ title, code, route, fields, totalLabel, total, note, footer, className }: {
  title: ReactNode; code: ReactNode; route?: { from: ReactNode; to: ReactNode }; fields: TicketField[];
  totalLabel?: ReactNode; total?: ReactNode; note?: ReactNode; footer?: ReactNode; className?: string;
}) {
  const { t } = useTranslation();
  return (
    <article className={cn('relative overflow-hidden rounded-xl border border-border bg-card', className)}>
      <header className="flex items-center justify-between gap-3 bg-elevated px-5 py-4">
        <div className="flex items-center gap-2.5">
          <VoltMark className="h-6 w-6" />
          <div>
            <p className="eyebrow">{title}</p>
            <p className="num text-sm font-semibold">{code}</p>
          </div>
        </div>
        <span className="font-display text-xs font-semibold tracking-[0.2em] text-muted-foreground">VOLTCONNECT</span>
      </header>
      {route && (
        <div className="flex items-center gap-3 px-5 pt-5">
          <div className="min-w-0 flex-1"><p className="eyebrow">{t('volt.ticket.start')}</p><p className="num truncate text-base font-medium">{route.from}</p></div>
          <svg viewBox="0 0 80 12" className="h-3 w-16 shrink-0 text-volt" aria-hidden><circle cx="4" cy="6" r="3" fill="currentColor" /><path d="M10 6h60" stroke="currentColor" strokeDasharray="3 4" /><circle cx="76" cy="6" r="3" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
          <div className="min-w-0 flex-1 text-right"><p className="eyebrow">{t('volt.ticket.end')}</p><p className="num truncate text-base font-medium">{route.to}</p></div>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-5 gap-y-4 px-5 py-5">
        {fields.map((f, i) => (
          <div key={i} className="min-w-0">
            <dt className="eyebrow">{f.label}</dt>
            <dd className={cn('mt-1 truncate text-sm font-semibold', f.mono && 'num font-medium')}>{f.value}</dd>
          </div>
        ))}
      </dl>
      {total !== undefined && (
        <>
          <div className="relative mx-0 flex items-center" aria-hidden>
            <span className="absolute -left-2.5 h-5 w-5 rounded-full border border-border bg-background" />
            <span className="mx-4 h-px flex-1 border-t border-dashed border-border" />
            <span className="absolute -right-2.5 h-5 w-5 rounded-full border border-border bg-background" />
          </div>
          <div className="flex items-end justify-between gap-4 px-5 py-5">
            <div className="min-w-0"><p className="eyebrow">{totalLabel ?? t('volt.ticket.total')}</p>{note && <p className="mt-1 max-w-[16rem] text-[11px] leading-snug text-muted-foreground">{note}</p>}</div>
            <p className="num text-[2rem] font-medium leading-none text-volt">{total}</p>
          </div>
        </>
      )}
      {footer && <footer className="border-t border-border px-5 py-3">{footer}</footer>}
    </article>
  );
}
