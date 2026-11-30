// Boot and the fixed 1/60 s loop. Screens: title, select, fight, paused,
// match end. ?shot=<name> stages a screenshot scene and freezes it;
// ?selftest=1 plays a scripted match headlessly and reports it in
// window.__testResult.
import { CONFIG } from './config.js';
import { createInput, attachKeyboard, hitMouseButton, feedMouseAction } from './input.js';
import { createWorld, startMatch, stepWorld } from './world.js';
import { drawGame } from './render.js';
import { createAudio, ensureAudio, toggleMute, startMusic } from './audio.js';
import { applyShot, runSelfTest } from './shots.js';
import {
  moveSelectCursor,
  confirmSelect,
  clickSelect,
  bothLocked,
} from './select.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.WIDTH;
canvas.height = CONFIG.HEIGHT;

const world = createWorld(20261129);
const input = createInput();
const audio = createAudio();

let paused = false;
let frame = 0;
let shotName = null;
let shotReady = false;

function fitCanvas() {
  const scale = Math.min(
    window.innerWidth / CONFIG.WIDTH,
    window.innerHeight / CONFIG.HEIGHT,
  );
  canvas.style.width = `${Math.floor(CONFIG.WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.HEIGHT * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function onSystemKey(code, down) {
  if (!down) return;
  ensureAudio(audio);
  startMusic(audio);
  if (code === 'Enter') {
    if (world.phase === 'title') {
      world.phase = 'select';
      world.phaseFrame = 0;
    } else if (world.phase === 'select') {
      confirmSelect(world, 0);
      if (bothLocked(world)) {
        startMatch(world);
        paused = false;
      }
    } else if (world.phase === 'matchEnd') {
      startMatch(world);
      paused = false;
    }
  } else if (code === 'Escape') {
    if (world.phase === 'select') {
      world.phase = 'title';
      world.phaseFrame = 0;
      world.selectLock = [null, null];
      world.selectCursor = [0, 1];
    } else if (world.phase === 'fight' || world.phase === 'intro' || world.phase === 'roundEnd') {
      paused = !paused;
    }
  } else if (code === 'KeyP') {
    if (world.phase === 'fight' || world.phase === 'intro' || world.phase === 'roundEnd') {
      paused = !paused;
    }
  } else if (code === 'KeyM') {
    toggleMute(audio);
  }
}

// Character select owns the combat keys while it is open: P1 A/D + F,
// P2 ←/→ + comma. Intercepted here so no select keypress ever reaches
// the combat buffer and leaks a move into the fight that follows.
function onSelectKey(code, down) {
  if (world.phase !== 'select' || !down) return false;
  if (code === 'KeyA') {
    moveSelectCursor(world, 0, -1);
    return true;
  }
  if (code === 'KeyD') {
    moveSelectCursor(world, 0, 1);
    return true;
  }
  if (code === 'KeyF') {
    confirmSelect(world, 0);
    if (bothLocked(world)) {
      startMatch(world);
      paused = false;
    }
    return true;
  }
  if (code === 'ArrowLeft') {
    moveSelectCursor(world, 1, -1);
    return true;
  }
  if (code === 'ArrowRight') {
    moveSelectCursor(world, 1, 1);
    return true;
  }
  if (code === 'Comma') {
    confirmSelect(world, 1);
    if (bothLocked(world)) {
      startMatch(world);
      paused = false;
    }
    return true;
  }
  return false;
}
attachKeyboard(input, onSystemKey, onSelectKey);

// Mouse: a click on the title starts the fight, a click on the end screen
// starts a rematch, and during a fight the on-screen buttons drive P1 —
// the same held/buffer input the keys feed, so the mouse is a real control,
// not just a menu click. One entry per pointer, so two buttons can be held
// at once (e.g. block with one finger, jab with another).
const mousePointers = new Map(); // pointerId -> action

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (CONFIG.WIDTH / rect.width),
    y: (e.clientY - rect.top) * (CONFIG.HEIGHT / rect.height),
  };
}

function onPointerDown(e) {
  ensureAudio(audio);
  startMusic(audio);
  if (world.phase === 'title') {
    world.phase = 'select';
    world.phaseFrame = 0;
    return;
  }
  if (world.phase === 'select') {
    const pos = canvasPos(e);
    clickSelect(world, pos.x, pos.y);
    if (bothLocked(world)) {
      startMatch(world);
      paused = false;
    }
    return;
  }
  if (world.phase === 'matchEnd') {
    startMatch(world);
    paused = false;
    return;
  }
  const pos = canvasPos(e);
  const btn = hitMouseButton(pos.x, pos.y);
  if (!btn) return;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // Pointer capture is a nicety; the button still works without it.
  }
  feedMouseAction(input, 0, btn.action, true);
  mousePointers.set(e.pointerId, btn.action);
}

function onPointerUp(e) {
  const action = mousePointers.get(e.pointerId);
  if (!action) return;
  feedMouseAction(input, 0, action, false);
  mousePointers.delete(e.pointerId);
}

canvas.addEventListener('pointerdown', onPointerDown);
canvas.addEventListener('pointerup', onPointerUp);
canvas.addEventListener('pointercancel', onPointerUp);

// Staged screenshot or self-test, driven by the URL.
const params = new URLSearchParams(window.location.search);
if (params.get('selftest') === '1') {
  const result = runSelfTest(world, input);
  window.__testResult = result;
  window.__shotReady = true;
} else {
  shotName = applyShot(world, input);
}

let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;

function tick(now) {
  requestAnimationFrame(tick);
  frame += 1;
  if (shotName) {
    // Frozen scene: keep painting it so the canvas holds the staged frame.
    drawGame(ctx, world, frame, false);
    if (!shotReady) {
      shotReady = true;
      window.__shotReady = true;
    }
    return;
  }
  acc += now - last;
  last = now;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    if (!paused) stepWorld(world, input, audio);
    acc -= STEP;
    steps += 1;
  }
  if (steps === 5) acc = 0;
  drawGame(ctx, world, frame, paused);
}

requestAnimationFrame(tick);

// Exposed for debugging and for the parent's play-test.
window.__game = { world, input, audio, CONFIG };
