# KOTO QUEST — Suno BGM 作曲プロンプト完全ガイド（探索 ＋ ボス戦全8曲）

最終更新: 2026-12-05  
対象システム: `src/audio/bgmTracks.ts` / `src/audio/audioManager.ts` / `public/assets/audio/bgm/manifest.json`

> [!IMPORTANT]
> **共通設定（全曲共通・必須）**
> - Suno（https://suno.com/create）で **Custom Mode ON** / **Instrumental ON（ボーカル無し）** にして生成してください（日本語の発音学習音声とぶつからないようにするため）。
> - 生成した MP3 を `public/assets/audio/bgm/` へ指定ファイル名で保存し、`node scripts/import-suno-bgm.mjs --normalize` を実行すると、音量正規化（`-16 LUFS`・軽量128kbps）と `manifest.json` 登録が自動完了し、ゲーム内で即時再生されます。
> - 商用公開する場合は Suno Pro / Premier プランの利用規約に沿って生成し、`docs/asset-license/ASSET_LICENSES.md` に記録してください。

---

## PART 1：探索ステージ BGM（基本1曲〜ワールド別最大7曲）

まずは **`world01-meadow.mp3`** を配置すれば全通常ステージの標準BGMとして自動適用されます（World 2〜7 用を個別配置するとワールドごとに自動切替）。

### Track W1（最優先）：ひらがなの草原（通常探索）
- **配置先**: `public/assets/audio/bgm/world01-meadow.mp3`
- **Style of Music**:
```text
Japanese fantasy RPG adventure BGM, Studio Ghibli and Okami inspired pastoral orchestral, warm koto arpeggios, airy shinobue Japanese bamboo flute lead, lush pizzicato strings, soft acoustic guitar, gentle wooden chimes, uplifting nostalgic spring breeze atmosphere, D major Yo-scale pentatonic, 108 BPM, seamless video game loop, crystal clear mix, warm spacious reverb, no vocals, instrumental
```
- **Exclude Styles**: `vocals, singing, speech, heavy distortion, harsh dubstep, dark horror, loud cymbals`

### Track W2〜W7（任意拡張・ワールド別探索BGM）
| ファイル名 | ワールド | Suno Style of Music |
|---|---|---|
| `world02-bamboo.mp3` | W2 特殊音の竹林 | `Japanese fantasy bamboo forest RPG BGM, crisp shakuhachi flute, nimble koto, light shamisen groove, sparkling wind chimes, brisk woodland percussion, 114 BPM, seamless game loop, instrumental, no vocals` |
| `world03-katakana.mp3` | W3 カタカナの街 | `Upbeat neo-Japanese fantasy steampunk town RPG BGM, bright shamisen meets playful acoustic jazz piano, lively marimba, crisp snare groove, cheerful bustling market atmosphere, 120 BPM, seamless loop, instrumental` |
| `world04-harvest.mp3` | W4 ことばの収穫祭 | `Warm autumn Japanese festival RPG exploration BGM, festive shinobue flute, golden koto chords, lively shamisen and light matsuri taiko groove, joyful nostalgic sunset mood, 116 BPM, seamless loop, instrumental` |
| `world05-kanji.mp3` | W5 赤岩の漢字山 | `Heroic Japanese mountain fortress RPG adventure BGM, noble orchestral strings, resonant shakuhachi, firm koto bassline, steady mountain taiko pulse, inspiring ancient temple atmosphere, 110 BPM, seamless loop, instrumental` |
| `world06-scrolls.mp3` | W6 文脈の霊泉 | `Mystical sunlit hot-spring shrine RPG BGM, crystalline harp and koto interplay, serene sho mouth organ pad, flowing bamboo flute melody, luminous watercolor atmosphere, 104 BPM, seamless loop, instrumental` |
| `world07-kingdom.mp3` | W7 星冠の文字王国 | `Majestic celestial Japanese sky-castle RPG adventure BGM, soaring strings, shimmering koto, regal brass accents, sparkling celesta, heroic final journey determination, 124 BPM, seamless loop, instrumental` |

