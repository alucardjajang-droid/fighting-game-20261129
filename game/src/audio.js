// audio.js — tiny synthesized sound effects over WebAudio, no audio files.
// Everything is guarded: no context until the first key or click, and any
// failure just leaves the game silent.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  blip(freq, dur, type, gain, slideTo) {
    if (!this.enabled || !this.ctx) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(amp);
      amp.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Silent is fine.
    }
  }

  hit() {
    this.blip(170, 0.09, 'square', 0.12, 70);
  }

  block() {
    this.blip(420, 0.06, 'triangle', 0.08, 300);
  }

  special() {
    this.blip(240, 0.28, 'sawtooth', 0.1, 720);
  }

  ko() {
    this.blip(90, 0.5, 'sawtooth', 0.16, 36);
  }

  round() {
    this.blip(520, 0.12, 'square', 0.08, 780);
  }
}
