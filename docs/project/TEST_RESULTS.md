# テスト結果記録（TEST_RESULTS）

最終更新: 2026-12-05

> 原則: 未実施の試験は必ず「未実施」と記録し、成功として報告しない。

## 1. 自動チェック履歴

| 日時 | ブランチ | lint | typecheck | unit (Vitest) | build | E2E (Playwright) | 備考 |
|---|---|---|---|---|---|---|---|
| 2026-12-04 | `feat/phase0-phase1-prototype` (Phase 1 初回) | 合格 (0 errors) | 合格 (0 errors) | 合格 (3 files / 8 tests) | 合格 (gzip計約386KB) | 失敗 (再開時FEEDBACK停止検出) | Phaser起動同期・hidden CSS・足場・エンカウント配置を修正 |
| 2026-12-04 | `feat/phase0-phase1-prototype` (Phase 1 最終) | 合格 (0 errors) | 合格 (0 errors) | 合格 (3 files / 8 tests) | 合格 (177ms, gzip計約386KB) | 合格 (1/1 passed, 33.5s, console/page errors 0) | デスクトップ1280×800・モバイル360×740で全9画面スクリーンショット評価済み |
| 2026-12-04 | `feat/phase0-phase1-prototype` (5項目品質強化版) | 合格 (0 errors) | 合格 (0 errors) | 合格 (3 files / 8 tests) | 合格 (194ms, gzip計約391KB) | 合格 (1/1 passed, 37.2s, console/page errors 0) | 2倍Hi-DPIアート・バネ提灯・言霊の巻物3種・コンボ上昇SE・単語リンク・習得レベルUP表示・SVGタイトル背景を追加し全画面再評価済み |
| 2026-12-04 | `feat/phase0-phase1-prototype` (Art-v1 ビジュアル刷新版) | 合格 (0 errors) | 合格 (0 errors) | 合格 (3 files / 8 tests) | 合格 (193ms, gzip計約395KB + アート408KB) | 合格 (1/1 passed, 39.0s, 実測 **61 FPS**, console/page errors 0) | 案Cハイブリッド＋KQ-ART-001刷新：全10画面（`test-results/visual-review/art-v1/`）および360pxモバイル・冒険マップ・戦闘暗転/発光魔法陣・カメラ下端土壌連続化を目視確認済み |
| 2026-12-05 | `feat/arcade-v2-visual-overhaul` (Arcade-v2 / KQ-ARCADE-002 v2.0) | 合格 (0 errors) | 合格 (0 errors) | 合格 (4 files / **13 tests**) | 合格 (223ms, gzip計約406KB + アート946KB) | 合格 (1/1 passed, 1.4m, ヘッドレスソフトWebGL **25〜27 FPS**, console/page/asset errors **0**) | 全20必須画面（`test-results/visual-review/arcade-v2/`）取得＋目視QA（背景パノラマ継ぎ目・COMBO x5明度・MEMORY BATTLE重複を修正再撮影）、5区画SPELL/特別魔法/カメラ復帰/再試行コンボ非加算/360px縦＆844×390横無重複/クリア画面スクロール0/低演出モード検証済み。1280×720プレイ動画（81秒・無音）生成済み |

## 2. 受入試験（`docs/spec/test-specification.md`）実施状況

