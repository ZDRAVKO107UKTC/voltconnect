import type { ReactNode } from 'react';
import { Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Photo } from '@/components/photo/Photo';

/** Sign-in layout: form column, plus a photo panel beside it on large screens. */
export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="relative isolate grid min-h-[calc(100dvh-3.5rem)] lg:grid-cols-[1fr_minmax(0,0.9fr)]">
      <div className="relative flex items-start justify-center px-4 py-14 sm:py-20">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 bg-[radial-gradient(50%_60%_at_50%_0%,hsl(var(--primary)/0.12),transparent)]" aria-hidden />
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex flex-col items-center text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-[18px] bg-foreground shadow-pop" aria-hidden>
              <Zap className="h-8 w-8 fill-primary text-primary" />
            </span>
            <h1 className="mt-6 text-[2rem] font-semibold leading-tight tracking-[-0.03em]">{title}</h1>
            {subtitle && <p className="mt-2 text-[17px] text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="space-y-5 rounded-3xl bg-card p-6 shadow-card ring-1 ring-foreground/6 sm:p-8">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
      </div>
      <figure className="relative m-3 hidden overflow-hidden rounded-3xl lg:block">
        <Photo id="auth" alt={t('volt.photo.auth')} sizes="45vw" eager />
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/75 via-black/10 to-transparent" aria-hidden />
        <figcaption className="absolute inset-x-0 bottom-0 p-8 text-white">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/70">VoltConnect</p>
          <p className="mt-2 max-w-sm text-2xl font-semibold leading-tight tracking-[-0.02em]">{t('volt.tagline')}</p>
        </figcaption>
      </figure>
    </div>
  );
}
