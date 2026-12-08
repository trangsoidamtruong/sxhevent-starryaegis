// Gentle Web Audio API celesta/harp synthesizer for Lightbound Path

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  // Luminous F# major pentatonic frequencies for ascending stepping stones
  private readonly scale = [
    369.99, // F#4
    415.30, // G#4
    466.16, // A#4
    554.37, // C#5
    622.25, // D#5
    739.99, // F#5
    830.61, // G#5
    932.33, // A#5
    1108.73, // C#6
  ];

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration = 0.24,
    volume = 0.08,
    type: OscillatorType = 'sine',
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playStep(stepIndex: number) {
    const note = this.scale[stepIndex % this.scale.length];
    this.playTone(note, 0.22, 0.075, 'sine');
    this.playTone(note * 2, 0.16, 0.02, 'triangle');
  }

  public playBacktrack() {
    this.playTone(329.63, 0.14, 0.05, 'sine');
  }

  public playWisp() {
    this.playTone(739.99, 0.28, 0.08, 'sine');
    this.playTone(1108.73, 0.32, 0.06, 'triangle', 0.06);
  }

  public playLotus() {
    this.playTone(554.37, 0.3, 0.08, 'sine');
    this.playTone(830.61, 0.34, 0.07, 'sine', 0.07);
  }

  public playPortal() {
    this.playTone(466.16, 0.22, 0.06, 'triangle');
    this.playTone(932.33, 0.32, 0.07, 'sine', 0.08);
  }

  public playSwitch() {
    this.playTone(622.25, 0.2, 0.08, 'triangle');
    this.playTone(739.99, 0.28, 0.08, 'sine', 0.09);
  }

  public playBlocked() {
    this.playTone(196.0, 0.12, 0.05, 'triangle');
  }

  public playVictory() {
    const chord = [369.99, 466.16, 554.37, 739.99, 932.33];
    chord.forEach((freq, idx) => {
      this.playTone(freq, 0.55, 0.07, 'sine', idx * 0.075);
    });
  }
}

export const soundEngine = new SoundEngine();
