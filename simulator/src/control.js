// Small authenticated HTTP API used by the backend's Simulation Control Panel.
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';

function send(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function authorized(req, token) {
  const header = req.headers.authorization || '';
  const given = Buffer.from(header.replace(/^Bearer /, ''));
  const expected = Buffer.from(token);
  return token.length > 0 && given.length === expected.length && timingSafeEqual(given, expected);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 10_000) reject(new Error('too large'));
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error('invalid json')); }
    });
  });
}

export function startControlServer({ stations, clock, state, config, log }) {
  const server = http.createServer(async (req, res) => {
    if (req.url === '/health') return send(res, 200, { status: 'UP' });
    if (!authorized(req, config.controlToken)) return send(res, 401, { error: 'unauthorized' });
    try {
      if (req.method === 'GET' && req.url === '/status') {
        return send(res, 200, {
          speed: clock.speed, autoSessions: state.autoSessions,
          stations: [...stations.values()].map((s) => s.snapshot()),
        });
      }
      if (req.method !== 'POST') return send(res, 404, { error: 'not found' });
      const body = await readJson(req);
      if (req.url === '/speed') {
        clock.speed = Math.min(20, Math.max(0.5, Number(body.factor) || 1));
        log(`speed set to ${clock.speed}`);
        return send(res, 200, { speed: clock.speed });
      }
      if (req.url === '/auto') {
        state.autoSessions = Boolean(body.enabled);
        return send(res, 200, { autoSessions: state.autoSessions });
      }
      if (req.url === '/scenario') {
        const cp = stations.get(body.stationId);
        if (!cp) return send(res, 404, { error: 'unknown station' });
        const connectorId = Number(body.connectorId || 1);
        switch (body.name) {
          case 'fault': await cp.fault(connectorId, body.errorCode || 'GroundFailure'); break;
          case 'recover': cp.recover(connectorId); break;
          case 'disconnect': cp.disconnect(); break;
          case 'reconnect': if (!cp.connected) cp.connect(); break;
          case 'start-session': {
            const c = cp.connector(connectorId);
            const tag = body.idTag || config.idTags[0];
            if (!c || !cp.connected) return send(res, 409, { error: 'connector not available' });
            const ok = await cp.startTransaction(c, tag, 'local');
            if (!ok) return send(res, 409, { error: 'start rejected' });
            break;
          }
          case 'stop-session': {
            const c = cp.connector(connectorId);
            if (!c?.tx) return send(res, 409, { error: 'no active transaction' });
            await cp.stopTransaction(c, 'Local');
            break;
          }
          default: return send(res, 400, { error: 'unknown scenario' });
        }
        log(`scenario ${body.name} on ${cp.id}#${connectorId}`);
        return send(res, 200, { ok: true, station: cp.snapshot() });
      }
      return send(res, 404, { error: 'not found' });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  });
  server.listen(config.controlPort, () => log(`control API on :${config.controlPort}`));
  return server;
}
