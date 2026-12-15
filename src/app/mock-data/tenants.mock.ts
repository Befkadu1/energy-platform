import { Company, Facility } from '../models/tenant.model';

/** Demonstration tenant. No real customer data or credentials. */
export const MOCK_COMPANIES: Company[] = [{ id: 'ncsc', name: 'NCSC', industry: 'Cement manufacturing' }];

export const MOCK_FACILITIES: Facility[] = [
  {
    id: 'ncsc-plant',
    companyId: 'ncsc',
    name: 'NCSC Cement Plant',
    industryProfileId: 'cement',
    targets: {
      // Illustrative targets for the demonstration – to be agreed with the plant.
      electricityIntensity: 105,
      thermalIntensity: 740,
      plannedDailyOutput: 3200,
    },
  },
];
