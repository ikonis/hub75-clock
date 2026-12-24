# Animations

Most themes in this repo play **scenes**: pictures drawn ahead of time by `tools/scenes`, with no C++ to write. If you want to add something new, start there; see Scenes in the [README](../README.md#scenes). This page is about the code that plays them, and the older animations that are drawn live.

Animations are compiled from `clock-cpp/src/animations/*.cpp`. Changing one needs `make update` so the clock is rebuilt. Theme, sprite and sprite-animation JSON edits don't need a rebuild.

Animations are triggered as **cameos** inside theme JSON files. See `docs/themes.md` for how to add them to a theme.

---

## Editable sprite cameos

The generic `sprite` cameo can run editable JSON assets.

Single sprite:

```json
{"name": "sprite", "sprite": "my_sprite", "chance_per_minute": 4}
```

Sprite-animation timeline:

```json
{"name": "sprite", "animation": "my_animation", "chance_per_minute": 4}
```

Sprite art lives in `/etc/hub75-clock/sprites/*.json`. Timeline/movement files live in `/etc/hub75-clock/sprite-animations/*.json`. Put them in the repo's `sprites/` and `sprite-animations/` folders, which start out empty: an update makes the installed folders match the repo.

The editable path is best for small sprite motion such as flybys, simple swarms, blinking characters, and tiny foreground vignettes. Particle-heavy effects such as weather, fireworks, lightning, and complex procedural movement should remain code-driven animations.

---

## Adding an animation

1. Copy a similar file in `clock-cpp/src/animations/`, such as `comet.cpp`. New `.cpp` files there are picked up by the build automatically.
2. Implement the `Animation` interface from `clock-cpp/include/Animation.h`: `update()` advances one frame, `draw()` renders it, and `isDone()` says when to remove it.
3. Give it a unique `name()` and a `create_...` function, then declare and list that function in `clock-cpp/src/CameoManager.cpp`.
4. Add the name to a theme's `cameos` list, then run `make update`.

Movement in most of them is per frame, so they move faster on a clock that draws more frames per second. `scene`, `layers` and `visitors` go by the system clock instead, which keeps several clocks in step.

---

## Cameo runtime

`CameoManager` maintains one one-shot animation slot plus persistent animations:

- **One-shot slot (`_active`)**: The normal cameo slot. Spawned via `chance_per_minute` probability rolls. Only one runs at a time; while one is active, new rolls are skipped. Cleared on condition change.
- **Persistent animations**: Started once when the theme is applied. They run every frame without any roll and are cleared only on theme change, surviving condition changes. Used for continuously visible effects such as `stars` and `clouds`.

A persistent animation reports itself as persistent and never returns true from `isDone()`. It does not need a `chance_per_minute` entry in the cameos array:

```json
"cameos": [{"name": "stars"}, {"name": "clouds"}]
```

---

## Draw layer ordering

Animations declare their draw layer through `layer()`:

| Value | When drawn | Examples |
|---|---|---|
| `"celestial"` | After background fill, before sun/moon and clouds | `stars`, `shooting_star`, `meteor`, `comet`, `satellite` |
| `"foreground"` | After clouds, on top of weather particles | `ghost`, `ufo`, all others |

Draw order each frame: background fill -> celestial cameos (`stars`, `shooting_star`, `meteor`, `comet`) -> sun/moon -> clouds and precipitation -> foreground cameos.

---

## Speed

`/etc/hub75-clock/animations.yaml` holds a speed multiplier for each animation. It belongs to the clock, so updates never change it. `sprite` applies to every JSON sprite and sprite animation.

---

## Drawing area

Draw with `render::SetPixel(canvas, x, y, r, g, b)`. On a 64×32 panel, rows 0–6 are the top row of text and must stay clear; animations use `animTop` (7) to `animBottom` (31).

---

## Built-in animations reference

Sources are in `clock-cpp/src/animations/`.

### Scenes

These three play files from `/etc/hub75-clock/scenes/`. All are **persistent** and need no `chance_per_minute`.

| File | Name | Fields | Description |
|---|---|---|---|
| `scene.cpp` | `scene` | `scene`: file name without `.scene` | Plays one pre-drawn scene that fills everything below the top row. |
| `layers.cpp` | `layers` | `cast`: file name without `.scene` | Puts see-through characters into live weather. The sky and weather come with the theme over MQTT. |
| `visitors.cpp` | `visitors` | `clips`: names of `visit_*.scene` files. `never_mirrored`: the ones that may only fly left to right | Time is cut into slots of 40 seconds. In four out of five, somebody crosses. List it after `scene`, so that it is drawn on top. |

### Space / Night

Celestial animations are drawn before sun/moon and clouds so meteors appear to fall behind weather. Foreground night animations draw after clouds.

| File | Name | Conditions | Themes | Description |
|---|---|---|---|---|
| `stars.cpp` | `stars` | CLEAR, PARTLYCLOUDY | Night, Late Evening | **Persistent.** Twinkling star field. Add without `chance_per_minute`; rendered in the celestial layer before sun/moon. |
| `shooting_star.cpp` | `shooting_star` | CLEAR, PARTLYCLOUDY | Night, Late Evening | Fast diagonal streak with fading tail. |
| `ufo.cpp` | `ufo` | CLEAR, PARTLYCLOUDY | Night, Late Evening | Saucer silhouette drifting across with cycling teal belly lights, glow trail, and occasional tractor beam abduction sequence. |
| `satellite.cpp` | `satellite` | CLEAR | Night | ISS-profile cross sprite, slow diagonal pass from top-right to bottom-left. |
| `meteor.cpp` | `meteor` | CLEAR | Night, Late Evening | Fast bidirectional diagonal (3.5–5 px/frame) with 6-frame orange/red history trail. |
| `comet.cpp` | `comet` | CLEAR | Night | Slow diagonal with 10–14px blue-white gradient tail, always drifts downward. |

### Day / Sky (layer: foreground)

| File | Name | Conditions | Themes | Description |
|---|---|---|---|---|
| `clouds.cpp` | `clouds` | _(any)_ | Day, Sunrise, Sunset, Late Evening | **Persistent.** Drifting clouds plus optional precipitation particles. Count, size, and speed driven by `cloud_density`/`cloud_speed`. Precipitation type set by `precipitation` field (`"none"`, `"rain"`, `"heavy_rain"`, `"tstorm"`, `"snow"`, `"sleet"`). Tstorm mode adds random lightning bolts and background flash. All particles are owned by their parent cloud and wrap with it. |
| `airplane.cpp` | `airplane` | _(any)_ | Day, Sunrise, Sunset | 8px fuselage + wings + windows, random left/right direction, mirrors sprite to face direction of travel. |
| `sprite.cpp` | `sprite` | _(any)_ | _(any)_ | Generic JSON sprite cameo. Loads art from `/etc/hub75-clock/sprites/`; see [Editable sprite cameos](#editable-sprite-cameos). |
| `test_plane.cpp` | `testPlane` | _(any)_ | Day, Sunrise, Sunset | Test cameo that renders the airplane JSON sprite with alpha pixels and mirrors it to match travel direction. |
| `bird_flock.cpp` | `bird_flock` | _(any)_ | Day | V-formation of 5–7 birds with alternating flap frames. |
| `butterfly.cpp` | `butterfly` | CLEAR | Day | Open/closed wing frames every 5 ticks, sine wave vertical drift, orange. |
| `flutterflies.cpp` | `flutterflies` | CLEAR | Day | **Persistent.** Small pastel butterfly group with gentle wandering motion. Add without `chance_per_minute`. |
| `hot_air_balloon.cpp` | `hot_air_balloon` | CLEAR, PARTLYCLOUDY | Day, Sunrise | 7×10px balloon with ROYGBIV stripes, drifts upward. |
| `tumbleweed.cpp` | `tumbleweed` | _(any)_ | Day | 5px circle with rotation transform, slight bounce via `|sin|×1.5`. |

### Weather (layer: foreground)

| File | Name | Conditions | Themes | Description |
|---|---|---|---|---|
| `rainbow.cpp` | `rainbow` | CLEAR, PARTLYCLOUDY | Day | ROYGBIV arc using radius math per band, 2px thick, fade in 15 / hold 45 / fade out 15 frames. |
| `firefly.cpp` | `firefly` | CLEAR | Night, Late Evening | **Persistent.** 6–8 dots with independent sine-phase blink, slow random drift, yellow-green, 2px tall. |
| `snowman.cpp` | `snowman` | SNOW | _(any)_ | Pixel-art snowman lower-right corner, fade in 20 / hold 90 / fade out 20 frames, flickering eyes. |

### Holiday (layer: foreground)

| File | Name | Conditions | Themes | Description |
|---|---|---|---|---|
| `santa.cpp` | `santa` | _(any)_ | Night, Late Evening | 14px-wide sleigh + reindeer silhouette, right-to-left, sine wave altitude. |
| `fireworks.cpp` | `fireworks` | _(any)_ | _(any)_ | 1–3 rockets with staggered launches. Physics-based: gravity applied each frame, apex triggers explosion. 16–20 sparks per burst with velocity-based tails at 60%/30% brightness. |
| `jack_o_lantern.cpp` | `jack_o_lantern` | _(any)_ | Night, Late Evening | 9×7px orange pumpkin with triangle eyes, triangle nose, zigzag mouth. Lower-right corner, fade in/out. |
| `easter_egg.cpp` | `easter_egg` | _(any)_ | Day | 6×8px oval with 4-color stripe pattern, bounces left-to-right with slight vertical bob. |

### Fun (layer: foreground)

| File | Name | Conditions | Themes | Description |
|---|---|---|---|---|
| `snake.cpp` | `snake` | _(any)_ | _(any)_ | **Persistent.** A game of Snake that plays itself. |
| `rocket.cpp` | `rocket` | _(any)_ | _(any)_ | 3×7px rocket sprite, accelerates upward from a random X position, flame trail below, exits top. |
| `submarine.cpp` | `submarine` | _(any)_ | Day | Long hull + conning tower + periscope, slow left-to-right with slight sine wave. |
| `ghost.cpp` | `ghost` | _(any)_ | Night, Late Evening | Pac-Man ghost (7×8px): Blinky/Pinky/Inky/Clyde colors, directional pupils, scalloped bottom, sine float. |

---

## Chance per minute tuning

`chance_per_minute` controls how often a cameo spawns on average. The roll is evaluated every frame:

```
probability_per_frame = chance_per_minute / 60 / fps
```

At 90 fps with `chance_per_minute: 8`:

```
8 / 60 / 90 = 0.0015  →  ~1 spawn per 675 frames (~7.5 seconds)
```

At lower FPS, the per-frame probability is higher so the per-minute rate stays the same:

```
8 / 60 / 30 = 0.0044  →  still ~8 spawns per minute on average
```

Typical values:

| Rate | Feel |
|---|---|
| 1–2 | Rare, occasional surprise |
| 4–8 | Regular — visible but not constant |
| 15–20 | Frequent |
| 30+ | Near-continuous |

Only one cameo runs at a time. While one is active, rolls for all cameos are skipped. High rates shorten the idle time between cameos; a new one starts almost immediately after the previous finishes.

---

## Tips

- **Look at it in the dark.** At brightness 1 a color channel below 113 shows as black, at brightness 2 below 57. Dim greys disappear first.
- **Keep animations entirely within the animation zone.** The banner rows (0–6) must stay intact. Always guard pixel writes with the `animTop` / `animBottom` check.
- **Test a change** by running `make update` on a clock and watching `make logs`.
