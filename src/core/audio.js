/* Synthesised sound: no audio files. Knocks on old wood, the boom of the doors, a tanpura-like drone. */
let ctx = null, master = null, enabled = true, drone = null;

function ensure() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = enabled ? 0.9 : 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(sec = 1) {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function reverb(seconds = 3.2) {
  const len = ctx.sampleRate * seconds;
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const conv = ctx.createConvolver(); conv.buffer = b; return conv;
}

export const audio = {
  setEnabled(v) { enabled = v; if (master) master.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.2); },
  get enabled() { return enabled; },
  unlock() { ensure(); },

  knock() {
    ensure(); const t = ctx.currentTime;
    const rv = reverb(1.8); const wet = ctx.createGain(); wet.gain.value = 0.35; rv.connect(wet).connect(master);
    // body thump
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.18);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g); g.connect(master); g.connect(rv); o.start(t); o.stop(t + 0.4);
    // wood click + brass ring
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(0.2);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.2;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.5, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    n.connect(bp).connect(ng); ng.connect(master); ng.connect(rv); n.start(t);
    const ring = ctx.createOscillator(); ring.frequency.value = 1870; const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.03, t); rg.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); ring.connect(rg); rg.connect(rv); ring.start(t); ring.stop(t + 1);
  },

  open() {
    ensure(); const t = ctx.currentTime;
    const rv = reverb(4.5); const wet = ctx.createGain(); wet.gain.value = 0.5; rv.connect(wet).connect(master);
    // heavy wooden groan: filtered noise sweep
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(4);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(120, t); lp.frequency.linearRampToValueAtTime(320, t + 2.5); lp.frequency.linearRampToValueAtTime(90, t + 4);
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.35, t + 0.6); ng.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    n.connect(lp).connect(ng); ng.connect(master); ng.connect(rv); n.start(t);
    // sub boom
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(48, t); o.frequency.exponentialRampToValueAtTime(30, t + 2.4);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.2); g.gain.exponentialRampToValueAtTime(0.001, t + 3);
    o.connect(g); g.connect(master); g.connect(rv); o.start(t); o.stop(t + 3.2);
    this.swell();
  },

  // a warm drone (Sa–Pa–Sa) with shimmering harmonics that swells as the light pours out
  swell() {
    ensure(); const t = ctx.currentTime;
    if (drone) return;
    const rv = reverb(5); const wet = ctx.createGain(); wet.gain.value = 0.7; rv.connect(wet).connect(master);
    const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.16, t + 3.5);
    out.connect(master); out.connect(rv);
    const base = 98; // G2
    const oscs = [];
    [[1, 0.5], [1.5, 0.28], [2, 0.32], [3, 0.12], [4, 0.08], [5, 0.04], [6, 0.03]].forEach(([m, a], i) => {
      for (const det of [-3, 3]) {
        const o = ctx.createOscillator(); o.type = i === 0 ? 'triangle' : 'sine';
        o.frequency.value = base * m; o.detune.value = det + i;
        const g = ctx.createGain(); g.gain.value = a * 0.5;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + i * 0.03; const lg = ctx.createGain(); lg.gain.value = a * 0.25;
        lfo.connect(lg).connect(g.gain); lfo.start(t);
        o.connect(g).connect(out); o.start(t); oscs.push(o, lfo);
      }
    });
    drone = { out, oscs };
  },
  fadeDrone(sec = 6) {
    if (!drone) return; const t = ctx.currentTime;
    drone.out.gain.cancelScheduledValues(t); drone.out.gain.setValueAtTime(drone.out.gain.value, t);
    drone.out.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    const d = drone; drone = null;
    setTimeout(() => d.oscs.forEach(o => { try { o.stop(); } catch (e) { /* already stopped */ } }), sec * 1000 + 200);
  },
};
