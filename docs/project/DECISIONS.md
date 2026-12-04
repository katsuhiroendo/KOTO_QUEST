# 設計・技術判断記録（DECISIONS）

最終更新: 2026-12-04

## ADR-001: 第1面ギミックゲートでの出題文字選定
- **日付**: 2026-12-04
- **背景**: 指示書 6.3 では「橋」「火」「門」による世界変化が例示されているが、第1面（あ・い・う・え・お）では漢字は未学習であり、漢字を出題すると初学者に解けない。
- **判断**: 第1面のギミックゲート2箇所（ことばの橋・ことばの鳥居）では、第1面の学習文字（あ〜お）の読みで封印を解除する仕様とする。漢字による「橋」「火」「門」は第51面以降の漢字ワールドで導入する。
- **影響範囲**: `public/content/stages-world1.json`、ステージギミック実装。`game-design.md` の「通常敵8＋ゲート2＋ゴール」と整合。

## ADR-002: Phase 1 における音声・グラフィック素材の調達方針
- **日付**: 2026-12-04
- **背景**: 未許諾素材・既存ゲーム流用は厳禁であり、監修済みネイティブ音源および外部イラストは未収録。
- **判断**:
  1. グラフィックは TypeScript による完全オリジナルのプロシージャル Canvas テクスチャ生成（草原・桜・山々・鳥居・和風建築・キャラクター・モンスター・魔法パーティクル）を採用し、将来の外部PNG/スプライトシート差し替えも容易なテクスチャキー設計とする。
  2. 効果音・BGMは Web Audio API による独自シンセ音源（和風五音音階BGM＋各種SE）を採用し、Suno 等のオリジナル楽曲ファイル（`.ogg`/`.mp3`）を `public/assets/audio/` に配置すれば自動切替できる構成とする。
  3. 日本語発音音声は `audio` パスの監修済みファイルを最優先で読み込み、未配置時はブラウザの Web Speech API（`ja-JP`）＋視覚的ローマ字/発音解説に安全にフォールバックする。
- **影響範囲**: `src/audio/`, `src/game/textures.ts`, `docs/asset-license/README.md`。

## ADR-003: UIレイヤーの構築技術（フレームワーク非導入・ネイティブHTML/CSS + DOM）
- **日付**: 2026-12-04
- **背景**: `architecture.md` で「Phaser 3、HTML/CSS、TypeScript strict、Vite」が指定され、初回素材2MB以内・低負荷が求められる。
- **判断**: React 等の追加UIフレームワークを入れず、TypeScript + セマンティックHTML（ネイティブ `<dialog>`, `<header>`, `<main>`, ARIA live リージョン）+ モダンCSSで HUD・戦闘四択・モーダルを構築する。バンドル軽量化、高速起動、直接的なフォーカス/アクセシビリティ制御を実現する。
- **影響範囲**: `index.html`, `src/ui/`, `src/styles/`。

## ADR-004: 学習ロジックと描画層のイベント駆動分離
- **日付**: 2026-12-04
- **背景**: `AGENTS.md` および `architecture.md` により、純粋な学習ロジックを描画から厳格に分離し、連打二重計上防止と直列化を保証する必要がある。
- **判断**: `src/learning/` は Phaser・DOM・IndexedDB に一切依存しない純粋 TypeScript モジュールとし、`GameController`（アプリ調停層）がイベント（`ENCOUNTER_STARTED`, `ANSWER_SUBMITTED`, `ANSWER_RESOLVED`, `ENEMY_DEFEATED`, `STAGE_CLEARED`, `SAVE_FAILED`）を直列処理して Phaser シーン・DOM UI・Storage を同期する。
- **影響範囲**: `src/learning/`, `src/app/`, `src/game/`, `src/ui/`。
