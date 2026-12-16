import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as A from './audio.js';
import { buildWorld, H } from './world.js';
import { loadPeople, makeVisitor, makeSelf, makeCreature } from './actors.js';
import { ROOM0, ANOMALIES } from './anomalies.js';

const $=id=>document.getElementById(id);
const clamp=THREE.MathUtils.clamp, lerp=THREE.MathUtils.lerp; let vt=0,ts=1; const now=()=>vt;   // 演出用の時計（処理落ちしても飛ばない）
const ease=t=>t*t*(3-2*t);
const TARGET=8, RATE=.7;                       // 目標階・異変の出現率（70%）
const EYE=1.5, CAMZ=.55;
const floorName=f=>f===0?'B1':f+'F';
const state={floor:0,anomalyActive:false,anomaly:null,locked:true,playing:false};
let deaths=0;                                  // クリアまでのゲームオーバー回数（リトライをまたいで積算）
const room={...ROOM0}; let panelFloor='B1';

/* ============ 描画の準備 ============ */
const sceneEl=$('scene'), touch=matchMedia('(pointer:coarse)').matches;
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=.95;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
sceneEl.prepend(renderer.domElement);
let dpr=Math.min(devicePixelRatio||1,touch?1.75:2);

const scene=new THREE.Scene(); scene.background=new THREE.Color(0x050505); scene.fog=new THREE.Fog(0x060605,3.5,12.5);
const pm=new THREE.PMREMGenerator(renderer); scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture; scene.environmentIntensity=.12;
const camera=new THREE.PerspectiveCamera(72,1,.03,40); camera.rotation.order='YXZ'; camera.position.set(0,EYE,CAMZ);
const w=buildWorld(scene,renderer);

