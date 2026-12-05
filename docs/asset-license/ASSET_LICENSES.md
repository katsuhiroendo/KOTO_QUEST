# アセットライセンス管理台帳（ASSET_LICENSES）

最終更新：2026-12-04  
準拠仕様：`KQ-ART-001` Section 22 & 27、`docs/asset-license/README.md`

## 1. 権利管理方針

- 既存商業ゲームのキャラクター・背景・UI・音源の模倣・抽出・流用は一切行わない。
- 外部フリー素材サイトの出典不明画像やウォーターマーク入り画像は一切使用しない。
- 有料サービスの無断契約を行わず、制作途中の生データや秘密情報は公開用 `public/assets/` へ混入させない。

## 2. アセット別ライセンス一覧

| アセットID / パス | 種別 | 制作方式 | 商用利用 | 改変 | 帰属表示 | GitHub公開 | 確認日 | 備考 |
|---|---|---|---|---|---|---|---|---|
| `public/assets/art/backgrounds/world01/sky.webp` | 2D背景 | プロジェクト独自プロンプトによるオリジナル生成＋cwebp最適化 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-04 | 既存IP・文字・ロゴなし目視確認済み |
| `public/assets/art/backgrounds/world01/title-hero.webp` | タイトル背景 | プロジェクト独自プロンプトによるオリジナル生成＋cwebp最適化 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-04 | 既存IP・文字・ロゴなし目視確認済み |
| `public/assets/art/maps/world01-map.webp` | ワールドマップ | プロジェクト独自プロンプトによるオリジナル生成＋cwebp最適化 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-04 | 既存IP・文字・UIなし目視確認済み |
| `public/assets/art/characters/player/player-idle.png` | 主人公スプライト | プロジェクト独自プロンプトによるオリジナル生成＋Pillow透過抽出 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-04 | 独自デザイン「KOTO TRAVELER」 |
| `public/assets/art/characters/enemies/slime-grass.png` | 敵スプライト | プロジェクト独自プロンプトによるオリジナル生成＋Pillow透過抽出 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-04 | 独自デザイン草原スライム（文字分離） |
| `public/assets/art/characters/enemies/memory-ghost.png` | 敵スプライト | プロジェクト独自プロンプトによるオリジナル生成＋透過抽出 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-05 | 独自デザイン記憶のゴースト（文字分離） |
| `public/assets/art/backgrounds/world01/valley-panorama.webp` | 2D背景パノラマ | プロジェクト独自プロンプトによるオリジナル生成＋水平シームレス結合＋WebP最適化 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-05 | 既存IP・文字・ロゴなし目視確認済み |
| `public/assets/art/props/{sakura-tree,shrine-cottage,stone-lantern,torii-gate}.webp` | 2D和風プロップ4点 | プロジェクト独自プロンプトによるオリジナル生成＋Pillow透過抽出 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-05 | 既存IP・文字・ロゴなし目視確認済み |
| `public/assets/art/terrain/{ground-meadow,platform-shrine}.webp` | 2D手描き地形・足場 | プロジェクト独自プロンプトによるオリジナル生成＋Pillow最適化 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-05 | 既存IP・文字・ロゴなし目視確認済み |
| `public/assets/art/characters/enemies/{shadow-wisp,lantern-spirit}.png` | 敵スプライト2点 | プロジェクト独自プロンプトによるオリジナル生成＋Pillow透過抽出 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-05 | 墨炎ウィスプ・提灯精霊（文字分離） |
| `public/assets/art/characters/player/koto-portrait.png` | HUD顔ポートレート | `player-idle.png` からのトリミング | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-05 | HUD左上ポートレート用 |
| `public/assets/audio/voice/*.mp3`（9ファイル計153KB） | 暫定日本語発音音声 | ローカル `AivisSpeech:まお（ノーマル）` 48kHz合成＋ffmpeg `-15 LUFS` 正規化 | 公開前にモデル商用規約・クレジット要確認 | 可 | モデル規約確認要 | 暫定収録 | 2026-12-05 | 第1面あ〜お＋4単語（正式版では監修済み音源へ差替可） |
| `public/assets/audio/voice/items/*.mp3`（357ファイル計約3.3MB） | 問題ごとの日本語発音音声（アクセント指定） | ローカル `AivisSpeech:まお（ノーマル）` で `scripts/generate-voice.mjs` により合成、48kHz・-15 LUFS | 可（ACML 1.0：営利利用可） | 可 | 任意（ACML 1.0 ではクレジット任意） | 生成物を同梱 | 2026-12-05 | 音声モデル規約 ACML 1.0 を AivisSpeech 内のモデル情報で確認。アクセントは教師確認待ち（docs/content/VOICE_ACCENTS.md） |
| `public/assets/video/ending/*`（エンディング動画、init＋38片、計約65MB） | エンディング動画（6分26秒、1080p H.264／AAC） | 所有者が提供した `KOTO_QUEST_Ending_352_BPM81.mp4` を再エンコードせず fMP4 に分割（ffmpeg `-c copy`） | 所有者確認要 | 所有者確認要 | 所有者確認要 | 分割のみ | 2026-12-05 | 映像・音楽の制作元と利用条件を所有者が確認する |
| `src/game/textures.ts` | 2Dプロシージャル装飾・エフェクト | プロジェクト完全自作コード（Canvas 2D） | 可 | 可 | 不要 | 可 | 2026-12-05 | 外部流用なし |
| `src/audio/audioManager.ts` | 暫定合成BGM・効果音＆外部BGMローダー | プロジェクト完全自作コード（Web Audio API） | 可 | 可 | 不要 | 可 | 2026-12-05 | 外部流用なし。Suno生成BGM配置時は本台帳へ追記 |
| Web Speech API (`ja-JP`) | 暫定日本語発音 | 端末OS/ブラウザ標準API | 端末依存 | — | 不要 | 音源未同梱 | 2026-12-04 | 正式版では監修済みネイティブ音源へ差替予定 |

