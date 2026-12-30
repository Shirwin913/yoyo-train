/* 人物模型：固定不動的乘客，以及會走路、撐傘的行人 */
'use strict';

const whiteMat=addDetail(keep(TM({color:0xffffff})),OBJ_TEX,1.2,2);

/* ================= people ================= */
const SKIN=[0xd8a785,0xc99470,0xa87450,0x74492f,0xdfb49a];const HAIR=[0x2b1d14,0x4a3424,0x111111,0x8a6a3a,0xc9a86a,0x777777];
/* 衣著的顏色：偏自然的染色布料 */
const CLOTH=[0x7a3c38,0x4d647e,0xa68a60,0x5d6b52,0x5f556a,0xcbc6b9,0x343e4b,0x875f45,0x55706c,0xa08a8b,0x79828a,0x50443a,0xb5a98f,0x3a4a45],TROUSER=[0x2c3644,0x3b4654,0x6d716f,0x3b3029,0x26384f,0x7a6a52,0x4c4f42,0x8a8474];
/* 身體的零件標記：腿、手臂會擺動，傘只在下雨時出現 */
const LIMB={body:0,leg:1,arm:2,umbrella:3,skirt:4,head:5,paw:6,tail:7};
/* 毛氈帽：邊緣圓滑，不留稜線 */
const felt=(p,n)=>new THREE.LatheGeometry(p.map(v=>new THREE.Vector2(...v)),n);
/* 減面：把落在同一小格的頂點併成一個。cell(x,y,z) 是格子大小；動作標記不同的不合併 */
function lighter(g,cell){
  const A=g.attributes,p=A.position,n=p.count,names=Object.keys(A).filter(k=>!A[k].isInstancedBufferAttribute&&k!=='uv'),seen=new Map(),to=new Uint32Array(n),sum=names.map(()=>[]),hits=[];
  for(let i=0;i<n;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),c=cell(x,y,z),key=Math.round(x/c)+','+Math.round(y/c)+','+Math.round(z/c)+(A.rig?','+A.rig.getX(i)+','+A.rig.getW(i):'');let k=seen.get(key);if(k===undefined){seen.set(key,k=hits.length);hits.push(0);names.forEach((m,q)=>{for(let j=0;j<A[m].itemSize;j++)sum[q].push(0);});}
    to[i]=k;hits[k]++;names.forEach((m,q)=>{const w=A[m].itemSize,a=A[m].array;for(let j=0;j<w;j++)sum[q][k*w+j]+=a[i*w+j];});}
  const o=new THREE.BufferGeometry(),I=[],m=g.index?g.index.count:n,at=i=>to[g.index?g.index.array[i]:i];for(let i=0;i<m;i+=3){const a=at(i),b=at(i+1),c=at(i+2);if(a!==b&&b!==c&&a!==c)I.push(a,b,c);}
  names.forEach((name,q)=>{const w=A[name].itemSize,v=new Float32Array(sum[q]);for(let k=0;k<hits.length;k++){if(name==='normal'){const l=Math.hypot(v[k*3],v[k*3+1],v[k*3+2])||1;for(let j=0;j<3;j++)v[k*3+j]/=l;}else for(let j=0;j<w;j++)v[k*w+j]/=hits[k];}o.setAttribute(name,new THREE.BufferAttribute(v,w));});
  o.setIndex(I);o.userData=Object.assign({},g.userData);return o;
}
/* 膚色深的人配深色頭髮 */
const hairFor=(skin,hair)=>SKIN.indexOf(skin)>=2&&SKIN.indexOf(skin)<=3&&(hair===0x8a6a3a||hair===0xc9a86a)?(hair===0xc9a86a?0x111111:0x2b1d14):hair;
/* 畫一個人。put(幾何, 顏色或 'skin'|'top'|'low'|'hair'|'extra', 部位, 左右)；o 決定穿著，fine 是近看的版本。身體在 body.js */
function figure(put,o,fine){
  const sit=o.sit,oy=sit?-0.33:0,y=v=>v+oy,{body,arm,umbrella,head}=LIMB,n=(a,b)=>fine?a:b,q=(g,c,x,Y,z,part,s)=>put(g.translate(x||0,Y||0,z||0),c,part||body,s||0);
  ANATOMY.human(put,o,fine);
  if(o.scarf){q(ANATOMY.scarf(!!fine),'extra',0,oy);}
  if(o.bandana){q(ANATOMY.bandana(!!fine),'extra',0,oy);}
  const big=o.kid?1.2:1,H=(g,c,x,Y,z)=>put(g.translate(x,Y,z).scale(big,big,big).translate(0,y(ANATOMY.HEAD_Y)+(o.kid?0.035:0),0),c,head,0);
  if(o.hat){const hc=o.hat===true?0x5a4030:o.hat;H(felt([[0.118,0.004],[0.15,0.002],[0.180,0.005],[0.187,0.010],[0.180,0.014],[0.15,0.013],[0.130,0.015],[0.121,0.024],[0.119,0.06],[0.114,0.095],[0.102,0.114],[0.080,0.116],[0.05,0.108],[0,0.102]],n(64,20)).scale(0.83,1,0.98).rotateX(0.05),hc,0,0.052,-0.020);H(lathe([[0.1225,0.022],[0.1225,0.050],[0.116,0.053]],n(40,20)).scale(0.83,1,0.98).rotateX(0.05),0x1f1a16,0,0.052,-0.020);}
  if(o.stetson){ /* 牛仔帽：寬帽簷兩側往上翹，帽頂中間凹下去 */
    const g=felt([[0.118,0.002],[0.17,0.001],[0.222,0.000],[0.232,0.004],[0.232,0.008],[0.222,0.011],[0.17,0.012],[0.132,0.014],[0.121,0.022],[0.118,0.05],[0.114,0.085],[0.108,0.118],[0.098,0.137],[0.080,0.144],[0.05,0.140],[0.02,0.136],[0,0.135]],n(64,24)),v=g.attributes.position;
    for(let i=0;i<v.count;i++){const x=v.getX(i),z=v.getZ(i),y=v.getY(i),r=Math.hypot(x,z)||1e-6;if(r>0.125)v.setY(i,y+Math.max(0,(x/r)**2-0.20)*(r-0.125)*0.95-Math.max(0,z/r)**2*(r-0.125)*0.22);
      else if(y>0.06){const k=smooth(0.06,0.14,y);v.setXYZ(i,x*(1-k*0.30*smooth(-0.02,0.10,z)),y-k*0.030*Math.exp(-((x/0.030)**2)),z);}}
    g.computeVertexNormals();H(g.scale(0.84,1,0.98),o.stetson,0,0.050,-0.020);H(lathe([[0.1235,0.016],[0.1215,0.045],[0.113,0.047]],n(40,20)).scale(0.84,1,0.98),0x241a14,0,0.050,-0.020);
  }
  if(o.cap){H(new THREE.SphereGeometry(1,n(32,16),n(12,6),0,Math.PI*2,0,Math.PI*0.5).scale(0.0885,0.092,0.1095),'extra',0,0.046,-0.020);H(new THREE.CylinderGeometry(0.076,0.078,0.0045,n(28,12),1,false,-Math.PI/2,Math.PI).scale(1,1,1.05).rotateX(0.16),'extra',0,0.050,0.066);H(new THREE.SphereGeometry(0.007,8,6),'extra',0,0.139,-0.020);}
  /* 隨身的東西 */
  if(o.bag&&!sit){q(RB(0.10,0.24,0.32,0.03),'extra',-0.272,0.655,0.060,arm,-1);q(new THREE.TorusGeometry(0.06,0.010,6,n(20,10),Math.PI).rotateY(Math.PI/2),0x2a1c12,-0.250,0.77,0.060,arm,-1);}
  if(o.pack){q(RB(0.27,0.36,0.14,0.05),'extra',0,y(1.2),-0.195);q(RB(0.19,0.15,0.06,0.025),'extra',0,y(1.1),-0.28);for(const s of [-1,1])q(tube([[s*0.1,y(1.38),-0.13],[s*0.1,y(1.448),-0.03],[s*0.104,y(1.38),0.096],[s*0.108,y(1.24),0.134],[s*0.125,y(1.10),0.098],[s*0.150,y(1.05),-0.03]],0.011,6,false,n(24,10)),'extra');}
  if(o.cane&&!sit){q(limb([0.246,0.79,0.105],[0.262,0.02,0.150],0.010),0x5a3a22,0,0,0,arm,1);q(tube([[0.246,0.79,0.105],[0.246,0.835,0.095],[0.246,0.838,0.05],[0.246,0.81,0.034]],0.011,6),0x5a3a22,0,0,0,arm,1);}
  if(o.umbrella){const P=[],N=[],n=8,R=0.54,X=0.12,Z=0.16,Y=1.98;for(let i=0;i<n;i++){const a=i/n*6.283,b=(i+1)/n*6.283,at=(t,k)=>[X+Math.cos(t)*R*k,Y+0.2*(1-k*k),Z+Math.sin(t)*R*k];for(const [u,v] of [[0,0.5],[0.5,1]]){const f=[at(a,u),at(b,u),at(b,v),at(a,v)];for(const t of [[0,1,2],[0,2,3],[0,2,1],[0,3,2]])t.forEach(k=>{P.push(...f[k]);N.push((f[k][0]-X)*0.9,0.9,(f[k][2]-Z)*0.9);});}}
    q(rawGeo(P,N),'extra',0,0,0,umbrella);q(limb([0.245,1.18,0.27],[X,Y+0.24,Z],0.009),0x2a2a2a,0,0,0,umbrella);q(limb([0.245,1.2,0.27],[0.251,1.1,0.29],0.016),0x5a3a22,0,0,0,umbrella);}
}
/* 站台與車廂裡的人各穿各的。抽亂數的次數固定，地圖才不會因為衣服不同而改變 */
function dress(rnd,sit){
  let key=7;const d=()=>{const v=rnd();key=(Math.imul(key,31)+Math.floor(v*1e6))|0;return v;};
  const sk=SKIN[Math.floor(d()*SKIN.length)];for(let i=0;i<4;i++)d();if(!sit)d();d();d();if(!sit){if(d()<0.35)d();if(d()<0.3)d();}
  const own=mulberry32(key),one=a=>a[Math.floor(own()*a.length)];
  const top=one(CLOTH);return {own,one,col:{skin:sk,top,coat:top,low:one(TROUSER),hair:hairFor(sk,one(HAIR)),extra:one(CLOTH)}};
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
].map(o=>Object.assign({umbrella:true},o)).concat([
  {stetson:0x5a4030,boots:true,bandana:true,shoe:0x4a2c1c}, /* 牛仔 */
  {skirt:true,dress:true,long:true,hair:'bun',shoe:0x2a1d16} /* 長裙 */
]);
function person(list,x,y,z,ry,rnd,sitting){
  const {own,one,col}=dress(rnd,sitting),i=one([0,0,1,1,2,3,3,5,6]),o=Object.assign({},OUTFITS[i],{sit:sitting,umbrella:false,kid:false,cane:false});if(sitting)o.pack=false;
  const A=grp(list.people=list.people||[],x,y,z,ry);figure((g,c,part)=>A(lighter(g,part===LIMB.head?()=>0.014:()=>0.030),typeof c==='string'?col[c]:c),o);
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
  if(rig.y<0.5&&part<6.){p.y+=go*0.022*abs(cos(aWalk.x))-0.012*go;p.x+=(1.-go)*0.014*sin(t*0.8)*p.y+go*0.012*sin(aWalk.x);p.z+=go*0.03*p.y;}
}
`;
const folkMat=keep(TM({vertexColors:true,roughness:0.88})),FOLK_NEAR=11,FOLK_MID=24,folkDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
for(const m of [folkMat,folkDepth]){
  m.onBeforeCompile=sh=>{sh.uniforms.forestWind=forestWind;
    sh.vertexShader=FOLK_GLSL+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{vec3 fn=vec3(0.,1.,0.);folkMove(transformed,fn);}')
      .replace('#include <beginnormal_vertex>',m===folkMat?'#include <beginnormal_vertex>\n{vec3 fp=position;folkMove(fp,objectNormal);}':'#include <beginnormal_vertex>')
      .replace('#include <color_vertex>','#include <color_vertex>\n{float d=floor(rig.x/16.);if(d>0.5)vColor.rgb*=dyeOf(d<1.5?aDye.x:d<2.5||d>5.5?aDye.y:d<3.5?aDye.z:d<4.5?aDye.w:aExtra);vDye=d;vRest=position;vCut=fract(aDye.y*0.6180339+aDye.w*0.37);}');
    if(m!==folkMat)return;sh.vertexShader='varying float vDye,vCut;varying vec3 vRest;\n'+sh.vertexShader;
    /* 皮膚透著一點血色，頭髮有髮絲，布料有織紋；有些人的上衣是條紋或格子 */
    sh.fragmentShader='varying float vDye,vCut;varying vec3 vRest;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float isSkin=step(abs(vDye-1.),0.3),isHair=step(abs(vDye-4.),0.3),isCloth=step(1.7,vDye)*(1.-isHair),near=1.-smoothstep(4.,16.,length(vViewPosition));
      if(isCloth>0.5){vec2 w=vec2(vRest.x+vRest.z,vRest.y);vec2 fw=fwidth(w)*900.;float fine=clamp(1.5-max(fw.x,fw.y),0.,1.);diffuseColor.rgb*=1.+0.16*fine*sin(w.x*900.)*sin(w.y*900.);
        if(vDye<2.5){float u=(abs(vRest.x)>0.115?vRest.z:vRest.x)*27.+0.5,v=vRest.y*22.;vec2 g=abs(fract(vec2(u,v))-0.5),e=fwidth(vec2(u,v));vec2 line=1.-smoothstep(vec2(0.09)-e,vec2(0.09)+e,g);float fade=clamp(1.3-max(e.x,e.y)*2.,0.,1.);
          if(vCut<0.14)diffuseColor.rgb*=1.-0.42*line.x*fade;else if(vCut<0.30)diffuseColor.rgb*=1.-(0.26*line.x+0.26*line.y)*fade;else if(vCut<0.38)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.62,0.58,0.50),0.75*line.y*fade);}}
      if(isHair>0.5)diffuseColor.rgb*=0.80+0.40*mix(0.5,0.5+0.5*sin(atan(vRest.x,vRest.z+0.02)*210.+vRest.y*60.),near);
      if(isSkin>0.5)diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,0.93,0.90),smoothstep(0.03,0.,abs(vRest.y-1.61))*smoothstep(0.02,0.05,abs(vRest.x))*step(0.03,vRest.z));`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=isSkin>0.5?0.50:isHair>0.5?0.46:0.90;')
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      {float nl=dot(geometry.normal,directionalLights[0].direction);
        if(isSkin>0.5)reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(0.95,0.28,0.16)*directionalLights[0].color*RECIPROCAL_PI*0.22*smoothstep(-0.45,0.1,nl)*(1.-smoothstep(0.1,0.6,nl));
        if(isCloth>0.5){float rim=pow(1.-saturate(dot(geometry.normal,geometry.viewDir)),3.);reflectedLight.indirectDiffuse+=diffuseColor.rgb*rim*0.35*ambientLightColor;}}
      #endif`);};
  m.customProgramCacheKey=()=>'folk'+(m===folkMat);
}
const DYE={skin:1,top:2,low:3,hair:4,extra:5,coat:6};
function rigged(draw){
  const pos=[],nor=[],col=[],rig=[],index=[],tone=new THREE.Color();
  draw((g,c,part,s,py,pz)=>{const from=pos.length/3,n=g.attributes.position.count,{normal,shade,bend}=g.attributes,dyed=typeof c==='string',d=(dyed?DYE[c]:0)*16;tone.set(dyed?0xffffff:c);
    for(let i=0;i<n;i++){const k=shade?shade.getX(i):1;col.push(tone.r*k,tone.g*k,tone.b*k);if(bend)rig.push(d+bend.getX(i),0,bend.getZ(i),bend.getY(i));else rig.push(d+part,py||0,pz||0,s||0);}
    for(const v of g.attributes.position.array)pos.push(v);for(const v of normal.array)nor.push(v);if(g.index)for(const v of g.index.array)index.push(from+v);else for(let i=0;i<n;i++)index.push(from+i);});
  const g=new THREE.BufferGeometry();for(const [k,v,n] of [['position',pos,3],['normal',nor,3],['color',col,3],['rig',rig,4]])g.setAttribute(k,new THREE.Float32BufferAttribute(v,n));g.setIndex(index);g.userData.keep=true;return g;
}
const DOG_GEO=rigged(put=>{const S=(r,a,b,c)=>new THREE.SphereGeometry(r,14,10).scale(a,b,c),f='top',{body,paw,tail}=LIMB;
  put(S(0.13,0.85,0.95,2.0).translate(0,0.40,0),f,body,0,1);put(S(0.12,0.9,1.05,1.0).translate(0,0.42,0.16),f,body,0,1);put(limb([0,0.46,0.22],[0,0.60,0.34],0.075,0.06,10),f,body,0,1);put(S(0.085,0.95,0.95,1.1).translate(0,0.63,0.37),f,body,0,1);put(limb([0,0.61,0.42],[0,0.595,0.52],0.045,0.032,10),f,body,0,1);put(S(0.018,1,1,1).translate(0,0.61,0.525),0x14100e,body,0,1);put(new THREE.TorusGeometry(0.068,0.012,6,18).rotateX(1.0).translate(0,0.53,0.28),'extra',body,0,1);
  for(const s of [-1,1]){put(S(0.04,0.5,1.3,0.8).translate(s*0.075,0.635,0.35),'hair',body,0,1);put(S(0.01,1,1,1).translate(s*0.035,0.66,0.445),0x14100e,body,0,1);for(const z of [-0.18,0.18])put(limb([s*0.06,0.40,z],[s*0.06,0.02,z+0.01],0.036,0.024,8),f,paw,s*z,0.38,z);}
  put(limb([0,0.46,-0.24],[0,0.62,-0.42],0.026,0.012,8),f,tail,0,1,-0.24);});
