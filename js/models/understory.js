/* 林下蕨類、闊葉灌叢與松枝的近景。每種只產生一次頂點，沿線共用。 */
'use strict';

function leafMesh(){
  const pos=[],color=[],normal=[],blade=[];
  const e=new THREE.Vector3(),n=new THREE.Vector3(),tint=new THREE.Color();
  const tri=(a,b,c,col,shade,shared)=>{
    if(shared)n.copy(shared);
    else{
      e.subVectors(b,a);n.subVectors(c,a).cross(e).normalize();
      if(n.y<0)n.negate();
      n.y+=0.32;n.normalize();
    }
    tint.set(col).multiplyScalar(shade);
    for(const p of [a,b,c]){
      pos.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);
      color.push(tint.r,tint.g,tint.b);
    }
  };
  function stem(a,b,w,col){
    const dx=b.x-a.x,dz=b.z-a.z,k=w/(Math.hypot(dx,dz)||1);
    const l=new THREE.Vector3(-dz*k,w*0.16,dx*k);
    const left=a.clone().sub(l),right=a.clone().add(l);
    const tip=b.clone().addScaledVector(l,0.72);
    tri(left,right,tip,col,0.88);tri(left,tip,b.clone().addScaledVector(l,-0.72),col,1);
    tri(a.clone().setY(a.y-w),a.clone().setY(a.y+w),b,col,0.8);
    for(let i=0;i<9;i++)blade.push(-1,0);
  }
  // 沿主脈折成兩片，葉緣略低於主脈。葉尖與葉柄分別定位。
  function leaf(root,tip,width,fold,col,brightness){
    const dx=tip.x-root.x,dz=tip.z-root.z,k=width/(Math.hypot(dx,dz)||1);
    const ridge=root.clone().lerp(tip,0.48);
    ridge.y+=width*0.55;
    for(const s of [-1,1]){
      const rim=(u,w)=>root.clone().lerp(tip,u).add(new THREE.Vector3(-dz*k*s*w,width*(w*s*fold*0.8+0.28),dx*k*s*w));
      const a=rim(0.24,0.80),b=rim(0.62,0.86),light=brightness*(1+0.09*s);
      /* 半片葉子共用一個法線，看起來是一個平滑的面 */
      const face=b.clone().sub(ridge).cross(tip.clone().sub(root));
      if(face.y<0)face.negate();
      face.normalize();face.y+=0.25;face.normalize();
      tri(root,ridge,a,col,light*0.90,face);tri(a,ridge,b,col,light*0.96,face);tri(ridge,tip,b,col,light,face);
      // 沿葉長與主脈左右距離，讓紋理跟著葉片彎折與擺動。
      blade.push(0,0, 0.48,0, 0.24,s, 0.24,s, 0.48,0, 0.62,s, 0.48,0, 1,0, 0.62,s);
    }
  }
  function geometry(){
    const g=new THREE.BufferGeometry();
    for(const [name,data] of [['position',pos],['normal',normal],['color',color]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
    g.setAttribute('blade',new THREE.Float32BufferAttribute(blade,2));
    g.userData.keep=true;return g;
  }
  return {leaf,stem,geometry};
}

function understoryPlant(fern){
  const rnd=mulberry32(fern?83:173),m=leafMesh();
  for(let branch=0;branch<(fern?10:17);branch++){
    const angle=branch*2.39996+rnd()*0.57;
    const x=Math.cos(angle),z=Math.sin(angle),wide=rnd();
    const len=0.31+wide*0.59,h=(fern?0.98:1.36)-0.43*wide+rnd()*0.16;
    const point=u=>new THREE.Vector3(x*len*u,
      -0.08+h*u*(1.76-0.76*u)-(fern?0.44:0.13)*wide*u*u*u,z*len*u);
    const count=fern?13:12;
    let prev=point(0);
    for(let i=1;i<=count;i++){
      const u=i/count,base=point(u);
      m.stem(prev,base,(fern?0.01:0.017)*(1-0.74*u),fern?0x8a9946:0x70512d);
      prev=base;
      if(i<2)continue;
      const hue=fern?(branch%2?0x73893f:0x5c763a):(branch%3?0x4d6634:0x667f3b);
      const size=fern?0.17*Math.sin(0.27+u*2.77):0.076+rnd()*0.062;
      for(const s of fern?[-1,1]:[-1,1,-0.45]){
        const a=angle+s*(fern?1.25-0.4*u:0.4+rnd()*1.27);
        const start=point(u-(s===1?0.032:0.006));
        const end=start.clone().add(new THREE.Vector3(size*Math.cos(a),size*(0.39+rnd()*0.55-0.72*u),size*Math.sin(a)));
        m.leaf(start,end,size*(fern?0.15:0.30),rnd()*1.3-0.65,hue,(fern?0.52:0.46)+0.44*u+0.16*rnd());
      }
    }
  }
  return m.geometry();
}

const frondGeo=understoryPlant(true),shrubGeo=understoryPlant(false);
function plantFinish(){
  const mat=foliage(keep(new STD({vertexColors:true,side:THREE.DoubleSide,roughness:0.78,envMapIntensity:0.3})));
  const finish=mat.onBeforeCompile;
  mat.onBeforeCompile=sh=>{
    finish(sh);
    sh.uniforms.leafRain=wetSteel;
    sh.vertexShader='attribute vec2 blade; varying vec2 lamina;\n'+sh.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlamina=blade;');
    sh.fragmentShader='varying vec2 lamina; uniform float leafRain;\n'+sh.fragmentShader.replace(
      '#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float along=lamina.x, across=abs(lamina.y), bladeMask=step(0.,along);
        float ribWidth=max(fwidth(lamina.y),0.001);
        float rib=(1.-smoothstep(0.016,0.054+ribWidth,across))*(1.-smoothstep(0.06,0.55,ribWidth));
        float phase=along*8.-across*(1.55-0.55*along)+lamina.y*0.19;
        float vein=(1.-smoothstep(0.015,0.095,abs(fract(phase)-0.5)))*(1.-smoothstep(0.08,0.48,fwidth(phase)));
        float dew=leafRain*bladeMask*(0.84-0.23*across);
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(0.78,0.84,0.81),vec3(1.16,1.10,0.94),along)
          +vec3(0.46,0.36,0.12)*(rib+0.38*vein),bladeMask)*(1.-0.17*dew);
        roughnessFactor-=0.56*dew;`);
  };
  mat.customProgramCacheKey=()=> 'understoryVeins';
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
  windInBranches(mat,depth,'low');
  return {mat,depth};
}
const understoryFinish=plantFinish();
const nearFoliage=[];

// 建圖時把每棵樹的冠幅投到地表，用來估計林下還能接收到多少天空漫射光。
// 使用固定的世界座標，日光陰影仍由每幀的陰影圖決定。
const canopy=(()=>{
  const size=2048,extent=4800,wide=extent/20; /* 樹冠的密度 20 公尺一格 */
  const density=new Uint8Array(wide*wide);
  const crowns=new Map();
  const cell=(x,z)=>Math.floor(x/20+wide/2)+wide*Math.floor(z/20+wide/2);
  const c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d'),tex=new THREE.CanvasTexture(c);
  tex.flipY=false;
  const disk=document.createElement('canvas');disk.width=disk.height=64;
  const ctx=disk.getContext('2d'),fade=ctx.createRadialGradient(32,32,0,32,32,32);
  for(const [radius,alpha] of [[0,0.88],[0.22,0.62],[0.55,0.28],[1,0]])
    fade.addColorStop(radius,'rgba(0,0,0,'+alpha+')');
  ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
  function bake(plants){
    density.fill(0);
    crowns.clear();
    g.fillStyle='white';g.fillRect(0,0,size,size);
    for(const type of ['pine','spruce','broad','birch','autumn','bush']){
      for(const [x,y,z,scale] of plants[type]){
        const i=cell(x,z);
        if(type!=='bush'&&density[i]<255)density[i]++;
        if(type!=='bush'&&trackDist(x,z)<170){
          if(!crowns.has(i))crowns.set(i,[]);
          const dim=treeShots.size[SHOTS_OF[type][0]];
          crowns.get(i).push([x,z,y+2.3*scale*dim.y,scale*dim.x]);
        }
        const r=scale*(type==='bush'?1.8:type==='birch'?3.8:5.5)*size/extent;
        g.drawImage(disk,(0.5+x/extent)*size-r,(0.5+z/extent)*size-r,2*r,2*r);
      }
    }
    tex.needsUpdate=true;
  }
  function shade(mat,ground){
    const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.onBeforeCompile=sh=>{
      previous(sh);
      sh.uniforms.canopyMap={value:tex};
      sh.vertexShader='varying vec2 canopyUV;\n'+sh.vertexShader.replace('#include <project_vertex>',`
        vec4 underLeaf=vec4(transformed,1.0);
        #ifdef USE_INSTANCING
        underLeaf=instanceMatrix*underLeaf;
        #endif
        canopyUV=(modelMatrix*underLeaf).xz/${extent.toFixed(1)}+0.5;
        #include <project_vertex>`);
      sh.fragmentShader='varying vec2 canopyUV; uniform sampler2D canopyMap;\n'+sh.fragmentShader.replace(
        '#include <lights_fragment_end>',`#include <lights_fragment_end>
          float skyAccess=texture2D(canopyMap,canopyUV).r;
          reflectedLight.indirectDiffuse*=mix(vec3(0.37,0.46,0.48),vec3(1.),skyAccess);
          reflectedLight.indirectSpecular*=mix(0.4,1.,skyAccess);`);
    };
    if(ground){
      const inner=mat.onBeforeCompile;
      mat.onBeforeCompile=sh=>{
        inner(sh);
        sh.uniforms.canopySun={value:sunDir};
        sh.fragmentShader='uniform vec3 canopySun;\n'+sh.fragmentShader.replace(
          '#include <aomap_fragment>',`#include <aomap_fragment>
            // 近景使用日光陰影圖，超出範圍的林地依樹冠覆蓋率估算地表受光。
            vec2 shift=canopySun.xz*(3.4/${extent.toFixed(1)})/max(0.28,canopySun.y);
            float gap1=texture2D(canopyMap,canopyUV+shift*0.47).r;
            float gap2=texture2D(canopyMap,canopyUV+shift*1.43).r;
            float gap3=texture2D(canopyMap,canopyUV+shift*2.51).r;
            float clearing=gap1*mix(0.20,1.,gap2)*mix(0.44,1.,gap3);
            reflectedLight.directDiffuse*=mix(1.,0.21+0.79*clearing,smoothstep(75.,148.,away));`);
        sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          float litter=smoothstep(0.92,0.45,texture2D(canopyMap,canopyUV).r+0.5*(mid-0.6))*(1.-slope);
          if(litter>0.01){vec3 fallen=vec3(0.092,0.062,0.036)*(0.35+1.15*v);if(snug>0.){Photo f=photoFree(P_LEAVES,vTpP.xz*0.34,px.xz*0.34,py.xz*0.34,mid);float much=mix(litter,smoothstep(0.2,0.8,litter+0.5*(f.h-0.5)),snug);fallen=mix(fallen,photoTint(f,P_LEAVES,vec3(0.105,0.071,0.036),0.45)*(0.6+0.8*f.h),snug);landN=normalize(mix(landN,normalize(tn+vec3(f.n.x,0.,-f.n.y)*1.1),much*snug));litter=much;}
          diffuseColor.rgb=mix(diffuseColor.rgb,fallen,litter*0.88);}`);
      };
    }
    mat.customProgramCacheKey=()=>key+'_canopy';
  }
  shade(grassMat);shade(swardMat);shade(understoryFinish.mat);shade(boulderMat);
  // 只查鏡頭附近的樹。射線從機車往外走，計入樹冠半徑。
  function obstructed(x,y,z,dx,dz,length){
    for(let s=6;s<length+6;s+=12){
      const i=cell(x+dx*s,z+dz*s);
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        const list=crowns.get(i+a+wide*b);
        if(!list)continue;
        for(const [px,pz,top,radius] of list){
          const along=(px-x)*dx+(pz-z)*dz;
          if(Math.abs(along-s)>6||along<0||along>length||top<y+along*0.115)continue;
          if(Math.abs((px-x)*dz-(pz-z)*dx)<radius+0.7)return true;
        }
      }
    }
    return false;
  }
  return {bake,shade,obstructed,cover:(x,z)=>Math.min(1,(density[cell(x,z)]||0)/5)};
})();

function closePlants(list,geo,finish,limit){
  const meshes=[];
  flushIM(list,geo,finish.mat,true,finish.depth,36,meshes);
  for(const m of meshes){
    const b=m.geometry.boundingSphere;
    nearFoliage.push([b.center,m,(limit+b.radius)**2]);
  }
}
function growUnderstory(inField){
  const r=mulberry32(seed^93188),ferns=[],shrubs=[];
  for(const side of [-1,1])for(let s=0;s<L;s+=2.5+5*r()){
    const band=4.9+r()*6.2;
    for(let j=0;j<6;j++){
      const q=s+(r()-0.5)*5,idx=idxOf(q);
      if(BR[idx]>0.1||TUL[idx]>0.12)continue;
      const f=frameAt(q,side*(band+2.6*(r()-0.5))),{x,z}=f,h=terrainH(x,z);
      if(NT_d<4.8||TOWN>0.19||BIO>0.32||FOR<0.22||inField(x,z)||!grassOk(x,z,h))continue;
      const fern=NT_d<6.7||r()<0.53;
      const size=(fern?0.64:0.77)+r()*(fern?0.61:0.95);
      dummy.rotation.set(0,r()*6.283,0);
      const surface=groundY(x,z);
      if(surface<=waterY||groundSteep(x,z)>0.26)continue;
      dummy.position.set(x,surface-0.025,z);dummy.scale.set(size,size*(0.77+0.4*r()),size);dummy.updateMatrix();
      const shade=0.75+r()*0.34;
      (fern?ferns:shrubs).push([dummy.matrix.clone(),new THREE.Color(shade,shade,shade*(0.8+0.32*r()))]);
    }
  }
  /* 隧道口兩旁的邊坡：蕨類與灌木 */
  for(const t of tunnels)for(const [s0,g] of [[t.s0,1],[t.s1,-1]])for(let j=0;j<150;j++){
    const f=frameAt(s0+g*(-18+r()*30),(r()<0.5?-1:1)*(9.3+r()*11)),{x,z}=f,h=terrainH(x,z);
    if(BIO>0.32||h<waterY+0.5||onPortal(0.3)||TUD[NT_i]>1&&NT_d<9||onRoad(x,z,0.8))continue;
    const fern=r()<0.45,size=0.6+r()*0.8;dummy.rotation.set(0,r()*6.283,0);dummy.position.set(x,groundY(x,z)-0.05,z);dummy.scale.set(size,size*(0.75+0.4*r()),size);dummy.updateMatrix();
    const shade=0.72+r()*0.34;(fern?ferns:shrubs).push([dummy.matrix.clone(),new THREE.Color(shade,shade,shade*(0.8+0.32*r()))]);
  }
  closePlants(ferns,frondGeo,understoryFinish,53);
  closePlants(shrubs,shrubGeo,understoryFinish,75);
}
