// Synthesized WebAudio: twin radial engines, wind, water rush,
// scoop spray, ring chime, fire crackle and touchdown thump.
// Everything is generated — the game ships no audio files.
export class SoundEngine {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows rpm.
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.connect(lp); this.oscB.connect(lp);
    lp.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();
    // Wind and water: looped filtered noise.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    const mkNoise = (freq, type) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.master); src.start();
      return g;
    };
    this.windGain = mkNoise(900, 'bandpass');
    this.waterGain = mkNoise(2400, 'highpass');
  }
  update(st) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 38 + st.throttle * 74 + st.speed * 0.12;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(st.crashed ? 0 : 0.05 + st.throttle * 0.13, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, st.speed / 900), t, 0.15);
    this.waterGain.gain.setTargetAtTime(st.dropping || st.scooping ? 0.20 : 0, t, 0.06);
  }
  blip(freq, dur, gain = 0.16, type = 'sine') {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur);
  }
  ring() { this.blip(880, 0.28); setTimeout(() => this.blip(1318, 0.4), 110); }
  fireOut() { this.blip(523, 0.5, 0.18, 'triangle'); setTimeout(() => this.blip(784, 0.7, 0.18, 'triangle'), 160); }
  thump() { this.blip(64, 0.35, 0.4, 'sine'); }
  alarm() { this.blip(1175, 0.16, 0.10, 'square'); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
