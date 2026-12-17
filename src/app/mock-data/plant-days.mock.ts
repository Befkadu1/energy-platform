import { PlantDay, ProcessDay } from '../models/plant.model';
import { noise } from '../shared/utils/random.utils';
import { DEMO_DAILY_ROWS, DEMO_FIELDS, DemoField } from './demo-plant-daily.data';
import { ELECTRICITY_UNITS, unitElectricityKwh } from './electricity-model';

type DemoRow = Record<DemoField, number>;

function toRow(values: readonly number[]): DemoRow {
  const row = {} as DemoRow;
  DEMO_FIELDS.forEach((field, i) => (row[field] = values[i] ?? 0));
  return row;
}

/** Output and running hours (equipment average) per electricity unit. */
function unitActivity(row: DemoRow): Record<string, { output: number; runHours: number }> {
  return {
    'crusher-1': { output: row.crusher1T, runHours: row.crusher1Rh },
    'crusher-2': { output: row.crusher2T, runHours: row.crusher2Rh },
    'raw-mill': { output: row.rawMealT, runHours: row.rawMillRh },
    'coal-mill': { output: row.coalGroundT, runHours: row.coalMillRh },
    kiln: { output: row.clinkerT, runHours: row.kilnRh },
    'cm-1': { output: row.cm1OpcT + row.cm1PpcT, runHours: row.cm1Rh },
    'cm-2': { output: row.cm2OpcT + row.cm2PpcT, runHours: row.cm2Rh },
    // Four packers: convert summed packer hours to an equipment average.
    packing: { output: row.packedT, runHours: row.packingRh / 4 },
  };
}

/** Builds the fictional demonstration plant's daily records (see tools/generate_demo_data.py). */
export function buildDemoPlantDays(): PlantDay[] {
  return DEMO_DAILY_ROWS.map(([date, ...values]) => {
    const row = toRow(values);
    const activity = unitActivity(row);
    const processes: Record<string, ProcessDay> = {};
    const unitCount: Record<string, number> = {};

    for (const unit of ELECTRICITY_UNITS) {
      const a = activity[unit.unitId];
      const kwh = unitElectricityKwh(unit, a.output, a.runHours, noise(`${date}:${unit.unitId}`));
      const p = (processes[unit.processId] ??= { output: 0, runHours: 0, electricityKwh: 0 });
      p.output += a.output;
      p.runHours += Math.min(24, a.runHours);
      p.electricityKwh += kwh;
      unitCount[unit.processId] = (unitCount[unit.processId] ?? 0) + 1;
    }
    // Store running hours as the average across parallel units (0–24 h).
    for (const [id, p] of Object.entries(processes)) {
      p.runHours = Math.round((p.runHours / unitCount[id]) * 100) / 100;
    }

    const opc = row.cm1OpcT + row.cm2OpcT;
    const ppc = row.cm1PpcT + row.cm2PpcT;
    return {
      date,
      processes,
      primaryOutputT: opc + ppc,
      products: { opc, ppc },
      intermediateOutputT: row.clinkerT,
      fuels: { 'coal-imported': row.kilnCoalT },
      thermalIntensity: row.clinkerT > 0 && row.kcalPerKgClinker > 0 ? row.kcalPerKgClinker : null,
      dispatchT: row.cementDispatchT,
    } satisfies PlantDay;
  });
}
