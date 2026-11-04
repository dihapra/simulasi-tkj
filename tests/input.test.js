import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindLabKeyboard, sceneInputEnabled } from '../src/input.js';

function key(target, type, code, text) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, { code, key: text }); target.dispatchEvent(event); return event;
}
function setup(panel = 'intro') {
  const target = new EventTarget(), keys = new Set();
  const state = { panel, starts: 0, walking: true, dialog: false };
  bindLabKeyboard(target, {
    keys, ready: () => true, enabled: () => sceneInputEnabled(state.panel, state.dialog), mode: () => 'lab',
    onMoveStart() { if (state.panel === 'intro') { state.panel = null; state.starts++; keys.clear(); } },
    stopAutoWalk() { state.walking = false; }, onInteract() {},
  });
  return { target, keys, state };
}
test('W on the welcome screen starts practice and remains held after the UI changes', () => {
  const { target, keys, state } = setup();
  const event = key(target, 'keydown', 'KeyW', 'w');
  assert.equal(event.defaultPrevented, true);
  assert.equal(state.starts, 1); assert.equal(state.panel, null);
  assert.equal(keys.has('KeyW'), true); assert.equal(state.walking, false);
  key(target, 'keyup', 'KeyW', 'w'); assert.equal(keys.size, 0);
});
test('Arrow keys and key-only keyboard events also move the player', () => {
  const { target, keys } = setup();
  key(target, 'keydown', 'ArrowRight', 'ArrowRight'); assert.equal(keys.has('ArrowRight'), true);
  key(target, 'keyup', 'ArrowRight', 'ArrowRight');
  key(target, 'keydown', 'Unidentified', 'W'); assert.equal(keys.has('KeyW'), true);
  target.dispatchEvent(new Event('blur')); assert.equal(keys.size, 0);
});
test('Inventory and dialogs pause movement without starting or losing practice', () => {
  const { target, keys, state } = setup('inventory');
  key(target, 'keydown', 'KeyW', 'w'); assert.equal(keys.size, 0);
  state.panel = null; state.dialog = true;
  key(target, 'keydown', 'KeyW', 'w'); assert.equal(keys.size, 0);
  state.dialog = false;
  key(target, 'keydown', 'KeyW', 'w'); assert.equal(keys.has('KeyW'), true);
});
test('Assembly uses WASD for camera movement without moving or starting the player', () => {
  const target = new EventTarget(), keys = new Set(); let playerMoves = 0;
  bindLabKeyboard(target, { keys, ready: () => true, enabled: () => true, mode: () => 'assembly', onMoveStart: () => playerMoves++, stopAutoWalk: () => playerMoves++, onInteract: () => playerMoves++ });
  key(target, 'keydown', 'KeyW', 'w');
  assert.equal(keys.has('KeyW'), true); assert.equal(playerMoves, 0);
  key(target, 'keydown', 'KeyE', 'e'); assert.equal(playerMoves, 0);
  key(target, 'keyup', 'KeyW', 'w'); assert.equal(keys.size, 0);
});
