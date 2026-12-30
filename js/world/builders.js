/* 擠出與大量複製（instancing）的建模工具 */
'use strict';

function extrude(profile,closedP,i0,count,loop,mat){
  const P=profile.length,verts=new Float32Array(count*P*3);let q=0;
  for(let k=0;k<count;k++){const i=((i0+k)%Ns+Ns)%Ns;const tx=TT[i*3],tz=TT[i*3+2];const hl=Math.hypot(tx,tz)||1;const sx=-tz/hl,sz=tx/hl;
    for(let j=0;j<P;j++){const ox=profile[j][0],oy=profile[j][1];verts[q++]=TP[i*3]+sx*ox;verts[q++]=TP[i*3+1]+oy;verts[q++]=TP[i*3+2]+sz*ox;}}
  const idx=[];const segs=loop?count:count-1;const jp=closedP?P:P-1;
  for(let k=0;k<segs;k++){const k2=(k+1)%count;for(let j=0;j<jp;j++){const j2=(j+1)%P;const a=k*P+j,b=k2*P+j,c=k2*P+j2,d=k*P+j2;idx.push(a,b,c,a,c,d);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat);m.receiveShadow=true;return m;}

/* instanced helpers */
const dummy=new THREE.Object3D();
function beam(list,a,b,w,h,col){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const len=Math.hypot(dx,dy,dz);if(len<1e-4)return;
  dummy.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);
  if(Math.abs(dy)/len>0.999)dummy.rotation.set(Math.PI/2,0,0);else dummy.lookAt(b[0],b[1],b[2]);
  dummy.scale.set(w,h,len);dummy.updateMatrix();list.push([dummy.matrix.clone(),col]);}
function boxAt(list,x,y,z,sx,sy,sz,ry,col){dummy.position.set(x,y,z);dummy.rotation.set(0,ry||0,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();list.push([dummy.matrix.clone(),col]);}
/* 大量複製同一個模型。依位置切成 CHUNK 公尺見方的區塊，鏡頭外的區塊就不必畫 */
const CHUNK=240;
const SMALL_LOD=[]; /* 花、草叢、蘑菇：300 公尺外看不出來，不畫 */
function flushIM(list,geo,mat,shadow,depthMat,cell,made){cell=cell||CHUNK;if(!list.length)return;
  if(!geo.boundingSphere)geo.computeBoundingSphere();
  const reach=geo.boundingSphere.center.length()+geo.boundingSphere.radius,cells=new Map(),c=new THREE.Color();
  for(const it of list){const e=it[0].elements,k=Math.floor(e[12]/cell)+','+Math.floor(e[14]/cell);let a=cells.get(k);if(!a)cells.set(k,a=[]);a.push(it);}
  for(const part of cells.values()){
    const g=new THREE.BufferGeometry();g.attributes=geo.attributes;g.index=geo.index;g.userData.shared=true; /* 共用頂點，只有範圍不同 */
    const box=new THREE.Box3();let far=0;const im=new THREE.InstancedMesh(g,mat,part.length);
    part.forEach(([m,col],i)=>{im.setMatrixAt(i,m);c.set(col);im.setColorAt(i,c);box.expandByPoint(_ps.setFromMatrixPosition(m));far=Math.max(far,m.getMaxScaleOnAxis());});
    g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());g.boundingSphere.radius+=reach*far;
    im.castShadow=!!shadow;im.receiveShadow=true;if(depthMat)im.customDepthMaterial=depthMat;world.add(im);if(made)made.push(im);
    if(reach*far<2.2)SMALL_LOD.push([g.boundingSphere.center,im,g.boundingSphere.radius]);}}
