# KOTO QUEST 開発総括資料（Phase 0 〜 Arcade-v2）

- **プロジェクト名**: KOTO QUEST（ことクエスト ― 失われた文字の世界）
- **作成日**: 2026-12-05
- **対象リポジトリ**: `katsuhiroendo/KOTO_QUEST`
- **現在フェーズ**: Arcade-v2（KQ-ARCADE-002 Version 2.0）完了・ユーザー受入評価待ち（MVP全体進捗 **45%**）
- **現行作業ブランチ**: `feat/arcade-v2-visual-overhaul`（コミット `3e3bc76`・GitHubプッシュ済み）
- **ローカルプレビューURL**: http://127.0.0.1:5173/

---

## 1. エグゼクティブサマリー

**KOTO QUEST** は、日本語初学者（非ネイティブ・子ども・入門者）が「冒険の続きを楽しむために、自然に日本語文字を覚える」2D横スクロール学習アクションアドベンチャーゲームです。

Phase 0 の設計レビューから着手し、Phase 1（第1面「あ・い・う・え・お」完全プレイ可能プロトタイプ＋純粋学習エンジン＋IndexedDB永続化＋日英UI）を経て、2段階の大型ビジュアル刷新（**Art-v1** → **Arcade-v2 / JAPANESE ARCADE FANTASY**）および試遊フィードバック対応（高精細Hi-DPI化、矢印＋Space操作、48kHz明瞭日本語音声、Suno BGM対応、スクロールゼロのクリア画面）を完了しました。

現在、**第1ステージ（1-1 はじまりの草原：あ〜お）が商業和風ファンタジー・アーケード品質で最初から最後まで完全動作する状態**にあり、自動検証（ESLint / TypeScript strict / Vitest 13テスト / Viteビルド / Playwright全20画面E2E＋プレイ動画）をエラー0件で通過しています。

---

## 2. 開発マイルストーンと進化の履歴

| 段階 | ブランチ / コミット | 主な達成内容 |
|---|---|---|
| **Phase 0: 設計レビュー・開発準備** | `feat/phase0-phase1-prototype`<br>`9e8ef4f` | 既存設計書13ファイルの精査、矛盾点抽出、プロジェクト管理文書7種・アセットライセンス台帳整備、GitHub連携。 |
| **Phase 1: 第1面プロトタイプ** | `feat/phase0-phase1-prototype`<br>`824dd07` / `50a5576` / `65694f6` | Vite + TypeScript strict + Phaser 4環境構築。純粋学習エンジン（PRNG・出題・連打防止・記憶のゴースト・Leitner Box 0〜5）、IndexedDB単一トランザクション保存、第1面（敵8＋橋/鳥居2＋バネ提灯＋言霊の巻物3＋ゴール）、文字図鑑、日英UI、単体/E2E自動試験を確立。 |
| **Art-v1: ビジュアル刷新** | `feat/phase0-phase1-prototype`<br>`2d79c76` | 案Cハイブリッド＋`KQ-ART-001`準拠。フルブリード16:9キャンバス化、冒険オーバーワールドマップ（1-1〜1-10）、オリジナル手描き背景・キャラ6点統合、2層回転魔法陣、管理資料6種整備。 |
| **試遊フィードバック改修** | `feat/arcade-v2-visual-overhaul` に統合 | (1) 主人公ブレ解消（1920×1080 Hi-DPI・256px POTスプライト・Phaser 4負角度クリップ除去）、(2) 戦闘UI配置改善、(3) `← → + Space` 操作対応、(4) 48kHz高品位日本語音声（`AivisSpeech:まお ノーマル`暫定収録）、(5) Suno BGM自動読込ローダー＆プロンプト集、(6) クリア画面の縦スクロール解消。 |
| **Arcade-v2: 統合アーケード刷新（最新）** | `feat/arcade-v2-visual-overhaul`<br>`3e3bc76` | `KQ-ARCADE-002` Version 2.0 完全実装。手描き背景・地形・敵10素材で画風を完全統一、3ゾーン金属HUD、5区画 `SPELL` ゲージ＆特別魔法演出、4領域戦闘レイアウト＋1.18倍戦闘カメラ＆復帰、ホーム背景主役化、PCタッチボタン自動非表示、全20画面＋81秒プレイ動画＋比較資料ZIP完備。 |

