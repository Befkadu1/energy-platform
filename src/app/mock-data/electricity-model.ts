/**
 * Electricity model for the NCSC demonstration.
 *
 * The daily sheet of the source workbook contains production and running
 * hours but almost no daily kWh. Section kWh is available in the daily report
 * of 19 Jul 2017 (month-to-date). Specific consumption (kWh per tonne of each
 * section's own output) from that report is applied to the daily outputs,
 * with standby load during idle hours and small deterministic variation.
 *
 *   Section            MTD kWh     MTD output          kWh/t
 *   LS crusher          85,889     85,490 t crushed     1.00
 *   Additive crusher    86,768      9,255 t crushed     9.38
 *   Raw mill         1,751,764     85,868 t raw meal   20.40
 *   Coal mill          406,654      6,911 t coal       58.84
 *   Kiln             1,798,488     54,842 t clinker    32.79
 *   Cement mill 1      969,175     22,961 t cement     42.21
 *   Cement mill 2    1,131,939     23,710 t cement     47.74
 *   Packing             74,223     46,370 t packed      1.60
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

export const ELECTRICITY_MODEL_SOURCE = 'NCSC daily production report, 19 Jul 2017 (section kWh, month to date)';

export const ELECTRICITY_UNITS: ElectricityUnitModel[] = [
  { processId: 'crushing', unitId: 'crusher-1', kwhPerTonne: 1.005, minRunningKw: 120, standbyKw: 15, continuous: false },
  { processId: 'crushing', unitId: 'crusher-2', kwhPerTonne: 9.375, minRunningKw: 90, standbyKw: 10, continuous: false },
  { processId: 'raw-mill', unitId: 'raw-mill', kwhPerTonne: 20.4, minRunningKw: 1100, standbyKw: 120, continuous: true },
  { processId: 'coal-mill', unitId: 'coal-mill', kwhPerTonne: 58.84, minRunningKw: 300, standbyKw: 35, continuous: true },
  { processId: 'kiln', unitId: 'kiln', kwhPerTonne: 32.79, minRunningKw: 1600, standbyKw: 260, continuous: true },
  { processId: 'cement-mill', unitId: 'cm-1', kwhPerTonne: 42.21, minRunningKw: 900, standbyKw: 60, continuous: true },
  { processId: 'cement-mill', unitId: 'cm-2', kwhPerTonne: 47.74, minRunningKw: 900, standbyKw: 60, continuous: true },
  { processId: 'packing', unitId: 'packing', kwhPerTonne: 1.6, minRunningKw: 40, standbyKw: 15, continuous: false },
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
