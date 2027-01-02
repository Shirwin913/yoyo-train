/* 地表：地形格子的快速查詢，以及草甸、碎石坡、岩壁與積雪的材質 */
'use strict';

/* 地形網格建好後的查詢表。樹與草直接貼著網格，不會浮起來或陷下去 */
const GROUND={size:5100,seg:768,y:null,n:null,cut:null,mesh:null,taken:null};
function groundCell(x,z){
  const G=GROUND,i=Math.round((x/G.size+0.5)*G.seg),j=Math.round((z/G.size+0.5)*G.seg);
  return i<0||j<0||i>G.seg||j>G.seg?-1:j*(G.seg+1)+i;
}
function groundSteep(x,z){const q=groundCell(x,z);return q<0?1:1-GROUND.n[q*3+1];}
function groundNormal(x,z,v){const q=Math.max(0,groundCell(x,z))*3;return v.set(GROUND.n[q],GROUND.n[q+1],GROUND.n[q+2]);}
function groundY(x,z){
  const crag=cragY(x,z);if(crag!==null)return crag; /* 山崖的細網格，見 crags.js */
  const h=coarseY(x,z);if(!recut(x,z))return h;
  nearest(x,z);const m=cutMargin();return m<0?h:lerp(h,terrainH(x,z),smooth(0,9,m)); /* 洞口附近另外鋪了細網格，見 tunnels.js */
}
function coarseY(x,z){
  const G=GROUND,w=G.seg+1,X=clamp((x/G.size+0.5)*G.seg,0,G.seg-0.001),Z=clamp((z/G.size+0.5)*G.seg,0,G.seg-0.001);
  const i=Math.floor(X),j=Math.floor(Z),u=X-i,v=Z-j,q=j*w+i,at=k=>G.y[k*3+1],a=at(q),b=at(q+w),c=at(q+w+1),d=at(q+1);
  return u+v<=1?a+(d-a)*u+(b-a)*v:c+(b-c)*(1-u)+(d-c)*(1-v);
}
/* 到鐵道的距離，24 公尺一格，涵蓋整張地圖 */
let trackGrid=null;const TG_N=216,TG_C=24;
function mapTrackDistance(){
  trackGrid=new Float32Array(TG_N*TG_N);
  for(let j=0,q=0;j<TG_N;j++)for(let i=0;i<TG_N;i++,q++){
    const x=(i-TG_N/2)*TG_C,z=(j-TG_N/2)*TG_C;let best=1e12;
    for(let k=0;k<Ns;k+=7){const dx=TP[k*3]-x,dz=TP[k*3+2]-z,d=dx*dx+dz*dz;if(d<best)best=d;}
    trackGrid[q]=Math.sqrt(best);
  }
}
function trackDist(x,z){
  if(!trackGrid)return 0;
  const X=clamp(x/TG_C+TG_N/2,0,TG_N-1.001),Z=clamp(z/TG_C+TG_N/2,0,TG_N-1.001),i=Math.floor(X),j=Math.floor(Z),q=j*TG_N+i;
  return lerp(lerp(trackGrid[q],trackGrid[q+1],X-i),lerp(trackGrid[q+TG_N],trackGrid[q+TG_N+1],X-i),Z-j);
}

