/* 材質、程式產生的貼圖、幾何小工具 */
'use strict';

/* ================= helpers ================= */
const MOBILE=/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent));
const STD=function(p){return new THREE.MeshStandardMaterial(Object.assign({},p||{}));};
const keep=m=>{m.userData.keep=true;return m;};
const TM=p=>{p=Object.assign({roughness:0.88,metalness:0,envMapIntensity:0.45},p||{});return new STD(p);};
let terrMatRef=null,sunsetF=0;
const Bx=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
/* 寫實畫質的圓形零件用兩倍的邊數 */
const segs=s=>FINE&&s>=10?Math.min(s*2,48):s;
const Cy=(a,b,h,s,open,ts,tl)=>new THREE.CylinderGeometry(a,b,h,segs(s||12),1,!!open,ts||0,tl===undefined?Math.PI*2:tl);
const CyZ=(a,b,h,s)=>Cy(a,b,h,s).rotateX(Math.PI/2);
const CyX=(a,b,h,s)=>Cy(a,b,h,s).rotateZ(Math.PI/2);
const Sp=(r,ws,hs,half)=>new THREE.SphereGeometry(r,segs(ws||10),(ws||10)>=10&&FINE?(hs||8)*2:hs||8,0,Math.PI*2,0,half?Math.PI/2:Math.PI);
const Ic=(r,d)=>new THREE.IcosahedronGeometry(r,d||0);
const Co=(r,h,s)=>FINE&&r>1.7&&(s===4||s>=12)?shingleCone(r,h,s===4?4:s*2):new THREE.ConeGeometry(r,h,s||8);
const prismX=(r,len)=>Cy(r,r,len,3).rotateZ(Math.PI/2).rotateX(-Math.PI/2);
const _m4=new THREE.Matrix4(),_eu=new THREE.Euler(),_q=new THREE.Quaternion(),_sc=new THREE.Vector3(),_ps=new THREE.Vector3();
function grp(list,ox,oy,oz,ry,s){s=s||1;return (geo,col,x,y,z,rx,ryy,rz)=>{const sk=geo.userData.skin;if(sk&&!geo.attributes.surf&&OWN_GRAIN.has(sk))bakeSkin(geo,sk); /* 表面標記，見 masonry.js */
  _eu.set(rx||0,ryy||0,rz||0);_q.setFromEuler(_eu);_ps.set(x||0,y||0,z||0);_sc.set(1,1,1);_m4.compose(_ps,_q,_sc);geo.applyMatrix4(_m4);if(sk&&!geo.attributes.surf)bakeSkin(geo,sk);
  _eu.set(0,ry||0,0);_q.setFromEuler(_eu);_ps.set(ox,oy,oz);_sc.set(s,s,s);_m4.compose(_ps,_q,_sc);geo.applyMatrix4(_m4);list.push([geo,col]);return geo;};}
function mergeGeos(list){let total=0;const arr=list.map(([g,c])=>{const n=g.index?g.toNonIndexed():g;if(!n.attributes.normal)n.computeVertexNormals();total+=n.attributes.position.count;return [n,c];});
  const pos=new Float32Array(total*3),nor=new Float32Array(total*3),col=new Float32Array(total*3);let o=0;const cc=new THREE.Color();
  for(const [g,c] of arr){const n=g.attributes.position.count;pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);cc.set(c||0);const sh=g.attributes.shade;
    for(let i=0;i<n;i++){const k=sh?sh.getX(i):1;col[(o+i)*3]=cc.r*k;col[(o+i)*3+1]=cc.g*k;col[(o+i)*3+2]=cc.b*k;}o+=n;}
  const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.BufferAttribute(pos,3));m.setAttribute('normal',new THREE.BufferAttribute(nor,3));m.setAttribute('color',new THREE.BufferAttribute(col,3));
  if(arr.some(([g])=>g.attributes.surf)){const surf=new Float32Array(total*4);let q=0;for(const [g] of arr){if(g.attributes.surf)surf.set(g.attributes.surf.array,q*4);q+=g.attributes.position.count;}m.setAttribute('surf',new THREE.BufferAttribute(surf,4));}
  m.computeBoundingSphere();return m;}
