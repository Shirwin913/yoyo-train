/* 人物模型：固定不動的乘客，以及會走路、撐傘的行人 */
'use strict';

const whiteMat=addDetail(keep(TM({color:0xffffff})),OBJ_TEX,1.2,2);

/* ================= people ================= */
const SKIN=[0xf1c9a5,0xe0ac80,0xc68b59,0x8d5a3b,0xf5d6be];const HAIR=[0x2b1d14,0x4a3424,0x111111,0x8a6a3a,0xc9a86a,0x777777];
/* 衣著的顏色：偏自然的染色布料 */
const CLOTH=[0x9c3f38,0x45688f,0xb98a45,0x55764f,0x6f5580,0xd8d2c2,0x39465a,0xa5653a,0x4b8078,0xb98494,0x7d8b99,0x5b4636,0xc7b48c,0x334d44],TROUSER=[0x2c3644,0x3b4654,0x6d716f,0x3b3029,0x26384f,0x7a6a52,0x4c4f42,0x8a8474];
/* 身體的零件標記：腿、手臂會擺動，傘只在下雨時出現 */
const LIMB={body:0,leg:1,arm:2,umbrella:3,skirt:4,head:5,paw:6,tail:7};
/* 畫一個人。put(幾何, 顏色或 'skin'|'top'|'low'|'hair'|'extra', 部位, 左右)；o 決定穿著 */
function figure(put,o){
  const sit=o.sit,oy=sit?-0.33:0,y=v=>v+oy,B=(r,ws,hs)=>new THREE.SphereGeometry(r,ws,hs),{body,leg,arm,umbrella,skirt,head}=LIMB,shoe=o.shoe||0x2a1d16;
  const q=(g,c,x,Y,z,part,s)=>put(g.translate(x||0,Y||0,z||0),c,part||body,s||0);
  const bare=o.skirt?'skin':'low';
  for(const s of [-1,1]){
    if(sit){q(limb([s*0.095,0.58,0],[s*0.1,0.55,0.38],0.085,0.066,10),'low');q(B(0.067,10,8),'low',s*0.1,0.55,0.38);q(limb([s*0.1,0.55,0.38],[s*0.1,0.1,0.4],0.063,0.046,10),bare);q(RB(0.09,0.08,0.24,0.035),shoe,s*0.1,0.045,0.45);}
    else{q(limb([s*0.085,0.9,0],[s*0.095,0.5,0.015],0.088,0.062,10),'low',0,0,0,leg,s);q(B(0.0625,10,8),bare,s*0.095,0.5,0.015,leg,s);q(limb([s*0.095,0.5,0.015],[s*0.1,0.08,0],0.062,o.skirt?0.038:0.047,10),bare,0,0,0,leg,s);
      if(o.boots)q(limb([s*0.099,0.30,0.004],[s*0.1,0.05,0],0.058,0.054,10),shoe,0,0,0,leg,s);q(RB(0.09,0.085,0.25,0.035),shoe,s*0.1,0.045,0.05,leg,s);}
    const hy=sit?0.72:0.868,hz=sit?0.3:0.035,ex=sit?0.24:0.232,ey=sit?0.92:1.11,ez=sit?0.06:-0.012,sleeve=o.short?'skin':'top';
    q(B(0.06,12,10),'top',s*0.172,y(1.375),0,arm,s);q(limb([s*0.176,y(1.375),0],[s*ex,ey,ez],0.058,0.046,12),'top',0,0,0,arm,s);q(B(0.046,10,8),sleeve,s*ex,ey,ez,arm,s);q(limb([s*ex,ey,ez],[s*(ex-0.01),hy,hz],0.046,0.034,12),sleeve,0,0,0,arm,s);q(B(0.044,8,8).scale(0.8,1.25,0.9),'skin',s*(ex-0.012),hy-0.045,hz+0.01,arm,s);
    q(B(0.024,6,6).scale(0.5,1,0.8),'skin',s*0.108,y(1.63),0,head);q(B(0.014,8,6),0x1d1a18,s*0.042,y(1.645),0.099,head);q(Bx(0.04,0.01,0.012),'hair',s*0.042,y(1.678),0.102,head);
    if(o.glasses){q(new THREE.TorusGeometry(0.026,0.0035,6,16),0x26201c,s*0.042,y(1.645),0.114,head);q(Bx(0.004,0.006,0.1),0x26201c,s*0.104,y(1.65),0.06,head);}
  }
  const wide=o.skirt||o.dress?0.93:1;
  q(lathe(o.coat&&!sit?[[0,0.56],[0.215,0.56],[0.19,0.95],[0.165,1.08],[0.18,1.28],[0.18,1.35],[0.155,1.415],[0.1,1.458],[0.055,1.48]]:[[0,0.84],[0.165,0.84],[0.17,0.92],[0.150*wide,1.05],[0.175*wide,1.26],[0.178*wide,1.34],[0.155,1.41],[0.1,1.455],[0.055,1.48]],22).scale(1,1,0.68),'top',0,oy,0);
  if(o.skirt&&!sit){const S=[];for(let i=0;i<=5;i++)S.push([lerp(0.158,0.262,Math.pow(i/5,0.75)),0.965-i*0.092]);S.reverse();q(lathe([[0.17,0.51],...S],24).scale(1,1,0.86),o.dress?'top':'low',0,0,0,skirt);}
  else if(o.skirt)q(lathe([[0.2,0.5],[0.19,0.62],[0.15,0.66]],18).scale(1,1,1.5),'low',0,0,0.12);
  q(lathe([[0.158,0.905],[0.172,0.915],[0.172,0.945],[0.158,0.955]],18).scale(1,1,0.69),o.dress?'extra':0x2a2018,0,oy,0);
  q(new THREE.TorusGeometry(0.062,0.018,6,16).rotateX(Math.PI/2-0.15),o.collar||0xe4decd,0,y(1.475),0.004);q(Cy(0.046,0.052,0.12,10),'skin',0,y(1.51),0);
  if(!o.short)for(let i=0;i<3;i++)q(B(0.009,6,4),0xe8e2d0,0,y(1.34-i*0.1),0.123);
  if(o.scarf){q(new THREE.TorusGeometry(0.074,0.032,8,18).rotateX(Math.PI/2-0.2),'extra',0,y(1.475),0.006);q(RB(0.07,0.3,0.025,0.01),'extra',0.05,y(1.32),0.128);}
  if(o.apron&&!sit){q(plate([[-0.13,0.55],[0.13,0.55],[0.155,0.95],[0.09,1.3],[-0.09,1.3],[-0.155,0.95]],[],0.012),'extra',0,0,0.133);for(const s of [-1,1])q(limb([s*0.085,1.3,0.13],[s*0.06,1.47,0.04],0.008),'extra');}
  /* 頭、鼻子、嘴、頭髮 */
  const big=o.kid?1.2:1,H=(g,c,x,Y,z)=>q(g.scale(big,big,big),c,x*big,y(1.635)+(o.kid?0.02:0)+(Y-1.635)*big,z*big,head);
  H(B(0.118,20,16).scale(0.9,1.14,0.98),'skin',0,1.635,0);H(B(0.018,8,6).scale(0.8,1.2,1),'skin',0,1.622,0.113);H(Bx(0.045,0.009,0.01),0x9a4f45,0,1.578,0.1);
  H(new THREE.SphereGeometry(0.122,18,10,0,Math.PI*2,0,Math.PI*0.52).scale(0.92,1.12,1.0).rotateX(-0.32),'hair',0,1.65,-0.008);
  if(o.hair==='long')H(lathe([[0.03,-0.17],[0.08,-0.13],[0.1,0],[0.085,0.08]],14).scale(1,1,0.6),'hair',0,1.6,-0.06);
  if(o.hair==='bun')H(B(0.052,12,10),'hair',0,1.735,-0.085);
  if(o.hair==='tails')for(const s of [-1,1]){H(limb([s*0.10,0.045,-0.03],[s*0.155,-0.085,-0.05],0.03,0.02,8),'hair',0,1.635,0);}
  if(o.beard)H(new THREE.SphereGeometry(0.1,14,8,0,Math.PI*2,Math.PI*0.55,Math.PI*0.45).scale(0.86,1.15,0.98),'hair',0,1.625,0.016);
  if(o.hat){const hc=o.hat===true?0x5a4030:o.hat;H(lathe([[0,0],[0.19,0],[0.195,0.01],[0.13,0.022],[0.118,0.03],[0.112,0.1],[0.08,0.118],[0,0.11]],24),hc,0,1.725,-0.01);H(lathe([[0.121,0.03],[0.123,0.05],[0.115,0.055]],24),0x1f1a16,0,1.725,-0.01);}
  if(o.cap){H(new THREE.SphereGeometry(0.128,18,8,0,Math.PI*2,0,Math.PI*0.45).scale(0.94,1.05,1.02),'extra',0,1.67,-0.004);H(RB(0.15,0.014,0.11,0.006),'extra',0,1.70,0.14);}
  /* 隨身的東西 */
  if(o.bag&&!sit){q(RB(0.11,0.24,0.32,0.03),'extra',-0.275,0.66,0.045,arm,-1);q(new THREE.TorusGeometry(0.06,0.012,6,12,Math.PI).rotateY(Math.PI/2),0x2a1c12,-0.275,0.78,0.045,arm,-1);}
  if(o.pack){q(RB(0.25,0.34,0.14,0.05),'extra',0,y(1.2),-0.185);q(RB(0.18,0.14,0.06,0.025),'extra',0,y(1.1),-0.27);for(const s of [-1,1])q(tube([[s*0.1,y(1.40),-0.11],[s*0.105,y(1.43),0.02],[s*0.105,y(1.3),0.115],[s*0.12,y(1.1),0.02]],0.013,6),'extra');}
  if(o.cane&&!sit){q(limb([0.225,0.83,0.09],[0.235,0.02,0.12],0.011),0x5a3a22,0,0,0,arm,1);q(tube([[0.225,0.83,0.09],[0.224,0.87,0.08],[0.224,0.87,0.03],[0.225,0.84,0.015]],0.012,6),0x5a3a22,0,0,0,arm,1);}
  if(o.umbrella){const P=[],N=[],n=8,R=0.54,X=0.12,Z=0.16,Y=1.98;for(let i=0;i<n;i++){const a=i/n*6.283,b=(i+1)/n*6.283,at=(t,k)=>[X+Math.cos(t)*R*k,Y+0.2*(1-k*k),Z+Math.sin(t)*R*k];for(const [u,v] of [[0,0.5],[0.5,1]]){const f=[at(a,u),at(b,u),at(b,v),at(a,v)];for(const t of [[0,1,2],[0,2,3],[0,2,1],[0,3,2]])t.forEach(k=>{P.push(...f[k]);N.push((f[k][0]-X)*0.9,0.9,(f[k][2]-Z)*0.9);});}}
    q(rawGeo(P,N),'extra',0,0,0,umbrella);q(limb([0.2,1.18,0.27],[X,Y+0.24,Z],0.009),0x2a2a2a,0,0,0,umbrella);q(limb([0.2,1.2,0.27],[0.206,1.1,0.29],0.016),0x5a3a22,0,0,0,umbrella);}
}
/* 站台與車廂裡的人各穿各的。抽亂數的次數固定，地圖才不會因為衣服不同而改變 */
function dress(rnd,sit){
  let key=7;const d=()=>{const v=rnd();key=(Math.imul(key,31)+Math.floor(v*1e6))|0;return v;};
  const sk=SKIN[Math.floor(d()*SKIN.length)];for(let i=0;i<4;i++)d();if(!sit)d();d();d();if(!sit){if(d()<0.35)d();if(d()<0.3)d();}
  const own=mulberry32(key),one=a=>a[Math.floor(own()*a.length)];
  return {own,one,col:{skin:sk,top:one(CLOTH),low:one(TROUSER),hair:one(HAIR),extra:one(CLOTH)}};
}
const OUTFITS=[
  {}, /* 襯衫長褲 */
  {skirt:true,hair:'long',bag:true,shoe:0x5a2f26},
  {coat:true,hat:0x4a3a2c,shoe:0x1c1714,scarf:true},
  {hair:'bun',pack:true,short:true},
  {kid:true,cap:true,pack:true,short:true},
  {kid:true,skirt:true,dress:true,hair:'tails',shoe:0x8c3328,short:true},
  {cane:true,glasses:true,coat:true,beard:true,cap:true},
  {apron:true,short:true,boots:true}
].map(o=>Object.assign({umbrella:true},o));
function person(list,x,y,z,ry,rnd,sitting){
  const {own,one,col}=dress(rnd,sitting),i=one([0,0,1,1,2,3,3,5,6]),o=Object.assign({},OUTFITS[i],{sit:sitting,umbrella:false,kid:false,cane:false});if(sitting)o.pack=false;
  const A=grp(list.people=list.people||[],x,y,z,ry);figure((g,c)=>A(g,typeof c==='string'?col[c]:c),o);
}