const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:touch?2:4}));
composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.28,.5,1); composer.addPass(bloom); composer.addPass(new OutputPass());
// 仕上げ：フィルム粒子・周辺減光・わずかな色ずれ・色調
const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},uT:{value:0},uFear:{value:0},uAsp:{value:1}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform float uT,uFear,uAsp;varying vec2 vUv;
  float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
  void main(){vec2 d=vUv-.5;float r=dot(d*vec2(min(uAsp,1.),min(1./uAsp,1.)),d*vec2(min(uAsp,1.),min(1./uAsp,1.)));vec2 o=d*r*(.006+uFear*.07);
  vec3 c=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);
  float l=dot(c,vec3(.299,.587,.114));c=mix(c,vec3(l),.08+uFear*.45);c=mix(c*vec3(.93,1.,1.02),c*vec3(1.03,1.,.95),smoothstep(0.,.6,l));
  c=mix(c,c*vec3(1.2,.72,.7),uFear*.7);c*=1.-smoothstep(.1,.5,r)*(.62+uFear*.3);
  c+=(h(vUv*vec2(913.,727.)+fract(uT)*17.)-.5)*(.035+uFear*.07)*(1.-l*.6);gl_FragColor=vec4(c,1.);}`}); composer.addPass(grade);

let needResize=false;
function resize(){
  needResize=false;
  const W=sceneEl.clientWidth,Hh=sceneEl.clientHeight; if(!W||!Hh) return; const a=W/Hh;
  renderer.setPixelRatio(dpr);composer.setPixelRatio(dpr);renderer.setSize(W,Hh);composer.setSize(W,Hh); grade.uniforms.uAsp.value=a;
  // 正面を向いたとき、かごの正面が横に収まる視野角（縦長でも適応）
  const t=THREE.MathUtils.degToRad(80); camera.aspect=a; camera.fov=clamp(THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(t/2)/a)),60,90); camera.updateProjectionMatrix();
}
addEventListener('resize',()=>{needResize=true;}); resize();

/* ============ 人物 ============ */
let visitor,self,selfExtra,creature,farMan;
const V=(x,z)=>new THREE.Vector3(x,0,z);
const ENTER=V(-1.15,-2.1), WAIT=V(0,-2.05), ABOARD=V(-.6,-.12), OUT1=V(.15,-1.75), OUT2=V(1.2,-2.2);
let vis={phase:'hidden',t:0};
const faceLight=new THREE.PointLight(0xcfe0ff,0,1.05,1.4); scene.add(faceLight);   // 迫る顔を下から照らす
const selfLight=new THREE.PointLight(0xffecd4,.5,2.6,1.6); selfLight.layers.set(1); scene.add(selfLight);

function setupPeople(p){
  p.woman.renderer=renderer;
  visitor=makeVisitor(p,w.envH); self=makeSelf(p,w.envC); creature=makeCreature(p,w.envH); selfExtra=makeCreature(p,w.envC); farMan=makeCreature(p,w.envH); farMan.eyes.forEach(e=>{ e.scale.multiplyScalar(1.3); e.material=e.material.clone(); e.material.emissiveIntensity=1.5; });   // 暗がりに目だけが浮かぶ
  for(const a of [visitor,self,creature,selfExtra,farMan]) scene.add(a.group);
  self.group.position.set(0,0,CAMZ); self.group.visible=true;
  selfExtra.setLayer(1); selfExtra.group.position.set(.5,0,.02); selfExtra.jaw=.25;
  farMan.group.position.set(-.6,0,-5.35); farMan.jaw=.2;
}

/* ============ 部屋の状態 → 見た目 ============ */
const LIGHT={normal:[0xffedd0,0xffffff],red:[0xff3a22,0xff3a20],blue:[0x7fb2ff,0xa8c8ff],flicker:[0xffedd0,0xffffff]};
function applyRoom(){
  w.setPanel(room,blinkOn); w.drawPos(room.poster); w.drawAd(room.adEvil); w.drawCap(room.people,room.kg); drawFloor();
  const [c,e]=LIGHT[room.light]; w.rect.color.set(c);w.spot.color.set(c);w.panelLight.material.emissive.set(e);w.amb.color.set(c);
  w.wet.visible=room.wet; w.railR.visible=!room.railGone; w.hands.visible=room.hands; w.drawExit(room.exitRed); w.unitL.rotation.y=room.unitOpen?-1.15:0;
  if(self){ self.group.visible=room.self; self.setGrin(room.selfGrin); selfExtra.group.visible=room.selfExtra; farMan.group.visible=room.far; }
}
function drawFloor(){
  w.drawInd((room.indDown?'↓':'↑')+(room.indBad?'13':panelFloor));
  const real=state.floor; w.drawSign(floorName(room.signWrong?(real>=5?real-4:real+3):real));
}

/* ============ 視点 ============ */
let yaw=0,pitch=0,yawV=0,pitchV=0,drag=false,lx=0,ly=0,looked=false;
const keys={}, seized=()=>fx==='attack'||fx==='turned';   // 視点を奪われている間
const hideHint=()=>{ if(!looked){ looked=true; $('lookhint').classList.add('off'); } };
sceneEl.addEventListener('pointerdown',e=>{ if(e.target.closest('button'))return; drag=true;lx=e.clientX;ly=e.clientY; });
addEventListener('pointerup',()=>drag=false); addEventListener('pointercancel',()=>drag=false);
addEventListener('pointermove',e=>{ if(!drag||seized()||!state.playing) return;
  const dx=(e.clientX-lx)*.005,dy=(e.clientY-ly)*.005; yaw+=dx; pitch=clamp(pitch+dy,-.75,.62); yawV=dx;pitchV=dy; lx=e.clientX;ly=e.clientY;hideHint(); });
addEventListener('keydown',e=>{ const k=e.key.toLowerCase(); if(['arrowleft','arrowright','arrowup','arrowdown',' '].includes(k))e.preventDefault(); if(e.repeat) return; keys[k]=true;
  if(state.playing){ if(k==='z'||k==='o')judge(true); if(k==='x'||k==='c')judge(false); }
  if(k==='enter'&&document.activeElement?.tagName!=='BUTTON'){ if(!$('startScreen').hidden) $('btnStart').click(); else if(!$('overlay').hidden) $('btnRetry').click(); } });
addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; }); addEventListener('blur',()=>{ for(const k in keys)keys[k]=false; drag=false; });
function look(dt){
  if(seized()||!state.playing) return; const s=1.9*dt; let m=false;
  if(keys.arrowleft||keys.a){yaw+=s;m=true;} if(keys.arrowright||keys.d){yaw-=s;m=true;} if(keys.arrowup||keys.w){pitch+=s;m=true;} if(keys.arrowdown||keys.s){pitch-=s;m=true;}
  if(!drag){ yaw+=yawV;pitch+=pitchV; const f=Math.pow(.0012,dt); yawV*=f;pitchV*=f; } pitch=clamp(pitch,-.75,.62); if(m)hideHint();
}

/* ============ ループ ============ */
let fx=null,fxT=0,fxDone=false, door=0,doorV=0,doorTarget=0, level=1,levelT=1, moving=0,movingT=0, blinkOn=false,blinkT=0, shake=0, shaftY=0, mode='title', hallDim=1;
let slide=null; const RIDE=2100;   // slide=扉の動き、RIDE=1階ぶんの走行時間(ミリ秒)
let zapOn=false,zapT=0,dripT=0,dawn=0,dawnV=0;
const clock=new THREE.Clock(); let acc=0,frames=0;
const fl=(t,s)=>Math.sin(t*s)+Math.sin(t*s*1.73+1.3)+Math.sin(t*s*2.91+.7);
function animate(){
  const raw=clock.getDelta(), dt=Math.min(raw,.05)*ts; vt+=dt; const t=now();
  if(needResize) resize();   // 大きさの変更は画面を消すので、必ず描画の直前に行う（後に行うと一瞬真っ黒になる）
  look(dt);
  // 扉（開き終わりで減速する動き）
  if(fx){ door+=(doorTarget-door)*(1-Math.exp(-dt*(doorTarget?4.2:fx==='taken'?1.7:3.6))); if(Math.abs(doorTarget-door)<.002) door=doorTarget; slide=null; }
  else if(slide){ slide.t=Math.min(1,slide.t+dt/slide.d); const k=slide.t; door=lerp(slide.a,slide.b,k*k*k*(k*(k*6-15)+10)); if(k>=1) slide=null; }   // 重い扉：ゆっくり動き出し、静かに止まる
  const jolt=shake>0?(Math.random()-.5)*.016*shake:0; shake=Math.max(0,shake-dt*2.6);
  w.doorL.position.x=-.25-door*.505+jolt; w.doorR.position.x=.25+door*.505-jolt; w.doorL.position.z=w.doorR.position.z=-1.262+Math.abs(jolt)*.8;
  // 昇降路
  moving+=(movingT-moving)*(1-Math.exp(-dt*3)); if(movingT||shaftY>-6.9){ if(movingT) w.shaftMat.map.offset.y+=dt*moving*1.5; }
  shaftY=movingT?0:Math.max(-7,shaftY-dt*7.5); w.shaft.position.y=shaftY; w.shaft.visible=shaftY>-6.9; ['normalMap','roughnessMap'].forEach(k=>w.shaftMat[k].offset.copy(w.shaftMat.map.offset));
  // 照明
  level+=(levelT-level)*(1-Math.exp(-dt*5)); let L=level, HL=hallDim;
  if(room.light==='flicker'){ const d=fl(t,9)>1.15||fl(t,23)>1.9; L*=d?.08:(.92+.08*Math.random()); }
  if(mode==='title'){ L*=fl(t,3.1)>2.05?.25:1; HL*=fl(t,2.3)>1.5?.1:.75; }
  if(fx){ const e=t-fxT; if(fx==='turned'){ if(e>TURN.dark&&e<TURN.lunge) L=0; else if(e>=TURN.lunge) L*=fl(t,21)>.9?.3:1.1; else if(e>TURN.split) L*=fl(t,24)>.5?.12:.95; else L*=e<.7?(fl(t,13)>.4?.1:1):(fl(t,7)>1.9?.35:1); }
    if(fx==='attack'){ if(e>DARK[0]&&e<DARK[1]){ L=0;HL=0; } else if(e<DARK[0]){ L*=fl(t,15)>.9?.35:.8; HL*=fl(t,19)>.7?.25:1; } else { L*=fl(t,21)>.9?.25:.75; HL*=.05; } } if(fx==='blocked'){ L*=fl(t,15)>1.1?.4:1; HL*=e>1.72?0:fl(t,13)>.9?.35:1.25; } if(fx==='taken'){ L*=fl(t,14)>1.4?.5:1; HL*=e>.95?Math.max(.0,1-(e-.95)*1.2):(fl(t,16)>.8?.3:1.2); } }
  const red=room.light==='red'?.85:1; w.rect.intensity=4.6*L*red;w.spot.intensity=7*L*red;w.panelLight.material.emissiveIntensity=1.35*L;w.amb.intensity=.34*L;
  const op=clamp(door*1.6,0,1)*.75+.25, see=shaftY<-2?1:0; dawnV+=(dawn-dawnV)*(1-Math.exp(-dt*1.6)); const dw=dawnV*clamp(door,0,1); renderer.toneMappingExposure=.95+dw*.5; w.hall.intensity=(9+dw*26)*HL*op*see; w.hall2.intensity=(2.2+dw*24)*HL*see; w.hall3.intensity=(1.5+dw*70)*HL*see; w.lamps.forEach((l,i)=>l.m.color.setRGB(1.9*HL+.02,1.75*HL+.02,1.45*HL+.015)); w.exitMat.color.setScalar(.9); w.spill.intensity=(fx==='blocked'?(t-fxT>1.72?0:1.7):1.15*op)*L*see; w.spill.color.copy(w.rect.color); w.exitLight.intensity=.75*see;
  if(room.emgAlert&&t-blinkT>.42){ blinkOn=!blinkOn;blinkT=t;w.setPanel(room,blinkOn); }
  if(room.light==='flicker'&&state.playing){ const d=L<level*.5; if(d&&!zapOn&&t-zapT>.11){ A.vary('zap',3,{vol:2.4}); zapT=t; } zapOn=d; }
  if(room.wet&&state.arrived&&!fx&&t>dripT){ A.vary('drip',3,{vol:1.5,pan:Math.sin(yaw)*.5}); dripT=t+1.2+Math.random()*1.7; }
  A.ambience(mode==='title'?.4:door,moving,see);
  // 人物
  stepVisitor(t); stepFx(t,dt);
  if(self){ self.group.rotation.y=yaw+Math.PI; self.group.rotation.z=0; if(room.selfTilt){ self.group.rotation.z=room.selfTilt; }
    selfLight.position.set(-Math.sin(yaw)*.55,1.62,CAMZ-Math.cos(yaw)*.55); selfExtra.group.rotation.y=0; for(const a of [visitor,self,creature,selfExtra,farMan]) a.update(dt); footsteps(); }
  faceLight.intensity=0; if(creature&&(fx==='attack'||fx==='blocked')&&creature.group.visible){ creature.at('Head',eyeP); faceLight.position.set(fx==='attack'?eyeP.x*.6:eyeP.x-.05,eyeP.y-(fx==='attack'?.22:.06),fx==='attack'?eyeP.z+.3:eyeP.z+.36); faceLight.intensity=fx==='attack'?(t-fxT>DARK[1]?.34:0):.42*clamp((t-fxT-.5)*3,0,1)*(fl(t,18)>1?.35:1); }
  if(fx==='turned'&&creature){ const e=t-fxT, l=e>=TURN.lunge, q=l?creature:visitor; q.at('Head',eyeP); const s=l?.3:.34; faceLight.position.set(eyeP.x+Math.sin(SIDE)*s,eyeP.y-(l?.22:.2),eyeP.z+Math.cos(SIDE)*s); faceLight.intensity=l?.34:e>TURN.dark?0:.1*clamp((e-TURN.smile)/.8,0,1); }
  // カメラ（呼吸と走行の微振動）
  const vib=moving*.0016; let cx=0,cy=EYE+Math.sin(t*1.25)*.004+Math.sin(t*61)*vib,rz=Math.sin(t*.7)*.0016;
  if(mode==='title'){ camera.rotation.set(.01+Math.sin(t*.31)*.012,Math.sin(t*.23)*.03+(camera.aspect>1?.36:.17),0); /* 扉を右に寄せて題字の場所を空ける */ camera.position.set(0,EYE,CAMZ+.12); }
  else if(!seized()){ camera.position.set(cx+Math.sin(t*53)*vib,cy,CAMZ); camera.rotation.set(pitch+Math.sin(t*1.1)*.0022,yaw,rz+(shake>0?(Math.random()-.5)*.02*shake:0)); }
  grade.uniforms.uT.value=t%10; const fear=fx==='turned'?(t-fxT>TURN.lunge?.8:t-fxT>TURN.split?.4:.12):fx==='attack'?(t-fxT>DARK[1]?.8:.35):fx?.35:0; grade.uniforms.uFear.value+=(fear-grade.uniforms.uFear.value)*(1-Math.exp(-dt*6));
  composer.render(dt);
  // 重い端末では解像度を自動で下げる
  acc+=raw;frames++; if(acc>2.5){ const fps=frames/acc; if(fps<26&&document.visibilityState==='visible'){ if(dpr>1){ dpr=Math.max(1,dpr-.25);needResize=true; } else bloom.enabled=false; } acc=0;frames=0; }
}

/* ============ 来訪者の動き ============ */
const go=(phase,anim,speed=1)=>{ vis.phase=phase;vis.t=now(); if(anim) visitor.play(anim,.2,speed); };
function visitorArrive(){ if(!visitor)return; visitor.setLook(room.look); visitor.group.visible=true; visitor.group.position.copy(ENTER); visitor.group.rotation.set(0,Math.PI/2,0); go('arriving','walk',1.05); }
function visitorHide(){ if(visitor) visitor.group.visible=false; vis.phase='hidden'; }
const face=(a,to,k)=>{ let d=(to-a.group.rotation.y+Math.PI)%(Math.PI*2); if(d<0)d+=Math.PI*2; a.group.rotation.y+=(d-Math.PI)*k; };
const headTo=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
function stepVisitor(t){
  if(!visitor) return; const g=visitor.group,e=t-vis.t;
  if(vis.phase==='arriving'){ const p=clamp(e/1.25,0,1); g.position.lerpVectors(ENTER,WAIT,p); if(p>.72) face(visitor,visitor.look.back?Math.PI:0,.12); if(p>=1){ go('waiting','idle'); ready(); } }
  else if(vis.phase==='waiting') face(visitor,visitor.look.back?Math.PI:0,.14);
  else if(vis.phase==='boarding'){ const p=clamp(e/1.45,0,1); g.position.lerpVectors(WAIT,ABOARD,ease(p)*.35+p*.65); face(visitor,p<.8?headTo(WAIT,ABOARD):Math.PI,.14); if(p>=1) go('aboard','idle'); }
  else if(vis.phase==='aboard') face(visitor,Math.PI,.1);
  else if(vis.phase==='alighting'){ const p=clamp(e/1.7,0,1); if(p<.62){ g.position.lerpVectors(ABOARD,OUT1,p/.62); face(visitor,headTo(ABOARD,OUT1),.16); } else { g.position.lerpVectors(OUT1,OUT2,(p-.62)/.38); face(visitor,headTo(OUT1,OUT2),.16); } if(p>=1) visitorArrive(); }
}

// 足が床に着いた瞬間に足音を鳴らす（廊下は硬い床、かごの中はカーペット）
const footP=new THREE.Vector3(), feet={L_Foot:{up:false},R_Foot:{up:false}}; let footMin=9;
const panOf=p=>{ const dx=p.x-camera.position.x,dz=p.z-camera.position.z,r=Math.hypot(dx,dz)||1; return (dx*Math.cos(yaw)-dz*Math.sin(yaw))/r*.85; };
function footsteps(){ if(!visitor.group.visible||!['arriving','boarding','alighting'].includes(vis.phase)) return;
  for(const n in feet){ visitor.at(n,footP); footMin=Math.min(footMin,footP.y); const f=feet[n]; if(footP.y>footMin+.05) f.up=true; else if(f.up&&footP.y<footMin+.022){ f.up=false; const inside=footP.z>-1.3; A.vary(inside?'carpet':'step',inside?4:6,{vol:inside?1.5:1.35,pan:panOf(footP),out:!inside}); } } }

/* ============ 怪異の演出 ============ */
const DARK=[.9,1.22], TURN={body:1,smile:2.0,split:3.0,dark:3.55,lunge:3.95};   // 襲われるとき、明かりが消えている時間(秒)
const eyeP=new THREE.Vector3(), SIDE=Math.atan2(-ABOARD.x,CAMZ-ABOARD.z);   // SIDE=乗り込んだ来訪者のいる向き
function showCreature(pos,anim,speed){ creature.group.visible=true; creature.group.position.copy(pos); creature.group.rotation.set(0,0,0); creature.play(anim,.05,speed); creature.reach=creature.press=0;creature.jaw=.2;creature.twist=1; }
let voice=null, laugh=null; function startFx(n){ fx=n;fxT=now();fxDone=false;cue=0; }
let cue=0; const at=(i,e,t,fn)=>{ if(cue===i&&e>=t){ cue++; fn(); } };   // 演出の時刻に合わせて音を出す
const morph=e=>{ const m=e<.5&&Math.sin(e*46)>(e*4-1.1); visitor.group.visible=m; creature.group.visible=!m; };   // 姿が明滅しながら入れ替わる
function stepFx(t){
  if(!fx||!creature) return; const e=t-fxT, c=creature, g=c.group;
  if(fx==='attack'){ // 開・失敗：来訪者の首が折れて怪異に変わる → 暗転 → もう目の前
    at(0,e,0,()=>{ A.play('morph',{out:true,vol:1.1}); A.setHush(.35); }); at(1,e,DARK[0],()=>{ A.setHush(0); A.vary('zap',3,{vol:2.6}); }); at(2,e,DARK[1],()=>{ voice=A.play('scream',{vol:1.2}); shake=1; });
    const s=e<.42?.004:e<DARK[1]?.002:.02, q=clamp(e/.6,0,1); camera.position.set(Math.sin(t*71)*s*.5,EYE+Math.sin(t*63)*s*.5,CAMZ); camera.rotation.set(lerp(pitch0,0,ease(q))+Math.sin(t*52)*s,lerp(yaw0,0,ease(q))+Math.sin(t*43)*s,Math.sin(t*57)*s*.8);
    c.reach=0; c.tilt=.34; c.nod=.06;
    if(e<DARK[0]){ morph(e); g.position.copy(WAIT); if(e>.1&&!c.snap){ c.snap=true; c.play('idle',.02,.5); } c.tilt=1.02*ease(clamp((e-.3)/.22,0,1)); c.jaw=.25*clamp(e-.4,0,1); c.twist=e<.75?2:.3; }
    else { visitor.group.visible=false; g.visible=e>=DARK[1]; const p=clamp((e-DARK[1])/.16,0,1),k=1-(1-p)*(1-p), h=clamp((e-DARK[1]-.16)/.62,0,1); if(c.cur!==c.act.rush) c.play('rush',.01,1.1);
      c.reach=1; c.tilt=.2+.12*Math.sin(t*34); c.nod=.04; c.jaw=.5+1.0*Math.min(1,p*.6+h); c.twist=1.6;
      g.position.set(0,0,lerp(-.75,.02,k)+h*.1); c.at('Head',eyeP); g.position.y=EYE-.075-(eyeP.y-g.position.y); g.position.x=-(eyeP.x-g.position.x); g.position.z+=lerp(-.5,CAMZ-.40+h*.055,k)-(eyeP.z);   // 顔がちょうど目の前で止まる
      if(e>=DARK[1]+.82&&!fxDone){ fxDone=true; voice?.stop(.02); A.play('over'); blackout(()=>{ c.group.visible=false; c.snap=false; A.setHush(1); endRun(false); }); } } }
  else if(fx==='turned'){ // 開・失敗（もう一つ）：乗り込んで動き出したあと、振り向いて笑い、怪異に変わる
    const v=visitor, K=TURN, dx=-Math.sin(SIDE), dz=-Math.cos(SIDE);   // dx,dz=自分から見た来訪者の方向
    at(0,e,0,()=>{ A.vary('zap',3,{vol:2.4}); A.setHush(.25); }); at(1,e,.75,()=>A.play('neck',{pan:-.25,vol:.8})); at(2,e,K.smile-.5,()=>{ laugh=A.play('chuckle',{vol:.85}); });
    at(3,e,K.split,()=>{ A.play('morph',{vol:.9}); A.vary('zap',3,{vol:2.4}); }); at(4,e,K.dark,()=>{ A.setHush(0); movingT=0; A.play('stop',{vol:.9}); shake=.6; A.play('rattle',{vol:.7}); }); at(5,e,K.lunge,()=>{ laugh?.stop(.03); voice=A.play('scream',{vol:1.2}); shake=1; });
    const look=ease(clamp((e-.1)/1.25,0,1)), lean=.2*ease(clamp((e-K.smile)/1.5,0,1)), s=e<K.split?.0015:e<K.lunge?.005:.02;
    const px=dx*lean, pz=CAMZ+dz*lean; camera.position.set(px+Math.sin(t*71)*s*.5,EYE+Math.sin(t*63)*s*.5,pz); camera.rotation.set(lerp(pitch0,-.03,look)+Math.sin(t*52)*s,lerp(yaw0,SIDE,look)+Math.sin(t*43)*s,Math.sin(t*57)*s*.8);
    if(e<K.dark){ const h=ease(clamp((e-.7)/.75,0,1)), b=ease(clamp((e-K.body)/1.05,0,1)), full=SIDE-Math.PI;   // 首が先に回り、体があとからついてくる
      v.group.rotation.y=Math.PI+full*b; v.headYaw=clamp(full*(h-b),-1.75,0); const m=clamp((e-K.smile)/.85,0,1), x=clamp((e-K.split)/.35,0,1);
      v.smileTo(1.15*ease(m)+.5*x*x); v.gape=.07*m+.17*x; v.headTilt=-.16*ease(m)-.3*ease(x); const black=x>0&&Math.sin(e*52)>.3-x*1.6; if(black!==!!v.look.black) v.setBlack(black); }
    else { v.group.visible=false; g.visible=e>=K.lunge; if(c.cur!==c.act.rush) c.play('rush',.01,1.1); const p=clamp((e-K.lunge)/.16,0,1),k=1-(1-p)*(1-p),n=clamp((e-K.lunge-.16)/.66,0,1), far=lerp(.75,.40,k)-n*.055;
      c.reach=1; c.tilt=-.2-.12*Math.sin(t*34); c.nod=.04; c.jaw=.5+1.0*Math.min(1,p*.6+n); c.twist=1.6; g.rotation.y=SIDE; g.position.set(0,0,0); c.at('Head',eyeP); g.position.set(px+dx*far-eyeP.x,EYE-.075-eyeP.y,pz+dz*far-eyeP.z);
      if(e>=K.lunge+.85&&!fxDone){ fxDone=true; voice?.stop(.02); A.play('over'); blackout(()=>{ g.visible=false; visitorHide(); v.setLook(null); v.smileTo(0); A.setHush(1); endRun(false); }); } } }
  else if(fx==='blocked'){ // 閉・正解：迫ってくるが、閉まる扉に阻まれる
    at(0,e,0,()=>A.play('morph',{out:true,vol:1.3}));
    morph(e); const p=clamp((e-.4)/.55,0,1); g.position.set(.235*p,0,lerp(WAIT.z,-1.71,p*p)); c.at('Head',eyeP); g.position.y=EYE-.02-(eyeP.y-g.position.y); c.jaw=clamp(e*1.5,0,1); c.press=ease(clamp((e-.5)*2.4,0,1));   // 右の窓に顔と手を押しつける
    if(p>=1&&!fxDone){ fxDone=true; shake=1; A.play('bang0',{pan:.15}); A.play('nails',{pan:.2,delay:.42}); A.play('rattle',{pan:.3,out:true,vol:2.2,delay:.35}); setTimeout(()=>{ if(fx==='blocked'){ shake=.8; A.play('bang1',{pan:.25}); } },210); }
    if(e>2.05){ fx=null; g.visible=false; } }
  else if(fx==='taken'){ // 閉・失敗：後ろから現れた怪異に、来訪者が奥へ連れ去られる（右の窓越しに見える道筋を通る）
    const v=visitor.group, line=z=>.138*(.55-z);
    at(0,e,.02,()=>A.play('rush',{out:true,vol:1.5,pan:.15})); at(1,e,.93,()=>{ voice=A.play('taken',{out:true,vol:1.9,pan:.12}); });
    if(e<.95){ const p=clamp(e/.8,0,1),k=p*p,z=lerp(-4.7,WAIT.z-.42,k); g.position.set(lerp(line(-4.7),.2,k),0,z); face(c,lerp(-.35,-.2,k),1); c.reach=clamp((e-.3)*2,0,.9); c.jaw=clamp(e*1.2,0,1); v.position.x=lerp(0,.14,clamp(e/.9,0,1)); if(e>.5) face(visitor,.5,.07); }
    else { if(!fxDone){ fxDone=true; visitor.play('rush',.1,.7); c.play('limp',.1,1.7); shake=.5; }
      const p=clamp((e-.95)/1.35,0,1),k=p*p*.8+p*.2,z=lerp(WAIT.z-.42,-6.7,k),x=lerp(.2,line(z),clamp(p*2.2,0,1)); g.position.set(x,0,z); face(c,0,.2); c.reach=.8;
      v.position.set(lerp(.14,line(z+.45),clamp(p*2.2,0,1))+Math.sin(t*23)*.04,-.06*Math.min(1,p*6),z+.45); v.rotation.set(-.36*Math.min(1,p*5),Math.sin(t*19)*.25,Math.sin(t*27)*.14);
      if(p>=1&&!fxEnd){ fxEnd=true; voice?.stop(.25); A.play('over',{vol:.8}); blackout(()=>{ g.visible=false; v.rotation.set(0,0,0); visitorHide(); endRun(true); }); } } }
}
let yaw0=0,pitch0=0,fxEnd=false;
function blackout(cb){ const f=$('flash'); f.style.transition='none'; f.style.opacity=1; setTimeout(()=>{ fx=null; cb(); f.style.transition='opacity .5s'; f.style.opacity=0; },260); }

/* ============ 進行 ============ */
const setButtons=on=>{ $('btnExit').disabled=$('btnStay').disabled=!on; document.body.classList.toggle('can-act',on); };
const openDoors=()=>{ doorTarget=1; slide={a:door,b:1,t:0,d:1.55}; A.play('open',{vol:.9}); }, closeDoors=(slow)=>{ doorTarget=0; slide={a:door,b:0,t:0,d:1.75}; A.play('close',{rate:slow?1:1.18,vol:.9}); };
let run=0; const after=(ms,fn)=>{ const r=run; setTimeout(()=>{ if(r===run) fn(); },ms); };   // やり直したら古い予約は無効
function ready(){ if(state.playing&&!fx&&state.arrived){ state.locked=false; setButtons(true); } }
function nextFloor(){
  state.locked=true;state.arrived=false;setButtons(false);
  Object.assign(room,ROOM0); state.anomalyActive=Math.random()<RATE; state.anomaly=state.anomalyActive?ANOMALIES[Math.floor(Math.random()*ANOMALIES.length)]:null;
  if(forced!==undefined){ state.anomaly=forced;state.anomalyActive=!!forced;forced=undefined; }
  if(state.anomaly) Object.assign(room,state.anomaly.set);
  movingT=1; levelT=.62; A.play('start',{vol:.7}); applyRoom(); hud(); A.setDread(.28+.5*state.floor/TARGET); if(state.floor) after(520,()=>A.vary('groan',3,{vol:.55+.4*state.floor/TARGET,pan:Math.random()*1.2-.6}));
  after(RIDE-380,()=>A.play('stop',{vol:.75}));
  after(RIDE,()=>{ movingT=0; panelFloor=floorName(state.floor); drawFloor(); levelT=1; hud(); A.play('chime',{vol:.8});
    after(420,()=>{ state.arrived=true; openDoors(); if(vis.phase==='aboard'){ visitor.setLook(null); after(700,()=>go('alighting','walk',1.1)); } else after(850,visitorArrive); }); });
}
// 異変を見落として「開」：成功と同じように乗り込み、扉が閉まり、動き出す。……そして振り向く
let trick;   // 検証用：どちらの演出にするかを固定する
const FAKE=ANOMALIES.filter(a=>!a.set.look&&!a.set.light);
function betray(){ state.arrived=false; Object.assign(room,ROOM0); if(Math.random()<RATE) Object.assign(room,FAKE[Math.floor(Math.random()*FAKE.length)].set);   // 本当の成功と見分けがつかないように
  movingT=1; levelT=.62; A.play('start',{vol:.7}); applyRoom(); A.setDread(.28+.5*(state.floor+1)/TARGET); after(520,()=>A.vary('groan',3,{vol:.55+.4*state.floor/TARGET,pan:Math.random()*1.2-.6}));
  after(1500,()=>{ yaw0=Math.atan2(Math.sin(yaw),Math.cos(yaw)); pitch0=pitch; document.body.classList.add('seized'); vis.phase='turning'; showCreature(ABOARD,'idle',.5); creature.group.visible=false; startFx('turned'); }); }
let forced;
function judge(open){
  if(state.locked||!state.playing) return; state.locked=true; setButtons(false); A.play('button'); const hit=$(open?'btnExit':'btnStay'); hit.classList.add('hit'); setTimeout(()=>hit.classList.remove('hit'),900);   // 押したボタンは少しのあいだ点灯
 
  const right=open!==state.anomalyActive;
  if(right){ state.floor++; const last=state.floor>=TARGET;
    if(open){ go('boarding','walk',1.15); after(1450,()=>closeDoors()); after(3300,last?win:nextFloor); }
    else { closeDoors(); startFx('blocked'); after(2700,()=>{ visitorHide(); last?win():nextFloor(); }); } }
  else if(open&&!room.look&&(trick??Math.random()<.5)){ go('boarding','walk',1.15); after(1450,()=>closeDoors()); after(3300,betray); }
  else if(open){ yaw0=Math.atan2(Math.sin(yaw),Math.cos(yaw)); pitch0=pitch; doorTarget=1; document.body.classList.add('seized'); creature.snap=false; showCreature(WAIT,'idle',.5); startFx('attack'); }
  else { closeDoors(true); showCreature(V(.04,-4.7),'rush',1.3); fxEnd=false; startFx('taken'); }
}

/* ============ 画面 ============ */
let shareText='';
function hud(){ $('deaths').hidden=!deaths; $('deathCount').textContent=deaths; }
const stampTime=()=>{ const d=new Date(); return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日　${d.getHours()}時${String(d.getMinutes()).padStart(2,'0')}分`; };
function showResult(kind,title,floor,text,total,hint,share){ state.playing=false; document.body.classList.remove('playing','seized'); const o=$('overlay'); o.dataset.kind=kind; $('rTitle').textContent=kind==='clear'?'運行報告書':'事故報告書';
  $('ovTitle').innerHTML=title.replace(' ','<br>'); $('ovBig').textContent=floor; $('ovText').innerHTML=text; $('rTotal').textContent=total; $('rTime').textContent=stampTime(); $('ovHint').textContent=hint; shareText=share; o.hidden=false; o.classList.remove('stamped'); hud();
  setTimeout(()=>{ if(!o.hidden){ o.classList.add('stamped'); A.play('stamp'); } },kind==='clear'?700:950); }
