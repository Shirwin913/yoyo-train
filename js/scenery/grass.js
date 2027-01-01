/* 草地：近處是一根根的草葉，稍遠是成叢的草影，都跟著攝影機移動並隨陣風起伏 */
'use strict';

/* 草葉模型。每根草分成幾節往外彎，根部深、尖端淡，少數已經枯黃 */
const GRASS_COL={root:new THREE.Color(0x2c401d),mid:new THREE.Color(0x537032),tip:new THREE.Color(0x92a45c),straw:new THREE.Color(0xb39c62)};
function grassBlades(o){
  const P=[],C=[],N=[],T=[],r=mulberry32(o.seed),c=new THREE.Color(),U=o.short?[0,0.55,1]:[0,0.38,0.74,1],last=U.length-1;
  for(let k=0;k<o.n;k++){
    const a=r()*6.283,rad=Math.sqrt(r())*o.spread,ox=Math.cos(a)*rad,oz=Math.sin(a)*rad;
    const face=r()*6.283,ca=Math.cos(face),sa=Math.sin(face),h=o.h*(0.55+0.75*r()),w=o.w*(0.75+0.5*r());
    const out=a+(r()-0.5)*2.4,lean=h*(o.lean*(0.35+r())),lx=Math.cos(out)*lean,lz=Math.sin(out)*lean;
    const dry=r()<o.dry?0.55+0.45*r():0.12*r(),tone=0.82+0.34*r();
    const ring=U.map((u,i)=>{const e=w*(1-u*u*0.85)*(i===last?0:1),b=u*u,y=h*(u-0.22*b*o.lean*2);return [[ox-ca*e+lx*b,y,oz-sa*e+lz*b],[ox+ca*e+lx*b,y,oz+sa*e+lz*b]];});
    const put=(i,s)=>{
      const v=ring[i][s],u=U[i],e=i===last?0:w*(1-u*u*0.85)*(s?1:-1);P.push(...v);T.push(ca*e,sa*e,o.keep?Math.max(0,(k+1-o.keep)/(o.n-o.keep)):0);
      c.copy(GRASS_COL.root).lerp(GRASS_COL.mid,Math.min(1,u*1.9)).lerp(GRASS_COL.tip,Math.max(0,u-0.45)*1.5).lerp(GRASS_COL.straw,dry*(0.3+0.7*u)).multiplyScalar(tone*(0.62+0.38*Math.min(1,u*2.2)));
      C.push(c.r,c.g,c.b);
      /* 草尖比根部更向外傾。保留向上的分量，避免兩側法線翻轉形成黑白條紋 */
      N.push(lx*1.6/o.h-sa*0.34,0.92-0.42*u,lz*1.6/o.h+ca*0.34);
    };
    for(let i=0;i<last-1;i++)for(const [j,s] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]])put(i+j,s);
    put(last-1,0);put(last-1,1);put(last,0);
    if(o.seeds&&k%o.seeds===0){ /* 草穗 */
      const t=ring[last][0];for(let j=0;j<7;j++){const y=t[1]-0.03+j*0.026,s=j%2?1:-1;for(const q of [[0,0,0],[s*0.022*ca,0.02,s*0.022*sa],[lx*0.04,0.055,lz*0.04]]){P.push(t[0]+q[0]+lx*0.05*j,y+q[1],t[2]+q[2]+lz*0.05*j);c.copy(GRASS_COL.straw).multiplyScalar(0.8+0.3*r());C.push(c.r,c.g,c.b);N.push(q[0]*8,0.8,q[2]*8);}}
    }
  }
  return {P,C,N,T};
}
function bladeGeo({P,C,N}){
  const g=new THREE.BufferGeometry();
  for(const [name,data] of [['position',P],['color',C],['normal',N]])g.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
  g.userData.keep=true;return g;
}
/* 一叢 66 根。拉遠時一根根收起來，留下的 BLADE_KEEP 根變寬補上，所以遠處只需要很少的三角形 */
const BLADE_KEEP=26,GRASS_GEO=(()=>{
  const q=grassBlades({n:66,keep:BLADE_KEEP,seed:7,h:0.35,w:0.0112,spread:0.80,lean:0.6,dry:0.12,short:true}),each=q.P.length/66;
  return [66,BLADE_KEEP].map(n=>{const g=bladeGeo({P:q.P.slice(0,each*n),C:q.C.slice(0,each*n),N:q.N.slice(0,each*n)});g.setAttribute('thin',new THREE.Float32BufferAttribute(q.T.slice(0,each*n),3));return g;});
})();

