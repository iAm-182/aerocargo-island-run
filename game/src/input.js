// Keyboard and mouse input. Keys are read as a held set every frame; actions
// (confirm, pause, gear, mission select) are edge-triggered and consumed once.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GEAR = 4;
export const ACTION_MISSION_1 = 8;
export const ACTION_MISSION_2 = 16;
export const ACTION_MISSION_3 = 32;
export const ACTION_RESTART = 64;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyG: ACTION_GEAR,
  Digit1: ACTION_MISSION_1,
  Digit2: ACTION_MISSION_2,
  Digit3: ACTION_MISSION_3,
  KeyR: ACTION_RESTART,
};

/** Pitch/roll stick: arrows or WASD. Positive pitch = nose up. */
export function createInput(target) {
  const held = new Set();
  let queued = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) {
      queued |= action;
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = target.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) / rect.width - 0.5;
    mouseY = (event.clientY - rect.top) / rect.height - 0.5;
  }

  function onMouseDown() {
    mouseDown = true;
    queued |= ACTION_CONFIRM;
  }

  function onMouseUp() {
    mouseDown = false;
  }

  function onBlur() {
    held.clear();
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  target.addEventListener('mousemove', onMouseMove);
  target.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** Stick deflection -1..1 for pitch (up positive) and roll (right positive). */
    stick() {
      let pitch = 0;
      let roll = 0;
      if (held.has('ArrowUp') || held.has('KeyW')) pitch += 1;
      if (held.has('ArrowDown') || held.has('KeyS')) pitch -= 1;
      if (held.has('ArrowLeft') || held.has('KeyA')) roll -= 1;
      if (held.has('ArrowRight') || held.has('KeyD')) roll += 1;
      // Mouse steers gently while held down: drag left/right to bank.
      if (mouseDown) {
        roll += Math.max(-1, Math.min(1, mouseX * 2.4));
        pitch += Math.max(-1, Math.min(1, -mouseY * 2.4));
      }
      return {
        pitch: Math.max(-1, Math.min(1, pitch)),
        roll: Math.max(-1, Math.min(1, roll)),
      };
    },
    /** Throttle trim: Shift up, Control down, or the +/- keys. */
    throttleDelta() {
      let delta = 0;
      if (held.has('ShiftLeft') || held.has('ShiftRight') || held.has('Equal')) delta += 1;
      if (held.has('ControlLeft') || held.has('ControlRight') || held.has('Minus')) delta -= 1;
      return delta;
    },
    /** Edge-triggered actions since the last call; consuming them clears them. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      target.removeEventListener('mousemove', onMouseMove);
      target.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    },
  };
}
