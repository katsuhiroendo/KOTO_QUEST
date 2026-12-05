# データ設計
教材UTF-8 JSON NFC、独立バージョン。安定ID、異読別ID。例（参照IDは実教材で解決すること）:
```json
{"id":"kanji-yama-kun","script":"kanji","surface":"山","kana":"やま","romaji":"yama","aliases":[],"promptKey":"read.kun","meaningKey":"mountain","audio":"audio/yama.ogg","image":null,"distractorIds":["kawa","umi","sora"],"tags":["nature"],"stage":51,"readingType":"kun"}
```
IndexedDB attempts（attemptId、itemId、初回、ヒント、正誤、UTC時刻）、mastery（itemId、box、dueAt、正解日、誤答数）、checkpoint（stageId、seed、位置、HP、score、キュー、選択肢、状態）、settings、stageRecords。正誤確定時・面クリア時・設定変更時保存。attempts/mastery/checkpoint同一トランザクション、重複無視。離脱時非同期保存に依存しない。再開は確定チェックポイント、解答中の選択肢復元。保存失敗停止→再試行/エクスポート、保存なし続行は明示選択。教材失敗は再読み込み/ホーム。旧スキーマ移行、新版未対応は上書き禁止。複数タブ排他、競合は読み取り専用。JSONエクスポート/インポート/全削除、5MB上限、型・範囲検証、確認後置換、HTML解釈禁止。
## ローマ字表記（2026-12-05）
選択肢・ヒント・結果に出すローマ字は、教室の教科書のルールに合わせる。手書きせず、かなの読みから `romajiFromKana`（`src/content/romaji.ts`）で作る。
- 基本はヘボン式。ぢ・づは ji・zu。ん の後に母音・や行が続くときは `n'`（しんよう → shin'yoo）。
- 助詞は発音どおり：は → wa、へ → e、を → o（かな「を」の問題の正解も o。wo は別解として残す）。
- 長音は発音どおり：えい → ee（せんせい → sensee）、おう → oo（がっこう → gakkoo）。ー は直前の母音を重ねる（コーヒー → koohii）。
- 促音は次の子音を重ねる。ち の前は t（いっち → itchi）。
- 形容詞は変わる部分の前にハイフン（さむ-い → samu-i、おおき-い → ooki-i）。カリキュラムでは読みの側にハイフンを書く。
- カリキュラム（`expansionCurriculum.ts`）は「表記 読み」を書き、読みが表記と同じかなのときは省く。漢字の発音用かなは読みからハイフンを除いたもの。

## 複数タブ（2026-12-05 実装）
同じ利用者（同じ保存先）のゲームを書き込めるタブは1つだけ。ブラウザの Web Locks（`koto-quest-tab:<保存先名>`）で決める。
- 先に開いたタブが遊ぶ。後から開いたタブはゲームを始めず、「別のタブで遊んでいます」と「このタブで遊ぶ」ボタンを出す（保存には一切書かない）。
- 「このタブで遊ぶ」を押すと、このタブが権利を取り、保存から読み直して始める。それまで遊んでいたタブはすぐに保存を止め（読み取り専用）、ゲームを止めて同じ案内を出す。
- Web Locks がないブラウザでは今まで通り（制限なし）。

