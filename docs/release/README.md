# リリース管理

## 公開前前提（2026-12-05 時点）

- **公開ステータス**: **保留中**（Suno BGM 組み込み完了＋所有者の明示承認後に公開）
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
