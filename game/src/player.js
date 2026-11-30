// The keeper: movement, gathering, hunger and health, the lantern swing.
import { PLAYER, LAMP, ITEM_NAMES } from './config.js';
import { clamp, dist } from './random.js';
import { clampToShore, nearestNode, gatherNode, waterDepth } from './world.js';

export function createPlayer() {
  return {
    x: 1200, y: 760, vx: 0, vy: 0, dir: 1, moving: false,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
    swingCooldown: 0, swingAnim: 0, hurtCooldown: 0,
    wadeTime: 0, // how long the keeper has stood in deepening water
    lampLit: false,
  };
}

export function updatePlayer(state, input, dt) {
  const p = state.player;
  const weather = state.weather;
  const speed = weather.rain > 0.5 ? PLAYER.rainSpeed : PLAYER.speed;
  let mx = 0; let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    p.vx = (mx / len) * speed; p.vy = (my / len) * speed;
    p.dir = mx !== 0 ? Math.sign(mx) : p.dir;
    p.moving = true;
  } else {
    p.vx = 0; p.vy = 0; p.moving = false;
  }
  const nx = p.x + p.vx * dt;
  const ny = p.y + p.vy * dt;
  const shore = clampToShore(state.world, nx, ny);
  p.x = shore.x; p.y = shore.y;
  if (shore.blocked && p.moving) state.shoreBump = true;

  // Hunger always falls; an empty belly eats health instead.
  p.hunger = clamp(p.hunger - (100 / PLAYER.hungerDrainSeconds) * dt, 0, PLAYER.maxHunger);
  if (p.hunger <= 0) {
    p.health = clamp(p.health - PLAYER.starveDamagePerSec * dt, 0, PLAYER.maxHealth);
  } else if (p.hunger > 60 && p.hurtCooldown <= 0) {
    p.health = clamp(p.health + PLAYER.regenPerSec * dt, 0, PLAYER.maxHealth);
  }
  p.hurtCooldown = Math.max(0, p.hurtCooldown - dt);
  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.swingAnim = Math.max(0, p.swingAnim - dt);

  // Standing in deepening water invites the fog eel (see creatures.js).
  const depth = waterDepth(state.world, p.x, p.y);
  p.wadeTime = depth > 0.35 ? p.wadeTime + dt : 0;

  // The great lamp burns oil only while it is lit — at night.
  p.lampLit = state.isNight;
  if (p.lampLit && state.lamp.oil > 0) {
    const mult = weather.rain > 0.5 ? LAMP.rainDrainMult : 1;
    state.lamp.oil = clamp(state.lamp.oil - (100 / LAMP.drainSeconds) * mult * dt, 0, LAMP.maxOil);
  }

  // Gather what is underfoot.
  if (input.gatherPressed) {
    const node = nearestNode(state.world, p.x, p.y, PLAYER.gatherRange);
    if (node) {
      const item = gatherNode(state.world, node);
      state.inv[item] = (state.inv[item] ?? 0) + 1;
      state.stats.gathered += 1;
      state.pickup = { kind: item, x: node.x, y: node.y, until: state.time + 0.9 };
      state.audio?.pickup();
      state.toast(`+1 ${ITEM_NAMES[item]}`, 1.6);
    } else {
      state.toast('Nothing to gather here — look for driftwood, wrecks and the tidal flat.', 2);
    }
  }

  // Swing the hand lantern: the one defence that costs nothing but timing.
  if (input.swingPressed && p.swingCooldown <= 0) {
    p.swingCooldown = PLAYER.swingCooldown;
    p.swingAnim = 0.35;
    state.audio?.swing();
    return 'swing';
  }
  return null;
}

/** Hurt the keeper (wrecker touch, eel strike): knockback + a brief mercy window. */
export function hurtPlayer(state, damage, fromX, fromY) {
  const p = state.player;
  if (p.hurtCooldown > 0) return false;
  p.health = clamp(p.health - damage, 0, PLAYER.maxHealth);
  p.hurtCooldown = 1.0;
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  p.x += Math.cos(a) * 34; p.y += Math.sin(a) * 34;
  const shore = clampToShore(state.world, p.x, p.y);
  p.x = shore.x; p.y = shore.y;
  state.audio?.hurt();
  return true;
}
