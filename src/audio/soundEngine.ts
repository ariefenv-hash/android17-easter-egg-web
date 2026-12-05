// Web Audio API synthesized feedback for Android 17 PlatLogo & Landroid

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private warpOsc: OscillatorNode | null = null;
  private warpSub: OscillatorNode | null = null;
  private warpFilter: BiquadFilterNode | null = null;
  private warpGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      // One master gain makes the mute button apply to already-scheduled chimes.
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02);
    }
    if (muted) {
      this.stopWarp();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // Ascending pentatonic/harmonic chime as each of the 17 stars connects
  public playStarConnect(stepIndex: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // Gentle ascending scale across 18 steps
    const baseFreq = 293.66; // D4
    const semitones = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36, 38, 40];
    const semi = semitones[Math.min(stepIndex, semitones.length - 1)];
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * Math.pow(2, semi / 12), now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playHeptadecagramComplete() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [293.66, 440.0, 554.37, 659.25, 880.0];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.045 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 0.85);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.9);
    });
  }

  public playSettingsTap(tapCount: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 + tapCount * 35, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public startWarp() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopWarp();

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(65, now);

    sub.type = 'sine';
    sub.frequency.setValueAtTime(48, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.35);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);

    osc.start(now);
    sub.start(now);

    this.warpOsc = osc;
    this.warpSub = sub;
    this.warpFilter = filter;
    this.warpGain = gain;
  }

  public updateWarp(warpFrac: number) {
    if (!this.ctx || !this.warpOsc || !this.warpSub || !this.warpGain || this.muted) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, warpFrac));
    this.warpOsc.frequency.setTargetAtTime(65 + clamped * 220, now, 0.05);
    this.warpSub.frequency.setTargetAtTime(48 + clamped * 96, now, 0.05);
    this.warpGain.gain.setTargetAtTime(0.04 + clamped * 0.09, now, 0.05);
  }

  public stopWarp() {
    const osc = this.warpOsc;
    const sub = this.warpSub;
    const filter = this.warpFilter;
    const gain = this.warpGain;

    if (gain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        gain.gain.setTargetAtTime(0.0001, now, 0.04);
      } catch {
        // ignore
      }
    }

    this.warpOsc = null;
    this.warpSub = null;
    this.warpFilter = null;
    this.warpGain = null;

    if (osc || sub || filter || gain) {
      setTimeout(() => {
        try {
          osc?.stop();
          sub?.stop();
          osc?.disconnect();
          sub?.disconnect();
          filter?.disconnect();
          gain?.disconnect();
        } catch {
          // ignore
        }
      }, 120);
    }
  }

  public playBlastOff() {
    this.stopWarp();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.45);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  public playPlanetDiscovered() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.065, now + i * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.5);
    });
  }

  public playBounce() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.15);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.18);
  }
}

export const soundEngine = new SoundEngine();
