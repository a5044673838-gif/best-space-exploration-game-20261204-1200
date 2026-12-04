// Starfall Salvage: keyboard and mouse input. The game reads a plain object
// each frame ({ tx, ty, scan, harvest, dock, pressed }) so the simulation
// never touches the DOM, and the screenshot autopilot can drive the same shape.
export function createInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, worldX: 0, worldY: 0 },
    pressed: new Set(), // keys pressed since the last frame was read
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.clicked = true;
  });
}

/** Read the frame's thrust vector and edge-triggered actions from the input state. */
export function readFrame(input) {
  const k = input.keys;
  let tx = 0;
  let ty = 0;
  if (k.has('ArrowLeft') || k.has('KeyA')) tx -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) tx += 1;
  if (k.has('ArrowUp') || k.has('KeyW')) ty -= 1;
  if (k.has('ArrowDown') || k.has('KeyS')) ty += 1;
  const frame = {
    tx,
    ty,
    scan: input.pressed.has('Space'),
    harvest: k.has('KeyH'),
    dock: input.pressed.has('KeyF'),
    pause: input.pressed.has('KeyP'),
    restart: input.pressed.has('KeyR'),
    start: input.pressed.has('Enter') || input.pressed.has('Space'),
    clicked: input.mouse.clicked,
    mouseX: input.mouse.x,
    mouseY: input.mouse.y,
  };
  input.pressed.clear();
  input.mouse.clicked = false;
  return frame;
}
