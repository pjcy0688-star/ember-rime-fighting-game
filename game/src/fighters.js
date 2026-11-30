// Fighter definitions: four spirits on the frozen pond. Pure data plus state
// creation. Silhouettes are pulled apart on purpose — Ember small and round,
// Rime tall and angular, Terra wide and heavy, Gale tall and thin — so each
// reads at a glance. Frame data at 60 fps. reach is pixels in front of the
// fighter, height is the vertical span of the hitbox measured up from the ground.
import { CONFIG } from './config.js';

export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'Ember',
    title: 'EMBER',
    body: '#ff5a2a',
    flame: '#ffb347',
    dark: '#c23a12',
    spark: '#ffb347',
    maxHp: 100,
    walkSpeed: 5.3,
    width: 56,
    height: 88,
    blurb: 'Fast flame rushdown',
    specialName: 'Fireball',
    moves: {
      jab: { startup: 4, active: 3, recovery: 8, damage: 4, reach: 62, low: 20, high: 84, hitstun: 13, blockstun: 8, hitstop: 3, kind: 'mid' },
      sweep: { startup: 9, active: 4, recovery: 16, damage: 7, reach: 100, low: 0, high: 30, hitstun: 0, blockstun: 12, hitstop: 5, kind: 'low', knockdown: true },
      heavy: { startup: 12, active: 5, recovery: 20, damage: 10, reach: 72, low: 40, high: 132, hitstun: 18, blockstun: 14, hitstop: 5, kind: 'mid', launch: true },
      special: { startup: 14, active: 1, recovery: 24, damage: 6, cost: 25, kind: 'projectile', speed: 9, width: 26, height: 26, hitstun: 12, blockstun: 10, hitstop: 4 },
      airkick: { startup: 6, active: 99, recovery: 10, damage: 5, reach: 58, low: 0, high: 40, hitstun: 12, blockstun: 10, hitstop: 4, kind: 'mid' },
      // Throw: jab + sweep together at point-blank. Unblockable, beats a
      // blocking foe, loses to a jab (6f startup vs jab's 4f). The opener
      // that stops turtling; whiffs on an airborne foe.
      throw: { startup: 6, active: 2, recovery: 14, damage: 8, reach: 56, low: 0, high: 100, hitstun: 0, blockstun: 0, hitstop: 5, kind: 'throw', unblockable: true, knockdown: true },
    },
  },
  rime: {
    id: 'rime',
    name: 'Rime',
    title: 'RIME',
    body: '#7fd4ff',
    flame: '#eaf7ff',
    dark: '#3d7ea6',
    spark: '#9fe0ff',
    maxHp: 100,
    walkSpeed: 4.6,
    width: 52,
    height: 112,
    blurb: 'Long-reach frost zoner',
    specialName: 'Frost Shard',
    moves: {
      jab: { startup: 5, active: 3, recovery: 9, damage: 4, reach: 66, low: 24, high: 100, hitstun: 13, blockstun: 8, hitstop: 3, kind: 'mid' },
      sweep: { startup: 9, active: 4, recovery: 17, damage: 7, reach: 116, low: 0, high: 30, hitstun: 0, blockstun: 12, hitstop: 5, kind: 'low', knockdown: true },
      heavy: { startup: 13, active: 5, recovery: 21, damage: 10, reach: 74, low: 44, high: 146, hitstun: 18, blockstun: 14, hitstop: 5, kind: 'mid', launch: true },
      special: { startup: 15, active: 1, recovery: 26, damage: 6, cost: 25, kind: 'projectile', speed: 6.5, width: 42, height: 30, hitstun: 12, blockstun: 10, hitstop: 4 },
      airkick: { startup: 6, active: 99, recovery: 10, damage: 5, reach: 58, low: 0, high: 40, hitstun: 12, blockstun: 10, hitstop: 4, kind: 'mid' },
      throw: { startup: 6, active: 2, recovery: 14, damage: 8, reach: 56, low: 0, high: 100, hitstun: 0, blockstun: 0, hitstop: 5, kind: 'throw', unblockable: true, knockdown: true },
    },
  },
  terra: {
    id: 'terra',
    name: 'Terra',
    title: 'TERRA',
    body: '#9a8a68',
    flame: '#d8c08a',
    dark: '#5c4f38',
    spark: '#e8d29a',
    maxHp: 120,
    walkSpeed: 3.8,
    width: 72,
    height: 96,
    blurb: 'Bulky stone brawler',
    specialName: 'Boulder Roll',
    moves: {
      jab: { startup: 6, active: 3, recovery: 11, damage: 6, reach: 66, low: 20, high: 88, hitstun: 14, blockstun: 9, hitstop: 4, kind: 'mid' },
      sweep: { startup: 11, active: 4, recovery: 18, damage: 9, reach: 104, low: 0, high: 32, hitstun: 0, blockstun: 13, hitstop: 5, kind: 'low', knockdown: true },
      heavy: { startup: 15, active: 5, recovery: 24, damage: 13, reach: 78, low: 40, high: 138, hitstun: 20, blockstun: 16, hitstop: 6, kind: 'mid', launch: true },
      // Boulder Roll: a slow, huge rock that lumbers across the pond. Easy
      // to jump, hard to ignore — it eats the opponent's projectile on
      // contact and keeps coming.
      special: { startup: 16, active: 1, recovery: 28, damage: 9, cost: 25, kind: 'projectile', speed: 5, width: 40, height: 36, hitstun: 14, blockstun: 12, hitstop: 5 },
      airkick: { startup: 8, active: 99, recovery: 12, damage: 6, reach: 60, low: 0, high: 42, hitstun: 12, blockstun: 10, hitstop: 4, kind: 'mid' },
      throw: { startup: 7, active: 2, recovery: 16, damage: 10, reach: 60, low: 0, high: 104, hitstun: 0, blockstun: 0, hitstop: 5, kind: 'throw', unblockable: true, knockdown: true },
    },
  },
  gale: {
    id: 'gale',
    name: 'Gale',
    title: 'GALE',
    body: '#8ff5d2',
    flame: '#eafff6',
    dark: '#2a7a5e',
    spark: '#a9f5dd',
    maxHp: 90,
    walkSpeed: 6.0,
    width: 44,
    height: 128,
    blurb: 'Swift wind duelist',
    specialName: 'Cyclone',
    moves: {
      jab: { startup: 3, active: 3, recovery: 7, damage: 3, reach: 60, low: 24, high: 104, hitstun: 12, blockstun: 7, hitstop: 3, kind: 'mid' },
      sweep: { startup: 8, active: 4, recovery: 14, damage: 5, reach: 108, low: 0, high: 30, hitstun: 0, blockstun: 11, hitstop: 4, kind: 'low', knockdown: true },
      heavy: { startup: 11, active: 5, recovery: 18, damage: 8, reach: 76, low: 44, high: 150, hitstun: 17, blockstun: 13, hitstop: 5, kind: 'mid', launch: true },
      // Cyclone: a fast, small spinning gust. Weak on its own, but it
      // crosses the pond in a blink and stuffs the opponent's slower
      // projectile on the way.
      special: { startup: 12, active: 1, recovery: 20, damage: 4, cost: 25, kind: 'projectile', speed: 12, width: 24, height: 24, hitstun: 11, blockstun: 9, hitstop: 3 },
      airkick: { startup: 5, active: 99, recovery: 9, damage: 4, reach: 60, low: 0, high: 44, hitstun: 12, blockstun: 10, hitstop: 4, kind: 'mid' },
      throw: { startup: 6, active: 2, recovery: 13, damage: 6, reach: 56, low: 0, high: 108, hitstun: 0, blockstun: 0, hitstop: 5, kind: 'throw', unblockable: true, knockdown: true },
    },
  },
};

