/* 音：録音素材を加工した public/assets/audio/（作り方は tools/make_sounds.py） */
const DIR='/assets/audio/', buf={}; let info={names:[],loops:{}};
let ctx,master,cab,hall,hallLP,loops={}, muted=false; try{ muted=localStorage.getItem('mute')==='1'; }catch{}

// 画面の読み込み中に全部デコードしておく（最初の1音から本物の録音が鳴るように）
export async function preload(onStep){
  info=await (await fetch(DIR+'sounds.json')).json(); const off=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,44100); let n=0;
  await Promise.all(info.names.map(async k=>{ try{ const d=await (await fetch(DIR+k+'.mp3')).arrayBuffer(); buf[k]=await new Promise((ok,ng)=>off.decodeAudioData(d,ok,ng)); }catch(e){ console.warn('音を読み込めませんでした',k); } onStep?.(++n/info.names.length); }));
}
export function unlock(){
  if(ctx){ ctx.resume?.(); return; }
  ctx=new (window.AudioContext||window.webkitAudioContext)();
  const lim=ctx.createDynamicsCompressor(); lim.threshold.value=-9;lim.knee.value=6;lim.ratio.value=9;lim.attack.value=.002;lim.release.value=.18; lim.connect(ctx.destination);
  master=ctx.createGain(); master.gain.value=muted?0:1; master.connect(lim);
  cab=ctx.createGain(); cab.connect(master);
  // 廊下の音は、扉が閉まるほど小さく、こもる
  hall=ctx.createGain(); hallLP=ctx.createBiquadFilter(); hallLP.type='lowpass';hallLP.Q.value=.4; hall.connect(hallLP); hallLP.connect(master); hall.gain.value=.3;hallLP.frequency.value=300;
  for(const [k,bus] of [['cabin',cab],['hall',hall],['run',cab],['dread',master]]){ if(!buf[k]) continue; const s=ctx.createBufferSource(),g=ctx.createGain(); s.buffer=buf[k];s.loop=true;[s.loopStart,s.loopEnd]=info.loops[k]; g.gain.value=0;s.connect(g);g.connect(bus);s.start(0,s.loopStart+Math.random()*(s.loopEnd-s.loopStart));loops[k]={s,g}; }
  document.addEventListener('visibilitychange',()=>document.hidden?ctx.suspend():ctx.resume());
}
let hallVol=.75, dread=0, hush=1; export const setMorning=v=>{ hallVol=v?.12:.75; if(v) dread=0; };
export const setDread=v=>{ dread=v; };   // 階が上がるほど低音が濃くなる（異変の有無とは無関係）
export const setHush=v=>{ hush=v; };     // 叫びの直前に、環境音をすっと消す
const to=(p,v,t=.06)=>p.setTargetAtTime(v,ctx.currentTime,t);
// 毎フレーム呼ぶ：扉の開き・走行の速さ・廊下が外にあるか
export function ambience(door,move,outside){ if(!ctx) return;
  to(hallLP.frequency,260*Math.pow(62,Math.min(1,door*1.15))); to(hall.gain,.34+.66*door);
  if(loops.cabin) to(loops.cabin.g.gain,.7*hush,.1); if(loops.hall) to(loops.hall.g.gain,(outside?hallVol:0)*hush,.12);
  if(loops.run){ to(loops.run.g.gain,Math.pow(move,1.3)*.85*(.2+.8*hush),.15); to(loops.run.s.playbackRate,.72+.28*move,.1); }
  if(loops.dread) to(loops.dread.g.gain,dread*hush,hush<1?.05:1.2); }
export function play(k,{vol=1,pan=0,rate=1,out=false,delay=0}={}){
  if(!ctx||!buf[k]) return null; const s=ctx.createBufferSource(),g=ctx.createGain(); s.buffer=buf[k];s.playbackRate.value=rate;g.gain.value=vol; s.connect(g); let o=g;
  if(pan&&ctx.createStereoPanner){ const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));g.connect(p);o=p; } o.connect(out?hall:cab); s.start(ctx.currentTime+delay);
  return {stop:(t=.03)=>{ try{ g.gain.setTargetAtTime(0,ctx.currentTime,t/3); s.stop(ctx.currentTime+t*3); }catch{} }}; }
const last={}; export function vary(k,count,o={}){ let i; do i=Math.floor(Math.random()*count); while(i===last[k]&&count>1); last[k]=i; return play(k+i,{rate:.96+Math.random()*.08,...o}); }
export const isMuted=()=>muted;
export function setMute(v){ muted=v; try{ localStorage.setItem('mute',v?'1':'0'); }catch{} if(ctx) to(master.gain,v?0:1,.03); }
export const _tap=()=>({ctx,master});
