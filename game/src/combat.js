// Combat: the pure rules of the duel. No drawing, no DOM — the same code runs in
// the browser and in a Node smoke test. One fixed-step call per frame per fighter,
// then resolveCombat() settles hits, blocks, projectiles and launches.
import { CONFIG } from './config.js';
import { fighterHurtbox, fighterAttackBox, rectsOverlap } from './fighters.js';
import { isHeld, consumeBufferedMove, consumeThrow, consumeJump } from './input.js';

const CONTROLLABLE = new Set(['idle', 'walk', 'block']);

export function startAttack(f, moveId) {
  f.state = 'attack';
  f.stateFrame = 0;
  f.attack = moveId;
  f.attackFrame = 0;
  f.attackHasHit = false;
  f.vx = 0;
  // Counter (v29): an attack started inside the window after your own
  // blockstun ends is a counter — it deals +50% damage. The window is
  // spent the moment the attack starts, hit or whiff.
  if (f.counterWindow > 0) {
    f.counterAttack = true;
    f.counterWindow = 0;
  }
  // Attacking breaks your own turtle count: only consecutive blocks
  // without fighting back build toward a guard break.
  f.blockChain = 0;
}

function landFighter(f, events) {
  f.y = CONFIG.GROUND_Y;
  f.vy = 0;
  f.onGround = true;
  if (f.state === 'jump') {
    f.state = 'idle';
    f.stateFrame = 0;
    events.push({ type: 'land', fighter: f });
  } else if (f.state === 'attack' && f.attack === 'airkick') {
    // Landing ends the air kick: jump straight to its recovery frames.
    const move = f.def.moves.airkick;
    f.attackFrame = move.startup + move.active;
    events.push({ type: 'land', fighter: f });
  } else if (f.state === 'launched') {
    f.state = 'down';
    f.stateFrame = 0;
    events.push({ type: 'land', fighter: f });
  }
}

function applyPhysics(f, events) {
  if (f.onGround) return;
  f.vy += CONFIG.GRAVITY;
  f.y += f.vy;
  if (f.y >= CONFIG.GROUND_Y) landFighter(f, events);
}

