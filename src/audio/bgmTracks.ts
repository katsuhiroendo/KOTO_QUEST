import type { StageConfig } from '../content/types';

export type BgmTrackId =
  | 'home'
  | 'clear'
  | 'world-1'
  | 'world-2'
  | 'world-3'
  | 'world-4'
  | 'world-5'
  | 'world-6'
  | 'world-7'
  | 'boss-stage-1-5'
  | 'boss-1-sakura-bell'
  | 'boss-2-thunder-tanuki'
  | 'boss-3-paper-raven'
  | 'boss-4-harvest-fox'
  | 'boss-5-stone-lion'
  | 'boss-6-scroll-serpent'
  | 'boss-7-star-dragon';

export interface BgmSynthProfile {
  readonly stepMs: number;
  readonly melodyHz: readonly number[];
  readonly arpHz: readonly number[];
  readonly bassHz: readonly number[];
  readonly percussive: boolean;
}

export interface BgmTrackSpec {
  readonly id: BgmTrackId;
  readonly fileUrl: string;
  readonly fallbackFileUrl?: string;
  readonly isBoss: boolean;
  readonly labelJa: string;
  readonly synth: BgmSynthProfile;
}

const WORLD_SYNTH_BASE: BgmSynthProfile = {
  stepMs: 385,
  melodyHz: [
    587.33, 659.25, 739.99, 880.0, 987.77, 880.0, 739.99, 659.25,
    587.33, 739.99, 880.0, 1174.66, 987.77, 880.0, 739.99, 0,
    659.25, 739.99, 880.0, 739.99, 659.25, 587.33, 493.88, 587.33,
    739.99, 880.0, 987.77, 880.0, 739.99, 659.25, 587.33, 0,
  ],
  arpHz: [
    293.66, 440.0, 587.33, 440.0, 329.63, 493.88, 659.25, 493.88,
    369.99, 554.37, 739.99, 554.37, 293.66, 440.0, 587.33, 440.0,
  ],
  bassHz: [146.83, 0, 0, 0, 196.0, 0, 0, 0, 220.0, 0, 0, 0, 146.83, 0, 220.0, 0],
  percussive: false,
};

function transposeProfile(base: BgmSynthProfile, ratio: number, stepMs: number): BgmSynthProfile {
  return {
    stepMs,
    melodyHz: base.melodyHz.map((hz) => (hz > 0 ? Number((hz * ratio).toFixed(2)) : 0)),
    arpHz: base.arpHz.map((hz) => (hz > 0 ? Number((hz * ratio).toFixed(2)) : 0)),
    bassHz: base.bassHz.map((hz) => (hz > 0 ? Number((hz * ratio).toFixed(2)) : 0)),
    percussive: base.percussive,
  };
}

