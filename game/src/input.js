import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_DASH = 8;

const TRACKED = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'ShiftLeft', 'ShiftRight', 'Enter', 'KeyR', 'KeyP', 'Escape',
]);

export function createInput(canvas) {
  const state = {
    left: false, right: false, up: false, down: false,
    fire: false, dash: false,
    mouse: { x: FIELD.width / 2, y: FIELD.height / 2, down: false },
  };
  const pressed = new Set();
  let actions = 0;

  function refresh() {
    state.left = pressed.has('KeyA') || pressed.has('ArrowLeft');
    state.right = pressed.has('KeyD') || pressed.has('ArrowRight');
    state.up = pressed.has('KeyW') || pressed.has('ArrowUp');
    state.down = pressed.has('KeyS') || pressed.has('ArrowDown');
    state.fire = pressed.has('Space') || state.mouse.down;
    state.dash = pressed.has('ShiftLeft') || pressed.has('ShiftRight');
  }

  function keydown(event) {
    if (!TRACKED.has(event.code)) return;
    event.preventDefault();
    if (!event.repeat) {
      if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
      if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
      if (event.code === 'KeyR') actions |= ACTION_RESTART;
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') actions |= ACTION_DASH;
    }
    pressed.add(event.code);
    refresh();
  }

  function keyup(event) {
    if (!TRACKED.has(event.code)) return;
    event.preventDefault();
    pressed.delete(event.code);
    refresh();
  }

  function position(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    state.mouse.x = (event.clientX - rect.left) * FIELD.width / rect.width;
    state.mouse.y = (event.clientY - rect.top) * FIELD.height / rect.height;
  }

  function pointermove(event) {
    position(event);
  }

  function pointerdown(event) {
    if (event.button !== 0) return;
    position(event);
    state.mouse.down = true;
    state.fire = true;
    actions |= ACTION_CONFIRM;
    canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }

  function pointerup(event) {
    if (event.button !== 0) return;
    state.mouse.down = false;
    state.fire = pressed.has('Space');
  }

  function contextmenu(event) {
    event.preventDefault();
  }

  function blur() {
    pressed.clear();
    state.mouse.down = false;
    refresh();
  }

  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', blur);
  canvas.addEventListener('pointermove', pointermove);
  canvas.addEventListener('pointerdown', pointerdown);
  window.addEventListener('pointerup', pointerup);
  canvas.addEventListener('contextmenu', contextmenu);

  return {
    state,
    ACTION_CONFIRM,
    ACTION_PAUSE,
    ACTION_RESTART,
    ACTION_DASH,
    takeActions() {
      const value = actions;
      actions = 0;
      return value;
    },
    destroy() {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', blur);
      canvas.removeEventListener('pointermove', pointermove);
      canvas.removeEventListener('pointerdown', pointerdown);
      window.removeEventListener('pointerup', pointerup);
      canvas.removeEventListener('contextmenu', contextmenu);
    },
  };
}
