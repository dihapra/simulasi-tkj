const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const KEY_CODES = { w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD', arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight' };

export function sceneInputEnabled(panel, dialogOpen) {
  // The welcome card is informational: it must never trap the player.
  return !dialogOpen && !['inventory', 'complete'].includes(panel);
}

export function bindLabKeyboard(target, controls) {
  const codeFor = event => MOVE_CODES.has(event.code) ? event.code : KEY_CODES[event.key?.toLowerCase()];
  const editing = event => /INPUT|TEXTAREA|SELECT/.test(event.target?.tagName || '') || event.target?.isContentEditable;
  const down = event => {
    const mode = controls.mode();
    if (!controls.ready() || !controls.enabled() || !['lab', 'assembly'].includes(mode) || editing(event)) return;
    const code = codeFor(event);
    if (code) {
      event.preventDefault();
      // Starting the tutorial may rerender its UI. Record the held key afterwards.
      if (mode === 'lab') controls.onMoveStart();
      controls.keys.add(code);
      if (mode === 'lab') controls.stopAutoWalk();
    } else if (mode === 'lab' && (event.code === 'KeyE' || event.key?.toLowerCase() === 'e') && !event.repeat) {
      event.preventDefault(); controls.onInteract();
    }
  };
  const up = event => controls.keys.delete(codeFor(event));
  const blur = () => controls.keys.clear();
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  target.addEventListener('blur', blur);
  return () => {
    target.removeEventListener('keydown', down);
    target.removeEventListener('keyup', up);
    target.removeEventListener('blur', blur);
    controls.keys.clear();
  };
}
