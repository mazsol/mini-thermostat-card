# Mini Thermostat Card

[![GitHub Release][releases-shield]][releases]
[![License][license-shield]](LICENSE.md)
[![hacs_badge](https://img.shields.io/badge/HACS-Default-orange.svg?style=for-the-badge)](https://github.com/custom-components/hacs)
![Project Maintenance][maintenance-shield]
[![GitHub Activity][commits-shield]][commits]

A minimalistic and customizable thermostat card for Home Assistant Lovelace UI. Control your climate devices with a clean, modern interface.

## Features

- 🎨 **Clean Design** - Minimalist interface that fits any Home Assistant theme
- 📱 **Responsive Layout** - Optimized for mobile, tablet, and desktop
- 🔧 **Customizable** - Multiple configuration options to match your needs
- 🌡️ **Temperature Control** - Precise temperature adjustment with custom step size
- 🔄 **Multi-Domain Support** - Works with both `climate` and `water_heater` entities
- 🏠 **HVAC & Operation Modes** - Quick access to all modes with visual icons
- 🚿 **Away Mode** - Control away mode for water heaters
- 📋 **Display Modes** - Choose between buttons or dropdown layout for mode controls
- 🎛️ **Mode Controls** - Support for preset, fan, and swing modes with configurable visibility and ordering
- 📊 **HVAC Action** - Displays the current action (heating/cooling/idle) when reported by the device
- 🔗 **Related Entities** - Display and control related devices (switches, fans, etc.)
- 🌍 **Localization** - Supports Home Assistant's multi-language system
- ⚡ **Debounced Updates** - Smart temperature updates to reduce API calls

## Screenshots

### Desktop View
<img src="https://raw.githubusercontent.com/mazsol/mini-thermostat-card/main/assets/mini-thermostat-screenshot-desktop.png" alt="Desktop View" width="495">

### With Preset Modes
<img src="https://raw.githubusercontent.com/mazsol/mini-thermostat-card/main/assets/mini-thermostat-screenshot-preset.png" alt="Preset Modes" width="495">

### Dropdown Display Mode
<img src="https://raw.githubusercontent.com/mazsol/mini-thermostat-card/main/assets/mini-thermostat-screenshot-dropdown.png" alt="Dropdown Mode" width="495">

### Mobile View
<img src="https://raw.githubusercontent.com/mazsol/mini-thermostat-card/main/assets/mini-thermostat-screenshot-mobile.png" alt="Mobile View" width="495">

### Water Heater Support
<img src="https://raw.githubusercontent.com/mazsol/mini-thermostat-card/main/assets/mini-thermostat-screenshot-water_heater-1.png" alt="Water Heater with Away Mode" width="495">

<img src="https://raw.githubusercontent.com/mazsol/mini-thermostat-card/main/assets/mini-thermostat-screenshot-water_heater-2.png" alt="Water Heater Operation Modes" width="495">

### Different Layouts

<table>
  <tr>
    <td><b>Row Layout</b></td>
    <td><b>Column Layout</b></td>
  </tr>
  <tr>
    <td><img src="https://raw.githubusercontent.com/mazsol/mini-thermostat-card/main/assets/mini-thermostat-screenshot-row.png" alt="Row Layout" width="240"></td>
    <td><img src="https://raw.githubusercontent.com/mazsol/mini-thermostat-card/main/assets/mini-thermostat-screenshot-col.png" alt="Column Layout" width="240"></td>
  </tr>
</table>

## Installation

### HACS (Recommended)

1. Make sure [HACS](https://hacs.xyz/) is installed
2. Open HACS in your Home Assistant instance
3. Go to "Frontend" section
4. Click the three dots menu in the top right corner
5. Select "Custom repositories"
6. Add this repository URL: `https://github.com/mazsol/mini-thermostat-card`
7. Select category: "Lovelace"
8. Click "Add"
9. Find "Mini Thermostat Card" in the list
10. Click "Download"
11. **Add the resource** (HACS does not do this automatically):

    #### UI Mode
    - Go to Settings → Dashboards → Resources
    - Click "Add Resource"
    - URL: `/local/community/mini-thermostat-card/mini-thermostat-card.js`
    - Resource type: `JavaScript Module`

    #### YAML Mode
    ```yaml
    resources:
      - url: /local/community/mini-thermostat-card/mini-thermostat-card.js
        type: module
    ```

12. Restart Home Assistant

### Manual Installation

1. Download `mini-thermostat-card.js` from the [latest release](https://github.com/mazsol/mini-thermostat-card/releases)
2. Copy it to `config/www/mini-thermostat-card/mini-thermostat-card.js`
3. Add the resource in your Lovelace configuration:

#### UI Mode
- Go to Settings → Dashboards → Resources
- Click "Add Resource"
- URL: `/local/mini-thermostat-card/mini-thermostat-card.js`
- Resource type: `JavaScript Module`

#### YAML Mode
```yaml
resources:
  - url: /local/mini-thermostat-card/mini-thermostat-card.js
    type: module
```

## Configuration

### Minimal Configuration

```yaml
type: custom:mini-thermostat-card
entity: climate.living_room
```

### Full Configuration Example

```yaml
type: custom:mini-thermostat-card
entity: climate.living_room
name: Living Room Thermostat
layout: row
temp_unit: °C
step_size: 0.5
show_name: true
show_sensor_labels: true
display_mode: buttons
show_modes: true
show_preset_modes: true
preset_modes:
  - eco
  - comfort
show_fan_modes: false
show_swing_modes: false
show_away_mode: false
show_related_entities: true
style:
  font_family: 'Roboto, sans-serif'
temperature_style:
  font_size: 32px
  temp_unit_font_size: 18px
  font_weight: 500
  color: '#ff5722'
```

### Configuration Options

| Name                    | Type           | Required | Description                                      | Default             |
| ----------------------- | -------------- | -------- | ------------------------------------------------ | ------------------- |
| `type`                  | string         | **Yes**  | Must be `custom:mini-thermostat-card`            | -                   |
| `entity`                | string         | **Yes**  | Entity ID (`climate.*` or `water_heater.*`)      | -                   |
| `name`                  | string         | No       | Card name (overrides entity friendly name)       | Entity friendly name|
| `layout`                | string         | No       | Layout orientation: `row` or `col`               | `row`               |
| `temp_unit`             | boolean/string | No       | Temperature unit to display. Use `false` to hide, or custom string (e.g., `°C`, `°F`) | Home Assistant's unit |
| `step_size`             | number         | No       | Temperature adjustment step size                 | `1`                 |
| `show_name`             | boolean        | No       | Display card name                                | `true`              |
| `show_sensor_labels`    | boolean        | No       | Show sensor labels (Current, Target, etc.)       | `true`              |
| `display_mode`          | string         | No       | Mode display type: `buttons` or `dropdown`       | `buttons`           |
| `show_modes`            | boolean        | No       | Show mode controls (HVAC or operation modes)     | `true`              |
| `show_preset_modes`     | boolean        | No       | Show preset mode controls                        | `false`             |
| `preset_modes`          | list           | No       | Ordered list of preset modes to display; if omitted, all presets are shown | All presets |
| `show_fan_modes`        | boolean        | No       | Show fan mode controls                           | `false`             |
| `show_swing_modes`      | boolean        | No       | Show swing mode controls                         | `false`             |
| `show_swing_horizontal_modes` | boolean  | No       | Show horizontal swing mode controls (if the entity supports them) | `false` |
| `show_mode_labels`      | boolean        | No       | Show a text label under every icon button (modes, presets, fan, swing, away, related entities); useful on touch screens without tooltips | `false` |
| `show_away_mode`        | boolean        | No       | Show away mode controls (water heaters only)     | `false`             |
| `show_related_entities` | boolean        | No       | Display related entities from same device        | `false`             |
| `icons`                 | object         | No       | Icon overrides for preset, fan and swing values (see [Custom Icons](#custom-icons-for-preset-fan-and-swing-modes)) | - |
| `style`                 | object         | No       | Custom styles for the card                       | -                   |
| `style.font_family`     | string         | No       | Font family for the entire card                  | Default theme font  |
| `temperature_style`     | object         | No       | Custom styles for temperature display            | -                   |
| `temperature_style.font_size` | string   | No       | Font size for temperature value                  | Responsive (24-30px)|
| `temperature_style.temp_unit_font_size` | string | No | Font size for temperature unit (°C/°F)     | Responsive (16-20px)|
| `temperature_style.font_weight` | string/number | No | Font weight for temperature display         | 400                 |
| `temperature_style.color` | string       | No       | Color for temperature display                    | Theme text color    |

## Usage Examples

### Basic Thermostat

```yaml
type: custom:mini-thermostat-card
entity: climate.bedroom
```

### With Related Entities

Perfect for controlling related switches (fan, quiet mode, etc.):

```yaml
type: custom:mini-thermostat-card
entity: climate.bedroom
show_related_entities: true
show_sensor_labels: true
```

### Fine Temperature Control

For precise temperature adjustments:

```yaml
type: custom:mini-thermostat-card
entity: climate.office
step_size: 0.5
temp_unit: °F
```

### Hide Temperature Unit

```yaml
type: custom:mini-thermostat-card
entity: climate.garage
temp_unit: false
```

### Column Layout for Narrow Spaces

```yaml
type: custom:mini-thermostat-card
entity: climate.bathroom
layout: col
show_name: false
```

### Preset Modes with Custom Visibility and Order

Show only specific presets in a defined order:

```yaml
type: custom:mini-thermostat-card
entity: climate.living_room
show_preset_modes: true
preset_modes:
  - comfort
  - eco
  - boost
```

Presets not listed in `preset_modes` are hidden. If `preset_modes` is omitted, all presets are shown in their default order. The order and visibility can also be configured via the visual editor.

### Behaviour Notes

- **Temperature limits:** the `+`/`−` buttons respect the entity's `min_temp` and `max_temp` and are disabled at the limit.
- **Decimals:** if the step (`step_size` or the entity's `target_temp_step`) is fractional, the target temperature is always shown with the same number of decimals (`24.0`, `24.5`) so the control does not jump. The decimal separator follows your Home Assistant language / number format.
- **Range targets:** in `heat_cool` mode, where an entity has only a low/high target, the range is shown (`20.0 – 24.0`) and the `+`/`−` buttons are disabled. If no target is known, `---` is shown.
- **Unavailable entities:** the card is greyed out and its controls are disabled.
- **Related entities:** toggling a switch is reflected immediately; the real state replaces it as soon as Home Assistant reports it.

### Custom Icons for Preset, Fan and Swing Modes

Home Assistant only provides icons for the standard values (`eco`, `auto`, `low`, `vertical`, ...). For
everything else the card picks an icon automatically: first from a built-in table of common values, then
by guessing from keywords in the value name (`quiet`, `turbo`, `upper`, `left`, numbers, ...), and finally
a generic icon of the attribute. Matching ignores case and treats `_`, `-` and spaces alike.

If the automatic icon does not suit you, override it per value (an override also wins over the icons
provided by Home Assistant):

```yaml
type: custom:mini-thermostat-card
entity: climate.living_room
show_fan_modes: true
show_swing_modes: true
icons:
  fan_mode:
    medium low: mdi:fan-speed-1
  swing_mode:
    fixed_upper: mdi:arrow-up
  swing_horizontal_mode:
    left_center: mdi:arrow-left-thin
  preset_mode:
    none: mdi:close
```

### Dropdown Mode for Compact Display

Use dropdown menus instead of buttons for a more compact layout:

```yaml
type: custom:mini-thermostat-card
entity: climate.living_room
display_mode: dropdown
show_modes: true
show_preset_modes: true
show_fan_modes: true
show_swing_modes: true
```

### Advanced Climate Control

Show all available mode controls with button layout:

```yaml
type: custom:mini-thermostat-card
entity: climate.bedroom
display_mode: buttons
show_modes: true
show_preset_modes: true
show_fan_modes: true
show_swing_modes: true
```

### Water Heater Control

Control water heater with operation modes and away mode:

```yaml
type: custom:mini-thermostat-card
entity: water_heater.kitchen
show_modes: true
show_away_mode: true
step_size: 1
```

### Custom Styling

Customize the appearance with custom fonts and temperature display:

```yaml
type: custom:mini-thermostat-card
entity: climate.living_room
style:
  font_family: 'Roboto, sans-serif'
temperature_style:
  font_size: 40px
  temp_unit_font_size: 20px
  font_weight: bold
  color: '#ff5722'
```

Or just customize the temperature display:

```yaml
type: custom:mini-thermostat-card
entity: climate.bedroom
temperature_style:
  font_size: 36px
  font_weight: 600
```

## Troubleshooting

### Card not appearing

1. Clear browser cache (Ctrl+Shift+R / Cmd+Shift+R)
2. Verify the resource is loaded in Settings → Dashboards → Resources
3. Check browser console (F12) for errors

### Temperature not updating

The card uses debouncing (1 second delay) to prevent excessive API calls. Wait a moment after adjusting the temperature.

### Related entities not showing

Ensure `show_related_entities: true` is set and that your climate device has related entities (switches, sensors) with the same device_id.

## Migration Guide

### Upgrading from v1.x to v2.0.0

**Breaking Change:** The `show_hvac_modes` configuration option has been renamed to `show_modes` to support both climate and water_heater domains.

**Before (v1.x):**
```yaml
type: custom:mini-thermostat-card
entity: climate.living_room
show_hvac_modes: true
```

**After (v2.0.0):**
```yaml
type: custom:mini-thermostat-card
entity: climate.living_room
show_modes: true  # Renamed from show_hvac_modes
```

**What's new in v2.0.0:**
- ✅ Water heater domain support (`water_heater.*` entities)
- ✅ Away mode controls for water heaters
- ✅ Unified mode display for both HVAC and operation modes
- ✅ Feature detection disables unsupported options in editor

**Action required:** Update your configuration files to use `show_modes` instead of `show_hvac_modes`.

## Development

### Prerequisites

- Node.js 20+
- npm

### Setup

```bash
git clone https://github.com/mazsol/mini-thermostat-card.git
cd mini-thermostat-card
npm install
```

### Development Server

```bash
npm start
```

The dev server will be available at `http://<YOUR_DEV_MACHINE_IP>:5001/mini-thermostat-card-test.js`

**Add the development resource to Home Assistant:**

Replace `<YOUR_DEV_MACHINE_IP>` with your development machine's IP address (e.g., `192.168.1.100`)

#### UI Mode
- Go to Settings → Dashboards → Resources
- Click "Add Resource"
- URL: `http://<YOUR_DEV_MACHINE_IP>:5001/mini-thermostat-card-test.js`
- Resource type: `JavaScript Module`

#### YAML Mode
```yaml
resources:
  - url: http://<YOUR_DEV_MACHINE_IP>:5001/mini-thermostat-card-test.js
    type: module
```

Then add the card to your dashboard with type: `custom:mini-thermostat-card-test`

### Build

```bash
npm run build
```

### Linting & Formatting

```bash
npm run lint
npm run format
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feat/amazing-feature`)
3. Commit your changes using [Conventional Commits](https://www.conventionalcommits.org/) (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feat/amazing-feature`)
5. Open a Pull Request

## Support

If you like this card, please consider supporting the development:

<a href="https://www.buymeacoffee.com/zsoltj" target="_blank">
  <img src="./assets/buymeacoffee-button.png" alt="Buy Me A Coffee" height="60">
</a>

## Credits

Created by [@mazsol](https://github.com/mazsol)

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

[commits-shield]: https://img.shields.io/github/commit-activity/y/mazsol/mini-thermostat-card.svg?style=for-the-badge
[commits]: https://github.com/mazsol/mini-thermostat-card/commits/main
[license-shield]: https://img.shields.io/github/license/mazsol/mini-thermostat-card.svg?style=for-the-badge
[maintenance-shield]: https://img.shields.io/maintenance/yes/2026.svg?style=for-the-badge
[releases-shield]: https://img.shields.io/github/release/mazsol/mini-thermostat-card.svg?style=for-the-badge
[releases]: https://github.com/mazsol/mini-thermostat-card/releases

