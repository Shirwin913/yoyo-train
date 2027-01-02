/* 隨機生成整張地圖 */
'use strict';

/* ================= world generation ================= */
function genWorld(sd){HOUSE_LOD.length=SMALL_LOD.length=TRACK_LOD.length=TREE_LOD.length=SIGNS.length=townTrees.length=PLANT_LOD.length=TOWN_LOD.length=LAND.length=CASTERS.length=0;resetTown();resetNet();resetPasses();resetHamlets();resetWest();resetHills();resetHydro();yardStock.length=LAWN.plots.length=PADS.length=0;TRACK_FENCE.on=null;CRAGS.length=0;SITE_LIGHT.reset();
  seed=sd;
  if(world){disposeObj(world);scene.remove(world);}
  world=new THREE.Group();scene.add(world);
  flocks=[];balloons=[];boats=[];mills=[];fields=[];stations=[];crossings=[];bridges=[];tunnels=[];
  const rand=mulberry32(sd);const noise=makeNoise(rand);
  const ox=rand()*500,oz=rand()*500;waterY=-12;trackGrid=null;
  const ZA=rand()*Math.PI*2;townC=null;
  /* 某一種地形在這個方位的比重。turn 是這一點的方位，c 是那種地形的中心，w 是它的半寬 */
  const zoneAt=(turn,c,w)=>{const d=turn-(ZA+c);return smooth(w,w*0.45,Math.abs(d-Math.PI*2*Math.round(d/(Math.PI*2))));};
  /* 這一點的方位。分區的邊界彎彎曲曲，不是從地圖中心射出去的直線 */
  const turnAt=(x,z)=>Math.atan2(z+105*Math.sin(x/173+oz)+52*Math.sin(x/71-z/118+ox),x+105*Math.sin(z/191+ox)+52*Math.sin(z/83+x/104+oz)),zW=(x,z,c,w)=>zoneAt(turnAt(x,z),c,w)*smooth(70,330,Math.hypot(x,z));
  const ridge=(x,z)=>{let s=0,a=1,f=1,n=0;for(let o=0;o<4;o++){const v=1-Math.abs(noise(x*f+o*31,z*f-o*17,1)*2-1);s+=a*v*v;n+=a;a*=0.5;f*=2.1;}return s/n;};
  const terrace=(v,s)=>{const t=v/s,f=Math.floor(t),fr=t-f;return (f+smooth(0.6,0.92,fr))*s;};
  const crest=(x,z)=>{const d=noise(x,z,1)*2-1,v=1.15-Math.sqrt(d*d+0.0225);return v*v;};
  /* 山脊網：稜線尖、谷線緩，稜線上再長出更細的稜線 */
  const massif=(x,z)=>{let s=0,a=1,f=1,n=0,w=1;for(let o=0;o<5;o++){let v=crest(x*f+o*31.7,z*f-o*17.3);if(!o){const d=noise(x,z,1)*2-1;v=1.12-Math.sqrt(d*d+0.03);v=0.45*v+0.55*v*v;}s+=a*v*w;n+=a;w=Math.min(1,v*1.3+0.15);a*=0.42;f*=2.07;}return s/n;};
  baseNR=(x,z)=>{const n=noise(x/430+ox,z/430+oz,5);const hills=noise(x/140+oz,z/140-ox,3);const r=Math.hypot(x,z);const e=smooth(1180,1790,r),mid=smooth(70,330,r);
    let h=(n-0.5)*120+(hills-0.5)*22+4;
    const turn=turnAt(x,z),wM=zoneAt(turn,1.35,0.9)*mid,wF=zoneAt(turn,2.75,0.8)*mid,wC=zoneAt(turn,4.15,0.95)*mid;MTN=wM;FOR=wF;NORD=zoneAt(turn,2.05,1.3);
    if(wM>0.001)h+=wM*(ridge(x/300+ox,z/300+oz)*270-45)*(0.3+0.7*smooth(180,720,r));
    if(wF>0.001)h+=wF*(30+(hills-0.5)*30);
    const cf=wC*(1-e);BIO=cf;
    if(cf>0.001){const bt=smooth(0.6,0.64,noise(x/110+oz,z/110-ox,2))*38;const hc=terrace(62+(hills-0.5)*10+bt,12);h=lerp(h,hc,cf);}
    if(e>0.001){const bend=(noise(x/260-oz,z/260+ox,2)-0.5)*170;h+=e*(massif((x+bend)/430+ox,(z-bend)/430-oz)*425+24)*(1+wM*0.45);}TOWN=0;
    if(townC){const d=Math.hypot(x-townC[0],z-townC[1]);const k=smooth(395,250,d);if(k>0){h=lerp(h,townC[2]+(hills-0.5)*5,k);TOWN=k;BIO*=1-k;}}
    return h;};
  /* rivers */
  rbuckets=null;const rx=[],rz=[],rw=[];
  const nRiv=2;rand();
  for(let r=0;r<nRiv;r++){const fa=ZA+(r?4.15:2.75),da=fa+Math.PI/2+(r?-0.5:0.55),p0x=Math.cos(fa)*810,p0z=Math.sin(fa)*810,cx=Math.cos(da)*2850,cz=Math.sin(da)*2850,sx=p0x+cx,sz=p0z+cz,ex=p0x-cx,ez=p0z-cz;
    const dx=ex-sx,dz=ez-sz,dl=Math.hypot(dx,dz);const px=-dz/dl,pz=dx/dl;const pts=[];const ph=rand()*100;const w=r===0?30+rand()*10:12+rand()*4;
    for(let k=0;k<=18;k++){const t=k/18;const off=(noise(t*4.5+ph,ph,2)-0.5)*700*Math.sin(t*Math.PI)*0.35;pts.push(new THREE.Vector3(sx+dx*t+px*off,0,sz+dz*t+pz*off));}
    const c=new THREE.CatmullRomCurve3(pts);const sp=c.getSpacedPoints(Math.floor(c.getLength()/6));for(const p of sp){rx.push(p.x);rz.push(p.z);rw.push(w);}}
  rivX=new Float32Array(rx);rivZ=new Float32Array(rz);rivW=new Float32Array(rw);
  rbuckets=new Nearby(RC,2);for(let i=0;i<rivX.length;i++)rbuckets.add(rivX[i],rivZ[i],i);
  /* 岩壁的溝壑與稜角。鐵道兩旁、小鎮和平地保持原樣，路線與橋隧才不會改變 */
  const relief=(x,z,h)=>{const td=trackDist(x,z);if(td<55)return 0;
    const w=smooth(55,150,td)*(1-TOWN)*(1-BIO)*Math.min(1,MTN*smooth(12,70,h)+smooth(1180,1520,Math.hypot(x,z))*0.8+0.6*smooth(48,110,h));if(w<0.01)return 0;
    const q=(noise(x/80+ox,z/80+oz,2)-0.5)*30,X=x+q,Z=z-q*0.8,a=crest(X/141+3.1,Z/141),b=crest(X/57-a*0.47,Z/57+7.7),c=crest(X/29+b*0.42,Z/29);
    // 長向斷崖由主脊延伸，細溝隨著坡向彎折。高峰之間保留較低的鞍部。
    const high=smooth(64,190,h),u=0.82*X-0.57*Z,v=0.57*X+0.82*Z;
    const spine=crest(u/205+ox,v/440+oz);
    const chute=1-Math.abs(2*noise(u/49+v/155+0.45*spine,v/156+ox,2)-1);
    const buttress=(spine-0.38)*(56+58*a)-(chute**5)*(10+17*spine);
    // 山系尺度的隆起把相鄰尖峰連成主峰群，其間留下低鞍部。
    const uplift=noise((u+62*spine)/368-oz,v/570+ox,2);
    const group=smooth(93,275,h)*(uplift-0.48)*Math.min(h*0.86,315);
    return w*((a-0.42)*32+(b-0.42)*(6+10*a)+(c-0.42)*(2+4*b)
      +high*buttress*0.83+group-0.20*Math.max(0,h-162));};
  const outskirts=(x,z,h)=>{
    if(!trackGrid||!townC)return h;const d=Math.hypot(x-townC[0],z-townC[1]);if(d>545||d<250)return h;
    const goal=townC[2]+(noise(x/140+oz,z/140-ox,3)-0.5)*5,k=smooth(545,415,d)*smooth(60,120,trackDist(x,z))*smooth(92,16,Math.abs(h-goal));
    if(k>TOWN){TOWN=k;BIO*=1-k;}return lerp(h,goal,k);};
  baseH=(x,z)=>{let h=baseNR(x,z);h=outskirts(x,z,h+relief(x,z,h));RIV=0;riverQuery(x,z);
    /* 河流穿山時留出 V 形谷，不要切出垂直的縫 */
    if(RD<200){const td=trackDist(x,z);if(td>55){const q=Math.max(0,RD-RW),lim=waterY+8+(q*0.85+(q/130)*(q/130)*330)*(0.55+0.9*noise(x/75-oz,z/75+ox,3));if(h>lim)h=lerp(h,lim+(h-lim)*0.06,smooth(55,150,td)*(1-BIO));}const bed=waterY-3.5-NORD*12,bank=Math.max(lerp(lerp(34,140,BIO),16,Math.max(FOR,NORD*0.8)),Math.min(75,(h-waterY)*0.8));const k=smooth(-9,bank,RD-RW);if(h>bed){const hc=lerp(bed,h,k);h=BIO>0.2?lerp(hc,bed+terrace(hc-bed,11),BIO):hc;}RIV=1-k;}return h;};

  /* track loop */
  const N=12+Math.floor(rand()*6),pts=[];const ph=rand()*50;
  for(let i=0;i<N;i++){const a=i/N*Math.PI*2+(rand()-0.5)*0.22;let r=720+(noise(i*0.5+ph,3.3,2)-0.5)*840+(rand()-0.5)*170;r=clamp(r,480,1110);pts.push(new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r));}
  const curve=new THREE.CatmullRomCurve3(pts,true,'centripetal');curve.arcLengthDivisions=4500;
  const L0=curve.getLength();Ns=Math.floor(L0);const sp=curve.getSpacedPoints(Ns);
  let ti0=0;{let bdA=9;for(let i=0;i<Ns;i++){let d=Math.atan2(sp[i].z,sp[i].x)-ZA;d=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)));if(d<bdA){bdA=d;ti0=i;}}const tx=sp[ti0].x,tz=sp[ti0].z;townC=[tx,tz,Math.max(baseNR(tx,tz),waterY+9)];}
  TP=new Float32Array(Ns*3);TT=new Float32Array(Ns*3);BR=new Float32Array(Ns);TU=new Float32Array(Ns);L=0;
  for(let i=0;i<Ns;i++){TP[i*3]=sp[i].x;TP[i*3+2]=sp[i].z;const nx=sp[(i+1)%Ns];L+=Math.hypot(nx.x-sp[i].x,nx.z-sp[i].z);}
  const blur=(arr,rad)=>{const o=new Float32Array(Ns);for(let i=0;i<Ns;i++){let s=0;for(let k=-rad;k<=rad;k++)s+=arr[((i+k)%Ns+Ns)%Ns];o[i]=s/(2*rad+1);}return o;};
  let H=new Float32Array(Ns);for(let i=0;i<Ns;i++)H[i]=baseNR(TP[i*3],TP[i*3+2]);
  H=blur(blur(blur(H,60),60),40);for(let i=0;i<Ns;i++)H[i]=Math.max(H[i],waterY+3.5);H=blur(H,40);
  for(let i=0;i<Ns;i++)TP[i*3+1]=H[i];
  for(let i=0;i<Ns;i++){const a=(i-1+Ns)%Ns,b=(i+1)%Ns;let dx=TP[b*3]-TP[a*3],dy=TP[b*3+1]-TP[a*3+1],dz=TP[b*3+2]-TP[a*3+2];const l=Math.hypot(dx,dy,dz)||1;TT[i*3]=dx/l;TT[i*3+1]=dy/l;TT[i*3+2]=dz/l;}
  buckets=new Nearby(CELL,1);for(let i=0;i<Ns;i++)buckets.add(TP[i*3],TP[i*3+2],i);
  mapTrackDistance();
  /* bridges & tunnels */
  const G=new Float32Array(Ns);for(let i=0;i<Ns;i++){G[i]=baseH(TP[i*3],TP[i*3+2]);}
  let br=new Float32Array(Ns),tu=new Float32Array(Ns);
  for(let i=0;i<Ns;i++){br[i]=smooth(5.5,9.5,H[i]-G[i]);tu[i]=smooth(10,16,G[i]-H[i]);}
  br=blur(br,3);tu=blur(tu,3);
  const segsOf=(arr,th)=>{const res=[];let st=-1;for(let i=0;i<Ns;i++)if(arr[i]<th){st=i;break;}if(st<0)return res;let on=false,a=0;
    for(let k=1;k<=Ns;k++){const i=(st+k)%Ns;const v=arr[i]>=th;if(v&&!on){on=true;a=st+k;}if(!v&&on){on=false;res.push([a,st+k-1]);}}return res;};
  for(const [a,b] of segsOf(tu,0.5)){if(b-a<30){for(let i=a-12;i<=b+12;i++)tu[((i%Ns)+Ns)%Ns]=0;}}
  BR=br;const tSegs=segsOf(tu,0.5);TU=new Float32Array(Ns);TUL=new Float32Array(Ns);for(const [a,b] of tSegs){for(let i=a+7;i<=b-7;i++)TU[((i%Ns)+Ns)%Ns]=1;for(let i=a+2;i<=b-2;i++)TUL[((i%Ns)+Ns)%Ns]=1;}
  measureTunnels(tSegs);
  const bSegs=segsOf(BR,0.5);
  zoneArr=new Uint8Array(Ns);for(let i=0;i<Ns;i++){baseNR(TP[i*3],TP[i*3+2]);zoneArr[i]=TOWN>0.5?1:BIO>0.55?4:MTN>0.55?2:NORD>0.55?3:0;}

  /* terrain mesh */
  const {size:SIZE,seg:SEG}=GROUND;const tg=new THREE.PlaneGeometry(SIZE,SIZE,SEG,SEG);tg.rotateX(-Math.PI/2);
  const pos=tg.attributes.position;const wArr=new Float32Array(pos.count),bArr=new Float32Array(pos.count),rArr=new Float32Array(pos.count),mArr=new Float32Array(pos.count),fArr=new Float32Array(pos.count),tArr=new Float32Array(pos.count),dug=new Uint8Array(pos.count),dugList=[];
  const rim=(i,x,z)=>x*x+z*z>1950*1950&&(i%(SEG+1)&1||Math.floor(i/(SEG+1))&1); /* 山脈外圍只看得到遠景，隔一點算一次就好 */
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);if(rim(i,x,z))continue;pos.setY(i,terrainH(x,z));wArr[i]=TW;bArr[i]=BIO;rArr[i]=RIV;mArr[i]=MTN;fArr[i]=FOR;tArr[i]=TOWN;if(cutMargin()>=0){dug[i]=1;dugList.push(i);}}
  for(let i=0;i<pos.count;i++)if(rim(i,pos.getX(i),pos.getZ(i))){const a=(i%(SEG+1)&1)+(Math.floor(i/(SEG+1))&1)*(SEG+1);pos.array[i*3+1]=(pos.array[(i-a)*3+1]+pos.array[(i+a)*3+1])/2;for(const v of [bArr,rArr,mArr,fArr,tArr])v[i]=(v[i-a]+v[i+a])/2;}
  GROUND.cut=dug;
  /* 洞口附近整塊拿掉，改由 tunnels.js 的細網格接上 */
  if(dugList.length){const idx=tg.index.array,kp=[];for(let t=0;t<idx.length;t+=3)if(!(dug[idx[t]]&&dug[idx[t+1]]&&dug[idx[t+2]]))kp.push(idx[t],idx[t+1],idx[t+2]);tg.setIndex(kp);}
  const flow=carveCatchments(pos,bArr,tArr,rArr);
  tg.computeVertexNormals();const nrm=tg.attributes.normal;const cols=new Float32Array(pos.count*3);const cc=[0,0,0];
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);const t=noise(x/60+3,z/60-7,2);terrColor(bArr[i]>0.02?pos.getY(i):Math.min(pos.getY(i),62),bArr[i]>0.02?nrm.getY(i):1,wArr[i],clamp((t-0.3)*2.2,0,1),bArr[i],rArr[i],cc,mArr[i],fArr[i],tArr[i]);
    const j=0.94+rand()*0.08;cols[i*3]=cc[0]*j;cols[i*3+1]=cc[1]*j;cols[i*3+2]=cc[2]*j;}
  tg.setAttribute('color',new THREE.BufferAttribute(cols,3));
  const land=new Float32Array(pos.count*4);for(let i=0;i<pos.count;i++){land[i*4]=bArr[i];land[i*4+1]=mArr[i];land[i*4+2]=flow[i];land[i*4+3]=wArr[i];}tg.setAttribute('aLand',new THREE.BufferAttribute(land,4));
  Object.assign(GROUND,{y:pos.array,n:nrm.array,bio:bArr,town:tArr,mtn:mArr,riv:rArr,forest:fArr,flow,col:cols,land});
  alpineLight.bake();
  terrMatRef=terrainMaterial();canopy.shade(terrMatRef,true);const terrain=new THREE.Mesh(tg,terrMatRef);terrain.receiveShadow=true;world.add(terrain);GROUND.mesh=terrain;
  buildWater(tg,SEG);const stoneMat=addDetail(TM({color:0xffffff}),OBJ_TEX,0.45,1);
  SHADERS.ahead([...GRASS.flatMap(g=>g.kinds.map(k=>[k.mat])),[stoneMat],[leafMat,leafDepth],[needleMat,needleDepth],[barkMat,barkDepth],[forestMat],[desertMat],[vcFlat],[tuftMat],[boulderMat],[slabMat]]);

  /* track */
  world.add(extrude([[-3.3,-1.0],[-2.3,-0.1],[2.3,-0.1],[3.3,-1.0]],false,0,Ns,true,shadeInTunnel(trackMaterial(false),0.34)));
  const railMat=shadeInTunnel(new STD({color:0x8a8e94,metalness:0.85,roughness:0.35,side:THREE.DoubleSide}),0.05);
  world.add(extrude([[-0.83,0.06],[-0.69,0.06],[-0.72,0.12],[-0.72,0.17],[-0.69,0.22],[-0.83,0.22],[-0.8,0.17],[-0.8,0.12]],true,0,Ns,true,railMat));
  world.add(extrude([[0.69,0.06],[0.83,0.06],[0.8,0.12],[0.8,0.17],[0.83,0.22],[0.69,0.22],[0.72,0.17],[0.72,0.12]],true,0,Ns,true,railMat));
  const S1=mkS();
  buildTrackHQ();
  const steel=[],stone=[];


  /* bridges */
  for(const [a,b] of bSegs){let depth=0;for(let i=a;i<=b;i++){const k=i%Ns;depth=Math.max(depth,TP[k*3+1]-G[k]);}
    const midI=((Math.round((a+b)/2)%Ns)+Ns)%Ns;baseNR(TP[midI*3],TP[midI*3+2]);const trestle=BIO>0.35;const truss=!trestle&&depth<22&&(b-a)<150;const col=truss?[0x8a3b2e,0x3e6b55,0x4a5d7a][Math.floor(rand()*3)]:0x8a8378;
    bridges.push({s0:a/Ns*L,s1:b/Ns*L,mid:(a+b)/2/Ns*L,truss});
    const A0=a-4,B0=b+4;
    world.add(extrude([[-3.0,-0.95],[3.0,-0.95],[3.0,-1.9],[-3.0,-1.9]],true,A0,B0-A0+1,false,LMds(truss?0x55585e:0x9a9186)));
    const rc=truss?col:0x6a6a70;
    for(let i=A0;i<=B0;i+=2)for(const off of [-2.9,2.9]){const p=Pt(i,off,-0.95),q=Pt(i,off,0.45);beam(steel,p,q,0.1,0.1,rc);
      if(i+2<=B0){beam(steel,q,Pt(i+2,off,0.45),0.08,0.08,rc);beam(steel,Pt(i,off,-0.2),Pt(i+2,off,-0.2),0.05,0.05,rc);}}
    const pier=(i,w)=>{const p=Pt(i,0,-1.9);const gh=terrainH(p[0],p[2]);if(gh>p[1]-0.5)return;const k=((i%Ns)+Ns)%Ns;const hd=Math.atan2(TT[k*3],TT[k*3+2]);const h=p[1]-gh+3;
      boxAt(stone,p[0],gh-3+h*0.3,p[2],w+1.0,h*0.6,2.9,hd,0x8f877b);boxAt(stone,p[0],gh-3+h*0.65,p[2],w,h*0.7,2.3,hd,0x9a9286);boxAt(stone,p[0],p[1]-0.2,p[2],w+0.8,0.6,2.9,hd,0xb3ab9e);};
    if(trestle){buildTrestle(a,b,steel);}else if(truss){const P=6;let n=0;
      for(let i=a;i<b;i+=P,n++){const i2=Math.min(i+P,b);for(const off of [-3.4,3.4]){const b1=Pt(i,off,-1.0),b2=Pt(i2,off,-1.0),t1=Pt(i,off,6.4),t2=Pt(i2,off,6.4);
          beam(steel,b1,b2,0.35,0.45,col);beam(steel,t1,t2,0.4,0.45,col);beam(steel,b1,t1,0.28,0.28,col);if(n%2)beam(steel,b1,t2,0.22,0.22,col);else beam(steel,t1,b2,0.22,0.22,col);}
        beam(steel,Pt(i,-3.4,6.4),Pt(i,3.4,6.4),0.22,0.22,col);beam(steel,Pt(i,-3.4,6.4),Pt(i2,3.4,6.4),0.12,0.12,col);beam(steel,Pt(i,3.4,6.4),Pt(i2,-3.4,6.4),0.12,0.12,col);
        beam(steel,Pt(i,-3.4,-1.4),Pt(i,3.4,-1.4),0.3,0.3,col);}
      for(const off of [-3.4,3.4])beam(steel,Pt(b,off,-1.0),Pt(b,off,6.4),0.28,0.28,col);beam(steel,Pt(b,-3.4,6.4),Pt(b,3.4,6.4),0.22,0.22,col);
      pier(a,5.8);pier(b,5.8);for(let i=a+36;i<b-20;i+=36)pier(i,5);
    }else{const sp=16;let prev=null;
      for(let i=a-2;i<=b+2;i+=sp){pier(i,4.6);
        if(prev!==null){const pm=Pt(Math.round((prev+i)/2),0,-1.9),gh=terrainH(pm[0],pm[2]);const R=6.6;if(pm[1]-gh>R+3){const k=((Math.round((prev+i)/2)%Ns)+Ns)%Ns;const tx=TT[k*3],tz=TT[k*3+2],hl=Math.hypot(tx,tz);
          const cy=pm[1]-R*0.92;let last=null;for(let q=0;q<=10;q++){const an=q/10*Math.PI;const u=Math.cos(an)*R,v=Math.sin(an)*R*0.9;const pnt=[pm[0]+tx/hl*u,cy+v,pm[2]+tz/hl*u];if(last)beam(stone,last,pnt,4.6,1.1,0xa39b8e);last=pnt;}}}
        prev=i;}}
  }
  refreshCutNormals(dugList);buildTunnels(tSegs);

  /* houses (instanced prototypes) */
  const housePlacements=HOUSE_PROTO.map(()=>[]);
  function addHouse(type,x,z,rot,s,city){if(onAnyRoad(x,z,5))return false;const y=terrainH(x,z);if(type>=29){let lo=1e9,hi=-1e9;for(let i=0;i<24;i++){const a=i*0.5236,r=i<12?7.5:4,h=groundY(x+Math.cos(a)*r*s,z+Math.sin(a)*r*s);lo=Math.min(lo,h);hi=Math.max(hi,h);}if(hi-lo>2.3)return false;} /* 西部的房子只蓋在平地，不塞進岩縫 */housePlacements[type].push([x,y,z,rot,s,city]);return true;}
  const slopeOk=(x,z,lim)=>{const a=baseH(x+5,z),b=baseH(x-5,z),c=baseH(x,z+5),d=baseH(x,z-5);return Math.max(a,b,c,d)-Math.min(a,b,c,d)<lim;};

  /* stations */
  {const flat=baseH;baseH=(x,z)=>Math.min(passCut(x,z),padLift(x,z,hillLift(x,z,flat(x,z))));} /* 山城的山坡、大型建築的平地和山路挖開的山壁，見 hillside.js、pads.js、passes.js */
  const nSt=clamp(Math.floor(L/1200),2,5);const used=new Set();
  const clearAt=(ic,r)=>{for(let k=-r;k<=r;k+=2){const i=((ic+k)%Ns+Ns)%Ns;if(BR[i]>0.05||TUL[i]>0.05)return false;}return true;};
  const s0t=ti0/Ns*L,apart=cand=>stations.every(t=>railGap(cand,t.sc)>520);for(let k=0;k<nSt;k++){let sc=s0t+(k+(k?(rand()-0.5)*0.3:0))*L/nSt;let ok=false;
    /* 先在附近挑一段平緩、筆直、兩側不太斜的軌道，月台和站房才放得穩 */
    if(k){let best=1e9,at=sc;for(let d=-600;d<=600;d+=15){const cand=sc+d;if(!clearAt(idxOf(cand),60)||!apart(cand))continue;const a=frameAt(cand-30,0),b=frameAt(cand,0),c=frameAt(cand+30,0),side=frameAt(cand,20);
      const cost=Math.max(Math.abs(a.y-b.y),Math.abs(c.y-b.y))*3+Math.abs(((a.x+c.x)/2-b.x)*b.sx+((a.z+c.z)/2-b.z)*b.sz)+Math.max(0,Math.abs(terrainH(side.x,side.z)-b.y+0.4)-0.8)*1.5+Math.abs(d)/300;if(cost<best){best=cost;at=cand;ok=true;}}sc=at;}
    for(let tr=0;tr<60&&!ok;tr++){const cand=sc+(tr%2?1:-1)*Math.ceil(tr/2)*15;const ic=idxOf(cand);if(clearAt(ic,60)&&apart(cand)){sc=cand;ok=true;}}
    for(let tr=0;tr<80&&!ok;tr++){const cand=sc+(tr%2?1:-1)*Math.ceil(tr/2)*20;const ic=idxOf(cand);if(clearAt(ic,36)&&apart(cand)){sc=cand;ok=true;}}
    if(!ok)continue;let name;do{name=NAMES[Math.floor(rand()*NAMES.length)];}while(used.has(name));used.add(name);
    const st={name,sc,stopS:sc+TRAIN_LEN/2,announced:false};stations.push(st);const hill=k?planHill(st):null;if(hill){st.hill=hill;raiseHill(hill);}buildStation(st,rand,addHouse,slopeOk,steel);if(k===0)buildTown(st,rand,addHouse,steel);if(hill)buildHillTown(hill,housePlacements);buildSquare(st,housePlacements.flat(),k===0);}
  buildFalls(); /* 水壩、發電站與瀑布，要在道路和房子之前先占好位置 */
  SHADERS.ahead();
  if(HILL.towns.length||PADS.length)alpineLight.bake();releaseLanterns();
  if(!stations.length){const st={name:'青松',sc:10,stopS:10+TRAIN_LEN/2,announced:false};stations.push(st);}
  /* level crossings */
  {let want=2+(rand()<0.6?1:0);for(let tr=0;tr<120&&want>0;tr++){const sc=rand()*L;const ic=idxOf(sc);if(!clearAt(ic,40))continue;
     if(stations.some(st=>{const d=Math.abs(((sc-st.sc)%L+L)%L);return Math.min(d,L-d)<180;}))continue;if(crossings.some(c=>{const d=Math.abs(sc-c.s);return !c.town&&Math.min(d,L-d)<300;}))continue;
     const f=frameAt(sc,0);let flat=true;for(const o of [-40,-20,20,40]){const h=baseH(f.x+f.sx*o,f.z+f.sz*o);if(Math.abs(h-f.y)>6||h<waterY+1)flat=false;}if(!flat)continue;
     rand();rand();want--;if(!nearCrossing(sc,130))buildCrossing(sc);}}
  /* 野外道路、圓環與車流 */
  planWest(housePlacements.flat(),addHouse);buildRoads(housePlacements.flat(),addHouse);finishDiscs();carvePasses();pavePasses();plantTea();buildTraffic();
  buildWestern(housePlacements.flat(),addHouse);buildCrags();layPortals(tSegs);fillLake();pourFalls();buildPowerLine();

  /* fields & farms */
  const CROPS=[[0xd9b84f,0xc9a43e],[0x5f9a3a,0x4c8530],[0x9b86c9,0x5d7d3a],[0x8a6a48,0x76583a],[0x7fb24a,0x7fb24a],[0xe8c85a,0x6a9a3a]];
  const props=[],animals={cow:[],sheep:[]},fenceL=steel;
  for(let tr=0;tr<900&&fields.length<52;tr++){const a=rand()*Math.PI*2,r=120+rand()*1560;const cx=Math.cos(a)*r,cz=Math.sin(a)*r;
    const h=baseH(cx,cz);if(h<waterY+3||h>55||BIO>0.15||RD<RW+25||TOWN>0.05||MTN>0.5||FOR>0.5)continue;nearest(cx,cz);if(NT_d<45)continue;if(!slopeOk(cx,cz,4))continue;
    const hw=18+rand()*22,hd=14+rand()*16,ang=rand()*Math.PI;const ca=Math.cos(ang),sa=Math.sin(ang);let ok=true;
    for(const [u,v] of [[-hw,-hd],[hw,-hd],[-hw,hd],[hw,hd],[0,0]]){const x=cx+u*ca-v*sa,z=cz+u*sa+v*ca;nearest(x,z);const hh=baseH(x,z);if(NT_d<14||onAnyRoad(x,z,4)||hh<waterY+2.5||RD<RW+12||Math.abs(hh-h)>7)ok=false;}
    for(let u=-1;u<=1&&ok;u+=0.25)for(let v=-1;v<=1&&ok;v+=0.25)if(onAnyRoad(cx+u*hw*ca-v*hd*sa,cz+u*hw*sa+v*hd*ca,3))ok=false;
    if(!ok||fields.some(f=>Math.hypot(f.cx-cx,f.cz-cz)<f.r+Math.hypot(hw,hd)+6))continue;
    const type=Math.floor(rand()*CROPS.length);fields.push({cx,cz,ang,hw,hd,r:Math.hypot(hw,hd),type});
    const nu=Math.max(2,Math.round(hw*2/2.2)),nv=Math.max(2,Math.round(hd*2/5));const fp=[],fc=[],fi=[];const c0=new THREE.Color(CROPS[type][0]),c1=new THREE.Color(CROPS[type][1]);
    for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const u=-hw+i*2*hw/nu,v=-hd+j*2*hd/nv;const x=cx+u*ca-v*sa,z=cz+u*sa+v*ca;fp.push(x,terrainH(x,z)+0.22,z);const c=i%2?c1:c0;const jj=0.95+rand()*0.08;fc.push(c.r*jj,c.g*jj,c.b*jj);}
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a0=i*(nv+1)+j,b0=(i+1)*(nv+1)+j;fi.push(a0,a0+1,b0,b0,a0+1,b0+1);}
    const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(fp,3));fg.setAttribute('color',new THREE.Float32BufferAttribute(fc,3));fg.setIndex(fi);fg.computeVertexNormals();
    const fm=new THREE.Mesh(fg,vcMatDS);fm.receiveShadow=true;world.add(fm);
    const corners=[[-hw-1,-hd-1],[hw+1,-hd-1],[hw+1,hd+1],[-hw-1,hd+1]];
    for(let c=0;c<4;c++){const [u0,v0]=corners[c],[u1,v1]=corners[(c+1)%4];const len=Math.hypot(u1-u0,v1-v0);const n=Math.ceil(len/4);let lp=null;
      for(let q=0;q<=n;q++){if(c===0&&q>n/2-1&&q<n/2+1){lp=null;continue;}const u=lerp(u0,u1,q/n),v=lerp(v0,v1,q/n);const x=cx+u*ca-v*sa,z=cz+u*sa+v*ca;const y=terrainH(x,z);
        beam(fenceL,[x,y-0.2,z],[x,y+1.15,z],0.14,0.14,0x7a5a3c);const p=[x,y,z];if(lp){beam(fenceL,[lp[0],lp[1]+0.55,lp[2]],[x,y+0.55,z],0.07,0.1,0x8a6a48);beam(fenceL,[lp[0],lp[1]+1.0,lp[2]],[x,y+1.0,z],0.07,0.1,0x8a6a48);}lp=p;}}
    if(type===0){for(let q=0;q<5;q++){const u=(rand()-0.5)*hw*1.6,v=(rand()-0.5)*hd*1.6;const x=cx+u*ca-v*sa,z=cz+u*sa+v*ca;props.push([CyX(0.8,0.8,1.3,12).rotateY(rand()*3).translate(x,terrainH(x,z)+0.95,z),0xd8b860]);}}
    if(type===4){const n=4+Math.floor(rand()*7);const kind=rand()<0.5?'cow':'sheep';for(let q=0;q<n;q++){const u=(rand()-0.5)*hw*1.6,v=(rand()-0.5)*hd*1.6;const x=cx+u*ca-v*sa,z=cz+u*sa+v*ca;animals[kind].push([x,terrainH(x,z)+0.2,z,rand()*6.28,0.9+rand()*0.25]);}}
    if(rand()<0.55){const u=hw+10,v=(rand()-0.5)*hd;const x=cx+u*ca-v*sa,z=cz+u*sa+v*ca;nearest(x,z);if(NT_d>14&&baseH(x,z)>waterY+2)addHouse(rand()<0.5?6:Math.floor(rand()*4),x,z,ang+Math.PI/2+(rand()-0.5)*0.3,1);}
  }
  for(let q=0;q<150;q++){const a=rand()*Math.PI*2,r=200+rand()*1500;const x=Math.cos(a)*r,z=Math.sin(a)*r;const h=baseH(x,z);nearest(x,z);if(NT_d<18||h<waterY+2||h>75||RD<RW+10||TOWN>0.2||!slopeOk(x,z,5))continue;
    if(fields.some(f=>Math.hypot(f.cx-x,f.cz-z)<f.r+6))continue;addHouse(NORD>0.5&&BIO<0.3?12:BIO>0.4?westHome(x,z):Math.floor(rand()*6),x,z,rand()*6.28,0.8+rand()*0.4);}
  /* windmills */
  for(let tr=0;tr<120&&mills.length<5;tr++){const a=rand()*Math.PI*2,r=250+rand()*1300;const x=Math.cos(a)*r,z=Math.sin(a)*r;const h=baseH(x,z);nearest(x,z);if(NT_d<30||h<waterY+5||h>70||BIO>0.2||RD<RW+15||TOWN>0.05||!slopeOk(x,z,5)||onAnyRoad(x,z,8)||onPaving(x,z,10)||townSpot(x,z)||onWest(x,z,8))continue;
    const mry=rand()*6.28;const list=[];const A=grp(list,x,h,z,mry);A(Cy(1.7,2.6,10,10),0xf2ead8,0,5,0);A(Co(2.2,2.6,10),0x8c3b3b,0,11.3,0);A(Bx(1.0,1.8,0.2),0x5a3a28,0,1,2.4);for(const yy of [4,7])A(Bx(0.6,0.7,0.2),0x2c3a4a,0,yy,2.2-yy*0.07);A(Bx(4,0.25,4),0x6a4a32,0,8.2,0);meshOf(list,vcMat);
    const bl=[];const B=grp(bl,0,0,0,0);for(let q=0;q<4;q++){B(Bx(0.25,6.5,0.12),0x6a4a32,0,3.4,0,0,0,0).rotateZ(q*Math.PI/2);B(Bx(1.1,5.2,0.05),0xf2ead8,0.55,3.9,0.05).rotateZ(q*Math.PI/2);}
    B(CyZ(0.35,0.35,0.8,8),0x5a3a28,0,0,0);const blades=new THREE.Mesh(mergeGeos(bl),vcMatDS);blades.castShadow=true;const holder=new THREE.Group();holder.position.set(x,h+10.2,z);holder.rotation.y=mry;
    const hub=new THREE.Group();hub.position.set(0,0,2.4);hub.add(blades);holder.add(hub);world.add(holder);mills.push(blades);}
  /* station villages done inside buildStation; flush houses */
  {let ch=0;for(let tr=0;tr<300&&ch<1;tr++){const f=frameAt(rand()*L,(rand()<0.5?1:-1)*(40+rand()*70));const h=baseH(f.x,f.z);if(NORD<0.65||BIO>0.2||h<waterY+3||RD<RW+12)continue;nearest(f.x,f.z);if(NT_d<30||!slopeOk(f.x,f.z,4))continue;addHouse(13,f.x,f.z,f.hd+Math.PI/2,1.3);ch++;}
   let wt=0,wp=0;for(let tr=0;tr<500&&(wt<2||wp<4);tr++){const f=frameAt(rand()*L,(rand()<0.5?1:-1)*(wt<2?9+rand()*4:30+rand()*120));const h=baseH(f.x,f.z);if(BIO<0.55||h<waterY+5||RD<RW+20)continue;nearest(f.x,f.z);if(NT_d<8||!slopeOk(f.x,f.z,3)||onAnyRoad(f.x,f.z,4))continue;const y=terrainH(f.x,f.z);if(wt<2){const L3=[];waterTower(L3,f.x,y,f.z);meshOf(L3,vcMat);wt++;}else{windpump(f.x,y,f.z,rand()*6.28);wp++;}}}
  buildTrackFence();buildYards(housePlacements);buildLawn(housePlacements.flat());
  flushHouses(housePlacements);
  meshOf(props,vcMat);
  animals.cow.push(...yardStock);flushAnimals(animals);SHADERS.ahead();

  /* vegetation：地形已經畫好，直接查格子，不必再算一次公式 */
  const landAt=(x,z)=>{const G=GROUND,q=Math.max(0,groundCell(x,z));BIO=G.bio[q];RIV=G.riv[q];MTN=G.mtn[q];FOR=G.forest[q];TOWN=G.town[q];NORD=zW(x,z,2.05,1.3);nearest(x,z);return groundY(x,z);};
  const P={pine:[],broad:[],birch:[],autumn:[],bush:[],cactus:[],youngCactus:[],pear:[],agave:[],spruce:[],sage:[],barrel:[],bunch:[]},rocks=[],flowers=[],tufts=[],reeds=[];
  const inField=(x,z)=>fields.some(f=>{const dx=x-f.cx,dz=z-f.cz;const ca=Math.cos(f.ang),sa=Math.sin(f.ang);const u=dx*ca+dz*sa,v=-dx*sa+dz*ca;return Math.abs(u)<f.hw+3&&Math.abs(v)<f.hd+3;});
  for(let q=0;q<34000;q++){const x=(rand()-0.5)*4700,z=(rand()-0.5)*4700;const f=noise(x/180+7,z/180-3,3);if(rand()>Math.max(smooth(0.4,0.66,f)*0.9+0.06,zW(x,z,2.75,0.8)*0.95))continue;
    const h=landAt(x,z);if(NT_d<9||h<waterY+1.2||h>165-MTN*30||RIV>0.6||TOWN>0.35)continue;const bio=BIO;if(inField(x,z))continue;const rr=rand();
    let k;if(NORD>0.5&&bio<0.3){k=rr<0.6?'spruce':rr<0.85?'birch':rr<0.95?'pine':'bush';}else if(bio>0.5){if(rr<0.5)continue;k=rr<0.78?'cactus':'sage';}else if(h>75)k=rr<0.85?'pine':'bush';else if(rr<0.3)k='pine';else if(rr<0.58)k='broad';else if(rr<0.7)k='birch';else if(rr<0.8)k='autumn';else k='bush';
    P[k].push([x,h,z,(0.75+rand()*0.75)*(1+FOR*0.7),rand()]);}
  for(let q=0;q<2000;q++){const x=(rand()-0.5)*4350,z=(rand()-0.5)*4350;const h=landAt(x,z);if(NT_d<8||h<waterY-1)continue;if(BIO<0.3&&rand()<0.5)continue;rocks.push([x,h,z,0.6+rand()*(BIO>0.3?4:2.2),rand()*6,BIO]);}
  for(let q=0;q<22000&&flowers.length<9000;q++){const x=(rand()-0.5)*3300,z=(rand()-0.5)*3300;if(noise(x/90-11,z/90+5,2)<0.55)continue;const h=landAt(x,z);if(NT_d<5||h<waterY+2.5||h>60||BIO>0.3||RIV>0.4)continue;flowers.push([x,h,z,rand()]);}
  for(let q=0;q<30000&&tufts.length<15000;q++){const s=rand()*L;const f=frameAt(s,(rand()<0.5?-1:1)*(4.5+Math.pow(rand(),1.6)*140));const h=landAt(f.x,f.z);if(h<waterY+1.5||BIO>0.5||RIV>0.5||h>120)continue;if(NT_d<4.2)continue;tufts.push([f.x,h,f.z,rand()]);}
  for(let q=0;q<13500&&reeds.length<2250;q++){const i=Math.floor(rand()*rivX.length);const x=rivX[i]+(rand()-0.5)*90,z=rivZ[i]+(rand()-0.5)*90;const h=landAt(x,z);if(h<waterY-0.8||h>waterY+1.8||NT_d<6)continue;reeds.push([x,h,z,rand()]);}
  for(let q=0;q<6700&&reeds.length<3800;q++){const x=(rand()-0.5)*3600,z=(rand()-0.5)*3600;const h=landAt(x,z);if(h<waterY-0.6||h>waterY+1.5||NT_d<6)continue;reeds.push([x,h,z,rand()]);}
  const shrooms=[];for(let q=0;q<9000&&shrooms.length<300;q++){const s=rand()*L;const f=frameAt(s,(rand()<0.5?-1:1)*(6+rand()*60));const h=landAt(f.x,f.z);if(FOR<0.4||h<waterY+1.5||NT_d<5)continue;shrooms.push([f.x,h,f.z,rand()]);}
  {const pts=[];for(let q=0;q<13500&&pts.length<6800;q++){const s=rand()*L;const f=frameAt(s,(rand()<0.5?-1:1)*(5+rand()*45));const h=landAt(f.x,f.z);if(FOR<0.35&&TOWN<0.3)continue;if(h<waterY)continue;pts.push(f.x,h+0.8+rand()*3,f.z);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));flies=new THREE.Points(g,flyMat);flies.userData.base=new Float32Array(pts);flies.frustumCulled=false;world.add(flies);}
  const col=new THREE.Color();
  const tint=(v)=>new THREE.Color(0.85+v*0.3,0.85+v*0.3,0.85+v*0.25);
  /* 每棵樹的深淺與黃綠各有不同 */
  const treeTint=(k,v)=>{const a=(v*17.31)%1,b=(v*41.7)%1;return k==='autumn'?new THREE.Color([0xffffff,0xffd0a0,0xffb0a0][Math.floor(v*3)]).multiplyScalar(0.8+0.3*a):new THREE.Color(0.70+0.42*a+0.16*b,0.76+0.38*a,0.72+0.36*a-0.14*b);};
  growWoodland(P,inField,housePlacements,rocks);
  for(const k in P)P[k]=P[k].filter(p=>{nearest(p[0],p[2]);return !onPaving(p[0],p[2],3.5)&&!onPortal(1.6)&&!townSpot(p[0],p[2])&&!onAnyRoad(p[0],p[2],1.5)&&!onStation(p[0],p[2],9)&&groundSteep(p[0],p[2])<0.26;});
  // 自然林對齊實際繪出的地形三角面。城鎮樹穴另有鋪面高度。
  for(const k in P)for(const p of P[k])p[1]=groundY(p[0],p[2]);
  for(const t of townTrees)P[t.kind].push(t.at);
  canopy.bake(P);
  const cards=[];
  for(const k in P){const arr=P[k],shots=SHOTS_OF[k];if(!arr.length)continue;
    const size=p=>p[3]*(shots&&k!=='bush'?2.3:1);
    /* 鏡頭到不了的山坡只種影像；沿線的樹近看是立體的，拉遠才換成影像 */
    const solid=shots?arr.filter(p=>trackDist(p[0],p[2])<215):arr,near=new Set(solid);
    if(shots)for(const p of arr)cards.push([p[0],p[1]-0.3,p[2],size(p),shots[Math.floor(p[4]*997)%shots.length],treeTint(k,p[4]),near.has(p)]);
    const list=solid.map(p=>{const s=size(p);dummy.position.set(p[0],p[1]-(shots?0.3:0.055),p[2]);dummy.rotation.set(0,p[4]*6.28,0);dummy.scale.set(s,s,s);dummy.updateMatrix();return [dummy.matrix.clone(),treeTint(k,p[4])];});
    if(shoots[k]){
      const nearby=list.filter(([m])=>{nearest(m.elements[12],m.elements[14]);return NT_d<44;});
      closePlants(nearby,shoots[k],shootFinish,31);
    }
    const nd=NEEDLE.has(k);
    if(DESERT_PROTO[k]){plantDesert(k,list);continue;}
    if(!shots){flushIM(list,TREE_PROTO[k],vcFlat,true);continue;}
    if(TREE_PROTO[k])plantTrees(list,TREE_PROTO[k],barkMat,barkDepth);
    plantTrees(list,TREE_LEAF[k],nd?needleMat:leafMat,nd?needleDepth:leafDepth);
  }
  plantShots(cards);
  const rockL=rocks.filter(p=>{nearest(p[0],p[2]);return !onPortal(1.5)&&!onLawn(p[0],p[2])&&!onTrackbed(p[0],p[2],2)&&!onStation(p[0],p[2],4);}).filter(p=>groundSteep(p[0],p[2])<0.2&&!onAnyRoad(p[0],p[2],p[3])).map(p=>{dummy.position.set(p[0],p[1]+p[3]*0.15,p[2]);dummy.rotation.set(p[4],p[4]*2,0);dummy.scale.set(p[3],p[3]*0.7,p[3]*1.1);dummy.updateMatrix();return [dummy.matrix.clone(),p[5]>0.3?0xb08060:[0x8a8580,0x9a948c,0x7d7a76][Math.floor(p[4])%3]];});
  flushIM(rockL,screeGeometry,boulderMat,true);
  const wild=p=>{nearest(p[0],p[2]);return !paved(p[0],p[2])&&!townSpot(p[0],p[2])&&!onTrackbed(p[0],p[2])&&!onLawn(p[0],p[2])&&!onAnyRoad(p[0],p[2],0.3);};
  const fcs=[0xff9ec7,0xfff176,0xffffff,0xb39ddb,0xff8a65];
  flushIM(flowers.filter(wild).map(p=>{dummy.position.set(p[0],p[1]+0.11,p[2]);dummy.rotation.set(0,0,0);dummy.scale.setScalar(0.43*(0.7+p[3]*0.6));dummy.updateMatrix();return [dummy.matrix.clone(),fcs[Math.floor(p[3]*fcs.length)]];}),FLOWER_PROTO,vcFlat,false);
  flushIM(tufts.filter(wild).map(p=>{dummy.position.set(p[0],p[1]-0.05,p[2]);dummy.rotation.set(0,p[3]*6.28,0);dummy.scale.setScalar(0.8+p[3]*0.8);dummy.updateMatrix();return [dummy.matrix.clone(),tint(p[3])];}),TALL_GEO,tuftMat,false,null,120);
  flushIM(reeds.filter(p=>!drowned(p[0],p[2])).map(p=>{dummy.position.set(p[0],p[1]-0.1,p[2]);dummy.rotation.set(0,p[3]*6.28,0);dummy.scale.set(1.2,2.4+p[3]*1.5,1.2);dummy.updateMatrix();return [dummy.matrix.clone(),[0xb8c890,0xd8c890,0xa0b080][Math.floor(p[3]*3)]];}),TALL_GEO,tuftMat,false,null,120);

  flushIM(shrooms.map(p=>{dummy.position.set(p[0],p[1]-0.05,p[2]);dummy.rotation.set(0,p[3]*6.28,0);dummy.scale.setScalar(0.16*(0.7+p[3]*1.6));dummy.updateMatrix();return [dummy.matrix.clone(),0xffffff];}),SHROOM_PROTO,vcFlat,true);
  flushIM(steel,unitBox,whiteMat,true);flushIM(stone,unitBox,stoneMat,true);

  /* birds */
  const wingG=new THREE.BufferGeometry();wingG.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0.25,0,0,-0.25,1.1,0,0.05],3));wingG.computeVertexNormals();
  const birdMat=TM({color:0x2d2d33,side:THREE.DoubleSide});
  for(let f=0;f<7;f++){const fl={cx:(rand()-0.5)*2400,cz:(rand()-0.5)*2400,cy:70+rand()*90,R:60+rand()*120,sp:(0.08+rand()*0.08)*(rand()<0.5?1:-1),a:rand()*6.28,birds:[]};
    const n=5+Math.floor(rand()*6);for(let b=0;b<n;b++){const g=new THREE.Group();const wl=new THREE.Mesh(wingG,birdMat),wr=new THREE.Mesh(wingG,birdMat);wr.scale.x=-1;g.add(wl,wr);
      const body=new THREE.Mesh(Bx(0.18,0.14,0.7),birdMat);g.add(body);g.scale.setScalar(1.4);world.add(g);fl.birds.push({g,wl,wr,o:[(rand()-0.5)*14,(rand()-0.5)*6,(rand()-0.5)*14],ph:rand()*6});}flocks.push(fl);}
  /* balloons */
  for(let b=0;b<4;b++){const g=new THREE.Group();const sg=new THREE.SphereGeometry(7,16,12);sg.scale(1,1.2,1);const cA=new THREE.Color([0xe74c3c,0x3498db,0xf1c40f,0x9b59b6][Math.floor(rand()*4)]),cB=new THREE.Color(0xfdf6e3);
    const pa=sg.attributes.position,ca=new Float32Array(pa.count*3);for(let i=0;i<pa.count;i++){const s=Math.floor((Math.atan2(pa.getX(i),pa.getZ(i))+Math.PI)/(Math.PI*2)*8);const c=s%2?cA:cB;ca[i*3]=c.r;ca[i*3+1]=c.g;ca[i*3+2]=c.b;}
    sg.setAttribute('color',new THREE.BufferAttribute(ca,3));const env=new THREE.Mesh(sg,vcMat);env.position.y=12;g.add(env);
    const bl=[];const A=grp(bl,0,0,0,0);A(Bx(1.8,1.3,1.8),0x8a6a48,0,0,0);for(const [dx,dz] of [[-0.8,-0.8],[0.8,-0.8],[-0.8,0.8],[0.8,0.8]])A(Cy(0.03,0.03,5.2,4),0x444444,dx*1.6,3.2,dz*1.6,dz*0.25,0,-dx*0.25);
    g.add(new THREE.Mesh(mergeGeos(bl),vcMat));const bal={g,a:rand()*6.28,R:400+rand()*800,y:150+rand()*90,sp:0.01+rand()*0.01,ph:rand()*6};world.add(g);balloons.push(bal);}
  /* boats */
  for(let tr=0;tr<900&&boats.length<8;tr++){const x=(rand()-0.5)*3600,z=(rand()-0.5)*3600;const h=baseH(x,z);if(h>waterY-2.5||drowned(x,z)||HYDRO.view&&Math.hypot(x-HYDRO.view.x,z-HYDRO.view.z)<190)continue;nearest(x,z);if(NT_d<20)continue;
    const list=[];const A=grp(list,0,0,0,0);A(Bx(1.6,0.6,4.2),0xf5f5f0,0,0.2,0);A(Bx(1.7,0.12,4.3),0x2f5d8c,0,0.5,0);A(Co(0.8,1.2,4).rotateX(Math.PI/2).rotateY(Math.PI/4),0xf5f5f0,0,0.2,2.6);A(Cy(0.06,0.06,5,6),0x6a4a32,0,2.9,0.3);
    const sail=new THREE.BufferGeometry();sail.setAttribute('position',new THREE.Float32BufferAttribute([0,0.9,0.4,0,5.2,0.35,0,0.9,-1.9],3));sail.computeVertexNormals();A(sail,0xfdfdf8,0,0,0);
    const m=new THREE.Mesh(mergeGeos(list),vcMatDS);m.position.set(x,waterY,z);m.castShadow=true;world.add(m);boats.push({m,ph:rand()*6,ry:rand()*6.28});}

  buildRailside(rand);
  lightSites();buildMinimap();splitBig();listCasters();resetGrass();
  $('seedTxt').textContent='地圖種子 #'+sd+' · 鐵道 '+(L/1000).toFixed(1)+' km · '+stations.length+' 站 · '+bridges.length+' 座橋 · '+tunnels.length+' 條隧道';
}
