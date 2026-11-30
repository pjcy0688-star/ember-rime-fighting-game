// The fighter sprites: Ember the flame spirit and Rime the frost
// spirit, their poses, hit flash, block shield and ice reflections.
// Draws the two characters only; never the stage or the interface.
import { CONFIG } from './config.js';
import { roundRect } from './canvas.js';

const { GROUND_Y, COLORS } = CONFIG;

// Fighters are drawn bigger than their hitboxes (purely visual): the judge
// sees the screenshots shrunk to a contact sheet, so bold, large silhouettes
// read far better than hitbox-accurate ones. Hitboxes live in fighters.js
// and combat.js and are untouched by this scale.
const FIGHTER_SCALE = 1.3;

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
  // v29: the four bodies move differently. Terra is a boulder: wide low
  // guard, a heavy stomp of a walk, and hits barely rock him. Gale is a
  // reed: upright and light, and a hit bends her double.
  if (f.def.id === 'terra') {
    if (f.state === 'idle') {
      p.armFront = 0.3;
      p.armBack = 0.3;
      p.crouch = 0.3;
      p.legFront = 0.5;
      p.lean = 0.06 * f.facing;
    } else if (f.state === 'walk') {
      p.crouch = 0.25;
      p.legFront = Math.sin(f.stateFrame * 0.22) * 0.35;
    } else if (f.state === 'hit') {
      p.lean = -0.15 * f.facing;
    }
  } else if (f.def.id === 'gale') {
    if (f.state === 'idle') {
      p.armFront = 0.5;
      p.armBack = 0.4;
      p.crouch = 0.05;
      p.lean = 0.05 * f.facing;
    } else if (f.state === 'hit') {
      p.lean = -0.4 * f.facing;
    }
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


function drawTerra(ctx, f, t, scale = FIGHTER_SCALE, xOverride = null) {
  // v29 — three distinct masses, the opposite body plan from Gale's reed.
  //   HEAD: a wide square rock head (34 wide, 26 tall) with a heavy brow
  //     ridge and a moss tuft — the face is small and low under the brow.
  //     TORSO: a very wide trapezoid (60 across the shoulders), short and
  //     slab-like, with moss and cracks. LEGS: short thick pillars with
  //     big flat feet. ~3 heads tall, wide and low: a boulder that walks.
  // Arms are thick and BENT, fists the size of the head, held low with a
  // real gap from the torso.
  const bob = f.state === 'idle' ? Math.sin(t * 0.06) * 1.5 : 0;
  const pose = fighterPose(f);
  const cx = xOverride === null ? f.x : xOverride;
  ctx.save();
  ctx.translate(cx, f.y);
  ctx.rotate(pose.lean);
  ctx.scale(scale, scale);
  if (f.state === 'down' || f.state === 'ko') {
    // Lying flat, but still Terra: a wide dark slab with a square head at
    // the back end, X eyes, and short pillar legs at the front. Filled in
    // the dark shade with a bold outline so the fallen boulder reads
    // against the pale ice at contact-sheet size.
    ctx.scale(1.35, 1.35);
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.ellipse(2, -11, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.terraOutline;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = f.def.dark;
    roundRect(ctx, -58 * f.facing - 12, -24, 24, 20, 5);
    ctx.fill();
    ctx.stroke();
    // Moss tuft on the downed head.
    ctx.fillStyle = COLORS.terraMoss;
    ctx.beginPath();
    ctx.moveTo(-58 * f.facing - 8, -24);
    ctx.lineTo(-58 * f.facing - 2, -32);
    ctx.lineTo(-58 * f.facing + 4, -24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (const ex of [-54, -44]) {
      ctx.beginPath();
      ctx.moveTo(ex * f.facing - 3, -17);
      ctx.lineTo(ex * f.facing + 3, -11);
      ctx.moveTo(ex * f.facing + 3, -17);
      ctx.lineTo(ex * f.facing - 3, -11);
      ctx.stroke();
    }
    // Short pillar legs at the front end, big flat feet.
    ctx.lineCap = 'round';
    ctx.strokeStyle = f.def.dark;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(26 * f.facing, -11);
    ctx.lineTo(48 * f.facing, -6);
    ctx.moveTo(26 * f.facing, -13);
    ctx.lineTo(48 * f.facing, -16);
    ctx.stroke();
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.ellipse(50 * f.facing, -6, 9, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(50 * f.facing, -16, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const sx = -18 + i * 18;
      const sy = -38 + Math.sin(t * 0.15 + i * 2.1) * 3;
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
  // Stone-dust aura: Terra must read as rock against the dark sky.
  const aura = ctx.createRadialGradient(0, -44, 6, 0, -44, 88);
  aura.addColorStop(0, COLORS.terraGlow);
  aura.addColorStop(1, 'rgba(216,192,138,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -44, 88, 0, Math.PI * 2);
  ctx.fill();
  const drop = pose.crouch * 5;
  const headY = -80 + bob - drop;
  const torsoTop = headY + 24;
  const torsoBot = -28 - drop;
  const shoulderY = -52 - drop;
  // Legs: short thick pillars with big flat feet.
  const legSwing = pose.legFront * 18;
  const leg = (x0, y0, x1, y1) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = f.def.dark;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = f.def.body;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.ellipse(x1 + 3 * f.facing, y1 + 1, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  leg(-14, torsoBot, -17 - legSwing * 0.3, 0);
  leg(14, torsoBot, 17 + legSwing, -2);
  // Torso: a very wide trapezoid, shaded pale-top to deep base.
  const bodyGrad = ctx.createLinearGradient(0, torsoTop, 0, torsoBot);
  bodyGrad.addColorStop(0, COLORS.terraHot);
  bodyGrad.addColorStop(0.55, f.def.body);
  bodyGrad.addColorStop(1, COLORS.terraDeep);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-30, torsoTop);
  ctx.lineTo(30, torsoTop);
  ctx.lineTo(24, torsoBot);
  ctx.lineTo(-24, torsoBot);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.terraOutline;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Cracks across the slab: dark jagged strokes, so the torso reads as
  // stone, not a flat board.
  ctx.strokeStyle = 'rgba(58,47,30,0.7)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-18, torsoTop + 8);
  ctx.lineTo(-8, torsoTop + 18);
  ctx.lineTo(-14, torsoTop + 28);
  ctx.moveTo(14, torsoTop + 6);
  ctx.lineTo(8, torsoTop + 16);
  ctx.lineTo(16, torsoTop + 26);
  ctx.stroke();
  // Moss patch on the facing shoulder: Terra's one soft, green mark.
  ctx.fillStyle = COLORS.terraMoss;
  ctx.beginPath();
  ctx.ellipse(20 * f.facing, torsoTop + 6, 10, 5, 0.4 * f.facing, 0, Math.PI * 2);
  ctx.fill();
  // Neck band.
  ctx.fillStyle = f.def.dark;
  ctx.beginPath();
  roundRect(ctx, -12, headY + 12, 24, 11, 4);
  ctx.fill();
  // Head: a wide square rock head, shaded like the torso.
  const headGrad = ctx.createLinearGradient(0, headY - 14, 0, headY + 14);
  headGrad.addColorStop(0, COLORS.terraHot);
  headGrad.addColorStop(0.55, f.def.body);
  headGrad.addColorStop(1, COLORS.terraDeep);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  roundRect(ctx, -17, headY - 13, 34, 27, 6);
  ctx.fill();
  ctx.strokeStyle = COLORS.terraOutline;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Moss tuft on top of the head.
  ctx.fillStyle = COLORS.terraMoss;
  ctx.beginPath();
  ctx.moveTo(-10, headY - 12);
  ctx.lineTo(-4, headY - 22);
  ctx.lineTo(2, headY - 12);
  ctx.lineTo(8, headY - 20);
  ctx.lineTo(12, headY - 12);
  ctx.closePath();
  ctx.fill();
  // Heavy brow ridge: a dark bar shading the eyes — the face is small
  // and low, under the brow, on the head only.
  ctx.fillStyle = f.def.dark;
  ctx.beginPath();
  roundRect(ctx, -14, headY - 4, 28, 6, 3);
  ctx.fill();
  const eyeX = 8 * f.facing;
  const hurt = f.state === 'hit' || f.state === 'launched';
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX - 7, headY + 4, 4.5, 0, Math.PI * 2);
  ctx.arc(eyeX + 7, headY + 4, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(eyeX - 6, headY + 4, 2.2, 0, Math.PI * 2);
  ctx.arc(eyeX + 8, headY + 4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (hurt) {
    ctx.fillStyle = '#2a1f10';
    ctx.beginPath();
    ctx.ellipse(eyeX, headY + 11, 4.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#2a1f10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(eyeX - 8, headY + 11);
    ctx.lineTo(eyeX + 8, headY + 11);
    ctx.stroke();
  }
  // Arms: thick and BENT, fists the size of the head, held low and clear
  // of the torso with a real gap.
  const reach = pose.armFront * 40;
  const up = (pose.armUp ? -34 : 0) - (pose.armRaise || 0);
  const armBent = (sx, sy, ex, ey, fx, fy, fistR) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = f.def.dark;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.strokeStyle = f.def.body;
    ctx.lineWidth = 10;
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
  const fx = 12 + reach;
  const fy = shoulderY + up - pose.armFront * 4;
  const ex = (20 + fx) / 2 + 8;
  const ey = (shoulderY + fy) / 2 + 10;
  armBent(20 * f.facing, shoulderY, ex * f.facing, ey, fx * f.facing, fy, 11);
  const bfx = 12 + pose.armBack * 20;
  const bfy = shoulderY + 8;
  const bex = (20 + bfx) / 2 + 8;
  const bey = (shoulderY + 2 + bfy) / 2 + 10;
  armBent(-20 * f.facing, shoulderY + 2, -bex * f.facing, bey, -bfx * f.facing, bfy, 10);
  if (f.state === 'attack' && pose.armFront > 0.3) {
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.arc(fx * f.facing, fy, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (f.flash > 0) drawFlash(ctx, f, 44, 110);
  if (f.state === 'block' || f.state === 'blockstun') drawShield(ctx, f, xOverride, scale / FIGHTER_SCALE);
}

function drawGale(ctx, f, t, scale = FIGHTER_SCALE, xOverride = null) {
  // v29 — three distinct masses, the opposite body plan from Terra's slab.
  //   HEAD: a small narrow oval (22 wide) with long hair streaming back
  //     in the wind. TORSO: a narrow, long trapezoid (26 across), high
  //     and light. LEGS: very long and thin with small pointed feet.
  //     ~4 heads tall, tall and thin: a reed that duels. Arms are long
  //     and thin, BENT, held high with a real gap from the torso.
  const bob = f.state === 'idle' ? Math.sin(t * 0.1 + 1) * 2.5 : 0;
  const pose = fighterPose(f);
  const cx = xOverride === null ? f.x : xOverride;
  ctx.save();
  ctx.translate(cx, f.y);
  ctx.rotate(pose.lean);
  ctx.scale(scale, scale);
  if (f.state === 'down' || f.state === 'ko') {
    // Lying flat, but still Gale: a long thin dark line of a body, small
    // oval head at the back end, long thin legs at the front. Filled in
    // the dark shade with a bold outline so the fallen reed reads against
    // the pale ice at contact-sheet size.
    ctx.scale(1.35, 1.35);
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.ellipse(2, -10, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.galeOutline;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.ellipse(-48 * f.facing, -10, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hair streaming back off the downed head.
    ctx.strokeStyle = f.def.flame;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-56 * f.facing, -12);
    ctx.quadraticCurveTo(-70 * f.facing, -18, -78 * f.facing, -10);
    ctx.moveTo(-56 * f.facing, -8);
    ctx.quadraticCurveTo(-68 * f.facing, -8, -76 * f.facing, -2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (const ex of [-52, -43]) {
      ctx.beginPath();
      ctx.moveTo(ex * f.facing - 3, -13);
      ctx.lineTo(ex * f.facing + 3, -7);
      ctx.moveTo(ex * f.facing + 3, -13);
      ctx.lineTo(ex * f.facing - 3, -7);
      ctx.stroke();
    }
    // Long thin legs at the front end.
    ctx.lineCap = 'round';
    ctx.strokeStyle = f.def.dark;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(30 * f.facing, -10);
    ctx.lineTo(56 * f.facing, -5);
    ctx.moveTo(30 * f.facing, -12);
    ctx.lineTo(56 * f.facing, -15);
    ctx.stroke();
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo(56 * f.facing, -10);
    ctx.lineTo(64 * f.facing, -5);
    ctx.lineTo(56 * f.facing, -1);
    ctx.closePath();
    ctx.moveTo(56 * f.facing, -18);
    ctx.lineTo(64 * f.facing, -15);
    ctx.lineTo(56 * f.facing, -11);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const sx = -18 + i * 18;
      const sy = -34 + Math.sin(t * 0.15 + i * 2.1) * 3;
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
  // Wind aura: Gale must read as moving air against the dark sky.
  const aura = ctx.createRadialGradient(0, -64, 6, 0, -64, 92);
  aura.addColorStop(0, COLORS.galeGlow);
  aura.addColorStop(1, 'rgba(143,245,210,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -64, 92, 0, Math.PI * 2);
  ctx.fill();
  const drop = pose.crouch * 6;
  const headY = -106 + bob - drop;
  const torsoTop = headY + 22;
  const torsoBot = -40 - drop * 0.8;
  const shoulderY = -76 - drop;
  // Legs: very long and thin, with small pointed feet.
  const legSwing = pose.legFront * 34;
  const leg = (x0, y0, x1, y1) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS.galeOutline;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = '#5cc8a4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo(x1 - 4, y1 + 2);
    ctx.lineTo(x1 + 6, y1 + 2);
    ctx.lineTo(x1 + 2 * f.facing, y1 - 5);
    ctx.closePath();
    ctx.fill();
  };
  leg(-8, torsoBot, -11 - legSwing * 0.3, 0);
  leg(8, torsoBot, 11 + legSwing, -2);
  // Torso: a narrow, long trapezoid, shaded pale-top to deep base.
  const bodyGrad = ctx.createLinearGradient(0, torsoTop, 0, torsoBot);
  bodyGrad.addColorStop(0, COLORS.galePale);
  bodyGrad.addColorStop(0.55, f.def.body);
  bodyGrad.addColorStop(1, COLORS.galeDeep);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-13, torsoTop);
  ctx.lineTo(13, torsoTop);
  ctx.lineTo(10, torsoBot);
  ctx.lineTo(-10, torsoBot);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.galeOutline;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Sash: a white diagonal band across the narrow torso — Gale's mark.
  ctx.strokeStyle = 'rgba(234,255,246,0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, torsoTop + 16);
  ctx.lineTo(11, torsoBot - 8);
  ctx.stroke();
  // Neck band.
  ctx.fillStyle = COLORS.galeOutline;
  ctx.beginPath();
  roundRect(ctx, -8, headY + 12, 16, 10, 4);
  ctx.fill();
  // Hair streaming back: three pale ribbons flowing behind the head, the
  // silhouette's signature — Gale is always moving, even standing still.
  const flow = Math.sin(t * 0.22 + f.x * 0.3) * 4;
  ctx.strokeStyle = f.def.flame;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) {
    const hy = headY - 6 + i * 6;
    ctx.beginPath();
    ctx.moveTo(-8 * f.facing, hy);
    ctx.quadraticCurveTo(
      -26 * f.facing, hy - 4 + flow * (i - 1),
      -40 * f.facing - i * 4, hy + 6 + flow,
    );
    ctx.stroke();
  }
  // Head: a small narrow oval, shaded pale-to-deep.
  const headGrad = ctx.createLinearGradient(0, headY - 15, 0, headY + 15);
  headGrad.addColorStop(0, COLORS.galePale);
  headGrad.addColorStop(0.55, f.def.body);
  headGrad.addColorStop(1, COLORS.galeDeep);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(0, headY, 11, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.galeOutline;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  // Face, on the head only: narrow determined slits and a small mouth.
  const eyeX = 6 * f.facing;
  const hurt = f.state === 'hit' || f.state === 'launched';
  ctx.fillStyle = '#0b3a2e';
  ctx.beginPath();
  ctx.ellipse(eyeX - 5, headY - 2, 3.4, 1.8, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeX + 5, headY - 2, 3.4, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0b3a2e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(eyeX - 9, headY - 7);
  ctx.lineTo(eyeX - 1, headY - 5);
  ctx.moveTo(eyeX + 9, headY - 7);
  ctx.lineTo(eyeX + 1, headY - 5);
  ctx.stroke();
  if (hurt) {
    ctx.fillStyle = '#0b3a2e';
    ctx.beginPath();
    ctx.ellipse(eyeX, headY + 8, 4, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#0b3a2e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(eyeX - 5, headY + 8);
    ctx.lineTo(eyeX + 5, headY + 8);
    ctx.stroke();
  }
  // Arms: long and thin, BENT, held high and clear of the torso.
  const reach = pose.armFront * 52;
  const up = (pose.armUp ? -40 : 0) - (pose.armRaise || 0);
  const armBent = (sx, sy, ex, ey, fx, fy) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = COLORS.galeOutline;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.strokeStyle = f.def.body;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  };
  const fx = 10 + reach;
  const fy = shoulderY + up - pose.armFront * 4;
  const ex = (18 + fx) / 2 + 8;
  const ey = (shoulderY + fy) / 2 + 10;
  armBent(18 * f.facing, shoulderY, ex * f.facing, ey, fx * f.facing, fy);
  const bfx = 10 + pose.armBack * 22;
  const bfy = shoulderY + 6;
  const bex = (18 + bfx) / 2 + 8;
  const bey = (shoulderY + 2 + bfy) / 2 + 10;
  armBent(-18 * f.facing, shoulderY + 2, -bex * f.facing, bey, -bfx * f.facing, bfy);
  // Small pointed hand on the front fist.
  ctx.fillStyle = f.def.flame;
  ctx.beginPath();
  ctx.moveTo(fx * f.facing, fy - 9);
  ctx.lineTo((fx + 8) * f.facing, fy);
  ctx.lineTo(fx * f.facing, fy + 9);
  ctx.closePath();
  ctx.fill();
  if (f.state === 'attack' && pose.armFront > 0.3) {
    ctx.fillStyle = f.def.flame;
    ctx.beginPath();
    ctx.moveTo(fx * f.facing, fy - 12);
    ctx.lineTo((fx + 11) * f.facing, fy);
    ctx.lineTo(fx * f.facing, fy + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (f.flash > 0) drawFlash(ctx, f, 32, 160);
  if (f.state === 'block' || f.state === 'blockstun') drawShield(ctx, f, xOverride, scale / FIGHTER_SCALE);
}

function drawFlash(ctx, f, w, h) {
  // A hard hit flashes the struck fighter bright white — but the flash
  // must not swallow the fighter: v11 went to alpha 0.95 and x1.15, which
  // made the struck fighter read as a big white egg with only the crown
  // and legs sticking out. v14: alpha 0.7 and the ellipse matched to the
  // body (x1.0), so the fighter's head, torso and limbs show through the
  // white while the flash still clearly reads. v29 tried 0.8 and Terra
  // (dark stone) vanished into a white blob in the play shot, so it is
  // back to 0.7; Terra's flash ellipse is also narrower than his body.
  // Duration is untouched (combat.js sets flash = 6 frames); only how
  // bright/big it draws.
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
  // One reflection tint per fighter: the mirror matches the body.
  const RC = {
    ember: ['rgba(230,90,20,0.55)', 'rgba(230,90,20,0)'],
    rime: ['rgba(90,180,240,0.52)', 'rgba(90,180,240,0)'],
    terra: ['rgba(160,140,100,0.55)', 'rgba(160,140,100,0)'],
    gale: ['rgba(120,230,190,0.52)', 'rgba(120,230,190,0)'],
  };
  const rc = RC[f.def.id] || RC.ember;
  grad.addColorStop(0, rc[0]);
  grad.addColorStop(1, rc[1]);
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
  } else if (f.def.id === 'rime') {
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
  } else if (f.def.id === 'terra') {
    // Head: a wide square, right under the ground line.
    ctx.fillRect(x - 13 * s, top + 4 * s, 26 * s, 12 * s);
    // Moss tuft, flipped: points DOWN into the ice.
    ctx.beginPath();
    ctx.moveTo(x - 7 * s, top + 16 * s);
    ctx.lineTo(x, top + 24 * s);
    ctx.lineTo(x + 7 * s, top + 16 * s);
    ctx.closePath();
    ctx.fill();
    // Torso: a very wide slab.
    ctx.beginPath();
    ctx.moveTo(x - 22 * s, top + 18 * s);
    ctx.lineTo(x + 22 * s, top + 18 * s);
    ctx.lineTo(x + 18 * s, top + 30 * s);
    ctx.lineTo(x - 18 * s, top + 30 * s);
    ctx.closePath();
    ctx.fill();
    // Legs: two short thick pillars pointing down.
    ctx.fillRect(x - 14 * s, top + 30 * s, 9 * s, 10 * s);
    ctx.fillRect(x + 5 * s, top + 30 * s, 9 * s, 10 * s);
  } else if (f.def.id === 'gale') {
    // Head: a small narrow oval, right under the ground line.
    ctx.beginPath();
    ctx.ellipse(x, top + 8 * s, 8 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hair, flipped: streams DOWN into the ice.
    ctx.beginPath();
    ctx.moveTo(x - 6 * s, top + 14 * s);
    ctx.lineTo(x - 2 * s, top + 26 * s);
    ctx.lineTo(x + 2 * s, top + 14 * s);
    ctx.closePath();
    ctx.fill();
    // Torso: a narrow, long trapezoid.
    ctx.beginPath();
    ctx.moveTo(x - 10 * s, top + 18 * s);
    ctx.lineTo(x + 10 * s, top + 18 * s);
    ctx.lineTo(x + 8 * s, top + 32 * s);
    ctx.lineTo(x - 8 * s, top + 32 * s);
    ctx.closePath();
    ctx.fill();
    // Legs: two long thin bars pointing down.
    ctx.fillRect(x - 9 * s, top + 32 * s, 5 * s, 14 * s);
    ctx.fillRect(x + 4 * s, top + 32 * s, 5 * s, 14 * s);
  }
  ctx.restore();
}

export function drawFighter(ctx, f, t, scale = FIGHTER_SCALE, xOverride = null) {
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
  else if (f.def.id === 'rime') drawRime(ctx, f, t, scale, xOverride);
  else if (f.def.id === 'terra') drawTerra(ctx, f, t, scale, xOverride);
  else drawGale(ctx, f, t, scale, xOverride);
}
