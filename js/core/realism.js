/* 畫面的共用基礎：線性色彩、大氣透視、表面凹凸 */
'use strict';

/* 需要 WebGL2 與浮點數畫布；不支援的裝置在開始畫面說明原因並停止載入 */
/* FINE：正在建立細緻模型；建遠景用的簡單模型時會暫時關掉 */
if (!renderer.capabilities.isWebGL2 || !renderer.getContext().getExtension('EXT_color_buffer_float')) {
  cannotPlay('這個瀏覽器的 3D 功能太舊，缺少 WebGL 2，遊戲無法開始。請更新瀏覽器，或換一台電腦。');
  throw new Error('WebGL2 / EXT_color_buffer_float unavailable');
}
let FINE = true;

{
/* 天空映在物體上的柔光：真的天空雖然藍，眼睛會把它看成接近白色。夜裡維持原來的冷色 */
THREE.ShaderChunk.envmap_physical_pars_fragment=THREE.ShaderChunk.envmap_physical_pars_fragment.replace('return PI * envMapColor.rgb * envMapIntensity;','float skyL = dot(envMapColor.rgb, vec3(0.3, 0.6, 0.1)); return PI * mix(envMapColor.rgb, vec3(1.02, 1.0, 0.98) * skyL, 0.60 * smoothstep(0.03, 0.25, skyL)) * envMapIntensity;');
  const chunk = THREE.ShaderChunk;

  /* 程式裡的顏色都是用螢幕色（sRGB）挑的，先轉成線性再算光，明暗才會自然 */
  const TO_LINEAR = '\ndiffuseColor.rgb = pow(max(diffuseColor.rgb, 0.0), vec3(2.2));\n';
  chunk.color_fragment += TO_LINEAR;
  THREE.ShaderLib.sprite.fragmentShader = THREE.ShaderLib.sprite.fragmentShader
    .replace('#include <map_fragment>', '#include <map_fragment>' + TO_LINEAR);

  /* 極細的面可能沒有法線，正規化後會變成無效數值，在畫面上閃出白點：一律加上極小的朝上分量（用 if 判斷會慢 7%） */
  chunk.beginnormal_vertex += '\nobjectNormal.y += 1e-6;\n';

  /* 大氣透視：越遠越融入天色，朝太陽的方向會更亮。所有材質都經過這裡，順便擋掉無效的顏色，泛光才不會把它放大 */
  chunk.fog_fragment = `
gl_FragColor.rgb = min(max(gl_FragColor.rgb, 0.0), 6e4);
#ifdef USE_FOG
  float fogD = max(fogDepth - fogNear * 0.35, 0.0) / fogFar;
  float fogDensity=1.5;
  #ifdef ALPINE_FOG
    float altitude=cameraPosition.y-(vec4(vViewPosition,0.)*viewMatrix).y;
    fogDensity=mix(1.56,1.04,smoothstep(40.,245.,altitude));
  #endif
  float fogFactor = 1.0 - exp(-pow(fogD * fogDensity, 1.5));
  vec3 fogC = fogColor;
  #if defined(STANDARD) && NUM_DIR_LIGHTS > 0
    float fogS = pow(max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.0), 8.0);
    fogC += directionalLights[0].color * 0.05 * fogS;
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogC, fogFactor);
#endif`;

  renderer.shadowMap.autoUpdate = false; /* 由 postprocess.js 控制，每格只算一次陰影 */
  sun.shadow.mapSize.set(4096, 4096);
  const c = sun.shadow.camera;
  c.left = c.bottom = -120; c.right = c.top = 120;
  c.updateProjectionMatrix();
  // 日光的深度範圍近千公尺，原來的偏移會讓樹根與碎石的陰影離開地面。
  sun.shadow.normalBias = 0.055; sun.shadow.bias = -0.000115;

  const shadowPart = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat };
  const sunDepth = new THREE.DepthTexture(4096, 4096, THREE.UnsignedIntType, undefined, undefined, undefined, THREE.LinearFilter, THREE.LinearFilter);
  sunDepth.clone = () => sunDepth; /* 所有材質共用同一張，不要各複製一份 */
  sunDepth.needsUpdate = true; renderer.initTexture(sunDepth);
  {
    const gl = renderer.getContext(); renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(sunDepth).__webglTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); renderer.state.unbindTexture();
  }
  sun.shadow.map = new THREE.WebGLRenderTarget(4096, 4096, { ...shadowPart, depthTexture: sunDepth });
  for (const kind of ['standard', 'physical']) THREE.ShaderLib[kind].uniforms.sunDepth = { value: sunDepth };

  // 正交日光陰影。先估遮擋物距離，再依距離擴大取樣圓盤，保留接觸處的銳利邊緣。
  // 只替換本場景 4096 紋素的平行光，其餘光源仍走 Three.js 原本的濾波。
  const shadowHeader=chunk.shadowmap_pars_fragment.match(/float\s+getShadow\s*\([^)]*\)\s*\{/);
  if(shadowHeader)chunk.shadowmap_pars_fragment=chunk.shadowmap_pars_fragment.replace(
    shadowHeader[0],shadowHeader[0].replace('getShadow','fixedShadow'))+`
#ifdef USE_SHADOWMAP
  uniform highp sampler2DShadow sunDepth;
  ${shadowHeader[0]}
    vec3 loc=shadowCoord.xyz/shadowCoord.w;
    float edge=max(abs(loc.x-0.5),abs(loc.y-0.5));
    float visibility=1.0;
    if(shadowMapSize.x!=4096.0){
      visibility=fixedShadow(shadowMap,shadowMapSize,shadowBias,shadowRadius,shadowCoord);
    }else if(edge<0.5 && loc.z>0. && loc.z<1.){
      vec2 px=1./shadowMapSize;
      float refZ=loc.z+shadowBias;
      float gap=0.0, blockers=0.0;
      vec2 axis=vec2(1.,0.);
      for(int j=0;j<5;j++){
        float d=unpackRGBAToDepth(textureLod(shadowMap,loc.xy+axis*px*(0.4+float(j)*0.8),0.));
        gap+=min(0.044,max(0.,refZ-d));blockers+=step(d,refZ);
        axis=mat2(-0.73737,0.67549,-0.67549,-0.73737)*axis;
      }
      float radius=blockers>0.?clamp(1.25+gap/blockers*185.,1.25,5.8):2.6;
      {
        float sum=0.,n=12.;
        vec2 dir=vec2(0.86,0.51);
        for(int i=0;i<12;i++){
          sum+=textureLod(sunDepth,vec3(loc.xy+dir*sqrt((11.5-float(i))/12.)*radius*px,refZ),0.);
          dir=mat2(-0.73737,0.67549,-0.67549,-0.73737)*dir;
          // 從外圈往內取；最外四點都亮（或都暗）就不在影子邊緣，不必取滿。
          if(i==3&&((blockers<0.5&&sum>3.999)||(blockers>4.5&&sum<0.001))){n=4.;break;}
        }
        visibility=mix(sum/n,1.,smoothstep(0.44,0.5,edge));
      }
    }
    return visibility;
  }
#endif
`;
}

