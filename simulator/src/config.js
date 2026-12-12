// Simulator configuration from environment variables (see README / .env.example).
const env = process.env;

function idTagRange(spec) {
  // "VCU000009-VCU000100" -> list of id tags
  const m = /^([A-Z]+)(\d+)-[A-Z]+(\d+)$/.exec(spec || '');
  if (!m) return [];
  const [, prefix, from, to] = m;
  const width = from.length;
  const tags = [];
  for (let i = Number(from); i <= Number(to); i++) tags.push(prefix + String(i).padStart(width, '0'));
  return tags;
}

export const config = {
  csmsUrl: env.CSMS_URL || 'ws://localhost:8080/ocpp',
  stationPrefix: env.SIM_STATION_PREFIX || 'VC-DEMO-',
  stationCount: Number(env.SIM_STATION_COUNT || 50),
  // Stations the simulator never connects (they stay OFFLINE on the map, which is realistic).
  skip: new Set((env.SIM_SKIP_STATIONS || '048,049,050').split(',').map((s) => s.trim()).filter(Boolean)),
  password: env.SIM_STATION_PASSWORD || '',
  controlToken: env.SIMULATOR_CONTROL_TOKEN || '',
  controlPort: Number(env.SIM_CONTROL_PORT || 9090),
  speed: Number(env.SIM_SPEED || 1),
  autoSessions: (env.SIM_AUTO_SESSIONS || 'true') === 'true',
  maxAutoSessions: Number(env.SIM_MAX_AUTO_SESSIONS || 8),
  meterIntervalSec: Number(env.SIM_METER_INTERVAL || 10),
  idTags: idTagRange(env.SIM_ID_TAGS || 'VCU000009-VCU000100'),
};

// Connector layout mirrors the demo seed data (station number n, kind = n % 5).
export function connectorLayout(n) {
  switch (n % 5) {
    case 0: return [{ kw: 22, dc: false }, { kw: 22, dc: false }, { kw: 22, dc: false }];
    case 1: return [{ kw: 60, dc: true }, { kw: 50, dc: true }, { kw: 22, dc: false }];
    case 2: return [{ kw: 150, dc: true }, { kw: 150, dc: true }, { kw: 150, dc: true }];
    case 3: return [{ kw: 11, dc: false }, { kw: 11, dc: false }, { kw: 3.7, dc: false }];
    default: return [{ kw: 50, dc: true }, { kw: 50, dc: true }, { kw: 22, dc: false }];
  }
}