// 由高到低分配集水量，同時流向多個下坡格，避免斜坡上出現八個固定方向的刻痕。
function carveCatchments(pos,bio,town,river){
  const w=GROUND.seg+1,count=pos.count,step=GROUND.size/GROUND.seg;
  const height=i=>pos.array[i*3+1],area=new Float32Array(count).fill(1);
  /* 由高到低的順序。高度和編號併成一個數字再排，比逐一比較快得多 */
  const ids=[],level=new Float32Array(1),bits=new Uint32Array(level.buffer);
  for(let i=0;i<count;i++){const x=pos.array[i*3],z=pos.array[i*3+2];if(x*x+z*z>2100*2100)continue;level[0]=height(i)+0;const b=bits[0];ids.push((b>>>31?b:0x7fffffff-b)*1048576+i);} /* 山脈背後看不到，不必沖刷 */
  const order=Float64Array.from(ids).sort();for(let i=0;i<order.length;i++)order[i]%=1048576;
  const offsets=[1,-1,w,-w,w+1,w-1,-w+1,-w-1],weights=new Float64Array(8);
  for(const i of order){
    if(i<w||i>=count-w||i%w===0||i%w===w-1||height(i)<=waterY)continue;
    let total=0;
    for(let j=0;j<8;j++){
      const drop=Math.max(0,height(i)-height(i+offsets[j]))*(j<4?1:Math.SQRT1_2);
      weights[j]=drop*drop*drop*drop;
      total+=weights[j];
    }
    if(total>0)for(let j=0;j<8;j++)area[i+offsets[j]]+=area[i]*weights[j]/total;
  }
  // 小溝合流成較寬的谷。用原始高度算完兩側的岩肩再一起更新網格。
  const flow=area.map(a=>clamp(Math.log(a)/5.3,0,1));
  const delta=new Float32Array(count),fracture=makeNoise(mulberry32(seed^0x71ac));
  for(const i of order){
    if(i<2*w||i>=count-2*w||i%w<2||i%w>=w-2)continue;
    const h=height(i);
    const mask=smooth(78,167,h)*smooth(115,225,trackDist(pos.getX(i),pos.getZ(i)))
      *(1-bio[i])*(1-town[i])*(1-river[i]);
    if(!mask)continue;
    let apron=0,shoulder=0;
    for(const k of offsets){
      apron+=flow[i+k]*0.125;
      shoulder+=height(i+2*k)*0.125;
    }
    const gully=0.52*flow[i]+0.48*apron;
    const cut=(6+0.065*Math.min(h,410))*gully*gully;
    // 走向一致的岩層在山頂斷裂成岩齒，坡腳則讓碎石填平小凹地。
    const talus=clamp((shoulder-h)/step,-1,1);
    const x=pos.getX(i),z=pos.getZ(i);
    const u=0.84*x-0.54*z+0.19*h,v=0.54*x+0.84*z;
    const fault=fracture(u/34,v/86,2);
    const tooth=1-Math.abs(2*fracture(u/19+0.6*fault,v/50,2)-1);
    const slab=clamp((fault-0.5)*2.9,-0.5,0.5)*11+(tooth-0.6)*6.8;
    const crest=smooth(117,256,h)*(1-0.7*gully);
    delta[i]=mask*(talus*1.6-cut+crest*(slab-3.9*talus));
  }
  for(let i=0;i<count;i++)pos.setY(i,height(i)+delta[i]);
  return flow;
}

// 地形高度與凹凸圖。RG 將高度量化到 1/32 公尺，線性取樣在 WebGL 2 不需要浮點擴充。
// B 是兩個尺度的地形曲率，用來區分積雪的溝槽和裸露的脊背。
const alpineLight=(()=>{
  const width=GROUND.seg+1,data=new Uint8Array(width*width*4);
  const map=new THREE.DataTexture(data,width,width,THREE.RGBAFormat);
  map.minFilter=map.magFilter=THREE.LinearFilter;
  function bake(){
    const pos=GROUND.y,step=GROUND.size/GROUND.seg;
    const at=i=>pos[i*3+1];
    for(let z=0,i=0;z<width;z++)for(let x=0;x<width;x++,i++){
      const h=at(i),packed=clamp(Math.round((h+128)*32),0,65535);
      let bowl=0;
      for(const r of [2,7]){
        if(x<r||z<r||x+r>=width||z+r>=width)continue;
        bowl+=((at(i-r)+at(i+r)+at(i-r*width)+at(i+r*width))*0.25-h)/(step*r);
      }
      data[i*4]=packed>>8;data[i*4+1]=packed&255;
      data[i*4+2]=clamp(128+155*bowl,0,255);
      // A 存低谷與河道濕度，山坡越陡則越不容易積霧。
      const wet=0.14+0.64*GROUND.riv[i]+0.36*smooth(85,waterY,h)+0.48*clamp(bowl,0,1);
      data[i*4+3]=255*clamp(wet*(1-0.74*GROUND.bio[i])*smooth(0.15,0.85,GROUND.n[3*i+1]),0,1);
    }
    map.needsUpdate=true;
  }
  const code=`
    uniform sampler2D alpineMap;
    uniform vec3 mountainSun;
    varying vec2 mountainLight;
    vec2 ridgeLight(vec3 p){
      vec2 uv=p.xz*${(GROUND.seg/(width*GROUND.size)).toFixed(10)}+0.5;
      float basin=texture2D(alpineMap,uv).b-0.5;
      float shade=0.;
      // 沿著日照方向由近而遠取樣，較遠處的山稜投下較柔和的影子。
      if(mountainSun.y>0. && mountainSun.y<0.97){
        float dist=10.;
        for(int j=0;j<14;j++){
          vec2 q=uv+mountainSun.xz*dist*${(GROUND.seg/(width*GROUND.size)).toFixed(10)};
          if(max(abs(q.x-0.5),abs(q.y-0.5))>0.499)break;
          float alt=dot(texture2D(alpineMap,q).rg,vec2(256.,1.))*(255./32.)-128.;
          float gap=alt-p.y-dist*mountainSun.y;
          shade=max(shade,smoothstep(-0.024*dist,2.5+0.038*dist,gap));
          dist*=1.425;
        }
      }
      float fade=smoothstep(68.,175.,length(cameraPosition.xz-p.xz));
      return vec2(1.-0.86*shade*fade,basin);
    }`;
  function apply(sh,point){
    sh.uniforms.alpineMap={value:map};sh.uniforms.mountainSun={value:sunDir};
    const plant=point!=='vTpP';if(plant)Object.assign(sh.uniforms,SITE_LIGHT.U); /* 樹和岩塊用簡單的影子，地形的在下面另外加 */
    sh.vertexShader=code+(plant?'varying vec3 siteP;\n':'')+sh.vertexShader.replace('#include <fog_vertex>',`
      mountainLight=vec2(1.,0.);
      if(max(abs(gl_Position.x),abs(gl_Position.y))<gl_Position.w*1.12+22.)
        mountainLight=ridgeLight(${point});
      ${plant?`siteP=${point}+vec3(0.,1.5,0.);`:''}
      #include <fog_vertex>`);
    // 山谷裡氣霧較厚，峰頂上方的空氣較清澈。
    sh.fragmentShader='#define ALPINE_FOG\nvarying vec2 mountainLight;\n'+(plant?SITE_LIGHT.SHADE+'varying vec3 siteP;\n':'')+sh.fragmentShader.replace(
      '#include <aomap_fragment>',`#include <aomap_fragment>
        reflectedLight.directDiffuse*=mountainLight.x${plant?'*siteShade(siteP)':''};
        reflectedLight.directSpecular*=mountainLight.x;
        reflectedLight.indirectDiffuse*=mix(vec3(0.85,0.92,1.0),vec3(1.),mountainLight.x)
          *clamp(1.-0.72*mountainLight.y,0.62,1.09);`);
  }
  return {bake,apply,map};
})();

