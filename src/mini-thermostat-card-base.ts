// Base class for Mini Thermostat Card
import { CSSResultGroup, LitElement, css, html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { HomeAssistant } from './types';
import { HassEntity } from 'home-assistant-js-websocket';
import debounceFn from 'debounce-fn';
import { mdiTuneVariant, mdiAccount, mdiAccountArrowRight } from '@mdi/js';

import { ICONS, UNAVAILABLE, UNKNOWN } from './const';
import { AttributeIconsConfig, IconAttribute, resolveAttributeIcon } from './attribute-icons';
import {
  NumberFormatSettings,
  clampTemperature,
  countDecimals,
  formatTarget,
  formatValue,
  roundTo,
} from './temperature';
import { MINI_THERMOSTAT_CARD_STYLE } from './styles';
import { supportsFeature } from './ha-frontend/common/entity/supports-feature';
import { computeDomain } from './ha-frontend/common/entity/compute_domain';
import { ClimateEntityFeature, climateHvacModeIcon, compareClimateHvacModes } from './ha-frontend/data/climate';

import {
  compareWaterHeaterOperationMode,
  computeOperationModeIcon,
  WaterHeaterEntityFeature,
} from './ha-frontend/data/water_heater';
//import { computeDomain } from './ha-frontend/common/entity/compute_domain';

// Helper function for getStubConfig - shared between both card versions
export function getDefaultStubConfig(hass?: HomeAssistant): MiniThermostatCardConfig {
  // Find first climate or water_heater entity
  let entity = '';
  if (hass) {
    const entities = Object.keys(hass.states);
    entity =
      entities.find((eid) => {
        const domain = computeDomain(eid);
        return domain === 'climate' || domain === 'water_heater';
      }) || '';
  }

  return {
    entity,
    layout: 'row',
    display_mode: 'buttons',
    show_name: true,
    show_sensor_labels: true,
    show_modes: true,
    show_preset_modes: false,
    show_fan_modes: false,
    show_swing_modes: false,
    show_related_entities: false,
    step_size: 1,
    temp_unit: '',
    grid_options: {
      columns: 6,
      min_columns: 6,
      max_columns: 12,
      rows: 3,
      min_rows: 2,
      max_rows: 4,
    },
  };
}

export interface MiniThermostatCardConfig {
  entity: string;
  name?: string;
  layout?: 'row' | 'col'; // default: 'row'
  temp_unit?: boolean | string; // optional, defaults to hass unit
  step_size?: number;
  show_name?: boolean;
  show_sensor_labels?: boolean;
  display_mode?: 'buttons' | 'dropdown'; // default: 'buttons'
  show_modes?: boolean;
  show_preset_modes?: boolean;
  preset_modes?: string[]; // ordered list of preset modes to display; if empty/undefined, all presets are shown
  icons?: AttributeIconsConfig; // optional icon overrides per attribute value, e.g. icons.fan_mode['medium low']
  show_fan_modes?: boolean;
  show_swing_modes?: boolean;
  show_swing_horizontal_modes?: boolean;
  show_mode_labels?: boolean; // show the name of the selected mode under each button group (touch friendly)
  show_away_mode?: boolean;
  show_related_entities?: boolean;
  style?: {
    font_family?: string;
  };
  temperature_style?: {
    font_size?: string;
    temp_unit_font_size?: string;
    font_weight?: string | number;
    color?: string;
  };
  grid_options?: {
    columns?: number;
    min_columns?: number;
    max_columns?: number;
    rows?: number;
    min_rows?: number;
    max_rows?: number;
  };
}

export class MiniThermostatCardBase extends LitElement {
  @property({ type: Object }) public config!: MiniThermostatCardConfig;
  private _hass!: HomeAssistant;
  updatingValues: boolean = false;
  stepSize: number = 1;
  showName: boolean = true;
  displayMode: 'buttons' | 'dropdown' = 'buttons';
  showModes: boolean = true;
  showPresetModes: boolean = false;
  showFanModes: boolean = false;
  showSwingModes: boolean = false;
  showSwingHorizontalModes: boolean = false;
  showModeLabels: boolean = false;
  showAwayMode: boolean = false;
  showRelatedEntities: boolean = false;
  showLabels: boolean = false;
  temp: number | undefined = undefined;
  stateObj!: HassEntity;
  domain: string = '';
  private settleTimer?: ReturnType<typeof setTimeout>;
  private optimisticStates = new Map<string, { value: string; from: string; timer: ReturnType<typeof setTimeout> }>();
  releatedEntities!: [string, import('/workspaces/mini-thermostat-card/src/types').EntityRegistryEntry][];
  layout: 'row' | 'col' = 'row';

  set hass(hass: HomeAssistant) {
    const oldHass = this._hass;
    this._hass = hass;

    if (this.config && oldHass !== hass) {
      this._updateFromHass();
    }

    this.requestUpdate('hass', oldHass);
  }

  get hass(): HomeAssistant {
    return this._hass;
  }

  private _updateFromHass(): void {
    if (!this.config.entity) return;

    this.stateObj = this.hass.states[this.config.entity];
    if (!this.stateObj) {
      console.warn(`Entity ${this.config.entity} not found`);
      return;
    }
    this.domain = computeDomain(this.stateObj.entity_id);

    const stateEntity = this.hass.entities[this.stateObj.entity_id];
    if (stateEntity !== undefined) {
      this.releatedEntities = Object.entries(this.hass.entities).filter(([key, entity]) => {
        return (
          key !== stateEntity.entity_id &&
          entity['device_id'] === stateEntity.device_id &&
          entity['platform'] === stateEntity.platform
        );
      });
    }

    this.clearSettledOptimisticStates();

    // While the user is adjusting the temperature keep the local value until Home Assistant confirms it
    const serverTemp = this.stateObj.attributes.temperature;
    if (this.updatingValues) {
      if (serverTemp === this.temp) this.finishTempUpdate();
    } else {
      this.temp = serverTemp;
    }
  }

  private finishTempUpdate(): void {
    this.updatingValues = false;
    clearTimeout(this.settleTimer);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.settleTimer);
    this.optimisticStates.forEach((entry) => clearTimeout(entry.timer));
    this.optimisticStates.clear();
  }

  public setConfig(config: MiniThermostatCardConfig): void {
    if (!config.entity || !['climate', 'water_heater'].includes(config.entity.split('.')[0])) {
      throw new Error('Specify an entity from within the climate or water_heater domain');
    }

    this.config = config;

    this.updatingValues = false;
    this.stepSize = this.config?.step_size ? +this.config.step_size : 1;
    this.showName = this.config?.show_name ?? true;
    this.displayMode = this.config?.display_mode ?? 'buttons';
    this.showModes = this.config?.show_modes ?? true;
    this.showPresetModes = this.config?.show_preset_modes ?? false;
    this.showFanModes = this.config?.show_fan_modes ?? false;
    this.showSwingModes = this.config?.show_swing_modes ?? false;
    this.showSwingHorizontalModes = this.config?.show_swing_horizontal_modes ?? false;
    this.showModeLabels = this.config?.show_mode_labels ?? false;
    this.showAwayMode = this.config?.show_away_mode ?? false;
    this.showRelatedEntities = this.config?.show_related_entities ?? false;
    this.showLabels = this.config?.show_sensor_labels ?? true;
    this.layout = this.config?.layout ?? 'row';
  }

  public getCardSize(): number {
    if (this.layout === 'row') {
      return this.showRelatedEntities ? 3 : 2;
    } else {
      return this.showRelatedEntities ? 4 : 3;
    }
  }

  // Helpers
  private getModes = (stateObj) => {
    if (this.domain === 'climate') return stateObj.attributes.hvac_modes;
    if (this.domain === 'water_heater') return stateObj.attributes.operation_list;
  };

  private getCompareModes = () => {
    if (this.domain === 'climate') return compareClimateHvacModes;
    if (this.domain === 'water_heater') return compareWaterHeaterOperationMode;
    return nothing;
  };

  private getModeIcon = (mode) => {
    if (this.domain === 'climate') return climateHvacModeIcon(mode);
    if (this.domain === 'water_heater') return computeOperationModeIcon(mode);
    return nothing;
  };

  private getFilteredPresetModes = (stateObj): string[] => {
    const available: string[] = stateObj.attributes.preset_modes || [];
    const configured: string[] = this.config.preset_modes?.length ? this.config.preset_modes : [];
    if (!configured.length) return available;
    // Return only configured presets that are actually available on the entity
    return configured.filter((mode) => available.includes(mode));
  };

  // Render card
  protected render() {
    if (!this.hass || !this.config) {
      return nothing;
    }

    if (!this.stateObj) {
      return html`<div class="not-found">Entity not found: ${this.config.entity}</div>`;
    }

    const stateObj = this.stateObj;
    const supportPresetMode = supportsFeature(stateObj, ClimateEntityFeature.PRESET_MODE);
    const supportFanMode = supportsFeature(stateObj, ClimateEntityFeature.FAN_MODE);
    const supportSwingMode = supportsFeature(stateObj, ClimateEntityFeature.SWING_MODE);
    const supportSwingHorizontalMode = supportsFeature(stateObj, ClimateEntityFeature.SWING_HORIZONTAL_MODE);
    const supportAwayMode = supportsFeature(stateObj, WaterHeaterEntityFeature.AWAY_MODE);

    const showModes = this.showModes;
    const showPresetModes = this.showPresetModes && supportPresetMode && stateObj.attributes.preset_modes;
    const showFanModes = this.showFanModes && supportFanMode && stateObj.attributes.fan_modes;
    const showSwingModes = this.showSwingModes && supportSwingMode && stateObj.attributes.swing_modes;
    const showSwingHorizontalModes =
      this.showSwingHorizontalModes && supportSwingHorizontalMode && stateObj.attributes.swing_horizontal_modes;
    const showAwayMode = this.showAwayMode && supportAwayMode && stateObj.attributes.away_mode;

    const isLayoutRow = this.config.layout === 'row';
    const name = this.showName ? this.config.name || stateObj.attributes.friendly_name || '' : '';
    const iconLT = isLayoutRow ? ICONS.PLUS : ICONS.UP;
    const iconRB = isLayoutRow ? ICONS.MINUS : ICONS.DOWN;
    const tempUnit = this.getTempUnit();
    const rawCurrentTemp = stateObj?.attributes.current_temperature;
    const currentTemp =
      rawCurrentTemp === undefined || rawCurrentTemp === null
        ? '---'
        : formatValue(rawCurrentTemp, 2, this.numberFormat);
    const showTempUnit = tempUnit !== false;
    const stateString = this.haLocalize(stateObj.state, 'component.' + this.domain + '.entity_component._.state.');

    const debugInfoHtml = this.renderDebugInfo();

    const sensorHtml = [
      html` ${this.showName ? html`<div class="card-title">${name}</div>` : ''} `,
      this.renderSensorItem({
        hide: false,
        state: currentTemp + (showTempUnit ? ' ' + tempUnit : ''),
        details: {
          heading: this.showLabels ? this.haLocalize('ui.card.' + this.domain + '.currently') : false,
        },
      }),
      this.renderSensorItem({
        hide: false,
        state: stateString,
        details: {
          heading: this.showLabels ? this.haLocalize('ui.panel.lovelace.editor.card.generic.state') : false,
        },
      }),
      this.renderSensorItem({
        hide: this.domain !== 'climate' || !stateObj.attributes.hvac_action,
        state: stateObj.attributes.hvac_action
          ? this.haLocalize(
              stateObj.attributes.hvac_action,
              'component.climate.entity_component._.state_attributes.hvac_action.state.',
            )
          : undefined,
        details: {
          heading: this.showLabels
            ? this.haLocalize('component.climate.entity_component._.state_attributes.hvac_action.name')
            : false,
        },
      }),
    ];

    return html`
      <ha-card class="${this.stateObj.state}" style="${this.getStyle()}">
        ${debugInfoHtml}
        <section id="tempControls">
          <div class="sensors">
            <div class="sensor-container">${sensorHtml}</div>
          </div>
          <div class="temp-control${isLayoutRow ? ' row' : ' col'}">
            <ha-icon-button
              class="first"
              ?disabled=${!this.canIncrease}
              @click=${() => this.setTemperature(this.stepSize)}
            >
              <ha-icon style="display:flex" icon="${iconLT}"></ha-icon>
            </ha-icon-button>
            <div class="current-value">
              <h3
                class="current-value ${this.updatingValues ? 'updating' : ''}"
                style="${this.getTemperatureStyle(false)}"
              >
                ${this.tempDisplay}
              </h3>
              ${
                showTempUnit
                  ? html`<span class="temp-unit" style="${this.getTemperatureStyle(true)}">${tempUnit}</span>`
                  : ''
              }
            </div>
            <ha-icon-button
              class="last"
              ?disabled=${!this.canDecrease}
              @click=${() => this.setTemperature(-this.stepSize)}
            >
              <ha-icon style="display:flex" icon="${iconRB}"></ha-icon>
            </ha-icon-button>
          </div>
        </section>

        ${
          this.displayMode === 'buttons'
            ? html`
                ${this.renderModes({ hide: !showModes, stateObj })}
                ${this.renderPresetModes({ hide: !showPresetModes, stateObj })}
                ${this.renderFanModes({ hide: !showFanModes, stateObj })}
                ${this.renderSwingModes({ hide: !showSwingModes, stateObj })}
                ${this.renderSwingModes({ hide: !showSwingHorizontalModes, stateObj, horizontal: true })}
                ${this.renderAwayMode({ hide: !showAwayMode, stateObj })}
              `
            : html`
                <div id="dropdown-modes">
                  ${this.renderModesDropdown({ hide: !showModes, stateObj })}
                  ${this.renderPresetModesDropdown({ hide: !showPresetModes, stateObj })}
                  ${this.renderFanModesDropdown({ hide: !showFanModes, stateObj })}
                  ${this.renderSwingModesDropdown({ hide: !showSwingModes, stateObj })}
                  ${this.renderSwingModesDropdown({ hide: !showSwingHorizontalModes, stateObj, horizontal: true })}
                  ${this.renderAwayModeDropdown({ hide: !showAwayMode, stateObj })}
                </div>
              `
        }
        ${
          this.showRelatedEntities && this.releatedEntities !== undefined
            ? html`
                <div id="relatedEntities">
                  <div class="modes-title"></div>
                  ${this.releatedEntities.map((entity) => {
                    const relatedStateObj = this.hass.states[entity[0]];
                    const relatedState = this.effectiveState(relatedStateObj);
                    const icon = this.getIcon({ ...relatedStateObj, state: relatedState });
                    // 'unknown'/'unavailable' must not look active, otherwise colour and icon disagree
                    const active = relatedState === 'on';
                    // Get friendly name and clean up ID prefixes and suffixes
                    let entityName =
                      relatedStateObj.attributes.friendly_name || relatedStateObj.entity_id.split('.')[1];
                    // Remove hex ID prefix (e.g., "502cc6c52f2d Panel fény" -> "Panel fény")
                    entityName = entityName.replace(/^[0-9a-f]{12,}\s+/i, '');
                    // Remove entity_id suffix in parentheses (e.g., "Panel Light (switch.xxx)" -> "Panel Light")
                    entityName = entityName.replace(/\s*\(.*?\)\s*$/g, '').trim();
                    return html`
                      <div class="related-item ${active ? 'active-state' : ''}" title="${entityName}">
                        <ha-icon-button
                          label="${entityName}"
                          title="${entityName}"
                          class=""
                          @click=${() => this.toggleState(relatedStateObj)}
                        >
                          <ha-icon style="display:flex" icon="${icon}"></ha-icon>
                        </ha-icon-button>
                      </div>
                    `;
                  })}
                </div>
              `
            : ''
        }
      </ha-card>
    `;
  }

  protected renderDebugInfo() {
    return html``;
  }

  private _debouncedCallService = debounceFn(
    (temp: number) => {
      this._hass.callService(this.domain, 'set_temperature', {
        entity_id: this.config.entity,
        temperature: temp,
      });
      // Keep showing the new value until Home Assistant confirms it; fall back to the real value if it never does
      clearTimeout(this.settleTimer);
      this.settleTimer = setTimeout(() => {
        this.updatingValues = false;
        this.temp = this.stateObj?.attributes.temperature;
        this.requestUpdate();
      }, 5000);
    },
    { wait: 1000 },
  );

  private get numberFormat(): NumberFormatSettings {
    const locale = this.hass?.locale;
    return {
      language: (locale?.language ?? this.hass?.language) as string | undefined,
      numberFormat: locale?.number_format as string | undefined,
    };
  }

  // Decimals are shown whenever the temperature can have them (fractional step in the card config or on the
  // entity), always with the same number of digits so that the control does not jump around.
  private get tempDecimals(): number {
    return Math.max(countDecimals(this.stepSize), countDecimals(this.stateObj?.attributes?.target_temp_step));
  }

  private get tempDisplay(): string {
    const attributes = this.stateObj?.attributes ?? {};
    return formatTarget(
      { temperature: this.temp, low: attributes.target_temp_low, high: attributes.target_temp_high },
      this.tempDecimals,
      this.numberFormat,
    );
  }

  private get isUnavailable(): boolean {
    return this.stateObj?.state === UNAVAILABLE;
  }

  // The +/- buttons only work with a single target temperature that the entity can currently change
  private get canAdjustTemp(): boolean {
    return !this.isUnavailable && typeof this.temp === 'number';
  }

  private get canIncrease(): boolean {
    const max = this.stateObj?.attributes?.max_temp;
    return this.canAdjustTemp && !(typeof max === 'number' && (this.temp as number) >= max);
  }

  private get canDecrease(): boolean {
    const min = this.stateObj?.attributes?.min_temp;
    return this.canAdjustTemp && !(typeof min === 'number' && (this.temp as number) <= min);
  }

  private setTemperature(stepSize: number) {
    if (!this.canAdjustTemp) return;
    const current = this.temp as number;
    const { min_temp, max_temp } = this.stateObj.attributes;
    // round to avoid floating point noise (24.1 + 0.1 = 24.200000000000003) and stay within the entity limits
    const decimals = Math.max(this.tempDecimals, countDecimals(current));
    const next = clampTemperature(roundTo(current + stepSize, decimals), min_temp, max_temp);
    if (next === current) return;

    clearTimeout(this.settleTimer);
    this.updatingValues = true;
    this.temp = next;
    this.requestUpdate();
    this._debouncedCallService(next);
  }

  private setMode(stateObj, mode) {
    if (stateObj.state !== mode) {
      if (this.domain === 'climate') {
        this._hass.callService(this.domain, 'set_hvac_mode', {
          entity_id: this.config.entity,
          hvac_mode: mode,
        });
      } else if (this.domain === 'water_heater') {
        this._hass.callService(this.domain, 'set_operation_mode', {
          entity_id: this.config.entity,
          operation_mode: mode,
        });
      }
    }
  }

  private setAwayMode(stateObj, awayMode) {
    if (stateObj.attributes.away_mode !== awayMode) {
      this._hass.callService(this.domain, 'set_away_mode', {
        entity_id: this.config.entity,
        away_mode: awayMode,
      });
    }
  }

  private setPresetMode(stateObj, presetMode) {
    if (stateObj.attributes.preset_mode !== presetMode) {
      this._hass.callService(this.domain, 'set_preset_mode', {
        entity_id: this.config.entity,
        preset_mode: presetMode,
      });
    }
  }

  private setFanMode(stateObj, fanMode) {
    if (stateObj.attributes.fan_mode !== fanMode) {
      this._hass.callService(this.domain, 'set_fan_mode', {
        entity_id: this.config.entity,
        fan_mode: fanMode,
      });
    }
  }

  private setSwingMode(stateObj, swingMode) {
    if (stateObj.attributes.swing_mode !== swingMode) {
      this._hass.callService(this.domain, 'set_swing_mode', {
        entity_id: this.config.entity,
        swing_mode: swingMode,
      });
    }
  }

  private setSwingHorizontalMode(stateObj, swingHorizontalMode) {
    if (stateObj.attributes.swing_horizontal_mode !== swingHorizontalMode) {
      this._hass.callService(this.domain, 'set_swing_horizontal_mode', {
        entity_id: this.config.entity,
        swing_horizontal_mode: swingHorizontalMode,
      });
    }
  }

  // State to show for a related entity: the expected state right after a click, until Home Assistant reports it
  private effectiveState(stateObj): string {
    const entry = this.optimisticStates.get(stateObj.entity_id);
    return entry && stateObj.state === entry.from ? entry.value : stateObj.state;
  }

  private clearSettledOptimisticStates(): void {
    this.optimisticStates.forEach((entry, entityId) => {
      if (this.hass?.states[entityId]?.state !== entry.from) {
        clearTimeout(entry.timer);
        this.optimisticStates.delete(entityId);
      }
    });
  }

  private toggleState(stateObj) {
    if (stateObj.attributes.device_class !== 'switch' || stateObj.state === UNAVAILABLE) return;

    const next = this.effectiveState(stateObj) === 'on' ? 'off' : 'on';
    clearTimeout(this.optimisticStates.get(stateObj.entity_id)?.timer);
    // If Home Assistant never reports a change, drop the expectation after a few seconds
    const timer = setTimeout(() => {
      this.optimisticStates.delete(stateObj.entity_id);
      this.requestUpdate();
    }, 4000);
    this.optimisticStates.set(stateObj.entity_id, { value: next, from: stateObj.state, timer });
    this.requestUpdate();

    this._hass.callService('homeassistant', 'toggle', {
      entity_id: stateObj.entity_id,
    });
  }

  private renderSensorItem({ hide, state, details }) {
    if (hide || typeof state === 'undefined') return nothing;

    return html`
      ${details.heading ? html`<div class="sensor-header">${details.heading}:</div>` : html`<div></div>`}
      <div class="sensor-value">${state}</div>
    `;
  }

  private renderDropdown({
    stateObj,
    label,
    value,
    disabled,
    handleOperation,
    icon,
    options,
    renderMenuIcon = undefined,
  }: {
    stateObj: unknown;
    label: string;
    value: unknown;
    disabled: boolean;
    handleOperation: (ev) => void;
    icon: unknown;
    options: unknown[];
    renderMenuIcon?: ((value: string) => unknown) | undefined;
  }) {
    if (typeof stateObj === 'undefined') return nothing;

    return html`
      <ha-control-select-menu
        .label=${this.hass.localize(label)}
        .value=${value}
        .disabled=${disabled}
        show-arrow
        .options=${options}
        .renderIcon=${renderMenuIcon}
        @wa-select=${handleOperation}
      >
        ${icon}
      </ha-control-select-menu>
    `;
  }

  private getAttributeIcon({ slot, stateObj, attribute, attributeValue }) {
    const fallbackIcon = resolveAttributeIcon(attribute as IconAttribute, attributeValue, this.config?.icons);
    if (fallbackIcon) {
      return html`<ha-icon slot=${slot} style="display:flex" icon="${fallbackIcon}"></ha-icon>`;
    }
    return attributeValue
      ? html`
          <ha-attribute-icon
            slot=${slot}
            .hass=${this.hass}
            .stateObj=${stateObj}
            attribute=${attribute}
            .attributeValue=${attributeValue}
          ></ha-attribute-icon>
        `
      : html` <ha-svg-icon slot="icon" .path=${mdiTuneVariant}></ha-svg-icon> `;
  }

  private renderModes({ hide, stateObj }) {
    if (hide || typeof stateObj === 'undefined') return nothing;

    return html`
      <div id="modes">
        ${this.getModes(stateObj)
          .concat()
          .sort(this.getCompareModes())
          .map((mode) => {
            const selected = stateObj.state === mode;
            const modeLabel = this.haLocalize(mode, 'component.' + this.domain + '.entity_component._.state.');
            return html`
              <div class="mode-item ${selected ? 'selected-mode' : ''}" title="${modeLabel}">
                <ha-icon-button
                  label="${modeLabel}"
                  title="${modeLabel}"
                  class=""
                  @click=${() => this.setMode(stateObj, mode)}
                >
                  <ha-svg-icon .path=${this.getModeIcon(mode)}></ha-svg-icon>
                </ha-icon-button>
              </div>
            `;
          })}
        ${this.renderCaption(stateObj.state, 'component.' + this.domain + '.entity_component._.state.')}
      </div>
    `;
  }

  private renderModesDropdown({ hide, stateObj }) {
    if (hide || typeof stateObj === 'undefined') return nothing;

    const options = this.getModes(stateObj)
      .concat()
      .sort(compareClimateHvacModes)
      .map((mode) => ({
        value: mode,
        label: this.haLocalize(mode, 'component.' + this.domain + '.entity_component._.state.'),
        iconPath: this.getModeIcon(mode),
      }));

    return this.renderDropdown({
      stateObj,
      label: 'ui.card.' + this.domain + '.mode',
      value: stateObj.state,
      disabled: stateObj.state === UNAVAILABLE,
      handleOperation: (ev) => this.setMode(stateObj, ev.detail.value ?? ev.detail.item?.value),
      icon: nothing,
      options,
    });
  }

  private renderPresetModes({ hide, stateObj }) {
    if (hide || typeof stateObj === 'undefined') return nothing;

    return html`
      <div id="preset-modes">
        ${this.getFilteredPresetModes(stateObj).map((presetMode) => {
          const selected = stateObj.attributes.preset_mode === presetMode;
          const presetModeLabel = this.haLocalize(
            presetMode,
            'component.climate.entity_component._.state_attributes.preset_mode.state.',
          );
          return html`
            <div class="preset-mode-item ${selected ? 'selected-mode' : ''}" title="${presetModeLabel}">
              <ha-icon-button
                label="${presetModeLabel}"
                title="${presetModeLabel}"
                @click=${() => this.setPresetMode(stateObj, presetMode)}
              >
                ${this.getAttributeIcon({
                  slot: '',
                  stateObj,
                  attribute: 'preset_mode',
                  attributeValue: presetMode,
                })}
              </ha-icon-button>
            </div>
          `;
        })}
        ${this.renderCaption(
          stateObj.attributes.preset_mode,
          'component.climate.entity_component._.state_attributes.preset_mode.state.',
        )}
      </div>
    `;
  }

  private renderPresetModesDropdown({ hide, stateObj }) {
    if (hide || typeof stateObj === 'undefined') return nothing;

    const options = this.getFilteredPresetModes(stateObj).map((mode) => ({
      value: mode,
      label: this.haLocalize(mode, 'component.climate.entity_component._.state_attributes.preset_mode.state.'),
    }));

    const renderMenuIcon = (value: string) =>
      this.getAttributeIcon({ slot: '', stateObj, attribute: 'preset_mode', attributeValue: value });

    return this.renderDropdown({
      stateObj,
      label: 'component.climate.entity_component._.state_attributes.preset_mode.name',
      value: stateObj.attributes.preset_mode,
      disabled: stateObj.attributes.preset_mode === UNAVAILABLE,
      handleOperation: (ev) => this.setPresetMode(stateObj, ev.detail.value ?? ev.detail.item?.value),
      icon: nothing,
      options,
      renderMenuIcon,
    });
  }

  private renderFanModes({ hide, stateObj }) {
    if (hide || typeof stateObj === 'undefined') return nothing;

    return html`
      <div id="fan-modes">
        ${stateObj.attributes.fan_modes.map((fanMode) => {
          const selected = stateObj.attributes.fan_mode === fanMode;
          const fanModeLabel = this.haLocalize(
            fanMode,
            'component.climate.entity_component._.state_attributes.fan_mode.state.',
          );
          return html`
            <div class="fan-mode-item ${selected ? 'selected-mode' : ''}" title="${fanModeLabel}">
              <ha-icon-button
                label="${fanModeLabel}"
                title="${fanModeLabel}"
                @click=${() => this.setFanMode(stateObj, fanMode)}
              >
                ${this.getAttributeIcon({
                  slot: '',
                  stateObj,
                  attribute: 'fan_mode',
                  attributeValue: fanMode,
                })}
              </ha-icon-button>
            </div>
          `;
        })}
        ${this.renderCaption(
          stateObj.attributes.fan_mode,
          'component.climate.entity_component._.state_attributes.fan_mode.state.',
        )}
      </div>
    `;
  }

  private renderFanModesDropdown({ hide, stateObj }) {
    if (hide || typeof stateObj === 'undefined') return nothing;

    const options = stateObj.attributes.fan_modes!.map((mode) => ({
      value: mode,
      label: this.haLocalize(mode, 'component.climate.entity_component._.state_attributes.fan_mode.state.'),
    }));

    const renderMenuIcon = (value: string) =>
      this.getAttributeIcon({ slot: '', stateObj, attribute: 'fan_mode', attributeValue: value });

    return this.renderDropdown({
      stateObj,
      label: 'component.climate.entity_component._.state_attributes.fan_mode.name',
      value: stateObj.attributes.fan_mode,
      disabled: stateObj.attributes.fan_mode === UNAVAILABLE,
      handleOperation: (ev) => this.setFanMode(stateObj, ev.detail.value ?? ev.detail.item?.value),
      icon: nothing,
      options,
      renderMenuIcon,
    });
  }

  // Vertical swing (swing_mode) and horizontal swing (swing_horizontal_mode) share the same rendering
  private swingInfo(horizontal: boolean) {
    const attribute = horizontal ? 'swing_horizontal_mode' : 'swing_mode';
    return {
      attribute: attribute as IconAttribute,
      listAttribute: `${attribute}s`,
      translationPrefix: `component.climate.entity_component._.state_attributes.${attribute}.state.`,
      labelKey: `component.climate.entity_component._.state_attributes.${attribute}.name`,
      id: horizontal ? 'swing-horizontal-modes' : 'swing-modes',
      setMode: (stateObj, mode) =>
        horizontal ? this.setSwingHorizontalMode(stateObj, mode) : this.setSwingMode(stateObj, mode),
    };
  }

  private renderSwingModes({
    hide,
    stateObj,
    horizontal = false,
  }: {
    hide: unknown;
    stateObj: HassEntity | undefined;
    horizontal?: boolean;
  }) {
    if (hide || typeof stateObj === 'undefined') return nothing;
    const info = this.swingInfo(horizontal);
    const current = stateObj.attributes[info.attribute];

    return html`
      <div id="${info.id}">
        ${stateObj.attributes[info.listAttribute].map((swingMode) => {
          const selected = current === swingMode;
          const swingModeLabel = this.haLocalize(swingMode, info.translationPrefix);
          return html`
            <div class="swing-mode-item ${selected ? 'selected-mode' : ''}" title="${swingModeLabel}">
              <ha-icon-button
                label="${swingModeLabel}"
                title="${swingModeLabel}"
                class=""
                @click=${() => info.setMode(stateObj, swingMode)}
              >
                ${this.getAttributeIcon({
                  slot: '',
                  stateObj,
                  attribute: info.attribute,
                  attributeValue: swingMode,
                })}
              </ha-icon-button>
            </div>
          `;
        })}
        ${this.renderCaption(current, info.translationPrefix)}
      </div>
    `;
  }

  private renderSwingModesDropdown({
    hide,
    stateObj,
    horizontal = false,
  }: {
    hide: unknown;
    stateObj: HassEntity | undefined;
    horizontal?: boolean;
  }) {
    if (hide || typeof stateObj === 'undefined') return nothing;
    const info = this.swingInfo(horizontal);

    const options = stateObj.attributes[info.listAttribute].map((mode) => ({
      value: mode,
      label: this.haLocalize(mode, info.translationPrefix),
    }));

    const renderMenuIcon = (value: string) =>
      this.getAttributeIcon({ slot: '', stateObj, attribute: info.attribute, attributeValue: value });

    return this.renderDropdown({
      stateObj,
      label: info.labelKey,
      value: stateObj.attributes[info.attribute],
      disabled: stateObj.attributes[info.attribute] === UNAVAILABLE,
      handleOperation: (ev) => info.setMode(stateObj, ev.detail.value ?? ev.detail.item?.value),
      icon: nothing,
      options,
      renderMenuIcon,
    });
  }

  // Name of the selected value under a button group, for touch screens where tooltips do not exist
  private renderCaption(value: unknown, translationPrefix: string) {
    if (!this.showModeLabels || value === undefined || value === null || value === '') return nothing;
    return html`<div class="mode-caption">${this.haLocalize(String(value), translationPrefix)}</div>`;
  }

  private renderAwayMode({ hide, stateObj }) {
    if (hide || typeof stateObj === 'undefined') return nothing;

    const awayModes = ['on', 'off'];
    const currentAwayMode = stateObj.attributes.away_mode;

    return html`
      <div id="away-mode">
        ${awayModes.map((mode) => {
          const selected = currentAwayMode === mode;
          const modeLabel = this.haLocalize(
            mode,
            'component.water_heater.entity_component._.state_attributes.away_mode.state.',
          );
          return html`
            <div class="away-mode-item ${selected ? 'selected-mode' : ''}" title="${modeLabel}">
              <ha-icon-button
                label="${modeLabel}"
                title="${modeLabel}"
                class=""
                @click=${() => this.setAwayMode(stateObj, mode)}
              >
                <ha-svg-icon .path=${mode === 'on' ? mdiAccountArrowRight : mdiAccount}></ha-svg-icon>
              </ha-icon-button>
            </div>
          `;
        })}
        ${this.renderCaption(
          currentAwayMode,
          'component.water_heater.entity_component._.state_attributes.away_mode.state.',
        )}
      </div>
    `;
  }

  private renderAwayModeDropdown({ hide, stateObj }) {
    if (hide || typeof stateObj === 'undefined') return nothing;

    const awayModes = ['on', 'off'];
    const options = awayModes.map((mode) => ({
      value: mode,
      label: this.haLocalize(mode, 'component.water_heater.entity_component._.state_attributes.away_mode.state.'),
      iconPath: mode === 'on' ? mdiAccountArrowRight : mdiAccount,
    }));

    return this.renderDropdown({
      stateObj,
      label: 'component.water_heater.entity_component._.state_attributes.away_mode.name',
      value: stateObj.attributes.away_mode,
      disabled: stateObj.attributes.away_mode === UNAVAILABLE,
      handleOperation: (ev) => this.setAwayMode(stateObj, ev.detail.value ?? ev.detail.item?.value),
      icon: nothing,
      options,
    });
  }

  private haLocalize(label: string, prefix = ''): string {
    const key = `${prefix}${label}`;

    // Prefer hass.localize() — required in newer HA (2024.x+) where resources was removed
    if (typeof this.hass.localize === 'function') {
      const result = this.hass.localize(key);
      if (result && result !== key) return result;
    }

    // Fallback: older HA versions expose translations via hass.resources
    const lang = (this.hass.selectedLanguage || this.hass.language) as string;
    const translations = this.hass.resources?.[lang];
    return translations?.[key] ?? this.humanize(label, prefix);
  }

  // "fixed_upper_middle" -> "Fixed upper middle" for values without a translation (only for value labels)
  private humanize(label: string, prefix: string): string {
    if (!prefix) return label;
    const text = label.replace(/[_-]+/g, ' ').trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  private getIcon(stateObj) {
    const device_class = stateObj.attributes.device_class;
    const entity_id = stateObj.entity_id;
    return stateObj.attributes.icon
      ? stateObj.attributes.icon
      : this.getIconByEntityId(device_class, entity_id, stateObj.state);
  }

  private getIconByEntityId(device_class, entity_id, state) {
    let iconOn = '';
    let iconOff = '';
    switch (device_class) {
      case 'switch':
        if (typeof state === 'string') {
          if (entity_id.includes('fresh_air')) {
            iconOn = 'mdi:air-filter';
            iconOff = 'mdi:air-filter';
          } else if (entity_id.includes('quiet')) {
            iconOn = 'mdi:headphones';
            iconOff = 'mdi:headphones-off';
          } else if (entity_id.includes('fan')) {
            iconOn = 'mdi:fan';
            iconOff = 'mdi:fan-off';
          } else if (entity_id.includes('panel_light')) {
            iconOn = 'mdi:lightbulb';
            iconOff = 'mdi:lightbulb-outline';
          } else if (entity_id.includes('health_mode')) {
            iconOn = 'mdi:pine-tree';
            iconOff = 'mdi:pine-tree-off';
          }
        }
        if (iconOn === '') {
          iconOn = 'mdi:light-switch';
          iconOff = 'mdi:light-switch-off';
        }
    }
    if (state === UNKNOWN || state === UNAVAILABLE) {
      return entity_id.includes('panel_light') ? 'mdi:lightbulb-question' : 'mdi:help-circle-outline';
    }
    return state === 'on' ? iconOn : iconOff;
  }

  private getTempUnit() {
    const configValue = this.config.temp_unit;

    // If explicitly set to false, don't show unit
    if (configValue === false) {
      return false;
    }

    // If string and not empty, use the provided string
    if (typeof configValue === 'string' && configValue.trim() !== '') {
      return configValue;
    }

    // If true, empty string, or undefined, use hass default
    return this.hass.config?.unit_system?.temperature || '°C';
  }

  private getStyle(): string {
    if (!this.config.style) {
      return '';
    }

    const style = this.config.style;
    const styles: string[] = [];

    if (style.font_family) {
      styles.push(`font-family: ${style.font_family}`);
    }

    return styles.join('; ');
  }

  private getTemperatureStyle(isUnitStyle: boolean = false): string {
    if (!this.config.temperature_style) {
      return '';
    }

    const style = this.config.temperature_style;
    const styles: string[] = [];

    // Font size: use temp_unit_font_size for unit, font_size for value
    const fontSize = isUnitStyle && style.temp_unit_font_size ? style.temp_unit_font_size : style.font_size;
    if (fontSize) {
      styles.push(`font-size: ${fontSize}`);
    }
    if (style.font_weight) {
      styles.push(`font-weight: ${style.font_weight}`);
    }
    if (style.color) {
      styles.push(`color: ${style.color}`);
    }

    return styles.join('; ');
  }

  static get styles(): CSSResultGroup {
    return [MINI_THERMOSTAT_CARD_STYLE, css``];
  }
}