---

## PART 2：ボス戦専用 BGM（全8ボスステージ・すべて異なる専用曲！）

KOTO QUEST では **8つすべてのボスステージ** で自動的に個別のボス戦BGMへ切り替わります。

### Boss 0（Stage 1-5 中ボス）：草原の守護者（Meadow Guardian）
- **配置先**: `public/assets/audio/bgm/boss-stage-1-5.mp3`
- **狙い**: 初学者が初めて迎える熱い中ボス戦。怖すぎず、90年代アーケードの疾走感と和風冒険のワクワク感を両立。
- **Style of Music**:
```text
Japanese fantasy arcade mid-boss battle BGM, spirited shamisen lead, urgent koto ostinato, driving festival taiko drums, heroic soaring violin melody, bright brass stabs, 138 BPM, D Hirajoshi Japanese pentatonic scale, exciting adventurous tension without horror, clean punchy arcade game mix, seamless loop, instrumental, no vocals
```

### Boss 1（Stage 1-10 World 1 最終ボス）：桜鐘（Sakura Bell）
- **配置先**: `public/assets/audio/bgm/boss-1-sakura-bell.mp3`
- **狙い**: 舞い散る桜吹雪と響く古寺の鐘。荘厳で華麗、かつ切れ味鋭い和風アーケードボス曲。
- **Style of Music**:
```text
Japanese arcade fantasy boss battle BGM, resonant temple bronze bell chimes, swirling cherry blossom atmosphere, fiery virtuoso tsugaru shamisen duel, dramatic orchestral strings, soaring shinobue flute countermelody, powerful odaiko drums, 144 BPM, E In-sen scale, elegant yet fierce 2D fighting game energy, seamless loop, instrumental, no vocals
```

### Boss 2（Stage 2-10 World 2 最終ボス）：雷太鼓（Thunder Tanuki）
- **配置先**: `public/assets/audio/bgm/boss-2-thunder-tanuki.mp3`
- **狙い**: 雷雲を呼ぶ太鼓の守護者！躍動感あふれる和太鼓アンサンブルと稲妻のようなシンセ＆三味線の掛け合い。
- **Style of Music**:
```text
High-energy Japanese arcade boss battle BGM, explosive thunderous taiko drum ensemble, playful yet ferocious shamisen riffs, crackling electric guitar power chords, bright brass fanfare, dynamic matsuri festival percussion, 152 BPM, F-sharp minor Japanese pentatonic, electrifying storm duel, arcade fighting game punch, seamless loop, instrumental, no vocals
```

### Boss 3（Stage 3-15 World 3 最終ボス）：折り羽（Paper Raven）
- **配置先**: `public/assets/audio/bgm/boss-3-paper-raven.mp3`
- **狙い**: 鋭利な折り紙の翼で空を裂くカラスの守護者。超高速・シャープ・ネオ和風エレクトロ×三味線。
- **Style of Music**:
```text
Fast-paced Japanese neo-arcade boss battle BGM, razor-sharp tsugaru shamisen arpeggios, sleek breakbeat drums, crisp shakuhachi accents, agile synth bass, soaring violin staccato like slicing wind and origami wings, 162 BPM, A minor Japanese fusion, stylish 90s arcade action energy, seamless loop, instrumental, no vocals
```

### Boss 4（Stage 4-15 World 4 最終ボス）：筆ギツネ（Harvest Fox）
- **配置先**: `public/assets/audio/bgm/boss-4-harvest-fox.mp3`
- **狙い**: 黄金の稲穂と朱の墨筆を操る妖艶で軽快な狐の守護者。跳ねるリズムと華やかな雅楽×ロック。
- **Style of Music**:
```text
Japanese folklore fox boss battle BGM, mischievous agile shinobue flute, hypnotic koto glissandos, groovy funky bassline, fiery shamisen solos, traditional tsuzumi hand drums and crisp modern rock kit, 148 BPM, G Miyako-bushi scale, autumn golden shrine dance battle, vibrant arcade mix, seamless loop, instrumental, no vocals
```

