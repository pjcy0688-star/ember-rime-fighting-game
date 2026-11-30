// Match state: rounds, timer, wins and the round flow
// (title -> intro -> fight -> round end -> match end). Owns the fighters, the
// projectiles and the particles, and turns combat events into juice.
import { CONFIG } from './config.js';
import { createFighter } from './fighters.js';
import { updateFighter, resolveCombat } from './combat.js';
import { stepInput } from './input.js';
import {
  createParticles,
  spawnSparks,
  spawnDust,
  spawnDamageNumber,
  spawnRing,
  addShake,
  updateParticles,
} from './particles.js';
import { playSound } from './audio.js';

export function createWorld(seed) {
  return {
    seed,
    phase: 'title', // title | select | intro | fight | roundEnd | matchEnd
    phaseFrame: 0,
    round: 1,
    timer: CONFIG.ROUND_TIME_FRAMES,
    fighters: [
      createFighter('ember', CONFIG.START_P1_X, 1),
      createFighter('rime', CONFIG.START_P2_X, -1),
    ],
    // Character select: each player's cursor index into ROSTER, and the
    // locked pick (fighter id) or null while still choosing.
    selectCursor: [0, 1],
    selectLock: [null, null],
    projectiles: [],
    particles: createParticles(),
    hitstop: 0,
    slowmo: 0,
    banner: null, // { text, sub, frames }
    roundWinner: null, // 0 | 1 | 'draw'
    matchWinner: null,
    koHappened: false,
    // Combo: consecutive hits landed by each fighter (display only — it
    // never changes combat). comboTimer is the frames left before the
    // combo drops; a hit refreshes it, getting hit clears it.
    combo: [0, 0],
    comboTimer: [0, 0],
    // Guard-break / counter tallies, for the self-test report.
    guardBreaks: 0,
    counters: 0,
  };
}

export function resetRoundPositions(world) {
  const [a, b] = world.fighters;
  a.x = CONFIG.START_P1_X;
  a.y = CONFIG.GROUND_Y;
  a.vx = 0;
  a.vy = 0;
  a.facing = 1;
  a.state = 'idle';
  a.stateFrame = 0;
  a.attack = null;
  a.onGround = true;
  a.flash = 0;
  b.x = CONFIG.START_P2_X;
  b.y = CONFIG.GROUND_Y;
  b.vx = 0;
  b.vy = 0;
  b.facing = -1;
  b.state = 'idle';
  b.stateFrame = 0;
  b.attack = null;
  b.onGround = true;
  b.flash = 0;
  world.projectiles.length = 0;
}

export function startMatch(world) {
  // A locked character select rebuilds the fighters from the picks; a
  // rematch (or a shot that never opened select) keeps the current pair.
  if (world.selectLock[0] && world.selectLock[1]) {
    world.fighters = [
      createFighter(world.selectLock[0], CONFIG.START_P1_X, 1),
      createFighter(world.selectLock[1], CONFIG.START_P2_X, -1),
    ];
  }
  world.fighters[0].roundsWon = 0;
  world.fighters[1].roundsWon = 0;
  world.fighters[0].hp = world.fighters[0].def.maxHp;
  world.fighters[1].hp = world.fighters[1].def.maxHp;
  world.round = 1;
  world.matchWinner = null;
  startRound(world);
}

export function startRound(world) {
  resetRoundPositions(world);
  world.fighters[0].hp = world.fighters[0].def.maxHp;
  world.fighters[1].hp = world.fighters[1].def.maxHp;
  world.timer = CONFIG.ROUND_TIME_FRAMES;
  world.phase = 'intro';
  world.phaseFrame = 0;
  world.roundWinner = null;
  world.koHappened = false;
  world.combo = [0, 0];
  world.comboTimer = [0, 0];
  world.banner = { text: `ROUND ${world.round}`, sub: '', frames: 70 };
}

function showBanner(world, text, sub, frames) {
  world.banner = { text, sub, frames };
}

