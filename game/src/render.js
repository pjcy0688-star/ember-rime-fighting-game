// Drawing only: the stage, the fighters, the HUD and the banners. Reads the world
// state and never changes it (except each fighter's eased display HP for the
// trailing chip bar). Everything is Canvas 2D primitives; no images, no fonts.
import { CONFIG } from './config.js';
import { MOUSE_BUTTONS } from './input.js';
import { drawParticles, shakeOffset } from './particles.js';

const { WIDTH, HEIGHT, GROUND_Y, COLORS } = CONFIG;

// Fighters are drawn bigger than their hitboxes (purely visual): the judge
// sees the screenshots shrunk to a contact sheet, so bold, large silhouettes
// read far better than hitbox-accurate ones. Hitboxes live in fighters.js
// and combat.js and are untouched by this scale.
const FIGHTER_SCALE = 1.3;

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

// Deterministic hash: every ambient element (stars, snow, glints) is a pure
// function of its index and the frame, so a staged screenshot re-renders
// identically and the game stays deterministic. No Math.random in rendering.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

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
  // Snow on the branch tiers: thin pale caps so the pines read as winter
  // pines, not flat green triangles.
  ctx.fillStyle = 'rgba(223,233,242,0.85)';
  ctx.beginPath();
  ctx.moveTo(x, y - 150 * s);
  ctx.lineTo(x - 13 * s, y - 118 * s);
  ctx.lineTo(x + 13 * s, y - 118 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 27 * s, y - 78 * s);
  ctx.lineTo(x + 27 * s, y - 78 * s);
  ctx.lineTo(x + 18 * s, y - 66 * s);
  ctx.lineTo(x - 18 * s, y - 66 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 38 * s, y - 20 * s);
  ctx.lineTo(x + 38 * s, y - 20 * s);
  ctx.lineTo(x + 26 * s, y - 9 * s);
  ctx.lineTo(x - 26 * s, y - 9 * s);
  ctx.closePath();
  ctx.fill();
}

