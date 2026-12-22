// input.js — keyboard + mouse driving. Mouse x steers when held/moved,
// click fires the item; keys always work.
export function makeInput(canvas, hooks) {
  const keys = {};
  const state = { keys, mouseSteer: 0, mouseActive: false };
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) hooks.onKey(e.code);
    keys[e.code] = true;
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseSteer = ((e.clientX - r.left) / r.width) * 2 - 1;
    state.mouseActive = true;
  });
  canvas.addEventListener('mousedown', (e) => { e.preventDefault(); hooks.onClick(); });
  return state;
}

export function readControls(input) {
  const k = input.keys;
  const left = k.ArrowLeft || k.KeyA;
  const right = k.ArrowRight || k.KeyD;
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  if (steer === 0 && input.mouseActive && Math.abs(input.mouseSteer) > 0.12) {
    steer = Math.max(-1, Math.min(1, input.mouseSteer * 1.6));
  }
  return {
    steer,
    throttle: !!(k.ArrowUp || k.KeyW),
    brake: !!(k.ArrowDown || k.KeyS),
    drift: !!(k.ShiftLeft || k.ShiftRight || k.Space),
  };
}
