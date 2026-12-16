# 8階の異変

「8番出口」風の一人称ホラー間違い探し。エレベーターに乗り、扉が開くたびに**かごの中の異変**を見抜きながら最上階・8階を目指す。

🎮 **プレイ:** https://8kai-no-ihen.vercel.app

## 遊び方
- 扉が開いたら、ドラッグ／矢印キー・WASD で**かごの中と扉の向こうを見回す**
- **異変がなければ「開（招き入れる）」**：来訪者を乗せて次の階へ（Z / O キー）
- **異変があれば「閉（逃げる）」**：締め出して次の階へ（X / C キー）
- 一度でも見誤れば、そこで終わり。目指すは8階
- 異変は全31種（音なしでも全部見つけられる）（`src/anomalies.js`）、出現率70%

## 構成
| ファイル | 役割 |
|---|---|
| `src/main.js` | 進行・判定・演出・描画ループ |
| `src/world.js` | かご・扉・廊下の3D空間と照明 |
| `src/actors.js` | 来訪者・鏡の中の自分・怪異 |
| `src/anomalies.js` | 異変の一覧 |
| `src/textures.js` | 質感・掲示物・LED表示（すべてコードで生成） |
| `src/audio.js` | 音の再生（廊下の音は扉が閉まるとこもる、足音は足の接地に同期） |
| `tools/convert-avatars.mjs` | 人物モデルの変換ツール |
| `tools/make_sounds.py` | 録音素材から効果音を作るツール |
| `tools/render-buttons.mjs` | 開・閉ボタンの画像を3Dで作るツール |

`npm install` → `npm run dev`（開発） / `npm run build`（本番ビルド）。Vite + Three.js。

## クレジット
[CREDITS.md](CREDITS.md)

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
