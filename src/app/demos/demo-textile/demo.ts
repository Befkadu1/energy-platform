import { SERIES } from '../../config/chart-palette';
import { DemoDefinition } from '../demo.model';
import { IndustryProfile } from '../../models/industry-profile.model';
import { Company, Facility } from '../../models/tenant.model';
import { pickPrices, pickSources } from '../simulated/energy-catalogue';
import { buildSimulatedPlantDays, SimulatedPlantSpec } from '../simulated/simulated-plant';

/**
 * SIMULATED textile demonstration (Demo Textile Mills). Fictional, generated
 * from typical process values – not measured data and not a real mill.
 */
const TEXTILE_COMPANY: Company = { id: 'demo-textile', name: 'Demo Textile Mills', industry: 'Textile manufacturing' };

const TEXTILE_FACILITY: Facility = {
  id: 'demo-textile-mill',
  companyId: 'demo-textile',
  name: 'Demo Textile Mill',
  industryProfileId: 'textile',
  targets: { electricityIntensity: 4350, plannedDailyOutput: 34 },
};

const TEXTILE_PROFILE: IndustryProfile = {
  id: 'textile',
  name: 'Textile manufacturing',
  primaryProduct: { id: 'fabric', name: 'Finished fabric', unit: 't' },
  productVariants: [
    { id: 'cotton', name: 'Cotton fabric', unit: 't', color: SERIES.blue },
    { id: 'blend', name: 'Blended fabric', unit: 't', color: SERIES.aqua },
  ],
  intermediateProduct: { id: 'yarn', name: 'Yarn', unit: 't' },
  processes: [
    {
      id: 'spinning',
      name: 'Spinning',
      description: 'Fibre preparation and yarn spinning',
      icon: 'cyclone',
      color: SERIES.blue,
      outputName: 'Yarn',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [1800, 2400],
    },
    {
      id: 'weaving',
      name: 'Weaving',
      description: 'Weaving of grey fabric',
      icon: 'grid_on',
      color: SERIES.aqua,
      outputName: 'Grey fabric',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [300, 500],
    },
    {
      id: 'dyeing',
      name: 'Dyeing',
      description: 'Pre-treatment and dyeing',
      icon: 'format_color_fill',
      color: SERIES.magenta,
      outputName: 'Dyed fabric',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [800, 1100],
    },
    {
      id: 'finishing',
      name: 'Finishing',
      description: 'Stenters, calendering and finishing',
      icon: 'tune',
      color: SERIES.green,
      outputName: 'Finished fabric',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [500, 700],
    },
  ],
};

const SPEC: SimulatedPlantSpec = {
  seed: 'demo-textile',
  processes: [
    { processId: 'spinning', dailyOutputT: 40, kwhPerT: 2000, runHours: 22 },
    { processId: 'weaving', dailyOutputT: 38, kwhPerT: 400, runHours: 21 },
    { processId: 'dyeing', dailyOutputT: 36, kwhPerT: 900, runHours: 20 },
    { processId: 'finishing', dailyOutputT: 34, kwhPerT: 600, runHours: 20 },
  ],
  intermediateProcessId: 'spinning',
  productShares: { cotton: 0.6, blend: 0.4 },
  fuelPerPrimaryT: { 'natural-gas': 350 },
  dispatchRatio: 0.97,
};

export const TEXTILE_DEMO: DemoDefinition = {
  slug: 'demo-textile',
  dataKind: 'simulated',
  company: TEXTILE_COMPANY,
  facility: TEXTILE_FACILITY,
  profile: TEXTILE_PROFILE,
  currency: { code: 'ETB', symbol: 'ETB', name: 'Ethiopian Birr', locale: 'en-US' },
  coverage: { start: '2017-07-01', end: '2018-06-30' },
  referenceDate: '2018-06-30',
  periodLabel: 'FY 2017/18 (Jul 2017 – Jun 2018)',
  shortNotice: 'Simulated data',
  notice:
    'SIMULATED data – all figures are fictional and generated from typical textile process values for Demo Textile Mills. They are not measured data and not a live connection to any mill.',
  branding: { productName: 'Industrial Energy Platform', tagline: 'Energy management & auditing', accent: '#6a4ce2' },
  energySources: pickSources(['electricity', 'natural-gas', 'diesel']),
  sourceStatus: {
    electricity: { status: 'metered', note: 'Simulated daily values from process outputs' },
    'natural-gas': { status: 'metered', note: 'Simulated steam and dryer use' },
    diesel: { status: 'not-metered', note: 'Not used in the simulated data' },
  },
  prices: pickPrices(['electricity', 'natural-gas', 'diesel']),
  keyFuelId: 'natural-gas',
  thermalFuelLabel: 'natural gas',
  plantDays: () => buildSimulatedPlantDays(SPEC, { start: '2017-07-01', end: '2018-06-30' }),
  audits: () => ({ audits: [], recommendations: [] }),
};
