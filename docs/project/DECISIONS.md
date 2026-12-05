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

## ADR-005: ビジュアル刷新方針（案C：和風パステル風景美 × 発光ファンタジー演出 × 冒険オーバーワールドマップ）
- **日付**: 2026-12-04
- **背景**: 参考ゲーム画面3枚との比較評価の結果、従来のベクター試作・Webアプリ型上下枠UI・HTMLカード型ステージ選択では一般公開レベルの没入感・美術品質に不足があることが判明。
- **判断**: 既存学習エンジン・保存・テスト構造を維持したまま、以下4点を優先順位順に刷新する。
  1. **Webアプリ感の除去**: 上部ヘッダーと下部白カード枠を廃止し、フルブリード没入型ゲーム画面＋軽量ファンタジー浮遊HUD＋和紙×金縁の浮遊四択コマンドUIへ刷新（アクセシビリティ・360px対応維持）。
  2. **本編背景と空間表現**: オリジナル描き込み和風パステル多層背景（桃色の朝空・霞む山・彩度を抑えた巨木・鮮烈な桜・和風小屋/柵/壺/提灯）＋手前スクロールの前景草/桜シルエット層＋斜め光条（ゴッドレイ）を導入。
  3. **戦闘演出強化**: 遭遇時の回転する発光魔法陣ターゲットリング、加算合成（`BlendModes.ADD`）の魔法光線・斬撃・発光ブルーム、半透明発光する記憶のゴーストを導入。
  4. **ワールド選択刷新**: HTMLカード一覧を廃止し、イラスト冒険マップ上に道と星ノード（1-1〜1-10）・矢印・吹き出しを配置したインタラクティブマップUIへ刷新。
- **影響範囲**: `public/assets/art/`, `src/game/textures.ts`, `src/game/StageScene.ts`, `index.html`, `src/styles/main.css`, `src/app/GameController.ts`, `docs/asset-license/README.md`。

## ADR-006: Arcade-v2 ビジュアル・HUD・演出刷新（和風ファンタジー × 90年代アーケード格闘ゲームHUD）
- **日付**: 2026-12-04
- **背景**: Art-v1 試遊評価において「画面デザインがやさしすぎて学習アプリ感・ダサさが残る。90年代アーケード対戦格闘ゲームのような太く熱くかっこいい画面へ引き上げたい」との要望を受領。
- **判断**: 既存作品（Street Fighter 等）のロゴ・キャラ・固有UIは一切模倣せず、KOTO QUEST 独自の和風ファンタジー世界観へアーケード対戦のエッセンスを再構成する。
  1. **上部3ゾーン・アーケードHUD**: 左上（KOTO 紋章・HPバー＋ダメージ遅延ゲージ・FOCUS/SPELL副ゲージ・COMBO表示）、中央上（`STAGE 1-1 / READ & STRIKE` ラウンドプレート）、右上（大数字スコア・封印ゲージ・巻物・ユーティリティ）。
  2. **対戦コマンド型バトルUI**: 白い問題フォーム枠を廃止し、漆黒×金×シアン発光のバトルコマンドコンソール＋中央大文字エンブレム＋厚み・発光・押下感のある4つのバトルコマンドボタンへ刷新（`← → + Space`・`1〜4`・マウス/タップ・360pxモバイル維持）。
  3. **必殺技級の正解演出＆アーケード通知**: 戦闘中の集中線・プレイヤーオーラ・ヒットストップ（65ms）・交差発光斬撃・敵ノックバック吹き飛び演出と、`ROUND START` / `WORD BATTLE` / `PERFECT READ` / `COMBO x3` / `SPELL READY` / `BOSS WARNING` / `STAGE CLEAR` / `MISS` の短時間バトル通知を導入。
  4. **ホーム画面のアーケード強化**: 太い立体金属調ロゴと存在感あるスタートボタンでアクションゲームの入口として刷新。
- **影響範囲**: `index.html`, `src/styles/main.css`, `src/game/textures.ts`, `src/game/StageScene.ts`, `src/app/GameController.ts`, `tests/e2e/stage1.spec.ts`。

