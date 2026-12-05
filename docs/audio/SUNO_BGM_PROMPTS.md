# KOTO QUEST — Suno BGM 作曲プロンプト（ホーム・クリア・探索7曲・ボス8曲）

最終更新: 2026-12-05
対象: `src/audio/bgmTracks.ts` / `scripts/import-suno-bgm.mjs` / `public/assets/audio/bgm/`

PART 1（ホーム・クリア）と PART 2（探索7曲）は未制作。PART 3（ボス8曲）は制作済みで、記録のため残している。

---

## 0. このゲームの音の方針（全曲共通）

KOTO QUEST は、日本語を学ぶ人がひらがな・カタカナ・漢字を読みながら進む横スクロールの冒険です。絵は桜・神社・竹林・水路・浮島の城などの「明るい和風ファンタジー」で、怖さより、わくわく感と温かさが中心です。音楽はこれを支える脇役で、次の条件を必ず守ります。

1. **歌なし。** 問題を出すたびに、日本語の発音音声が流れます。人の声（歌・コーラス・掛け声・ささやき）は聞き取りの邪魔になるので一切入れません。
2. **声の帯域を空ける。** 発音音声と同じ中音域（およそ 300Hz〜3kHz）で、ずっと鳴り続ける太いリード（シンセのリードや大きなブラスなど）は避けます。メロディは笛・琴・鉄琴など、軽く抜ける音色にします。
3. **何十回聞いても疲れない。** 探索曲は1ステージ数分、それを何十ステージも聞き続けます。派手な盛り上がり・急な転調・大きなシンバルの一撃・ドロップは入れません。音量はずっとほぼ一定にします。
4. **ループさせる。** ゲームは曲の最後まで流すと頭に戻ります。フェードアウトやはっきりした終止で終わる曲は、戻るときに不自然に聞こえます。
5. **子どもにも大人にも。** 7〜70歳くらいの学習者が対象です。暗すぎ・怖すぎ・攻撃的すぎにはしません。
6. **作家名・作品名を書かない。** Suno は実在の作曲家名やゲーム名・作品名を受け付けません。また、権利の面でも書かないでください。雰囲気は楽器・音階・情景で伝えます。

### Suno の操作
- **Custom モードを ON**、**Instrumental を ON** にします。
- **Style of Music** 欄に、各曲の英語プロンプトをそのまま貼ります。
- **Exclude Styles** 欄（ある場合）に、下の「共通の除外」と、各曲の除外を貼ります。
- **曲名（Title）** は、下のファイル名の拡張子を除いたものにすると、後で整理しやすいです。
- 1回の生成で2曲できます。気に入るものが出るまで何度か作り直してください。2〜3回で十分なことが多いです。
- Suno のバージョンによっては、詳細設定に「Weirdness（意外さ）」「Style Influence（スタイルへの忠実さ）」があります。あれば、**Weirdness は低め（30〜40%）**、**Style Influence は高め（70〜80%）** にすると、プロンプトどおりで穏やかな曲になりやすいです。

### 共通の除外（Exclude Styles）
```text
vocals, singing, choir, chant, spoken word, vocal chops, humming, shouting, EDM drop, dubstep, heavy metal, distorted guitar, horror, dark ambient, aggressive, loud crash cymbals, fade out
```

### 曲を選ぶときのチェック
- [ ] 歌・コーラス・掛け声が一瞬でも入っていない（「ハッ」などの掛け声も不可）。
- [ ] 最初の数秒で、すでに曲の雰囲気が始まっている（長い無音や効果音のイントロがない）。
- [ ] 終わりがフェードアウトや「ジャーン」で終わらず、頭に戻ってもつながって聞こえる。
- [ ] 発音音声を重ねても、声がはっきり聞こえる。ゲームで「設定 → 音声」のサンプルを鳴らしながら聞くと確かめられます。
- [ ] 途中で急に別の曲のように変わらない。
- [ ] 2分以上ある（短すぎると、すぐ繰り返しに気づきます）。

> [!NOTE]
> 公開して利用する曲は、商用利用が許されるプランで作ってください。どのプランで、いつ作ったかを `docs/asset-license/ASSET_LICENSES.md` に記録します。プランの利用規約はまだ確認できていません。

---

## PART 1：ホームとクリア（2曲）

### H. ホーム・ワールドマップ —「旅立ちの前の朝」
- **ファイル名**: `home-title.mp3`
- **流れる場面**: タイトル（ホーム）画面と、ステージを選ぶワールドマップ。ゲームを開いて最初に聞く曲です。
- **狙い**: 朝の光の中、桜の丘から冒険の地図を広げる気持ち。「さあ、今日も少し読めるようになろう」と思える、落ち着いた期待感。テンポは遅め、主役は琴と笛。ここで長く操作しても飽きないよう、展開は控えめにします。
- **Style of Music**:
```text
gentle Japanese fantasy title screen theme, calm hopeful morning before a journey, slow koto arpeggios and soft shinobue bamboo flute melody, warm felt piano, light pizzicato strings, delicate glockenspiel sparkles, soft string pad, D major pentatonic with yo scale color, 84 BPM, steady relaxed pulse, no drums or only soft shaker, cozy and nostalgic, spring cherry blossoms and paper map, clean warm mix, instrumental, seamless loop, no fade out
```
- **除外（共通に追加）**: `taiko, epic orchestra, fast tempo, brass fanfare`

