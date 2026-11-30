// Character select: four fighters, two players. P1 moves with A/D and
// locks with F (or Enter, or a click); P2 moves with ←/→ and locks with ,
// (comma). A fighter locked by one player cannot be picked by the other —
// the cursor skips taken cards and a lock on a taken card does nothing.
// Draws the screen only; the world owns the cursor/lock state, main.js
// routes keys and clicks here, and startMatch rebuilds the fighters from
// the picks. No combat runs while selecting.
import { CONFIG } from './config.js';
import { FIGHTERS, ROSTER } from './fighters.js';
import { roundRect } from './canvas.js';
import { drawStage } from './stage.js';
import { drawFighter } from './characters.js';

const { WIDTH, HEIGHT, COLORS } = CONFIG;

// Four cards in a row. Wide enough for a 1.5x portrait, a name, a blurb
// and three stat bars — readable at the contact-sheet cover size.
export const SELECT_CARDS = ROSTER.map((id, i) => ({
  id,
  x: 40 + i * 305,
  y: 190,
  w: 285,
  h: 450,
}));

const CURSOR_COLORS = ['#ff8a3d', '#7fd4ff'];

function statBar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(8,12,16,0.7)';
  roundRect(ctx, x, y, w, 10, 5);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(6, w * frac), 10, 5);
  ctx.fill();
}

export function cardAt(x, y) {
  for (let i = 0; i < SELECT_CARDS.length; i += 1) {
    const c = SELECT_CARDS[i];
    if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return i;
  }
  return -1;
}

function isTaken(world, idx, byPlayer) {
  const other = 1 - byPlayer;
  return world.selectLock[other] === ROSTER[idx];
}

export function moveSelectCursor(world, player, dir) {
  if (world.selectLock[player]) return; // locked in: cursor stays put
  let idx = world.selectCursor[player];
  for (let step = 0; step < ROSTER.length; step += 1) {
    idx = (idx + dir + ROSTER.length) % ROSTER.length;
    if (!isTaken(world, idx, player)) {
      world.selectCursor[player] = idx;
      return;
    }
  }
}

export function confirmSelect(world, player) {
  if (world.selectLock[player]) return false;
  const idx = world.selectCursor[player];
  if (isTaken(world, idx, player)) return false;
  world.selectLock[player] = ROSTER[idx];
  return true;
}

export function bothLocked(world) {
  return !!world.selectLock[0] && !!world.selectLock[1];
}

// A mouse click is P1's pick: click a card to move P1's cursor there,
// click the card P1 is already on to lock it in.
export function clickSelect(world, x, y) {
  const idx = cardAt(x, y);
  if (idx === -1 || world.selectLock[0]) return false;
  if (isTaken(world, idx, 0)) return false;
  if (world.selectCursor[0] === idx) return confirmSelect(world, 0);
  world.selectCursor[0] = idx;
  return false;
}

export function drawSelect(ctx, world, t) {
  drawStage(ctx, t);
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.banner;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(10,14,20,0.85)';
  ctx.strokeText('CHOOSE YOUR FIGHTER', WIDTH / 2, 100);
  ctx.fillText('CHOOSE YOUR FIGHTER', WIDTH / 2, 100);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('4 FIGHTERS  ·  BEST OF 3  ·  60 SECONDS', WIDTH / 2, 140);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(
    'P1: A / D to choose · F to lock in (or click)      P2: ← / → to choose · , to lock in',
    WIDTH / 2,
    172,
  );

  for (let i = 0; i < SELECT_CARDS.length; i += 1) {
    const c = SELECT_CARDS[i];
    const def = FIGHTERS[c.id];
    const takenBy = world.selectLock[0] === c.id ? 0 : world.selectLock[1] === c.id ? 1 : -1;
    // Card body.
    ctx.fillStyle = takenBy === -1 ? 'rgba(16,24,32,0.88)' : 'rgba(16,24,32,0.55)';
    roundRect(ctx, c.x, c.y, c.w, c.h, 12);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(244,241,230,0.25)';
    ctx.stroke();
    // Portrait: the real fighter sprite at 1.5x, clipped to the card so
    // the ground shadow and ice reflection stay inside it.
    ctx.save();
    ctx.beginPath();
    ctx.rect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
    ctx.clip();
    const portrait = {
      def,
      x: c.x + c.w / 2,
      y: 600,
      facing: 1,
      state: 'idle',
      stateFrame: 0,
      attack: null,
      flash: 0,
      blockFlash: 0,
    };
    drawFighter(ctx, portrait, t, 1.5);
    ctx.restore();
    // Name + blurb + special, bold with a dark outline so they read small.
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(10,14,20,0.9)';
    ctx.strokeText(def.title, c.x + c.w / 2, c.y + 52);
    ctx.fillStyle = def.spark;
    ctx.fillText(def.title, c.x + c.w / 2, c.y + 52);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(def.blurb, c.x + c.w / 2, c.y + 78);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Special: ${def.specialName}`, c.x + c.w / 2, c.y + 100);
    // Stat bars: speed / power / HP, normalised across the roster.
    // They sit under the blurb, ABOVE the portrait — the v29 first
    // capture had them at the card's bottom, where they covered the
    // fighters' legs. Now the whole portrait stands clear below them.
    const stats = [
      ['SPD', def.walkSpeed / 6.0, '#8ff5d2'],
      ['PWR', def.moves.heavy.damage / 13, '#ff8a3d'],
      ['HP', def.maxHp / 120, '#7fd4ff'],
    ];
    ctx.textAlign = 'left';
    stats.forEach(([label, frac, color], s) => {
      const y = c.y + 122 + s * 26;
      ctx.fillStyle = COLORS.text;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(label, c.x + 22, y + 10);
      statBar(ctx, c.x + 66, y, c.w - 88, Math.min(1, frac), color);
    });
    // Cursor outlines: P1 orange, P2 blue. A locked card gets a tag.
    for (let p = 0; p < 2; p += 1) {
      if (world.selectCursor[p] === i && !world.selectLock[p]) {
        ctx.lineWidth = 5;
        ctx.strokeStyle = CURSOR_COLORS[p];
        roundRect(ctx, c.x + 4, c.y + 4, c.w - 8, c.h - 8, 10);
        ctx.stroke();
        ctx.fillStyle = CURSOR_COLORS[p];
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.textAlign = p === 0 ? 'left' : 'right';
        ctx.fillText(`P${p + 1}`, c.x + (p === 0 ? 16 : c.w - 16), c.y + 30);
      }
    }
    if (takenBy !== -1) {
      ctx.fillStyle = CURSOR_COLORS[takenBy];
      roundRect(ctx, c.x + c.w / 2 - 62, c.y + c.h - 52, 124, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#101820';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`P${takenBy + 1} LOCKED`, c.x + c.w / 2, c.y + c.h - 29);
    }
  }

  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    bothLocked(world)
      ? 'Both locked in — FIGHT!'
      : 'Lock in both fighters to start the duel',
    WIDTH / 2,
    690,
  );
}
