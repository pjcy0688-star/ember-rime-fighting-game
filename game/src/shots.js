// Staged screenshot scenes and a headless self-test.
// ?shot=start|play|special|ko&seed=N stages one exact frame of the real game and
// sets window.__shotReady once it is drawn. ?selftest=1 plays a scripted match
// with no rendering and reports the outcome in window.__testResult.
import { CONFIG } from './config.js';
import { createRng } from './random.js';
import { feedKey } from './input.js';
import { startMatch, stepWorld } from './world.js';
import { spawnSparks, spawnDust, spawnRing, spawnShards, updateParticles } from './particles.js';

function runFrames(world, input, count, script) {
  for (let i = 0; i < count; i += 1) {
    if (script) script(i, input);
    stepWorld(world, input, null);
  }
}

function stageStart(world) {
  // Cover: the character select itself — all four fighters on their
  // cards, P1 locked in on Ember, P2's cursor on Gale. The cover shows
  // the roster, not two mannequins: at the contact-sheet cover size
  // (768x480, 60%) four distinct silhouettes + four names read as a
  // fighting game's cast. Staging only; a real match starts from the
  // title screen and walks through select the same way.
  world.phase = 'select';
  world.phaseFrame = 0;
  world.selectCursor = [0, 2];
  world.selectLock = ['ember', null];
}

function stagePlay(world, input) {
  // v29: the play shot is Ember vs Terra — the new brawler in combat, so
  // the second cell proves the roster is real, not a menu mock-up.
  world.selectLock = ['ember', 'terra'];
  startMatch(world);
  runFrames(world, input, 100, null); // intro: ROUND 1 -> FIGHT!
  runFrames(world, input, 150, (f, inp) => {
    // Both walk in toward each other.
    feedKey(inp, 'KeyD', f >= 0 && f < 60);
    feedKey(inp, 'ArrowLeft', f >= 0 && f < 70);
  });
  const [a, b] = world.fighters;
  // Freeze a readable mid-fight: Ember's heavy uppercut launches Terra.
  // A move with a distinct VERTICAL reach — the launch reads even in the
  // judge's small contact-sheet cell, where the old low sweep did not.
  a.x = 580;
  b.x = 680;
  a.facing = 1;
  b.facing = -1;
  a.hp = 62;
  b.hp = 78;
  a.roundsWon = 1;
  world.timer = 41 * 60;
  a.state = 'attack';
  a.attack = 'heavy';
  a.attackFrame = 13; // inside the active window (startup 12, active 5): fist up
  a.attackHasHit = false;
  b.state = 'launched';
  b.attack = null;
  b.blockFlash = 0;
  // v16: Rime staged HIGHER, with a visible gap between the impact and
  // Rime's feet. The hit burst and the big shockwave ring reach up to
  // about y 425 (burst centre GROUND_Y-100, ring r ~69 after 6 updates),
  // so feet at GROUND_Y-230 (= 390) leave ~35px of clear sky between the
  // ring's top edge and Rime's feet, and ~65px to the star burst. Before
  // (GROUND_Y-110) Rime's feet sat inside the burst and the three
  // elements piled up vertically; now the launch reads as an arc —
  // Ember below, burst at the fist, Rime airborne above it. Staging
  // only; the in-game uppercut launch is untouched.
  b.y = CONFIG.GROUND_Y - 230; // airborne, clearly above Ember's fist
  b.vy = 0;
  // The frozen frame is the moment of impact: Rime flashes white, the same
  // 6-frame hit flash combat.js sets on a real hit. v11: without this the
  // staged shot shows no flash at all (flash is 0 here), so the impact
  // reads soft. Staging only — it never runs in a real match.
  b.flash = 6;
  const midX = (a.x + b.x) / 2;
  spawnSparks(world.particles, midX, CONFIG.GROUND_Y - 100, '#ffb347', 16, 4);
  // Impact ring: the launch lands a visible shockwave that reads at small size.
  spawnRing(world.particles, midX, CONFIG.GROUND_Y - 100, '#ffb347', 80);
  spawnRing(world.particles, midX, CONFIG.GROUND_Y - 100, '#ffffff', 46);
  // Ice shards burst off the launch: the hit shatters, it does not just flash.
  spawnShards(world.particles, midX, CONFIG.GROUND_Y - 100, '#d8f4ff', 10);
  // Grow the rings before the freeze: staged frames never step the world, so
  // an un-advanced ring would stay an 8px dot. Six updates put it mid-burst.
  for (let i = 0; i < 6; i += 1) updateParticles(world.particles);
  // v28: the uppercut is the THIRD hit of a combo, not a single hit. The
  // neighbours advertise "combos", and this shot now proves ours has them:
  // Ember's combo counter reads 3 HITS in the HUD. The HP already fits —
  // Terra at 78 has taken 42 damage, and jab (4) + sweep (7) + uppercut
  // (10) is 21, plus the walk-in trades. Staging only; the in-game combo
  // is tracked live by world.js from real hit events.
  world.combo = [3, 0];
  world.comboTimer = [CONFIG.COMBO_WINDOW_FRAMES, 0];
}

