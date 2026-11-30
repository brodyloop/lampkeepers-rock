// Lampkeeper's Rock — tuning constants. One place for every number the
// designers (us) fiddle with, so balance changes never touch game logic.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1500, cx: 1200, cy: 760, rx: 800, ry: 520 };
export const LIGHTHOUSE = { x: 1200, y: 560 };
export const COTTAGE = { x: 1345, y: 715 };
export const SIGNAL_SPOT = { x: 1120, y: 690 };

// A full day lasts this long in real seconds; the fraction below 1 is one day.
export const DAY_SECONDS = 150;
export const DAY_END = 0.55; // daylight ends, dusk begins
export const NIGHT_START = 0.62; // full night
export const NIGHT_END = 0.97; // dawn begins
export const TIDE_SECONDS = 180; // low tide exposes the flat, high tide covers it

export const PLAYER = {
  speed: 175,
  rainSpeed: 130,
  radius: 16,
  gatherRange: 52,
  swingRange: 96,
  swingCooldown: 0.8,
  swingDamage: 1,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainSeconds: 300, // full belly to empty
  starveDamagePerSec: 2,
  regenPerSec: 1.2,
};

export const LAMP = {
  maxOil: 100,
  drainSeconds: 240, // full tank to empty, while lit at night
  refuelPerOil: 34, // lamp oil gained per unit of oil poured in
  baseRadius: 130,
  radiusPerOil: 2.1,
  rainDrainMult: 1.5,
};

export const WRECKER = {
  speed: 58,
  stormSpeed: 74,
  touchDamage: 12,
  touchCooldown: 1.2,
  maxHp: 3,
  lightDamagePerSec: 2,
  spawnEverySec: 6,
  stormSpawnEverySec: 4,
};

export const EEL = { strikeDamage: 10, warnSeconds: 1.5, cooldownSeconds: 6 };

export const RECIPES = {
  meal: { key: '1', name: 'Cooked meal', needs: { mussel: 1, wood: 1 }, gives: { meal: 1 } },
  breakwater: { key: '2', name: 'Breakwater', needs: { wood: 3, rope: 2 }, gives: {}, max: 3 },
  signal: { key: '3', name: 'Signal fire', needs: { wood: 4, scrap: 2, oil: 1 }, gives: {}, signal: 25 },
};

export const NODE_KINDS = {
  wood: { label: 'Driftwood', item: 'wood', color: '#8a6a42', respawnSec: 25 },
  oil: { label: 'Oil barrel', item: 'oil', color: '#7a4a2b', respawnSec: 45 },
  rope: { label: 'Rope coil', item: 'rope', color: '#c9b078', respawnSec: 40 },
  scrap: { label: 'Wreck scrap', item: 'scrap', color: '#9aa4ad', respawnSec: 40 },
  mussel: { label: 'Mussels', item: 'mussel', color: '#3d4a63', respawnSec: 30 },
};

export const ITEM_NAMES = {
  wood: 'Driftwood', oil: 'Oil', rope: 'Rope', scrap: 'Scrap', mussel: 'Mussel', meal: 'Meal',
};
export const ITEM_COLORS = {
  wood: '#a97e4f', oil: '#c96a2e', rope: '#d8c08a', scrap: '#b8c2cc', mussel: '#5a6f9e', meal: '#e8b64c',
};
