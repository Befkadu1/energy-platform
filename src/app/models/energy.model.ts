export type EnergySourceCategory = 'Electricity' | 'Solid fuel' | 'Liquid fuel' | 'Gaseous fuel' | 'Renewable';

/** Catalogue entry – independent of any facility. */
export interface EnergySourceDefinition {
  id: string;
  name: string;
  category: EnergySourceCategory;
  /** Physical unit consumption is recorded in. */
  unit: string;
  /** Conversion of one physical unit to final energy in kWh (net calorific basis). */
  kwhPerUnit: number;
  conversionNote: string;
  color: string;
  icon: string;
}

export type MeteringStatus = 'metered' | 'not-metered';

/** How a source applies at a given facility. */
export interface FacilityEnergySource {
  source: EnergySourceDefinition;
  status: MeteringStatus;
  /** Context about the data, e.g. "Modelled from process outputs". */
  note?: string;
  price: EnergyPrice;
}

/** Assumed price – illustrative only, never an actual purchase price. */
export interface EnergyPrice {
  sourceId: string;
  /** Price in the configured currency per physical unit. */
  pricePerUnit: number;
  unit: string;
}

export interface SourceConsumption {
  sourceId: string;
  /** Physical quantity in the source's own unit. */
  quantity: number;
  /** Final energy equivalent, kWh. */
  energyKwh: number;
  /** Illustrative cost in the configured currency. */
  cost: number;
}

export interface DailyEnergyPoint {
  date: string;
  electricityKwh: number;
  thermalKwh: number;
  totalKwh: number;
  cost: number;
  primaryOutputT: number;
  /** Physical quantity per source id. */
  bySource: Record<string, number>;
}

export interface EnergySummary {
  range: { start: string; end: string };
  days: number;
  electricityKwh: number;
  thermalKwh: number;
  totalKwh: number;
  cost: number;
  primaryOutputT: number;
  /** kWh electricity per tonne primary product (null when no output). */
  electricityIntensity: number | null;
  bySource: SourceConsumption[];
  daily: DailyEnergyPoint[];
}

export interface HourlyPoint {
  hour: number;
  kwh: number;
}

export interface HourlyProfile {
  date: string;
  /** Always true in this prototype: values are a simulated distribution of the daily total. */
  simulated: true;
  dailyTotalKwh: number;
  hours: HourlyPoint[];
}