## ADR-007: KQ-ARCADE-002 (Version 2.0) 統合アーケード刷新・背景手描き化・5区画SPELL・4領域戦闘レイアウト
- **日付**: 2026-12-05
- **決定**: `docs/art/ARCADE_VISUAL_DESIGN_V2.md`（KQ-ARCADE-002 Version 2.0）に基づき、コンセプト「**JAPANESE ARCADE FANTASY**」で以下を統合実装する。
  1. **背景・地形・敵の手描き統一（Part C）**: ベクター円樹・矩形小屋・単調地面・単色足場・紫丸敵を廃止し、独自手描きシームレス山岳パノラマ、枝垂れ桜、神社小屋、石灯籠、朱鳥居、草根地面、石木浮遊足場、墨炎ウィスプ、提灯精霊、コト顔ポートレート（計10新規素材・約484KB）を統合。ホーム画面の不透明中央カードも撤去し背景主役化。
  2. **3ゾーン金属HUD & 5区画SPELLゲージ（Part A）**: `src/ui/arcadeState.ts` に純粋な視覚状態ロジック（HP色帯 61%/31%/1%/0%、ヒントなし初回正解5回で `SPELL READY` → 次回特別魔法演出＋リセット、`attemptId` 冪等ガード、単一主要通知選択、PCタッチ操作自動非表示）を分離。既存 `StageSession` の学習・得点・HP・復習仕様は一切変更しない。
  3. **4領域戦闘レイアウト & 1.18倍戦闘カメラ（Part B）**: 遭遇時に1.18倍戦闘ズーム＆中段対峙フレーミング・非対象敵減光・重複頭上文字非表示へ移行し、画面上部中央に76px学習文字紋章、画面下部に斜角黒鉄バトルコマンドデッキを配置。終了時に探索カメラへ確実復帰。
  4. **高品位日本語音声＆Suno BGM差し替え対応（Part D）**: 48kHz正規化日本語音声（`AivisSpeech:まお ノーマル`暫定収録・9ファイル）とBGMダッキング（約30%）、`public/assets/audio/bgm/world01-meadow.mp3` 自動読込ローダー、および `docs/audio/SUNO_BGM_PROMPTS.md` を整備。
- **影響範囲**: `docs/art/ARCADE_VISUAL_DESIGN_V2.md`, `docs/art/ARCADE_V2_COMPARISON_AND_REVIEW.md`, `src/ui/arcadeState.ts`, `src/game/StageScene.ts`, `src/app/GameController.ts`, `src/audio/audioManager.ts`, `src/styles/main.css`, `index.html`, `public/assets/art/*`, `public/assets/audio/voice/*`, `tests/unit/arcadeState.test.ts`, `tests/e2e/stage1.spec.ts`。

## ADR-008: マルチトラック・全8ボス個別BGM基盤と Cloudflare Pages 無料枠公開前整備
- **日付**: 2026-12-05
- **決定**:
  1. **全7ワールド探索＋全8ボスステージ個別BGM (`src/audio/bgmTracks.ts`)**: 1-5中ボスおよび各ワールド最終ボス（1-10桜鐘〜7-10星冠の龍）の全8ボス戦へ固有のBGMトラックIDと専用MP3パスを割り当て、ボス予兆／ボスラウンド開始時に自動切替する。MP3未配置時は各ボス固有の音階・BPM・太鼓リズムを持つシンセフォールバックを再生する。
  2. **ゼロ404 BGMマニフェスト & Suno取り込み自動化**: `public/assets/audio/bgm/manifest.json` 登録済みファイルのみをフェッチすることで静的配信時の404コンソールエラーを完全に防止し、`npm run bgm:import`（`scripts/import-suno-bgm.mjs`）で音量正規化と自動登録を行える構成とする。
  3. **Cloudflare Pages 無料枠公開前整備**: `public/_headers`（CSP・セキュリティヘッダ・アセット別キャッシュ制御）、`public/favicon.svg`（favicon 404解消）、および `npm run package:pages`（`scripts/package-pages.mjs`：無料枠制限チェック＆Direct Upload用ZIP生成）を整備する。本番公開は Suno BGM 組み込みおよび所有者承認まで保留する。
- **影響範囲**: `src/audio/bgmTracks.ts`, `src/audio/audioManager.ts`, `src/app/GameController.ts`, `public/assets/audio/bgm/manifest.json`, `public/_headers`, `public/favicon.svg`, `index.html`, `package.json`, `scripts/import-suno-bgm.mjs`, `scripts/package-pages.mjs`, `docs/audio/SUNO_BGM_PROMPTS.md`, `docs/release/README.md`, `tests/unit/bgmTracks.test.ts`。