/* 草地裡的其他植物。每一種長在自己的一片一片裡，所以走幾十公尺看到的草地就不一樣 */
function herb(seed,blades){
  const q=blades?grassBlades(Object.assign({seed},blades)):{P:[],C:[],N:[]},r=mulberry32(seed+5),c=new THREE.Color();
  const tri=(a,b,d,col,k)=>{c.set(col);if(k)c.multiplyScalar(k);for(const v of [a,b,d]){q.P.push(...v);q.C.push(c.r,c.g,c.b);q.N.push(0,1,0);}};
  const stem=(x,z,X,Y,Z,w,col)=>{tri([x-w,0,z],[x+w,0,z],[X,Y,Z],col);tri([x,0,z-w],[x,0,z+w],[X,Y,Z],col,0.85);};
  /* 一圈花瓣：u 是花瓣長，lift 是往上翹的程度 */
  const disc=(X,Y,Z,n,u,wide,lift,cols)=>{for(let i=0;i<n;i++){const a=i/n*6.283+X*9,x=Math.cos(a),z=Math.sin(a),e=u*wide,m=u*0.62,h=Y+u*lift;tri([X,Y,Z],[X+x*m-z*e,Y+u*lift*0.7,Z+z*m+x*e],[X+x*u,h,Z+z*u],cols[i%cols.length]);tri([X,Y,Z],[X+x*u,h,Z+z*u],[X+x*m+z*e,Y+u*lift*0.7,Z+z*m-x*e],cols[i%cols.length],0.92);}};
  const bead=(X,Y,Z,u,col)=>{const T=[X,Y+u,Z];for(let i=0;i<5;i++){const a=i*1.2566,b=a+1.2566,p=[X+Math.cos(a)*u,Y,Z+Math.sin(a)*u],s=[X+Math.cos(b)*u,Y,Z+Math.sin(b)*u];tri(p,s,T,col);tri(p,s,[X,Y-u*0.8,Z],col,0.72);}};
  const leaf=(x,y,z,a,l,w,up,col,k)=>{const ca=Math.cos(a),sa=Math.sin(a),t=[x+ca*l,y+l*up,z+sa*l],m=[x+ca*l*0.5,y+l*up*0.75,z+sa*l*0.5],p=[m[0]-sa*w,m[1],m[2]+ca*w],s=[m[0]+sa*w,m[1],m[2]-ca*w];tri([x,y,z],p,t,col,k);tri([x,y,z],t,s,col,(k||1)*0.86);};
  const spots=(n,R,f)=>{for(let i=0;i<n;i++){const a=r()*6.283,d=Math.sqrt(r())*R;f(Math.cos(a)*d,Math.sin(a)*d,i);}};
  return {q,r,stem,disc,bead,leaf,spots,done:()=>bladeGeo(q)};
}
const FLORA=[
  /* 抽穗的高草 */
  {per:3,cell:19,key:51,at:[0.46,0.68],lush:0.30,geo:bladeGeo(grassBlades({n:15,seed:61,h:0.62,w:0.0085,spread:0.34,lean:0.38,dry:0.42,seeds:3})),tone:r=>_gc.setRGB(1.18-0.1*r,1.0+0.05*r,0.86+0.24*r),size:[0.8,0.55]},
  /* 三葉草：貼著地面的一片，開白色或粉色的小圓花 */
  {per:2,cell:11,key:52,at:[0.52,0.66],lawn:0.35,geo:(()=>{const h=herb(71);h.spots(46,0.5,(x,z)=>{const y=0.05+0.08*h.r(),a=h.r()*6.28,k=0.8+0.4*h.r();for(let j=0;j<3;j++)h.leaf(x,y,z,a+j*2.094,0.05,0.022,0.22,0x4f7c37,k);});h.spots(7,0.45,(x,z,i)=>{h.stem(x,z,x,0.15,z,0.004,0x567c3c);h.bead(x,0.16,z,0.021,i%3?0xe9e4d6:0xd9a7b4);});return h.done();})(),tone:r=>_gc.setRGB(0.92+0.16*r,0.96+0.1*r,0.92),size:[0.95,0.6]},
  /* 雛菊 */
  {per:1,cell:13,key:53,at:[0.55,0.70],lawn:0.22,geo:(()=>{const h=herb(83,{n:12,h:0.24,w:0.009,spread:0.4,lean:0.6,dry:0});h.spots(11,0.46,(x,z)=>{const y=0.16+0.17*h.r(),X=x+(h.r()-0.5)*0.08,Z=z+(h.r()-0.5)*0.08;h.stem(x,z,X,y,Z,0.004,0x5a8040);h.disc(X,y,Z,9,0.037,0.26,0.08,[0xf4f1e6,0xe9e6da]);h.bead(X,y+0.004,Z,0.011,0xe0ab2c);});return h.done();})(),tone:r=>_gc.setRGB(0.95+0.08*r,0.95+0.08*r,0.95),size:[0.9,0.5]},
  /* 虞美人 */
  {per:1,cell:17,key:54,at:[0.60,0.74],lush:0.25,geo:(()=>{const h=herb(97,{n:10,h:0.42,w:0.009,spread:0.36,lean:0.45,dry:0.1});h.spots(8,0.44,(x,z,i)=>{const y=0.36+0.26*h.r(),X=x+(h.r()-0.5)*0.14,Z=z+(h.r()-0.5)*0.14;h.stem(x,z,X,y,Z,0.004,0x5d7a44);if(i<6){h.disc(X,y,Z,5,0.058,0.62,0.55,[0xc93a22,0xb42e1c]);h.bead(X,y+0.008,Z,0.013,0x211a1c);}else h.bead(X,y,Z,0.018,0x708450);});return h.done();})(),tone:r=>_gc.setRGB(0.94+0.12*r,0.9+0.2*r,0.95),size:[0.85,0.45]},
  /* 矢車菊與藍色的穗狀花 */
  {per:1,cell:15,key:55,at:[0.59,0.73],lush:0.25,geo:(()=>{const h=herb(103,{n:12,h:0.40,w:0.0085,spread:0.36,lean:0.4,dry:0});h.spots(5,0.42,(x,z)=>{const y=0.34+0.2*h.r();h.stem(x,z,x+0.04,y,z,0.004,0x64845a);h.disc(x+0.04,y,z,8,0.036,0.3,0.5,[0x4a62b8,0x6a7fd0]);h.bead(x+0.04,y+0.004,z,0.011,0x3a2f6a);});h.spots(4,0.4,(x,z)=>{const y=0.30+0.12*h.r();h.stem(x,z,x,y+0.3,z,0.005,0x5c7a4a);for(let j=0;j<13;j++){const a=j*2.4,l=0.034*(1-j/16),Y=y+j*0.022;h.leaf(x,Y,z,a,l+0.012,0.012,0.5,j%3?0x7a5fae:0x9a7cc4);}});return h.done();})(),tone:r=>_gc.setRGB(0.92+0.18*r,0.95,0.95+0.1*r),size:[0.85,0.45]},
  /* 毛茛 */
  {per:1,cell:12,key:56,at:[0.57,0.71],lush:0.42,geo:(()=>{const h=herb(109,{n:14,h:0.34,w:0.0095,spread:0.4,lean:0.5,dry:0});h.spots(14,0.48,(x,z)=>{const y=0.26+0.2*h.r(),X=x+(h.r()-0.5)*0.1;h.stem(x,z,X,y,z,0.0035,0x5d8a40);h.disc(X,y,z,5,0.026,0.5,0.45,[0xe6bd24,0xd8aa1c]);});return h.done();})(),tone:r=>_gc.setRGB(0.95+0.08*r,0.95+0.06*r,0.9),size:[0.85,0.5]},
  /* 車前草、蒲公英這類寬葉的矮草 */
  {per:2,cell:7,key:57,at:[0.50,0.64],geo:(()=>{const h=herb(127);for(let k=0;k<4;k++){const X=(h.r()-0.5)*0.7,Z=(h.r()-0.5)*0.7,a0=h.r()*6;for(let i=0;i<9;i++)h.leaf(X,0.01,Z,a0+i*0.698,0.13+0.09*h.r(),0.028,0.25+0.4*h.r(),0x4c7434,0.8+0.35*h.r());
    if(k<2){h.stem(X,Z,X,0.22,Z,0.004,0x80904e);h.disc(X,0.22,Z,11,0.024,0.2,0.3,[0xe2b01e]);}else if(k===2){h.stem(X,Z,X,0.27,Z,0.004,0x8a8c60);for(let j=0;j<16;j++){const v=1-2*(j+0.5)/16,u=Math.sqrt(1-v*v),b=j*2.4;h.leaf(X,0.285,Z,b,0.034*u+0.004,0.004,v*1.2/(u+0.12),0xd9d8cc);}}}return h.done();})(),tone:r=>_gc.setRGB(0.9+0.25*r,0.95+0.1*r,0.85),size:[0.85,0.6]}
];
/* 高草叢與蘆葦：散布在路邊與水岸 */
const TALL_GEO=bladeGeo(grassBlades({n:26,seed:31,h:0.5,w:0.0075,spread:0.17,lean:0.5,dry:0.22,seeds:4}));

