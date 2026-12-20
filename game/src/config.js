// Ember Drop — world constants, palette and tuning in one place.
export const WORLD = {
  size: 5200,            // terrain spans -size/2 .. size/2 on x and z
  lake: { x: -1150, z: 620, r: 980, level: 2 },
  strip: { x: 420, z: 1180, heading: 0, length: 640, width: 46 },
  village: { x: 1180, z: -420 },
  tower: { x: -260, z: -1480 },
};
export const PLANE = {
  stallSpeed: 34,        // m/s, below this the wing lets go
  cruiseSpeed: 78,
  maxSpeed: 118,
  maxThrottle: 1,
  fuelBurn: 0.55,        // percent per second at full throttle
  tankCapacity: 100,     // water, percent
  scoopRate: 34,         // percent per second while skimming the lake
  dropRate: 34,
};
export const SKY = {
  zenith: [0.16, 0.38, 0.72],
  horizon: [0.98, 0.78, 0.52],
  sunDir: [-0.55, 0.42, -0.72],
  fog: [0.86, 0.70, 0.52],
  fogNear: 1100,
  fogFar: 4800,
};
export const COLORS = {
  hullRed: [0.82, 0.16, 0.10],
  hullCream: [0.96, 0.92, 0.82],
  wingYellow: [0.98, 0.72, 0.12],
  darkMetal: [0.16, 0.18, 0.22],
  canopy: [0.10, 0.28, 0.42],
  ringGold: [1.0, 0.78, 0.16],
  ringNext: [0.25, 0.95, 0.55],
};
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
// Deterministic hash noise so terrain, trees and shots agree every load.
export function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
export function valueNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm(x, z) {
  return valueNoise(x, z) * 0.55 + valueNoise(x * 2.13, z * 2.13) * 0.3
       + valueNoise(x * 4.7, z * 4.7) * 0.15;
}