/* ---------- 會動的行人：同一種打扮的人一次畫完，走路的動作在顯示卡上算 ---------- */
const FOLK_GLSL=`
attribute vec4 rig,aWalk,aDye;attribute float aExtra;uniform vec4 forestWind;
vec3 dyeOf(float v){float r=floor(v/65536.);v-=r*65536.;float g=floor(v/256.);return vec3(r,g,v-g*256.)/255.;}
void bendAt(inout vec3 p,inout vec3 n,float y,float z,float a){float c=cos(a),s=sin(a);vec2 d=vec2(p.y-y,p.z-z);p.yz=vec2(y+d.x*c-d.y*s,z+d.x*s+d.y*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);}
void folkMove(inout vec3 p,inout vec3 n){
  float part=mod(rig.x,16.),ph=aWalk.x+(rig.w>0.?0.:3.14159),go=aWalk.y,t=forestWind.x+aWalk.x*1.7;
  if(part==1.){ /* 腿：往前跨的時候膝蓋彎起來 */
    float k=smoothstep(0.55,0.45,p.y);bendAt(p,n,0.5,0.015,k*go*1.05*max(0.,cos(ph)+0.12));bendAt(p,n,0.9,0.,-go*0.50*sin(ph));
  }else if(part==2.){
    float hold=(rig.w>0.?aWalk.w:0.),k=smoothstep(1.16,1.06,p.y);
    bendAt(p,n,1.11,-0.01,-k*mix(0.16+go*0.38,1.9,max(hold,aWalk.z)));bendAt(p,n,1.375,0.,mix(go*0.46*sin(ph),-0.35,max(hold,aWalk.z*0.6)));
  }else if(part==3.){if(aWalk.w<0.5)p=vec3(0.,1.,0.);}
  else if(part==4.){float k=smoothstep(0.95,0.5,p.y);p.z+=k*go*0.07*sin(aWalk.x*2.);p.x+=k*0.02*sin(aWalk.x+p.z*9.)*go+k*0.012*sin(t*1.3);}
  else if(part==5.){float a=0.35*sin(t*0.31)*sin(t*0.13)*(1.-go*0.6),c=cos(a),s=sin(a);p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);}
  else if(part==6.)bendAt(p,n,rig.y,rig.z,-go*0.55*sin(ph));
  else if(part==7.)p.x+=(rig.z-p.z)*0.5*sin(t*7.);
  if(rig.y<0.5&&part<6.){p.y+=go*0.022*abs(cos(aWalk.x))-0.012*go;p.x+=(1.-go)*0.014*sin(t*0.8)*p.y+go*0.012*sin(aWalk.x);p.z+=go*0.03*p.y;}
}
`;
const folkMat=keep(TM({vertexColors:true,roughness:0.88})),folkDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
for(const m of [folkMat,folkDepth]){
  m.onBeforeCompile=sh=>{sh.uniforms.forestWind=forestWind;
    sh.vertexShader=FOLK_GLSL+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{vec3 fn=vec3(0.,1.,0.);folkMove(transformed,fn);}')
      .replace('#include <beginnormal_vertex>',m===folkMat?'#include <beginnormal_vertex>\n{vec3 fp=position;folkMove(fp,objectNormal);}':'#include <beginnormal_vertex>')
      .replace('#include <color_vertex>','#include <color_vertex>\n{float d=floor(rig.x/16.);if(d>0.5)vColor.rgb=dyeOf(d<1.5?aDye.x:d<2.5?aDye.y:d<3.5?aDye.z:d<4.5?aDye.w:aExtra);}');};
  m.customProgramCacheKey=()=>'folk'+(m===folkMat);
}
const DYE={skin:1,top:2,low:3,hair:4,extra:5};
function rigged(draw){
  const l=[],rig=[];draw((g,c,part,s,py,pz)=>{const n=g.index?g.toNonIndexed():g;l.push([n,typeof c==='string'?0xffffff:c]);const d=(typeof c==='string'?DYE[c]:0)*16+part;for(let i=0;i<n.attributes.position.count;i++)rig.push(d,py||0,pz||0,s||0);});
  const g=mergeGeos(l);g.deleteAttribute('surf');g.setAttribute('rig',new THREE.Float32BufferAttribute(rig,4));g.userData.keep=true;return g;
}
const DOG_GEO=rigged(put=>{const S=(r,a,b,c)=>new THREE.SphereGeometry(r,14,10).scale(a,b,c),f='top',{body,paw,tail}=LIMB;
  put(S(0.13,0.85,0.95,2.0).translate(0,0.40,0),f,body,0,1);put(S(0.12,0.9,1.05,1.0).translate(0,0.42,0.16),f,body,0,1);put(limb([0,0.46,0.22],[0,0.60,0.34],0.075,0.06,10),f,body,0,1);put(S(0.085,0.95,0.95,1.1).translate(0,0.63,0.37),f,body,0,1);put(limb([0,0.61,0.42],[0,0.595,0.52],0.045,0.032,10),f,body,0,1);put(S(0.018,1,1,1).translate(0,0.61,0.525),0x14100e,body,0,1);put(new THREE.TorusGeometry(0.068,0.012,6,18).rotateX(1.0).translate(0,0.53,0.28),'extra',body,0,1);
  for(const s of [-1,1]){put(S(0.04,0.5,1.3,0.8).translate(s*0.075,0.635,0.35),'hair',body,0,1);put(S(0.01,1,1,1).translate(s*0.035,0.66,0.445),0x14100e,body,0,1);for(const z of [-0.18,0.18])put(limb([s*0.06,0.40,z],[s*0.06,0.02,z+0.01],0.036,0.024,8),f,paw,s*z,0.38,z);}
  put(limb([0,0.46,-0.24],[0,0.62,-0.42],0.026,0.012,8),f,tail,0,1,-0.24);});
