// VoltConnect OCPP 1.6J simulator: connects demo charge points to the central system and drives them.
import { config, connectorLayout } from './config.js';
import { ChargePoint } from './chargePoint.js';
import { startControlServer } from './control.js';

const log = (msg) => console.log(new Date().toISOString(), msg);

if (!config.password) {
  log('SIM_STATION_PASSWORD is not set - charge points cannot authenticate');
}

const clock = { speed: config.speed };
const state = { autoSessions: config.autoSessions };
const stations = new Map();

for (let n = 1; n <= config.stationCount; n++) {
  const num = String(n).padStart(3, '0');
  const id = config.stationPrefix + num;
  const cp = new ChargePoint({ id, layout: connectorLayout(n), url: config.csmsUrl, password: config.password, clock, log,
    meterIntervalSec: config.meterIntervalSec });
  stations.set(id, cp);
  if (!config.skip.has(num)) {
    // Stagger connections so the central system is not hit by 50 handshakes at once.
    setTimeout(() => cp.connect(), 500 + n * 300);
  }
}

// Automatic background traffic: drivers arrive with RFID cards, faults happen and get repaired.
setInterval(async () => {
  const now = Date.now();
  for (const cp of stations.values()) cp.expireReservations(now);
  if (!state.autoSessions || config.idTags.length === 0) return;

  const all = [...stations.values()].filter((s) => s.connected);
  const active = all.flatMap((s) => s.connectors.filter((c) => c.tx?.source === 'local')).length;
  if (active < config.maxAutoSessions && Math.random() < 0.6) {
    const cp = all[Math.floor(Math.random() * all.length)];
    const c = cp?.connectors.find((x) => x.status === 'Available');
    if (c) {
      const tag = config.idTags[Math.floor(Math.random() * config.idTags.length)];
      cp.startTransaction(c, tag, 'local').catch((e) => log(`${cp.id}: auto start failed ${e.message}`));
    }
  }
  if (Math.random() < 0.03) {
    const cp = all[Math.floor(Math.random() * all.length)];
    const c = cp?.connectors.find((x) => x.status === 'Available');
    if (c) {
      const code = ['ConnectorLockFailure', 'HighTemperature', 'PowerMeterFailure', 'EVCommunicationError'][Math.floor(Math.random() * 4)];
      log(`${cp.id}: random fault ${code} on connector ${c.id}`);
      await cp.fault(c.id, code).catch(() => {});
      setTimeout(() => cp.recover(c.id), (120000 + Math.random() * 180000) / clock.speed);
    }
  }
}, 20000);

startControlServer({ stations, clock, state, config, log });
log(`Simulator started: ${config.stationCount - config.skip.size} charge points -> ${config.csmsUrl}`);
