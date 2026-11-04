// Presentation follows the active interaction, without changing tutorial progress.
export function cameraShot({ panel, stage, port, focus }) {
  if (panel === 'assembly') return 'assembly';
  if (panel === 'inventory') return 'inventory';
  if (panel === 'network') {
    if (['switch', 'pc-port', 'connection'].includes(focus)) return focus;
    if (stage === 'wire') return port ? 'pc-port' : 'switch';
    if (stage === 'test') return 'connection';
  }
  return 'lab';
}

export const smoothCameraStep = value => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

export function thirdPersonView(player) {
  return { target: { x: player.x, y: player.y + 1.25, z: player.z }, position: { x: player.x + .45, y: player.y + 2.65, z: player.z + 4.2 } };
}

export function followDelta(target, player) {
  return { x: player.x - target.x, y: player.y + 1.25 - target.y, z: player.z - target.z };
}
