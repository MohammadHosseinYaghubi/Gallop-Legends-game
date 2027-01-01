// ============================================================
// input.js — keyboard + touch controls
// ============================================================

export const input = {
  up: false, down: false, left: false, right: false, sprint: false,
  _jumpQueued: false,
  pausePressed: false,
  usingTouch: false,
  enabled: true
};

const keymap = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint'
};

let pauseCallback = null;
export function onPause(cb) { pauseCallback = cb; }

export function initInput() {
  window.addEventListener('keydown', e => {
    if (e.repeat) { if (keymap[e.code]) e.preventDefault(); return; }
    const k = keymap[e.code];
    if (k && input.enabled) { input[k] = true; e.preventDefault(); }
    if (e.code === 'Space' && input.enabled) {
      input._jumpQueued = true;
      e.preventDefault();
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (pauseCallback) pauseCallback();
    }
  });
  window.addEventListener('keyup', e => {
    const k = keymap[e.code];
    if (k) input[k] = false;
  });
  window.addEventListener('blur', () => { input.up = input.down = input.left = input.right = input.sprint = false; });

  // touch buttons
  bindHold('tc-left', 'left');
  bindHold('tc-right', 'right');
  bindHold('tc-gas', 'up');
  bindHold('tc-brake', 'down');
  bindHold('tc-sprint', 'sprint');
  const jumpBtn = document.getElementById('tc-jump');
  if (jumpBtn) {
    jumpBtn.addEventListener('pointerdown', e => { e.preventDefault(); if (!input.enabled) return; input._jumpQueued = true; jumpBtn.classList.add('pressed'); });
    const off = () => jumpBtn.classList.remove('pressed');
    jumpBtn.addEventListener('pointerup', off);
    jumpBtn.addEventListener('pointercancel', off);
    jumpBtn.addEventListener('pointerleave', off);
  }
}

function bindHold(id, key) {
  const b = document.getElementById(id);
  if (!b) return;
  const on = e => { e.preventDefault(); if (!input.enabled) return; input.usingTouch = true; input[key] = true; b.classList.add('pressed'); };
  const off = e => { e.preventDefault(); input[key] = false; b.classList.remove('pressed'); };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off);
  b.addEventListener('pointerleave', off);
  b.addEventListener('contextmenu', e => e.preventDefault());
}

export function consumeJump() {
  if (input._jumpQueued) { input._jumpQueued = false; return true; }
  return false;
}

export function clearInputs() {
  input.up = input.down = input.left = input.right = input.sprint = false;
  input._jumpQueued = false;
}

export function isTouchDevice() {
  return ('ontouchstart' in window) || navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches;
}
