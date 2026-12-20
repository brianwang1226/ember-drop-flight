// Three sorties with different goals over one valley: douse the
// fires, rescue a ridge crew through beacon rings, then a timed
// ember run home. Fuel, water and hull make each sortie a decision.
import { WORLD, clamp } from './config.js';
import { FIRE_SITES, terrainHeight } from './terrain.js';

export const SORTIES = [
  {
    id: 'douse', name: 'Sortie 1 — Scoop & Douse',
    brief: 'Skim the lake with probes down (hold S or right mouse) to fill the tank, then drop on all three fire fronts. Land back on the strip.',
  },
  {
    id: 'rescue', name: 'Sortie 2 — Ridge Rescue',
    brief: 'A lookout crew is cut off by smoke. Fly the gold beacon rings to the tower, drop supplies inside the green ring, then bring her home.',
  },
  {
    id: 'ember', name: 'Sortie 3 — Ember Run',
    brief: 'Thread every ring on the ember line against the clock and land on the strip. Heat near the fires eats the hull — give them room.',
  },
];

function ring(x, z, alt, r = 46) {
  return { x, z, y: terrainHeight(x, z) + alt, r, passed: false };
}

export function newMission(index = 0) {
  const fires = FIRE_SITES.map(f => ({ ...f, strength: 100, out: false }));
  let rings = [];
  if (index === 1) {
    rings = [ring(60, 420, 170), ring(-240, -240, 230), ring(-420, -900, 300),
             ring(WORLD.tower.x, WORLD.tower.z + 190, 210, 58)];
  } else if (index === 2) {
    rings = [ring(420, 300, 150), ring(900, -120, 210), ring(560, -620, 260),
             ring(-60, -980, 320), ring(-760, -760, 260), ring(-1080, 40, 190),
             ring(-420, 760, 150), ring(240, 1080, 120)];
  }
  return {
    index, fires, rings, ringAt: 0, suppliesDropped: false,
    score: 0, elapsed: 0, done: false, failed: false, note: '',
    waterOnTarget: 0,
  };
}

export function objectiveText(m, st) {
  if (m.done) return 'Sortie complete — press N for the next sortie';
  if (m.index === 0) {
    const lit = m.fires.filter(f => !f.out);
    if (!lit.length) return 'All fires out — land on the strip to finish';
    if (st.water < 25) return 'Fill the tank: skim the lake low, hold S';
    return 'Drop on the ' + lit[0].name + ' — ' + lit.length + ' fire' + (lit.length > 1 ? 's' : '') + ' still burning';
  }
  if (m.index === 1) {
    if (m.ringAt < m.rings.length) return 'Fly through beacon ring ' + (m.ringAt + 1) + ' of ' + m.rings.length;
    if (!m.suppliesDropped) return 'Drop supplies (B) over the lookout tower';
    return 'Supplies away — land on the strip';
  }
  if (m.ringAt < m.rings.length) return 'Ember ring ' + (m.ringAt + 1) + ' of ' + m.rings.length + ' — clock running';
  return 'All rings threaded — land on the strip';
}

// Where the guidance arrow points: next ring, nearest lit fire,
// the lake when the tank is dry, else home.
export function guidanceTarget(m, st) {
  if (m.index === 0) {
    const lit = m.fires.filter(f => !f.out);
    if (lit.length && st.water >= 25) {
      lit.sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z));
      return lit[0];
    }
    if (lit.length) return { x: WORLD.lake.x, z: WORLD.lake.z, y: 30, name: 'Lake' };
    return { x: WORLD.strip.x, z: WORLD.strip.z, y: 40, name: 'Strip' };
  }
  if (m.ringAt < m.rings.length) return m.rings[m.ringAt];
  if (m.index === 1 && !m.suppliesDropped)
    return { x: WORLD.tower.x, z: WORLD.tower.z, y: terrainHeight(WORLD.tower.x, WORLD.tower.z) + 120, name: 'Tower' };
  return { x: WORLD.strip.x, z: WORLD.strip.z, y: 40, name: 'Strip' };
}

export function stepMission(m, st, dt, events) {
  if (m.done) return;
  m.elapsed += dt;
  // Water falling on a fire front weakens it; a full tank on target
  // puts one out, a glancing drop only knocks it back.
  if (st.dropping) {
    for (const f of m.fires) {
      if (f.out) continue;
      const d = Math.hypot(st.x - f.x, st.z - f.z);
      const heightAbove = st.y - f.y;
      if (d < f.r + 60 && heightAbove > 0 && heightAbove < 340) {
        const bite = clamp(1 - d / (f.r + 60), 0.15, 1) * 62 * dt;
        f.strength -= bite;
        m.waterOnTarget += bite;
        if (f.strength <= 0) {
          f.strength = 0; f.out = true; m.score += 1000;
          events.push({ type: 'fireOut', fire: f });
        }
      }
    }
  }
  if (st.dropHeld) {
    if (m.index === 1 && m.ringAt >= m.rings.length && !m.suppliesDropped) {
      const d = Math.hypot(st.x - WORLD.tower.x, st.z - WORLD.tower.z);
      if (d < 240) {
        m.suppliesDropped = true; m.score += 800;
        events.push({ type: 'supplies' });
      }
    }
  }
  // Heat damage: lingering low over a lit fire cooks the hull.
  for (const f of m.fires) {
    if (f.out) continue;
    const d = Math.hypot(st.x - f.x, st.z - f.z);
    if (d < f.r && st.y - f.y < 130 && st.airborne) {
      st.hull -= dt * 4.5;
      st.shake = Math.max(st.shake, 0.45);
      if (st.hull <= 0) { st.crashed = true; st.message = 'Heat damage — forced down'; }
    }
  }
  // Rings count when the aircraft passes through the hoop plane
  // near its centre — generous, but you must actually thread it.
  const r = m.rings[m.ringAt];
  if (r && st.airborne) {
    const d = Math.hypot(st.x - r.x, st.y - r.y, st.z - r.z);
    if (d < r.r) {
      r.passed = true; m.ringAt++; m.score += 350;
      events.push({ type: 'ring', at: m.ringAt, of: m.rings.length });
    }
  }
  // Finish: objectives met and parked on the strip.
  const objectivesMet =
    (m.index === 0 && m.fires.every(f => f.out)) ||
    (m.index === 1 && m.ringAt >= m.rings.length && m.suppliesDropped) ||
    (m.index === 2 && m.ringAt >= m.rings.length);
  if (objectivesMet && st.onGround && !st.crashed && st.speed < 4 &&
      Math.abs(st.x - WORLD.strip.x) < 120 && Math.abs(st.z - WORLD.strip.z) < 380) {
    m.done = true;
    const timeBonus = Math.max(0, 900 - Math.floor(m.elapsed) * 2);
    const hullBonus = Math.floor(st.hull) * 4;
    m.score += 600 + timeBonus + hullBonus;
    m.note = 'Score ' + m.score + ' (time +' + timeBonus + ', hull +' + hullBonus + ')';
    events.push({ type: 'complete' });
  }
  if (st.crashed) { m.failed = true; }
}