/* 草葉與樹葉是薄片：兩面用同一個法線，並讓背光面透一點光，才不會有一半發黑 */
/* CAM_FADE：第三人稱視角時，擋在鏡頭前的樹會淡出，不會遮住火車 */
const CAM_FADE = { value: 0 };
/* 風：x 時間、y 強度、zw 風向。草、樹、遠處的林子都用同一陣風，所以看得到風一路吹過去 */
const forestWind={value:new THREE.Vector4(0,0.7,0.86,0.51)};
const WIND_GLSL=`
uniform vec4 forestWind;
float windSeed(vec3 root){return fract(sin(dot(root.xz,vec2(12.9898,78.233)))*43758.5453);}
/* 陣風：一道道波前順著風向前進，前緣彎曲、強弱不一 */
float gustAt(vec2 p){
  float t=forestWind.x,a=dot(p,forestWind.zw)-t*7.5,b=dot(p,vec2(-forestWind.w,forestWind.z));
  float g=0.40+0.24*sin(a*0.105+1.5*sin(b*0.043+t*0.09))+0.20*sin(a*0.041+b*0.027+1.7*sin(b*0.019-t*0.05))
    +0.10*sin(a*0.31+b*0.17+2.1*sin(b*0.11));
  g=max(g,0.02)*forestWind.y;return g/(1.+0.38*g);
}
/* 世界座標的位移換回植株自己的座標 */
vec3 intoPlant(vec3 move,mat3 basis){return (move*basis)/max(vec3(0.0001),vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));}
/* 樹幹：根部不動，越高擺得越多，每棵樹的節奏不同 */
vec3 treeSway(vec3 root,float h){
  float own=windSeed(root)*6.2832,t=forestWind.x,k=h*h/(h+14.)*0.075;
  float lean=gustAt(root.xz)*1.15+0.20*forestWind.y*sin(t*1.25+own),side=0.16*forestWind.y*sin(t*0.93+own*1.7);
  return vec3(forestWind.z*lean-forestWind.w*side,-0.06*lean,forestWind.w*lean+forestWind.z*side)*k;
}\n`;
/* 樹：樹幹、枝條、葉子三層擺動疊在一起；low 是地面的蕨類與矮灌木。陰影圖用同一套位移 */
function windInBranches(material,depth,part='leaf'){
  const low=part==='low';
  for(const m of [material,depth]){
    const before=m.onBeforeCompile,key=m.customProgramCacheKey(),hide=m===material&&!low;
    m.onBeforeCompile=sh=>{
      before(sh);
      sh.uniforms.forestWind=forestWind;
      sh.vertexShader=WIND_GLSL+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        #ifdef USE_INSTANCING
        {
          vec3 leafP=(instanceMatrix*vec4(position,1.)).xyz,root=instanceMatrix[3].xyz,arm=leafP-root;
          mat3 basis=mat3(instanceMatrix);
          float t=forestWind.x,own=windSeed(root)*6.2832,gust=gustAt(leafP.xz);
          float reach=length(arm.xz),turn=atan(arm.z,arm.x);
          vec3 move=${low?'vec3(0.)':'treeSway(root,max(arm.y,0.))'};
          float flex=${low?'smoothstep(0.,0.8,position.y)*0.10':'smoothstep(0.10,2.6,reach)*0.25'};
          ${part==='trunk'?'flex*=smoothstep(0.34,0.8,position.y);':''}
          float bob=sin(t*1.9+own+turn*2.+arm.y*0.8);
          move+=(vec3(forestWind.z,-0.22,forestWind.w)*gust*0.9+vec3(-0.25*sin(turn),0.62,0.25*cos(turn))*bob*(0.12+0.55*gust))*flex;
          ${part==='trunk'?'':`float quiver=(0.25+gust)*${low?'0.010*smoothstep(0.1,0.6,position.y)':'0.026*smoothstep(0.05,0.9,reach)'};
          move+=vec3(sin(t*6.1+dot(leafP,vec3(4.1,2.3,3.7))),sin(t*7.7+dot(leafP,vec3(-3.1,3.9,2.9))),sin(t*5.3+dot(leafP,vec3(2.7,-3.3,4.7))))*quiver;`}
          transformed+=intoPlant(move,basis);
          ${hide?'transformed*=step(distance(root.xz,cameraPosition.xz),TREE_SWAP);':''}
        }
        #endif`).replace('TREE_SWAP',TREE_SWAP.toFixed(1));
    };
    m.customProgramCacheKey=()=>key+'_'+part;
  }
}
/* 超過這個距離的樹改用遠景影像（scenery/forest.js） */
const TREE_SWAP=135;
// 針葉很細，直接縮小會越遠越稀疏。自己產生每一級縮圖，並補回被平均掉的不透明度。
function crispTexture(canvas,cut){
  const W=canvas.width,H=canvas.height,limit=cut*255;
  let src=canvas.data||new Uint8Array(canvas.getContext('2d').getImageData(0,0,W,H).data.buffer),w=W,h=H;
  let R=0,G=0,B=0,A=0,solid=0;
  for(let i=0;i<src.length;i+=4){const a=src[i+3];if(!a)continue;R+=src[i]*a;G+=src[i+1]*a;B+=src[i+2]*a;A+=a;if(a>limit)solid++;}
  R/=A;G/=A;B/=A;solid/=W*H;
  for(let i=0;i<src.length;i+=4)if(!src[i+3]){src[i]=R;src[i+1]=G;src[i+2]=B;} /* 透明處填平均色，邊緣才不會發黑 */
  const mipmaps=[{data:src,width:w,height:h}];
  while(w>1||h>1){
    const n=Math.max(1,w>>1),m=Math.max(1,h>>1),dx=w>1?4:0,dy=h>1?w*4:0,out=new Uint8Array(n*m*4),count=new Uint32Array(256);
    for(let y=0,o=0;y<m;y++)for(let x=0,p=y*2*w*4;x<n;x++,o+=4,p+=8){
      const q=p+dx,u=p+dy,v=u+dx,i=src[p+3],j=src[q+3],k=src[u+3],l=src[v+3],a=i+j+k+l;
      if(a){out[o]=(src[p]*i+src[q]*j+src[u]*k+src[v]*l)/a;out[o+1]=(src[p+1]*i+src[q+1]*j+src[u+1]*k+src[v+1]*l)/a;out[o+2]=(src[p+2]*i+src[q+2]*j+src[u+2]*k+src[v+2]*l)/a;}
      else{out[o]=R;out[o+1]=G;out[o+2]=B;}
      out[o+3]=a/4;count[out[o+3]]++;
    }
    let need=solid*n*m,t=255;
    while(t>1&&(need-=count[t])>0)t--;
    const gain=Math.max(1,limit/t),shown=out.slice();
    for(let i=3;i<shown.length;i+=4)shown[i]=Math.min(255,shown[i]*gain);
    mipmaps.push({data:shown,width:n,height:m});
    src=out;w=n;h=m;
  }
  const t=new THREE.DataTexture(mipmaps[0].data,W,H,THREE.RGBAFormat);
  t.mipmaps=mipmaps;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.anisotropy=8;t.needsUpdate=true;return t;
}
function foliage(mat, fade) {
  
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    if (prev) prev(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ float fl = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(vec3(fl), diffuseColor.rgb, 0.82); }');
    /* 葉緣：把不透明度收成一個像素寬的邊，交給多重取樣，細針葉才不會閃爍或變薄 */
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `
#ifdef ALPHATEST
  diffuseColor.a = clamp((diffuseColor.a - ALPHATEST) / max(fwidth(diffuseColor.a), 0.002) + 0.5, 0.0, 1.0);
  if (diffuseColor.a < 0.05) discard;
#endif
/*fade*/`);
    if (fade) {
      sh.uniforms.camFade = CAM_FADE;
      sh.fragmentShader = 'uniform float camFade;\n' + sh.fragmentShader.replace('/*fade*/', `
  { float fz = smoothstep(camFade * 0.55, max(camFade,0.001), length(vViewPosition));
    float fn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (camFade > 0.0 && fz < fn * 0.98 + 0.01) discard; }`);
    }
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  {
    vec3 incoming=directionalLights[0].direction;
    float back=pow(max(dot(normalize(vViewPosition),-incoming),0.0),3.0);
    float facing=dot(normal,incoming);
    float clearSky=1.0;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vec3 sc=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
      float blocker=unpackRGBAToDepth(texture2D(directionalShadowMap[0],sc.xy));
      float inside=1.-smoothstep(0.46,0.5,max(abs(sc.x-.5),abs(sc.y-.5)));
      clearSky=mix(0.12,1.-smoothstep(0.00006,0.00086,sc.z-blocker),inside); /* 陰影圖以外的遠樹不知道有沒有被山擋住，透光只給一點點 */
    #endif
    float translucency=(0.036+0.46*back+0.28*max(-facing,0.))*(0.09+0.91*clearSky);
    reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.12,1.06,0.62)
      *directionalLights[0].color*translucency*RECIPROCAL_PI;
    reflectedLight.directSpecular*=0.45;
    reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.08,0.70)*directionalLights[0].color*RECIPROCAL_PI*0.13*smoothstep(-0.9,0.5,facing);reflectedLight.indirectDiffuse*=mix(1.30,1.50,clearSky); /* 光在枝葉之間來回反射，樹冠內側不會全黑 */
  }
