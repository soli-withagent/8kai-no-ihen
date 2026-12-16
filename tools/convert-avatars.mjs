// Microsoft Rocketbox(MIT) の FBX を、ゲーム用の軽い GLB に変換する。
// 使い方: node tools/convert-avatars.mjs <rocketboxを置いたフォルダ> <出力フォルダ>
import fs from 'node:fs'; import path from 'node:path';
globalThis.window=globalThis; globalThis.self=globalThis;
globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}})};
globalThis.FileReader=class{ readAsArrayBuffer(b){ b.arrayBuffer().then(r=>{this.result=r;this.onloadend();}); }
  readAsDataURL(b){ b.arrayBuffer().then(r=>{this.result='data:'+b.type+';base64,'+Buffer.from(r).toString('base64');this.onloadend();}); } };
const THREE=await import('three');
const {FBXLoader}=await import('three/addons/loaders/FBXLoader.js');
const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');
const BGU=await import('three/addons/utils/BufferGeometryUtils.js');
const [,,SRC,OUT]=process.argv; fs.mkdirSync(OUT,{recursive:true});
const load=f=>{ const b=fs.readFileSync(path.join(SRC,f)); return new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),''); };
const FACE=/(Cheek|Eye|Mouth|brow|Nose|Masseter|Lip|lip|Caninus|Jaw|Tongue|Nub|Footsteps)/;

function clip(f,name,fps=20){
  const a=load(f).animations[0]; const tracks=[];
  for(const t of a.tracks){
    const [bone,prop]=t.name.split('.'); if(FACE.test(bone)) continue;
    if(prop==='scale') continue;
    if(prop==='position' && bone!=='Bip01') continue;
    const n=Math.max(2,Math.round(a.duration*fps)+1), it=t.createInterpolant(), size=t.getValueSize(); const times=[],vals=[];
    for(let i=0;i<n;i++){ const tm=a.duration*i/(n-1); times.push(tm); vals.push(...Array.from(it.evaluate(tm)).slice(0,size)); }
    if(prop==='position'){ // 前進・横ずれを消して、その場の動きにする（上下動だけ残す）
      for(let i=0;i<n;i++){ vals[i*3]=0; vals[i*3+2]=0; } }
    const K=prop==='position'?THREE.VectorKeyframeTrack:THREE.QuaternionKeyframeTrack;
    tracks.push(new K(t.name,times,vals));
  }
  return new THREE.AnimationClip(name,a.duration,tracks);
}
async function model(f,out,clips){
  const g=load(f); let sk; g.traverse(o=>{ if(o.isSkinnedMesh) sk=o; });
  const src=sk.geometry, mats=[].concat(sk.material); const idx=mats.map(()=>[]);
  for(const gr of src.groups) for(let i=0;i<gr.count;i++) idx[gr.materialIndex].push(gr.start+i);
  src.clearGroups();
  const parts=mats.map((m,mi)=>{
    const geo=new THREE.BufferGeometry();
    for(const k of ['position','normal','uv','skinIndex','skinWeight']){ const a=src.attributes[k],s=a.itemSize;
      const Arr=k==='skinIndex'?Uint16Array:Float32Array, d=new Arr(idx[mi].length*s);
      idx[mi].forEach((v,i)=>{ for(let c=0;c<s;c++) d[i*s+c]=a.array[v*s+c]; }); geo.setAttribute(k,new THREE.BufferAttribute(d,s)); }
    return BGU.mergeVertices(geo,1e-4);
  });
  const parent=sk.parent;
  parts.forEach((geo,i)=>{ const part=mats[i].name.split('_').pop();
    const m=new THREE.SkinnedMesh(geo,new THREE.MeshStandardMaterial({name:part})); m.name=part;
    m.position.copy(sk.position);m.quaternion.copy(sk.quaternion);m.scale.copy(sk.scale);
    parent.add(m); m.bind(sk.skeleton,sk.bindMatrix); console.log(out,part,geo.attributes.position.count,'v',geo.index.count/3,'tri'); });
  parent.remove(sk); g.animations=[];
  const buf=await new GLTFExporter().parseAsync(g,{binary:true,animations:clips,onlyVisible:false});
  fs.writeFileSync(path.join(OUT,out),Buffer.from(buf)); console.log(out,(buf.byteLength/1024|0)+'KB');
}
await model('f005/model.fbx','woman.glb',[clip('anim/f_idle.fbx','idle',12),clip('anim/f_walk_neutral_01.fbx','walk'),clip('anim/f_walk_injured.fbx','limp'),clip('anim/f_run_injured.fbx','rush')]);
await model('m005/model.fbx','man.glb',[clip('anim/m_idle.fbx','idle',12)]);
