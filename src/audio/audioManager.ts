import type { UserSettings } from '../learning/types';
import { BGM_TRACKS, type BgmTrackId } from './bgmTracks';

interface BgmManifest {
  readonly tracks?: Readonly<Record<string, string>>;
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmPlaying = false;
  private bgmStep = 0;
  private bgmDucked = false;
  private bgmTrackId: BgmTrackId = 'world-1';
  private bgmPlaySerial = 0;
  private bgmBufferSource: AudioBufferSourceNode | null = null;
  private bgmManifestPromise: Promise<Readonly<Record<string, string>>> | null = null;
  private readonly bgmBufferCache = new Map<string, AudioBuffer | null>();

  private bgmVolume = 0.45;
  private sfxVolume = 0.75;
  private voiceVolume = 0.95;

  private readonly voiceBufferCache = new Map<string, AudioBuffer | null>();
  private readonly voiceFetchInflight = new Map<string, Promise<AudioBuffer | null>>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private duckRestoreTimer: number | null = null;

  private readonly voiceAssetBySurface: Readonly<Record<string, string>> = {
    あ: './assets/audio/voice/hiragana-a.mp3?v=2',
    い: './assets/audio/voice/hiragana-i.mp3?v=2',
    う: './assets/audio/voice/hiragana-u.mp3?v=2',
    え: './assets/audio/voice/hiragana-e.mp3?v=2',
    お: './assets/audio/voice/hiragana-o.mp3?v=2',
    あい: './assets/audio/voice/word-ai.mp3?v=2',
    いえ: './assets/audio/voice/word-ie.mp3?v=2',
    うえ: './assets/audio/voice/word-ue.mp3?v=2',
    あおい: './assets/audio/voice/word-aoi.mp3?v=2',
  };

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

  /** Silences everything while the tab is in the background; resumes only audio that was already unlocked. */
  public setPageHidden(hidden: boolean): void {
    if (!this.ctx) return;
    void (hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => undefined);
  }

