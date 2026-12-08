// keyboard input with edge detection
const down = new Set(), pressed = new Set();
const ALIAS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'jump', KeyE: 'use', KeyF: 'attack', KeyJ: 'attack', KeyC: 'sneak', ControlLeft: 'sneak', ControlRight: 'sneak', KeyQ: 'equip',
  Tab: 'bag', Escape: 'esc', KeyM: 'map', ShiftLeft: 'run', ShiftRight: 'run',
  Digit1: 'k1', Digit2: 'k2', Digit3: 'k3', Digit4: 'k4', Digit5: 'k5'
};
export const keys = {};
window.addEventListener('keydown', e => {
  if (e.repeat) return;
  const k = ALIAS[e.code] || e.code;
  if (['up', 'down', 'jump', 'bag', 'tab'].includes(k) || k === 'bag') e.preventDefault();
  if (k === 'Tab') e.preventDefault();
  down.add(k); pressed.add(k); keys[k] = true;
});
window.addEventListener('keyup', e => {
  const k = ALIAS[e.code] || e.code;
  down.delete(k); keys[k] = false;
});
window.addEventListener('blur', () => { down.clear(); });
export const isDown = k => down.has(k);
export const wasPressed = k => pressed.has(k);
export function endFrame() { pressed.clear() }
export function clearEdges() { pressed.clear() }