function endRun(lost){ deaths++; const r=floorName(state.floor), n=`ゲームオーバー　${deaths}回`;
  if(lost) showResult('lost','見殺し',r,'あなたが見捨てた誰かが、<wbr>闇へ連れ去られた',n,'救えなかった。スクショ＆「#8階の異変」でシェア',`『8階の異変』${r}で、住人を見殺しにしてしまった…。あなたは救える？ #8階の異変`);
  else showResult('caught','GAME OVER',r,'あなたは異変を見抜けず、<wbr>闇に連れ込まれた',n,'悔しい？スクショ＆「#8階の異変」でシェアして仲間を道連れに',`『8階の異変』${r}で異変に呑まれた…。あなたは何階まで上がれる？ #8階の異変`); }
// 8階：扉が開くと、外は朝
function win(){ state.locked=true; setButtons(false); Object.assign(room,ROOM0); applyRoom(); movingT=1; levelT=.62; A.play('start',{vol:.7}); hud();
  after(RIDE-380,()=>A.play('stop',{vol:.75})); after(RIDE,()=>{ movingT=0; panelFloor='8F'; drawFloor(); levelT=1; A.play('chime',{vol:.8}); visitorHide(); dawn=1; A.setMorning(true); after(420,()=>{ openDoors(); A.play('clear',{out:true,vol:2.2}); }); });
  after(RIDE+3300,()=>{ const d=deaths; showResult('clear','CLEAR','8F','全8階を見抜いて<wbr>脱出成功！',d?`ゲームオーバー　${d}回でクリア`:'一度も失敗せずクリア','自慢していい記録。スクショ＆「#8階の異変」でシェアしよう',(d?`『8階の異変』ゲームオーバー${d}回で全8階クリア！`:'『8階の異変』失敗ゼロで全8階クリア！')+' あなたは何回で辿り着ける？ #8階の異変'); deaths=0; }); }
