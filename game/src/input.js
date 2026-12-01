// Emberfall Vale: keyboard and mouse state. One input object is produced per
// frame; edge-triggered actions (gather, attack, craft, eat) are true only on
// the frame the key or button goes down, so holding a key never repeats them.

const WATCHED_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyE', 'KeyF', 'KeyB', 'KeyR', 'KeyP', 'Escape', 'Enter', 'Space', 'Digit1', 'Digit2', 'Digit3'];

export function createInput(canvas) {
  const input = {
    held: {},
    pressed: {},
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false,
    wheel: 0,
  };
  function markPressed(code) {
    if (!input.held[code]) input.pressed[code] = true;
    input.held[code] = true;
  }
  window.addEventListener('keydown', (event) => {
    if (WATCHED_KEYS.includes(event.code)) {
      event.preventDefault();
      markPressed(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    input.held[event.code] = false;
  });
  window.addEventListener('blur', () => {
    input.held = {};
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    input.mouseDown = true;
    input.clicked = true;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

export function endFrameInput(input) {
  input.pressed = {};
  input.clicked = false;
  input.wheel = 0;
}

export function moveDirection(input) {
  let x = 0;
  let y = 0;
  if (input.held.KeyA || input.held.ArrowLeft) x -= 1;
  if (input.held.KeyD || input.held.ArrowRight) x += 1;
  if (input.held.KeyW || input.held.ArrowUp) y -= 1;
  if (input.held.KeyS || input.held.ArrowDown) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

export function wasPressed(input, code) {
  return Boolean(input.pressed[code]);
}
