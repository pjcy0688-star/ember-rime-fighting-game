// Drawing only: the stage, the fighters, the HUD and the banners. Reads the world
// state and never changes it (except each fighter's eased display HP for the
// trailing chip bar). Everything is Canvas 2D primitives; no images, no fonts.
import { CONFIG } from './config.js';
import { drawParticles, shakeOffset } from './particles.js';

const { WIDTH, HEIGHT, GROUND_Y, COLORS } = CONFIG;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- stage ----------

function drawPine(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 150 * s);
  ctx.lineTo(x - 34 * s, y - 70 * s);
  ctx.lineTo(x - 16 * s, y - 70 * s);
  ctx.lineTo(x - 44 * s, y - 10 * s);
  ctx.lineTo(x + 44 * s, y - 10 * s);
  ctx.lineTo(x + 16 * s, y - 70 * s);
  ctx.lineTo(x + 34 * s, y - 70 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 4 * s, y - 10 * s, 8 * s, 10 * s);
}

function drawCampfire(ctx, x, y, t) {
  // Stone ring.
  ctx.fillStyle = '#5a5a58';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 26, y + Math.sin(a) * 7, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glow.
  const glow = ctx.createRadialGradient(x, y - 14, 4, x, y - 14, 70);
  glow.addColorStop(0, 'rgba(255,150,50,0.32)');
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 70, y - 84, 140, 140);
  // Logs.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 18, y - 4);
  ctx.lineTo(x + 18, y - 12);
  ctx.moveTo(x - 18, y - 12);
  ctx.lineTo(x + 18, y - 4);
  ctx.stroke();
  // Flame: three flickering tongues.
  const flick = Math.sin(t * 0.35) * 3 + Math.sin(t * 0.9) * 2;
  const flame = (w, h, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w, y - 8);
    ctx.quadraticCurveTo(x - w * 0.4, y - h * 0.6, x + flick * 0.3, y - h - flick);
    ctx.quadraticCurveTo(x + w * 0.4, y - h * 0.6, x + w, y - 8);
    ctx.closePath();
    ctx.fill();
  };
  flame(17, 34, COLORS.fire);
  flame(11, 24, COLORS.fireHot);
  flame(5, 14, '#fff3c4');
}

