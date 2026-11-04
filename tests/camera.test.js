import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameraShot, smoothCameraStep, thirdPersonView, followDelta } from '../src/camera.js';

test('Third-person framing follows the player without changing the camera orbit', () => {
  const view = thirdPersonView({ x: -4, y: 0, z: 2 });
  assert.deepEqual(view.target, { x: -4, y: 1.25, z: 2 });
  assert.ok(view.position.z > view.target.z && view.position.y > view.target.y);
  assert.deepEqual(followDelta({ x: 1, y: 1.25, z: 3 }, { x: 2, y: 0, z: 4 }), { x: 1, y: 0, z: 1 });
});

test('Inventory stays in close-up as items are collected, and returns to lab when closed', () => {
  assert.equal(cameraShot({ panel: 'inventory', stage: 'collect' }), 'inventory');
  assert.equal(cameraShot({ panel: null, stage: 'collect' }), 'lab');
  assert.equal(cameraShot({ panel: null, stage: 'carry' }), 'lab');
  assert.equal(cameraShot({ panel: 'assembly', stage: 'assemble' }), 'assembly');
});
test('Wiring focuses switch first, then the PC port, then the cable for testing', () => {
  assert.equal(cameraShot({ panel: 'network', stage: 'wire', port: null }), 'switch');
  assert.equal(cameraShot({ panel: 'network', stage: 'wire', port: 1 }), 'pc-port');
  assert.equal(cameraShot({ panel: 'network', stage: 'test', port: 1 }), 'connection');
  assert.equal(cameraShot({ panel: 'complete', stage: 'complete', port: 1 }), 'lab');
});
test('Manual switch inspection does not erase the selected port or affect other panels', () => {
  assert.equal(cameraShot({ panel: 'network', stage: 'wire', port: 3, focus: 'switch' }), 'switch');
  assert.equal(cameraShot({ panel: null, stage: 'wire', port: 3, focus: 'switch' }), 'lab');
  assert.equal(cameraShot({ panel: 'network', stage: 'wire', port: null, focus: 'invalid' }), 'switch');
});
test('Camera interpolation is bounded and starts and ends without overshooting', () => {
  assert.equal(smoothCameraStep(-1), 0); assert.equal(smoothCameraStep(0), 0);
  assert.equal(smoothCameraStep(.5), .5); assert.equal(smoothCameraStep(1), 1); assert.equal(smoothCameraStep(2), 1);
  let previous = 0;
  for (let n = 0; n <= 100; n++) { const value = smoothCameraStep(n / 100); assert.ok(value >= previous && value <= 1); previous = value; }
});
