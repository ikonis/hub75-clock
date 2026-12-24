# HUB75 Smart Clock

![Twelve of the scenes: a balloon with a jet, a longhorn, rain, Christmas in the snow, a UFO taking a cow, the dog signal and more](docs/scenes.png)

I built this as a bedside clock and it got out of hand. It's a 64×32 HUB75 LED matrix running on a Raspberry Pi 4, showing the time over pixel-art scenes that follow the weather forecast, the time of day and the holidays, all picked by Home Assistant. The LD2410C mmWave sensor handles presence detection, a VEML7700 reads ambient light, and a PIR catches motion. Everything talks to HA over MQTT and shows up as a native device with auto-discovered entities.
Configuration is all YAML. Fonts, colors, brightness curves, which sensors are connected.

The clock is written in C++ and runs on a Pi 4 and on a Pi Zero W. The older Python version is still in this repo's history, up to commit `3d29c78`.

Parts of this codebase were written with AI assistance. I have tested it on my own hardware but please audit the code before running it on yours.

---

## Hardware

| Component | Notes |
|---|---|
| [Raspberry Pi 4 Model B](https://amzn.to/4nli8DE) | Debian Bookworm (Raspberry Pi OS Lite), primary supported hardware |
| [64×32 HUB75 LED panel](https://amzn.to/4tELsqA) | P2.5 used in this build. P2/P3/P4/P5 all work electrically; smaller pitch looks better up close |
| [VEML7700](https://amzn.to/3R5NwKr) | Ambient lux, I²C |
| [HLK-LD2410C](https://amzn.to/3Rz9upi) | mmWave presence + distance, UART |
| [PIR sensor (Inland PIR Motion Sensor Module)](https://www.microcenter.com/product/618776/inland-pir-motion-sensor-module) | Motion, GPIO, no adjustment pots, 3-pin VCC/GND/OUT |
| [5V / 5A power supply](https://amzn.to/4drKXKq) | Barrel jack, powers panel + Pi + sensors |

---

## Case / Enclosure

STL and STEP files are in the `case/` folder, designed for the hardware listed in the BOM above. A Bambu Studio `.3mf` file with the print settings used on a P1S is included.

### Variants

**Front cover**
- With cutouts for all three sensors (VEML7700 lux window, PIR dome, LD2410C lens)
- Without VEML7700 cutout, for builds that omit the lux sensor

**Back cover**
- Barrel jack only
- Pi 4 variant with and full port rear cutouts.

**Bottom cover**
- Pi 4
- Pi Zero W

### Hardware required

| Qty | Part | Notes |
|-----|------|-------|
| 10 | [M3×5×4 Heatset Inserts](https://amzn.to/3RABtF4) | Panel and cover mounting |
| 6 | [M3×6 Countersunk Screws](https://amzn.to/4wqe6Or) | Front cover to frame |
| 6 | [M3×6 Hex Screws](https://amzn.to/3R4CC7Q) | Back cover to frame |
| 4 | [M2.5×3.5×4 Heatset Inserts](https://amzn.to/3RABtF4) | Pi mounting |
| 4 | [M2.5×5 Hex Screws](https://amzn.to/4u9nSTS) | Pi to standoffs |

---

## Wiring

### Power

```
5V/5A Supply (+) -----> Panel 5V
5V/5A Supply (+) -----> Pi VBUS (physical pin 2)
5V/5A Supply (+) -----> LD2410C VCC
5V/5A Supply (+) -----> PIR VCC
5V/5A Supply (-) -----> Shared GND (all devices)
```

Internal to the enclosure: barrel jack in, split to panel and Pi. One cable in, everything powered.

### VEML7700, I2C, 3.3V

```
VEML7700    Pi 4                Physical pin
VIN    -->  3.3V                1
GND    -->  GND                 9
SDA    -->  GPIO2 (SDA1)        3
SCL    -->  GPIO3 (SCL1)        5
```

Verify after boot: `sudo i2cdetect -y 1`. Expect `0x10`.

### HLK-LD2410C, UART, 5V power

```
LD2410C     Pi 4                Physical pin
VCC    -->  5V                  2
GND    -->  GND                 20
TX     -->  GPIO15 (RXD0)       10   ← CROSSED: sensor TX to Pi RX
RX     -->  GPIO14 (TXD0)       8    ← CROSSED: sensor RX to Pi TX
OUT         (leave unconnected)
```

After install + reboot: `ls -l /dev/ttyAMA0` must exist and `/dev/serial0` must point to it, not `ttyS0`. If it shows `ttyS0` the Bluetooth disable didn't take. Check `/boot/firmware/config.txt` for `dtoverlay=disable-bt`.

### PIR, GPIO

| PIR Pin | Pi BCM GPIO | Pi Physical Pin |
|---------|-------------|-----------------|
| VCC | 3.3V or 5V | Pin 1 or Pin 2 |
| GND | GND | Pin 39 |
| OUT | GPIO16 | Pin 36 |

> GPIO16 is free in the regular hardware mapping. OE uses GPIO18, not GPIO16.

> The Inland PIR sensor works on 3.3V, freeing up the 5V pins for panel power. If powering the Pi from a barrel jack via GPIO rather than USB-C, connect PIR VCC to pin 1 (3.3V) instead.

Change GPIO pin in `config.yaml` under `sensors.pir_gpio` (BCM number, not physical pin). Allow 30–60 seconds warmup after power-on.

### HUB75 Panel

Connect directly via GPIO, no HAT required. Panel power comes from the external supply directly, not through the Pi's 5V rail.

| HUB75 Signal | HUB75 IDC Pin | Pi BCM GPIO | Pi Physical Pin |
|--------------|---------------|-------------|-----------------|
| R1 | 1 | GPIO11 | 23 |
| G1 | 2 | GPIO27 | 13 |
| B1 | 3 | GPIO7 | 26 |
| GND | 4 | GND | 6 |
| R2 | 5 | GPIO8 | 24 |
| G2 | 6 | GPIO9 | 21 |
| B2 | 7 | GPIO10 | 19 |
| GND | 8 | GND | 14 |
| A | 9 | GPIO22 | 15 |
| B | 10 | GPIO23 | 16 |
| C | 11 | GPIO24 | 18 |
| D | 12 | GPIO25 | 22 |
| CLK | 13 | GPIO17 | 11 |
| STB/LAT | 14 | GPIO4 | 7 |
| OE | 15 | GPIO18 | 12 |
| GND | 16 | GND | 25 |

> **Note:** This is the `regular` hardware mapping from rpi-rgb-led-matrix. Your HUB75 panel connector pin numbering may differ. Verify against your panel's datasheet. Pin 1 is usually marked on the connector.

> Pin 1 on the IDC connector is usually marked with a triangle or dot on the PCB silkscreen, or a red stripe on the ribbon cable.

**Note on 3.3V logic:** The Pi's GPIO is 3.3V. HUB75 panels expect 5V logic. Most panels tolerate 3.3V and work fine. If you get garbled output that `gpio_slowdown` tuning doesn't fix, a 74HCT245 buffer between Pi and panel will resolve it.

Use `hardware_mapping: regular` for direct GPIO wiring. Only use `adafruit-hat` if you have an actual Adafruit RGB Matrix Bonnet.

---

## Installation

> **Note:** Git may not be installed on a fresh Raspberry Pi OS image. Install it first:
> ```bash
> sudo apt install -y git
> ```

### 1. Clone the repo on the Pi

```bash
cd ~
git clone https://github.com/ikonis/hub75-clock.git
cd hub75-clock
```

### 2. Install

```bash
bash install.sh
```

`install.sh` installs the packages, builds the LED library and the clock, sets up the service, and starts the configuration wizard (`scripts/configure.sh`). On a Pi Zero W the build is very slow.

### 3. Reboot

Prompted automatically by `install.sh`. Required for UART, Bluetooth, and group changes to take effect.

```bash
sudo reboot
```

### 4. Check the sensors

```bash
sudo i2cdetect -y 1        # VEML7700 at 0x10
ls -l /dev/serial0         # must point to ttyAMA0
```

### 5. Start the clock

The service is installed and enabled automatically by `install.sh`.

```bash
make start
make status
```

The banner shows `--/-- CLEAR` until Home Assistant sends the weather. The service runs as root because the LED library needs direct hardware access.

---

## Commands

```bash
make update     # pull, build, install, restart
make logs       # tail live service logs
make restart    # restart after a config edit
make status     # check service status
make stop       # stop the service
make start      # start the service
make config     # configuration wizard (overwrites config.yaml)
make ld2410-tuner # tune LD2410 gate thresholds from a phone-friendly page
```

### Updating

```bash
make update
```

This pulls the current branch, builds it, and restarts the clock. It **only pulls**: it never commits or pushes, and needs no GitHub login. It stops without changing anything if the checkout has local edits or commits.

- If the new version doesn't stay running, the previous one is put back automatically.
- The repo is the only source for themes, sprites, animations and scenes, apart from `/etc/hub75-clock/private` (see [Scenes](#scenes)). Installed files that differ from the repo are replaced; the old copies are kept in `/var/backups/hub75-clock/` for the last three updates.
- Edits to theme and sprite JSON don't need a rebuild. C++ changes do.

### Settings for each clock

Every clock runs the same code. What differs lives only on the clock, and updates never touch it:

| File | Contents |
|---|---|
| `/etc/hub75-clock/config.yaml` | MQTT login and topics, frame rate, panel, sensors, fonts |
| `/etc/hub75-clock/animations.yaml` | Speed multipliers for each animation |

Restart the clock after editing either one.

---

## LD2410 Tuner

The LD2410 tuner is a tiny mobile-friendly web UI for direct UART gate tuning.
Stop the clock before using it so the tuner owns `/dev/serial0`:

```bash
make ld2410-tuner
# open http://<clock-ip>:8766/
```

It opens the LD2410 UART directly, turns engineering mode on with ACK-checked
commands, reads/saves the sensor's thresholds, graphs live move/still gate
energy, and shows a small protocol debug panel with the last report type,
target state, command ACK, and raw data frame.

Distances in the tuner are shown in feet. The LD2410 stores normal gate sensitivity after successful configuration commands. The next tuning layer can expose max-distance, timeout, and distance-resolution controls; distance resolution requires a module restart before it truly takes effect.

---

## Sprites

Themes can also show small JSON sprites. The clock's own themes no longer use any, so `sprites/` and `sprite-animations/` start out empty:

```json
{ "name": "sprite", "sprite": "my_sprite", "chance_per_minute": 4 }
```

Sprites live in `sprites/` and frame-by-frame animations in `sprite-animations/`. Pixels use `null` for transparent, `#RRGGBB` for solid and `#RRGGBBAA` for blended color.

### Scenes

A scene is a pre-drawn animation that fills everything below the top row. The `Scene - ...` themes each play one:

```json
{ "name": "scene", "scene": "owl" }
```

Scenes are drawn by `tools/scenes/scenes.js` and turned into `scenes/*.scene` files by the baker (needs Node on your PC, not on the clock):

```bash
node tools/scenes/bake.js              # all of them
node tools/scenes/bake.js --only owl   # just one
```

They play by the system clock rather than by frames, so all clocks stay in step whatever their frame rates. `Scene - Ball Drop` relies on that: select it during 23:59 and the ball lands at midnight.

**Holidays in the real weather.** Some themes, such as `Scene - Christmas`, hold only the characters (`CASTS` in the baker). The clock draws the sky and the weather around them:

```json
{ "name": "layers", "cast": "xmas" }
```

Send the sky and weather to the config topic along with the theme: `{"theme": "Scene - Christmas", "sky": "dusk", "weather": "SNOW"}`. `sky` is `dawn`, `day`, `dusk` or `night`. `weather` is a condition name; an empty one means the condition from the weather topic. Without a `sky` it is day. A cast can have extra versions, chosen by name: `_rough` (sleet, storm, wind), `_snow` and `_night`.

**Visitors.** A second cameo sends somebody across the scene about once a minute, picked at random:

```json
{ "name": "visitors", "clips": ["jet", "bee", "ufocow"] }
```

The clips are `VISITS` in `tools/scenes/scenes.js`, and `VISITORS` in the baker says who can turn up where. The pick follows the wall clock, so several clocks show the same visitor together.

**Dark rooms.** At brightness 1 the panel can't show any color channel below 113, at brightness 2 none below 57. Dim greys turn black, so scenes listed under `NIGHTS` in the baker also get a ` (Night)` version in colors that survive.

**Things that shouldn't be public**, such as birthday names, go in `/etc/hub75-clock/private/scenes` and `/etc/hub75-clock/private/themes` on the clock. Every update copies them back over the installed files. Make them with `node tools/scenes/bake.js --private DIR`, where `DIR/names.json` holds the names.

---

## Font Selection

Two fonts configured separately: banner (small text row) and time (large digits).

### Banner font

`4x6.bdf` (default): "TSTORM" plus two temps fits in 64px.

### Time font options

| Font | W×H | "12:34" px wide | Source | Notes |
|---|---|---|---|---|
| `9x15B.bdf` | 9×15 | 45px | rpi-rgb-led-matrix | Smaller bold |
| `9x18B.bdf` | 9×18 | 45px | rpi-rgb-led-matrix | Taller bold |
| `10x20.bdf` | 10×20 | 50px | rpi-rgb-led-matrix | Good default |
| `spleen-12x24.bdf` | 12×24 | 60px | `fonts/` in this repo | Chunky terminal. Recommended upgrade. |
| `spleen-16x32.bdf` | 16×32 | 80px | [Spleen](https://github.com/fcambus/spleen) | Extreme chonk. Single-digit hours only ("6:15"=48px ✓, "12:34"=80px ✗) |

To change the time font, edit `/etc/hub75-clock/config.yaml`:

```yaml
fonts:
  time_name: spleen-12x24.bdf
  time_w: 12
  time_h: 24
```

**Always update `time_w` and `time_h`. They are not auto-detected.**

`4x6.bdf` and `spleen-12x24.bdf` are installed to `/opt/hub75-clock/fonts/`. To use another font, set `fonts_dir` to the folder that holds both of your fonts.

Browse the LED library's fonts:
```bash
ls ~/rpi-rgb-led-matrix/fonts/
```

Test a font on the real panel:
```bash
cd ~/rpi-rgb-led-matrix/examples-api-use
sudo ./text-example -f ~/rpi-rgb-led-matrix/fonts/spleen-12x24.bdf
```

---

## Home Assistant Setup

### Optional Home Assistant Automation Examples

The clock does not require my Home Assistant helpers, room names, weather entities, or automation structure. It only needs MQTT. You can publish to the topics in `config.yaml` from HA, Node-RED, a shell script, or nothing at all. Without weather MQTT, the clock still runs and shows placeholder banner values until something publishes weather.

The files in `automations/` are optional examples. Copy them only if you want a starting point, then replace the placeholder entity IDs (`YOUR_CLOCK_CLIENT_ID`, `weather.YOUR_WEATHER_ENTITY`, etc.) with your own.

```text
config/
|-- packages/
|   `-- hub75_clock/
|       |-- 01_set_theme.yaml            optional: brightness + calls theme script
|       |-- 01b_select_theme_script.yaml SCRIPT (see note below)
|       |-- 02_push_weather.yaml         optional: weather push every 15 min
|       |-- 03_alerts.yaml               optional: NWS weather alert banner
|       `-- 04_online_offline.yaml       optional: offline notification
`-- scripts/
    `-- clocks_select_theme.yaml         copy of 01b content under script: key
```

In `configuration.yaml`:

```yaml
homeassistant:
  packages: !include_dir_named packages

script: !include_dir_merge_named scripts
```

**Important:** `01b_select_theme_script.yaml` is a script, not an automation. It defines `script.clocks_select_theme`, which the optional `01_set_theme.yaml` automation calls. Scripts and automations use different HA keys and cannot live in the same file. Copy the contents of `01b_select_theme_script.yaml` into your `config/scripts/` directory, or inline it under a `script:` key in a package.

Optional helpers used by the examples:

| Helper | Type | Used for |
|---|---|---|
| `input_select.clock_daypart` | Select | Optional day/night/Away theme selection. Suggested values: Day, Early Morning, Evening, Late Evening, Night, Away. |
| `input_text.clock_condition` | Text | Optional weather condition cache. Written by `02_push_weather`, read by `01b_select_theme_script`. |

Optional entities used by the examples:

| Entity | Source |
|---|---|
| `weather.YOUR_WEATHER_ENTITY` | Any HA weather integration |
| `sensor.YOUR_OUTDOOR_TEMP` | Optional outdoor/current temperature sensor |
| `number.YOUR_CLOCK_CLIENT_ID_brightness` | Auto-discovered brightness control |
| `binary_sensor.YOUR_CLOCK_CLIENT_ID_online` | Auto-discovered availability sensor |

These names are examples, not requirements. If you already have different helpers or entities, map them in the automation YAML or publish directly to MQTT.

### Auto-registered entities (MQTT Discovery)

The clock registers its device and all entities automatically via MQTT Discovery on connect. The device name and entity prefix come from `mqtt.client_id` and `ha_discovery.ha_discovery_name` in `config.yaml`.

With defaults (`client_id: hub75_clock`, `ha_discovery_name: "HUB75 Clock"`):

| Entity | Description |
|---|---|
| `sensor.hub75_clock_illuminance` | VEML7700 lux |
| `sensor.hub75_clock_move_distance` | LD2410C move distance (cm) |
| `sensor.hub75_clock_still_distance` | LD2410C still distance (cm) |
| `binary_sensor.hub75_clock_pir` | PIR motion (shown as "Motion" in HA) |
| `binary_sensor.hub75_clock_presence` | LD2410C occupancy |
| `number.hub75_clock_brightness` | Brightness control (1–100) |

Sensors for disabled hardware (e.g. `veml7700_enabled: false`) are not registered. LD2410 gate energy, gate thresholds, and engineering mode are intentionally kept out of Home Assistant; use the LD2410 tuner web UI or RadarTools for tuning.

### MQTT Topics

**HA → Clock:**

| Topic | Payload |
|---|---|
| `clock/weather` | `{"low_temp": 68, "high_temp": 88, "condition": "TSTORM", "outdoor_temp": 64}` |
| `clock/weather` | `{"lines": [{"text": "CLEAR"}, {"text": "GOAT羊", "color": "#FFC828"}]}` — for special days: the top row rolls through the temperature and these lines instead of the condition. `[]` turns it off. Chinese is limited to the characters in `fonts/clock-chinese-7x7.bdf` |
| `clock/config` | `{"theme": "Scene - Christmas", "sky": "dusk", "weather": "SNOW"}` — theme, with the sky and weather for [holiday scenes](#scenes) |
| `clock/config` | `{"brightness": 40}` — brightness; additional config keys documented in `config.example.yaml` |
| `{client_id}/theme/set` | Theme name string, e.g. `"Scene - Balloon"` — per-clock, uses `mqtt.client_id` from config |
| `clock/alert` | `{"message": "Tornado Warning - County - until 4:45 PM", "expires": "2026-04-25T16:45:00-05:00"}` |
| `clock/alert` | `{"clear": true}` to dismiss |

Minimal generic HA service calls:

```yaml
# Set one clock's theme manually.
action: mqtt.publish
data:
  topic: hub75_clock/theme/set
  payload: "Scene - Fireflies"
```

```yaml
# Publish weather/banner data.
action: mqtt.publish
data:
  topic: clock/weather
  retain: true
  payload: '{"low_temp": 68, "high_temp": 88, "condition": "CLEAR", "outdoor_temp": 72}'
```

```yaml
# Publish brightness. If several clocks share clock/config, they all change.
action: mqtt.publish
data:
  topic: clock/config
  payload: '{"brightness": 40}'
```

```yaml
# Optional day/night theme selection idea.
action: mqtt.publish
data:
  topic: hub75_clock/theme/set
  payload: >
    {% if is_state('sun.sun', 'below_horizon') %}
      Scene - Fireflies
    {% else %}
      Scene - Balloon
    {% endif %}
```

**Clock → HA:**

| Topic | Payload |
|---|---|
| `hub75_clock/lux` | `{"lux": 125.5}` |
| `hub75_clock/pir` | `{"motion": true}` |
| `hub75_clock/presence` | `{"presence": true, "target_state": 3, "move_distance": 85, "still_distance": 120}` |
| `hub75_clock/motion` | `{"move_energy": 45, "still_energy": 30}` |
| `hub75_clock/status` | `online` or `offline` |

### Weather Conditions

If you publish weather data, the clock expects a condition string, which it shows in the top row. Picking a theme to go with it is up to you. The example script `01b_select_theme_script.yaml` takes turns, a new scene each hour:

| Condition | By day | After dark |
|---|---|---|
| `CLEAR` / `SUNNY` | Balloon, Longhorn, Lake Day, T-Rex... | Fireflies, Pine Owl, Shooting Star, Bats... |
| `PARTLYCLOUDY` | Puffs, Flock, Cloud Shapes, Kite Day | Moon Peek, Counting Sheep, Sleepy Moon |
| `CLOUDY` / `SMOKE` / `DUST` | Grey Lid, Sun Glow | Night Lid, Lighthouse, Dog Signal |
| `WINDY` | Blown Leaves, Runaway Hat, Flying Trampoline, Kite Day | Moon Peek, Runaway Laundry, Flying Trampoline |
| `FOG` | Foggy Pines, Headlights | the same, in night colors |
| `RAIN` / `FLOOD` | Puddles, Frog Hop, Umbrella Dash | the same, plus Rainy Window |
| `TSTORM` / `HURRICANE` / `TROPICAL_STORM` | Treeline Flash, Scared Dog, Rolling Thunder | Rolling Thunder, Power Out |
| `SNOW` / `BLIZZARD` | Tiny Snowman, Snow Panic | the same, in night colors |
| `SLEET` / `ICE` / `FREEZING_RAIN` / `FREEZING_DRIZZLE` | Icicles, Slider | the same, in night colors |

There are scenes for the usual US holidays and Lunar New Year too. See `themes/` for all of them, and `docs/themes.md` for making your own.

In the included `02_push_weather.yaml` example, condition is the most severe expected in the next 12 hours, not just the current moment.

The condition and temperature windows are configurable at the top of `automations/02_push_weather.yaml`. Change `condition_hours` (default 12) and `temp_hours` (default 24) to suit your preference.

### Brightness

Brightness can be controlled from the auto-discovered HA number entity or by publishing `{"brightness": 40}` to the configured config topic. The included `automations/01_set_theme.yaml` file is only one optional example.

---

## Weather Warnings

While a warning is active, a scrolling banner replaces the top row: white on red for a tornado warning (any message starting with `TORNADO`), black on amber for anything else. The time and animations stay below. It goes away when it is cleared or when `expires` passes. `expires` needs a UTC offset; without it the banner stays until cleared.

### NWS Alerts setup (HACS)

1. HACS → Integrations → ⋮ → Custom Repositories
2. Add: `https://github.com/finity69x2/nws_alerts` → Integration
3. Install "NWS Alerts" → Restart HA
4. Settings → Devices & Services → Add Integration → NWS Alerts
5. Configure with your GPS coordinates or county code

Then adapt `automations/03_alerts.yaml`.

### Mentioning the smaller stuff once

A heat advisory or a freeze warning doesn't need to stay up all day. To let a message roll by a single time, publish it **without** `retain` and with an `expires` just long enough for one pass. The text moves 25 pixels a second, so that is `(64 + 4 × letters) / 25` seconds from now. Send it again every 15 minutes or so while the alert lasts. A few spaces at the end of the message keep a second pass from peeking in:

```yaml
action: mqtt.publish
data:
  topic: clock/alert
  retain: false
  payload: >
    {% set text = 'HEAT ADVISORY until 8:00 PM' %}
    {{ {'message': text ~ '          ',
        'expires': (now() + timedelta(seconds=(64 + 4 * text | length) / 25 + 1)).isoformat(timespec='seconds')} | to_json }}
```

Don't send one while a serious warning is up; the newest message wins.

To manually test the alert:
```bash
mosquitto_pub -h <broker> -u <user> -P <pass> \
  -t clock/alert \
  -m '{"message":"TEST - County","expires":"2026-04-25T16:45:00-05:00"}'
```

Clear it:
```bash
mosquitto_pub -h <broker> -u <user> -P <pass> \
  -t clock/alert -r \
  -m '{"clear": true}'
```

---

## Troubleshooting

**Blank panel:** Check 5V supply. Check ribbon cable orientation (input side of panel only).

**Garbled colors:** Adjust `panel.gpio_slowdown` (Pi 4: start at 4, try 3–5). If still wrong, add a 74HCT245 buffer.

**Flickering:** Increase `gpio_slowdown`. Confirm `lsmod | grep snd_bcm2835` returns nothing. Service must run as root.

**Time wrong size/position:** `fonts.time_w` and `fonts.time_h` must match the font file exactly. Not auto-detected.

**`/dev/serial0` is `ttyS0`:** Bluetooth still owns PL011. Check for `dtoverlay=disable-bt` in `/boot/firmware/config.txt`. Add it and reboot.

**VEML7700 not found:** `sudo i2cdetect -y 1` should show `10`. Check wiring. Set `sensors.veml7700_enabled: false` to disable.

**Weather stuck at `--/-- CLEAR`:** Manually trigger the weather push automation in HA Developer Tools → Automations. Check the automation trace.

**Alert not clearing:** Publish `{"clear": true}` to `clock/alert` from HA Developer Tools → MQTT.

**`mqtt.broker is not set` error on startup:** Add your broker IP to `/etc/hub75-clock/config.yaml` under `mqtt.broker`, or run `make config` to reconfigure.

---

## File Layout

```
hub75-clock/
├── Makefile                 make update / logs / restart / config
├── install.sh               Installer, run once on a fresh Pi
├── config.example.yaml      Reference config; configure.sh writes the real one
├── clock-cpp/               The clock (C++ source, animations, CMake build)
├── themes/                  Theme JSON
├── sprites/                 Sprite art JSON
├── sprite-animations/       Frame-by-frame sprite animations
├── scenes/                  Pre-drawn scenes, made by tools/scenes
├── fonts/                   The two fonts the clock uses
├── scripts/
│   ├── configure.sh         Configuration wizard
│   └── update-clock.sh      Used by make update
├── tools/                   LD2410 tuner, scene drawing and baking
├── automations/             Optional Home Assistant examples
├── case/                    Printable enclosure
└── docs/                    Themes, animations, Adafruit HAT, Pi Zero W
```

---

## Other Hardware

The Pi 4 is the primary tested platform. Other hardware may work with adjustments:

**Raspberry Pi Zero W**: tested; `install.sh` handles the differences. See `docs/pi-zero-w.md`.

**Raspberry Pi 3B / 3B+**: should work with `gpio_slowdown: 3` in `config.yaml`. Untested.

**Raspberry Pi 5**: not currently supported.

---

## Compatibility

| Hardware | Status |
|---|---|
| Raspberry Pi 4 Model B | ✅ Primary / tested |
| Raspberry Pi Zero W 1.1 | ✅ Tested; see `docs/pi-zero-w.md` |
| Raspberry Pi 3B / 3B+ | 🔧 Community-supported, untested, `gpio_slowdown: 3` |
| Raspberry Pi 5 | ❌ Not supported |

---

## Support

[![Buy Me A Coffee](https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=&slug=ikonis&button_colour=5F7FFF&font_colour=ffffff&font_family=Bree&outline_colour=000000&coffee_colour=FFDD00)](https://buymeacoffee.com/ikonis)

---

## License

MIT.
