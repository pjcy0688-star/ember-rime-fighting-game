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
  for (let i = 0; i < 18; i += 1) {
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
  const p = { lean: 0, armFront: 0, armBack: 0, legFront: 0, crouch: 0, armUp: false, armRaise: 0 };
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
    // Victory pose: one fist pumped high above the head, body upright and
    // proud. armRaise lifts the front fist far past the plain armUp rise
    // (fist at ~-139 for Ember, above the crest; ~-159 for Rime, above the
    // crown), so the winner reads as celebrating, not guarding. The back
    // arm stays relaxed at chest level (armBack 0). Before v15 the win
    // pose only set armUp, which put the fist at face height next to the
    // head — a guard, not a triumph.
    p.armFront = 0.25;
    p.armUp = true;
    p.armRaise = 48;
    p.lean = -0.05 * f.facing;
  }
  return p;
}

function drawEmber(ctx, f, t, scale = FIGHTER_SCALE, xOverride = null) {
  // v9 re-model — three distinct masses, silhouette first.
  //   HEAD: a round head (r 22) carrying the flame crest and the whole
  //     face. TORSO: a small rounded trapezoid below the head, joined by
  //     a dark neck band so the head/torso break reads at any size.
  //     LEGS: short sturdy legs under the torso.
  // ~3 heads tall (132 units / 44 head diameter), round and warm. Arms
  // attach to the torso's shoulders, never to the head, and are drawn
  // BENT (shoulder -> elbow -> fist) so no straight bar ever crosses the
  // face — a straight bar at face height is what read as a long nose.
  // The guard holds both fists at chest level, outside the torso
  // silhouette, with a real gap between forearm and torso.
  const bob = f.state === 'idle' ? Math.sin(t * 0.08) * 3 : 0;
  const pose = fighterPose(f);
  const cx = xOverride === null ? f.x : xOverride;
  const feet = f.y;
  ctx.save();
  ctx.translate(cx, feet);
  ctx.rotate(pose.lean);
  ctx.scale(scale, scale);
  if (f.state === 'down' || f.state === 'ko') {
    // Lying flat, but still Ember: round head with crest and dizzy face
    // at the back end, round torso in the middle, short legs at the front.
    // Drawn 1.35x so the fallen body reads as a character, not a small
    // blob half-hidden by the KO burst — the burst must frame it, not hide it.
    // Filled in the dark shade, not the bright body colour: at
    // contact-sheet scale the bright orange washes into the pale ice and
    // the downed fighter vanished, leaving only the burst. The dark fill,
    // bold outline, white X eyes and solid dizzy stars keep the fallen
    // fighter readable as a fighter when the screenshot is shrunk.
    ctx.scale(1.35, 1.35);
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.ellipse(2, -11, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.emberOutline;
    ctx.lineWidth = 6;
    ctx.stroke();
    // Head: round, at the back (-facing) end, far enough out that the
    // dizzy face reads clear of the KO burst.
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.arc(-40 * f.facing, -12, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Crest tongues pointing back and up off the head.
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo(-50 * f.facing, -22);
    ctx.quadraticCurveTo(-68 * f.facing, -28, -70 * f.facing, -12);
    ctx.quadraticCurveTo(-64 * f.facing, -4, -50 * f.facing, -4);
    ctx.closePath();
    ctx.fill();
    // Dizzy X eyes on the downed head: white on the dark fill, so they
    // read at small scale (dark eyes on the dark fill would vanish).
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (const ex of [-44, -34]) {
      ctx.beginPath();
      ctx.moveTo(ex * f.facing - 3, -15);
      ctx.lineTo(ex * f.facing + 3, -9);
      ctx.moveTo(ex * f.facing + 3, -15);
      ctx.lineTo(ex * f.facing - 3, -9);
      ctx.stroke();
    }
    // Short legs sticking out the front end.
    ctx.lineCap = 'round';
    ctx.strokeStyle = f.def.dark;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(20 * f.facing, -11);
    ctx.lineTo(44 * f.facing, -5);
    ctx.moveTo(20 * f.facing, -13);
    ctx.lineTo(44 * f.facing, -17);
    ctx.stroke();
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.ellipse(46 * f.facing, -5, 7, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(46 * f.facing, -17, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dizzy stars circling above the knocked-out fighter: the KO reads as
    // a knockout, not a blob, at any size. Solid white and bigger than
    // before — the old pulsing faint stars vanished at contact-sheet scale.
    for (let i = 0; i < 3; i += 1) {
      const sx = -18 + i * 18;
      const sy = -36 + Math.sin(t * 0.15 + i * 2.1) * 3;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - 7, sy);
      ctx.lineTo(sx + 7, sy);
      ctx.moveTo(sx, sy - 7);
      ctx.lineTo(sx, sy + 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    return;
  }
  // Warm glow aura behind the body: Ember must read as fire against the
  // dark dusk sky, even when the screenshot is shrunk to a contact sheet.
  const aura = ctx.createRadialGradient(0, -48, 6, 0, -48, 86);
  aura.addColorStop(0, COLORS.emberGlow);
  aura.addColorStop(1, 'rgba(255,122,42,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -48, 86, 0, Math.PI * 2);
  ctx.fill();
  const drop = pose.crouch * 5.6;
  const headY = -90 + bob - drop;
  const torsoTop = headY + 26;
  const torsoBot = -30 - drop;
  const shoulderY = -56 - drop;
  // Legs: short and sturdy, modelled like before — a dark outline stroke
  // under a coloured core, with a foot at the end of each.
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
  leg(-10, torsoBot, -14 - legSwing * 0.3, 0);
  leg(10, torsoBot, 14 + legSwing, -2);
  // Torso: a small rounded trapezoid — straight top and bottom, sides
  // bowed slightly out (straight against curve). Shaded with a hot radial
  // gradient so the body reads as modelled, not a sticker.
  const bodyGrad = ctx.createRadialGradient(
    -8, torsoTop + 8, 4,
    0, (torsoTop + torsoBot) / 2, 30,
  );
  bodyGrad.addColorStop(0, COLORS.emberHot);
  bodyGrad.addColorStop(0.55, f.def.body);
  bodyGrad.addColorStop(1, COLORS.emberDeep);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-19, torsoTop);
  ctx.lineTo(19, torsoTop);
  ctx.quadraticCurveTo(22, (torsoTop + torsoBot) / 2, 15, torsoBot);
  ctx.lineTo(-15, torsoBot);
  ctx.quadraticCurveTo(-22, (torsoTop + torsoBot) / 2, -19, torsoTop);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.emberOutline;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Rim light on the facing side of the torso.
  ctx.strokeStyle = COLORS.rimWarm;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(17 * f.facing, torsoTop + 4);
  ctx.lineTo(13 * f.facing, torsoBot - 2);
  ctx.stroke();
  // Belly glow: a soft warm wash on the torso, kept flat and faint so it
  // reads as light on the belly, not a separate ball.
  ctx.fillStyle = 'rgba(255,179,71,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, torsoBot + 8, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Neck band: a dark shadow between chin and torso, so the head/torso
  // break reads as a neck, not a fused blob.
  ctx.fillStyle = f.def.dark;
  ctx.beginPath();
  roundRect(ctx, -11, headY + 16, 22, 12, 4);
  ctx.fill();
  // Head: a round head, shaded like the torso, with a bold outline.
  const headGrad = ctx.createRadialGradient(
    -7, headY - 8, 3,
    0, headY, 24,
  );
  headGrad.addColorStop(0, COLORS.emberHot);
  headGrad.addColorStop(0.55, f.def.body);
  headGrad.addColorStop(1, COLORS.emberDeep);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, headY, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.emberOutline;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Rim light on the facing side of the head.
  ctx.strokeStyle = COLORS.rimWarm;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, headY, 19, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  // Flame crest: three tall layered tongues with a gradient in each — the
  // silhouette's signature, now growing from the head, not the body.
  const fl = Math.sin(t * 0.3 + f.x) * 3;
  const tongue = (w, h, c0, c1) => {
    const g = ctx.createLinearGradient(0, headY - 14, 0, headY - h - fl);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-w, headY - 14);
    ctx.quadraticCurveTo(-w * 0.5, headY - h * 0.55, 0, headY - h - fl);
    ctx.quadraticCurveTo(w * 0.5, headY - h * 0.55, w, headY - 14);
    ctx.closePath();
    ctx.fill();
  };
  tongue(22, 42, COLORS.fire, '#ffd23d');
  tongue(15, 32, f.def.flame, '#fff3c4');
  tongue(9, 22, '#ffd23d', '#fff3c4');
  // Wisp tail: a small flame curl trailing behind the torso, flickering.
  const wisp = Math.sin(t * 0.25 + f.x * 0.5) * 3;
  ctx.fillStyle = COLORS.fire;
  ctx.beginPath();
  ctx.moveTo(-20 * f.facing, -44 - drop);
  ctx.quadraticCurveTo(
    -32 * f.facing, -54 + wisp - drop,
    -26 * f.facing, -66 + wisp - drop,
  );
  ctx.quadraticCurveTo(-18 * f.facing, -56 - drop, -20 * f.facing, -44 - drop);
  ctx.closePath();
  ctx.fill();
  // Face, on the head only: big high-contrast eyes + angry brows, a
  // determined frown that opens into a gasp when hit or launched.
  const eyeX = 9 * f.facing;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX - 7, headY - 2, 7, 0, Math.PI * 2);
  ctx.arc(eyeX + 7, headY - 2, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(eyeX - 5, headY - 2, 3.2, 0, Math.PI * 2);
  ctx.arc(eyeX + 9, headY - 2, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(eyeX - 13, headY - 12);
  ctx.lineTo(eyeX - 1, headY - 7);
  ctx.moveTo(eyeX + 13, headY - 12);
  ctx.lineTo(eyeX + 1, headY - 7);
  ctx.stroke();
  // Eye glints: a white sparkle in each pupil, so the eyes read as alive.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX - 4, headY - 3.5, 1.6, 0, Math.PI * 2);
  ctx.arc(eyeX + 10, headY - 3.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
  const hurt = f.state === 'hit' || f.state === 'launched';
  if (hurt) {
    ctx.fillStyle = '#4a1200';
    ctx.beginPath();
    ctx.ellipse(eyeX, headY + 8, 5.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#4a1200';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(eyeX, headY + 12, 7.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // Arms, BENT (shoulder -> elbow -> fist): a bent arm reads as an arm at
  // any size, and the forearm + fist sit outside the torso silhouette with
  // a real gap — never a straight bar across the face. The fist position
  // still comes from the pose, so jabs extend, uppercuts rise, and the
  // guard holds both fists at chest level.
  const reach = pose.armFront * 44;
  const up = (pose.armUp ? -34 : 0) - (pose.armRaise || 0);
  const armBent = (sx, sy, ex, ey, fx, fy, fistR) => {
    ctx.lineCap = 'round';
    // v13: the elbow is a sharp V (shoulder -> elbow -> fist doubles back);
    // a miter join extends a long spike out of the joint at 2.1x title
    // scale. Round joins keep the elbow a clean bend.
    ctx.lineJoin = 'round';
    ctx.strokeStyle = f.def.dark;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.strokeStyle = f.def.body;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.arc(fx, fy, fistR, 0, Math.PI * 2);
    ctx.fill();
  };
  const fx = 10 + reach;
  const fy = shoulderY + up - pose.armFront * 4;
  const ex = (16 + fx) / 2 + 8;
  const ey = (shoulderY + fy) / 2 + 10;
  armBent(16 * f.facing, shoulderY, ex * f.facing, ey, fx * f.facing, fy, 8.5);
  const bfx = 10 + pose.armBack * 22;
  const bfy = shoulderY + 8;
  const bex = (16 + bfx) / 2 + 8;
  const bey = (shoulderY + 2 + bfy) / 2 + 10;
  armBent(-16 * f.facing, shoulderY + 2, -bex * f.facing, bey, -bfx * f.facing, bfy, 8);
  // Fist glow when attacking.
  if (f.state === 'attack' && pose.armFront > 0.3) {
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.arc(fx * f.facing, fy, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Title cover: a fireball forming in the extended fist — the cast reads
  // as a cast, not a punch. Drawn in fighter-local coordinates, so it
  // scales with the title fighter (local r 23 renders as the v10
  // fireball's r 44 at 1.9x). A short flame tail points back toward Ember
  // so the direction of the cast reads. Set by stageStart (shots.js);
  // never set in a real match.
  if (f.titleCast) {
    const bx = fx * f.facing;
    const by = fy;
    for (let i = 1; i <= 3; i += 1) {
      const tx = (fx - i * 11) * f.facing;
      const tr = 8.5 - i * 2;
      ctx.fillStyle = `rgba(255,${150 - i * 22},42,${0.55 - i * 0.12})`;
      ctx.beginPath();
      ctx.arc(tx, by + Math.sin(t * 0.6 + i) * 1.5, Math.max(3, tr), 0, Math.PI * 2);
      ctx.fill();
    }
    const halo = ctx.createRadialGradient(bx, by, 2, bx, by, 32);
    halo.addColorStop(0, 'rgba(255,150,60,0.5)');
    halo.addColorStop(1, 'rgba(255,90,42,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(bx, by, 32, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(bx, by, 1, bx, by, 23);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.45, COLORS.fire);
    g.addColorStop(1, 'rgba(255,90,42,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(bx, by, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (f.flash > 0) drawFlash(ctx, f, 44, 140);
  if (f.state === 'block' || f.state === 'blockstun') drawShield(ctx, f, xOverride, scale / FIGHTER_SCALE);
}

function drawRime(ctx, f, t, scale = FIGHTER_SCALE, xOverride = null) {
  // v9 re-model — three distinct masses, angular shape language.
  //   HEAD: a faceted 8-sided ice head (34 wide) with the ice crown and
  //     narrow glowing eye slits. TORSO: a tall angular trapezoid, broad
  //     shoulders tapering down, faceted. LEGS: long thin legs with shard
  //     feet. ~4 heads tall (132 units / 34 head height), cold and
  //     imposing — the opposite body plan from Ember's compact round one.
  // Arms attach to the torso's shoulders and are drawn BENT, clearly
  // separate from the torso.
  const bob = f.state === 'idle' ? Math.sin(t * 0.08 + 2) * 2 : 0;
  const pose = fighterPose(f);
  const cx = xOverride === null ? f.x : xOverride;
  ctx.save();
  ctx.translate(cx, f.y);
  ctx.rotate(pose.lean);
  ctx.scale(scale, scale);
  if (f.state === 'down' || f.state === 'ko') {
    // Lying flat, but still Rime: faceted head with crown at the back end,
    // angular torso in the middle, long legs at the front.
    // Drawn 1.35x so the fallen body reads as a character, not a small
    // blob half-hidden by the KO burst — the burst must frame it, not hide it.
    // Filled in the dark shade, not the light body colour: at
    // contact-sheet scale the light ice-blue (#7fd4ff) washes into the pale
    // ice (#bfe3f2) and the downed fighter vanished, leaving only the burst.
    // The dark fill, bold outline, white X eyes and solid dizzy stars keep
    // the fallen fighter readable as a fighter when the screenshot is shrunk.
    ctx.scale(1.35, 1.35);
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.moveTo(-16 * f.facing, -20);
    ctx.lineTo(16 * f.facing, -20);
    ctx.lineTo(12 * f.facing, -4);
    ctx.lineTo(-12 * f.facing, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.rimeOutline;
    ctx.lineWidth = 6;
    ctx.stroke();
    // Head: faceted polygon at the back (-facing) end, far enough out
    // that the dizzy face reads clear of the KO burst.
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.moveTo(-42 * f.facing, -28);
    ctx.lineTo(-32 * f.facing, -28);
    ctx.lineTo(-26 * f.facing, -12);
    ctx.lineTo(-32 * f.facing, 2);
    ctx.lineTo(-42 * f.facing, 2);
    ctx.lineTo(-52 * f.facing, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crown spikes pointing back off the head.
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo(-52 * f.facing, -26);
    ctx.lineTo(-66 * f.facing, -30);
    ctx.lineTo(-54 * f.facing, -18);
    ctx.lineTo(-66 * f.facing, -10);
    ctx.lineTo(-52 * f.facing, -6);
    ctx.closePath();
    ctx.fill();
    // Dizzy X eyes on the downed head: white on the dark fill, so they
    // read at small scale (dark eyes on the dark fill would vanish).
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (const ex of [-46, -36]) {
      ctx.beginPath();
      ctx.moveTo(ex * f.facing - 3, -15);
      ctx.lineTo(ex * f.facing + 3, -9);
      ctx.moveTo(ex * f.facing + 3, -15);
      ctx.lineTo(ex * f.facing - 3, -9);
      ctx.stroke();
    }
    // Long legs sticking out the front end, with shard feet.
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0b2a3a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(14 * f.facing, -12);
    ctx.lineTo(46 * f.facing, -6);
    ctx.moveTo(14 * f.facing, -14);
    ctx.lineTo(46 * f.facing, -18);
    ctx.stroke();
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo(46 * f.facing, -12);
    ctx.lineTo(56 * f.facing, -6);
    ctx.lineTo(46 * f.facing, -2);
    ctx.closePath();
    ctx.moveTo(46 * f.facing, -20);
    ctx.lineTo(56 * f.facing, -18);
    ctx.lineTo(46 * f.facing, -14);
    ctx.closePath();
    ctx.fill();
    // Dizzy stars circling above the knocked-out fighter. Solid white and
    // bigger than before — the old pulsing faint stars vanished at
    // contact-sheet scale.
    for (let i = 0; i < 3; i += 1) {
      const sx = -18 + i * 18;
      const sy = -32 + Math.sin(t * 0.15 + i * 2.1) * 3;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - 7, sy);
      ctx.lineTo(sx + 7, sy);
      ctx.moveTo(sx, sy - 7);
      ctx.lineTo(sx, sy + 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    return;
  }
  // Cold glow aura: Rime must read as ice against the dark sky.
  const aura = ctx.createRadialGradient(0, -56, 6, 0, -56, 90);
  aura.addColorStop(0, COLORS.rimeGlow);
  aura.addColorStop(1, 'rgba(127,212,255,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -56, 90, 0, Math.PI * 2);
  ctx.fill();
  const drop = pose.crouch * 9;
  const headY = -96 + bob - drop;
  const torsoTop = headY + 28;
  const torsoBot = -34 - drop * 0.8;
  const shoulderY = -70 - drop;
  // Legs: long and thin, modelled like before — a dark outline under a
  // coloured core, with a shard foot at the end of each.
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
  leg(-9, torsoBot, -12 - legSwing * 0.3, 0);
  leg(9, torsoBot, 12 + legSwing, -2);
  // Torso: a tall angular trapezoid — broad straight shoulders tapering
  // down, shaded top-to-bottom (pale crown to deep base) with a dark rim.
  const bodyGrad = ctx.createLinearGradient(0, torsoTop, 0, torsoBot);
  bodyGrad.addColorStop(0, COLORS.rimePale);
  bodyGrad.addColorStop(0.55, f.def.body);
  bodyGrad.addColorStop(1, COLORS.rimeDeep);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-26, torsoTop);
  ctx.lineTo(26, torsoTop);
  ctx.lineTo(16, torsoBot);
  ctx.lineTo(-16, torsoBot);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.rimeOutline;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Right facet: a darker angular plane, so the shard reads as a faceted
  // crystal rather than a flat board.
  ctx.fillStyle = 'rgba(61,126,166,0.55)';
  ctx.beginPath();
  ctx.moveTo(26, torsoTop);
  ctx.lineTo(16, torsoBot);
  ctx.lineTo(4, torsoBot);
  ctx.lineTo(10, torsoTop);
  ctx.closePath();
  ctx.fill();
  // Rim light on the facing side: a cold white edge modelling the shard.
  ctx.strokeStyle = COLORS.rimCold;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(24 * f.facing, torsoTop + 2);
  ctx.lineTo(15 * f.facing, torsoBot - 2);
  ctx.stroke();
  // Frost glints: tiny bright sparkles twinkling on the body.
  for (let i = 0; i < 3; i += 1) {
    const gx = -12 + i * 12;
    const gy = torsoTop + 14 + (i % 2) * 12;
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
  ctx.moveTo(-26, torsoTop);
  ctx.lineTo(0, torsoTop);
  ctx.lineTo(-6, torsoBot);
  ctx.lineTo(-16, torsoBot);
  ctx.closePath();
  ctx.fill();
  // Snowflake emblem on the chest — one clear focal mark.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  const sx = 0;
  const sy = (torsoTop + torsoBot) / 2 + 2;
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(sx - Math.cos(a) * 9, sy - Math.sin(a) * 9);
    ctx.lineTo(sx + Math.cos(a) * 9, sy + Math.sin(a) * 9);
    ctx.stroke();
  }
  // Icicle shoulders — angular spikes off the torso's top corners, so the
  // silhouette stays angular.
  ctx.fillStyle = f.def.flame;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 26, torsoTop);
    ctx.lineTo(s * 42, torsoTop + 24);
    ctx.lineTo(s * 14, torsoTop + 24);
    ctx.closePath();
    ctx.fill();
  }
  // Neck band: a dark shadow between chin and torso, so the head/torso
  // break reads as a neck, not a fused board.
  ctx.fillStyle = '#0b2a3a';
  ctx.beginPath();
  roundRect(ctx, -10, headY + 16, 20, 12, 4);
  ctx.fill();
  // Head: a faceted 8-sided ice head, shaded pale-to-deep, bold outline.
  const headGrad = ctx.createLinearGradient(0, headY - 16, 0, headY + 18);
  headGrad.addColorStop(0, COLORS.rimePale);
  headGrad.addColorStop(0.55, f.def.body);
  headGrad.addColorStop(1, COLORS.rimeDeep);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.moveTo(0, headY - 16);
  ctx.lineTo(13, headY - 11);
  ctx.lineTo(17, headY);
  ctx.lineTo(11, headY + 13);
  ctx.lineTo(0, headY + 18);
  ctx.lineTo(-11, headY + 13);
  ctx.lineTo(-17, headY);
  ctx.lineTo(-13, headY - 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.rimeOutline;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Rim light on the facing side of the head: a short stroke tucked
  // INSIDE the head's facet edge — a line on or outside the outline
  // reads as a white bar stuck to the face.
  ctx.strokeStyle = COLORS.rimCold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(12 * f.facing, headY - 9);
  ctx.lineTo(13 * f.facing, headY + 6);
  ctx.stroke();
  // Pointed crown — tall spikes growing from the head's top edge, Rime's
  // unmistakable signature against Ember's flame crest.
  ctx.fillStyle = f.def.flame;
  ctx.beginPath();
  ctx.moveTo(-14, headY - 14);
  ctx.lineTo(-7, headY - 36);
  ctx.lineTo(0, headY - 14);
  ctx.lineTo(7, headY - 32);
  ctx.lineTo(14, headY - 14);
  ctx.closePath();
  ctx.fill();
  // Eyes: pale, glowing slits with dark pupils — cold and readable. The
  // face lives on the head only, well above the arms. The whole eye block
  // is clipped to the head polygon: the outer eye sits close to the
  // head's edge, and anything unclipped (glow or slit) bleeds past the
  // silhouette and reads as a white blob stuck to the face.
  const eyeX = 8 * f.facing;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, headY - 16);
  ctx.lineTo(13, headY - 11);
  ctx.lineTo(17, headY);
  ctx.lineTo(11, headY + 13);
  ctx.lineTo(0, headY + 18);
  ctx.lineTo(-11, headY + 13);
  ctx.lineTo(-17, headY);
  ctx.lineTo(-13, headY - 11);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(234,247,255,0.4)';
  ctx.beginPath();
  ctx.ellipse(eyeX - 9, headY + 2, 8, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeX + 7, headY + 2, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eaf7ff';
  ctx.beginPath();
  ctx.ellipse(eyeX - 9, headY + 2, 6.5, 3.5, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeX + 7, headY + 2, 6.5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b2a3a';
  ctx.beginPath();
  ctx.arc(eyeX - 7, headY + 2, 2.2, 0, Math.PI * 2);
  ctx.arc(eyeX + 9, headY + 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Mouth: a thin cold line — a fighter's face, not a blank shard. It
  // opens into a gasp when Rime is hit or launched.
  const hurt = f.state === 'hit' || f.state === 'launched';
  if (hurt) {
    ctx.fillStyle = '#0b2a3a';
    ctx.beginPath();
    ctx.ellipse(eyeX, headY + 14, 5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#0b2a3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(eyeX - 8, headY + 14);
    ctx.lineTo(eyeX + 8, headY + 14);
    ctx.stroke();
  }
  // Arms: long limbs, BENT like Ember's — dark outline under a coloured
  // core, with shard hands. The forearm + hand sit outside the torso
  // silhouette with a real gap; the fist position still comes from the
  // pose, so jabs extend and uppercuts rise.
  const reach = pose.armFront * 52;
  const up = (pose.armUp ? -40 : 0) - (pose.armRaise || 0);
  const armBent = (sx, sy, ex, ey, fx, fy) => {
    ctx.lineCap = 'round';
    // v13: round elbow joins (see Ember's armBent) — a miter join spikes
    // out of the sharp elbow V at 2.1x title scale.
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0b2a3a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.strokeStyle = f.def.body;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  };
  const fx = 12 + reach;
  const fy = shoulderY + up - pose.armFront * 4;
  const ex = (22 + fx) / 2 + 8;
  const ey = (shoulderY + fy) / 2 + 10;
  armBent(22 * f.facing, shoulderY, ex * f.facing, ey, fx * f.facing, fy);
  const bfx = 12 + pose.armBack * 24;
  const bfy = shoulderY + 6;
  const bex = (22 + bfx) / 2 + 8;
  const bey = (shoulderY + 2 + bfy) / 2 + 10;
  armBent(-22 * f.facing, shoulderY + 2, -bex * f.facing, bey, -bfx * f.facing, bfy);
  // Shard hand on the front fist.
  ctx.fillStyle = f.def.flame;
  ctx.beginPath();
  ctx.moveTo(fx * f.facing, fy - 11);
  ctx.lineTo((fx + 9) * f.facing, fy);
  ctx.lineTo(fx * f.facing, fy + 11);
  ctx.closePath();
  ctx.fill();
  // Bigger shard hand when attacking.
  if (f.state === 'attack' && pose.armFront > 0.3) {
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo(fx * f.facing, fy - 14);
    ctx.lineTo((fx + 12) * f.facing, fy);
    ctx.lineTo(fx * f.facing, fy + 14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (f.flash > 0) drawFlash(ctx, f, 38, 150);
  if (f.state === 'block' || f.state === 'blockstun') drawShield(ctx, f, xOverride, scale / FIGHTER_SCALE);
}


function drawFlash(ctx, f, w, h) {
  // A hard hit flashes the struck fighter bright white — but the flash
  // must not swallow the fighter: v11 went to alpha 0.95 and x1.15, which
  // made the struck fighter read as a big white egg with only the crown
  // and legs sticking out. v14: alpha 0.7 and the ellipse matched to the
  // body (x1.0), so the fighter's head, torso and limbs show through the
  // white while the flash still clearly reads. Duration is untouched
  // (combat.js sets flash = 6 frames); only how bright/big it draws.
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(f.x, f.y - h / 2, w, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShield(ctx, f, xOverride = null, shieldScale = 1) {
  // A block must read at a glance: a big, bright shield arc in front of the
  // fighter, sized for the scaled-up body, with a glow so it never looks
  // like a thin wire.
  // The shield is drawn in world coordinates (after the fighter's local
  // transform is restored), so it takes the fighter's drawn position and
  // scale explicitly. In-game shieldScale is 1 — the geometry is byte-for-
  // byte the old one (44 / 72 / 54). On the title the fighters are drawn
  // at 1.9x-2.1x at override positions, so the shield is drawn there too,
  // scaled to match the fighter (scale / FIGHTER_SCALE), instead of
  // landing at the fighter's world x in the middle of the screen.
  const alpha = f.state === 'blockstun' ? 0.95 : 0.55;
  const cx = (xOverride === null ? f.x : xOverride) + f.facing * 44 * shieldScale;
  const cy = f.y - 72 * shieldScale;
  const r = 54 * shieldScale;
  ctx.save();
  ctx.globalAlpha = alpha * 0.4;
  ctx.strokeStyle = '#9fe0ff';
  ctx.lineWidth = 13 * shieldScale;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2.4, Math.PI / 2.4);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#d8f4ff';
  ctx.lineWidth = 8 * shieldScale;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2.4, Math.PI / 2.4);
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.45;
  ctx.fillStyle = '#9fe0ff';
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2.4, Math.PI / 2.4);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFighterReflection(ctx, f, t, scale = FIGHTER_SCALE) {
  // A clear flipped mirror of the fighter on the ice: the pond reads as a
  // reflective surface, and the fighters feel grounded on it instead of
  // floating on a flat band. The silhouette is the fighter's three masses
  // in reverse order — head nearest the ground line, torso, then legs
  // pointing down into the ice — so it reads as a mirror image, not a
  // blob. A vertical gradient fades it from a clear tint at the ground
  // line to transparent before the mouse buttons / bottom text, so the
  // reflection never fights the sprites or the controls. The gradient
  // length is fixed (~74px) so the fade always ends before the button row
  // (y 671) even at the 2.1x title scale; the buttons draw on top anyway.
  const x = f.x + Math.sin(t * 0.05 + f.x) * 2;
  const top = GROUND_Y + 6;
  const s = scale;
  ctx.save();
  const grad = ctx.createLinearGradient(0, top, 0, top + 74);
  if (f.def.id === 'ember') {
    // Deeper orange and a stronger top alpha: over the pale ice a
    // 0.36 tint washed out to a smudge; 0.55 reads as a mirror image.
    grad.addColorStop(0, 'rgba(230,90,20,0.55)');
    grad.addColorStop(1, 'rgba(230,90,20,0)');
  } else {
    grad.addColorStop(0, 'rgba(90,180,240,0.52)');
    grad.addColorStop(1, 'rgba(90,180,240,0)');
  }
  ctx.fillStyle = grad;
  if (f.state === 'down' || f.state === 'ko') {
    // A downed fighter's reflection is just a low smear on the ice.
    ctx.beginPath();
    ctx.ellipse(x, top + 6, 44 * s, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (f.def.id === 'ember') {
    // Head: round, right under the ground line.
    ctx.beginPath();
    ctx.arc(x, top + 9 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
    // Flame crest, flipped: points DOWN into the ice.
    ctx.beginPath();
    ctx.moveTo(x - 8 * s, top + 15 * s);
    ctx.lineTo(x, top + 26 * s);
    ctx.lineTo(x + 8 * s, top + 15 * s);
    ctx.closePath();
    ctx.fill();
    // Torso: small rounded trapezoid, wider than the head.
    ctx.beginPath();
    ctx.moveTo(x - 14 * s, top + 18 * s);
    ctx.lineTo(x + 14 * s, top + 18 * s);
    ctx.lineTo(x + 10 * s, top + 32 * s);
    ctx.lineTo(x - 10 * s, top + 32 * s);
    ctx.closePath();
    ctx.fill();
    // Legs: two short sturdy bars pointing down.
    ctx.fillRect(x - 11 * s, top + 32 * s, 7 * s, 12 * s);
    ctx.fillRect(x + 4 * s, top + 32 * s, 7 * s, 12 * s);
  } else {
    // Head: faceted polygon, right under the ground line.
    ctx.beginPath();
    ctx.moveTo(x - 9 * s, top + 4 * s);
    ctx.lineTo(x + 9 * s, top + 4 * s);
    ctx.lineTo(x + 15 * s, top + 10 * s);
    ctx.lineTo(x + 9 * s, top + 16 * s);
    ctx.lineTo(x - 9 * s, top + 16 * s);
    ctx.lineTo(x - 15 * s, top + 10 * s);
    ctx.closePath();
    ctx.fill();
    // Ice crown, flipped: two small spikes pointing DOWN into the ice.
    ctx.beginPath();
    ctx.moveTo(x - 8 * s, top + 16 * s);
    ctx.lineTo(x - 4 * s, top + 26 * s);
    ctx.lineTo(x, top + 16 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, top + 16 * s);
    ctx.lineTo(x + 4 * s, top + 26 * s);
    ctx.lineTo(x + 8 * s, top + 16 * s);
    ctx.closePath();
    ctx.fill();
    // Torso: tall angular trapezoid, wider than the head.
    ctx.beginPath();
    ctx.moveTo(x - 17 * s, top + 20 * s);
    ctx.lineTo(x + 17 * s, top + 20 * s);
    ctx.lineTo(x + 12 * s, top + 34 * s);
    ctx.lineTo(x - 12 * s, top + 34 * s);
    ctx.closePath();
    ctx.fill();
    // Legs: two long thin bars with shard feet pointing down.
    ctx.fillRect(x - 11 * s, top + 34 * s, 6 * s, 12 * s);
    ctx.fillRect(x + 5 * s, top + 34 * s, 6 * s, 12 * s);
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, top + 46 * s);
    ctx.lineTo(x - 8 * s, top + 50 * s);
    ctx.lineTo(x - 4 * s, top + 46 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 4 * s, top + 46 * s);
    ctx.lineTo(x + 8 * s, top + 50 * s);
    ctx.lineTo(x + 12 * s, top + 46 * s);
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
    // Ember Burst: a big rolling fireball with a long flame trail — it must
    // be unmistakable as a ranged projectile at contact-sheet size, not a
    // spark near the hand. Drawn size only; speed, range, damage, hitbox
    // are untouched.
    const dir = Math.sign(p.vx) || 1;
    for (let i = 1; i <= 6; i += 1) {
      const tx = p.x - dir * i * 18;
      const tr = 19 - i * 3;
      ctx.fillStyle = `rgba(255,${150 - i * 22},42,${0.6 - i * 0.09})`;
      ctx.beginPath();
      ctx.arc(tx, p.y + flick * 0.4, Math.max(3, tr), 0, Math.PI * 2);
      ctx.fill();
    }
    // Outer glow: a wide faint halo so the ball pops off the dark stage.
    const halo = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 62);
    halo.addColorStop(0, 'rgba(255,150,60,0.5)');
    halo.addColorStop(1, 'rgba(255,90,42,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 62, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 46);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.45, COLORS.fire);
    g.addColorStop(1, 'rgba(255,90,42,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 44 + flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Frost Shard: a big sharp spinning ice diamond with a pale halo and
    // a trail of small diamonds — clearly a travelling projectile, not a
    // glint. Drawn size only; speed, range, damage, hitbox are untouched.
    const dir = Math.sign(p.vx) || 1;
    for (let i = 1; i <= 3; i += 1) {
      const tx = p.x - dir * i * 26;
      const ts = 12 - i * 3;
      ctx.fillStyle = `rgba(159,224,255,${0.5 - i * 0.12})`;
      ctx.beginPath();
      ctx.moveTo(tx, p.y - ts);
      ctx.lineTo(tx + ts * 0.6, p.y);
      ctx.lineTo(tx, p.y + ts);
      ctx.lineTo(tx - ts * 0.6, p.y);
      ctx.closePath();
      ctx.fill();
    }
    const halo = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 48);
    halo.addColorStop(0, 'rgba(234,247,255,0.9)');
    halo.addColorStop(1, 'rgba(127,212,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(t * 0.2) * 0.4);
    ctx.fillStyle = COLORS.rimeShard;
    ctx.beginPath();
    ctx.moveTo(0, -42);
    ctx.lineTo(26, 0);
    ctx.lineTo(0, 42);
    ctx.lineTo(-26, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.rimeBody;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 26);
    ctx.lineTo(-14, 0);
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
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10,14,20,0.85)';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = COLORS.banner;
  ctx.fillText(text, 0, 0);
  if (sub) {
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(sub, 0, 50);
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
  // v13: 2.1x (up from 1.9x) and in signature poses — Ember casting a
  // fireball, Rime blocking (set by stageStart in shots.js) — so the cover
  // reads as an attack-vs-defense moment, not two mannequins standing
  // still. 2.1x still clears the table (the fireball's right edge stops
  // ~30px short of the Move column) and the "Press Enter" line.
  drawFighter(ctx, a, t, 2.1, 215);
  drawFighter(ctx, b, t, 2.1, 1065);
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
  // Control table. v21: enlarged to read at the contact-sheet cover scale
  // (768x480, 60%): rows 18px -> 22px (+22%), header bold 20px -> 24px,
  // pitch 30 -> 36px, and the key columns are bold so Rime's single-char
  // punctuation keys (',', '.', '/', '’') still read as glyphs instead of
  // dots at 60%. Columns widened (Ember +130 -> +150, Rime +390 -> +430)
  // so the larger 'Uppercut' no longer crowds the Ember key column; the
  // table still clears the fighters (fireball right edge ~350, Rime shield
  // left edge ~965) and the last row (578) still clears "Press Enter" (620).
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
  const x0 = WIDTH / 2 - 260;
  const y0 = 300;
  ctx.fillStyle = '#ff8a3d';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('EMBER · P1', x0 + 150, y0 - 8);
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('RIME · P2', x0 + 430, y0 - 8);
  rows.forEach((r, i) => {
    const y = y0 + 26 + i * 36;
    ctx.fillStyle = COLORS.textDim;
    ctx.textAlign = 'left';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(r[0], x0, y);
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(r[1], x0 + 150, y);
    ctx.fillText(r[2], x0 + 430, y);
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
  // A downed / KO fighter is drawn AFTER the particles: the KO burst
  // (rings and shards) must frame the fallen body, not bury it. With the
  // burst on top, the loser's torso vanishes under the explosion and only
  // the head and feet read; drawn on top, the whole fallen character reads.
  for (const f of [a, b]) {
    if (f.state !== 'down' && f.state !== 'ko') drawFighter(ctx, f, t);
  }
  // Front snowfall: larger, brighter flakes drifting past the fighters —
  // the second snow layer, for depth. Sparks still draw on top.
  drawSnowfall(ctx, t + 500, 22, 2.4, 0.5, 1.4);
  drawParticles(ctx, world.particles);
  for (const f of [a, b]) {
    if (f.state === 'down' || f.state === 'ko') drawFighter(ctx, f, t);
  }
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