※ `main` ブランチ（`2358c48`）は未変更、Art-v1 は `feat/phase0-phase1-prototype`（`2d79c76`）に保全、Phase 2 着手途中の `feat/phase2-hiragana46-encyclopedia-alchemy` はローカル一時保留中です。

---

## 3. システムアーキテクチャと技術スタック

### 3.1 技術スタック（すべて `--save-exact` で厳密固定）

| 区分 | 採用技術・バージョン |
|---|---|
| ランタイム / ビルド | Vite `8.4.1` / TypeScript `6.0.3`（strictモード） |
| 2Dゲームエンジン | Phaser `4.2.1`（1920×1080 Hi-DPI WebGL/Canvas、論理座標960×540・2倍ズーム） |
| 品質・テスト | ESLint `10.16.0` / Vitest `5.1.2` / `fake-indexeddb` `6.2.8` / Playwright `1.65.2` |
| 永続化・音声 | IndexedDB（単一トランザクション） / Web Audio API + 48kHz MP3音声 + Web Speechフォールバック |

### 3.2 モジュール構成（責務分離）

学習ロジックおよび視覚状態ロジックを Phaser・DOM から完全分離し、描画演出が学習判定・得点・HP・保存を破壊しない構造を維持しています。

| レイヤー | 主なファイル | 責務 |
|---|---|---|
| **教材・検証** | `src/content/loader.ts`, `validator.ts`, `types.ts`<br>`public/content/hiragana-stage1.json`, `stages-world1.json` | NFC正規化、別表記衝突チェック、ステージ・文字・単語データ読込。 |
| **純粋学習エンジン** | `src/learning/session.ts`, `mastery.ts`, `questionFactory.ts`, `prng.ts`, `types.ts` | 決定的PRNG、4択生成、500ms連打ロック＆`attemptId`重複排除、記憶のゴースト再出題、Leitner Box 0〜5（2日以上条件）、スコア・メダル算出。 |
| **純粋アーケード視覚状態** | `src/ui/arcadeState.ts` | HP色帯（61%/31%/1%/0%）、5区画 `SPELL` ゲージ進行・`attemptId`冪等性・特別魔法リセット、単一主要通知選択（日英）、PC/タッチ操作自動切替。 |
| **永続化** | `src/storage/storage.ts` | IndexedDB 単一トランザクションでの設定・進捗・回答履歴・中断チェックポイント保存復元。 |
| **オーディオ** | `src/audio/audioManager.ts` | 48kHz日本語音声MP3再生（キャッシュ付き）＋BGMダッキング（約30%）、外部Suno BGM自動検出、Web Audio和風シンセBGM＆イベント別効果音13種。 |
| **2Dゲーム描画** | `src/game/createGame.ts`, `StageScene.ts`, `textures.ts` | 多層手描きパララックス、物理移動・片方向足場・太鼓バネ、1.18倍戦闘カメラ＆復帰、回転魔法陣、ヒットストップ・交差斬撃・特別光線ビーム・吹き飛び演出。 |
| **UI統括・多言語** | `src/app/GameController.ts`, `src/ui/i18n.ts`<br>`index.html`, `src/styles/main.css`, `public/i18n/{ja,en}.json` | 全画面遷移、3ゾーンHUD、4領域戦闘UI、冒険マップ、ネイティブ `<dialog>` モーダル、日英即時切替、キーボード＆アクセシビリティ制御。 |

---

## 4. 実装済み機能一覧（第1ステージ完全対応）

