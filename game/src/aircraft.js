// The bomber herself: a twin-engine amphibian with a boat hull,
// high gull wing, wingtip floats, red-and-cream fire-service livery
// and spinning three-blade props. Built from boxes and cylinders
// in local space: nose toward -z, wings along x, up is +y.
import { Geo } from './render.js';
import { COLORS } from './config.js';

const RED = COLORS.hullRed, CREAM = COLORS.hullCream;
const YELLOW = COLORS.wingYellow, DARK = COLORS.darkMetal;

export function buildAircraftGeo() {
  const g = new Geo();
  // Boat hull: stepped planing bottom, tapered tail cone.
  g.box(0, 0, 1.5, 3.4, 3.2, 13, RED);
  g.box(0, -1.5, 0.5, 2.6, 1.4, 10, [0.55, 0.10, 0.08]);
  g.box(0, 0.5, 9.5, 2.2, 2.4, 6, CREAM);
  g.box(0, 1.0, 14.5, 1.1, 1.5, 5, CREAM);
  g.box(0, 0.2, -5.8, 2.9, 2.7, 2.6, RED);                    // bow
  // Cream cheatline and water-tank doors under the hull.
  g.box(0, 0.9, 1.0, 3.55, 0.8, 12.4, CREAM);
  g.box(0, -2.25, 1.5, 2.2, 0.35, 6.5, DARK);
  // Cockpit glazing with cream frames, wrapped around the nose.
  g.box(0, 1.9, -3.4, 3.0, 1.7, 3.6, COLORS.canopy);
  g.box(0, 2.85, -3.2, 3.2, 0.45, 3.9, CREAM);
  g.box(-1.62, 1.9, -3.4, 0.18, 1.5, 3.2, COLORS.canopy);
  g.box(1.62, 1.9, -3.4, 0.18, 1.5, 3.2, COLORS.canopy);
  // High gull wing: centre section raised, outer panels drooping.
  g.box(0, 3.6, 0.6, 9, 0.65, 4.6, YELLOW);
  g.box(-8.6, 3.25, 0.6, 9.5, 0.55, 4.2, YELLOW);
  g.box(8.6, 3.25, 0.6, 9.5, 0.55, 4.2, YELLOW);
  g.box(-13.6, 3.1, 0.6, 1.6, 0.6, 4.0, RED);                // wingtips
  g.box(13.6, 3.1, 0.6, 1.6, 0.6, 4.0, RED);
  g.box(0, 3.15, 0.6, 3.2, 0.9, 4.8, RED);                    // centre fairing
  // Aileron hinge lines and walkway strips on the wing.
  g.box(-9, 3.56, 2.2, 8.6, 0.1, 0.35, DARK);
  g.box(9, 3.56, 2.2, 8.6, 0.1, 0.35, DARK);
  // Twin engine nacelles with cowlings, exhausts and spinners.
  for (const sx of [-5.4, 5.4]) {
    g.cylinder(sx, 3.5, -0.6, 1.55, 6.4, RED, 12);
    g.cylinder(sx, 3.5, -3.9, 1.35, 0.7, DARK, 12);
    g.box(sx, 4.9, -0.4, 1.7, 0.7, 4.6, CREAM);
    g.box(sx + Math.sign(sx) * 1.5, 2.7, 1.6, 0.5, 0.5, 2.6, DARK);
  }
  // Tail: tall fin with rudder stripe, stabiliser with red tips.
  g.box(0, 4.4, 15.8, 0.55, 6.4, 4.4, RED);
  g.box(0, 5.6, 17.4, 0.62, 4.2, 1.1, CREAM);
  g.box(0, 1.9, 16.2, 10.5, 0.5, 3.0, YELLOW);
  g.box(-5.6, 1.9, 16.2, 1.4, 0.55, 2.8, RED);
  g.box(5.6, 1.9, 16.2, 1.4, 0.55, 2.8, RED);
  // Wingtip floats on struts — she is an amphibian, after all.
  for (const sx of [-10.5, 10.5]) {
    g.box(sx, 1.2, 0.6, 0.35, 3.6, 0.35, DARK);
    g.box(sx, -0.8, 0.6, 1.1, 1.1, 5.2, RED);
    g.box(sx, -1.5, 0.2, 0.8, 0.5, 3.6, [0.55, 0.10, 0.08]);
  }
  // Scoop probes under the hull, aerial mast and nav lights.
  g.box(-0.8, -2.7, -1.5, 0.4, 0.9, 1.6, DARK);
  g.box(0.8, -2.7, -1.5, 0.4, 0.9, 1.6, DARK);
  g.box(0, 3.6, -1.8, 0.16, 1.6, 0.16, DARK);
  g.box(-14.5, 3.1, 0.6, 0.5, 0.5, 0.5, [0.9, 0.1, 0.1]);
  g.box(14.5, 3.1, 0.6, 0.5, 0.5, 0.5, [0.1, 0.9, 0.3]);
  g.box(0, 7.8, 15.8, 0.45, 0.45, 0.45, [1, 0.95, 0.8]);
  return g;
}

