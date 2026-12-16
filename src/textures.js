/* 質感と表示物のテクスチャ（すべてコードで生成） */
import * as THREE from 'three';

export const JP="'Hiragino Kaku Gothic ProN','Hiragino Sans','Noto Sans JP','Yu Gothic',sans-serif";
export const MINCHO="'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif";
export const cv=(w,h)=>{ const c=document.createElement('canvas'); c.width=w;c.height=h; return {c,ctx:c.getContext('2d',{willReadFrequently:true}),w,h}; };
export function tex(c,{srgb=true,rep}={}){
  const t=new THREE.CanvasTexture(c); t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace; t.anisotropy=8;
  if(rep){ t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rep[0],rep[1]); } return t;
}
// 再現性のある乱数（開くたびに内装の傷が変わると「異変」に見えるため固定）
export function rng(seed){ let s=seed>>>0; return ()=>{ s=(s+0x6D2B79F5)|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }

function noise2(seed,cells){ // 継ぎ目なしの値ノイズ
  const r=rng(seed),g=new Float32Array(cells*cells); for(let i=0;i<g.length;i++)g[i]=r();
  const f=t=>t*t*(3-2*t);
  return (u,v)=>{ const x=u*cells,y=v*cells,x0=Math.floor(x),y0=Math.floor(y),fx=f(x-x0),fy=f(y-y0);
    const at=(a,b)=>g[((b%cells+cells)%cells)*cells+((a%cells+cells)%cells)];
    return (at(x0,y0)*(1-fx)+at(x0+1,y0)*fx)*(1-fy)+(at(x0,y0+1)*(1-fx)+at(x0+1,y0+1)*fx)*fy; };
}
function fbm(seed,base,oct){ const ns=[...Array(oct)].map((_,i)=>noise2(seed+i*17,base*2**i)); return (u,v)=>{ let a=.5,s=0,n=0; for(const f of ns){ s+=f(u,v)*a;n+=a;a*=.5; } return s/n; }; }

// 高さ関数から 法線・粗さ・色 をまとめて作る
export function surface(size,{height,color,rough,strength=1,rep=[1,1]}){
  const H=new Float32Array(size*size); for(let y=0;y<size;y++)for(let x=0;x<size;x++)H[y*size+x]=height(x/size,y/size);
  const mk=()=>{ const k=cv(size,size); return {...k,im:k.ctx.createImageData(size,size)}; };
  const N=mk(),C=color&&mk(),R=rough&&mk();
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,p=i*4,h=H[i];
    const dx=(H[y*size+(x+1)%size]-H[y*size+(x-1+size)%size])*strength, dy=(H[((y+1)%size)*size+x]-H[((y-1+size)%size)*size+x])*strength;
    const l=1/Math.hypot(dx,dy,1); N.im.data.set([(-dx*l*.5+.5)*255,(dy*l*.5+.5)*255,(l*.5+.5)*255,255],p);
    if(C){ const c=color(x/size,y/size,h); C.im.data.set([c[0],c[1],c[2],255],p); }
    if(R){ const r=rough(x/size,y/size,h)*255; R.im.data.set([r,r,r,255],p); }
  }
  const fin=(k,srgb)=>{ k.ctx.putImageData(k.im,0,0); return tex(k.c,{srgb,rep}); };
  return {normalMap:fin(N,false),map:C&&fin(C,true),roughnessMap:R&&fin(R,false)};
}

