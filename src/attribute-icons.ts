// Icon resolution for climate attribute values (preset_mode, fan_mode, swing_mode).
//
// Home Assistant only ships icon translations for the standard values; for anything else
// <ha-attribute-icon> renders a plain dot. Resolution order:
//   1. user override from the card config (`icons:`)
//   2. values Home Assistant has an icon for -> undefined (caller uses <ha-attribute-icon>)
//   3. built-in table of known integration specific values
//   4. keyword based guess
//   5. generic icon of the attribute

export type IconAttribute = 'preset_mode' | 'fan_mode' | 'swing_mode' | 'swing_horizontal_mode';
export type AttributeIconsConfig = Partial<Record<IconAttribute, Record<string, string>>>;

/** "Medium_Low", "medium-low" and " medium  low " are all the same value. */
export const normalizeValue = (value: unknown): string =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[_\-./]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Values Home Assistant core has icon translations for.
const HA_ICON_VALUES: Record<IconAttribute, string[]> = {
  preset_mode: ['activity', 'away', 'boost', 'comfort', 'eco', 'home', 'sleep'],
  fan_mode: ['on', 'off', 'auto', 'low', 'medium', 'high'],
  swing_mode: ['on', 'off', 'vertical', 'horizontal', 'both'],
  swing_horizontal_mode: ['on', 'off'],
};

const GENERIC_ICONS: Record<IconAttribute, string> = {
  preset_mode: 'mdi:tune-variant',
  fan_mode: 'mdi:fan',
  swing_mode: 'mdi:swap-vertical',
  swing_horizontal_mode: 'mdi:swap-horizontal',
};

// Known integration specific values (keys are normalized).
const KNOWN_ICONS: Record<IconAttribute, Record<string, string>> = {
  swing_horizontal_mode: {
    default: 'mdi:restore',
    'full swing': 'mdi:arrow-left-right',
  },
  preset_mode: {
    none: 'mdi:close-circle-outline',
  },
  fan_mode: {
    'medium low': 'mdi:gauge-low',
    'medium high': 'mdi:gauge',
  },
  swing_mode: {
    default: 'mdi:restore',
    'full swing': 'mdi:arrow-oscillating',
    'fixed upper': 'mdi:format-vertical-align-top',
    'fixed upper middle': 'mdi:arrow-up',
    'fixed middle': 'mdi:format-vertical-align-center',
    'fixed lower middle': 'mdi:arrow-down',
    'fixed lower': 'mdi:format-vertical-align-bottom',
    'swing upper': 'mdi:chevron-double-up',
    'swing upper middle': 'mdi:chevron-up',
    'swing middle': 'mdi:unfold-more-horizontal',
    'swing lower middle': 'mdi:chevron-down',
    'swing lower': 'mdi:chevron-double-down',
  },
};

// First matching rule wins, so the most specific rules come first.
type Rule = [RegExp, string];

const PRESET_RULES: Rule[] = [
  [/\b(none|normal|standard|default)\b/, 'mdi:close-circle-outline'],
  [/\b(eco|energy|saving|economy)\b/, 'mdi:leaf'],
  [/\b(sleep|night)\b/, 'mdi:bed'],
  [/\b(away|vacation|holiday|out)\b/, 'mdi:account-arrow-right'],
  [/\b(boost|turbo|power|powerful|max|strong)\b/, 'mdi:rocket-launch'],
  [/\b(comfort|cozy)\b/, 'mdi:sofa'],
  [/\b(home|present)\b/, 'mdi:home'],
  [/\b(schedule|program|timer)\b/, 'mdi:calendar-clock'],
  [/\b(manual)\b/, 'mdi:hand-back-right'],
  [/\b(frost|anti freeze|freeze)\b/, 'mdi:snowflake-thermometer'],
  [/\b(clean|self clean)\b/, 'mdi:spray-bottle'],
  [/\b(health|ion)\b/, 'mdi:pine-tree'],
  [/\b(quiet|silent)\b/, 'mdi:volume-low'],
];

const FAN_RULES: Rule[] = [
  [/\b(medium|mid|med) (low|slow)\b|\blow (medium|mid|med)\b/, 'mdi:gauge-low'],
  [/\b(medium|mid|med) (high|fast)\b|\bhigh (medium|mid|med)\b/, 'mdi:gauge'],
  [/\b(turbo|max|maximum|strong|powerful|boost|super)\b/, 'mdi:fan-plus'],
  [/\b(quiet|silent|night|whisper|mute)\b/, 'mdi:volume-low'],
  [/\b(natural|nature|breeze)\b/, 'mdi:weather-windy'],
  [/\b(auto|automatic)\b/, 'mdi:fan-auto'],
  [/\b(off|stop)\b/, 'mdi:fan-off'],
  [/\b(low|slow|min|minimum)\b/, 'mdi:speedometer-slow'],
  [/\b(medium|mid|med|normal)\b/, 'mdi:speedometer-medium'],
  [/\b(high|fast)\b/, 'mdi:speedometer'],
  [/\b(on)\b/, 'mdi:fan'],
];

