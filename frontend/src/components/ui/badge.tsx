import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex items-center gap-1.5 whitespace-nowrap rounded-[5px] border px-2 py-[5px] text-[11.5px] font-semibold leading-none', {
  variants: {
    variant: {
      default: 'border-border bg-interactive/60 text-foreground',
      success: 'border-success/25 bg-success/8 text-success',
      info: 'border-info/25 bg-info/8 text-info',
      warning: 'border-warning/25 bg-warning/8 text-warning',
      danger: 'border-danger/30 bg-danger/10 text-danger',
      muted: 'border-border bg-transparent text-muted-foreground',
      accent: 'border-accent/25 bg-accent/8 text-accent',
    },
  },
  defaultVariants: { variant: 'default' },
});

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>;

/** `dot` adds a leading status dot; the text label always carries the meaning (not colour alone). */
export function Badge({ className, variant, dot, children, ...p }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants> & { dot?: boolean }) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...p}>
      {dot && <span className="h-1.5 w-1.5 rounded-[2px] bg-current" aria-hidden />}
      {children}
    </span>
  );
}
