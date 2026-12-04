// LUMEN DRIFT — input.js
// One job: keyboard and mouse, turned into one plain state object.
// The world reads keys; the render layer reads the mouse for the reticle.
// Edge presses (justPressed) are consumed once per frame by main.js.

export function createInput(canvas) {
  const input = {
    keys: {},
    pressed: {},
    mouseX: null, mouseY: null, mouseDown: false,
    mouseScreenX: 0, mouseScreenY: 0,
    // Canvas pixels per CSS pixel; main.js refreshes these every frame
    // from getBoundingClientRect so mouse aim stays exact at any size.
    scaleX: 1, scaleY: 1,
  };
  const down = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!input.keys[k]) input.pressed[k] = true;
    input.keys[k] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  };
  const up = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    input.keys[k] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => { input.keys = {}; input.mouseDown = false; });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseScreenX = e.clientX - rect.left;
    input.mouseScreenY = e.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) input.mouseDown = true;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

// True once for the frame the key went down; main.js clears it each tick.
export function wasPressed(input, key) {
  return !!input.pressed[key];
}

export function endFrame(input) {
  input.pressed = {};
}

// The movement state the simulation reads, in world coordinates.
// cam converts screen pixels to world pixels; pass null to skip the mouse.
export function readControls(input, cam) {
  const k = input.keys;
  let mouseX = null;
  let mouseY = null;
  if (cam) {
    // mouseScreenX/Y arrive in CSS pixels; scale them to canvas pixels,
    // then into world space through the camera's top-left corner.
    mouseX = cam.x + (input.mouseScreenX * input.scaleX) / cam.scale;
    mouseY = cam.y + (input.mouseScreenY * input.scaleY) / cam.scale;
  }
  return {
    up: !!(k.w || k.ArrowUp),
    down: !!(k.s || k.ArrowDown),
    left: !!(k.a || k.ArrowLeft),
    right: !!(k.d || k.ArrowRight),
    brake: !!(k[' '] || k.Shift),
    scan: !!k.e,
    mouseX, mouseY, mouseDown: input.mouseDown,
  };
}
