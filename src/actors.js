/* 人物：来訪者・鏡の中の自分・怪異（Microsoft Rocketbox / MIT を変換したもの） */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

const DIR='/assets/people/';
export async function loadPeople(manager){
  const tl=new THREE.TextureLoader(manager), gl=new GLTFLoader(manager);
  const t=(f,srgb)=>{ const x=tl.load(DIR+f); x.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace; x.anisotropy=8; return x; };
  const person=async n=>{ const g=await gl.loadAsync(DIR+n+'.glb');
    const part=p=>({map:t(`${n}_${p}.jpg`,true),normalMap:t(`${n}_${p}_n.jpg`),roughnessMap:t(`${n}_${p}_r.jpg`)});
    return {scene:g.scene,clips:g.animations,tex:{body:part('body'),head:part('head'),opacity:{map:t(`${n}_hair.jpg`,true),alphaMap:t(`${n}_hair_a.jpg`)}}}; };
  const [woman,man]=await Promise.all([person('woman'),person('man')]); return {woman,man};
}
const NOISE=`float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.1)*.28+n3(p*4.3)*.15+n3(p*9.)*.07;}
float vein(vec3 p){float a=abs(n3(p)-.5),b=abs(n3(p*2.3+7.)-.5);return smoothstep(.045,.0,a)*.8+smoothstep(.035,.0,b)*.5;}`;
const SKIN=`vec3 P=vRest;float ax=abs(P.x);float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
 float mot=fb(P*.42);vec3 skin=mix(vec3(.50,.54,.55),vec3(.30,.33,.37),smoothstep(.35,.7,mot));skin=mix(skin,vec3(.33,.22,.27),smoothstep(.52,.75,fb(P*.8+20.))*.55);
 vec3 col=skin*(.25+lum*1.5);
 float isFace=step(P.y,3.);float vn=vein(P*.55+vec3(0.,mot*2.,0.))*smoothstep(.25,.6,fb(P*.3+3.));col=mix(col,vec3(.07,.05,.11),vn*.6);`;
const FACE=SKIN+`
 float hairM=max(smoothstep(.17,.07,lum),smoothstep(167.6,168.6,P.z+(n3(P*2.)-.5)));float inM=smoothstep(-4.9,-4.2,P.y)*(1.-smoothstep(3.,4.,length(vec2(ax,P.z-154.))))*(1.-smoothstep(2.,4.,P.y));
 vec2 e=vec2(ax-3.,(P.z-161.1)*1.12);float ed=length(e)+(.5-fb(P*1.3))*1.1;float sock=1.-smoothstep(1.25,3.1,ed);float rim=1.-smoothstep(2.,4.4,ed);
 col=mix(col,vec3(.13,.05,.07),rim*.75*isFace);col=mix(col,vec3(.004,.002,.003),sock*isFace);
 float run=smoothstep(.56,.72,n3(vec3(P.x*2.4,0.,P.z*.12+3.)))*smoothstep(1.9,.5,abs(ax-3.))*smoothstep(148.,160.,P.z)*step(P.z,161.);col=mix(col,vec3(.012,.004,.005),run*.92*isFace);
 float md=length(vec2(P.x*.74,(P.z-154.3)*1.35))+(.5-fb(P*1.7))*1.5;float mo=1.-smoothstep(1.4,3.3,md);col=mix(col,vec3(.05,.006,.008),mo*.93*step(P.y,0.));
 float tear=(1.-smoothstep(.10,.42,abs(P.z-154.4-pow(max(ax-2.3,0.),1.35)*.42+(n3(P*3.)-.5)*.35)))*smoothstep(2.1,2.7,ax)*(1.-smoothstep(5.6,6.6,ax))*isFace;col=mix(col,vec3(.035,.002,.004),tear);
 float chin=smoothstep(.38,.6,n3(vec3(P.x*1.7+4.,0.,P.z*.1)))*(1.-smoothstep(1.6,4.2,ax))*smoothstep(136.,142.,P.z)*step(P.z,154.)*isFace;col=mix(col,vec3(.055,.004,.006),chin*.94);
 col=mix(col,vec3(.004),hairM);matteK=hairM;col=mix(col,diffuseColor.rgb*vec3(.30,.22,.13)*lum,inM);wetK=max(max(mo,chin),max(run,tear))*.8+.2*vn;wetK*=1.-inM*.8;diffuseColor.rgb=col;`;
