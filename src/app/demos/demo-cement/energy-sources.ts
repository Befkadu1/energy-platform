import { EnergySourceDefinition } from '../../models/energy.model';
import { SERIES } from '../../config/chart-palette';

const KWH_PER_KCAL = 0.001163;

/**
 * Comprehensive energy source catalogue. Conversion factors give final
 * energy (kWh) per physical unit so physical quantities are never mixed with
 * energy quantities without an explicit conversion.
 */
export const CEMENT_ENERGY_SOURCES: EnergySourceDefinition[] = [
  {
    id: 'electricity',
    name: 'Electricity (grid)',
    category: 'Electricity',
    unit: 'kWh',
    kwhPerUnit: 1,
    conversionNote: '1 kWh = 1 kWh',
    color: SERIES.blue,
    icon: 'bolt',
  },
  {
    id: 'coal-imported',
    name: 'Coal – imported (S.A. grade)',
    category: 'Solid fuel',
    unit: 't',
    kwhPerUnit: 6000 * 1000 * KWH_PER_KCAL,
    conversionNote: 'Heating value 6,000 kcal/kg ≈ 6,978 kWh/t (typical reference value)',
    color: SERIES.orange,
    icon: 'local_fire_department',
  },
  {
    id: 'coal-local',
    name: 'Coal – local (Jimma)',
    category: 'Solid fuel',
    unit: 't',
    kwhPerUnit: 3200 * 1000 * KWH_PER_KCAL,
    conversionNote: 'Heating value 3,200 kcal/kg ≈ 3,722 kWh/t (typical reference value)',
    color: SERIES.aqua,
    icon: 'landscape',
  },
  {
    id: 'pet-coke',
    name: 'Petroleum coke',
    category: 'Solid fuel',
    unit: 't',
    kwhPerUnit: 8400 * 1000 * KWH_PER_KCAL,
    conversionNote: 'Heating value 8,400 kcal/kg ≈ 9,769 kWh/t (typical reference value)',
    color: SERIES.yellow,
    icon: 'grain',
  },
  {
    id: 'diesel',
    name: 'Diesel',
    category: 'Liquid fuel',
    unit: 'L',
    kwhPerUnit: 10.0,
    conversionNote: '≈ 36 MJ/L → 10.0 kWh/L',
    color: SERIES.magenta,
    icon: 'local_gas_station',
  },
  {
    id: 'petrol',
    name: 'Petrol',
    category: 'Liquid fuel',
    unit: 'L',
    kwhPerUnit: 9.1,
    conversionNote: '≈ 32.8 MJ/L → 9.1 kWh/L',
    color: SERIES.green,
    icon: 'directions_car',
  },
  {
    id: 'hfo',
    name: 'Heavy fuel oil',
    category: 'Liquid fuel',
    unit: 'kg',
    kwhPerUnit: 11.2,
    conversionNote: '≈ 40.4 MJ/kg → 11.2 kWh/kg',
    color: SERIES.violet,
    icon: 'oil_barrel',
  },
  {
    id: 'natural-gas',
    name: 'Natural gas',
    category: 'Gaseous fuel',
    unit: 'm³',
    kwhPerUnit: 10.5,
    conversionNote: '≈ 37.8 MJ/m³ → 10.5 kWh/m³',
    color: SERIES.red,
    icon: 'propane',
  },
  {
    id: 'lpg',
    name: 'LPG',
    category: 'Gaseous fuel',
    unit: 'kg',
    kwhPerUnit: 12.8,
    conversionNote: '≈ 46 MJ/kg → 12.8 kWh/kg',
    color: SERIES.neutral,
    icon: 'propane_tank',
  },
  {
    id: 'solar',
    name: 'Solar PV (on-site)',
    category: 'Renewable',
    unit: 'kWh',
    kwhPerUnit: 1,
    conversionNote: '1 kWh = 1 kWh',
    color: SERIES.neutral,
    icon: 'solar_power',
  },
  {
    id: 'biomass',
    name: 'Biomass / alternative fuels',
    category: 'Renewable',
    unit: 't',
    kwhPerUnit: 4200,
    conversionNote: '≈ 15 GJ/t → 4,200 kWh/t (typical, varies by fuel)',
    color: SERIES.neutral,
    icon: 'eco',
  },
];

export function cementSourceById(id: string): EnergySourceDefinition {
  const found = CEMENT_ENERGY_SOURCES.find((s) => s.id === id);
  if (!found) {
    throw new Error(`Unknown energy source: ${id}`);
  }
  return found;
}
