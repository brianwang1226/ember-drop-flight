// Deterministic screenshot staging. Each shot places the bomber,
// then flies her with a small autopilot through the real flight
// model — the screenshots are genuine gameplay, never posed stills.
import { clamp, wrapAngle, WORLD } from './config.js';
import { stepFlight } from './physics.js';
import { terrainHeight, surfaceHeight, isWater, onStrip } from './terrain.js';

// Proportional autopilot: steer to a heading, altitude and speed.
export function autopilot(st, target, dt) {
  const wantHeading = target.heading !== undefined
    ? target.heading
    : Math.atan2(target.x - st.x, -(target.z - st.z));
  const headErr = wrapAngle(wantHeading - st.heading);
  const roll = clamp(headErr * 1.5, -0.65, 0.65);
  // Gentle altitude capture: ask for a modest climb/descent angle
  // proportional to the error, never a dive at the valley floor.
  let wantPitch = clamp((target.y - st.y) / 150, -0.42, 0.34);
  // Terrain guard: never dive at a hillside; skim only over the
  // lake (scooping) or the strip (landing).
  const clearance = st.y - surfaceHeight(st.x, st.z);
  if (clearance < 60 && !isWater(st.x, st.z) && !onStrip(st.x, st.z))
    wantPitch = Math.max(wantPitch, clearance < 25 ? 0.12 : -0.05);
  const pitch = clamp((wantPitch - st.pitch) * 3.2, -1, 1);
  const speedErr = (target.speed - st.speed) / 40;
  return {
    pitch, roll,
    throttleDelta: clamp(speedErr, -1, 1) * 1.2,
    drop: !!target.drop, scoopHeld: !!target.scoop,
  };
}

export function flyAutopilot(st, mission, target, seconds, stepMissionFn) {
  const dt = 1 / 60, events = [];
  for (let t = 0; t < seconds; t += dt) {
    stepFlight(st, autopilot(st, target, dt), dt);
    if (stepMissionFn) stepMissionFn(mission, st, dt, events);
  }
  return events;
}

function airborne(st, x, z, y, heading, speed, throttle = 0.78) {
  Object.assign(st, {
    x, z, y, heading, speed, throttle,
    pitch: 0.02, roll: 0, airborne: true, onGround: false,
    fuel: 82, hull: 96,
  });
  return st;
}

// Returns {sortie, camera, banner, bannerSub} for ?shot=<name>.
export function stageShot(name, st, makeMission, stepMissionFn) {
  if (name === 'cover') {
    // Chase view, tank sheet falling on the Pine Hollow fire,
    // lake glittering off the left wing, ridge beyond.
    const m = makeMission(0);
    airborne(st, 300, 60, terrainHeight(620, -760) + 255, 0.38, 73, 0.82);
    st.water = 92;
    flyAutopilot(st, m, { x: 620, z: -760, y: terrainHeight(620, -760) + 230, speed: 74 }, 1.6, stepMissionFn);
    flyAutopilot(st, m, { x: 620, z: -760, y: terrainHeight(620, -760) + 225, speed: 74, drop: true }, 0.75, stepMissionFn);
    st.dropping = true;
    return { mission: m, camera: 'chase', banner: '', bannerSub: '' };
  }
  if (name === 'cockpit') {
    // Pilot view threading the rescue beacons toward the tower,
    // instruments lit, gold ring centred in the windscreen.
    const m = makeMission(1);
    m.ringAt = 1;
    const ring = m.rings[1];
    airborne(st, ring.x + 70, ring.z + 330, ring.y + 4, 0, 70, 0.8);
    st.heading = Math.atan2(ring.x - st.x, -(ring.z - st.z));
    st.water = 45;
    flyAutopilot(st, m, { x: ring.x, z: ring.z, y: ring.y, speed: 70 }, 1.1, null);
    return { mission: m, camera: 'cockpit', banner: '', bannerSub: '' };
  }
  if (name === 'scoop') {
    // Skimming the lake with probes down, spray flying, tank filling.
    const m = makeMission(0);
    airborne(st, WORLD.lake.x + 120, WORLD.lake.z + 620, 8.5, 0.12, 59, 0.88);
    st.water = 34;
    flyAutopilot(st, m, { heading: 0.05, y: 7.5, speed: 60, scoop: true }, 2.6, stepMissionFn);
    st.scooping = true;
    return { mission: m, camera: 'chase', banner: '', bannerSub: '' };
  }
  // Landing: short final for the strip, fires out, home for tea.
  const m = makeMission(0);
  for (const f of m.fires) { f.out = true; f.strength = 0; }
  m.score = 3000;
  airborne(st, WORLD.strip.x + 18, WORLD.strip.z + 640, 132, 0, 50, 0.36);
  st.water = 6; st.fuel = 41;
  flyAutopilot(st, m, { x: WORLD.strip.x, z: WORLD.strip.z - 160, y: 66, speed: 48 }, 3.4, stepMissionFn);
  return { mission: m, camera: 'chase', banner: '', bannerSub: '' };
}
