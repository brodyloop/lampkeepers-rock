// Lampkeeper's Rock — the game loop and wiring. One job: own the state, step it,
// and hand it to the renderer. Systems live in their own files.
import { VIEW, DAY_SECONDS } from './config.js';
import { createWorld, updateWorld } from './world.js';
import { createPlayer, updatePlayer } from './player.js';
import { createCreatures, updateCreatures, applySwing } from './creatures.js';
import { createWeather, updateWeather, isNightAt } from './weather.js';
import { tryCraft, tryRefuel, tryEat } from './crafting.js';
import { createInput, clearPresses } from './input.js';
import { render } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const SEED = 20261201;

function createState(seed) {
  const state = {
    seed,
    time: DAY_SECONDS * 0.08, // a morning start, day one
    day: 1,
    screen: 'title',
    paused: false,
    over: false,
    world: createWorld(seed),
    player: createPlayer(),
    creatures: createCreatures(seed),
    weather: createWeather(seed),
    audio: createAudio(),
    inv: { wood: 0, oil: 0, rope: 0, scrap: 0, mussel: 0, meal: 0 },
    lamp: { oil: 60 },
    signal: 0,
    stats: { gathered: 0, repelled: 0, crafted: 0 },
    isNight: false,
    toastText: '',
    toastUntil: 0,
    pickup: null,
    shoreBump: false,
    uiButtons: [],
    cam: { x: 0, y: 0 },
  };
  state.toast = (text, seconds = 2) => {
    state.toastText = text;
    state.toastUntil = state.time + seconds;
  };
  // One fixed step of the simulation. `quiet` skips input so staged scenes
  // (screenshots) play forward without a player at the keys.
  state.step = (dt, input, quiet = false) => {
    state.day = Math.floor(state.time / DAY_SECONDS) + 1;
    state.isNight = isNightAt(state.time);
    updateWorld(state.world, dt);
    updateWeather(state, dt);
    if (state.screen !== 'play' || state.paused) return;
    if (!quiet && input) {
      // A mouse click on a craft button crafts; a click anywhere else, or the
      // Space key, swings the lantern. The button check runs before the swing
      // so one click never does both.
      if (input.swingPressed) {
        const btn = input.mouse.down ? buttonAt(state, input.mouse.x, input.mouse.y) : null;
        if (btn) {
          const msg = tryCraft(state, btn.id);
          if (msg) state.toast(msg, 2.5);
          input.swingPressed = false;
        }
      }
      const swung = updatePlayer(state, input, dt);
      if (swung === 'swing') applySwing(state);
      if (input.gatherPressed) { /* handled inside updatePlayer */ }
      if (input.refuelPressed) {
        const msg = tryRefuel(state);
        if (msg) state.toast(msg, 2.5);
      }
      if (input.eatPressed) {
        const msg = tryEat(state);
        if (msg) state.toast(msg, 2.5);
      }
      if (input.craftPressed) {
        const msg = tryCraft(state, input.craftPressed);
        if (msg) state.toast(msg, 2.5);
      }
      if (input.pausePressed) state.paused = !state.paused;
    } else {
      updatePlayer(state, { left: false, right: false, up: false, down: false }, dt);
    }
    updateCreatures(state, dt);
    if (state.signal >= 100 && state.screen === 'play') {
      state.screen = 'win';
      state.audio.win();
    }
    if (state.player.health <= 0 && state.screen === 'play') {
      state.screen = 'over';
      state.over = true;
    }
    if (state.shoreBump) {
      state.toast('Too deep — the fog eel hunts out there.', 1.6);
      state.shoreBump = false;
    }
  };
  return state;
}

function buttonAt(state, x, y) {
  for (const b of state.uiButtons ?? []) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

function main() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);
  let state = createState(SEED);

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    stageShot(shot, state);
  }

  // Start / restart.
  function checkStart() {
    if (input.startPressed && state.screen === 'title') {
      state.audio.unlock();
      state.screen = 'play';
      state.toast('Gather before dusk — the fog comes at night.', 3.5);
    }
    if (input.restartPressed && (state.screen === 'over' || state.screen === 'win')) {
      state = createState(SEED);
      state.screen = 'play';
      state.audio.unlock();
    }
  }
  canvas.addEventListener('mousedown', () => {
    if (state.screen === 'title') {
      state.audio.unlock();
      state.screen = 'play';
      state.toast('Gather before dusk — the fog comes at night.', 3.5);
    }
  });

  // Exposed for play-testing in a headless browser: the whole live state.
  window.__lampkeeper = { get state() { return state; }, createState, stageShot };

  let last = performance.now();
  let firstFrame = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    checkStart();
    if (state.screen === 'play' && !state.paused) state.time += dt;
    else if (state.screen === 'title') state.time += dt * 0.25; // the title scene breathes
    state.step(dt, input);
    clearPresses(input);
    render(ctx, state);
    if (firstFrame) {
      firstFrame = false;
      window.__ready = true;
      document.title = "Lampkeeper's Rock";
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main();
