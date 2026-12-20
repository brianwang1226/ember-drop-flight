// Ember Drop — entry point. Wires the flight model, missions,
// renderer, HUD, input and sound into one sortie loop, and stages
// the deterministic ?shot= views used for the entry screenshots.
import { WORLD, COLORS, clamp, wrapAngle } from './config.js';
import { newFlightState, stepFlight } from './physics.js';
import { SORTIES, newMission, stepMission, objectiveText, guidanceTarget } from './missions.js';
import { Renderer, mat4Perspective, mat4LookAt, mat4Multiply, mat4Compose, mat4Identity } from './render.js';
import { buildTerrainGeo, buildWaterGeo, buildForestGeo, buildVillageGeo,
         buildTowerGeo, buildStripGeo, buildFireGeo, buildRingGeo } from './world.js';
import { buildAircraftGeo, buildPropGeo, buildShadowGeo, buildCockpitGeo } from './aircraft.js';
import { Particles, emitFireSmoke, emitWaterDrop, emitScoopSpray, emitTouchdownDust } from './effects.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { drawHud } from './hud.js';
import { stageShot } from './shots.js';
import { surfaceHeight } from './terrain.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const hudCtx = hudCanvas.getContext('2d');
const renderer = new Renderer(glCanvas);
const input = new Input(glCanvas);
const sound = new SoundEngine();

const mesh = {
  terrain: renderer.upload(buildTerrainGeo()),
  water: renderer.upload(buildWaterGeo()),
  forest: renderer.upload(buildForestGeo()),
  village: renderer.upload(buildVillageGeo()),
  tower: renderer.upload(buildTowerGeo()),
  strip: renderer.upload(buildStripGeo()),
  aircraft: renderer.upload(buildAircraftGeo()),
  prop: renderer.upload(buildPropGeo()),
  shadow: renderer.upload(buildShadowGeo()),
  cockpit: renderer.upload(buildCockpitGeo()),
};

let st = newFlightState();
let mission = newMission(0);
let mode = 'title';            // title | flying | paused | shot
let cameraMode = 'chase';      // chase | cockpit
let banner = '', bannerSub = '', bannerUntil = 0;
let messageAt = -10;
const particles = new Particles();
const camPos = [0, 200, 1600];
let camHeading = 0;

function showBanner(title, sub = '', seconds = 3.4) {
  banner = title; bannerSub = sub;
  bannerUntil = performance.now() / 1000 + seconds;
}
function startSortie(index) {
  st = newFlightState();
  mission = newMission(index);
  particles.list.length = 0;
  mode = 'flying';
  showBanner(SORTIES[index].name, SORTIES[index].brief, 5);
  messageAt = st.time;
}

// --- Screenshot staging (?shot=cover|cockpit|scoop|landing) ---
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) {
  const staged = stageShot(shotName, st, newMission, stepMission);
  mission = staged.mission;
  cameraMode = staged.camera;
  mode = 'shot';
  // Pre-roll smoke and spray so the still already breathes.
  for (let i = 0; i < 46; i++) {
    emitFireSmoke(particles, mission.fires, 0.13, i * 0.13);
    particles.step(0.13);
  }
  if (st.dropping) for (let i = 0; i < 10; i++) { emitWaterDrop(particles, st, 1 / 30); particles.step(1 / 30); }
  if (st.scooping) for (let i = 0; i < 9; i++) { emitScoopSpray(particles, st, 1 / 30); particles.step(1 / 30); }
  camHeading = st.heading;
  snapCamera();
}

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  for (const c of [glCanvas, hudCanvas]) {
    c.width = Math.floor(innerWidth * dpr);
    c.height = Math.floor(innerHeight * dpr);
  }
}
addEventListener('resize', resize);
resize();

function forwardVec() {
  return [Math.sin(st.heading) * Math.cos(st.pitch),
          Math.sin(st.pitch),
          -Math.cos(st.heading) * Math.cos(st.pitch)];
}
function snapCamera() {
  const f = forwardVec();
  if (cameraMode === 'cockpit') {
    camPos[0] = st.x + f[0] * 2; camPos[1] = st.y + 2.6; camPos[2] = st.z + f[2] * 2;
  } else {
    camPos[0] = st.x - f[0] * 46;
    camPos[1] = st.y + 13;
    camPos[2] = st.z - f[2] * 46;
  }
  camHeading = st.heading;
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'ring') { sound.ring(); showBanner('Ring ' + e.at + ' of ' + e.of, '', 1.8); }
    if (e.type === 'fireOut') { sound.fireOut(); showBanner(e.fire.name + ' is out', 'Steam and ash — one front down', 3); }
    if (e.type === 'supplies') { sound.fireOut(); showBanner('Supplies delivered', 'The tower crew waves — head home', 3); }
    if (e.type === 'complete') sound.fireOut();
  }
}

