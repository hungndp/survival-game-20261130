// Emberfall Vale — all drawing: the world, its creatures and structures,
// the day/night light, weather, and the HUD in the same painted art.
import { CONFIG, ITEM_NAMES } from './config.js';
import { clamp } from './random.js';

const GROUND = {
  meadow: '#7fae5a',
  pinewood: '#5d8a4e',
  ember: '#8a6f52',
  pond: '#4d8fb0',
};

// --- world ---
export function drawWorld(ctx, game, cam) {
  const { world } = game;
  const vw = CONFIG.viewWidth;
  const vh = CONFIG.viewHeight;

  // Ground: big soft biome patches, then a fine grass speckle.
  ctx.fillStyle = GROUND.meadow;
  ctx.fillRect(0, 0, vw, vh);
  drawBiomePatch(ctx, cam, 1700, 0, 1500, 1000, GROUND.pinewood);
  drawBiomePatch(ctx, cam, 2100, 1400, 1100, 1000, GROUND.ember);
  drawPond(ctx, cam);
  drawSpeckles(ctx, game, cam);

  // Gatherables and structures, sorted by y so nearer things overlap.
  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, f: () => drawTree(ctx, cam, t, game.time) });
  for (const r of world.rocks) drawables.push({ y: r.y, f: () => drawRock(ctx, cam, r) });
  for (const b of world.bushes) drawables.push({ y: b.y, f: () => drawBush(ctx, cam, b) });
  for (const g of world.grass) drawables.push({ y: g.y, f: () => drawGrassTuft(ctx, cam, g) });
  for (const s of world.structures) drawables.push({ y: s.y, f: () => drawStructure(ctx, cam, s, game.time) });
  for (const h of world.hares) drawables.push({ y: h.y, f: () => drawHare(ctx, cam, h) });
  for (const w of world.wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, cam, w) });
  for (const w of world.wisps) drawables.push({ y: w.y, f: () => drawWisp(ctx, cam, w, game.time) });
  drawables.push({ y: game.player.y, f: () => drawPlayer(ctx, cam, game) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();
  // Particles and floaters are drawn by the caller AFTER the night
  // overlay, so pickups and warnings stay readable in the dark.
}

function toScreen(cam, x, y) {
  return { x: x - cam.x, y: y - cam.y };
}

function drawBiomePatch(ctx, cam, x, y, w, h, color) {
  const s = toScreen(cam, x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(s.x + w / 2, s.y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPond(ctx, cam) {
  const s = toScreen(cam, 1600, 1850);
  ctx.fillStyle = '#3f7f9e';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, 420, 260, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5aa3c4';
  ctx.beginPath();
  ctx.ellipse(s.x - 40, s.y - 20, 340, 200, 0, 0, Math.PI * 2);
  ctx.fill();
  // Reeds at the pond's edge.
  ctx.strokeStyle = '#2f6b4a';
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rx = s.x + Math.cos(a) * 400;
    const ry = s.y + Math.sin(a) * 245;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + 4, ry - 26);
    ctx.stroke();
  }
}

function drawSpeckles(ctx, game, cam) {
  // Deterministic speckle from the world seed: cheap grass dots.
  const rngSeed = game.world.seed;
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 160; i++) {
    const x = ((i * 7919 + rngSeed * 13) % CONFIG.worldWidth) - cam.x;
    const y = ((i * 104729 + rngSeed * 7) % CONFIG.worldHeight) - cam.y;
    if (x < -10 || x > CONFIG.viewWidth + 10 || y < -10 || y > CONFIG.viewHeight + 10) continue;
    ctx.fillRect(x, y, 3, 3);
  }
}

function drawTree(ctx, cam, t, time) {
  const s = toScreen(cam, t.x, t.y);
  if (s.x < -60 || s.x > CONFIG.viewWidth + 60 || s.y < -120 || s.y > CONFIG.viewHeight + 60) return;
  const sway = Math.sin(time * 1.2 + t.sway) * 3;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(s.x - 4, s.y - 18, 8, 20);
  if (t.kind === 'pine') {
    ctx.fillStyle = '#2f6b3a';
    for (let i = 0; i < 3; i++) {
      const w = 46 - i * 12;
      ctx.beginPath();
      ctx.moveTo(s.x + sway - w / 2, s.y - 14 - i * 22);
      ctx.lineTo(s.x + sway, s.y - 52 - i * 22);
      ctx.lineTo(s.x + sway + w / 2, s.y - 14 - i * 22);
      ctx.closePath();
      ctx.fill();
    }
  } else if (t.kind === 'snag') {
    ctx.strokeStyle = '#4a3524';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 16);
    ctx.lineTo(s.x - 8, s.y - 52);
    ctx.moveTo(s.x, s.y - 30);
    ctx.lineTo(s.x + 12, s.y - 58);
    ctx.stroke();
    ctx.fillStyle = '#e86a3c';
    ctx.beginPath();
    ctx.arc(s.x + 12, s.y - 60, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#4a7d3a';
    ctx.beginPath();
    ctx.arc(s.x + sway, s.y - 44, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d9a48';
    ctx.beginPath();
    ctx.arc(s.x + sway - 12, s.y - 34, 16, 0, Math.PI * 2);
    ctx.arc(s.x + sway + 12, s.y - 36, 15, 0, Math.PI * 2);
    ctx.fill();
  }
  if (t.hits < CONFIG.gather.treeHits) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${'✕'.repeat(CONFIG.gather.treeHits - t.hits)}`, s.x - 8, s.y - 66);
  }
}

function drawRock(ctx, cam, r) {
  const s = toScreen(cam, r.x, r.y);
  if (s.x < -40 || s.x > CONFIG.viewWidth + 40 || s.y < -40 || s.y > CONFIG.viewHeight + 40) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(r.rot);
  ctx.fillStyle = '#8d9299';
  ctx.beginPath();
  ctx.moveTo(-r.size, 6);
  ctx.lineTo(-r.size * 0.6, -r.size * 0.8);
  ctx.lineTo(r.size * 0.5, -r.size);
  ctx.lineTo(r.size, 2);
  ctx.lineTo(r.size * 0.4, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9adb3';
  ctx.beginPath();
  ctx.moveTo(-r.size * 0.6, -r.size * 0.8);
  ctx.lineTo(r.size * 0.5, -r.size);
  ctx.lineTo(r.size * 0.2, -r.size * 0.2);
  ctx.lineTo(-r.size * 0.3, -r.size * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, cam, b) {
  const s = toScreen(cam, b.x, b.y);
  if (s.x < -40 || s.x > CONFIG.viewWidth + 40 || s.y < -40 || s.y > CONFIG.viewHeight + 40) return;
  ctx.fillStyle = '#3c7a3f';
  ctx.beginPath();
  ctx.arc(s.x - 10, s.y - 6, 12, 0, Math.PI * 2);
  ctx.arc(s.x + 10, s.y - 6, 12, 0, Math.PI * 2);
  ctx.arc(s.x, s.y - 14, 14, 0, Math.PI * 2);
  ctx.fill();
  if (b.hits > 0) {
    ctx.fillStyle = '#ff5d7e';
    for (const [dx, dy] of [[-8, -12], [6, -16], [12, -6], [-2, -4]]) {
      ctx.beginPath();
      ctx.arc(s.x + dx, s.y + dy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGrassTuft(ctx, cam, g) {
  const s = toScreen(cam, g.x, g.y);
  if (s.x < -20 || s.x > CONFIG.viewWidth + 20 || s.y < -20 || s.y > CONFIG.viewHeight + 20) return;
  ctx.strokeStyle = '#e8d76a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x - 6, s.y);
  ctx.lineTo(s.x - 9, s.y - 14);
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(s.x, s.y - 17);
  ctx.moveTo(s.x + 6, s.y);
  ctx.lineTo(s.x + 9, s.y - 13);
  ctx.stroke();
}

function drawStructure(ctx, cam, s, time) {
  const p = toScreen(cam, s.x, s.y);
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#7a7d84';
    ctx.beginPath();
    ctx.arc(p.x - 10, p.y + 4, 7, 0, Math.PI * 2);
    ctx.arc(p.x + 10, p.y + 4, 7, 0, Math.PI * 2);
    ctx.arc(p.x, p.y + 8, 8, 0, Math.PI * 2);
    ctx.fill();
    if (s.lit && s.burnLeft > 0) {
      const flick = Math.sin(time * 9) * 3 + Math.sin(time * 23) * 2;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(p.x - 14, p.y + 2);
      ctx.quadraticCurveTo(p.x + flick, p.y - 42, p.x + 14, p.y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath();
      ctx.moveTo(p.x - 7, p.y + 2);
      ctx.quadraticCurveTo(p.x - flick, p.y - 26, p.x + 7, p.y + 2);
      ctx.closePath();
      ctx.fill();
      // Rising embers.
      ctx.fillStyle = '#ffb02e';
      for (let i = 0; i < 3; i++) {
        const ey = p.y - 34 - ((time * 22 + i * 13) % 26);
        ctx.beginPath();
        ctx.arc(p.x - 8 + i * 8 + Math.sin(time * 5 + i) * 3, ey, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }
  if (s.kind === 'shelter') {
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath();
    ctx.moveTo(p.x - 34, p.y + 10);
    ctx.lineTo(p.x, p.y - 34);
    ctx.lineTo(p.x + 34, p.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d3a1e';
    ctx.fillRect(p.x - 34, p.y + 8, 68, 6);
    ctx.fillStyle = '#2b1c10';
    ctx.beginPath();
    ctx.arc(p.x, p.y + 2, 10, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (s.kind === 'wall') {
    ctx.fillStyle = '#9a6b3f';
    ctx.fillRect(p.x - 26, p.y - 26, 52, 30);
    ctx.fillStyle = '#7a4f28';
    for (let i = -20; i <= 20; i += 13) ctx.fillRect(p.x + i, p.y - 26, 3, 30);
    ctx.fillStyle = '#c9a06a';
    ctx.fillRect(p.x - 26, p.y - 30, 52, 5);
    return;
  }
  if (s.kind === 'stoneWall') {
    ctx.fillStyle = '#8d9299';
    ctx.fillRect(p.x - 27, p.y - 28, 54, 32);
    ctx.fillStyle = '#6f747b';
    ctx.fillRect(p.x - 27, p.y - 14, 54, 3);
    ctx.fillRect(p.x - 27, p.y + 0, 54, 3);
    ctx.fillRect(p.x - 10, p.y - 28, 3, 14);
    ctx.fillRect(p.x + 8, p.y - 14, 3, 14);
    ctx.fillRect(p.x - 2, p.y + 0, 3, 4);
    ctx.fillStyle = '#aeb4ba';
    ctx.fillRect(p.x - 27, p.y - 32, 54, 5);
    return;
  }
  if (s.kind === 'spikes') {
    ctx.fillStyle = '#6b4a2f';
    ctx.beginPath();
    ctx.moveTo(p.x - 18, p.y + 8);
    ctx.lineTo(p.x + 18, p.y + 8);
    ctx.lineTo(p.x + 14, p.y - 2);
    ctx.lineTo(p.x - 14, p.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d8d3c8';
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(p.x + dx - 5, p.y - 2);
      ctx.lineTo(p.x + dx, p.y - 20);
      ctx.lineTo(p.x + dx + 5, p.y - 2);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawHare(ctx, cam, h) {
  const s = toScreen(cam, h.x, h.y);
  ctx.fillStyle = '#d8c9a8';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, 13, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(s.x + 10, s.y - 6, 7, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d8c9a8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x + 8, s.y - 10);
  ctx.lineTo(s.x + 6, s.y - 22);
  ctx.moveTo(s.x + 12, s.y - 10);
  ctx.lineTo(s.x + 13, s.y - 22);
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(s.x + 13, s.y - 7, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawWolf(ctx, cam, w) {
  const s = toScreen(cam, w.x, w.y);
  const flash = w.biteFlash > 0;
  ctx.fillStyle = flash ? '#ff5d5d' : '#3a3f4a';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Faint rim so the dark body reads against the night ground.
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const fx = Math.cos(w.dir);
  const fy = Math.sin(w.dir);
  ctx.beginPath();
  ctx.arc(s.x + fx * 20, s.y + fy * 20 - 4, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s.x + fx * 20 - 6, s.y + fy * 20 - 12);
  ctx.lineTo(s.x + fx * 20 - 2, s.y + fy * 20 - 22);
  ctx.lineTo(s.x + fx * 20 + 3, s.y + fy * 20 - 12);
  ctx.closePath();
  ctx.fill();
  // Tail and legs.
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x - fx * 20, s.y - 2);
  ctx.lineTo(s.x - fx * 32, s.y - 10);
  ctx.stroke();
  // Glowing eyes — the danger reads first at night.
  ctx.fillStyle = w.state === 'chase' || w.state === 'attack' ? '#ff2e2e' : '#ffb02e';
  ctx.beginPath();
  ctx.arc(s.x + fx * 24 - fy * 4, s.y + fy * 24 - 6, 2.4, 0, Math.PI * 2);
  ctx.arc(s.x + fx * 24 + fy * 4, s.y + fy * 24 - 2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  if (w.state === 'chase' || w.state === 'attack') {
    ctx.fillStyle = '#ff2e2e';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', s.x, s.y - 32);
    ctx.textAlign = 'left';
  }
  if (w.hp < CONFIG.wolf.maxHealth) drawMiniBar(ctx, s.x - 18, s.y - 34, 36, w.hp / CONFIG.wolf.maxHealth, '#ff5d5d');
}

function drawWisp(ctx, cam, w, time) {
  const s = toScreen(cam, w.x, w.y);
  const bob = Math.sin(time * 3 + w.id) * 4;
  const glow = 0.55 + Math.sin(time * 5 + w.id) * 0.2;
  ctx.fillStyle = `rgba(120,220,255,${glow})`;
  ctx.beginPath();
  ctx.arc(s.x, s.y + bob - 8, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(200,245,255,0.9)';
  ctx.beginPath();
  ctx.arc(s.x - 4, s.y + bob - 10, 5, 0, Math.PI * 2);
  ctx.arc(s.x + 5, s.y + bob - 8, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#06222e';
  ctx.beginPath();
  ctx.arc(s.x - 3, s.y + bob - 9, 1.8, 0, Math.PI * 2);
  ctx.arc(s.x + 4, s.y + bob - 9, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (w.hp < CONFIG.wisp.maxHealth) drawMiniBar(ctx, s.x - 16, s.y - 30 + bob, 32, w.hp / CONFIG.wisp.maxHealth, '#7adcff');
}

function drawPlayer(ctx, cam, game) {
  const p = game.player;
  const s = toScreen(cam, p.x, p.y);
  const bob = p.moving ? Math.sin(game.time * 12) * 2 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body, rim-lit so the keeper reads against the night ground.
  ctx.fillStyle = p.hurtT > 0 ? '#ff8a8a' : '#3f6fb5';
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 12);
  ctx.quadraticCurveTo(s.x - 14, s.y - 6, s.x, s.y - 12);
  ctx.quadraticCurveTo(s.x + 14, s.y - 6, s.x + 12, s.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Hooded head + face.
  ctx.fillStyle = '#33598f';
  ctx.beginPath();
  ctx.arc(s.x, s.y - 16, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(s.x + Math.cos(p.facing) * 3, s.y - 15, 6, 0, Math.PI * 2);
  ctx.fill();
  // Axe in hand when owned, torch glow handled by the light pass.
  if (p.hasAxe) {
    const ax = s.x + Math.cos(p.facing) * 18;
    const ay = s.y + Math.sin(p.facing) * 18;
    ctx.strokeStyle = '#8a5a34';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.arc(ax, ay, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Swing arc.
  if (p.swingT > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 34, p.facing - 0.9, p.facing + 0.9);
    ctx.stroke();
  }
  if (p.hp < CONFIG.player.maxHealth) drawMiniBar(ctx, s.x - 18, s.y - 36, 36, p.hp / CONFIG.player.maxHealth, '#7ddb6a');
}

function drawMiniBar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, 6);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), 4);
}

export function drawParticles(ctx, cam, world) {
  for (const p of world.particles) {
    const s = toScreen(cam, p.x, p.y);
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(s.x - p.size / 2, s.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

export function drawFloaters(ctx, cam, world) {
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    const s = toScreen(cam, f.x, f.y - (1.4 - f.life) * 30);
    ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, s.x, s.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// --- light & weather ---
export function drawNightOverlay(ctx, game, cam) {
  const darkness = game.darkness();
  if (darkness <= 0.01) return;
  const vw = CONFIG.viewWidth;
  const vh = CONFIG.viewHeight;
  const lights = [];
  const p = game.player;
  lights.push({ x: p.x - cam.x, y: p.y - cam.y, r: p.hasTorch ? 170 : 120 });
  for (const s of game.world.structures) {
    if (s.kind === 'campfire' && s.lit && s.burnLeft > 0) lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: 230 });
    if (s.kind === 'shelter') lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: 90 });
  }
  // Build the darkness on an OFFSCREEN canvas, then stamp it over the
  // world. (destination-out on the main canvas would erase the world
  // sprites too, washing the whole light pool out to flat green.)
  const oc = drawNightOverlay._oc || (drawNightOverlay._oc = document.createElement('canvas'));
  oc.width = vw; oc.height = vh;
  const octx = oc.getContext('2d');
  octx.clearRect(0, 0, vw, vh);
  octx.fillStyle = `rgba(8,12,38,${(darkness * 0.82).toFixed(3)})`;
  octx.fillRect(0, 0, vw, vh);
  octx.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const g = octx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
    // Never fully erase the dark: the lit ground stays dimmed, so the
    // light reads as a pool, not a blown-out hole.
    g.addColorStop(0, 'rgba(0,0,0,0.62)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    octx.fill();
  }
  octx.globalCompositeOperation = 'source-over';
  ctx.drawImage(oc, 0, 0);
  // Warm tint inside the firelight.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of game.world.structures) {
    if (s.kind === 'campfire' && s.lit && s.burnLeft > 0) {
      const x = s.x - cam.x;
      const y = s.y - cam.y;
      const g = ctx.createRadialGradient(x, y, 4, x, y, 100);
      g.addColorStop(0, 'rgba(255,150,40,0.12)');
      g.addColorStop(1, 'rgba(255,150,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 100, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawRain(ctx, game) {
  if (!game.world.rain) return;
  ctx.strokeStyle = 'rgba(180,210,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const d of game.world.rainDrops) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 4, d.y + 16);
  }
  ctx.stroke();
}

// --- HUD ---
export function drawHud(ctx, game) {
  const p = game.player;
  const vw = CONFIG.viewWidth;
  ctx.save();
  // Top-left panel: vitals.
  panel(ctx, 12, 12, 300, 118, 'rgba(20,26,20,0.72)');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`Day ${game.day}  •  ${game.clockLabel()}`, 24, 36);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = game.isNight() ? '#9db8ff' : '#ffe08a';
  ctx.fillText(game.isNight() ? '☾ Night — stay by the fire' : '☀ Day — gather and build', 24, 56);
  bar(ctx, 24, 66, 276, 12, p.hp / CONFIG.player.maxHealth, '#7ddb6a', 'HP');
  bar(ctx, 24, 84, 276, 12, p.hunger / CONFIG.player.maxHunger, '#ffb02e', 'Food');
  bar(ctx, 24, 102, 276, 12, p.stamina / CONFIG.player.maxStamina, '#6ec6ff', 'Run');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('HP', 26, 76);
  ctx.fillText('Food', 26, 94);
  ctx.fillText('Run', 26, 112);
  // Warmth, only when it matters.
  if (game.isNight() || p.warmth < 99) {
    bar(ctx, 24, 120, 276, 8, p.warmth / CONFIG.player.maxWarmth, '#ff7a5d', 'Warm');
  }

  // Objective line under the vitals.
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`Goal: survive to the dawn of Day ${CONFIG.goalDays}  •  Feats ${game.featsDone.size}/${FEAT_COUNT}`, 12, 152);

  // Inventory bar along the bottom.
  const items = ['wood', 'stone', 'fiber', 'berry', 'meat', 'cookedMeal', 'torch', 'stoneAxe', 'bandage'];
  const slotW = 62;
  const totalW = items.length * slotW + 10;
  const x0 = (vw - totalW) / 2;
  const y0 = CONFIG.viewHeight - 64;
  panel(ctx, x0 - 6, y0 - 6, totalW + 12, 58, 'rgba(20,26,20,0.72)');
  items.forEach((item, i) => {
    const x = x0 + i * slotW;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, y0, 56, 46);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(x + 0.5, y0 + 0.5, 56, 46);
    // Drawn chip icon (no emoji font in headless Chrome): a coloured
    // square with the item's initial, so the slot reads at a glance.
    ctx.fillStyle = ITEM_CHIP[item];
    ctx.fillRect(x + 5, y0 + 7, 20, 20);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_CHIP_LETTER[item], x + 15, y0 + 22);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(String(p.inventory[item] || 0), x + 30, y0 + 24);
    ctx.fillStyle = '#cfd6c2';
    ctx.font = '10px sans-serif';
    ctx.fillText(ITEM_NAMES[item], x + 4, y0 + 41);
  });

  drawMinimap(ctx, game);
  drawToast(ctx, game);
  drawDayDial(ctx, game);
}

const FEAT_COUNT = 12;
// Inventory chip colours + initial letters (drawn, not emoji).
export const ITEM_CHIP = {
  wood: '#8a5a34', stone: '#8d9299', fiber: '#c9a83c', berry: '#c94a6b', meat: '#b06a4a',
  cookedMeal: '#d97b2e', torch: '#e86a1e', stoneAxe: '#7a7d84', bandage: '#e8e8e8',
};
export const ITEM_CHIP_LETTER = {
  wood: 'W', stone: 'S', fiber: 'F', berry: 'B', meat: 'M',
  cookedMeal: 'C', torch: 'T', stoneAxe: 'A', bandage: '+',
};

function panel(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function drawMinimap(ctx, game) {
  const w = 150;
  const h = 112;
  const x = CONFIG.viewWidth - w - 12;
  const y = 12;
  panel(ctx, x, y, w, h, 'rgba(20,26,20,0.72)');
  const sx = w / CONFIG.worldWidth;
  const sy = h / CONFIG.worldHeight;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 2, y + 2, w - 4, h - 4);
  ctx.clip();
  ctx.fillStyle = GROUND.meadow;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = GROUND.pinewood;
  ctx.beginPath();
  ctx.ellipse(x + (1700 + 750) * sx, y + 500 * sy, 750 * sx, 500 * sy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = GROUND.ember;
  ctx.beginPath();
  ctx.ellipse(x + (2100 + 550) * sx, y + (1400 + 500) * sy, 550 * sx, 500 * sy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4d8fb0';
  ctx.beginPath();
  ctx.ellipse(x + 1600 * sx, y + 1850 * sy, 420 * sx, 260 * sy, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const s of game.world.structures) {
    ctx.fillStyle = s.kind === 'campfire' ? '#ff9d2e' : '#e8e8d8';
    ctx.fillRect(x + s.x * sx - 2, y + s.y * sy - 2, 4, 4);
  }
  for (const wlf of game.world.wolves) {
    ctx.fillStyle = '#ff2e2e';
    ctx.beginPath();
    ctx.arc(x + wlf.x * sx, y + wlf.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + game.player.x * sx, y + game.player.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + game.player.x * sx, y + game.player.y * sy, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('VALE MAP', x + 6, y + h - 6);
}

function drawDayDial(ctx, game) {
  const cx = CONFIG.viewWidth - 90;
  const cy = 214;
  panel(ctx, cx - 58, cy - 58, 116, 116, 'rgba(20,26,20,0.72)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#1d2b4a';
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.arc(0, 0, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (game.dayFrac < 0.68 ? game.dayFrac / 0.68 : 1));
  ctx.fill();
  ctx.fillStyle = '#1d2b4a';
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  const a = -Math.PI / 2 + Math.PI * 2 * game.dayFrac;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
  ctx.stroke();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.arc(Math.cos(a) * 38, Math.sin(a) * 38, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(game.isNight() ? 'NIGHT' : 'DAY ' + game.day, cx, cy + 52);
  ctx.textAlign = 'left';
}

function drawToast(ctx, game) {
  if (!game.toastText || game.toastT <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(game.toastT, 0, 1);
  ctx.font = 'bold 16px sans-serif';
  const w = ctx.measureText(game.toastText).width + 28;
  panel(ctx, (CONFIG.viewWidth - w) / 2, CONFIG.viewHeight - 128, w, 34, 'rgba(20,26,20,0.85)');
  ctx.fillStyle = '#ffe9b0';
  ctx.textAlign = 'center';
  ctx.fillText(game.toastText, CONFIG.viewWidth / 2, CONFIG.viewHeight - 106);
  ctx.restore();
  ctx.textAlign = 'left';
}

// --- panels ---
export function drawCraftPanel(ctx, game) {
  const vw = CONFIG.viewWidth;
  const vh = CONFIG.viewHeight;
  ctx.fillStyle = 'rgba(8,12,8,0.72)';
  ctx.fillRect(0, 0, vw, vh);
  const w = 620;
  const h = 560;
  const x = (vw - w) / 2;
  const y = (vh - h) / 2;
  panel(ctx, x, y, w, h, '#22301f');
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Craft & Build  —  press C to close', x + 24, y + 40);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#cfd6c2';
  ctx.fillText('Click a recipe to make it. Structures appear in front of you.', x + 24, y + 64);
  const ids = Object.keys(CONFIG.recipes);
  ids.forEach((id, i) => {
    const ry = y + 78 + i * 34;
    const can = game.canCraft(id);
    ctx.fillStyle = can ? 'rgba(125,219,106,0.18)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x + 16, ry, w - 32, 30);
    ctx.strokeStyle = can ? '#7ddb6a' : 'rgba(255,255,255,0.2)';
    ctx.strokeRect(x + 16.5, ry + 0.5, w - 32, 30);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`${i + 1}. ${game.recipeName(id)}`, x + 28, ry + 20);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#cfd6c2';
    ctx.fillText(game.recipeBlurb(id), x + 250, ry + 20);
    ctx.fillStyle = can ? '#9dff8a' : '#ff9d8a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(game.recipeCost(id), x + w - 28, ry + 20);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('Your pack:', x + 24, y + h - 56);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#fff';
  const pack = Object.entries(game.player.inventory)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${ITEM_NAMES[k]} ${n}`)
    .join('  •  ');
  ctx.fillText(pack || 'Empty — go gather: click a tree, rock, bush or grass tuft.', x + 24, y + h - 32);
}

export function drawHelp(ctx, game) {
  const vw = CONFIG.viewWidth;
  const vh = CONFIG.viewHeight;
  ctx.fillStyle = 'rgba(8,12,8,0.78)';
  ctx.fillRect(0, 0, vw, vh);
  const w = 640;
  const h = 430;
  const x = (vw - w) / 2;
  const y = (vh - h) / 2;
  panel(ctx, x, y, w, h, '#22301f');
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('How to survive the vale', x + 28, y + 46);
  const lines = [
    ['Move', 'WASD or arrow keys. Hold Shift to sprint (drains Run).'],
    ['Gather / fight', 'Click a tree, rock, bush or grass tuft to gather it.'],
    ['           ', 'Click a wolf, wisp or hare to strike it.'],
    ['Craft', 'Press C, then click a recipe (or keys 1-8).'],
    ['Eat / use', 'Keys 4-9: berries, meals, bandages. 7 lights a torch.'],
    ['Sleep', 'Press E beside your shelter at night to skip to dawn.'],
    ['Day & night', 'Gather by day. At night wolves hunt — the cold bites too.'],
    ['Warmth', 'Stand by a lit campfire or in your shelter to warm up.'],
    ['Goal', `Survive to the dawn of Day ${CONFIG.goalDays}. Earn all ${FEAT_COUNT} feats.`],
    ['Feats', game.featsDone.size + ' earned: ' + [...game.featsDone].join(', ')],
  ];
  ctx.font = '15px sans-serif';
  lines.forEach(([k, v], i) => {
    const ly = y + 84 + i * 32;
    ctx.fillStyle = '#9dff8a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(k, x + 28, ly);
    ctx.fillStyle = '#fff';
    ctx.font = '15px sans-serif';
    ctx.fillText(v, x + 150, ly);
  });
  ctx.fillStyle = '#cfd6c2';
  ctx.font = '13px sans-serif';
  ctx.fillText('Press H to close. Good luck, keeper of the ember.', x + 28, y + h - 24);
}

export function drawTitle(ctx, game) {
  const vw = CONFIG.viewWidth;
  const vh = CONFIG.viewHeight;
  // Painted dusk backdrop behind the title.
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, '#2b3a6b');
  g.addColorStop(0.55, '#7a5a8a');
  g.addColorStop(1, '#e86a3c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);
  ctx.fillStyle = '#1d2b1a';
  ctx.beginPath();
  ctx.moveTo(0, vh);
  ctx.lineTo(0, vh - 180);
  ctx.lineTo(220, vh - 300);
  ctx.lineTo(480, vh - 190);
  ctx.lineTo(760, vh - 320);
  ctx.lineTo(1020, vh - 200);
  ctx.lineTo(vw, vh - 280);
  ctx.lineTo(vw, vh);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.arc(vw - 260, 150, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff2c8';
  ctx.beginPath();
  ctx.arc(vw - 260, 150, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL VALE', vw / 2, 220);
  ctx.font = '22px Georgia, serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('A 7-day survival game — gather, craft, build, and outlast the night', vw / 2, 268);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#fff';
  const lines = [
    '3 biomes: meadow, pinewood, ember flats  •  day & night with real cold',
    'Wolves hunt at night  •  Wisps drift from Night 3  •  Campfires keep them back',
    'Gather wood, stone, fiber, berries — craft axes, torches, shelters, walls, spikes',
    `Survive to the dawn of Day ${CONFIG.goalDays}  •  ${FEAT_COUNT} feats to earn`,
  ];
  lines.forEach((l, i) => ctx.fillText(l, vw / 2, 330 + i * 32));
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Click or press Enter to begin  •  H for help', vw / 2, 500);
  ctx.fillStyle = '#cfd6c2';
  ctx.font = '15px sans-serif';
  ctx.fillText('WASD move  •  Click gather & fight  •  C craft  •  E sleep by a shelter', vw / 2, 540);
  ctx.textAlign = 'left';
}

export function drawEndScreen(ctx, game) {
  const vw = CONFIG.viewWidth;
  const vh = CONFIG.viewHeight;
  ctx.fillStyle = game.won ? 'rgba(20,40,20,0.82)' : 'rgba(30,8,8,0.82)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText(game.won ? 'THE VALE IS YOURS' : 'THE VALE CLAIMS YOU', vw / 2, 250);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(
    game.won
      ? `You saw the dawn of Day ${CONFIG.goalDays}. ${game.featsDone.size} of ${FEAT_COUNT} feats earned.`
      : `You fell on Day ${game.day}. ${game.featsDone.size} of ${FEAT_COUNT} feats earned — try again, keeper.`,
    vw / 2,
    310,
  );
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.fillText(`Gathered ${game.player.gathered} times  •  Built ${game.player.built} structures  •  Drove off ${game.player.kills} threats`, vw / 2, 350);
  ctx.fillStyle = '#9dff8a';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Feats: ' + [...game.featsDone].join(', '), vw / 2, 400);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R to play again', vw / 2, 470);
  ctx.textAlign = 'left';
}