const BODY=`vec3 P=vRest;float ax=abs(P.x);float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));float d=fb(P*.16),g=fb(P*.6+9.);vec3 col;
 if(ax>50.){`+SKIN.replace('vec3 P=vRest;float ax=abs(P.x);float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));','').replace('vec3 col=','col=')+` col=mix(col,vec3(.015,.008,.012),smoothstep(55.5,60.,ax+(g-.5)*3.));wetK=.35*smoothstep(55.,59.,ax);}
 else{ vec3 base=mix(vec3(lum),diffuseColor.rgb,.2);col=base*mix(.42,.1,smoothstep(.3,.62,d));col*=mix(.55,1.,smoothstep(0.,60.,P.z+(d-.5)*60.));
  float bl=smoothstep(.30,.62,fb(vec3(P.x*.2,P.y*.05,P.z*.045)+2.)+.30-ax*.016)*smoothstep(88.,112.,P.z+(g-.5)*26.)*step(P.y,2.);col=mix(col,vec3(.045,.004,.006),bl*.93);wetK=max(bl*.75,.35*smoothstep(.5,.65,d)); }
 diffuseColor.rgb=col;`;
// 上の計算は重いので、読み込み時に一度だけ画像に焼き付ける（毎フレーム計算するとスマホで重い）。透明度の欄に濡れ具合を入れる（0=光らない髪）
const baked=new Map();
function bakeSkin(renderer,geo,map,kind){ const id=map.uuid; if(baked.has(id)) return baked.get(id);
  const S=1024, rt=new THREE.WebGLRenderTarget(S,S,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,anisotropy:8,depthBuffer:false});
  const m=new THREE.ShaderMaterial({uniforms:{map:{value:map},off:{value:new THREE.Vector2()}},side:THREE.DoubleSide,depthTest:false,depthWrite:false,
    vertexShader:'attribute vec3 rest;uniform vec2 off;varying vec3 vRest;varying vec2 vU;void main(){vRest=rest;vU=uv;gl_Position=vec4(uv*2.-1.+off,0.,1.);}',
    fragmentShader:'uniform sampler2D map;varying vec3 vRest;varying vec2 vU;float wetK,matteK;\n'+NOISE+'\nvoid main(){matteK=0.;wetK=0.;vec4 diffuseColor=texture2D(map,vU);'+(kind==='head'?FACE:BODY)+'\ngl_FragColor=vec4(max(diffuseColor.rgb,0.),matteK>.5?0.:.2+.8*clamp(wetK,0.,1.));}'});
  const sc=new THREE.Scene(), mesh=new THREE.Mesh(geo,m), cam=new THREE.Camera(); mesh.frustumCulled=false; sc.add(mesh); const old=renderer.getRenderTarget(), ac=renderer.autoClear; renderer.setRenderTarget(rt); renderer.autoClear=false; renderer.clear();
  for(const r of [6,3,1.5,0]) for(let i=0;i<(r?8:1);i++){ m.uniforms.off.value.set(Math.cos(i*Math.PI/4)*r*2/S,Math.sin(i*Math.PI/4)*r*2/S); renderer.render(sc,cam); }   // 先に縁を広げて描き、継ぎ目を隠す
  renderer.setRenderTarget(old); renderer.autoClear=ac; m.dispose(); baked.set(id,rt.texture); return rt.texture; }