/* 一種打扮有三個模型：編號 0 起是中距離的，FOLK_FINE 起是近看的，FOLK_TINY 起是遠處的小人影；每格重新填入看得見的人 */
const DOG=OUTFITS.length,FOLK_FINE=DOG+1,FOLK_TINY=FOLK_FINE*2,FOLK_MAX=48;
const folkMesh=geo=>{
  const m=new THREE.InstancedMesh(geo,folkMat,FOLK_MAX);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.customDepthMaterial=folkDepth;m.count=0;m.visible=false;
  for(const [k,n] of [['aWalk',4],['aDye',4],['aExtra',1]])geo.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(FOLK_MAX*n),n).setUsage(THREE.DynamicDrawUsage));
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);return m;
};
const FOLK_MESH=OUTFITS.map(o=>rigged(put=>figure(put,o))).concat([DOG_GEO]).map(folkMesh);
OUTFITS.forEach((o,i)=>{FOLK_MESH[FOLK_TINY+i]=folkMesh(lighter(FOLK_MESH[i].geometry,(x,y)=>y>1.46?0.030:0.052));});
/* 近的模型很細，載入後才一種一種雕，雕好之前先畫遠的，開場不用等 */
{const todo=OUTFITS.map((o,i)=>i),next=()=>{const i=todo.shift();if(i===undefined)return;FOLK_MESH[FOLK_FINE+i]=folkMesh(rigged(put=>figure(put,OUTFITS[i],true)));setTimeout(next,80);};setTimeout(next,300);}
/* 一個人的長相：kind 是打扮，顏色固定，rainy 表示下雨會撐傘 */
function newFolk(kind,rnd,more){
  const pick=a=>a[Math.floor(rnd()*a.length)],kid=kind===4||kind===5,old=kind===6,fur=pick([0x9a6b3f,0x2c2522,0xd9c6a0,0xe6e0d2,0x6b4a30]);
  const who=Object.assign({kind,size:kid?0.62+0.14*rnd():(kind===1||kind===3||old?0.94:1.0)*(0.95+0.09*rnd()),phase:rnd()*6.28,go:0,pose:0,rainy:rnd()<0.85,x:0,y:0,z:0,ry:0,
    dye:kind===DOG?[0,fur,0,pick([fur,0x3a2a20]),pick([0xa8322a,0x2f5c86])]:[pick(SKIN),pick(CLOTH),pick(TROUSER),old?pick([0xb9b6b0,0x8d8a86]):pick(HAIR.slice(0,5)),pick(CLOTH)]},more||{});if(!old&&kind!==DOG)who.dye[3]=hairFor(who.dye[0],who.dye[3]);return who;
}
const _fm=new THREE.Matrix4(),_fq=new THREE.Quaternion(),_fs=new THREE.Vector3(),_fp=new THREE.Vector3(),FOLK_FAR=190;
function drawFolk(folk){
  const n=FOLK_MESH.map(()=>0),dir=camera.getWorldDirection(_v),c=camera.position;
  for(const f of folk){
    const dx=f.x-c.x,dy=f.y-c.y,dz=f.z-c.z,d=Math.hypot(dx,dy,dz);if(f.hidden||d>FOLK_FAR||(d>25&&dx*dir.x+dy*dir.y+dz*dir.z<0))continue; /* 太遠或在鏡頭後面的不畫 */
    const far=f.kind!==DOG&&d>FOLK_MID?FOLK_TINY:0,k=f.kind+(d<FOLK_NEAR&&FOLK_MESH[FOLK_FINE+f.kind]?FOLK_FINE:far),i=n[k];if(i>=FOLK_MAX)continue;n[k]++;const m=FOLK_MESH[k],a=m.geometry.attributes;
    m.setMatrixAt(i,_fm.compose(_fp.set(f.x,f.y,f.z),_fq.setFromAxisAngle(_up,f.ry),_fs.setScalar(f.size)));
    a.aWalk.setXYZW(i,f.phase,f.go,f.pose,rainAmt>0.35&&f.rainy&&!f.roof&&f.kind!==DOG?1:0);a.aDye.setXYZW(i,f.dye[0],f.dye[1],f.dye[2],f.dye[3]);a.aExtra.setX(i,f.dye[4]);
  }
  FOLK_MESH.forEach((m,k)=>{m.count=n[k];m.visible=n[k]>0;if(n[k]){m.instanceMatrix.needsUpdate=true;for(const e of ['aWalk','aDye','aExtra'])m.geometry.attributes[e].needsUpdate=true;}});
}
