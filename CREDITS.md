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
- **Freesound（CC0）**: エレベーターの実録音と笑い声。元ファイルは `tools/raw/`
  | ファイル（Freesound ID） | 元タイトル / 作者 | 使いどころ |
  |---|---|---|
  | `539574.mp3` | Elevator ding at Arenco Tower, Dubai / qd42 | 到着音 |
  | `849131.mp3` | Elevator Buttons / bellasidio | ボタン |
  | `719432.mp3` | Elevator_ButtonPress_Take1 / BaggoNotes | ボタン |
  | `637512.mp3` | elevator int door open close heavy / kyles | 扉の開閉 |
  | `825478.mp3` | Elevator Ride Interior / Filmscore | 発車・停止 |
  | `413341.mp3` | Elevator Interior in an old loft building / flood-mix | 走行音・かごの中・昇降路の物音 |
  | `209973.mp3` | Very old lift / jrosin | 発車・昇降路のきしみ |
  | `511171.mp3` | Laugh - female / giordrix | 振り向いた来訪者の笑い声 |
  | `652992.mp3` | Creepy Girl Laugh / IENBA | 背後で重なる笑い声 |
  | `366099.mp3` | succubus laughter raw / bevibeldesign | 背後で重なる笑い声 |

加工の手順は `tools/make_sounds.py`。

## 質感・掲示物
金属・カーペット・廊下・ポスター・LED表示は、すべてコードで生成（`src/textures.js`）。
