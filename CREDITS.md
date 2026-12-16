# クレジット / 素材出典

## 人物の3Dモデル・動き（MIT License）
| 用途 | ファイル | 元 |
|---|---|---|
| 来訪者・怪異 | `public/assets/people/woman*` | Microsoft Rocketbox「Female_Adult_05」＋歩行・立ち動作 |
| 鏡の中の自分 | `public/assets/people/man*` | Microsoft Rocketbox「Business_Male_01」＋立ち動作 |

出典: https://github.com/microsoft/Microsoft-Rocketbox （Copyright (c) 2020 Microsoft / MIT）
ライセンス全文: `public/assets/people/LICENSE.txt`。軽量化・服の色替え・怪異への変形を加えています。

## 効果音（Freesound, CC0）
| 用途        | ファイル        | Freesound ID | 元タイトル |
|-------------|-----------------|--------------|-----------|
| 環境ハム    | `hum.mp3`       | 438965       | Lift #1 |
| 到着ベル    | `ding.mp3`      | 459349       | Elevator Ping 01 |
| 異常な到着音| `ding_bad.mp3`  | 562188       | snd_elevator_power_down |
| 扉開閉      | `door.mp3`      | 257906       | elevator door open 1a |
| 誤答エラー  | `error.mp3`     | 493163       | Buzzer (Wrong answer / Error) |

※ モーター（移動）音は Web Audio による合成音。

## 質感・掲示物
金属・カーペット・廊下・ポスター・LED表示は、すべてコードで生成（`src/textures.js`）。
