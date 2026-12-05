# 引き継ぎ資料（HANDOVER）

最終更新: 2026-12-05
対象: Arcade-v2 から拡張したワールド1

Arcade-v2 の開始時点は [Codex 開発引き継ぎ](CODEX_TAKEOVER.md) と [ベースラインレビュー](CODEX_BASELINE_REVIEW.md) を参照。全10面と7言語の現状は [進捗管理](PROGRESS.md) と [試験記録](TEST_RESULTS.md) に記載。

## Phase 1 時点の引き継ぎ記録

最終更新: 2026-12-04  
作成者: シニア開発エージェント  
対象ブランチ: `feat/phase0-phase1-prototype`（`main` は `2358c48` のまま保護）

## 1. 現在の状態

- **Phase 0（設計レビュー・開発準備）**: 完了（100%）
- **Phase 1（第1面プロトタイプ）**: 完了（100%）
  - `npm run check`（ESLint / `tsc --noEmit` / Vitest 8テスト / Vite 本番ビルド）全通過。
  - `npm run test:e2e`（Playwright Chromium：第1面全編通し、誤答再試行、連打防止、リロード中断再開、一時停止、日英切替、360pxモバイル確認、橋/鳥居ギミック解放、ゴールクリア＆金メダル確認、コンソールエラー0）全通過。
  - 全9画面のスクリーンショットを視覚確認し、検出された5件の不具合を修正済み。

## 2. 主要コマンド

```bash
npm run dev        # 開発サーバー起動 (http://localhost:5173)
npm run check      # lint + typecheck + unit + build 一括実行
npm run test:unit  # Vitest 単体テスト
npm run test:e2e   # Playwright E2E テスト（dist を vite preview で検証）
npm run preview    # 本番ビルドのプレビュー (http://localhost:4173)
```

## 3. 次に実施する作業（Phase 2〜3）

1. **基本ひらがな46文字の教材データ作成（`public/content/hiragana-world1.json`）**:
   - `docs/spec/learning-content.md` の導入計画（第1〜9面で46文字、第10面総復習）に従い、類似形・類似音（ぬ/め、わ/れ/ね、さ/き、は/ほ等）を意識した `distractorIds` を設計し、T01/T02 単体テストを追加する。
2. **文字図鑑・単語合成の拡張**:
   - 図鑑登録済み文字の組み合わせで単語合成（さ＋く＋ら 等）とイラスト/発音再生を行う機能を追加。
3. **第2〜10ステージとボス戦（第5面・第10面）**:
   - ボス戦（5正解で撃破、特別演出・ボスBGM）および次面解放条件（必須問題＋ゴール＋ボス撃破）を実装。
4. **IndexedDB 完全機能（T09）**:
   - 複数タブ排他（読み取り専用フォールバック）、JSONエクスポート/インポート（5MB上限・厳格スキーマ検証・HTML解釈禁止）、全削除確認。

## 4. 重要な注意事項

- `AGENTS.md` のルール厳守（feature branch 作業、依存固定、純粋学習ロジック分離、未実施試験を成功報告しない、本番公開はオーナー明示承認後）。
- Phaser 3 の `KeyboardManager` は `event.defaultPrevented === true` のキーイベントを無視するため、グローバル `keydown` リスナーで移動/ジャンプキーに `preventDefault()` をかけないこと。