1. **ホーム画面 & ワールド選択マップ**
   - 手描き和風神社・桜並木キービジュアル全面表示、立体金属 `KOTO QUEST` ロゴ、冒険開始／つづきから／ステージ選択／文字図鑑／設定／日英切替。
   - イラスト冒険地図（1-1〜1-10ノード、街道パス、プレイモード選択：標準／練習／挑戦）。
2. **探索アクション（第1面：はじまりの草原 あ〜お）**
   - 移動（`← →` / `A D`）・可変ジャンプ＆コヨーテタイム/先行入力（`Space` / `↑` / `W`）・片方向浮遊社足場・太鼓バネ・チェックポイント・コイン・言霊の巻物3種・ことばの橋＆鳥居ギミック2種・ゴール社。
   - PCではタッチ操作ボタンを自動非表示（設定から強制表示可能）、操作ガイドは4.5秒で自動フェード。
3. **アーケード文字バトル & 学習サイクル**
   - 遭遇時に1.18倍戦闘カメラへ移行し、上部中央76px文字紋章＋下部黒鉄4択コマンドデッキを展開。
   - `← → / A D`＋`Space / Enter`・`1〜4`・クリック/タップで選択、`R`で発音再生、`H`でヒント、`Esc`で一時停止。
   - 誤答時はHP減少・残留ダメージバー・正しい読み提示＆発音確認のうえ再挑戦（記憶のゴーストへ自動予約）。
   - ヒントなし初回正解5回で `SPELL READY` → 次回初回正解で特別魔法ビーム＆3重斬撃を放ちリセット。
   - 復習敵は `MEMORY BATTLE` / `MEMORY RECOVERED` 専用演出。
4. **習得成長・図鑑・リザルト**
   - 文字図鑑（あ〜おの発音・ヒント・Box・正答率＋作れる単語4種の発音ボタン）。
   - 縦スクロールゼロのステージクリアモーダル（金/銀/銅メダル、スコア、初回正答率、最大コンボ、巻物、文字ごとのBox変化、単語発音）。
   - 画面リロード後も戦闘中チェックポイント・HP・設問を復元可能。

---

## 5. アセット・音声・バンドル規模

| 種別 | 内容 | ファイル数 / 容量 |
|---|---|---|
| **公開アート素材** (`public/assets/art/`) | 空・ホーム背景・シームレス山岳パノラマ・冒険地図・枝垂れ桜・神社小屋・石灯籠・朱鳥居・草原地面・浮遊社足場・主人公・顔ポートレート・草原スライム・墨炎ウィスプ・提灯精霊・記憶のゴースト | 画像16点 + JSON 2点<br>**約 946 KB**（ディスク占有約1.1MB） |
| **日本語音声** (`public/assets/audio/voice/`) | 第1面5文字（あ〜お）＋4単語（あい・いえ・うえ・あおい）の48kHz `-15 LUFS` 正規化MP3（`AivisSpeech:まお ノーマル` 暫定収録） | 9ファイル<br>**約 153 KB** |
| **本番ビルドJS/CSS** (`dist/`) | `index.html` (6.0 KB gz) + CSS (9.8 KB gz) + App JS (32.9 KB gz) + Phaser (356.8 KB gz) | **gzip合計 約 406 KB** |
| **初期アセット合計** | JS/CSS (gzip) + 公開アート + 音声 | **約 1.5 MB**（`KQ-ART-001` 2MB目標内） |

---

## 6. 品質検証結果サマリー

