import { describe, expect, it } from 'vitest';
import { normalizeValue, resolveAttributeIcon } from '../src/attribute-icons';

describe('normalizeValue', () => {
  it('ignores case and separators', () => {
    expect(normalizeValue('Medium_Low')).toBe('medium low');
    expect(normalizeValue(' medium-low ')).toBe('medium low');
    expect(normalizeValue('Swing Up/Down')).toBe('swing up down');
  });
});

describe('resolveAttributeIcon', () => {
  it('leaves values that Home Assistant has icons for to Home Assistant', () => {
    expect(resolveAttributeIcon('preset_mode', 'eco')).toBeUndefined();
    expect(resolveAttributeIcon('fan_mode', 'auto')).toBeUndefined();
    expect(resolveAttributeIcon('swing_mode', 'vertical')).toBeUndefined();
  });

  it('knows integration specific values', () => {
    expect(resolveAttributeIcon('fan_mode', 'medium low')).toBe('mdi:gauge-low');
    expect(resolveAttributeIcon('fan_mode', 'Medium_High')).toBe('mdi:gauge');
    expect(resolveAttributeIcon('preset_mode', 'none')).toBe('mdi:close-circle-outline');
    expect(resolveAttributeIcon('swing_mode', 'fixed_upper_middle')).toBe('mdi:arrow-up');
    expect(resolveAttributeIcon('swing_mode', 'swing_lower')).toBe('mdi:chevron-double-down');
  });

  it('guesses icons from keywords', () => {
    expect(resolveAttributeIcon('fan_mode', 'turbo')).toBe('mdi:fan-plus');
    expect(resolveAttributeIcon('fan_mode', 'Silent')).toBe('mdi:volume-low');
    expect(resolveAttributeIcon('fan_mode', '3')).toBe('mdi:numeric-3-circle-outline');
    expect(resolveAttributeIcon('preset_mode', 'frost_protection')).toBe('mdi:snowflake-thermometer');
    expect(resolveAttributeIcon('preset_mode', 'Night Mode')).toBe('mdi:bed');
    expect(resolveAttributeIcon('swing_mode', 'Swing Up/Down')).toBe('mdi:arrow-up-down');
    expect(resolveAttributeIcon('swing_mode', 'left_center')).toBe('mdi:arrow-left-thin');
    expect(resolveAttributeIcon('swing_mode', '3d')).toBe('mdi:arrow-all');
  });

  it('uses horizontal icons for the horizontal swing', () => {
    expect(resolveAttributeIcon('swing_horizontal_mode', 'full_swing')).toBe('mdi:arrow-left-right');
    expect(resolveAttributeIcon('swing_horizontal_mode', 'left')).toBe('mdi:arrow-left');
    expect(resolveAttributeIcon('swing_horizontal_mode', 'center')).toBe('mdi:format-horizontal-align-center');
    expect(resolveAttributeIcon('swing_horizontal_mode', 'default')).toBe('mdi:restore');
  });

  it('falls back to a generic icon, never to nothing', () => {
    expect(resolveAttributeIcon('fan_mode', 'mystery')).toBe('mdi:fan');
    expect(resolveAttributeIcon('preset_mode', 'weird')).toBe('mdi:tune-variant');
    expect(resolveAttributeIcon('swing_mode', 'xyz')).toBe('mdi:swap-vertical');
    expect(resolveAttributeIcon('swing_horizontal_mode', 'xyz')).toBe('mdi:swap-horizontal');
  });

  it('lets the user override everything, ignoring case and separators', () => {
    const icons = { fan_mode: { 'Medium-Low': 'mdi:test', low: 'mdi:override' } };
    expect(resolveAttributeIcon('fan_mode', 'medium low', icons)).toBe('mdi:test');
    expect(resolveAttributeIcon('fan_mode', 'low', icons)).toBe('mdi:override');
    expect(resolveAttributeIcon('fan_mode', 'high', icons)).toBeUndefined();
  });

  it('returns undefined for empty values', () => {
    expect(resolveAttributeIcon('fan_mode', '')).toBeUndefined();
    expect(resolveAttributeIcon('fan_mode', undefined)).toBeUndefined();
  });
});