const corpse=(m,tex)=>{ m.map=tex; m.onBeforeCompile=s=>{ s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n float kW=sampledDiffuseColor.a;').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.16,clamp((kW-.2)/.8,0.,1.));').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n material.specularColor*=.07+.93*smoothstep(.04,.2,kW);'); }; m.customProgramCacheKey=()=>'corpse'; };

// 顔の形そのものを変える：落ちくぼんだ眼窩、こけた頬、裂けて長く伸びた顎、骨ばった首
const gauntCache=new Map();
function gaunt(geo){ if(gauntCache.has(geo)) return gauntCache.get(geo); const g=geo.clone(), p=g.attributes.position, sm=(a,b,x)=>{ x=Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x); }, bump=(d,r)=>Math.exp(-d*d/(r*r)); g.setAttribute('rest',p.clone());
  for(let i=0;i<p.count;i++){ let x=p.getX(i),y=p.getY(i),z=p.getZ(i); const s=Math.sign(x)||1,X0=Math.abs(x); if(z<136) continue; const front=1-sm(-1,4,y), x0=x,z0=z;
    y+=front*1.15*bump(Math.hypot(X0-3,(z0-161.2)*1.1),1.9);                     // 眼窩
    y-=front*.35*bump(Math.hypot(X0-3.2,(z0-163.6)*1.5),2);                       // 眉の骨
    const ch=bump(Math.hypot((X0-4.9)*.9,(z0-155.8)*.62),2.5); x-=s*ch*1.15; y+=front*ch*.8; // 頬
    y-=front*.3*bump(Math.hypot(X0-5,(z0-159)*1.4),1.7);                          // 頬骨
    z-=sm(156,149.5,z0)*sm(145.5,150,z0)*front*1.5;                               // 顎を下へ
    if(z0<148){ const k=sm(149,146,z0)*sm(137,141,z0); x*=1-.16*k; y=7+(y-7)*(1-.12*k); }  // 首
    p.setXYZ(i,x,y,z); }
  // 法線は、同じ位置の頂点どうしでならす（継ぎ目を出さない）
  const old=g.attributes.normal.clone(), flat=geo.clone(); flat.computeVertexNormals(); const before=flat.attributes.normal.clone(); g.computeVertexNormals(); const sum=new Map(), key=i=>`${geo.attributes.position.getX(i).toFixed(2)},${geo.attributes.position.getY(i).toFixed(2)},${geo.attributes.position.getZ(i).toFixed(2)}`, n=g.attributes.normal;
  for(const src of [before,n]){ sum.clear(); for(let i=0;i<p.count;i++){ const k=key(i),t=sum.get(k)||[0,0,0]; t[0]+=src.getX(i);t[1]+=src.getY(i);t[2]+=src.getZ(i); sum.set(k,t); } for(let i=0;i<p.count;i++){ const t=sum.get(key(i)),l=Math.hypot(...t)||1; src.setXYZ(i,t[0]/l,t[1]/l,t[2]/l); } }
  for(let i=0;i<p.count;i++){ const a=old.getX(i)+n.getX(i)-before.getX(i),b=old.getY(i)+n.getY(i)-before.getY(i),c=old.getZ(i)+n.getZ(i)-before.getZ(i),l=Math.hypot(a,b,c)||1; n.setXYZ(i,a/l,b/l,c/l); }
  gauntCache.set(geo,g); return g; }
const withRest=geo=>{ if(gauntCache.has(geo)) return gauntCache.get(geo); const g=geo.clone(); g.setAttribute('rest',g.attributes.position); gauntCache.set(geo,g); return g; };

