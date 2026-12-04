# KOTO QUEST — ことクエスト

日本語初学者向けの2D冒険型学習アクションゲーム。「冒険の続きを楽しむために日本語を覚える」を基本理念とする。

- 設計資料: `docs/spec/`
- 進捗・計画・試験記録: `docs/project/`
- 開発指示: `AGENTS.md`

## 現在の開発状況（Phase 1 完了）

- **完了**: Phase 0（設計レビュー・管理資料整備）、Phase 1（第1面「はじまりの草原：あ・い・う・え・お」プレイ可能プロトタイプ、Phaser 3 横スクロール＋四択魔法戦闘＋橋/鳥居ギミック＋記憶のゴースト基盤＋文字図鑑プレビュー＋IndexedDB中断再開＋日英UI＋単体/E2E検証）
- **次のフェーズ**: Phase 2（基本ひらがな46文字・完全図鑑）、Phase 3（全10ステージ・ボス戦）、Phase 4〜5（全受入試験・Cloudflare Pages 公開準備）
- 本番公開は未実施（オーナー承認後に実施）。

## ローカル実行・テスト

```bash
npm install
npm run dev        # 開発サーバー (http://localhost:5173)
npm run check      # lint / typecheck / unit / build 一括検証
npm run test:e2e   # Playwright E2E テスト
```
