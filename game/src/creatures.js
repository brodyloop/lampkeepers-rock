// The creatures of the rock: gulls by day, wreckers in the night fog,
// and the fog eel that hunts the deep water.
import { WRECKER, EEL, PLAYER, LAMP, LIGHTHOUSE } from './config.js';
import { makeRng, range, clamp, dist, angleTo } from './random.js';
import { onIsland, waterDepth } from './world.js';
import { hurtPlayer } from './player.js';

export function createCreatures(seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const gulls = [];
  for (let i = 0; i < 6; i += 1) {
    gulls.push({
      x: range(rng, 500, 1900), y: range(rng, 350, 1100),
      vx: 0, vy: 0, perched: rng() < 0.4, perchT: range(rng, 2, 9),
      flap: rng() * Math.PI * 2, nest: i % 3,
    });
  }
  return {
    gulls, wreckers: [], eel: { x: 1200, y: 300, visible: false, strikeCooldown: 0, circling: 0 },
    wreckerTimer: 4, rng,
  };
}

/** Lamp light radius right now: the ring the wreckers will not cross. */
export function lampRadius(lamp) {
  return lamp.oil <= 0 ? 0 : LAMP.baseRadius + lamp.oil * LAMP.radiusPerOil;
}

export function updateCreatures(state, dt) {
  const c = state.creatures;
  const p = state.player;

  // --- Gulls: daylight only, circling and perching, scattering from the keeper.
  for (const g of c.gulls) {
    g.flap += dt * 9;
    if (!state.isNight) {
      if (g.perched) {
        g.perchT -= dt;
        if (g.perchT <= 0 || dist(g.x, g.y, p.x, p.y) < 70) {
          g.perched = false; g.perchT = range(c.rng, 4, 12);
        }
      } else {
        const nest = state.world.nests[g.nest];
        const a = angleTo(g.x, g.y, nest.x, nest.y) + Math.sin(state.time * 0.7 + g.flap * 0.1) * 0.9;
        const speed = 60;
        g.vx = Math.cos(a) * speed; g.vy = Math.sin(a) * speed;
        g.x += g.vx * dt; g.y += g.vy * dt;
        if (dist(g.x, g.y, nest.x, nest.y) < 26 && c.rng() < dt * 0.4) { g.perched = true; g.perchT = range(c.rng, 3, 9); }
      }
    }
  }

  // --- Wreckers: spawn in the fog at night, walk for the lamp, stop at its light.
  if (state.isNight && !state.over) {
    c.wreckerTimer -= dt;
    const cap = Math.max(1, 2 + state.day - state.world.breakwaters.length);
    const every = state.weather.storm ? WRECKER.stormSpawnEverySec : WRECKER.spawnEverySec;
    if (c.wreckerTimer <= 0 && c.wreckers.length < cap) {
      c.wreckerTimer = every;
      const a = c.rng() * Math.PI * 2;
      const x = 1200 + Math.cos(a) * 1050;
      const y = 760 + Math.sin(a) * 700;
      c.wreckers.push({ x, y, hp: WRECKER.maxHp, touchCd: 0, sway: c.rng() * Math.PI * 2, dead: false });
    }
  }
  const radius = lampRadius(state.lamp);
  for (const w of c.wreckers) {
    if (w.dead) continue;
    w.sway += dt * 2;
    w.touchCd = Math.max(0, w.touchCd - dt);
    const dLamp = dist(w.x, w.y, LIGHTHOUSE.x, LIGHTHOUSE.y);
    const dPlayer = dist(w.x, w.y, p.x, p.y);
    const speed = state.weather.storm ? WRECKER.stormSpeed : WRECKER.speed;
    // Inside the lamp's light they burn and fall back; in the dark they close in.
    if (radius > 0 && dLamp < radius) {
      w.hp -= WRECKER.lightDamagePerSec * dt;
      const a = angleTo(LIGHTHOUSE.x, LIGHTHOUSE.y, w.x, w.y);
      w.x += Math.cos(a) * speed * 0.7 * dt;
      w.y += Math.sin(a) * speed * 0.7 * dt;
    } else {
      const target = dPlayer < 260 ? p : { x: LIGHTHOUSE.x, y: LIGHTHOUSE.y + 40 };
      const a = angleTo(w.x, w.y, target.x, target.y) + Math.sin(w.sway) * 0.35;
      w.x += Math.cos(a) * speed * dt;
      w.y += Math.sin(a) * speed * dt;
    }
    if (w.hp <= 0) { w.dead = true; state.stats.repelled += 1; continue; }
    if (dPlayer < 30 && w.touchCd <= 0) {
      w.touchCd = WRECKER.touchCooldown;
      if (hurtPlayer(state, WRECKER.touchDamage, w.x, w.y)) {
        state.toast('A wrecker claws you! Keep it in the lamplight.', 2);
      }
    }
  }
  c.wreckers = c.wreckers.filter((w) => !w.dead);
  // Dawn burns the fog-things away.
  if (!state.isNight) c.wreckers.length = 0;

  // --- The fog eel: circles the shallows, strikes a keeper who wades too deep.
  // A staged scene may pin the eel in view (screenshots) without the strike.
  const eel = c.eel;
  eel.strikeCooldown = Math.max(0, eel.strikeCooldown - dt);
  const depth = waterDepth(state.world, p.x, p.y);
  if (state.eelPinned) {
    eel.visible = true;
    eel.circling += dt;
    const a = Math.atan2(p.y - 760, p.x - 1200) + Math.sin(eel.circling * 1.4) * 0.5;
    eel.x = p.x + Math.cos(a) * 90;
    eel.y = p.y + Math.sin(a) * 90;
  } else if (depth > 0.35) {
    eel.visible = true;
    eel.circling += dt;
    const a = Math.atan2(p.y - 760, p.x - 1200) + Math.sin(eel.circling * 1.4) * 0.5;
    eel.x = p.x + Math.cos(a) * 90;
    eel.y = p.y + Math.sin(a) * 90;
    if (p.wadeTime > EEL.warnSeconds && eel.strikeCooldown <= 0) {
      eel.strikeCooldown = EEL.cooldownSeconds;
      if (hurtPlayer(state, EEL.strikeDamage, eel.x, eel.y)) {
        state.toast('The fog eel strikes! Stay out of the deep water.', 2.5);
      }
    }
  } else {
    eel.visible = false;
    eel.circling = 0;
  }
}

/** The lantern swing: shove every wrecker in range back, and wound it. */
export function applySwing(state) {
  const p = state.player;
  let hit = 0;
  for (const w of state.creatures.wreckers) {
    if (w.dead) continue;
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < PLAYER.swingRange) {
      const a = angleTo(p.x, p.y, w.x, w.y);
      w.x += Math.cos(a) * 150; w.y += Math.sin(a) * 150;
      w.hp -= PLAYER.swingDamage;
      hit += 1;
      if (w.hp <= 0) { w.dead = true; state.stats.repelled += 1; }
    }
  }
  state.creatures.wreckers = state.creatures.wreckers.filter((w) => !w.dead);
  if (hit > 0) state.audio?.repel();
  return hit;
}
