/* 蒸汽煙霧與下雨 */
'use strict';

/* ================= smoke ================= */
const smoke=[];for(let i=0;i<180;i++){const m=new THREE.SpriteMaterial({map:CLOUD_TEX,color:0xeeeeee,transparent:true,depthWrite:false,opacity:0,rotation:Math.random()*6.28});const s=new THREE.Sprite(m);s.visible=false;scene.add(s);smoke.push({s,v:new THREE.Vector3(),life:0,max:1,g:3.2,a:0.6,s0:1.2});}
let smokeIdx=0;const _sp=new THREE.Vector3(),_dir=new THREE.Vector3();
function spawn(wp,vx,vy,vz,max,s0,g,a){const p=smoke[smokeIdx++%smoke.length];p.s.position.copy(wp);p.v.set(vx,vy,vz);p.life=0;p.max=max;p.s0=s0;p.g=g;p.a=a;p.soot=0;p.plume=false;const u=tunnelAt(sHead);p.dark=smooth(-3,15,u);p.cap=u>-1?loco.position.y+6.35:1e9;p.a*=1-0.5*p.dark;p.s.visible=true;p.s.scale.setScalar(s0);return p;}
// 停車時排氣先從煙囪上升，再被山風帶向車尾。固定發射間距讓慢速裝置也有連續的煙柱。
let steamClock=0;
function idleSteam(dt){
  steamClock+=dt;
  const pulse=0.5+0.5*Math.sin(elapsed*3.2);
  while(steamClock>=0.08){
    steamClock-=0.08;
    loco.localToWorld(_sp.copy(smokeLocal));
    const p=spawn(_sp,-_dir.x*0.34,2.55+pulse*0.65,-_dir.z*0.34,4.2+Math.random()*1.4,
      0.82+0.22*pulse,1.95+Math.random()*0.65,0.19+0.13*pulse);
    p.plume=true;
    p.phase=elapsed*2.1+Math.random()*1.5;
    p.soot=0.27+0.12*pulse;
    const drift=2.25+0.65*Math.sin(elapsed*1.2)+Math.random()*0.6;
    p.wx=-_dir.x*drift;
    p.wz=-_dir.z*drift;
  }
}
/* 柴油機的排煙：怠速時幾乎看不見，加大動力才明顯 */
let fumeClock=0;
function exhaust(dt){
  for(fumeClock+=dt;fumeClock>0.055;fumeClock-=0.055){
    loco.localToWorld(_sp.set((Math.random()-0.5)*0.3,3.95,-1.6+(Math.random()-0.5)*0.6));
    const p=spawn(_sp,_dir.x*speed*0.35+(Math.random()-0.5)*0.5,2.2+throttle*3.6,_dir.z*speed*0.35+(Math.random()-0.5)*0.5,1+Math.random()*0.9,0.34,1.5,0.05+0.2*throttle);
    p.soot=0.6;
  }
}
function puff(strength){if(train.kind!=='steam')return;loco.localToWorld(_sp.copy(smokeLocal));spawn(_sp,(Math.random()-0.5)*0.8+_dir.x*speed*0.25,2.5+strength*4+Math.random(),(Math.random()-0.5)*0.8+_dir.z*speed*0.25,3+Math.random()*2.5,1.2,2.6,0.54);
  smoke[(smokeIdx-1)%smoke.length].soot=Math.min(0.7,strength*0.57);
}
function steamCyl(){if(train.kind!=='steam')return;for(const c of cylLocal){loco.localToWorld(_sp.copy(c));const side=new THREE.Vector3(c.x>0?1:-1,0,0).transformDirection(loco.matrixWorld);spawn(_sp,side.x*3+(Math.random()-0.5),0.6+Math.random(),side.z*3+(Math.random()-0.5),1.2+Math.random()*0.6,0.5,2.2,0.7);}}
function updSmoke(dt,dim){for(const p of smoke){if(!p.s.visible)continue;p.life+=dt;if(p.life>p.max){p.s.visible=false;continue;}
  p.s.position.addScaledVector(p.v,dt);
  if(p.plume){
    const t=p.life,eddy=t*2.5+p.phase,wind=1-Math.exp(-1.8*t);
    p.v.set(wind*(p.wx+Math.cos(eddy)*0.74),0.56+(p.v.y-0.56)*Math.exp(-dt*1.35)+dt*Math.sin(eddy)*0.58,
      wind*(p.wz+Math.sin(eddy)*0.74));
  }else{p.v.multiplyScalar(1-dt*0.6);p.v.y+=dt*0.4;p.v.x+=dt*0.5;}
  if(p.s.position.y>p.cap){p.s.position.y=p.cap;p.v.y=0;}
  const k=p.life/p.max;p.s.scale.setScalar(p.cap<1e8?Math.min(p.s0+p.life*p.g,4.2):p.s0+p.life*p.g);
  p.s.material.opacity=(1-k)*(1-k)*p.a;p.s.material.color.setScalar((0.12+1.02*dim)*(1-p.soot*(1-k))*(1-0.86*p.dark));
  if(p.dark>0)p.s.material.opacity*=lerp(1,smooth(3,13,p.s.position.distanceTo(camera.position)),p.dark);
  if(p.plume){
    p.s.material.opacity*=smooth(0,0.14,p.life);
    p.s.material.color.multiplyScalar(0.88+0.20*smooth(0.2,1.5,p.life)+0.18*Math.sin(p.phase));
    p.s.scale.x*=1+0.25*k;
  }
  if(golden>0){const c=p.s.material.color;c.setRGB(c.r*(1+0.10*golden),c.g*(1-(0.05+0.13*nightF)*golden),c.b*(1-(0.24-0.12*nightF)*golden));} /* 夕陽把蒸汽染成金色 */
  p.s.material.rotation+=dt*(0.14+p.a*0.22);p.v.z+=dt*0.45*Math.sin(elapsed*0.54+p.life*1.8);}}

/* ================= rain ================= */
const RN=3500;const rainGeo=new THREE.BufferGeometry();const rainPos=new Float32Array(RN*6);
for(let i=0;i<RN;i++){const x=(Math.random()-0.5)*140,y=Math.random()*90,z=(Math.random()-0.5)*140;rainPos.set([x,y,z,x+0.15,y+1.4,z],i*6);}
rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
const rainMat=new THREE.LineBasicMaterial({color:0xb8cce0,transparent:true,opacity:0,depthWrite:false});const rain=new THREE.LineSegments(rainGeo,rainMat);rain.frustumCulled=false;scene.add(rain);
function updRain(dt){if(rainAmt<0.01){rain.visible=false;return;}rain.visible=true;rain.position.set(camera.position.x,camera.position.y-45,camera.position.z);
  for(let i=0;i<RN;i++){const o=i*6;let y=rainPos[o+1]-55*dt;if(y<0){y+=90;const x=(Math.random()-0.5)*140,z=(Math.random()-0.5)*140;rainPos[o]=x;rainPos[o+2]=z;rainPos[o+3]=x+0.15;rainPos[o+5]=z;}rainPos[o+1]=y;rainPos[o+4]=y+1.4;}
  rainGeo.attributes.position.needsUpdate=true;rainMat.opacity=(0.055+0.115*dayF)*rainAmt*(1-camTun);}
