// Keyboard and mouse controls. Arrow keys / WASD fly, Shift and
// Ctrl work the throttles, mouse drag steers, wheel trims throttle.
export class Input {
  constructor(el) {
    this.keys = new Set();
    this.mousePitch = 0; this.mouseRoll = 0;
    this.mouseDrop = false; this.mouseScoop = false;
    this.wheelThrottle = 0;
    this.pressed = new Set();
    addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code))
        e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    let dragging = false, lx = 0, ly = 0;
    el.addEventListener('pointerdown', e => {
      dragging = true; lx = e.clientX; ly = e.clientY;
      if (e.button === 0) this.mouseDrop = true;
      if (e.button === 2) this.mouseScoop = true;
    });
    addEventListener('pointerup', e => {
      dragging = false;
      if (e.button === 0) this.mouseDrop = false;
      if (e.button === 2) this.mouseScoop = false;
    });
    addEventListener('pointermove', e => {
      if (!dragging) return;
      this.mouseRoll = clampInput(this.mouseRoll + (e.clientX - lx) * 0.004);
      this.mousePitch = clampInput(this.mousePitch + (ly - e.clientY) * 0.004);
      lx = e.clientX; ly = e.clientY;
    });
    el.addEventListener('wheel', e => {
      e.preventDefault();
      this.wheelThrottle += e.deltaY < 0 ? 0.06 : -0.06;
    }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  // One frame of controls for stepFlight.
  read(dt) {
    const k = this.keys;
    let pitch = 0, roll = 0;
    if (k.has('ArrowUp') || k.has('KeyW')) pitch += 1;
    if (k.has('ArrowDown')) pitch -= 1;
    if (k.has('ArrowLeft') || k.has('KeyA')) roll -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) roll += 1;
    pitch = clampInput(pitch + this.mousePitch);
    roll = clampInput(roll + this.mouseRoll);
    this.mousePitch *= Math.pow(0.25, dt);
    this.mouseRoll *= Math.pow(0.25, dt);
    let throttleDelta = this.wheelThrottle / Math.max(dt, 0.001);
    this.wheelThrottle = 0;
    if (k.has('ShiftLeft') || k.has('ShiftRight') || k.has('Equal')) throttleDelta += 0.55;
    if (k.has('ControlLeft') || k.has('ControlRight') || k.has('Minus')) throttleDelta -= 0.55;
    if (k.has('Digit0')) throttleDelta -= 2;
    return {
      pitch, roll, throttleDelta,
      drop: k.has('Space') || k.has('KeyB') || this.mouseDrop,
      scoopHeld: k.has('KeyS') || k.has('KeyF') || this.mouseScoop,
    };
  }
  takePressed(code) {
    const had = this.pressed.has(code);
    this.pressed.delete(code);
    return had;
  }
}
function clampInput(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }
