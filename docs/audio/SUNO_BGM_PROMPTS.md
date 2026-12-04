# KOTO QUEST オリジナルBGM制作指示書（Suno 用プロンプト集）

文書管理番号：KQ-AUDIO-BGM-001  
対象：Suno（v4 / v4.5 / v5 Instrumental モード）  
配置先：`public/assets/audio/bgm/`（配置するとゲームが自動検出してループ再生＆発音ダッキングします）

> [!IMPORTANT]
> 商業利用・一般公開を行う場合は、必ず **Suno Pro / Premier プラン（商用権付与対象）** で生成した音源のみを配置し、生成ID・URL・生成日・プラン種別を [docs/asset-license/README.md](../asset-license/README.md) へ記録してください。

---

## Track 1: ワールド1「ひらがなの草原」本編探索 BGM（最優先）

- **保存ファイル名**：`public/assets/audio/bgm/world01-meadow.mp3`
- **推奨フォーマット**：MP3 192kbps（48kHz Stereo、-16 LUFS 目安、60〜90秒ループ）
- **設定**：**Instrumental（ボーカルなし）ON**
- **音楽ディレクション**：
  - 桃色の朝空・桜舞う草原・柔らかな光条の中を軽やかに旅する、Studio Ghibli × Ori × 日本の春を融合させた2D横スクロール冒険BGM。
  - 日本語の発音音声を聞き取りやすくするため、中音域（1〜3kHz）に過度な歪み・重いドラム・ボーカルを入れず、**箏（こと）・尺八／篠笛・アコースティックギター・軽やかなストリングス・木製パーカッション**で澄んだ空間を作る。

### Suno Style Prompt（そのままコピー可）
```text
Warm Japanese pastoral fantasy 2D adventure game BGM, Studio Ghibli and Ori inspired, gentle koto harp arpeggios, airy shinobue bamboo flute melody, soft acoustic guitar strumming, warm pastel chamber strings, subtle wooden taiko and shaker pulse, sparkling celesta glints, D major Japanese yo pentatonic scale, 108 BPM, uplifting yet soothing sunlit sakura meadow atmosphere, clean mix with clear mid-range space for voice narration, seamless loopable game soundtrack, acoustic hi-fi studio production
```

### Suno Exclude Styles（除外指定）
```text
vocals, singing, lyrics, choir, heavy distortion, electric metal guitar, dubstep, trap hi-hats, harsh EDM synth, dark horror, lo-fi vinyl crackle, abrupt ending
```

### Suno Custom Structure（任意：カスタムモード用）
```text
[Intro - gentle sunlit koto arpeggio and soft morning breeze strings]
[Section A - bright, playful shinobue flute main theme with light acoustic guitar and soft wooden percussion]
[Section B - soaring warm strings and celesta sparkle evoking cherry blossom petals drifting in sunlight]
[Bridge - mystical glowing soft harp and ambient bell chimes]
[Section A Reprise - joyful full pastoral ensemble resolving cleanly back to D major for seamless loop]
```

---

## Track 2: タイトル画面（ホーム）テーマ

- **保存ファイル名**：`public/assets/audio/bgm/title-theme.mp3`（今後自動切替対応予定）
- **設定**：**Instrumental ON**

### Suno Style Prompt
```text
Poetic Japanese fantasy title screen theme, nostalgic spring dawn in a sakura village, solo koto and warm felt piano duet gradually joined by lush chamber strings and gentle shinobue flute, ethereal celesta chimes, 84 BPM, F major pentatonic, peaceful, wondrous, inviting adventure, Studio Ghibli inspired orchestral acoustic soundtrack, crystal clear studio mastering
```

### Suno Exclude Styles
```text
vocals, lyrics, heavy drums, rock guitar, aggressive bass, club beat, harsh synth
```

---

## Track 3: 冒険ワールドマップ BGM

- **保存ファイル名**：`public/assets/audio/bgm/world-map.mp3`（今後自動切替対応予定）
- **設定**：**Instrumental ON**

### Suno Style Prompt
```text
Whimsical Japanese storybook overworld map music, cheerful marimba, plucked koto, light pizzicato strings, bright wooden flute, gentle snare brush and tambourine march, 114 BPM, G major pentatonic, sense of joyful discovery across islands and sakura forests, charming Nintendo and indie RPG world map vibe, clean acoustic mix
```

### Suno Exclude Styles
```text
vocals, lyrics, dark, heavy metal, EDM, chaotic percussion
```

---

## 配置とループ調整の手順

1. Suno で **Instrumental ON** にして Track 1 を生成・ダウンロード（`.mp3` または `.wav`）。
2. ダウンロードしたファイルをチャットへ添付いただくか、`public/assets/audio/bgm/world01-meadow.mp3` へ配置してください。
3. チャットへ添付いただければ、当方にて `ffmpeg` で **音量正規化（-16 LUFS）・無音トリム・シームレスループ用クロスフェード加工・容量最適化** を行い、即座にゲーム本編へ組み込みます。
