// 開・閉の押しボタンを3Dで作って撮る（public/assets/ui/*.webp）。開発サーバーの画面の中で実行する
export async function renderButtons(THREE,{RoundedBoxGeometry},{RoomEnvironment},{brushed}){
  const S=560, r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}); r.setSize(S,S); r.toneMapping=THREE.ACESFilmicToneMapping; r.toneMappingExposure=.82; r.shadowMap.enabled=true; r.shadowMap.type=THREE.PCFSoftShadowMap;
  const sc=new THREE.Scene(), pm=new THREE.PMREMGenerator(r), env=pm.fromScene(new RoomEnvironment(),.03).texture; sc.environment=env; sc.environmentIntensity=.42;
  const cam=new THREE.PerspectiveCamera(20,1,.1,20); cam.position.set(0,.5,4.35); cam.lookAt(0,0,0);
  const key=new THREE.SpotLight(0xfff0d8,26,12,.5,.9); key.position.set(-.9,3.4,3); key.castShadow=true; key.shadow.mapSize.set(2048,2048); key.shadow.radius=5; key.shadow.bias=-.0005; sc.add(key);
  const steel=new THREE.MeshStandardMaterial({...brushed(77,{rep:[.8,.8],base:[160,161,156]}),metalness:.92,roughness:.82,normalScale:new THREE.Vector2(.35,.35)});
  const black=new THREE.MeshStandardMaterial({color:0x0b0b0b,roughness:.6});
  const add=(g,m,z)=>{ const o=new THREE.Mesh(g,m);o.position.z=z;o.castShadow=o.receiveShadow=true;sc.add(o);return o; };
  // 縁（中央が抜けた枠）
  const sq=(p,h,rr)=>{ p.moveTo(-h+rr,-h);p.lineTo(h-rr,-h);p.quadraticCurveTo(h,-h,h,-h+rr);p.lineTo(h,h-rr);p.quadraticCurveTo(h,h,h-rr,h);p.lineTo(-h+rr,h);p.quadraticCurveTo(-h,h,-h,h-rr);p.lineTo(-h,-h+rr);p.quadraticCurveTo(-h,-h,-h+rr,-h); return p; };
  const fr=sq(new THREE.Shape(),.68,.13); fr.holes.push(sq(new THREE.Path(),.565,.085)); add(new THREE.ExtrudeGeometry(fr,{depth:.1,bevelEnabled:true,bevelSize:.028,bevelThickness:.03,bevelSegments:6,curveSegments:24}),steel,-.06);
  add(new RoundedBoxGeometry(1.18,1.18,.05,4,.02),black,-.06);
  const legend=(open,ink)=>{ const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d'); x.fillStyle='#fff';x.fillRect(0,0,1024,1024);x.fillStyle=ink; x.textAlign='center';x.textBaseline='middle';x.font="700 470px 'Hiragino Kaku Gothic ProN','Hiragino Sans',sans-serif";x.fillText(open?'開':'閉',512,650);
    const tri=(cx,d)=>{ x.beginPath();x.moveTo(cx+d*82,236);x.lineTo(cx-d*48,150);x.lineTo(cx-d*48,322);x.closePath();x.fill(); }; x.fillRect(503,146,18,180); tri(512+(open?-118:-128),open?-1:1); tri(512+(open?118:128),open?1:-1); const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t; };
  const capG=new RoundedBoxGeometry(1.08,1.08,.2,8,.075), p=capG.attributes.position, uv=capG.attributes.uv; for(let i=0;i<p.count;i++) uv.setXY(i,p.getX(i)/1.08+.5,p.getY(i)/1.08+.5);
  const out={};
  for(const [n,open] of [['open',true],['close',false]]) for(const [st,o] of Object.entries({ready:{e:.52,c:0xffe9c4,z:.085,base:0xe9e5da},off:{e:0,c:0,z:.085,base:0x8e8b83},down:{e:1.5,c:0xffb04a,z:.02,base:0xfff0d8}})){
    const map=legend(open,open?'#0d6b3f':'#1a1a19'); const m=new THREE.MeshPhysicalMaterial({map,color:o.base,emissive:o.c,emissiveMap:map,emissiveIntensity:o.e,roughness:.34,clearcoat:.5,clearcoatRoughness:.22}); const cap=add(capG,m,o.z); r.render(sc,cam); out[n+'-'+st]=r.domElement.toDataURL('image/webp',.92); sc.remove(cap); }
  r.dispose(); return out;
}