## ADR-009: JLS 限定起動・利用者別の保存・TOP 3 ランキング・キー操作メニュー・メニューBGM・教科書ローマ字
- **日付**: 2026-12-05
- **決定**:
  1. **JLS からのみ起動**: 既存4ゲームと同じ方式にする（所有者の決定）。JLS が `aud: "koto-quest"`、24時間有効の HMAC-SHA256 チケット（`jti, uid, role, locale, aud, iat, exp`、氏名は含めない）を発行し、ゲームはブラウザで共有鍵を使って検証する。チケットと言語は URL から消し、チケットは sessionStorage に置いて再読み込み時に再検証する。新しいタブで直接開くと「JLSから開いてください」の画面になる。開発サーバー（DEV）だけは確認なしで起動する。
     - 共有鍵は公開される JavaScript に入るため、チケットは偽造できる。本当の認可の境界ではない（4ゲームと同じ前提）。
  2. **利用者別の保存**: IndexedDB を `koto-quest-db:<uid>` に分け、同じ端末を複数の生徒が使っても記録が混ざらないようにする。
  3. **TOP 3 ランキング**: 「はじめる」「つづきから」の前に TOP 3 を出す。点数は、クリア済みステージそれぞれの最高点の合計（同じ面を繰り返しても増えない）。JLS の `POST /api/v1/koto-quest/ranking` に、チケットと合計を送る（点数 0 は読み取りだけ）。名前は、有効なチケットを持つ既存の利用者にだけ返す。空の順位は「記録なし」と表示し、架空の名前は出さない。JLS に届かなくてもゲームは始められる。
  4. **キー操作のメニュー**: クリア画面は「次のステージ」（ない場合は「もう一度」）を最初から選び、矢印キーで選んでスペース／Enter で決める。開いた直後 350ms のキー入力と、押しっぱなしの連続入力は無視する（戦闘で押していたキーで誤って決定しないため）。
  5. **音量設定**: BGM・効果音・音声の音量を設定で変えられる。プレイ中に開くと一時停止し、閉じるとそのままゲームに戻る。
  6. **メニューBGM**: ホームとワールドマップで `home`、クリア後 1.7 秒で `clear` を流す。MP3 がなければ内蔵シンセ。ブラウザの制限で、音は最初のクリックかキー入力のあとに始まる。ページが隠れたら止める。
  7. **教科書ローマ字**: ローマ字はかなの読みから生成し、教室の教科書のルールに合わせる（長音は oo・ee、助詞を o、形容詞はハイフン、ぢ・づは ji・zu）。詳細は `docs/spec/data-design.md`。
  8. **敵の札**: 敵の上の文字の札は、文字の幅に合わせて横に伸ばす。3文字以上は字を少し小さくする。
- **影響範囲**: `src/main.ts`, `src/app/{jlsGate,ranking,GameController}.ts`, `src/ui/{jlsGateView,rankingDialog,dialogKeys}.ts`, `src/audio/*`, `src/content/{romaji,expansion,expansionCurriculum}.ts`, `src/game/StageScene.ts`, `public/_headers`（connect-src に JLS）, `public/i18n/*.json`, `public/content/hiragana-stage1.json`, JLS リポジトリ（ブランチ `p2/integrate-koto-quest`）。

## ADR-010: クリア数と最近の正答率による難易度の段階的上昇
- **日付**: 2026-12-05
- **背景**: 所有者から「ステージをクリアするごとに難易度が徐々に上がる仕組み」の依頼。これまで難しさは面ごとに固定で、選択肢は初心者にも常に最もまぎらわしい3つだった。
- **決定**: 難易度値 L = クリア数 × 0.1 ＋ 最近5面の正答率による調整（−1.5〜+0.5）を 0〜10 に収め、選択肢のまぎらわしさ・挑戦モードの制限時間・守護者の攻撃の速さを L に比例させる。詳細は `docs/spec/game-design.md`「難易度の段階的上昇」。
- **理由**: 保存データを増やさずに決まり、同じ記録なら同じ難しさになる（説明・試験が容易）。正答率で上がり方を抑えるので、つまずいている学習者を置いていかない。面の構成と点数は変えないので、ランキングの公平さは保たれる。
- **影響範囲**: `src/learning/difficulty.ts`（新規）、`src/learning/questionFactory.ts`、`src/learning/session.ts`、`src/app/GameController.ts`、`public/i18n/*.json`、`tests/unit/difficulty.test.ts`。
