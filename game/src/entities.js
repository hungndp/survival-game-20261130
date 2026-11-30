// Emberfall Vale — creatures and the player: movement, gathering, combat,
// and the threat AI. Wolves and wisps run a real state machine:
// wander -> chase -> attack -> flee, and hares wander -> flee.
import { CONFIG } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { nearestStructure, floater, burst, removeDeadNodes } from './world.js';

export function makePlayer(x, y) {
  return {
    x, y, radius: CONFIG.player.radius,
    hp: CONFIG.player.maxHealth,
    hunger: CONFIG.player.maxHunger,
    stamina: CONFIG.player.maxStamina,
    warmth: CONFIG.player.maxWarmth,
    facing: 0, moving: false, sprinting: false,
    attackT: 0, swingT: 0, hurtT: 0,
    inventory: { wood: 0, stone: 0, fiber: 0, berry: 0, meat: 0, cookedMeal: 0, torch: 0, stoneAxe: 0, bandage: 0, berryJam: 0, driedMeat: 0, woodenSpear: 0 },
    hasAxe: false,
    hasSpear: false,
    hasTorch: false,
    kills: 0,
    gathered: 0,
    built: 0,
  };
}

export function movePlayer(player, input, dt) {
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  player.moving = mx !== 0 || my !== 0;
  if (!player.moving) return;
  const len = Math.hypot(mx, my);
  mx /= len;
  my /= len;
  player.sprinting = input.sprint && player.stamina > 1;
  const speed = player.sprinting ? CONFIG.player.sprintSpeed : CONFIG.player.walkSpeed;
  player.x = clamp(player.x + mx * speed * dt, 24, CONFIG.worldWidth - 24);
  player.y = clamp(player.y + my * speed * dt, 24, CONFIG.worldHeight - 24);
  player.facing = Math.atan2(my, mx);
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - CONFIG.player.sprintDrainPerSec * dt);
}

// Click (or Space) at a world point: gather the nearest node in range,
// strike the nearest creature, or swing at empty air.
export function playerAction(game, wx, wy) {
  const player = game.player;
  if (player.attackT > 0) return;
  player.attackT = CONFIG.player.attackCooldownSec;
  player.swingT = 0.25;
  player.facing = angleTo(player.x, player.y, wx, wy);
  const gatherMult = player.hasAxe ? 2 : 1;

  // Creatures first: a strike lands on the closest one in range.
  const targets = [...game.world.wolves, ...game.world.wisps, ...game.world.hares];
  let best = null;
  let bestD = CONFIG.player.attackRange;
  for (const t of targets) {
    const d = dist(player.x, player.y, t.x, t.y);
    if (d < bestD) { bestD = d; best = t; }
  }
  if (best) {
    const dmg = player.hasSpear ? Math.round(CONFIG.player.attackDamage * 1.6) : CONFIG.player.attackDamage;
    best.hp -= dmg;
    best.state = best.kind === 'hare' ? 'flee' : 'chase';
    best.stateT = 0;
    burst(game.world, best.x, best.y, '#ffd34d', 8);
    floater(game.world, best.x, best.y - 20, `-${dmg}`, '#ffd34d');
    game.sfx.hit();
    if (best.hp <= 0) {
      if (best.kind === 'hare') {
        player.inventory.meat += 1;
        floater(game.world, best.x, best.y - 34, '+1 Raw Meat', '#ff9d6b');
        game.addFeat('hunter');
      } else {
        player.kills += 1;
        floater(game.world, best.x, best.y - 34, 'Threat driven off!', '#9dff8a');
        game.addFeat('repelled');
        game.sfx.wolfDown();
      }
    }
    removeDeadNodes(game.world);
    return;
  }

  // Then gatherables: tree, rock, bush, grass — nearest in range.
  const nodes = [
    ...game.world.trees.map((n) => ({ n, kind: 'tree', d: dist(player.x, player.y, n.x, n.y) })),
    ...game.world.rocks.map((n) => ({ n, kind: 'rock', d: dist(player.x, player.y, n.x, n.y) })),
    ...game.world.bushes.map((n) => ({ n, kind: 'bush', d: dist(player.x, player.y, n.x, n.y) })),
    ...game.world.grass.map((n) => ({ n, kind: 'grass', d: dist(player.x, player.y, n.x, n.y) })),
  ].filter((e) => e.d < CONFIG.player.gatherRange).sort((a, b) => a.d - b.d);
  if (nodes.length === 0) return;
  const node = nodes[0];
  node.n.hits -= gatherMult;
  game.sfx.chop();
  burst(game.world, node.n.x, node.n.y, '#c9f0a0', 6);
  if (node.n.hits > 0) {
    floater(game.world, node.n.x, node.n.y - 24, '...', '#e8e8d8');
    return;
  }
  const g = CONFIG.gather;
  if (node.kind === 'tree') { player.inventory.wood += g.treeWood; floater(game.world, node.n.x, node.n.y - 24, `+${g.treeWood} Wood`, '#c9f0a0'); }
  if (node.kind === 'rock') { player.inventory.stone += g.rockStone; floater(game.world, node.n.x, node.n.y - 24, `+${g.rockStone} Stone`, '#cfd6dd'); }
  if (node.kind === 'bush') { player.inventory.berry += g.bushBerries; floater(game.world, node.n.x, node.n.y - 24, `+${g.bushBerries} Berries`, '#ff8fb0'); }
  if (node.kind === 'grass') { player.inventory.fiber += g.grassFiber; floater(game.world, node.n.x, node.n.y - 24, `+${g.grassFiber} Fiber`, '#ffe08a'); }
  player.gathered += 1;
  game.addFeat('firstWood');
  removeDeadNodes(game.world);
}

