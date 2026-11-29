// Particles and screen shake: hit sparks, landing dust, floating damage numbers.
// Pure state + drawing; the world owns one instance and feeds it combat events.
export function createParticles() {
  return { sparks: [], dust: [], numbers: [], shake: 0 };
}

export function spawnSparks(p, x, y, color, count = 10, speed = 5) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const v = speed * (0.5 + Math.random() * 0.8);
    p.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 1,
      life: 14 + Math.floor(Math.random() * 8),
      maxLife: 20,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

export function spawnDust(p, x, y, count = 8) {
  for (let i = 0; i < count; i += 1) {
    p.dust.push({
      x: x + (Math.random() - 0.5) * 40,
      y: y - Math.random() * 6,
      vx: (Math.random() - 0.5) * 1.6,
      vy: -0.4 - Math.random() * 0.6,
      life: 22 + Math.floor(Math.random() * 10),
      maxLife: 30,
      size: 5 + Math.random() * 7,
    });
  }
}

export function spawnDamageNumber(p, x, y, text, color = '#ffffff') {
  p.numbers.push({ x, y, text, color, life: 40, maxLife: 40 });
}

export function addShake(p, amount) {
  p.shake = Math.min(10, Math.max(p.shake, amount));
}

export function updateParticles(p) {
  for (const s of p.sparks) {
    s.x += s.vx;
    s.y += s.vy;
    s.vy += 0.25;
    s.life -= 1;
  }
  p.sparks = p.sparks.filter((s) => s.life > 0);
  for (const d of p.dust) {
    d.x += d.vx;
    d.y += d.vy;
    d.vy -= 0.02;
    d.size += 0.4;
    d.life -= 1;
  }
  p.dust = p.dust.filter((d) => d.life > 0);
  for (const n of p.numbers) {
    n.y -= 0.9;
    n.life -= 1;
  }
  p.numbers = p.numbers.filter((n) => n.life > 0);
  if (p.shake > 0) p.shake *= 0.82;
  if (p.shake < 0.3) p.shake = 0;
}

export function shakeOffset(p) {
  if (p.shake <= 0) return { x: 0, y: 0 };
  return {
    x: (Math.random() - 0.5) * 2 * p.shake,
    y: (Math.random() - 0.5) * 2 * p.shake,
  };
}

export function drawParticles(ctx, p) {
  for (const d of p.dust) {
    ctx.globalAlpha = Math.max(0, (d.life / d.maxLife) * 0.5);
    ctx.fillStyle = '#dfe9ee';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of p.sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.size;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 2.2, s.y - s.vy * 2.2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const n of p.numbers) {
    ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
    ctx.fillStyle = n.color;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(n.text, n.x, n.y);
  }
  ctx.globalAlpha = 1;
}