/* 每個像素依坡度與高度決定是草、土石、岩壁還是積雪。岩石的起伏由法線表現，遠看也不會變平。
   landA：峽谷、山區、集水量、路基的比重 */
const LAND_GLSL=`
vec3 px=dFdx(vTpP),py=dFdy(vTpP),soilN=vec3(0.);
float nook=length(vTpN);nook=nook>1.3?nook*0.25:1.; /* 山崖的岩縫有多深，見 crags.js */
vec3 tn=normalize(vTpN);vec3 bw=triWeights(tn);
float away=length(vViewPosition),steep=1.-tn.y;
float wall=smoothstep(0.30,0.55,steep);vec2 face=mix(vTpP.xz,bw.x>bw.z?vTpP.zy:vTpP.xy,step(0.42,steep));
float macro=texture2D(tpTex,vTpP.xz*0.0043).b,mid=texture2D(tpTex,face.yx*0.031).g;
float wide=texture2D(tpTex,vTpP.zx*0.0011+0.37).b;
float fine=texture2D(tpTex,face*0.2).g*0.55+texture2D(tpTex,face.yx*0.86).g*0.45;
float canyon=landA.x,redRock=smoothstep(0.075,0.23,diffuseColor.r-diffuseColor.g);
/* 岩壁：百米、二十米、五米三種尺度的裂面疊在一起 */
float edge=(mid-0.6)*0.20+(macro-0.6)*0.16;
float rock=smoothstep(0.155,0.265,steep+edge*0.9)*(1.-0.8*landA.w*(1.-wall));
vec3 rockN=tn,grainy=vec3(1.);float cavity=0.5,chip=0.5,ledge=0.5;
if(rock>0.003||vTpP.y>60.){
  vec3 g=vec3(0.);
  vec3 g2=vec3(0.),g3=vec3(0.);
  // 遠處仍讀得到成片的斷面，細碎鑿痕則隨距離淡出。
  vec3 block=vTpP;
  block.y+=dot(vTpP.xz,vec2(0.36,-0.21));
  float a=reliefAt(block*vec3(0.0068,0.0041,0.0068),bw,g),b=reliefAt(vTpP*0.026+0.31,bw,g2);
  g.xz+=vec2(0.36,-0.21)*g.y;
  g=g*1.12+g2*0.60;
  /* 岩石照片用兩種大小疊著：近看是石頭表面，遠看是整片岩壁的裂面 */
  float near=smoothstep(150.,60.,away);vec4 p1=vec4(1.,1.,1.,0.5);
  vec4 p2=rockPhoto(vTpP,px,py,bw,0.041,0.75,g3);
  if(near>0.01)p1=mix(p1,rockPhoto(vTpP+7.,px,py,bw,0.21,1.1*near,g3),near);
  if(near<0.99)p1=mix(rockPhoto(vTpP+31.,px,py,bw,0.0063,0.8*(1.-near),g3),p1,near);
  grainy=p1.rgb*mix(vec3(1.),p2.rgb,0.85);chip=mix(p2.a,p1.a,0.5);g-=g3*0.62;
  g-=dot(g,tn)*tn;rockN=normalize(tn-g);
  cavity=a*0.51+b*0.31+chip*0.18;
}
/* 草甸：大片的濃淡、乾黃的坡面與較濕潤的凹地 */
float meadow=wide*0.6+macro*0.4,v=0.35+0.65*(fine*0.6+mid*0.4);
vec3 land=diffuseColor.rgb;
land*=mix(vec3(1.),mix(vec3(0.60,0.76,0.60),vec3(1.06,0.98,0.68),smoothstep(0.42,0.76,meadow+(mid-0.6)*0.35)),1.-canyon);
land=mix(land,land*vec3(1.22,1.03,0.72),smoothstep(0.60,0.78,mid)*0.45);
land*=1.10*mix(0.72,1.10,macro);
/* 草皮和乾土的照片：兩種草地一片片交錯，峽谷是帶碎石的沙地 */
float snug=smoothstep(170.,110.,away);
if(snug>0.){
  vec2 q=vTpP.xz;float dry=canyon>0.5?0.:smoothstep(0.47,0.63,meadow+(mid-0.6)*0.55);Photo f;
  if(canyon>0.5)f=photoFree(P_SAND,q*0.42,px.xz*0.42,py.xz*0.42,macro);
  else{if(dry<0.99)f=photoFree(P_TURF,q*0.37,px.xz*0.37,py.xz*0.37,macro);if(dry>0.01){Photo e=photoFree(P_GRASS,q*0.41,px.xz*0.41,py.xz*0.41,wide);if(dry>0.99)f=e;else f=photoMix(f,e,smoothstep(0.35,0.65,dry+0.3*(e.h-f.h)));}}
  vec3 seen=photoTint(f,canyon>0.5?P_SAND:dry>0.5?P_GRASS:P_TURF,land,canyon>0.5?0.15:0.30);
  land=mix(land,seen*(0.72+0.56*f.h),snug);soilN=vec3(f.n.x,0.,-f.n.y)*0.85*snug;v=mix(v,0.35+0.8*f.h,snug);
}
/* 草與岩壁之間的碎石坡 */
float scree=smoothstep(0.105,0.185,steep+edge)*(1.-canyon)*(1.-landA.w);
vec3 gravel=mix(vec3(0.155,0.125,0.082),vec3(0.185,0.168,0.142),chip)*(0.45+0.95*v);
if(scree>0.02&&snug>0.){Photo f=photoFree(P_RUBBLE,vTpP.xz*0.27,px.xz*0.27,py.xz*0.27,macro);float much=snug*smoothstep(0.25,0.75,scree+0.5*(f.h-0.5));gravel=mix(gravel,photoTint(f,P_RUBBLE,gravel,0.35)*(0.7+0.7*f.h),snug);soilN=mix(soilN,vec3(f.n.x,0.,-f.n.y)*1.1,much);scree=mix(scree,much,snug);}
land=mix(land,gravel,scree*0.85);
/* 岩石：灰褐的花崗岩，或峽谷裡一層層的砂岩 */
float elev=vTpP.y+vTpP.x*0.026-vTpP.z*0.013+(macro-0.6)*3.5+(mid-0.6)*0.8;
float strata=texture2D(tpTex,vec2(0.37,elev*0.005)).g,seam=smoothstep(0.62,0.91,texture2D(tpTex,vec2(0.4,elev*0.026)).r);
ledge=texture2D(stoneMap,vec2((vTpP.x+vTpP.z)*0.017,elev*0.049)).b;
float streak=texture2D(tpTex,vec2((bw.x>bw.z?vTpP.z:vTpP.x)*0.043,vTpP.y*0.0045)).g;streak=mix(0.6,streak,smoothstep(0.22,0.42,steep));
vec3 granite=mix(vec3(0.128,0.122,0.115),vec3(0.158,0.136,0.108),smoothstep(0.45,0.75,macro));
// 斜向岩層和縱向節理穿過岩面，讓裸岩有大尺度的連續紋路。
float bedding=vTpP.y+dot(vTpP.xz,vec2(0.36,-0.21))+12.*(wide-0.5)+3.*(macro-0.5);
float band=texture2D(stoneMap,vec2((vTpP.x-vTpP.z)*0.003,bedding*0.015)).b;
float joints=texture2D(tpTex,vec2((vTpP.z+vTpP.x*0.61+vTpP.y*0.19)*0.019,vTpP.y*0.002)).g;
float alpine=smoothstep(58.,137.,vTpP.y);
granite=mix(granite,vec3(0.079,0.081,0.093),alpine*0.82);
granite*=mix(1.,clamp(0.93+(band-0.54)*1.35+(joints-0.62)*0.98,0.40,1.56),alpine);
granite=mix(granite,vec3(0.066,0.070,0.074),smoothstep(0.55,0.80,streak)*0.50);
granite=mix(granite,vec3(0.088,0.098,0.050),smoothstep(0.55,0.95,rockN.y)*(1.-smoothstep(80.,150.,vTpP.y))*0.45);
vec3 sand=diffuseColor.rgb*vec3(0.95,0.82,0.70)*clamp(0.98+(strata-0.64)*1.7-seam*0.41,0.36,1.4)*(1.+1.1*(ledge-0.58));
vec3 stone=mix(granite,sand,max(canyon,redRock*step(0.05,canyon)));
stone*=grainy*clamp(0.52+0.95*cavity+0.34*(chip-0.5)+0.22*(streak-0.6),0.30,1.45)*nook*mix(0.8,nook,0.5);
float slope=max(rock,canyon*smoothstep(0.05,0.16,steep));
land=mix(land,stone,slope);
/* 沖蝕溝上段露出潮暗岩石，坡腳堆積淺色碎石。雪舌沿匯流方向向下延伸。 */
float chute=smoothstep(0.33,0.86,landA.z+0.27*(mid-0.55))*alpine*(1.-canyon);
float fan=chute*smoothstep(0.035,0.15,steep)*(1.-smoothstep(0.19,0.39,steep));
land=mix(land,gravel*vec3(0.92,0.98,1.08),fan*0.84);
land*=1.-chute*rock*0.26;
/* 瀑布兩旁被水花打濕的岩壁：顏色深、長青苔 */
float damp=smoothstep(1.05,1.75,landA.z+0.5*(mid-0.6)+0.3*(streak-0.6));
land=mix(land,land*vec3(0.40,0.44,0.40)+vec3(0.004,0.009,0.002)*smoothstep(0.5,0.9,rockN.y),damp);
float hollow=mountainLight.y;
float line=178.-46.*landA.y+(macro-0.6)*63.+(mid-0.6)*21.-hollow*56.+tn.z*20.-chute*36.;
float drift=smoothstep(line-27.,line+24.,vTpP.y)*(1.-canyon);
float snow=drift*(1.-smoothstep(0.21,0.49,1.-mix(tn.y,rockN.y,0.55)+0.34*(0.5-cavity)-0.32*hollow-0.12*chute));
vec3 ice=mix(vec3(0.49,0.61,0.75),vec3(0.88,0.91,0.94),clamp(0.74-hollow+0.3*(macro-0.5),0.,1.));
land=mix(land,ice*(0.86+0.2*fine),snow);
float lum=dot(land,vec3(0.3,0.6,0.1));
diffuseColor.rgb=mix(vec3(lum),land,0.84);
vec3 landN=normalize(mix(normalize(tn+soilN*(1.-snow)),rockN,slope*(1.-0.72*snow)));
slope=max(slope,snow);
float tpV=0.3;
`;
function terrainMaterial(){
  const m=TM({vertexColors:true,roughness:0.95});
  m.onBeforeCompile=sh=>{
    sh.uniforms.tpTex={value:TERR_TEX};sh.uniforms.stoneMap={value:STONE_TEX};sh.uniforms.reliefMap={value:RELIEF_TEX};sh.uniforms.lawnMap={value:LAWN.map};sh.uniforms.lawnFrom=LAWN.from;PHOTO.bind(sh);
    sh.vertexShader='attribute vec4 aLand;varying vec4 landA;varying vec3 vTpP,vTpN;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vTpP=(modelMatrix*vec4(transformed,1.)).xyz;vTpN=objectNormal;landA=aLand;`);
    sh.fragmentShader='varying vec4 landA;varying vec3 vTpP,vTpN;uniform sampler2D tpTex,stoneMap,lawnMap;uniform vec2 lawnFrom;\n'+RELIEF_GLSL+PHOTO.GLSL+sh.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+LAND_GLSL+LAWN_GLSL)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(landN,0.)).xyz);'+bumpCode(BUMP[0]));
    alpineLight.apply(sh,'vTpP');SITE_LIGHT.apply(sh,'vTpP','landN');
  };
  m.customProgramCacheKey=()=>'land';return m;
}