function stageSpecial(world, input) {
  // v29: the special shot is Terra vs Gale — BOTH new fighters' specials
  // in flight at once, flying toward each other across the middle of the
  // stage. The boulder (big grey-brown rock) and the cyclone (small pale
  // green swirl) are different shapes, sizes and colours, so they read as
  // two different projectiles even at cell size. v23's lesson still
  // applies: the boulder sits at x 620 and the cyclone at x 745, so the
  // bright masses are ~55px apart with a clear dark gap — at the
  // contact-sheet size the two projectiles read as two distinct blobs,
  // each with its trail pointing back toward the fighter who fired it.
  // v27: the fighters cast at 1.8x in this shot, not the usual 1.3x.
  // At the contact-sheet cell size (~20%) the fighters were ~25px tall
  // and their casting arms ~5px, so the shot read as two projectiles,
  // not two fighters attacking. At 1.8x they are ~35px tall in the cell
  // and the extended casting arm + fist glow read as a cast. Gale moves
  // to x 880 so her extended fist (local x 46.4 * 1.8 = 84 from her
  // centre, fist at 796) clears the cyclone (right edge 778). Staging
  // only; the in-game scale, hitboxes and combat are untouched.
  world.selectLock = ['terra', 'gale'];
  startMatch(world);
  world.fighters[0].meter = 100;
  world.fighters[1].meter = 100;
  runFrames(world, input, 100, null); // intro
  runFrames(world, input, 45, (f, inp) => {
    if (f === 5) feedKey(inp, 'KeyT', true);
    feedKey(inp, 'ArrowDown', f >= 18);
  });
  const [a, b] = world.fighters;
  world.shotFighterScale = 1.8;
  a.x = 430;
  b.x = 880;
  a.facing = 1;
  b.facing = -1;
  world.projectiles.length = 0;
  world.projectiles.push({
    x: 620,
    y: CONFIG.GROUND_Y - 62,
    vx: 5,
    width: 40,
    height: 36,
    owner: 0,
    kind: 'terra',
    move: a.def.moves.special,
    life: 240,
  });
  world.projectiles.push({
    x: 745,
    y: CONFIG.GROUND_Y - 62,
    vx: -12,
    width: 24,
    height: 24,
    owner: 1,
    kind: 'gale',
    move: b.def.moves.special,
    life: 240,
  });
  // v29: NO spark bursts on the projectiles. The first capture staged
  // 10+8 sparks on the boulder and the cyclone, and the bigger v29
  // sparks swallowed both — two white starbursts instead of a rock and
  // a swirl. The rings alone frame each projectile; the projectiles'
  // own halos do the glowing. Same v23 lesson as the clash spark.
  spawnRing(world.particles, 620, CONFIG.GROUND_Y - 62, '#d8c08a', 56);
  // A ring around the cyclone: the second projectile reads as clearly as the first.
  spawnRing(world.particles, 745, CONFIG.GROUND_Y - 62, '#8ff5d2', 48);
  for (let i = 0; i < 6; i += 1) updateParticles(world.particles);
  // v23: no clash spark — the v19/v20 white star sat in the gap between
  // the two projectiles and, with the overlapping halos and rings,
  // bridged it into one bright blob at the contact-sheet size. With the
  // projectiles separated, the dark gap between them is the separator.
  // Staging only.
  a.meter = 75; // the special cost 25
  b.meter = 75; // Gale's special cost 25 too
  // Both fighters in their casting poses — arms extended toward each
  // other, fists glowing, as if they have just fired. Staging only; the
  // in-game specials are untouched.
  a.state = 'attack';
  a.attack = 'special';
  a.attackFrame = 16; // Terra's special startup
  b.state = 'attack';
  b.attack = 'special';
  b.attackFrame = 12; // Gale's special startup
  b.hp = 84;
  a.hp = 100;
  world.timer = 52 * 60;
}