const v=new THREE.Vector3(), q=new THREE.Quaternion(), q2=new THREE.Quaternion(), ax=new THREE.Vector3();
export class Actor{
  constructor(src,{layer=0,monster=false,env}={}){
    this.group=new THREE.Group(); this.model=skClone(src.scene); this.model.scale.setScalar(.01); this.group.add(this.model);
    this.bones={}; this.meshes=[]; this.poses=[]; this.base=new Map();
    const mats={}; for(const k of ['body','head']) mats[k]=new THREE.MeshStandardMaterial({...src.tex[k],roughness:1.05,metalness:0,envMap:env,envMapIntensity:.8});
    mats.opacity=new THREE.MeshStandardMaterial({...src.tex.opacity,roughness:.95,alphaTest:.38,side:THREE.DoubleSide,color:0xb8b0a8,envMap:env,envMapIntensity:0}); mats.opacity.alphaToCoverage=true;
    if(monster){ mats.head.roughness=.7; mats.body.roughness=.85; mats.head.normalScale.set(1.5,1.5); }
    this.mats=mats;
    this.model.traverse(o=>{ if(o.isBone) this.bones[o.name.replace('Bip01_','')]=o; if(o.isMesh){ o.material=mats[o.name]||mats.body; if(monster){ if(o.name==='opacity') o.visible=false; else { const h=o.name==='head'; o.geometry=h?gaunt(o.geometry):withRest(o.geometry); corpse(o.material,bakeSkin(src.renderer,o.geometry,src.tex[h?'head':'body'].map,o.name)); } } o.frustumCulled=false; o.castShadow=true; o.receiveShadow=true; this.meshes.push(o); } });
    this.mixer=new THREE.AnimationMixer(this.model); this.act={}; src.clips.forEach(c=>{ this.act[c.name]=this.mixer.clipAction(c); });
    this.model.updateMatrixWorld(true); this.setLayer(layer); this.play('idle',0); this.mixer.update(.5); this.group.visible=false;
  }
  setLayer(l){ this.layer=l; this.group.traverse(o=>o.layers.set(l)); }
  play(n,fade=.22,speed=1){ const a=this.act[n]; if(!a) return; a.timeScale=speed; if(this.cur===a) return; a.reset().setEffectiveWeight(1).fadeIn(fade||.0001).play(); if(this.cur) this.cur.fadeOut(fade||.0001); this.cur=a; }
  // 骨に物を付ける（位置は初期姿勢のワールド座標・m）
  attach(bone,obj,pos){ if(pos) obj.position.copy(pos); this.group.add(obj); this.group.updateMatrixWorld(true); this.bones[bone].attach(obj); obj.traverse(o=>o.layers.set(this.layer)); return obj; }
  at(bone,out=new THREE.Vector3()){ return this.bones[bone].getWorldPosition(out); }
  // アニメの後に、ワールド軸で骨を回す
  turn(bone,axis,ang){ const b=this.bones[bone]; if(!this.base.has(b)) this.base.set(b,b.quaternion.clone()); b.parent.getWorldQuaternion(q); ax.copy(axis).applyQuaternion(q.invert()).normalize(); b.quaternion.premultiply(q2.setFromAxisAngle(ax,ang)); b.updateMatrixWorld(true); }
  update(dt){ if(!this.group.visible) return; this.base.forEach((qq,b)=>b.quaternion.copy(qq)); this.base.clear(); this.mixer.update(dt); this.group.updateMatrixWorld(true); for(const p of this.poses) p(this); this.hair?.(dt); }
}
const X=new THREE.Vector3(1,0,0),Z=new THREE.Vector3(0,0,1);
const dirOf=(a,base)=>ax2.copy(base).applyQuaternion(a.group.quaternion); const ax2=new THREE.Vector3();

function eyeballs(a,mat,r,push){ for(const b of ['LEye','REye']){ const m=new THREE.Mesh(new THREE.SphereGeometry(r,18,14),mat); const p=a.at(b); p.z+=push; a.attach(b,m,p); (a.eyes=a.eyes||[]).push(m); } }
// 口角を上げて口を開く（笑い）
function grin(a,amt){ const b=a.bones; a.smile=a.smile||Object.fromEntries(['LMouthCorner','RMouthCorner','MJaw','LUpperlip','RUpperlip','MUpperLip','LInnerEyebrow','RInnerEyebrow'].filter(n=>b[n]).map(n=>[n,b[n].position.clone()]));
  const move=(n,x,y,z)=>{ if(!b[n]) return; b[n].position.copy(a.smile[n]); if(!amt) return; a.model.updateMatrixWorld(true); b[n].getWorldPosition(v); const g=a.group; g.worldToLocal(v); v.x+=x*amt;v.y+=y*amt;v.z+=z*amt; g.localToWorld(v); b[n].parent.worldToLocal(v); b[n].position.copy(v); };
  move('LMouthCorner',.017,.013,-.004);move('RMouthCorner',-.017,.013,-.004);move('LUpperlip',.004,.004,0);move('RUpperlip',-.004,.004,0);move('MJaw',0,-.006,0); }
