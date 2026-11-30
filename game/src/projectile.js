// The travelling projectiles: Ember's fireball, Rime's frost shard,
// Terra's boulder and Gale's cyclone, with their trails and halos. Drawn
// size only; speed, range, damage and hitboxes live in fighters.js and
// combat.js. Each projectile reads as a different object at contact-sheet
// size: a rolling fireball, a sharp ice diamond, a tumbling rock, a pale
// swirl — never two blobs of the same shape.
import { CONFIG } from './config.js';

const { COLORS } = CONFIG;

function drawFireball(ctx, p, t) {
  // Ember Burst: a big rolling fireball with a long flame trail — it must
  // be unmistakable as a ranged projectile at contact-sheet size, not a
  // spark near the hand. Drawn size only; speed, range, damage, hitbox
  // are untouched.
  const flick = Math.sin(t * 0.6 + p.x * 0.05) * 2;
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
}

function drawShard(ctx, p, t) {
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

function drawBoulder(ctx, p, t) {
  // Boulder Roll: a big tumbling rock — square-ish, grey-brown, with dark
  // cracks and a moss patch, trailing pebbles. The slowest projectile,
  // and the biggest: it reads as a boulder, not a ball.
  const dir = Math.sign(p.vx) || 1;
  const roll = (t * 0.12 + p.x * 0.02) % (Math.PI * 2);
  for (let i = 1; i <= 3; i += 1) {
    const tx = p.x - dir * i * 30;
    ctx.fillStyle = `rgba(154,138,104,${0.55 - i * 0.14})`;
    ctx.beginPath();
    ctx.arc(tx, p.y + 8, 10 - i * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const halo = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 52);
  halo.addColorStop(0, 'rgba(216,192,138,0.35)');
  halo.addColorStop(1, 'rgba(216,192,138,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(roll * 0.4);
  ctx.fillStyle = '#9a8a68';
  ctx.beginPath();
  ctx.moveTo(-34, -26);
  ctx.lineTo(28, -32);
  ctx.lineTo(38, 6);
  ctx.lineTo(18, 32);
  ctx.lineTo(-28, 28);
  ctx.lineTo(-38, -6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a2f1e';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(58,47,30,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, -18);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-14, 18);
  ctx.moveTo(12, -22);
  ctx.lineTo(20, -2);
  ctx.lineTo(8, 16);
  ctx.stroke();
  ctx.fillStyle = COLORS.terraMoss;
  ctx.beginPath();
  ctx.ellipse(-14, -24, 10, 5, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(-34, -26);
  ctx.lineTo(28, -32);
  ctx.lineTo(10, -14);
  ctx.lineTo(-20, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCyclone(ctx, p, t) {
  // Cyclone: a fast pale-green swirl — three curved arms spinning around
  // a white core, trailing small curls. The smallest and fastest
  // projectile: it reads as wind, not a solid object.
  const dir = Math.sign(p.vx) || 1;
  const spin = t * 0.35;
  for (let i = 1; i <= 3; i += 1) {
    const tx = p.x - dir * i * 22;
    ctx.strokeStyle = `rgba(169,245,221,${0.6 - i * 0.15})`;
    ctx.lineWidth = 4 - i;
    ctx.beginPath();
    ctx.arc(tx, p.y, 9 - i * 2, spin, spin + Math.PI * 1.2);
    ctx.stroke();
  }
  const halo = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 44);
  halo.addColorStop(0, 'rgba(234,255,246,0.85)');
  halo.addColorStop(1, 'rgba(143,245,210,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(spin);
  ctx.strokeStyle = '#8ff5d2';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26, a, a + Math.PI * 0.9);
    ctx.stroke();
  }
  ctx.strokeStyle = '#eafff6';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI * 2) / 3 + 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15, a, a + Math.PI * 0.9);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
  ctx.fill();
}

export function drawProjectile(ctx, p, t) {
  // kind is set when the projectile spawns (world.js); older staged
  // projectiles without one fall back to the owner's index.
  const kind = p.kind || (p.owner === 0 ? 'ember' : 'rime');
  if (kind === 'ember') drawFireball(ctx, p, t);
  else if (kind === 'rime') drawShard(ctx, p, t);
  else if (kind === 'terra') drawBoulder(ctx, p, t);
  else drawCyclone(ctx, p, t);
}