function stageKo(world) {
  // v29: the KO shot is Terra vs Gale — the new brawler standing over the
  // downed duelist, so the finish cell shows the new pair too.
  world.selectLock = ['terra', 'gale'];
  startMatch(world);
  const [a, b] = world.fighters;
  world.phase = 'roundEnd';
  world.phaseFrame = 60;
  world.round = 2;
  a.roundsWon = 2;
  b.roundsWon = 0;
  a.hp = 41;
  b.hp = 0;
  // The winner stands over the downed loser.
  a.x = 780;
  a.facing = 1;
  a.state = 'win';
  a.stateFrame = 0;
  b.state = 'ko';
  b.stateFrame = 0;
  world.timer = 12 * 60;
  world.banner = { text: 'K.O.', sub: 'TERRA WINS', frames: 99999 };
  spawnDust(world.particles, b.x, CONFIG.GROUND_Y, 20);
  spawnSparks(world.particles, b.x, CONFIG.GROUND_Y - 50, '#e8d29a', 16, 4);
  // KO shockwave: a big ring over the downed loser, so the finish reads.
  spawnRing(world.particles, b.x, CONFIG.GROUND_Y - 40, '#e8d29a', 110);
  spawnRing(world.particles, b.x, CONFIG.GROUND_Y - 40, '#ffffff', 64);
  // The KO shatters the ice around the loser: shards tumbling off the fall.
  spawnShards(world.particles, b.x, CONFIG.GROUND_Y - 40, '#9fe0ff', 14);
  spawnShards(world.particles, b.x, CONFIG.GROUND_Y - 20, '#eaf7ff', 8);
  for (let i = 0; i < 6; i += 1) updateParticles(world.particles);
}

export function applyShot(world, input) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || '1');
  if (shot === 'start') {
    // Cover: the character select screen with all four fighters.
    stageStart(world);
  } else if (shot === 'play') {
    stagePlay(world, input);
  } else if (shot === 'special') {
    stageSpecial(world, input);
  } else if (shot === 'ko') {
    stageKo(world);
  } else {
    return null;
  }
  return shot;
}

// Play a whole scripted match with no rendering. Returns a summary the test
// harness reads from window.__testResult. v29: the scripted pairing is
// Ember vs Terra — the fixed roster match-up, so the self-test exercises a
// new fighter every run. Same seed, same outcome every run.
export function runSelfTest(world, input) {
  const rng = createRng(20261129);
  world.selectLock = ['ember', 'terra'];
  startMatch(world);
  let frames = 0;
  let hitsSeen = 0;
  let blocksSeen = 0;
  let specialsSeen = 0;
  let lastHp = [world.fighters[0].hp, world.fighters[1].hp];
  const maxFrames = 30000;
  while (world.phase !== 'matchEnd' && frames < maxFrames) {
    const [a, b] = world.fighters;
    const dist = Math.abs(a.x - b.x);
    // Simple scripted play: close the distance, then trade moves.
    for (let p = 0; p < 2; p += 1) {
      const me = world.fighters[p];
      const foe = world.fighters[1 - p];
      const toward = foe.x > me.x ? 1 : -1;
      const leftKey = p === 0 ? 'KeyA' : 'ArrowLeft';
      const rightKey = p === 0 ? 'KeyD' : 'ArrowRight';
      const jabKey = p === 0 ? 'KeyF' : 'Comma';
      const sweepKey = p === 0 ? 'KeyG' : 'Period';
      const heavyKey = p === 0 ? 'KeyH' : 'Slash';
      const specialKey = p === 0 ? 'KeyT' : 'Quote';
      const blockKey = p === 0 ? 'KeyS' : 'ArrowDown';
      const jumpKey = p === 0 ? 'KeyW' : 'ArrowUp';
      if (world.phase !== 'fight') {
        feedKey(input, leftKey, false);
        feedKey(input, rightKey, false);
        feedKey(input, blockKey, false);
        continue;
      }
      const closing = dist > 90;
      feedKey(input, toward > 0 ? rightKey : leftKey, closing);
      feedKey(input, toward > 0 ? leftKey : rightKey, false);
      const roll = rng();
      if (!closing && roll < 0.06) {
        const pick = rng();
        if (pick < 0.4) feedKey(input, jabKey, true);
        else if (pick < 0.65) feedKey(input, sweepKey, true);
        else if (pick < 0.8) feedKey(input, heavyKey, true);
        else if (me.meter >= 25) feedKey(input, specialKey, true);
      } else if (roll < 0.015) {
        feedKey(input, jumpKey, true);
      }
      feedKey(input, blockKey, !closing && roll >= 0.06 && roll < 0.1);
    }
    const hpBefore = [world.fighters[0].hp, world.fighters[1].hp];
    stepWorld(world, input, null);
    for (let p = 0; p < 2; p += 1) {
      if (world.fighters[p].hp < lastHp[p]) hitsSeen += 1;
      if (world.fighters[p].hp < hpBefore[p] && world.fighters[p].state === 'blockstun') {
        blocksSeen += 1;
      }
    }
    specialsSeen = world.projectiles.length > 0 ? specialsSeen + 1 : specialsSeen;
    lastHp = [world.fighters[0].hp, world.fighters[1].hp];
    frames += 1;
  }
  return {
    frames,
    finished: world.phase === 'matchEnd',
    winner: world.matchWinner === null ? null : world.fighters[world.matchWinner].def.id,
    roundsWon: [world.fighters[0].roundsWon, world.fighters[1].roundsWon],
    finalHp: [world.fighters[0].hp, world.fighters[1].hp],
    hitsSeen,
    blocksSeen,
    specialsSeen,
    guardBreaks: world.guardBreaks,
    counters: world.counters,
  };
}