function softBrow(a){ for(const n of ['LInnerEyebrow','RInnerEyebrow']){ const b=a.bones[n]; b.getWorldPosition(v); v.y+=.0045; b.parent.worldToLocal(v); b.position.copy(v); } }

// 笑いの強さを毎フレーム変えるためのもの。顔を向けた先でも崩れないよう、骨ごとの移動量を先に測っておく
function prepSmile(a){ grin(a,1); const d={}; for(const n in a.smile) d[n]=a.bones[n].position.clone().sub(a.smile[n]); grin(a,0); a.smileTo=k=>{ for(const n in d) a.bones[n].position.copy(a.smile[n]).addScaledVector(d[n],k); }; }

// 目の周りが黒く落ちくぼみ、黒い涙が流れる顔
function hollowFace(map){ const im=map.image,S=1024,c=document.createElement('canvas'); c.width=c.height=S; const x=c.getContext('2d'); x.drawImage(im,0,0,S,S);
  for(const [u,s] of [[.431,1],[.567,-1]]){ const ex=u*S,ey=.281*S; const g=x.createRadialGradient(ex,ey,S*.008,ex,ey,S*.05); g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.5,'rgba(4,2,3,.92)');g.addColorStop(1,'rgba(10,4,6,0)'); x.fillStyle=g;x.beginPath();x.ellipse(ex,ey,S*.052,S*.044,0,0,7);x.fill();
    for(let i=0;i<4;i++){ const dx=(i-1.5)*S*.011; x.lineWidth=S*(.004+.004*((i*7)%3)/2); const l=S*(.07+.035*((i*5)%3)), gg=x.createLinearGradient(0,ey,0,ey+l); gg.addColorStop(0,'rgba(2,1,2,.95)');gg.addColorStop(1,'rgba(6,2,3,0)'); x.strokeStyle=gg;x.beginPath();x.moveTo(ex+dx,ey+S*.012);x.quadraticCurveTo(ex+dx+s*S*.006,ey+l*.5,ex+dx*1.1,ey+l);x.stroke(); } }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t; }

/* 来訪者 */
export function makeVisitor(p,env){ const a=new Actor(p.woman,{env});
  eyeballs(a,new THREE.MeshStandardMaterial({color:0x020202,roughness:.06,metalness:.1,envMap:env}),.0159,.0008); a.eyes.forEach(e=>e.visible=false);
  softBrow(a); prepSmile(a); a.look={}; a.headYaw=a.headTilt=a.gape=0; const Y=new THREE.Vector3(0,1,0); a.poses.push(()=>{ if(a.headYaw){ a.turn('Spine2',Y,.15*a.headYaw); a.turn('Neck',Y,.3*a.headYaw); a.turn('Head',Y,.55*a.headYaw); } if(a.headTilt) a.turn('Head',dirOf(a,Z),a.headTilt); if(a.gape) a.turn('MJaw',dirOf(a,X).clone(),a.gape); if(a.look.neck){ a.turn('Neck',dirOf(a,Z),.45*a.look.neck); a.turn('Head',dirOf(a,Z),.75*a.look.neck); } });
  const hollow=hollowFace(p.woman.tex.head.map), plain=a.mats.head.map;
  a.setLook=l=>{ a.look=l||{}; a.headYaw=a.headTilt=a.gape=0; a.eyes.forEach(e=>e.visible=!!a.look.black); a.mats.head.map=a.look.black?hollow:plain; a.model.scale.setScalar(.01*(a.look.tall?1.2:1)); if(a.look.tall) a.model.scale.x=a.model.scale.z=.0098; grin(a,a.look.grin?1:0); };
  a.setBlack=on=>{ a.look.black=on; a.eyes.forEach(e=>e.visible=on); a.mats.head.map=on?hollow:plain; };
  return a; }

