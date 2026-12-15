export class GameAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playSwing(): void {
    this.playTone(320, 120, 0.09, 'triangle', 0.08);
  }

  public playChop(): void {
    this.playTone(170, 75, 0.09, 'square', 0.09);
    this.playTone(260, 140, 0.05, 'triangle', 0.06, 0.02);
  }

  public playMine(): void {
    this.playTone(980, 620, 0.08, 'square', 0.06);
    this.playTone(1380, 1100, 0.11, 'triangle', 0.05, 0.015);
  }

  public playForage(): void {
    this.playTone(440, 660, 0.08, 'sine', 0.07);
  }

  public playHit(heavy = false): void {
    this.playTone(heavy ? 120 : 190, 48, heavy ? 0.16 : 0.1, 'sawtooth', heavy ? 0.14 : 0.09);
  }

  public playBuild(): void {
    this.playTone(190, 130, 0.08, 'square', 0.09);
    this.playTone(280, 220, 0.09, 'triangle', 0.09, 0.07);
  }

  public playRepair(): void {
    this.playTone(330, 495, 0.12, 'triangle', 0.08);
  }

  public playShoot(): void {
    this.playTone(620, 240, 0.08, 'triangle', 0.06);
  }

  public playPickup(): void {
    this.playTone(580, 880, 0.08, 'sine', 0.07);
  }

  public playLevelUp(): void {
    this.playTone(440, 440, 0.1, 'square', 0.07, 0);
    this.playTone(554, 554, 0.1, 'square', 0.07, 0.09);
    this.playTone(659, 659, 0.1, 'square', 0.07, 0.18);
    this.playTone(880, 880, 0.22, 'square', 0.08, 0.27);
  }

  public playDusk(): void {
    this.playTone(165, 110, 0.45, 'sawtooth', 0.07);
    this.playTone(220, 146, 0.45, 'triangle', 0.06, 0.08);
  }

  public playDawn(): void {
    this.playTone(392, 392, 0.16, 'triangle', 0.08, 0);
    this.playTone(493.88, 493.88, 0.16, 'triangle', 0.08, 0.12);
    this.playTone(587.33, 587.33, 0.3, 'triangle', 0.09, 0.24);
  }
}
