import { IndustryProfile } from '../../models/industry-profile.model';
import { SERIES } from '../../config/chart-palette';

/**
 * Cement manufacturing profile. Benchmarks are indicative ranges for context
 * in a demonstration – they are not guarantees or plant-specific targets.
 */
export const CEMENT_PROFILE: IndustryProfile = {
  id: 'cement',
  name: 'Cement manufacturing',
  primaryProduct: { id: 'cement', name: 'Cement', unit: 't' },
  productVariants: [
    { id: 'opc', name: 'OPC', unit: 't', color: SERIES.blue },
    { id: 'ppc', name: 'PPC', unit: 't', color: SERIES.aqua },
  ],
  intermediateProduct: { id: 'clinker', name: 'Clinker', unit: 't' },
  productNote:
    'OPC = Ordinary Portland Cement · PPC = Portland Pozzolana Cement. PPC replaces part of the clinker with pozzolana, which lowers energy per tonne of cement.',
  thermalIntensity: { label: 'Kiln specific heat consumption', unit: 'kcal/kg clinker', benchmark: [690, 740] },
  processes: [
    {
      id: 'crushing',
      name: 'Crushing',
      description: 'Limestone, clay, basalt and additive crushing',
      icon: 'precision_manufacturing',
      color: SERIES.aqua,
      outputName: 'Crushed material',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [1.0, 2.0],
      units: [
        { id: 'crusher-1', name: 'Crusher 1 (limestone, clay, basalt)' },
        { id: 'crusher-2', name: 'Crusher 2 (gypsum, rhyolite)' },
      ],
    },
    {
      id: 'raw-mill',
      name: 'Raw Mill',
      description: 'Grinding of raw mix into raw meal',
      icon: 'settings',
      color: SERIES.yellow,
      outputName: 'Raw meal',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [15, 22],
    },
    {
      id: 'coal-mill',
      name: 'Coal Mill',
      description: 'Coal drying and grinding for kiln firing',
      icon: 'blur_on',
      color: SERIES.magenta,
      outputName: 'Ground coal',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [30, 45],
    },
    {
      id: 'kiln',
      name: 'Kiln',
      description: 'Preheater, rotary kiln and clinker cooler',
      icon: 'local_fire_department',
      color: SERIES.green,
      outputName: 'Clinker',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [22, 28],
    },
    {
      id: 'cement-mill',
      name: 'Cement Mill',
      description: 'Clinker, gypsum and additive grinding (2 mills)',
      icon: 'cyclone',
      color: SERIES.violet,
      outputName: 'Cement',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [30, 40],
      units: [
        { id: 'cm-1', name: 'Cement Mill 1' },
        { id: 'cm-2', name: 'Cement Mill 2' },
      ],
    },
    {
      id: 'packing',
      name: 'Packing',
      description: 'Packing plant (4 packers) and loading',
      icon: 'inventory_2',
      color: SERIES.red,
      outputName: 'Packed cement',
      outputUnit: 't',
      intensityMeaningful: true,
      benchmark: [1.0, 1.5],
    },
  ],
};
