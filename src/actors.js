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
const corpse=(m,tint,keep)=>{ m.onBeforeCompile=s=>{ s.uniforms.uTint={value:tint}; s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTint;').replace('#include <map_fragment>',`#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,${keep.toFixed(2)})*uTint;`); }; m.customProgramCacheKey=()=>'corpse'+keep; };

const v=new THREE.Vector3(), q=new THREE.Quaternion(), q2=new THREE.Quaternion(), ax=new THREE.Vector3();
export class Actor{
  constructor(src,{layer=0,monster=false,env}={}){
    this.group=new THREE.Group(); this.model=skClone(src.scene); this.model.scale.setScalar(.01); this.group.add(this.model);
    this.bones={}; this.meshes=[]; this.poses=[]; this.base=new Map();
    const mats={}; for(const k of ['body','head']) mats[k]=new THREE.MeshStandardMaterial({...src.tex[k],roughness:1.05,metalness:0,envMap:env,envMapIntensity:.8});
    mats.opacity=new THREE.MeshStandardMaterial({...src.tex.opacity,roughness:.95,alphaTest:.38,side:THREE.DoubleSide,color:0xb8b0a8,envMap:env,envMapIntensity:0}); mats.opacity.alphaToCoverage=true;
    if(monster){ corpse(mats.body,new THREE.Color(.36,.36,.4),.24); corpse(mats.head,new THREE.Color(.52,.55,.6),.12); corpse(mats.opacity,new THREE.Color(.22,.22,.25),.2); mats.head.roughness=.62; mats.body.roughness=.8; }
    this.mats=mats;
    this.model.traverse(o=>{ if(o.isBone) this.bones[o.name.replace('Bip01_','')]=o; if(o.isMesh){ o.material=mats[o.name]||mats.body; o.frustumCulled=false; o.castShadow=true; o.receiveShadow=true; this.meshes.push(o); } });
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
  update(dt){ if(!this.group.visible) return; this.base.forEach((qq,b)=>b.quaternion.copy(qq)); this.base.clear(); this.mixer.update(dt); this.group.updateMatrixWorld(true); for(const p of this.poses) p(this); }
}
const X=new THREE.Vector3(1,0,0),Z=new THREE.Vector3(0,0,1);
const dirOf=(a,base)=>ax2.copy(base).applyQuaternion(a.group.quaternion); const ax2=new THREE.Vector3();

function eyeballs(a,mat,r,push){ for(const b of ['LEye','REye']){ const m=new THREE.Mesh(new THREE.SphereGeometry(r,18,14),mat); const p=a.at(b); p.z+=push; a.attach(b,m,p); (a.eyes=a.eyes||[]).push(m); } }
// 口角を上げて口を開く（笑い）
function grin(a,amt){ const b=a.bones; a.smile=a.smile||Object.fromEntries(['LMouthCorner','RMouthCorner','MJaw','LUpperlip','RUpperlip','MUpperLip','LInnerEyebrow','RInnerEyebrow'].filter(n=>b[n]).map(n=>[n,b[n].position.clone()]));
  const move=(n,x,y,z)=>{ if(!b[n]) return; b[n].position.copy(a.smile[n]); if(!amt) return; a.model.updateMatrixWorld(true); b[n].getWorldPosition(v); const g=a.group; g.worldToLocal(v); v.x+=x*amt;v.y+=y*amt;v.z+=z*amt; g.localToWorld(v); b[n].parent.worldToLocal(v); b[n].position.copy(v); };
  move('LMouthCorner',.017,.013,-.004);move('RMouthCorner',-.017,.013,-.004);move('LUpperlip',.004,.004,0);move('RUpperlip',-.004,.004,0);move('MJaw',0,-.006,0); }
function softBrow(a){ for(const n of ['LInnerEyebrow','RInnerEyebrow']){ const b=a.bones[n]; b.getWorldPosition(v); v.y+=.0045; b.parent.worldToLocal(v); b.position.copy(v); } }

// 目の周りが黒く落ちくぼみ、黒い涙が流れる顔
function hollowFace(map){ const im=map.image,S=1024,c=document.createElement('canvas'); c.width=c.height=S; const x=c.getContext('2d'); x.drawImage(im,0,0,S,S);
  for(const [u,s] of [[.431,1],[.567,-1]]){ const ex=u*S,ey=.281*S; const g=x.createRadialGradient(ex,ey,S*.008,ex,ey,S*.05); g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.5,'rgba(4,2,3,.92)');g.addColorStop(1,'rgba(10,4,6,0)'); x.fillStyle=g;x.beginPath();x.ellipse(ex,ey,S*.052,S*.044,0,0,7);x.fill();
    for(let i=0;i<4;i++){ const dx=(i-1.5)*S*.011; x.lineWidth=S*(.004+.004*((i*7)%3)/2); const l=S*(.07+.035*((i*5)%3)), gg=x.createLinearGradient(0,ey,0,ey+l); gg.addColorStop(0,'rgba(2,1,2,.95)');gg.addColorStop(1,'rgba(6,2,3,0)'); x.strokeStyle=gg;x.beginPath();x.moveTo(ex+dx,ey+S*.012);x.quadraticCurveTo(ex+dx+s*S*.006,ey+l*.5,ex+dx*1.1,ey+l);x.stroke(); } }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t; }

/* 来訪者 */
export function makeVisitor(p,env){ const a=new Actor(p.woman,{env});
  eyeballs(a,new THREE.MeshStandardMaterial({color:0x020202,roughness:.06,metalness:.1,envMap:env}),.0159,.0008); a.eyes.forEach(e=>e.visible=false);
  softBrow(a); a.look={}; a.poses.push(()=>{ if(a.look.neck){ a.turn('Neck',dirOf(a,Z),.45*a.look.neck); a.turn('Head',dirOf(a,Z),.75*a.look.neck); } });
  const hollow=hollowFace(p.woman.tex.head.map), plain=a.mats.head.map;
  a.setLook=l=>{ a.look=l||{}; a.eyes.forEach(e=>e.visible=!!a.look.black); a.mats.head.map=a.look.black?hollow:plain; a.model.scale.setScalar(.01*(a.look.tall?1.2:1)); if(a.look.tall) a.model.scale.x=a.model.scale.z=.0098; grin(a,a.look.grin?1:0); };
  return a; }

/* 鏡の中の自分（鏡のレイヤーだけに存在） */
export function makeSelf(p,env){ const a=new Actor(p.man,{layer:1,env}); eyeballs(a,new THREE.MeshBasicMaterial({color:new THREE.Color(1.7,.02,.012)}),.0181,.0006); a.eyes.forEach(e=>e.visible=false);
  a.setGrin=on=>{ a.eyes.forEach(e=>e.visible=on); grin(a,on?2.3:0); }; return a; }

/* 長い髪（顔に垂れる） */
function hairCurtain(a,env){ const geo=[],N=440; const r=(()=>{let s=9;return()=>{s=(s*16807)%2147483647;return s/2147483647;};})(); const c=a.at('Head'); const pos=[],nor=[],idx=[];
  for(let i=0;i<N;i++){ const ang=(i/N)*Math.PI*2+(r()-.5)*.1, front=Math.cos(ang); if(front>.62&&r()<(front>.86?.9:.6)) continue; // 正面は髪の隙間から顔がのぞく
    const R=.088+r()*.012,len=(front>.25?.2+r()*.2:.42+r()*.26),wd=.0022+r()*.0034,seg=9,sw=(r()-.5)*.05,b0=pos.length/3;
    for(let s=0;s<=seg;s++){ const t=s/seg, drop=t*t*.35+t*.65; const rr=(t<.18?R*Math.sin((t/.18)*Math.PI/2*.92+.12):R*(1+.22*Math.sin(t*2.4)-.12*t)), y=c.y+.155-(t<.18?(1-Math.cos(t/.18*Math.PI/2))*.07:.07+(drop-.14)*len*1.1);
      const a2=ang+sw*t*3, x=c.x+Math.sin(a2)*rr*.92, z=c.z+.02+Math.cos(a2)*rr*1.08, tx=Math.cos(a2),tz=-Math.sin(a2),w=wd*(1-t*.8); pos.push(x-tx*w,y,z-tz*w,x+tx*w,y,z+tz*w); nor.push(Math.sin(a2),.2,Math.cos(a2),Math.sin(a2),.2,Math.cos(a2)); if(s<seg){ const k=b0+s*2; idx.push(k,k+2,k+1,k+1,k+2,k+3); } } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setIndex(idx);
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x08080a,roughness:.42,side:THREE.DoubleSide,envMap:env,envMapIntensity:.6})); m.castShadow=true; m.frustumCulled=false; a.attach('Head',m);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(.094,24,16,0,Math.PI*2,0,Math.PI*.5),m.material); cap.scale.set(.93,.92,1.1); cap.frustumCulled=false; a.attach('Head',cap,new THREE.Vector3(c.x,c.y+.062,c.z+.004)); }

