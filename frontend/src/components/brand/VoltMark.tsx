import { cn } from '@/lib/utils';

/**
 * VoltConnect symbol: a "V" drawn as a circuit trace between three network nodes, with a
 * secondary energy-blue trace feeding the junction. Built on a 32-unit grid so it stays legible at 16×16.
 */
export function VoltMark({ className, mono = false, animated = false, title }: { className?: string; mono?: boolean; animated?: boolean; title?: string }) {
  const main = mono ? 'currentColor' : 'hsl(var(--volt))';
  const trace = mono ? 'currentColor' : 'hsl(var(--accent))';
  return (
    <svg viewBox="0 0 32 32" className={cn('shrink-0', className)} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path d="M7 8.5 16 24.5 25 8.5" fill="none" stroke={main} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.4 8.5 16 15" fill="none" stroke={trace} strokeWidth="2.2" strokeLinecap="round" opacity={mono ? 0.6 : 1} />
      {animated && <path d="M7 8.5 16 24.5 25 8.5" fill="none" stroke="hsl(var(--background))" strokeWidth="1.2" strokeLinecap="round" className="energy-dash" opacity="0.7" />}
      <circle cx="7" cy="8.5" r="2.6" fill={main} />
      <circle cx="25" cy="8.5" r="2.6" fill={main} />
      <circle cx="16" cy="24.5" r="2.6" fill={main} />
    </svg>
  );
}

/** Horizontal lockup: symbol + wordmark ("Volt" in display weight, "Connect" lighter). */
export function VoltLogo({ className, mono = false, compact = false }: { className?: string; mono?: boolean; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background">
        <VoltMark className="h-6 w-6" mono={mono} />
      </span>
      {!compact && (
        <span className="font-display text-[17px] leading-none tracking-[-0.03em]">
          <span className="font-bold">Volt</span><span className="font-normal text-muted-foreground">Connect</span>
        </span>
      )}
    </span>
  );
}

/** Branded loader: the three nodes light up in sequence along the V. */
export function VoltLoader({ label, className }: { label: string; className?: string }) {
  return (
    <span role="status" className={cn('inline-flex flex-col items-center gap-3 text-muted-foreground', className)}>
      <svg viewBox="0 0 32 32" className="h-10 w-10" aria-hidden>
        <path d="M7 8.5 16 24.5 25 8.5" fill="none" stroke="hsl(var(--border))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7 8.5 16 24.5 25 8.5" fill="none" stroke="hsl(var(--volt))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength="100" strokeDasharray="30 70" style={{ animation: 'vgTrace 1.2s linear infinite' }} />
        {[[7, 8.5, 0], [16, 24.5, 0.2], [25, 8.5, 0.4]].map(([cx, cy, d]) => (
          <circle key={cx} cx={cx} cy={cy} r="2.6" fill="hsl(var(--volt))" style={{ animation: `vgBlink 1.2s ${d}s ease-in-out infinite` }} />
        ))}
      </svg>
      <span className="eyebrow">{label}</span>
    </span>
  );
}
