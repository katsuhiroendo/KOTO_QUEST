// Generates one voice file per question with the intended accent (docs/spec/learning-content.md, KI-011).
//
//   1. Start AivisSpeech (engine on http://127.0.0.1:10101) with the voice model 「まお」.
//   2. node scripts/generate-voice.mjs            (all items)
//      node scripts/generate-voice.mjs lesson-40-2 (only these ids)
//
// For each item the accent is looked up through the kanji that carries the meaning (しろ → 白, もも → 桃).
// The reading the engine would speak must equal the answer kana, or no file is written.
// Output: public/assets/audio/voice/items/<id>.mp3 (48 kHz mono, -15 LUFS) and docs/content/VOICE_ACCENTS.md.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const ENGINE = process.env.AIVIS_ENGINE ?? 'http://127.0.0.1:10101';
const SPEAKER_NAME = 'まお';
const STYLE_NAME = 'ノーマル';
const OUT_DIR = resolve('public/assets/audio/voice/items');
const REPORT = resolve('docs/content/VOICE_ACCENTS.md');

const toKatakana = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
const VOWEL = { ア: 'ア', イ: 'イ', ウ: 'ウ', エ: 'エ', オ: 'オ' };
const vowelOf = (mora) => {
  const rows = { ア: 'アカガサザタダナハバパマヤャラワァ', イ: 'イキギシジチヂニヒビピミリィ', ウ: 'ウクグスズツヅヌフブプムユュルゥヴ', エ: 'エケゲセゼテデネヘベペメレェ', オ: 'オコゴソゾトドノホボポモヨョロヲォ' };
  const last = mora.at(-1);
  return Object.keys(rows).find((v) => rows[v].includes(last)) ?? '';
};
/** Spoken form for comparing: katakana, long-vowel mark as its vowel, ヲ ヂ ヅ as オ ジ ズ. */
function normalise(text) {
  const kata = toKatakana(text).replace(/ヲ/g, 'オ').replace(/ヂ/g, 'ジ').replace(/ヅ/g, 'ズ');
  let out = '';
  for (const c of kata) {
    const prev = vowelOf(out);
    if (c === 'ー') out += VOWEL[prev] ?? '';
    // Long vowels as spoken: おう → オオ (がっこう), えい → エエ (せんせい).
    else if (c === 'ウ' && prev === 'オ') out += 'オ';
    else if (c === 'イ' && prev === 'エ') out += 'エ';
    else out += c;
  }
  return out;
}

