// Emberfall Vale — crafting and building: recipes, placement, eating,
// sleeping, and the feat/milestone ledger.
import { CONFIG, RECIPE_INFO } from './config.js';
import { nearestStructure, addStructure, floater } from './world.js';

export const FEATS = [
  { id: 'firstWood', name: 'First Wood', blurb: 'Gathered your first resource' },
  { id: 'firstFire', name: 'First Fire', blurb: 'Built and lit a campfire' },
  { id: 'firstShelter', name: 'First Shelter', blurb: 'Raised a shelter' },
  { id: 'nightOne', name: 'Night One', blurb: 'Survived the first night' },
  { id: 'repelled', name: 'Wolf Repelled', blurb: 'Drove a wolf off' },
  { id: 'hunter', name: 'Hunter', blurb: 'Hunted a glimmer hare' },
  { id: 'feast', name: 'Trail Feast', blurb: 'Cooked a meal at the fire' },
  { id: 'builder', name: 'Builder', blurb: 'Raised 3 structures' },
  { id: 'dayThree', name: 'Three Dawns', blurb: 'Reached Day 3' },
  { id: 'dayFive', name: 'Five Dawns', blurb: 'Reached Day 5' },
  { id: 'rich', name: 'Well Stocked', blurb: 'Held 20 wood at once' },
  { id: 'survivor', name: 'Vale Survivor', blurb: 'Saw the dawn of Day 7' },
];

export function canCraft(player, recipeId) {
  const recipe = CONFIG.recipes[recipeId];
  if (!recipe) return false;
  return Object.entries(recipe).every(([item, n]) => (player.inventory[item] || 0) >= n);
}

export function craft(game, recipeId) {
  const player = game.player;
  const recipe = CONFIG.recipes[recipeId];
  if (!recipe || !canCraft(player, recipeId)) return false;

  // Cooked food needs a lit campfire nearby; everything else is hand-made.
  if (recipeId === 'cookedMeal' || recipeId === 'driedMeat') {
    const fire = nearestStructure(game.world, 'campfire', player.x, player.y, 180);
    if (!fire || !fire.lit || fire.burnLeft <= 0) {
      game.toast('Cook at a lit campfire — stand close to one first.');
      return false;
    }
  }
  for (const [item, n] of Object.entries(recipe)) player.inventory[item] -= n;

  if (recipeId === 'cookedMeal') {
    player.inventory.cookedMeal += 1;
    game.addFeat('feast');
    game.toast('Cooked Meal ready — press 5 to eat it.');
  } else if (recipeId === 'driedMeat') {
    player.inventory.driedMeat += 1;
    game.addFeat('feast');
    game.toast('Dried Meat ready — press 8 to eat it. Keeps for the hard days.');
  } else if (recipeId === 'berryJam') {
    player.inventory.berryJam += 1;
    game.toast('Berry Jam jarred — press 7 to eat it.');
  } else if (recipeId === 'woodenSpear') {
    player.inventory.woodenSpear += 1;
    player.hasSpear = true;
    game.toast('Wooden Spear equipped — your strikes hit 60% harder.');
  } else if (recipeId === 'bandage') {
    player.inventory.bandage += 1;
  } else if (recipeId === 'torch') {
    player.inventory.torch += 1;
    player.hasTorch = true;
  } else if (recipeId === 'stoneAxe') {
    player.inventory.stoneAxe += 1;
    player.hasAxe = true;
    game.toast('Stone Axe equipped — gathering is twice as fast.');
  } else {
    // Placed structures: campfire, shelter, wall, spikes.
    const a = player.facing;
    const x = player.x + Math.cos(a) * 64;
    const y = player.y + Math.sin(a) * 64;
    const s = addStructure(game.world, recipeId, x, y);
    player.built += 1;
    if (recipeId === 'campfire') {
      game.addFeat('firstFire');
      game.toast('Campfire lit — its light keeps wolves back.');
    }
    if (recipeId === 'shelter') {
      game.addFeat('firstShelter');
      game.toast('Shelter raised — press E beside it at night to sleep.');
    }
    if (player.built >= 3) game.addFeat('builder');
    floater(game.world, s.x, s.y - 30, RECIPE_INFO[recipeId].name + ' built!', '#9dff8a');
  }
  game.sfx.craft();
  return true;
}

export function eatItem(game, item) {
  const player = game.player;
  if (item === 'berry' && player.inventory.berry > 0) {
    player.inventory.berry -= 1;
    player.hunger = Math.min(CONFIG.player.maxHunger, player.hunger + 12);
    game.toast('Ate a berry. +12 hunger.');
    game.sfx.eat();
    return true;
  }
  if (item === 'cookedMeal' && player.inventory.cookedMeal > 0) {
    player.inventory.cookedMeal -= 1;
    player.hunger = Math.min(CONFIG.player.maxHunger, player.hunger + 40);
    player.hp = Math.min(CONFIG.player.maxHealth, player.hp + 10);
    game.toast('Cooked Meal eaten. +40 hunger, +10 health.');
    game.sfx.eat();
    return true;
  }
  if (item === 'bandage' && player.inventory.bandage > 0) {
    player.inventory.bandage -= 1;
    player.hp = Math.min(CONFIG.player.maxHealth, player.hp + 25);
    game.toast('Bandage used. +25 health.');
    game.sfx.eat();
    return true;
  }
  if (item === 'berryJam' && player.inventory.berryJam > 0) {
    player.inventory.berryJam -= 1;
    player.hunger = Math.min(CONFIG.player.maxHunger, player.hunger + 30);
    player.hp = Math.min(CONFIG.player.maxHealth, player.hp + 5);
    game.toast('Berry Jam eaten. +30 hunger, +5 health.');
    game.sfx.eat();
    return true;
  }
  if (item === 'driedMeat' && player.inventory.driedMeat > 0) {
    player.inventory.driedMeat -= 1;
    player.hunger = Math.min(CONFIG.player.maxHunger, player.hunger + 55);
    game.toast('Dried Meat eaten. +55 hunger.');
    game.sfx.eat();
    return true;
  }
  return false;
}

// Sleep beside a shelter at night: skip to dawn, heal, cost hunger.
export function trySleep(game) {
  const player = game.player;
  const shelter = nearestStructure(game.world, 'shelter', player.x, player.y, 120);
  if (!shelter) {
    game.toast('No shelter nearby — build one (C, then Shelter).');
    return false;
  }
  if (!game.isNight()) {
    game.toast('Sleep is for the night — the shelter heals you while you rest.');
    return false;
  }
  player.hp = Math.min(CONFIG.player.maxHealth, player.hp + 30);
  player.hunger = Math.max(0, player.hunger - CONFIG.shelter.sleepHungerCost);
  game.skipToDawn();
  game.toast('You slept through the night. Dawn breaks over the vale.');
  return true;
}
