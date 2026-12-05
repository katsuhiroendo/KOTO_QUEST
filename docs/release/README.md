# リリース管理

## 公開前前提（2026-12-05 時点）

- **公開ステータス**: **公開済み**（2026-12-05、所有者の承認による）。`https://koto-quest.pages.dev`（Cloudflare Pages 無料枠、プロジェクト `koto-quest`、本番ブランチ `main`、コミット 8152e8d）。JLS 側（PR #142、main 3d01c6b）も同日に jls-prod へ反映済みで、JLS から起動できる。
- **起動元**: JLS からのみ（ADR-009）。ゲームを先に公開し、URL を確かめてから JLS 側を公開する（`docs/spec/deployment.md`）。
- **配信先**: Cloudflare Pages 無料枠（Direct Upload または GitHub 連携）
- **セキュリティ・配信設定**:
  - `public/_headers` → ビルド時に `dist/_headers` へ出力（CSP・`X-Content-Type-Options: nosniff`・`X-Frame-Options: DENY`・`Referrer-Policy`・`Permissions-Policy`・静的アセット別キャッシュ設定）
  - `public/favicon.svg` → ビルド時に `dist/favicon.svg` へ出力（静的配信時の favicon 404 を解消）
  - `public/assets/audio/bgm/manifest.json` → 存在する BGM MP3 のみフェッチするゼロ404構成

## Suno BGM 取り込み〜公開パッケージ作成手順

1. `docs/audio/SUNO_BGM_PROMPTS.md` に沿って生成した Suno MP3 を `public/assets/audio/bgm/` に配置する。
2. 音量正規化（`-16 LUFS` / 128kbps）と `manifest.json` 自動登録を実行する：
   ```bash
   npm run bgm:import
   ```
3. 品質チェック＋ビルド＋Cloudflare Pages 無料枠上限チェック（20,000ファイル / 単一25MB）＋ZIP生成を一括実行する：
   ```bash
   npm run package:pages
   ```
   → `release/koto-quest-cloudflare-pages.zip` が生成され、ZIP 直下に `index.html`・`_headers`・`favicon.svg`・`assets/`・`content/`・`i18n/` が配置される。

## Cloudflare Pages 無料枠への手動デプロイ（Direct Upload）

1. Cloudflare ダッシュボードの左メニュー **Compute → Workers & Pages** から **Create application → Pages → Upload assets（Direct Upload）** を選択する。
2. プロジェクト名（例：`koto-quest`）を指定し、`release/koto-quest-cloudflare-pages.zip` をアップロードする。
3. 発行された `https://<project>.pages.dev` の HTTPS URL で以下を確認する：
   - URL を直接開くと「JLSから開いてください」が出ること、JLS から開くとホームが出ること、TOP 3 が表示されること
   - ホーム画面・7言語切替・ワールドマップ・第1面探索＆戦闘・ボス戦（`?boss=1`〜`7`）
   - DevTools ネットワーク／コンソールで CSP 違反・404 エラー・JS エラーが 0 件であること
   - 日本語音声再生・BGM 再生＆ダッキング・リロード後の保存復元
4. 対象コミット、教材データのバージョン、確認結果を `docs/project/TEST_RESULTS.md` へ記録する。問題発生時は Pages のデプロイ履歴から直前の正常デプロイへロールバックする。

独自ドメインや有料プランは不要。本番公開は必ず所有者の明示承認後に実施する。

## wrangler で公開する（2026-12-05 の実績）
- wrangler 4.157 の `pages` コマンドは Workers への移行に回そうとして失敗し、そのとき `package.json` に `@cloudflare/vite-plugin` と `wrangler` を勝手に追加した。追加された分は元に戻した。
- プロジェクトの作成だけ `--force` を付けた（従来の Pages に作るため）。作成後は付けない。
```bash
npm run build
wrangler pages deploy dist --project-name koto-quest --branch main --commit-hash <コミット>
```
- 公開後に `git status` を見て、`package.json` が変わっていないか確かめる。

