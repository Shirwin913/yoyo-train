/* 寫實畫質用的週期貼圖。換地圖時沿用，取樣位置不依賴攝影機。 */
'use strict';

/* 岩石的起伏：由大到小三層不規則的斷面，每一片朝向不同，像被敲開的岩石。
   STONE_TEX：紅＝高低，綠＝礦物顆粒，藍＝被侵蝕的層理。RELIEF_TEX：紅綠＝斜率，藍＝高低（半精度浮點，斜率平緩處才不會出現色階） */
const [STONE_TEX,RELIEF_TEX]=(()=>{
  const S=512,N=S*S,n1=tileNoise(S,5,5,569),n2=tileNoise(S,12,4,41),n3=tileNoise(S,31,3,588),bend=tileNoise(S,4,5,224),skew=tileNoise(S,6,5,917);
  const H=new Float32Array(N),grain=new Float32Array(N),ledge=new Float32Array(N),r=mulberry32(4921);
  /* 斷面：平面被切成大小不一的塊，每塊是一個傾斜的平面，相鄰兩塊之間有落差 */
  const facets=(nx,ny,wob,tilt,step,seed)=>{
    const rnd=mulberry32(seed),F=new Float32Array(N),c=Array.from({length:nx*ny},()=>[rnd(),rnd(),rnd()*0.5,rnd()-0.5,rnd()-0.5,rnd()]);
    for(let y=0,i=0;y<S;y++)for(let x=0;x<S;x++,i++){
      const u=x/S*nx+(bend[i]-0.5)*wob*2+(n2[i]-0.5)*wob,v=y/S*ny+(skew[i]-0.5)*wob*2+(n3[i]-0.5)*wob,iu=Math.floor(u),iv=Math.floor(v);let best=9,q=null,du=0,dv=0;
      for(let b=iv-1;b<=iv+1;b++)for(let a=iu-1;a<=iu+1;a++){
        const s=c[((b%ny)+ny)%ny*nx+((a%nx)+nx)%nx],x1=u-a-s[0],y1=v-b-s[1],d=x1*x1+y1*y1-s[2];
        if(d<best){best=d;q=s;du=x1;dv=y1;}
      }
      F[i]=(q[3]*du+q[4]*dv)*tilt+q[5]*step;
    }
    return F;
  };
  const f1=facets(5,3,0.55,1.7,0.42,31),f2=facets(11,8,0.6,1.6,0.40,77),f3=facets(27,21,0.7,1.5,0.4,5);
  for(let y=0,i=0;y<S;y++)for(let x=0;x<S;x++,i++){
    H[i]=0.06+0.34*n1[i]+0.42*f1[i]+0.24*f2[i]+0.115*f3[i]+0.10*n2[i]+0.06*n3[i];
    grain[i]=0.42*n3[i]+0.26*n2[i]+0.20*bend[i]+0.17*r()-0.03;
    const z=y/S*18+bend[i]*1.6+grain[i]*0.22;
    ledge[i]=0.57+0.11*Math.cos(z*6.283185)+0.21*(n1[i]-0.5)-0.32*Math.exp(-Math.abs(z-Math.round(z))*17);
  }
  const half=THREE.DataUtils.toHalfFloat,px=new Uint16Array(N*4),one=half(1),lim=v=>v*48/(1+Math.abs(v)*52); /* 斷面之間的落差只留一條淺邊，不要變成粗黑的裂縫 */
  for(let y=0,i=0;y<S;y++)for(let x=0;x<S;x++,i++){
    px[i*4]=half(lim(H[y*S+(x+1)%S]-H[y*S+(x+S-1)%S]));px[i*4+1]=half(lim(H[((y+1)%S)*S+x]-H[((y+S-1)%S)*S+x]));px[i*4+2]=half(H[i]);px[i*4+3]=one;
  }
  const t=new THREE.DataTexture(px,S,S,THREE.RGBAFormat,THREE.HalfFloatType);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;
  return [texFrom(S,H,grain,ledge),t];
})();
/* 三個方向投影取樣，g 累加世界座標的斜率，回傳高低 */
const RELIEF_GLSL=`uniform sampler2D reliefMap;
vec3 triWeights(vec3 n){vec3 w=pow(abs(n),vec3(4.));return w/(w.x+w.y+w.z);}
float reliefAt(vec3 p,vec3 w,inout vec3 g){
  vec3 a=texture2D(reliefMap,p.zy).rgb,b=texture2D(reliefMap,p.xz).rgb,c=texture2D(reliefMap,p.xy).rgb;
  g+=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z;
  return a.z*w.x+b.z*w.y+c.z*w.z;
}\n`;