let last = performance.now();
let wasAirborne = false, alarmAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;

  // --- Mode keys ---
  if (input.takePressed('Enter') && mode === 'title') { sound.ensure(); startSortie(mission.index); }
  if (input.takePressed('KeyP') && (mode === 'flying' || mode === 'paused'))
    mode = mode === 'paused' ? 'flying' : 'paused';
  if (input.takePressed('KeyC')) { cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase'; snapCamera(); }
  if (input.takePressed('KeyR') && mode !== 'shot') { sound.ensure(); startSortie(mission.index); }
  if (input.takePressed('KeyN') && mission.done) startSortie((mission.index + 1) % SORTIES.length);
  if (input.takePressed('KeyM')) sound.toggleMute();
  for (let i = 0; i < 3; i++)
    if (input.takePressed('Digit' + (i + 1)) && mode !== 'shot') { sound.ensure(); startSortie(i); }
  if (mode === 'title' && (input.keys.size > 0)) sound.ensure();

  if (mode === 'flying' && dt > 0) {
    const events = [];
    const ctl = input.read(dt);
    const prevMessage = st.message;
    stepFlight(st, ctl, dt);
    stepMission(mission, st, dt, events);
    handleEvents(events);
    if (st.message !== prevMessage) messageAt = st.time;
    if (wasAirborne && !st.airborne && !st.crashed) {
      sound.thump(); emitTouchdownDust(particles, st);
    }
    wasAirborne = st.airborne;
    emitFireSmoke(particles, mission.fires, dt, st.time);
    if (st.dropping) emitWaterDrop(particles, st, dt);
    if (st.scooping) emitScoopSpray(particles, st, dt);
    particles.step(dt);
    sound.update(st);
    if ((st.stalled || st.fuel < 12) && st.airborne && now - alarmAt > 1400) {
      alarmAt = now; sound.alarm();
    }
  }
  if (mode === 'title') {
    // Slow orbit around the parked bomber behind the title.
    const t = now / 1000 * 0.07;
    st.heading = 0.5;
    camPos[0] = st.x + Math.sin(t) * 58;
    camPos[1] = st.y + 15;
    camPos[2] = st.z + Math.cos(t) * 58;
    emitFireSmoke(particles, mission.fires, dt, now / 1000);
    particles.step(dt);
  }
  render(now / 1000);
}

