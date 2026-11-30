// Deterministic screenshot scenes. Each one stages the real game — same world,
// same rules, same render — from a fixed seed, so a screenshot is a frame of a
// game that was really played forward, never a composed picture.
import { DAY_SECONDS, LIGHTHOUSE } from './config.js';
import { dayFraction } from './weather.js';

const SHOT_SEED = 1;

/** Put `state` into the named scene and play it forward a few fixed steps. */
export function stageShot(name, state) {
  const world = state.world;
  const p = state.player;
  // A stocked keeper, so the HUD reads as a game in progress, not a fresh start.
  state.inv = { wood: 6, oil: 2, rope: 2, scrap: 3, mussel: 2, meal: 1 };
  state.signal = 0;
  state.lamp.oil = 70;
  world.breakwaters = [];
  state.creatures.wreckers = [];
  state.creatures.eel.visible = false;
  state.eelPinned = false;
  state.screen = 'play';
  state.paused = false;

  if (name === 'night') {
    state.time = DAY_SECONDS * 0.75; // deep night
    state.day = 1;
    p.x = LIGHTHOUSE.x + 60; p.y = LIGHTHOUSE.y + 150;
    state.lamp.oil = 72;
    state.signal = 50;
    world.breakwaters = [{ x: 940, y: 1180, angle: 0.35 }];
    spawnWreckers(state, [
      [LIGHTHOUSE.x - 330, LIGHTHOUSE.y - 60],
      [LIGHTHOUSE.x + 300, LIGHTHOUSE.y + 120],
      [LIGHTHOUSE.x + 120, LIGHTHOUSE.y - 340],
    ]);
    state.weather.fog = 0.55; state.weather.rain = 0.2;
  } else if (name === 'storm') {
    state.time = DAY_SECONDS * 1.78; // storm night, second night
    state.day = 2;
    p.x = 1150; p.y = 1300; // wading the south shallows, eel circling
    p.wadeTime = 0;
    state.lamp.oil = 34;
    state.signal = 75;
    world.breakwaters = [{ x: 940, y: 1180, angle: 0.35 }, { x: 1200, y: 1245, angle: 0 }];
    spawnWreckers(state, [
      [LIGHTHOUSE.x - 300, LIGHTHOUSE.y + 40],
      [LIGHTHOUSE.x + 260, LIGHTHOUSE.y - 180],
      [LIGHTHOUSE.x - 120, LIGHTHOUSE.y + 300],
      [LIGHTHOUSE.x + 360, LIGHTHOUSE.y + 60],
      [p.x + 240, p.y - 120], // one wrecker already wading in on the keeper
    ]);
    state.weather.fog = 0.7; state.weather.rain = 0.8; state.weather.storm = true;
    state.eelPinned = true; // keep the eel in frame for the shot
    state.creatures.eel.visible = true;
    state.creatures.eel.strikeCooldown = 30;
    state.creatures.eel.x = p.x + 80; state.creatures.eel.y = p.y + 40;
  } else if (name === 'dusk') {
    state.time = DAY_SECONDS * 0.58; // dusk, fog rolling in
    state.day = 1;
    nearNode(state, 'mussel', 1200, 1150); // on the tidal flat, mussels underfoot
    state.lamp.oil = 46;
    state.signal = 25;
    world.tideTime = 0; // low tide
    // The first wrecker of the night, already at the waterline near the keeper.
    spawnWreckers(state, [
      [state.player.x + 200, state.player.y - 90],
      [state.player.x - 260, state.player.y + 40],
    ]);
    state.weather.fog = 0.45;
  } else {
    // 'day' (and any unknown name): bright midday, gathering on the beach.
    state.time = DAY_SECONDS * 0.25;
    state.day = 1;
    nearNode(state, 'wood', LIGHTHOUSE.x, LIGHTHOUSE.y); // driftwood by the lighthouse
    state.lamp.oil = 70;
    state.signal = 25;
    world.breakwaters = [{ x: 940, y: 1180, angle: 0.35 }];
    world.tideTime = 0; // low tide, flat exposed
    state.weather.fog = 0.12; state.weather.rain = 0;
  }
  state.isNight = state.time / DAY_SECONDS >= 0.55 && state.time / DAY_SECONDS < 0.97;
  // Settle the scene: a few fixed steps so gulls, waves and fog sit naturally.
  for (let i = 0; i < 45; i += 1) state.step(1 / 30, null, true);
  return state;
}

function spawnWreckers(state, spots) {
  for (const [x, y] of spots) {
    state.creatures.wreckers.push({ x, y, hp: 3, touchCd: 0, sway: SHOT_SEED, dead: false });
  }
}

/** Stand the keeper beside the active node of the given kind nearest to
 * (nearX, nearY), so the scene shows gathering about to happen — and the
 * landmark it is near — rather than an empty beach. */
function nearNode(state, kind, nearX, nearY) {
  let best = null; let bestD = Infinity;
  for (const n of state.world.nodes) {
    if (!n.active || n.kind !== kind) continue;
    const d = (n.x - nearX) ** 2 + (n.y - nearY) ** 2;
    if (d < bestD) { best = n; bestD = d; }
  }
  if (!best) return;
  state.player.x = best.x + 26;
  state.player.y = best.y + 10;
}

export { dayFraction };