| ID | 合格条件 | 状態 | 確認方法・結果メモ |
|---|---|---|---|
| T01 | 10面に基本46字が漏れなく出現 | 未実施（第1面5字のみ検証済み） | 第1面あ〜お5字の全出現・連続重複回避を Vitest (`learningEngine.test.ts`) で確認。残り41字は Phase 2〜3。 |
| T02 | 各問正答1＋重複なし誤答3、別表記衝突なし | 部分検証済み（第1面分合格） | `contentValidator.test.ts`・`learningEngine.test.ts` で第1面データおよび衝突異常系を合格。46字全体は Phase 2 で再検証。 |
| T03 | 正答で敵撃破・得点・音声、誤答でHP減少・再試行 | 検証済み（Phase 1範囲） | Vitest および Playwright E2E（第1面通し）で正答撃破・得点・誤答HP減少・再試行を確認。監修済み音声ファイル再生は Phase 2〜4。 |
| T04 | 解答連打で二重計上なし | 検証済み | `attemptId` 重複排除・500ms入力ロックを Vitest + Playwright E2E（連続クリックでHP1減のみ）で確認。 |
| T05 | ゴースト再出題・繰越・box境界/復習日が仕様通り | 検証済み（単体） | `learningEngine.test.ts` で3問後ゴースト出現・Box 0〜5・2日以上条件・ヒント非加算を確認。複数面跨ぎ繰越は Phase 3 で E2E 検証。 |
| T06 | HP0・再挑戦・練習・挑戦モードが仕様通り | 部分検証済み（単体合格） | `learningEngine.test.ts` で練習モードHP不変・ヒント50点・挑戦タイムアウト・HP0ゲームオーバーを確認。挑戦/ゲームオーバーの実画面E2Eは Phase 3〜4。 |
| T07 | 必須問題とボス条件で次面解放、メダル判定正確 | 部分検証済み | 第1面の全10必須エンカウント解決→ゴールクリア→90%金メダル表示を Vitest + E2E で確認。ボス戦・次面解放は Phase 3。 |
| T08 | リロードで履歴・チェックポイント・選択肢復元 | 検証済み（Phase 1範囲） | `storage.test.ts`（fake-indexeddb）＋ Playwright E2E（エンカウント中リロード→「つづきから」で同一問題・HP4を復元）で確認。 |
| T09 | 保存失敗/教材失敗/複数タブ/不正インポートでデータ保護 | 未実施 | 教材読込失敗時の再読み込みUIは実装済み。複数タブ排他・JSONインポート検証は Phase 3 で実装・検証予定。 |
| T10 | PC/タッチ/キーボード操作、幅360px、アクセシビリティ | 部分検証済み（デスクトップChrome/360px幅） | Playwright でキーボード操作・360px幅横スクロール0・2列4択・`<dialog>` を確認。スクリーンリーダー実機・タッチ実機は Phase 4。 |
| T11 | 音声・停止・背景移行・性能目標を実機確認 | 未実施（実機未検証） | デスクトップChromiumで一時停止・コンソールエラー0・gzip約386KBを確認。iOS Safari / Android 実機検証は Phase 4。 |
| T12 | ビルド/静的公開/再現手順/権利・教材確認完了 | 未実施 | 本番ビルドは合格。Cloudflare Pages プレビュー・商標/教材監修は Phase 5。 |

## ワールド1・多言語の検証

- `npm run check` 合格。ESLint、TypeScript、Vitest 4ファイル・15件、Vite 本番ビルドを実行した。Phaser チャンクのサイズ警告は継続。
- Chromium のブラウザ確認で7言語の国旗画像と選択状態、スペイン語の再読み込み後の保持、幅360pxの選択メニューを確認した。
- 新規セーブでは第1面のみ解放。クリア済みの保存データを読み込むと第2〜10面が解放され、それぞれの Phaser 画面が起動した。
- 本番用ビルドを静的 HTTP サーバーから配信し、Chromium の Canvas 描画で第1〜10面をゲーム操作だけで通しクリアした。通常面は各10戦、ボス面は各11戦。次面ボタンによる進行と、第10面クリア後に次面ボタンが表示されないことを確認した。
- Mac・スマートフォン実機の描画性能、端末の音声、翻訳のネイティブ監修は未検証。

## 7ワールド・100面と守護者戦

- `npm run check` 合格。ESLint、TypeScript、Vitest 4ファイル・16件、Vite 本番ビルドを実行した。既知の Phaser チャンクサイズ警告あり。
- 全100面の出題キューと4択、7ワールドの最終ボスの5問とスプライト、最後の面の分野別総復習を自動検証した。
- Chromium の Canvas 描画でワールド2の最終面をクリアした。衝撃波の被弾1回によるHP減少、キーボードジャンプによる回避4回、ワールド3への進行を確認した。
- 幅360pxのタッチ入力エミュレーションで、7体それぞれの最終ボスの画像読み込み、タッチジャンプによる初撃回避、出題への遷移を確認した。
- 100面の通しプレイ、Mac・スマートフォン実機、教材・翻訳監修は未実施。

ボス試遊URLの追加後、`npm run check`（単体テスト16件を含む）に合格。Chromium で第1・第7ワールドの試遊URLから初撃をジャンプで回避し、通常のセーブに中断データが混入しないことを確認した。

ボス演出の更新後、`npm run check` に合格（単体16件）。Chromium でMP充填、ジャンプ合図、光弾発射、静止時の1ダメージとジャンプ時の回避を確認した。幅360pxでゲージが画面内に収まることも確認した。