function render(t) {
  const W = glCanvas.width, H = glCanvas.height;
  const shakeAmp = st.shake * 0.5;
  const shake = [Math.sin(t * 61) * shakeAmp, Math.cos(t * 53) * shakeAmp, 0];

  // --- Camera ---
  let eye, center, up = [0, 1, 0];
  const f = forwardVec();
  if (mode === 'title') {
    eye = camPos; center = [st.x, st.y + 3, st.z];
  } else if (cameraMode === 'cockpit') {
    eye = [st.x + f[0] * 1.5, st.y + 2.7, st.z + f[2] * 1.5];
    center = [eye[0] + f[0] * 100, eye[1] + f[1] * 100, eye[2] + f[2] * 100];
    up = [Math.sin(st.roll) * Math.cos(st.heading), Math.cos(st.roll),
          Math.sin(st.roll) * Math.sin(st.heading)];
    camPos[0] = eye[0]; camPos[1] = eye[1]; camPos[2] = eye[2];
  } else {
    camHeading += wrapAngle(st.heading - camHeading) * (mode === 'shot' ? 1 : 0.045);
    const back = 50, lift = 14.5, side = 13;
    const want = [st.x - Math.sin(camHeading) * back + Math.cos(camHeading) * side,
                  st.y + lift - st.pitch * 16,
                  st.z + Math.cos(camHeading) * back + Math.sin(camHeading) * side];
    const k = mode === 'shot' ? 1 : 0.14;
    camPos[0] += (want[0] - camPos[0]) * k;
    camPos[1] += (want[1] - camPos[1]) * k;
    camPos[2] += (want[2] - camPos[2]) * k;
    const floorY = surfaceHeight(camPos[0], camPos[2]) + 4;
    if (camPos[1] < floorY) camPos[1] = floorY;
    eye = [camPos[0] + shake[0], camPos[1] + shake[1], camPos[2]];
    center = [st.x + f[0] * 42, st.y + 2.5 + f[1] * 20, st.z + f[2] * 42];
  }

  const proj = mat4Perspective(1.08, W / H, 0.5, 9000);
  const view = mat4LookAt(eye, center, up);
  const viewProj = mat4Multiply(proj, view);
  renderer.begin(W, H, eye);

  renderer.draw(mesh.terrain, viewProj);
  renderer.draw(mesh.water, viewProj, mat4Identity(), 0.92);
  renderer.draw(mesh.forest, viewProj);
  renderer.draw(mesh.village, viewProj);
  renderer.draw(mesh.tower, viewProj);
  renderer.draw(mesh.strip, viewProj);

  // Fire fronts flicker; a doused front leaves only wet ash.
  for (const fire of mission.fires) {
    if (fire.out) continue;
    const flicker = 0.5 + 0.5 * Math.sin(t * 9 + fire.x);
    const geo = buildFireGeo(fire, mode === 'shot' ? 0.7 : flicker, fire.strength);
    renderer.draw(renderer.upload(geo), viewProj, mat4Identity(), 0.94);
  }
  // Beacon rings: next one green and spinning, the rest gold.
  mission.rings.forEach((ring, i) => {
    if (ring.passed) return;
    const isNext = i === mission.ringAt;
    const color = isNext ? COLORS.ringNext : COLORS.ringGold;
    const geo = buildRingGeo(ring, color, mode === 'shot' ? 0.6 : t * (isNext ? 1.4 : 0.3));
    renderer.draw(renderer.upload(geo), viewProj, mat4Identity(), isNext ? 1 : 0.75);
  });

  // Aircraft, props and ground shadow.
  const planeModel = mat4Compose(st.x, st.y, st.z, -st.heading, st.pitch, -st.roll);
  if (cameraMode !== 'cockpit' || mode === 'title') {
    renderer.draw(mesh.aircraft, viewProj, planeModel);
    for (const sx of [-5.4, 5.4]) {
      const propModel = mat4Multiply(planeModel,
        mat4Compose(sx, 3.5, -4.5, 0, 0, st.propAngle + (sx > 0 ? 1.1 : 0)));
      renderer.draw(mesh.prop, viewProj, propModel);
    }
  } else {
    const cockpitModel = mat4Multiply(
      mat4Compose(eye[0], eye[1] - 2.7, eye[2], -st.heading, st.pitch, -st.roll),
      mat4Identity());
    renderer.draw(mesh.cockpit, viewProj, cockpitModel);
    // No prop blades in the pilot view: at arm's length a blade
    // fills the windscreen; the nacelle tops already read as engines.
  }
  const groundY = surfaceHeight(st.x, st.z);
  const shadowAlpha = clamp(0.42 - (st.y - groundY) / 700, 0.05, 0.42);
  renderer.draw(mesh.shadow, viewProj,
    mat4Compose(st.x, groundY + 0.7, st.z, -st.heading, 0, 0), shadowAlpha);

  // Particles, billboarded toward the camera.
  const camRight = norm([view[0], view[4], view[8]]);
  const camUp = norm([view[1], view[5], view[9]]);
  if (particles.list.length)
    renderer.draw(renderer.upload(particles.buildGeo(camRight, camUp)),
                  viewProj, mat4Identity(), 0.38);

  // --- HUD ---
  const target = guidanceTarget(mission, st);
  const heat = mission.fires.some(fire => !fire.out &&
    Math.hypot(st.x - fire.x, st.z - fire.z) < fire.r && st.y - fire.y < 130 && st.airborne);
  drawHud(hudCtx, W, H, st, mission, {
    mode: mode === 'shot' ? 'flying' : mode,
    cockpit: cameraMode === 'cockpit',
    objective: objectiveText(mission, st),
    target, heatWarning: heat,
    banner: t < bannerUntil ? banner : '',
    bannerSub: t < bannerUntil ? bannerSub : '',
    messageAge: st.time - messageAt,
    frozen: mode === 'shot',
  });
  if (mode === 'shot') window.__emberReady = true;
}
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

requestAnimationFrame(frame);
