# アセット管理台帳（ASSET_INVENTORY）

文書管理番号：KQ-ART-001 付属資料  
最終更新：2026-12-04  

> 原則：制作状況・検証状況・実装状況を厳密に分離して記録し、未制作・未実装を完了と記載しない。

## 1. 公開済み外部画像アセット（`public/assets/art/`）

| ID | ファイル名 | 用途 | 公開サイズ | 容量 | 形式 | 透過 | 制作元 | 制作状況 | 検証状況 | 実装状況 |
|---|---|---|---|---:|---|---|---|---|---|---|
| ART-BG-01 | `backgrounds/world01/sky.webp` | 第1ワールド空・遠景山パノラマ | 1280×714 | 19 KB | WebP | なし | オリジナル生成＋cwebp最適化 | 完了 | 検証済み | 実装済み (`StageScene.ts`) |
| ART-BG-02 | `backgrounds/world01/title-hero.webp` | ホーム画面キービジュアル | 1280×714 | 109 KB | WebP | なし | オリジナル生成＋cwebp最適化 | 完了 | 検証済み | 実装済み (`index.html`) |
| ART-MAP-01 | `maps/world01-map.webp` | ワールド1冒険マップ | 1280×714 | 188 KB | WebP | なし | オリジナル生成＋cwebp最適化 | 完了 | 検証済み | 実装済み (`index.html` / `GameController.ts`) |
| ART-MAP-02 | `maps/world01-nodes.json` | ワールド1正規化ノード座標10地点 | JSON | 1 KB | JSON | — | プロジェクト作成 | 完了 | 検証済み | 実装済み |
| ART-CHR-01 | `characters/player/player-idle.png` | 主人公 KOTO TRAVELER 立ち絵（足元基準） | 192×192 | 38 KB | PNG | あり | オリジナル生成＋Pillow透過抽出 | 完了（試作単フレーム） | 検証済み | 実装済み（Phaser揺らぎ/歩行/ジャンプTween併用） |
| ART-ENM-01 | `characters/enemies/slime-grass.png` | 草原スライム（E01）・桜スライム色調ベース | 160×160 | 29 KB | PNG | あり | オリジナル生成＋Pillow透過抽出 | 完了（試作単フレーム） | 検証済み | 実装済み |
| ART-ENM-06 | `characters/enemies/memory-ghost.png` | 記憶のゴースト（E06）発光精霊 | 160×160 | 25 KB | PNG | あり | オリジナル生成＋黒背景輝度透過 | 完了（試作単フレーム） | 検証済み | 実装済み |
| ART-MAN-01 | `manifest.json` | 論理キー・ファイル対応マニフェスト | JSON | 1 KB | JSON | — | プロジェクト作成 | 完了 | 検証済み | 整備済み |

**公開画像合計容量：約 408 KB**（`KQ-ART-001` 初回 2MB 上限に対して大幅余裕あり）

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
| ART-W2〜W7 | ワールド2〜7（竹林・カタカナ街・言葉海・紅葉山・天空城・文字王国）背景・マップ | 未制作 | Phase 6 |
| AUD-VOX-01 | 監修済みネイティブ日本語発音音源（46文字 `.ogg`/`.mp3`） | 未制作 | Phase 2〜4 |
| AUD-BGM-01 | Suno等によるオリジナルワールド別BGM・ボスBGM | 未制作 | Phase 3〜4 |
