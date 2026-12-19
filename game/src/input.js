// Pilot input for Sky Courier: Ring Run.
// Keyboard arrows or WASD pitch and roll the courier plane, Shift and
// Control work the throttle, and the mouse steers toward its position
// while a held button boosts. The module only reports intentions; the
// flight model decides what the aircraft does with them.

export const ACTION_PAUSE = 'pause';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_DROP = 'drop';
export const ACTION_RESTART = 'restart';

const KEY_BINDINGS = {
  ArrowLeft: 'rollLeft',
  KeyA: 'rollLeft',
  ArrowRight: 'rollRight',
  KeyD: 'rollRight',
  ArrowUp: 'pitchDown',
  KeyW: 'pitchDown',
  ArrowDown: 'pitchUp',
  KeyS: 'pitchUp',
  ShiftLeft: 'throttleUp',
  ShiftRight: 'throttleUp',
  ControlLeft: 'throttleDown',
  ControlRight: 'throttleDown',
  KeyE: 'throttleUp',
  KeyQ: 'throttleDown',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, active: false };
  let usingMouse = false;

  function onKeyDown(event) {
    const binding = KEY_BINDINGS[event.code];
    if (binding) {
      held.add(binding);
      event.preventDefault();
    }
    if (event.repeat) return;
    if (event.code === 'Space') {
      pressed.add(ACTION_DROP);
      pressed.add(ACTION_CONFIRM);
      event.preventDefault();
    }
    if (event.code === 'Enter') pressed.add(ACTION_CONFIRM);
    if (event.code === 'KeyP' || event.code === 'Escape') pressed.add(ACTION_PAUSE);
    if (event.code === 'KeyR') pressed.add(ACTION_RESTART);
    if (binding) usingMouse = false;
  }

  function onKeyUp(event) {
    const binding = KEY_BINDINGS[event.code];
    if (binding) held.delete(binding);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
    usingMouse = true;
  }

  function onMouseDown(event) {
    mouse.down = true;
    pressed.add(ACTION_CONFIRM);
    event.preventDefault();
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function onTouchMove(event) {
    const touch = event.touches[0];
    if (!touch) return;
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((touch.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((touch.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
    usingMouse = true;
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchstart', onTouchMove, { passive: false });

  function readControls() {
    let roll = 0;
    let pitch = 0;
    let throttle = 0;
    if (held.has('rollLeft')) roll -= 1;
    if (held.has('rollRight')) roll += 1;
    if (held.has('pitchUp')) pitch += 1;
    if (held.has('pitchDown')) pitch -= 1;
    if (held.has('throttleUp')) throttle += 1;
    if (held.has('throttleDown')) throttle -= 1;
    if (usingMouse && mouse.active && roll === 0 && pitch === 0) {
      roll = Math.max(-1, Math.min(1, mouse.x * 1.6));
      pitch = Math.max(-1, Math.min(1, -mouse.y * 1.4));
    }
    return { roll, pitch, throttle, boost: mouse.down, usingMouse };
  }

  function takeAction(action) {
    if (!pressed.has(action)) return false;
    pressed.delete(action);
    return true;
  }

  function clearActions() {
    pressed.clear();
  }

  return { readControls, takeAction, clearActions, mouse };
}

export function emptyControls() {
  return { roll: 0, pitch: 0, throttle: 0, boost: false, usingMouse: false };
}
