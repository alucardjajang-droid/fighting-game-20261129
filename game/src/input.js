// input.js — keyboard and mouse state for two players.
// Keys are read per tick; `pressed` fires once per physical press.

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false };
    this._onKeyDown = (event) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.down.add(event.code);
    };
    this._onKeyUp = (event) => {
      this.down.delete(event.code);
    };
    this._onMouseDown = (event) => {
      const rect = event.target.getBoundingClientRect();
      const scaleX = 1280 / rect.width;
      const scaleY = 720 / rect.height;
      this.mouse.x = (event.clientX - rect.left) * scaleX;
      this.mouse.y = (event.clientY - rect.top) * scaleY;
      this.mouse.clicked = true;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  attachMouse(canvas) {
    canvas.addEventListener('mousedown', this._onMouseDown);
  }

  held(code) {
    return this.down.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  endTick() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}

// Read one player's buttons from the shared keyboard state.
export function readPlayer(input, keys) {
  return {
    left: input.held(keys.left),
    right: input.held(keys.right),
    jump: input.wasPressed(keys.jump),
    block: input.held(keys.block),
    punch: input.wasPressed(keys.punch),
    kick: input.wasPressed(keys.kick),
    special: input.wasPressed(keys.special),
  };
}