/* 怪異：来訪者が変わり果てた姿 */
export function makeCreature(p,env){ const a=new Actor(p.woman,{monster:true,env}), b=a.bones;
  hairCurtain(a,env); eyeballs(a,new THREE.MeshBasicMaterial({color:new THREE.Color(2.4,.03,.015)}),.0159,.0009);
  // 骨を引き延ばす（腕・指・首）
  const ext=(n,k)=>b[n]&&b[n].position.multiplyScalar(k); for(const s of ['L','R']){ ext(s+'_Forearm',1.34);ext(s+'_Hand',1.42); for(let f=0;f<5;f++){ ext(`${s}_Finger${f}1`,1.7);ext(`${s}_Finger${f}2`,1.8); } } ext('Head',1.5);
  a.reach=0; a.press=0; a.jaw=1; a.twist=0; const t0=performance.now();
  // 走っていても顔だけはこちらを向く（首をかしげたまま）
  a.group.updateMatrixWorld(true); const headQ=b.Head.getWorldQuaternion(new THREE.Quaternion()), tq=new THREE.Quaternion(), tz=new THREE.Quaternion(), tx=new THREE.Quaternion(); a.tilt=.34; a.nod=.06; a.level=.92;
  a.poses.push(()=>{ const t=(performance.now()-t0)/1000, rt=dirOf(a,X).clone(), fw=dirOf(a,Z).clone();
    a.turn('Neck',fw,.1); a.turn('Head',fw,0);
    tz.setFromAxisAngle(Z,a.tilt+.09*Math.sin(t*37)*a.twist+.05*Math.sin(t*61)*a.twist); tx.setFromAxisAngle(X,a.nod); tq.copy(a.group.quaternion).multiply(tz).multiply(tx).multiply(headQ); b.Head.parent.getWorldQuaternion(q); tq.premultiply(q.invert()); b.Head.quaternion.slerp(tq,a.level); b.Head.updateMatrixWorld(true);
    if(b.MJaw) a.turn('MJaw',rt,.62*a.jaw);
    if(a.press>0){ for(const s of ['L','R']){ const k=s==='L'?1:-1, up=b[s+'_UpperArm'],fo=b[s+'_Forearm'],ha=b[s+'_Hand'],fi=b[s+'_Finger2'], bang=Math.max(0,Math.sin(t*9+(k>0?0:1.7)))*.25; aim(a,up,fo,v.copy(fw).multiplyScalar(.45).addScaledVector(rt,.34*k).setY(-.62),a.press); aim(a,fo,ha,v.copy(fw).multiplyScalar(.55+bang).addScaledVector(rt,-.12*k).setY(.95),a.press); aim(a,ha,fi,v.copy(fw).multiplyScalar(.12).addScaledVector(rt,.1*k).setY(1),a.press); } }
    else if(a.reach>0){ for(const s of ['L','R']){ const up=b[s+'_UpperArm'],fo=b[s+'_Forearm'],ha=b[s+'_Hand']; aim(a,up,fo,v.copy(fw).multiplyScalar(1).addScaledVector(rt,(s==='L'?.28:-.28)).setY(.02+.05*Math.sin(t*19+(s==='L'?0:2))),a.reach); aim(a,fo,ha,v.copy(fw).addScaledVector(rt,(s==='L'?-.12:.12)).setY(.16),a.reach); } } });
  return a; }
const p1=new THREE.Vector3(),p2=new THREE.Vector3(),cur=new THREE.Vector3(),want=new THREE.Vector3();
function aim(a,bone,child,dir,w){ bone.updateMatrixWorld(true); bone.getWorldPosition(p1);child.getWorldPosition(p2); cur.subVectors(p2,p1).normalize(); want.copy(dir).normalize(); const full=q2.setFromUnitVectors(cur,want), ang=2*Math.acos(Math.min(1,Math.abs(full.w))); if(ang<1e-4) return; const axis=p1.crossVectors(cur,want).normalize().clone(); a.turn(bone.name.replace('Bip01_',''),axis,ang*w); }
