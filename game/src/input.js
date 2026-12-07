// Jungle Copa — keyboard and mouse input.
// Keyboard: WASD or arrows to move, Space/J to shoot, K/X to pass,
// Shift to sprint, Enter to kick off, R to restart after full time.
// Mouse: click a menu button, or click on the pitch to pass / shoot
// toward that spot. The game never needs the mouse to be held down.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    // Mouse state, in canvas pixels.
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
    clickX: 0,
    clickY: 0,
    // Edge-triggered actions, consumed once per frame by the game.
    shootPressed: false,
    passPressed: false,
    confirmPressed: false,
    restartPressed: false,
  };

  const KEYMAP = {
    shoot: [' ', 'j', 'J', 'z', 'Z'],
    pass: ['k', 'K', 'x', 'X', 'c', 'C'],
    confirm: ['Enter'],
    restart: ['r', 'R'],
  };

  function isKey(list, key) {
    return list.includes(key);
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(k.length === 1 ? k.toLowerCase() : k);
    if (isKey(KEYMAP.shoot, k)) input.shootPressed = true;
    if (isKey(KEYMAP.pass, k)) input.passPressed = true;
    if (isKey(KEYMAP.confirm, k)) input.confirmPressed = true;
    if (isKey(KEYMAP.restart, k)) input.restartPressed = true;
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key;
    keys.delete(k.length === 1 ? k.toLowerCase() : k);
  });

  window.addEventListener('blur', () => keys.clear());

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * sx,
      y: (e.clientY - rect.top) * sy,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });

  canvas.addEventListener('mousedown', (e) => {
    const p = canvasPos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseClicked = true;
    input.clickX = p.x;
    input.clickY = p.y;
  });

  return input;
}

// Movement vector from the keys currently held, normalised.
export function moveVector(input) {
  let x = 0;
  let y = 0;
  const k = input.keys;
  if (k.has('a') || k.has('ArrowLeft')) x -= 1;
  if (k.has('d') || k.has('ArrowRight')) x += 1;
  if (k.has('w') || k.has('ArrowUp')) y -= 1;
  if (k.has('s') || k.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.hypot(x, y);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

export function sprintHeld(input) {
  return input.keys.has('Shift');
}

// Clear the edge-triggered flags at the end of each frame.
export function consumeEdges(input) {
  input.shootPressed = false;
  input.passPressed = false;
  input.confirmPressed = false;
  input.restartPressed = false;
  input.mouseClicked = false;
}
