import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BGM_TRACKS, resolveBossBgmTrack, resolveWorldBgmTrack } from '../../src/audio/bgmTracks';
import { buildExpansion } from '../../src/content/expansion';
import type { ContentPack, StagePack } from '../../src/content/types';
import { validateContentPack } from '../../src/content/validator';

const contentPack = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/content/hiragana-stage1.json'), 'utf-8'),
) as ContentPack;
const stagePack = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/content/stages-world1.json'), 'utf-8'),
) as StagePack;

describe('Multi-Track World & Per-Boss-Stage BGM Resolution', () => {
  it('assigns a strictly unique BGM track and MP3 path to every boss stage across all 7 worlds', () => {
    validateContentPack(contentPack);
    const expansion = buildExpansion(contentPack.items);
    const allWorlds = [...stagePack.worlds, ...expansion.worlds];
    const bossStages = allWorlds.flatMap((w) => w.stages).filter((s) => s.isBossStage || Boolean(s.boss));

    expect(bossStages).toHaveLength(8);

    const trackIds = new Set<string>();
    const fileUrls = new Set<string>();

    for (const stage of bossStages) {
      const trackId = resolveBossBgmTrack(stage);
      expect(trackId).not.toBeNull();
      const spec = BGM_TRACKS[trackId!];
      expect(spec.isBoss).toBe(true);
      expect(spec.synth.percussive).toBe(true);
      expect(trackIds.has(trackId!)).toBe(false);
      expect(fileUrls.has(spec.fileUrl)).toBe(false);
      trackIds.add(trackId!);
      fileUrls.add(spec.fileUrl);
    }

    expect(trackIds.size).toBe(8);
    expect(fileUrls.size).toBe(8);
  });

  it('resolves distinct exploration tracks for Worlds 1-7 and null boss track for normal stages', () => {
    const expansion = buildExpansion(contentPack.items);
    const allWorlds = [...stagePack.worlds, ...expansion.worlds];
    const worldTracks = new Set<string>();

    for (const world of allWorlds) {
      const firstStage = world.stages[0]!;
      expect(resolveBossBgmTrack(firstStage)).toBeNull();
      const worldTrack = resolveWorldBgmTrack(firstStage);
      expect(BGM_TRACKS[worldTrack].isBoss).toBe(false);
      worldTracks.add(worldTrack);
    }

    expect(worldTracks.size).toBe(7);
  });
});
