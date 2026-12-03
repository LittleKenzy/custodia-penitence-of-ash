/**
 * Procedural WebAudio Dark Spanish-Baroque Sound Engine.
 * Synthesizes gothic organ ambiance, metallic parry clangs, weapon swings,
 * cathedral bell tolls, boss roars, lightning arcs, and prayers with zero external files.
 */

export class GothicAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.droneRunning = false;
    this.master = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.36;
    this.master.connect(this.ctx.destination);
    this.startCathedralDrone();
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.36, this.ctx.currentTime, 0.04);
    }
  }

  startCathedralDrone() {
    if (!this.ctx || this.droneRunning) return;
    this.droneRunning = true;
    // Solemn Spanish Phrygian cathedral organ pad (D2, A2, Eb3)
    const freqs = [73.42, 110.0, 155.56];
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.09;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    droneGain.connect(filter);
    filter.connect(this.master);

    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;
      osc.connect(droneGain);
      osc.start();
    });
  }

  _tone({ type = 'sawtooth', freq = 220, endFreq = null, dur = 0.14, gain = 0.3, filterFreq = 2200 }) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    filt.type = 'lowpass';
    filt.frequency.value = filterFreq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise({ dur = 0.12, gain = 0.25, highpass = 600, lowpass = 3800 }) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = highpass;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  playEvent(ev) {
    if (!this.ctx || this.muted) return;
    switch (ev.type) {
      case 'player_swing':
        if (ev.weapon === 'veredicto') {
          this._tone({ type: 'sawtooth', freq: 140, endFreq: 52, dur: 0.22, gain: 0.34, filterFreq: 700 });
          this._noise({ dur: 0.16, gain: 0.2, highpass: 240, lowpass: 1400 });
        } else if (ev.weapon === 'sarmiento') {
          this._tone({ type: 'triangle', freq: 880, endFreq: 340, dur: 0.09, gain: 0.24, filterFreq: 4200 });
          this._noise({ dur: 0.07, gain: 0.18, highpass: 2200, lowpass: 6000 });
        } else {
          this._tone({ type: 'sawtooth', freq: 310, endFreq: 110, dur: 0.14, gain: 0.26, filterFreq: 1800 });
          this._noise({ dur: 0.11, gain: 0.18, highpass: 900, lowpass: 3400 });
        }
        break;
      case 'boss_hit':
        this._tone({ type: 'square', freq: 170, endFreq: 58, dur: 0.11, gain: 0.32, filterFreq: 1100 });
        this._noise({ dur: 0.08, gain: 0.24, highpass: 400, lowpass: 2400 });
        break;
      case 'parry':
        // Iconic razor-sharp steel & cathedral bell shimmer!
        this._tone({ type: 'triangle', freq: 1320, endFreq: 1180, dur: 0.38, gain: 0.42, filterFreq: 6000 });
        this._tone({ type: 'sine', freq: 1980, endFreq: 1950, dur: 0.45, gain: 0.28, filterFreq: 7000 });
        this._tone({ type: 'sawtooth', freq: 165, endFreq: 55, dur: 0.24, gain: 0.38, filterFreq: 900 });
        break;
      case 'boss_telegraph':
        if (ev.parryable) {
          this._tone({ type: 'sine', freq: 1046, endFreq: 1568, dur: 0.16, gain: 0.22, filterFreq: 5000 });
        }
        break;
      case 'stagger':
      case 'execution':
        // Deep tolling cathedral bell + gold chord
        this._tone({ type: 'sine', freq: 293.66, endFreq: 291, dur: 0.85, gain: 0.42, filterFreq: 2800 });
        this._tone({ type: 'triangle', freq: 587.33, endFreq: 584, dur: 0.65, gain: 0.25, filterFreq: 3400 });
        this._tone({ type: 'sawtooth', freq: 146.83, endFreq: 73.42, dur: 0.35, gain: 0.3, filterFreq: 800 });
        break;
      case 'phase2':
        this._tone({ type: 'sawtooth', freq: 110, endFreq: 48, dur: 0.72, gain: 0.44, filterFreq: 680 });
        this._noise({ dur: 0.45, gain: 0.28, highpass: 140, lowpass: 1200 });
        break;
      case 'player_hit':
        this._tone({ type: 'sawtooth', freq: 190, endFreq: 46, dur: 0.2, gain: 0.4, filterFreq: 900 });
        this._noise({ dur: 0.15, gain: 0.3, highpass: 300, lowpass: 1800 });
        break;
      case 'dash':
        this._noise({ dur: 0.12, gain: 0.18, highpass: 1200, lowpass: 4200 });
        break;
      case 'heal':
        this._tone({ type: 'sine', freq: 440, endFreq: 660, dur: 0.28, gain: 0.26, filterFreq: 2600 });
        this._tone({ type: 'triangle', freq: 554, endFreq: 880, dur: 0.3, gain: 0.2, filterFreq: 3200 });
        break;
      case 'prayer':
        this._tone({ type: 'triangle', freq: 293.66, endFreq: 587.33, dur: 0.55, gain: 0.32, filterFreq: 3200 });
        this._tone({ type: 'sine', freq: 440, endFreq: 880, dur: 0.55, gain: 0.24, filterFreq: 3800 });
        break;
      case 'lightning':
        this._noise({ dur: 0.13, gain: 0.26, highpass: 2400, lowpass: 7500 });
        this._tone({ type: 'sawtooth', freq: 720, endFreq: 180, dur: 0.11, gain: 0.2, filterFreq: 4000 });
        break;
      case 'dive_slam':
      case 'shockwave':
      case 'wall_crash':
        this._tone({ type: 'sawtooth', freq: 120, endFreq: 36, dur: 0.28, gain: 0.4, filterFreq: 620 });
        this._noise({ dur: 0.2, gain: 0.26, highpass: 120, lowpass: 900 });
        break;
      case 'victory':
        [293.66, 369.99, 440, 587.33].forEach((f, i) => {
          setTimeout(() => this._tone({ type: 'triangle', freq: f, dur: 0.9, gain: 0.25, filterFreq: 3400 }), i * 110);
        });
        break;
      default:
        break;
    }
  }
}