  private updateBgmGain(): void {
    if (!this.ctx || !this.bgmGain) return;
    // KQ-ARCADE-002 Section 34: duck BGM to ~30% (25-40% target) during Japanese voice playback
    const duckFactor = this.bgmDucked ? 0.3 : 1.0;
    const baseGain = this.bgmBufferSource ? 0.65 : 0.2;
    const target = this.bgmVolume * baseGain * duckFactor;
    const timeConstant = this.bgmDucked ? 0.05 : 0.1;
    this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, timeConstant);
  }

  private setBgmDucked(ducked: boolean): void {
    this.bgmDucked = ducked;
    this.updateBgmGain();
  }

  private async loadBgmManifest(): Promise<Readonly<Record<string, string>>> {
    if (!this.bgmManifestPromise) {
      this.bgmManifestPromise = fetch('./assets/audio/bgm/manifest.json')
        .then(async (res) => {
          if (!res.ok) return {};
          const parsed = (await res.json()) as BgmManifest;
          return parsed.tracks ?? {};
        })
        .catch(() => ({}));
    }
    return this.bgmManifestPromise;
  }

  private async decodeBgmUrl(url: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    if (this.bgmBufferCache.has(url)) {
      return this.bgmBufferCache.get(url) ?? null;
    }
    try {
      const res = await fetch(url);
      if (!res.ok) {
        this.bgmBufferCache.set(url, null);
        return null;
      }
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType.includes('text/html')) {
        this.bgmBufferCache.set(url, null);
        return null;
      }
      const buf = await res.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(buf.slice(0));
      this.bgmBufferCache.set(url, decoded);
      return decoded;
    } catch {
      this.bgmBufferCache.set(url, null);
      return null;
    }
  }

  private async tryStartRecordedBgm(trackId: BgmTrackId, serial: number): Promise<boolean> {
    if (!this.ctx || !this.bgmGain) return false;
    const spec = BGM_TRACKS[trackId];
    const manifestTracks = await this.loadBgmManifest();
    if (!this.bgmPlaying || serial !== this.bgmPlaySerial) return false;

    // Zero-404 manifest check: only fetch MP3 files registered in public/assets/audio/bgm/manifest.json
    const primaryUrl = manifestTracks[trackId];
    const fallbackUrl = !spec.isBoss && spec.fallbackFileUrl ? manifestTracks['world-1'] : undefined;
    const targetUrl = primaryUrl ?? fallbackUrl;
    if (!targetUrl) return false;

    const decoded = await this.decodeBgmUrl(targetUrl);
    if (!decoded || !this.bgmPlaying || serial !== this.bgmPlaySerial || !this.ctx || !this.bgmGain) {
      return false;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = decoded;
    src.loop = true;
    src.connect(this.bgmGain);
    this.bgmBufferSource = src;
    this.updateBgmGain();
    src.start();
    return true;
  }

  /** True while a recorded MP3 is playing, false while the built-in synth stands in for it. */
  public isRecordedBgmPlaying(): boolean {
    return this.bgmBufferSource !== null;
  }

  public getCurrentBgmTrack(): BgmTrackId {
    return this.bgmTrackId;
  }

  public startBgm(trackId?: BgmTrackId): void {
    const nextTrack = trackId ?? this.bgmTrackId;
    if (this.bgmPlaying && nextTrack === this.bgmTrackId) return;

    if (this.bgmPlaying) {
      this.stopBgm();
    }

    this.bgmTrackId = nextTrack;
    this.unlock();
    this.bgmPlaying = true;
    this.bgmStep = 0;
    this.bgmPlaySerial += 1;
    const serial = this.bgmPlaySerial;

    // Prefer Suno studio MP3 registered in public/assets/audio/bgm/manifest.json; fall back to distinct per-track synth
    void this.tryStartRecordedBgm(nextTrack, serial).then((startedFile) => {
      if (!startedFile && this.bgmPlaying && serial === this.bgmPlaySerial && this.bgmTimer === null) {
        this.startFallbackSynthBgm(nextTrack);
      }
    });
  }

  private startFallbackSynthBgm(trackId: BgmTrackId): void {
    const profile = BGM_TRACKS[trackId].synth;
    const tick = (): void => {
      if (!this.bgmPlaying || !this.ctx || !this.bgmGain || this.bgmVolume <= 0.001) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const mHz = profile.melodyHz[this.bgmStep % profile.melodyHz.length] ?? 0;
      const kHz = profile.arpHz[this.bgmStep % profile.arpHz.length] ?? 0;
      const bHz = profile.bassHz[this.bgmStep % profile.bassHz.length] ?? 0;

      // 1. Lead melody (airy Japanese flute in exploration / bright shamisen-lead in boss fights)
      if (mHz > 0) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        osc.type = profile.percussive ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(mHz, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(profile.percussive ? 2600 : 2200, now);
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(profile.percussive ? 0.2 : 0.36, now + (profile.percussive ? 0.014 : 0.055));
        env.gain.exponentialRampToValueAtTime(0.001, now + (profile.percussive ? 0.24 : 0.44));
        osc.connect(filter);
        filter.connect(env);
        env.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + (profile.percussive ? 0.26 : 0.46));
      }

      // 2. Plucked koto / shamisen arpeggio
      if (kHz > 0) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(kHz, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(profile.percussive ? 2400 : 1900, now);
        filter.frequency.exponentialRampToValueAtTime(520, now + 0.2);
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.26, now + 0.01);
        env.gain.exponentialRampToValueAtTime(0.001, now + (profile.percussive ? 0.2 : 0.34));
        osc.connect(filter);
        filter.connect(env);
        env.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + (profile.percussive ? 0.22 : 0.36));
      }

      // 3. Bass pulse / Taiko drum accent on boss tracks
      if (bHz > 0) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bHz, now);
        if (profile.percussive) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(55, bHz * 0.65), now + 0.16);
        }
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(profile.percussive ? 0.42 : 0.34, now + (profile.percussive ? 0.01 : 0.09));
        env.gain.exponentialRampToValueAtTime(0.001, now + (profile.percussive ? 0.22 : 1.35));
        osc.connect(env);
        env.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + (profile.percussive ? 0.24 : 1.4));
      }

      this.bgmStep += 1;
    };

    tick();
    this.bgmTimer = window.setInterval(tick, profile.stepMs);
  }

  public stopBgm(): void {
    this.bgmPlaying = false;
    this.bgmPlaySerial += 1;
    if (this.bgmBufferSource) {
      try {
        this.bgmBufferSource.stop();
      } catch {
        // Ignore already-stopped source
      }
      this.bgmBufferSource.disconnect();
      this.bgmBufferSource = null;
    }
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

  public playCursorMove(): void {
    this.playTone({ freq: 720, endFreq: 880, duration: 0.045, type: 'triangle', gain: 0.14 });
  }

  public playMenuSelect(): void {
    this.playTone({ freq: 587.33, endFreq: 880, duration: 0.075, type: 'triangle', gain: 0.18 });
  }

  public playCommandConfirm(): void {
    this.playTone({ freq: 659.25, endFreq: 987.77, duration: 0.07, type: 'triangle', gain: 0.18 });
  }

  public playRoundStart(): void {
    const notes = [440, 587.33, 880];
    notes.forEach((hz, i) => {
      this.playTone({ freq: hz, duration: 0.16, type: 'triangle', gain: 0.2, delay: i * 0.065 });
    });
  }

  public playSpellReady(): void {
    const notes = [783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((hz, i) => {
      this.playTone({ freq: hz, duration: 0.2, type: 'sine', gain: 0.22, delay: i * 0.05 });
    });
  }

  public playSpecialMagic(): void {
    this.playTone({ freq: 523.25, endFreq: 1567.98, duration: 0.3, type: 'sine', gain: 0.28 });
    this.playTone({ freq: 783.99, endFreq: 2093.0, duration: 0.32, type: 'triangle', gain: 0.22, delay: 0.05 });
    this.playTone({ freq: 1318.51, duration: 0.38, type: 'sine', gain: 0.24, delay: 0.18 });
  }

  public playHpDamage(): void {
    this.playTone({ freq: 160, endFreq: 88, duration: 0.18, type: 'sawtooth', gain: 0.14 });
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

  /**
   * Plays the recorded voice for `text` when there is one; otherwise the speech
   * synthesizer reads `speechText` (e.g. 白 for しろ, so homophones get the right accent).
   */
  public speakJapanese(text: string, audioPath?: string | null, speechText?: string): void {
    if (this.voiceVolume <= 0.001) return;
    if (typeof window === 'undefined') return;

    this.stopCurrentVoice();

    const resolvedUrl = this.resolveVoiceUrl(text, audioPath);
    if (resolvedUrl) {
      void this.playRecordedVoice(resolvedUrl, speechText ?? text);
      return;
    }

    this.speakWithSpeechSynthesis(speechText ?? text);
  }

  private resolveVoiceUrl(text: string, audioPath?: string | null): string | null {
    // The question's own file first: words with the same kana (木/気, 三/山) have their own accent.
    if (audioPath && audioPath.trim().length > 0) {
      return audioPath.startsWith('./') || audioPath.startsWith('/') ? audioPath : `./${audioPath}`;
    }
    return this.voiceAssetBySurface[text] ?? null;
  }

  private stopCurrentVoice(): void {
    if (this.duckRestoreTimer !== null) {
      window.clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
      } catch {
        // Ignore already-stopped source
      }
      this.activeVoiceSource = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch {
        // Ignore pause errors
      }
      this.activeHtmlAudio = null;
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech cancel errors
      }
    }
  }

  private async loadVoiceBuffer(url: string): Promise<AudioBuffer | null> {
    if (this.voiceBufferCache.has(url)) {
      return this.voiceBufferCache.get(url) ?? null;
    }
    const existing = this.voiceFetchInflight.get(url);
    if (existing) return existing;

    const promise = (async (): Promise<AudioBuffer | null> => {
      try {
        this.unlock();
        if (!this.ctx) return null;
        const res = await fetch(url);
        if (!res.ok) {
          this.voiceBufferCache.set(url, null);
          return null;
        }
        const arrayBuf = await res.arrayBuffer();
        const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
        this.voiceBufferCache.set(url, decoded);
        return decoded;
      } catch {
        this.voiceBufferCache.set(url, null);
        return null;
      } finally {
        this.voiceFetchInflight.delete(url);
      }
    })();

    this.voiceFetchInflight.set(url, promise);
    return promise;
  }

  private async playRecordedVoice(url: string, fallbackText: string): Promise<void> {
    try {
      this.unlock();
      if (this.ctx && this.ctx.state === 'running') {
        const buffer = await this.loadVoiceBuffer(url);
        if (buffer && this.ctx) {
          const src = this.ctx.createBufferSource();
          const gain = this.ctx.createGain();
          src.buffer = buffer;
          gain.gain.setValueAtTime(this.voiceVolume, this.ctx.currentTime);
          src.connect(gain);
          gain.connect(this.ctx.destination);

          this.activeVoiceSource = src;
          this.setBgmDucked(true);
          const restoreMs = Math.max(400, Math.ceil(buffer.duration * 1000) + 180);
          this.duckRestoreTimer = window.setTimeout(() => this.setBgmDucked(false), restoreMs);
          src.onended = () => {
            if (this.activeVoiceSource === src) {
              this.activeVoiceSource = null;
            }
            if (this.duckRestoreTimer !== null) {
              window.clearTimeout(this.duckRestoreTimer);
              this.duckRestoreTimer = null;
            }
            this.setBgmDucked(false);
          };
          src.start();
          return;
        }
      }

      // Secondary high-quality path: native HTMLAudioElement playback
      const audioEl = new Audio(url);
      audioEl.volume = this.voiceVolume;
      this.activeHtmlAudio = audioEl;
      this.setBgmDucked(true);
      this.duckRestoreTimer = window.setTimeout(() => this.setBgmDucked(false), 2200);
      audioEl.onended = () => {
        if (this.activeHtmlAudio === audioEl) {
          this.activeHtmlAudio = null;
        }
        if (this.duckRestoreTimer !== null) {
          window.clearTimeout(this.duckRestoreTimer);
          this.duckRestoreTimer = null;
        }
        this.setBgmDucked(false);
      };
      audioEl.onerror = () => {
        this.setBgmDucked(false);
        this.speakWithSpeechSynthesis(fallbackText);
      };
      await audioEl.play();
    } catch {
      this.setBgmDucked(false);
      this.speakWithSpeechSynthesis(fallbackText);
    }
  }

  private pickBestJapaneseVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
    const jaVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ja'));
    if (jaVoices.length === 0) return undefined;

    const scoreVoice = (v: SpeechSynthesisVoice): number => {
      const name = v.name.toLowerCase();
      if (name.includes('google')) return 100;
      if (name.includes('neural') || name.includes('natural')) return 95;
      if (name.includes('premium') || name.includes('enhanced') || name.includes('siri')) return 90;
      if (name.includes('o-ren') || name.includes('hattori') || name.includes('otoya')) return 70;
      if (name.includes('kyoko')) return 40;
      if (name.includes('eddy') || name.includes('flo') || name.includes('grand') || name.includes('reed') || name.includes('rocko') || name.includes('sandy') || name.includes('shelley')) {
        return 10;
      }
      return 50;
    };

    return [...jaVoices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
  }

  private speakWithSpeechSynthesis(text: string): void {
    if (!('speechSynthesis' in window)) return;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ja-JP';
      utterance.rate = 0.96;
      utterance.pitch = 1.0;
      utterance.volume = this.voiceVolume;

      const bestVoice = this.pickBestJapaneseVoice(window.speechSynthesis.getVoices());
      if (bestVoice) {
        utterance.voice = bestVoice;
      }

      this.setBgmDucked(true);
      this.duckRestoreTimer = window.setTimeout(() => this.setBgmDucked(false), 1800);
      utterance.onend = () => {
        if (this.duckRestoreTimer !== null) {
          window.clearTimeout(this.duckRestoreTimer);
          this.duckRestoreTimer = null;
        }
        this.setBgmDucked(false);
      };
      utterance.onerror = () => {
        if (this.duckRestoreTimer !== null) {
          window.clearTimeout(this.duckRestoreTimer);
          this.duckRestoreTimer = null;
        }
        this.setBgmDucked(false);
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      this.setBgmDucked(false);
    }
  }
}