| 検証項目 | 結果 | 詳細 |
|---|---|---|
| **ESLint (`npm run lint`)** | 合格 | 0 errors / 0 warnings |
| **TypeScript (`npm run typecheck`)** | 合格 | `strict: true` / 0 errors |
| **単体テスト (`npm run test:unit`)** | 合格 | **4ファイル / 13テスト全通過**（教材検証2、学習エンジン5、ストレージ1、Arcade-v2状態5） |
| **本番ビルド (`npm run build`)** | 合格 | 223ms で成功（エラー0） |
| **Playwright E2E (`npm run test:e2e`)** | 合格 | **1/1通過（1.4m）**。Console / Page / Art読込エラー **0件**。全20画面撮影＋81秒1280×720プレイ動画録画完了。 |
| **レイアウト・レスポンシブ** | 合格 | 1280×720・360×800縦・844×390横で横スクロール0・HUD重複0・クリア画面縦スクロール0を自動確認。 |
| **FPS実測** | 条件付き合格 | ヘッドレスChromiumソフトウェアWebGL（1920×1080 Hi-DPI）で **25〜27 FPS**（実機GPU 60 FPS確認は要実機試遊）。 |
| **内部デザイン評価（100点満点）** | **94 / 100** | 目標85点以上達成（詳細は `docs/art/ARCADE_V2_COMPARISON_AND_REVIEW.md` 参照）。 |

---

## 7. 未実装・残課題（誠実開示）

1. **Suno 正式BGMファイル**: 自動読込ローダー（`public/assets/audio/bgm/world01-meadow.mp3`）と制作プロンプト集（`docs/audio/SUNO_BGM_PROMPTS.md`）は整備済み。現在は内蔵和風シンセBGMで動作中。
2. **音声モデルの規約確認・教師監修**: 暫定収録の `AivisSpeech:まお ノーマル` 商用規約確認、および日本語教師監修・初学者試遊は公開前に実施が必要。
3. **マルチフレーム・スプライトシート**: 主人公・敵4種は現在 256×256 単フレーム手描きPNG＋Tween演出。歩行/詠唱/被弾/撃破の正式アニメーションアトラスは Phase 2〜3 計画。
4. **実機モバイル検証・動画音声**: iOS Safari / Android 実機検証は未実施。Playwright録画MP4は映像のみ（無音）。
5. **Phase 2〜5 未着手範囲**: 残り41文字（か〜ん）、完全図鑑＆単語合成、第2〜10面＆ボス戦（1-5 / 1-10）、複数タブ排他・JSON入出力、商標確認、Cloudflare Pages本番公開（明示承認後）。

---

## 8. 主要ドキュメント・レビュー成果物リンク

- 仕様書・デザイン: `docs/spec/KQ-SDS-001.md`, `docs/art/ARCADE_VISUAL_DESIGN_V2.md`, `docs/art/ARCADE_V2_COMPARISON_AND_REVIEW.md`
- プロジェクト管理: `docs/project/PROGRESS.md`, `docs/project/TASKS.md`, `docs/project/DECISIONS.md`, `docs/project/TEST_RESULTS.md`, `docs/project/KNOWN_ISSUES.md`
- アセット・権利・BGM: `docs/art/ASSET_INVENTORY.md`, `docs/asset-license/ASSET_LICENSES.md`, `docs/audio/SUNO_BGM_PROMPTS.md`
- レビュー成果物（ローカル生成）: `test-results/KOTO_QUEST_Arcade-v2_Visual_Review.zip`, `test-results/KOTO_QUEST_Arcade-v2_Playthrough.mp4`, `test-results/visual-review/arcade-v2/`

---

## 9. 次のステップ（ご判断事項）

1. **Arcade-v2 の受入評価**: http://127.0.0.1:5173/ を試遊いただき、見た目・操作性・演出・音声の合格可否（または追加微調整箇所）をご判断ください。
2. **Suno BGM の組み込み**: `docs/audio/SUNO_BGM_PROMPTS.md` のプロンプトで生成したMP3を配置・共有いただければ、音量正規化とループ調整を行って即時組み込みます。
3. **Phase 2 再開判断**: Arcade-v2 受入承認後、保留中の **Phase 2（基本ひらがな46文字・完全図鑑・単語合成）** および **Phase 3（第2〜10面・ボス戦・保存強化）** へ進むことができます。
