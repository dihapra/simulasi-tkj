import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCharacterRig, animateCharacter } from '../src/character.js';
import { walkPose } from '../src/walk.js';

test('Exported cartoon characters retain their parts when articulated and have separate bending joints', async () => {
  const bytes = await readFile(new URL('../assets/it-lab/lab_environment.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  for (const name of ['Character_IT', 'NPC_lab']) {
    const root = scene.getObjectByName(name);
    assert.equal(root.userData.design_version, 3);
    scene.updateMatrixWorld(true);
    const before = new Map(root.children.map(part => [part, part.matrixWorld.clone()]));
    const rig = createCharacterRig(root);
    scene.updateMatrixWorld(true);
    for (const [part, matrix] of before) {
      assert.ok(part.matrixWorld.elements.every((value, i) => Math.abs(value - matrix.elements[i]) < 1e-5), part.name);
    }
    for (const side of ['left', 'right']) {
      assert.equal(rig.joints[`${side}Knee`].parent, rig.joints[`${side}Leg`]);
      assert.equal(rig.joints[`${side}Foot`].parent, rig.joints[`${side}Knee`]);
      assert.equal(rig.joints[`${side}Elbow`].parent, rig.joints[`${side}Arm`]);
      assert.ok(rig.joints[`${side}Elbow`].children.some(o => o.isMesh));
    }
    assert.ok(rig.eyes.length >= 6);
    for (let i = 0; i < 120; i++) {
      animateCharacter(rig, walkPose(i / 60, true, false, i > 60), 1 / 60);
      scene.updateMatrixWorld(true);
      root.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite), o.name));
    }
    const reduced = walkPose(0, false, true);
    animateCharacter(rig, reduced, 2);
    assert.ok(Math.abs(rig.visual.position.y) < 1e-6);
    assert.ok(Math.abs(rig.visual.scale.y - 1) < 1e-6);
  }
});
