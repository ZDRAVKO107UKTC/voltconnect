import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/feedback';

/** VoltGrid series: token-based so each theme keeps >= 3:1 non-text contrast against its card surface. */
export const SERIES = { green: 'hsl(var(--volt))', sky: 'hsl(var(--accent))', amber: 'hsl(var(--warning))', red: 'hsl(var(--danger))', blue: '#6C8CFF', violet: '#A88BFF', teal: 'hsl(var(--success))', pink: '#FF7AB6' } as const;
export const CHART_COLORS = [SERIES.green, SERIES.sky, SERIES.amber, SERIES.violet, SERIES.red, SERIES.teal, SERIES.pink];
export const axis = { fontSize: 11, fontFamily: '"IBM Plex Mono", monospace', stroke: 'hsl(var(--muted-foreground))', tickLine: false, axisLine: false };
export const grid = { strokeDasharray: '3 3', stroke: 'hsl(var(--border))', vertical: false };
export const tooltipStyle = {
  contentStyle: { background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12, boxShadow: '0 16px 36px -16px rgb(0 0 0 / 0.6)' },
  labelStyle: { color: 'hsl(var(--foreground))', fontWeight: 600 },
  itemStyle: { color: 'hsl(var(--foreground))' },
  cursor: { fill: 'hsl(var(--interactive) / 0.5)' },
};

export function ChartCard({ title, description, loading, empty, children, className = '', actions }: { title: ReactNode; description?: ReactNode; loading?: boolean; empty?: boolean; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div><CardTitle>{title}</CardTitle>{description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}</div>
        {actions}
      </CardHeader>
      <CardContent className="h-72">
        {loading ? <Skeleton className="h-full" /> : empty ? <p className="flex h-full items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">—</p> : children}
      </CardContent>
    </Card>
  );
}
