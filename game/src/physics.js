// Arcade flight model for a twin-engine amphibious water bomber.
// Pure state stepping with no DOM, so the same code flies the game,
// stages the screenshots and runs the Node autopilot test.
import { PLANE, WORLD, clamp, wrapAngle } from './config.js';
import { terrainHeight, isWater, onStrip, surfaceHeight } from './terrain.js';

export function newFlightState() {
  const s = WORLD.strip;
  return {
    x: s.x, y: surfaceHeight(s.x, s.z + 250) + 1.6, z: s.z + 250,
    heading: 0, pitch: 0, roll: 0,       // radians; heading 0 = north
    speed: 0, vy: 0, throttle: 0,
    fuel: 100, water: 0, hull: 100,
    airborne: false, onGround: true, scooping: false, dropping: false,
    stalled: false, crashed: false, landed: false, gearDown: true,
    propAngle: 0, time: 0, distance: 0, drops: 0, scoops: 0,
    shake: 0, lastTouchSink: 0, message: '',
  };
}

// controls: {pitch:-1..1, roll:-1..1, throttleDelta, drop, scoopHeld}
export function stepFlight(st, ctl, dt) {
  if (st.crashed) { st.propAngle += dt * 2; return st; }
  st.time += dt;
  if (st.fuel <= 0) st.throttle = 0;
  else st.throttle = clamp(st.throttle + (ctl.throttleDelta || 0) * dt, 0, PLANE.maxThrottle);
  st.fuel = Math.max(0, st.fuel - st.throttle * PLANE.fuelBurn * dt);

  const authority = clamp(st.speed / 55, 0.25, 1.15);
  const targetRoll = (ctl.roll || 0) * 1.05;
  st.roll += (targetRoll - st.roll) * Math.min(1, dt * 3.2);
  const pitchRate = (ctl.pitch || 0) * 0.62 * authority;
  st.pitch = clamp(st.pitch + pitchRate * dt, -0.85, 0.75);
  if (!ctl.pitch) st.pitch += (0 - st.pitch) * Math.min(1, dt * 0.55);

  // Coordinated turn: bank makes heading, speed sets the radius.
  if (st.airborne) {
    const turn = Math.tan(clamp(st.roll, -1.1, 1.1)) * 9.81 / Math.max(st.speed, 30);
    st.heading = wrapAngle(st.heading + turn * dt * 1.55);
  } else if (st.speed > 4) {
    st.heading = wrapAngle(st.heading + (ctl.roll || 0) * dt * 0.35);
  }

  // Thrust, drag and gravity along the flight path: dive to gain
  // speed, climb and the bomber bleeds it — throttle discipline.
  const thrust = st.throttle * 29;
  const drag = 0.0032 * st.speed * st.speed + (st.scooping ? 7 : 0);
  const grav = -Math.sin(st.pitch) * 17;
  st.speed = clamp(st.speed + (thrust - drag + grav) * dt, 0, PLANE.maxSpeed + 25);
  st.stalled = st.airborne && st.speed < PLANE.stallSpeed;
  if (st.stalled) st.pitch = clamp(st.pitch - dt * 0.9, -0.9, 0.75);

  const liftSink = st.stalled ? -13 : 0;
  st.vy = Math.sin(st.pitch) * st.speed * 0.66 + liftSink;
  if (!st.airborne) st.vy = Math.min(st.vy, 0);

  const fx = Math.sin(st.heading), fz = -Math.cos(st.heading);
  const horiz = Math.cos(st.pitch) * st.speed;
  st.x += fx * horiz * dt;
  st.z += fz * horiz * dt;
  st.y += st.vy * dt;
  st.distance += st.speed * dt;
  st.propAngle += dt * (4 + st.throttle * 55);

  // World rim: gentle push back so a sortie never leaves the valley.
  const rim = 2450;
  if (Math.abs(st.x) > rim) st.x = Math.sign(st.x) * rim;
  if (Math.abs(st.z) > rim) st.z = Math.sign(st.z) * rim;
  st.y = Math.min(st.y, 1250);

  const ground = surfaceHeight(st.x, st.z);
  const overWater = isWater(st.x, st.z);
  const clearance = st.y - ground;

  // Scooping: skim the lake low and fast with the probes down and
  // the tank fills — but drag bites and a dip too deep hurts.
  st.scooping = false;
  if (overWater && ctl.scoopHeld && st.water < 100 &&
      clearance < 12 && st.speed > 42 && Math.abs(st.roll) < 0.35) {
    st.scooping = true;
    st.water = Math.min(100, st.water + PLANE.scoopRate * dt);
    if (st.water >= 100 && !st._scoopCounted) { st.scoops++; st._scoopCounted = true; }
    st.shake = Math.max(st.shake, 0.35);
  }
  if (st.water < 60) st._scoopCounted = false;

  // Dropping water: the load leaves as a sheet under the hull.
  // dropHeld is separate so a supply drop works on an empty tank.
  st.dropHeld = !!ctl.drop && st.airborne;
  st.dropping = false;
  if (ctl.drop && st.water > 0 && st.airborne) {
    if (!st._wasDropping) st.drops++;
    st.dropping = true;
    st.water = Math.max(0, st.water - PLANE.dropRate * dt);
  }
  st._wasDropping = st.dropping;

  if (!st.airborne && st.speed > 46 && st.pitch > 0.05 && clearance >= -0.5) {
    st.airborne = true; st.onGround = false; st.landed = false;
    st.message = 'Airborne';
  }

  if (clearance <= 1.6) {
    const sink = st.vy;
    const gentle = sink > -7 && Math.abs(st.roll) < 0.75 && st.pitch > -0.35;
    const strip = onStrip(st.x, st.z);
    if (st.airborne && !gentle) return crash(st, overWater ? 'Ditched too hard' : 'Hard impact');
    if (st.airborne && gentle && !overWater && !strip && terrainHeight(st.x, st.z) > 60 && st.speed > 30) {
      st.hull -= 26; st.shake = 1;
      if (st.hull <= 0) return crash(st, 'Broken up on rough ground');
      st.message = 'Rough ground — hull damaged';
    }
    st.y = ground + 1.6;
    if (st.airborne) {
      st.lastTouchSink = sink;
      st.airborne = false; st.onGround = true;
      st.landed = strip || overWater;
      st.message = strip ? 'Touchdown on the strip' : overWater ? 'On the water' : 'Down in the rough';
      if (sink < -4) { st.hull -= 10; st.shake = 0.8; }
    }
    st.pitch += (0 - st.pitch) * Math.min(1, dt * 4);
    st.roll += (0 - st.roll) * Math.min(1, dt * 4);
    if (st.throttle < 0.08) st.speed = Math.max(0, st.speed - dt * 14);
    // Refuel and repair while parked on the strip.
    if (strip && st.speed < 3) {
      st.fuel = Math.min(100, st.fuel + dt * 14);
      st.hull = Math.min(100, st.hull + dt * 9);
    }
  }
  st.shake = Math.max(0, st.shake - dt * 1.6);
  return st;
}

function crash(st, why) {
  st.crashed = true; st.airborne = false; st.speed = 0; st.throttle = 0;
  st.hull = Math.max(0, st.hull - 70);
  st.message = why;
  st.shake = 1.4;
  return st;
}

export function altitudeAgl(st) { return st.y - surfaceHeight(st.x, st.z); }
export function headingDeg(st) {
  return ((st.heading * 180 / Math.PI) % 360 + 360) % 360;
}
export function speedKnots(st) { return st.speed * 1.944; }
export function altitudeFeet(st) { return st.y * 3.281; }
