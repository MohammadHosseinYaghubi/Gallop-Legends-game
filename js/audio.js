// ============================================================
// audio.js — procedural WebAudio sound engine (no assets)
// ============================================================
import { clamp, lerp, rand, choice } from './config.js';

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.musicOn = true;
    this.sfxOn = true;
    this.musicVol = 0.5;
    this.sfxVol = 0.8;
    this.muted = false;
    this.gallopLevel = 0;
    this._gallopTimer = null;
    this._nextBeat = 0;
    this._musicTimer = null;
    this._step = 0;
    this._nextMusicTime = 0;
    this._noise = null;
  }

  init() {
    if (this.ready) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.muted ? 0 : this.musicVol * 0.5;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.muted ? 0 : this.sfxVol;
      this.sfxGain.connect(this.master);
      // shared noise buffer
      const len = this.ctx.sampleRate * 1.2;
      this._noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this._noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.ready = true;
      this._startMusic();
      this._startGallop();
    } catch (e) { console.warn('Audio unavailable', e); }
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  setMusicVol(v) { this.musicVol = clamp(v, 0, 1); if (this.musicGain) this.musicGain.gain.value = this.muted ? 0 : this.musicVol * 0.5; }
  setSfxVol(v) { this.sfxVol = clamp(v, 0, 1); if (this.sfxGain) this.sfxGain.gain.value = this.muted ? 0 : this.sfxVol; }
  setMuted(m) {
    this.muted = m;
    if (this.musicGain) this.musicGain.gain.value = m ? 0 : this.musicVol * 0.5;
    if (this.sfxGain) this.sfxGain.gain.value = m ? 0 : this.sfxVol;
  }

  // ---------------- low-level helpers ----------------
  _osc(type, freq, t, dur, gain, dest, detune = 0) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest || this.sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  _noiseBurst(t, dur, gain, filterFreq, q = 1, type = 'bandpass', dest) {
    const src = this.ctx.createBufferSource();
    src.buffer = this._noise;
    src.playbackRate.value = rand(0.85, 1.15);
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = filterFreq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || this.sfxGain);
    src.start(t); src.stop(t + dur + 0.05);
  }

  // ---------------- SFX ----------------
  click() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this._osc('triangle', 880, t, 0.06, 0.12);
    this._osc('triangle', 1320, t + 0.03, 0.05, 0.07);
  }
  hover() { if (!this.ready) return; this._osc('sine', 520, this.ctx.currentTime, 0.04, 0.05); }

  countBeep(final = false) {
    if (!this.ready) return; const t = this.ctx.currentTime;
    if (final) {
      this._osc('square', 880, t, 0.35, 0.16);
      this._osc('square', 1320, t, 0.35, 0.1);
    } else {
      this._osc('square', 440, t, 0.16, 0.12);
    }
  }

  jump() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.22);
    g.gain.setValueAtTime(0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.connect(g); g.connect(this.sfxGain); o.start(t); o.stop(t + 0.3);
    this._noiseBurst(t, 0.18, 0.05, 2400, 0.8, 'highpass');
  }

  land(clean = true) {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this._noiseBurst(t, 0.16, clean ? 0.14 : 0.2, 300, 0.7, 'lowpass');
    this._osc('sine', 110, t, 0.16, clean ? 0.12 : 0.2);
    if (clean) this._osc('sine', 660, t + 0.05, 0.12, 0.05);
  }

  crash() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this._noiseBurst(t, 0.3, 0.3, 900, 0.5, 'lowpass');
    this._noiseBurst(t, 0.2, 0.18, 3000, 1, 'bandpass');
    this._osc('sawtooth', 160, t, 0.3, 0.14);
    this._osc('sawtooth', 90, t + 0.05, 0.3, 0.12);
  }

  splash() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this._noiseBurst(t, 0.35, 0.16, 1400, 0.6, 'bandpass');
    this._noiseBurst(t + 0.05, 0.25, 0.1, 700, 0.8, 'bandpass');
  }

  mud() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this._noiseBurst(t, 0.28, 0.14, 350, 0.6, 'lowpass');
  }

  coin() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this._osc('square', 1046, t, 0.09, 0.1);
    this._osc('square', 1568, t + 0.08, 0.22, 0.1);
  }

  xp() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    [660, 880, 1100].forEach((f, i) => this._osc('triangle', f, t + i * 0.05, 0.12, 0.08));
  }

  fanfare() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    const notes = [523, 659, 784, 1046, 784, 1046];
    notes.forEach((f, i) => {
      this._osc('triangle', f, t + i * 0.11, 0.3, 0.14);
      this._osc('sawtooth', f / 2, t + i * 0.11, 0.28, 0.05);
    });
    this._noiseBurst(t + 0.6, 0.5, 0.06, 5000, 0.6, 'highpass');
  }

  defeat() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    [392, 349, 311, 261].forEach((f, i) => this._osc('triangle', f, t + i * 0.16, 0.3, 0.12));
  }

  achievement() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    [784, 988, 1175, 1568].forEach((f, i) => this._osc('sine', f, t + i * 0.08, 0.25, 0.1));
    this._noiseBurst(t + 0.2, 0.4, 0.05, 6000, 0.5, 'highpass');
  }

  checkpoint() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this._osc('sine', 700, t, 0.1, 0.1); this._osc('sine', 1050, t + 0.09, 0.14, 0.1);
  }

  positionUp() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this._osc('sine', 600, t, 0.09, 0.1); this._osc('sine', 900, t + 0.08, 0.12, 0.1);
  }
  positionDown() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this._osc('sine', 500, t, 0.1, 0.1); this._osc('sine', 350, t + 0.09, 0.13, 0.1);
  }

  neigh() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    o.type = 'sawtooth';
    f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 3;
    o.frequency.setValueAtTime(760, t);
    // whinny: rapid descending with vibrato
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const tt = t + (i / steps) * 0.75;
      const base = lerp(780, 320, i / steps);
      o.frequency.setValueAtTime(base + Math.sin(i * 2.2) * 55, tt);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.06);
    g.gain.setValueAtTime(0.16, t + 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    o.connect(f); f.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + 0.85);
  }

  // ---------------- gallop loop ----------------
  _startGallop() {
    if (this._gallopTimer) return;
    this._nextBeat = this.ctx.currentTime + 0.1;
    this._gallopTimer = setInterval(() => {
      if (!this.ready || this.muted) { this._nextBeat = Math.max(this._nextBeat, this.ctx.currentTime + 0.05); return; }
      const ct = this.ctx.currentTime;
      const lvl = this.gallopLevel;
      if (lvl <= 0.02) { this._nextBeat = ct + 0.1; return; }
      const interval = lerp(0.42, 0.14, lvl);
      while (this._nextBeat < ct + 0.12) {
        const t = Math.max(this._nextBeat, ct);
        const vol = lerp(0.04, 0.22, lvl);
        this._noiseBurst(t, 0.07, vol * rand(0.8, 1.2), rand(380, 620), 0.9, 'lowpass');
        this._osc('sine', rand(85, 120), t, 0.07, vol * 0.7);
        this._nextBeat += interval;
      }
    }, 60);
  }

  setGallop(level) { this.gallopLevel = clamp(level, 0, 1); }

  // ---------------- music ----------------
  _startMusic() {
    if (this._musicTimer) return;
    this._nextMusicTime = this.ctx.currentTime + 0.2;
    this._step = 0;
    this._musicTimer = setInterval(() => this._musicTick(), 90);
  }

  _musicTick() {
    if (!this.ready || this.muted) { if (this.ctx) this._nextMusicTime = Math.max(this._nextMusicTime, this.ctx.currentTime + 0.1); return; }
    const ct = this.ctx.currentTime;
    const bpm = 96, spb = 60 / bpm / 2; // 8th notes
    while (this._nextMusicTime < ct + 0.25) {
      const t = Math.max(this._nextMusicTime, ct);
      this._playStep(this._step, t, spb);
      this._nextMusicTime += spb;
      this._step = (this._step + 1) % 64;
    }
  }

  _playStep(step, t, spb) {
    // Chord progression: Am - F - C - G (each 16 eighths)
    const chords = [
      [220.0, 261.63, 329.63],   // Am
      [174.61, 220.0, 261.63],   // F
      [196.0, 261.63, 329.63],   // C (G base)
      [196.0, 246.94, 293.66]    // G
    ];
    const bar = Math.floor(step / 16) % 4;
    const inBar = step % 16;
    const chord = chords[bar];
    const g = this.musicGain;
    // pad at bar start
    if (inBar === 0) {
      chord.forEach(f => {
        const o = this.ctx.createOscillator(); const gg = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = rand(-6, 6);
        gg.gain.setValueAtTime(0, t);
        gg.gain.linearRampToValueAtTime(0.045, t + 0.3);
        gg.gain.setValueAtTime(0.045, t + spb * 14);
        gg.gain.exponentialRampToValueAtTime(0.001, t + spb * 16);
        const flt = this.ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 1100;
        o.connect(flt); flt.connect(gg); gg.connect(g);
        o.start(t); o.stop(t + spb * 16 + 0.1);
      });
      // bass root
      this._osc('sine', chord[0] / 2, t, spb * 12, 0.11, g);
    }
    // arpeggio
    if (step % 2 === 0) {
      const f = chord[(step / 2) % 3] * 2;
      this._osc('triangle', f, t, spb * 1.4, 0.035, g);
    }
    // light hat
    if (step % 4 === 2) this._noiseBurst(t, 0.04, 0.02, 7000, 1, 'highpass', g);
    // kick-ish
    if (inBar === 0 || inBar === 8) this._osc('sine', 90, t, 0.14, 0.1, g);
  }
}

export const audio = new AudioEngine();
