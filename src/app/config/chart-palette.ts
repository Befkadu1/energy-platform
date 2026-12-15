/**
 * Fixed categorical colours (validated for colour-vision deficiency on the
 * adjacent pair list). Colours follow the entity, never its rank.
 */
export const SERIES = {
  blue: '#257de0',
  orange: '#f47230',
  aqua: '#00b894',
  yellow: '#f2a600',
  magenta: '#ee7fac',
  green: '#008a17',
  violet: '#6a4ce2',
  red: '#ec4647',
  neutral: '#9aa4b2',
} as const;

/** Dark-surface steps of the same hues (Factory TV display). */
export const SERIES_DARK: Record<string, string> = {
  [SERIES.blue]: '#338ced',
  [SERIES.orange]: '#e76624',
  [SERIES.aqua]: '#00a888',
  [SERIES.yellow]: '#d28e05',
  [SERIES.magenta]: '#e24d8b',
  [SERIES.green]: '#0aac23',
  [SERIES.violet]: '#9887ef',
  [SERIES.red]: '#eb6263',
  [SERIES.neutral]: '#6b7586',
};

export const STATUS_COLORS = {
  good: '#0aac23',
  warning: '#fbb315',
  critical: '#dc3c3d',
} as const;

export const TARGET_COLOR = '#4b5565';
