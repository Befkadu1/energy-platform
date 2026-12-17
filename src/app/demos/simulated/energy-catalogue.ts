import { EnergyPrice, EnergySourceDefinition } from '../../models/energy.model';
import { SERIES } from '../../config/chart-palette';

/**
 * Shared energy catalogue for the simulated sector demos (textile, food).
 * Conversion factors are typical reference values; prices are ILLUSTRATIVE.
 */
const CATALOGUE: EnergySourceDefinition[] = [
  { id: 'electricity', name: 'Electricity (grid)', category: 'Electricity', unit: 'kWh', kwhPerUnit: 1, conversionNote: '1 kWh = 1 kWh', color: SERIES.blue, icon: 'bolt' },
  { id: 'natural-gas', name: 'Natural gas', category: 'Gaseous fuel', unit: 'm³', kwhPerUnit: 10.5, conversionNote: '≈ 37.8 MJ/m³ → 10.5 kWh/m³', color: SERIES.red, icon: 'propane' },
  { id: 'lpg', name: 'LPG', category: 'Gaseous fuel', unit: 'kg', kwhPerUnit: 12.8, conversionNote: '≈ 46 MJ/kg → 12.8 kWh/kg', color: SERIES.neutral, icon: 'propane_tank' },
  { id: 'diesel', name: 'Diesel', category: 'Liquid fuel', unit: 'L', kwhPerUnit: 10.0, conversionNote: '≈ 36 MJ/L → 10.0 kWh/L', color: SERIES.magenta, icon: 'local_gas_station' },
  { id: 'biomass', name: 'Biomass', category: 'Renewable', unit: 't', kwhPerUnit: 4200, conversionNote: '≈ 15 GJ/t → 4,200 kWh/t (typical, varies by fuel)', color: SERIES.green, icon: 'eco' },
  { id: 'solar', name: 'Solar PV (on-site)', category: 'Renewable', unit: 'kWh', kwhPerUnit: 1, conversionNote: '1 kWh = 1 kWh', color: SERIES.yellow, icon: 'solar_power' },
];

const PRICES: EnergyPrice[] = [
  { sourceId: 'electricity', pricePerUnit: 2.0, unit: 'kWh' },
  { sourceId: 'natural-gas', pricePerUnit: 40, unit: 'm³' },
  { sourceId: 'lpg', pricePerUnit: 120, unit: 'kg' },
  { sourceId: 'diesel', pricePerUnit: 78, unit: 'L' },
  { sourceId: 'biomass', pricePerUnit: 2500, unit: 't' },
  { sourceId: 'solar', pricePerUnit: 0.45, unit: 'kWh' },
];

/** Picks catalogue entries by id, in the order given. Throws on an unknown id (a programming error). */
export function pickSources(ids: string[]): EnergySourceDefinition[] {
  return ids.map((id) => {
    const found = CATALOGUE.find((s) => s.id === id);
    if (!found) {
      throw new Error(`Unknown simulated energy source: ${id}`);
    }
    return found;
  });
}

export function pickPrices(ids: string[]): EnergyPrice[] {
  return ids.map((id) => PRICES.find((p) => p.sourceId === id) ?? { sourceId: id, pricePerUnit: 0, unit: '' });
}