// ヘアライン仕上げの金属（vertical=縦目）
export function brushed(seed,{vertical=false,rep=[1,1],base=[150,153,149]}={}){
  const S=512,r=rng(seed),line=new Float32Array(S*4); let a=0; for(let i=0;i<line.length;i++){ a=a*.35+r()*.65; line[i]=a; }
  const smear=fbm(seed+3,3,4), grime=fbm(seed+9,2,3), fine=noise2(seed+5,128);
  const ln=(u,v)=>{ const p=vertical?u:v,q=vertical?v:u; const k=Math.floor(p*S)%S; return line[k]*.6+line[(k+S)%line.length]*.4*(0.5+0.5*Math.sin((q+line[k])*6.283)); };
  return surface(S,{rep,strength:.35,height:(u,v)=>ln(u,v)*.5+fine(u,v)*.06,
    color:(u,v)=>{ const k=.86+ln(u,v)*.12-grime(u,v)*.16; return base.map(c=>c*k); },
    rough:(u,v)=>Math.min(1,.36+ln(u,v)*.16+smear(u,v)*.26)});
}
export function carpet(){
  const f=fbm(21,24,3),g=noise2(8,256),h=noise2(9,256),w=fbm(4,3,3);
  return surface(512,{rep:[2,2.3],strength:1.6,height:(u,v)=>g(u,v)*.55+h(v,u)*.3+Math.sin(u*512*.8)*Math.sin(v*512*.8)*.12,
    color:(u,v,k)=>{ const b=.5+k*.75-f(u,v)*.18-w(u,v)*.22; return [84*b,58*b,42*b]; }, rough:()=>.97});
}
export function wallpaper(){ // 廊下の壁：塗装のゆず肌＋汚れ
  const f=fbm(31,40,3),d=fbm(33,2,5),m=noise2(35,128);
  return surface(512,{rep:[3,1],strength:1.5,height:(u,v)=>f(u,v)*.6+m(u,v)*.25,
    color:(u,v)=>{ const s=d(u,v), low=Math.max(0,(v-.72)/.28), k=1-.2*s-low*.26*(.5+s); return [168*k,160*k,143*k]; }, rough:(u,v)=>.78+.15*d(u,v)});
}
export function vinyl(){ // 廊下の床：長尺シート（てかり有り）
  const s=noise2(41,256),d=fbm(43,3,4),q=noise2(47,128);
  return surface(512,{rep:[2,6],strength:.5,height:(u,v)=>s(u,v)*.12+q(u,v)*.1,
    color:(u,v)=>{ const k=.78+(s(u,v)-.5)*.34-d(u,v)*.24; return [104*k,99*k,88*k]; }, rough:(u,v)=>.24+.4*d(u,v)});
}
export function concrete(){
  const f=fbm(51,6,5),n=noise2(53,128);
  return surface(512,{rep:[1,3],strength:2.2,height:(u,v)=>f(u,v)*.7+n(u,v)*.2,color:(u,v)=>{ const k=.5+f(u,v)*.5; return [96*k,94*k,90*k]; },rough:()=>.95});
}
// 四辺が暗く沈む陰（かごの隅の暗がり）。aoMap 用
export function cornerAO(px=.2,floor=.32){
  const S=128,k=cv(S,S),im=k.ctx.createImageData(S,S);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){ const f=d=>{ const t=Math.min(1,d/S/px); return floor+(1-floor)*(1-(1-t)*(1-t)); };
    const a=f(Math.min(x,S-1-x))*f(Math.min(y,S-1-y))*255; im.data.set([a,a,a,255],(y*S+x)*4); }
  k.ctx.putImageData(im,0,0); return tex(k.c,{srgb:false});
}
export function radial(inner='rgba(0,0,0,.75)',outer='rgba(0,0,0,0)'){ const k=cv(128,128),g=k.ctx.createRadialGradient(64,64,4,64,64,62); g.addColorStop(0,inner);g.addColorStop(1,outer); k.ctx.fillStyle=g;k.ctx.fillRect(0,0,128,128); return tex(k.c); }

