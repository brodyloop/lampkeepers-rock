// Crafting and the oil trade: every recipe spends one resource to save another.
// Oil is the pivot — lamp light (safety), cooked food (hunger) or the signal fire (rescue).
import { RECIPES, LAMP, LIGHTHOUSE, SIGNAL_SPOT, ITEM_NAMES } from './config.js';
import { dist } from './random.js';
import { breakwaterSpot } from './world.js';

export function canAfford(inv, needs) {
  return Object.entries(needs).every(([item, n]) => (inv[item] ?? 0) >= n);
}
export function pay(inv, needs) {
  for (const [item, n] of Object.entries(needs)) inv[item] -= n;
}

/**
 * Try a recipe. Returns a message for the toast line, or null when nothing happened.
 * Crafting is a real choice: the same oil that feeds the lamp also feeds the signal fire.
 */
export function tryCraft(state, id) {
  const recipe = RECIPES[id];
  if (!recipe) return null;
  if (id === 'breakwater' && state.world.breakwaters.length >= recipe.max) {
    return 'The shore already holds all three breakwaters.';
  }
  if (id === 'signal' && dist(state.player.x, state.player.y, LIGHTHOUSE.x, LIGHTHOUSE.y) > 260) {
    return 'The signal fire is built by the lighthouse — go there first.';
  }
  if (!canAfford(state.inv, recipe.needs)) {
    const missing = Object.entries(recipe.needs)
      .filter(([item, n]) => (state.inv[item] ?? 0) < n)
      .map(([item, n]) => `${n - (state.inv[item] ?? 0)} more ${ITEM_NAMES[item]}`)
      .join(', ');
    return `Need ${missing} for ${recipe.name}.`;
  }
  pay(state.inv, recipe.needs);
  state.stats.crafted += 1;
  if (id === 'meal') {
    state.inv.meal = (state.inv.meal ?? 0) + 1;
    state.audio?.craft();
    return 'Cooked a meal over driftwood. Press Q to eat it.';
  }
  if (id === 'breakwater') {
    const spot = breakwaterSpot(state.world);
    if (!spot) return 'No room left for another breakwater.';
    state.world.breakwaters.push(spot);
    state.audio?.craft();
    return 'Breakwater raised — fewer wreckers will reach the rock.';
  }
  if (id === 'signal') {
    state.signal = Math.min(100, state.signal + recipe.signal);
    state.audio?.craft();
    if (state.signal >= 100) return 'The signal fire roars — a cutter has seen it! Rescue is coming.';
    return `Signal fire fed — rescue progress ${state.signal}%.`;
  }
  return null;
}

/** Pour oil into the great lamp. Must stand by the lighthouse. */
export function tryRefuel(state) {
  const p = state.player;
  if (dist(p.x, p.y, LIGHTHOUSE.x, LIGHTHOUSE.y) > 170) {
    return 'Stand by the lighthouse to pour oil into the lamp.';
  }
  if ((state.inv.oil ?? 0) < 1) return 'No oil to pour — find oil barrels at the wrecks, at low tide.';
  if (state.lamp.oil >= LAMP.maxOil - 1) return 'The lamp tank is already full.';
  state.inv.oil -= 1;
  state.lamp.oil = Math.min(LAMP.maxOil, state.lamp.oil + LAMP.refuelPerOil);
  state.audio?.craft();
  return `Lamp refuelled — oil at ${Math.round(state.lamp.oil)}%.`;
}

/** Eat a cooked meal (or a raw mussel, in a pinch). */
export function tryEat(state) {
  const p = state.player;
  if ((state.inv.meal ?? 0) > 0) {
    state.inv.meal -= 1;
    p.hunger = Math.min(100, p.hunger + 45);
    state.audio?.eat();
    return 'Ate a cooked meal. Hunger +45.';
  }
  if ((state.inv.mussel ?? 0) > 0) {
    state.inv.mussel -= 1;
    p.hunger = Math.min(100, p.hunger + 12);
    state.audio?.eat();
    return 'Ate raw mussels. Hunger +12 — cook them for much more.';
  }
  return 'Nothing to eat — gather mussels on the tidal flat at low tide.';
}

export { SIGNAL_SPOT };