async function engine(path, init) {
  const res = await fetch(`${ENGINE}${path}`, init);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${await res.text()}`);
  return res;
}

async function speakerId() {
  const speakers = await (await engine('/speakers')).json();
  const style = speakers.find((s) => s.name === SPEAKER_NAME)?.styles.find((st) => st.name === STYLE_NAME);
  if (!style) throw new Error(`Voice ${SPEAKER_NAME} ${STYLE_NAME} is not installed in AivisSpeech`);
  return style.id;
}

const spokenOf = (query) => query.accent_phrases.flatMap((p) => p.moras.map((m) => m.text)).join('');

/** Pitch pattern in kana: ↗ where the voice rises, ↘ where it falls (あ↘め 雨, た↗ま↘ご, し↗ろ). */
function accentPattern(query) {
  return query.accent_phrases
    .map((p) => {
      const moras = p.moras.map((m) => m.text);
      const a = p.accent;
      if (moras.length === 1) return moras[0]; // one mora alone: no audible accent
      if (a === 1) return `${moras[0]}↘${moras.slice(1).join('')}`;
      const rise = `${moras[0]}↗${moras.slice(1, a).join('')}`;
      return a >= moras.length ? rise : `${rise}↘${moras.slice(a).join('')}`;
    })
    .join('｜');
}

async function main() {
  const only = new Set(process.argv.slice(2));
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  const { buildExpansion } = await vite.ssrLoadModule('/src/content/expansion.ts');
  await vite.close();
  const base = JSON.parse(readFileSync('public/content/hiragana-stage1.json', 'utf8')).items;
  const items = [...base, ...buildExpansion(base).items];
  const table = JSON.parse(readFileSync('scripts/voice-accent-sources.json', 'utf8'));
  const sources = table.sources;
  const fixedAccent = table.accent;
  const kanjiByKana = new Map();
  for (const item of items) {
    if (item.script !== 'kanji') continue;
    kanjiByKana.set(item.kana, [...new Set([...(kanjiByKana.get(item.kana) ?? []), item.surface])]);
  }

  const speaker = await speakerId();
  mkdirSync(OUT_DIR, { recursive: true });
  const work = join(tmpdir(), `koto-voice-${process.pid}`);
  mkdirSync(work, { recursive: true });
  const rows = [];
  const failures = [];

  for (const item of items) {
    if (only.size && !only.has(item.id)) continue;
    // Items that already have a teacher-checked recording keep it.
    if (item.audio && !item.audio.includes('/items/')) {
      rows.push({ item, spoken: item.kana, pattern: '（既存の録音）', source: item.audio });
      continue;
    }
    const expected = normalise(item.speech ?? item.kana);
    const candidates = [];
    if (item.script === 'kanji') candidates.push(item.surface);
    if (item.script !== 'kanji' && sources[item.kana]) candidates.push(sources[item.kana]);
    const twins = kanjiByKana.get(item.kana) ?? [];
    if (item.script !== 'kanji' && twins.length === 1) candidates.push(twins[0]);
    candidates.push(item.speech ?? item.kana);
    // は and へ alone are read as the particles わ and え; the katakana letter is read as written.
    candidates.push(toKatakana(item.speech ?? item.kana));

    let chosen = null;
    for (const text of candidates) {
      const query = await (await engine(`/audio_query?text=${encodeURIComponent(text)}&speaker=${speaker}`, { method: 'POST' })).json();
      if (normalise(spokenOf(query)) === expected) {
        chosen = { text, query };
        break;
      }
    }
    if (!chosen) {
      failures.push(`${item.id} ${item.surface}（${item.kana}）: no lookup text gives this reading`);
      continue;
    }
    if (fixedAccent[item.id] !== undefined) {
      const phrase = chosen.query.accent_phrases[0];
      phrase.accent = fixedAccent[item.id] === 0 ? phrase.moras.length : fixedAccent[item.id];
      chosen.query = await (await engine(`/mora_data?speaker=${speaker}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(chosen.query.accent_phrases),
      })).json().then((accent_phrases) => ({ ...chosen.query, accent_phrases }));
      chosen.text += `（アクセント ${fixedAccent[item.id]} に固定）`;
    }
    const query = { ...chosen.query, prePhonemeLength: 0.12, postPhonemeLength: 0.15, speedScale: 0.92 };
    const wav = join(work, `${item.id}.wav`);
    const audio = await (await engine(`/synthesis?speaker=${speaker}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query),
    })).arrayBuffer();
    writeFileSync(wav, Buffer.from(audio));
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', wav, '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11',
      '-ar', '48000', '-ac', '1', '-b:a', '64k', join(OUT_DIR, `${item.id}.mp3`),
    ]);
    rows.push({ item, spoken: spokenOf(query), pattern: accentPattern(query), source: chosen.text });
    process.stdout.write(only.size ? `${item.id} ${item.surface} → ${accentPattern(query)} (${chosen.text})\n` : '.');
  }
  rmSync(work, { recursive: true, force: true });
  process.stdout.write('\n');

  if (!only.size) {
    const lines = [
      '# 音声のアクセント一覧（教師確認用）',
      '',
      `\`scripts/generate-voice.mjs\` が作成（AivisSpeech「${SPEAKER_NAME}」${STYLE_NAME}、ACML 1.0）。再生成で上書きされる。`,
      '↗ は声が上がる所、↘ は下がる所。「引いた語」はアクセントを辞書から引いた表記。直すときは `scripts/voice-accent-sources.json` を変えて再生成する。',
      '',
      '| 問題ID | 表記 | 答えの読み | 音声の読みとアクセント | 引いた語 | 確認 |',
      '|---|---|---|---|---|---|',
      ...rows.map(({ item, pattern, source }) =>
        `| ${item.id} | ${item.surface} | ${item.kana} | ${pattern} | ${source} | 未 |`),
      '',
    ];
    writeFileSync(REPORT, lines.join('\n'));
  }
  console.log(`${rows.length} items, ${failures.length} failed`);
  for (const f of failures) console.log(`  ${f}`);
  if (failures.length) process.exitCode = 1;
}

await main();
