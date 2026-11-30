// Emberfall Vale — world generation: three biomes, the pond, and every
// gatherable node placed from the seed. Structures the player builds live
// here too, so the renderer and the AI read one world.
import { CONFIG } from './config.js';
import { makeRng, range, rangeInt, pick } from './random.js';

// Biome test by position: meadow west, pinewood north-east, ember flats
// south-east, pond in the south-centre.
export function biomeAt(x, y) {
  const pondDx = x - 1600;
  const pondDy = y - 1850;
  if ((pondDx * pondDx) / (420 * 420) + (pondDy * pondDy) / (260 * 260) < 1) return 'pond';
  if (x > 2100 && y > 1400) return 'ember';
  if (x > 1700 && y < 1000) return 'pinewood';
  return 'meadow';
}

export function makeWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    grass: [],
    hares: [],
    wolves: [],
    wisps: [],
    structures: [],
    particles: [],
    floaters: [],
    rain: false,
    rainDrops: [],
    nextId: 1,
  };

  const place = (minX, maxX, minY, maxY) => {
    for (let tries = 0; tries < 24; tries++) {
      const x = range(rng, minX, maxX);
      const y = range(rng, minY, maxY);
      if (biomeAt(x, y) !== 'pond') return { x, y };
    }
    return { x: range(rng, minX, maxX), y: range(rng, minY, maxY) };
  };

  // Trees cluster by biome: pines north-east, oaks in the meadow, ember
  // snags on the flats. Rocks favour the flats, berries the meadow.
  for (let i = 0; i < CONFIG.counts.trees; i++) {
    const p = place(120, CONFIG.worldWidth - 120, 120, CONFIG.worldHeight - 120);
    const b = biomeAt(p.x, p.y);
    world.trees.push({
      id: world.nextId++, x: p.x, y: p.y,
      kind: b === 'pinewood' ? 'pine' : b === 'ember' ? 'snag' : pick(rng, ['oak', 'oak', 'pine']),
      hits: CONFIG.gather.treeHits, sway: rng() * Math.PI * 2,
    });
  }
  for (let i = 0; i < CONFIG.counts.rocks; i++) {
    const p = place(120, CONFIG.worldWidth - 120, 120, CONFIG.worldHeight - 120);
    world.rocks.push({ id: world.nextId++, x: p.x, y: p.y, hits: CONFIG.gather.rockHits, size: range(rng, 14, 26), rot: rng() * Math.PI });
  }
  for (let i = 0; i < CONFIG.counts.bushes; i++) {
    const p = place(120, CONFIG.worldWidth - 120, 120, CONFIG.worldHeight - 120);
    world.bushes.push({ id: world.nextId++, x: p.x, y: p.y, hits: CONFIG.gather.bushHits, ripe: true });
  }
  for (let i = 0; i < CONFIG.counts.grass; i++) {
    const p = place(120, CONFIG.worldWidth - 120, 120, CONFIG.worldHeight - 120);
    world.grass.push({ id: world.nextId++, x: p.x, y: p.y, hits: CONFIG.gather.grassHits });
  }
  for (let i = 0; i < CONFIG.counts.hares; i++) {
    const p = place(300, CONFIG.worldWidth - 300, 300, CONFIG.worldHeight - 300);
    world.hares.push(makeHare(world, p.x, p.y));
  }
  return world;
}

export function makeHare(world, x, y) {
  return {
    id: world.nextId++, kind: 'hare', x, y,
    hp: CONFIG.hare.maxHealth, state: 'wander',
    dir: Math.random() * Math.PI * 2, stateT: 0, vx: 0, vy: 0,
  };
}

export function spawnWolf(world, x, y) {
  const wolf = {
    id: world.nextId++, kind: 'wolf', x, y,
    hp: CONFIG.wolf.maxHealth, state: 'wander',
    dir: Math.random() * Math.PI * 2, stateT: 0,
    attackT: 0, vx: 0, vy: 0, biteFlash: 0,
  };
  world.wolves.push(wolf);
  return wolf;
}

export function spawnWisp(world, x, y) {
  const wisp = {
    id: world.nextId++, kind: 'wisp', x, y,
    hp: CONFIG.wisp.maxHealth, state: 'wander',
    dir: Math.random() * Math.PI * 2, stateT: 0, attackT: 0, vx: 0, vy: 0,
  };
  world.wisps.push(wisp);
  return wisp;
}

// Spawn the night's hunters at the world's edge, away from the player.
export function spawnNightThreats(world, player, nightNumber) {
  const rng = makeRng(world.seed * 31 + nightNumber * 7 + 5);
  const n = CONFIG.wolvesPerNight;
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const r = range(rng, 700, 1000);
    const x = Math.max(80, Math.min(CONFIG.worldWidth - 80, player.x + Math.cos(a) * r));
    const y = Math.max(80, Math.min(CONFIG.worldHeight - 80, player.y + Math.sin(a) * r));
    spawnWolf(world, x, y);
  }
  if (nightNumber >= CONFIG.wispsFromNight) {
    const a = rng() * Math.PI * 2;
    const x = Math.max(80, Math.min(CONFIG.worldWidth - 80, player.x + Math.cos(a) * 800));
    const y = Math.max(80, Math.min(CONFIG.worldHeight - 80, player.y + Math.sin(a) * 800));
    spawnWisp(world, x, y);
  }
}

export function addStructure(world, kind, x, y) {
  const s = { id: world.nextId++, kind, x, y, hp: kind === 'stoneWall' ? 140 : kind === 'wall' ? 60 : kind === 'spikes' ? 40 : 100, lit: kind === 'campfire', burnLeft: CONFIG.campfire.burnSec, builtAt: Date.now() };
  world.structures.push(s);
  return s;
}

export function nearestStructure(world, kind, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.structures) {
    if (kind && s.kind !== kind) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

export function floater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#fff', life: 1.4, max: 1.4 });
}

export function burst(world, x, y, color, n) {
  for (let i = 0; i < (n || 10); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    world.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.4, max: 0.9, color, size: 2 + Math.random() * 3 });
  }
}

export function removeDeadNodes(world) {
  world.trees = world.trees.filter((t) => t.hits > 0);
  world.rocks = world.rocks.filter((t) => t.hits > 0);
  world.bushes = world.bushes.filter((t) => t.hits > 0);
  world.grass = world.grass.filter((t) => t.hits > 0);
  world.hares = world.hares.filter((t) => t.hp > 0);
  world.wolves = world.wolves.filter((t) => t.hp > 0);
  world.wisps = world.wisps.filter((t) => t.hp > 0);
  world.structures = world.structures.filter((t) => t.hp > 0);
}
