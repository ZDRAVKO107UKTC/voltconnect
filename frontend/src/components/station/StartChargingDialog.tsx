import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { Connector, Vehicle } from '@/lib/types';

interface PromoValidation { code: string; discountPercent: number; valid: boolean }

export function StartChargingDialog({ connector, onClose }: { connector: Connector | null; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [vehicleId, setVehicleId] = useState('');
  const [promo, setPromo] = useState('');
  const [promoState, setPromoState] = useState<PromoValidation | null>(null);
  const [busy, setBusy] = useState(false);
  const vehicles = useQuery({ queryKey: ['vehicles'], queryFn: () => api<Vehicle[]>('/vehicles'), enabled: !!connector });

  const checkPromo = async () => {
    if (!promo.trim()) return setPromoState(null);
    try { setPromoState(await api<PromoValidation>(`/tariffs/promo/${encodeURIComponent(promo.trim())}`)); } catch (e) { toast.error(errorMessage(e, t)); }
  };

  const start = async () => {
    if (!connector) return;
    setBusy(true);
    try {
      const r = await api<{ status: string; message: string }>('/sessions/start', {
        method: 'POST', body: { connectorId: connector.id, vehicleId: vehicleId ? Number(vehicleId) : null, promoCode: promoState?.valid ? promoState.code : null },
      });
      if (r.status === 'ACCEPTED') {
        toast.success(t('station.started'));
        void qc.invalidateQueries({ queryKey: ['sessions'] });
        navigate('/charging');
      } else toast.error(r.message || t('station.rejected'));
    } catch (e) { toast.error(errorMessage(e, t)); } finally { setBusy(false); }
  };

  return (
    <Dialog open={!!connector} onOpenChange={(o) => !o && onClose()} title={t('station.startTitle')} description={t('station.startHint')}
      footer={<><Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button><Button loading={busy} onClick={start}>{t('station.startCharging')}</Button></>}>
      {connector && (
        <div className="space-y-4">
          <p className="text-sm">{t('common.connector')} #{connector.connectorNumber} · {connector.typeName} · {connector.maxPowerKw} kW</p>
          <Field label={`${t('station.selectVehicle')} (${t('common.optional')})`} htmlFor="sv">
            <Select id="sv" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
              <option value="">—</option>
              {vehicles.data?.map((v) => <option key={v.id} value={v.id}>{v.make} {v.model}{v.licensePlate ? ` (${v.licensePlate})` : ''}</option>)}
            </Select>
          </Field>
          <Field label={`${t('station.promoCode')} (${t('common.optional')})`} htmlFor="promo"
            error={promoState && !promoState.valid ? t('station.promoInvalid') : undefined}
            hint={promoState?.valid ? t('station.promoValid', { pct: promoState.discountPercent }) : undefined}>
            <div className="flex gap-2">
              <Input id="promo" value={promo} maxLength={32} onChange={(e) => { setPromo(e.target.value); setPromoState(null); }} />
              <Button type="button" variant="outline" onClick={checkPromo}>{t('station.check')}</Button>
            </div>
          </Field>
        </div>
      )}
    </Dialog>
  );
}
