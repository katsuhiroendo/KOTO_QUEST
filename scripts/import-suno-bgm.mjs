#!/usr/bin/env node
/**
 * Imports and loudness-normalizes Suno MP3 tracks placed in public/assets/audio/bgm/
 * and updates public/assets/audio/bgm/manifest.json automatically.
 *
 * Usage:
 *   node scripts/import-suno-bgm.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BGM_DIR = resolve(process.cwd(), 'public/assets/audio/bgm');

const TRACK_FILES = {
  home: 'home-title.mp3',
  clear: 'stage-clear.mp3',
  'world-1': 'world01-meadow.mp3',
  'world-2': 'world02-bamboo.mp3',
  'world-3': 'world03-katakana.mp3',
  'world-4': 'world04-harvest.mp3',
  'world-5': 'world05-kanji.mp3',
  'world-6': 'world06-scrolls.mp3',
  'world-7': 'world07-kingdom.mp3',
  'boss-stage-1-5': 'boss-stage-1-5.mp3',
  'boss-1-sakura-bell': 'boss-1-sakura-bell.mp3',
  'boss-2-thunder-tanuki': 'boss-2-thunder-tanuki.mp3',
  'boss-3-paper-raven': 'boss-3-paper-raven.mp3',
  'boss-4-harvest-fox': 'boss-4-harvest-fox.mp3',
  'boss-5-stone-lion': 'boss-5-stone-lion.mp3',
  'boss-6-scroll-serpent': 'boss-6-scroll-serpent.mp3',
  'boss-7-star-dragon': 'boss-7-star-dragon.mp3',
};

const shouldNormalize = process.argv.includes('--normalize');
const registered = {};

for (const [trackId, filename] of Object.entries(TRACK_FILES)) {
  const fullPath = resolve(BGM_DIR, filename);
  if (!existsSync(fullPath)) continue;

  if (shouldNormalize) {
    const tmpPath = resolve(BGM_DIR, `.tmp-${filename}`);
    console.log(`Normalizing ${filename} (-16 LUFS, 44.1kHz, 128kbps)...`);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        fullPath,
        '-vn',
        '-map_metadata',
        '-1',
        '-af',
        'loudnorm=I=-16:TP=-1.5:LRA=9,afade=t=in:st=0:d=0.03',
        '-ar',
        '44100',
        '-ac',
        '2',
        '-b:a',
        '128k',
        tmpPath,
      ],
      { stdio: 'inherit' },
    );
    unlinkSync(fullPath);
    renameSync(tmpPath, fullPath);
  }

  registered[trackId] = `./assets/audio/bgm/${filename}`;
}

const manifestPath = resolve(BGM_DIR, 'manifest.json');
writeFileSync(
  manifestPath,
  `${JSON.stringify({ version: '1.0.0', tracks: registered }, null, 2)}\n`,
  'utf-8',
);

console.log(`Updated ${manifestPath} with ${Object.keys(registered).length} track(s):`);
for (const [id, url] of Object.entries(registered)) {
  console.log(`  - ${id}: ${url}`);
}