const FOLK_GEO=OUTFITS.map(o=>rigged(put=>figure(put,o))).concat([DOG_GEO]),DOG=FOLK_GEO.length-1;
/* 一種打扮一個模型；每格重新填入看得見的人 */
const FOLK_MAX=48;
const FOLK_MESH=FOLK_GEO.map(geo=>{
  const m=new THREE.InstancedMesh(geo,folkMat,FOLK_MAX);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.customDepthMaterial=folkDepth;m.count=0;m.visible=false;
  for(const [k,n] of [['aWalk',4],['aDye',4],['aExtra',1]])geo.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(FOLK_MAX*n),n).setUsage(THREE.DynamicDrawUsage));
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);return m;
});
/* 一個人的長相：kind 是打扮，顏色固定，rainy 表示下雨會撐傘 */
function newFolk(kind,rnd,more){
  const pick=a=>a[Math.floor(rnd()*a.length)],kid=kind===4||kind===5,old=kind===6,fur=pick([0x9a6b3f,0x2c2522,0xd9c6a0,0xe6e0d2,0x6b4a30]);
  return Object.assign({kind,size:kid?0.62+0.14*rnd():(kind===1||kind===3||old?0.94:1.0)*(0.95+0.09*rnd()),phase:rnd()*6.28,go:0,pose:0,rainy:rnd()<0.85,x:0,y:0,z:0,ry:0,
    dye:kind===DOG?[0,fur,0,pick([fur,0x3a2a20]),pick([0xa8322a,0x2f5c86])]:[pick(SKIN),pick(CLOTH),pick(TROUSER),old?pick([0xb9b6b0,0x8d8a86]):pick(HAIR.slice(0,5)),pick(CLOTH)]},more||{});
}
const _fm=new THREE.Matrix4(),_fq=new THREE.Quaternion(),_fs=new THREE.Vector3(),_fp=new THREE.Vector3(),FOLK_FAR=190;
function drawFolk(folk){
  const n=FOLK_MESH.map(()=>0),dir=camera.getWorldDirection(_v),c=camera.position;
  for(const f of folk){
    const dx=f.x-c.x,dy=f.y-c.y,dz=f.z-c.z,d=Math.hypot(dx,dy,dz);if(f.hidden||d>FOLK_FAR||(d>25&&dx*dir.x+dy*dir.y+dz*dir.z<0))continue; /* 太遠或在鏡頭後面的不畫 */
    const i=n[f.kind];if(i>=FOLK_MAX)continue;n[f.kind]++;const m=FOLK_MESH[f.kind],a=m.geometry.attributes;
    m.setMatrixAt(i,_fm.compose(_fp.set(f.x,f.y,f.z),_fq.setFromAxisAngle(_up,f.ry),_fs.setScalar(f.size)));
    a.aWalk.setXYZW(i,f.phase,f.go,f.pose,rainAmt>0.35&&f.rainy&&!f.roof&&f.kind!==DOG?1:0);a.aDye.setXYZW(i,f.dye[0],f.dye[1],f.dye[2],f.dye[3]);a.aExtra.setX(i,f.dye[4]);
  }
  FOLK_MESH.forEach((m,k)=>{m.count=n[k];m.visible=n[k]>0;if(n[k]){m.instanceMatrix.needsUpdate=true;for(const e of ['aWalk','aDye','aExtra'])m.geometry.attributes[e].needsUpdate=true;}});
}
