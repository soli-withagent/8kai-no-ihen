/* 異変の一覧（32種）。room の値を変えるだけ。見た目への反映は main.js の applyRoom */
export const ROOM0={
  people:'8',kg:'600', btnCount:9,btnMissing:false,btnAllOn:false,btnLit:0,emgAlert:false,
  self:true,selfTilt:0,selfExtra:false,selfGrin:false,hands:false,
  poster:'normal',adEvil:false,light:'normal',wet:false,railGone:false,
  indDown:false,indBad:false,badChime:false,
  look:null,far:false,unitOpen:false,exitRed:false,signWrong:false,
};
const a=(area,name,set)=>({area,name,set});
export const ANOMALIES=[
  // 鏡
  a('鏡','鏡に自分が映っていない',{self:false}),
  a('鏡','鏡の中の自分が傾いている',{selfTilt:.24}),
  a('鏡','鏡の中にだけ、もう一人いる',{selfExtra:true}),
  a('鏡','鏡の中の自分が笑っている',{selfGrin:true}),
  a('鏡','鏡に赤い手形がついている',{hands:true}),
  // 操作盤・階数表示
  a('操作盤','階数ボタンが多い',{btnCount:12}),
  a('操作盤','4階のボタンがない',{btnMissing:true}),
  a('操作盤','階数ボタンが全部光っている',{btnAllOn:true}),
  a('操作盤','行き先が8階になっていない',{btnLit:5}),
  a('操作盤','非常ボタンが点滅している',{emgAlert:true}),
  a('階数表示','階数表示の矢印が下を向いている',{indDown:true}),
  a('階数表示','階数表示がありえない階になっている',{indBad:true}),
  // 壁
  a('右の壁','定員の人数が違う',{people:'0'}),
  a('右の壁','積載の重さが違う',{kg:'6'}),
  a('右の壁','広告の文字が変わっている',{adEvil:true}),
  a('右の壁','右の手すりがない',{railGone:true}),
  a('左の壁','掲示の文字がおかしい',{poster:'garbled'}),
  a('左の壁','掲示が裏返っている',{poster:'flipped'}),
  a('左の壁','掲示が黒く塗り潰されている',{poster:'blank'}),
  // 天井・床・音
  a('天井','天井灯が赤い',{light:'red'}),
  a('天井','天井灯がチラついている',{light:'flicker'}),
  a('天井','天井灯が青白い',{light:'blue'}),
  a('床','床が濡れている',{wet:true}),
  a('音','到着音がおかしい',{badChime:true}),
  // 来訪者
  a('来訪者','来訪者が後ろを向いたまま立っている',{look:{back:1}}),
  a('来訪者','来訪者の首が曲がっている',{look:{neck:1}}),
  a('来訪者','来訪者の背が高すぎる',{look:{tall:1}}),
  a('来訪者','来訪者の目が真っ黒',{look:{black:1}}),
  // 廊下
  a('廊下','廊下の奥に、もう一人立っている',{far:true}),
  a('廊下','左の部屋のドアが開いている',{unitOpen:true}),
  a('廊下','非常口の灯りが赤い',{exitRed:true}),
  a('廊下','廊下の階数サインが違う',{signWrong:true}),
];
