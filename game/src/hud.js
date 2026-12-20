// HUD and lit instruments on a 2D overlay canvas: big ALT / SPD /
// HDG readouts, compass tape, artificial horizon, round gauges for
// throttle, fuel, water and hull, a valley minimap and banners.
import { WORLD, clamp } from './config.js';
import { headingDeg, speedKnots, altitudeFeet, altitudeAgl } from './physics.js';
import { FIRE_SITES } from './terrain.js';

const INK = '#f4f1e4', AMBER = '#ffb02e', GREEN = '#3ee08a', RED = '#ff5340';
const PANEL = 'rgba(10,16,24,0.72)';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,176,46,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function text(ctx, s, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

export function drawHud(ctx, W, H, st, mission, ui) {
  ctx.clearRect(0, 0, W, H);
  drawTopBar(ctx, W, st, mission);
  drawCompass(ctx, W, st, ui.target);
  drawObjective(ctx, W, ui.objective, mission);
  drawGauges(ctx, W, H, st);
  drawHorizon(ctx, W, H, st, ui.cockpit);
  drawMinimap(ctx, W, H, st, mission);
  drawWarnings(ctx, W, H, st, ui);
  if (ui.banner) drawBanner(ctx, W, H, ui.banner, ui.bannerSub);
  if (ui.mode === 'title') drawTitle(ctx, W, H, mission);
  if (ui.mode === 'paused') drawPaused(ctx, W, H);
  if (st.crashed) drawCrash(ctx, W, H, st);
  if (mission.done) drawComplete(ctx, W, H, mission);
}

function drawTopBar(ctx, W, st, mission) {
  const w = Math.min(640, W * 0.62), x = (W - w) / 2;
  panel(ctx, x, 14, w, 76);
  const cells = [
    ['ALT', Math.round(altitudeFeet(st)) + ' FT'],
    ['SPD', Math.round(speedKnots(st)) + ' KT'],
    ['HDG', String(Math.round(headingDeg(st))).padStart(3, '0') + '°'],
    ['AGL', Math.max(0, Math.round(altitudeAgl(st) * 3.281)) + ' FT'],
  ];
  cells.forEach(([label, value], i) => {
    const cx = x + w * (i + 0.5) / 4;
    text(ctx, label, cx, 34, 17, AMBER, 'center');
    text(ctx, value, cx, 66, 31, INK, 'center', 800);
  });
  panel(ctx, x, 94, w, 26, 8);
  text(ctx, 'SCORE ' + mission.score, x + 16, 108, 17, AMBER);
  const mm = Math.floor(mission.elapsed / 60), ss = Math.floor(mission.elapsed % 60);
  text(ctx, mm + ':' + String(ss).padStart(2, '0'), x + w - 16, 108, 17, INK, 'right');
}

function drawCompass(ctx, W, st, target) {
  const w = 420, x = (W - w) / 2, y = 128;
  panel(ctx, x, y, w, 34, 9);
  const hdg = headingDeg(st);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 3, w - 12, 28); ctx.clip();
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(hdg / 15) * 15 + d) % 360 + 360) % 360;
    const px = x + w / 2 + (d - (hdg % 15)) * 3.4;
    const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[deg];
    text(ctx, label || String(Math.round(deg / 10)).padStart(2, '0'), px, y + 18, label ? 19 : 15, label ? AMBER : INK, 'center');
  }
  ctx.restore();
  ctx.fillStyle = GREEN;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 8, y + 2); ctx.lineTo(x + w / 2 + 8, y + 2); ctx.lineTo(x + w / 2, y + 13);
  ctx.fill();
  if (target) {
    const bearing = Math.atan2(target.x - st.x, -(target.z - st.z));
    let rel = bearing - st.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const dist = Math.round(Math.hypot(target.x - st.x, target.z - st.z) / 100) / 10;
    const px = x + w / 2 + clamp(rel * 180 / Math.PI, -58, 58) * 3.4;
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(px, y + 27, 5, 0, Math.PI * 2); ctx.fill();
    text(ctx, '◆ ' + dist + ' km', x + w + 14, y + 18, 18, '#ffd23e');
  }
}