### C. ステージクリア —「よくできました！」
- **ファイル名**: `stage-clear.mp3`
- **流れる場面**: ステージクリアの演出のあと、結果（スコア・メダル・覚えた言葉）が出ている間。ここでもループします。
- **狙い**: 小さなお祭りのようなごほうびの音楽。学習者が結果を読む時間なので、うるさすぎず、明るくはずむ感じにします。最初の2〜4小節に、短い「やったね」というフレーズを入れます。
- **Style of Music**:
```text
cheerful Japanese festival victory theme for a learning game result screen, short bright celebratory opening phrase then a light bouncy loop, playful shinobue flute and koto, cheerful shamisen plucks, small festival hand drums and wooden blocks, glockenspiel and bell sparkles, warm pizzicato strings, G major pentatonic, 112 BPM, proud happy reward feeling, gentle not loud, kid friendly, instrumental, seamless loop, no fade out
```
- **除外（共通に追加）**: `epic trailer, heavy taiko, brass fanfare, slow ballad`

---

## PART 2：探索ステージ（ワールドごとに1曲、全7曲）

各ワールドの通常ステージで流れます。ボスステージでは PART 3 の曲に切り替わります。どの曲も **一定の明るさで、繰り返し聞いて疲れないこと** を最優先にします。ワールドが進むほど少しずつテンポと壮大さを上げ、最後のワールドで最も壮大にします。

| 曲 | ファイル名 | ワールド（画面の名前） | 背景の絵 | テンポ |
|---|---|---|---|---|
| W1 | `world01-meadow.mp3` | ひらがなの草原 | 桜の木・山の神社・吊り橋・竹 | 100 |
| W2 | `world02-bamboo.mp3` | 雷鳴の渓谷 | 深い竹林・霧の滝・崖の小屋 | 104 |
| W3 | `world03-katakana.mp3` | 折り紙の塔 | 青空に浮かぶ島・五重塔・折り鶴 | 112 |
| W4 | `world04-harvest.mp3` | 実りの街道 | 紅葉の山・棚田・すすき・夕日 | 100 |
| W5 | `world05-kanji.mp3` | 石刻の山 | 赤い岩山・石段・石の門・温泉 | 96 |
| W6 | `world06-scrolls.mp3` | 文脈の水路 | 水路の町・朱の太鼓橋・灯籠・柳 | 92 |
| W7 | `world07-kingdom.mp3` | 星巡りの城 | 星空とオーロラ・雲の上の城・水晶 | 108 |

※ ファイル名（bamboo・katakana など）は、ワールド名が決まる前の名残です。コードが参照しているので変えません。

### W1. ひらがなの草原 —「はじめの一歩」
- **狙い**: 最初のワールドで、多くの学習者がいちばん長く聞く曲。春のそよ風、桜、遠くの神社。やさしく前向きで、歩くテンポ。はじめて日本語を読む人を「大丈夫、楽しいよ」と迎える曲です。
- **Style of Music**:
```text
warm Japanese fantasy adventure field theme for a side scrolling game, spring meadow with cherry blossoms and a distant mountain shrine, light walking pace, bright shinobue bamboo flute melody, flowing koto arpeggios, soft acoustic guitar strums, pizzicato strings, gentle wooden percussion and light hand drum, small wind chime sparkles, D major yo scale pentatonic, 100 BPM, hopeful friendly and nostalgic, steady energy all the way through, airy clean mix with space in the midrange, instrumental, seamless loop, no fade out
```
- **除外（共通に追加）**: `epic, heavy taiko, brass`

### W2. 雷鳴の渓谷 —「霧の竹林を抜けて」
- **狙い**: 濁音・拗音に進む、少しだけ難しくなるワールド。深い竹林と霧の滝、遠くでゴロゴロ鳴る雷。W1 より少し引き締まった、冒険が始まった感じ。ただし怖くはしません。雷は遠くの太鼓で表します。
- **Style of Music**:
```text
Japanese fantasy exploration theme in a misty bamboo valley with waterfalls and distant thunder, adventurous and curious, shakuhachi flute melody with breathy tone, quick koto patterns, light shamisen plucks, soft rolling taiko far in the background like distant thunder, bamboo wood percussion, flowing water textures, E minor pentatonic with a hopeful major lift, 104 BPM, steady forward motion, brave but not scary, clear mix, instrumental, seamless loop, no fade out
```
- **除外（共通に追加）**: `thunder sound effects, storm noise, horror, epic brass`

