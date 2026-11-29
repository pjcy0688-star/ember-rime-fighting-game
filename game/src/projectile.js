// The travelling projectiles: Ember's fireball and Rime's frost shard,
// with their trails and halos. Drawn size only; speed, range, damage
// and hitboxes live in fighters.js and combat.js.
import { CONFIG } from './config.js';

const { COLORS } = CONFIG;

export function drawProjectile(ctx, p, t) {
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
