import { cloneElement, forwardRef, isValidElement, type InputHTMLAttributes, type LabelHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

// 16px text on mobile (prevents iOS zoom), 14px from sm; clear hover/focus/invalid states.
const base = 'flex w-full rounded-lg border border-border bg-background/60 px-3.5 text-base text-foreground transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-subtle hover:border-input focus-visible:border-ring focus-visible:bg-background focus-visible:outline-hidden focus-visible:ring-[3px] focus-visible:ring-ring/25 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-danger/30 sm:text-sm';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(base, 'h-11', className)} {...p} />
));
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn(base, 'min-h-[96px] py-2.5 leading-relaxed', className)} {...p} />
));
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(base, 'vc-select h-11 appearance-none pr-9', className)} {...p} />
));
Select.displayName = 'Select';

export function Label({ className, ...p }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-[13px] font-semibold text-foreground', className)} {...p} />;
}

/** Label + control + validation message, wired for screen readers. */
export function Field({ label, htmlFor, error, hint, children, className }: { label: ReactNode; htmlFor: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {isValidElement<Record<string, unknown>>(children)
        ? cloneElement(children, {
            'aria-invalid': error ? true : undefined,
            'aria-describedby': error ? `${htmlFor}-error` : hint ? `${htmlFor}-hint` : undefined,
          })
        : children}
      {hint && !error && <p id={`${htmlFor}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p id={`${htmlFor}-error`} role="alert" className="flex items-center gap-1 text-xs font-medium text-danger"><AlertCircle className="h-3.5 w-3.5" aria-hidden />{error}</p>}
    </div>
  );
}

// forwardRef is required: react-hook-form reads `checked` through the ref (without it the value is the string "on").
export const Checkbox = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }>(
  ({ label, className, ...p }, ref) => (
    <label className={cn('inline-flex min-h-[24px] cursor-pointer items-center gap-2.5 text-sm', className)}>
      <input ref={ref} type="checkbox" className="h-4 w-4 shrink-0 cursor-pointer rounded border-input accent-[hsl(var(--primary))]" {...p} />
      {label}
    </label>
  ),
);
Checkbox.displayName = 'Checkbox';
