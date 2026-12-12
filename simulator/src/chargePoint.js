// One simulated OCPP 1.6J charge point with its connectors.
import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';
import { advance, chargingPowerKw, noise, randomCar } from './physics.js';

const CALL = 2;
const RESULT = 3;
const ERROR = 4;

export class ChargePoint {
  constructor({ id, layout, url, password, clock, log, meterIntervalSec = 10 }) {
    this.meterIntervalSec = meterIntervalSec;
    this.id = id;
    this.url = `${url}/${id}`;
    this.password = password;
    this.clock = clock; // { speed }
    this.log = log;
    this.ws = null;
    this.pending = new Map();
    this.heartbeatSec = 60;
    this.manualDisconnect = false;
    this.connected = false;
    this.connectors = layout.map((l, i) => ({
      id: i + 1, kw: l.kw, dc: l.dc, status: 'Available', errorCode: 'NoError', available: true,
      meterWh: 1_000_000 + Math.floor(Math.random() * 500_000), tx: null, reservation: null,
    }));
    this.timers = [];
  }

  // ------------------------------------------------------------------ connection
  connect() {
    this.manualDisconnect = false;
    const auth = Buffer.from(`${this.id}:${this.password}`).toString('base64');
    const ws = new WebSocket(this.url, ['ocpp1.6'], { headers: { Authorization: `Basic ${auth}` }, handshakeTimeout: 10000 });
    this.ws = ws;
    ws.on('open', () => this.onOpen());
    ws.on('message', (data) => this.onMessage(data.toString()));
    ws.on('close', () => this.onClose());
    ws.on('error', (err) => this.log(`${this.id}: ${err.message}`));
    ws.on('unexpected-response', (_req, res) => this.log(`${this.id}: handshake rejected (${res.statusCode})`));
  }

  disconnect() {
    this.manualDisconnect = true;
    this.ws?.close(1000, 'Simulated disconnect');
  }

  async onOpen() {
    this.connected = true;
    try {
      const boot = await this.call('BootNotification', {
        chargePointVendor: 'VoltSim', chargePointModel: 'Sim-' + this.connectors[0].kw + 'kW',
        chargePointSerialNumber: 'SIM-' + this.id, firmwareVersion: '3.1.0-sim',
      });
      this.heartbeatSec = boot.interval || 60;
      await this.call('StatusNotification', this.statusPayload(0, this.anyFaulted() ? 'Faulted' : 'Available'));
      for (const c of this.connectors) await this.sendStatus(c);
      this.timers.push(setInterval(() => this.call('Heartbeat', {}).catch(() => {}), this.heartbeatSec * 1000));
    } catch (e) {
      this.log(`${this.id}: boot failed ${e.message}`);
    }
  }

  onClose() {
    this.connected = false;
    this.timers.forEach(clearInterval);
    this.timers = [];
    for (const [, p] of this.pending) p.reject(new Error('closed'));
    this.pending.clear();
    if (!this.manualDisconnect) setTimeout(() => this.connect(), 5000 + Math.random() * 5000);
  }

