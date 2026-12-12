// input-controls.js — keyboard and mouse, translated into plain actions for the
// main loop: hold a direction to walk, click a corridor to stroll there along the
// real maze route, Space/E to cut, P/Esc pause, R restart, M mute, Enter to
// confirm whatever the current screen is offering.

const KEY_DIRECTIONS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
};

export function attachInputControls(canvas, toLogicalPoint, actions) {
  const heldKeys = new Set();

  function refreshHeldDirection() {
    // The most recently pressed direction wins; releasing falls back to any
    // other direction still held, so cornering feels like a real maze game.
    const held = [...heldKeys];
    actions.holdDirection(held.length > 0 ? held[held.length - 1] : null);
  }

  window.addEventListener('keydown', (event) => {
    actions.firstInteraction();
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) {
      event.preventDefault();
      if (!heldKeys.has(direction)) {
        heldKeys.delete(direction);
        heldKeys.add(direction);
        refreshHeldDirection();
      }
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'KeyE') {
      event.preventDefault();
      actions.cutHedge();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions.togglePause();
    } else if (event.code === 'KeyR') {
      actions.restart();
    } else if (event.code === 'KeyM') {
      actions.toggleMute();
    } else if (event.code === 'Enter') {
      actions.confirm();
    } else if (/^Digit[1-5]$/.test(event.code)) {
      actions.selectLevel(Number(event.code.slice(5)) - 1);
    }
  });

  window.addEventListener('keyup', (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (direction && heldKeys.delete(direction)) refreshHeldDirection();
  });

  window.addEventListener('blur', () => {
    heldKeys.clear();
    refreshHeldDirection();
  });

  canvas.addEventListener('pointerdown', (event) => {
    actions.firstInteraction();
    const point = toLogicalPoint(event.clientX, event.clientY);
    actions.pointerDown(point.x, point.y);
  });
}
