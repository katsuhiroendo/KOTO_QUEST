# リリース管理

## Cloudflare Pages 無料枠への手動デプロイ

1. リポジトリの対象コミットで `npm ci` と `npm run check` を実行する。
2. `dist` の中身を ZIP にまとめる。ZIP 直下に `index.html`、`assets/`、`content/`、`i18n/` があることを確認する。
3. Cloudflare ダッシュボードの **Workers & Pages** から **Create application → Pages → Direct Upload** を選び、プロジェクトを作成する。既存の Direct Upload プロジェクトがある場合は、そのプロジェクトからデプロイを追加する。
4. ZIP をアップロードしてデプロイし、ダッシュボードに表示される `pages.dev` の HTTPS URL でホーム、言語選択、マップ、第1ステージを確認する。
5. 対象コミット、教材データのバージョン、確認結果を記録する。問題発生時は Pages のデプロイ履歴で直前の正常な本番デプロイへ戻す。

独自ドメインや追加の有料サービスは不要。Cloudflare Pages への公開は保留中。
