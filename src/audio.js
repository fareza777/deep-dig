// All sound is synthesized with WebAudio: tactile SFX and wind only, no music.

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
    // Outdoor wind: filtered noise with a slow gain drift.
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuf;
    wind.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 540;
    lp.Q.value = 0.6;
    const wg = ctx.createGain();
    wg.gain.value = 0.03;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(wg.gain);
    wind.connect(lp);
    lp.connect(wg);
    wg.connect(this.master);
    wind.start();
    lfo.start();
    this.windGain = wg;

    // Heat rumble: low noise bed, gain driven by the heat meter.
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
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.02);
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

  noise({ dur = 0.12, freq = 600, q = 1, gain = 0.3, type = 'bandpass', sweep = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.85 + Math.random() * 0.4;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, ctx.currentTime);
    if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), ctx.currentTime + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(gain, ctx.currentTime + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start();
    src.stop(ctx.currentTime + dur + 0.02);
  }

  tone({ freq = 440, dur = 0.2, gain = 0.15, type = 'sine', slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  dig(def) {
    const hard = def ? def.hard : 1;
    this.noise({ dur: 0.08 + hard * 0.014, freq: 380 + 260 / hard + Math.random() * 180, q: 0.9, gain: 0.3 });
    this.tone({ freq: 92 + Math.random() * 26, dur: 0.08, gain: 0.12, type: 'sine', slide: -34 });
    if (def && def.glow) {
      this.tone({ freq: 1240 + Math.random() * 260, dur: 0.45, gain: 0.1, type: 'triangle', slide: 60 });
    }
  }

  // One swing impact: short chip crack plus the tool ringing.
  strike(def) {
    const hard = def ? def.hard : 1;
    this.noise({ dur: 0.05 + hard * 0.008, freq: 900 + Math.random() * 700, q: 1.3, gain: 0.13, type: 'bandpass' });
    this.tone({ freq: 150 + Math.random() * 40, dur: 0.06, gain: 0.05, type: 'triangle', slide: -50 });
  }

  tool() {
    this.tone({ freq: 340, dur: 0.09, gain: 0.1, type: 'square', slide: 120 });
    this.noise({ dur: 0.16, freq: 1800, q: 1.1, gain: 0.1, type: 'highpass', sweep: -900 });
  }

  crack() {
    this.noise({ dur: 0.09, freq: 1600, q: 1.4, gain: 0.22, type: 'highpass' });
    this.noise({ dur: 0.05, freq: 320, q: 0.7, gain: 0.18 });
  }

  footstep() {
    this.noise({ dur: 0.06, freq: 280 + Math.random() * 140, q: 0.8, gain: 0.11, type: 'lowpass' });
  }

  hiss() {
    this.noise({ dur: 0.7, freq: 3200, q: 0.6, gain: 0.16, type: 'highpass', sweep: -1200 });
  }

  thud() {
    this.tone({ freq: 78, dur: 0.3, gain: 0.26, type: 'sine', slide: -36 });
    this.noise({ dur: 0.14, freq: 260, q: 0.8, gain: 0.2, type: 'lowpass' });
  }

  coin() {
    this.tone({ freq: 1046, dur: 0.1, gain: 0.14, type: 'triangle' });
    this.tone({ freq: 1568, dur: 0.24, gain: 0.12, type: 'triangle', delay: 0.075 });
  }

  click() {
    this.tone({ freq: 520, dur: 0.05, gain: 0.09, type: 'square', slide: 160 });
  }

  denied() {
    this.tone({ freq: 180, dur: 0.14, gain: 0.13, type: 'sawtooth', slide: -60 });
  }

  rare() {
    this.tone({ freq: 1174, dur: 0.28, gain: 0.12, type: 'triangle' });
    this.tone({ freq: 1568, dur: 0.34, gain: 0.11, type: 'triangle', delay: 0.1 });
    this.tone({ freq: 2349, dur: 0.42, gain: 0.08, type: 'sine', delay: 0.19 });
  }

  upgrade() {
    this.tone({ freq: 523, dur: 0.12, gain: 0.12, type: 'triangle' });
    this.tone({ freq: 659, dur: 0.12, gain: 0.12, type: 'triangle', delay: 0.09 });
    this.tone({ freq: 784, dur: 0.2, gain: 0.12, type: 'triangle', delay: 0.18 });
  }

  pickup(def) {
    const hi = def && def.glow;
    this.tone({ freq: hi ? 880 : 620, dur: 0.06, gain: 0.07, type: 'triangle', slide: hi ? 320 : 120 });
    if (hi) this.tone({ freq: 1480, dur: 0.16, gain: 0.06, type: 'sine', delay: 0.05 });
  }

  land(strength = 1) {
    const s = Math.min(1.4, Math.max(0.3, strength));
    this.tone({ freq: 66 - s * 8, dur: 0.2, gain: 0.18 * s, type: 'sine', slide: -22 });
    this.noise({ dur: 0.12, freq: 220, q: 0.8, gain: 0.14 * s, type: 'lowpass' });
  }

  ropeCreak() {
    this.noise({ dur: 0.22, freq: 460 + Math.random() * 220, q: 4.5, gain: 0.075 });
    this.tone({ freq: 240 + Math.random() * 60, dur: 0.18, gain: 0.035, type: 'triangle', slide: -60 });
  }

  ropeSlide() {
    this.noise({ dur: 0.14, freq: 900, q: 1.8, gain: 0.06, type: 'bandpass' });
    this.tone({ freq: 300 + Math.random() * 90, dur: 0.1, gain: 0.03, type: 'sawtooth', slide: -80 });
  }

  climb() {
    this.noise({ dur: 0.07, freq: 340, q: 1.1, gain: 0.07, type: 'lowpass' });
    this.tone({ freq: 300 + Math.random() * 40, dur: 0.09, gain: 0.04, type: 'triangle', slide: 60 });
  }

  layer() {
    this.noise({ dur: 0.85, freq: 180, q: 0.7, gain: 0.14, type: 'lowpass', sweep: 520 });
    this.tone({ freq: 62, dur: 0.7, gain: 0.15, type: 'sine', slide: -18 });
  }

  boost() {
    this.noise({ dur: 0.12, freq: 640, q: 0.9, gain: 0.1, type: 'bandpass', sweep: 700 });
  }

  coinTick() {
    this.tone({ freq: 1320, dur: 0.035, gain: 0.035, type: 'square' });
  }

  ui() {
    this.tone({ freq: 760, dur: 0.045, gain: 0.055, type: 'triangle', slide: 90 });
  }

  danger() {
    this.tone({ freq: 220, dur: 0.5, gain: 0.12, type: 'sawtooth', slide: -40 });
    this.tone({ freq: 330, dur: 0.42, gain: 0.07, type: 'square', delay: 0.24, slide: -50 });
  }
}
