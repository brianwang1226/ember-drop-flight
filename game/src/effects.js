// Particles: fire smoke columns, the water sheet on a drop, lake
// spray while scooping, touchdown dust and crash embers. Drawn as
// camera-facing quads through the same lit pipeline.
import { Geo } from './render.js';
import { hash2, clamp } from './config.js';
import { terrainHeight } from './terrain.js';

export class Particles {
  constructor(max = 900) { this.list = []; this.max = max; }
  spawn(p) { if (this.list.length < this.max) this.list.push(p); }
  step(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vy += (p.grav || 0) * dt;
      p.size += (p.grow || 0) * dt;
    }
    this.list = this.list.filter(p => p.life > 0);
  }
  buildGeo(camRight, camUp) {
    const geo = new Geo();
    for (const p of this.list) {
      const s = p.size * clamp(p.life / (p.fade || 1), 0, 1) ** 0.4;
      if (s < 0.2) continue;
      // Octagon billboard: reads as a soft puff, not a grey slab.
      const ring = [];
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2, ca = Math.cos(a) * s, sa = Math.sin(a) * s;
        ring.push([p.x + camRight[0] * ca + camUp[0] * sa,
                   p.y + camRight[1] * ca + camUp[1] * sa,
                   p.z + camRight[2] * ca + camUp[2] * sa]);
      }
      for (let i = 0; i < 8; i++)
        geo.tri([p.x, p.y, p.z], ring[i], ring[(i + 1) % 8], p.color);
    }
    return geo;
  }
}

let smokeClock = 0;
export function emitFireSmoke(parts, fires, dt, t) {
  smokeClock += dt;
  if (smokeClock < 0.12) return;
  smokeClock = 0;
  for (const f of fires) {
    if (f.out) continue;
    const a = hash2(Math.floor(t * 8), f.x) * Math.PI * 2;
    const d = hash2(Math.floor(t * 8), f.z) * f.r * 0.7;
    const x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
    parts.spawn({
      x, y: terrainHeight(x, z) + 34, z,
      vx: 7 + hash2(x, t) * 5, vy: 17 + hash2(z, t) * 8, vz: -3,
      life: 6.5, fade: 6.5, size: 10, grow: 6,
      color: [0.34, 0.32, 0.32],
    });
    parts.spawn({
      x, y: terrainHeight(x, z) + 16, z,
      vx: 2, vy: 11, vz: 0, life: 1.1, fade: 1.1, size: 8, grow: 5,
      color: [1.0, 0.55, 0.14],
    });
  }
}

export function emitWaterDrop(parts, st, dt) {
  const n = Math.ceil(dt * 260);
  for (let i = 0; i < n; i++) {
    const back = hash2(i, st.time * 60) * 16;
    parts.spawn({
      x: st.x - Math.sin(st.heading) * back + (hash2(i, 3) - 0.5) * 7,
      y: st.y - 3 - hash2(i, 5) * 5,
      z: st.z + Math.cos(st.heading) * back + (hash2(i, 7) - 0.5) * 7,
      vx: Math.sin(st.heading) * st.speed * 0.55,
      vy: -6 - hash2(i, 11) * 8,
      vz: -Math.cos(st.heading) * st.speed * 0.55,
      grav: -22, life: 2.4, fade: 2.4, size: 2.9, grow: 2.2,
      color: [0.42, 0.66, 0.95],
    });
  }
}

export function emitScoopSpray(parts, st, dt) {
  const n = Math.ceil(dt * 200);
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    parts.spawn({
      x: st.x + Math.cos(st.heading) * side * 3,
      y: st.y - 2, z: st.z + Math.sin(st.heading) * side * 3,
      vx: Math.cos(st.heading) * side * 14 - Math.sin(st.heading) * 18,
      vy: 7 + hash2(i, st.time * 50) * 9,
      vz: Math.sin(st.heading) * side * 14 + Math.cos(st.heading) * 18,
      grav: -26, life: 0.9, fade: 0.9, size: 2.1, grow: 2.6,
      color: [0.85, 0.92, 0.98],
    });
  }
}

export function emitTouchdownDust(parts, st) {
  for (let i = 0; i < 40; i++) {
    const a = hash2(i, st.time) * Math.PI * 2;
    parts.spawn({
      x: st.x + Math.cos(a) * 5, y: st.y - 1, z: st.z + Math.sin(a) * 5,
      vx: Math.cos(a) * 16, vy: 4 + hash2(i, 2) * 6, vz: Math.sin(a) * 16,
      grav: -4, life: 1.4, fade: 1.4, size: 3.6, grow: 6,
      color: [0.78, 0.70, 0.56],
    });
  }
}
