# Ember Drop — Wildfire Water Bomber

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/brianwang1226/ember-drop-flight/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/brianwang1226/ember-drop-flight/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

Entered in the make.fun [best flight game bounty](https://make.fun/c/best-flight-game-20261220-1200).

Three wildfire fronts are burning in Pine Valley and you are the only
water bomber on the strip. Skim the lake with your scoop probes down
to fill the tank, thread the smoke and lay a sheet of water on the
flames, then come home before the fuel or the hull gives out.

## Sorties

1. **Scoop & Douse** — fill the tank on the lake and put out all
   three fire fronts, then land back on the strip.
2. **Ridge Rescue** — fly the gold beacon rings to the lookout
   tower, drop supplies to the cut-off crew, and bring her home.
3. **Ember Run** — thread every ring on the ember line against the
   clock. Heat near the fires eats the hull, so give them room.

Fuel burns with throttle, a full tank makes her heavy in a climb,
lingering low over a fire cooks the hull, and a hard arrival bends
the boat hull — every sortie is a set of decisions, not just a route.

## Controls

- **Shift / Ctrl** (or mouse wheel) — throttle up / down
- **Arrow keys / WASD** — pitch and bank (A/D bank, W climbs)
- **Mouse drag** — steer; **left button** drops, **right button** scoops
- **Hold S** low over the lake — scoop water; **Space / B** — drop
- **C** — chase / cockpit camera; **P** — pause; **R** — restart
- **1 / 2 / 3** — choose sortie; **M** — mute

## Run it

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `index.html`.
`node main.ts` copies `game/` and `screenshots/` to
`MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json`.

## Layout

- `game/src/config.js` — world constants and tuning
- `game/src/terrain.js` — height field, lake, strip, fire sites
- `game/src/physics.js` — the flight model (pure, DOM-free)
- `game/src/missions.js` — the three sorties and scoring
- `game/src/render.js` — hand-rolled WebGL pipeline
- `game/src/world.js` — terrain, forest, village, strip geometry
- `game/src/aircraft.js` — the bomber, props, cockpit interior
- `game/src/hud.js` — HUD, gauges, horizon, minimap
- `game/src/effects.js` — smoke, water sheet, spray, dust
- `game/src/input.js`, `game/src/audio.js` — controls, synth sound
- `game/src/shots.js` — deterministic screenshot staging
- `game/src/main.js` — the sortie loop that wires it together

Hand-rolled WebGL and synthesized WebAudio; no libraries, no assets,
no network requests. MIT licensed.
