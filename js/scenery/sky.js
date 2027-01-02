/* 天空、環境反射、星空 */
'use strict';

// 可平鋪的三維密度場。雲和谷霧共用，天空、倒影與環境光在相同位置取樣。
const weatherVolume=(()=>{
  const size=96,count=size**3,field=new Float32Array(count),rng=mulberry32(74565);
  let weight=0;
  for(let n=4,amp=1;n<=64;n*=2,amp*=0.55){
    const grid=Float32Array.from({length:n**3},rng);
    /* 每一格落在哪兩個格點之間、比重多少，三個方向都一樣 */
    const lo=new Uint8Array(size),hi=new Uint8Array(size),mix=new Float64Array(size);
    for(let i=0;i<size;i++){const p=i*n/size,k=Math.floor(p),t=p-k;lo[i]=k;hi[i]=(k+1)&(n-1);mix[i]=t*t*(3-2*t);}
    let at=0;
    for(let k=0;k<size;k++)for(let j=0;j<size;j++){
      const fz=mix[k],fy=mix[j],a=n*(lo[j]+n*lo[k]),b=n*(hi[j]+n*lo[k]),c=n*(lo[j]+n*hi[k]),d=n*(hi[j]+n*hi[k]);
      for(let i=0;i<size;i++){
        const x=lo[i],X=hi[i],fx=mix[i];
        const near=lerp(lerp(grid[a+x],grid[a+X],fx),lerp(grid[b+x],grid[b+X],fx),fy);
        const far=lerp(lerp(grid[c+x],grid[c+X],fx),lerp(grid[d+x],grid[d+X],fx),fy);
        field[at++]+=amp*lerp(near,far,fz);
      }
    }
    weight+=amp;
  }
  const voxels=new Uint8Array(count);for(let i=0;i<count;i++)voxels[i]=clamp((field[i]/weight-0.5)*420+128,0,255);
  const texture=new THREE.DataTexture3D(voxels,size,size,size);
  texture.format=THREE.RedFormat;texture.unpackAlignment=1;
  texture.wrapS=texture.wrapT=texture.wrapR=THREE.RepeatWrapping;
  texture.magFilter=texture.minFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
})();
const skyGroup=new THREE.Group();scene.add(skyGroup);
const skyMat=new THREE.ShaderMaterial({
  uniforms:{top:{value:new THREE.Color()},bottom:{value:new THREE.Color()},sunDir:{value:new THREE.Vector3(0,1,0)},
    sunCol:{value:new THREE.Color()},moonVis:{value:0},haze:{value:0},t:{value:0},rain:{value:0},
    volume:{value:weatherVolume},eye:{value:camera.position},samples:{value:24},cloudMap:{value:null},cloudView:{value:new THREE.Matrix4()},cloudDot:{value:new THREE.Vector2()},ready:{value:0}},
  vertexShader:`varying vec3 vP;
    void main(){
      vP=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;
    }`,
  side:THREE.BackSide,depthWrite:false,fog:false,
  fragmentShader:`
uniform vec3 top,bottom,sunCol,sunDir,eye;
uniform float moonVis,haze,t,rain,samples,ready;
uniform sampler2D cloudMap;uniform mat4 cloudView;uniform vec2 cloudDot;
uniform highp sampler3D volume;
varying vec3 vP;
float weather(vec3 p){return texture(volume,p).r;}
// 在天球方向上分布星點，先畫入天光，之後由同一條視線上的雲遮蔽。
vec3 starlight(vec3 dir,float pixel){
  vec3 p=dir*128.,cell=floor(p);
  vec3 seed=fract(cell*vec3(0.1031,0.1030,0.0973));
  seed+=dot(seed,seed.yzx+33.33);
  vec3 rnd=fract((seed.xxy+seed.yxx)*seed.zyx);
  float mag=fract(dot(rnd,vec3(17.18,8.35,15.91)));
  float r=length(fract(p)-0.22-0.56*rnd);
  float size=clamp(0.041+0.46*pixel,0.06,0.16);
  float sparkle=exp(-r*r/(size*size))*smoothstep(0.68,1.,mag);
  vec3 tint=mix(vec3(0.62,0.79,1.),vec3(1.,0.82,0.61),rnd.z);
  return tint*0.78*sparkle*smoothstep(0.06,0.4,dir.y);
}
// 底部較平，上方逐漸收成積雲塔。第二個尺度侵蝕邊緣，形成零碎雲絮。
float cloud(vec3 p){
  float h=(p.y-920.)/680.;
  float cap=smoothstep(0.20,1.,h)*0.24+0.30*(1.-smoothstep(0.,0.16,h));
  vec3 uv=p*vec3(0.000207,0.00029,0.000207);
  float body=weather(uv);
  float wisps=weather(uv.zxy*4.27+vec3(0.17,-t*0.00073,0.));
  float curl=weather(uv.yzx*12.6+vec3(wisps*0.073,-0.26,0.));
  float shape=body+0.43*(wisps-0.50)+0.19*(curl-0.50);
  return smoothstep(0.556,0.728,shape-cap+rain*0.295)
    *smoothstep(0.,0.09,h)*(1.-smoothstep(0.75,1.,h));
}
// 從雲底到雲頂積分透光率，向太陽另取兩個樣本估算自遮蔽。rgb 是雲的亮度，a 是還看得到多少天空。
vec4 cumulus(vec3 ray,float h,float forwardSun,float noon,float low){
  float dy=max(h,0.092),stride=680./(samples*dy);
  float jitter=0.32+0.36*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  vec3 pos=eye-vec3(5.3,0.,2.1)*t+ray*((920.-eye.y)/dy+stride*jitter);
  vec3 stepV=ray*stride;
  vec3 lightDir=normalize(vec3(sunDir.x,max(sunDir.y,0.095),sunDir.z));
  vec3 ambient=mix(vec3(0.008,0.014,0.032),vec3(0.34,0.42,0.55),noon)*(1.-0.58*rain);
  vec3 light=mix(sunCol,vec3(1.48,0.61,0.28)*noon,low*0.56)*(1.-0.7*rain);
  float visibility=1.;
  vec3 scatter=vec3(0.);
  for(int i=0;i<24;i++){
    if(float(i)>=samples||visibility<0.012)break;
    float rho=cloud(pos);
    if(rho>0.001){
      float depth=cloud(pos+lightDir*85.)*1.42+cloud(pos+lightDir*235.)*1.87;
      float trans=exp(-depth);
      float puff=1.-exp(-rho*stride*0.007);
      float up=smoothstep(950.,1460.,pos.y);
      float rim=pow(forwardSun,14.)*1.4*(1.-rho);
      vec3 lit=ambient*(0.67+0.56*up)+light*(0.055+trans*(0.76+rim)+0.22*up);
      scatter+=visibility*puff*lit;
      visibility*=1.-puff;
    }
    pos+=stepV;
  }
  return vec4(scatter,visibility);
}
void main(){
  vec3 ray=normalize(vP);
  float h=max(ray.y,0.),mu=dot(ray,sunDir),forwardSun=max(mu,0.);
  float noon=smoothstep(-0.12,0.3,sunDir.y);
  float low=(1.-smoothstep(0.02,0.43,abs(sunDir.y)))*(1.-rain);
  #ifdef ONLY_CLOUD
  gl_FragColor=h>0.05?cumulus(ray,h,forwardSun,noon,low):vec4(0.,0.,0.,1.);
  #else
  vec3 horizon=pow(bottom,vec3(2.2)),zenith=pow(top,vec3(2.2));
  // 天際暖帶集中在日落方向，背日面保留較冷的暮色。
  float facing=0.5+0.5*mu;
  vec3 belt=mix(horizon,vec3(0.32,0.30,0.47)*noon,low*(1.-facing)*0.76);
  vec3 sky=mix(belt,zenith,1.-exp(-h*4.6));
  sky+=noon*(1.-rain)*vec3(0.012,0.042,0.093)*(1.+mu*mu)*exp(-h*1.8);
  float aureole=0.026/pow(max(0.012,1.02-mu),1.12);
  sky+=sunCol*(aureole*(0.63+haze)+0.073*pow(forwardSun,6.)+1.95*pow(forwardSun,900.));
  float solar=1.-smoothstep(0.006,0.0085,length(ray-sunDir));
  float lunar=1.-smoothstep(0.009,0.011,length(ray+sunDir));
  float pixel=128.*length(dFdy(ray));
  if(moonVis>0.001)sky+=starlight(ray,pixel)*moonVis*(1.-rain)*(1.-lunar);
  sky+=sunCol*solar*18.+moonVis*vec3(0.71,0.83,1.)*(lunar*1.45+0.092*pow(max(-mu,0.),85.));
  if(h>0.008){
    vec3 wind=vec3(5.3,0.,2.1)*t;
    // 高空卷雲受較快的高層風拉長。
    vec3 high=eye+ray*(4300./(h+0.065))-wind*2.25;
    vec2 flow=mat2(0.79,-0.61,0.61,0.79)*high.xz*0.000072;
    vec3 cirrus=vec3(flow*vec2(0.7,1.75),0.62);
    cirrus.y+=0.30*weather(vec3(flow*1.6,0.8))+0.055*weather(vec3(flow*5.3,0.2));
    float plume=weather(cirrus)+0.35*(weather(cirrus*4.9)-0.5);
    vec3 thin=vec3(0.65,0.71,0.83)*noon+sunCol*0.32;
    sky=mix(sky,thin,0.24*smoothstep(0.53,0.83,plume)*smoothstep(0.01,0.22,h)*(1.-rain));
    vec4 puffs;
    if(ready>0.5){
      vec4 p=cloudView*vec4(ray,0.);vec2 q=p.xy/p.w*0.5+0.5,e=cloudDot; // 取四點平均，抹掉取樣的顆粒
      puffs=0.25*(texture2D(cloudMap,q+e)+texture2D(cloudMap,q-e)+texture2D(cloudMap,q+vec2(e.x,-e.y))+texture2D(cloudMap,q+vec2(-e.x,e.y)));
    }
    else puffs=cumulus(ray,h,forwardSun,noon,low);
    sky=mix(sky,sky*puffs.a+puffs.rgb,smoothstep(0.075,0.25,h)*(1.-0.23*exp(-h*3.)*(1.-moonVis)));
    // 雨幕遮住遠處雲底，讓水平線附近的天色漸變到山間霧色。
    sky=mix(sky,horizon,rain*0.88*exp(-h*h*6.5));
  }
  if(ray.y<0.)sky=mix(horizon,horizon*0.45,smoothstep(0.,0.3,-ray.y));
  gl_FragColor=vec4(sky,1.);
  #include <encodings_fragment>
  #endif
}`});
// 在不透明地景之後畫天空，讓深度測試略過被山擋住的取樣。
const skyMesh=new THREE.Mesh(new THREE.SphereGeometry(2600,32,16),skyMat);
skyMesh.renderOrder=900;skyGroup.add(skyMesh);
/* 雲又大又軟，不必每個像素、每一格都重算：畫在一半大小、四周多留一圈的畫布上，三格更新一次。
   天空照視線的方向去查，所以鏡頭轉動時雲不會跟著滑動；轉得太快、天色變了就馬上更新 */