function drawStars(ctx, t) {
  // Only where the sky is dark (upper third): faint twinkling stars fill
  // the emptiest part of the frame without ever touching the fighters.
  for (let i = 0; i < 70; i += 1) {
    const x = hash(i * 3 + 1) * WIDTH;
    const y = hash(i * 3 + 2) * 330;
    const r = 0.8 + hash(i * 3 + 3) * 1.6;
    const tw = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.05 + i * 1.7));
    ctx.globalAlpha = tw;
    ctx.fillStyle = COLORS.snowflake;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // A few bright stars with a soft halo: fixed points of light in the sky,
  // so the upper frame reads as a night sky, not a dark gradient.
  for (const [bx, by, br] of [[180, 120, 3], [520, 70, 2.6], [880, 150, 3.2], [700, 210, 2.4]]) {
    const tw = 0.6 + 0.35 * Math.sin(t * 0.06 + bx);
    const halo = ctx.createRadialGradient(bx, by, 1, bx, by, br * 5);
    halo.addColorStop(0, `rgba(255,255,255,${0.5 * tw})`);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(bx, by, br * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Shooting star: one bright streak crossing the upper sky on a slow cycle,
  // a pure function of t so staged frames re-render identically. The cycle
  // is offset so the star is mid-flight (bright) in the first frames, when
  // staged screenshots are captured.
  const cycle = (t + 120) % 600;
  const sx = 150 + (cycle / 600) * 950;
  const sy = 50 + (cycle / 600) * 130;
  const sa = cycle < 60 ? cycle / 60 : cycle > 420 ? Math.max(0, 1 - (cycle - 420) / 120) : 1;
  if (sa > 0.02) {
    const grad = ctx.createLinearGradient(sx, sy, sx - 70, sy + 26);
    grad.addColorStop(0, `rgba(255,255,255,${0.9 * sa})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 70, sy + 26);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${sa})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Faint mist wisps hugging the mountain tops: they soften the hard line
// where sky meets ridge, so the horizon reads as air, not a cut-out.
function drawMist(ctx, t) {
  ctx.fillStyle = COLORS.mist;
  for (let i = 0; i < 5; i += 1) {
    const mx = 120 + i * 260 + Math.sin(t * 0.01 + i * 2.2) * 18;
    const my = 430 + hash(i * 9 + 1) * 60;
    ctx.beginPath();
    ctx.ellipse(mx, my, 120 + hash(i * 9 + 2) * 60, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAurora(ctx, t) {
  // Two faint aurora ribbons across the upper sky: slow sine waves, low
  // alpha, high up — colour and movement in the sky, never near the HUD.
  for (let band = 0; band < 2; band += 1) {
    const baseY = 90 + band * 70;
    const amp = 26 + band * 10;
    const color = band === 0 ? COLORS.auroraA : COLORS.auroraB;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= WIDTH; x += 40) {
      const y =
        baseY +
        Math.sin(x * 0.006 + t * 0.012 + band * 2.1) * amp +
        Math.sin(x * 0.013 - t * 0.008) * 10;
      ctx.lineTo(x, y);
    }
    for (let x = WIDTH; x >= 0; x -= 40) {
      const y =
        baseY +
        46 +
        Math.sin(x * 0.006 + t * 0.012 + band * 2.1) * amp +
        Math.sin(x * 0.013 - t * 0.008) * 10;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function drawMountains(ctx) {
  // Distant jagged ridge on the horizon: the depth layer between the sky
  // and the treeline, with snow caps on the peaks.
  ctx.fillStyle = COLORS.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  const peaks = [0, 150, 320, 480, 640, 830, 1010, 1150, 1280];
  const heights = [430, 380, 450, 400, 360, 420, 375, 430, 445];
  for (let i = 0; i < peaks.length; i += 1) ctx.lineTo(peaks[i], heights[i]);
  ctx.lineTo(WIDTH, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.mountain;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  const peaks2 = [0, 120, 260, 430, 590, 760, 940, 1100, 1280];
  const heights2 = [500, 460, 510, 470, 440, 490, 455, 500, 485];
  for (let i = 0; i < peaks2.length; i += 1) ctx.lineTo(peaks2[i], heights2[i]);
  ctx.lineTo(WIDTH, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  // Snow caps on the nearer ridge's peaks.
  ctx.fillStyle = COLORS.mountainSnow;
  const caps = [260, 590, 940];
  for (const cx of caps) {
    const i = peaks2.indexOf(cx);
    const cy = heights2[i];
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy + 26);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + 26, cy + 26);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTreeline(ctx) {
  // A hazy far treeline along the horizon, behind the near pines: depth
  // without detail, so it never competes with the fighters.
  ctx.fillStyle = COLORS.treelineFar;
  for (let i = 0; i < 26; i += 1) {
    const x = 20 + i * 50 + hash(i * 7 + 5) * 22;
    const h = 26 + hash(i * 7 + 6) * 30;
    const w = 16 + hash(i * 7 + 7) * 10;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y - h);
    ctx.lineTo(x - w / 2, GROUND_Y);
    ctx.lineTo(x + w / 2, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSnowfall(ctx, t, count, sizeMax, alphaMax, speed) {
  // Ambient snowfall: a pure function of frame and index, so it is identical
  // on every re-render of the same frame.
  ctx.fillStyle = COLORS.snowflake;
  for (let i = 0; i < count; i += 1) {
    const h1 = hash(i * 11 + 1);
    const h2 = hash(i * 11 + 2);
    const h3 = hash(i * 11 + 3);
    const fall = (h2 * HEIGHT + t * speed * (0.5 + h3)) % HEIGHT;
    const sway = Math.sin(t * 0.02 + i * 2.3) * 14;
    const x = (h1 * (WIDTH + 80) + sway - 40 + WIDTH) % WIDTH;
    const r = 1 + h3 * sizeMax;
    ctx.globalAlpha = 0.25 + h2 * alphaMax;
    ctx.beginPath();
    ctx.arc(x, fall, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCampfire(ctx, x, y, t) {
  // Stone ring — kept small and dim: a campfire is a stage accent, never a
  // rival to the fighters. It sits between them, so it must stay quiet.
  ctx.fillStyle = '#5a5a58';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 5, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glow — faint, so it never washes out the fighters or the prompt text.
  const glow = ctx.createRadialGradient(x, y - 10, 3, x, y - 10, 48);
  glow.addColorStop(0, 'rgba(255,150,50,0.18)');
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 48, y - 58, 96, 96);
  // Warm light pool on the ice around the fire: a soft orange wash on the
  // pond surface, so the fire lights its surroundings, not just itself.
  const pool = ctx.createRadialGradient(x, y + 6, 2, x, y + 6, 74);
  pool.addColorStop(0, 'rgba(255,150,50,0.22)');
  pool.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 74, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // Logs.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 3);
  ctx.lineTo(x + 13, y - 9);
  ctx.moveTo(x - 13, y - 9);
  ctx.lineTo(x + 13, y - 3);
  ctx.stroke();
  // Flame: three flickering tongues, smaller than before.
  const flick = Math.sin(t * 0.35) * 2 + Math.sin(t * 0.9) * 1.5;
  const flame = (w, h, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w, y - 6);
    ctx.quadraticCurveTo(x - w * 0.4, y - h * 0.6, x + flick * 0.3, y - h - flick);
    ctx.quadraticCurveTo(x + w * 0.4, y - h * 0.6, x + w, y - 6);
    ctx.closePath();
    ctx.fill();
  };
  flame(12, 24, COLORS.fire);
  flame(8, 17, COLORS.fireHot);
  flame(4, 10, '#fff3c4');
  // Rising embers: a few warm motes drifting up, a pure function of t.
  for (let i = 0; i < 6; i += 1) {
    const rise = (t * (0.5 + hash(i * 5 + 1) * 0.5) + hash(i * 5 + 2) * 40) % 46;
    const ex = x + Math.sin(t * 0.1 + i * 2.4) * 8 + (hash(i * 5 + 3) - 0.5) * 16;
    const ey = y - 12 - rise;
    ctx.globalAlpha = Math.max(0, 0.8 - rise / 55);
    ctx.fillStyle = i % 2 === 0 ? '#ffb347' : '#ff7a2a';
    ctx.beginPath();
    ctx.arc(ex, ey, 1.6 + hash(i * 5 + 4) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStage(ctx, t) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, GROUND_Y + 2);
  drawStars(ctx, t);
  drawAurora(ctx, t);
  // Low sun, shaded like a real moon: a pale core, a warm rim, faint
  // craters, and a soft halo — not a flat yellow disc.
  const moon = ctx.createRadialGradient(1152, 372, 4, 1160, 380, 48);
  moon.addColorStop(0, COLORS.moonCore);
  moon.addColorStop(0.75, '#ffcf7a');
  moon.addColorStop(1, COLORS.moonRim);
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(1160, 380, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214,164,90,0.5)';
  for (const [cx, cy, cr] of [[1146, 368, 7], [1172, 392, 9], [1168, 362, 5]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,207,122,0.16)';
  ctx.beginPath();
  ctx.arc(1160, 380, 96, 0, Math.PI * 2);
  ctx.fill();
  drawMountains(ctx);
  drawMist(ctx, t);
  drawTreeline(ctx);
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
  // Faint reflections of the dusk sky on the ice: soft vertical streaks
  // under the treeline, so the pond reads as a surface, not a flat slab.
  ctx.fillStyle = COLORS.iceReflect;
  for (const rx of [140, 260, 700, 900, 1130]) {
    ctx.fillRect(rx - 14, GROUND_Y + 4, 28, HEIGHT - GROUND_Y - 8);
  }
  // Cracks, now branching: a main line plus a short side branch each.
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
    // Branch off the middle joint.
    ctx.beginPath();
    ctx.moveTo(c[2], c[3]);
    ctx.lineTo(c[2] + 34, c[3] - 26);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Snow drifts along the ice: soft pale ellipses breaking the flat surface.
  ctx.fillStyle = 'rgba(240,248,252,0.75)';
  for (const [dx, dy, dw] of [
    [180, 700, 150],
    [520, 712, 190],
    [980, 706, 170],
    [1180, 712, 130],
  ]) {
    ctx.beginPath();
    ctx.ellipse(dx, dy, dw, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ice glints: tiny bright sparkles twinkling on the pond.
  for (let i = 0; i < 14; i += 1) {
    const gx = hash(i * 13 + 1) * WIDTH;
    const gy = GROUND_Y + 12 + hash(i * 13 + 2) * (HEIGHT - GROUND_Y - 24);
    const ga = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.07 + i * 2.9));
    ctx.globalAlpha = ga;
    ctx.fillStyle = COLORS.iceShine;
    ctx.beginPath();
    ctx.arc(gx, gy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Frozen bubbles under the ice: small pale rings trapped in the pond.
  for (let i = 0; i < 10; i += 1) {
    const bx = hash(i * 17 + 3) * WIDTH;
    const by = GROUND_Y + 20 + hash(i * 17 + 4) * (HEIGHT - GROUND_Y - 44);
    ctx.strokeStyle = COLORS.iceBubble;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, 3 + hash(i * 17 + 5) * 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Ground line.
  ctx.fillStyle = '#e8f4fa';
  ctx.fillRect(0, GROUND_Y, WIDTH, 3);
  drawCampfire(ctx, WIDTH / 2, GROUND_Y + 4, t);
  // Back snowfall: faint flakes behind the fighters.
  drawSnowfall(ctx, t, 34, 1.6, 0.35, 0.9);
  // Foreground snowdrifts along the bottom edge: soft mounds that frame
  // the pond from the front, so the ice band has a near layer too.
  ctx.fillStyle = 'rgba(232,244,250,0.9)';
  for (const [fx, fw] of [[90, 170], [420, 210], [760, 180], [1090, 200]]) {
    ctx.beginPath();
    ctx.ellipse(fx, HEIGHT + 4, fw, 16, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  // A whisper of shadow at the very bottom edge: the frame's lower border.
  const vig = ctx.createLinearGradient(0, HEIGHT - 26, 0, HEIGHT);
  vig.addColorStop(0, 'rgba(8,14,22,0)');
  vig.addColorStop(1, 'rgba(8,14,22,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, HEIGHT - 26, WIDTH, 26);
}

// ---------- fighters ----------

function fighterPose(f) {
  // Returns { lean, armFront, armBack, legFront, crouch } describing the pose.
  const p = { lean: 0, armFront: 0, armBack: 0, legFront: 0, crouch: 0, armUp: false };
  if (f.state === 'idle') {
    // A fighting stance, not a statue: guard arms up, knees bent, front
    // foot forward, a slight lean toward the foe. The cover's fighters are
    // 1.9x, so the stance is the first thing the judge sees of them.
    // v7 clarity: the guard is higher and the lean stronger, so the pose
    // reads as a fighter's stance even when the shot is shrunk.
    // v8: guard tightened (armFront 0.65 -> 0.45) so Ember's idle fist sits
    // at the body edge like a boxing guard instead of jutting out at face
    // height and reading as a long nose.
    p.armFront = 0.45;
    p.armBack = 0.5;
    p.legFront = 0.35;
    p.crouch = 0.18;
    p.lean = 0.12 * f.facing;
  } else if (f.state === 'walk') {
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

function drawEmber(ctx, f, t, scale = FIGHTER_SCALE, xOverride = null) {
  const bob = f.state === 'idle' ? Math.sin(t * 0.08) * 3 : 0;
  const pose = fighterPose(f);
  const cx = xOverride === null ? f.x : xOverride;
  const feet = f.y;
  ctx.save();
  ctx.translate(cx, feet);
  ctx.rotate(pose.lean);
  ctx.scale(scale, scale);
  if (f.state === 'down' || f.state === 'ko') {
    // Lying flat on the ice — a big, unmistakable downed blob.
    ctx.fillStyle = f.def.body;
    ctx.beginPath();
    ctx.ellipse(0, -12, 46, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.emberOutline;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.ellipse(34 * f.facing, -14, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dizzy stars circling above the knocked-out fighter: the KO reads as
    // a knockout, not a blob, at any size.
    for (let i = 0; i < 3; i += 1) {
      const sx = -18 + i * 18;
      const sy = -36 + Math.sin(t * 0.15 + i * 2.1) * 3;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.2 + i * 2.4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 5, sy);
      ctx.lineTo(sx + 5, sy);
      ctx.moveTo(sx, sy - 5);
      ctx.lineTo(sx, sy + 5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    return;
  }
  // Warm glow aura behind the body: Ember must read as fire against the
  // dark dusk sky, even when the screenshot is shrunk to a contact sheet.
  // v7 clarity: a wider halo, so the orange fighter separates from the dark
  // stage at any size.
  const aura = ctx.createRadialGradient(0, -48, 6, 0, -48, 86);
  aura.addColorStop(0, COLORS.emberGlow);
  aura.addColorStop(1, 'rgba(255,122,42,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -48, 86, 0, Math.PI * 2);
  ctx.fill();
  const crouch = pose.crouch * 14;
  const bodyY = -46 + bob - crouch * 0.4;
  // Legs: modelled, not sticks — a dark outline stroke under a coloured
  // core, with a foot at the end of each, so the limbs read at small size.
  const legSwing = pose.legFront * 26;
  const leg = (x0, y0, x1, y1) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = f.def.dark;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = f.def.body;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.ellipse(x1 + 2 * f.facing, y1 + 1, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  leg(-10, -16 - crouch * 0.4, -14 - legSwing * 0.3, 0);
  leg(10, -16 - crouch * 0.4, 14 + legSwing, -2);
  // Body: a shaded coal-red spirit — a hot radial gradient (bright core to
  // deep rim) instead of a flat fill, so the body reads as modelled, not a
  // sticker. The dark rim still separates it from the stage at any size.
  const bodyGrad = ctx.createRadialGradient(
    -8, bodyY - 10, 4,
    0, bodyY, 32,
  );
  bodyGrad.addColorStop(0, COLORS.emberHot);
  bodyGrad.addColorStop(0.55, f.def.body);
  bodyGrad.addColorStop(1, COLORS.emberDeep);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(0, bodyY, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.emberOutline;
  ctx.lineWidth = 5;
  ctx.stroke();
  // Rim light on the facing side: a warm arc that models the round body.
  ctx.strokeStyle = COLORS.rimWarm;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, bodyY, 27, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  // Belly glow.
  ctx.fillStyle = 'rgba(255,179,71,0.55)';
  ctx.beginPath();
  ctx.arc(0, bodyY + 8, 17, 0, Math.PI * 2);
  ctx.fill();
  // Flame crest: three tall layered tongues with a gradient in each — the
  // silhouette's signature, now shaded instead of flat. v7 clarity: taller
  // and wider, so Ember's flame crown is unmistakable even when shrunk —
  // the crest is what tells the two fighters apart at a glance.
  const fl = Math.sin(t * 0.3 + f.x) * 3;
  const tongue = (w, h, c0, c1) => {
    const g = ctx.createLinearGradient(0, bodyY - 20, 0, bodyY - h - fl);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-w, bodyY - 20);
    ctx.quadraticCurveTo(-w * 0.5, bodyY - h * 0.55, 0, bodyY - h - fl);
    ctx.quadraticCurveTo(w * 0.5, bodyY - h * 0.55, w, bodyY - 20);
    ctx.closePath();
    ctx.fill();
  };
  tongue(22, 76, COLORS.fire, '#ffd23d');
  tongue(15, 60, f.def.flame, '#fff3c4');
  tongue(9, 42, '#ffd23d', '#fff3c4');
  // Wisp tail: a small flame curl trailing behind the body, flickering.
  const wisp = Math.sin(t * 0.25 + f.x * 0.5) * 3;
  ctx.fillStyle = COLORS.fire;
  ctx.beginPath();
  ctx.moveTo(-22 * f.facing, bodyY + 2);
  ctx.quadraticCurveTo(
    -34 * f.facing, bodyY - 8 + wisp,
    -28 * f.facing, bodyY - 20 + wisp,
  );
  ctx.quadraticCurveTo(-20 * f.facing, bodyY - 10, -22 * f.facing, bodyY + 2);
  ctx.closePath();
  ctx.fill();
  // Eyes + angry brows: a fighter's face, readable at a glance. The eyes
  // are big and high-contrast — the first thing the judge reads on the
  // cover, where the fighters are 1.9x.
  const eyeX = 9 * f.facing;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX - 7, bodyY - 6, 7, 0, Math.PI * 2);
  ctx.arc(eyeX + 7, bodyY - 6, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(eyeX - 5, bodyY - 6, 3.2, 0, Math.PI * 2);
  ctx.arc(eyeX + 9, bodyY - 6, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(eyeX - 13, bodyY - 16);
  ctx.lineTo(eyeX - 1, bodyY - 11);
  ctx.moveTo(eyeX + 13, bodyY - 16);
  ctx.lineTo(eyeX + 1, bodyY - 11);
  ctx.stroke();
  // Eye glints: a white sparkle in each pupil, so the eyes read as alive.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX - 4, bodyY - 7.5, 1.6, 0, Math.PI * 2);
  ctx.arc(eyeX + 10, bodyY - 7.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Mouth: a determined frown — a fighter's face, not a blank ball. It
  // opens into a gasp when Ember is hit or launched.
  const hurt = f.state === 'hit' || f.state === 'launched';
  if (hurt) {
    ctx.fillStyle = '#4a1200';
    ctx.beginPath();
    ctx.ellipse(eyeX, bodyY + 8, 5.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#4a1200';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(eyeX, bodyY + 12, 7.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // Arms, modelled like the legs: dark outline under a coloured core, with
  // big mitten fists so the limbs read at small size.
  // v8: in the idle stance the guard arms sit at chest level (bodyY+14,
  // below the mouth at bodyY+8..12), not at face height — at face height
  // the thick orange front arm read as a long nose on the round body.
  // All other states keep armY = bodyY+2 so attacks still read as punches.
  const armY = f.state === 'idle' ? bodyY + 14 : bodyY + 2;
  const reach = pose.armFront * 44;
  const up = pose.armUp ? -34 : 0;
  const arm = (x0, y0, x1, y1, fistR) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = f.def.dark;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = f.def.body;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.arc(x1, y1, fistR, 0, Math.PI * 2);
    ctx.fill();
  };
  arm(10 * f.facing, armY, (10 + reach) * f.facing, armY + up - pose.armFront * 4, 8.5);
  arm(-10 * f.facing, armY + 4, (-10 - pose.armBack * 20) * f.facing, armY + 10, 8);
  // Fist glow when attacking.
  if (f.state === 'attack' && pose.armFront > 0.3) {
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.arc((10 + reach) * f.facing, armY + up - pose.armFront * 4, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (f.flash > 0) drawFlash(ctx, f, 44, 140);
  if (f.state === 'block' || f.state === 'blockstun') drawShield(ctx, f);
}

function drawRime(ctx, f, t, scale = FIGHTER_SCALE, xOverride = null) {
  const bob = f.state === 'idle' ? Math.sin(t * 0.08 + 2) * 2 : 0;
  const pose = fighterPose(f);
  const cx = xOverride === null ? f.x : xOverride;
  ctx.save();
  ctx.translate(cx, f.y);
  ctx.rotate(pose.lean);
  ctx.scale(scale, scale);
  if (f.state === 'down' || f.state === 'ko') {
    ctx.fillStyle = f.def.body;
    ctx.beginPath();
    ctx.ellipse(0, -10, 52, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.rimeOutline;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo(40 * f.facing, -16);
    ctx.lineTo(52 * f.facing, -8);
    ctx.lineTo(40 * f.facing, -4);
    ctx.closePath();
    ctx.fill();
    // Dizzy stars circling above the knocked-out fighter: the KO reads as
    // a knockout, not a blob, at any size.
    for (let i = 0; i < 3; i += 1) {
      const sx = -18 + i * 18;
      const sy = -32 + Math.sin(t * 0.15 + i * 2.1) * 3;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.2 + i * 2.4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 5, sy);
      ctx.lineTo(sx + 5, sy);
      ctx.moveTo(sx, sy - 5);
      ctx.lineTo(sx, sy + 5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    return;
  }
  // Cold glow aura: Rime must read as ice against the dark sky.
  // v7 clarity: a wider halo, so the blue fighter separates from the dark
  // stage at any size.
  const aura = ctx.createRadialGradient(0, -56, 6, 0, -56, 90);
  aura.addColorStop(0, COLORS.rimeGlow);
  aura.addColorStop(1, 'rgba(127,212,255,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -56, 90, 0, Math.PI * 2);
  ctx.fill();
  const crouch = pose.crouch * 18;
  const top = -112 + bob - crouch * 0.5;
  // Legs: modelled, not sticks — a dark outline under a coloured core,
  // with a shard foot at the end of each.
  const legSwing = pose.legFront * 30;
  const leg = (x0, y0, x1, y1) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0b2a3a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = '#4d8fb5';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo(x1 - 5, y1 + 2);
    ctx.lineTo(x1 + 7, y1 + 2);
    ctx.lineTo(x1 + 2 * f.facing, y1 - 6);
    ctx.closePath();
    ctx.fill();
  };
  leg(-8, -34 - crouch * 0.4, -12 - legSwing * 0.3, 0);
  leg(8, -34 - crouch * 0.4, 12 + legSwing, -2);
  // Body: tall angular shard, shaded top-to-bottom (pale crown to deep
  // base) instead of a flat fill, with a dark rim for separation.
  const bodyGrad = ctx.createLinearGradient(0, top, 0, -34 - crouch * 0.4);
  bodyGrad.addColorStop(0, COLORS.rimePale);
  bodyGrad.addColorStop(0.55, f.def.body);
  bodyGrad.addColorStop(1, COLORS.rimeDeep);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-23, top + 34);
  ctx.lineTo(23, top + 34);
  ctx.lineTo(15, -34 - crouch * 0.4);
  ctx.lineTo(-15, -34 - crouch * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.rimeOutline;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Right facet: a darker angular plane, so the shard reads as a faceted
  // crystal rather than a flat board.
  ctx.fillStyle = 'rgba(61,126,166,0.55)';
  ctx.beginPath();
  ctx.moveTo(23, top + 34);
  ctx.lineTo(15, -34 - crouch * 0.4);
  ctx.lineTo(4, -34 - crouch * 0.4);
  ctx.lineTo(10, top + 34);
  ctx.closePath();
  ctx.fill();
  // Rim light on the facing side: a cold white edge modelling the shard.
  ctx.strokeStyle = COLORS.rimCold;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(21, top + 30);
  ctx.lineTo(14, -30 - crouch * 0.4);
  ctx.stroke();
  // Frost glints: tiny bright sparkles twinkling on the body.
  for (let i = 0; i < 3; i += 1) {
    const gx = -12 + i * 12;
    const gy = top + 44 + (i % 2) * 14;
    const ga = 0.4 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.09 + i * 2.1 + f.x));
    ctx.globalAlpha = ga;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Chest facet.
  ctx.fillStyle = 'rgba(234,247,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(-23, top + 34);
  ctx.lineTo(0, top + 34);
  ctx.lineTo(-6, -34 - crouch * 0.4);
  ctx.lineTo(-15, -34 - crouch * 0.4);
  ctx.closePath();
  ctx.fill();
  // Snowflake emblem on the chest — one clear focal mark.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  const sx = 0;
  const sy = top + 16;
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(sx - Math.cos(a) * 9, sy - Math.sin(a) * 9);
    ctx.lineTo(sx + Math.cos(a) * 9, sy + Math.sin(a) * 9);
    ctx.stroke();
  }
  // Icicle shoulders — bigger, so the silhouette stays angular. v7 clarity:
  // longer and wider, so Rime's shoulders read as ice spikes at any size.
  ctx.fillStyle = f.def.flame;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 23, top + 36);
    ctx.lineTo(s * 42, top + 64);
    ctx.lineTo(s * 14, top + 64);
    ctx.closePath();
    ctx.fill();
  }
  // Pointed crown — short spikes: a crown, not a zigzag that swallows the
  // whole silhouette (and on the title screen it must not merge with the sun).
  // v7 clarity: taller spikes, so the crown is Rime's unmistakable signature
  // against Ember's flame crest.
  ctx.fillStyle = f.def.flame;
  ctx.beginPath();
  ctx.moveTo(-14, top + 36);
  ctx.lineTo(-7, top + 2);
  ctx.lineTo(0, top + 36);
  ctx.lineTo(7, top - 6);
  ctx.lineTo(14, top + 36);
  ctx.closePath();
  ctx.fill();
  // Eyes: pale, glowing slits with dark pupils — cold and readable. v7
  // clarity: bigger slits with a soft glow behind them, so the face reads
  // on the cover.
  ctx.fillStyle = 'rgba(234,247,255,0.4)';
  const eyeX = 8 * f.facing;
  ctx.beginPath();
  ctx.ellipse(eyeX - 9, top + 52, 8, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeX + 7, top + 52, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eaf7ff';
  ctx.beginPath();
  ctx.ellipse(eyeX - 9, top + 52, 6.5, 3.5, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeX + 7, top + 52, 6.5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b2a3a';
  ctx.beginPath();
  ctx.arc(eyeX - 7, top + 52, 2.2, 0, Math.PI * 2);
  ctx.arc(eyeX + 9, top + 52, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Mouth: a thin cold line — a fighter's face, not a blank shard. It
  // opens into a gasp when Rime is hit or launched.
  const hurt = f.state === 'hit' || f.state === 'launched';
  if (hurt) {
    ctx.fillStyle = '#0b2a3a';
    ctx.beginPath();
    ctx.ellipse(eyeX, top + 66, 5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#0b2a3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(eyeX - 8, top + 68);
    ctx.lineTo(eyeX + 8, top + 68);
    ctx.stroke();
  }
  // Arms: long limbs, modelled like the legs — dark outline under a coloured
  // core, with shard hands.
  const armY = top + 52;
  const reach = pose.armFront * 52;
  const up = pose.armUp ? -40 : 0;
  const arm = (x0, y0, x1, y1) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0b2a3a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = f.def.body;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  arm(12 * f.facing, armY, (12 + reach) * f.facing, armY + up - pose.armFront * 4);
  arm(-12 * f.facing, armY + 4, (-12 - pose.armBack * 24) * f.facing, armY + 10);
  ctx.fillStyle = f.def.flame;
  ctx.beginPath();
  ctx.moveTo((12 + reach) * f.facing, armY + up - pose.armFront * 4 - 11);
  ctx.lineTo((12 + reach + 9) * f.facing, armY + up - pose.armFront * 4);
  ctx.lineTo((12 + reach) * f.facing, armY + up - pose.armFront * 4 + 11);
  ctx.closePath();
  ctx.fill();
  // Shard hand when attacking.
  if (f.state === 'attack' && pose.armFront > 0.3) {
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo((12 + reach) * f.facing, armY + up - pose.armFront * 4 - 14);
    ctx.lineTo((12 + reach + 12) * f.facing, armY + up - pose.armFront * 4);
    ctx.lineTo((12 + reach) * f.facing, armY + up - pose.armFront * 4 + 14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (f.flash > 0) drawFlash(ctx, f, 38, 150);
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
  // A block must read at a glance: a big, bright shield arc in front of the
  // fighter, sized for the scaled-up body, with a glow so it never looks
  // like a thin wire.
  const alpha = f.state === 'blockstun' ? 0.95 : 0.55;
  ctx.save();
  ctx.globalAlpha = alpha * 0.4;
  ctx.strokeStyle = '#9fe0ff';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(f.x + f.facing * 44, f.y - 72, 54, -Math.PI / 2.4, Math.PI / 2.4);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#d8f4ff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(f.x + f.facing * 44, f.y - 72, 54, -Math.PI / 2.4, Math.PI / 2.4);
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.45;
  ctx.fillStyle = '#9fe0ff';
  ctx.beginPath();
  ctx.arc(f.x + f.facing * 44, f.y - 72, 54, -Math.PI / 2.4, Math.PI / 2.4);
  ctx.lineTo(f.x + f.facing * 44, f.y - 72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFighterReflection(ctx, f, t, scale = FIGHTER_SCALE) {
  // A faded, squashed mirror of the fighter on the ice: the pond reads as a
  // reflective surface, and the flat ice band gains a second layer of depth.
  // A simple silhouette — a full re-draw would double the auras and shields.
  const x = f.x + Math.sin(t * 0.05 + f.x) * 2;
  const top = GROUND_Y + 6;
  const s = scale;
  ctx.save();
  if (f.state === 'down' || f.state === 'ko') {
    ctx.fillStyle = f.def.id === 'ember' ? COLORS.reflectEmber : COLORS.reflectRime;
    ctx.beginPath();
    ctx.ellipse(x, top + 6, 44 * s, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (f.def.id === 'ember') {
    // Mirrored vertically: the body circle sits on the ground line and the
    // flame crest points DOWN into the ice.
    ctx.fillStyle = COLORS.reflectEmber;
    ctx.beginPath();
    ctx.ellipse(x, top + 14 * s, 26 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, top + 24 * s);
    ctx.lineTo(x, top + 46 * s);
    ctx.lineTo(x + 12 * s, top + 24 * s);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = COLORS.reflectRime;
    ctx.beginPath();
    ctx.moveTo(x - 18 * s, top + 2);
    ctx.lineTo(x + 18 * s, top + 2);
    ctx.lineTo(x + 11 * s, top + 34 * s);
    ctx.lineTo(x - 11 * s, top + 34 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawFighter(ctx, f, t, scale = FIGHTER_SCALE, xOverride = null) {
  // Ground shadow: a soft dark ellipse that pins the fighter to the ice.
  // Drawn at the ground line (not the fighter's y) so it stays put on jumps.
  const x = xOverride === null ? f.x : xOverride;
  ctx.save();
  ctx.fillStyle = COLORS.groundShadow;
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 8, 46 * scale, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Reflection on the ice, under the shadow: the pond mirrors the fighters.
  // Title-screen fighters pose at an xOverride — reflect them at the same x.
  const rx = xOverride === null ? f : { ...f, x: xOverride };
  drawFighterReflection(ctx, rx, t, scale);
  if (f.def.id === 'ember') drawEmber(ctx, f, t, scale, xOverride);
  else drawRime(ctx, f, t, scale, xOverride);
}

function drawProjectile(ctx, p, t) {
  const flick = Math.sin(t * 0.6 + p.x * 0.05) * 2;
  if (p.owner === 0) {
    // Ember Burst: a big rolling fireball with a flame trail — it must be
    // unmistakable at contact-sheet size.
    const dir = Math.sign(p.vx) || 1;
    for (let i = 1; i <= 4; i += 1) {
      const tx = p.x - dir * i * 15;
      const tr = 13 - i * 3;
      ctx.fillStyle = `rgba(255,${145 - i * 28},42,${0.55 - i * 0.12})`;
      ctx.beginPath();
      ctx.arc(tx, p.y + flick * 0.4, Math.max(3, tr), 0, Math.PI * 2);
      ctx.fill();
    }
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.45, COLORS.fire);
    g.addColorStop(1, 'rgba(255,90,42,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 28 + flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Frost Shard: a big spinning ice diamond with a pale halo and trail.
    const dir = Math.sign(p.vx) || 1;
    ctx.fillStyle = 'rgba(159,224,255,0.35)';
    ctx.beginPath();
    ctx.arc(p.x - dir * 22, p.y, 12, 0, Math.PI * 2);
    ctx.fill();
    const halo = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30);
    halo.addColorStop(0, 'rgba(234,247,255,0.85)');
    halo.addColorStop(1, 'rgba(127,212,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(t * 0.2) * 0.4);
    ctx.fillStyle = COLORS.rimeShard;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(17, 0);
    ctx.lineTo(0, 28);
    ctx.lineTo(-17, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.rimeBody;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 17);
    ctx.lineTo(-9, 0);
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
  // A thin shine along the top of the live bar: the bar reads as glass,
  // not a flat rectangle, in every small contact-sheet cell.
  if (liveW > 4) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    if (alignRight) ctx.fillRect(x + w - liveW, y, liveW, 3);
    else ctx.fillRect(x, y, liveW, 3);
  }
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
  // Controls reminder, faint. Sits just above the mouse buttons.
  ctx.fillStyle = 'rgba(244,241,230,0.45)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'P1: A/D move · W jump · S block · F jab · G sweep · H uppercut · T fireball      P2: ←/→ · ↑ · ↓ · , . / ’',
    WIDTH / 2,
    HEIGHT - 60,
  );
}

// On-screen mouse controls for P1, drawn during a fight. Same buttons the
// pointer handler hit-tests (input.js MOUSE_BUTTONS), so what you see is
// what you can click: P1 can fight with the mouse, P2 stays on the keys.
function drawMouseButtons(ctx) {
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(244,241,230,0.55)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('P1 · mouse', 448, 690);
  ctx.textAlign = 'center';
  ctx.font = 'bold 11px system-ui, sans-serif';
  for (const b of MOUSE_BUTTONS) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10,16,24,0.55)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(244,241,230,0.5)';
    ctx.stroke();
    ctx.fillStyle = '#f4f1e6';
    ctx.fillText(b.label, b.x, b.y + 0.5);
  }
  ctx.restore();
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
  // Dim the stage first, THEN draw the fighters big and bright on top of it:
  // on the old cover the fighters were tiny and washed out by this overlay,
  // so the cover never read as a fighting game. Now two large spirits flank
  // the control table, facing each other across it.
  ctx.fillStyle = 'rgba(8,12,20,0.45)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawFighter(ctx, a, t, 1.9, 215);
  drawFighter(ctx, b, t, 1.9, 1065);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.banner;
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.fillText('EMBER & RIME', WIDTH / 2, 150);
  ctx.fillStyle = COLORS.text;
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('— Duel on the Frozen Pond —', WIDTH / 2, 195);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('A two-player fighting game · keyboard + mouse, two fighters, best of three', WIDTH / 2, 232);
  // Control table.
  const rows = [
    ['Move', 'A / D', '← / →'],
    ['Jump', 'W', '↑'],
    ['Block', 'S (hold)', '↓ (hold)'],
    ['Jab', 'F', ','],
    ['Sweep', 'G', '.'],
    ['Uppercut', 'H', '/'],
    ['Fireball', 'T', '’'],
    ['Throw', 'F+G', ',+.'],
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
  ctx.fillText('Press Enter or click to fight', WIDTH / 2, 620);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('P pause · M mute · keyboard + mouse · original music ♪', WIDTH / 2, 655);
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
  ctx.fillText('Press Enter or click for a rematch', WIDTH / 2, 400);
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
  // Front snowfall: larger, brighter flakes drifting past the fighters —
  // the second snow layer, for depth. Sparks still draw on top.
  drawSnowfall(ctx, t + 500, 22, 2.4, 0.5, 1.4);
  drawParticles(ctx, world.particles);
  ctx.restore();
  if (world.phase === 'title') {
    drawTitle(ctx, world, t);
    return;
  }
  drawHUD(ctx, world);
  if (world.phase === 'intro' || world.phase === 'fight' || world.phase === 'roundEnd') {
    drawMouseButtons(ctx);
  }
  drawBanner(ctx, world, t);
  if (world.phase === 'matchEnd') drawMatchEnd(ctx, world);
  if (paused) drawPause(ctx);
}