function share(){ A.play('button'); const url=location.href; if(navigator.share){ navigator.share({title:'8階の異変',text:shareText,url}).catch(()=>{}); return; } open('https://twitter.com/intent/tweet?text='+encodeURIComponent(shareText)+'&url='+encodeURIComponent(url),'_blank','noopener'); }
function title(){ mode='title'; w.notice.visible=false; doorTarget=door=.46; slide=null; shaftY=-7; movingT=0; levelT=.8; Object.assign(room,ROOM0); state.floor=0;panelFloor='8F'; applyRoom(); w.drawSign('8F'); if(creature){ showCreature(V(.02,-4.3),'idle',.4); creature.jaw=.55;creature.twist=.4; } }
function begin(){ run++; A.unlock(); mode='play'; w.notice.visible=true; fx=null; dawn=0; A.setMorning(false); state.playing=true; document.body.classList.add('playing'); yaw=pitch=yawV=pitchV=0; door=doorTarget=0; slide=null; A.setHush(1); shaftY=0; state.floor=0; panelFloor='B1'; visitorHide(); creature.group.visible=false; nextFloor(); }
$('btnStart').onclick=()=>{ deaths=0; $('startScreen').hidden=true; A.unlock(); A.play('button'); begin(); };
$('btnRetry').onclick=()=>{ $('overlay').hidden=true; A.play('button'); begin(); };
$('btnShare').onclick=share; $('btnExit').onclick=()=>judge(true); $('btnStay').onclick=()=>judge(false);
const sound=()=>{ const m=A.isMuted(); $('btnSound').setAttribute('aria-pressed',String(!m)); $('soundState').textContent=m?'切':'入'; }; $('btnSound').onclick=()=>{ A.setMute(!A.isMuted()); sound(); }; sound();
$('lookhint').textContent=touch?'ドラッグで見回す':'ドラッグ／矢印キーで見回す';

