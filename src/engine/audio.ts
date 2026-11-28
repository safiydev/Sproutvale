// Procedural Web Audio cozy synthesizer (zero external asset dependencies)

class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastStepTime = 0;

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

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    slideToFreq?: number,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideToFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playFootstep(surface: 'grass' | 'wood' | 'stone' = 'grass') {
    const now = performance.now();
    if (now - this.lastStepTime < 230) return;
    this.lastStepTime = now;
    const base = surface === 'wood' ? 190 : surface === 'stone' ? 270 : 145;
    const jitter = (Math.random() - 0.5) * 28;
    this.playTone(base + jitter, 0.055, 'triangle', 0.032, base * 0.65);
  }

  playHoe() {
    this.playTone(170, 0.09, 'triangle', 0.1, 82);
    this.playTone(115, 0.07, 'square', 0.04, 65, 0.02);
  }

  playWater() {
    this.playTone(390, 0.08, 'sine', 0.06, 520);
    this.playTone(470, 0.09, 'sine', 0.05, 640, 0.05);
    this.playTone(540, 0.1, 'sine', 0.04, 720, 0.1);
  }

  playPlant() {
    this.playTone(310, 0.07, 'triangle', 0.07, 420);
    this.playTone(440, 0.08, 'sine', 0.05, 520, 0.05);
  }

  playHarvest() {
    // Cheerful cozy pentatonic pop
    this.playTone(523.25, 0.09, 'triangle', 0.08, 587.33, 0);
    this.playTone(659.25, 0.1, 'triangle', 0.08, 783.99, 0.06);
    this.playTone(1046.5, 0.16, 'sine', 0.07, 1046.5, 0.12);
  }

  playCoin() {
    this.playTone(987.77, 0.08, 'sine', 0.07, 1318.5, 0);
    this.playTone(1318.5, 0.18, 'sine', 0.07, 1567.98, 0.07);
  }

  playVoiceBlip(pitch = 1.0) {
    const base = 360 * pitch + (Math.random() - 0.5) * 45;
    this.playTone(base, 0.055, 'triangle', 0.045, base * 1.08);
  }

  playAnimal(kind: 'cow' | 'chicken' | 'duck') {
    if (kind === 'cow') {
      this.playTone(165, 0.32, 'sawtooth', 0.04, 132);
    } else if (kind === 'chicken') {
      this.playTone(640, 0.06, 'triangle', 0.055, 820);
      this.playTone(580, 0.07, 'triangle', 0.05, 760, 0.08);
    } else {
      this.playTone(420, 0.09, 'sawtooth', 0.04, 340);
      this.playTone(400, 0.09, 'sawtooth', 0.035, 310, 0.11);
    }
  }

  playToggle() {
    this.playTone(440, 0.06, 'sine', 0.06, 620);
  }

  playScriptTrigger() {
    this.playTone(587.33, 0.08, 'sine', 0.05, 880);
    this.playTone(880, 0.12, 'sine', 0.04, 1174.66, 0.06);
  }

  playStartChime() {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.playTone(n, 0.22, 'triangle', 0.065, n, i * 0.075);
    });
  }
}

export const audioEngine = new CozyAudioEngine();
