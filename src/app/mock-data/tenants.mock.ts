import { Company, Facility } from '../models/tenant.model';

/** Fictional demonstration tenant. No real company, customer data or credentials (ADR-0006). */
export const MOCK_COMPANIES: Company[] = [
  { id: 'demo-cement', name: 'Demo Cement Co.', industry: 'Cement manufacturing' },
];

export const MOCK_FACILITIES: Facility[] = [
  {
    id: 'demo-cement-plant',
    companyId: 'demo-cement',
    name: 'Demo Cement Plant',
    industryProfileId: 'cement',
    targets: {
      // Illustrative targets for the fictional demonstration plant.
      electricityIntensity: 105,
      thermalIntensity: 740,
      plannedDailyOutput: 3200,
    },
  },
];