export const BGM_TRACKS: Readonly<Record<BgmTrackId, BgmTrackSpec>> = {
  home: {
    id: 'home',
    fileUrl: './assets/audio/bgm/home-title.mp3',
    isBoss: false,
    labelJa: 'ホーム・ワールドマップ',
    synth: {
      stepMs: 460,
      // Calm D major pentatonic over a slow koto pattern
      melodyHz: [
        587.33, 0, 739.99, 880.0, 0, 987.77, 880.0, 0, 739.99, 0, 659.25, 587.33, 0, 659.25, 739.99, 0,
        880.0, 0, 987.77, 1174.66, 0, 987.77, 880.0, 0, 739.99, 880.0, 659.25, 0, 587.33, 0, 0, 0,
      ],
      arpHz: [
        293.66, 440.0, 587.33, 440.0, 246.94, 369.99, 493.88, 369.99,
        196.0, 293.66, 392.0, 293.66, 220.0, 329.63, 440.0, 329.63,
      ],
      bassHz: [146.83, 0, 0, 0, 123.47, 0, 0, 0, 98.0, 0, 0, 0, 110.0, 0, 0, 0],
      percussive: false,
    },
  },
  clear: {
    id: 'clear',
    fileUrl: './assets/audio/bgm/stage-clear.mp3',
    isBoss: false,
    labelJa: 'ステージクリア',
    synth: {
      stepMs: 270,
      // Bright G major festival steps
      melodyHz: [
        783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 783.99, 0, 659.25, 783.99, 880.0, 987.77, 880.0, 0, 783.99, 0,
        783.99, 987.77, 1174.66, 1318.51, 1174.66, 987.77, 880.0, 0, 987.77, 880.0, 783.99, 659.25, 783.99, 0, 0, 0,
      ],
      arpHz: [
        392.0, 493.88, 587.33, 493.88, 392.0, 493.88, 587.33, 493.88,
        329.63, 392.0, 493.88, 392.0, 293.66, 369.99, 440.0, 369.99,
      ],
      bassHz: [196.0, 0, 0, 0, 196.0, 0, 0, 0, 164.81, 0, 0, 0, 146.83, 0, 0, 0],
      percussive: false,
    },
  },
  'world-1': {
    id: 'world-1',
    fileUrl: './assets/audio/bgm/world01-meadow.mp3',
    isBoss: false,
    labelJa: 'ワールド1：ひらがなの草原',
    synth: WORLD_SYNTH_BASE,
  },
  'world-2': {
    id: 'world-2',
    fileUrl: './assets/audio/bgm/world02-bamboo.mp3',
    fallbackFileUrl: './assets/audio/bgm/world01-meadow.mp3',
    isBoss: false,
    labelJa: 'ワールド2：雷鳴の渓谷',
    synth: transposeProfile(WORLD_SYNTH_BASE, 1.0595, 365),
  },
  'world-3': {
    id: 'world-3',
    fileUrl: './assets/audio/bgm/world03-katakana.mp3',
    fallbackFileUrl: './assets/audio/bgm/world01-meadow.mp3',
    isBoss: false,
    labelJa: 'ワールド3：折り紙の塔',
    synth: transposeProfile(WORLD_SYNTH_BASE, 1.1225, 345),
  },
  'world-4': {
    id: 'world-4',
    fileUrl: './assets/audio/bgm/world04-harvest.mp3',
    fallbackFileUrl: './assets/audio/bgm/world01-meadow.mp3',
    isBoss: false,
    labelJa: 'ワールド4：実りの街道',
    synth: transposeProfile(WORLD_SYNTH_BASE, 0.9439, 360),
  },
  'world-5': {
    id: 'world-5',
    fileUrl: './assets/audio/bgm/world05-kanji.mp3',
    fallbackFileUrl: './assets/audio/bgm/world01-meadow.mp3',
    isBoss: false,
    labelJa: 'ワールド5：石刻の山',
    synth: transposeProfile(WORLD_SYNTH_BASE, 0.8909, 375),
  },
  'world-6': {
    id: 'world-6',
    fileUrl: './assets/audio/bgm/world06-scrolls.mp3',
    fallbackFileUrl: './assets/audio/bgm/world01-meadow.mp3',
    isBoss: false,
    labelJa: 'ワールド6：文脈の水路',
    synth: transposeProfile(WORLD_SYNTH_BASE, 1.1892, 370),
  },
  'world-7': {
    id: 'world-7',
    fileUrl: './assets/audio/bgm/world07-kingdom.mp3',
    fallbackFileUrl: './assets/audio/bgm/world01-meadow.mp3',
    isBoss: false,
    labelJa: 'ワールド7：星巡りの城',
    synth: transposeProfile(WORLD_SYNTH_BASE, 1.2599, 340),
  },
  // 8 Distinct Boss Stage BGM Tracks (every boss stage has its own unique music!)
  'boss-stage-1-5': {
    id: 'boss-stage-1-5',
    fileUrl: './assets/audio/bgm/boss-stage-1-5.mp3',
    isBoss: true,
    labelJa: '1-5 中ボス：草原の守護者',
    synth: {
      stepMs: 245,
      // Energetic D Hirajoshi mid-boss duel
      melodyHz: [587.33, 659.25, 698.46, 880.0, 932.33, 880.0, 698.46, 659.25, 587.33, 0, 880.0, 932.33, 1174.66, 932.33, 880.0, 698.46],
      arpHz: [293.66, 440.0, 466.16, 440.0, 329.63, 440.0, 587.33, 440.0],
      bassHz: [146.83, 146.83, 0, 146.83, 174.61, 0, 164.81, 0],
      percussive: true,
    },
  },
  'boss-1-sakura-bell': {
    id: 'boss-1-sakura-bell',
    fileUrl: './assets/audio/bgm/boss-1-sakura-bell.mp3',
    isBoss: true,
    labelJa: '1-10 ボス：桜鐘（Sakura Bell）',
    synth: {
      stepMs: 230,
      // Graceful fierce E In-sen shrine bell duel
      melodyHz: [659.25, 698.46, 987.77, 1046.5, 987.77, 698.46, 659.25, 587.33, 659.25, 987.77, 1318.51, 1046.5, 987.77, 698.46, 659.25, 0],
      arpHz: [329.63, 493.88, 523.25, 493.88, 293.66, 493.88, 659.25, 493.88],
      bassHz: [164.81, 0, 164.81, 174.61, 146.83, 0, 164.81, 196.0],
      percussive: true,
    },
  },
  'boss-2-thunder-tanuki': {
    id: 'boss-2-thunder-tanuki',
    fileUrl: './assets/audio/bgm/boss-2-thunder-tanuki.mp3',
    isBoss: true,
    labelJa: '2-10 ボス：雷太鼓（Thunder Tanuki）',
    synth: {
      stepMs: 205,
      // Driving F# Taiko festival thunder rhythm
      melodyHz: [739.99, 739.99, 880.0, 987.77, 1108.73, 987.77, 880.0, 739.99, 659.25, 739.99, 1108.73, 1318.51, 1108.73, 987.77, 880.0, 0],
      arpHz: [369.99, 554.37, 369.99, 493.88, 329.63, 493.88, 369.99, 554.37],
      bassHz: [185.0, 185.0, 146.83, 185.0, 164.81, 164.81, 185.0, 220.0],
      percussive: true,
    },
  },
  'boss-3-paper-raven': {
    id: 'boss-3-paper-raven',
    fileUrl: './assets/audio/bgm/boss-3-paper-raven.mp3',
    isBoss: true,
    labelJa: '3-15 ボス：折り羽（Paper Raven）',
    synth: {
      stepMs: 195,
      // Razor-fast A minor cyber-shamisen storm
      melodyHz: [880.0, 987.77, 1046.5, 1318.51, 1174.66, 1046.5, 987.77, 880.0, 783.99, 880.0, 1046.5, 1567.98, 1318.51, 1174.66, 1046.5, 987.77],
      arpHz: [440.0, 523.25, 659.25, 523.25, 392.0, 493.88, 659.25, 493.88],
      bassHz: [110.0, 0, 110.0, 130.81, 146.83, 0, 164.81, 146.83],
      percussive: true,
    },
  },
  'boss-4-harvest-fox': {
    id: 'boss-4-harvest-fox',
    fileUrl: './assets/audio/bgm/boss-4-harvest-fox.mp3',
    isBoss: true,
    labelJa: '4-15 ボス：筆ギツネ（Harvest Fox）',
    synth: {
      stepMs: 215,
      // Playful yet fiery G Miyako-bushi kitsune dance
      melodyHz: [783.99, 830.61, 1046.5, 1174.66, 1244.51, 1174.66, 1046.5, 830.61, 783.99, 1046.5, 1174.66, 1567.98, 1244.51, 1174.66, 1046.5, 0],
      arpHz: [392.0, 523.25, 587.33, 523.25, 311.13, 466.16, 587.33, 466.16],
      bassHz: [196.0, 0, 196.0, 207.65, 174.61, 0, 196.0, 146.83],
      percussive: true,
    },
  },
  'boss-5-stone-lion': {
    id: 'boss-5-stone-lion',
    fileUrl: './assets/audio/bgm/boss-5-stone-lion.mp3',
    isBoss: true,
    labelJa: '5-20 ボス：赤岩の獅子（Stone Lion）',
    synth: {
      stepMs: 240,
      // Heavy C Phrygian fortress komainu stomp
      melodyHz: [523.25, 554.37, 659.25, 783.99, 830.61, 783.99, 659.25, 554.37, 523.25, 659.25, 783.99, 1046.5, 830.61, 783.99, 659.25, 523.25],
      arpHz: [261.63, 392.0, 415.3, 392.0, 277.18, 392.0, 523.25, 392.0],
      bassHz: [130.81, 130.81, 138.59, 0, 130.81, 130.81, 196.0, 138.59],
      percussive: true,
    },
  },
  'boss-6-scroll-serpent': {
    id: 'boss-6-scroll-serpent',
    fileUrl: './assets/audio/bgm/boss-6-scroll-serpent.mp3',
    isBoss: true,
    labelJa: '6-20 ボス：水巻の白蛇（Scroll Serpent）',
    synth: {
      stepMs: 210,
      // Swirling B Iwato mystical water serpent
      melodyHz: [493.88, 523.25, 659.25, 698.46, 880.0, 698.46, 659.25, 523.25, 493.88, 659.25, 880.0, 987.77, 880.0, 698.46, 659.25, 523.25],
      arpHz: [246.94, 329.63, 440.0, 329.63, 261.63, 349.23, 493.88, 349.23],
      bassHz: [123.47, 0, 130.81, 164.81, 123.47, 0, 174.61, 164.81],
      percussive: true,
    },
  },
  'boss-7-star-dragon': {
    id: 'boss-7-star-dragon',
    fileUrl: './assets/audio/bgm/boss-7-star-dragon.mp3',
    isBoss: true,
    labelJa: '7-10 最終ボス：星冠の龍（Star Dragon）',
    synth: {
      stepMs: 185,
      // Grand celestial D harmonic/Japanese epic finale
      melodyHz: [587.33, 659.25, 880.0, 1174.66, 1318.51, 1174.66, 1046.5, 987.77, 880.0, 1174.66, 1318.51, 1567.98, 1760.0, 1567.98, 1318.51, 1174.66],
      arpHz: [293.66, 440.0, 587.33, 880.0, 329.63, 493.88, 659.25, 987.77],
      bassHz: [146.83, 146.83, 174.61, 196.0, 220.0, 220.0, 196.0, 146.83],
      percussive: true,
    },
  },
};

