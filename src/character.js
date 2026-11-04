import * as THREE from 'three';

// The navigation root stays on the floor. Bounce and squash affect only visuals.
export function createCharacterRig(root) {
  const parts = [...root.children];
  const visual = new THREE.Group(); visual.name = `${root.name}_Visual`;
  root.add(visual); root.updateWorldMatrix(true, true);
  for (const part of parts) visual.attach(part);
  const positions = root.userData.animation_joint_positions_gltf;
  const joints = {};
  const makeJoint = (name, parentName) => {
    const parent = joints[parentName] ?? visual;
    const joint = new THREE.Group(); joint.name = `${root.name}_${name}_Pivot`;
    joint.position.fromArray(positions[name]);
    if (parentName) joint.position.sub(new THREE.Vector3().fromArray(positions[parentName]));
    parent.add(joint); joints[name] = joint;
  };
  makeJoint('head');
  for (const side of ['left', 'right']) {
    makeJoint(`${side}Leg`); makeJoint(`${side}Knee`, `${side}Leg`); makeJoint(`${side}Foot`, `${side}Knee`);
    makeJoint(`${side}Arm`); makeJoint(`${side}Elbow`, `${side}Arm`);
  }
  visual.updateWorldMatrix(true, true);
  for (const part of parts) {
    const target = joints[part.userData.motion_group];
    if (target) target.attach(part);
  }
  return { visual, joints, eyes: parts.filter(p => p.userData.blink).map(object => ({ object, scaleY: object.scale.y })) };
}

export function animateCharacter(rig, pose, dt) {
  const ease = 1 - Math.exp(-dt * 14);
  const mix = (a, b) => THREE.MathUtils.lerp(a, b, ease);
  for (const [name, joint] of Object.entries(rig.joints)) {
    if (name === 'head') {
      joint.rotation.y = mix(joint.rotation.y, pose.headTurn);
      joint.rotation.z = mix(joint.rotation.z, pose.headTilt);
    } else joint.rotation.x = mix(joint.rotation.x, pose[name]);
  }
  rig.visual.position.y = mix(rig.visual.position.y, pose.bob);
  rig.visual.rotation.z = mix(rig.visual.rotation.z, pose.roll);
  rig.visual.rotation.x = mix(rig.visual.rotation.x, pose.lean);
  const stretch = mix(rig.visual.scale.y, pose.stretch);
  rig.visual.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
  for (const eye of rig.eyes) eye.object.scale.y = eye.scaleY * pose.blink;
}