const CLOUDS=(()=>{
  const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});
  const mat=new THREE.ShaderMaterial({uniforms:skyMat.uniforms,vertexShader:skyMat.vertexShader,fragmentShader:skyMat.fragmentShader,defines:{ONLY_CLOUD:1},side:THREE.BackSide,depthTest:false,depthWrite:false,fog:false});
  const dome=new THREE.Mesh(skyMesh.geometry,mat),set=new THREE.Scene(),cam=new THREE.PerspectiveCamera(),was={n:0,tod:-1,rain:-1,fov:0};dome.frustumCulled=false;set.add(dome);
  const U=skyMat.uniforms;U.cloudMap.value=rt.texture;
  /* 倒影和環境光沒有這張圖可查，直接算，取樣少一點 */
  skyMesh.onBeforeRender=(r,s,view)=>{U.ready.value=view===camera?1:0;U.samples.value=12;skyMat.uniformsNeedUpdate=true;};
  function update(){
    if(was.n-->0&&cam.quaternion.angleTo(camera.quaternion)<0.03&&was.fov===camera.fov&&Math.abs(tod-was.tod)<0.002&&Math.abs(rainAmt-was.rain)<0.05)return;
    was.n=2;was.tod=tod;was.rain=rainAmt;was.fov=camera.fov;U.samples.value=16;U.ready.value=0;
    const y=Math.tan(camera.fov*Math.PI/360)*1.1+0.04,x=y*camera.aspect;cam.fov=Math.atan(y)*360/Math.PI;cam.aspect=x/y;cam.near=1;cam.far=5000;cam.updateProjectionMatrix();
    cam.quaternion.copy(camera.quaternion);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();U.cloudView.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    renderer.setRenderTarget(rt);renderer.render(set,cam);
  }
  return {update,resize:(w,h)=>{rt.setSize(Math.ceil(w*0.55),Math.ceil(h*0.55));U.cloudDot.value.set(1/rt.width,1/rt.height);was.n=0;}};
})();
const pmrem=new THREE.PMREMGenerator(renderer);const envScene=new THREE.Scene();envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50,32,16),skyMat));const envGround=new THREE.Mesh(new THREE.CircleGeometry(48,24).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x3a4530}));envGround.position.y=-3;envScene.add(envGround);
let envRT=null,envT=99,envTod=-1,envRain=-1;function updEnv(dt){envT+=dt;if(envT<4&&Math.abs(tod-envTod)<0.01&&Math.abs(rainAmt-envRain)<0.1)return;envT=0;envTod=tod;envRain=rainAmt;skyMat.uniforms.ready.value=0;skyMat.uniforms.samples.value=24;skyMat.uniformsNeedUpdate=true;const rt=pmrem.fromScene(envScene,0.02,0.1,100);if(envRT)envRT.dispose();envRT=rt;scene.environment=rt.texture;}
