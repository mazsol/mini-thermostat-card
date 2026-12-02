// Pure helpers for the temperature display and adjustment (no Home Assistant / DOM dependencies).

export interface NumberFormatSettings {
  language?: string;
  /** Home Assistant "number_format" user setting */
  numberFormat?: string;
}

/** Number of decimal places of a number (0.5 -> 1, 0.25 -> 2, 1 -> 0). */
export const countDecimals = (value: unknown): number => {
  const n = Number(value);
  if (value === null || value === undefined || !Number.isFinite(n)) return 0;
  const [, fraction = ''] = String(n).split('.');
  return fraction.length;
};

/** Round to the given number of decimals (avoids 24.1 + 0.1 = 24.200000000000003). */
export const roundTo = (value: number, decimals: number): number => Number(value.toFixed(decimals));

/** Keep the value within the optional [min, max] range. */
export const clampTemperature = (value: number, min?: unknown, max?: unknown): number => {
  let result = value;
  if (typeof max === 'number' && Number.isFinite(max)) result = Math.min(result, max);
  if (typeof min === 'number' && Number.isFinite(min)) result = Math.max(result, min);
  return result;
};

/** Maps the Home Assistant number format setting to a locale used for formatting. */
export const resolveNumberLocale = ({ language, numberFormat }: NumberFormatSettings = {}): string | undefined => {
  switch (numberFormat) {
    case 'comma_decimal':
      return 'en-US';
    case 'decimal_comma':
      return 'de';
    case 'space_comma':
      return 'fr';
    case 'system':
      return undefined;
    default:
      return language;
  }
};

/** Formats a number with a fixed number of decimals using the user's number format. */
export const formatNumber = (value: number, decimals: number, settings?: NumberFormatSettings): string => {
  try {
    return value.toLocaleString(resolveNumberLocale(settings), {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: false,
    });
  } catch {
    return value.toFixed(decimals);
  }
};

/** Formats a value that is not necessarily a number (e.g. '---'); numbers keep at most `maxDecimals` decimals. */
export const formatValue = (value: unknown, maxDecimals: number, settings?: NumberFormatSettings): string => {
  if (typeof value !== 'number' || !Number.isFinite(value))
    return value === undefined || value === null ? '' : String(value);
  const decimals = Math.min(countDecimals(value), maxDecimals);
  return formatNumber(value, decimals, settings);
};

export interface TargetTemperature {
  temperature?: unknown;
  low?: unknown;
  high?: unknown;
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * Text of the target temperature display:
 *  - a single target as a fixed-decimals number ("24.0"),
 *  - a range ("20.0 – 24.0") for heat_cool modes that only have a low/high target,
 *  - "---" when nothing is known.
 */
export const formatTarget = (target: TargetTemperature, decimals: number, settings?: NumberFormatSettings): string => {
  if (isNumber(target.temperature)) return formatNumber(target.temperature, decimals, settings);
  if (isNumber(target.low) && isNumber(target.high)) {
    return `${formatNumber(target.low, decimals, settings)} – ${formatNumber(target.high, decimals, settings)}`;
  }
  return '---';
};
