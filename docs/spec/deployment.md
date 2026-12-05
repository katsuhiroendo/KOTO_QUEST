# 公開運用
GitHub feature branch、mainは公開可能状態。CIでlint/typecheck/unit/build。Cloudflare Pages静的配信、Vite dist、HTTPS、CSP。依存バージョン固定、プレビュー確認→承認→本番。旧教材JSON保存、リリースタグでロールバック。無料枠・現行環境は公開時確認。リポジトリ公開設定は所有者判断。

## JLS からの起動（2026-12-05、ADR-009）
- 公開先は Cloudflare Pages 無料枠。既定の URL は `https://koto-quest.pages.dev`。この名前が取れず別の URL になった場合は、JLS 側の `KOTO_QUEST_ORIGIN` を変える。
- JLS の入口：生徒カードと教師のリンクが `GET /api/v1/auth/sso/koto-quest` を開き、チケットと言語を付けてゲームへ移る。
- 公開の順番：先にゲームを公開して URL を確かめ、次に JLS の連携を公開する。JLS の本番反映は JLS のメイン開発セッションと所有者の承認が必要。
- ランキング API は `https://jls-prod.xendouk.workers.dev`。`public/_headers` の `connect-src` で許可している。ローカル確認だけ `VITE_JLS_URL` で差し替える（公開ビルドでは設定しない）。