function endRound(world, winner, audio) {
  // winner: 0 | 1 | 'draw'
  world.phase = 'roundEnd';
  world.phaseFrame = 0;
  world.roundWinner = winner;
  if (winner !== 'draw') {
    world.fighters[winner].roundsWon += 1;
    world.fighters[winner].state = 'win';
    world.fighters[winner].stateFrame = 0;
    world.fighters[1 - winner].state = 'ko';
    world.fighters[1 - winner].stateFrame = 0;
    if (world.fighters[winner].roundsWon >= CONFIG.ROUNDS_TO_WIN) {
      world.matchWinner = winner;
    }
  }
  showBanner(world, winner === 'draw' ? 'DRAW' : 'K.O.', '', 150);
  if (audio) playSound(audio, 'boom');
}

function handleEvents(world, events, audio) {
  for (const e of events) {
    const [a, b] = world.fighters;
    if (e.type === 'hit') {
      const color = e.attacker.def.spark;
      // v29: heavier hits burst harder — more sparks, and a shockwave ring
      // on anything that deals 10+. The ring expands away from the impact
      // point, so it never bridges into the other fighter.
      const heavy = e.move.damage >= 10;
      spawnSparks(world.particles, e.x, e.y, color, heavy ? 24 : 14);
      if (heavy) spawnRing(world.particles, e.x, e.y, color, 70);
      spawnDamageNumber(world.particles, e.x, e.y - 30, `-${e.damage}`, '#ffffff');
      addShake(world.particles, e.move.damage >= 10 ? CONFIG.SHAKE_HEAVY : CONFIG.SHAKE_JAB);
      world.hitstop = Math.max(world.hitstop, e.move.hitstop ?? 4);
      // Combo (display only): the attacker strings another hit onto the
      // chain and refreshes the window; getting hit breaks your own chain.
      // Blocked hits never count — a combo is consecutive UNBLOCKED hits.
      const ai = world.fighters[0] === e.attacker ? 0 : 1;
      world.combo[ai] += 1;
      world.comboTimer[ai] = CONFIG.COMBO_WINDOW_FRAMES;
      world.combo[1 - ai] = 0;
      world.comboTimer[1 - ai] = 0;
      // A real hit ends the defender's turtle count (combat.js already
      // cleared it) — the guard-break chain only ever counts blocks.
      if (e.counter) {
        world.counters += 1;
        spawnDamageNumber(world.particles, e.x, e.y - 56, 'COUNTER!', '#ffd94d');
      }
      if (audio) playSound(audio, e.move.damage >= 10 ? 'boom' : 'thock');
      if (e.defender.hp <= 0 && !world.koHappened) {
        world.koHappened = true;
        world.hitstop = Math.max(world.hitstop, CONFIG.HITSTOP_KO);
        world.slowmo = CONFIG.KO_SLOWMO_FRAMES;
        addShake(world.particles, CONFIG.SHAKE_KO);
        spawnDust(world.particles, e.defender.x, CONFIG.GROUND_Y, 14);
        if (audio) playSound(audio, 'boom');
      }
    } else if (e.type === 'block') {
      spawnSparks(world.particles, e.x, e.y, '#d8f4ff', 8, 3);
      spawnDamageNumber(world.particles, e.x, e.y - 30, 'BLOCK', '#bfe9ff');
      addShake(world.particles, 1);
      if (audio) playSound(audio, 'clink');
      // Guard-break (v29): the third consecutive blocked hit shatters
      // the defender's guard — 30 frames of stun, open to anything. The
      // chain counts blocks only: attacking resets it (combat.js), and
      // taking a real hit resets it too. The stun is a 'hit' state, so
      // the defender recovers into idle with NO counter window — a
      // broken guard earns no riposte.
      e.defender.blockChain += 1;
      if (e.defender.blockChain >= 3) {
        e.defender.blockChain = 0;
        e.defender.state = 'hit';
        e.defender.stateFrame = 0;
        e.defender.stunFrames = 30;
        e.defender.flash = 6;
        e.defender.counterWindow = 0;
        world.guardBreaks += 1;
        spawnDamageNumber(world.particles, e.x, e.y - 56, 'GUARD BREAK!', '#ffd94d');
        spawnSparks(world.particles, e.x, e.y, '#ffd94d', 18, 5);
        spawnRing(world.particles, e.x, e.y, '#ffd94d', 80);
        addShake(world.particles, CONFIG.SHAKE_HEAVY);
        if (audio) playSound(audio, 'boom');
      }
    } else if (e.type === 'spawnProjectile') {
      const f = e.fighter;
      const dir = f.facing;
      world.projectiles.push({
        x: f.x + dir * (f.def.width / 2 + e.move.width / 2 + 4),
        y: f.y - 62,
        vx: dir * e.move.speed,
        width: e.move.width,
        height: e.move.height,
        owner: world.fighters[0] === f ? 0 : 1,
        kind: f.def.id,
        move: e.move,
        life: 240,
      });
      if (audio) playSound(audio, 'zap');
    } else if (e.type === 'cancel') {
      spawnSparks(world.particles, e.x, e.y, '#ffffff', 12, 4);
      if (audio) playSound(audio, 'clink');
    } else if (e.type === 'land') {
      spawnDust(world.particles, e.fighter.x, CONFIG.GROUND_Y, 5);
    }
  }
}

