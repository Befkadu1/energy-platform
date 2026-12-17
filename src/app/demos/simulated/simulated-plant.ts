import { PlantDay, ProcessDay } from '../../models/plant.model';
import { DateRange } from '../../models/tenant.model';
import { addDays } from '../../shared/utils/date.utils';
import { noise } from '../../shared/utils/random.utils';

export interface SimulatedProcessSpec {
  processId: string;
  /** Typical daily output in tonnes. */
  dailyOutputT: number;
  /** Typical specific electricity, kWh per tonne of this process's output. */
  kwhPerT: number;
  /** Typical run hours per day. */
  runHours: number;
}

export interface SimulatedPlantSpec {
  /** Seed prefix so each demo produces its own stable variation. */
  seed: string;
  /** Processes in flow order. The last one produces the primary product. */
  processes: SimulatedProcessSpec[];
  /** Process whose output is reported as the intermediate product, if any. */
  intermediateProcessId?: string;
  /** Share of primary output per product variant id; shares must sum to 1. */
  productShares: Record<string, number>;
  /** Physical fuel use per tonne of primary output, keyed by energy source id. */
  fuelPerPrimaryT: Record<string, number>;
  /** Dispatched (sold) share of primary output, 0..1. */
  dispatchRatio: number;
}

/**
 * Builds deterministic, clearly fictional plant days for a sector demo. Every
 * quantity is a typical value with a small seeded variation, so the output is
 * repeatable and the figures stay internally consistent (integers, shares sum up).
 */
export function buildSimulatedPlantDays(spec: SimulatedPlantSpec, coverage: DateRange): PlantDay[] {
  const days: PlantDay[] = [];
  for (let date = coverage.start; date <= coverage.end; date = addDays(date, 1)) {
    days.push(buildDay(spec, date));
  }
  return days;
}

function buildDay(spec: SimulatedPlantSpec, date: string): PlantDay {
  const processes: Record<string, ProcessDay> = {};
  let electricityTotal = 0;
  const outputs: Record<string, number> = {};

  for (const process of spec.processes) {
    const key = `${spec.seed}:${date}:${process.processId}`;
    const output = Math.max(0, Math.round(process.dailyOutputT * (1 + 0.08 * noise(`${key}:output`))));
    const kwh = Math.round(output * process.kwhPerT * (1 + 0.04 * noise(`${key}:kwh`)));
    const runHours = Math.min(24, Math.round(process.runHours * (1 + 0.05 * noise(`${key}:hours`)) * 100) / 100);
    processes[process.processId] = { output, runHours, electricityKwh: kwh };
    outputs[process.processId] = output;
    electricityTotal += kwh;
  }

  const last = spec.processes[spec.processes.length - 1];
  const primaryOutputT = outputs[last.processId];
  const products = splitProducts(spec.productShares, primaryOutputT);
  const fuels: Record<string, number> = {};
  for (const [sourceId, perT] of Object.entries(spec.fuelPerPrimaryT)) {
    fuels[sourceId] = Math.round(primaryOutputT * perT * (1 + 0.03 * noise(`${spec.seed}:${date}:${sourceId}`)));
  }

  return {
    date,
    processes,
    primaryOutputT,
    products,
    intermediateOutputT: spec.intermediateProcessId ? outputs[spec.intermediateProcessId] : 0,
    fuels,
    thermalIntensity: null,
    dispatchT: Math.round(primaryOutputT * spec.dispatchRatio),
  };
}

/** Splits total tonnes by share; the last variant takes the rounding remainder so the parts add up exactly. */
function splitProducts(shares: Record<string, number>, totalT: number): Record<string, number> {
  const ids = Object.keys(shares);
  const products: Record<string, number> = {};
  let assigned = 0;
  ids.forEach((id, index) => {
    if (index === ids.length - 1) {
      products[id] = totalT - assigned;
      return;
    }
    products[id] = Math.round(totalT * shares[id]);
    assigned += products[id];
  });
  return products;
}
