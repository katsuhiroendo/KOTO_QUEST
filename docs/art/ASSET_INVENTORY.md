# アセット管理台帳（ASSET_INVENTORY）

文書管理番号：KQ-ART-001 付属資料  
最終更新：2026-12-05  

> 原則：制作状況・検証状況・実装状況を厳密に分離して記録し、未制作・未実装を完了と記載しない。

## 1. 公開済み外部画像アセット（`public/assets/art/`）

| ID | ファイル名 | 用途 | 公開サイズ | 容量 | 形式 | 透過 | 制作元 | 制作状況 | 検証状況 | 実装状況 |
|---|---|---|---|---:|---|---|---|---|---|---|
| ART-BG-01 | `backgrounds/world01/sky.webp` | 第1ワールド空・遠景山パノラマ | 1280×714 | 19 KB | WebP | なし | オリジナル生成＋cwebp最適化 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-BG-02 | `backgrounds/world01/title-hero.webp` | ホーム画面キービジュアル | 1280×714 | 109 KB | WebP | なし | オリジナル生成＋cwebp最適化 | 完了 | 検証済み | 実装済み (`index.html`) |
| ART-BG-03 | `backgrounds/world01/valley-panorama.webp` | 第1ワールド手描きシームレス山岳・五重塔・枝垂れ桜パノラマ | 2560×720 | 206 KB | WebP | なし | オリジナル生成＋水平シームレス結合＋WebP最適化 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-BG-W2 | `backgrounds/world02/valley-panorama.webp` | 第2ワールド「雷鳴の渓谷」専用手描きシームレス背景パノラマ | 2560×720 | 193 KB | WebP | なし | オリジナル生成＋水平シームレス結合＋WebP最適化 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-BG-W3 | `backgrounds/world03/valley-panorama.webp` | 第3ワールド「折り紙の塔」シームレス背景パノラマ | 2560×720 | 158 KB | WebP | なし | 専用マップ（`world03-map`）ベース遠景ぼかし＋霧調合・水平シームレス結合（暫定版） | 暫定完了（専用横視点へ差替可） | 検証済み | 実装済み (`StageScene.ts`) |
| ART-BG-W4 | `backgrounds/world04/valley-panorama.webp` | 第4ワールド「実りの街道」専用手描きシームレス背景パノラマ | 2560×720 | 187 KB | WebP | なし | オリジナル生成＋水平シームレス結合＋WebP最適化 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-BG-W5 | `backgrounds/world05/valley-panorama.webp` | 第5ワールド「石刻の山」シームレス背景パノラマ | 2560×720 | 153 KB | WebP | なし | 専用マップ（`world05-map`）ベース遠景ぼかし＋霧調合・水平シームレス結合（暫定版） | 暫定完了（専用横視点へ差替可） | 検証済み | 実装済み (`StageScene.ts`) |
| ART-BG-W6 | `backgrounds/world06/valley-panorama.webp` | 第6ワールド「文脈の水路」シームレス背景パノラマ | 2560×720 | 187 KB | WebP | なし | 専用マップ（`world06-map`）ベース遠景ぼかし＋霧調合・水平シームレス結合（暫定版） | 暫定完了（専用横視点へ差替可） | 検証済み | 実装済み (`StageScene.ts`) |
| ART-BG-W7 | `backgrounds/world07/valley-panorama.webp` | 第7ワールド「星巡りの城」シームレス背景パノラマ | 2560×720 | 162 KB | WebP | なし | 専用マップ（`world07-map`）ベース遠景ぼかし＋霧調合・水平シームレス結合（暫定版） | 暫定完了（専用横視点へ差替可） | 検証済み | 実装済み (`StageScene.ts`) |
| ART-PRP-01 | `props/sakura-tree.webp` | 手描き枝垂れ桜（遠近・反転併用） | 512×512 | 64 KB | WebP | あり | オリジナル生成＋Pillow透過抽出 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-PRP-02 | `props/shrine-cottage.webp` | 手描き和風神社小屋（しめ縄・障子灯り） | 512×420 | 31 KB | WebP | あり | オリジナル生成＋Pillow透過抽出 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-PRP-03 | `props/stone-lantern.webp` | 手描き苔むした石灯籠 | 256×384 | 13 KB | WebP | あり | オリジナル生成＋Pillow透過抽出 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-PRP-04 | `props/torii-gate.webp` | 手描き朱塗り鳥居（鳥居門・ゴール社） | 512×440 | 18 KB | WebP | あり | オリジナル生成＋Pillow透過抽出 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-TER-01 | `terrain/ground-meadow.webp` | 手描き草原・桜花弁・苔根・川石の水平シームレス地面 | 512×160 | 29 KB | WebP | あり | オリジナル生成＋水平ブレンド＋WebP最適化 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-TER-02 | `terrain/platform-shrine.webp` | 手描き石木造りの浮遊社足場 | 440×149 | 24 KB | WebP | あり | オリジナル生成＋Pillow透過抽出 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-MAP-01 | `maps/world01-map.webp` | ワールド1冒険マップ（ひらがなの草原） | 1280×714 | 188 KB | WebP | なし | オリジナル生成＋cwebp最適化 | 完了 | 検証済み | 実装済み (`index.html` / `GameController.ts`) |
| ART-MAP-W2 | `maps/world02-map.webp` | ワールド2冒険マップ（雷鳴の渓谷） | 1280×720 | 245 KB | WebP | なし | オリジナル生成＋WebP最適化 | 完了 | 検証済み | 実装済み (`GameController.ts`) |
| ART-MAP-W3 | `maps/world03-map.webp` | ワールド3冒険マップ（折り紙の塔） | 1280×720 | 225 KB | WebP | なし | オリジナル生成＋WebP最適化 | 完了 | 検証済み | 実装済み (`GameController.ts`) |
| ART-MAP-W4 | `maps/world04-map.webp` | ワールド4冒険マップ（実りの街道） | 1280×720 | 282 KB | WebP | なし | オリジナル生成＋WebP最適化 | 完了 | 検証済み | 実装済み (`GameController.ts`) |
| ART-MAP-W5 | `maps/world05-map.webp` | ワールド5冒険マップ（石刻の山） | 1280×720 | 203 KB | WebP | なし | オリジナル生成＋WebP最適化 | 完了 | 検証済み | 実装済み (`GameController.ts`) |
| ART-MAP-W6 | `maps/world06-map.webp` | ワールド6冒険マップ（文脈の水路） | 1280×720 | 264 KB | WebP | なし | オリジナル生成＋WebP最適化 | 完了 | 検証済み | 実装済み (`GameController.ts`) |
| ART-MAP-W7 | `maps/world07-map.webp` | ワールド7冒険マップ（星巡りの城） | 1280×720 | 220 KB | WebP | なし | オリジナル生成＋WebP最適化 | 完了 | 検証済み | 実装済み (`GameController.ts`) |
| ART-MAP-02 | `maps/world01-nodes.json` | ワールド1正規化ノード座標10地点 | JSON | 1 KB | JSON | — | プロジェクト作成 | 完了 | 検証済み | 実装済み |
| ART-CHR-01 | `characters/player/player-idle.png` | 主人公 KOTO TRAVELER 立ち絵（2x POT足元基準） | 256×256 | 64 KB | PNG | あり | オリジナル生成＋Pillow透過抽出 | 完了（試作単フレーム） | 検証済み | 実装済み（Phaser移動/ジャンプ/詠唱Tween併用） |
| ART-CHR-P1 | `characters/player/koto-portrait.png` | HUD左上ファイターポートレート | 128×128 | 33 KB | PNG | あり | `player-idle.png` バストアップ抽出 | 完了 | 検証済み | 実装済み (`index.html`) |
| ART-ENM-01 | `characters/enemies/slime-grass.png` | 草原スライム（E01）・桜スライム色調ベース（2x POT） | 256×256 | 67 KB | PNG | あり | オリジナル生成＋Pillow透過抽出 | 完了（試作単フレーム） | 検証済み | 実装済み |
| ART-ENM-02 | `characters/enemies/shadow-wisp.png` | 墨炎ウィスプ（`ink`系敵・2x POT） | 256×256 | 63 KB | PNG | あり | オリジナル生成＋Pillow透過抽出 | 完了（試作単フレーム） | 検証済み | 実装済み |
| ART-ENM-03 | `characters/enemies/lantern-spirit.png` | 提灯精霊（`lantern`系敵・2x POT） | 256×256 | 47 KB | PNG | あり | オリジナル生成＋Pillow透過抽出 | 完了（試作単フレーム） | 検証済み | 実装済み |
| ART-ENM-06 | `characters/enemies/memory-ghost.png` | 記憶のゴースト（E06）発光精霊（2x POT） | 256×256 | 60 KB | PNG | あり | オリジナル生成＋透過抽出 | 完了（試作単フレーム） | 検証済み | 実装済み |
| ART-MAN-01 | `manifest.json` | 論理キー・ファイル対応マニフェスト | JSON | 1 KB | JSON | — | プロジェクト作成 | 完了 | 検証済み | 整備済み |

