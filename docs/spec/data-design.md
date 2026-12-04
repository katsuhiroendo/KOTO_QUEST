# データ設計
教材UTF-8 JSON NFC、独立バージョン。安定ID、異読別ID。例（参照IDは実教材で解決すること）:
```json
{"id":"kanji-yama-kun","script":"kanji","surface":"山","kana":"やま","romaji":"yama","aliases":[],"promptKey":"read.kun","meaningKey":"mountain","audio":"audio/yama.ogg","image":null,"distractorIds":["kawa","umi","sora"],"tags":["nature"],"stage":51,"readingType":"kun"}
```
IndexedDB attempts（attemptId、itemId、初回、ヒント、正誤、UTC時刻）、mastery（itemId、box、dueAt、正解日、誤答数）、checkpoint（stageId、seed、位置、HP、score、キュー、選択肢、状態）、settings、stageRecords。正誤確定時・面クリア時・設定変更時保存。attempts/mastery/checkpoint同一トランザクション、重複無視。離脱時非同期保存に依存しない。再開は確定チェックポイント、解答中の選択肢復元。保存失敗停止→再試行/エクスポート、保存なし続行は明示選択。教材失敗は再読み込み/ホーム。旧スキーマ移行、新版未対応は上書き禁止。複数タブ排他、競合は読み取り専用。JSONエクスポート/インポート/全削除、5MB上限、型・範囲検証、確認後置換、HTML解釈禁止。