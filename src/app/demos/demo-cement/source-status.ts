import { MeteringStatus } from '../../models/energy.model';

/** Site-specific status of each catalogue source in the fictional demonstration plant. */
export const CEMENT_SOURCE_STATUS: Record<string, { status: MeteringStatus; note?: string }> = {
  electricity: {
    status: 'metered',
    note: 'Daily values modelled from section outputs and illustrative specific consumption',
  },
  'coal-imported': { status: 'metered', note: 'Kiln firing (main burner and preheater), demonstration data' },
  'coal-local': { status: 'not-metered', note: 'Not used by the demonstration plant' },
  'pet-coke': { status: 'not-metered', note: 'Not used by the demonstration plant' },
  diesel: { status: 'not-metered', note: 'No consumption in the demonstration data' },
};