出題枠の修正後、`npm run check` に合格（単体16件）。Chromium のワールド2最終ボスで「じゃ」が 770×710、360×800、844×390 の各画面で1行のまま枠内に収まることを確認した。

ボスのアニメーション追加後、`npm run check` に合格（単体16件）。全7体の待機・充填・発射画像を確認し、第1・2・7ワールドは Chromium でポーズ切替、正解時のひるみ、ジャンプ回避を確認した。

ワールド2最終ボスの1問目を「りゃ」に固定し、Chromium で 1911×869、770×710、360×800、844×390 の4条件を検証。複数文字用のクラスを外しても1行で枠内に収まった。同じ試遊で青白い光弾の発射と被弾処理、回答待ち中のボスの横移動を確認し、`npm run check`（単体16件）も通過した。

## マルチトラック・全8ボス個別BGM基盤 ＋ Cloudflare Pages 公開前整備（2026-12-05）

- `npm run package:pages`（`npm run check` ＋ Cloudflare Pages 上限チェック＆ZIP生成）合格：ESLint 0 errors / `tsc --noEmit` 0 errors / Vitest **5ファイル・18テスト全通過**（全8ボスステージの固有BGMトラック＆MP3パス重複なし、全7ワールド探索トラック解決を検証）/ Vite本番ビルド 199ms。
- 出力パッケージ検証：`release/koto-quest-cloudflare-pages.zip`（2.23 MB、全71ファイル / 上限20,000、最大ファイル `assets/phaser-*.js` 1.30 MB / 上限25 MB）。ZIP直下に `index.html`, `_headers`, `favicon.svg`, `assets/`, `content/`, `i18n/` を確認。
- Playwright E2E（`tests/e2e/bgm-and-pages.spec.ts`）合格（1/1 passed, 3.2s）：`favicon.svg`・`_headers`（CSP）・`assets/audio/bgm/manifest.json` の HTTP 200 配信、およびホーム→マップ→第1面遷移で 404・Console・Page エラー **0件** を確認。
- 本番公開は Suno BGM 組み込みおよび所有者承認まで保留中。

## 全7ワールド専用マップ・ステージ背景画像整備（2026-12-05）

- ワールド2〜7の専用オーバーワールドマップ6種（`public/assets/art/maps/world02-map.webp` 〜 `world07-map.webp`）およびステージ内シームレス背景パノラマ6種（`public/assets/art/backgrounds/world02/valley-panorama.webp` 〜 `world07/valley-panorama.webp`、うちワールド2・4は専用横視点手描き、ワールド3・5・6・7は画像生成枠上限到達のため専用マップ由来遠景ぼかし＋霧調合の暫定シームレス版）を追加し、`GameController.ts` と `StageScene.ts` の動的切替を実装。
- `npm run package:pages` 合格：ESLint 0 errors / `tsc --noEmit` 0 errors / Vitest **5ファイル・18テスト全通過** / Vite本番ビルド 245ms / `release/koto-quest-cloudflare-pages.zip`（**4.66 MB**、全83ファイル / 上限20,000、最大ファイル `assets/phaser-*.js` 1.30 MB / 上限25 MB）。
- Playwright E2E（`tests/e2e/bgm-and-pages.spec.ts`）合格（1/1 passed, 4.9s）：全7ワールドマップ＆全7背景パノラマの HTTP 200 配信、`#world-picker` によるワールド1〜7切替時の `.overworld-img[src]` 動的変更、および 404・Console・Page エラー **0件** を確認。
- 画面目視QA：`test-results/visual-review/arcade-v2/world04-map-ui.png`（実りの街道）および `world07-map-ui.png`（星巡りの城）を確認し、縦書き巻物タイトル・ノード・破線ルート・背景色調の視認性に問題ないことを確認。

## Suno 全8ボス専用BGM組み込み（2026-12-05）

