# Themes

Themes control the background, text colors, and animation behavior of the clock face. Each theme is a JSON file. The clock loads all `.json` files from its themes directory at startup and watches for changes. Drop a new file in and the clock picks it up within seconds, no restart required.

---

## Where themes live

Built-in themes are installed to `/etc/hub75-clock/themes/` by `install.sh`. That is also where the clock reads them from at runtime. Add your own `.json` files to the same directory.

The `Scene - ...` themes are written by `tools/scenes/bake.js`, so change them there; see Scenes in the [README](../README.md#scenes). Some come in two versions: `(Dusk)` for around sunrise and sunset, `(Night)` for dark rooms. The rest of this page is for themes you write by hand.

```
/etc/hub75-clock/themes/
├── Away.json
├── Scene - Balloon.json
├── Scene - Balloon (Dusk).json
├── Scene - Fireflies.json
├── Scene - Puddles (Night).json
├── ...
└── your_custom_theme.json   ← drop it here
```

The repo ships the themes under `themes/`. `make update` makes the installed folder match the repo, so add your own themes to the repo to keep them. Replaced or removed files are saved in `/var/backups/hub75-clock/`.

---

## Activating a theme

**From Home Assistant:** The clock registers a `select` entity (`Theme`) on the device page. Pick any loaded theme from the dropdown. The selection takes effect immediately.

**Via MQTT:** Publish the theme name as a plain string or as a JSON object to the theme command topic:

```bash
# Plain string
mosquitto_pub -h <broker> -u <user> -P <pass> \
  -t hub75_clock/theme/set \
  -m 'Scene - Fireflies'

# JSON object
mosquitto_pub -h <broker> -u <user> -P <pass> \
  -t hub75_clock/theme/set \
  -m '{"theme": "Scene - Fireflies"}'
```

The clock publishes the active theme name to `hub75_clock/theme/state` (retained) so the HA select entity stays in sync.

**Available themes list:** `hub75_clock/themes/available` (retained JSON array) is updated automatically whenever files are added or removed from the themes directory.

---

## JSON schema

Every field except `name` is optional. Omitting a field uses the default.

### Identity

| Field | Type | Default | Description |
|---|---|---|---|
| `name` | string | **required** | Display name shown in Home Assistant and used as the theme identifier. Must be unique across all files in the themes folder. |
| `description` | string | `""` | Free-text note for your own reference. Not displayed anywhere by the clock. |

### Background

| Field | Type | Default | Description |
|---|---|---|---|
| `background_type` | string | `"solid"` | `"solid"` fills the animation zone with a single color. `"gradient"` blends between two colors with a split point. `"none"` draws no background, for themes whose scene fills everything. |
| `background_color` | hex string | `"#000820"` | Fill color when `background_type` is `"solid"`. |
| `background_top` | hex string | `"#0F0019"` | Top color when `background_type` is `"gradient"`. |
| `background_bottom` | hex string | `"#3C1400"` | Bottom color when `background_type` is `"gradient"`. |
| `background_split` | float 0.0–1.0 | `0.5` | Fraction of the animation zone height where the gradient transitions. `0.5` = halfway. `0.25` = upper quarter. |
| `background_gradient_direction` | string | `"sunset"` | `"sunrise"` or `"sunset"`. Controls which end is solid and which fades. See [Gradient direction](#gradient-direction) below. |

### Text colors

All values are hex color strings (`"#RRGGBB"`). When a key is present in the theme, it overrides the day/night color from `config.yaml` for that element.

| Field | Type | Default | Description |
|---|---|---|---|
| `colors.time` | hex string | from config | Large clock digits. |
| `colors.low_temp` | hex string | from config | Low temperature value in the banner. |
| `colors.high_temp` | hex string | from config | High temperature value in the banner. |
| `colors.condition` | hex string | from config | Weather condition word in the banner (e.g. `RAIN`, `CLEAR`). |

### Cameos

Animations are configured through the `cameos` array. One-shot cameos fire at a configurable rate. Persistent cameos, such as `stars` and `clouds`, start when the theme is applied and run every frame without a rate.

| Field | Type | Default | Description |
|---|---|---|---|
| `cameos` | array | `[]` | List of cameo objects. Each has `name` (string). One-shot cameos also use `chance_per_minute` (float). |

**Cameo object fields:**

| Field | Type | Description |
|---|---|---|
| `name` | string | Which animation to spawn. Names come from the compiled animations in `clock-cpp/src/animations/`. |
| `chance_per_minute` | float | Expected spawns per minute on average for one-shot cameos. Omit for persistent animations. |

Example:

```json
"cameos": [
  {"name": "stars"},
  {"name": "shooting_star", "chance_per_minute": 8},
  {"name": "ufo", "chance_per_minute": 2}
]
```

The names, what each one does, and extra fields for some of them are in [Animations](animations.md#built-in-animations-reference).

Persistent ones, which need no `chance_per_minute`: `scene`, `layers`, `visitors`, `stars`, `clouds`, `firefly`, `flutterflies`, `snake`. A theme can have several; they are drawn in the order you list them.

### Clouds and precipitation

All clouds and precipitation are handled by the persistent `clouds` cameo animation. To enable clouds (with or without precipitation), add `{"name": "clouds"}` to the `cameos` array. Cloud count, size, speed, and particle type are controlled by the fields below.

| Field | Type | Default | Description |
|---|---|---|---|
| `cloud_density` | string | `"medium"` | Number of clouds. `"sparse"` = 2, `"medium"` = 4, `"dense"` = 7. |
| `cloud_speed` | string | `"medium"` | How fast clouds drift left. `"slow"` = 0.2 px/frame, `"medium"` = 0.4, `"fast"` = 0.7. |
| `precipitation` | string | `"none"` | Precipitation particles to emit below clouds. See table below. |
| `colors.cloud_day` | hex string | `"#646464"` | Cloud body color. Override per-theme for mood. |

**Precipitation modes:**

| Value | Effect |
|---|---|
| `"none"` | Clouds only, no particles. |
| `"rain"` | 2–4 blue rain streaks per cloud, 1.5 px/frame. |
| `"heavy_rain"` | 4–6 darker streaks per cloud, 2.5 px/frame. |
| `"tstorm"` | Heavy rain plus lightning bolts (8–15 s intervals) with a brief background flash. |
| `"snow"` | 2–3 white dots per cloud, 0.3–0.5 px/frame with gentle lateral wobble. |
| `"sleet"` | Mixed: half fast cyan-gray streaks, half slow wobbling dots. |

All particles are owned by the cloud that spawned them. They fall downward and wrap back to the cloud bottom when they exit the animation zone. When the cloud wraps around to the right edge, its particles are reset.

### Sun and Moon

| Field | Type | Default | Description |
|---|---|---|---|
| `sun_enabled` | bool | `true` | Draw the sun quarter-circle glow in the top-right corner when the condition is SUNNY and night mode is off. Set to `false` for themes where the background already represents the sun (e.g. sunrise gradient, sunset gradient), so the glow doesn't stack on top of the coloured sky. |
| `moon_enabled` | bool | `false` | Draw a small moon disk (radius 3, ~7×7px) in the upper-left corner of the animation zone with a mottled gray surface and a dim glow border. Intended for night and late-evening themes. |

### Condition overrides

| Field | Type | Default | Description |
|---|---|---|---|
| `condition_overrides` | object | `{}` | Per-condition background overrides. Keys are condition strings (see below). Values are objects containing any subset of the background fields (`background_type`, `background_color`, `background_top`, `background_bottom`, `background_split`, `background_gradient_direction`). Text colors, `cameos`, `sun_enabled`, and `moon_enabled` cannot be overridden per-condition. |

Example:

```json
"condition_overrides": {
  "TSTORM": {
    "background_type": "solid",
    "background_color": "#010005"
  },
  "RAIN": {
    "background_type": "gradient",
    "background_top": "#030010",
    "background_bottom": "#010008",
    "background_gradient_direction": "sunset"
  }
}
```

---

## Valid condition strings for overrides

```
CLEAR           SUNNY           PARTLYCLOUDY    CLOUDY
RAIN            SNOW            SLEET           TSTORM
ICE             FLOOD           BLIZZARD        HURRICANE
TROPICAL_STORM  FREEZING_RAIN   FREEZING_DRIZZLE
DUST            SMOKE
```

Aliased conditions (BLIZZARD→SNOW, HURRICANE→TSTORM, FLOOD→RAIN, etc.) are normalized before the override lookup, so use the canonical name, not the alias, as the key.

---

## Gradient direction

`background_gradient_direction` controls which portion of the animation zone is a solid fill and which fades.

```
sunrise:                    sunset:
┌──────────────┐            ┌──────────────┐
│  background  │            │  background  │  ← solid top
│     _top_    │  ← fades   │     _top_    │
│              │    down     │              │
├──────────────┤            ├──────────────┤  ← split point
│              │            │              │
│  background  │  ← solid   │  background  │  ← fades down
│   _bottom_   │   bottom   │   _bottom_   │
└──────────────┘            └──────────────┘
```

**Sunrise:** The top portion fades from `background_top` (at the very top) down to `background_bottom` (at the split). The bottom portion below the split is a solid fill of `background_bottom`. Good for dawn: dark purple sky above a warm horizon, flat dark ground below.

**Sunset:** The top portion above the split is a solid fill of `background_top`. The bottom portion fades from `background_top` (at the split) down to `background_bottom` (at the very bottom). Good for dusk. The sky holds its color and bleeds into a warm horizon at the bottom.

`background_split: 0.5` puts the transition at the vertical midpoint of the animation zone. Lower values (e.g. `0.25`) push it toward the top; higher values (e.g. `0.75`) push it toward the bottom.

---

## Installing a theme

1. Write your JSON file (see [example](#complete-example) below).
2. Copy it to the themes directory:
   ```bash
   sudo cp stormy_night.json /etc/hub75-clock/themes/
   ```
3. The clock detects the new file within a few seconds and adds it to the available themes list.
4. Select it from the HA device page or via MQTT.

No restart or C++ recompile is required for normal theme JSON edits. New C++ animation code or changes to compiled animation behavior still require `make update` on the C++ clock.

---

## Complete example

`stormy_night.json`: a dark, dramatic theme for thunderstorm nights with lightning.

```json
{
  "name": "Stormy Night",
  "description": "Dark stormy sky with lightning",

  "background_type": "solid",
  "background_color": "#02021C",

  "colors": {
    "time":      "#F0F0F0",
    "low_temp":  "#00CCFF",
    "high_temp": "#FF8C00",
    "condition": "#909090",
    "cloud_day": "#1E2084"
  },

  "cameos": [{"name": "clouds"}],

  "cloud_density": "dense",
  "cloud_speed": "fast",
  "precipitation": "tstorm",

  "sun_enabled": false,
  "moon_enabled": false
}
```

**Field-by-field notes:**

- `background_color: "#02021C"`: a very dark blue. In a dark room it shows as black.
- `colors.time: "#F0F0F0"`: bright on purpose. Turn the clock's brightness down at night, not its colors.
- `colors.cloud_day: "#1E2084"`: deep blue. Dark grey clouds would vanish at low brightness.
- `precipitation: "tstorm"`: heavy rain particles plus random lightning bolts with a brief background flash. Lightning interval is 8–15 seconds.
- `cloud_density: "dense"` + `cloud_speed: "fast"`: 7 fast-moving clouds feel stormy and oppressive.
- No `stars` cameo: no stars; total overcast.

---

## Tips

- **Dim the clock, not the colors.** At brightness 1 the panel can't show a color channel below 113 (`71` in hex), at brightness 2 none below 57 (`39`). Dark greys turn black. For night themes use strong colors on black, and let Home Assistant lower the brightness.

- **Condition overrides are the right place for weather-reactive backgrounds.** A day theme might have a bright blue sky by default but darken to near-black during TSTORM. That way you get one theme that adapts rather than needing separate themes for every combination of time-of-day and weather.

- **Theme names must be unique** across all `.json` files in the themes folder. If two files declare the same `name`, the second one loaded wins (load order is filesystem-alphabetical). Use a clear, descriptive name.

- **You can have as many themes as you want.** The HA select entity updates its options list automatically. There is no limit.

- **Drop a theme file in place to update it.** The clock notices the change and reloads. If the active theme was modified, it stays active with the new settings applied immediately.