// 三軸投影讓節理穿過岩塊轉角。上表面積苔，乾燥的砂岩保留暖紅與赭色。
function stoneMaterial(scale){
  const mat=keep(TM({roughness:0.92,envMapIntensity:0.36}));
  mat.customProgramCacheKey=()=>'weathered-stone';
  mat.onBeforeCompile=sh=>{
    sh.uniforms.rockMap={value:STONE_TEX};sh.uniforms.reliefMap={value:RELIEF_TEX};
    sh.uniforms.stoneScale={value:scale};
    sh.uniforms.dampness=wetSteel;PHOTO.bind(sh);
    const vary='varying vec3 stoneP,stoneN; varying float stoneY;\n';
    sh.vertexShader=vary+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      stoneY=position.y;
      stoneP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      stoneN=normalize(mat3(modelMatrix)*transpose(inverse(mat3(instanceMatrix)))*normal);
    `);
    sh.fragmentShader=vary+`
      uniform sampler2D rockMap;
      uniform float stoneScale,dampness;
      ${RELIEF_GLSL}${PHOTO.GLSL}
      float grainAt(vec3 p,vec3 w){return texture2D(rockMap,p.zy).g*w.x+texture2D(rockMap,p.xz).g*w.y+texture2D(rockMap,p.xy).g*w.z;}
    `+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 sn=normalize(stoneN);
      vec3 weights=triWeights(sn),sp=stoneP*stoneScale,g1=vec3(0.),g2=vec3(0.);
      float big=reliefAt(sp,weights,g1),small=reliefAt(sp*4.7+0.4,weights,g2);
      vec2 cuts=vec2(big,grainAt(sp,weights)),chip=vec2(small,grainAt(sp*4.7,weights));
      vec3 g3=vec3(0.),px=dFdx(stoneP),py=dFdy(stoneP);vec4 photo=rockPhoto(stoneP,px,py,weights,0.31,1.,g3);if(length(vViewPosition)>70.)photo=mix(photo,rockPhoto(stoneP,px,py,weights,0.041,0.8,g3),0.6);
      g1=g1*0.8+g2*0.25-g3*0.62;g1-=dot(g1,sn)*sn;vec3 stoneNormal=normalize(sn-g1);
      float redRock=smoothstep(0.05,0.19,diffuseColor.r-diffuseColor.g);
      float layer=texture2D(rockMap,vec2((stoneP.x+stoneP.z)*0.017,
        (stoneP.y+stoneP.x*0.026-stoneP.z*0.013+cuts.g*0.63)*0.049)).b;
      float moss=(1.-redRock)*smoothstep(0.47,0.67,cuts.g*0.8+chip.g*0.2+sn.y*0.13);
      float grain=(cuts.g-0.5)*1.7+(chip.g-0.5)*1.2;
      float crevice=smoothstep(0.10,0.62,cuts.r)*(0.35+0.65*smoothstep(0.10,0.55,chip.r));
      diffuseColor.rgb*=photo.rgb*(0.75+0.5*photo.a)*(vec3(1.0,0.98,0.96)+vec3(0.12,0.04,-0.10)*grain);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.086,0.105,0.042)*(0.65+chip.g),moss*0.83);
      diffuseColor.rgb*=max(0.21,0.55+0.48*crevice+grain*0.41+(layer-0.52)*(0.45+redRock*1.46));
      diffuseColor.rgb*=(0.55+0.45*smoothstep(-0.18,0.56,stoneY))*(1.-dampness*0.30);
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(0.90+0.1*grain-dampness*(0.4-0.29*moss),0.4,1.);
    `).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(stoneNormal,0.)).xyz);');
  };
  return mat;
}
const boulderMat=stoneMaterial(0.27);
const cliffMat=stoneMaterial(0.037);

// 烤漆貼圖的三個通道分別控制褪色、鏽蝕顆粒及刮痕。一次產生，所有車輛共用。
function finishTexture(){
  const S=512,r=mulberry32(528),wash=tileNoise(S,7,6,28),pit=tileNoise(S,49,4,336);
  const scratch=new Float32Array(S*S);
  for(let i=0;i<pit.length;i++)pit[i]=0.68*pit[i]+0.32*r();
  for(let i=0;i<540;i++){
    let x=r()*S,y=r()*S;
    const a=(r()-0.5)*(r()<0.66?0.48:5.2),len=3+62*r()**4;
    const dx=Math.cos(a),dy=Math.sin(a),pressure=0.23+r()*0.77;
    for(let j=0;j<len;j++){
      const p=((Math.floor(y)+S)%S)*S+(Math.floor(x)+S)%S;
      scratch[p]=Math.max(scratch[p],pressure*Math.sin(Math.PI*j/len)*(0.65+0.35*r()));
      x+=dx;y+=dy+(r()-0.5)*0.44;
    }
  }
  return texFrom(S,wash,pit,scratch);
}
const FINISH_TEX=finishTexture();

