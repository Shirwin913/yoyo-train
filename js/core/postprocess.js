/* 後製流程：HDR 畫布 → 環境遮蔽 → 泛光 → 色調映射。每格由 main.js 呼叫 renderFrame() */
'use strict';

const POST = (() => {
  const VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  quadScene.add(quad);
  const mat = (fs, uniforms) => new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: 'varying vec2 vU;\n' + fs, uniforms, depthTest: false, depthWrite: false, fog: false });
  const draw = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(quadScene, cam); };

  const HALF = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const main = new THREE.WebGLMultisampleRenderTarget(4, 4, { ...HALF, depthBuffer: true, stencilBuffer: false });
  main.samples = 4;
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const aoA = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const aoB = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const MIPS = 6, mips = [];
  for (let i = 0; i < MIPS; i++) mips.push(new THREE.WebGLRenderTarget(4, 4, HALF));

  const DEPTH = `
uniform sampler2D tDepth; uniform vec2 nf; uniform vec4 proj;
float viewZ(vec2 uv){ float z = textureLod(tDepth, uv, 0.0).x * 2.0 - 1.0; return 2.0 * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); }
vec3 viewPos(vec2 uv){ float z = viewZ(uv); return vec3((uv * 2.0 - 1.0) * proj.xy * z, -z); }`;
  const depthU = () => ({ tDepth: { value: main.depthTexture }, nf: { value: new THREE.Vector2() }, proj: { value: new THREE.Vector4() }, px: { value: new THREE.Vector2() } });

  /* 環境遮蔽：縫隙、牆角、車底會自然變暗 */
  const aoMat = mat(DEPTH + `
uniform vec2 px;
void main(){
  vec3 p = viewPos(vU);
  if (p.z < -220.0) { gl_FragColor = vec4(1.0); return; }
  vec3 r = viewPos(vU + vec2(px.x, 0.0)) - p, l = p - viewPos(vU - vec2(px.x, 0.0));
  vec3 u = viewPos(vU + vec2(0.0, px.y)) - p, d = p - viewPos(vU - vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float rnd = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
  float occ = 0.0;
  for (int i = 0; i < 14; i++) {
    float fi = float(i) + 0.5, a = rnd + fi * 2.39996, k = fi / 14.0;
    float R = mix(0.12, 1.9, k * k);
    vec2 o = vec2(cos(a), sin(a)) * R / (-p.z) / proj.xy * 0.5;
    o = clamp(o, vec2(-0.12), vec2(0.12));
    vec3 q = viewPos(vU + o) - p;
    float ql = length(q) + 0.0001;
    occ += max(dot(q / ql, n) - 0.12 - 0.002 * -p.z, 0.0) * (1.-smoothstep(0.6,2.6,ql));
  }
  float ao = clamp(1.0 - occ / 14.0 * 2.3, 0.0, 1.0);
  gl_FragColor = vec4(vec3(mix(ao, 1.0, smoothstep(90.0, 220.0, -p.z))), 1.0);
}`, depthU());
  const blurMat = mat(DEPTH + `
uniform sampler2D tAO; uniform vec2 px;
void main(){
  float z = viewZ(vU), s = 0.0, w = 0.0;
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
    vec2 uv = vU + (vec2(float(x), float(y)) + 0.5) * px;
    float k = exp(-abs(viewZ(uv) - z) * 6.0 / (1.0 + z * 0.08)) + 0.0001;
    s += texture2D(tAO, uv).r * k; w += k;
  }
  gl_FragColor = vec4(vec3(s / w), 1.0);
}`, { ...depthU(), tAO: { value: aoA.texture } });

  /* 泛光：只有比白色還亮的東西（太陽、車燈、金屬反光）會暈開 */
  const downMat = mat(`
uniform sampler2D tex; uniform vec2 px; uniform float first;
vec3 s(vec2 o){ return min(texture2D(tex, vU + o * px).rgb, vec3(24.0)); }
void main(){
  vec3 c = s(vec2(0.0)) * 0.25 + (s(vec2(-1.0,-1.0)) + s(vec2(1.0,-1.0)) + s(vec2(-1.0,1.0)) + s(vec2(1.0,1.0))) * 0.1875;
  if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(1.0, 3.2, l); }
  gl_FragColor = vec4(c, 1.0);
}`, { tex: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const upMat = mat(`
uniform sampler2D tex; uniform vec2 px;
void main(){
  vec3 c = texture2D(tex, vU).rgb * 4.0;
  c += (texture2D(tex, vU + vec2(px.x, 0.0)).rgb + texture2D(tex, vU - vec2(px.x, 0.0)).rgb + texture2D(tex, vU + vec2(0.0, px.y)).rgb + texture2D(tex, vU - vec2(0.0, px.y)).rgb) * 2.0;
  c += texture2D(tex, vU + px).rgb + texture2D(tex, vU - px).rgb + texture2D(tex, vU + vec2(px.x, -px.y)).rgb + texture2D(tex, vU + vec2(-px.x, px.y)).rgb;
  gl_FragColor = vec4(c / 16.0, 1.0);
}`, { tex: { value: null }, px: { value: new THREE.Vector2() } });
  upMat.blending = THREE.AdditiveBlending; upMat.transparent = true;

  // 在半解析度沿視線取樣日光陰影圖。樹梢與車頂會截斷穿霧的光束。
  const air = new THREE.WebGLRenderTarget(4, 4, HALF);
  const mistMat = mat(DEPTH + `
  #include <packing>
  uniform mat4 localToShadow;
  uniform sampler2D shadowTex;
  uniform vec3 lightVector;
  uniform float density;
  uniform vec3 upInView;
  uniform float heightAGL;
  uniform mat4 toWorld;
  uniform sampler2D heightMap;
  uniform highp sampler3D vapor;
  uniform vec4 mistParams;
  uniform float mapScale;
  // 在地表和視線之間累積霧量。深度緩衝是終點，前景不會被後方的霧蓋住。
  float valleyFog(vec3 dir,float len,float jitter){
    float reach=min(len,1150.);
    if(reach<42.||mistParams.x<=0.)return 0.;
    vec3 ray=mat3(toWorld)*dir;
    vec3 eye=toWorld[3].xyz;
    float optical=0.;
    float stride=(reach-36.)/16.;
    for(int j=0;j<16;j++){
      float dist=36.+(float(j)+jitter)*stride;
      vec3 pos=eye+ray*dist;
      if(pos.y>205.&&ray.y>=0.)break;
      vec2 uv=pos.xz*mapScale+0.5;
      if(max(abs(uv.x-0.5),abs(uv.y-0.5))>0.499)break;
      vec4 land=texture2D(heightMap,uv);
      float ground=max(mistParams.w,dot(land.rg,vec2(256.,1.))*(255./32.)-128.);
      float above=pos.y-ground;
      if(above>113.||above< -5.)continue;
      vec3 p=(pos-vec3(1.9,0.,0.76)*mistParams.y)*vec3(0.00115,0.0052,0.00115);
      float vaporNoise=texture(vapor,p).r+0.29*(texture(vapor,p.zxy*3.3).r-0.5);
      float ceiling=(16.+land.a*55.+mistParams.z*21.)*(0.70+0.64*vaporNoise);
      float humid=mix(0.13,1.,smoothstep(0.27,0.69,vaporNoise+mistParams.z*0.15));
      float layer=1.-smoothstep(ceiling*0.18,ceiling,above);
      float air=layer*humid*(1.-smoothstep(72.,194.,pos.y))*(0.12+land.a);
      optical+=air*smoothstep(40.,145.,dist);
    }
    return 1.-exp(-optical*stride*mistParams.x);
  }
  void main(){
    vec3 p=viewPos(vU);
    float rayLength=length(p);
    vec3 dir=p/rayLength;
    float travel=min(rayLength,105.0);
    vec3 start=localToShadow[3].xyz;
    vec3 delta=(localToShadow*vec4(dir*travel,0.0)).xyz;
    float rnd=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
    float lit=0.0;
    float rise=dot(upInView,dir)*travel;
    if(density>0.)for(int i=0;i<24;i++){
      float t=(float(i)+rnd)/24.0;
      vec3 s=start+delta*t;
      float depth=unpackRGBAToDepth(textureLod(shadowTex,s.xy,0.));
      vec2 edge=abs(s.xy-0.5);
      float valid=1.0-smoothstep(0.43,0.5,max(edge.x,edge.y));
      // 林下濕氣主要留在低處，遠處和樹梢上方的散射逐漸減弱。
      float altitude=heightAGL+rise*t;
      float moist=mix(1.12,0.23,smoothstep(1.,21.,altitude));
      float exposed=smoothstep(-0.00017,0.00014,depth-s.z);
      lit+=mix(0.26,exposed,valid)*exp(-t*travel*0.031)*moist;
    }
    float mu=max(dot(dir,lightVector),0.0);
    float phase=0.14+0.34*pow(mu,5.0)+0.87*pow(mu,36.0);
    // 合成時比較相同的相機深度，避免畫面邊緣出現漏光。
    gl_FragColor=vec4(lit*travel/24.0*density*phase,-p.z,valleyFog(dir,rayLength,rnd),1.);
  }`,{...depthU(),localToShadow:{value:new THREE.Matrix4()},shadowTex:{value:null},
    toWorld:{value:camera.matrixWorld},heightMap:{value:null},vapor:{value:null},
    mistParams:{value:new THREE.Vector4()},mapScale:{value:0},
    upInView:{value:new THREE.Vector3()},heightAGL:{value:0},
    lightVector:{value:new THREE.Vector3()},density:{value:0}});

  const outMat = mat(DEPTH + `
uniform sampler2D tex, tAO, tBloom; uniform float exposure, useAO, seed;
uniform sampler2D tAir;
uniform float focus, aperture, warmth, dusk, airOn, haze;
uniform vec3 sunlight, sunView, mistTint;
uniform vec2 px;
// 圓形光圈，只柔化主角後方很遠的背景，近處一律清楚。抑制遠側模糊取到近處的車身，保留細管與輪廓。
// 很亮的取樣點降低比重，燈火才不會散成一粒粒白點。
vec3 lens(float z){
  vec3 center=texture2D(tex,vU).rgb;
  float radius=aperture*clamp((1.0-focus/z-0.62)*2.6,0.0,0.95);
  if(radius<0.25||z>nf.y*0.97)return center; /* 天空不模糊，星星才會是一個點 */
  float weight=1.0/(1.0+dot(center,vec3(0.4)));
  vec3 total=center*weight;
  vec2 dir=vec2(1.0,0.0);
  for(int i=0;i<12;i++){
    dir=mat2(-0.73737,0.67549,-0.67549,-0.73737)*dir;
    vec2 uv=vU+dir*sqrt((float(i)+0.5)/12.)*radius*px;
    float other=viewZ(uv);
    float w=smoothstep(0.60,0.94,other/min(z,focus*1.6));
    vec3 s=textureLod(tex,uv,0.0).rgb;w/=1.0+dot(s,vec3(0.4));
    total+=s*w;weight+=w;
  }
  return total/weight;
}
vec2 atmosphere(float z){
  vec2 sum=vec2(0.);
  float weight=0.0;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 a=texture2D(tAir,vU+vec2(float(i),float(j))*px*2.0).rgb;
    float gap=abs(a.y-z)/max(1.5,z*0.035);
    float w=1.0/(1.0+gap*gap);
    sum+=a.xz*w;weight+=w;
  }
  return sum/max(weight,0.0001);
}
vec3 aces(vec3 v){
  v = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777) * v;
  v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602) * v, 0.0, 1.0);
}
void main(){
  float z=viewZ(vU);
  vec3 c = max(lens(z), 0.0);
  if (useAO > 0.5) { float a = texture2D(tAO, vU).r; a = mix(a, 1.0, 0.55 * smoothstep(0.25, 1.1, dot(c, vec3(0.3, 0.6, 0.1)) * exposure)); c *= mix(vec3(0.09, 0.075, 0.065), vec3(1.0), a); }
  // 遠處的薄霧：朝太陽的方向是金色，背光的方向是藍紫色，遠近才分得開。
  float toSun=pow(max(dot(normalize(viewPos(vU)),sunView)*0.5+0.5,0.0),3.0);
  vec3 gold=mix(vec3(0.30,0.29,0.40),vec3(1.05,0.60,0.27),toSun);
  float veil=haze*(1.0-exp(-max(z-14.,0.)*0.006))*(1.0-smoothstep(600.,2400.,z));
  c=mix(c,mix(mix(vec3(0.34,0.43,0.53),gold,warmth),vec3(0.052,0.097,0.19),dusk*(1.0-warmth)),veil);
  if(airOn>0.5){
    vec2 air=atmosphere(z);
    vec3 mist=mix(mistTint,gold,0.38*warmth*toSun);
    c=mix(c,mist,air.y*smoothstep(40.,100.,z));
    c+=air.x*sunlight;
  }
  c += texture2D(tBloom, vU).rgb * (0.033+0.026*warmth+0.023*dusk);
  vec2 q = vU - 0.5; c *= 1.0 - smoothstep(0.06,0.55,dot(q,q))*0.31;
  c = aces(c * exposure * 1.18);
  c = mix(c, c*c*(3.0-2.0*c), 0.28+0.10*warmth); /* 斜光時加深對比 */
  float luma=dot(c,vec3(0.2126,0.7152,0.0722));
  c=mix(vec3(luma),c,1.02);
  c*=mix(mix(vec3(0.985,1.00,1.02),vec3(0.90,1.02,1.09),dusk),mix(vec3(1.06,1.01,0.92),vec3(1.13,1.0,0.82),warmth),smoothstep(0.01,0.62,luma));
  c+=vec3(0.004,0.007,0.010)*(1.0-luma);
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`, { ...depthU(),tAir:{value:air.texture},airOn:{value:0},sunlight:{value:new THREE.Color()},sunView:{value:new THREE.Vector3()},
  focus:{value:1},aperture:{value:0},warmth:{value:0},dusk:{value:0},haze:{value:0},mistTint:{value:new THREE.Color()},
  tex: { value: main.texture }, tAO: { value: aoB.texture }, tBloom: { value: mips[0].texture }, exposure: { value: 1 }, useAO: { value: 1 }, seed: { value: 0 } });

  const size = new THREE.Vector2(); let softness = 1;
  const MAX_PIXELS = 3.7e6; /* 約 2560×1440；4K 螢幕會自動縮小畫布，避免太吃顯示卡 */
  function resize() {
    renderer.setPixelRatio(q.level === 0 ? Math.min(1, Math.sqrt(MAX_PIXELS / (innerWidth * innerHeight))) : Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (innerWidth * innerHeight))));
    renderer.getDrawingBufferSize(size);
    const w = Math.max(2, size.x), h = Math.max(2, size.y);
    main.setSize(w, h);
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    aoA.setSize(hw, hh); aoB.setSize(hw, hh);
    air.setSize(hw,hh);outMat.uniforms.px.value.set(1/w,1/h);
    mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    for (const m of [aoMat, blurMat]) m.uniforms.px.value.set(1 / hw, 1 / hh);
    WATER.resize(hw, hh); CLOUDS.resize(w, h);
  }

  /* 自動調節：連續幾秒跑不動就逐級關掉較重的效果（2 全開 → 1 關倒影 → 0 降解析度並關遮蔽） */
  const q = { level: MOBILE ? 1 : 2, t: 0, n: 0, last: 0 };
  function adapt(now) {
    const dt = now - q.last; q.last = now;
    if (dt > 250 || dt <= 0 || document.hidden || !document.hasFocus()) { /* 不在前景時瀏覽器會自己降速，不能當成跑不動 */ q.t = q.n = 0; return; }
    q.t += dt; q.n++;
    if (q.t < 4000) return;
    const avg = q.t / q.n; q.t = q.n = 0;
    if (avg > Math.max(30, paceMs() * 1.5) && q.level > 0) { q.level--; if (q.level === 0) resize(); }
  }

  function render() {
    adapt(performance.now());
    renderer.shadowMap.needsUpdate = sun.intensity > 0; /* 夜裡沒有日光，不必畫陰影 */
    WATER.renderReflection(q.level > 1); CLOUDS.update();
    renderer.setRenderTarget(main);
    renderer.render(scene, camera);

    const u=outMat.uniforms;
    u.nf.value.set(camera.near,camera.far);
    u.focus.value=Math.max(3,camera.position.distanceTo(loco.position)-2.6);
    const apertureScale=photoSite==='mountain'?0.08:photoFocus?0.16:photoSite==='bridge'?0.32:photoSite==='forest'?0.53:1;
    softness+=((photoStill?1:0)-softness)*0.12;if(softness<0.02&&!photoStill)softness=0;
    u.aperture.value=previewing?(q.level>0?3.15:1.75)*main.height/800*apertureScale*softness:0;
    u.warmth.value=golden;
    u.dusk.value=nightF;
    u.haze.value=(0.038+golden*0.085+nightF*0.09+0.08*rainAmt)*(1-camTun);
    u.airOn.value=0;
    const tv=Math.tan(camera.fov*Math.PI/360);u.proj.value.set(tv*camera.aspect,tv,0,0);
    u.sunView.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    const clearAir=dayF*(1-rainAmt)*(1-camTun);
    if(camTun<0.99){
      const a=mistMat.uniforms;
      a.heightMap.value=alpineLight.map;
      a.vapor.value=weatherVolume;
      a.mapScale.value=GROUND.seg/((GROUND.seg+1)*GROUND.size);
      const early=1-smooth(0.12,0.85,Math.abs(sunDir.y));
      a.mistParams.value.set((0.00135+early*0.0033+rainAmt*0.0042)*(1-camTun),elapsed,rainAmt,waterY);
      u.mistTint.value.copy(scene.fog.color).lerp(hemi.color,0.35).multiplyScalar(0.86);
      a.nf.value.copy(u.nf.value);
      const ty=Math.tan(camera.fov*Math.PI/360);
      a.proj.value.set(ty*camera.aspect,ty,0,0);
      a.lightVector.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
      a.upInView.value.set(0,1,0).transformDirection(camera.matrixWorldInverse);
      a.heightAGL.value=camera.position.y-loco.position.y;
      a.localToShadow.value.multiplyMatrices(sun.shadow.matrix,camera.matrixWorld);
      a.shadowTex.value=sun.shadow.map?.texture||null;
      const shafts=sun.shadow.map&&sun.intensity>0.12&&(previewing||q.level>0)&&(golden>0.04||clearAir>0.28);
      a.density.value=shafts?0.0032*clearAir+golden*0.017*(1-camTun):0;
      u.airOn.value=1;
      u.sunlight.value.copy(sun.color);
      draw(mistMat,air);
    }
    const useAO = q.level > 0;
    if (useAO) {
      const ty = Math.tan(camera.fov * Math.PI / 360);
      for (const m of [aoMat, blurMat]) { m.uniforms.nf.value.set(camera.near, camera.far); m.uniforms.proj.value.set(ty * camera.aspect, ty, 0, 0); }
      draw(aoMat, aoA); draw(blurMat, aoB);
    }
    let src = main;
    mips.forEach((m, i) => { downMat.uniforms.tex.value = src.texture; downMat.uniforms.px.value.set(1 / src.width, 1 / src.height); downMat.uniforms.first.value = i ? 0 : 1; draw(downMat, m); src = m; });
    const ac0 = renderer.autoClear; renderer.autoClear = false;
    for (let i = MIPS - 1; i > 0; i--) { upMat.uniforms.tex.value = mips[i].texture; upMat.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); draw(upMat, mips[i - 1]); }
    renderer.autoClear = ac0;
    outMat.uniforms.useAO.value = useAO ? 1 : 0;
    outMat.uniforms.seed.value = Math.random() * 100;
    draw(outMat, null);
  }
  addEventListener('resize', resize);
  return { render, resize, quality: q, set exposure(v) { outMat.uniforms.exposure.value = v; } };
})();

/* 著色器還沒編好就先不畫 */
function renderFrame() { if (!SHADERS.ready()) return; SITE_LIGHT.update(); POST.render(); }
