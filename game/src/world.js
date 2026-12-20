// Builds the valley once: terrain mesh, lake, pine forest, village,
// lookout tower, airstrip with markings and windsock, fire fronts.
import { WORLD, hash2 } from './config.js';
import { Geo } from './render.js';
import { terrainHeight, groundColor, treePositions, villageHouses, FIRE_SITES } from './terrain.js';

export function buildTerrainGeo() {
  const geo = new Geo();
  const N = 110, size = WORLD.size;
  const step = size / N;
  const pt = (i, j) => {
    const x = -size / 2 + i * step, z = -size / 2 + j * step;
    return [x, terrainHeight(x, z), z];
  };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
    const cx = (a[0] + c[0]) / 2, cz = (a[2] + c[2]) / 2;
    const slope = Math.abs(b[1] - a[1]) / step + Math.abs(d[1] - a[1]) / step;
    const col = groundColor(cx, cz, (a[1] + c[1]) / 2, slope);
    // Alternate diagonal so facets catch light unevenly, like real ground.
    if ((i + j) % 2 === 0) { geo.tri(a, c, b, col); geo.tri(a, d, c, col); }
    else { geo.tri(a, d, b, col); geo.tri(b, d, c, col); }
  }
  return geo;
}

export function buildWaterGeo() {
  const geo = new Geo();
  const L = WORLD.lake, seg = 40;
  const centre = [L.x, L.level, L.z];
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const shade = 0.9 + hash2(i, 7) * 0.2;
    geo.tri(centre,
      [L.x + Math.cos(a0) * L.r, L.level, L.z + Math.sin(a0) * L.r],
      [L.x + Math.cos(a1) * L.r, L.level, L.z + Math.sin(a1) * L.r],
      [0.10 * shade, 0.38 * shade, 0.62 * shade]);
  }
  return geo;
}

export function buildForestGeo() {
  const geo = new Geo();
  for (const t of treePositions()) {
    const trunk = [0.32, 0.22, 0.14];
    const green = [0.10 + hash2(t.x, 1) * 0.08, 0.30 + hash2(t.z, 2) * 0.14, 0.14];
    const h = 17 * t.s;
    geo.box(t.x, t.y + 2.5 * t.s, t.z, 1.4 * t.s, 5 * t.s, 1.4 * t.s, trunk);
    geo.cone(t.x, t.y + 3.5 * t.s, t.z, 6.2 * t.s, h * 0.62, green, 6);
    geo.cone(t.x, t.y + 3.5 * t.s + h * 0.42, t.z, 4.4 * t.s, h * 0.58,
             [green[0] * 1.15, green[1] * 1.12, green[2]], 6);
  }
  return geo;
}

export function buildVillageGeo() {
  const geo = new Geo();
  for (const hs of villageHouses()) {
    geo.box(hs.x, hs.y + hs.h / 2, hs.z, hs.w, hs.h, hs.d, [0.88, 0.82, 0.70], hs.rot);
    // Pitched roof as a squashed cone reads as gables from the air.
    geo.cone(hs.x, hs.y + hs.h, hs.z, Math.max(hs.w, hs.d) * 0.72, hs.h * 0.62, hs.roof, 4);
  }
  // Church with a white spire — the village landmark from altitude.
  const v = WORLD.village, gy = terrainHeight(v.x, v.z);
  geo.box(v.x, gy + 9, v.z, 18, 18, 34, [0.94, 0.92, 0.88]);
  geo.cone(v.x, gy + 18, v.z, 15, 12, [0.36, 0.38, 0.46], 4);
  geo.box(v.x, gy + 24, v.z - 13, 8, 30, 8, [0.94, 0.92, 0.88]);
  geo.cone(v.x, gy + 39, v.z - 13, 6.5, 17, [0.72, 0.20, 0.14], 4);
  return geo;
}

export function buildTowerGeo() {
  const geo = new Geo();
  const t = WORLD.tower, gy = terrainHeight(t.x, t.z);
  const wood = [0.42, 0.30, 0.18];
  for (const [dx, dz] of [[-7, -7], [7, -7], [-7, 7], [7, 7]])
    geo.box(t.x + dx, gy + 17, t.z + dz, 2.2, 34, 2.2, wood);
  geo.box(t.x, gy + 20, t.z, 17, 1.6, 17, wood);
  geo.box(t.x, gy + 39, t.z, 15, 10, 15, [0.86, 0.78, 0.62]);
  geo.box(t.x, gy + 41, t.z, 15.6, 3.4, 15.6, [0.14, 0.30, 0.44]); // glass band
  geo.cone(t.x, gy + 44, t.z, 13, 8, [0.62, 0.22, 0.14], 4);
  return geo;
}

