import { activeCurrency } from '../../demos/demo-context';

const nf = (digits: number) =>
  new Intl.NumberFormat(activeCurrency().locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '–';
  }
  return nf(digits).format(value);
}

/** Compact number: 1,284 · 12.9K · 4.2M · 1.1B */
export function formatCompact(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '–';
  }
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${nf(digits).format(value / 1e9)}B`;
  if (abs >= 1e6) return `${nf(digits).format(value / 1e6)}M`;
  if (abs >= 1e4) return `${nf(digits).format(value / 1e3)}K`;
  return nf(0).format(value);
}

export function formatCurrency(value: number | null | undefined, compact = true): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '–';
  }
  return `${activeCurrency().symbol} ${compact ? formatCompact(value) : formatNumber(value)}`;
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '–';
  }
  return `${nf(digits).format(value * 100)}%`;
}

export function formatSignedPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '–';
  }
  const sign = value > 0 ? '+' : value < 0 ? '−' : '±';
  return `${sign}${nf(digits).format(Math.abs(value) * 100)}%`;
}

/**
 * Energy with an automatically chosen unit.
 * kWh below 10 MWh, MWh below 10 GWh, then GWh.
 */
export function energyParts(kwh: number | null | undefined): { value: string; unit: string } {
  if (kwh === null || kwh === undefined || !Number.isFinite(kwh)) {
    return { value: '–', unit: 'kWh' };
  }
  const abs = Math.abs(kwh);
  if (abs >= 1e7) return { value: formatNumber(kwh / 1e6, 2), unit: 'GWh' };
  if (abs >= 1e4) return { value: formatNumber(kwh / 1e3, abs >= 1e6 ? 0 : 1), unit: 'MWh' };
  return { value: formatNumber(kwh, 0), unit: 'kWh' };
}

export function formatEnergy(kwh: number | null | undefined): string {
  const p = energyParts(kwh);
  return `${p.value} ${p.unit}`;
}

export function formatTonnes(t: number | null | undefined): string {
  return `${formatNumber(t, 0)} t`;
}