**公開画像合計容量：約 3.4 MB**（ワールド2〜7のマップ・背景は該当ワールド選択/開始時のみ遅延読込されるため、初回第1面読込容量は約 946 KB のまま `KQ-ART-001` 初回 2MB 上限に対して大幅余裕あり）

## 2. コード生成（Phaser 2x Hi-DPI プロシージャル）併用素材

| キー | 用途 | 透過 | 制作状況 | 実装状況 | 今後の差し替え予定 |
|---|---|---|---|---|---|
| `bg-giant-trees` / `bg-meadow-mid` | 遠景巨木シルエット・中景丘 | あり | 完了 | 実装済み | Phase 2〜3 で独立透過WebPへ拡張可 |
| `fg-silhouette-grass` | 前景草・花シルエット（scrollFactor 1.28） | あり | 完了 | 実装済み | 桜枝バリエーション追加予定 |
| `prop-sakura-tree`, `prop-wooden-hut`, `prop-village-fence`, `prop-shrine-poles`, `prop-lantern`, `prop-torii-*`, `prop-goal-shrine`, `prop-bounce-pad` | 和風建物・桜・柵・鳥居・提灯・太鼓バネ | あり | 完了 | 実装済み | ステージ2〜10向け装飾追加予定 |
| `tile-ground`, `tile-platform`, `tile-bridge` | 地形・浮遊足場・ことばの橋 | あり | 完了 | 実装済み | `tilesets/world01/` タイルシート化は Phase 2〜3 |
| `fx-magic-ring-outer/inner`, `fx-bloom-burst`, `fx-slash-arc`, `fx-godrays`, `fx-magic-orb`, `fx-sparkle`, `fx-petal`, `fx-shockwave` | 2層逆回転魔法陣・加算合成ブルーム・光条・桜吹雪 | あり | 完了 | 実装済み | 8フレーム着弾アトラス化は Phase 2〜3 |