const SWING_VERTICAL_FIXED = [
  'mdi:format-vertical-align-top',
  'mdi:arrow-up',
  'mdi:format-vertical-align-center',
  'mdi:arrow-down',
  'mdi:format-vertical-align-bottom',
];
const SWING_VERTICAL_SWEEP = [
  'mdi:chevron-double-up',
  'mdi:chevron-up',
  'mdi:unfold-more-horizontal',
  'mdi:chevron-down',
  'mdi:chevron-double-down',
];

const guessSwingIcon = (value: string, horizontal = false): string | undefined => {
  if (/\b(off|stop|none)\b/.test(value)) return 'mdi:arrow-oscillating-off';
  if (/\b(both|3d|all)\b/.test(value)) return 'mdi:arrow-all';

  if (/\b(up ?down|up and down|vertical)\b/.test(value)) return 'mdi:arrow-up-down';
  if (/\b(left ?right|left and right|horizontal)\b/.test(value)) return 'mdi:arrow-left-right';

  // horizontal positions
  if (/\bleft\b/.test(value))
    return /\b(center|middle|centre)\b/.test(value) ? 'mdi:arrow-left-thin' : 'mdi:arrow-left';
  if (/\bright\b/.test(value))
    return /\b(center|middle|centre)\b/.test(value) ? 'mdi:arrow-right-thin' : 'mdi:arrow-right';
  if (/\b(center|centre)\b/.test(value) && !/\b(upper|lower|top|bottom)\b/.test(value))
    return 'mdi:format-horizontal-align-center';

  if (horizontal) {
    if (/\b(middle|mid)\b/.test(value)) return 'mdi:format-horizontal-align-center';
    if (/\b(swing|sweep|oscillat\w*|full|on|auto)\b/.test(value)) return 'mdi:arrow-left-right';
    if (/\b(default|home|reset)\b/.test(value)) return 'mdi:restore';
    return undefined;
  }

  // vertical positions: fixed -> arrows, sweeping -> chevrons
  const sweep = /\b(swing|sweep|oscillat\w*|range|zone)\b/.test(value);
  let level = -1;
  if (/\b(upper|up|top|high)\b/.test(value)) level = /\b(middle|mid|center)\b/.test(value) ? 1 : 0;
  else if (/\b(lower|down|bottom|low)\b/.test(value)) level = /\b(middle|mid|center)\b/.test(value) ? 3 : 4;
  else if (/\b(middle|mid|center)\b/.test(value)) level = 2;
  if (level >= 0) return (sweep ? SWING_VERTICAL_SWEEP : SWING_VERTICAL_FIXED)[level];

  if (sweep || /\b(on|full|auto)\b/.test(value)) return 'mdi:arrow-oscillating';
  if (/\b(default|home|reset)\b/.test(value)) return 'mdi:restore';
  return undefined;
};

const guessIcon = (attribute: IconAttribute, value: string): string | undefined => {
  if (attribute === 'swing_mode' || attribute === 'swing_horizontal_mode') {
    return guessSwingIcon(value, attribute === 'swing_horizontal_mode');
  }
  if (attribute === 'fan_mode' && /^\d$/.test(value)) return `mdi:numeric-${value}-circle-outline`;
  const rules = attribute === 'preset_mode' ? PRESET_RULES : FAN_RULES;
  return rules.find(([regex]) => regex.test(value))?.[1];
};

/**
 * Returns the icon to render for an attribute value, or `undefined` when
 * <ha-attribute-icon> should be used (Home Assistant provides the icon).
 */
export const resolveAttributeIcon = (
  attribute: IconAttribute,
  rawValue: unknown,
  userIcons?: AttributeIconsConfig,
): string | undefined => {
  const value = normalizeValue(rawValue);
  if (!value) return undefined;

  const userMap = userIcons?.[attribute];
  if (userMap) {
    const key = Object.keys(userMap).find((k) => normalizeValue(k) === value);
    if (key && userMap[key]) return userMap[key];
  }

  if (HA_ICON_VALUES[attribute].includes(value)) return undefined;

  return KNOWN_ICONS[attribute][value] ?? guessIcon(attribute, value) ?? GENERIC_ICONS[attribute];
};