/* ---- LEDドットマトリクス ---- */
const GLYPH={
 '0':['01110','10001','10011','10101','11001','10001','01110'],'1':['00100','01100','00100','00100','00100','00100','01110'],'2':['01110','10001','00001','00110','01000','10000','11111'],
 '3':['11110','00001','00001','01110','00001','00001','11110'],'4':['00010','00110','01010','10010','11111','00010','00010'],'5':['11111','10000','11110','00001','00001','10001','01110'],
 '6':['00110','01000','10000','11110','10001','10001','01110'],'7':['11111','00001','00010','00100','01000','01000','01000'],'8':['01110','10001','10001','01110','10001','10001','01110'],
 'B':['11110','10001','10001','11110','10001','10001','11110'],'F':['11111','10000','10000','11110','10000','10000','10000'],'4x':[],
 '↑':['00100','01110','11111','00100','00100','00100','00100'],'↓':['00100','00100','00100','00100','11111','01110','00100'],' ':['00000','00000','00000','00000','00000','00000','00000'],'-':['00000','00000','00000','11111','00000','00000','00000'],
};
export function led(ctx,w,h,text,{color='255,122,40',bg='#070605',dim=.07,cols=20,rows=9}={}){
  ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  const on=new Set(), L=[...text]; let x0=Math.round((cols-(L.length*6-1))/2);
  const y0=Math.floor((rows-7)/2); for(const ch of L){ (GLYPH[ch]||GLYPH['-']).forEach((r,y)=>[...r].forEach((b,x)=>{ if(b==='1')on.add((x0+x)+','+(y0+y)); })); x0+=6; }
  const p=Math.min(w/cols,h/rows),ox=(w-p*cols)/2,oy=(h-p*rows)/2;
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){ const lit=on.has(x+','+y),cx=ox+(x+.5)*p,cy=oy+(y+.5)*p;
    if(lit){ const g=ctx.createRadialGradient(cx,cy,0,cx,cy,p*1.15); g.addColorStop(0,`rgba(${color},.55)`);g.addColorStop(1,`rgba(${color},0)`); ctx.fillStyle=g;ctx.fillRect(cx-p*1.2,cy-p*1.2,p*2.4,p*2.4); }
    ctx.beginPath();ctx.arc(cx,cy,p*.38,0,7);ctx.fillStyle=lit?`rgb(${color})`:`rgba(${color},${dim})`;ctx.fill();
    if(lit){ ctx.beginPath();ctx.arc(cx,cy,p*.18,0,7);ctx.fillStyle='rgba(255,236,200,.9)';ctx.fill(); } }
}

