/* かご・扉・廊下の3D空間 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import * as T from './textures.js';

export const W=2.05,H=2.5,D=2.4, FZ=-D/2, DHW=.5, DTOP=2.15;   // かごの寸法・扉の開口
const CW=2.6,CH=2.4,CLEN=7, CZ0=FZ-.16, CEND=CZ0-CLEN;          // 廊下
export const PANEL_LABELS=['8','7','6','5','4','3','2','1','B1','B2','B3','B4'];
const FOUR=4, NORMAL_BTNS=9;

export function buildWorld(scene,renderer){
  RectAreaLightUniformsLib.init();
  const w={}, cabinMats=[], hallMats=[];
  const std=(o,list=cabinMats)=>{ const m=new THREE.MeshStandardMaterial(o); list.push(m); return m; };
  const add=(geo,mat,x,y,z,{ry=0,rx=0,rz=0,cast=false,recv=true,parent=scene}={})=>{ const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=cast;m.receiveShadow=recv;parent.add(m);return m; };
  const box=(a,b,c)=>new THREE.BoxGeometry(a,b,c), pl=(a,b)=>new THREE.PlaneGeometry(a,b), rbox=(a,b,c,r=.006)=>new RoundedBoxGeometry(a,b,c,3,r);

  /* ---- 材質 ---- */
  const ao=T.cornerAO(), wallS=T.brushed(101,{rep:[1.5,3]}), steelS=T.brushed(202,{base:[176,178,174]}), doorS=T.brushed(303,{vertical:true,rep:[2,.5]});
  const wall=std({...wallS,color:0xc2c5be,metalness:.5,roughness:1,normalScale:new THREE.Vector2(.5,.5),aoMap:ao,aoMapIntensity:1,envMapIntensity:1});
  const steel=std({...steelS,color:0xd6d8d4,metalness:.95,roughness:.8,normalScale:new THREE.Vector2(.4,.4)});
  const dark=std({color:0x24272a,metalness:.6,roughness:.5});
  const chrome=std({color:0xcfd2d2,metalness:1,roughness:.27});
  const doorM=std({...doorS,color:0xb9bcb5,metalness:.55,roughness:1,normalScale:new THREE.Vector2(.5,.5)});
  const floorM=std({...T.carpet(),metalness:0,roughness:1,aoMap:ao,envMapIntensity:.6,normalScale:new THREE.Vector2(1.1,1.1)});
  const black=std({color:0x0a0b0b,metalness:.2,roughness:.35});

  /* ---- かご ---- */
  add(pl(W,D),floorM,0,0,0,{rx:-Math.PI/2});
  add(pl(W,D),wall,0,H,0,{rx:Math.PI/2});
  add(pl(W,H),wall,0,H/2,D/2,{ry:Math.PI});
  add(pl(D,H),wall,-W/2,H/2,0,{ry:Math.PI/2}); add(pl(D,H),wall,W/2,H/2,0,{ry:-Math.PI/2});
  const jw=W/2-DHW;
  add(box(W,H-DTOP,.03),wall,0,(DTOP+H)/2,FZ-.015,{cast:true});
  for(const s of [-1,1]) add(box(jw,DTOP,.03),wall,s*(DHW+jw/2),DTOP/2,FZ-.015,{cast:true});
  // 幅木（キックプレート）・隅の見切り・天井の回り縁
  for(const s of [-1,1]){ add(rbox(.014,.16,D-.02),steel,s*(W/2-.007),.08,0); add(box(.018,H,.018),steel,s*(W/2-.009),H/2,D/2-.009); add(box(.018,H,.018),steel,s*(W/2-.009),H/2,FZ+.009); add(box(.03,.03,D),dark,s*(W/2-.015),H-.015,0); add(rbox(jw-.05,.16,.014),steel,s*(DHW+jw/2+.02),.08,FZ+.007); }
  add(rbox(W-.02,.16,.014),steel,0,.08,D/2-.007); add(box(W,.03,.03),dark,0,H-.015,D/2-.015); add(box(W,.03,.03),dark,0,H-.015,FZ+.015);

  // 出入口の三方枠と敷居（溝つき）
  for(const s of [-1,1]) add(rbox(.07,DTOP+.07,.05),steel,s*(DHW+.032),DTOP/2+.03,FZ+.012,{cast:true});
  add(rbox(DHW*2+.135,.07,.05),steel,0,DTOP+.032,FZ+.012,{cast:true});
  add(box(DHW*2+.02,.02,.17),steel,0,.006,FZ-.06); for(const z of [-.03,-.062,-.094]) add(box(DHW*2,.004,.009),black,0,.0165,FZ+z);

  /* ---- 扉（厚みのある本物の窓抜き） ---- */
  const DW=.5,DH=2.12,wx=.095,wy0=.5,wy1=1.82;
  const shape=new THREE.Shape([[0,0],[DW,0],[DW,DH],[0,DH]].map(p=>new THREE.Vector2(...p)));
  const hole=new THREE.Path(),r=.022; const x0=wx,x1=DW-wx; hole.moveTo(x0+r,wy0);hole.lineTo(x1-r,wy0);hole.quadraticCurveTo(x1,wy0,x1,wy0+r);hole.lineTo(x1,wy1-r);hole.quadraticCurveTo(x1,wy1,x1-r,wy1);hole.lineTo(x0+r,wy1);hole.quadraticCurveTo(x0,wy1,x0,wy1-r);hole.lineTo(x0,wy0+r);hole.quadraticCurveTo(x0,wy0,x0+r,wy0); shape.holes.push(hole);
  const dGeo=new THREE.ExtrudeGeometry(shape,{depth:.028,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2}); dGeo.translate(-DW/2,0,-.014);
  const glass=new THREE.MeshStandardMaterial({color:0x9fb2aa,metalness:.1,roughness:.08,transparent:true,opacity:.07,depthWrite:false}); cabinMats.push(glass);
  const wire=new THREE.MeshStandardMaterial({map:T.wireGlass(),transparent:true,metalness:.4,roughness:.5,opacity:.5,depthWrite:false}); cabinMats.push(wire);
  const caution=new THREE.MeshStandardMaterial({map:T.drawCaution(),transparent:true,roughness:.5});
  const door=s=>{ const g=new THREE.Group(); add(dGeo,doorM,0,0,0,{cast:true,parent:g}); const gw=x1-x0,gh=wy1-wy0,gy=(wy0+wy1)/2;
    add(pl(gw,gh),glass,0,gy,.002,{parent:g,recv:false}); add(pl(gw,gh),wire,0,gy,0,{parent:g,recv:false}); wire.side=THREE.DoubleSide;
    for(const [a,b,x,y] of [[.012,gh+.03,-gw/2-.004,gy],[.012,gh+.03,gw/2+.004,gy],[gw+.03,.012,0,wy0-.004],[gw+.03,.012,0,wy1+.004]]) add(rbox(a,b,.04,.003),chrome,x,y,0,{parent:g});
    add(box(.012,DH,.03),black,-s*(DW/2-.004),DH/2,0,{parent:g}); add(pl(.15,.15),caution,0,.33,.0185,{parent:g}); g.position.set(s*.25,.012,FZ-.062); scene.add(g); return g; };
  w.doorL=door(-1); w.doorR=door(1);

  // 昇降路の壁（移動中、ガラスの向こうを流れる）
  const shaftS=T.concrete(); w.shaft=new THREE.Group(); const shaftM=std({...shaftS,color:0x8d8a84,roughness:1,metalness:0},hallMats);
  add(pl(1.7,9),shaftM,0,0,0,{parent:w.shaft,recv:false}); w.shaftMat=shaftM; w.shaft.position.set(0,0,FZ-.14); scene.add(w.shaft);

  /* ---- 階数表示（LED） ---- */
  const IND=T.cv(640,288); w.indTex=T.tex(IND.c); w.drawInd=(txt)=>{ T.led(IND.ctx,640,288,txt); w.indTex.needsUpdate=true; };
  w.indMat=new THREE.MeshBasicMaterial({map:w.indTex,toneMapped:false,color:0xcccccc});
  add(rbox(.56,.25,.03,.01),dark,0,DTOP+.2,FZ+.012); add(pl(.47,.2115),w.indMat,0,DTOP+.2,FZ+.0285,{recv:false});

  /* ---- 操作盤 ---- */
  const P=new THREE.Group(); P.position.set(DHW+jw/2+.03,1.26,FZ+.02); scene.add(P); const pa=(g,m,x,y,z,o={})=>add(g,m,x,y,z,{parent:P,...o});
  pa(rbox(.35,1.46,.036,.012),steel,0,0,0,{cast:true}); for(const [x,y] of [[-.155,.71],[.155,.71],[-.155,-.71],[.155,-.71]]){ const s=pa(new THREE.CylinderGeometry(.006,.006,.004,12),chrome,x,y,.019,{rx:Math.PI/2}); }
  pa(rbox(.3,.17,.014,.006),black,0,.585,.018); pa(pl(.27,.1215),w.indMat,0,.585,.0262,{recv:false});
  const label=(t,{fg='#1b1d1c',size=.6,bg}={})=>{ const k=T.cv(128,128); if(bg){k.ctx.fillStyle=bg;k.ctx.fillRect(0,0,128,128);} k.ctx.fillStyle=fg;k.ctx.textAlign='center';k.ctx.textBaseline='middle';k.ctx.font=`bold ${128*size}px Arial,${T.JP}`;k.ctx.fillText(t,64,70); return T.tex(k.c); };
  const ring=new THREE.TorusGeometry(.0345,.0042,10,32), cap=new THREE.CylinderGeometry(.031,.0325,.016,32), face=new THREE.CircleGeometry(.0295,32);
  const button=(x,y,txt,{size=.62,plate}={})=>{ const g=new THREE.Group(); g.position.set(x,y,.018); P.add(g);
    const rm=new THREE.MeshStandardMaterial({color:0x7d807d,metalness:.9,roughness:.3,emissive:0xff9a2e,emissiveIntensity:0}); cabinMats.push(rm);
    const fm=new THREE.MeshStandardMaterial({map:label(txt,{size,bg:'#d7d9d4'}),emissive:0xffa53c,emissiveIntensity:0,emissiveMap:null,roughness:.4,metalness:.15}); cabinMats.push(fm);
    add(ring,rm,0,0,.003,{parent:g}); add(cap,chrome,0,0,.004,{parent:g,rx:Math.PI/2}); add(face,fm,0,0,.0126,{parent:g});
    return {g,rm,fm,set:(on)=>{ rm.emissiveIntensity=on?2.2:0; fm.emissiveIntensity=on?.42:0; fm.color.set(on?0xffc070:0xffffff); }}; };
  w.buttons=PANEL_LABELS.map((t,i)=>button(i%2?.072:-.072,.295-Math.floor(i/2)*.107,t,{size:t.length>1?.46:.66}));
  // 非常ボタン（受話器マーク）
  pa(rbox(.28,.085,.008,.004),std({color:0xb9411f,roughness:.5,metalness:.1}),0,.43,.018);
  w.emg=button(-.085,.43,'!',{size:.8}); w.emg.fm.emissive.set(0xff2410); w.emg.rm.emissive.set(0xff2410);
  const emT=T.cv(256,96); emT.ctx.fillStyle='#fff';emT.ctx.textAlign='center';emT.ctx.textBaseline='middle';emT.ctx.font=`bold 62px ${T.JP}`;emT.ctx.fillText('非常',128,52); pa(pl(.15,.056),new THREE.MeshStandardMaterial({map:T.tex(emT.c),transparent:true,roughness:.6}),.045,.43,.0235);
  // 開閉ボタン・スピーカー・鍵
  const sqB=new RoundedBoxGeometry(.074,.074,.02,3,.006), sqC=new RoundedBoxGeometry(.06,.06,.016,3,.005), sqU=sqC.attributes.uv, sqP=sqC.attributes.position; for(let i=0;i<sqP.count;i++) sqU.setXY(i,sqP.getX(i)/.06+.5,sqP.getY(i)/.06+.5);
  const oc=(x,open)=>{ const k=T.cv(256,256),c=k.ctx; c.fillStyle='#e6e3d9';c.fillRect(0,0,256,256);c.fillStyle=open?'#0d6b3f':'#1a1a19';c.textAlign='center';c.textBaseline='middle';c.font=`bold 120px ${T.JP}`;c.fillText(open?'開':'閉',128,162);c.fillRect(126,36,4,45);const tr=(cx,d)=>{c.beginPath();c.moveTo(cx+d*20,58);c.lineTo(cx-d*12,37);c.lineTo(cx-d*12,79);c.fill();}; tr(128+(open?-29:-32),open?-1:1);tr(128+(open?29:32),open?1:-1);
    pa(sqB,chrome,x,-.4,.018); const tx=T.tex(k.c); pa(sqC,new THREE.MeshStandardMaterial({map:tx,roughness:.4,emissive:0xffe2b4,emissiveMap:tx,emissiveIntensity:.16}),x,-.4,.026); };
  oc(-.072,true); oc(.072,false);
  const gr=new THREE.InstancedMesh(new THREE.CircleGeometry(.0034,10),black,60),m4=new THREE.Matrix4(); for(let i=0;i<60;i++){ m4.setPosition((i%12-5.5)*.014,-.535-Math.floor(i/12)*.014,.0185);gr.setMatrixAt(i,m4); } P.add(gr);
  pa(new THREE.CylinderGeometry(.014,.014,.006,20),chrome,0,-.655,.019,{rx:Math.PI/2}); pa(box(.003,.015,.002),black,0,-.655,.0225);
  w.setPanel=(room,blink)=>{  const four=room.btnMissing; w.buttons.forEach((b,i)=>{ b.g.visible=i<room.btnCount&&!(four&&i===FOUR); b.set(room.btnAllOn||i===room.btnLit); }); w.emg.set(room.emgAlert&&blink); };
  w.NORMAL_BTNS=NORMAL_BTNS;

  /* ---- 右壁：定員プレート・広告 ---- */
  const CAP=T.cv(512,320); w.capTex=T.tex(CAP.c); w.drawCap=(p,k)=>{ T.drawCapacity(CAP,p,k); w.capTex.needsUpdate=true; };
  add(rbox(.02,.275,.425,.004),steel,W/2-.008,1.66,.72,{}); add(pl(.4,.25),new THREE.MeshStandardMaterial({map:w.capTex,roughness:.42,metalness:.2}),W/2-.0185,1.66,.72,{ry:-Math.PI/2});
  const AD=T.cv(768,1080); w.adTex=T.tex(AD.c); w.drawAd=e=>{ T.drawAd(AD,e); w.adTex.needsUpdate=true; };
  add(rbox(.03,1.03,.76,.008),steel,W/2-.012,1.5,-.1,{cast:true}); add(pl(.68,.956),new THREE.MeshStandardMaterial({map:w.adTex,roughness:.35}),W/2-.0285,1.5,-.1,{ry:-Math.PI/2});

  /* ---- 左壁：掲示 ---- */
  const POS=T.cv(640,760); w.posTex=T.tex(POS.c); w.drawPos=m=>{ T.drawPoster(POS,m); w.posTex.needsUpdate=true; };
  w.notice=new THREE.Group(); scene.add(w.notice); add(pl(.5,.594),new THREE.MeshStandardMaterial({map:w.posTex,roughness:.75}),-W/2+.004,1.5,.05,{ry:Math.PI/2,parent:w.notice});
  const tape=std({color:0xcfc9b0,roughness:.6,transparent:true,opacity:.75}); for(const [y,z] of [[1.79,-.19],[1.79,.29],[1.21,-.19],[1.21,.29]]) add(pl(.07,.028),tape,-W/2+.006,y,z,{ry:Math.PI/2,rz:(y+z)%1*.5,parent:w.notice});

  /* ---- 手すり ---- */
  const rail=(len,pos,ry)=>{ const g=new THREE.Group(); add(new THREE.CylinderGeometry(.019,.019,len,20),chrome,0,0,0,{rz:Math.PI/2,cast:true,parent:g}); for(const s of [-1,1]){ add(new THREE.SphereGeometry(.019,16,12),chrome,s*len/2,0,0,{parent:g}); add(new THREE.CylinderGeometry(.009,.009,.06,12),chrome,s*(len/2-.14),0,-.03,{rx:Math.PI/2,parent:g}); add(new THREE.CylinderGeometry(.026,.026,.006,20),chrome,s*(len/2-.14),0,-.057,{rx:Math.PI/2,parent:g}); } g.position.set(...pos);g.rotation.y=ry;scene.add(g);return g; };
  w.railL=rail(1.85,[-W/2+.06,.9,0],Math.PI/2); w.railR=rail(1.85,[W/2-.06,.9,0],-Math.PI/2); w.railB=rail(1.6,[0,.72,D/2-.06],Math.PI);

  /* ---- 鏡（背面） ---- */
  const MW=.98,MH=1.36,MY=1.52,MZ=D/2-.018;
  w.mirror=new Reflector(pl(MW,MH),{textureWidth:1024,textureHeight:1420,color:0x8f9698,multisample:4,clipBias:.002}); w.mirror.position.set(0,MY,MZ);w.mirror.rotation.y=Math.PI;w.mirror.camera.layers.enableAll();scene.add(w.mirror);
  for(const [a,b,x,y] of [[MW+.06,.03,0,MY+MH/2+.015],[MW+.06,.03,0,MY-MH/2-.015],[.03,MH,-MW/2-.015,MY],[.03,MH,MW/2+.015,MY]]) add(rbox(a,b,.024,.005),chrome,x,y,D/2-.012);
  w.hands=add(pl(.8,1.09),new THREE.MeshStandardMaterial({map:T.handprints(),transparent:true,roughness:.3,depthWrite:false}),0,MY,MZ-.004,{ry:Math.PI,recv:false});

  /* ---- 天井灯 ---- */
  const LW=1.02,LD=1.2,LZ=-.02, diff=T.diffuser();
  for(const [a,b,x,z] of [[LW+.1,.05,0,LZ-LD/2-.025],[LW+.1,.05,0,LZ+LD/2+.025],[.05,LD,-LW/2-.025,LZ],[.05,LD,LW/2+.025,LZ]]) add(rbox(a,.05,b,.008),steel,x,H-.02,z);
  w.panelLight=add(pl(LW,LD),new THREE.MeshStandardMaterial({color:0x222222,map:diff,emissive:0xffffff,emissiveMap:diff,emissiveIntensity:1,roughness:.6}),0,H-.018,LZ,{rx:Math.PI/2,recv:false});
  w.rect=new THREE.RectAreaLight(0xffedd0,4,LW,LD); w.rect.position.set(0,H-.05,LZ); w.rect.rotation.x=-Math.PI/2; scene.add(w.rect);
  w.spot=new THREE.SpotLight(0xffedd0,6,8,1.22,.9,1.5); w.spot.position.set(0,H-.06,LZ);w.spot.target.position.set(0,0,LZ-.12);w.spot.castShadow=true;w.spot.shadow.mapSize.set(1024,1024);w.spot.shadow.camera.near=.1;w.spot.shadow.camera.far=7;w.spot.shadow.bias=-.0012;w.spot.shadow.normalBias=.015;w.spot.shadow.radius=5;scene.add(w.spot,w.spot.target);
  w.amb=new THREE.HemisphereLight(0xfff0dc,0x4b3a2c,.16); scene.add(w.amb);
  // かごから漏れて来訪者の顔を照らす光
  w.spill=new THREE.PointLight(0xffe8cc,0,3.2,1.5); w.spill.position.set(0,1.72,-.95); scene.add(w.spill);
  // 防犯カメラ・換気口
  const cam=new THREE.Group(); add(new THREE.CylinderGeometry(.055,.062,.028,28),std({color:0xd8d8d2,roughness:.5}),0,0,0,{parent:cam}); add(new THREE.SphereGeometry(.043,24,14,0,7,Math.PI/2,Math.PI/2),black,0,-.012,0,{parent:cam}); cam.position.set(-.86,H-.016,FZ+.17);scene.add(cam);
  for(let i=0;i<7;i++) add(box(.26,.004,.007),black,.83-.02,H-.002,-.5+i*.02);

  /* ---- 床の水たまりと濡れた足跡 ---- */
  w.wet=new THREE.Group(); const wetM=std({color:0x0b0907,roughness:.03,metalness:.35,transparent:true,opacity:.82,depthWrite:false}); const rr=T.rng(12);
  const blob=(R,n=28,j=.28)=>{ const s=new THREE.Shape(); const ph=[rr()*6,rr()*6,rr()*6]; for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2,q=R*(1+j*(Math.sin(a*2+ph[0])*.5+Math.sin(a*3+ph[1])*.35+Math.sin(a*5+ph[2])*.15)); i?s.lineTo(Math.cos(a)*q,Math.sin(a)*q*.8):s.moveTo(Math.cos(a)*q,Math.sin(a)*q*.8);} return new THREE.ShapeGeometry(s); };
  add(blob(.34,60),wetM,.08,.009,-.35,{rx:-Math.PI/2,parent:w.wet}); for(let i=0;i<12;i++) add(blob(.02+rr()*.05,18),wetM,(rr()-.5)*1.3,.009,-.35+(rr()-.5)*.9,{rx:-Math.PI/2,parent:w.wet});
  scene.add(w.wet);

  /* ======== 廊下 ======== */
  const hAO=T.cornerAO(.12,.45);
  const hw=std({...T.wallpaper(),color:0xc9c4b6,roughness:1,normalScale:new THREE.Vector2(.5,.5)},hallMats), hf=std({...T.vinyl(),roughness:1,metalness:.05},hallMats), hc=std({color:0x8d887c,roughness:.95,aoMap:hAO},hallMats);
  const cm=CZ0-CLEN/2; add(pl(CW,CLEN+.2),hf,0,.004,cm+.1,{rx:-Math.PI/2}); add(pl(CW,CLEN),hc,0,CH,cm,{rx:Math.PI/2}); add(pl(CLEN,CH),hw,-CW/2,CH/2,cm,{ry:Math.PI/2}); add(pl(CLEN,CH),hw,CW/2,CH/2,cm,{ry:-Math.PI/2}); add(pl(CW,CH),hw,0,CH/2,CEND);
  const hd=std({color:0x3c4a4c,roughness:.55,metalness:.35},hallMats), hfm=std({color:0x77756c,roughness:.6,metalness:.3},hallMats), hk=std({color:0xb9b9b0,roughness:.3,metalness:.9},hallMats), hb=std({color:0x35322d,roughness:.8},hallMats);
  for(const s of [-1,1]){ add(box(.1,DTOP+.1,.07),hfm,s*(DHW+.05),DTOP/2+.05,CZ0+.0,{cast:true}); add(box(.012,.1,CLEN),hb,s*(CW/2-.006),.05,cm); add(box(1,CH,.04),hw,s*(DHW+.6),CH/2,CZ0+.02,{cast:true}); } add(box(1.3,.35,.07),hfm,0,DTOP+.2,CZ0,{cast:true});
  // 住戸の玄関（開くと「異変」）
  const unit=(s,z)=>{ const g=new THREE.Group(); g.position.set(s*(CW/2-.01),0,z); g.rotation.y=-s*Math.PI/2; scene.add(g); const a=(ge,m,x,y,zz,o={})=>add(ge,m,x,y,zz,{parent:g,...o});
    a(pl(.86,2.02),new THREE.MeshBasicMaterial({color:0x000000,fog:false}),0,1.01,.004,{recv:false}); for(const t of [-1,1]) a(box(.06,2.08,.05),hfm,t*.46,1.04,.012); a(box(.98,.06,.05),hfm,0,2.07,.012);
    const lf=new THREE.Group(); lf.position.set(-.43,0,.02); g.add(lf); const b=(ge,m,x,y,zz)=>add(ge,m,x,y,zz,{parent:lf,cast:true}); b(box(.86,2.02,.035),hd,.43,1.01,0); b(rbox(.03,.2,.03,.008),hk,.8,1.02,.035); b(box(.06,.05,.02),hk,.79,1.22,.024); b(new THREE.CylinderGeometry(.011,.011,.01,14),hk,.43,1.5,.02).rotation.x=Math.PI/2; b(box(.3,.035,.012),hk,.43,.72,.02);
    a(box(.1,.14,.03),hfm,.62,1.42,.016); a(box(.07,.05,.034),hk,.62,1.45,.018); return lf; };
  unit(-1,-3.1);unit(1,-3.1); w.unitL=unit(-1,-5.0); unit(1,-5.0); unit(-1,-7.0); unit(1,-7.0);
  // 突き当たりの防火扉と階数の壁サイン
  const ez=CEND+.01; add(box(1.0,2.08,.05),hfm,.25,1.04,ez); add(box(.88,2.0,.05),hd,.25,1.0,ez+.012); add(pl(.14,.5),new THREE.MeshBasicMaterial({color:0x10181c}),.48,1.45,ez+.04,{recv:false}); add(rbox(.12,.03,.04,.008),hk,-.1,1.0,ez+.05);
  const FS=T.cv(256,160); const fst=T.tex(FS.c); w.drawSign=t=>{ T.drawFloorSign(FS,t); fst.needsUpdate=true; }; add(pl(.6,.375),new THREE.MeshStandardMaterial({map:fst,roughness:.6,emissive:0xffffff,emissiveMap:fst,emissiveIntensity:.38}),-.86,1.93,ez+.004);
  // 誘導灯
  const EX=T.cv(512,192); const ext=T.tex(EX.c); w.drawExit=r=>{ T.drawExit(EX,r); ext.needsUpdate=true; w.exitLight.color.set(r?0xff2a18:0x35ff9a); };
  w.exitMat=new THREE.MeshBasicMaterial({map:ext,toneMapped:false,color:0xd8d8d8}); add(box(.62,.25,.05),std({color:0xd9d9d2,roughness:.5},hallMats),.74,2.13,-5.2); add(pl(.58,.2175),w.exitMat,.74,2.13,-5.173,{recv:false}); for(const s of [-1,1]) add(box(.012,.16,.012),hfm,.74+s*.22,2.32,-5.2);
  w.exitLight=new THREE.PointLight(0x35ff9a,.5,3.4,1.8); w.exitLight.position.set(.7,2.0,-4.95); scene.add(w.exitLight);
  // 消火器箱
  add(rbox(.2,.55,.14,.01),std({color:0x8f1713,roughness:.45,metalness:.2},hallMats),-CW/2+.07,.5,-4.15,{ry:Math.PI/2,cast:true});
  // 蛍光灯
  w.lamps=[-1.95,-4.4,-7.0].map(z=>{ const g=new THREE.Group(); g.position.set(0,CH-.03,z); scene.add(g); add(box(.2,.05,1.22),std({color:0xcfcdc4,roughness:.5},hallMats),0,0,0,{parent:g}); const m=new THREE.MeshBasicMaterial({color:0xfff1d2,toneMapped:false}); for(const x of [-.05,.05]) add(new THREE.CylinderGeometry(.014,.014,1.16,10),m,x,-.036,0,{rx:Math.PI/2,parent:g,recv:false}); return {g,m,on:1}; });
  w.hall=new THREE.SpotLight(0xffe9c6,0,9,1.25,.8,1.5); w.hall.position.set(0,CH-.1,-1.78);w.hall.target.position.set(0,0,-2.5);w.hall.castShadow=true;w.hall.shadow.mapSize.set(512,512);w.hall.shadow.camera.near=.1;w.hall.shadow.camera.far=8;w.hall.shadow.bias=-.0012;w.hall.shadow.normalBias=.015;w.hall.shadow.radius=9;scene.add(w.hall,w.hall.target);
  w.hall2=new THREE.PointLight(0xffe2b8,0,5.5,1.7);w.hall2.position.set(0,CH-.25,-4.5);scene.add(w.hall2); w.hall3=new THREE.PointLight(0xffdcae,0,5,1.7);w.hall3.position.set(0,CH-.25,-7.1);scene.add(w.hall3);

  /* ---- 実際の空間から環境マップを焼く（金属に本物の部屋が映る） ---- */
  const pm=new THREE.PMREMGenerator(renderer); let envC,envH;
  w.bakeEnv=(hide=[])=>{ const vis=[w.mirror,...hide].filter(Boolean).map(o=>[o,o.visible]); vis.forEach(([o])=>o.visible=false);
    const shot=(y,z)=>{ const rt=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}); const cc=new THREE.CubeCamera(.05,14,rt); cc.position.set(0,y,z); scene.add(cc); cc.update(renderer,scene); scene.remove(cc); const e=pm.fromCubemap(rt.texture); rt.dispose(); return e; };
    const c=shot(1.35,.1),h=shot(1.5,-3.4); cabinMats.forEach(m=>{m.envMap=c.texture;m.needsUpdate=true;}); hallMats.forEach(m=>{m.envMap=h.texture;m.needsUpdate=true;}); envC?.dispose();envH?.dispose();envC=c;envH=h; w.envC=c.texture;w.envH=h.texture; vis.forEach(([o,v])=>o.visible=v); };
  return w;
}
