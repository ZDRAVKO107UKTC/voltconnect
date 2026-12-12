import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FileDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { download } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { toQuery } from '@/lib/analytics';
import type { AFilter } from './AnalyticsFilters';

export function ExportButtons({ report, filter }: { report: 'revenue' | 'stations'; filter: AFilter }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (format: 'csv' | 'pdf') => {
    setBusy(format);
    try { await download('/analytics/export', { ...toQuery(filter), report, format }, `voltconnect-${report}.${format}`); }
    catch (e) { toast.error(errorMessage(e, t)); } finally { setBusy(null); }
  };
  return (
    <div className="flex gap-1">
      <Button size="sm" variant="outline" loading={busy === 'csv'} onClick={() => run('csv')}><FileDown className="h-3.5 w-3.5" />CSV</Button>
      <Button size="sm" variant="outline" loading={busy === 'pdf'} onClick={() => run('pdf')}><FileDown className="h-3.5 w-3.5" />PDF</Button>
    </div>
  );
}
