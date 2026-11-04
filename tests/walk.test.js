import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walkPose, smoothFacing } from '../src/walk.js';

test('Walking swings opposite limbs, and standing or reduced motion is still', () => {
  const pose = walkPose(Math.PI / 22, true, false);
  assert.ok(pose.leftLeg > 0);
  assert.equal(pose.leftLeg, -pose.rightLeg);
  assert.equal(pose.leftArm, -pose.leftLeg * .65);
  assert.equal(walkPose(2, true, true).leftLeg, 0);
});

test('Cartoon steps bend alternating knees and add bounded bounce and body sway', () => {
  const poses = Array.from({ length: 120 }, (_, i) => walkPose(i / 60, true, false));
  assert.ok(poses.some(p => p.leftKnee > .5));
  assert.ok(poses.some(p => p.rightKnee > .5));
  assert.ok(poses.some(p => p.bob > .01));
  assert.ok(poses.some(p => p.roll < 0) && poses.some(p => p.roll > 0));
  for (const p of poses) {
    assert.ok(p.bob >= 0 && p.bob <= .045);
    assert.ok(p.stretch >= .96 && p.stretch <= 1.04);
    assert.ok(Math.abs(p.roll) <= .07);
    assert.ok(Object.values(p).every(Number.isFinite));
  }
});

test('Standing breathes gently; carrying steadies the arms while the legs keep walking', () => {
  assert.notEqual(walkPose(0, false, false).stretch, walkPose(1, false, false).stretch);
  const carrying = walkPose(.3, true, false, true);
  assert.ok(carrying.leftArm < -.6 && carrying.rightArm < -.6);
  assert.ok(carrying.leftElbow < -.15 && carrying.rightElbow < -.15);
  assert.notEqual(carrying.leftLeg, 0);
});

test('Reduced motion disables idle, bounce, sway, stretch and blinking', () => {
  const first = walkPose(0, false, true);
  assert.deepEqual(first, walkPose(20, true, true));
  assert.equal(first.bob, 0);
  assert.equal(first.roll, 0);
  assert.equal(first.stretch, 1);
  assert.equal(first.blink, 1);
});

test('Turning eases along the short arc across the angle wrap and is frame-rate independent', () => {
  const start = Math.PI - .05, target = -Math.PI + .05;
  const next = smoothFacing(start, target, 1 / 60);
  assert.ok(next > start && next < Math.PI + .05);
  let at30 = 0, at60 = 0;
  for (let i = 0; i < 30; i++) at30 = smoothFacing(at30, Math.PI / 2, 1 / 30);
  for (let i = 0; i < 60; i++) at60 = smoothFacing(at60, Math.PI / 2, 1 / 60);
  assert.ok(Math.abs(at30 - at60) < 1e-8);
  assert.ok(at60 < Math.PI / 2 && at60 > 1.5);
});