const BOSS_ART_TO_TRACK: Readonly<Record<string, BgmTrackId>> = {
  'sakura-bell': 'boss-1-sakura-bell',
  'thunder-tanuki': 'boss-2-thunder-tanuki',
  'paper-raven': 'boss-3-paper-raven',
  'harvest-fox': 'boss-4-harvest-fox',
  'stone-lion': 'boss-5-stone-lion',
  'scroll-serpent': 'boss-6-scroll-serpent',
  'star-dragon': 'boss-7-star-dragon',
};

export function resolveWorldBgmTrack(stage: StageConfig): BgmTrackId {
  const match = /^stage-(\d+)-/.exec(stage.id);
  const worldNum = match ? Number(match[1]) : 1;
  const clamped = Math.max(1, Math.min(7, worldNum));
  return `world-${clamped}` as BgmTrackId;
}

export function resolveBossBgmTrack(stage: StageConfig): BgmTrackId | null {
  if (!stage.isBossStage && !stage.boss) return null;
  if (stage.boss?.art) {
    const mapped = BOSS_ART_TO_TRACK[stage.boss.art];
    if (mapped) return mapped;
  }
  if (stage.id === 'stage-1-5') {
    return 'boss-stage-1-5';
  }
  // Safe fallback for any future boss stage
  const match = /^stage-(\d+)-/.exec(stage.id);
  const worldNum = match ? Number(match[1]) : 1;
  const byWorld: readonly BgmTrackId[] = [
    'boss-1-sakura-bell',
    'boss-2-thunder-tanuki',
    'boss-3-paper-raven',
    'boss-4-harvest-fox',
    'boss-5-stone-lion',
    'boss-6-scroll-serpent',
    'boss-7-star-dragon',
  ];
  return byWorld[Math.max(0, Math.min(byWorld.length - 1, worldNum - 1))] ?? 'boss-1-sakura-bell';
}
