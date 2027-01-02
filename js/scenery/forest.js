/* 遠處的樹：把近景的樹模型拍成顏色圖與法線圖，再以朝向鏡頭的影像種滿山坡。
   135 公尺內換成立體的樹，兩者是同一個模型，所以交接時看不太出來 */
'use strict';

/* 影像格的編號；同一種樹有兩個角度的，就隨機挑一個 */
const TREE_SHOTS=[['spruce',0],['spruce',1.9],['pine',0],['pine',1.6],['broad',0.6],['autumn',2.4],['birch',0.9],['bush',0]];
const SHOTS_OF={};TREE_SHOTS.forEach(([k],i)=>(SHOTS_OF[k]=SHOTS_OF[k]||[]).push(i));

function shootTrees(){
  const W=256,H=512,COLS=4,SS=2,rt=new THREE.WebGLRenderTarget(W*COLS*SS,H*2*SS,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false});
  const white=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1,THREE.RGBAFormat);white.needsUpdate=true;
  const mode={value:0},span={value:1};
  const mat=map=>new THREE.ShaderMaterial({side:THREE.DoubleSide,vertexColors:true,fog:false,uniforms:{map:{value:map},mode,span},
    vertexShader:'varying vec2 vU;varying vec3 vN,vC;varying float vD;void main(){vU=uv;vC=color;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vD=w.z;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform sampler2D map;uniform float mode,span;varying vec2 vU;varying vec3 vN,vC;varying float vD;
      void main(){vec4 t=texture2D(map,vU);if(t.a<0.38)discard;
        if(mode>0.5){vec3 n=normalize(vN);n.z=max(n.z,-0.2)+0.25;gl_FragColor=vec4(normalize(n)*0.5+0.5,1.);}
        else gl_FragColor=vec4(t.rgb*vC*mix(0.55,1.,smoothstep(-span,span*0.75,vD)),1.);}`});
  const mats={needle:mat(NEEDLE_TEX),leaf:mat(LEAF_TEX),bark:mat(white)};
  const cam=new THREE.OrthographicCamera(-1,1,1,0,0.1,40),set=new THREE.Scene(),size=[];cam.position.z=20;
  const flat=g=>{if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));return g;};
  const old=renderer.getRenderTarget(),oldColor=renderer.getClearColor(new THREE.Color()),oldAlpha=renderer.getClearAlpha();
  renderer.setClearColor(0x000000,0);rt.scissorTest=true;
  const shoot=m=>{
    mode.value=m;
    TREE_SHOTS.forEach(([kind,turn],i)=>{
      const g=new THREE.Group(),v=new THREE.Vector3();g.rotation.y=turn;
      g.add(new THREE.Mesh(TREE_LEAF[kind],NEEDLE.has(kind)?mats.needle:mats.leaf));
      if(TREE_PROTO[kind])g.add(new THREE.Mesh(flat(TREE_PROTO[kind]),mats.bark));
      set.add(g);g.updateMatrixWorld(true);
      let hw=0,top=0;for(const o of g.children){const p=o.geometry.attributes.position;for(let q=0;q<p.count;q++){v.fromBufferAttribute(p,q).applyMatrix4(o.matrixWorld);hw=Math.max(hw,Math.abs(v.x));top=Math.max(top,v.y);}}
      hw*=1.03;top*=1.02;size[i]=new THREE.Vector2(hw*2,top);span.value=hw;
      cam.left=-hw;cam.right=hw;cam.top=top;cam.bottom=0;cam.updateProjectionMatrix();
      const x=(i%COLS)*W*SS,y=(i>>2)*H*SS;rt.viewport.set(x,y,W*SS,H*SS);rt.scissor.set(x,y,W*SS,H*SS);
      renderer.setRenderTarget(rt);renderer.clear();renderer.render(set,cam);set.remove(g);
    });
    const w=W*COLS,h=H*2,big=new Uint8Array(w*h*SS*SS*4),out=new Uint8Array(w*h*4);
    renderer.readRenderTargetPixels(rt,0,0,w*SS,h*SS,big);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,gr=0,b=0,a=0;
      for(let q=0;q<4;q++){const p=((y*2+(q>>1))*w*SS+x*2+(q&1))*4,k=big[p+3];r+=big[p]*k;gr+=big[p+1]*k;b+=big[p+2]*k;a+=k;}
      const o=(y*w+x)*4;if(a){out[o]=r/a;out[o+1]=gr/a;out[o+2]=b/a;}else if(m){out[o]=128;out[o+1]=176;out[o+2]=246;}out[o+3]=m?255:a/4;}
    return {width:w,height:h,data:out};
  };
  const color=crispTexture(shoot(0),0.36),n=shoot(1),normal=new THREE.DataTexture(n.data,n.width,n.height,THREE.RGBAFormat);
  normal.generateMipmaps=true;normal.minFilter=THREE.LinearMipmapLinearFilter;normal.magFilter=THREE.LinearFilter;normal.needsUpdate=true;
  renderer.setRenderTarget(old);renderer.setClearColor(oldColor,oldAlpha);rt.dispose();for(const k in mats)mats[k].dispose();
  return {color,normal,size};
}
const treeShots={color:crispTexture({width:1,height:1,data:new Uint8Array(4)},0.36),normal:null,size:null};
function growTrees(){const old=treeShots.normal;paintLeaves();const t=shootTrees();fillTexture(treeShots.color,t.color);treeShots.normal=t.normal;treeShots.size=t.size;if(old)old.dispose();}

/* 遠樹的弧形樹冠。中心向鏡頭隆起，樹梢和樹根仍留在主幹上。 */
const forestMat=(()=>{
  const m=keep(new STD({map:treeShots.color,side:THREE.DoubleSide,alphaTest:0.36,roughness:1,envMapIntensity:0.22}));
  m.alphaToCoverage=true;foliage(m);
  const before=m.onBeforeCompile;
  m.onBeforeCompile=sh=>{
    before(sh);
    sh.uniforms.forestWind=forestWind;sh.uniforms.shotNormal={value:treeShots.normal};sh.uniforms.shotSize={value:treeShots.size};
    const vary='varying vec3 cardR,cardF;varying float cardM;varying vec2 crownUV;\n';
    sh.vertexShader=WIND_GLSL+'uniform vec2 shotSize[8];'+vary+sh.vertexShader
      .replace('#include <uv_vertex>','')
      .replace('#include <begin_vertex>',`
        vec3 root=instanceMatrix[3].xyz;float scl=instanceMatrix[0].x,shot=floor(instanceMatrix[1].x+0.5);
        vec2 to=cameraPosition.xz-root.xz;float away=length(to);
        cardF=vec3(to.x,0.,to.y)/max(away,0.001);cardR=vec3(cardF.z,0.,-cardF.x);
        float own=windSeed(root);cardM=own<0.5?-1.:1.;
        vec2 dim=shotSize[int(shot)]*scl*step(${TREE_SWAP.toFixed(1)}*instanceMatrix[2].x,away);
        crownUV=position.xy;
        float hgt=position.y*dim.y;
        float variation=fract(own*17.37);
        float width=dim.x*mix(0.83,1.16,variation);
        float arc=position.z*width*(shot<4.?0.29:0.36);
        vec3 card=root+cardR*position.x*width+cardF*arc+vec3(0.,hgt,0.);
        card.xz+=vec2(variation-0.5,own-0.5)*0.084*hgt;
        card+=treeSway(root,hgt);
        vUv=(vec2(mod(shot,4.),floor(shot/4.))+vec2(position.x*cardM+0.5,position.y)*vec2(0.992,0.996)+vec2(0.004,0.002))*vec2(0.25,0.5);
        vec3 transformed=card;`)
      .replace('#include <project_vertex>','vec4 mvPosition=viewMatrix*vec4(card,1.);gl_Position=projectionMatrix*mvPosition;')
      .replace('#include <worldpos_vertex>','vec4 worldPosition=vec4(card,1.);');
    sh.fragmentShader='uniform sampler2D shotNormal;'+vary+sh.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        float upper=smoothstep(0.08,0.94,crownUV.y);
        diffuseColor.rgb*=mix(vec3(0.51,0.62,0.71),vec3(1.18,1.14,1.02),upper);`)
      .replace('#include <normal_fragment_maps>',`
        vec3 sn=texture2D(shotNormal,vUv).xyz*2.-1.;
        vec3 roundN=normalize(vec3(crownUV.x*2.5,0.18+0.75*upper,0.55));
        sn=mix(vec3(sn.x*cardM,sn.yz),roundN,0.38);
        normal=normalize((viewMatrix*vec4(cardR*sn.x+vec3(0.,sn.y,0.)+cardF*sn.z,0.)).xyz);`);
    alpineLight.apply(sh,'card');
  };
  m.customProgramCacheKey=()=>'forestShot';return m;
})();
const FOREST_GEO=(()=>{
  const g=new THREE.BufferGeometry(),p=[],n=[],u=[],indices=[];
  for(const [y,bulge] of [[0,0],[0.29,0.83],[0.64,1],[1,0]]){
    for(const x of [-0.5,0,0.5]){
      p.push(x,y,x===0?bulge:0);n.push(0,1,0);u.push(x+0.5,y);
    }
  }
  for(let i=0;i<9;i++)if(i%3!==2)indices.push(i,i+1,i+3,i+1,i+4,i+3);
  g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.userData.keep=true;return g;
})();

