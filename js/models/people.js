/* 人物模型：固定不動的乘客，以及會走路、撐傘的行人 */
'use strict';

const whiteMat=addDetail(keep(TM({color:0xffffff})),OBJ_TEX,1.2,2);

/* ================= people ================= */
const SKIN=[0xd8a785,0xc99470,0xa87450,0x74492f,0xdfb49a];const HAIR=[0x2b1d14,0x4a3424,0x111111,0x8a6a3a,0xc9a86a,0x777777];
/* 衣著的顏色：偏自然的染色布料 */
const CLOTH=[0x8a3a36,0x3f6a94,0xb0905c,0x5d7350,0x6a5a7c,0xd8d4c8,0x2d3a4e,0x96623f,0x4b7d78,0xb8928e,0x7f8a94,0x50443a,0xc8bb9c,0x35524a,0xc9a24a,0x9fb4c4],TROUSER=[0x2c3644,0x3b4654,0x6d716f,0x3b3029,0x26384f,0x7a6a52,0x4c4f42,0x8a8474];
/* 身體的零件標記：腿、手臂會擺動，傘只在下雨時出現 */
const LIMB={body:0,leg:1,arm:2,umbrella:3,skirt:4,head:5,paw:6,tail:7};
/* 毛氈帽：邊緣圓滑，不留稜線 */
const felt=(p,n)=>new THREE.LatheGeometry(p.map(v=>new THREE.Vector2(...v)),n);
/* 減面：把落在同一小格的頂點併成一個。cell(x,y,z) 是格子大小；動作標記不同的不合併 */
function lighter(g,cell){
  const A=g.attributes,p=A.position,n=p.count,names=Object.keys(A).filter(k=>!A[k].isInstancedBufferAttribute&&k!=='uv'),seen=new Map(),tags=new Map(),to=new Uint32Array(n),hits=[];
  /* 格子的編號併成一個整數，比拼成字串快 */
  for(let i=0;i<n;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),c=cell(x,y,z);let tag=0;if(A.rig){const t=A.rig.getX(i)*4096+A.rig.getW(i);tag=tags.get(t);if(tag===undefined)tags.set(t,tag=tags.size);}
    const key=(((Math.round(x/c)+2048)*4096+Math.round(y/c)+2048)*4096+Math.round(z/c)+2048)*256+tag;let k=seen.get(key);if(k===undefined){seen.set(key,k=hits.length);hits.push(0);}to[i]=k;hits[k]++;
  }
  const sum=names.map(m=>{const w=A[m].itemSize,a=A[m].array,s=new Float64Array(hits.length*w);for(let i=0;i<n;i++)for(let j=0,k=to[i]*w;j<w;j++)s[k+j]+=a[i*w+j];return s;});
  const o=new THREE.BufferGeometry(),I=[],m=g.index?g.index.count:n,at=i=>to[g.index?g.index.array[i]:i];for(let i=0;i<m;i+=3){const a=at(i),b=at(i+1),c=at(i+2);if(a!==b&&b!==c&&a!==c)I.push(a,b,c);}
  names.forEach((name,q)=>{const w=A[name].itemSize,v=new Float32Array(sum[q]);for(let k=0;k<hits.length;k++){if(name==='normal'){const l=Math.hypot(v[k*3],v[k*3+1],v[k*3+2])||1;for(let j=0;j<3;j++)v[k*3+j]/=l;}else for(let j=0;j<w;j++)v[k*w+j]/=hits[k];}o.setAttribute(name,new THREE.BufferAttribute(v,w));});
  o.setIndex(I);o.userData=Object.assign({},g.userData);return o;
}
/* 嘴唇：膚色加深一點、偏紅 */
const LIP=[0.86,0.60,0.57],lipOf=skin=>{const c=new THREE.Color(skin);return new THREE.Color(c.r*LIP[0],c.g*LIP[1],c.b*LIP[2]).getHex();};
/* 膚色深的人配深色頭髮 */
const hairFor=(skin,hair)=>SKIN.indexOf(skin)>=2&&SKIN.indexOf(skin)<=3&&(hair===0x8a6a3a||hair===0xc9a86a)?(hair===0xc9a86a?0x111111:0x2b1d14):hair;
/* 畫一個人。put(幾何, 顏色或 DYE 裡的名字, 部位, 左右)；o 決定穿著，fine 是近看的版本。身體在 body.js */
function figure(put,o,fine){
  const sit=o.sit,oy=sit?ANATOMY.SIT_Y:0,y=v=>v+oy,{body,arm,umbrella,head}=LIMB,n=(a,b)=>fine?a:b,q=(g,c,x,Y,z,part,s)=>put(g.translate(x||0,Y||0,z||0),c,part||body,s||0);
  ANATOMY.human(put,o,fine);
  if(o.scarf){q(ANATOMY.scarf(!!fine),'extra',0,oy);}
  if(o.bandana){q(ANATOMY.bandana(!!fine),'extra',0,oy);}
  const big=o.kid?1.2:1,H=(g,c,x,Y,z)=>put(g.translate(x,Y,z).scale(big,big,big).translate(0,y(ANATOMY.HEAD_Y)+(o.kid?0.035:0),0),c,head,0);
  if(o.hat){const hc=o.hat===true?0x5a4030:o.hat;H(felt([[0.118,0.004],[0.15,0.002],[0.180,0.005],[0.187,0.010],[0.180,0.014],[0.15,0.013],[0.130,0.015],[0.121,0.024],[0.119,0.06],[0.114,0.095],[0.102,0.114],[0.080,0.116],[0.05,0.108],[0,0.102]],n(64,20)).scale(0.83,1,0.98).rotateX(0.05),hc,0,0.052,-0.020);H(lathe([[0.1225,0.022],[0.1225,0.050],[0.116,0.053]],n(40,20)).scale(0.83,1,0.98).rotateX(0.05),0x1f1a16,0,0.052,-0.020);}
  if(o.sunhat){const g=felt([[0.116,0.006],[0.16,-0.002],[0.215,-0.016],[0.222,-0.016],[0.216,-0.010],[0.16,0.006],[0.126,0.014],[0.119,0.026],[0.115,0.06],[0.104,0.088],[0.080,0.104],[0.04,0.110],[0,0.111]],n(56,20)),v=g.attributes.position;for(let i=0;i<v.count;i++){const x=v.getX(i),z=v.getZ(i),r=Math.hypot(x,z);if(r>0.13)v.setY(i,v.getY(i)+(r-0.13)*0.10*Math.sin(Math.atan2(x,z)*3+0.6));}g.computeVertexNormals();H(g.scale(0.84,1,0.98).rotateX(-0.08),o.sunhat,0,0.050,-0.022);H(lathe([[0.1215,0.020],[0.1195,0.046],[0.113,0.048]],n(40,20)).scale(0.84,1,0.98).rotateX(-0.08),'extra',0,0.050,-0.022);}
  if(o.stetson){ /* 牛仔帽：寬帽簷兩側往上翹，帽頂中間凹下去 */
    const g=felt([[0.118,0.002],[0.17,0.001],[0.222,0.000],[0.232,0.004],[0.232,0.008],[0.222,0.011],[0.17,0.012],[0.132,0.014],[0.121,0.022],[0.118,0.05],[0.114,0.085],[0.108,0.118],[0.098,0.137],[0.080,0.144],[0.05,0.140],[0.02,0.136],[0,0.135]],n(64,24)),v=g.attributes.position;
    for(let i=0;i<v.count;i++){const x=v.getX(i),z=v.getZ(i),y=v.getY(i),r=Math.hypot(x,z)||1e-6;if(r>0.125)v.setY(i,y+Math.max(0,(x/r)**2-0.20)*(r-0.125)*0.95-Math.max(0,z/r)**2*(r-0.125)*0.22);
      else if(y>0.06){const k=smooth(0.06,0.14,y);v.setXYZ(i,x*(1-k*0.30*smooth(-0.02,0.10,z)),y-k*0.030*Math.exp(-((x/0.030)**2)),z);}}
    g.computeVertexNormals();H(g.scale(0.84,1,0.98),o.stetson,0,0.050,-0.020);H(lathe([[0.1235,0.016],[0.1215,0.045],[0.113,0.047]],n(40,20)).scale(0.84,1,0.98),0x241a14,0,0.050,-0.020);
  }
  if(o.cap){H(new THREE.SphereGeometry(1,n(32,16),n(12,6),0,Math.PI*2,0,Math.PI*0.5).scale(0.0885,0.092,0.1095),'extra',0,0.046,-0.020);H(new THREE.CylinderGeometry(0.076,0.078,0.0045,n(28,12),1,false,-Math.PI/2,Math.PI).scale(1,1,1.05).rotateX(0.16),'extra',0,0.050,0.066);H(new THREE.SphereGeometry(0.007,8,6),'extra',0,0.139,-0.020);}
  /* 隨身的東西 */
  if(o.bag&&!sit){const X=ANATOMY.isShe(o)?-0.232:-0.252;q(RB(0.085,0.21,0.30,0.025),'extra',X,0.635,0.066,arm,-1);q(RB(0.092,0.11,0.306,0.02),'extra',X,0.690,0.066,arm,-1);q(tube([[X,0.745,-0.030],[X,0.790,-0.018],[X,0.806,0.066],[X,0.790,0.150],[X,0.745,0.162]],0.0075,n(8,5)),0x2a1c12,0,0,0,arm,-1);if(fine)q(RB(0.008,0.024,0.034,0.003),0xb59a5a,X-0.048,0.640,0.066,arm,-1);}
  if(o.pack){q(RB(0.27,0.38,0.13,0.05),'extra',0,y(1.2),-0.190);q(RB(0.20,0.15,0.06,0.025),'extra',0,y(1.11),-0.270);q(RB(0.235,0.07,0.15,0.03),'extra',0,y(1.375),-0.188);if(fine){q(tube([[-0.11,y(1.30),-0.257],[0,y(1.325),-0.259],[0.11,y(1.30),-0.257]],0.003,5),0x1c1a18);q(tube([[-0.035,y(1.405),-0.16],[0,y(1.445),-0.165],[0.035,y(1.405),-0.16]],0.007,6),0x1c1a18);}for(const s of [-1,1])q(tube([[s*0.1,y(1.38),-0.13],[s*0.1,y(1.448),-0.03],[s*0.104,y(1.38),0.096],[s*0.108,y(1.24),0.134],[s*0.125,y(1.10),0.098],[s*0.150,y(1.05),-0.03]],0.011,6,false,n(24,10)),'extra');}
  if(o.cane&&!sit){q(limb([0.246,0.79,0.105],[0.262,0.02,0.150],0.010),0x5a3a22,0,0,0,arm,1);q(tube([[0.246,0.79,0.105],[0.246,0.835,0.095],[0.246,0.838,0.05],[0.246,0.81,0.034]],0.011,6),0x5a3a22,0,0,0,arm,1);}
  if(o.umbrella){const P=[],N=[],n=8,R=0.54,X=0.12,Z=0.16,Y=1.98;for(let i=0;i<n;i++){const a=i/n*6.283,b=(i+1)/n*6.283,at=(t,k)=>[X+Math.cos(t)*R*k,Y+0.2*(1-k*k),Z+Math.sin(t)*R*k];for(const [u,v] of [[0,0.5],[0.5,1]]){const f=[at(a,u),at(b,u),at(b,v),at(a,v)];for(const t of [[0,1,2],[0,2,3],[0,2,1],[0,3,2]])t.forEach(k=>{P.push(...f[k]);N.push((f[k][0]-X)*0.9,0.9,(f[k][2]-Z)*0.9);});}}
    q(rawGeo(P,N),'extra',0,0,0,umbrella);q(limb([0.245,1.18,0.27],[X,Y+0.24,Z],0.009),0x2a2a2a,0,0,0,umbrella);q(limb([0.245,1.2,0.27],[0.251,1.1,0.29],0.016),0x5a3a22,0,0,0,umbrella);}
}
/* 站台與車廂裡的人各穿各的。抽亂數的次數固定，地圖才不會因為衣服不同而改變 */
function dress(rnd,sit){
  let key=7;const d=()=>{const v=rnd();key=(Math.imul(key,31)+Math.floor(v*1e6))|0;return v;};
  const sk=SKIN[Math.floor(d()*SKIN.length)];for(let i=0;i<4;i++)d();if(!sit)d();d();d();if(!sit){if(d()<0.35)d();if(d()<0.3)d();}
  const own=mulberry32(key),one=a=>a[Math.floor(own()*a.length)];
  const top=one(CLOTH);return {own,one,col:{skin:sk,lip:lipOf(sk),top,coat:top,low:one(TROUSER),hair:hairFor(sk,one(HAIR)),extra:one(CLOTH)}};
}
/* 編號 4、5 是小孩，6 是老人家，8、9 在西部小鎮。tones 是適合這種打扮的上衣顏色，沒寫就隨意 */
const OUTFITS=[
  {}, /* 襯衫長褲 */
  {skirt:true,hair:'long',bag:true,shoe:0x5a2f26,eye:0x4f6a6e},
  {coat:true,hat:0x4a3a2c,shoe:0x1c1714,scarf:true},
  {hair:'bun',pack:true,short:true,low:0x454f62,shoe:0xd3cfc6},
  {kid:true,cap:true,pack:true,short:true,loose:true,shoe:0xc9c5bc},
  {kid:true,skirt:true,dress:true,hair:'tails',shoe:0x8c3328,short:true},
  {cane:true,glasses:true,coat:true,beard:true,cap:true,gray:true},
  {apron:true,short:true,boots:true}
].map(o=>Object.assign({umbrella:true},o)).concat([
  {stetson:0x5a4030,boots:true,bandana:true,shoe:0x4a2c1c}, /* 牛仔 */
  {skirt:true,dress:true,long:true,hair:'bun',shoe:0x2a1d16} /* 長裙 */
],[
  {jacket:'suit',inner:0xdedbd2,low:'coat',shoe:0x17110d,bag:true,tones:[0x222a3c,0x2c3036,0x3b4048,0x46403a,0x1d2f3f]}, /* 西裝 */
  {jacket:'hood',hair:'curly',low:0x333d4e,shoe:0xd9d6ce,tones:[0x8b9094,0x26385a,0x7a2f33,0x33503f,0xc59a3c,0x3a3d42]}, /* 連帽衣、牛仔褲 */
  {jacket:'open',hair:'pony',inner:0xd9d5cb,low:0x4a5568,shoe:0xd3cfc6,eye:0x5a7048,tones:[0x55708e,0x7a5236,0x2b2d32,0x6f7a58,0xa9492f]}, /* 短外套 */
  {skirt:true,dress:true,short:true,hair:'bob',sunhat:0xd9c49a,shoe:0x9a6b48,tones:[0xe0dacb,0xb4513f,0x4f80a8,0xd3a746,0x7c9f78,0xc78a92]}, /* 洋裝、草帽 */
  {loose:true,short:true,polo:true,hair:'buzz',glasses:true,low:0x8d8063,shoe:0xcfcbc2}, /* 短袖 polo 衫 */
  {coat:true,scarf:true,hair:'bob',boots:true,low:0x2b2e36,shoe:0x3a261a,eye:0x54697a,tones:[0xb08a58,0x8f3a34,0x3a4a5e,0xc9bda4,0x50584a]} /* 女用長大衣 */
].map(o=>Object.assign({umbrella:true},o)));
/* 街上、車站常見的打扮；同一個編號寫越多次越常出現 */
const TOWNSFOLK=[0,0,1,1,2,3,10,10,11,11,12,12,13,14,14,15,6,4];
/* 坐著的人：拿站著的打扮改成坐姿，最後一種坐在西部小鎮的門廊上 */
const SEATED=[0,1,10,11,12,6,8].map(i=>OUTFITS.push(Object.assign({},OUTFITS[i],{sit:true,umbrella:false,cane:false,bag:false,pack:false}))-1);
const CAST={}; /* 車廂裡的人：同一種打扮、同一種姿勢只雕一次 */
function person(list,x,y,z,ry,rnd,sitting){
  const {own,one,col}=dress(rnd,sitting),i=one([0,1,2,3,6,10,11,12,14,15]),o=Object.assign({},OUTFITS[i],{sit:sitting,umbrella:false,kid:false,cane:false});if(sitting)o.pack=false;
  const A=grp(list.people=list.people||[],x,y,z,ry),key=i+(sitting?'s':'');
  if(!CAST[key]){const parts=CAST[key]=[];figure((g,c,part)=>{parts.push([lighter(g,part===LIMB.head?()=>0.014:()=>0.030),c]);},o);}
  for(const [g,c] of CAST[key]){const q=new THREE.BufferGeometry();Object.assign(q.attributes,g.attributes);q.index=g.index;q.userData=g.userData;for(const k of ['position','normal'])q.attributes[k]=g.attributes[k].clone();A(q,typeof c==='string'?col[c]:c);} /* 只有位置和方向每個人不同 */
}

