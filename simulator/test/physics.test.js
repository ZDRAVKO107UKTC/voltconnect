import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, chargingPowerKw } from '../src/physics.js';

test('DC power tapers above 50 % state of charge', () => {
  const low = chargingPowerKw({ dc: true, connectorKw: 150, carMaxKw: 150, soc: 30 });
  const high = chargingPowerKw({ dc: true, connectorKw: 150, carMaxKw: 150, soc: 90 });
  assert.equal(low, 150);
  assert.ok(high < low / 2);
});

test('AC power is limited by the car onboard charger', () => {
  assert.equal(chargingPowerKw({ dc: false, connectorKw: 22, carMaxKw: 11, soc: 40 }), 11 * 0.96);
});

test('one hour at 50 kW adds 50 kWh', () => {
  const r = advance({ powerKw: 50, dtSec: 3600, capacityKwh: 100, soc: 10 });
  assert.equal(Math.round(r.energyWh), 50000);
  assert.equal(Math.round(r.soc), 60);
});

test('state of charge never exceeds 100 %', () => {
  assert.equal(advance({ powerKw: 300, dtSec: 3600, capacityKwh: 50, soc: 90 }).soc, 100);
});
