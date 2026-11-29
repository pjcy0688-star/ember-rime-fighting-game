// Keyboard input for two players on one keyboard.
// Held keys steer movement and blocking; attack presses go into a short buffer so a
// move pressed slightly early still comes out. Works headless: feed() drives it from
// scripts and tests, attachKeyboard() wires the real keys in a browser.
import { CONFIG } from './config.js';

export const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  jab: 'KeyF',
  sweep: 'KeyG',
  heavy: 'KeyH',
  special: 'KeyT',
};

export const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  jab: 'Comma',
  sweep: 'Period',
  heavy: 'Slash',
  special: 'Quote',
};

const CODE_TO_ACTION = new Map();
for (const [player, map] of [[0, P1_KEYS], [1, P2_KEYS]]) {
  for (const [action, code] of Object.entries(map)) {
    CODE_TO_ACTION.set(code, { player, action });
  }
}

export const MOVE_ACTIONS = new Set(['jab', 'sweep', 'heavy', 'special']);
export const HELD_ACTIONS = new Set(['left', 'right', 'jump', 'block']);

export function createInput() {
  return {
    // held[player] = Set of held action names
    held: [new Set(), new Set()],
    // buffer of { player, action, frame } for one-shot moves
    buffer: [],
    frame: 0,
    // one-shot jump presses (jump is edge-triggered, not held)
    jumpQueued: [false, false],
  };
}

// Feed one key event in. down=true on keydown, false on keyup.
export function feedKey(input, code, down) {
  const hit = CODE_TO_ACTION.get(code);
  if (!hit) return false;
  const { player, action } = hit;
  if (MOVE_ACTIONS.has(action)) {
    if (down) {
      input.buffer.push({ player, action, frame: input.frame });
    }
    return true;
  }
  if (action === 'jump') {
    if (down && !input.held[player].has('jump')) input.jumpQueued[player] = true;
    if (down) input.held[player].add('jump');
    else input.held[player].delete('jump');
    return true;
  }
  if (down) input.held[player].add(action);
  else input.held[player].delete(action);
  return true;
}

// Advance one frame: expire old buffered moves.
export function stepInput(input) {
  input.frame += 1;
  const cutoff = input.frame - CONFIG.INPUT_BUFFER_FRAMES;
  while (input.buffer.length > 0 && input.buffer[0].frame < cutoff) {
    input.buffer.shift();
  }
}

// Take the oldest buffered move for a player, or null.
export function consumeBufferedMove(input, player) {
  const i = input.buffer.findIndex((b) => b.player === player);
  if (i === -1) return null;
  return input.buffer.splice(i, 1)[0].action;
}

// Throw: jab + sweep pressed together (within 2 frames) by one player.
// Consumes both buffered presses and returns 'throw'; leaves the buffer
// untouched when the two were not pressed together.
export function consumeThrow(input, player) {
  const jab = input.buffer.findIndex((b) => b.player === player && b.action === 'jab');
  const sweep = input.buffer.findIndex((b) => b.player === player && b.action === 'sweep');
  if (jab === -1 || sweep === -1) return null;
  if (Math.abs(input.buffer[jab].frame - input.buffer[sweep].frame) > 2) return null;
  const later = Math.max(jab, sweep);
  const earlier = Math.min(jab, sweep);
  input.buffer.splice(later, 1);
  input.buffer.splice(earlier, 1);
  return 'throw';
}

export function isHeld(input, player, action) {
  return input.held[player].has(action);
}

export function consumeJump(input, player) {
  const q = input.jumpQueued[player];
  input.jumpQueued[player] = false;
  return q;
}

// Wire real keyboard events in a browser. Returns a detach function.
export function attachKeyboard(input, onSystemKey) {
  if (typeof window === 'undefined') return () => {};
  const down = (e) => {
    if (e.repeat) return;
    if (feedKey(input, e.code, true)) e.preventDefault();
    else if (onSystemKey) onSystemKey(e.code, true);
  };
  const up = (e) => {
    if (feedKey(input, e.code, false)) e.preventDefault();
    else if (onSystemKey) onSystemKey(e.code, false);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}
