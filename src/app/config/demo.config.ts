/**
 * Demonstration settings. Everything that depends on "the current date" goes
 * through DEMO_CONFIG.referenceDate so the data period can be changed in one
 * place (e.g. when real or newer data becomes available).
 */
export const DEMO_CONFIG = {
  /** First and last day with source data (inclusive). */
  dataCoverage: { start: '2017-07-01', end: '2018-06-30' },
  /**
   * The "latest available day". Relative filters (latest day, latest week,
   * month to date, previous month) are calculated from this date – never from
   * the computer clock – so no misleading "today" figures are shown.
   */
  referenceDate: '2018-06-30',
  periodLabel: 'FY 2017/18 (Jul 2017 – Jun 2018)',
  shortNotice: 'Demonstration data',
  notice:
    'Demonstration environment – all figures are fictional, generated for a hypothetical cement plant (Jul 2017 – Jun 2018). They are not measured data and not a live connection to any plant.',
} as const;

export const BRANDING = {
  productName: 'Industrial Energy Platform',
  productShortName: 'IEP',
  tagline: 'Energy management & auditing',
} as const;