/* ---- 表示物 ---- */
export function drawPoster(k,mode){ const {ctx,w,h}=k; ctx.save();
  if(mode==='blank'){ ctx.fillStyle='#060607';ctx.fillRect(0,0,w,h); const r=rng(5); ctx.strokeStyle='rgba(60,60,66,.35)'; for(let i=0;i<260;i++){ ctx.lineWidth=2+r()*9; ctx.beginPath();const y=r()*h; ctx.moveTo(-10,y);ctx.bezierCurveTo(w*.3,y+(r()-.5)*90,w*.6,y+(r()-.5)*90,w+10,y+(r()-.5)*60);ctx.stroke(); } ctx.restore(); return; }
  if(mode==='flipped'){ ctx.translate(w,0);ctx.scale(-1,1); }
  ctx.fillStyle='#e9e5d9';ctx.fillRect(0,0,w,h); ctx.fillStyle='#1d5f8f';ctx.fillRect(0,0,w,h*.17);
  ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${h*.085}px ${JP}`;ctx.fillText(mode==='garbled'?'お頼い':'お願い',w/2,h*.09);
  // 「しーっ」の絵
  const cx=w/2,cy=h*.385; ctx.fillStyle='#2b3138';ctx.beginPath();ctx.arc(cx,cy,h*.155,0,7);ctx.fill();
  ctx.fillStyle='#e9e5d9';ctx.beginPath();ctx.arc(cx-h*.055,cy-h*.035,h*.018,0,7);ctx.arc(cx+h*.055,cy-h*.035,h*.018,0,7);ctx.fill();
  ctx.lineCap='round';ctx.strokeStyle='#e9e5d9';ctx.lineWidth=h*.018;ctx.beginPath();ctx.moveTo(cx-h*.045,cy+h*.06);ctx.lineTo(cx+h*.045,cy+h*.06);ctx.stroke();
  // 口の前に立てた指と握った手
  ctx.strokeStyle='#2b3138';ctx.lineWidth=h*.06;ctx.beginPath();ctx.moveTo(cx,cy+h*.19);ctx.lineTo(cx,cy+h*.045);ctx.stroke();
  ctx.fillStyle='#2b3138';ctx.beginPath();ctx.roundRect(cx-h*.065,cy+h*.125,h*.17,h*.125,h*.04);ctx.fill();
  ctx.strokeStyle='#f3c9a0';ctx.lineWidth=h*.042;ctx.beginPath();ctx.moveTo(cx,cy+h*.19);ctx.lineTo(cx,cy+h*.045);ctx.stroke();
  ctx.fillStyle='#f3c9a0';ctx.beginPath();ctx.roundRect(cx-h*.055,cy+h*.135,h*.15,h*.105,h*.035);ctx.fill();
  ctx.strokeStyle='rgba(43,49,56,.75)';ctx.lineWidth=h*.006;for(let i=0;i<3;i++){ ctx.beginPath();ctx.moveTo(cx+h*.03,cy+h*(.162+i*.026));ctx.lineTo(cx+h*.09,cy+h*(.162+i*.026));ctx.stroke(); }
  ctx.fillStyle='#20242a';ctx.font=`bold ${h*.088}px ${JP}`;
  if(mode==='garbled'){ ctx.fillText('エレベ夕ー内ては',w/2,h*.73);ctx.fillText('おしすかにに',w/2,h*.84); } else { ctx.fillText('エレベーター内では',w/2,h*.73);ctx.fillText('おしずかに',w/2,h*.84); }
  ctx.fillStyle='#6a6d70';ctx.font=`${h*.038}px ${JP}`;ctx.fillText('管理組合',w/2,h*.94);
  ctx.restore(); age(ctx,w,h,7,.5);
}
export function drawAd(k,evil){ const {ctx,w,h}=k;
  if(evil){ ctx.fillStyle='#0c4a80';ctx.fillRect(0,0,w,h); ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(0,0,w,h); const r=rng(77); ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<8;i++){ ctx.fillStyle=`rgba(255,255,255,${.55+r()*.45})`;ctx.save();ctx.translate(w/2+(r()-.5)*36,h*(.09+i*.117));ctx.rotate((r()-.5)*.07);ctx.font=`bold ${h*.1}px ${JP}`;ctx.fillText('ニゲテ',0,0);ctx.restore(); } age(ctx,w,h,8,.5); return; }
  const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'#1f7cc4');g.addColorStop(.6,'#0d4e88');g.addColorStop(1,'#08365f');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.globalAlpha=.1;ctx.fillStyle='#fff';for(let i=0;i<5;i++){ ctx.beginPath();ctx.moveTo(-w*.2+i*w*.3,h*.62);ctx.lineTo(w*.25+i*w*.3,0);ctx.lineTo(w*.37+i*w*.3,0);ctx.lineTo(-w*.08+i*w*.3,h*.62);ctx.fill(); }ctx.globalAlpha=1;
  ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillStyle='#fff';ctx.font=`bold ${w*.118}px ${JP}`;ctx.fillText('保険のしごと、',w*.09,h*.22);ctx.fillText('つなぐ。',w*.09,h*.33);
  ctx.fillStyle='#ffc44d';ctx.fillRect(w*.09,h*.375,w*.16,h*.008); ctx.fillStyle='rgba(255,255,255,.85)';ctx.font=`${w*.048}px ${JP}`;ctx.fillText('保険業界専門の転職支援',w*.09,h*.44);
  ctx.fillStyle='#f4f6f7';ctx.fillRect(0,h*.66,w,h*.34);ctx.textAlign='center';ctx.fillStyle='#0c4a80';ctx.font=`bold ${w*.1}px ${JP}`;ctx.fillText('ツナグンキャリア',w/2,h*.79);
  ctx.strokeStyle='#1c74ba';ctx.lineWidth=w*.006;ctx.strokeRect(w*.17,h*.845,w*.66,h*.07);ctx.fillStyle='#2b4a66';ctx.font=`${w*.045}px ${JP}`;ctx.fillText('tsunagun-career.co.jp',w/2,h*.892);
  age(ctx,w,h,9,.35);
}
export function drawCapacity(k,people,kg){ const {ctx,w,h}=k; ctx.fillStyle='#d9d9d2';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#4a4d4a';ctx.lineWidth=h*.012;ctx.strokeRect(h*.045,h*.045,w-h*.09,h-h*.09);
  ctx.fillStyle='#1c1f1e';ctx.textBaseline='middle';
  [['定員',people,'名'],['積載',kg,'kg']].forEach(([a,n,u],i)=>{ const y=h*(.3+i*.39); ctx.textAlign='left';ctx.font=`bold ${h*.17}px ${JP}`;ctx.fillText(a,w*.09,y);ctx.textAlign='right';ctx.font=`bold ${h*.32}px Arial,sans-serif`;ctx.fillText(n,w*.76,y);ctx.textAlign='left';ctx.font=`bold ${h*.17}px ${JP}`;ctx.fillText(u,w*.79,y+h*.03); });
  age(ctx,w,h,11,.4);
}
export function drawCaution(){ const k=cv(256,256),{ctx}=k; ctx.fillStyle='#f2c21c';ctx.beginPath();ctx.roundRect(6,6,244,244,22);ctx.fill();ctx.strokeStyle='#1a1a1a';ctx.lineWidth=7;ctx.stroke();
  ctx.fillStyle='#1a1a1a';ctx.textAlign='center';ctx.font=`bold 37px ${JP}`;ctx.fillText('ドアに',128,178);ctx.fillText('ちゅうい',128,222);
  ctx.beginPath();ctx.moveTo(128,28);ctx.lineTo(186,132);ctx.lineTo(70,132);ctx.closePath();ctx.fill();ctx.fillStyle='#f2c21c';ctx.font='bold 84px Arial';ctx.fillText('!',128,122); return tex(k.c); }
export function drawExit(k,red){ const {ctx,w,h}=k; ctx.fillStyle=red?'#b50f0f':'#0a8f4e';ctx.fillRect(0,0,w,h);ctx.fillStyle='#f4fff8';
  const m=red?-1:1; ctx.save();ctx.translate(w*.27,h*.5);ctx.scale(m,1); const s=h*.011; // 走る人
  ctx.beginPath();ctx.arc(9*s,-27*s,7.5*s,0,7);ctx.fill();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#f4fff8';ctx.lineWidth=9*s;
  [[[5,-16],[-3,4]],[[-3,4],[10,14],[4,32]],[[-3,4],[-10,20],[-26,22]],[[4,-14],[18,-6],[26,-14]],[[3,-14],[-12,-14],[-18,-2]]].forEach(p=>{ ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(x*s,y*s):ctx.moveTo(x*s,y*s));ctx.stroke(); }); ctx.restore();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${h*.36}px ${JP}`;ctx.fillText('非常口',w*.69,h*.53); }