/* ============ 起動 ============ */
applyRoom(); w.spot.intensity=7;w.rect.intensity=4.6;w.hall.intensity=9;w.hall2.intensity=2.2;w.hall3.intensity=1.5;w.shaft.visible=false; w.panelLight.material.emissiveIntensity=1.35;
w.bakeEnv(); w.bakeEnv();
const part=[0,0], prog=()=>{ if($('btnStart').disabled) $('btnStart').textContent=`読み込み中　${Math.round((part[0]*.7+part[1]*.3)*100)}%`; };
const mgr=new THREE.LoadingManager(); mgr.onProgress=(u,n,t)=>{ part[0]=Math.max(part[0],n/Math.max(t,17)); prog(); };
const sounds=A.preload(v=>{ part[1]=v; prog(); }).catch(e=>console.warn('音なしで続けます',e));
const loaded=new Promise(r=>mgr.onLoad=r);
renderer.setAnimationLoop(animate); title();
loadPeople(mgr).then(async p=>{ await loaded; await sounds; setupPeople(p); title(); renderer.compile(scene,camera); document.body.classList.add('loaded'); $('btnStart').disabled=false; $('btnStart').textContent='乗り込む'; })
  .catch(e=>{ console.error(e); $('btnStart').textContent='読み込みに失敗しました。再読み込みしてください'; });