### W3. 折り紙の塔 —「空に浮かぶ折り鶴の島」
- **狙い**: カタカナと長音のワールド。青空に浮かぶ島々、五重塔、紙の鶴がひらひら舞う。軽やかで楽しく、跳ねるリズム。紙が舞うような、ピチカートや鉄琴のきらきらした音を入れます。
- **Style of Music**:
```text
playful Japanese fantasy sky islands theme, floating islands with pagodas and flying paper cranes, light and bouncy, staccato pizzicato strings and koto like fluttering paper, marimba and glockenspiel sparkles, cheerful shinobue flute melody, light shamisen rhythm, soft brushed snare and woodblock groove, airy harp glissandos, A major pentatonic, 112 BPM, whimsical curious and sunny, clean bright mix, instrumental, seamless loop, no fade out
```
- **除外（共通に追加）**: `heavy drums, synth lead, electronic, epic`

### W4. 実りの街道 —「夕焼けの収穫の道」
- **狙い**: 暮らしの言葉（食べ物・色・数・あいさつ）を読むワールド。紅葉の山、棚田、すすき、夕日。家に帰る道のような温かさと、秋祭りの気配。少し懐かしく、心がほっとする曲です。
- **Style of Music**:
```text
warm nostalgic Japanese autumn countryside travel theme, golden rice terraces and red maple mountains at sunset, cozy village road, gentle shinobue flute melody, warm koto chords, relaxed shamisen, soft acoustic guitar, light festival hand drums and wooden clappers in the distance, warm cello and string pad, G major pentatonic, 100 BPM, homey grateful harvest feeling, comforting and steady, warm analog mix, instrumental, seamless loop, no fade out
```
- **除外（共通に追加）**: `epic, heavy taiko, sad, slow ballad`

### W5. 石刻の山 —「石段をのぼる修行の道」
- **狙い**: 基本漢字を読むワールド。赤い岩山、長い石段、石の門、湯けむり。山寺へ向かう修行のような、しっかりした足取り。W1〜W4 より少し落ち着いて重みがありますが、前向きで力強い曲です。
- **Style of Music**:
```text
Japanese fantasy mountain climb theme, red rock cliffs with long stone stairs and an ancient stone gate, determined steady steps, noble shakuhachi melody, firm koto ostinato, low warm strings, soft taiko pulse on every beat kept in the background, wooden temple block accents, gentle bell tones, D dorian with Japanese pentatonic color, 96 BPM, focused patient and quietly heroic, grounded and calm, clean mix with space for voice, instrumental, seamless loop, no fade out
```
- **除外（共通に追加）**: `epic trailer, war drums, aggressive, brass fanfare`

### W6. 文脈の水路 —「灯籠の水の町」
- **狙い**: 文の中で漢字の読みを選ぶワールド。じっくり読んで考える問題が多いので、6曲の中で最も静かで、集中しやすい曲にします。水の町、朱の太鼓橋、灯籠、柳、ゆったり流れる水。
- **Style of Music**:
```text
serene Japanese water town theme for focused reading, canals with red arched bridges, floating lanterns and willow trees, calm and clear, flowing koto and harp arpeggios like moving water, soft shakuhachi melody with long tones, sho style warm pad, gentle music box and glockenspiel, very light hand percussion, A major pentatonic with a dreamy touch, 92 BPM, peaceful thoughtful and luminous, minimal and uncluttered, instrumental, seamless loop, no fade out
```
- **除外（共通に追加）**: `drums kit, taiko, epic, fast tempo`

### W7. 星巡りの城 —「星空の総まとめの旅」
- **狙い**: これまでの読みを全部復習する、最後のワールド。オーロラの星空、雲の上に浮かぶ城、水晶。7曲の中で最も壮大で、ここまで来た学習者をたたえる曲。それでも探索曲なので、ずっと同じ高さの盛り上がりを保ち、最後の戦いの曲（PART 3 の星冠の龍）より一段落ち着かせます。
- **Style of Music**:
```text
majestic Japanese fantasy celestial castle theme, starry night sky with aurora and floating castle above the clouds, final journey reviewing everything learned, shimmering koto and celesta like falling stars, soaring shinobue flute melody, warm full strings, soft french horn swells, light taiko pulse, harp glissandos, crystal bell textures, F major pentatonic, 108 BPM, proud hopeful and wondrous, grand but gentle and steady, spacious clean mix, instrumental, seamless loop, no fade out
```
- **除外（共通に追加）**: `epic trailer hits, heavy war drums, electric guitar, dark`

---

## PART 3：ボス戦専用 BGM（全8ボスステージ・すべて異なる専用曲！）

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

---

## 導入の手順

1. 選んだ曲を、上のファイル名で `public/assets/audio/bgm/` に保存します。チャットに MP3 を添付していただければ、こちらで配置します。
2. 次のコマンドで音量をそろえ（-16 LUFS）、`manifest.json` に登録します。ファイルが置かれている曲だけが処理され、ない曲はゲーム内の簡易シンセ音のまま流れます。

```bash
node scripts/import-suno-bgm.mjs --normalize
```

> [!WARNING]
> `--normalize` は、フォルダにある **すべての曲** を作り直します。正規化済みのボス曲も、もう一度エンコードされて音質がわずかに落ちます。新しい曲だけを処理したいときは、先に新しい曲だけを別の場所で処理してから置いてください。