  // ------------------------------------------------------------------ framing
  call(action, payload) {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return reject(new Error('not connected'));
      const id = randomUUID();
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`${action} timeout`)); }, 30000);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      this.ws.send(JSON.stringify([CALL, id, action, payload]));
    });
  }

  onMessage(text) {
    let msg;
    try { msg = JSON.parse(text); } catch { return; }
    const [type, id] = msg;
    if (type === RESULT || type === ERROR) {
      const p = this.pending.get(id);
      if (!p) return;
      this.pending.delete(id);
      return type === RESULT ? p.resolve(msg[2]) : p.reject(new Error(`${msg[2]}: ${msg[3]}`));
    }
    if (type === CALL) {
      const [, , action, payload] = msg;
      let response;
      try {
        response = this.handleCall(action, payload);
      } catch (e) {
        return this.ws.send(JSON.stringify([ERROR, id, 'NotImplemented', e.message, {}]));
      }
      this.ws.send(JSON.stringify([RESULT, id, response]));
    }
  }

  // ------------------------------------------------------------------ incoming commands
  handleCall(action, p) {
    switch (action) {
      case 'RemoteStartTransaction': {
        const c = this.connector(p.connectorId) || this.connectors.find((x) => x.status === 'Available');
        const reservedForTag = c?.status === 'Reserved' && c.reservation?.idTag === p.idTag;
        if (!c || !(c.status === 'Available' || c.status === 'Preparing' || reservedForTag)) return { status: 'Rejected' };
        setTimeout(() => this.startTransaction(c, p.idTag, 'remote').catch((e) => this.log(e.message)), 1500);
        return { status: 'Accepted' };
      }
      case 'RemoteStopTransaction': {
        const c = this.connectors.find((x) => x.tx?.id === p.transactionId);
        if (!c) return { status: 'Rejected' };
        setTimeout(() => this.stopTransaction(c, 'Remote').catch((e) => this.log(e.message)), 1000);
        return { status: 'Accepted' };
      }
      case 'ReserveNow': {
        const c = this.connector(p.connectorId);
        if (!c) return { status: 'Rejected' };
        if (c.status === 'Faulted') return { status: 'Faulted' };
        if (!c.available) return { status: 'Unavailable' };
        if (c.status !== 'Available') return { status: 'Occupied' };
        c.reservation = { id: p.reservationId, idTag: p.idTag, expiry: Date.parse(p.expiryDate) };
        this.setStatus(c, 'Reserved');
        return { status: 'Accepted' };
      }
      case 'CancelReservation': {
        const c = this.connectors.find((x) => x.reservation?.id === p.reservationId);
        if (!c) return { status: 'Rejected' };
        c.reservation = null;
        if (c.status === 'Reserved') this.setStatus(c, 'Available');
        return { status: 'Accepted' };
      }
      case 'ChangeAvailability': {
        const targets = p.connectorId === 0 ? this.connectors : [this.connector(p.connectorId)].filter(Boolean);
        if (!targets.length) return { status: 'Rejected' };
        const operative = p.type === 'Operative';
        let scheduled = false;
        for (const c of targets) {
          c.available = operative;
          if (c.tx) { scheduled = true; continue; }
          if (c.status !== 'Faulted') this.setStatus(c, operative ? 'Available' : 'Unavailable');
        }
        return { status: scheduled ? 'Scheduled' : 'Accepted' };
      }
      case 'Reset': {
        setTimeout(async () => {
          for (const c of this.connectors) if (c.tx) await this.stopTransaction(c, p.type === 'Hard' ? 'HardReset' : 'SoftReset').catch(() => {});
          this.manualDisconnect = true;
          this.ws?.close(1000, 'Reset');
          setTimeout(() => this.connect(), 3000);
        }, 500);
        return { status: 'Accepted' };
      }
      case 'TriggerMessage':
        return { status: this.trigger(p.requestedMessage, p.connectorId) };
      case 'UnlockConnector': {
        const c = this.connector(p.connectorId);
        if (!c) return { status: 'NotSupported' };
        if (c.status === 'Faulted') return { status: 'UnlockFailed' };
        // Unlocking a connector with a running transaction ends that transaction first (OCPP 1.6 §5.18).
        if (c.tx) setTimeout(() => this.stopTransaction(c, 'UnlockCommand').catch((e) => this.log(e.message)), 300);
        return { status: 'Unlocked' };
      }
      default:
        throw new Error(`${action} not supported by simulator`);
    }
  }

  // ------------------------------------------------------------------ transactions
  async startTransaction(c, idTag, source) {
    if (source === 'local') {
      const auth = await this.call('Authorize', { idTag });
      if (auth.idTagInfo?.status !== 'Accepted') return false;
    }
    if (!(c.status === 'Available' || c.status === 'Preparing' || c.status === 'Reserved')) return false;
    this.setStatus(c, 'Preparing');
    const car = randomCar(c.dc);
    const payload = { connectorId: c.id, idTag, meterStart: Math.round(c.meterWh), timestamp: new Date().toISOString() };
    if (c.reservation && c.reservation.idTag === idTag) payload.reservationId = c.reservation.id;
    const res = await this.call('StartTransaction', payload);
    if (res.idTagInfo?.status !== 'Accepted') {
      this.setStatus(c, 'Available');
      return false;
    }
    c.reservation = null;
    c.tx = { id: res.transactionId, idTag, source, car, powerKw: 0, startedAt: Date.now(), fullSince: null };
    this.setStatus(c, 'Charging');
    c.meterTimer = setInterval(() => this.tick(c).catch(() => {}), this.meterIntervalSec * 1000);
    return true;
  }

  async tick(c) {
    const tx = c.tx;
    if (!tx) return;
    // Simulated time runs "speed" times faster than wall-clock time.
    const dtSec = this.meterIntervalSec * this.clock.speed;
    const { car } = tx;
    if (car.soc >= car.targetSoc) {
      tx.powerKw = 0;
      if (c.status === 'Charging') this.setStatus(c, 'SuspendedEV');
      tx.fullSince ??= Date.now();
      // Automatically started sessions end when the driver unplugs a little later.
      if (tx.source === 'local' && Date.now() - tx.fullSince > 60000 / this.clock.speed) {
        return this.stopTransaction(c, 'EVDisconnected');
      }
    } else {
      tx.powerKw = noise(chargingPowerKw({ dc: c.dc, connectorKw: c.kw, carMaxKw: car.carMaxKw, soc: car.soc }));
      const step = advance({ powerKw: tx.powerKw, dtSec, capacityKwh: car.capacityKwh, soc: car.soc });
      car.soc = step.soc;
      c.meterWh += step.energyWh;
    }
    const voltage = c.dc ? noise(400, 0.01) : noise(230, 0.01);
    const current = c.dc ? (tx.powerKw * 1000) / voltage : (tx.powerKw * 1000) / (voltage * 3);
    const sampled = [
      { measurand: 'Energy.Active.Import.Register', unit: 'Wh', value: String(Math.round(c.meterWh)) },
      { measurand: 'Power.Active.Import', unit: 'W', value: (tx.powerKw * 1000).toFixed(0) },
      { measurand: 'Voltage', unit: 'V', value: voltage.toFixed(1) },
      { measurand: 'Current.Import', unit: 'A', value: current.toFixed(1) },
    ];
    // Only DC chargers receive the state of charge from the vehicle (ISO 15118 / CHAdeMO); AC does not.
    if (c.dc) sampled.push({ measurand: 'SoC', unit: 'Percent', value: car.soc.toFixed(0) });
    await this.call('MeterValues', { connectorId: c.id, transactionId: tx.id, meterValue: [{ timestamp: new Date().toISOString(), sampledValue: sampled }] });
  }

  async stopTransaction(c, reason) {
    const tx = c.tx;
    if (!tx) return;
    clearInterval(c.meterTimer);
    c.tx = null;
    this.setStatus(c, 'Finishing');
    await this.call('StopTransaction', { transactionId: tx.id, idTag: tx.idTag, meterStop: Math.round(c.meterWh), timestamp: new Date().toISOString(), reason });
    setTimeout(() => {
      if (c.status === 'Finishing') this.setStatus(c, c.available ? 'Available' : 'Unavailable');
    }, 3000);
  }

  // ------------------------------------------------------------------ faults & status
  async fault(connectorId, errorCode = 'GroundFailure') {
    const c = this.connector(connectorId);
    if (!c) throw new Error('unknown connector');
    if (c.tx) await this.stopTransaction(c, 'Other');
    c.status = 'Faulted';
    c.errorCode = errorCode;
    await this.sendStatus(c);
  }

  recover(connectorId) {
    const c = this.connector(connectorId);
    if (!c) throw new Error('unknown connector');
    c.errorCode = 'NoError';
    this.setStatus(c, c.available ? 'Available' : 'Unavailable');
  }

  /** TriggerMessage: schedules the requested message and returns the OCPP response status. */
  trigger(message, connectorId) {
    const targets = connectorId ? [this.connector(connectorId)].filter(Boolean) : this.connectors;
    if (connectorId && !targets.length) return 'Rejected';
    const later = (fn) => setTimeout(() => fn().catch((e) => this.log(e.message)), 200);
    switch (message) {
      case 'Heartbeat':
        later(() => this.call('Heartbeat', {}));
        return 'Accepted';
      case 'BootNotification':
        later(() => this.call('BootNotification', { chargePointVendor: 'VoltSim', chargePointModel: 'Sim-' + this.connectors[0].kw + 'kW' }));
        return 'Accepted';
      case 'StatusNotification':
        later(async () => { for (const c of targets) await this.sendStatus(c); });
        return 'Accepted';
      case 'MeterValues':
        later(async () => { for (const c of targets) if (c.tx) await this.tick(c); });
        return 'Accepted';
      default:
        return 'NotImplemented';
    }
  }

  setStatus(c, status) {
    c.status = status;
    if (status !== 'Faulted') c.errorCode = 'NoError';
    this.sendStatus(c).catch(() => {});
  }

  sendStatus(c) {
    return this.call('StatusNotification', this.statusPayload(c.id, c.status, c.errorCode));
  }

  statusPayload(connectorId, status, errorCode = 'NoError') {
    return { connectorId, status, errorCode, timestamp: new Date().toISOString() };
  }

  connector(id) {
    return this.connectors.find((c) => c.id === Number(id));
  }

  anyFaulted() {
    return this.connectors.some((c) => c.status === 'Faulted');
  }

  expireReservations(now) {
    for (const c of this.connectors) {
      if (c.reservation && c.reservation.expiry < now) {
        c.reservation = null;
        if (c.status === 'Reserved') this.setStatus(c, 'Available');
      }
    }
  }

  snapshot() {
    return {
      id: this.id,
      connected: this.connected,
      connectors: this.connectors.map((c) => ({
        id: c.id, kw: c.kw, dc: c.dc, status: c.status, errorCode: c.errorCode, transactionId: c.tx?.id ?? null,
        powerKw: c.tx ? Number(c.tx.powerKw.toFixed(1)) : 0, soc: c.tx ? Math.round(c.tx.car.soc) : null,
      })),
    };
  }
}
