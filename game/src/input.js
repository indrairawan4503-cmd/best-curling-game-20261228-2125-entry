// input.js — keyboard and mouse: aim, weight, turn, delivery and sweeping.
// One job: translate hands into handler calls; it owns no game state.

/**
 * handlers: aimAt(x, y), nudgeAim(da), nudgeWeight(dw), setSpin(spin),
 * deliver(), setSweeping(on), restart(), toggleHelp(), confirm()
 */
export function attachInput(canvas, handlers) {
  let mouseDown = false;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event);
    handlers.aimAt(point.x, point.y);
  });

  canvas.addEventListener('mousedown', (event) => {
    mouseDown = true;
    const point = canvasPoint(event);
    handlers.press(point.x, point.y);
  });
  window.addEventListener('mouseup', () => {
    if (mouseDown) handlers.release();
    mouseDown = false;
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    handlers.nudgeWeight(event.deltaY < 0 ? 2 : -2);
  }, { passive: false });

  const held = new Set();
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) { held.add(key); return; }
    held.add(key);
    if (key === 'q') handlers.setSpin(-1);
    else if (key === 'e') handlers.setSpin(1);
    else if (key === 'z') handlers.setSpin(0);
    else if (key === 'r') handlers.restart();
    else if (key === 'h') handlers.toggleHelp();
    else if (key === 'enter') handlers.confirm();
    else if (key === ' ') handlers.press(0, 0);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    held.delete(key);
    if (key === ' ') handlers.release();
  });

  // Smooth held-key aiming, polled once per frame by the main loop.
  return {
    pollHeldKeys() {
      if (held.has('a') || held.has('arrowleft')) handlers.nudgeAim(-0.0016);
      if (held.has('d') || held.has('arrowright')) handlers.nudgeAim(0.0016);
      if (held.has('w') || held.has('arrowup')) handlers.nudgeWeight(0.45);
      if (held.has('s') || held.has('arrowdown')) handlers.nudgeWeight(-0.45);
    },
  };
}