function drawObjective(ctx, W, objective, mission) {
  const w = Math.min(760, W * 0.8), x = (W - w) / 2;
  panel(ctx, x, 172, w, 44, 10);
  text(ctx, objective, W / 2, 195, 21, INK, 'center');
}

function gauge(ctx, cx, cy, r, frac, label, value, color) {
  ctx.fillStyle = 'rgba(8,12,18,0.88)';
  ctx.strokeStyle = 'rgba(244,241,228,0.75)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  ctx.strokeStyle = 'rgba(244,241,228,0.35)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r - 9, a0, a1); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx, cy, r - 9, a0, a0 + (a1 - a0) * clamp(frac, 0, 1)); ctx.stroke();
  const na = a0 + (a1 - a0) * clamp(frac, 0, 1);
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * (r - 16), cy + Math.sin(na) * (r - 16)); ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, label, cx, cy + r * 0.52, 15, AMBER, 'center');
  text(ctx, value, cx, cy - r * 0.42, 19, INK, 'center', 800);
}

function drawGauges(ctx, W, H, st) {
  const y = H - 86, r = 62;
  panel(ctx, 16, H - 164, 292, 148, 14);
  gauge(ctx, 92, y, r, st.throttle, 'THROTTLE', Math.round(st.throttle * 100) + '%', AMBER);
  gauge(ctx, 232, y, r, st.fuel / 100, 'FUEL', Math.round(st.fuel) + '%',
        st.fuel < 18 ? RED : GREEN);
  panel(ctx, W - 308, H - 164, 292, 148, 14);
  gauge(ctx, W - 232, y, r, st.water / 100, 'WATER', Math.round(st.water) + '%',
        '#4db2ff');
  gauge(ctx, W - 92, y, r, st.hull / 100, 'HULL', Math.round(st.hull) + '%',
        st.hull < 35 ? RED : GREEN);
  if (st.scooping) text(ctx, 'SCOOPING', W - 232, H - 182, 20, '#4db2ff', 'center', 800);
  if (st.dropping) text(ctx, 'DROPPING', W - 232, H - 182, 20, '#ffd23e', 'center', 800);
}

function drawHorizon(ctx, W, H, st, cockpit) {
  const cx = W / 2, cy = H - 92, r = cockpit ? 74 : 60;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-st.roll);
  const pitchPx = clamp(st.pitch, -0.8, 0.8) * r * 1.15;
  ctx.fillStyle = '#2e6db4'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a34'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = INK; ctx.fillRect(-r * 1.6, pitchPx - 1.6, r * 3.2, 3.2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(244,241,228,0.85)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol over the moving horizon.
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + 9);
  ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  text(ctx, 'ATTITUDE', cx, cy + r + 17, 14, AMBER, 'center');
}