/* 讓草隨風彎下。彎的是整根草，所以草尖會同時往前、往下；被風壓低的草面會變亮。flat 是拉遠時只變矮、不縮小；
   dense 是上面那種一根根的草，THIN 是從幾公尺開始變少、到幾公尺只剩 BLADE_KEEP 根 */
const THIN=[18,42];
function blowGrass(mat,fade,stiff,flat,dense){
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.onBeforeCompile=sh=>{
    before(sh);sh.uniforms.forestWind=forestWind;
    sh.vertexShader=WIND_GLSL+(dense?'attribute vec3 thin;\n':'')+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
      {
        mat3 basis=mat3(instanceMatrix);vec3 root=instanceMatrix[3].xyz;
        ${dense?`float few=smoothstep(${THIN[0].toFixed(1)},${THIN[1].toFixed(1)},distance(root.xz,cameraPosition.xz));transformed.xz+=thin.xy*few*0.9;
        if(thin.z>0.)transformed*=1.-smoothstep(0.,0.1,few*1.12-(1.-thin.z));`:''}
        vec3 up=basis*vec3(0.,transformed.y,0.);
        vec3 gw=root+basis*transformed;
        float away=distance(root.xz,cameraPosition.xz),gust=gustAt(gw.xz),high=length(up);
        float own=windSeed(root)*6.2832;
        float bend=(gust*1.35+0.15*forestWind.y*sin(forestWind.x*(4.3+own*0.25)+own+gw.x*1.7+gw.z*2.3))*smoothstep(0.,0.48,transformed.y)*${stiff.toFixed(2)};
        vec3 move=vec3(forestWind.z*sin(bend),cos(bend)-1.,forestWind.w*sin(bend))*high;
        transformed+=intoPlant(move,basis);
        transformed${flat?'.y':''}*=1.-smoothstep(${fade[0].toFixed(1)},${fade[1].toFixed(1)},${flat?'distance(gw.xz,cameraPosition.xz)':'away+own*2.'});
        #ifdef USE_COLOR
        vColor.rgb*=1.+(gust-0.32)*0.42*smoothstep(0.05,0.4,transformed.y);
        #endif
      }
      #endif`);
  };
  mat.customProgramCacheKey=()=>key+'_blow'+fade+stiff+(dense?'T':'');mat.userData.gone=fade[1]+2;return mat; /* gone：超過這個距離就整塊不畫 */
}
const bladeMat=()=>keep(new STD({vertexColors:true,side:THREE.DoubleSide,roughness:0.9,envMapIntensity:0.5}));
const grassMat=blowGrass(foliage(bladeMat()),[50,74],1),denseMat=blowGrass(foliage(bladeMat()),[50,74],1,false,true),tuftMat=blowGrass(foliage(bladeMat()),[120,170],0.75);

