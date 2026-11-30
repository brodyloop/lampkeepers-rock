// Sky, sea-weather and the day/night rhythm: what is safe changes with the light.
import { DAY_SECONDS, DAY_END, NIGHT_START, NIGHT_END } from './config.js';
import { makeRng, clamp } from './random.js';

export function createWeather(seed) {
  return {
    rng: makeRng(seed ^ 0x51ab),
    rain: 0, rainTarget: 0, rainTimer: 18,
    fog: 0.15, fogTarget: 0.15,
    storm: false, stormNight: 0,
    beamAngle: 0,
  };
}

/** Fraction of the day (0..1) and whether the sun is down. */
export function dayFraction(time) { return (time / DAY_SECONDS) % 1; }
export function isNightAt(time) {
  const f = dayFraction(time);
  return f >= DAY_END && f < NIGHT_END;
}
export function phaseName(time, day) {
  const f = dayFraction(time);
  if (f < 0.08) return `DAY ${day} — DAWN`;
  if (f < DAY_END) return `DAY ${day} — DAYLIGHT`;
  if (f < NIGHT_START) return `DAY ${day} — DUSK`;
  if (f < NIGHT_END) return `DAY ${day} — NIGHT`;
  return `DAY ${day} — DAWN`;
}

/** How dark the world is: 0 at noon, 1 at midnight. */
export function darknessAt(time) {
  const f = dayFraction(time);
  if (f < DAY_END) return 0.06 + 0.1 * Math.abs(f - 0.27) * 2;
  if (f < NIGHT_START) return 0.06 + ((f - DAY_END) / (NIGHT_START - DAY_END)) * 0.85;
  if (f < NIGHT_END) return 0.91;
  return 0.91 - ((f - NIGHT_END) / (1 - NIGHT_END)) * 0.85;
}

export function updateWeather(state, dt) {
  const w = state.weather;
  const f = dayFraction(state.time);
  const night = f >= DAY_END && f < NIGHT_END;
  // Storm nights from the second night on: heavier rain, thicker fog, more wreckers.
  const stormNight = state.day >= 2 && night;
  if (stormNight !== w.storm) {
    w.storm = stormNight;
    if (stormNight) state.toast('A storm night is coming — the fog will be thick and the wreckers many.', 3);
  }
  // Rain comes in squalls.
  w.rainTimer -= dt;
  if (w.rainTimer <= 0) {
    w.rainTimer = 14 + w.rng() * 26;
    w.rainTarget = w.rng() < (w.storm ? 0.75 : 0.4) ? 0.55 + w.rng() * 0.45 : 0;
  }
  w.rain += (w.rainTarget - w.rain) * Math.min(1, dt * 0.5);
  // Fog thickens after dark and in storms; the lamp beam is what cuts it.
  w.fogTarget = night ? (w.storm ? 0.75 : 0.5) : 0.12;
  w.fog += (w.fogTarget - w.fog) * Math.min(1, dt * 0.4);
  w.beamAngle += dt * 0.55;
}