- ユーザー作成の Suno ボスBGM 8曲（`boss-stage-1-5.mp3`, `boss-1-sakura-bell.mp3` 〜 `boss-7-star-dragon.mp3`）を `scripts/import-suno-bgm.mjs --normalize` で `-16 LUFS` / 44.1 kHz / 128 kbps Stereo へ正規化（埋め込みカバー画像・ID3個人情報メタデータを除去し計 **2.54 MB** へ軽量化）し、`public/assets/audio/bgm/` と `manifest.json` へ登録。
- 初回のクリック・キー入力で音を出せるようにする処理は、ADR-009 の変更に同じ働きのものがあるため、こちらの `GameController.ts` の変更は取り込んでいない。
- `npm run package:pages` 合格：ESLint 0 errors / `tsc --noEmit` 0 errors / Vitest **5ファイル・18テスト全通過** / Vite本番ビルド 240ms / `release/koto-quest-cloudflare-pages.zip`（**7.13 MB**、全91ファイル / 上限20,000、最大ファイル `assets/phaser-*.js` 1.30 MB / 上限25 MB）。
- Playwright E2E（`tests/e2e/bgm-and-pages.spec.ts`）：全8ボスMP3の `manifest.json` 登録・HTTP 200・100KB超の実データ配信および 404/Console/Page エラー 0件を検証。

## JLS 限定起動・TOP 3・音量設定・メニューBGM・教科書ローマ字（2026-12-05、ADR-009）
- `npm run check` 合格：ESLint 0 errors / `tsc --noEmit` 0 errors / Vitest **8ファイル・48テスト** / Vite ビルド。
- Playwright（Chromium）**12/12 合格**：JLS ゲート（直接アクセス・偽造・期限切れで拒否、言語、360px、再読み込みで継続・新タブで拒否）、TOP 3（表示・JLS 不通でも開始・Space で開始）、音量設定（一時停止・矢印キー・保存）、押しっぱなしキーの誤決定防止、第1面通し、ワールド2-10・4-4・5-15 の札の幅（文字幅＋20px ≦ 枠幅）と教科書ローマ字の選択肢。
- JLS（ブランチ `p2/integrate-koto-quest`）`pnpm verify` 合格（終了コード 0、API 550・Web 293 テストほか。lint 警告3件は既存ファイル）。
- ローカル通し確認（架空アカウント、JLS は worktree の 8794、ゲームは 4392 で `VITE_JLS_URL` 付きビルド）：教師・生徒とも JLS からゲームを開けた。生徒のベトナム語設定が引き継がれた。直接アクセスはゲート表示。生徒の記録（1面・1,234点）がゲームの画面から送られて HTTP 200 で保存され、TOP 3 に生徒名で表示された。確認後、`VITE_JLS_URL` なしで再ビルドした。
- 未実施：本番（Cloudflare Pages・JLS 本番）での確認、実機、Suno 曲を入れた状態での確認。

## Suno ホーム・クリア・探索7曲の組み込み（2026-12-05）
- 所有者が Suno で作った9曲（12.6〜20.8秒、48 kHz、カバー画像付き）を、新しい曲だけ処理した（既存のボス曲は再エンコードしない）：前後の無音を削除（W5 は終わりの約0.9秒の無音でループが途切れていた）、`-16 LUFS`・44.1 kHz・128 kbps、カバー画像と作成者情報を除去。9曲計 2.43 MB。`node scripts/import-suno-bgm.mjs`（正規化なし）で `manifest.json` に登録。
- `npm run check` 合格（Vitest 48）。Playwright **12/12 合格**：全17曲の登録・HTTP 200・100 KB 超。ホーム（最初のクリック後）・ワールド1・クリア画面で、シンセではなく MP3 が鳴っていること（`recordedBgm`）を確認。
- `npm run package:pages` 合格：ZIP 9.72 MB、101 ファイル / 上限 20,000、最大 1.30 MB / 上限 25 MB。
- 未確認：耳での試聴（歌声が入っていないか、ループのつなぎ目、発音音声との重なり）。自動テストでは音の中身は判定できない。

## 本番公開（2026-12-05）
- 所有者の承認を得て、コミット 8152e8d を `VITE_JLS_URL` なしでビルドし、Cloudflare Pages（プロジェクト `koto-quest`、本番ブランチ `main`）に公開。100 ファイル＋`_headers`。
- `https://koto-quest.pages.dev` で確認：トップ HTTP 200、CSP・`X-Frame-Options: DENY` が付く、BGM 17曲すべて HTTP 200（各 200 KB 超）。Chromium で直接アクセスと偽造チケットの両方で「JLSから開いてください」画面が出て、URL からチケットが消え、コンソールエラー・ページエラー・HTTP 4xx/5xx は 0 件。
- 未確認：JLS からの起動（JLS 本番が未反映のため）、実機。

