import * as D from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Button } from './button';

// Radix gives focus trap, Esc to close and focus return; blur is only used to signal a dismissible background.
export function Dialog({ open, onOpenChange, title, description, children, footer, wide }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; description?: ReactNode; children?: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-1000 bg-black/65 data-[state=open]:animate-fade-in" />
        <D.Content className={cn('fixed left-1/2 top-1/2 z-1001 flex max-h-[90dvh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-border bg-card shadow-pop data-[state=open]:animate-pop-in', wide ? 'max-w-3xl' : 'max-w-lg')}>
          <div className="flex items-start justify-between gap-4 px-7 pb-2 pt-6">
            <div className="min-w-0">
              <D.Title className="font-display text-xl font-semibold leading-snug tracking-tight">{title}</D.Title>
              {description ? <D.Description className="mt-1 text-sm text-muted-foreground">{description}</D.Description> : <D.Description className="sr-only">{String(title)}</D.Description>}
            </div>
            <D.Close asChild><Button variant="ghost" size="icon-sm" className="-mr-2 -mt-1" aria-label={t('common.close')}><X className="h-4 w-4" /></Button></D.Close>
          </div>
          {children && <div className="scroll-thin overflow-y-auto px-7 py-4">{children}</div>}
          {footer && <div className="flex flex-wrap justify-end gap-2 px-7 pb-6 pt-3">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Left-side drawer (mobile navigation) with the same a11y guarantees as Dialog. */
export function Sheet({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-1000 bg-black/65 data-[state=open]:animate-fade-in" />
        <D.Content className="fixed inset-y-0 left-0 z-1001 flex w-[min(20rem,85vw)] flex-col border-r border-border bg-surface shadow-pop data-[state=open]:animate-slide-in" aria-describedby={undefined}>
          <D.Title className="sr-only">{title}</D.Title>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
export const SheetClose = D.Close;

export function ConfirmDialog({ open, onOpenChange, title, description, onConfirm, loading, destructive }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; description?: ReactNode; onConfirm: () => void; loading?: boolean; destructive?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={description}
      footer={<>
        <Button variant="outline" onClick={() => onOpenChange(false)}>{t('common.cancel')}</Button>
        <Button variant={destructive ? 'destructive' : 'default'} loading={loading} onClick={onConfirm}>{t('common.confirm')}</Button>
      </>} />
  );
}