const NL=String.fromCharCode(10);
function tileNoise(size,cells,oct,seed){const out=new Float32Array(size*size);let amp=1,tot=0;for(let o=0;o<oct;o++){const n=cells<<o;const g=new Float32Array(n*n);let s=seed+o*7919;for(let i=0;i<n*n;i++){s=(s*16807)%2147483647;g[i]=s/2147483647;}
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const fx=x/size*n,fy=y/size*n;const x0=Math.floor(fx),y0=Math.floor(fy);const tx=fx-x0,ty=fy-y0;const sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty);const x1=(x0+1)%n,y1=(y0+1)%n;
    const a=g[y0*n+x0],b=g[y0*n+x1],c=g[y1*n+x0],d=g[y1*n+x1];out[y*size+x]+=amp*(a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy);}tot+=amp;amp*=0.5;}for(let i=0;i<out.length;i++)out[i]/=tot;return out;}
function texFrom(size,R,G,B){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');const img=g.createImageData(size,size);const d=img.data;for(let i=0;i<size*size;i++){d[i*4]=clamp(R[i],0,1)*255;d[i*4+1]=clamp(G[i],0,1)*255;d[i*4+2]=clamp(B[i],0,1)*255;d[i*4+3]=255;}
  g.putImageData(img,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;}
const TERR_TEX=(()=>{const S=256;const n1=tileNoise(S,8,5,11),n2=tileNoise(S,4,4,23),n3=tileNoise(S,16,4,37),n4=tileNoise(S,32,3,51);const R=new Float32Array(S*S),G=new Float32Array(S*S),B=new Float32Array(S*S);let s=99;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=y*S+x;G[i]=0.62+(n1[i]-0.5)*0.55+(n4[i]-0.5)*0.25;R[i]=0.62+0.13*Math.sin(y/S*Math.PI*2*7+n2[i]*7)+(n3[i]-0.5)*0.45;B[i]=0.62+(n4[i]-0.5)*0.6;}
  for(let k=0;k<14000;k++){const x0=Math.floor(rnd()*S),y0=Math.floor(rnd()*S);const len=3+Math.floor(rnd()*6);const v=(rnd()-0.45)*0.5;const lean=(rnd()-0.5)*0.6;for(let j=0;j<len;j++){const x=((Math.floor(x0+lean*j)%S)+S)%S,y=((y0-j)%S+S)%S;G[y*S+x]+=v*(1-j/len);}}
  for(let k=0;k<160;k++){let x=rnd()*S,y=rnd()*S;const dir=(rnd()-0.5)*0.8;for(let j=0;j<30;j++){x+=1;y+=dir+(rnd()-0.5);const i=((Math.floor(y)%S+S)%S)*S+((Math.floor(x)%S+S)%S);R[i]-=0.25;}}
  return texFrom(S,R,G,B);})();
const OBJ_TEX=(()=>{const S=256;const n1=tileNoise(S,16,4,61),n2=tileNoise(S,32,3,73);const R=new Float32Array(S*S),G=new Float32Array(S*S),B=new Float32Array(S*S);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=y*S+x;const ry=y%32;const plank=Math.floor(y/32);const jx=(x+plank*97)%128;R[i]=0.66+(n1[i]-0.5)*0.22-(ry<2?0.12:0)-(jx<2?0.08:0)+(n2[i]-0.5)*0.1;
    G[i]=0.64+(n1[i]-0.5)*0.3+(n2[i]-0.5)*0.15;const row=Math.floor(y/32);const tx=(x+(row%2)*16)%32-16,ty=y%32;const edge=Math.abs(tx)>14.5?0.18:0;B[i]=0.85-0.32*(ty/32)-edge+(n2[i]-0.5)*0.12-(ty>29?0.18:0);}
  return texFrom(S,R,G,B);})();
const TP_CODE=[null,null, /* 0 地形與 1 牆面另有專用的寫法 */
 'float v=texture2D(tpTex,vTpP.xz*tpS).g*0.5+texture2D(tpTex,vTpP.xy*tpS).g*0.5;diffuseColor.rgb*=0.55+0.7*v;','float v=texture2D(tpTex,vTpP.xz*tpS).r;diffuseColor.rgb*=0.3+0.95*v;','float v=texture2D(tpTex,vTpP.xz*tpS).g;diffuseColor.rgb*=0.35+0.9*v;'];
