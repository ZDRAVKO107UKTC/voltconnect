import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadingRows, PageHeader } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { AnalyticsFilters, defaultFilter } from '@/components/admin/AnalyticsFilters';
import { ExportButtons } from '@/components/admin/ExportButtons';
import { CHART_COLORS, ChartCard, SERIES, axis, grid, tooltipStyle } from '@/components/admin/charts';
import { api } from '@/lib/api';
import { money, num } from '@/lib/format';
import { toQuery, type EfficiencyPoint, type FaultPoint, type StationStat, type TimePoint, type TypeStat } from '@/lib/analytics';

export default function Analytics() {
  const { t } = useTranslation();
  const [f, setF] = useState(defaultFilter(365));
  const [gran, setGran] = useState<'day' | 'month'>('month');
  const q = toQuery(f);
  const tl = useQuery({ queryKey: ['analytics', 'timeline', q, gran], queryFn: () => api<TimePoint[]>('/analytics/timeline', { query: { ...q, granularity: gran } }) });
  const st = useQuery({ queryKey: ['analytics', 'stations', q], queryFn: () => api<StationStat[]>('/analytics/stations', { query: { ...q, limit: 15 } }) });
  const ty = useQuery({ queryKey: ['analytics', 'types', q], queryFn: () => api<TypeStat[]>('/analytics/connector-types', { query: q }) });
  const fa = useQuery({ queryKey: ['analytics', 'faults', q, gran], queryFn: () => api<FaultPoint[]>('/analytics/faults', { query: { ...q, granularity: gran } }) });
  const ef = useQuery({ queryKey: ['analytics', 'efficiency', q], queryFn: () => api<EfficiencyPoint[]>('/analytics/efficiency', { query: q }) });

  return (
    <div className="space-y-6">
      <PageHeader title={t('nav.analytics')} actions={
        <div className="flex rounded-md border p-0.5 text-xs">{(['day', 'month'] as const).map((g) => (
          <button key={g} onClick={() => setGran(g)} className={`rounded px-3 py-1 ${gran === g ? 'bg-primary text-primary-foreground' : ''}`} aria-pressed={gran === g}>{t(g === 'day' ? 'dashboard.byDay' : 'dashboard.byMonth')}</button>
        ))}</div>} />
      <AnalyticsFilters value={f} onChange={setF} />
      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard title={t('dashboard.revenueChart')} loading={tl.isLoading} empty={!tl.data?.length} actions={<ExportButtons report="revenue" filter={f} />}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={tl.data}><CartesianGrid {...grid} /><XAxis dataKey="period" {...axis} minTickGap={15} /><YAxis {...axis} /><Tooltip {...tooltipStyle} formatter={(v) => money(Number(v))} />
              <Bar dataKey="revenue" name={t('dashboard.revenue')} fill={SERIES.green} radius={[4, 4, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title={`${t('dashboard.energyChart')} / ${t('dashboard.sessions')}`} loading={tl.isLoading} empty={!tl.data?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={tl.data}><CartesianGrid {...grid} /><XAxis dataKey="period" {...axis} minTickGap={15} /><YAxis yAxisId="l" {...axis} /><YAxis yAxisId="r" orientation="right" {...axis} />
              <Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 12 }} />
              <Line yAxisId="l" dataKey="energyKwh" name="kWh" stroke={SERIES.sky} strokeWidth={2} dot={false} />
              <Line yAxisId="r" dataKey="sessions" name={t('dashboard.sessions')} stroke={SERIES.amber} strokeWidth={2} dot={false} /></LineChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title={t('dashboard.connectorTypes')} loading={ty.isLoading} empty={!ty.data?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart><Pie data={ty.data} dataKey="sessions" nameKey="connectorType" outerRadius={95} label={{ fontSize: 11 }}>
              {ty.data?.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 12 }} /></PieChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title={t('dashboard.faultsChart')} loading={fa.isLoading} empty={!fa.data?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={fa.data}><CartesianGrid {...grid} /><XAxis dataKey="period" {...axis} /><YAxis {...axis} allowDecimals={false} /><Tooltip {...tooltipStyle} />
              <Bar dataKey="faults" name={t('dashboard.faultsChart')} fill={SERIES.red} radius={[4, 4, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title={t('dashboard.efficiency')} loading={ef.isLoading} empty={!ef.data?.length} className="xl:col-span-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={ef.data}><CartesianGrid {...grid} /><XAxis dataKey="period" {...axis} /><YAxis yAxisId="l" {...axis} unit="%" /><YAxis yAxisId="r" orientation="right" {...axis} />
              <Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 12 }} />
              <Line yAxisId="l" dataKey="utilizationPercent" name={t('dashboard.utilization')} stroke={SERIES.green} strokeWidth={2} />
              <Line yAxisId="r" dataKey="avgEnergyPerSession" name={t('analytics.avgEnergy')} stroke={SERIES.sky} strokeWidth={2} />
              <Line yAxisId="r" dataKey="avgRevenuePerSession" name={t('analytics.avgRevenue')} stroke={SERIES.amber} strokeWidth={2} /></LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base">{t('dashboard.topStations')}</CardTitle><ExportButtons report="stations" filter={f} /></CardHeader>
        <CardContent className="p-0">
          {st.isLoading ? <LoadingRows /> : (
            <Table>
              <THead><Tr><Th>{t('common.station')}</Th><Th>{t('common.city')}</Th><Th className="text-right">{t('dashboard.sessions')}</Th><Th className="text-right">kWh</Th><Th className="text-right">{t('dashboard.revenue')}</Th><Th className="text-right">{t('dashboard.utilization')}</Th></Tr></THead>
              <TBody>{st.data?.map((s) => (
                <Tr key={s.stationId}><Td>{s.name}</Td><Td>{s.city}</Td><Td className="text-right tabular-nums">{s.sessions}</Td><Td className="text-right tabular-nums">{num(s.energyKwh, 0)}</Td>
                  <Td className="text-right tabular-nums">{money(s.revenue)}</Td><Td className="text-right tabular-nums">{num(s.utilizationPercent, 1)}%</Td></Tr>
              ))}</TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
