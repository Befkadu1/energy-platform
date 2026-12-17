import { DemoDefinition } from '../demo.model';
import { buildCementAudits } from './audits';
import { CEMENT_ENERGY_SOURCES } from './energy-sources';
import { CEMENT_FACILITY, CEMENT_COMPANY } from './tenant';
import { CEMENT_ENERGY_PRICES } from './prices';
import { CEMENT_PROFILE } from './profile';
import { CEMENT_SOURCE_STATUS } from './source-status';
import { buildCementPlantDays } from './plant-days';

/** Fictional cement demonstration (Demo Cement Co.). Figures are generated, not measured. */
export const CEMENT_DEMO: DemoDefinition = {
  slug: 'demo-cement',
  dataKind: 'demonstration',
  company: CEMENT_COMPANY,
  facility: CEMENT_FACILITY,
  profile: CEMENT_PROFILE,
  currency: { code: 'ETB', symbol: 'ETB', name: 'Ethiopian Birr', locale: 'en-US' },
  coverage: { start: '2017-07-01', end: '2018-06-30' },
  referenceDate: '2018-06-30',
  periodLabel: 'FY 2017/18 (Jul 2017 – Jun 2018)',
  shortNotice: 'Demonstration data',
  notice:
    'Demonstration environment – all figures are fictional, generated for a hypothetical cement plant (Jul 2017 – Jun 2018). They are not measured data and not a live connection to any plant.',
  branding: { productName: 'Industrial Energy Platform', tagline: 'Energy management & auditing', accent: '#257de0' },
  energySources: CEMENT_ENERGY_SOURCES,
  sourceStatus: CEMENT_SOURCE_STATUS,
  prices: CEMENT_ENERGY_PRICES,
  keyFuelId: 'coal-imported',
  thermalFuelLabel: 'coal',
  plantDays: buildCementPlantDays,
  audits: (days) => buildCementAudits(CEMENT_FACILITY.id, days),
};