| `public/assets/flags/*.svg` | 言語選択用の国旗アイコン7点 | 国旗の配色・幾何学を元に本プロジェクトで描画 | 掲載先の国旗取扱規定に従う | 可 | 外部素材の帰属表示なし | 自作の図案 | 2026-12-05 | スペイン旗は小サイズ用に紋章を簡略化 |

| `public/assets/art/bosses/*.webp` | 7ワールドの最終ボス | 独自キャラクター設定で ImageGen 生成、透過スプライトに加工 | 生成ツールの利用条件に準拠 | 可 | 外部素材の帰属表示なし | 自作の設定 | 2026-12-05 | 桜鐘、雷太鼓、折り羽、筆ギツネ、赤岩の獅子、水巻の白蛇、星冠の龍 |
| `public/assets/art/maps/world0{2..7}-map.webp` | ワールド2〜7専用冒険マップ6点 | プロジェクト独自プロンプトによるオリジナル生成＋WebP最適化 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-05 | 雷鳴の渓谷・折り紙の塔・実りの街道・石刻の山・文脈の水路・星巡りの城（文字・UIなし目視確認済み） |
| `public/assets/art/backgrounds/world0{2..7}/valley-panorama.webp` | ワールド2〜7本編シームレス背景6点 | W2・W4は専用パノラマ生成＋水平シームレス結合、W3・W5・W6・W7は画像生成枠制限のため各ワールド専用マップから遠景ホライゾンを暫定加工 | 確認要（生成ツール規約準拠） | 可 | 不要 | 可（独自生成） | 2026-12-05 | W3・W5・W6・W7の専用横視点パノラマは生成枠リセット後に差し替え可能 |
| `public/assets/audio/bgm/boss-*.mp3`（8曲計2.54MB） | 全8ボス戦専用BGM（1-5中ボス＋W1〜W7最終ボス） | プロジェクト所有者が Suno で独自プロンプト生成 → ffmpeg `-16 LUFS` 正規化・128kbps MP3変換・メタデータ/ジャケット除去済み | Suno 契約プラン規約（Pro/Premier商用権またはFree非商用）に準拠 | 可 | Suno規約確認要 | 収録済み | 2026-12-05 | `boss-stage-1-5`, `boss-1-sakura-bell`〜`boss-7-star-dragon`（`manifest.json` 登録済み） |
| `public/assets/audio/bgm/{home-title,stage-clear,world01〜07}.mp3`（9曲計2.43MB） | ホーム・クリア・ワールド1〜7探索BGM | プロジェクト所有者が Suno で `docs/audio/SUNO_BGM_PROMPTS.md` のプロンプトから生成 → 前後の無音削除・`-16 LUFS` 正規化・128kbps MP3・メタデータ/ジャケット除去 | Suno 契約プラン規約に準拠（プラン未確認） | 可 | Suno規約確認要 | 収録済み | 2026-12-05 | `home`, `clear`, `world-1`〜`world-7`（`manifest.json` 登録済み） |

※ 本番公開前に、AI生成アセットの商用・再配布条件およびゲーム名「KOTO QUEST / ことクエスト」の商標・名称重複を所有者確認のうえ確定すること。
