// Everything the eye sees: the rock, the sea, the lamp beam, the fog, the
// night darkness with its holes of light — and the HUD in the same art.
import { VIEW, WORLD, LIGHTHOUSE, COTTAGE, SIGNAL_SPOT, NODE_KINDS, ITEM_NAMES, ITEM_COLORS, RECIPES } from './config.js';
import { clamp, lerp } from './random.js';
import { lampRadius } from './creatures.js';
import { darknessAt, phaseName } from './weather.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW.width; lightCanvas.height = VIEW.height;

export function cameraFor(state) {
  const p = state.player;
  return {
    x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(8,14,20,0.72)';
  rr(ctx, x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, (w - 4) * clamp(frac, 0, 1));
  if (fw > 0) { rr(ctx, x + 2, y + 2, fw, h - 4, 4); ctx.fill(); }
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 8, y + h / 2 + 0.5);
}

export function render(ctx, state) {
  const cam = cameraFor(state);
  state.cam = cam;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSea(ctx, state, cam);
  drawIsland(ctx, state, cam);
  drawStructures(ctx, state, cam);
  drawNodes(ctx, state, cam);
  drawCreatures(ctx, state, cam);
  drawPlayer(ctx, state, cam);
  drawWeather(ctx, state, cam);
  drawLighting(ctx, state, cam);
  drawHud(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'over') drawEnd(ctx, state, 'THE FOG TAKES THE KEEPER', 'The lamp went dark, and the rock keeps its keeper.');
  if (state.screen === 'win') drawEnd(ctx, state, 'RESCUED', 'The cutter saw your signal fire. The rock lets you go.');
  if (state.paused) {
    ctx.fillStyle = 'rgba(6,10,16,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#f2ead8';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Press P to carry on.', VIEW.width / 2, VIEW.height / 2 + 34);
  }
}

function skyColors(state) {
  const dark = darknessAt(state.time);
  const day = { sea: '#2e6f8e', seaDeep: '#1d4d66', sky: '#a8c8d8' };
  const night = { sea: '#0b1c2c', seaDeep: '#071221', sky: '#0a1420' };
  return {
    sea: mix(day.sea, night.sea, dark), seaDeep: mix(day.seaDeep, night.seaDeep, dark),
    dark,
  };
}
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16); const pb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
  const bl = Math.round(lerp(pa & 255, pb & 255, t));
  return `rgb(${r},${g},${bl})`;
}

