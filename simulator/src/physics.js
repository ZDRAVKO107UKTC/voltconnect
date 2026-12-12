// Simple, deterministic-enough EV charging model used by the simulator.

/** Charging power in kW for the given state of charge (DC tapers above ~50 %, AC is flat). */
export function chargingPowerKw({ dc, connectorKw, carMaxKw, soc }) {
  const limit = Math.min(connectorKw, carMaxKw);
  if (soc >= 100) return 0;
  if (!dc) return limit * 0.96;
  let factor;
  if (soc < 50) factor = 1;
  else if (soc < 80) factor = 1 - ((soc - 50) / 30) * 0.45;
  else factor = 0.55 - ((soc - 80) / 20) * 0.4;
  return Math.max(limit * factor, 2);
}

/** Advance the battery by dtSec seconds; returns { energyWh, soc }. */
export function advance({ powerKw, dtSec, capacityKwh, soc }) {
  const energyWh = (powerKw * 1000 * dtSec) / 3600;
  const newSoc = Math.min(100, soc + (energyWh / 1000 / capacityKwh) * 100);
  return { energyWh, soc: newSoc };
}

export function noise(value, pct = 0.02) {
  return value * (1 + (Math.random() * 2 - 1) * pct);
}

export function randomCar(dc) {
  const capacityKwh = [40, 52, 58, 64, 77, 82][Math.floor(Math.random() * 6)];
  return {
    capacityKwh,
    soc: 12 + Math.random() * 40,
    targetSoc: 80 + Math.floor(Math.random() * 21),
    carMaxKw: dc ? [50, 100, 135, 175][Math.floor(Math.random() * 4)] : [7.4, 11, 22][Math.floor(Math.random() * 3)],
  };
}