/* trees：[x, y, z, 大小, 影像編號, 顏色, 近處是否有立體的樹] */
function plantShots(trees){
  const cells=new Map(),C=300;
  for(const t of trees){const k=Math.floor(t[0]/C)*4096+Math.floor(t[2]/C);let a=cells.get(k);if(!a)cells.set(k,a=[]);a.push(t);}
  for(const part of cells.values()){
    const g=new THREE.BufferGeometry();g.attributes=FOREST_GEO.attributes;g.index=FOREST_GEO.index;g.userData.shared=true;
    const im=new THREE.InstancedMesh(g,forestMat,part.length),e=im.instanceMatrix.array,box=new THREE.Box3();let top=0;
    part.forEach(([x,y,z,s,shot,col,near],i)=>{
      e.set([s,0,0,0,shot,s,0,0,near?1:0,0,s,0,x,y,z,1],i*16);im.setColorAt(i,col);box.expandByPoint(_ps.set(x,y,z));top=Math.max(top,s*5.6);
    });
    g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());g.boundingSphere.radius+=top;
    im.frustumCulled=im.receiveShadow=true;world.add(im);
  }
}

/* 立體的樹依 90 公尺見方分塊，離鏡頭太遠的整塊不畫 */
const TREE_LOD=[];
function plantTrees(list,geo,mat,depth){
  const made=[];flushIM(list,geo,mat,true,depth,90,made);
  for(const m of made){const b=m.geometry.boundingSphere;TREE_LOD.push([b.center,m,TREE_SWAP+b.radius]);}
}