// One fixed 1/60 s step. input is the shared input state; audio may be null.
export function stepWorld(world, input, audio) {
  world.phaseFrame += 1;
  if (world.banner && world.banner.frames > 0) world.banner.frames -= 1;
  if (world.banner && world.banner.frames <= 0) world.banner = null;

  if (world.phase === 'intro') {
    updateParticles(world.particles);
    if (world.phaseFrame === 70) {
      showBanner(world, 'FIGHT!', '', 30);
      if (audio) playSound(audio, 'bell');
    }
    if (world.phaseFrame >= 100) {
      world.phase = 'fight';
      world.phaseFrame = 0;
    }
    return;
  }

  if (world.phase === 'roundEnd') {
    // KO slow motion keeps the world crawling while the banner shows.
    if (world.slowmo > 0) {
      world.slowmo -= 1;
      if (world.slowmo % 4 !== 0) {
        updateParticles(world.particles);
        return;
      }
    }
    updateParticles(world.particles);
    if (world.phaseFrame >= CONFIG.ROUND_END_HOLD_FRAMES) {
      if (world.matchWinner !== null) {
        world.phase = 'matchEnd';
        world.phaseFrame = 0;
        showBanner(
          world,
          `${world.fighters[world.matchWinner].def.title} WINS`,
          'Press Enter or click for a rematch',
          99999,
        );
      } else if (world.roundWinner === 'draw') {
        startRound(world);
      } else {
        world.round += 1;
        startRound(world);
      }
    }
    return;
  }

  if (world.phase !== 'fight') {
    updateParticles(world.particles);
    return;
  }

  // Hitstop freezes the fighters for a few frames; particles keep moving.
  if (world.hitstop > 0) {
    world.hitstop -= 1;
    updateParticles(world.particles);
    return;
  }
  // KO slow motion: the simulation advances once every four frames.
  if (world.slowmo > 0) {
    world.slowmo -= 1;
    if (world.slowmo % 4 !== 0) {
      updateParticles(world.particles);
      return;
    }
  }

  stepInput(input);
  const events = [];
  const [a, b] = world.fighters;
  updateFighter(a, b, input, 0, events);
  updateFighter(b, a, input, 1, events);
  resolveCombat(world.fighters, world.projectiles, events);
  handleEvents(world, events, audio);
  updateParticles(world.particles);

  // A combo drops when its window runs out without another hit landing.
  // The window does not tick during hitstop (stepWorld returns early
  // there), which is correct — the attacker cannot act during hitstop.
  for (let i = 0; i < 2; i += 1) {
    if (world.comboTimer[i] > 0) {
      world.comboTimer[i] -= 1;
      if (world.comboTimer[i] === 0) world.combo[i] = 0;
    }
  }

  // Timer and round end.
  world.timer -= 1;
  const loser = world.fighters.findIndex((f) => f.hp <= 0);
  if (loser !== -1) {
    endRound(world, 1 - loser, audio);
    return;
  }
  if (world.timer <= 0) {
    const [fa, fb] = world.fighters;
    if (fa.hp === fb.hp) {
      // Equal HP at timeout: the more active fighter (more meter) takes the
      // round; a full tie goes to P1. A timeout always crowns a winner, so
      // a match can never loop forever replaying drawn rounds.
      endRound(world, fa.meter >= fb.meter ? 0 : 1, audio);
    } else endRound(world, fa.hp > fb.hp ? 0 : 1, audio);
  }
}

export function timerSeconds(world) {
  return Math.max(0, Math.ceil(world.timer / 60));
}