function agedFinish(base,engine){
  const mat=wear(keep(base.clone())),original=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>'aged-'+mat.type;
  mat.onBeforeCompile=sh=>{
    original(sh);
    sh.uniforms.finishMap={value:FINISH_TEX};
    sh.uniforms.engine={value:engine?1:0};
    sh.fragmentShader='uniform sampler2D finishMap; uniform float engine;\n'+sh.fragmentShader
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        // 用零件局部座標取樣，避免鏡頭移動時紋路滑過車身。
        vec2 panel=vec2(vLp.z+0.91*vLp.x,vLp.y+0.26*vLp.x);
        vec3 coat=texture2D(finishMap,panel*0.38).rgb;
        vec3 fine=texture2D(finishMap,panel*1.55).rgb;
        float pores=fine.g-0.5;
        float bloom=(coat.r-0.5)*0.75+(coat.g-0.5)*0.58+pores*0.3;
        float runoff=texture2D(finishMap,vec2(vLp.z+vLp.x*0.83,vLp.y*0.057)
           +vec2(fine.r*0.004,0.)).g;
        float drip=smoothstep(0.51,0.72,runoff+pores*0.16);
        float y=vLp.y,z=vLp.z;
        float barrel=engine*smoothstep(1.75,2.05,y)*(1.-smoothstep(3.70,3.82,y))
          *smoothstep(-2.,-1.83,z)*(1.-smoothstep(4.86,4.96,z));
        float bandDist=min(min(abs(z+1.85),abs(z+0.36)),min(abs(z-1.35),min(abs(z-3.10),abs(z-4.88))));
        float seam=barrel*exp(-abs(bandDist-0.061)*23.);
        float chimney=engine*smoothstep(4.76,5.05,z)*smoothstep(2.87,4.75,y);
        float ash=clamp(chimney*0.73+barrel*smoothstep(3.08,3.77,y+bloom*0.39)*0.65+
          engine*smoothstep(5.94,6.1,z)*smoothstep(1.6,2.22,y)*0.24,0.,0.86);
        float trim=1.-smoothstep(0.012,0.07,min(abs(y-1.59),abs(y-1.38)));
        float lower=1.-smoothstep(0.86,1.95,y+0.32*bloom);
        float brass=smoothstep(0.04,0.27,diffuseColor.r-diffuseColor.b)
                   *smoothstep(0.045,0.19,diffuseColor.g)*metalnessFactor;
        // 走道下緣鉚釘、緩衝樑螺栓的間距與 train-hq.js 一致。
        float front=step(6.2,z);
        float row=mix((z+2.25)/0.32,(vLp.x+1.36)/0.17,front);
        float rivetD=abs(fract(row+0.5+0.068*pores)-0.5);
        float fromBolt=mix(1.48,1.44,front)-y;
        float line=engine*step(-0.5,row)*step(row,mix(25.5,16.5,front))
                  *smoothstep(-0.03,0.,fromBolt)*(1.-smoothstep(0.02,0.17+0.32*bloom,fromBolt));
        float rust=line*(1.-smoothstep(0.01,0.20,rivetD));
        float stain=clamp(0.50*seam+0.19*drip+ash*(0.48+0.51*coat.r)+0.15*lower+
                          0.55*rust,0.,0.82);
        float chipped=smoothstep(0.78,0.97,coat.g+pores*0.44+bloom*0.18+
            trim*0.12+seam*0.14+lower*0.10);
        float oxide=clamp(chipped*(0.32+0.62*lower+seam*0.34)+0.36*seam*drip+0.54*rust,0.,1.);
        float cut=coat.b*(0.45+trim+0.55*lower);
        float abrasion=clamp(cut+chipped*0.62,0.,0.8);
        diffuseColor.rgb*=clamp(1.+bloom*0.72-stain,0.2,1.38);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.21,0.145,0.093),lower*(0.11+0.17*coat.r));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.235,0.205,0.17),abrasion*0.75);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(0.14,0.048,0.017),vec3(0.054,0.123,0.095),brass),oxide);
        metalnessFactor=mix(metalnessFactor,0.76,abrasion)*(1.-0.8*oxide-0.16*ash);
        roughnessFactor=clamp(roughnessFactor+bloom*0.34+stain*0.25+oxide*0.24-0.16*cut-0.21*wetSteel*drip,0.13,0.93);
        float tpV=coat.r*0.38+coat.g*0.13+fine.g*0.19-0.26*cut-0.25*chipped;
      `).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>'+bumpCode(0.005));
  };
  return mat;
}
const enginePaint=agedFinish(trainPaint,true),engineMetal=agedFinish(trainMetal,true);
const coachPaint=agedFinish(trainPaint,false),coachMetal=agedFinish(trainMetal,false);
for(const m of [enginePaint,engineMetal,coachPaint,coachMetal])mirrors(m,0.75);