export function drawFloorSign(k,t){ const {ctx,w,h}=k; ctx.clearRect(0,0,w,h);ctx.fillStyle='#22313f';ctx.fillRect(0,0,w,h);ctx.fillStyle='#e8e6dc';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${h*.78}px Arial,sans-serif`;ctx.fillText(t,w/2,h*.55); }
function age(ctx,w,h,seed,amt){ const r=rng(seed); ctx.save();ctx.globalAlpha=.06*amt*2;for(let i=0;i<900;i++){ ctx.fillStyle=r()<.5?'#000':'#fff';ctx.fillRect(r()*w,r()*h,1+r()*2,1+r()*2); }
  ctx.globalAlpha=amt*.5;const g=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.3,w/2,h/2,Math.max(w,h)*.72);g.addColorStop(0,'rgba(60,44,20,0)');g.addColorStop(1,'rgba(60,44,20,.55)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.restore(); }
export function wireGlass(){ const k=cv(128,128),{ctx}=k; ctx.clearRect(0,0,128,128); ctx.lineWidth=3.2; for(const [c,o] of [['rgba(20,22,21,.9)',1.2],['rgba(168,174,168,.95)',0]]){ ctx.strokeStyle=c; ctx.beginPath(); for(let i=-128;i<=128;i+=64){ ctx.moveTo(i+o,0);ctx.lineTo(i+128+o,128);ctx.moveTo(i+128+o,0);ctx.lineTo(i+o,128); } ctx.stroke(); ctx.lineWidth=2; } return tex(k.c,{rep:[6,27]}); }
export function diffuser(){ const k=cv(512,512),{ctx}=k; ctx.fillStyle='#d8cfb8';ctx.fillRect(0,0,512,512); for(const x of [110,256,402]){ const g=ctx.createLinearGradient(x-85,0,x+85,0);g.addColorStop(0,'rgba(255,250,236,0)');g.addColorStop(.5,'rgba(255,251,240,1)');g.addColorStop(1,'rgba(255,250,236,0)');ctx.fillStyle=g;ctx.fillRect(x-85,16,170,480); }
  ctx.strokeStyle='rgba(96,80,50,.16)';ctx.lineWidth=1.5;for(let p=0;p<=512;p+=16){ ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,512);ctx.moveTo(0,p);ctx.lineTo(512,p);ctx.stroke(); }
  const r=rng(3);ctx.fillStyle='rgba(50,36,16,.5)';for(let i=0;i<16;i++){ ctx.beginPath();ctx.ellipse(40+r()*430,440+r()*50,2+r()*2.5,1.5+r(),r()*3,0,7);ctx.fill(); } return tex(k.c); }
// 手形：手のひらの肉厚・指の節・かすれ・引きずった跡まで描く
export function handprints(){ const S=2,k=cv(512*S,700*S),{ctx}=k,r=rng(19);
  const stamp=(x,y,s,rot,m,drag)=>{ const h=cv(260*S,340*S),c=h.ctx; c.translate(130*S,190*S);c.scale(S*m,S); c.fillStyle="#6d0806";
    const pad=(cx,cy,rx,ry,ro)=>{ c.save();c.translate(cx,cy);c.rotate(ro);c.beginPath();for(let i=0;i<=26;i++){ const a=i/26*6.283,j=1+(r()-.5)*.09; c.lineTo(Math.cos(a)*rx*j,Math.sin(a)*ry*j); }c.fill();c.restore(); };
    pad(14,24,25,36,.18);pad(-19,30,20,31,-.16);pad(-2,-6,37,17,.04);pad(2,52,27,15,0);                      // 手のひら（母指球・小指球・指の付け根・手首側）
    for(const [bx,by,ro,l,wd] of [[-31,-17,-.23,58,8.2],[-11,-25,-.07,70,9],[10,-25,.06,66,9],[30,-15,.23,50,7.6]]){ const dx=Math.sin(ro),dy=-Math.cos(ro); for(const [t,q,e] of [[.16,.95,.25],[.5,.9,.22],[.85,1.0,.19]]) pad(bx+dx*l*t,by+dy*l*t,wd*q,l*e,ro); }
    pad(-47,12,9,17,-.72);pad(-63,-9,9,14,-.62);
    c.globalCompositeOperation='destination-out'; for(let i=0;i<1500;i++){ c.fillStyle=`rgba(0,0,0,${r()*.75})`;c.beginPath();c.arc((r()-.5)*150,(r()-.5)*230-20,r()*1.7,0,7);c.fill(); } c.strokeStyle='rgba(0,0,0,.5)';for(let i=0;i<34;i++){ c.lineWidth=.6+r();c.beginPath();const px=(r()-.5)*80,py=(r()-.5)*90;c.moveTo(px,py);c.quadraticCurveTo(px+12,py+(r()-.5)*16,px+26+r()*14,py+(r()-.5)*22);c.stroke(); }
    ctx.save();ctx.translate(x*S,y*S);ctx.rotate(rot);ctx.scale(s,s); for(let i=drag;i>=0;i--){ ctx.globalAlpha=i?.07*(1-i/drag):.9; ctx.drawImage(h.c,-130*S,(-190+i*5)*S); } ctx.restore();
    for(let i=0;i<5;i++){ const dx=(x+(r()-.5)*54*s)*S,y0=(y+(10+r()*40)*s)*S,l=(50+r()*150)*S,g=ctx.createLinearGradient(0,y0,0,y0+l); g.addColorStop(0,'rgba(120,10,8,.8)');g.addColorStop(1,'rgba(90,6,5,.25)');ctx.strokeStyle=g;ctx.lineCap='round';ctx.lineWidth=(1.2+r()*2.4)*S;ctx.beginPath();ctx.moveTo(dx,y0);ctx.quadraticCurveTo(dx+(r()-.5)*8*S,y0+l*.5,dx+(r()-.5)*5*S,y0+l);ctx.stroke(); } };
  stamp(150,235,1.12,-.22,1,18);stamp(362,262,1.12,.26,-1,0);stamp(250,500,1,.12,1,14); return tex(k.c); }