/* ---------- 會動的行人：同一種打扮的人一次畫完，走路的動作在顯示卡上算 ---------- */
const FOLK_GLSL=`
attribute vec4 rig,aWalk,aDye;attribute float aExtra;uniform vec4 forestWind;
vec3 dyeOf(float v){float r=floor(v/65536.);v-=r*65536.;float g=floor(v/256.);return vec3(r,g,v-g*256.)/255.;}
void bendAt(inout vec3 p,inout vec3 n,float y,float z,float a){float c=cos(a),s=sin(a);vec2 d=vec2(p.y-y,p.z-z);p.yz=vec2(y+d.x*c-d.y*s,z+d.x*s+d.y*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);}
void folkMove(inout vec3 p,inout vec3 n){
  float part=mod(rig.x,16.),ph=aWalk.x+(rig.w>0.?0.:3.14159),go=aWalk.y,t=forestWind.x+aWalk.x*1.7;
  float hold=(rig.w>0.?aWalk.w:0.),follow=part<5.?1.-rig.z:1.; /* 關節附近的皮膚和衣服只跟一部分 */
  if(part==1.){ /* 腿：往前跨的時候膝蓋彎起來 */
    float k=smoothstep(0.57,0.43,p.y);bendAt(p,n,0.5,0.005,k*go*1.05*max(0.,cos(ph)+0.12));bendAt(p,n,0.9,0.,-go*0.50*sin(ph)*follow);
  }else if(part==2.){
    float k=smoothstep(1.17,1.05,p.y);
    bendAt(p,n,1.11,-0.01,-k*mix(0.16+go*0.38,1.9,max(hold,aWalk.z)));bendAt(p,n,1.375,0.,mix(go*0.46*sin(ph),-0.35,max(hold,aWalk.z*0.6))*follow);
  }else if(part==3.){if(aWalk.w<0.5)p=vec3(0.,1.,0.);}
  else if(part==4.){float k=smoothstep(0.95,0.5,p.y);p.z+=(0.92-p.y)*go*0.40*sin(aWalk.x)*p.x/(abs(p.x)+0.07);p.x+=k*0.02*sin(aWalk.x+p.z*9.)*go+k*0.012*sin(t*1.3);}
  else if(part==5.){float a=0.35*sin(t*0.31)*sin(t*0.13)*(1.-go*0.6),c=cos(a),s=sin(a);p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);}
  else if(part==6.)bendAt(p,n,rig.y,rig.z,-go*0.55*sin(ph));
  else if(part==7.)p.x+=(rig.z-p.z)*0.5*sin(t*7.);
  if(part<3.||part==4.){ /* 走路時肩膀和骨盆往相反的方向轉 */
    float a=go*sin(aWalk.x)*(part==2.?0.13:part==1.?-0.07:mix(-0.07,0.13,smoothstep(0.92,1.30,p.y))),c=cos(a),s=sin(a);p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);
  }
  if(rig.y<0.5&&part<6.){p.y+=go*0.022*abs(cos(aWalk.x))-0.012*go;p.x+=(1.-go)*0.014*sin(t*0.8)*p.y+go*0.012*sin(aWalk.x);p.z+=go*0.03*p.y;}
}
`;
const folkMat=keep(TM({vertexColors:true,roughness:0.88})),FOLK_NEAR=11,FOLK_MID=24,folkDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
for(const m of [folkMat,folkDepth]){
  m.onBeforeCompile=sh=>{sh.uniforms.forestWind=forestWind;
    sh.vertexShader=FOLK_GLSL+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{vec3 fn=vec3(0.,1.,0.);folkMove(transformed,fn);}')
      .replace('#include <beginnormal_vertex>',m===folkMat?'#include <beginnormal_vertex>\n{vec3 fp=position;folkMove(fp,objectNormal);}':'#include <beginnormal_vertex>')
      .replace('#include <color_vertex>',`#include <color_vertex>\n{float d=floor(rig.x/16.);if(d>0.5)vColor.rgb*=d>6.5?dyeOf(aDye.x)*vec3(${LIP.map(v=>v.toFixed(2))}):dyeOf(d<1.5?aDye.x:d<2.5||d>5.5?aDye.y:d<3.5?aDye.z:d<4.5?aDye.w:aExtra);vDye=d;vRest=position;if(rig.y<0.)vRest.y-=rig.y;vCut=fract(aDye.y*0.6180339+aDye.w*0.37);}`);
    if(m!==folkMat)return;sh.vertexShader='varying float vDye,vCut;varying vec3 vRest;\n'+sh.vertexShader;
    /* 皮膚透著一點血色，頭髮有髮絲，布料有織紋；有些人的上衣是條紋或格子 */
    sh.fragmentShader=`#define HEAD_AT ${ANATOMY.HEAD_Y}\nvarying float vDye,vCut;varying vec3 vRest;
float eggAt(vec3 p,vec3 r){float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
float scalpAt(vec3 q){q.x=abs(q.x);float a=eggAt(q-vec3(0.,0.044,-0.020),vec3(0.0755,0.086,0.0965)),b=eggAt(q-vec3(0.,-0.030,0.016),vec3(0.060,0.088,0.072)),h=max(0.035-abs(a-b),0.);return min(a,b)-h*h/0.14;} /* 離頭皮多遠，和 body.js 的 skull 相同 */
float hairHash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float strandAt(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hairHash(i),hairHash(i+vec2(1.,0.)),f.x),mix(hairHash(i+vec2(0.,1.)),hairHash(i+vec2(1.,1.)),f.x),f.y);}
`+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float isSkin=step(abs(vDye-1.),0.3)+step(abs(vDye-7.),0.3),isHair=step(abs(vDye-4.),0.3),isCloth=step(1.7,vDye)*(1.-isHair)*(1.-isSkin),near=1.-smoothstep(4.,16.,length(vViewPosition));
      if(isCloth>0.5){vec2 w=vec2(vRest.x+vRest.z,vRest.y);vec2 fw=fwidth(w)*900.;float fine=clamp(1.5-max(fw.x,fw.y),0.,1.);diffuseColor.rgb*=1.+0.07*fine*sin(w.x*900.)*sin(w.y*900.);
        if(vDye<2.5){float u=(abs(vRest.x)>0.115?vRest.z:vRest.x)*27.+0.5,v=vRest.y*22.;vec2 g=abs(fract(vec2(u,v))-0.5),e=fwidth(vec2(u,v));vec2 line=1.-smoothstep(vec2(0.09)-e,vec2(0.09)+e,g);float fade=clamp(1.3-max(e.x,e.y)*2.,0.,1.);
          if(vCut<0.14)diffuseColor.rgb*=1.-0.42*line.x*fade;else if(vCut<0.30)diffuseColor.rgb*=1.-(0.26*line.x+0.26*line.y)*fade;else if(vCut<0.38)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.62,0.58,0.50),0.75*line.y*fade);}}
      float strand=0.5;if(isHair>0.5){float a=atan(vRest.x,vRest.z+0.02);strand=mix(0.5,0.6*strandAt(vec2(a*42.,vRest.y*16.))+0.4*strandAt(vec2(a*110.,vRest.y*26.)),near);diffuseColor.rgb*=0.55+0.90*strand;
        vec3 q=vRest-vec3(0.,HEAD_AT,0.);if(near>0.02&&(q.y>0.032||abs(q.x)>0.056)&&q.y>-0.075&&scalpAt(q)<0.0075*near*(strand-0.28))discard;} /* 髮際是一根一根的，不是一刀切齊 */
      if(isSkin>0.5){vec3 q=vRest-vec3(0.,HEAD_AT,0.);float cheek=exp(-dot(vec2(abs(q.x)-0.044,q.y+0.034),vec2(abs(q.x)-0.044,q.y+0.034))*1900.)*step(0.02,q.z),tip=exp(-dot(vec2(q.x,q.y+0.038),vec2(q.x,q.y+0.038))*9000.)*step(0.08,q.z);diffuseColor.rgb*=mix(vec3(1.),vec3(1.06,0.86,0.82),clamp(cheek*0.75+tip*0.45,0.,1.));}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      if(isHair>0.5)normal=normalize(normal+(strand-0.5)*1.1*near*normalize(cross((viewMatrix*vec4(0.,1.,0.,0.)).xyz,normal)+vec3(0.0001)));`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=isSkin>0.5?0.52:isHair>0.5?0.58:0.90;')
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      {float nl=dot(geometry.normal,directionalLights[0].direction);
        if(isSkin>0.5)reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(0.95,0.28,0.16)*directionalLights[0].color*RECIPROCAL_PI*0.22*smoothstep(-0.45,0.1,nl)*(1.-smoothstep(0.1,0.6,nl));
        if(isCloth>0.5){float rim=pow(1.-saturate(dot(geometry.normal,geometry.viewDir)),3.);reflectedLight.indirectDiffuse+=diffuseColor.rgb*rim*0.35*ambientLightColor;}}
      #endif`);};
  m.customProgramCacheKey=()=>'folk'+(m===folkMat);
}
const DYE={skin:1,top:2,low:3,hair:4,extra:5,coat:6,lip:7};
function rigged(draw,sit){
  /* 先收齊零件，知道總共幾個頂點再一次填好 */
  const parts=[],tone=new THREE.Color();let size=0,many=0;
  draw((...part)=>{const g=part[0];parts.push(part);size+=g.attributes.position.count;many+=g.index?g.index.count:g.attributes.position.count;});
  const pos=new Float32Array(size*3),nor=new Float32Array(size*3),col=new Float32Array(size*3),rig=new Float32Array(size*4),index=new Uint32Array(many);let from=0,at=0;
  for(const [g,c,part,s,py,pz] of parts){const {position,normal,shade,bend}=g.attributes,n=position.count,dyed=typeof c==='string',d=(dyed?DYE[c]:0)*16;tone.set(dyed?0xffffff:c);pos.set(position.array,from*3);nor.set(normal.array,from*3);
    for(let i=0;i<n;i++){const k=shade?shade.array[i]:1,o=(from+i)*3,r=(from+i)*4,p=bend?bend.array[i*3]:part;col[o]=tone.r*k;col[o+1]=tone.g*k;col[o+2]=tone.b*k;
      if(sit){rig[r]=d+(p===LIMB.head?p:LIMB.body);rig[r+1]=ANATOMY.SIT_Y;}else{rig[r]=d+p;rig[r+1]=bend?0:py||0;rig[r+2]=bend?bend.array[i*3+2]:pz||0;rig[r+3]=bend?bend.array[i*3+1]:s||0;}}
    const m=g.index?g.index.count:n;for(let i=0;i<m;i++)index[at+i]=from+(g.index?g.index.array[i]:i);at+=m;from+=n;}
  const g=new THREE.BufferGeometry();for(const [k,v,n] of [['position',pos,3],['normal',nor,3],['color',col,3],['rig',rig,4]])g.setAttribute(k,new THREE.BufferAttribute(v,n));g.setIndex(new THREE.BufferAttribute(index,1));g.userData.keep=true;return g;
}
const DOG_GEO=rigged(put=>{const S=(r,a,b,c)=>new THREE.SphereGeometry(r,14,10).scale(a,b,c),f='top',{body,paw,tail}=LIMB;
  put(S(0.13,0.85,0.95,2.0).translate(0,0.40,0),f,body,0,1);put(S(0.12,0.9,1.05,1.0).translate(0,0.42,0.16),f,body,0,1);put(limb([0,0.46,0.22],[0,0.60,0.34],0.075,0.06,10),f,body,0,1);put(S(0.085,0.95,0.95,1.1).translate(0,0.63,0.37),f,body,0,1);put(limb([0,0.61,0.42],[0,0.595,0.52],0.045,0.032,10),f,body,0,1);put(S(0.018,1,1,1).translate(0,0.61,0.525),0x14100e,body,0,1);put(new THREE.TorusGeometry(0.068,0.012,6,18).rotateX(1.0).translate(0,0.53,0.28),'extra',body,0,1);
  for(const s of [-1,1]){put(S(0.04,0.5,1.3,0.8).translate(s*0.075,0.635,0.35),'hair',body,0,1);put(S(0.01,1,1,1).translate(s*0.035,0.66,0.445),0x14100e,body,0,1);for(const z of [-0.18,0.18])put(limb([s*0.06,0.40,z],[s*0.06,0.02,z+0.01],0.036,0.024,8),f,paw,s*z,0.38,z);}
  put(limb([0,0.46,-0.24],[0,0.62,-0.42],0.026,0.012,8),f,tail,0,1,-0.24);});
