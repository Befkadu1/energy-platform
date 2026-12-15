/** One day of plant data (mock layer) – generic across industries. */
export interface PlantDay {
  date: string;
  /** Per process id. */
  processes: Record<string, ProcessDay>;
  /** Primary product output, tonnes. */
  primaryOutputT: number;
  /** Per product variant id, tonnes. */
  products: Record<string, number>;
  /** Intermediate product output (e.g. clinker), tonnes. */
  intermediateOutputT: number;
  /** Physical fuel quantities per energy source id (excluding electricity). */
  fuels: Record<string, number>;
  /** Recorded specific heat consumption for the day (e.g. kcal/kg clinker), if reported. */
  thermalIntensity: number | null;
  dispatchT: number;
}

export interface ProcessDay {
  output: number;
  runHours: number;
  electricityKwh: number;
}

export interface ProductionPoint {
  date: string;
  primaryOutputT: number;
  intermediateOutputT: number;
  products: Record<string, number>;
  dispatchT: number;
}

export interface ProductionSummary {
  primaryOutputT: number;
  intermediateOutputT: number;
  dispatchT: number;
  byProduct: { productId: string; tonnes: number }[];
  /** Output of each process in its own unit. */
  byProcess: { processId: string; output: number; runHours: number }[];
  daily: ProductionPoint[];
  operatingDays: number;
  days: number;
  avgThermalIntensity: number | null;
}

export interface ProcessPerformance {
  processId: string;
  electricityKwh: number;
  output: number;
  /** kWh per output unit (null when output is zero or not meaningful). */
  intensity: number | null;
  /** Share of facility electricity, 0..1. */
  share: number;
  runHours: number;
  /** Run hours / calendar hours, 0..1. */
  utilisation: number;
  daily: { date: string; kwh: number; output: number }[];
}