/* 稍遠的草：一叢叢畫在貼圖上的草影，從近處草葉的邊緣接到一百多公尺外 */
const swardMat=(()=>{
  const c=document.createElement('canvas'),W=c.width=1024,H=c.height=256,g=c.getContext('2d'),r=mulberry32(2207),col=new THREE.Color();
  g.lineCap='round';
  for(let i=0;i<1500;i++){
    const near=i/1500,q=0.06+0.88*r(),x=W*0.5*(i%2+q),h=H*(0.25+0.67*Math.pow(r(),1.5))*(1-0.8*Math.pow(Math.abs(q-0.5)*2,2)),l=(r()-0.5)*h*0.75;
    const gr=g.createLinearGradient(0,H,0,H-h),dry=r()<0.14?0.8:0.1*r(),v=0.62+0.42*near;
    for(const [u,a,b,k] of [[0,'root','root',0],[0.45,'root','mid',1],[1,'mid','tip',0.85]]){col.copy(GRASS_COL[a]).lerp(GRASS_COL[b],k).lerp(GRASS_COL.straw,dry*u).multiplyScalar(v);gr.addColorStop(u,col.getStyle());}
    g.strokeStyle=gr;g.lineWidth=2.6+1.8*r();g.beginPath();g.moveTo(x,H);g.quadraticCurveTo(x+l*0.2,H-h*0.6,x+l,H-h);g.stroke();
  }
  const m=keep(new STD({map:crispTexture(c,0.4),alphaTest:0.4,side:THREE.DoubleSide,roughness:0.95,envMapIntensity:0.4}));
  m.alphaToCoverage=true;foliage(m);
  const before=m.onBeforeCompile;
  m.onBeforeCompile=sh=>{
    before(sh);sh.uniforms.forestWind=forestWind;
    sh.vertexShader=WIND_GLSL+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
      {
        vec3 root=instanceMatrix[3].xyz;float away=distance(root.xz,cameraPosition.xz),gust=gustAt(root.xz),own=windSeed(root);
        mat3 basis=mat3(instanceMatrix);
        vec3 move=vec3(forestWind.z,-0.35,forestWind.w)*gust*0.30*position.y*length(basis[1]);
        transformed+=intoPlant(move,basis);
        transformed*=smoothstep(38.,60.,away+own*10.)*(1.-smoothstep(118.,160.,away+own*20.))
          *(1.-smoothstep(0.16,0.34,dot(normalize(cameraPosition-root),normalize(basis[1])))); /* 從高處往下看時，直立的草影會變成一條條，所以收起來 */
        #ifdef USE_INSTANCING_COLOR
        vColor.rgb*=1.+(gust-0.32)*0.30*position.y;
        #endif
      }
      #endif`);
  };
  m.customProgramCacheKey=()=>'sward';return m;
})();
const SWARD_GEO=(()=>{
  const p=[],n=[],u=[];
  /* 四片較窄的草影錯開放置，不會排成一塊塊的草皮 */
  [[0.2,-0.9,0.5],[1.5,0.8,0.9],[2.5,0.6,-0.8],[0.9,-0.6,-0.9]].forEach(([a,ox,oz],k)=>{const x=Math.cos(a)*0.85,z=Math.sin(a)*0.85;
    for(const [s,v] of [[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]]){p.push(ox+x*s,v,oz+z*s);n.push(0,1,0);u.push((k%2+(s+1)/2)/2,1-v);}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.userData.keep=true;return g;
})();

const _gc=new THREE.Color();
const gh=(x,z,k)=>{let h=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(k+1,2246822519);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
/* 平滑的大塊變化，c 是一塊的大小（公尺） */
function patch(x,z,c,k){const X=x/c,Z=z/c,i=Math.floor(X),j=Math.floor(Z),u=smooth(0,1,X-i),v=smooth(0,1,Z-j);return lerp(lerp(gh(i,j,k),gh(i+1,j,k),u),lerp(gh(i,j+1,k),gh(i+1,j+1,k),u),v);}
/* 草的長勢：哪裡高而翠綠、哪裡矮而乾黃 */
const lushness=(x,z)=>0.62*patch(x,z,23,41)+0.38*patch(x,z,7.5,42);
function grassTint(lush,r,kin){
  if(BIO>0.5)return _gc.setRGB(1.62+0.2*r,1.12+0.1*r,0.86+0.14*r); /* 沙地上曬乾的草 */
  _gc.setRGB(1.34-0.40*lush+r*0.14,1.14-0.14*lush+r*0.06,0.80+0.12*lush+r*0.12);
  /* 不同草種：有的偏藍綠，有的帶紅褐 */
  if(kin>0.56){const k=smooth(0.56,0.74,kin);_gc.r*=1-0.20*k;_gc.b*=1+0.16*k;}else if(kin<0.42){const k=smooth(0.42,0.26,kin);_gc.r*=1+0.13*k;_gc.g*=1-0.09*k;}
  if(NORD>0.5)_gc.multiplyScalar(0.94);
  return _gc;
}
/* 跟著攝影機走的草地。cs 是一格的大小（公尺），8×8 格是一塊，鏡頭四周各留 R 塊；走遠了的那塊搬到前面重新種。
   kinds 是種在上面的東西，per 是一格最多幾株；near 是 THIN 以內改用的細緻模型 */
const TILE=8,GR={
  fine:{cs:1.2,R:8,kinds:[{geo:GRASS_GEO[1],near:GRASS_GEO[0],mat:denseMat,per:2}],fill:fillFine},
  far:{cs:3.3,R:6,kinds:[{geo:SWARD_GEO,mat:swardMat,per:2}],fill:fillFar},
  flora:{cs:2.4,R:4,kinds:FLORA.map(f=>({geo:f.geo,mat:grassMat,per:f.per})),fill:fillFlora},meshes:[]};
const GRASS=[GR.fine,GR.far,GR.flora]; /* 草皮在 lawn.js 加進來 */
/* 換地圖：每一塊都要重新種。模型只在第一次建立 */
function resetGrass(){
  for(const G of GRASS){
    if(!G.tiles){
      const n=G.n=2*G.R+1,make=(geo,mat,most)=>{const m=new THREE.InstancedMesh(geo,mat,most);m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(most*3),3).setUsage(THREE.DynamicDrawUsage);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.receiveShadow=true;m.count=0;m.visible=false;scene.add(m);GR.meshes.push(m);return m;};
      for(const k of G.kinds){const each=TILE*TILE*k.per;k.mesh=[make(k.geo,k.mat,n*n*each)];if(k.near)k.mesh.push(make(k.near,k.mat,121*each));}
      G.tiles=Array.from({length:n*n},()=>({ball:new THREE.Sphere(),lo:0,hi:0,n:G.kinds.map(()=>0),m:G.kinds.map(k=>new Float32Array(TILE*TILE*k.per*16)),c:G.kinds.map(k=>new Float32Array(TILE*TILE*k.per*3))}));
      /* 由近到遠，靠近鏡頭的先種 */
      G.around=[];for(let i=-G.R;i<=G.R;i++)for(let j=-G.R;j<=G.R;j++)G.around.push([i,j]);G.around.sort((a,b)=>a[0]**2+a[1]**2-b[0]**2-b[1]**2);
    }
    for(const t of G.tiles){t.x=t.z=1e9;t.n.fill(0);}G.pending=true;G.shown=NaN;
  }
}
let sod=null; /* 正在種的那一塊 */
function sprout(f){const n=sod.n[f]++;dummy.matrix.toArray(sod.m[f],n*16);_gc.toArray(sod.c[f],n*3);const y=dummy.matrix.elements[13];sod.lo=Math.min(sod.lo,y);sod.hi=Math.max(sod.hi,y);}
function grassOk(x,z,h){if((NT_d<3.3&&TUD[NT_i]<2)||onPortal()||h<waterY+0.6||RIV>0.55||onTrackbed(x,z)||h>150-MTN*40||paved(x,z)||townSpot(x,z)&1||onRoad(x,z,0.3)||onWest(x,z,-1))return false;
  for(const cr of crossings)if(onCrossingRoad(cr,x,z,0.25))return false;
  for(const f of fields){const dx=x-f.cx,dz=z-f.cz;if(dx*dx+dz*dz>f.r*f.r*1.3)continue;const ca=Math.cos(f.ang),sa=Math.sin(f.ang);if(Math.abs(dx*ca+dz*sa)<f.hw+1.5&&Math.abs(-dx*sa+dz*ca)<f.hd+1.5)return false;}return true;}
function fillFine(wx,wz){const cs=GR.fine.cs;
  for(let k=0;k<2;k++){const x=(wx+gh(wx,wz,k*3+1))*cs,z=(wz+gh(wx,wz,k*3+2))*cs,h=terrainH(x,z);
    if(onLawn(x,z)||!grassOk(x,z,h)||(BIO>0.5&&gh(wx,wz,k+9)>0.34*smooth(0.36,0.66,patch(x,z,8,47)))||groundSteep(x,z)>0.155+0.07*gh(wx,wz,k+13)+(TUD[NT_i]>-24&&NT_d<27?0.12:0))continue;
    const r=gh(wx,wz,k+5),lush=lushness(x,z),sc=0.85+r*0.5,cut=turf(x,z);
    dummy.position.set(x,groundY(x,z)-0.03,z);dummy.rotation.set(0,r*6.28,0);dummy.scale.set(sc,sc*lerp((0.55+1.05*lush)*(0.85+gh(wx,wz,k+7)*0.4),0.40+0.12*r,cut),sc);dummy.updateMatrix();
    grassTint(lerp(lush,0.72,cut*0.8),r,patch(x,z,9,43));sprout(0);}}
/* 修剪過的程度：小鎮的草坪剪得短，道碴旁邊也長不高 */
const turf=(x,z)=>Math.max(smooth(0.3,0.55,TOWN),TUD[NT_i]>0?0:0.75*smooth(5.6,3.8,NT_d));
function fillFlora(wx,wz){const cs=GR.flora.cs;
  for(let f=0;f<FLORA.length;f++){const F=FLORA[f];
    for(let k=0;k<F.per;k++){const x=(wx+gh(wx,wz,F.key*7+k*3))*cs,z=(wz+gh(wx,wz,F.key*7+k*3+1))*cs,r=gh(wx,wz,F.key*7+k*3+2),p=smooth(F.at[0],F.at[1],patch(x,z,F.cell,F.key));
      if(p<0.02||r>p||onLawn(x,z))continue;const h=terrainH(x,z);
      if(h>118||BIO>0.35||NT_d<4||!grassOk(x,z,h)||groundSteep(x,z)>0.15||(F.lush&&lushness(x,z)<F.lush))continue;
      const cut=turf(x,z);if(cut>0.5&&(!F.lawn||gh(wx,wz,F.key+k)>F.lawn))continue;
      const g=gh(wx,wz,F.key*7+k*3+5),sc=(F.size[0]+F.size[1]*g)*(cut>0.5?0.72:1);
      dummy.position.set(x,groundY(x,z)-0.02,z);dummy.rotation.set(0,g*6.28,0);dummy.scale.set(sc,sc*(0.85+0.3*r/p),sc);dummy.updateMatrix();F.tone(g);sprout(f);}}}
function fillFar(wx,wz){const cs=GR.far.cs;
  for(let k=0;k<2;k++){const x=(wx+gh(wx,wz,k*3+21))*cs,z=(wz+gh(wx,wz,k*3+22))*cs,h=terrainH(x,z);
    if(onLawn(x,z)||BIO>0.4||NT_d<4.6||!grassOk(x,z,h)||groundSteep(x,z)>(TUD[NT_i]>-24&&NT_d<27?0.3:0.16))continue;
    const r=gh(wx,wz,k+25),lush=lushness(x,z);
    dummy.position.set(x,groundY(x,z)-0.05,z);dummy.quaternion.setFromUnitVectors(_up,groundNormal(x,z,_v3g)).multiply(_q.setFromAxisAngle(_up,r*6.28));dummy.scale.set(0.9+0.4*r,(0.30+0.36*lush)*(1-0.62*turf(x,z)),0.9+0.4*r);dummy.updateMatrix();
    grassTint(lush,r,patch(x,z,9,43)).multiplyScalar(0.80);sprout(0);}}
const _up=new THREE.Vector3(0,1,0),_v3g=new THREE.Vector3();
const _seen=[];
function updGrass(){if(!GR.fine.tiles||!TP)return;const c=camera.position;
  for(const G of GRASS){
    const {n,tiles}=G,s=G.cs*TILE,cx=Math.floor(c.x/s),cz=Math.floor(c.z/s);
    if(cx!==G.cx||cz!==G.cz||G.pending){
      /* 換過位置的塊重新種。平常一格畫面種三塊；剛載入或跳到別處時一次多種一些 */
      let late=0;for(const [i,j] of G.around)if(tiles[mod(cx+i,n)*n+mod(cz+j,n)].x!==cx+i||tiles[mod(cx+i,n)*n+mod(cz+j,n)].z!==cz+j)late++;let left=late>3*n?(G===GR.fine?34:14):3;G.pending=late>left;G.cx=cx;G.cz=cz;
      for(const [i,j] of G.around){
        const x=cx+i,z=cz+j,t=tiles[mod(x,n)*n+mod(z,n)];if(t.x===x&&t.z===z)continue;if(!left--)break;
        t.x=x;t.z=z;t.n.fill(0);t.lo=1e9;t.hi=-1e9;sod=t;for(let a=0;a<TILE;a++)for(let b=0;b<TILE;b++)G.fill(x*TILE+a,z*TILE+b);G.shown=NaN;
        t.ball.center.set((x+0.5)*s,(t.lo+t.hi)/2,(z+0.5)*s);t.ball.radius=Math.hypot(s*0.7072+1,(t.hi-t.lo)/2)+1;
      }
    }
    /* 看得到的塊由近到遠排好；和上一格一樣就不必重傳 */
    _seen.length=0;let key=0;for(const [i,j] of G.around){const k=mod(cx+i,n)*n+mod(cz+j,n),t=tiles[k];if(t.lo>t.hi||t.x===1e9||!VIEW.intersectsSphere(t.ball))continue;t.fine=Math.hypot(t.ball.center.x-c.x,t.ball.center.z-c.z)<THIN[1]+s*0.7072;_seen.push(t);key=(key*31+k*2+t.fine)%1e9;}
    if(key===G.shown)continue;G.shown=key;
    G.kinds.forEach((k,f)=>{const at=k.mesh.map(()=>0);
      for(const t of _seen){const w=k.near&&t.fine?1:0,m=k.mesh[w],e=t.n[f],q=at[w];if(!e||q+e>m.instanceMatrix.count)continue;m.instanceMatrix.array.set(t.m[f].subarray(0,e*16),q*16);m.instanceColor.array.set(t.c[f].subarray(0,e*3),q*3);at[w]+=e;}
      k.mesh.forEach((m,w)=>{const e=m.count=at[w];m.visible=e>0;if(!e)return;for(const a of [m.instanceMatrix,m.instanceColor]){a.updateRange.offset=0;a.updateRange.count=e*a.itemSize;a.needsUpdate=true;}});});
  }
}
const mod=(a,n)=>((a%n)+n)%n;
