/**
 * Tenancy concepts used throughout the UI. In the future SaaS backend every
 * query is scoped by companyId (tenant) and facilityId.
 */
export interface Company {
  id: string;
  name: string;
  industry: string;
}

export interface Facility {
  id: string;
  companyId: string;
  name: string;
  /** Industry profile that defines processes, outputs and products. */
  industryProfileId: string;
  /** Annual / period targets used for target-performance indicators (illustrative). */
  targets: FacilityTargets;
}

export interface FacilityTargets {
  /** Target plant electricity intensity, kWh per tonne of primary product. */
  electricityIntensity: number;
  /** Target kiln / thermal specific heat consumption (e.g. kcal per kg clinker). */
  thermalIntensity?: number;
  /** Planned daily primary-product output, tonnes (used for month progress). */
  plannedDailyOutput: number;
}

/** Query scope passed to every data service. */
export interface PlantQuery {
  companyId: string;
  facilityId: string;
  range: DateRange;
}

/** Inclusive ISO date range (yyyy-mm-dd). */
export interface DateRange {
  start: string;
  end: string;
}
