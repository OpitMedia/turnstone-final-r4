export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = {};
    this.mouse = { dx: 0, dy: 0, buttons: 0 };
    this.locked = false;
    this._onClick = () => { canvas.requestPointerLock(); };
    canvas.addEventListener('click', this._onClick);

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
    });

    document.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'Escape') {
        // Allow escape to unlock
      }
    });
    document.addEventListener('keyup', (e) => { this.keys[e.code] = false; });

    document.addEventListener('mousemove', (e) => {
      if (this.locked) {
        this.mouse.dx += e.movementX;
        this.mouse.dy += e.movementY;
      }
    });

    document.addEventListener('mousedown', (e) => {
      if (this.locked) this.mouse.buttons |= (1 << e.button);
    });
    document.addEventListener('mouseup', (e) => {
      this.mouse.buttons &= ~(1 << e.button);
    });
  }

  isDown(code) { return !!this.keys[code]; }
  consumeMouse() {
    const dx = this.mouse.dx, dy = this.mouse.dy;
    this.mouse.dx = 0; this.mouse.dy = 0;
    return { dx, dy };
  }
  isMouseButtonDown(btn) { return (this.mouse.buttons & (1 << btn)) !== 0; }

  dispose() {
    this.canvas.removeEventListener('click', this._onClick);
  }
}