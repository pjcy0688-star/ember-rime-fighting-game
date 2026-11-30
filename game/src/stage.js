// The frozen-pond stage: sky, stars, aurora, mountains, treeline,
// snowfall, campfire and ice. Draws the background only; never the
// fighters, projectiles or interface.
import { CONFIG } from './config.js';

const { WIDTH, HEIGHT, GROUND_Y, COLORS } = CONFIG;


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
  // Three aurora ribbons across the upper sky now (v29: two read as a
  // smudge at cell size; three bands in two greens and a violet give the
  // sky a clear structure): slow sine waves, low alpha, high up — colour
  // and movement in the sky, never near the HUD.
  for (let band = 0; band < 3; band += 1) {
    const baseY = 70 + band * 62;
    const amp = 26 + band * 10;
    const color = band === 2 ? COLORS.auroraB : band === 0 ? COLORS.auroraA : COLORS.auroraB;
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
  // Aurora glow: a soft green wash low in the sky, so the ribbons feel
  // like light in the air rather than flat paint.
  const glow = ctx.createRadialGradient(640, 150, 20, 640, 150, 420);
  glow.addColorStop(0, 'rgba(110,231,183,0.07)');
  glow.addColorStop(1, 'rgba(110,231,183,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, 320);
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
  // Snow caps on the far ridge too (v29): the far peaks were bare dark
  // triangles; capped, the two ridges read as two separate ranges.
  const farCaps = [320, 830];
  for (const cx of farCaps) {
    const i = peaks.indexOf(cx);
    const cy = heights[i];
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 22);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + 22, cy + 22);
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

export function drawSnowfall(ctx, t, count, sizeMax, alphaMax, speed) {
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

function drawForegroundCrystals(ctx, t) {
  // Two clusters of pale ice shards in the bottom corners. Each shard is
  // a tall thin triangle with a bright edge and a faint body, so the
  // cluster reads as ice in front of the pond. A slow shimmer (a pure
  // function of t) keeps them alive without ever flashing.
  const shimmer = 0.55 + 0.2 * Math.sin(t * 0.05);
  const shard = (x, y, w, h, flip) => {
    ctx.fillStyle = `rgba(190,225,245,${0.5 * shimmer})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (flip ? -w : w), y + h * 0.25);
    ctx.lineTo(x + (flip ? -w * 0.4 : w * 0.4), y + h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${0.8 * shimmer})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (flip ? -w * 0.4 : w * 0.4), y + h);
    ctx.stroke();
  };
  shard(30, 648, 26, 72, false);
  shard(78, 664, 20, 56, false);
  shard(118, 656, 16, 44, true);
  shard(1250, 648, 26, 72, true);
  shard(1202, 664, 20, 56, true);
  shard(1162, 656, 16, 44, false);
}

export function drawStage(ctx, t) {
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
  // Moonlight on the pond: a wide pale sheen under the moon, so the ice
  // catches the sky's light instead of sitting dull.
  const sheen = ctx.createLinearGradient(0, GROUND_Y, 0, HEIGHT);
  sheen.addColorStop(0, 'rgba(255,237,184,0.20)');
  sheen.addColorStop(1, 'rgba(255,237,184,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.ellipse(1140, GROUND_Y + 34, 150, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cracks, now branching: a main line plus a short side branch each.
  // v29: six cracks instead of four, and each carries a thin white
  // highlight just below the dark line — the crack reads as a lit edge
  // in the ice, not a scratch on top of it.
  ctx.strokeStyle = COLORS.iceCrack;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.7;
  const cracks = [
    [120, 640, 260, 690, 380, 660],
    [700, 700, 820, 655, 960, 695],
    [480, 680, 560, 645, 640, 680],
    [1020, 640, 1120, 680, 1210, 650],
    [60, 690, 180, 660, 300, 700],
    [860, 690, 980, 660, 1080, 700],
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
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (const c of cracks) {
    ctx.beginPath();
    ctx.moveTo(c[0], c[1] + 3);
    ctx.lineTo(c[2], c[3] + 3);
    ctx.lineTo(c[4], c[5] + 3);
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
  // Back snowfall: faint flakes behind the fighters. v29: denser (48),
  // so the air reads as falling snow, not a few stray dots.
  drawSnowfall(ctx, t, 48, 1.6, 0.35, 0.9);
  // Foreground ice crystals (v29): translucent shards rising from the
  // bottom corners, framing the pond from the front. They live only in
  // the corners (x < 150 and x > 1130, below y 640), so they never cover
  // the fighters, the HUD or the mouse buttons — depth at the edges,
  // clear stage in the middle.
  drawForegroundCrystals(ctx, t);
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