/* 鏡の中の自分（鏡のレイヤーだけに存在） */
export function makeSelf(p,env){ const a=new Actor(p.man,{layer:1,env}); eyeballs(a,new THREE.MeshBasicMaterial({color:new THREE.Color(1.7,.02,.012)}),.0181,.0006); a.eyes.forEach(e=>e.visible=false);
  a.setGrin=on=>{ a.eyes.forEach(e=>e.visible=on); grin(a,on?2.3:0); }; return a; }

/* 濡れて束になった長い髪。頭がどう傾いても、重力で真下に垂れる */
const rnd=seed=>{ let s=seed; return ()=>{ s=(s*16807)%2147483647; return s/2147483647; }; };
let hairTex; function strands(){ if(hairTex) return hairTex; const r=rnd(21),W=1024,H=1024,c=document.createElement('canvas'); c.width=W;c.height=H; const x=c.getContext('2d'); x.clearRect(0,0,W,H);
  for(let k=0;k<4;k++) for(let i=0;i<64;i++){ const cx=(k+.5)*W/4, g=(r()+r()+r()-1.5)/1.5, x0=cx+g*W*.105, cl=cx+g*W*.105*(.25+r()*.5)+(r()-.5)*W*.02, end=H*(.62+r()*.38), l=9+r()*22; x.strokeStyle=`rgb(${l},${l*.95},${l*.98})`; x.lineWidth=1.1+r()*2.4; x.beginPath(); x.moveTo(x0,0); x.bezierCurveTo(x0+(r()-.5)*W*.03,H*.35,cl+(r()-.5)*W*.05,H*.6,cl,end); x.stroke(); }
  hairTex=new THREE.CanvasTexture(c); hairTex.colorSpace=THREE.SRGBColorSpace; hairTex.anisotropy=8; return hairTex; }