/* 使用痕跡：深淺不均的光澤，加上底部的塵土 */
const wetSteel={value:0};
/* 亮面看得到四周：鎮上是對街的房屋，郊外是樹林和地面，往上才是天空。
   mirror：x 白天的亮度、y 是不是在鎮上、z 夜裡的燈火；mirrorSun 是太陽方向 */
const MIRROR={value:new THREE.Vector4(1,0,0,0)},MIRROR_SUN={value:new THREE.Vector3(0,1,0)};
const MIRROR_GLSL=`
uniform vec4 mirror;uniform vec3 mirrorSun;
float mirrorHash(float a){return fract(sin(a*12.9898+4.1)*43758.5453);}
vec4 seenAround(vec3 R,float blur){
  float flatLen=max(length(R.xz),0.05),el=R.y/flatLen,az=atan(R.z,R.x)*2.2+3.1,id=floor(az),fr=az-id,town=smoothstep(0.12,0.45,mirror.y);
  float ridge=0.42+0.34*mirrorHash(id)+0.20*(1.-abs(fr*2.-1.)),tree=0.13+0.07*sin(az*7.3)+0.045*sin(az*22.+1.)+0.025*sin(az*60.);
  float w0=0.02+0.22*blur,pane=(1.-smoothstep(0.18-w0,0.18+w0,abs(fract(fr*4.)-0.5)))*(1.-smoothstep(0.29-w0,0.29+w0,abs(fract(el*4.2+0.1)-0.5)))*smoothstep(0.02,0.08,el)*(1.-0.8*blur);
  ridge=mix(ridge,0.62,blur);vec3 wall=mix(mix(vec3(0.46,0.40,0.31),vec3(0.30,0.17,0.12),step(0.5,mirrorHash(id+9.))),vec3(0.36,0.27,0.20),blur);wall=mix(wall,vec3(0.05,0.06,0.075),0.8*pane);
  vec3 wood=vec3(0.075,0.10,0.045)*(1.+0.45*sin(az*98.)*sin(el*47.)*(1.-blur));
  float sunny=0.5+0.5*dot(-R.xz/flatLen,normalize(mirrorSun.xz+1e-4));
  vec3 c=mix(wood,wall,town)*mix(0.32,1.,sunny)*mirror.x;
  c+=town*pane*step(0.55,mirrorHash(id*3.+floor(fr*4.)+floor(el*4.2+0.1)*7.))*vec3(0.42,0.24,0.105)*mirror.z+town*blur*vec3(0.075,0.042,0.018)*mirror.z;
  c=mix(c,mix(vec3(0.13,0.13,0.075),vec3(0.17,0.165,0.155),town)*mirror.x*0.8,smoothstep(0.012,-0.03,el));
  float top=mix(tree,ridge,town),w=0.015+0.16*blur;return vec4(c,1.-smoothstep(top-w,top+w,el));
}
`;
function mirrors(mat,base){
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.onBeforeCompile=sh=>{before.call(mat,sh);sh.uniforms.mirror=MIRROR;sh.uniforms.mirrorSun=MIRROR_SUN;
    sh.fragmentShader=MIRROR_GLSL+sh.fragmentShader.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
    #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    { float soft=clamp(material.specularRoughness*2.2,0.,1.);vec4 around=seenAround(inverseTransformDirection(reflect(-geometry.viewDir,geometry.normal),viewMatrix),soft);radiance=mix(radiance,around.rgb,around.a*${base.toFixed(2)});
      #ifdef CLEARCOAT
        around=seenAround(inverseTransformDirection(reflect(-geometry.viewDir,geometry.clearcoatNormal),viewMatrix),clamp(material.clearcoatRoughness*2.2,0.,1.));clearcoatRadiance=mix(clearcoatRadiance,around.rgb,around.a);
      #endif
    }
    #endif`);};
  mat.customProgramCacheKey=()=>key+'_mirror';return mat;
}
function wear(mat){mat.onBeforeCompile=sh=>{
  sh.uniforms.tpTex={value:OBJ_TEX};
  sh.uniforms.wetSteel=wetSteel;
  sh.vertexShader='varying vec3 vLp;'+NL+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+NL+'vLp=transformed;');
  sh.fragmentShader='uniform float wetSteel;uniform sampler2D tpTex;varying vec3 vLp;'+NL+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    // 車體局部座標使水痕和油污隨車移動
    vec2 sheet=vec2(vLp.z+vLp.x*0.73,vLp.y+vLp.x*0.31);
    float patchNoise=texture2D(tpTex,sheet*0.19).g;
    float streak=texture2D(tpTex,sheet*vec2(1.65,0.083)).g;
    float grit=texture2D(tpTex,sheet*3.1).g;
    float wn=(patchNoise*0.52+streak*0.32+grit*0.16-0.64)*3.5;
    float dirt=(1.0-smoothstep(0.2,1.85,vLp.y+wn*0.5));
    float soot=smoothstep(3.3,4.6,vLp.y+wn*0.33);
    float wet=wetSteel*smoothstep(0.9,2.0,vLp.y)*smoothstep(0.43,0.74,streak);
    diffuseColor.rgb*=clamp(0.94+wn*0.35-soot*0.26-wet*0.10,0.45,1.12);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.078,0.052,0.032),dirt*(0.16+0.24*grit));
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-wn*0.34+dirt*0.19+soot*0.12-wet*0.19,0.10,1.0);
  `);};
  mat.customProgramCacheKey=()=>'wear'+mat.type;return mat;}
/* 寫實版的牆面：淺色當灰泥，深色當木板；屋瓦已經是立體的，只加細微斑駁 */
const WALL_HQ='vec3 tn=normalize(vTpN);float ny=abs(tn.y);float rw=smoothstep(0.25,0.4,ny);vec3 bw=pow(abs(tn),vec3(4.0));bw/=(bw.x+bw.y+bw.z);float wood=texture2D(tpTex,vTpP.zy*tpS).r*bw.x+texture2D(tpTex,vTpP.xy*tpS).r*bw.z+texture2D(tpTex,vTpP.xz*tpS).g*bw.y;float grain=(texture2D(tpTex,vTpP.zy*tpS*0.7).g*bw.x+texture2D(tpTex,vTpP.xy*tpS*0.7).g*bw.z+texture2D(tpTex,vTpP.xz*tpS*0.7).g*bw.y);float blot=texture2D(tpTex,(vTpP.xy+vTpP.zz)*0.06).g;float lit=dot(diffuseColor.rgb,vec3(0.3,0.6,0.1));float v=mix(wood,grain,max(rw,smoothstep(0.42,0.58,lit)));diffuseColor.rgb*=(0.42+0.88*v)*(0.72+0.42*blot);';
function addDetail(mat,tex,scale,mode){mat.onBeforeCompile=sh=>{sh.uniforms.tpTex={value:tex};sh.uniforms.tpS={value:scale};
  if(mode===0){
    sh.uniforms.jointMap={value:STONE_TEX};
    sh.fragmentShader='uniform sampler2D jointMap;'+NL+sh.fragmentShader;
  }
  sh.vertexShader='varying vec3 vTpP;varying vec3 vTpN;'+NL+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+NL+'vec4 tpW=vec4(transformed,1.0);vec3 tpN=objectNormal;'+NL+'#ifdef USE_INSTANCING'+NL+(mode===1?'tpW.xyz*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));':'tpW=instanceMatrix*tpW;tpN=mat3(instanceMatrix)*tpN;')+NL+'#endif'+NL+'tpW=modelMatrix*tpW;vTpP=tpW.xyz;vTpN=normalize(mat3(modelMatrix)*tpN);'+NL);
  sh.fragmentShader='uniform sampler2D tpTex;uniform float tpS;varying vec3 vTpP;varying vec3 vTpN;'+NL+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>'+NL+(mode===0?TERRAIN_HQ:mode===1?WALL_HQ:TP_CODE[mode])+NL+((mode===0?GROUND_BUMP:'float tpV=v;')+NL));
  sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>'+bumpCode(BUMP[mode]));};mat.customProgramCacheKey=()=>'tp'+mode+'_'+scale;mat.needsUpdate=true;return mat;}
const bunMat=keep(TM({vertexColors:true,side:THREE.DoubleSide}));
const vcMat=addDetail(keep(TM({vertexColors:true})),OBJ_TEX,0.5,1);const trainPaint=wear(keep(new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:0.38,metalness:0.18,envMapIntensity:0.85,clearcoat:0.34,clearcoatRoughness:0.26})));const trainMetal=wear(keep(new STD({vertexColors:true,roughness:0.3,metalness:0.85,envMapIntensity:1.15})));const trainMatte=wear(keep(new STD({vertexColors:true,roughness:0.86,metalness:0,envMapIntensity:0.5})));
const vcMatDS=addDetail(keep(TM({vertexColors:true,side:THREE.DoubleSide})),TERR_TEX,0.4,2);
const vcFlat=addDetail(keep(TM({vertexColors:true})),OBJ_TEX,1.6,2);
/* 人物另外收在 list.people：在建築清單裡改用布料質感，不套牆面紋路 */
function meshOf(list,mat,parent,shadow){if(list.people){const p=list.people;list.people=null;if(mat===vcMat)meshOf(p,vcFlat,parent,shadow);else list=list.concat(p);}if(!list.length)return null;const m=new THREE.Mesh(mergeGeos(list),mat);m.castShadow=shadow!==false;m.receiveShadow=true;(parent||world).add(m);return m;}
let windowMat=keep(TM({color:0x26323e,emissive:0xffc46e,emissiveIntensity:0,roughness:0.12,metalness:0.1,envMapIntensity:1.2}));
const glassMat=keep(TM({color:0xa8d0e6,transparent:true,opacity:0.25,depthWrite:false,roughness:0.04,envMapIntensity:1.6,emissive:0xffcf88,emissiveIntensity:0}));
function radialTex(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.4,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);}
const softTex=radialTex();
const CLOUD_TEX=(()=>{const S=128;const n=tileNoise(S,4,5,777);const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');const img=g.createImageData(S,S);const d=img.data;
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const dx=(x-S/2)/(S/2),dy=(y-S/2)/(S/2);const r=Math.sqrt(dx*dx+dy*dy*1.3);const i=y*S+x;let a=clamp((1-r)*1.8+(n[i]-0.5)*1.6-0.15,0,1);a=a*a*(3-2*a);const v=0.78+0.22*(1-y/S)+(n[i]-0.5)*0.12;const cv=clamp(v,0,1)*255;d[i*4]=cv;d[i*4+1]=cv;d[i*4+2]=cv;d[i*4+3]=a*255;}
  g.putImageData(img,0,0);return new THREE.CanvasTexture(c);})();
const fallTex=(()=>{const W=256,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),r=mulberry32(318);
  g.fillStyle='rgba(150,178,190,0.34)';g.fillRect(0,0,W,H);
  for(let i=0;i<1500;i++){const u=(r()+r()+r())/3,x=W*u,y=r()*H,l=30+150*r()*r(),w=0.6+2.6*r()*r(),a=(0.10+0.55*r())*(1-Math.pow(Math.abs(u-0.5)*2,2)*0.6),bend=(r()-0.5)*7;
    g.strokeStyle='rgba('+(r()<0.25?'166,192,204':'246,250,252')+','+a.toFixed(3)+')';g.lineWidth=w;for(const o of [0,-H]){g.beginPath();g.moveTo(x,y+o);g.quadraticCurveTo(x+bend,y+o+l/2,x+bend*0.4,y+o+l);g.stroke();}}
  g.globalCompositeOperation='destination-in';const fade=g.createLinearGradient(0,0,W,0);for(const [k,a] of [[0,0],[0.13,0.6],[0.3,1],[0.7,1],[0.87,0.6],[1,0]])fade.addColorStop(k,'rgba(0,0,0,'+a+')');g.fillStyle=fade;g.fillRect(0,0,W,H);
  const t=new THREE.CanvasTexture(c);t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;})();
const WATER_TEX=(()=>{const S=256;const a=tileNoise(S,8,4,201),b=tileNoise(S,16,3,301);const H=new Float32Array(S*S);for(let i=0;i<S*S;i++)H[i]=a[i]*0.7+b[i]*0.3;const R=new Float32Array(S*S),G=new Float32Array(S*S),B=new Float32Array(S*S);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=y*S+x;const hx=H[y*S+(x+1)%S]-H[y*S+(x+S-1)%S],hy=H[((y+1)%S)*S+x]-H[((y+S-1)%S)*S+x];const nx=-hx*6,ny=-hy*6,nz=1;const l=Math.hypot(nx,ny,nz);R[i]=nx/l*0.5+0.5;G[i]=ny/l*0.5+0.5;B[i]=nz/l*0.5+0.5;}
  const t=texFrom(S,R,G,B);t.repeat.set(160,160);return t;})();
const fallMat=keep(new THREE.MeshBasicMaterial({map:fallTex,transparent:true,opacity:0.9,depthWrite:false,side:THREE.DoubleSide}));
const foamMat=keep(new THREE.MeshBasicMaterial({map:softTex,transparent:true,opacity:0.55,depthWrite:false}));
const mistMat=keep(new THREE.SpriteMaterial({map:softTex,color:0xffffff,transparent:true,opacity:0.3,depthWrite:false}));
const flyMat=keep(new THREE.PointsMaterial({map:softTex,color:0xd8ff8a,size:0.38,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}));
const lampHalo=(()=>{
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),gradient=g.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[0.1,0.72],[0.21,0.33],[0.36,0.14],[0.57,0.046],[0.79,0.009],[1,0]])
    gradient.addColorStop(r,'rgba(255,255,255,'+a+')');
  g.fillStyle=gradient;g.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(c);
})();
const glowMat=keep(new THREE.SpriteMaterial({map:lampHalo,color:0xffd08a,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:0}));
const lampMat=keep(TM({color:0xfff3d0,emissive:0xffd890,emissiveIntensity:0}));
const tunLampMat=keep(TM({color:0xfff3d0,emissive:0xffcf80,emissiveIntensity:1}));
const carLampMat=keep(TM({color:0xfff6e0,emissive:0xffe0a0,emissiveIntensity:0.2}));
/* clock texture */
const clockCv=document.createElement('canvas');clockCv.width=clockCv.height=128;const clockTex=new THREE.CanvasTexture(clockCv);let lastMin=-1;
const clockMat=keep(new THREE.MeshBasicMaterial({map:clockTex}));
function drawClock(tod){const mins=Math.floor(tod*1440);if(mins===lastMin)return;lastMin=mins;const g=clockCv.getContext('2d');g.clearRect(0,0,128,128);
  g.fillStyle='#fdfaf0';g.beginPath();g.arc(64,64,60,0,7);g.fill();g.lineWidth=7;g.strokeStyle='#2b2b2b';g.stroke();
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2;g.lineWidth=i%3?2:4;g.beginPath();g.moveTo(64+Math.sin(a)*46,64-Math.cos(a)*46);g.lineTo(64+Math.sin(a)*54,64-Math.cos(a)*54);g.stroke();}
  const hr=(mins/60)%12,mn=mins%60;const ha=hr/12*Math.PI*2,ma=mn/60*Math.PI*2;g.lineCap='round';g.lineWidth=6;g.beginPath();g.moveTo(64,64);g.lineTo(64+Math.sin(ha)*28,64-Math.cos(ha)*28);g.stroke();
  g.lineWidth=3.5;g.beginPath();g.moveTo(64,64);g.lineTo(64+Math.sin(ma)*44,64-Math.cos(ma)*44);g.stroke();g.fillStyle='#c0392b';g.beginPath();g.arc(64,64,4,0,7);g.fill();clockTex.needsUpdate=true;}
function stripeTex(){const c=document.createElement('canvas');c.width=128;c.height=16;const g=c.getContext('2d');for(let i=0;i<8;i++){g.fillStyle=i%2?'#ffffff':'#d42a2a';g.fillRect(i*16,0,16,16);}const t=new THREE.CanvasTexture(c);return t;}
const armMat=keep(TM({map:stripeTex()}));