## 3. 未制作アセット（Phase 2〜6 予定）

| ID | 対象 | 状態 | 予定フェーズ |
|---|---|---|---|
| ART-CHR-02 | 主人公マルチフレームアトラス（Idle/Run/Jump/Cast/Hurt等47フレーム） | 未制作 | Phase 2〜3 |
| ART-ENM-02〜05 | 桜スライム専用・風の精霊・森の小鬼・岩の精霊マルチフレームアトラス | 未制作 | Phase 2〜3 |
| ART-BOS-01 | ワールド1ボス「桜の守護龍」（512×512 アトラス） | 未制作 | Phase 3 |
| ART-W3/5/6/7-BG | ワールド3・5・6・7 ステージ内専用横視点パノラマ（暫定版からの高度化） | 暫定版実装済み | Phase 6（画像生成枠回復後） |
| AUD-VOX-01 | 監修済みネイティブ日本語発音音源（46文字 `.ogg`/`.mp3`） | 未制作 | Phase 2〜4 |
| AUD-BGM-BOSS | 全8ボス戦専用 Suno BGM（`boss-stage-1-5.mp3` ＋ `boss-1-sakura-bell.mp3`〜`boss-7-star-dragon.mp3`、計 2.54 MB） | 実装済み（`-16 LUFS` 正規化・メタデータ除去・`manifest.json` 登録済み） | 完了 |
| AUD-BGM-WORLD | ワールド1〜7 探索用、ホーム、クリアの Suno BGM（`world01-meadow.mp3`〜`world07-kingdom.mp3`、`home-title.mp3`、`stage-clear.mp3`、計 2.43 MB） | 実装済み（前後の無音を削除、`-16 LUFS` 正規化、メタデータ除去、`manifest.json` 登録済み） | 完了 |