export const ROSTER = ['ember', 'rime', 'terra', 'gale'];

export function createFighter(defId, x, facing) {
  const def = FIGHTERS[defId];
  return {
    def,
    x,
    y: CONFIG.GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: def.maxHp ?? CONFIG.MAX_HP,
    meter: 0,
    roundsWon: 0,
    state: 'idle', // idle | walk | jump | attack | block | hit | launched | down | win | ko
    stateFrame: 0,
    attack: null, // move id while attacking
    attackFrame: 0, // frames since the attack started
    attackHasHit: false,
    blocking: false,
    onGround: true,
    flash: 0, // white hit-flash frames
    blockFlash: 0,
    // Guard-break / counter (v29): consecutive blocked hits on this
    // fighter, and the frames left in which an attack after blockstun
    // counts as a counter.
    blockChain: 0,
    counterWindow: 0,
    counterAttack: false,
  };
}

export function fighterHurtbox(f) {
  const w = f.def.width;
  const h = f.def.height;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}

// The active hitbox of the fighter's current attack, or null when not active.
export function fighterAttackBox(f) {
  if (f.state !== 'attack' || !f.attack) return null;
  const move = f.def.moves[f.attack];
  const inActive =
    f.attackFrame >= move.startup && f.attackFrame < move.startup + move.active;
  if (!inActive) return null;
  const front = f.x + (f.facing * f.def.width) / 2;
  const x = f.facing === 1 ? front : front - move.reach;
  return {
    x,
    y: f.y - move.high,
    w: move.reach,
    h: move.high - move.low,
  };
}

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