export function buildStripGeo() {
  const geo = new Geo();
  const s = WORLD.strip, y = 26.4;
  const asphalt = [0.23, 0.24, 0.27];
  geo.box(s.x, y, s.z, s.width, 0.8, s.length, asphalt);
  geo.box(s.x + 85, y - 0.1, s.z + 120, 120, 0.7, 190, [0.55, 0.52, 0.47]); // apron
  // Threshold bars, centreline dashes and edge lines.
  for (let i = 0; i < 6; i++)
    geo.box(s.x - 17.5 + i * 7, y + 0.5, s.z - s.length / 2 + 16, 3.6, 0.25, 26, [0.95, 0.95, 0.92]);
  for (let i = 0; i < 6; i++)
    geo.box(s.x - 17.5 + i * 7, y + 0.5, s.z + s.length / 2 - 16, 3.6, 0.25, 26, [0.95, 0.95, 0.92]);
  for (let z = -s.length / 2 + 60; z < s.length / 2 - 40; z += 56)
    geo.box(s.x, y + 0.5, s.z + z, 2.4, 0.25, 30, [0.98, 0.85, 0.30]);
  geo.box(s.x - s.width / 2 + 1.5, y + 0.5, s.z, 1.6, 0.25, s.length - 8, [0.95, 0.95, 0.92]);
  geo.box(s.x + s.width / 2 - 1.5, y + 0.5, s.z, 1.6, 0.25, s.length - 8, [0.95, 0.95, 0.92]);
  // Hangar, fuel bowser and windsock beside the apron.
  geo.box(s.x + 120, y + 11, s.z + 60, 56, 22, 74, [0.48, 0.52, 0.58]);
  geo.cone(s.x + 120, y + 22, s.z + 60, 46, 13, [0.70, 0.24, 0.16], 4);
  geo.box(s.x + 62, y + 4, s.z + 190, 10, 7, 26, [0.90, 0.62, 0.12]);
  geo.box(s.x - 42, y + 9, s.z - 190, 0.9, 18, 0.9, [0.9, 0.9, 0.9]);
  geo.cone(s.x - 42, y + 15.5, s.z - 182, 2.6, 13, [0.96, 0.45, 0.08], 6);
  // Runway number boards so the strip reads as a runway from final.
  geo.box(s.x - 34, y + 3, s.z - s.length / 2 + 10, 12, 6, 1.2, [0.08, 0.08, 0.10]);
  geo.box(s.x + 34, y + 3, s.z + s.length / 2 - 10, 12, 6, 1.2, [0.08, 0.08, 0.10]);
  return geo;
}

// One fire front: a ring of flame cones over scorched ground.
// Rebuilt cheaply each frame at a flicker scale by the caller.
export function buildFireGeo(fire, flicker, strength) {
  const geo = new Geo();
  const n = 26;
  const scale = 0.35 + (strength / 100) * 0.85;
  for (let i = 0; i < n; i++) {
    const a = hash2(i, fire.x) * Math.PI * 2;
    const d = hash2(i, fire.z) * fire.r * 0.85;
    const x = fire.x + Math.cos(a) * d, z = fire.z + Math.sin(a) * d;
    const y = terrainHeight(x, z);
    const h = (26 + hash2(z, x) * 40) * scale * (0.85 + flicker * 0.3 * hash2(i, 9));
    geo.cone(x, y, z, 13 * scale + 5, h, [0.96, 0.36, 0.06], 6);
    geo.cone(x, y, z, 7 * scale + 3, h * 0.62, [1.0, 0.72, 0.16], 6);
  }
  return geo;
}

// A beacon ring: gold hoop with chevron blocks, green when next.
export function buildRingGeo(ring, color, spin) {
  const geo = new Geo();
  const seg = 28;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const p = (a, rr) => [ring.x + Math.cos(a) * rr, ring.y + Math.sin(a) * rr, ring.z];
    geo.quad(p(a0, ring.r), p(a1, ring.r), p(a1, ring.r - 4.5), p(a0, ring.r - 4.5), color);
  }
  for (let i = 0; i < 4; i++) {
    const a = spin + i * Math.PI / 2;
    geo.box(ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r, ring.z,
            7, 7, 7, [0.98, 0.95, 0.88]);
  }
  return geo;
}
export { FIRE_SITES };