### Boss 5（Stage 5-20 World 5 最終ボス）：赤岩の獅子（Stone Lion）
- **配置先**: `public/assets/audio/bgm/boss-5-stone-lion.mp3`
- **狙い**: 紅蓮の岩山を揺るがす狛犬・獅子の重厚な一撃！圧倒的重量感のオーケストラ×大太鼓×低音ブラス。
- **Style of Music**:
```text
Heavy heroic Japanese fortress boss battle BGM, colossal reverberant odaiko war drums, bold orchestral brass horns, aggressive low shamisen riffs, dramatic choir-less string ostinato, metallic gong impacts, 134 BPM, C Phrygian Japanese epic, unstoppable stone guardian power, crisp arcade clarity, seamless loop, instrumental, no vocals
```

### Boss 6（Stage 6-20 World 6 最終ボス）：水巻の白蛇（Scroll Serpent）
- **配置先**: `public/assets/audio/bgm/boss-6-scroll-serpent.mp3`
- **狙い**: 渦巻く霊泉と古文書の水龍・白蛇。流麗で神秘的なアルペジオと緊張感ある変拍子寄りのうねり。
- **Style of Music**:
```text
Mystical Japanese water serpent boss battle BGM, cascading rapid koto and concert harp arpeggios, haunting expressive shakuhachi flute, sweeping cinematic strings, surging watery synth pads, crisp driving taiko and snare pulse, 150 BPM, B Iwato scale, elegant swirling spiritual duel, seamless game loop, instrumental, no vocals
```

### Boss 7（Stage 7-10 World 7 最終決戦）：星冠の龍（Star Dragon）
- **配置先**: `public/assets/audio/bgm/boss-7-star-dragon.mp3`
- **狙い**: 100ステージの頂点・星冠の龍とのグランドフィナーレ！和楽器・フルオーケストラ・ロックギター・星屑のようなベルが融合する史上最高の最終決戦曲。
- **Style of Music**:
```text
Grand finale Japanese fantasy RPG final boss battle BGM, colossal symphonic orchestra, blazing tsugaru shamisen and electric guitar unison, shimmering celesta and koto like falling stars, thunderous odaiko war drums, triumphant soaring brass and violin melody, 166 BPM, D minor to D major heroic modulation, unforgettable celestial dragon climax, clean arcade mastering, seamless loop, instrumental, no vocals
```

---

## 導入手順（2ステップ）

1. Suno で生成した MP3 を `public/assets/audio/bgm/` に上記のファイル名で保存します（またはチャットにMP3を添付していただければこちらで配置・加工します）。
2. 以下のコマンドを実行すると、全ファイルを音量正規化（`-16 LUFS`）し、`public/assets/audio/bgm/manifest.json` に自動登録します：

```bash
node scripts/import-suno-bgm.mjs --normalize
```

### ボス戦BGMの即時試聴方法
開発サーバー起動後、ブラウザで以下を開くだけで各ボスの専用BGMと戦闘を直接確認できます：
- World 1 ボス（桜鐘）: `http://127.0.0.1:5173/?boss=1`
- World 2 ボス（雷太鼓）: `http://127.0.0.1:5173/?boss=2`
- World 3 ボス（折り羽）: `http://127.0.0.1:5173/?boss=3`
- World 4 ボス（筆ギツネ）: `http://127.0.0.1:5173/?boss=4`
- World 5 ボス（赤岩の獅子）: `http://127.0.0.1:5173/?boss=5`
- World 6 ボス（水巻の白蛇）: `http://127.0.0.1:5173/?boss=6`
- World 7 最終ボス（星冠の龍）: `http://127.0.0.1:5173/?boss=7`
