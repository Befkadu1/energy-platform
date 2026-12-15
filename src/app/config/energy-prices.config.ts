import { EnergyPrice } from '../models/energy.model';

/**
 * ILLUSTRATIVE energy prices in ETB per physical unit.
 * These are assumptions for demonstration only – NOT actual purchase prices
 * of any factory. Change them here; every cost figure is derived from them.
 */
export const ILLUSTRATIVE_PRICE_LABEL = 'Illustrative energy prices – not actual purchase prices';

export const ILLUSTRATIVE_ENERGY_PRICES: EnergyPrice[] = [
  { sourceId: 'electricity', pricePerUnit: 2.0, unit: 'kWh' },
  { sourceId: 'coal-imported', pricePerUnit: 9500, unit: 't' },
  { sourceId: 'coal-local', pricePerUnit: 4200, unit: 't' },
  { sourceId: 'pet-coke', pricePerUnit: 11000, unit: 't' },
  { sourceId: 'diesel', pricePerUnit: 78, unit: 'L' },
  { sourceId: 'petrol', pricePerUnit: 80, unit: 'L' },
  { sourceId: 'hfo', pricePerUnit: 62, unit: 'kg' },
  { sourceId: 'natural-gas', pricePerUnit: 40, unit: 'm³' },
  { sourceId: 'lpg', pricePerUnit: 120, unit: 'kg' },
  { sourceId: 'solar', pricePerUnit: 0.45, unit: 'kWh' },
  { sourceId: 'biomass', pricePerUnit: 2500, unit: 't' },
];

export function priceFor(sourceId: string): EnergyPrice {
  const price = ILLUSTRATIVE_ENERGY_PRICES.find((p) => p.sourceId === sourceId);
  return price ?? { sourceId, pricePerUnit: 0, unit: '' };
}
