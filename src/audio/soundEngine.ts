/**
 * Procedural Web Audio API sci-fi synthesizer for Helios-9: Iron Protocol.
 * Zero external asset dependencies; gracefully no-ops when muted or unavailable.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playLaser(): void {
    this.tone(880, 220, 0.11, 'sawtooth', 0.06);
  }

  public playExplosion(): void {
    this.tone(160, 42, 0.22, 'triangle', 0.11);
  }

  public playGrab(): void {
    this.tone(360, 580, 0.09, 'sine', 0.06);
  }

  public playSmelt(): void {
    this.tone(440, 660, 0.14, 'triangle', 0.07);
    this.tone(660, 880, 0.14, 'sine', 0.05, 0.11);
  }

  public playRecharge(): void {
    this.tone(320, 640, 0.18, 'sine', 0.06);
    this.tone(520, 960, 0.18, 'sine', 0.05, 0.1);
  }

  public playBuild(): void {
    this.tone(240, 360, 0.12, 'square', 0.05);
    this.tone(360, 540, 0.16, 'triangle', 0.06, 0.12);
  }

  public playWaveAlert(): void {
    this.tone(220, 180, 0.24, 'sawtooth', 0.08, 0);
    this.tone(220, 180, 0.24, 'sawtooth', 0.08, 0.28);
  }

  public playMissionComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n, 0.22, 'triangle', 0.08, idx * 0.11);
    });
  }

  public playMissionFailed(): void {
    this.tone(280, 190, 0.25, 'sawtooth', 0.07, 0);
    this.tone(190, 110, 0.4, 'sawtooth', 0.07, 0.22);
  }
}

export const soundEngine = new SoundEngine();
