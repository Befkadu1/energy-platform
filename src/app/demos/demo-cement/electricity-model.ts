/**
 * Electricity model for the fictional demonstration plant.
 *
 * The specific consumption values (kWh per tonne of each section's output) are
 * ILLUSTRATIVE parameters chosen to be typical of a dry-process cement plant.
 * They are not measured values from any plant. The daily electricity is
 * derived from the generated outputs and running hours, with a standby load
 * during idle hours and small deterministic variation.
 */
export interface ElectricityUnitModel {
  processId: string;
  unitId: string;
  /** kWh per tonne of the unit's output. */
  kwhPerTonne: number;
  /** Minimum demand while running, kW (start-up, running without output). */
  minRunningKw: number;
  /** Standby / auxiliary demand while stopped, kW. */
  standbyKw: number;
  /** Continuous processes lose efficiency on partial-day operation. */
  continuous: boolean;
}

export const ELECTRICITY_MODEL_SOURCE = 'Illustrative parameters for the fictional demonstration plant (not measured data)';

export const ELECTRICITY_UNITS: ElectricityUnitModel[] = [
  { processId: 'crushing', unitId: 'crusher-1', kwhPerTonne: 1.0, minRunningKw: 120, standbyKw: 15, continuous: false },
  { processId: 'crushing', unitId: 'crusher-2', kwhPerTonne: 9.0, minRunningKw: 90, standbyKw: 10, continuous: false },
  { processId: 'raw-mill', unitId: 'raw-mill', kwhPerTonne: 19.5, minRunningKw: 1100, standbyKw: 120, continuous: true },
  { processId: 'coal-mill', unitId: 'coal-mill', kwhPerTonne: 57.0, minRunningKw: 300, standbyKw: 35, continuous: true },
  { processId: 'kiln', unitId: 'kiln', kwhPerTonne: 32.0, minRunningKw: 1600, standbyKw: 260, continuous: true },
  { processId: 'cement-mill', unitId: 'cm-1', kwhPerTonne: 41.0, minRunningKw: 900, standbyKw: 60, continuous: true },
  { processId: 'cement-mill', unitId: 'cm-2', kwhPerTonne: 45.5, minRunningKw: 900, standbyKw: 60, continuous: true },
  { processId: 'packing', unitId: 'packing', kwhPerTonne: 1.5, minRunningKw: 40, standbyKw: 15, continuous: false },
];

/** Deterministic daily electricity for one unit. */
export function unitElectricityKwh(
  model: ElectricityUnitModel,
  output: number,
  runHours: number,
  variation: number,
): number {
  const hours = Math.min(24, Math.max(0, runHours));
  let kwh = output * model.kwhPerTonne * (1 + 0.035 * variation);
  if (model.continuous && hours > 0 && hours < 20) {
    // Start-up / partial-day operation penalty.
    kwh *= 1 + 0.06 * (1 - hours / 24);
  }
  kwh = Math.max(kwh, hours * model.minRunningKw);
  kwh += (24 - hours) * model.standbyKw;
  return Math.round(kwh);
}