// One three-blade propeller, spun by the caller around z.
export function buildPropGeo() {
  const g = new Geo();
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    const dx = Math.cos(a), dy = Math.sin(a);
    const tip = [dx * 3.5, dy * 3.5, 0];
    const side = [-dy * 0.42, dx * 0.42, 0];
    g.quad([side[0], side[1], 0], [-side[0], -side[1], 0],
           [tip[0] - side[0] * 0.5, tip[1] - side[1] * 0.5, 0],
           [tip[0] + side[0] * 0.5, tip[1] + side[1] * 0.5, 0], DARK);
    g.quad([tip[0] * 0.82 + side[0] * 0.55, tip[1] * 0.82 + side[1] * 0.55, 0.02],
           [tip[0] * 0.82 - side[0] * 0.55, tip[1] * 0.82 - side[1] * 0.55, 0.02],
           [tip[0] - side[0] * 0.5, tip[1] - side[1] * 0.5, 0.02],
           [tip[0] + side[0] * 0.5, tip[1] + side[1] * 0.5, 0.02], YELLOW);
  }
  g.cylinder(0, 0, 0, 0.55, 1.1, CREAM, 10);
  return g;
}

// Soft elliptical shadow blob that grounds the aircraft visually.
export function buildShadowGeo() {
  const g = new Geo();
  const seg = 20;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    g.tri([0, 0, 0],
      [Math.cos(a0) * 15, 0, Math.sin(a0) * 9],
      [Math.cos(a1) * 15, 0, Math.sin(a1) * 9], [0.05, 0.06, 0.05]);
  }
  return g;
}

// Cockpit interior for the pilot view: glareshield, panel posts,
// window frames and the nose ahead — instruments are drawn by hud.js.
export function buildCockpitGeo() {
  const g = new Geo();
  const panel = [0.13, 0.15, 0.18], trim = [0.55, 0.16, 0.12];
  g.box(0, -3.4, -5.2, 4.6, 1.2, 0.5, panel);                // instrument panel
  g.box(0, -2.75, -5.3, 4.8, 0.26, 0.9, trim);               // glareshield lip
  g.box(-2.9, 0.4, -5.6, 0.15, 6.2, 0.3, panel);             // A-pillars
  g.box(2.9, 0.4, -5.6, 0.15, 6.2, 0.3, panel);
  g.box(0, 3.6, -5.6, 6.0, 0.2, 0.3, panel);                  // top frame
  g.box(0, 0.5, -5.62, 0.11, 5.8, 0.2, panel);                // centre post
  g.box(0, -2.7, -8.8, 2.7, 1.5, 4.6, RED);                   // nose ahead
  g.box(0, -1.9, -8.8, 2.75, 0.35, 4.6, CREAM);
  for (const sx of [-5.4, 5.4]) {                             // nacelles in view
    g.cylinder(sx, -1.5, -5.6, 1.4, 5.0, RED, 12);
    g.box(sx, -0.15, -5.4, 1.5, 0.5, 3.8, CREAM);
  }
  return g;
}
