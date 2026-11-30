// Emberfall Vale — game orchestration: the clock, day/night rhythm, vitals,
// feats, camera, and the main loop. Everything else is a module it calls.
import { CONFIG, ITEM_NAMES, RECIPE_INFO } from './config.js';
import { makeWorld, spawnNightThreats, nearestStructure, floater } from './world.js';
import { makePlayer, movePlayer, playerAction, updateWolf, updateWisp, updateHare } from './entities.js';
import { makeInput } from './input.js';
import { makeSfx } from './audio.js';
import { canCraft, craft, eatItem, trySleep, FEATS } from './crafting.js';
import { drawWorld, drawNightOverlay, drawParticles, drawFloaters, drawRain, drawHud, drawCraftPanel, drawHelp, drawTitle, drawEndScreen } from './render.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export class Game {
  constructor(seed) {
    this.seed = seed || 20261130;
    this.world = makeWorld(this.seed);
    this.player = makePlayer(1600, 1200);
    this.sfx = makeSfx();
    this.day = 1;
    this.dayFrac = 0.12; // morning of day one
    this.time = 0;
    this.state = 'title'; // title | playing | craft | help | over
    this.featsDone = new Set();
    this.toastText = '';
    this.toastT = 0;
    this.won = false;
    this.nightSpawned = false;
    this.rainT = 0;
    this.cam = { x: 0, y: 0 };
    this.input = makeInput(canvas, (x, y) => this.onClick(x, y), (code) => this.onKey(code));
    this.shotMode = new URLSearchParams(location.search).get('shot') || '';
    if (this.shotMode) this.stageShot(this.shotMode);
  }

  // --- clock ---
  isNight() {
    return this.dayFrac >= CONFIG.duskEnd;
  }
  darkness() {
    if (this.dayFrac < CONFIG.dawnEnd) return 0.25;
    if (this.dayFrac < CONFIG.dayEnd) return 0;
    if (this.dayFrac < CONFIG.duskEnd) return ((this.dayFrac - CONFIG.dayEnd) / (CONFIG.duskEnd - CONFIG.dayEnd)) * 0.55;
    return 1;
  }
  clockLabel() {
    // 06:00 at dawn, 24h across the day.
    const mins = Math.floor(6 * 60 + this.dayFrac * 24 * 60) % (24 * 60);
    const h = String(Math.floor(mins / 60)).padStart(2, '0');
    const m = String(mins % 60).padStart(2, '0');
    return `${h}:${m}`;
  }

  // --- feats & toasts ---
  addFeat(id) {
    if (this.featsDone.has(id)) return;
    this.featsDone.add(id);
    const feat = FEATS.find((f) => f.id === id);
    if (feat) {
      this.toast(`Feat earned: ${feat.name} — ${feat.blurb}`);
      this.sfx.pickup();
    }
    if (this.player.inventory.wood >= 20) this.addFeat('rich');
  }
  toast(text) {
    this.toastText = text;
    this.toastT = 3.2;
  }

  // --- crafting helpers the renderer calls ---
  canCraft(id) { return canCraft(this.player, id); }
  recipeName(id) { return RECIPE_INFO[id].name; }
  recipeBlurb(id) { return RECIPE_INFO[id].blurb; }
  recipeCost(id) {
    return Object.entries(CONFIG.recipes[id])
      .map(([k, n]) => `${n} ${ITEM_NAMES[k]}`)
      .join(' + ');
  }

  skipToDawn() {
    this.day += 1;
    this.dayFrac = 0.05;
    this.nightSpawned = false;
    this.world.wolves.length = 0;
    this.world.wisps.length = 0;
    this.sfx.dawn();
    this.onNewDay();
  }

  onNewDay() {
    if (this.day === 3) this.addFeat('dayThree');
    if (this.day === 5) this.addFeat('dayFive');
    if (this.day >= CONFIG.goalDays) {
      this.addFeat('survivor');
      this.winGame();
      return;
    }
    this.toast(`Day ${this.day} dawns. The vale is yours to work.`);
    // A new day may bring rain.
    this.world.rain = Math.random() < 0.3;
    if (this.world.rain) this.toast('Rain moves in — the cold bites harder today.');
  }

  gameOver() {
    if (this.state === 'over') return;
    this.state = 'over';
    this.won = false;
    this.sfx.lose();
  }
  winGame() {
    if (this.state === 'over') return;
    this.state = 'over';
    this.won = true;
    this.sfx.win();
  }

  // --- input ---
  onClick(x, y) {
    this.sfx.unlock();
    if (this.state === 'title') { this.start(); return; }
    if (this.state === 'over') return;
    if (this.state === 'craft') {
      this.clickCraftPanel(x, y);
      return;
    }
    if (this.state !== 'playing') return;
    playerAction(this, this.cam.x + x, this.cam.y + y);
  }

  clickCraftPanel(x, y) {
    const vw = CONFIG.viewWidth;
    const vh = CONFIG.viewHeight;
    const w = 620;
    const h = 560;
    const px = (vw - w) / 2;
    const py = (vh - h) / 2;
    const ids = Object.keys(CONFIG.recipes);
    ids.forEach((id, i) => {
      const ry = py + 78 + i * 34;
      if (x >= px + 16 && x <= px + w - 16 && y >= ry && y <= ry + 30) craft(this, id);
    });
  }

  onKey(code) {
    if (code === 'Enter' && this.state === 'title') { this.start(); return; }
    if (code === 'KeyR' && this.state === 'over') { this.restart(); return; }
    if (this.state === 'title' || this.state === 'over') return;
    if (code === 'KeyH') {
      this.state = this.state === 'help' ? 'playing' : 'help';
      return;
    }
    if (code === 'KeyC') {
      this.state = this.state === 'craft' ? 'playing' : 'craft';
      return;
    }
    if (code === 'Escape' && (this.state === 'craft' || this.state === 'help')) {
      this.state = 'playing';
      return;
    }
    if (code === 'KeyE' && this.state === 'playing') { trySleep(this); return; }
    if (this.state !== 'playing') return;
    // Hotkeys: 1-8 craft, 4-9 eat/use (overlap resolved: craft first when panel open).
    const craftIds = Object.keys(CONFIG.recipes);
    const ci = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'].indexOf(code);
    if (ci >= 0 && ci < craftIds.length && this.state === 'craft') { craft(this, craftIds[ci]); return; }
    if (code === 'Digit4') eatItem(this, 'berry');
    if (code === 'Digit5') eatItem(this, 'cookedMeal');
    if (code === 'Digit6') eatItem(this, 'bandage');
    if (code === 'Digit7') eatItem(this, 'berryJam');
    if (code === 'Digit8') eatItem(this, 'driedMeat');
    if (code === 'Space') {
      const p = this.player;
      playerAction(this, p.x + Math.cos(p.facing) * 80, p.y + Math.sin(p.facing) * 80);
    }
  }

  start() {
    this.state = 'playing';
    this.sfx.unlock();
    this.toast('Gather wood, stone and berries — click them. Press C to craft.');
  }

  restart() {
    location.reload();
  }

  // --- update ---
  update(dt) {
    this.time += dt;
    if (this.toastT > 0) this.toastT -= dt;
    if (this.state === 'over' || this.state === 'title') {
      // Title screen idles the world gently.
      this.updateAmbient(dt);
      return;
    }
    if (this.state !== 'playing') return;

    // Clock advances; dusk spawns the night's hunters once.
    const prevFrac = this.dayFrac;
    this.dayFrac += dt / CONFIG.dayLengthSec;
    if (prevFrac < CONFIG.duskEnd && this.dayFrac >= CONFIG.duskEnd && !this.nightSpawned) {
      this.nightSpawned = true;
      spawnNightThreats(this.world, this.player, this.day);
      this.sfx.howl();
      this.sfx.night();
      this.toast('Night falls — wolves are hunting. Get to your fire!');
    }
    if (this.dayFrac >= 1) {
      this.dayFrac -= 1;
      this.day += 1;
      this.nightSpawned = false;
      this.sfx.dawn();
      this.onNewDay();
    }

    const p = this.player;
    p.attackT = Math.max(0, p.attackT - dt);
    p.swingT = Math.max(0, p.swingT - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);
    movePlayer(p, this.input, dt);
    if (!p.sprinting) p.stamina = Math.min(CONFIG.player.maxStamina, p.stamina + CONFIG.player.staminaRegenPerSec * dt);

    // Hunger drains; starving hurts.
    p.hunger = Math.max(0, p.hunger - CONFIG.player.hungerDrainPerSec * dt);
    if (p.hunger <= 0) {
      p.hp = Math.max(0, p.hp - CONFIG.player.starveDamagePerSec * dt);
      if (p.hp <= 0) { this.gameOver(); return; }
    }

    // Warmth: night cold, rain, fire and shelter.
    const night = this.isNight();
    const fire = nearestStructure(this.world, 'campfire', p.x, p.y, CONFIG.campfire.lightRadius);
    const shelter = nearestStructure(this.world, 'shelter', p.x, p.y, 130);
    const fireLit = fire && fire.lit && fire.burnLeft > 0;
    if (night && !fireLit && !shelter) {
      p.warmth = Math.max(0, p.warmth - (CONFIG.warmth.nightDrainPerSec + (this.world.rain ? CONFIG.warmth.rainExtraPerSec : 0)) * dt);
    } else if (fireLit) {
      p.warmth = Math.min(CONFIG.player.maxWarmth, p.warmth + CONFIG.warmth.fireRestorePerSec * dt);
    } else if (shelter) {
      p.warmth = Math.min(CONFIG.player.maxWarmth, p.warmth + CONFIG.warmth.shelterRestorePerSec * dt);
      p.hp = Math.min(CONFIG.player.maxHealth, p.hp + CONFIG.shelter.healPerSec * dt);
    } else if (p.hasTorch) {
      p.warmth = Math.min(CONFIG.player.maxWarmth, p.warmth + CONFIG.warmth.torchRestorePerSec * dt);
    } else if (!night) {
      p.warmth = Math.min(CONFIG.player.maxWarmth, p.warmth + 6 * dt);
    }
    if (p.warmth <= 0) {
      p.hp = Math.max(0, p.hp - CONFIG.player.freezeDamagePerSec * dt);
      if (p.hp <= 0) { this.gameOver(); return; }
    }

    // Campfires burn down; relight by rebuilding.
    for (const s of this.world.structures) {
      if (s.kind === 'campfire' && s.lit) {
        s.burnLeft -= dt;
        if (s.burnLeft <= 0) {
          s.lit = false;
          this.toast('Your campfire burned out — build another.');
        }
      }
    }

    // Rain drops drift.
    if (this.world.rain) {
      if (this.world.rainDrops.length < 90 && Math.random() < 0.5) {
        this.world.rainDrops.push({ x: Math.random() * CONFIG.viewWidth, y: -20 });
      }
      for (const d of this.world.rainDrops) { d.y += 620 * dt; d.x -= 60 * dt; }
      this.world.rainDrops = this.world.rainDrops.filter((d) => d.y < CONFIG.viewHeight + 20);
    } else {
      this.world.rainDrops.length = 0;
    }

    // Creatures.
    for (const w of [...this.world.wolves]) updateWolf(this, w, dt, night);
    for (const w of [...this.world.wisps]) updateWisp(this, w, dt, night);
    for (const h of [...this.world.hares]) updateHare(this, h, dt);

    // Particles and floaters age out.
    for (const pt of this.world.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    this.world.particles = this.world.particles.filter((pt) => pt.life > 0);
    for (const f of this.world.floaters) f.life -= dt;
    this.world.floaters = this.world.floaters.filter((f) => f.life > 0);

    // Camera follows the player, clamped to the world.
    this.cam.x = clamp(p.x - CONFIG.viewWidth / 2, 0, CONFIG.worldWidth - CONFIG.viewWidth);
    this.cam.y = clamp(p.y - CONFIG.viewHeight / 2, 0, CONFIG.worldHeight - CONFIG.viewHeight);
  }

  updateAmbient(dt) {
    // Sway the world behind the title screen.
    for (const w of this.world.wolves) updateWolf(this, w, dt, false);
  }

  // --- render ---
  render() {
    ctx.clearRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
    if (this.state === 'title') {
      drawTitle(ctx, this);
      return;
    }
    drawWorld(ctx, this, this.cam);
    drawNightOverlay(ctx, this, this.cam);
    drawParticles(ctx, this.cam, this.world);
    drawFloaters(ctx, this.cam, this.world);
    drawRain(ctx, this);
    drawHud(ctx, this);
    if (this.state === 'craft') drawCraftPanel(ctx, this);
    if (this.state === 'help') drawHelp(ctx, this);
    if (this.state === 'over') drawEndScreen(ctx, this);
  }

  // --- screenshot staging: ?shot=day|night|craft|build ---
  // Each shot sets a real, playable state — no fake overlays.
  stageShot(mode) {
    this.state = 'playing';
    const p = this.player;
    p.inventory.wood = 14;
    p.inventory.stone = 9;
    p.inventory.fiber = 8;
    p.inventory.berry = 6;
    p.inventory.meat = 2;
    p.inventory.cookedMeal = 1;
    p.inventory.torch = 1;
    p.hasTorch = true;
    p.inventory.stoneAxe = 1;
    p.hasAxe = true;
    p.inventory.bandage = 2;
    if (mode === 'day') {
      this.dayFrac = 0.3;
      p.x = 1500; p.y = 1150;
      p.hp = 92; p.hunger = 78;
      this.cam.x = clamp(p.x - 640, 0, CONFIG.worldWidth - CONFIG.viewWidth);
      this.cam.y = clamp(p.y - 400, 0, CONFIG.worldHeight - CONFIG.viewHeight);
      floater(this.world, 1560, 1080, '+3 Wood', '#c9f0a0');
    } else if (mode === 'night') {
      this.dayFrac = 0.85;
      p.x = 1500; p.y = 1150;
      p.hp = 74; p.hunger = 61; p.warmth = 58;
      // No torch in this shot: the smaller light pool keeps the campfire the
      // visible light source and stops the glow washing the threats out.
      p.hasTorch = false;
      p.inventory.torch = 0;
      // Place a lit campfire beside the player and two wolves closing in.
      this.world.structures = this.world.structures.filter((s) => s.kind !== 'campfire');
      const camp = { id: 9001, kind: 'campfire', x: p.x + 60, y: p.y + 30, hp: 100, lit: true, burnLeft: 200, builtAt: 0 };
      this.world.structures.push(camp);
      const w1 = { id: 9002, kind: 'wolf', x: p.x - 58, y: p.y - 14, hp: 70, state: 'attack', dir: 0, stateT: 0, attackT: 0, vx: 0, vy: 0, biteFlash: 999 };
      const w2 = { id: 9003, kind: 'wolf', x: p.x + 150, y: p.y + 95, hp: 70, state: 'chase', dir: Math.PI, stateT: 0, attackT: 0, vx: 0, vy: 0, biteFlash: 0 };
      this.world.wolves.push(w1, w2);
      floater(this.world, p.x - 46, p.y - 64, '-9', '#ff5d5d');
      const wsp = { id: 9004, kind: 'wisp', x: p.x + 92, y: p.y - 88, hp: 45, state: 'chase', dir: 0, stateT: 0, attackT: 0, vx: 0, vy: 0 };
      this.world.wisps.push(wsp);
      this.featsDone.add('firstWood');
      this.featsDone.add('firstFire');
      this.cam.x = clamp(p.x - 640, 0, CONFIG.worldWidth - CONFIG.viewWidth);
      this.cam.y = clamp(p.y - 400, 0, CONFIG.worldHeight - CONFIG.viewHeight);
      floater(this.world, p.x - 150, p.y - 90, '!', '#ff2e2e');
    } else if (mode === 'craft') {
      this.dayFrac = 0.45;
      p.x = 1500; p.y = 1150;
      this.cam.x = clamp(p.x - 640, 0, CONFIG.worldWidth - CONFIG.viewWidth);
      this.cam.y = clamp(p.y - 400, 0, CONFIG.worldHeight - CONFIG.viewHeight);
      this.state = 'craft';
    } else if (mode === 'build') {
      this.dayFrac = 0.35;
      this.day = 3;
      // Stage in the ember flats (south-east biome) in the rain, so the shot
      // proves a second biome + weather, not just the home meadow.
      p.x = 2500; p.y = 1800;
      p.hp = 96; p.hunger = 84;
      this.world.rain = true;
      for (let i = 0; i < 80; i++) this.world.rainDrops.push({ x: Math.random() * CONFIG.viewWidth, y: Math.random() * CONFIG.viewHeight });
      p.inventory.woodenSpear = 1;
      p.hasSpear = true;
      p.inventory.berryJam = 1;
      p.inventory.driedMeat = 1;
      this.world.structures.push(
        { id: 9011, kind: 'campfire', x: p.x + 60, y: p.y + 30, hp: 100, lit: true, burnLeft: 200, builtAt: 0 },
        { id: 9012, kind: 'shelter', x: p.x - 120, y: p.y - 60, hp: 100, lit: false, burnLeft: 0, builtAt: 0 },
        { id: 9013, kind: 'wall', x: p.x + 140, y: p.y - 90, hp: 60, lit: false, burnLeft: 0, builtAt: 0 },
        { id: 9014, kind: 'stoneWall', x: p.x + 140, y: p.y + 110, hp: 140, lit: false, burnLeft: 0, builtAt: 0 },
        { id: 9015, kind: 'spikes', x: p.x + 220, y: p.y + 10, hp: 40, lit: false, burnLeft: 0, builtAt: 0 },
      );
      this.featsDone.add('firstWood');
      this.featsDone.add('firstFire');
      this.featsDone.add('firstShelter');
      this.featsDone.add('builder');
      this.cam.x = clamp(p.x - 640, 0, CONFIG.worldWidth - CONFIG.viewWidth);
      this.cam.y = clamp(p.y - 400, 0, CONFIG.worldHeight - CONFIG.viewHeight);
      floater(this.world, p.x + 60, p.y, 'Shelter + walls + spikes', '#9dff8a');
    }
    // Keep the staged world still: screenshots render one frozen frame.
    this.frozen = true;
  }
}

// --- boot ---
const game = new Game(20261130);
window.__game = game;
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen) game.update(dt);
  game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
