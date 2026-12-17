import { SERIES } from '../../config/chart-palette';
import { DemoDefinition } from '../demo.model';
import { IndustryProfile } from '../../models/industry-profile.model';
import { Company, Facility } from '../../models/tenant.model';
import { pickPrices, pickSources } from '../simulated/energy-catalogue';
import { buildSimulatedPlantDays, SimulatedPlantSpec } from '../simulated/simulated-plant';

/**
 * SIMULATED food-processing demonstration (Demo Food Processing). Fictional,
 * generated from typical process values – not measured data and not a real plant.
 */
const FOOD_COMPANY: Company = { id: 'demo-food', name: 'Demo Food Processing', industry: 'Food processing' };

const FOOD_FACILITY: Facility = {
  id: 'demo-food-plant',
  companyId: 'demo-food',
  name: 'Demo Food Plant',
  industryProfileId: 'food',
  targets: { electricityIntensity: 560, plannedDailyOutput: 26 },
};

const FOOD_PROFILE: IndustryProfile = {
  id: 'food',
  name: 'Food processing',
  primaryProduct: { id: 'packed', name: 'Packed food', unit: 't' },
  productVariants: [
    { id: 'snacks', name: 'Snacks', unit: 't', color: SERIES.orange },
    { id: 'biscuits', name: 'Biscuits', unit: 't', color: SERIES.yellow },
  ],
  intermediateProduct: { id: 'baked', name: 'Baked product', unit: 't' },
  processes: [
    {
      id: 'mixing',
      name: 'Mixing',
      description: 'Dough and batch preparation',
      icon: 'blender',
      color: SERIES.aqua,
      outputName: 'Dough batch',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [120, 180],
    },
    {
      id: 'baking',
      name: 'Baking',
      description: 'Ovens and cooling line',
      icon: 'local_fire_department',
      color: SERIES.red,
      outputName: 'Baked product',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [200, 280],
    },
    {
      id: 'packing',
      name: 'Packing',
      description: 'Wrapping, weighing and cartoning',
      icon: 'inventory_2',
      color: SERIES.violet,
      outputName: 'Packed food',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [100, 140],
    },
  ],
};

const SPEC: SimulatedPlantSpec = {
  seed: 'demo-food',
  processes: [
    { processId: 'mixing', dailyOutputT: 30, kwhPerT: 150, runHours: 16 },
    { processId: 'baking', dailyOutputT: 28, kwhPerT: 250, runHours: 20 },
    { processId: 'packing', dailyOutputT: 26, kwhPerT: 120, runHours: 16 },
  ],
  intermediateProcessId: 'baking',
  productShares: { snacks: 0.55, biscuits: 0.45 },
  fuelPerPrimaryT: { 'natural-gas': 180 },
  dispatchRatio: 0.98,
};

export const FOOD_DEMO: DemoDefinition = {
  slug: 'demo-food',
  dataKind: 'simulated',
  company: FOOD_COMPANY,
  facility: FOOD_FACILITY,
  profile: FOOD_PROFILE,
  currency: { code: 'ETB', symbol: 'ETB', name: 'Ethiopian Birr', locale: 'en-US' },
  coverage: { start: '2017-07-01', end: '2018-06-30' },
  referenceDate: '2018-06-30',
  periodLabel: 'FY 2017/18 (Jul 2017 – Jun 2018)',
  shortNotice: 'Simulated data',
  notice:
    'SIMULATED data – all figures are fictional and generated from typical food-processing values for Demo Food Processing. They are not measured data and not a live connection to any plant.',
  branding: { productName: 'Industrial Energy Platform', tagline: 'Energy management & auditing', accent: '#008a17' },
  energySources: pickSources(['electricity', 'natural-gas', 'lpg', 'biomass']),
  sourceStatus: {
    electricity: { status: 'metered', note: 'Simulated daily values from process outputs' },
    'natural-gas': { status: 'metered', note: 'Simulated oven and boiler use' },
    lpg: { status: 'not-metered', note: 'Not used in the simulated data' },
    biomass: { status: 'not-metered', note: 'Not used in the simulated data' },
  },
  prices: pickPrices(['electricity', 'natural-gas', 'lpg', 'biomass']),
  keyFuelId: 'natural-gas',
  thermalFuelLabel: 'natural gas',
  plantDays: () => buildSimulatedPlantDays(SPEC, { start: '2017-07-01', end: '2018-06-30' }),
  audits: () => ({ audits: [], recommendations: [] }),
};
