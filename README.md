# Temperature Overview Card

A Home Assistant Lovelace card that shows every room's temperature and humidity in one place. In a wide column it lays rooms out as tiles; in a narrow column or on a phone it switches to a compact list, so one card works on both a desktop dashboard and a mobile one.

| Wide column (tiles) | Narrow column or phone (list) |
| --- | --- |
| ![Tiles](images/tiles.png) | ![List](images/list.png) |

## Features

- **Adapts to the column.** Tiles (as many across as fit) when there's room; a one-line-per-room list below 440 px wide. Set `layout: tiles` to keep tiles everywhere. It uses container queries, so it responds to the card's own width, not the screen's.
- **24-hour lines.** Each room has a line of its recent temperature from the recorder's long-term statistics (5-minute means), tinted to match.
- **Change per hour.** Rising, falling or steady, worked out from the last hour of history.
- **Colour by temperature.** Each room's icon and line run from blue (cold) through green to orange and red (hot), with an optional scale bar.
- **Hot and cold alerts.** Give any room a `hot` or `cold` limit and a tag appears when it's crossed.
- **Summary.** Inside average, outside temperature and the warmest room. Mark the outside sensor with `outside: true`, and leave places such as a roof space or server rack out of the average with `exclude: true`.
- **Tap for detail.** Each room opens its temperature sensor's history.
- **GUI editor** with add, remove and reorder buttons for each room.
- **Follows your theme.** Text, dividers and tiles use your theme colours.

## Installation

### HACS (custom repository)

1. In HACS, open the menu and choose **Custom repositories**.
2. Add `https://github.com/mycrouch/temperature-overview-card` with the type **Dashboard**.
3. Install **Temperature Overview Card** and reload your browser.

### Manual

Copy `temperature-overview-card.js` to `/config/www/` and add it as a dashboard resource (`/local/temperature-overview-card.js`, type **JavaScript module**).

## Configuration

```yaml
type: custom:temperature-overview-card
title: Temperatures
hours: 24            # history window for the lines and change per hour
layout: auto         # auto (tiles, list below 440 px) or tiles (always tiles)
show_summary: true
show_scale: true
rooms:
  - name: Outside
    icon: mdi:palm-tree
    temperature: sensor.outdoor_temperature
    humidity: sensor.outdoor_humidity
    outside: true
  - name: Roof
    icon: mdi:home-roof
    temperature: sensor.roof_temperature
    humidity: sensor.roof_humidity
    hot: 40
    exclude: true
  - name: Kitchen
    icon: mdi:pot-steam
    temperature: sensor.kitchen_temperature
    humidity: sensor.kitchen_humidity
```

| Room option | What it does |
| --- | --- |
| `temperature` | Required. The room's temperature sensor. |
| `humidity` | Optional humidity sensor. |
| `name`, `icon` | Label and icon. Default to the sensor's name and icon. |
| `hot`, `cold` | Show a Hot or Cold tag at or beyond this temperature. |
| `outside` | This room is outside: shown as Outside in the summary and left out of the inside average. |
| `exclude` | Leave this room out of the inside average and warmest room. |

The sensors need `state_class: measurement` (true of almost all temperature sensors) for the lines and change per hour to appear.

## Related projects

| Project | What it is |
| --- | --- |
| [weather-overview-card](https://github.com/mycrouch/weather-overview-card) | Weather station overview with forecast range bars |
| [water-tank-card](https://github.com/mycrouch/water-tank-card) | Connected rainwater tanks with litres, level trend, rain and soil moisture |
| [fridge-status-card](https://github.com/mycrouch/fridge-status-card) | All your fridges: doors, temperatures, express freeze and filters due |
| [house-energy-card](https://github.com/mycrouch/house-energy-card) | Isometric house view of solar, grid and home power, plus day graph and solar panel cards |
| [alarm-mode-card](https://github.com/mycrouch/alarm-mode-card) | Alarm panel card with your own icons and labels per mode |

## Licence

MIT © Jason Crouch