function drawSea(ctx, state, cam) {
  const c = skyColors(state);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, c.sea); g.addColorStop(1, c.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Slow swell lines, so the water is never a flat card.
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const y = ((i * 173 + state.time * 12) % (VIEW.height + 120)) - 60;
    ctx.beginPath();
    for (let x = -20; x <= VIEW.width + 20; x += 40) {
      const yy = y + Math.sin(x * 0.01 + i * 1.7 + state.time * 0.6) * 7;
      if (x === -20) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Rain rings on the water.
  if (state.weather.rain > 0.25) {
    ctx.strokeStyle = 'rgba(220,235,245,0.16)';
    for (let i = 0; i < 14; i += 1) {
      const rx = (i * 211 + state.time * 90) % (VIEW.width + 40) - 20;
      const ry = (i * 137 + state.time * 130) % (VIEW.height + 40) - 20;
      const rr2 = 4 + ((state.time * 22 + i * 13) % 14);
      ctx.beginPath(); ctx.ellipse(rx, ry, rr2, rr2 * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

function drawIsland(ctx, state, cam) {
  const w = state.world;
  const cx = WORLD.cx - cam.x; const cy = WORLD.cy - cam.y;
  const dark = darknessAt(state.time);
  // Sand ring, then rock, then the high grey heart of the rock.
  ctx.fillStyle = dark > 0.5 ? '#8a7a5c' : '#c9b083';
  ctx.beginPath(); ctx.ellipse(cx, cy, WORLD.rx + 26, WORLD.ry + 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dark > 0.5 ? '#5d6167' : '#7d838c';
  ctx.beginPath(); ctx.ellipse(cx, cy, WORLD.rx, WORLD.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dark > 0.5 ? '#4c4f55' : '#6a6e75';
  ctx.beginPath(); ctx.ellipse(cx, cy, WORLD.rx * 0.72, WORLD.ry * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  // Tidal flat: pale sand that the sea covers at high tide.
  const flatAlpha = w.tide > 0.55 ? 0.25 : 0.9;
  ctx.fillStyle = `rgba(201,176,131,${flatAlpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy + WORLD.ry * 0.82, WORLD.rx * 0.6, WORLD.ry * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Water over a drowned flat.
  if (w.tide > 0.55) {
    ctx.fillStyle = `rgba(46,111,142,${0.35 + (w.tide - 0.55) * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy + WORLD.ry * 0.82, WORLD.rx * 0.6, WORLD.ry * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Speckles and scrub.
  for (const s of w.speckles) {
    ctx.fillStyle = s.tone > 0.6 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(s.x - cam.x, s.y - cam.y, s.s, s.s * 0.7);
  }
  ctx.fillStyle = dark > 0.5 ? '#3d4a35' : '#5a7048';
  for (const s of w.scrub) {
    ctx.beginPath(); ctx.arc(s.x - cam.x, s.y - cam.y, s.s, 0, Math.PI * 2); ctx.fill();
  }
  // Wreck hulls, broken on the shore.
  for (const wreck of w.wrecks) {
    const x = wreck.x - cam.x; const y = wreck.y - cam.y;
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.5);
    ctx.fillStyle = '#4a3423';
    ctx.fillRect(-34, -10, 68, 20);
    ctx.fillStyle = '#5d422c';
    ctx.fillRect(-30, -14, 60, 6);
    ctx.strokeStyle = '#2c1e12'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-34, -10); ctx.lineTo(-44, 4); ctx.moveTo(34, -10); ctx.lineTo(44, 2); ctx.stroke();
    ctx.restore();
  }
  // Breakwaters: log walls standing in the shallows.
  for (const b of w.breakwaters) {
    ctx.save(); ctx.translate(b.x - cam.x, b.y - cam.y); ctx.rotate(b.angle);
    ctx.fillStyle = '#6b4e2e';
    for (let i = -2; i <= 2; i += 1) ctx.fillRect(i * 16 - 6, -26, 12, 52);
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(-46, -6, 92, 8);
    ctx.restore();
  }
}

function drawStructures(ctx, state, cam) {
  const dark = darknessAt(state.time);
  const lx = LIGHTHOUSE.x - cam.x; const ly = LIGHTHOUSE.y - cam.y;
  // Signal fire: stone ring, and flame while the rescue burns.
  const sx = SIGNAL_SPOT.x - cam.x; const sy = SIGNAL_SPOT.y - cam.y;
  ctx.fillStyle = '#5a5a58';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 16, sy + Math.sin(a) * 10, 5, 0, Math.PI * 2); ctx.fill();
  }
  if (state.signal > 0) {
    const fl = 14 + state.signal * 0.25 + Math.sin(state.time * 9) * 3;
    ctx.fillStyle = '#e86a1e';
    ctx.beginPath(); ctx.moveTo(sx - 9, sy + 4); ctx.quadraticCurveTo(sx, sy - fl, sx + 9, sy + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.moveTo(sx - 5, sy + 4); ctx.quadraticCurveTo(sx, sy - fl * 0.55, sx + 5, sy + 4); ctx.closePath(); ctx.fill();
  }
  // Cottage: stone walls, slate roof, a warm window after dark.
  const cx2 = COTTAGE.x - cam.x; const cy2 = COTTAGE.y - cam.y;
  ctx.fillStyle = '#8d8578';
  ctx.fillRect(cx2 - 34, cy2 - 16, 68, 34);
  ctx.fillStyle = '#4a3f35';
  ctx.beginPath(); ctx.moveTo(cx2 - 40, cy2 - 14); ctx.lineTo(cx2, cy2 - 38); ctx.lineTo(cx2 + 40, cy2 - 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark > 0.5 ? '#f2c14e' : '#2c2620';
  ctx.fillRect(cx2 - 8, cy2 - 6, 16, 14);
  ctx.fillStyle = '#2c2620';
  ctx.fillRect(cx2 + 14, cy2 - 2, 10, 20);
  // The lighthouse: stone tower, red band, lamp room, gallery.
  ctx.fillStyle = '#d8d2c4';
  ctx.beginPath();
  ctx.moveTo(lx - 26, ly + 46); ctx.lineTo(lx - 15, ly - 62); ctx.lineTo(lx + 15, ly - 62); ctx.lineTo(lx + 26, ly + 46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a33b2e';
  ctx.beginPath();
  ctx.moveTo(lx - 19.5, ly - 18); ctx.lineTo(lx - 17, ly - 38); ctx.lineTo(lx + 17, ly - 38); ctx.lineTo(lx + 19.5, ly - 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c2620';
  ctx.fillRect(lx - 24, ly - 74, 48, 6);
  const lampOn = state.lamp.oil > 0 && state.isNight;
  ctx.fillStyle = lampOn ? '#ffe9a0' : '#3a3f45';
  ctx.fillRect(lx - 16, ly - 96, 32, 22);
  ctx.fillStyle = '#2c2620';
  ctx.beginPath(); ctx.moveTo(lx - 20, ly - 96); ctx.lineTo(lx, ly - 108); ctx.lineTo(lx + 20, ly - 96); ctx.closePath(); ctx.fill();
  // The rotating beam, only while the lamp burns at night.
  if (lampOn) {
    const a = state.weather.beamAngle;
    ctx.save();
    ctx.translate(lx, ly - 85);
    ctx.rotate(a);
    const grad = ctx.createLinearGradient(0, 0, 520, 0);
    grad.addColorStop(0, 'rgba(255,233,160,0.34)');
    grad.addColorStop(1, 'rgba(255,233,160,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(520, -64); ctx.lineTo(520, 64); ctx.lineTo(0, 7); ctx.closePath(); ctx.fill();
    ctx.rotate(Math.PI);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(520, -64); ctx.lineTo(520, 64); ctx.lineTo(0, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Lamp-room glow halo.
  if (lampOn) {
    const g = ctx.createRadialGradient(lx, ly - 85, 4, lx, ly - 85, 90);
    g.addColorStop(0, 'rgba(255,233,160,0.5)');
    g.addColorStop(1, 'rgba(255,233,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lx, ly - 85, 90, 0, Math.PI * 2); ctx.fill();
  }
}

function drawNodes(ctx, state, cam) {
  const t = state.time;
  for (const node of state.world.nodes) {
    if (!node.active) continue;
    const x = node.x - cam.x; const y = node.y - cam.y + Math.sin(t * 2 + node.bob) * 2;
    const kind = NODE_KINDS[node.kind];
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(node.x - cam.x, node.y - cam.y + 8, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (node.kind === 'wood') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(0.4);
      ctx.fillStyle = kind.color; ctx.fillRect(-14, -4, 28, 8);
      ctx.fillStyle = '#6b4e2e'; ctx.fillRect(-14, -4, 28, 3);
      ctx.restore();
    } else if (node.kind === 'oil') {
      ctx.fillStyle = kind.color;
      rr(ctx, x - 9, y - 12, 18, 24, 4); ctx.fill();
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x - 9, y - 4, 18, 3);
    } else if (node.kind === 'rope') {
      ctx.strokeStyle = kind.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.stroke();
    } else if (node.kind === 'scrap') {
      ctx.fillStyle = kind.color;
      ctx.beginPath(); ctx.moveTo(x - 10, y + 6); ctx.lineTo(x, y - 10); ctx.lineTo(x + 11, y + 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7d8894';
      ctx.beginPath(); ctx.moveTo(x - 4, y + 6); ctx.lineTo(x + 4, y - 4); ctx.lineTo(x + 10, y + 6); ctx.closePath(); ctx.fill();
    } else if (node.kind === 'mussel') {
      ctx.fillStyle = kind.color;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath(); ctx.ellipse(x - 8 + i * 6, y + (i % 2) * 4 - 2, 5, 7, 0.3 * i, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // A floating "+1" where something was just gathered.
  if (state.pickup && state.time < state.pickup.until) {
    const a = 1 - (state.pickup.until - state.time) / 0.9;
    ctx.fillStyle = `rgba(242,234,216,${1 - a})`;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`+1 ${ITEM_NAMES[state.pickup.kind]}`, state.pickup.x - cam.x, state.pickup.y - cam.y - 18 - a * 22);
  }
}

function drawCreatures(ctx, state, cam) {
  const t = state.time;
  // Gulls: white Vs by day, perched commas on the rocks.
  if (!state.isNight) {
    ctx.strokeStyle = '#f4f6f2'; ctx.lineWidth = 2.4;
    for (const g of state.creatures.gulls) {
      const x = g.x - cam.x; const y = g.y - cam.y;
      if (g.perched) {
        ctx.fillStyle = '#e8e8e2';
        ctx.beginPath(); ctx.ellipse(x, y, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e8b64c';
        ctx.beginPath(); ctx.arc(x + 6, y - 2, 2, 0, Math.PI * 2); ctx.fill();
      } else {
        const flap = Math.sin(g.flap) * 6;
        ctx.beginPath();
        ctx.moveTo(x - 9, y - flap); ctx.quadraticCurveTo(x, y + 3, x + 9, y - flap);
        ctx.stroke();
      }
    }
  }
  // The fog eel: a dark back and two cold eyes, under the water. Its spine
  // carries a cold glow, so it reads in the dark instead of vanishing in it.
  const eel = state.creatures.eel;
  if (eel.visible) {
    const x = eel.x - cam.x; const y = eel.y - cam.y;
    const wave = (tt) => Math.sin(tt * 3) * 4;
    ctx.strokeStyle = '#22444f'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 26, y + wave(t));
    ctx.quadraticCurveTo(x, y - 12 + wave(t + 1), x + 26, y + wave(t + 2));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(127,224,192,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 26, y + wave(t) - 3);
    ctx.quadraticCurveTo(x, y - 15 + wave(t + 1), x + 26, y + wave(t + 2) - 3);
    ctx.stroke();
    ctx.fillStyle = '#9fd8e8';
    ctx.beginPath(); ctx.arc(x + 20, y - 4, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 26, y - 2, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  // Wreckers: pale tide-things, long arms, eyes like drowned lanterns.
  for (const w of state.creatures.wreckers) {
    const x = w.x - cam.x; const y = w.y - cam.y;
    const sway = Math.sin(w.sway) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x, y + 22, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c8d2c4'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 8, y - 2); ctx.lineTo(x - 16 - sway, y + 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 8, y - 2); ctx.lineTo(x + 16 + sway, y + 14); ctx.stroke();
    ctx.fillStyle = '#d7ded2';
    rr(ctx, x - 9, y - 16, 18, 34, 8); ctx.fill();
    ctx.fillStyle = '#c3cec0';
    ctx.beginPath(); ctx.arc(x, y - 22, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7fe0c0';
    ctx.beginPath(); ctx.arc(x - 3, y - 23, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 3, y - 23, 1.8, 0, Math.PI * 2); ctx.fill();
    // Seaweed hair, so they read as tide-things, not people.
    ctx.strokeStyle = '#3d5a44'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 4, y - 28); ctx.quadraticCurveTo(x - 8, y - 36, x - 5, y - 40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 4, y - 28); ctx.quadraticCurveTo(x + 8, y - 36, x + 5, y - 40); ctx.stroke();
  }
}

function drawPlayer(ctx, state, cam) {
  const p = state.player;
  const x = p.x - cam.x; const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(state.time * 11) * 2 : Math.sin(state.time * 2) * 0.8;
  const blink = p.hurtCooldown > 0.6 && Math.floor(state.time * 14) % 2 === 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y + 16, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  if (blink) return; // hurt flash: the keeper flickers
  // Oilskin coat, sou'wester hat, and the hand lantern that never goes out.
  ctx.fillStyle = '#e8c832';
  rr(ctx, x - 9, y - 8 + bob, 18, 22, 7); ctx.fill();
  ctx.fillStyle = '#c9a91f';
  ctx.fillRect(x - 9, y + 6 + bob, 18, 3);
  ctx.fillStyle = '#e8c832';
  ctx.beginPath(); ctx.arc(x, y - 13 + bob, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b89a1a';
  ctx.beginPath(); ctx.ellipse(x, y - 16 + bob, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Lantern in the leading hand, swinging when the keeper swings.
  const swing = p.swingAnim > 0 ? Math.sin((p.swingAnim / 0.35) * Math.PI) * 26 : 0;
  const lx = x + p.dir * (14 + swing); const ly = y + 2 + bob;
  ctx.strokeStyle = '#5a4a1a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + p.dir * 8, y + bob); ctx.lineTo(lx, ly); ctx.stroke();
  ctx.fillStyle = '#ffe9a0';
  ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2); ctx.stroke();
  // A faint personal glow, so the keeper is findable in the dark.
  const g = ctx.createRadialGradient(x, y, 4, x, y, 46);
  g.addColorStop(0, 'rgba(255,233,160,0.20)');
  g.addColorStop(1, 'rgba(255,233,160,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.fill();
}

function drawWeather(ctx, state, cam) {
  // Rain streaks over the whole view.
  const rain = state.weather.rain;
  if (rain > 0.05) {
    ctx.strokeStyle = `rgba(200,220,235,${0.35 * rain})`;
    ctx.lineWidth = 1.4;
    const n = Math.floor(70 * rain);
    for (let i = 0; i < n; i += 1) {
      const x = (i * 97 + state.time * 320) % (VIEW.width + 60) - 30;
      const y = (i * 61 + state.time * 540) % (VIEW.height + 40) - 20;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16); ctx.stroke();
    }
  }
  // Fog banks drift across the rock, thicker at night.
  const fog = state.weather.fog;
  if (fog > 0.05) {
    for (let i = 0; i < 7; i += 1) {
      const fx = ((i * 331 + state.time * (9 + i * 2)) % (VIEW.width + 500)) - 250;
      const fy = (i * 113) % VIEW.height;
      const r = 180 + i * 22;
      const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, r);
      g.addColorStop(0, `rgba(190,200,210,${0.16 * fog + 0.05})`);
      g.addColorStop(1, 'rgba(190,200,210,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(fx, fy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawLighting(ctx, state, cam) {
  const dark = darknessAt(state.time);
  if (dark < 0.12) return;
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, VIEW.width, VIEW.height);
  lctx.fillStyle = `rgba(5,10,20,${dark * 0.88})`;
  lctx.fillRect(0, 0, VIEW.width, VIEW.height);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength) => {
    const g = lctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath(); lctx.arc(x, y, r, 0, Math.PI * 2); lctx.fill();
  };
  // The great lamp's pool of safety.
  const radius = lampRadius(state.lamp);
  if (radius > 0) hole(LIGHTHOUSE.x - cam.x, LIGHTHOUSE.y - cam.y, radius, 0.95);
  // The keeper's hand lantern.
  hole(state.player.x - cam.x, state.player.y - cam.y, 90, 0.75);
  // The cottage window and the signal fire.
  hole(COTTAGE.x - cam.x, COTTAGE.y - cam.y, 70, 0.6);
  if (state.signal > 0) hole(SIGNAL_SPOT.x - cam.x, SIGNAL_SPOT.y - cam.y, 60 + state.signal, 0.8);
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawHud(ctx, state) {
  if (state.screen !== 'play') return;
  const p = state.player;
  ctx.textBaseline = 'middle';
  // Vitals, top left.
  bar(ctx, 16, 14, 250, 22, p.health / 100, p.health > 30 ? '#7fb069' : '#c0392b', 'HEALTH', `${Math.ceil(p.health)}`);
  bar(ctx, 16, 42, 250, 22, p.hunger / 100, p.hunger > 30 ? '#e8a13c' : '#c0392b', 'HUNGER', `${Math.ceil(p.hunger)}`);
  bar(ctx, 16, 70, 250, 22, state.lamp.oil / 100, state.lamp.oil > 25 ? '#f2c14e' : '#c0392b', 'LAMP OIL', `${Math.round(state.lamp.oil)}%`);
  // Time and tide, top centre.
  ctx.fillStyle = 'rgba(8,14,20,0.72)';
  rr(ctx, VIEW.width / 2 - 150, 14, 300, 50, 8); ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(phaseName(state.time, state.day), VIEW.width / 2, 32);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4d8';
  const tideWord = state.world.tide < 0.3 ? 'LOW TIDE — the flat is open' : state.world.tide > 0.7 ? 'HIGH TIDE — the flat is drowned' : 'TIDE TURNING';
  ctx.fillText(tideWord, VIEW.width / 2, 52);
  // Rescue progress, top right.
  bar(ctx, VIEW.width - 266, 14, 250, 22, state.signal / 100, '#7fb3d5', 'SIGNAL', `${state.signal}%`);
  ctx.fillStyle = 'rgba(8,14,20,0.72)';
  rr(ctx, VIEW.width - 266, 42, 250, 22, 5); ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Breakwaters: ${state.world.breakwaters.length}/3`, VIEW.width - 258, 53);
  ctx.textAlign = 'right';
  ctx.fillText(`Wreckers repelled: ${state.stats.repelled}`, VIEW.width - 24, 53);
  // Inventory, bottom left.
  const items = ['wood', 'oil', 'rope', 'scrap', 'mussel', 'meal'];
  const slot = 52; const gap = 6;
  const invW = items.length * (slot + gap) + 10;
  ctx.fillStyle = 'rgba(8,14,20,0.72)';
  rr(ctx, 16, VIEW.height - 78, invW, 62, 8); ctx.fill();
  items.forEach((item, i) => {
    const x = 22 + i * (slot + gap); const y = VIEW.height - 72;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    rr(ctx, x, y, slot, 50, 6); ctx.fill();
    ctx.fillStyle = ITEM_COLORS[item];
    ctx.beginPath(); ctx.arc(x + slot / 2, y + 13, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2ead8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${state.inv[item] ?? 0}`, x + slot / 2, y + 32);
    ctx.font = '8px system-ui, sans-serif';
    ctx.fillStyle = '#c9d4d8';
    ctx.fillText(ITEM_NAMES[item].toUpperCase().slice(0, 7), x + slot / 2, y + 44);
  });
  // Craft buttons, bottom right — clickable, and the keys that drive them.
  const buttons = [
    { id: 'meal', x: VIEW.width - 500, label: '[1] Cook meal', cost: '1 mussel + 1 wood' },
    { id: 'breakwater', x: VIEW.width - 340, label: '[2] Breakwater', cost: '3 wood + 2 rope' },
    { id: 'signal', x: VIEW.width - 180, label: '[3] Signal fire', cost: '4 wood + 2 scrap + 1 oil' },
  ];
  state.uiButtons = [];
  for (const b of buttons) {
    const y = VIEW.height - 72;
    const afford = canAffordRecipe(state, b.id);
    ctx.fillStyle = afford ? 'rgba(232,200,50,0.85)' : 'rgba(120,128,136,0.55)';
    rr(ctx, b.x, y, 152, 50, 6); ctx.fill();
    ctx.fillStyle = afford ? '#1a1408' : '#e8e8e8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + 76, y + 17);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(b.cost, b.x + 76, y + 36);
    state.uiButtons.push({ id: b.id, x: b.x, y, w: 152, h: 50 });
  }
  // Controls reminder, bottom centre.
  ctx.fillStyle = 'rgba(8,14,20,0.6)';
  rr(ctx, VIEW.width / 2 - 235, VIEW.height - 30, 470, 20, 5); ctx.fill();
  ctx.fillStyle = '#d8dee2';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · E gather · Space/click swing lantern · F refuel lamp · Q eat · P pause', VIEW.width / 2, VIEW.height - 20);
  // Toast line.
  if (state.toastUntil > state.time) {
    ctx.fillStyle = 'rgba(8,14,20,0.78)';
    const msg = state.toastText;
    ctx.font = '14px system-ui, sans-serif';
    const w = ctx.measureText(msg).width + 28;
    rr(ctx, VIEW.width / 2 - w / 2, 78, w, 28, 7); ctx.fill();
    ctx.fillStyle = '#f2ead8';
    ctx.textAlign = 'center';
    ctx.fillText(msg, VIEW.width / 2, 92);
  }
  // Low-oil warning, pulsing.
  if (state.isNight && state.lamp.oil < 25 && state.lamp.oil > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 5);
    ctx.fillStyle = `rgba(192,57,43,${0.55 + pulse * 0.4})`;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE LAMP IS RUNNING DRY — PRESS F BY THE LIGHTHOUSE', VIEW.width / 2, 118);
  }
  if (state.isNight && state.lamp.oil <= 0) {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE LAMP IS DARK — THE WRECKERS ARE COMING', VIEW.width / 2, 118);
  }
}

function canAffordRecipe(state, id) {
  const needs = RECIPES[id].needs;
  return Object.entries(needs).every(([item, n]) => (state.inv[item] ?? 0) >= n);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(5,10,18,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText("LAMPKEEPER'S ROCK", VIEW.width / 2, 190);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('Keep the great lamp burning. Mind the fog. Mind the oil.', VIEW.width / 2, 232);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#d8dee2';
  const lines = [
    'Gather driftwood, oil, rope and scrap from the wrecks — at low tide the flat gives mussels.',
    'Burn oil for the lamp (safety), cook mussels (hunger), or feed the signal fire (rescue).',
    'At night the fog brings wreckers. Lamplight holds them back; your lantern swing drives them off.',
    'Build all three breakwaters, feed the signal fire to 100%, and the cutter will come for you.',
    '',
    'WASD / arrows — move      E — gather      Space / click — swing lantern',
    'F — refuel the lamp (by the lighthouse)      Q — eat      1 / 2 / 3 — craft      P — pause',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 292 + i * 26));
  const pulse = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.fillStyle = `rgba(242,193,78,${pulse})`;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to begin', VIEW.width / 2, 520);
}

function drawEnd(ctx, state, title, sub) {
  ctx.fillStyle = 'rgba(5,10,18,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(title, VIEW.width / 2, 280);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(sub, VIEW.width / 2, 322);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#d8dee2';
  ctx.fillText(`Days kept: ${state.day} · Signal: ${state.signal}% · Gathered: ${state.stats.gathered} · Wreckers repelled: ${state.stats.repelled}`, VIEW.width / 2, 366);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Press R to keep the lamp again', VIEW.width / 2, 420);
}