## JLS 本番反映（2026-12-05）
- 教師の直接指示により、JLS PR #142 を `pnpm pr:merge`（ローカル CI ゲート、5e9f2b8 合格）で main に統合（3d01c6b）。3d01c6b のローカル CI 合格後、`pnpm deploy:cf prod` で反映：バックアップ（D1 Time Travel ＋ export）→ 移行 0021 適用 → Worker 反映 → スモークテスト合格。
- 本番で確認：`/api/v1/health` が version 3d01c6b、未ログインの SSO は 401、ゲームの origin からのプリフライトが許可される、偽チケットと存在しない利用者のチケットは 401 で名前を返さない、Web にゲームカードが入っている。
- 未確認：本物のアカウントでログインして JLS からゲームを開く操作（パスワード入力が必要なため所有者が行う）。

## 攻撃の場面が見えるように（2026-12-05）
- 原因：正解の帯が画面の高さ55%（主人公と敵の間）に出て魔法弾と命中を覆っていた。また命中の約0.5秒後にカメラが引き、回答パネルが残る間、主人公と敵がパネルの裏に入っていた。
- 修正後、Chromium で正解の瞬間を60msごとに撮影し、帯の下で魔法弾の発射と命中が見え、パネルが閉じてからカメラが引くことを確認。帯の位置は 1280×720 で y 97〜205、360×800 で 359〜473、844×390 で 33〜131 で、いずれも主人公と敵に重ならない。
- `npm run check` 合格（Vitest 48）、Playwright 12/12 合格。

## 難易度の段階的上昇（2026-12-05、ADR-010）
- `npm run check` 合格：Vitest **9ファイル・56テスト**（新規 `difficulty.test.ts` 8件：0面で Lv.1・100面で Lv.10、クリアごとに単調増加、最近の正答率による抑制と加点、未クリア面の除外、制限時間 10→5 秒、守護者のため時間の下限 700ms、まぎらわしい選択肢の数）。
- Playwright 12/12 合格（既定の出題順は変えていない）。
- 未確認：結果画面の「むずかしさが Lv.n に上がりました」の表示をブラウザで実際に出すこと（10面ごとに出るため、自動テストでは未到達）。

## セーブして終了（2026-12-05）
- 一時停止メニューに「セーブして終了」を追加（7言語）。保存の完了を待ってから終了し、タブを閉じられないときはホームで「セーブしました。このタブを閉じても大丈夫です」と表示する。
- Playwright **13/13 合格**（新規：面の途中でセーブして終了 → ホームに案内 → 再読み込み → 「つづきから」で同じ位置（差 40px 未満）から再開）。360×740 で一時停止メニュー（5ボタン）が横にはみ出さないことを確認。`npm run check` 合格（Vitest 56）。
- 未確認：JLS から開いたタブが実際に閉じること（ブラウザにより閉じない場合があり、そのときは上の案内になる）。


## 最後の的の後の自動ゴール（2026-12-05）
- 必須の的が残り0になる正解の後、操作を受け付けずに主人公を右へ自動で歩かせ、最後の鳥居でゴールする。地面の切れ目は自動でジャンプ。つづきから再開したときに残り0なら同じく自動で歩く。
- Playwright **14/14 合格**（新規 `auto-goal.spec.ts`：1-1 の全10体を正解 → 最後の正解後に左キーを押し続けても x が一度も減らずに右へ進み、結果画面が出る）。
- ボス面（開発用 `?boss=1`、1-10）は一時的な試験で確認：5問目の正解後に左キーを押し続けても x が 2636→2928 と増え続け、STAGE CLEAR を表示。開発用入口は本番ビルドにないため、この試験は残していない。
- lint・typecheck 合格、Vitest 56 合格、build 合格。

## 同じ単語の繰り返しをなくす（2026-12-05）
- 原因：新出語を出した後の残りの枠を、また新出語から選んでいた。全100面中37面で、まだ出していない語が残っているのに同じ語を繰り返していた（例：4-2 は8語あるのに10問中7語）。さらに10面は出題範囲が10語未満だった。
- 対策：残りの枠は未出題の語から先に選び、全部使ってから均等に繰り返す。範囲が枠より少ない面は前の面までに習った語を新しい順に補う。1-1（5字しかない）だけは5字を2回ずつ、連続なし。
- Vitest **57 合格**（新規：全100面×2シードで、ボス以外の全問が別の語であり新出語をすべて含む）。Playwright **14/14 合格**。lint・typecheck・build 合格。
- 6-1 などの「日（ひ）」「日（にち）」は読みの違いを文脈で比べる別の問題で、重複ではない。
