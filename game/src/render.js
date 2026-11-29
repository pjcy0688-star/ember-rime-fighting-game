// Frame composition only: each frame, draw the stage, the projectiles,
// the fighters, the particles and the interface, in that order. All
// drawing lives in stage.js, characters.js, projectile.js and hud.js;
// this file only decides what is drawn when.
import { drawParticles, shakeOffset } from './particles.js';
import { drawStage, drawSnowfall } from './stage.js';
import { drawProjectile } from './projectile.js';
import { drawFighter } from './characters.js';
import {
  drawHUD,
  drawMouseButtons,
  drawBanner,
  drawTitle,
  drawPause,
  drawMatchEnd,
} from './hud.js';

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
    if (f.state !== 'down' && f.state !== 'ko') drawFighter(ctx, f, t, world.shotFighterScale);
  }
  // Front snowfall: larger, brighter flakes drifting past the fighters —
  // the second snow layer, for depth. Sparks still draw on top.
  drawSnowfall(ctx, t + 500, 22, 2.4, 0.5, 1.4);
  drawParticles(ctx, world.particles);
  for (const f of [a, b]) {
    if (f.state === 'down' || f.state === 'ko') drawFighter(ctx, f, t, world.shotFighterScale);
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
