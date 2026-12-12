import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FlaskConical, Plus, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox, Field, Input, Select } from '@/components/ui/form';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { VoltLoader, VoltLogo, VoltMark } from '@/components/brand/VoltMark';
import { ConnectorMatrix, type MatrixItem } from '@/components/volt/ConnectorMatrix';
import { EnergyFlow, type FlowNode } from '@/components/volt/EnergyFlow';
import { EnergyRing } from '@/components/volt/EnergyRing';
import { EnergyTicket } from '@/components/volt/EnergyTicket';
import { LiveMetric } from '@/components/volt/LiveMetric';
import { PowerSpectrum } from '@/components/volt/PowerSpectrum';
import { SignalPulse } from '@/components/volt/SignalPulse';
import { VoltNode } from '@/components/volt/VoltNode';
import type { MarkerStatus } from '@/lib/types';

// Fixed sample values: this page only exists in development builds and is labelled as sample data.
const MATRIX: MatrixItem[] = [
  { id: 1, connectorNumber: 1, typeName: 'CCS2', typeCode: 'CCS2', currentType: 'DC', maxPowerKw: 150, status: 'CHARGING', livePowerKw: 92.4 },
  { id: 2, connectorNumber: 2, typeName: 'CCS2', typeCode: 'CCS2', currentType: 'DC', maxPowerKw: 150, status: 'AVAILABLE' },
  { id: 3, connectorNumber: 3, typeName: 'Type 2', typeCode: 'TYPE2', currentType: 'AC', maxPowerKw: 22, status: 'AVAILABLE', reserved: true },
  { id: 4, connectorNumber: 4, typeName: 'CHAdeMO', typeCode: 'CHADEMO', currentType: 'DC', maxPowerKw: 50, status: 'FAULTED' },
] as MatrixItem[];
const STATUSES: MarkerStatus[] = ['AVAILABLE', 'LIMITED', 'OCCUPIED', 'FAULTED', 'OFFLINE'];
const FLOW: FlowNode[] = Array.from({ length: 12 }, (_, i) => ({ id: i, label: `#${i + 1}`, status: STATUSES[i % 5], load: (i % 4) / 3 }));
const SWATCHES = ['background', 'surface', 'elevated', 'interactive', 'border', 'volt', 'accent', 'success', 'warning', 'danger', 'foreground', 'muted-foreground'];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-t border-border pt-8">
      <h2 className="eyebrow text-primary">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignSystem() {
  const { t } = useTranslation();
  return (
    <div className="space-y-10 pb-16">
      <header>
        <VoltLogo />
        <h1 className="mt-6 text-4xl font-semibold tracking-tight">{t('volt.showcase.title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('volt.showcase.subtitle')}</p>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-warning/30 bg-warning/[0.07] px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-warning"><FlaskConical className="h-3.5 w-3.5" aria-hidden />{t('volt.showcase.sample')}</p>
      </header>

      <Section title={t('volt.showcase.colors')}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {SWATCHES.map((s) => (
            <li key={s} className="overflow-hidden rounded-lg border border-border">
              <span className="block h-16" style={{ background: `hsl(var(--${s}))` }} />
              <span className="block px-2.5 py-2 font-mono text-[11px]">--{s}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-6">
          <VoltMark className="h-12 w-12" /><VoltMark className="h-12 w-12" mono /><VoltLogo compact /><VoltLoader label="Loading" />
        </div>
      </Section>

      <Section title={t('volt.showcase.type')}>
        <p className="text-5xl font-semibold tracking-[-0.04em]">Space Grotesk — Бъдещето е свързано.</p>
        <p className="max-w-2xl text-base leading-relaxed">Manrope — Наличност, резервации и зареждане в реално време. Availability, reservations and charging in real time.</p>
        <p className="num text-3xl">IBM Plex Mono — 148.6 kW · 42.17 kWh · 0.39 €</p>
        <p className="eyebrow">Eyebrow · 01 — Section</p>
      </Section>

      <Section title={t('volt.showcase.controls')}>
        <div className="flex flex-wrap gap-3">
          <Button><Zap className="h-4 w-4" />Primary</Button><Button variant="secondary">Secondary</Button><Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button><Button variant="accent">Accent</Button><Button variant="destructive">Destructive</Button>
          <Button loading>Loading</Button><Button disabled>Disabled</Button><Button size="icon" aria-label="Add"><Plus className="h-4 w-4" /></Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['default', 'success', 'info', 'warning', 'danger', 'muted', 'accent'] as const).map((v) => <Badge key={v} variant={v}>{v}</Badge>)}
        </div>
        <div className="grid max-w-3xl gap-4 sm:grid-cols-3">
          <Field label="Input" htmlFor="ds-i"><Input id="ds-i" placeholder="VC-DEMO-001" /></Field>
          <Field label="Select" htmlFor="ds-s"><Select id="ds-s"><option>CCS2</option><option>Type 2</option></Select></Field>
          <Field label="Invalid" htmlFor="ds-e" error="Error message"><Input id="ds-e" defaultValue="—" /></Field>
        </div>
        <Checkbox label="Checkbox" defaultChecked />
      </Section>

      <Section title={t('volt.showcase.signature')}>
        <div className="flex flex-wrap items-center gap-6">
          {(['online', 'unstable', 'offline', 'fault'] as const).map((s) => <SignalPulse key={s} state={s} />)}
        </div>
        <div className="flex flex-wrap items-end gap-6">
          {STATUSES.map((s) => <VoltNode key={s} status={s} available={s === 'OCCUPIED' || s === 'OFFLINE' ? 0 : 2} total={4} size={48} label />)}
          <VoltNode status="AVAILABLE" available={3} total={4} size={48} selected label />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="vg-panel p-4"><EnergyRing soc={64} powerKw={92} maxPowerKw={150} energyKwh={31.2} size={240} /></div>
          <div className="vg-panel p-4"><EnergyRing soc={null} powerKw={11} maxPowerKw={22} energyKwh={7.45} size={240} /></div>
          <div className="vg-panel p-4"><EnergyRing soc={80} powerKw={0} maxPowerKw={150} energyKwh={42.1} phase="completed" size={240} /></div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="vg-panel p-4"><ConnectorMatrix items={MATRIX} /></div>
          <div className="vg-panel p-4"><PowerSpectrum items={[{ id: 1, label: 'Sofia Business Park', kw: 184, sessions: 3 }, { id: 2, label: 'Plovdiv Mall', kw: 92, sessions: 2 }, { id: 3, label: 'Varna Sea Garden', kw: 41, sessions: 2 }, { id: 4, label: 'Burgas Port', kw: 11, sessions: 1 }]} /></div>
        </div>
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="vg-panel p-4"><EnergyFlow nodes={FLOW} /></div>
          <EnergyTicket title={t('volt.charge.receipt')} code="TX 100042" route={{ from: '18:02', to: '18:47' }}
            fields={[{ label: t('volt.ticket.energy'), value: '42.17 kWh', mono: true }, { label: t('volt.ticket.duration'), value: '45:12', mono: true }]}
            totalLabel={t('volt.ticket.total')} total="16.44 €" note={t('volt.charge.finalNote')} />
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <LiveMetric label="Power" value="92.4" unit="kW" tone="volt" /><LiveMetric label="Energy" value="31.20" unit="kWh" />
          <LiveMetric label="Voltage" value="402" unit="V" /><LiveMetric label="Cost" value="12.18 €" hint="estimate" size="lg" />
        </div>
      </Section>

      <Section title={t('volt.showcase.states')}>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-2"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-24" /></div>
          <EmptyState title="Empty state" description="Nothing here yet." />
          <ErrorState error={new Error('Network error')} onRetry={() => undefined} />
        </div>
      </Section>
    </div>
  );
}
