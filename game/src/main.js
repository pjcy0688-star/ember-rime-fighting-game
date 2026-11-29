// Boot and the fixed 1/60 s loop. Screens: title, fight, paused, match end.
// ?shot=<name> stages a screenshot scene and freezes it; ?selftest=1 plays a
// scripted match headlessly and reports it in window.__testResult.
import { CONFIG } from './config.js';
import { createInput, attachKeyboard } from './input.js';
import { createWorld, startMatch, stepWorld } from './world.js';
import { drawGame } from './render.js';
import { createAudio, ensureAudio, toggleMute } from './audio.js';
import { applyShot, runSelfTest } from './shots.js';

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
  if (code === 'Enter') {
    if (world.phase === 'title' || world.phase === 'matchEnd') {
      startMatch(world);
      paused = false;
    }
  } else if (code === 'KeyP' || code === 'Escape') {
    if (world.phase === 'fight' || world.phase === 'intro' || world.phase === 'roundEnd') {
      paused = !paused;
    }
  } else if (code === 'KeyM') {
    toggleMute(audio);
  }
}
attachKeyboard(input, onSystemKey);
canvas.addEventListener('pointerdown', () => ensureAudio(audio));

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
window.__game = { world, input, CONFIG };