/* 這些打扮改用 crowd.js 的真人模型：[人, 人…]。小孩和西部小鎮的人還是原來的 */
const REAL={0:[1],1:[0],2:[3],3:[0],6:[2],7:[1],10:[3],11:[1],12:[0],13:[0],14:[2],15:[0]};SEATED.slice(0,-1).forEach((k,i)=>{REAL[k]=REAL[[0,1,10,11,12,6][i]];});
/* 一種打扮有三個模型：編號 0 起是中距離的，FOLK_FINE 起是近看的，FOLK_TINY 起是遠處的小人影；每格重新填入看得見的人 */
const DOG=OUTFITS.length,FOLK_FINE=DOG+1,FOLK_TINY=FOLK_FINE*2,FOLK_MAX=48;
const folkMesh=geo=>{
  const m=new THREE.InstancedMesh(geo,folkMat,FOLK_MAX);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.customDepthMaterial=folkDepth;m.count=0;m.visible=false;
  for(const [k,n] of [['aWalk',4],['aDye',4],['aExtra',1]])geo.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(FOLK_MAX*n),n).setUsage(THREE.DynamicDrawUsage));
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);return m;
};
const FOLK_MESH=OUTFITS.map((o,i)=>REAL[i]?null:rigged(put=>figure(put,o),o.sit)).concat([DOG_GEO]).map(g=>g&&folkMesh(g));
OUTFITS.forEach((o,i)=>{if(!REAL[i])FOLK_MESH[FOLK_TINY+i]=folkMesh(lighter(FOLK_MESH[i].geometry,(x,y)=>y>1.46+(o.sit?ANATOMY.SIT_Y:0)?0.030:0.052));});
/* 近的模型很細，第一格畫面出來以後才一種一種雕，雕好之前先畫遠的，開場不用等 */
{const todo=OUTFITS.map((o,i)=>i).filter(i=>!REAL[i]),next=()=>{const i=todo.shift();if(i===undefined)return;FOLK_MESH[FOLK_FINE+i]=folkMesh(rigged(put=>figure(put,OUTFITS[i],true),OUTFITS[i].sit));setTimeout(next,80);};SHADERS.later(next);}
/* 一個人的長相：kind 是打扮，顏色固定，rainy 表示下雨會撐傘 */
function newFolk(kind,rnd,more){
  const pick=a=>a[Math.floor(rnd()*a.length)],style=OUTFITS[kind]||{},kid=!!style.kid,old=!!style.gray,fur=pick([0x9a6b3f,0x2c2522,0xd9c6a0,0xe6e0d2,0x6b4a30]);
  const who=Object.assign({kind,step:0.80,size:kid?0.62+0.14*rnd():(ANATOMY.isShe(style)||old?0.94:1.0)*(0.95+0.09*rnd()),phase:rnd()*6.28,go:0,pose:0,rainy:rnd()<0.85,x:0,y:0,z:0,ry:0,
    dye:kind===DOG?[0,fur,0,pick([fur,0x3a2a20]),pick([0xa8322a,0x2f5c86])]:[pick(SKIN),pick(style.tones||CLOTH),pick(TROUSER),old?pick([0xb9b6b0,0x8d8a86]):pick(HAIR.slice(0,5)),pick(CLOTH)]},more||{});if(!old&&kind!==DOG)who.dye[3]=hairFor(who.dye[0],who.dye[3]);
  if(REAL[kind]||who.uniform){const s=Math.floor(who.phase*1e6),r=mulberry32(s),a=REAL[kind]||[],sit=!!style.sit;who.real=CROWD.look(who.uniform?CROWD.UNIFORM:a[Math.floor(r()*a.length)],s,sit?(r()<0.35?'sitPhone':'sit'):who.uniform?'clasp':who.pose>0.5?'phone':['loose','loose','pocket','clasp','phone'][Math.floor(r()*5)]);who.size=sit?1:0.96+0.07*r();who.step=CROWD.STEP*who.size;}
  return who;
}
const _fm=new THREE.Matrix4(),_fq=new THREE.Quaternion(),_fs=new THREE.Vector3(),_fp=new THREE.Vector3(),FOLK_FAR=190;
function drawFolk(folk){
  const n=FOLK_MESH.map(()=>0),dir=camera.getWorldDirection(_v),c=camera.position;CROWD.begin();
  for(const f of folk){
    const dx=f.x-c.x,dy=f.y-c.y,dz=f.z-c.z,d=Math.hypot(dx,dy,dz);if(f.hidden||d>FOLK_FAR||(d>25&&dx*dir.x+dy*dir.y+dz*dir.z<0))continue; /* 太遠或在鏡頭後面的不畫 */
    if(f.real){CROWD.draw(f,d,rainAmt>0.35&&f.rainy&&!f.roof&&!OUTFITS[f.kind].sit);continue;}
    const far=f.kind!==DOG&&d>FOLK_MID?FOLK_TINY:0,k=f.kind+(d<FOLK_NEAR&&FOLK_MESH[FOLK_FINE+f.kind]?FOLK_FINE:far),i=n[k];if(i>=FOLK_MAX)continue;n[k]++;const m=FOLK_MESH[k],a=m.geometry.attributes;
    m.setMatrixAt(i,_fm.compose(_fp.set(f.x,f.y,f.z),_fq.setFromAxisAngle(_up,f.ry),_fs.setScalar(f.size)));
    a.aWalk.setXYZW(i,f.phase,f.go,f.pose,rainAmt>0.35&&f.rainy&&!f.roof&&f.kind!==DOG?1:0);a.aDye.setXYZW(i,f.dye[0],f.dye[1],f.dye[2],f.dye[3]);a.aExtra.setX(i,f.dye[4]);
  }
  CROWD.end();FOLK_MESH.forEach((m,k)=>{if(!m)return;m.count=n[k];m.visible=n[k]>0;if(n[k]){m.instanceMatrix.needsUpdate=true;for(const e of ['aWalk','aDye','aExtra'])m.geometry.attributes[e].needsUpdate=true;}});
}
