import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowDownLeft, ArrowUpRight, Check, Copy, Pause, Play, Search, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form';
import { EmptyState, ErrorState, LoadingRows } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/useDebounced';
import { cn } from '@/lib/utils';

interface Msg { id: number; stationId: number | null; ocppId: string | null; direction: 'IN' | 'OUT'; messageType: string; uniqueId: string | null; action: string | null; payload: string; createdAt: string }
type Dir = 'ALL' | 'IN' | 'OUT';
type Kind = 'ALL' | 'CALL' | 'CALLRESULT' | 'CALLERROR';

const KIND_TONE: Record<string, string> = { CALL: 'text-accent border-accent/40', CALLRESULT: 'text-success border-success/40', CALLERROR: 'text-danger border-danger/40' };

/** Syntax-highlighted JSON. Built from tokens (no innerHTML), so payload text can never inject markup. */
function JsonView({ text }: { text: string }) {
  let pretty = text;
  try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch { /* keep raw */ }
  const parts = pretty.split(/("(?:\\.|[^"\\])*"(?:\s*:)?|\b-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\btrue\b|\bfalse\b|\bnull\b)/g);
  return (
    <pre className="scroll-thin overflow-auto whitespace-pre-wrap break-all font-mono text-[12px] leading-relaxed">
      {parts.map((p, i) => {
        if (!p) return null;
        const cls = /^".*:$/.test(p.replace(/\s/g, '')) ? 'text-accent' : p.startsWith('"') ? 'text-volt' : /^(true|false|null)$/.test(p) ? 'text-warning' : /^-?\d/.test(p) ? 'text-[#A88BFF]' : 'text-muted-foreground';
        return <span key={i} className={cls}>{p}</span>;
      })}
    </pre>
  );
}

const p2 = (n: number, l = 2) => String(n).padStart(l, '0');
const hms = (iso: string) => { const d = new Date(iso); return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}.${p2(d.getMilliseconds(), 3)}`; };

export default function OcppMonitor() {
  const { t } = useTranslation();
  const [paused, setPaused] = useState(false);
  const [q, setQ] = useState('');
  const [dir, setDir] = useState<Dir>('ALL');
  const [kind, setKind] = useState<Kind>('ALL');
  const [sel, setSel] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const dq = useDebounced(q);
  const frozen = useRef<Msg[] | null>(null);
  const live = useQuery({ queryKey: ['admin-ocpp', 'monitor'], queryFn: () => api<Msg[]>('/admin/ocpp-messages', { query: { size: 400 } }), refetchInterval: paused ? false : 3_000 });
  if (!paused) frozen.current = null; else if (!frozen.current && live.data) frozen.current = live.data;
  const data = (paused ? frozen.current : live.data) ?? [];

  // Pair CALL ↔ CALLRESULT/CALLERROR by OCPP unique id to show processing time and the call's action on replies.
  const pairs = useMemo(() => {
    const m = new Map<string, { call?: Msg; reply?: Msg }>();
    data.forEach((x) => { if (!x.uniqueId) return; const k = `${x.ocppId}|${x.uniqueId}`; const e = m.get(k) ?? {}; if (x.messageType === 'CALL') e.call = x; else e.reply = x; m.set(k, e); });
    return m;
  }, [data]);
  const pairOf = (x: Msg) => (x.uniqueId ? pairs.get(`${x.ocppId}|${x.uniqueId}`) : undefined);
  const ms = (x: Msg) => { const p = pairOf(x); return p?.call && p.reply ? new Date(p.reply.createdAt).getTime() - new Date(p.call.createdAt).getTime() : null; };

  const rows = data.filter((x) => (dir === 'ALL' || x.direction === dir) && (kind === 'ALL' || x.messageType === kind)
    && (!dq || `${x.ocppId} ${x.action ?? pairOf(x)?.call?.action ?? ''} ${x.uniqueId} ${x.payload}`.toLowerCase().includes(dq.toLowerCase())));
  const selected = data.find((x) => x.id === sel) ?? null;
  const pair = selected ? pairOf(selected) : undefined;
  const lastMinute = data.filter((x) => Date.now() - new Date(x.createdAt).getTime() < 60_000).length;

  const copy = async () => {
    if (!selected) return;
    await navigator.clipboard.writeText(selected.payload);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };
  const seg = (active: boolean) => cn('h-8 rounded-md px-2.5 text-xs font-semibold transition-colors', active ? 'bg-interactive text-foreground' : 'text-muted-foreground hover:text-foreground');

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow flex items-center gap-2 text-primary"><span className="h-px w-6 bg-primary" aria-hidden />OCPP 1.6J</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">{t('volt.ocpp.title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('volt.ocpp.subtitle')}</p>
        </div>
        <div className="flex items-center gap-4">
          <p className="num text-right text-xs text-muted-foreground"><span className="block text-lg text-foreground">{lastMinute}</span>{t('volt.ocpp.rate')}</p>
          <Button variant={paused ? 'default' : 'secondary'} onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
            {paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}{paused ? t('volt.ocpp.resume') : t('volt.ocpp.pause')}
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" className="pl-9" placeholder={t('volt.ocpp.search')} aria-label={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex rounded-lg border border-border p-0.5" role="group" aria-label={t('logs.direction')}>
          {(['ALL', 'IN', 'OUT'] as Dir[]).map((d) => <button key={d} type="button" aria-pressed={dir === d} onClick={() => setDir(d)} className={seg(dir === d)}>{d === 'ALL' ? t('volt.ocpp.all') : t(`volt.ocpp.${d.toLowerCase()}`)}</button>)}
        </div>
        <div className="flex rounded-lg border border-border p-0.5" role="group" aria-label="Type">
          {(['ALL', 'CALL', 'CALLRESULT', 'CALLERROR'] as Kind[]).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={cn(seg(kind === k), 'font-mono')}>{k === 'ALL' ? t('volt.ocpp.all') : k}</button>)}
        </div>
      </div>
      {paused && <p role="status" className="rounded-md border border-warning/30 bg-warning/[0.07] px-3 py-2 text-xs text-warning">{t('volt.ocpp.paused')}</p>}

      {live.isError ? <ErrorState error={live.error} onRetry={() => live.refetch()} /> : live.isLoading ? <LoadingRows rows={8} /> : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <section className="vg-panel overflow-hidden" aria-label={t('volt.ocpp.stream')}>
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <h2 className="eyebrow">{t('volt.ocpp.stream')}</h2>
              <span className="num text-xs text-muted-foreground" aria-live="polite">{t('volt.ocpp.count', { n: rows.length })}</span>
            </div>
            {!rows.length ? <div className="p-4"><EmptyState title={t('volt.ocpp.empty')} /></div> : (
              <div className="scroll-thin max-h-[68vh] overflow-auto">
                <table className="w-full min-w-[720px] text-left text-[12.5px]">
                  <thead className="sticky top-0 z-10 bg-card font-mono text-[10.5px] uppercase tracking-[0.08em] text-subtle">
                    <tr><th className="px-4 py-2 font-medium">{t('volt.ocpp.time')}</th><th className="px-2 py-2 font-medium" aria-label={t('logs.direction')} /><th className="px-2 py-2 font-medium">{t('volt.ocpp.station')}</th><th className="px-2 py-2 font-medium">Type</th><th className="px-2 py-2 font-medium">{t('logs.action')}</th><th className="px-2 py-2 font-medium">{t('volt.ocpp.correlation')}</th><th className="px-4 py-2 text-right font-medium">{t('volt.ocpp.duration')}</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((x) => {
                      const d = ms(x);
                      const action = x.action ?? pairOf(x)?.call?.action ?? '—';
                      const awaiting = x.messageType === 'CALL' && !pairOf(x)?.reply;
                      return (
                        <tr key={x.id} onClick={() => setSel(x.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(x.id); } }} tabIndex={0} aria-selected={sel === x.id}
                          className={cn('cursor-pointer border-t border-border/60 outline-hidden transition-colors hover:bg-interactive/50 focus-visible:bg-interactive', sel === x.id && 'bg-primary/[0.07] hover:bg-primary/9')}>
                          <td className="num whitespace-nowrap px-4 py-2 text-muted-foreground">{hms(x.createdAt)}</td>
                          <td className="px-2 py-2">{x.direction === 'IN' ? <ArrowDownLeft className="h-3.5 w-3.5 text-accent" aria-label={t('volt.ocpp.in')} /> : <ArrowUpRight className="h-3.5 w-3.5 text-volt" aria-label={t('volt.ocpp.out')} />}</td>
                          <td className="num whitespace-nowrap px-2 py-2">{x.ocppId ?? '—'}</td>
                          <td className="px-2 py-2"><span className={cn('rounded-[4px] border px-1.5 py-px font-mono text-[10px]', KIND_TONE[x.messageType] ?? 'border-border')}>{x.messageType}</span></td>
                          <td className="whitespace-nowrap px-2 py-2 font-semibold">{action}</td>
                          <td className="num max-w-36 truncate px-2 py-2 text-subtle" title={x.uniqueId ?? ''}>{x.uniqueId ?? '—'}</td>
                          <td className="num whitespace-nowrap px-4 py-2 text-right">{d != null ? `${d} ms` : awaiting ? <span className="text-warning">{t('volt.ocpp.pending')}</span> : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="vg-panel flex flex-col xl:sticky xl:top-20 xl:max-h-[calc(100dvh-7rem)]" aria-label={t('volt.ocpp.inspector')}>
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <h2 className="eyebrow">{t('volt.ocpp.inspector')}</h2>
              {selected && <Button size="sm" variant="ghost" onClick={copy}>{copied ? <Check className="h-3.5 w-3.5 text-success" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}{copied ? t('volt.ocpp.copied') : t('volt.ocpp.copy')}</Button>}
            </div>
            {!selected ? <p className="p-6 text-sm text-muted-foreground">{t('volt.ocpp.pick')}</p> : (
              <div className="scroll-thin flex-1 space-y-4 overflow-auto p-4">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  {[
                    [t('volt.ocpp.station'), selected.ocppId ?? '—'], [t('logs.action'), selected.action ?? pair?.call?.action ?? '—'],
                    ['Type', selected.messageType], [t('logs.direction'), selected.direction === 'IN' ? t('volt.ocpp.in') : t('volt.ocpp.out')],
                    [t('volt.ocpp.time'), `${new Date(selected.createdAt).toLocaleDateString()} ${hms(selected.createdAt)}`], [t('volt.ocpp.duration'), ms(selected) != null ? `${ms(selected)} ms` : '—'],
                  ].map(([k, v]) => <div key={k}><dt className="eyebrow text-[10px]">{k}</dt><dd className="num mt-0.5 break-all text-foreground">{v}</dd></div>)}
                  <div className="col-span-2"><dt className="eyebrow text-[10px]">{t('volt.ocpp.correlation')}</dt><dd className="num mt-0.5 break-all">{selected.uniqueId ?? '—'}</dd></div>
                </dl>
                <div className="vg-inset p-3"><JsonView text={selected.payload} /></div>
                <div>
                  <p className="eyebrow mb-2 text-[10px]">{t('volt.ocpp.pair')}</p>
                  {pair?.call && pair.reply ? (
                    <div className="space-y-2">
                      {[pair.call, pair.reply].filter((m) => m.id !== selected.id).map((m) => (
                        <button key={m.id} type="button" onClick={() => setSel(m.id)} className="w-full rounded-md border border-border p-2 text-left hover:border-input">
                          <span className={cn('rounded-[4px] border px-1.5 py-px font-mono text-[10px]', KIND_TONE[m.messageType])}>{m.messageType}</span>
                          <span className="num ml-2 text-xs text-muted-foreground">{hms(m.createdAt)}</span>
                          <span className="mt-1 block truncate font-mono text-[11px] text-subtle">{m.payload}</span>
                        </button>
                      ))}
                    </div>
                  ) : <p className="text-xs text-muted-foreground">{t('volt.ocpp.noPair')}</p>}
                </div>
                <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground"><ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-success" aria-hidden />{t('volt.ocpp.redacted')}</p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
