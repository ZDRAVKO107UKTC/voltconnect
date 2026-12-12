import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ChargePoint } from '../src/chargePoint.js';

// A charge point that is not connected: outgoing calls are recorded instead of sent.
function offlineCp() {
  const cp = new ChargePoint({ id: 'T-1', layout: [{ kw: 50, dc: true }, { kw: 22, dc: false }], url: 'ws://unused', password: '', clock: { speed: 1 }, log: () => {} });
  cp.sent = [];
  cp.call = async (action, payload) => { cp.sent.push({ action, payload }); return {}; };
  return cp;
}

test('UnlockConnector answers Unlocked, NotSupported for unknown connectors and UnlockFailed when faulted', () => {
  const cp = offlineCp();
  assert.deepEqual(cp.handleCall('UnlockConnector', { connectorId: 1 }), { status: 'Unlocked' });
  assert.deepEqual(cp.handleCall('UnlockConnector', { connectorId: 9 }), { status: 'NotSupported' });
  cp.connectors[1].status = 'Faulted';
  assert.deepEqual(cp.handleCall('UnlockConnector', { connectorId: 2 }), { status: 'UnlockFailed' });
});

test('TriggerMessage accepts supported messages and sends them', async () => {
  const cp = offlineCp();
  assert.deepEqual(cp.handleCall('TriggerMessage', { requestedMessage: 'StatusNotification' }), { status: 'Accepted' });
  assert.deepEqual(cp.handleCall('TriggerMessage', { requestedMessage: 'FirmwareStatusNotification' }), { status: 'NotImplemented' });
  assert.deepEqual(cp.handleCall('TriggerMessage', { requestedMessage: 'Heartbeat', connectorId: 7 }), { status: 'Rejected' });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(cp.sent.filter((m) => m.action === 'StatusNotification').length, 2);
});
