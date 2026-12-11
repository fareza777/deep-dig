// Tactile procedural WebAudio SFX & ambient wind/cave textures only. No music or musical instruments.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.rumbleGain = null;
    this.windGain = null;
    this.muted = false;
    this.ready = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.master.connect(this.ctx.destination);
      this.noiseBuf = this.makeNoise(2.5);
      this.buildAmbience();
      this.ready = true;
    } catch (err) {
      console.warn('[audio] unavailable', err);
    }
  }

  makeNoise(seconds) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  buildAmbience() {
    const ctx = this.ctx;
    // Outdoor wind: filtered noise with a slow natural drift.
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuf;
    wind.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.Q.value = 0.6;
    const wg = ctx.createGain();
    wg.gain.value = 0.028;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.016;
    lfo.connect(lfoGain);
    lfoGain.connect(wg.gain);
    wind.connect(lp);
    lp.connect(wg);
    wg.connect(this.master);
    wind.start();
    lfo.start();
    this.windGain = wg;

    // Deep thermal rumble: low noise bed driven by heat meter.
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.noiseBuf;
    rumble.loop = true;
    const rl = ctx.createBiquadFilter();
    rl.type = 'lowpass';
    rl.frequency.value = 105;
    const rg = ctx.createGain();
    rg.gain.value = 0;
    rumble.connect(rl);
    rl.connect(rg);
    rg.connect(this.master);
    rumble.start();
    this.rumbleGain = rg;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setHeat(value) {
    if (!this.rumbleGain || !this.ctx) return;
    const target = Math.min(0.26, Math.max(0, value) * 0.0028);
    this.rumbleGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  setDepth(depth) {
    if (!this.windGain || !this.ctx) return;
    const target = Math.max(0.006, 0.028 * Math.max(0, 1 - depth * 0.07));
    this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  noise({ dur = 0.12, freq = 600, q = 1, gain = 0.3, type = 'bandpass', sweep = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.85 + Math.random() * 0.4;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(50, freq + sweep), t + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  pulse({ freq = 320, dur = 0.08, gain = 0.12, type = 'sine', slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // Distinct tactile impact per block kind: soft soil crunch, rock clack, metallic clink, crystal crack.
  dig(def) {
    const kind = def ? def.kind : 'soil';
    if (kind === 'soil') {
      this.noise({ dur: 0.1, freq: 340 + Math.random() * 120, q: 0.7, gain: 0.28, type: 'lowpass' });
      this.pulse({ freq: 86 + Math.random() * 20, dur: 0.07, gain: 0.11, type: 'sine', slide: -32 });
    } else if (kind === 'gem') {
      this.noise({ dur: 0.09, freq: 2600 + Math.random() * 700, q: 2.2, gain: 0.22, type: 'bandpass', sweep: -800 });
      this.pulse({ freq: 1450 + Math.random() * 320, dur: 0.06, gain: 0.07, type: 'sine', slide: -240 });
    } else if (kind === 'metal') {
      this.noise({ dur: 0.08, freq: 1500 + Math.random() * 400, q: 2.4, gain: 0.24, type: 'bandpass' });
      this.pulse({ freq: 620 + Math.random() * 140, dur: 0.07, gain: 0.08, type: 'triangle', slide: -120 });
    } else {
      this.noise({ dur: 0.11, freq: 720 + Math.random() * 260, q: 1.1, gain: 0.3, type: 'bandpass', sweep: -220 });
      this.pulse({ freq: 112 + Math.random() * 24, dur: 0.08, gain: 0.13, type: 'sine', slide: -40 });
    }
  }

  strike(def) {
    const hard = def ? def.hard : 1;
    const kind = def ? def.kind : 'soil';
    const f = kind === 'gem' ? 2400 : kind === 'metal' ? 1600 : kind === 'stone' ? 1100 : 520;
    this.noise({ dur: 0.045 + hard * 0.007, freq: f + Math.random() * 380, q: 1.4, gain: 0.15, type: 'bandpass' });
    this.pulse({ freq: 140 + Math.random() * 35, dur: 0.05, gain: 0.05, type: 'sine', slide: -45 });
  }

  tool() {
    this.noise({ dur: 0.14, freq: 1700, q: 1.4, gain: 0.14, type: 'bandpass', sweep: -700 });
    this.pulse({ freq: 310, dur: 0.07, gain: 0.08, type: 'triangle', slide: 110 });
  }

  crack() {
    this.noise({ dur: 0.09, freq: 1750, q: 1.4, gain: 0.22, type: 'highpass' });
    this.noise({ dur: 0.06, freq: 300, q: 0.7, gain: 0.2 });
  }

  footstep() {
    this.noise({ dur: 0.055, freq: 270 + Math.random() * 130, q: 0.8, gain: 0.11, type: 'lowpass' });
  }

  hiss() {
    this.noise({ dur: 0.65, freq: 3100, q: 0.7, gain: 0.16, type: 'highpass', sweep: -1100 });
  }

  gasWarning() {
    this.noise({ dur: 0.28, freq: 2600, q: 1.6, gain: 0.065, type: 'bandpass', sweep: -600 });
  }

  coolant() {
    this.noise({ dur: 0.42, freq: 3400, q: 1.2, gain: 0.16, type: 'highpass', sweep: -1600 });
    this.noise({ dur: 0.14, freq: 2200, q: 2.5, gain: 0.12, type: 'bandpass', delay: 0.06 });
  }

  thud() {
    this.pulse({ freq: 76, dur: 0.28, gain: 0.26, type: 'sine', slide: -36 });
    this.noise({ dur: 0.15, freq: 250, q: 0.8, gain: 0.2, type: 'lowpass' });
  }

  // Mechanical register clack / coin drop (non-musical tactile clicks).
  coin() {
    this.noise({ dur: 0.05, freq: 2800, q: 3.0, gain: 0.14, type: 'bandpass' });
    this.pulse({ freq: 920, dur: 0.055, gain: 0.09, type: 'sine', slide: 180 });
    this.noise({ dur: 0.07, freq: 3400, q: 3.2, gain: 0.13, type: 'bandpass', delay: 0.07 });
  }

  click() {
    this.noise({ dur: 0.03, freq: 1800, q: 1.8, gain: 0.1, type: 'bandpass' });
  }

  denied() {
    this.pulse({ freq: 165, dur: 0.14, gain: 0.13, type: 'sawtooth', slide: -55 });
  }

  rare() {
    // Crisp crystalline shatter + high metallic clink (non-musical)
    this.noise({ dur: 0.12, freq: 3200, q: 3.5, gain: 0.16, type: 'bandpass', sweep: 600 });
    this.pulse({ freq: 1280, dur: 0.09, gain: 0.07, type: 'sine', slide: 220 });
    this.noise({ dur: 0.15, freq: 4200, q: 4.0, gain: 0.12, type: 'bandpass', delay: 0.07 });
  }

  upgrade() {
    // Mechanical pneumatic lock + wrench ratchet
    this.noise({ dur: 0.08, freq: 1600, q: 2.0, gain: 0.14, type: 'bandpass' });
    this.noise({ dur: 0.12, freq: 2400, q: 2.2, gain: 0.15, type: 'bandpass', delay: 0.08 });
    this.pulse({ freq: 240, dur: 0.1, gain: 0.12, type: 'sine', slide: 160, delay: 0.06 });
  }

  pickup(def) {
    const hi = def && def.glow;
    this.noise({ dur: 0.045, freq: hi ? 2900 : 1200, q: 2.0, gain: hi ? 0.12 : 0.08, type: 'bandpass' });
    if (hi) this.pulse({ freq: 1080, dur: 0.06, gain: 0.055, type: 'sine', slide: 240 });
  }

  land(strength = 1) {
    const s = Math.min(1.4, Math.max(0.3, strength));
    this.pulse({ freq: 66 - s * 8, dur: 0.2, gain: 0.18 * s, type: 'sine', slide: -22 });
    this.noise({ dur: 0.12, freq: 220, q: 0.8, gain: 0.14 * s, type: 'lowpass' });
  }

  ropeCreak() {
    this.noise({ dur: 0.22, freq: 460 + Math.random() * 220, q: 4.5, gain: 0.075 });
  }

  ropeSlide() {
    this.noise({ dur: 0.14, freq: 920, q: 1.8, gain: 0.065, type: 'bandpass' });
  }

  climb() {
    this.noise({ dur: 0.07, freq: 340, q: 1.1, gain: 0.075, type: 'lowpass' });
  }

  layer() {
    this.noise({ dur: 0.8, freq: 180, q: 0.7, gain: 0.14, type: 'lowpass', sweep: 480 });
    this.pulse({ freq: 62, dur: 0.65, gain: 0.15, type: 'sine', slide: -18 });
  }

  boost() {
    this.noise({ dur: 0.12, freq: 640, q: 0.9, gain: 0.1, type: 'bandpass', sweep: 700 });
  }

  coinTick() {
    this.noise({ dur: 0.025, freq: 2600, q: 2.5, gain: 0.07, type: 'bandpass' });
  }

  // Rising-pitch tactile clack as each item lands in the warehouse bin (purely non-musical).
  depositTick(step = 0) {
    const f = Math.min(4200, 1400 + step * 140);
    this.noise({ dur: 0.038, freq: f, q: 3.0, gain: 0.11, type: 'bandpass', sweep: 240 });
    this.pulse({ freq: Math.min(1400, 420 + step * 48), dur: 0.04, gain: 0.06, type: 'sine', slide: 110 });
  }

  ui() {
    this.noise({ dur: 0.032, freq: 1900, q: 2.2, gain: 0.07, type: 'bandpass', sweep: 300 });
  }

  danger() {
    this.pulse({ freq: 220, dur: 0.45, gain: 0.12, type: 'sawtooth', slide: -45 });
    this.pulse({ freq: 290, dur: 0.36, gain: 0.08, type: 'square', delay: 0.22, slide: -55 });
  }

  // New gadget SFX: sonar pulse, flare snap, blast charge fuse & boom, winch motor!
  sonar() {
    this.pulse({ freq: 680, dur: 0.35, gain: 0.11, type: 'sine', slide: 280 });
    this.noise({ dur: 0.25, freq: 1800, q: 3.5, gain: 0.08, type: 'bandpass', sweep: -900 });
  }

  flare() {
    this.noise({ dur: 0.18, freq: 2400, q: 1.5, gain: 0.14, type: 'bandpass', sweep: -1000 });
    this.pulse({ freq: 280, dur: 0.06, gain: 0.08, type: 'triangle', slide: 120 });
  }

  fuse() {
    this.noise({ dur: 0.45, freq: 3800, q: 1.2, gain: 0.1, type: 'highpass', sweep: -800 });
  }

  boom() {
    this.pulse({ freq: 88, dur: 0.48, gain: 0.34, type: 'sine', slide: -58 });
    this.noise({ dur: 0.45, freq: 380, q: 0.6, gain: 0.35, type: 'lowpass', sweep: -240 });
    this.noise({ dur: 0.22, freq: 1400, q: 0.8, gain: 0.18, type: 'bandpass', delay: 0.06 });
  }

  winch() {
    this.noise({ dur: 0.55, freq: 650, q: 2.2, gain: 0.13, type: 'bandpass', sweep: 750 });
    this.pulse({ freq: 180, dur: 0.5, gain: 0.09, type: 'sawtooth', slide: 220 });
  }

  drip() {
    this.pulse({ freq: 820 + Math.random() * 340, dur: 0.045, gain: 0.035, type: 'sine', slide: 260 });
  }
}
