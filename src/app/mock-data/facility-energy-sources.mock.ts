import { MeteringStatus } from '../models/energy.model';

/** Site-specific status of each catalogue source (NCSC demonstration plant). */
export const NCSC_SOURCE_STATUS: Record<string, { status: MeteringStatus; note?: string }> = {
  electricity: {
    status: 'metered',
    note: 'Daily values modelled from section outputs using kWh/t from the daily report',
  },
  'coal-imported': { status: 'metered', note: 'Kiln firing (main burner + preheater) from the daily report' },
  'coal-local': { status: 'not-metered', note: 'Listed in the daily report – no kiln firing recorded in FY 2017/18' },
  'pet-coke': { status: 'not-metered', note: 'Listed in the daily report – no consumption recorded in FY 2017/18' },
  diesel: { status: 'not-metered', note: 'Kiln diesel field present – no consumption recorded in FY 2017/18' },
};