#endif`);
  };
  mat.customProgramCacheKey = () => 'foliage' + (fade ? 'F' : '') + (prev ? prev.toString().length : 0);
  mat.needsUpdate = true;
  return mat;
}

/* 寫實版地表：三種尺度的紋理混合，避免看得出重複；陡坡改用岩石紋理 */
const TERRAIN_HQ = `
vec3 tn = normalize(vTpN); vec3 bw = pow(abs(tn), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
float slope = smoothstep(0.12, 0.42, 1.0 - abs(tn.y));
float macro = texture2D(tpTex, vTpP.xz * 0.0043).b;
float mid = texture2D(tpTex, vTpP.zx * 0.031).g;
float top = texture2D(tpTex, vTpP.xz * tpS).g * 0.45 + mid * 0.2 + texture2D(tpTex, vTpP.zx * tpS * 4.3).g * 0.35;
/* 岩石：大塊明暗 + 細碎顆粒 + 被扭曲過的淡淡岩層 */
vec2 sw = bw.x > bw.z ? vTpP.zy : vTpP.xy;
float warp = texture2D(tpTex, sw * 0.017).b;
float big = texture2D(tpTex, sw * vec2(0.021, 0.034) + warp * 0.11).b;
float med = texture2D(tpTex, sw * vec2(0.083, 0.061) + big * 0.06).b;
float fine = texture2D(tpTex, sw.yx * tpS * 1.9).g;
float layer = texture2D(tpTex, vec2(warp * 0.8, sw.y * 0.011 + warp * 0.22 + sw.x * 0.0021)).r;
float side = big * 0.38 + med * 0.30 + fine * 0.22 + layer * 0.18 - 0.05;
side = (side - 0.62) * 1.7 + 0.60;
float v = mix(top, side, slope);
// 赤色砂岩的水平沉積紋理，穿過山體的轉角仍是同一層。
float sandstone = smoothstep(0.075,0.23,diffuseColor.r-diffuseColor.g);
float elev = vTpP.y + vTpP.x*0.026 - vTpP.z*0.013 + (macro-0.6)*3.5 + (mid-0.6)*0.8;
float strata = texture2D(tpTex,vec2(0.37,elev*0.005)).g;
float seam = smoothstep(0.62,0.91,texture2D(tpTex,vec2(0.4,elev*0.026)).r);
float band = sandstone * (0.4+0.6*slope);
diffuseColor.rgb *= mix(vec3(1.0),vec3(0.91,0.77,0.63)*clamp(0.98+(strata-0.64)*1.7-seam*0.41,0.36,1.4),band);
v -= seam * band * 0.20;
// 和獨立岩塊共用同一組世界座標的裂隙與層理，略過鐵道路基。
if(tpS<0.3){
  vec3 p=vTpP*0.037;
  vec3 stone=texture2D(jointMap,p.zy).rgb*bw.x+texture2D(jointMap,p.xz).rgb*bw.y+
             texture2D(jointMap,p.xy).rgb*bw.z;
  float strataY=(elev-(macro-0.6)*3.5-(mid-0.6)*0.8+stone.g*0.63)*0.049;
  float ledge=texture2D(jointMap,vec2((vTpP.x+vTpP.z)*0.017,strataY)).b;
  v+=slope*(0.76*(stone.r-0.54)+0.55*(stone.g-0.5))+band*1.18*(ledge-0.58);
  v=max(v,0.13);
}
// 高處迎風的陡壁露出深色岩石，較平的坡面才蓄雪。
float alpine = (tpS<0.3?1.0:0.0)*smoothstep(106.0,172.0,vTpP.y+32.0*(macro-0.6))*(1.0-sandstone);
float ice = smoothstep(0.48,0.75,abs(tn.y)+(big-0.6)*0.84+(med-0.6)*0.45);
vec3 granite = vec3(0.122,0.128,0.137)*clamp(0.9+2.1*(big-0.58),0.35,1.6);
diffuseColor.rgb = mix(diffuseColor.rgb,mix(granite,vec3(0.82,0.86,0.91),ice),alpine);
float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.80);
diffuseColor.rgb *= (0.12 + 1.42 * v) * mix(0.55, 1.10, macro);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.45, 1.12, 0.72), smoothstep(0.58, 0.78, mid) * 0.55 * (1.0 - slope));`;

/* 地面的凹凸只取較大的起伏。細顆粒若也拿來推法線，近看會變成編織布的格紋 */
const GROUND_BUMP = 'float tpV = mix((texture2D(tpTex, vTpP.xz * tpS).g * 0.6 + mid * 0.4) * 0.3, v, slope * 0.8);';

/* 用紋理的明暗推出凹凸，讓平面在斜光下有立體感；遠處淡出避免閃爍 */
const bumpCode = strength => `
{
  vec3 bx = dFdx(-vViewPosition), by = dFdy(-vViewPosition);
  vec3 bu = cross(by, normal), bv = cross(normal, bx);
  float bd = dot(bx, bu);
  vec3 bg = sign(bd) * (dFdx(tpV) * bu + dFdy(tpV) * bv);
  float bf = ${strength.toFixed(3)} * exp(-length(vViewPosition) / 45.0);
  normal = normalize(abs(bd) * normal - bf * bg + normal * 1e-9);
}`;
const BUMP = [0.16, 0.035, 0.03, 0.05, 0.02]; /* 對應 TP_CODE 的五種模式，單位約為公尺 */
