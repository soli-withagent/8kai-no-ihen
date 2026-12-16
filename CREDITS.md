# クレジット / 素材出典

## 人物の3Dモデル・動き（MIT License）
| 用途 | ファイル | 元 |
|---|---|---|
| 来訪者・怪異 | `public/assets/people/woman*` | Microsoft Rocketbox「Female_Adult_05」＋歩行・立ち動作 |
| 鏡の中の自分 | `public/assets/people/man*` | Microsoft Rocketbox「Business_Male_01」＋立ち動作 |

出典: https://github.com/microsoft/Microsoft-Rocketbox （Copyright (c) 2020 Microsoft / MIT）
ライセンス全文: `public/assets/people/LICENSE.txt`。軽量化・服の色替え・怪異への変形を加えています。

## 音
- **効果音ラボ**（https://soundeffect-lab.info/ ）: 足音・扉・悲鳴・衝撃・環境音など。切り出し・加工・重ね合わせて使用。素材としての再配布は禁止されています（`public/assets/audio/` の音を取り出して別の作品に使わないでください）
- **Freesound（CC0）**: エレベーターの実録音。元ファイルは `tools/raw/`
  | ファイル | Freesound ID | 元タイトル |
  |---|---|---|
  | `hum.mp3` | 438965 | Lift #1 |
  | `ding.mp3` | 459349 | Elevator Ping 01 |
  | `door.mp3` | 257906 | elevator door open 1a |

加工の手順は `tools/make_sounds.py`。

## 質感・掲示物
金属・カーペット・廊下・ポスター・LED表示は、すべてコードで生成（`src/textures.js`）。
