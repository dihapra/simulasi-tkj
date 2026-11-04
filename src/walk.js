export function smoothFacing(current, target, dt) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + difference * (1 - Math.exp(-dt * 12));
}

export function walkPose(time, walking, reducedMotion, carrying = false) {
  const phase = time * 9.5;
  const step = Math.sin(phase);
  const active = walking && !reducedMotion;
  const swing = active ? step * .52 : 0;
  const breathe = reducedMotion ? 0 : Math.sin(time * 2.4);
  const bob = active ? (1 - Math.cos(phase * 2)) * .016 : 0;
  const blink = reducedMotion ? 1 : 1 - .94 * Math.exp(-1 * (((time % 4.4) - 4.08) / .075) ** 2);
  return {
    leftLeg: swing, rightLeg: -swing,
    leftArm: carrying ? -.92 : -swing * .65,
    rightArm: carrying ? -.92 : swing * .65,
    leftElbow: carrying ? -.5 : reducedMotion ? 0 : -.16 - Math.max(0, -step) * (active ? .32 : 0),
    rightElbow: carrying ? -.5 : reducedMotion ? 0 : -.16 - Math.max(0, step) * (active ? .32 : 0),
    leftKnee: active ? .08 + Math.max(0, step) * .85 : 0,
    rightKnee: active ? .08 + Math.max(0, -step) * .85 : 0,
    leftFoot: active ? -.12 - Math.max(0, step) * .24 : 0,
    rightFoot: active ? -.12 - Math.max(0, -step) * .24 : 0,
    bob, roll: active ? step * (carrying ? .02 : .045) : 0,
    lean: active ? (carrying ? -.035 : -.055) : 0,
    stretch: active ? 1 + Math.cos(phase * 2) * .018 : 1 + breathe * .004,
    headTurn: reducedMotion ? 0 : Math.sin(time * 1.3) * (active ? .025 : .055),
    headTilt: active ? -step * .022 : breathe * .012,
    blink,
  };
}
