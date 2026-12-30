/* 火車頭、煤水車、車廂 */
'use strict';

/* ================= train ================= */
const K={red:0x8f1d18,mar:0x641512,blk:0x26262a,gold:0xc99448,dark:0x3a3a40,sil:0xb8bcc4,wood:0x6b4a32,cream:0xe6d8b4};
const wheels=[];const wheelCache={};
function wheelGeo(r,driver){const key=r+'_'+driver;if(wheelCache[key])return wheelCache[key];const g=wheelHQ(r,driver);g.userData.keep=true;return wheelCache[key]=g;}
function addWheel(r,x,z,parent,driver,ph){const m=new THREE.Mesh(wheelGeo(r,driver),trainMetal);m.castShadow=true;m.position.set(Math.sign(x)*0.772,r,z);m.rotation.x=ph||0;if(x<0)m.rotation.y=Math.PI;parent.add(m);wheels.push({g:m,r,ph:ph||0});return m;}
/* gap：和後一節車的距離補正，讓緩衝器剛好相碰（車頭的模型比它的 len 短，所以是負的） */
const vehicles=[];
/* locomotive */
const loco=new THREE.Group();
locoHQ(loco);
for(const z of [2.85,0.95,-0.95])for(const x of [-0.85,0.85])addWheel(0.85,x,z,loco,true,x>0?Math.PI/2:0);
for(const x of [-0.85,0.85]){addWheel(0.45,x,4.75,loco,false);addWheel(0.5,x,-4.7,loco,false);}
const rodSet=[];
for(const s of [-1,1]){const ph=s>0?Math.PI/2:0;const mk=(g,c)=>{const m=new THREE.Mesh(g,new STD({color:c,metalness:0.9,roughness:0.28}));m.castShadow=true;loco.add(m);return m;};
  rodSet.push({ph,x:s*1.01,x2:s*1.2,coupling:mk(rodHQ(3.8,0.07,0.14,[-1.9,0,1.9]),0xcfd3d8),main:mk(rodHQ(2.1,0.07,0.16,[-1.05,1.05]),0xcfd3d8),cross:mk(RB(0.14,0.3,0.4,0.03),0x888888),piston:mk(CyZ(0.035,0.035,1,14),0xdfe3e8)});}
const smokeLocal=new THREE.Vector3(0,5.15,5.3);const cylLocal=[new THREE.Vector3(-1.2,0.75,5.0),new THREE.Vector3(1.2,0.75,5.0)];
const headlight=new THREE.SpotLight(0xffe7b0,0,150,0.42,0.55,1.2);headlight.position.set(0,3.95,6.1);loco.add(headlight);headlight.target.position.set(0,0,40);loco.add(headlight.target);
const headGlow=new THREE.Sprite(glowMat);headGlow.position.set(0,4,6.15);headGlow.scale.setScalar(2.8);loco.add(headGlow);
{
  const spill=new THREE.PointLight(0xffbf79,0,3.5,2);
  spill.position.set(0,3.82,6.77);loco.add(spill);loco.userData.spill=spill;
  for(const side of [-1,1]){
    const marker=new THREE.Sprite(glowMat);
    marker.position.set(side*1.15,1.8,6.24);marker.scale.setScalar(0.84);loco.add(marker);
  }
}
vehicles.push({g:loco,len:13.0,inset:2.6,gap:-0.3});
/* tender */
const tender=new THREE.Group();
tenderHQ(tender);
for(const z of [-2.1,0,2.1])for(const x of [-0.85,0.85])addWheel(0.5,x,z,tender,false);
vehicles.push({g:tender,len:6.5,inset:1.3,gap:0.75});
/* carriages */
const UPH=[0x9b2d30,0x2d4f8c,0x3d6b4f];const BODY=[0x24503c,0x243f66,0x6e2626];
for(let c=0;c<3;c++){const car=new THREE.Group();carHQ(car,c);
  for(const bz of [-3.8,3.8])for(const dz of [-0.9,0.9])for(const x of [-0.85,0.85])addWheel(0.48,x,bz+dz,car,false);
  vehicles.push({g:car,len:11.6,inset:1.8,gap:c<2?0.5:0});}
vehicles.forEach(v=>scene.add(v.g));
const TRAIN_LEN=vehicles.reduce((a,v)=>a+v.len+v.gap,0);
const axleOffsets=[];{let s=0;for(const v of vehicles){axleOffsets.push(s+v.inset-0.9,s+v.inset+0.9,s+v.len-v.inset-0.9,s+v.len-v.inset+0.9);s+=v.len+v.gap;}}