function drawMinimap(ctx, W, H, st, mission) {
  const s = 168, x = W - s - 18, y = 16;
  panel(ctx, x, y, s, s, 12);
  const px = (wx) => x + (wx / 5200 + 0.5) * s;
  const pz = (wz) => y + (wz / 5200 + 0.5) * s;
  ctx.fillStyle = '#1d5f9e';
  ctx.beginPath(); ctx.arc(px(WORLD.lake.x), pz(WORLD.lake.z), WORLD.lake.r / 5200 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(px(WORLD.strip.x) - 2, pz(WORLD.strip.z) - 11, 4, 22);
  for (const f of mission.fires) {
    if (f.out) continue;
    ctx.fillStyle = '#ff6a1a';
    ctx.beginPath(); ctx.arc(px(f.x), pz(f.z), 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,106,26,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px(f.x), pz(f.z), 11, 0, Math.PI * 2); ctx.stroke();
  }
  const next = mission.rings[mission.ringAt];
  if (next) {
    ctx.strokeStyle = GREEN; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px(next.x), pz(next.z), 8, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save();
  ctx.translate(px(st.x), pz(st.z)); ctx.rotate(st.heading);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6.5, 8); ctx.lineTo(0, 4); ctx.lineTo(-6.5, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, 'VALLEY', x + s / 2, y + s + 15, 14, AMBER, 'center');
}

function drawWarnings(ctx, W, H, st, ui) {
  const warns = [];
  if (st.stalled) warns.push(['STALL — nose down, add power', RED]);
  if (st.fuel < 15 && st.airborne) warns.push(['LOW FUEL — land on the strip', RED]);
  if (st.hull < 35 && !st.crashed) warns.push(['HULL CRITICAL', RED]);
  if (ui.heatWarning) warns.push(['HEAT — climb away from the fire', AMBER]);
  warns.forEach(([s, c], i) => {
    const w = 520, x = (W - w) / 2, y = H * 0.30 + i * 52;
    if (Math.floor(performance.now() / 420) % 2 === 0 || ui.frozen) {
      panel(ctx, x, y, w, 44, 10);
      text(ctx, '⚠ ' + s, W / 2, y + 23, 22, c, 'center', 800);
    }
  });
  if (st.message && ui.messageAge < 3.2)
    text(ctx, st.message, W / 2, H - 196, 24, INK, 'center', 800);
}

function drawBanner(ctx, W, H, title, sub) {
  panel(ctx, W / 2 - 330, H * 0.36, 660, sub ? 118 : 82, 16);
  text(ctx, title, W / 2, H * 0.36 + 40, 38, '#ffd23e', 'center', 800);
  if (sub) text(ctx, sub, W / 2, H * 0.36 + 86, 21, INK, 'center');
}

function drawTitle(ctx, W, H, mission) {
  ctx.fillStyle = 'rgba(6,10,18,0.45)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'EMBER DROP', W / 2, H * 0.24, 84, '#ffd23e', 'center', 900);
  text(ctx, 'Wildfire water-bomber sorties over Pine Valley', W / 2, H * 0.24 + 58, 26, INK, 'center');
  const lines = [
    'Shift / Ctrl — throttle      Arrows or WASD — fly      Mouse drag — steer',
    'Hold S over the lake — scoop water      Space / B — drop',
    'C — chase / cockpit camera      P — pause      R — restart sortie',
    '1 / 2 / 3 — choose sortie      M — mute',
  ];
  lines.forEach((s, i) => text(ctx, s, W / 2, H * 0.46 + i * 38, 23, INK, 'center'));
  text(ctx, 'Press Enter to roll', W / 2, H * 0.46 + lines.length * 38 + 34, 30, GREEN, 'center', 800);
}

function drawPaused(ctx, W, H) {
  ctx.fillStyle = 'rgba(6,10,18,0.5)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H * 0.42, 64, INK, 'center', 900);
  text(ctx, 'P to resume · R to restart sortie', W / 2, H * 0.42 + 56, 24, INK, 'center');
}
function drawCrash(ctx, W, H, st) {
  panel(ctx, W / 2 - 350, H * 0.34, 700, 170, 16);
  text(ctx, 'DOWN', W / 2, H * 0.34 + 48, 52, RED, 'center', 900);
  text(ctx, st.message, W / 2, H * 0.34 + 102, 25, INK, 'center');
  text(ctx, 'Press R to fly the sortie again', W / 2, H * 0.34 + 140, 22, AMBER, 'center');
}
function drawComplete(ctx, W, H, mission) {
  panel(ctx, W / 2 - 370, H * 0.32, 740, 190, 16);
  text(ctx, 'SORTIE COMPLETE', W / 2, H * 0.32 + 50, 46, GREEN, 'center', 900);
  text(ctx, mission.note, W / 2, H * 0.32 + 106, 25, INK, 'center');
  text(ctx, 'Press N for the next sortie', W / 2, H * 0.32 + 148, 22, AMBER, 'center');
}
export { FIRE_SITES };
