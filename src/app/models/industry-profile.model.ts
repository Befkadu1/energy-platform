/**
 * An industry profile describes how a type of plant is structured. The UI is
 * driven by this configuration so that new industries (steel, textile, food…)
 * can be added without changing components.
 */
export interface IndustryProfile {
  id: string;
  name: string;
  primaryProduct: ProductDefinition;
  /** Product grades / variants of the primary product (e.g. OPC, PPC). */
  productVariants: ProductDefinition[];
  /** Intermediate product reported alongside the primary product (e.g. clinker). */
  intermediateProduct?: ProductDefinition;
  /** Optional explanatory note shown under the product-mix chart (e.g. product grade definitions). */
  productNote?: string;
  processes: ProcessDefinition[];
  thermalIntensity?: {
    label: string;
    unit: string;
    /** Indicative best-practice range for context (not a guarantee). */
    benchmark: [number, number];
  };
}

export interface ProductDefinition {
  id: string;
  name: string;
  unit: string;
  color?: string;
}

export interface ProcessDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  /** What the process produces, e.g. "Raw meal". */
  outputName: string;
  outputUnit: string;
  /** Whether kWh per unit output is a meaningful KPI for this process. */
  intensityMeaningful: boolean;
  /** Indicative specific-electricity benchmark range (kWh per output unit). */
  benchmark?: [number, number];
  /** Optional equipment units (e.g. Cement Mill 1 / 2). */
  units?: { id: string; name: string }[];
}