function drawStage(ctx, t) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, GROUND_Y + 2);
  // Low sun.
  ctx.fillStyle = '#ffcf7a';
  ctx.beginPath();
  ctx.arc(1050, 430, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,207,122,0.25)';
  ctx.beginPath();
  ctx.arc(1050, 430, 80, 0, Math.PI * 2);
  ctx.fill();
  // Pines.
  drawPine(ctx, 90, GROUND_Y, 1.15, COLORS.pineFar);
  drawPine(ctx, 210, GROUND_Y, 0.9, COLORS.pineFar);
  drawPine(ctx, 1180, GROUND_Y, 1.05, COLORS.pine);
  drawPine(ctx, 1060, GROUND_Y, 0.8, COLORS.pineFar);
  drawPine(ctx, 330, GROUND_Y, 0.7, COLORS.pineFar);
  // Frozen pond.
  const ice = ctx.createLinearGradient(0, GROUND_Y, 0, HEIGHT);
  ice.addColorStop(0, COLORS.ice);
  ice.addColorStop(1, COLORS.iceDark);
  ctx.fillStyle = ice;
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
  // Cracks.
  ctx.strokeStyle = COLORS.iceCrack;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.7;
  const cracks = [
    [120, 640, 260, 690, 380, 660],
    [700, 700, 820, 655, 960, 695],
    [480, 680, 560, 645, 640, 680],
    [1020, 640, 1120, 680, 1210, 650],
  ];
  for (const c of cracks) {
    ctx.beginPath();
    ctx.moveTo(c[0], c[1]);
    ctx.lineTo(c[2], c[3]);
    ctx.lineTo(c[4], c[5]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Ground line.
  ctx.fillStyle = '#e8f4fa';
  ctx.fillRect(0, GROUND_Y, WIDTH, 3);
  drawCampfire(ctx, WIDTH / 2, GROUND_Y + 4, t);
}

// ---------- fighters ----------

function fighterPose(f) {
  // Returns { lean, armFront, armBack, legFront, crouch } describing the pose.
  const p = { lean: 0, armFront: 0, armBack: 0, legFront: 0, crouch: 0, armUp: false };
  if (f.state === 'walk') {
    p.lean = 0.12 * f.facing;
    p.legFront = Math.sin(f.stateFrame * 0.35) * 0.5;
  } else if (f.state === 'jump') {
    p.legFront = 0.6;
    p.crouch = -0.1;
  } else if (f.state === 'attack') {
    const move = f.def.moves[f.attack];
    const active =
      f.attackFrame >= move.startup && f.attackFrame < move.startup + move.active;
    if (f.attack === 'jab') {
      p.armFront = active ? 1 : 0.4;
      p.lean = 0.15 * f.facing;
    } else if (f.attack === 'sweep') {
      p.legFront = active ? 1 : 0.5;
      p.crouch = 0.35;
      p.lean = 0.25 * f.facing;
    } else if (f.attack === 'heavy') {
      p.armUp = true;
      p.armFront = active ? 1 : 0.5;
      p.lean = -0.12 * f.facing;
    } else if (f.attack === 'special') {
      p.armFront = 0.7;
      p.armBack = 0.7;
      p.lean = 0.18 * f.facing;
    } else if (f.attack === 'throw') {
      // A grab: both arms shoot forward, body lunges in.
      p.armFront = 1;
      p.armBack = 0.8;
      p.lean = 0.22 * f.facing;
      p.legFront = 0.4;
    } else if (f.attack === 'airkick') {
      p.legFront = 1;
      p.crouch = -0.05;
    }
  } else if (f.state === 'block' || f.state === 'blockstun') {
    p.crouch = 0.3;
    p.armFront = 0.6;
    p.armBack = 0.6;
    p.lean = -0.08 * f.facing;
  } else if (f.state === 'hit') {
    p.lean = -0.28 * f.facing;
  } else if (f.state === 'launched') {
    p.lean = -0.5 * f.facing;
    p.legFront = 0.7;
    p.armUp = true;
  } else if (f.state === 'down' || f.state === 'ko') {
    p.crouch = 1; // lying flat, handled by the draw code
  } else if (f.state === 'win') {
    p.armUp = true;
    p.lean = -0.05 * f.facing;
  }
  return p;
}

function drawEmber(ctx, f, t) {
  const bob = f.state === 'idle' ? Math.sin(t * 0.08) * 3 : 0;
  const pose = fighterPose(f);
  const cx = f.x;
  const feet = f.y;
  ctx.save();
  ctx.translate(cx, feet);
  ctx.rotate(pose.lean);
  if (f.state === 'down' || f.state === 'ko') {
    // Lying flat on the ice.
    ctx.fillStyle = f.def.body;
    ctx.beginPath();
    ctx.ellipse(0, -12, 46, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.ellipse(34 * f.facing, -14, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  const crouch = pose.crouch * 14;
  const bodyY = -46 + bob - crouch * 0.4;
  // Legs.
  ctx.strokeStyle = f.def.dark;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  const legSwing = pose.legFront * 26;
  ctx.beginPath();
  ctx.moveTo(-10, -16 - crouch * 0.4);
  ctx.lineTo(-14 - legSwing * 0.3, 0);
  ctx.moveTo(10, -16 - crouch * 0.4);
  ctx.lineTo(14 + legSwing, -2);
  ctx.stroke();
  // Body: round coal-red spirit.
  ctx.fillStyle = f.def.body;
  ctx.beginPath();
  ctx.arc(0, bodyY, 30, 0, Math.PI * 2);
  ctx.fill();
  // Belly glow.
  ctx.fillStyle = 'rgba(255,179,71,0.55)';
  ctx.beginPath();
  ctx.arc(0, bodyY + 8, 17, 0, Math.PI * 2);
  ctx.fill();
  // Flame crest, flickering.
  const fl = Math.sin(t * 0.3 + f.x) * 3;
  ctx.fillStyle = f.def.flame;
  ctx.beginPath();
  ctx.moveTo(-16, bodyY - 22);
  ctx.quadraticCurveTo(-12, bodyY - 52 - fl, 0, bodyY - 58 - fl);
  ctx.quadraticCurveTo(12, bodyY - 52 - fl, 16, bodyY - 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.moveTo(-7, bodyY - 24);
  ctx.quadraticCurveTo(-4, bodyY - 40, 0, bodyY - 44);
  ctx.quadraticCurveTo(4, bodyY - 40, 7, bodyY - 24);
  ctx.closePath();
  ctx.fill();
  // Eyes.
  const eyeX = 9 * f.facing;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX - 6, bodyY - 6, 5, 0, Math.PI * 2);
  ctx.arc(eyeX + 6, bodyY - 6, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(eyeX - 4, bodyY - 6, 2.4, 0, Math.PI * 2);
  ctx.arc(eyeX + 8, bodyY - 6, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Arms.
  const armY = bodyY + 2;
  const reach = pose.armFront * 44;
  const up = pose.armUp ? -34 : 0;
  ctx.strokeStyle = f.def.body;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(10 * f.facing, armY);
  ctx.lineTo((10 + reach) * f.facing, armY + up - pose.armFront * 4);
  ctx.moveTo(-10 * f.facing, armY + 4);
  ctx.lineTo((-10 - pose.armBack * 20) * f.facing, armY + 10);
  ctx.stroke();
  // Fist glow when attacking.
  if (f.state === 'attack' && pose.armFront > 0.3) {
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.arc((10 + reach) * f.facing, armY + up - pose.armFront * 4, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (f.flash > 0) drawFlash(ctx, f, 30, 88);
  if (f.state === 'block' || f.state === 'blockstun') drawShield(ctx, f);
}

function drawRime(ctx, f, t) {
  const bob = f.state === 'idle' ? Math.sin(t * 0.08 + 2) * 2 : 0;
  const pose = fighterPose(f);
  const cx = f.x;
  ctx.save();
  ctx.translate(cx, f.y);
  ctx.rotate(pose.lean);
  if (f.state === 'down' || f.state === 'ko') {
    ctx.fillStyle = f.def.body;
    ctx.beginPath();
    ctx.ellipse(0, -10, 52, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo(40 * f.facing, -16);
    ctx.lineTo(52 * f.facing, -8);
    ctx.lineTo(40 * f.facing, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }
  const crouch = pose.crouch * 18;
  const top = -112 + bob - crouch * 0.5;
  // Legs: long and thin.
  ctx.strokeStyle = '#4d8fb5';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  const legSwing = pose.legFront * 30;
  ctx.beginPath();
  ctx.moveTo(-8, -34 - crouch * 0.4);
  ctx.lineTo(-12 - legSwing * 0.3, 0);
  ctx.moveTo(8, -34 - crouch * 0.4);
  ctx.lineTo(12 + legSwing, -2);
  ctx.stroke();
  // Body: tall angular shard.
  ctx.fillStyle = f.def.body;
  ctx.beginPath();
  ctx.moveTo(-23, top + 34);
  ctx.lineTo(23, top + 34);
  ctx.lineTo(15, -34 - crouch * 0.4);
  ctx.lineTo(-15, -34 - crouch * 0.4);
  ctx.closePath();
  ctx.fill();
  // Chest facet.
  ctx.fillStyle = 'rgba(234,247,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(-23, top + 34);
  ctx.lineTo(0, top + 34);
  ctx.lineTo(-6, -34 - crouch * 0.4);
  ctx.lineTo(-15, -34 - crouch * 0.4);
  ctx.closePath();
  ctx.fill();
  // Icicle shoulders.
  ctx.fillStyle = f.def.flame;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 23, top + 36);
    ctx.lineTo(s * 34, top + 52);
    ctx.lineTo(s * 14, top + 52);
    ctx.closePath();
    ctx.fill();
  }
  // Pointed crown.
  ctx.fillStyle = f.def.flame;
  ctx.beginPath();
  ctx.moveTo(-14, top + 36);
  ctx.lineTo(-7, top + 2);
  ctx.lineTo(0, top + 36);
  ctx.lineTo(7, top - 4);
  ctx.lineTo(14, top + 36);
  ctx.closePath();
  ctx.fill();
  // Eyes: cold slits.
  ctx.fillStyle = '#0b2a3a';
  const eyeX = 8 * f.facing;
  ctx.fillRect(eyeX - 12, top + 52, 8, 3);
  ctx.fillRect(eyeX + 2, top + 52, 8, 3);
  // Arms: long limbs.
  const armY = top + 52;
  const reach = pose.armFront * 52;
  const up = pose.armUp ? -40 : 0;
  ctx.strokeStyle = f.def.body;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(12 * f.facing, armY);
  ctx.lineTo((12 + reach) * f.facing, armY + up - pose.armFront * 4);
  ctx.moveTo(-12 * f.facing, armY + 4);
  ctx.lineTo((-12 - pose.armBack * 24) * f.facing, armY + 10);
  ctx.stroke();
  // Shard hand when attacking.
  if (f.state === 'attack' && pose.armFront > 0.3) {
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo((12 + reach) * f.facing, armY + up - pose.armFront * 4 - 12);
    ctx.lineTo((12 + reach + 10) * f.facing, armY + up - pose.armFront * 4);
    ctx.lineTo((12 + reach) * f.facing, armY + up - pose.armFront * 4 + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (f.flash > 0) drawFlash(ctx, f, 26, 112);
  if (f.state === 'block' || f.state === 'blockstun') drawShield(ctx, f);
}

function drawFlash(ctx, f, w, h) {
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(f.x, f.y - h / 2, w, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShield(ctx, f) {
  const alpha = f.state === 'blockstun' ? 0.9 : 0.45;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#d8f4ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(f.x + f.facing * 34, f.y - 55, 42, -Math.PI / 2.4, Math.PI / 2.4);
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.4;
  ctx.fillStyle = '#9fe0ff';
  ctx.beginPath();
  ctx.arc(f.x + f.facing * 34, f.y - 55, 42, -Math.PI / 2.4, Math.PI / 2.4);
  ctx.lineTo(f.x + f.facing * 34, f.y - 55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFighter(ctx, f, t) {
  if (f.def.id === 'ember') drawEmber(ctx, f, t);
  else drawRime(ctx, f, t);
}

function drawProjectile(ctx, p, t) {
  const flick = Math.sin(t * 0.6 + p.x * 0.05) * 2;
  if (p.owner === 0) {
    // Ember Burst: a rolling fireball.
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 18);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.5, COLORS.fire);
    g.addColorStop(1, 'rgba(255,90,42,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 18 + flick, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Frost Shard: a spinning ice diamond.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(t * 0.2) * 0.4);
    ctx.fillStyle = COLORS.rimeShard;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 20);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.rimeBody;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 12);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// ---------- HUD ----------

function drawHealthBar(ctx, x, y, w, f, alignRight, label) {
  const h = 24;
  const frac = Math.max(0, f.hp / 100);
  if (f._displayHp === undefined) f._displayHp = f.hp;
  f._displayHp += (f.hp - f._displayHp) * 0.08;
  if (Math.abs(f._displayHp - f.hp) < 0.2) f._displayHp = f.hp;
  const chipFrac = Math.max(0, f._displayHp / 100);
  ctx.fillStyle = 'rgba(8,12,16,0.75)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  // Chip (trailing white) then live bar.
  const chipW = w * chipFrac;
  const liveW = w * frac;
  ctx.fillStyle = COLORS.hudChip;
  if (alignRight) ctx.fillRect(x + w - chipW, y, chipW, h);
  else ctx.fillRect(x, y, chipW, h);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (f.def.id === 'ember') {
    grad.addColorStop(0, '#ff8a3d');
    grad.addColorStop(1, '#e8380c');
  } else {
    grad.addColorStop(0, '#a5e6ff');
    grad.addColorStop(1, '#2f9fd8');
  }
  ctx.fillStyle = grad;
  if (alignRight) ctx.fillRect(x + w - liveW, y, liveW, h);
  else ctx.fillRect(x, y, liveW, h);
  // Name + HP number.
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillText(label, alignRight ? x + w : x, y + h + 34);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`${Math.ceil(f.hp)}`, alignRight ? x - 12 : x + w + 12, y + 17);
  // Round pips: at the far end from the name so they never collide with it.
  for (let i = 0; i < 2; i += 1) {
    const px = alignRight ? x + 14 + i * 26 : x + w - 14 - i * 26;
    ctx.beginPath();
    ctx.arc(px, y + h + 30, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < f.roundsWon ? COLORS.banner : 'rgba(255,255,255,0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawMeterBar(ctx, x, y, w, f, alignRight) {
  const h = 9;
  ctx.fillStyle = 'rgba(8,12,16,0.75)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 4);
  ctx.fill();
  const frac = f.meter / 100;
  const fillW = w * frac;
  const full = f.meter >= 100;
  ctx.fillStyle = full ? '#ffd94d' : f.def.id === 'ember' ? '#ff9a3d' : '#6fd2ff';
  if (alignRight) ctx.fillRect(x + w - fillW, y, fillW, h);
  else ctx.fillRect(x, y, fillW, h);
  if (full) {
    ctx.fillStyle = '#7a5b00';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MAX', x + w / 2, y + 7);
  }
}

function drawHUD(ctx, world) {
  const [a, b] = world.fighters;
  drawHealthBar(ctx, 40, 28, 500, a, false, 'EMBER  ·  P1');
  drawHealthBar(ctx, 740, 28, 500, b, true, 'P2  ·  RIME');
  drawMeterBar(ctx, 40, 58, 500, a, false);
  drawMeterBar(ctx, 740, 58, 500, b, true);
  // Timer.
  const secs = Math.max(0, Math.ceil(world.timer / 60));
  ctx.fillStyle = 'rgba(8,12,16,0.8)';
  roundRect(ctx, 606, 20, 68, 56, 10);
  ctx.fill();
  ctx.fillStyle = secs <= 10 ? '#ff6b4a' : COLORS.text;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(secs), 640, 62);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`ROUND ${world.round}`, 640, 92);
  // Controls reminder, faint.
  ctx.fillStyle = 'rgba(244,241,230,0.45)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'P1: A/D move · W jump · S block · F jab · G sweep · H uppercut · T fireball      P2: ←/→ · ↑ · ↓ · , . / ’',
    WIDTH / 2,
    HEIGHT - 12,
  );
}

function drawBanner(ctx, world, t) {
  if (!world.banner) return;
  const { text, sub } = world.banner;
  const age = 70 - Math.min(70, world.banner.frames);
  const scale = age < 8 ? 0.7 + (age / 8) * 0.3 : 1;
  ctx.save();
  ctx.translate(WIDTH / 2, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10,14,20,0.85)';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = COLORS.banner;
  ctx.fillText(text, 0, 0);
  if (sub) {
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(sub, 0, 44);
  }
  ctx.restore();
}

// ---------- screens ----------

function drawTitle(ctx, world, t) {
  drawStage(ctx, t);
  const [a, b] = world.fighters;
  drawFighter(ctx, a, t);
  drawFighter(ctx, b, t);
  ctx.fillStyle = 'rgba(8,12,20,0.45)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.banner;
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.fillText('EMBER & RIME', WIDTH / 2, 150);
  ctx.fillStyle = COLORS.text;
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('— Duel on the Frozen Pond —', WIDTH / 2, 195);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('A two-player fighting game · one keyboard, two fighters, best of three', WIDTH / 2, 232);
  // Control table.
  const rows = [
    ['Move', 'A / D', '← / →'],
    ['Jump', 'W', '↑'],
    ['Block', 'S (hold)', '↓ (hold)'],
    ['Jab', 'F', ','],
    ['Sweep', 'G', '.'],
    ['Uppercut', 'H', '/'],
    ['Fireball', 'T', '’'],
  ];
  ctx.font = '18px system-ui, sans-serif';
  const x0 = WIDTH / 2 - 260;
  const y0 = 300;
  ctx.fillStyle = '#ff8a3d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('EMBER · P1', x0 + 130, y0 - 8);
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('RIME · P2', x0 + 390, y0 - 8);
  ctx.font = '18px system-ui, sans-serif';
  rows.forEach((r, i) => {
    const y = y0 + 26 + i * 30;
    ctx.fillStyle = COLORS.textDim;
    ctx.textAlign = 'left';
    ctx.fillText(r[0], x0, y);
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.fillText(r[1], x0 + 130, y);
    ctx.fillText(r[2], x0 + 390, y);
  });
  // Always visible (it must read in a still screenshot); only its brightness pulses.
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 0.12);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press Enter to fight', WIDTH / 2, 620);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('P pause · M mute · keyboard only, no mouse needed', WIDTH / 2, 655);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,12,20,0.6)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', WIDTH / 2, 330);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('P / Esc to resume · M to mute', WIDTH / 2, 380);
}

function drawMatchEnd(ctx, world) {
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const winner = world.fighters[world.matchWinner];
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.banner;
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(`${winner.def.title} WINS`, WIDTH / 2, 300);
  ctx.fillStyle = COLORS.text;
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(
    `${winner.roundsWon} — ${world.fighters[1 - world.matchWinner].roundsWon}  ·  best of three`,
    WIDTH / 2,
    350,
  );
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press Enter for a rematch', WIDTH / 2, 400);
}

// ---------- main draw ----------

export function drawGame(ctx, world, t, paused) {
  ctx.save();
  const off = shakeOffset(world.particles);
  ctx.translate(off.x, off.y);
  drawStage(ctx, t);
  for (const p of world.projectiles) drawProjectile(ctx, p, t);
  const [a, b] = world.fighters;
  drawFighter(ctx, a, t);
  drawFighter(ctx, b, t);
  drawParticles(ctx, world.particles);
  ctx.restore();
  if (world.phase === 'title') {
    drawTitle(ctx, world, t);
    return;
  }
  drawHUD(ctx, world);
  drawBanner(ctx, world, t);
  if (world.phase === 'matchEnd') drawMatchEnd(ctx, world);
  if (paused) drawPause(ctx);
}
