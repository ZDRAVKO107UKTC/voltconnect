import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from '@/i18n';
import bg from '@/i18n/bg';
import en from '@/i18n/en';
import { EnergyRing } from '@/components/volt/EnergyRing';
import { ConnectorMatrix, type MatrixItem } from '@/components/volt/ConnectorMatrix';
import { signalFrom } from '@/components/volt/SignalPulse';

const items = [
  { id: 1, connectorNumber: 1, typeName: 'CCS2', typeCode: 'CCS2', currentType: 'DC', maxPowerKw: 150, status: 'AVAILABLE' },
  { id: 2, connectorNumber: 2, typeName: 'Type 2', typeCode: 'TYPE2', currentType: 'AC', maxPowerKw: 22, status: 'FAULTED' },
] as MatrixItem[];

afterEach(cleanup);

describe('VoltGrid signature components', () => {
  it('EnergyRing shows delivered energy (not an invented %) when the station reports no SoC', async () => {
    await i18n.changeLanguage('en');
    render(<EnergyRing soc={null} powerKw={11} maxPowerKw={22} energyKwh={7.45} />);
    const ring = screen.getByRole('img');
    expect(ring).toHaveAccessibleName(/Energy delivered 7[.,]45 kWh/);
    expect(ring.textContent).not.toMatch(/%/);
  });

  it('EnergyRing shows state of charge when it is reported', async () => {
    await i18n.changeLanguage('en');
    render(<EnergyRing soc={64} powerKw={92} maxPowerKw={150} energyKwh={31} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(/Charge 64%/);
  });

  it('ConnectorMatrix exposes a radio group and blocks disabled connectors', async () => {
    await i18n.changeLanguage('en');
    const onSelect = vi.fn();
    render(<ConnectorMatrix items={items} selectedId={1} onSelect={onSelect} isDisabled={(c) => c.status === 'FAULTED'} />);
    const radios = screen.getAllByRole('radio');
    expect(radios[0]).toHaveAttribute('aria-checked', 'true');
    expect(radios[1]).toBeDisabled();
    fireEvent.click(radios[1]);
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(radios[0]);
    expect(onSelect).toHaveBeenCalledWith(items[0]);
  });

  it('signalFrom maps communication + heartbeat onto signal states', () => {
    expect(signalFrom('OFFLINE')).toBe('offline');
    expect(signalFrom('ONLINE', { faulted: true })).toBe('fault');
    expect(signalFrom('ONLINE', { lastHeartbeatAt: new Date().toISOString() })).toBe('online');
    expect(signalFrom('ONLINE', { lastHeartbeatAt: new Date(Date.now() - 3_600_000).toISOString(), heartbeatSeconds: 60 })).toBe('unstable');
  });
});

/** Every key present in one language must exist in the other (keeps BG/EN in sync). */
function keys(o: Record<string, unknown>, p = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v as Record<string, unknown>, `${p}${k}.`) : [`${p}${k}`]));
}
describe('i18n', () => {
  it('bg and en have identical key sets', () => {
    const a = keys(bg as Record<string, unknown>), b = keys(en as Record<string, unknown>);
    expect(a.filter((k) => !b.includes(k))).toEqual([]);
    expect(b.filter((k) => !a.includes(k))).toEqual([]);
  });
});
