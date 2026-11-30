// Keyboard + mouse input. WASD/arrows move, E gathers, Space/click swings the
// lantern, F refuels the lamp, Q eats, 1/2/3 craft, P pauses, Enter starts.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    left: false, right: false, up: false, down: false,
    gatherPressed: false, swingPressed: false, refuelPressed: false,
    eatPressed: false, craftPressed: null, pausePressed: false,
    startPressed: false, restartPressed: false,
    mouse: { x: 0, y: 0, down: false },
  };
  const codeOf = (e) => e.code;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    sync();
    if (e.code === 'KeyE') state.gatherPressed = true;
    if (e.code === 'Space') state.swingPressed = true;
    if (e.code === 'KeyF') state.refuelPressed = true;
    if (e.code === 'KeyQ') state.eatPressed = true;
    if (e.code === 'Digit1') state.craftPressed = 'meal';
    if (e.code === 'Digit2') state.craftPressed = 'breakwater';
    if (e.code === 'Digit3') state.craftPressed = 'signal';
    if (e.code === 'KeyP') state.pausePressed = true;
    if (e.code === 'Enter') state.startPressed = true;
    if (e.code === 'KeyR') state.restartPressed = true;
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); sync(); });
  function sync() {
    state.left = keys.has('KeyA') || keys.has('ArrowLeft');
    state.right = keys.has('KeyD') || keys.has('ArrowRight');
    state.up = keys.has('KeyW') || keys.has('ArrowUp');
    state.down = keys.has('KeyS') || keys.has('ArrowDown');
  }
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    state.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    state.mouse.down = true;
    const r = canvas.getBoundingClientRect();
    state.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    state.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    state.swingPressed = true;
  });
  canvas.addEventListener('mouseup', () => { state.mouse.down = false; });
  return state;
}

/** Clear the one-shot presses after each frame has read them. */
export function clearPresses(input) {
  input.gatherPressed = false;
  input.swingPressed = false;
  input.refuelPressed = false;
  input.eatPressed = false;
  input.craftPressed = null;
  input.pausePressed = false;
  input.startPressed = false;
  input.restartPressed = false;
}