// One fighter's per-frame update during the fight phase.
export function updateFighter(f, foe, input, player, events) {
  if (f.flash > 0) f.flash -= 1;
  if (f.blockFlash > 0) f.blockFlash -= 1;
  // The counter window ticks down in real fight frames (not during
  // hitstop — stepWorld returns before this runs then, which is correct:
  // nobody can act during hitstop, so the window must not burn there).
  if (f.counterWindow > 0) f.counterWindow -= 1;

  switch (f.state) {
    case 'idle':
    case 'walk': {
      // Face the opponent while standing.
      if (f.onGround) f.facing = foe.x >= f.x ? 1 : -1;
      const left = isHeld(input, player, 'left');
      const right = isHeld(input, player, 'right');
      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      if (isHeld(input, player, 'block')) {
        f.state = 'block';
        f.stateFrame = 0;
        f.vx = 0;
      } else if (consumeJump(input, player)) {
        f.vy = CONFIG.JUMP_VEL;
        f.onGround = false;
        f.state = 'jump';
        f.stateFrame = 0;
      } else if (dir !== 0) {
        f.state = 'walk';
        f.stateFrame += 1;
        f.x += dir * f.def.walkSpeed;
      } else {
        f.state = 'idle';
        f.stateFrame += 1;
      }
      // A buffered move comes out as soon as the fighter can act.
      // Jab + sweep together is a throw; otherwise the oldest buffered move.
      if (consumeThrow(input, player)) tryMove(f, 'throw', events);
      else {
        const move = consumeBufferedMove(input, player);
        if (move) tryMove(f, move, events);
      }
      break;
    }
    case 'block': {
      if (f.onGround) f.facing = foe.x >= f.x ? 1 : -1;
      if (!isHeld(input, player, 'block')) {
        f.state = 'idle';
        f.stateFrame = 0;
      } else {
        f.stateFrame += 1;
      }
      if (consumeThrow(input, player)) tryMove(f, 'throw', events);
      else {
        const move = consumeBufferedMove(input, player);
        if (move) tryMove(f, move, events);
      }
      break;
    }
    case 'jump': {
      f.stateFrame += 1;
      const left = isHeld(input, player, 'left');
      const right = isHeld(input, player, 'right');
      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      f.x += dir * f.def.walkSpeed * 0.8;
      // Jump + jab = air kick. Other buffered moves wait for landing.
      const jabIndex = input.buffer.findIndex(
        (b) => b.player === player && b.action === 'jab',
      );
      if (jabIndex !== -1) {
        input.buffer.splice(jabIndex, 1);
        startAttack(f, 'airkick');
      }
      applyPhysics(f, events);
      break;
    }
    case 'attack': {
      f.attackFrame += 1;
      const move = f.def.moves[f.attack];
      if (f.attack === 'special' && f.attackFrame === move.startup) {
        events.push({ type: 'spawnProjectile', fighter: f, move });
      }
      if (!f.onGround) applyPhysics(f, events);
      if (f.attackFrame >= move.startup + move.active + move.recovery) {
        f.attack = null;
        f.counterAttack = false;
        f.state = f.onGround ? 'idle' : 'jump';
        f.stateFrame = 0;
      }
      break;
    }
    case 'hit':
    case 'blockstun': {
      f.stateFrame += 1;
      if (f.stateFrame >= f.stunFrames) {
        // Recovering from blockstun opens the counter window: 10 frames
        // to strike back for +50% damage. Recovering from a real hit
        // opens nothing — you were beaten, not blocking.
        const wasBlock = f.state === 'blockstun';
        f.state = 'idle';
        f.stateFrame = 0;
        if (wasBlock) f.counterWindow = 10;
      }
      break;
    }
    case 'launched': {
      f.stateFrame += 1;
      applyPhysics(f, events);
      break;
    }
    case 'down': {
      f.stateFrame += 1;
      if (f.stateFrame >= 40) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
      break;
    }
    default:
      break;
  }

  // Stay inside the arena and out of the other fighter's body.
  f.x = Math.max(CONFIG.ARENA_LEFT, Math.min(CONFIG.ARENA_RIGHT, f.x));
  if (f.onGround && foe.onGround) {
    const gap = f.x - foe.x;
    const min = CONFIG.MIN_SEPARATION;
    if (Math.abs(gap) < min) {
      const push = (min - Math.abs(gap)) / 2;
      const sign = gap >= 0 ? 1 : -1;
      f.x += sign * push;
      foe.x -= sign * push;
      f.x = Math.max(CONFIG.ARENA_LEFT, Math.min(CONFIG.ARENA_RIGHT, f.x));
      foe.x = Math.max(CONFIG.ARENA_LEFT, Math.min(CONFIG.ARENA_RIGHT, foe.x));
    }
  }
}

// Try to start a move. Returns true when it came out.
export function tryMove(f, moveId, events) {
  if (!CONTROLLABLE.has(f.state) && f.state !== 'jump') return false;
  if (f.state === 'jump' && moveId !== 'jab') return false;
  const move = f.def.moves[moveId];
  if (!move) return false;
  if (moveId === 'special') {
    if (f.meter < CONFIG.METER_SPECIAL_COST) {
      events.push({ type: 'noMeter', fighter: f });
      return false;
    }
    f.meter -= CONFIG.METER_SPECIAL_COST;
  }
  startAttack(f, moveId);
  return true;
}

function pushback(defender, attacker, amount) {
  const dir = defender.x >= attacker.x ? 1 : -1;
  defender.x = Math.max(
    CONFIG.ARENA_LEFT,
    Math.min(CONFIG.ARENA_RIGHT, defender.x + dir * amount),
  );
}

function contactPoint(attacker, defender) {
  const side = attacker.x >= defender.x ? 1 : -1;
  return {
    x: defender.x + side * (defender.def.width / 2),
    y: defender.y - defender.def.height * 0.6,
  };
}