/* 寫實畫質的軌道：倒角枕木、扣件與一顆顆的道碴。每 60 公尺一段，道碴只畫近處 */
const TRACK_LOD=[],HOUSE_LOD=[];
function buildTrackHQ(){
  const S1=mkS(),SEGL=60,n=Math.ceil(L/SEGL),gap=0.72,per=190,total=Math.floor(L/gap),step=L/total;TRACK_LOD.length=0;
  const l=[],A=grp(l,0,0,0,0);A(RB(0.36,0.03,0.2,0.008),0xffffff,0,0,0);for(const s of [-1,1]){A(RB(0.07,0.05,0.12,0.012),0xffffff,s*0.1,0.03,0);A(Cy(0.02,0.02,0.07,6),0xffffff,s*0.14,0.05,0);}
  const clip=mergeGeos(l),slp=RB(2.6,0.2,0.27,0.025),rock=new THREE.OctahedronGeometry(1,0),c=new THREE.Color();
  // 打散規則八面體的尖角，讓道碴在斜射光下不會像一排白色晶體。
  const pos=rock.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    pos.setXYZ(i,x+0.31*y-0.17*z,0.78*y+0.23*x+0.12*z,z+0.22*y-0.15*Math.abs(x));
  }
  rock.computeVertexNormals();
  const wood=shadeInTunnel(addDetail(TM({color:0xffffff}),OBJ_TEX,1.3,2),0.34),iron=shadeInTunnel(new STD({color:0x6a4a3a,metalness:0.55,roughness:0.65}),0.08),stone=shadeInTunnel(TM({color:0xffffff,roughness:0.95,flatShading:true}),0.34);
  const share=g=>{const q=new THREE.BufferGeometry();q.attributes=g.attributes;q.index=g.index;q.userData.shared=true;return q;};
  let k=0;for(let q=0;q<n;q++){
    const s0=q*SEGL,s1=Math.min(L,s0+SEGL),k0=k;while(k<total&&k*step<s1)k++;const m=k-k0,ms=Math.floor((s1-s0)*per);sampleTrack((s0+s1)/2,S1);
    const ball=new THREE.Sphere(S1.p.clone(),SEGL*0.62+3),a=new THREE.InstancedMesh(share(slp),wood,m),b=new THREE.InstancedMesh(share(clip),iron,m*2),r=new THREE.InstancedMesh(share(rock),stone,ms);
    for(let i=0;i<m;i++){sampleTrack((k0+i)*step,S1);const j=(Math.random()-0.5)*0.02;dummy.scale.set(1,1,1);dummy.position.set(S1.p.x,S1.p.y-0.04,S1.p.z);dummy.lookAt(S1.p.x+S1.t.x,S1.p.y-0.04+S1.t.y,S1.p.z+S1.t.z);dummy.rotateY(j);dummy.updateMatrix();a.setMatrixAt(i,dummy.matrix);
      const v=0.8+Math.random()*0.4;a.setColorAt(i,c.setRGB(0.40*v,0.31*v,0.25*v));for(const o of [-0.76,0.76]){dummy.position.set(S1.p.x-S1.t.z*o,S1.p.y+0.068,S1.p.z+S1.t.x*o);dummy.updateMatrix();b.setMatrixAt(i*2+(o>0?1:0),dummy.matrix);}}
    for(let i=0;i<ms;i++){sampleTrack(s0+Math.random()*(s1-s0),S1);const o=(Math.random()-0.5)*6.38,e=Math.abs(o),horizontal=Math.hypot(S1.t.x,S1.t.z)||1;
      dummy.position.set(S1.p.x-S1.t.z*o/horizontal,S1.p.y-0.085-Math.max(0,e-2.3)*0.9,S1.p.z+S1.t.x*o/horizontal);dummy.rotation.set(Math.random()*6,Math.random()*6,0);const w=0.034+Math.random()*0.047;dummy.scale.set(w*1.2,w*0.8,w);dummy.updateMatrix();r.setMatrixAt(i,dummy.matrix);const v=0.25+Math.random()*0.19;r.setColorAt(i,c.setRGB(v,v*0.93,v*0.86));}
    for(const x of [a,b,r]){if(!x.count)continue; /* 最後一段可能短到放不下一根枕木，空的模型會讓繪圖出錯 */
      x.geometry.boundingSphere=ball;x.receiveShadow=true;world.add(x);}TRACK_LOD.push([ball.center,r,70],[ball.center,b,45]);}
}
function updLOD(){
  for(const [c,m,r] of SMALL_LOD)m.visible=c.distanceTo(camera.position)<300+r;
  for(const [c,m,d] of TRACK_LOD)m.visible=c.distanceTo(camera.position)<d+34;
  for(const [c,m,r] of TREE_LOD)m.visible=c.distanceTo(camera.position)<r;
  for(const [c,m,d2] of nearFoliage)m.visible=c.distanceToSquared(camera.position)<d2;
  for(const [c,m,d,low] of TOWN_LOD){m.visible=c.distanceTo(camera.position)<d;if(low)low.visible=!m.visible;}
  updDesert();
  for(const [ball,a,b,d,ghost] of HOUSE_LOD){
    const far=ball.center.distanceTo(camera.position),near=far<d,own=far<SHADOW_NEAR+ball.radius*0.5;
    for(const m of a){m.visible=near;if(m.material===vcMat)m.castShadow=own;}
    for(const m of b)m.visible=!near;ghost.visible=near&&!own;}
}
const unitBox=Bx(1,1,1);unitBox.userData.keep=true;
