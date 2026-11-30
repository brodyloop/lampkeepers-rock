// Procedural sound: tiny WebAudio blips, no audio files, no network.
// The context is created on the first user gesture; silence before that is fine.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch { ctx = null; }
    return ctx;
  }
  function blip(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || ac.state === 'suspended') { ac?.resume().catch(() => {}); if (!ac) return; }
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    pickup() { blip(660, 0.09, 'sine', 0.12, 990); },
    craft() { blip(392, 0.12, 'triangle', 0.12); setTimeout(() => blip(523, 0.16, 'triangle', 0.12), 90); },
    eat() { blip(300, 0.1, 'sine', 0.1, 220); },
    swing() { blip(180, 0.14, 'sawtooth', 0.06, 90); },
    repel() { blip(220, 0.12, 'square', 0.07, 440); },
    hurt() { blip(140, 0.25, 'sawtooth', 0.14, 70); },
    win() { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.12), i * 140)); },
  };
}