// ---- Threat AI: wander, chase, attack, flee ----
function steerToward(e, tx, ty, speed, dt) {
  const a = angleTo(e.x, e.y, tx, ty);
  e.x += Math.cos(a) * speed * dt;
  e.y += Math.sin(a) * speed * dt;
  e.dir = a;
}

function wander(e, speed, dt) {
  e.stateT -= dt;
  if (e.stateT <= 0) {
    e.dir = Math.random() * Math.PI * 2;
    e.stateT = 1 + Math.random() * 2.5;
  }
  e.x = clamp(e.x + Math.cos(e.dir) * speed * dt, 24, CONFIG.worldWidth - 24);
  e.y = clamp(e.y + Math.sin(e.dir) * speed * dt, 24, CONFIG.worldHeight - 24);
}

export function updateWolf(game, wolf, dt, isNight) {
  const player = game.player;
  const d = dist(wolf.x, wolf.y, player.x, player.y);
  const sight = isNight ? CONFIG.wolf.sightRangeNight : CONFIG.wolf.sightRangeDay;
  wolf.attackT -= dt;
  wolf.biteFlash = Math.max(0, wolf.biteFlash - dt);
  const fire = nearestStructure(game.world, 'campfire', wolf.x, wolf.y, CONFIG.wolf.campfireKeepAway);
  const fireLit = fire && fire.lit && fire.burnLeft > 0;

  if (wolf.hp <= CONFIG.wolf.fleeHealth) wolf.state = 'flee';
  else if (d < 46) wolf.state = 'attack';
  else if (d < sight && !fireLit) wolf.state = 'chase';
  else if (wolf.state === 'chase' && d > sight * 1.4) wolf.state = 'wander';
  else if (wolf.state === 'attack' && d >= 60) wolf.state = 'chase';

  if (wolf.state === 'wander') wander(wolf, CONFIG.wolf.wanderSpeed, dt);
  else if (wolf.state === 'chase') steerToward(wolf, player.x, player.y, CONFIG.wolf.chaseSpeed, dt);
  else if (wolf.state === 'flee') steerToward(wolf, wolf.x + (wolf.x - player.x), wolf.y + (wolf.y - player.y), CONFIG.wolf.chaseSpeed, dt);
  else if (wolf.state === 'attack') {
    if (wolf.attackT <= 0) {
      wolf.attackT = CONFIG.wolf.attackCooldownSec;
      wolf.biteFlash = 0.3;
      hurtPlayer(game, CONFIG.wolf.attackDamage);
      game.sfx.bite();
    }
  }
  // Spikes wound wolves that step on them; walls block the chase.
  for (const s of game.world.structures) {
    if (s.kind === 'spikes' && dist(wolf.x, wolf.y, s.x, s.y) < 34) {
      wolf.hp -= 12 * dt * 2;
      if (Math.random() < dt * 4) burst(game.world, wolf.x, wolf.y, '#ff5d5d', 3);
    }
    if (s.kind === 'wall' && dist(wolf.x, wolf.y, s.x, s.y) < 40) {
      const a = angleTo(s.x, s.y, wolf.x, wolf.y);
      wolf.x = s.x + Math.cos(a) * 40;
      wolf.y = s.y + Math.sin(a) * 40;
      if (wolf.state === 'chase') wolf.state = 'wander';
    }
  }
  if (wolf.hp <= 0) removeDeadNodes(game.world);
}

export function updateWisp(game, wisp, dt, isNight) {
  if (!isNight) return;
  const player = game.player;
  const d = dist(wisp.x, wisp.y, player.x, player.y);
  wisp.attackT -= dt;
  if (d < 40) wisp.state = 'attack';
  else if (d < CONFIG.wisp.sightRangeNight) wisp.state = 'chase';
  else if (wisp.state === 'chase' && d > CONFIG.wisp.sightRangeNight * 1.3) wisp.state = 'wander';
  if (wisp.state === 'wander') wander(wisp, 55, dt);
  else if (wisp.state === 'chase') steerToward(wisp, player.x, player.y, CONFIG.wisp.chaseSpeed, dt);
  else if (wisp.state === 'attack' && wisp.attackT <= 0) {
    wisp.attackT = CONFIG.wisp.attackCooldownSec;
    hurtPlayer(game, CONFIG.wisp.attackDamage);
    game.sfx.bite();
  }
  if (wisp.hp <= 0) removeDeadNodes(game.world);
}

export function updateHare(game, hare, dt) {
  const player = game.player;
  const d = dist(hare.x, hare.y, player.x, player.y);
  if (hare.state === 'flee') {
    hare.stateT -= dt;
    steerToward(hare, hare.x + (hare.x - player.x), hare.y + (hare.y - player.y), CONFIG.hare.fleeSpeed, dt);
    if (hare.stateT <= 0) hare.state = 'wander';
  } else {
    if (d < 130) { hare.state = 'flee'; hare.stateT = 1.2; }
    else wander(hare, CONFIG.hare.wanderSpeed, dt);
  }
}

export function hurtPlayer(game, amount) {
  const player = game.player;
  player.hp = Math.max(0, player.hp - amount);
  player.hurtT = 0.5;
  floater(game.world, player.x, player.y - 30, `-${amount}`, '#ff6b6b');
  if (player.hp <= 0) game.gameOver();
}
