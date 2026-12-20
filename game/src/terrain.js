// Terrain height field, lake, airstrip and landmark placement.
// One analytic height function drives physics, rendering and missions,
// so what the pilot sees is exactly what the wheels touch.
import { WORLD, clamp, lerp, fbm, hash2 } from './config.js';

const L = WORLD.lake, S = WORLD.strip;

export function stripHeight() { return 26; }

export function terrainHeight(x, z) {
  // Rolling pine hills rising to a ridge in the north-east.
  let h = 30 + fbm(x * 0.00042 + 7.3, z * 0.00042 - 2.1) * 185;
  h += Math.max(0, (-z - 700)) * 0.11;                    // north ridge
  h += Math.max(0, (x - 1100)) * 0.07;                    // east shoulder
  const ridge = Math.exp(-Math.pow((x + z * 0.6 + 300) / 900, 2));
  h += ridge * 85;
  // Lake basin carved into the south-west.
  const dl = Math.hypot(x - L.x, z - L.z);
  const lakeT = clamp((L.r - dl) / 420, 0, 1);
  const lakeBlend = lakeT * lakeT * (3 - 2 * lakeT);
  h = lerp(h, -14, lakeBlend);
  // Gentle shore shelf so a laden bomber can climb away after a
  // scoop run in any direction — the lake sits in a shallow bowl.
  if (dl < L.r + 620) h = Math.min(h, 34 + Math.max(0, dl - L.r) * 0.14);
  // Flat pad for the lakeside airstrip and its apron.
  const along = (z - S.z) * Math.cos(S.heading) - (x - S.x) * Math.sin(S.heading);
  const across = (x - S.x) * Math.cos(S.heading) + (z - S.z) * Math.sin(S.heading);
  const padD = Math.max(Math.abs(along) - S.length / 2, Math.abs(across) - 130);
  const padT = clamp(1 - Math.max(padD, 0) / 260, 0, 1);
  h = lerp(h, stripHeight(), padT * padT * (3 - 2 * padT));
  // Village bench.
  const dv = Math.hypot(x - WORLD.village.x, z - WORLD.village.z);
  const vT = clamp(1 - Math.max(dv - 240, 0) / 300, 0, 1);
  h = lerp(h, 118, vT * vT * (3 - 2 * vT) * 0.85);
  // Keep the world edge readable: a soft rim, never a cliff into void.
  const edge = Math.max(Math.abs(x), Math.abs(z));
  h += clamp((edge - 2250) / 350, 0, 1) * 160;
  return h;
}

export function isWater(x, z) {
  return Math.hypot(x - L.x, z - L.z) < L.r - 60 && terrainHeight(x, z) < L.level;
}
export function onStrip(x, z) {
  const along = z - S.z, across = x - S.x;
  return Math.abs(along) < S.length / 2 && Math.abs(across) < S.width / 2 + 14;
}
export function surfaceHeight(x, z) {
  return isWater(x, z) ? L.level : terrainHeight(x, z);
}

// Ground colour by height, slope and moisture — dry grass low,
// pine green mid, bare rock and snow dust on the ridge.
export function groundColor(x, z, h, slope) {
  const n = fbm(x * 0.004 + 31, z * 0.004 - 8);
  let r, g, b;
  if (h < 6) { r = 0.76; g = 0.68; b = 0.46; }                       // shore sand
  else if (h < 85) { r = 0.42 + n * 0.16; g = 0.56 + n * 0.13; b = 0.23; } // meadow
  else if (h < 265) { r = 0.15 + n * 0.09; g = 0.36 + n * 0.14; b = 0.15; } // pine forest floor
  else if (h < 460) { r = 0.42; g = 0.40; b = 0.35; }               // rock
  else { r = 0.90; g = 0.92; b = 0.96; }                            // snow cap
  if (slope > 0.55) { r = lerp(r, 0.46, 0.6); g = lerp(g, 0.41, 0.6); b = lerp(b, 0.36, 0.6); }
  // Scorched earth around the fire fronts reads from altitude.
  for (const f of FIRE_SITES) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < 300) {
      const t = clamp(1 - d / 300, 0, 1) * 0.75;
      r = lerp(r, 0.10, t); g = lerp(g, 0.08, t); b = lerp(b, 0.07, t);
    }
  }
  return [r, g, b];
}

// The three wildfire fronts the sorties are built around.
export const FIRE_SITES = [
  { id: 'pine', name: 'Pine Hollow fire', x: 620, z: -760, r: 150 },
  { id: 'ridge', name: 'Ridge fire', x: -720, z: -1620, r: 170 },
  { id: 'village', name: 'Village-edge fire', x: 1420, z: -180, r: 140 },
];
for (const f of FIRE_SITES) f.y = terrainHeight(f.x, f.z);

// Deterministic tree scatter: pines on the mid slopes, none in the
// lake, on the strip, in the village or inside a burn scar.
export function treePositions(count = 2600) {
  const out = [];
  let seed = 12345;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let guard = 0;
  while (out.length < count && guard++ < count * 30) {
    const x = (rnd() - 0.5) * 4800, z = (rnd() - 0.5) * 4800;
    const h = terrainHeight(x, z);
    if (h < 14 || h > 380) continue;
    if (Math.hypot(x - L.x, z - L.z) < L.r + 40) continue;
    if (Math.abs(x - S.x) < 190 && Math.abs(z - S.z) < 480) continue;
    if (Math.hypot(x - WORLD.village.x, z - WORLD.village.z) < 280) continue;
    let burnt = false;
    for (const f of FIRE_SITES) if (Math.hypot(x - f.x, z - f.z) < f.r + 60) burnt = true;
    if (burnt) continue;
    const density = fbm(x * 0.0011 + 3, z * 0.0011);
    if (rnd() > density * 1.5) continue;
    out.push({ x, z, y: h, s: 0.75 + hash2(x, z) * 0.9, lean: (hash2(z, x) - 0.5) * 0.08 });
  }
  return out;
}

// Village houses and the fire lookout tower, placed once.
export function villageHouses() {
  const out = [];
  let seed = 777;
  const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = 40 + rnd() * 200;
    const x = WORLD.village.x + Math.cos(a) * d;
    const z = WORLD.village.z + Math.sin(a) * d * 0.8;
    out.push({ x, z, y: terrainHeight(x, z), rot: rnd() * Math.PI,
               w: 16 + rnd() * 14, d: 13 + rnd() * 10, h: 9 + rnd() * 7,
               roof: [[0.62, 0.22, 0.14], [0.30, 0.34, 0.42], [0.55, 0.38, 0.20]][i % 3] });
  }
  return out;
}