/* 山林共用地貌的集水量。大尺度決定林地與開闊草坡，小尺度形成同齡林、樹隙與幼樹。 */
function growForest(P,inField,clear){
  const rnd=mulberry32(seed^4578),patch=makeNoise(mulberry32(seed^47231));
  const g=GROUND,spacing=4.6;
  function timberline(x,z,h,q){
    const north=-g.n[q*3+2],steep=1-g.n[q*3+1];
    const sweep=patch((x+z*0.35)/154,z/185,3);
    const grove=patch((z+h*0.42)/48+21,(x-z*0.44)/53,3);
    const line=130-24*g.mtn[q]+49*(sweep-0.5)+16*(grove-0.5)-15*steep-11*north;
    return {sweep,grove,thin:smooth(line-41,line+6,h)};
  }
  // 先處理原本零星散生的樹，裸稜上的孤木同樣受風雪限制。
  for(const kind of ['pine','spruce','birch','broad','autumn']){
    P[kind]=P[kind].filter(p=>{
      const [x,,z]=p,q=groundCell(x,z);
      if(trackDist(x,z)<46||g.town[q]>0.15)return true;
      const {thin}=timberline(x,z,groundY(x,z),q);
      if(thin>=0.96||p[4]<thin*0.7)return false;
      p[3]*=(1-0.68*thin)*lerp(0.72,1,g.forest[q]);
      return true;
    });
  }
  const reach=g.size/2-170;
  for(let i=-reach;i<reach;i+=spacing)for(let j=-reach;j<reach;j+=spacing){
    const x=i+rnd()*spacing,z=j+rnd()*spacing;if(x*x+z*z>2100*2100)continue; /* 山脈背後看不到 */
    const q=groundCell(x,z),steep=1-g.n[q*3+1];
    if(steep>0.26||g.bio[q]>0.5||g.town[q]>0.15||g.riv[q]>0.55)continue;
    const h=groundY(x,z);if(h<waterY+1.6||h>163)continue;
    const dist=trackDist(x,z);
    if(dist<46)continue;
    const north=-g.n[q*3+2],flow=g.flow[q];
    const wet=clamp(0.17+0.49*flow+0.23*north+0.32*g.forest[q]+0.68*g.riv[q],0,1);
    const {sweep,grove,thin}=timberline(x,z,h,q);
    if(thin>=1)continue;
    const cover=smooth(0.41,0.72,0.59*sweep+0.41*grove+0.28*(wet-0.4)+0.12*g.forest[q]);
    const bank=smooth(0.07,0.4,g.riv[q]);
    const margin=smooth(0.07,0.48,g.bio[q]);
    const density=(0.025+0.84*cover+0.16*bank)*(1-thin)*smooth(0.26,0.11,steep)*(1-margin);
    if(rnd()>density*lerp(0.62,1,smooth(80,252,dist))||inField(x,z)||!clear(x,z))continue;
    // 小片同種林在邊界混生，陰涼處多雲杉，乾坡多松樹，白樺沿河谷擴散。
    const colony=patch(x/66-11,(z+x*0.2)/57,3);
    const age=patch(z/33,x/33+14,2);
    const cold=smooth(24,92,h+18*north+23*g.forest[q]);
    const broad=(1-cold)*(0.12+0.65*smooth(0.39,0.66,colony)+0.28*bank);
    let kind;
    if(rnd()<broad){
      const flush=smooth(0.55,0.76,patch(x/42+27,z/42,2));
      kind=rnd()<0.07+0.69*flush?'autumn':rnd()<0.12+0.58*wet?'birch':'broad';
    }else kind=rnd()<clamp(0.13+0.75*wet+0.52*(0.55-colony),0.05,0.94)?'spruce':'pine';
    const mature=0.28+0.43*age+0.29*rnd();
    const size=(1.35+3.12*mature)*(0.68+0.34*cover)*(1-0.64*thin)*(0.76+0.33*rnd())*(1-0.46*margin);
    const factor=kind==='birch'?1.23:kind==='broad'||kind==='autumn'?1.36:1;
    P[kind].push([x,h,z,size*factor/2.3,rnd(),true]);
    // 林緣的幼樹與灌叢在母樹背風側成小群生長，仍逐株確認地面與避讓範圍。
    const edge=Math.max(thin,margin,1-cover);
    if(dist<85||rnd()>0.32*edge)continue;
    for(let k=0;k<3;k++){
      const a=rnd()*3.7-1.5,d=2.8+5.4*rnd(),px=x+d*Math.cos(a),pz=z+d*Math.sin(a);
      const cell=groundCell(px,pz),y=groundY(px,pz);
      if(y<waterY+1.2||Math.abs(y-h)>4||g.riv[cell]>0.55||g.bio[cell]>0.5||
         g.town[cell]>0.15||groundSteep(px,pz)>0.21||!clear(px,pz)||inField(px,pz))continue;
      const shrub=rnd()<0.59;
      P[shrub?'bush':kind].push([px,y,pz,shrub?1.05+1.4*rnd():size*(0.13+0.12*rnd()),rnd(),true]);
    }
  }
}
