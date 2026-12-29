# FWEC2 Thermostat Card

A responsive Home Assistant dashboard card for a Daikin FWEC2 thermostat exposed as separate ESPHome entities.

## Install with HACS

1. Open HACS, choose **Dashboard**, then **Custom repositories**.
2. Add `https://github.com/nmortari/FWEC2-Thermostat-Card` as category **Dashboard**.
3. Install **FWEC2 Thermostat Card** and refresh Home Assistant.
4. Add a Manual card using the example below and replace every entity ID with yours.

```yaml
type: custom:fwec2-thermostat-card
title: Living Room
entities:
  ha_control: switch.home_assistant_control
  mode: select.thermostat_state
  fan_command: select.fan_command
  heating_setpoint: number.heating_setpoint_command
  cooling_setpoint: number.cooling_setpoint_command
  room_temperature: sensor.room_temperature
  humidity: sensor.humidity
  active_setpoint: sensor.active_setpoint
  user_setpoint: sensor.current_user_setpoint
  actual_fan: sensor.actual_fan_speed
  economy: binary_sensor.economy_active
  dehumidification: binary_sensor.dehumidification_active
  cooling_output: binary_sensor.cooling_output_vc
  heating_output: binary_sensor.heating_output_vh
  alarm: binary_sensor.alarm
```

If your select labels differ, map them exactly:

```yaml
mode_options:
  off: "Off"
  heating: "Heating"
  cooling: "Cooling"
fan_options:
  automatic: "Automatic"
  low: "Low"
  medium: "Medium"
  high: "High"
temperature_step: 0.5
```

Readings remain live while HA control is disabled. Commands are intentionally locked until HA control is enabled.

## Visual editor

Version 0.3.0 and newer supports Home Assistant's graphical card editor. Add or edit the card from the dashboard UI, expand **FWEC2 entities**, and select each entity from the filtered dropdowns. YAML remains available for advanced configuration.

## Thermostat groups

Choose **FWEC2 Thermostat Group Card** from **Add card**. It uses the same HACS
installation as the individual card. In the visual editor, choose **Find
existing FWEC2 cards**, select a thermostat from an accessible dashboard,
choose its floor, and select **Add thermostat**. The editor copies the existing
card's control entities and option mappings. You can also add a thermostat
manually using the entity pickers under **Thermostat controls**.
To move a thermostat, edit its existing entry and change its floor. Each
thermostat can appear only once. **All Thermostats** includes every entry.
The YAML example below uses the same settings.

```yaml
type: custom:fwec2-thermostat-group-card
title: Thermostat Groups
thermostats:
  - name: Living Room
    floor: main_floor
    entities:
      ha_control: switch.living_room_home_assistant_control
      mode: select.living_room_thermostat_state
      fan_command: select.living_room_fan_control
      cooling_setpoint: number.living_room_cooling_setpoint
      heating_setpoint: number.living_room_heating_setpoint
  - name: Bedroom
    floor: upstairs
    entities:
      ha_control: switch.bedroom_home_assistant_control
      mode: select.bedroom_thermostat_state
      fan_command: select.bedroom_fan_control
      cooling_setpoint: number.bedroom_cooling_setpoint
      heating_setpoint: number.bedroom_heating_setpoint
```

Select a group and set only the parameters you want to change. **Keep current**
leaves that parameter alone on each thermostat. **Save Changes** opens the
**Save these settings?** popup with the selected thermostats and values.
Choose **Yes** to send the commands or **No** to keep editing.
Switching groups keeps your unsaved values. The group selected when you open
the confirmation determines which thermostats will receive those values.

You can enable HA control in the same batch as other changes. Send **Release
to thermostat** as a separate batch so it does not interrupt pending changes.
Targets must match each selected entity's Celsius range and step. Optional
`mode_options` and `fan_options` maps can be specified per thermostat using
the same option keys as the individual card.

If an entity is unavailable or a value is unsupported at review time, the card
blocks the batch. Commands are sent individually, so a failure during apply
can leave some changes in place. The card reports service errors and **Commands
sent** means Home Assistant accepted the calls. Check the individual card or
thermostat diagnostics for device readback.