function hairCurtain(a,env){ const r=rnd(9), c=a.at('Head'), pos=[],nor=[],uv=[],root=[],tt=[],idx=[], cy=c.y+.104, cz=c.z+.008;   // 頭の中心
  const N=270; for(let i=0;i<N;i++){ const ang=(i/N)*Math.PI*2+(r()-.5)*.12, front=Math.cos(ang), side=Math.sin(ang); let keep=1; if(front>.45) keep=front>.8?.2:.5; if(r()>keep) continue;
    const layer=r()*.012, R=[.1+layer,.118+layer], len=front>.35?.30+r()*.24:.44+r()*.28, wd=(front>.45?.0075:.019)*(.7+r()*.7), seg=14, lane=Math.floor(r()*4), b0=pos.length/3, part=.02*(r()-.5), fan=r()*.6+.2;
    let sx=0,sy=0,sz=0; const SK=5; for(let s=0;s<=seg;s++){ const onSkull=s<=SK, k=onSkull?s/SK:1, th=k*1.62+.05; // 分け目から頭の丸みに沿い、そこから垂れる
      let x=c.x+part*(1-k)+side*R[0]*Math.sin(th), z=cz+front*R[1]*Math.sin(th)+(front>0?.006*k:0), y=cy+.113*Math.cos(th)+layer;
      if(onSkull){ sx=x;sy=y;sz=z; } else { const q=(s-SK)/(seg-SK); y=sy-q*len; x=sx+side*.012*fan*q; z=sz+front*.012*fan*q; }
      const t=onSkull?0:(s-SK)/(seg-SK), w=wd*(onSkull?.55+.45*k:1)*(1-t*.25), tx=Math.cos(ang),tz=-Math.sin(ang);
      for(const e of [-1,1]){ pos.push(x+tx*w*e,y,z+tz*w*e); nor.push(side*.9+tx*e*.35,onSkull?Math.cos(th)+.15:.1,front*.9+tz*e*.35); uv.push((lane+.5+e*.5)/4,1-(onSkull?k*.18:.18+t*.82)); root.push(sx+tx*w*e,onSkull?y:sy,sz+tz*w*e); tt.push(t); }
      if(s<seg){ const k2=b0+s*2; idx.push(k2,k2+2,k2+1,k2+1,k2+2,k2+3); } } }
  const g=new THREE.BufferGeometry(); for(const [n,v,k] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['root',root,3],['hang',tt,1]]) g.setAttribute(n,new THREE.Float32BufferAttribute(v,k)); g.setIndex(idx);
  const mat=new THREE.MeshPhysicalMaterial({map:strands(),alphaTest:.3,specularIntensity:.07,roughness:.46,side:THREE.DoubleSide,envMap:env,envMapIntensity:.5}); mat.alphaToCoverage=true; const u={uDown:{value:new THREE.Vector3(0,-1,0)},uSway:{value:new THREE.Vector3()}};
  mat.onBeforeCompile=s=>{ Object.assign(s.uniforms,u); s.vertexShader='attribute vec3 root;attribute float hang;uniform vec3 uDown,uSway;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   if(hang>0.){ vec3 o=position-root; float L=length(o); vec3 d=normalize(mix(normalize(o),uDown,smoothstep(0.,.5,hang)*.97)); vec3 side=o-dot(o,uDown)*uDown; transformed=root+d*L+side*.25+uSway*hang*hang; }`); }; mat.customProgramCacheKey=()=>'hair';
  const m=new THREE.Mesh(g,mat); m.frustumCulled=false; a.attach('Head',m);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(1,28,18,0,Math.PI*2,0,Math.PI*.56),new THREE.MeshStandardMaterial({color:0x050506,roughness:.5,envMap:env,envMapIntensity:.3})); cap.scale.set(.0815,.107,.1035); cap.rotation.x=-.28; cap.frustumCulled=false; a.attach('Head',cap,new THREE.Vector3(c.x,cy,cz-.004));
  const last=new THREE.Vector3(),cur=new THREE.Vector3(),vel=new THREE.Vector3(),sw=new THREE.Vector3(),iq=new THREE.Quaternion(); let first=true;
  a.hair=dt=>{ m.updateWorldMatrix(true,false); m.matrixWorld.decompose(cur,iq,sw); a.at('Head',cur); if(first||cur.distanceTo(last)>.6){ last.copy(cur); first=false; } vel.lerp(sw.subVectors(last,cur).multiplyScalar(1/Math.max(dt,.004)),.18); last.copy(cur); iq.invert(); u.uDown.value.set(0,-1,0).applyQuaternion(iq); const t=performance.now()/1000; u.uSway.value.copy(vel).multiplyScalar(.075).clampLength(0,.22); u.uSway.value.x+=Math.sin(t*1.7)*.008; u.uSway.value.applyQuaternion(iq); }; }

/* 白く濁り、針の先ほどの瞳だけが残った目 */
let deadEye; function deadEyeMat(env){ if(deadEye) return deadEye; const r=rnd(5),c=document.createElement('canvas'); c.width=512;c.height=256; const x=c.getContext('2d'); x.fillStyle='#b9b6a6';x.fillRect(0,0,512,256); const px=128,py=128;
  for(let i=0;i<70;i++){ const an=r()*6.28,d0=78+r()*30; let a=px+Math.cos(an)*d0,b=py+Math.sin(an)*d0; x.strokeStyle=`rgba(${110+r()*50},20,18,${.25+r()*.5})`; x.lineWidth=.6+r()*1.5; x.beginPath(); x.moveTo(a,b); for(let k=0;k<7;k++){ a+=(px-a)*.09+(r()-.5)*9; b+=(py-b)*.09+(r()-.5)*9; x.lineTo(a,b); } x.stroke(); }
  let g=x.createRadialGradient(px,py,3,px,py,34); g.addColorStop(0,'#8f948c');g.addColorStop(.75,'#a5a89d');g.addColorStop(.92,'#6d716b');g.addColorStop(1,'rgba(150,150,138,0)'); x.fillStyle=g;x.beginPath();x.arc(px,py,34,0,7);x.fill(); x.fillStyle='#020202';x.beginPath();x.arc(px,py,7.5,0,7);x.fill();
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return deadEye=new THREE.MeshStandardMaterial({map:t,roughness:.08,envMap:env,envMapIntensity:.7,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.07,color:0xa8a49a}); }

