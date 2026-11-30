// The rock itself: island shape, wreck sites, gather nodes, the tidal flat,
// breakwaters, and the rules for where the keeper may walk.
import { WORLD, LIGHTHOUSE, COTTAGE, SIGNAL_SPOT, NODE_KINDS, TIDE_SECONDS } from './config.js';
import { makeRng, range, clamp, dist } from './random.js';

// Wrecked boats on the shore — the only places oil, rope and scrap wash up.
const WRECK_SITES = [
  { x: 560, y: 980, name: 'wreck of the Gullwing' },
  { x: 1820, y: 940, name: 'wreck of the Saltwife' },
  { x: 990, y: 1240, name: 'wreck of the Pale Dawn' },
];
// Gull nests on the high rocks (ambience + the day's gulls live here).
const NESTS = [
  { x: 700, y: 420 }, { x: 1690, y: 430 }, { x: 1560, y: 1120 },
];

export function createWorld(seed) {
  const rng = makeRng(seed);
  const nodes = [];
  // Driftwood rings the beach; mussels cluster on the south tidal flat.
  for (let i = 0; i < 16; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 0.86 + rng() * 0.12;
    nodes.push(makeNode('wood', WORLD.cx + Math.cos(a) * WORLD.rx * r, WORLD.cy + Math.sin(a) * WORLD.ry * r, rng));
  }
  for (let i = 0; i < 8; i += 1) {
    nodes.push(makeNode('mussel', range(rng, 800, 1600), range(rng, 1080, 1230), rng));
  }
  for (const wreck of WRECK_SITES) {
    nodes.push(makeNode('oil', wreck.x + range(rng, -40, 40), wreck.y + range(rng, -30, 30), rng));
    nodes.push(makeNode('rope', wreck.x + range(rng, -50, 50), wreck.y + range(rng, -40, 40), rng));
    nodes.push(makeNode('scrap', wreck.x + range(rng, -45, 45), wreck.y + range(rng, -35, 35), rng));
  }
  // Speckles and scrub so the rock is not a flat disc.
  const speckles = [];
  for (let i = 0; i < 420; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 0.96;
    speckles.push({ x: WORLD.cx + Math.cos(a) * WORLD.rx * r, y: WORLD.cy + Math.sin(a) * WORLD.ry * r, s: range(rng, 1.5, 4), tone: rng() });
  }
  const scrub = [];
  for (let i = 0; i < 60; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 0.55 + rng() * 0.4;
    scrub.push({ x: WORLD.cx + Math.cos(a) * WORLD.rx * r, y: WORLD.cy + Math.sin(a) * WORLD.ry * r, s: range(rng, 5, 11) });
  }
  return {
    seed, rng, nodes, speckles, scrub, wrecks: WRECK_SITES, nests: NESTS,
    breakwaters: [], // {x, y, angle}
    tide: 0.25, // 0 = low (flat exposed), 1 = high (flat drowned)
    tideTime: 0,
  };
}

function makeNode(kind, x, y, rng) {
  return { kind, x: clamp(x, 60, WORLD.width - 60), y: clamp(y, 60, WORLD.height - 60), active: true, respawn: 0, bob: rng() * Math.PI * 2 };
}

/** Ellipse test: is the point on dry rock? */
export function onIsland(x, y, margin = 0) {
  const dx = (x - WORLD.cx) / (WORLD.rx + margin);
  const dy = (y - WORLD.cy) / (WORLD.ry + margin);
  return dx * dx + dy * dy <= 1;
}

/** The tidal flat: the south shelf, walkable only near low tide. */
export function onTidalFlat(x, y) {
  return y > WORLD.cy + WORLD.ry * 0.62 && y < WORLD.cy + WORLD.ry * 1.02 && Math.abs(x - WORLD.cx) < WORLD.rx * 0.62;
}

/** How deep the water is at a point: 0 on land, rising as you wade out. */
export function waterDepth(world, x, y) {
  if (onIsland(x, y, -6)) return 0;
  if (onTidalFlat(x, y)) return world.tide > 0.55 ? 0.8 : 0.15;
  const dx = (x - WORLD.cx) / WORLD.rx;
  const dy = (y - WORLD.cy) / WORLD.ry;
  return clamp((Math.sqrt(dx * dx + dy * dy) - 1) * 4, 0.1, 1);
}

/** Keep the keeper out of deep water; wading the shallows is allowed. */
export function clampToShore(world, x, y) {
  if (waterDepth(world, x, y) <= 0.55) return { x, y, blocked: false };
  // Push back toward the island centre until the water is shallow again.
  let nx = x; let ny = y;
  for (let i = 0; i < 24; i += 1) {
    nx = WORLD.cx + (nx - WORLD.cx) * 0.96;
    ny = WORLD.cy + (ny - WORLD.cy) * 0.96;
    if (waterDepth(world, nx, ny) <= 0.55) break;
  }
  return { x: nx, y: ny, blocked: true };
}

export function updateWorld(world, dt) {
  world.tideTime += dt;
  // Tide breathes on its own clock; low tide is the gathering window.
  world.tide = 0.5 - 0.5 * Math.cos((world.tideTime / TIDE_SECONDS) * Math.PI * 2);
  for (const node of world.nodes) {
    if (!node.active) {
      node.respawn -= dt;
      if (node.respawn <= 0) {
        node.active = true;
        // A fresh node washes up somewhere near its old spot (seeded, so a
        // staged scene replays exactly).
        node.x = clamp(node.x + (world.rng() - 0.5) * 120, 60, WORLD.width - 60);
        node.y = clamp(node.y + (world.rng() - 0.5) * 80, 60, WORLD.height - 60);
      }
    }
  }
}

/** Nearest active node of any kind within range of a point. */
export function nearestNode(world, x, y, rangePx) {
  let best = null; let bestD = rangePx;
  for (const node of world.nodes) {
    if (!node.active) continue;
    if (node.kind === 'mussel' && world.tide > 0.55) continue; // drowned at high tide
    const d = dist(x, y, node.x, node.y);
    if (d < bestD) { best = node; bestD = d; }
  }
  return best;
}

export function gatherNode(world, node) {
  node.active = false;
  node.respawn = NODE_KINDS[node.kind].respawnSec;
  return NODE_KINDS[node.kind].item;
}

/** Where the next breakwater goes: a log wall in the shallows by the lighthouse. */
export function breakwaterSpot(world) {
  const spots = [
    { x: 940, y: 1180, angle: 0.35 }, { x: 1200, y: 1245, angle: 0 }, { x: 1470, y: 1170, angle: -0.35 },
  ];
  return spots[world.breakwaters.length] ?? null;
}

export { LIGHTHOUSE, COTTAGE, SIGNAL_SPOT };
