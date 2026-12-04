import type { UserSettings } from '../learning/types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmPlaying = false;
  private bgmStep = 0;
  private bgmDucked = false;

  private bgmVolume = 0.45;
  private sfxVolume = 0.75;
  private voiceVolume = 0.95;

  // Pleasant Japanese pentatonic meadow melody (C5, D5, E5, G5, A5, C6)
  private readonly melodyHz: readonly number[] = [
    523.25, 659.25, 783.99, 659.25,
    880.0, 783.99, 659.25, 587.33,
    523.25, 587.33, 659.25, 783.99,
    659.25, 587.33, 523.25, 0,
  ];
  private readonly bassHz: readonly number[] = [
    261.63, 0, 196.0, 0,
    220.0, 0, 196.0, 0,
    174.61, 0, 196.0, 0,
    261.63, 0, 196.0, 0,
  ];

  // Musical pentatonic pitch ratios for escalating combo satisfaction
  private readonly comboPitchRatios: readonly number[] = [1.0, 1.06, 1.12, 1.19, 1.26, 1.34, 1.42, 1.5];

  public applySettings(settings: Pick<UserSettings, 'bgmVolume' | 'sfxVolume' | 'voiceVolume'>): void {
    this.bgmVolume = Math.max(0, Math.min(1, settings.bgmVolume));
    this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    this.voiceVolume = Math.max(0, Math.min(1, settings.voiceVolume));
    this.updateBgmGain();
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.connect(this.ctx.destination);
      this.updateBgmGain();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  private updateBgmGain(): void {
    if (!this.ctx || !this.bgmGain) return;
    const duckFactor = this.bgmDucked ? 0.22 : 1.0;
    const target = this.bgmVolume * 0.14 * duckFactor;
    this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
  }

  private setBgmDucked(ducked: boolean): void {
    this.bgmDucked = ducked;
    this.updateBgmGain();
  }

  public startBgm(): void {
    if (this.bgmPlaying) return;
    this.unlock();
    this.bgmPlaying = true;
    this.bgmStep = 0;

    const tick = (): void => {
      if (!this.bgmPlaying || !this.ctx || !this.bgmGain || this.bgmVolume <= 0.001) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const idx = this.bgmStep % this.melodyHz.length;
      const mHz = this.melodyHz[idx] ?? 0;
      const bHz = this.bassHz[idx] ?? 0;

      if (mHz > 0) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(mHz, now);
        env.gain.setValueAtTime(0.001, now);
        env.gain.exponentialRampToValueAtTime(0.58, now + 0.025);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.connect(env);
        env.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.38);
      }

      if (bHz > 0) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bHz, now);
        env.gain.setValueAtTime(0.001, now);
        env.gain.exponentialRampToValueAtTime(0.42, now + 0.04);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
        osc.connect(env);
        env.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.55);
      }

      this.bgmStep += 1;
    };

    tick();
    this.bgmTimer = window.setInterval(tick, 410);
  }

  public stopBgm(): void {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playTone(params: {
    freq: number;
    endFreq?: number;
    duration: number;
    type?: OscillatorType;
    gain?: number;
    delay?: number;
  }): void {
    if (this.sfxVolume <= 0.001) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + (params.delay ?? 0);
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = params.type ?? 'triangle';
    osc.frequency.setValueAtTime(params.freq, now);
    if (params.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(params.endFreq, now + params.duration);
    }

    const peak = (params.gain ?? 0.25) * this.sfxVolume;
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.002, peak), now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, now + params.duration);

    osc.connect(env);
    env.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + params.duration + 0.02);
  }

  public playJump(): void {
    this.playTone({ freq: 280, endFreq: 610, duration: 0.13, type: 'sine', gain: 0.22 });
  }

  public playBounce(): void {
    // Festive bouncy taiko + ascending spring chime
    this.playTone({ freq: 145, endFreq: 95, duration: 0.12, type: 'sine', gain: 0.3 });
    this.playTone({ freq: 340, endFreq: 920, duration: 0.22, type: 'triangle', gain: 0.24, delay: 0.02 });
  }

  public playCoin(): void {
    this.playTone({ freq: 987.77, duration: 0.08, type: 'sine', gain: 0.2 });
    this.playTone({ freq: 1318.51, duration: 0.17, type: 'sine', gain: 0.23, delay: 0.065 });
  }

  public playScroll(): void {
    // Mystical Japanese harp shimmer for collecting a Secret Word Scroll
    const notes = [587.33, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((hz, i) => {
      this.playTone({
        freq: hz,
        duration: 0.24,
        type: 'triangle',
        gain: 0.22,
        delay: i * 0.055,
      });
    });
  }

  public playCorrect(combo = 1): void {
    const idx = Math.min(this.comboPitchRatios.length - 1, Math.max(0, combo - 1));
    const ratio = this.comboPitchRatios[idx] ?? 1.0;

    this.playTone({ freq: 523.25 * ratio, duration: 0.11, type: 'triangle', gain: 0.26, delay: 0 });
    this.playTone({ freq: 659.25 * ratio, duration: 0.12, type: 'triangle', gain: 0.26, delay: 0.065 });
    this.playTone({ freq: 783.99 * ratio, duration: 0.24, type: 'triangle', gain: 0.29, delay: 0.13 });

    // Lush sparkling bonus chord on every 3-combo milestone
    if (combo >= 3 && combo % 3 === 0) {
      this.playTone({ freq: 1046.5 * ratio, duration: 0.34, type: 'sine', gain: 0.24, delay: 0.19 });
      this.playTone({ freq: 1318.5 * ratio, duration: 0.36, type: 'sine', gain: 0.2, delay: 0.24 });
    }
  }

  public playMagic(): void {
    this.playTone({ freq: 660, endFreq: 1480, duration: 0.22, type: 'sine', gain: 0.2 });
    this.playTone({ freq: 990, endFreq: 1980, duration: 0.24, type: 'triangle', gain: 0.16, delay: 0.05 });
  }

  public playDefeat(): void {
    this.playTone({ freq: 520, endFreq: 1180, duration: 0.16, type: 'sine', gain: 0.24 });
    this.playTone({ freq: 220, endFreq: 120, duration: 0.1, type: 'triangle', gain: 0.22 });
  }

  public playWrong(): void {
    this.playTone({ freq: 240, endFreq: 175, duration: 0.18, type: 'sine', gain: 0.24 });
    this.playTone({ freq: 185, endFreq: 148, duration: 0.22, type: 'triangle', gain: 0.18, delay: 0.11 });
  }

  public playGateOpen(): void {
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      this.playTone({
        freq: hz,
        duration: i === notes.length - 1 ? 0.42 : 0.16,
        type: 'triangle',
        gain: 0.26,
        delay: i * 0.08,
      });
    });
  }

  public playStageClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((hz, i) => {
      this.playTone({
        freq: hz,
        duration: i === notes.length - 1 ? 0.6 : 0.15,
        type: 'triangle',
        gain: 0.28,
        delay: i * 0.1,
      });
    });
  }

  public playGameOver(): void {
    const notes = [392, 349.23, 329.63, 261.63];
    notes.forEach((hz, i) => {
      this.playTone({
        freq: hz,
        duration: 0.22,
        type: 'sine',
        gain: 0.22,
        delay: i * 0.16,
      });
    });
  }

  public speakJapanese(text: string): void {
    if (this.voiceVolume <= 0.001) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ja-JP';
      utterance.rate = 0.88;
      utterance.pitch = 1.05;
      utterance.volume = this.voiceVolume;

      const voices = window.speechSynthesis.getVoices();
      const jaVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
      if (jaVoice) {
        utterance.voice = jaVoice;
      }

      this.setBgmDucked(true);
      const restoreTimer = window.setTimeout(() => this.setBgmDucked(false), 1800);
      utterance.onend = () => {
        window.clearTimeout(restoreTimer);
        this.setBgmDucked(false);
      };
      utterance.onerror = () => {
        window.clearTimeout(restoreTimer);
        this.setBgmDucked(false);
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      this.setBgmDucked(false);
    }
  }
}