/* 検証用（開発サーバーでのみ使う） */
if(import.meta.env.DEV) window.__dbg={state,room,A,ANOMALIES,w,scene,camera,renderer,composer,THREE,get visitor(){return visitor},get creature(){return creature},get self(){return self},get vis(){return vis},get fx(){return fx},get fps(){return frames/acc},get dpr(){return dpr},
  slow:k=>{ts=k;}, setDpr:k=>{dpr=k;needResize=true;}, step:(sec)=>{ const o=ts; ts=1; for(let i=0;i<sec/.016;i++){ vt+=.016; stepVisitor(vt); stepFx(vt,.016); for(const a of [visitor,creature]) a.update(.016); door+=(doorTarget-door)*(1-Math.exp(-.016*3.6)); } ts=o; }, look:(p,y)=>{pitch=p;yaw=y;yawV=pitchV=0;}, trick:v=>{trick=v;}, force:n=>{ forced=n===null?null:ANOMALIES[n]; }, judge, begin, win, endRun, deaths:()=>deaths, nextFloor, set:o=>{ Object.assign(room,ROOM0,o); applyRoom(); }, pose:o=>{ if(visitor){ visitor.setLook(o); } }, floor:n=>{state.floor=n;panelFloor=floorName(n);drawFloor();} };
