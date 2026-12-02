import { describe, expect, it } from 'vitest';
import {
  clampTemperature,
  countDecimals,
  formatNumber,
  formatTarget,
  formatValue,
  resolveNumberLocale,
  roundTo,
} from '../src/temperature';

describe('countDecimals', () => {
  it('counts decimal places', () => {
    expect(countDecimals(1)).toBe(0);
    expect(countDecimals(0.5)).toBe(1);
    expect(countDecimals(0.25)).toBe(2);
    expect(countDecimals('0.1')).toBe(1);
  });

  it('handles missing and invalid values', () => {
    expect(countDecimals(undefined)).toBe(0);
    expect(countDecimals(null)).toBe(0);
    expect(countDecimals('abc')).toBe(0);
  });
});

describe('roundTo', () => {
  it('removes floating point noise', () => {
    expect(roundTo(24.1 + 0.1, 1)).toBe(24.2);
    expect(roundTo(0.1 + 0.2, 1)).toBe(0.3);
  });
});

describe('clampTemperature', () => {
  it('keeps the value inside the range', () => {
    expect(clampTemperature(35, 7, 30)).toBe(30);
    expect(clampTemperature(5, 7, 30)).toBe(7);
    expect(clampTemperature(20, 7, 30)).toBe(20);
  });

  it('ignores missing limits', () => {
    expect(clampTemperature(99, undefined, undefined)).toBe(99);
    expect(clampTemperature(99, 'x', null)).toBe(99);
  });
});

describe('number formatting', () => {
  it('always shows the requested number of decimals', () => {
    expect(formatNumber(24, 1, { language: 'en' })).toBe('24.0');
    expect(formatNumber(24.5, 1, { language: 'en' })).toBe('24.5');
    expect(formatNumber(24, 0, { language: 'en' })).toBe('24');
  });

  it('uses the decimal separator of the user language', () => {
    expect(formatNumber(24.5, 1, { language: 'hu' })).toBe('24,5');
    expect(formatNumber(24.5, 1, { language: 'en' })).toBe('24.5');
  });

  it('honours the Home Assistant number format setting', () => {
    expect(resolveNumberLocale({ language: 'hu', numberFormat: 'comma_decimal' })).toBe('en-US');
    expect(formatNumber(24.5, 1, { language: 'hu', numberFormat: 'comma_decimal' })).toBe('24.5');
    expect(formatNumber(24.5, 1, { language: 'en', numberFormat: 'decimal_comma' })).toBe('24,5');
  });

  it('does not group thousands', () => {
    expect(formatNumber(1234.5, 1, { language: 'en' })).toBe('1234.5');
  });
});

describe('formatValue', () => {
  it('keeps at most the given number of decimals', () => {
    expect(formatValue(21, 2, { language: 'en' })).toBe('21');
    expect(formatValue(21.5, 2, { language: 'en' })).toBe('21.5');
    expect(formatValue(21.456, 2, { language: 'en' })).toBe('21.46');
  });

  it('passes through non numbers', () => {
    expect(formatValue('---', 2)).toBe('---');
    expect(formatValue(undefined, 2)).toBe('');
  });
});

describe('formatTarget', () => {
  const en = { language: 'en' };

  it('shows a single target with fixed decimals', () => {
    expect(formatTarget({ temperature: 24 }, 1, en)).toBe('24.0');
    expect(formatTarget({ temperature: 24 }, 0, en)).toBe('24');
  });

  it('shows a range when only low/high targets exist (heat_cool)', () => {
    expect(formatTarget({ temperature: null, low: 20, high: 24 }, 1, en)).toBe('20.0 – 24.0');
  });

  it('shows --- when nothing is known', () => {
    expect(formatTarget({}, 1, en)).toBe('---');
    expect(formatTarget({ temperature: null, low: 20 }, 1, en)).toBe('---');
  });
});
