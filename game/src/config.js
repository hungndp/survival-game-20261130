// Emberfall Vale — tuning constants. One place holds every number the
// designers tune, so balance changes never touch game logic.
export const CONFIG = {
  worldWidth: 3200,
  worldHeight: 2400,
  viewWidth: 1280,
  viewHeight: 800,

  // A full day is 150 seconds: dawn, day, dusk, then a dangerous night.
  dayLengthSec: 150,
  dawnEnd: 0.10,
  dayEnd: 0.55,
  duskEnd: 0.68,
  goalDays: 7,

  player: {
    radius: 16,
    walkSpeed: 185,
    sprintSpeed: 265,
    maxHealth: 100,
    maxHunger: 100,
    maxStamina: 100,
    maxWarmth: 100,
    gatherRange: 110,
    attackRange: 95,
    attackDamage: 34,
    attackCooldownSec: 0.45,
    hungerDrainPerSec: 0.55,
    staminaRegenPerSec: 22,
    sprintDrainPerSec: 18,
    starveDamagePerSec: 2.5,
    freezeDamagePerSec: 2.0,
  },

  wolf: {
    radius: 18,
    wanderSpeed: 70,
    chaseSpeed: 205,
    attackDamage: 9,
    attackCooldownSec: 1.1,
    sightRangeDay: 300,
    sightRangeNight: 460,
    maxHealth: 70,
    fleeHealth: 18,
    campfireKeepAway: 150,
  },

  hare: {
    radius: 11,
    wanderSpeed: 60,
    fleeSpeed: 240,
    maxHealth: 20,
  },

  wisp: {
    radius: 13,
    chaseSpeed: 150,
    attackDamage: 6,
    attackCooldownSec: 1.4,
    sightRangeNight: 520,
    maxHealth: 45,
  },

  // Warmth drains at night unless the player stands by fire or shelter.
  warmth: {
    nightDrainPerSec: 2.2,
    rainExtraPerSec: 1.4,
    fireRestorePerSec: 14,
    shelterRestorePerSec: 8,
    torchRestorePerSec: 3,
  },

  campfire: { lightRadius: 260, burnSec: 240 },
  torch: { lightRadius: 170 },
  shelter: { healPerSec: 2.5, sleepHungerCost: 25 },

  // Gathering yields and effort.
  gather: {
    treeHits: 3,
    treeWood: 3,
    rockHits: 3,
    rockStone: 3,
    bushHits: 2,
    bushBerries: 3,
    grassHits: 1,
    grassFiber: 2,
  },

  // Crafting recipes: { ingredient: count }.
  recipes: {
    campfire: { wood: 5, stone: 3 },
    torch: { wood: 2, fiber: 1 },
    stoneAxe: { stone: 3, wood: 2 },
    shelter: { wood: 8, fiber: 4 },
    wall: { wood: 4 },
    spikes: { wood: 3, stone: 2 },
    cookedMeal: { meat: 1, berry: 1 },
    bandage: { fiber: 2 },
    berryJam: { berry: 3, fiber: 1 },
    driedMeat: { meat: 2 },
    woodenSpear: { wood: 3, stone: 1, fiber: 1 },
    stoneWall: { stone: 4 },
  },

  // World population.
  counts: { trees: 90, rocks: 55, bushes: 40, grass: 120, hares: 9 },
  wolvesPerNight: 3,
  wispsFromNight: 3,
};

// Human-readable names for the HUD and crafting panel.
export const ITEM_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  fiber: 'Fiber',
  berry: 'Berry',
  meat: 'Raw Meat',
  cookedMeal: 'Cooked Meal',
  torch: 'Torch',
  stoneAxe: 'Stone Axe',
  bandage: 'Bandage',
  berryJam: 'Berry Jam',
  driedMeat: 'Dried Meat',
  woodenSpear: 'Wooden Spear',
};

export const RECIPE_INFO = {
  campfire: { name: 'Campfire', blurb: 'Light + warmth. Wolves keep back.' },
  torch: { name: 'Torch', blurb: 'Carried light. Slows the cold.' },
  stoneAxe: { name: 'Stone Axe', blurb: 'Gather twice as fast.' },
  shelter: { name: 'Shelter', blurb: 'Sleep the night away. Heals.' },
  wall: { name: 'Wooden Wall', blurb: 'Blocks wolves. Ring your fire.' },
  spikes: { name: 'Spike Trap', blurb: 'Wounds wolves that step on it.' },
  cookedMeal: { name: 'Cooked Meal', blurb: 'Needs a lit campfire. +40 hunger.' },
  bandage: { name: 'Bandage', blurb: 'Restores 25 health.' },
  berryJam: { name: 'Berry Jam', blurb: 'Sweet trail food. +30 hunger, +5 health.' },
  driedMeat: { name: 'Dried Meat', blurb: 'Needs a lit campfire. +55 hunger.' },
  woodenSpear: { name: 'Wooden Spear', blurb: 'Hits 60% harder than bare hands.' },
  stoneWall: { name: 'Stone Wall', blurb: 'Far tougher than wood. Wolves hate it.' },
};