/* 怪異：来訪者が変わり果てた姿 */
export function makeCreature(p,env){ const a=new Actor(p.woman,{monster:true,env}), b=a.bones;
  hairCurtain(a,env); eyeballs(a,deadEyeMat(env),.0122,-.0035);
  // 骨を引き延ばす（腕・指・首）
  const ext=(n,k)=>b[n]&&b[n].position.multiplyScalar(k); for(const s of ['L','R']){ ext(s+'_Forearm',1.34);ext(s+'_Hand',1.42); for(let f=0;f<5;f++){ ext(`${s}_Finger${f}1`,1.7);ext(`${s}_Finger${f}2`,1.8); } } ext('Head',1.5);
  a.reach=0; a.press=0; a.jaw=1; a.twist=0; const t0=performance.now();
  // 走っていても顔だけはこちらを向く（首をかしげたまま）
  a.group.updateMatrixWorld(true); const headQ=b.Head.getWorldQuaternion(new THREE.Quaternion()), tq=new THREE.Quaternion(), tz=new THREE.Quaternion(), tx=new THREE.Quaternion(); a.tilt=.34; a.nod=.06; a.level=.92;
  a.poses.push(()=>{ const t=(performance.now()-t0)/1000, rt=dirOf(a,X).clone(), fw=dirOf(a,Z).clone();
    a.turn('Neck',fw,.1); a.turn('Head',fw,0);
    tz.setFromAxisAngle(Z,a.tilt+.09*Math.sin(t*37)*a.twist+.05*Math.sin(t*61)*a.twist); tx.setFromAxisAngle(X,a.nod); tq.copy(a.group.quaternion).multiply(tz).multiply(tx).multiply(headQ); b.Head.parent.getWorldQuaternion(q); tq.premultiply(q.invert()); b.Head.quaternion.slerp(tq,a.level); b.Head.updateMatrixWorld(true);
    if(b.MJaw) a.turn('MJaw',rt,.62*a.jaw);
    if(a.press>0){ for(const s of ['L','R']){ const k=s==='L'?1:-1, up=b[s+'_UpperArm'],fo=b[s+'_Forearm'],ha=b[s+'_Hand'],fi=b[s+'_Finger2'], bang=Math.max(0,Math.sin(t*9+(k>0?0:1.7)))*.25; aim(a,up,fo,v.copy(fw).multiplyScalar(.5).addScaledVector(rt,.1*k).setY(-.8),a.press); aim(a,fo,ha,v.copy(fw).multiplyScalar(.3+bang*.4).addScaledVector(rt,-.4*k).setY(k>0?.95:.6),a.press); aim(a,ha,fi,v.copy(fw).multiplyScalar(.12).addScaledVector(rt,.1*k).setY(1),a.press); } }
    else if(a.reach>0){ for(const s of ['L','R']){ const up=b[s+'_UpperArm'],fo=b[s+'_Forearm'],ha=b[s+'_Hand']; aim(a,up,fo,v.copy(fw).multiplyScalar(1).addScaledVector(rt,(s==='L'?.28:-.28)).setY(.02+.05*Math.sin(t*19+(s==='L'?0:2))),a.reach); aim(a,fo,ha,v.copy(fw).addScaledVector(rt,(s==='L'?-.12:.12)).setY(.16),a.reach); } } });
  return a; }
const p1=new THREE.Vector3(),p2=new THREE.Vector3(),cur=new THREE.Vector3(),want=new THREE.Vector3();
function aim(a,bone,child,dir,w){ bone.updateMatrixWorld(true); bone.getWorldPosition(p1);child.getWorldPosition(p2); cur.subVectors(p2,p1).normalize(); want.copy(dir).normalize(); const full=q2.setFromUnitVectors(cur,want), ang=2*Math.acos(Math.min(1,Math.abs(full.w))); if(ang<1e-4) return; const axis=p1.crossVectors(cur,want).normalize().clone(); a.turn(bone.name.replace('Bip01_',''),axis,ang*w); }
