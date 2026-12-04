# アーキテクチャ
TypeScript strict、Vite、Phaser 3、HTML/CSS、IndexedDB、静的JSON、Cloudflare Pages。依存バージョンは着手時固定しlockfileコミット。外部API必須依存なし。
src/game 描画・物理・シーン、src/learning 出題・判定・習得、src/content 検証・教材読込、src/storage 保存・移行、src/ui DOM・i18n。public/assets,content,i18n、tests/unit,e2e。
QuestionFactory.next(stageId, progress, seed)→Question; evaluate(questionId,choiceId,attemptId)→Result; Mastery.apply(result)→Progress; Storage.commit(snapshot,result)→Promise<void>。
イベント ENCOUNTER_STARTED, ANSWER_SUBMITTED, ANSWER_RESOLVED, ENEMY_DEFEATED, STAGE_CLEARED, SAVE_FAILED。確定処理直列化、保存と表示同期。描画層は判定・習得を直接変更しない。