function resolveHit(attacker, defender, move, events, fromProjectile) {
  const point = contactPoint(attacker, defender);
  const blocking =
    defender.state === 'block' &&
    defender.onGround &&
    !move.unblockable &&
    !fromProjectile?.unblockable;
  if (blocking) {
    defender.hp = Math.max(0, defender.hp - 1); // chip damage
    defender.state = 'blockstun';
    defender.stateFrame = 0;
    defender.stunFrames = move.blockstun ?? 10;
    defender.blockFlash = 10;
    attacker.meter = Math.min(CONFIG.METER_MAX, attacker.meter + CONFIG.METER_ON_BLOCKED_HIT);
    pushback(defender, attacker, 6);
    events.push({ type: 'block', x: point.x, y: point.y, attacker, defender, move });
    return;
  }
  // Counter (v29): a counter attack deals +50% damage, rounded. The
  // flag is spent on the hit — one counter, one powered-up blow.
  const isCounter = !!attacker.counterAttack;
  const damage = isCounter ? Math.round(move.damage * 1.5) : move.damage;
  attacker.counterAttack = false;
  defender.hp = Math.max(0, defender.hp - damage);
  defender.flash = 6;
  // Taking a real hit ends the defender's turtle count and any counter
  // window of their own — the guard-break chain only counts blocks.
  defender.blockChain = 0;
  defender.counterWindow = 0;
  attacker.meter = Math.min(CONFIG.METER_MAX, attacker.meter + CONFIG.METER_ON_HIT_DEALT);
  defender.meter = Math.min(CONFIG.METER_MAX, defender.meter + CONFIG.METER_ON_HIT_TAKEN);
  events.push({
    type: 'hit',
    x: point.x,
    y: point.y,
    damage,
    attacker,
    defender,
    move,
    launch: !!move.launch,
    knockdown: !!move.knockdown,
    counter: isCounter,
  });
  if (move.launch) {
    defender.state = 'launched';
    defender.stateFrame = 0;
    defender.vy = -11;
    defender.onGround = false;
  } else if (move.knockdown) {
    defender.state = 'launched';
    defender.stateFrame = 0;
    defender.vy = -5;
    defender.onGround = false;
  } else {
    defender.state = 'hit';
    defender.stateFrame = 0;
    defender.stunFrames = move.hitstun ?? 12;
  }
  pushback(defender, attacker, 10);
}

// Settle every hit this frame: melee boxes, projectiles, projectile cancels.
export function resolveCombat(fighters, projectiles, events) {
  const [a, b] = fighters;
  for (const [attacker, defender] of [[a, b], [b, a]]) {
    if (defender.hp <= 0) continue;
    const box = fighterAttackBox(attacker);
    if (box && !attacker.attackHasHit) {
      // A throw whiffs on an airborne foe: it is a ground grab.
      const throwWhiff = attacker.attack === 'throw' && !defender.onGround;
      if (!throwWhiff && rectsOverlap(box, fighterHurtbox(defender))) {
        attacker.attackHasHit = true;
        const move = attacker.def.moves[attacker.attack];
        resolveHit(attacker, defender, move, events, null);
      }
    }
  }
  // Projectiles travel, hit, and cancel each other out.
  for (const p of projectiles) {
    p.x += p.vx;
    p.life -= 1;
  }
  for (let i = projectiles.length - 1; i >= 0; i -= 1) {
    const p = projectiles[i];
    const foe = p.owner === 0 ? fighters[1] : fighters[0];
    const box = { x: p.x - p.width / 2, y: p.y - p.height / 2, w: p.width, h: p.height };
    if (foe.hp > 0 && rectsOverlap(box, fighterHurtbox(foe))) {
      resolveHit(fighters[p.owner], foe, p.move, events, { unblockable: false });
      projectiles.splice(i, 1);
      continue;
    }
    for (let j = projectiles.length - 1; j > i; j -= 1) {
      const q = projectiles[j];
      if (q.owner === p.owner) continue;
      const qb = { x: q.x - q.width / 2, y: q.y - q.height / 2, w: q.width, h: q.height };
      if (rectsOverlap(box, qb)) {
        events.push({ type: 'cancel', x: (p.x + q.x) / 2, y: p.y });
        projectiles.splice(j, 1);
        projectiles.splice(i, 1);
        break;
      }
    }
  }
  for (let i = projectiles.length - 1; i >= 0; i -= 1) {
    const p = projectiles[i];
    if (p.life <= 0 || p.x < CONFIG.ARENA_LEFT - 40 || p.x > CONFIG.ARENA_RIGHT + 40) {
      projectiles.splice(i, 1);
    }
  }
}
