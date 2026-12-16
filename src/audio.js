/* 音声エンジン：public/assets/audio/ の実録音を使い、無ければ合成音にフォールバック */
let audioCtx, master, reverb, reverbSend, hum;
export const SAMPLES = {};
export function ac(){
  if(!audioCtx){
    audioCtx = new (window.AudioContext||window.webkitAudioContext)();
    master = audioCtx.createGain(); master.gain.value=0.85; master.connect(audioCtx.destination);
    reverb = audioCtx.createConvolver(); reverb.buffer = makeIR(1.7,3.0);
    reverbSend = audioCtx.createGain(); reverbSend.gain.value=1.0;
    reverbSend.connect(reverb); reverb.connect(master);
    loadSamples();
  }
  return audioCtx;
}
function makeIR(dur,decay){
  const c=audioCtx, rate=c.sampleRate, len=Math.floor(rate*dur), buf=c.createBuffer(2,len,rate);
  for(let ch=0;ch<2;ch++){ const d=buf.getChannelData(ch);
    for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,decay); }
  return buf;
}
function out(node, send=0.22){ node.connect(master); const s=audioCtx.createGain(); s.gain.value=send; node.connect(s); s.connect(reverbSend); }
async function loadSamples(){
  for(const n of ['hum','ding','ding_bad','door','motor']){
    try{ const r=await fetch('/assets/audio/'+n+'.mp3'); if(!r.ok) continue;
      SAMPLES[n]=await audioCtx.decodeAudioData(await r.arrayBuffer()); }catch(e){}
  }
}
function playBuf(name,{vol=0.9,rate=1,loop=false,send=0.22}={}){
  const b=SAMPLES[name]; if(!b) return null;
  const s=audioCtx.createBufferSource(); s.buffer=b; s.loop=loop; s.playbackRate.value=rate;
  const g=audioCtx.createGain(); g.gain.value=vol; s.connect(g); out(g,send); s.start(); return s;
}
export function startHum(){
  const c = ac(); if(hum) return;
  if(SAMPLES.hum){ const s=playBuf('hum',{vol:0.8,loop:true,send:0.1}); hum={s}; return; }
  // 合成：低い基音＋唸り＋空気感ノイズ
  const o1=c.createOscillator(); o1.type='sawtooth'; o1.frequency.value=55;
  const o2=c.createOscillator(); o2.type='sine'; o2.frequency.value=110;
  const o3=c.createOscillator(); o3.type='sine'; o3.frequency.value=164.5;
  const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=240; lp.Q.value=0.7;
  // 空気のノイズ層
  const nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate); const nd=nb.getChannelData(0);
  let last=0; for(let i=0;i<nd.length;i++){ last=(last+(Math.random()*2-1)*0.02)*0.98; nd[i]=last; }
  const noise=c.createBufferSource(); noise.buffer=nb; noise.loop=true;
  const nf=c.createBiquadFilter(); nf.type='bandpass'; nf.frequency.value=420; nf.Q.value=0.6;
  const ng=c.createGain(); ng.gain.value=0.06;
  const g=c.createGain(); g.gain.value=0;
  const lfo=c.createOscillator(); lfo.frequency.value=0.16; const lfoG=c.createGain(); lfoG.gain.value=7;
  lfo.connect(lfoG); lfoG.connect(o1.frequency);
  o1.connect(lp); o2.connect(lp); o3.connect(lp); lp.connect(g);
  noise.connect(nf); nf.connect(ng); ng.connect(g);
  g.connect(master);
  o1.start(); o2.start(); o3.start(); noise.start(); lfo.start();
  g.gain.linearRampToValueAtTime(0.09,c.currentTime+2.5); hum={g};
}
export function tone(freq,dur,type='sine',vol=0.18,delay=0,send=0.3){
  const c=ac(),t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();
  o.type=type;o.frequency.value=freq;o.connect(g);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0008,t+dur);
  out(g,send); o.start(t);o.stop(t+dur);
}
export function ding(mode='normal'){
  ac();
  if(mode==='normal' && playBuf('ding',{vol:0.4})) return;
  if(mode!=='normal' && playBuf('ding_bad',{vol:0.45})) return;
  let n=[1318.5,1046.5]; if(mode==='reverse')n=[1046.5,1318.5]; if(mode==='dissonant')n=[1318.5,987.7];
  n.forEach((f,i)=>{ tone(f,1.1,'sine',0.08,i*0.18,0.4); tone(f*2,0.8,'triangle',0.025,i*0.18,0.4); tone(f*3,0.5,'sine',0.01,i*0.18,0.4); });
}
function buzz(){ tone(110,0.55,'sawtooth',0.2,0,0.4); tone(70,0.6,'square',0.12,0.02,0.4); }
// 怪異の襲来音（上昇する金切り音＋衝撃＋不協和）
export function screech(){
  const c=ac(); const t=c.currentTime;
  buzz();
  const o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();
  o.type='sawtooth'; f.type='bandpass'; f.frequency.value=1400; f.Q.value=7;
  o.frequency.setValueAtTime(320,t); o.frequency.exponentialRampToValueAtTime(2000,t+0.6);
  g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.32,t+0.08); g.gain.exponentialRampToValueAtTime(0.0008,t+0.95);
  o.connect(f); f.connect(g); out(g,0.4); o.start(t); o.stop(t+0.98);
  tone(46,0.8,'sine',0.34,0.45,0.3);   // 着弾のドン
  ding('dissonant');
}
export function moveSound(){
  const c=ac(); if(playBuf('motor',{vol:1.15})) return;
  const o=c.createOscillator(),bp=c.createBiquadFilter(),g=c.createGain();
  o.type='sawtooth';bp.type='bandpass';bp.frequency.value=380;bp.Q.value=3.5;
  // ギア鳴りのAM
  const am=c.createOscillator(); am.type='sine'; am.frequency.value=33; const amG=c.createGain(); amG.gain.value=0.025;
  am.connect(amG); amG.connect(g.gain);
  o.connect(bp);bp.connect(g);const t=c.currentTime;
  o.frequency.setValueAtTime(150,t);o.frequency.linearRampToValueAtTime(235,t+0.55);o.frequency.linearRampToValueAtTime(150,t+0.85);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.14,t+0.12);g.gain.linearRampToValueAtTime(0.0008,t+0.9);
  out(g,0.3); o.start(t);o.stop(t+0.92); am.start(t); am.stop(t+0.92);
}
export function doorMotor(){
  const c=ac(); if(playBuf('door',{vol:1.15})) return;
  const dur=1.0,buf=c.createBuffer(1,c.sampleRate*dur,c.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*0.5;
  const src=c.createBufferSource();src.buffer=buf;
  const bp=c.createBiquadFilter();bp.type='bandpass';bp.Q.value=1.4;const g=c.createGain();
  src.connect(bp);bp.connect(g);const t=c.currentTime;
  bp.frequency.setValueAtTime(450,t);bp.frequency.linearRampToValueAtTime(1100,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.09,t+0.12);g.gain.linearRampToValueAtTime(0.0008,t+dur);
  out(g,0.25); src.start(t);src.stop(t+dur);
  // 開始と終了の機械的な「ガコッ」
  tone(70,0.08,'square',0.2,0,0.2); tone(60,0.1,'square',0.17,dur*0.9,0.2);
}

// 閉まった扉に怪異がぶつかる音
export function thud(){
  ac(); tone(58,0.5,'sine',0.5,0,0.45); tone(41,0.7,'triangle',0.35,0.02,0.45); tone(130,0.07,'square',0.12,0,0.5);
  tone(52,0.45,'sine',0.36,0.2,0.45); tone(120,0.06,'square',0.09,0.2,0.5);
}
// 正解したときの短い操作音（ボタンの「ポ」）
export function click(){ tone(1760,0.07,'sine',0.05,0,0.1); tone(90,0.05,'square',0.08,0,0.1); }
