# KOTO QUEST ソフトウェア設計仕様書
KQ-SDS-001 / v1.0 / 2026-12-04
## 目的・範囲
日本語初学者向け2D冒険ゲーム。文字の読みで敵撃破、橋・灯火・扉を解放する。独自キャラクターを使用。ブラウザ、1人、無料、アカウント不要、広告なし。MVPは基本ひらがな46字、10面、横スクロール。正式版は100面、カタカナ、漢字、縦スクロール、音声逆引き、任意JLS連携。オンライン対戦、課金、生成AI、音声認識、サーバー保存はMVP外。
## 詳細仕様
- [ゲーム設計](game-design.md)
- [画面設計](screen-design.md)
- [教材・出題](learning-content.md)
- [アーキテクチャ](architecture.md)
- [データ・保存](data-design.md)
- [試験](test-specification.md)
- [開発計画](implementation-plan.md)
- [公開運用](deployment.md)
## 非機能要件
初回ロード5秒以内（10Mbps、初期素材2MB以内）、通常60fps、低性能端末30fps以上を目標。幅360px以上。検証時点のChrome/Safari/Firefox/Edge現行版。日本語・英語UI、vi/th等は辞書拡張。学習文字は翻訳しない。HTTPS、同一オリジン中心CSP。教材・音源監修、試遊による効果評価が必要。設計値は提案であり実装・検証未実施。