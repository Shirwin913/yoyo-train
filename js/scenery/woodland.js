/* 沿線的花草、灌木、行道樹與岩石 */
'use strict';

// 共用一簇野花和兩支細穗的頂點。沿線只放變換矩陣，風向和草叢共用。
function meadowGeometry(){
  const p=[],c=[],n=[],col=new THREE.Color();
  function tri(a,b,d,hex){
    col.set(hex);
    for(const v of [a,b,d]){
      p.push(...v);c.push(col.r,col.g,col.b);n.push(0,1,0);
    }
  }
  function stem(x,h,z,bend){
    const a=[x-0.008,-0.06,z],b=[x+0.008,-0.06,z],t=[x+bend,h,z+0.05];
    const mid=[x+bend*0.31,h*0.52,z+0.02];
    tri(a,b,t,0x596833);
    tri([mid[0],mid[1],z],[mid[0],mid[1],z+0.04],t,0x798746);
    for(const s of [-1,1]){
      tri([x,0.14,z],[x+s*0.10,0.32,z-0.05],[x+s*0.23,0.39,z],0x73804a);
      tri([x,0.14,z],[x+s*0.10,0.29,z+0.03],[x+s*0.23,0.39,z],0x4b6230);
    }
    return t;
  }
  for(const [x,h,z,dx] of [[0,0.74,0,0.09],[-0.11,0.56,0.09,-0.11],[0.18,0.48,-0.1,0.16]]){
    const t=stem(x,h,z,dx);
    const at=(r,a,y)=>[t[0]+r*Math.cos(a),h+y+r*(0.48*Math.sin(a)+dx*2*Math.cos(a)),t[2]+r*Math.sin(a)];
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,tip=at(0.084,a,0.018+0.009*Math.sin(i*4));
      const l=at(0.066,a-0.30,0.012),r=at(0.066,a+0.30,0.012);
      tri(t,l,tip,0xfffdeb);tri(t,tip,r,0xffedd6);
      tri([t[0],h+0.024,t[2]],at(0.028,a,0.009),at(0.028,a+Math.PI/4,0.009),0xeaa032);
    }
  }
  for(const s of [-1,1]){
    const [x,h,z]=stem(s*0.25,0.79+s*0.07,0.23,s*0.17);
    for(let j=0;j<9;j++){
      const y=h+j*0.019,u=x+s*j*0.007;
      tri([u,y,z],[u+0.014,y,z+0.018],[u+(j%2?1:-1)*0.042,y+0.085,z-0.015],j%2?0xd3aa63:0xffdea1);
    }
  }
  const g=new THREE.BufferGeometry();
  for(const [name,data] of [['position',p],['normal',n],['color',c]])
    g.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
  return g;
}
const meadow=meadowGeometry();
function growMeadow(){
  const rnd=mulberry32(seed^0x86ad),patches=[];
  for(const side of [-1,1])for(let s=0;s<L;s+=3+9*rnd()){
    const band=4.9+3.7*rnd(),color=[0xfffdf2,0xffba75,0xfff8dd,0xe7c3ff][Math.floor(rnd()*4)];
    for(let i=0;i<14;i++){
      const q=s+(rnd()-0.5)*4.2,idx=idxOf(q);
      if(BR[idx]>0.1||TUL[idx]>0.1)continue;
      const f=frameAt(q,side*(band+1.9*(rnd()-0.5))),{x,z}=f,h=terrainH(x,z);
      if(BIO>0.32||h>122||!grassOk(x,z,h))continue;
      dummy.position.set(x,h-0.04,z);dummy.rotation.set(0,6.28*rnd(),0);
      dummy.scale.setScalar(0.7+0.63*rnd());dummy.updateMatrix();
      patches.push([dummy.matrix.clone(),rnd()<0.8?color:0xfff1c4]);
    }
  }
  flushIM(patches,meadow,grassMat,false,null,96);
}

// 乾燥緩坡的母株周圍混生幼株、龍舌蘭和岩塊；主幹間保留空地。
let canyonView=null;
function growDesert(P,rocks,inField,clear){
  const rnd=mulberry32(seed^0xcac7),noise=makeNoise(mulberry32(seed^2975));
  const used=new Set(),cell=(x,z)=>Math.floor(x/2.25)*4096+Math.floor(z/2.25);
  canyonView=null;
  function suitable(x,z){
    const q=groundCell(x,z);
    if(q<0||GROUND.bio[q]<0.52||GROUND.riv[q]>0.16||GROUND.town[q]>0.05||
      groundY(x,z)<waterY+4||groundSteep(x,z)>0.105||used.has(cell(x,z)))return false;
    nearest(x,z);
    return NT_d>5.8&&!onPaving(x,z,2)&&!townSpot(x,z)&&clear(x,z)&&!inField(x,z);
  }
  function cluster(x,z,close){
    if(!suitable(x,z))return;
    const h=groundY(x,z),q=groundCell(x,z),vigor=noise(x/57,z/57,3)+0.21*GROUND.flow[q];
    if(vigor<0.32||rnd()>vigor+0.23)return;
    const dist=NT_d,along=NT_i*L/Ns,adult=rnd()<0.61,scale=0.67+0.65*rnd();
    P[adult?'cactus':'youngCactus'].push([x,h,z,scale,rnd()]);
    used.add(cell(x,z));
    let count=0;
    for(let j=0;j<(close?14:6);j++){
      const a=rnd()*6.283,d=1.35+6*rnd()**1.6,u=x+d*Math.cos(a),v=z+d*Math.sin(a);
      if(!suitable(u,v)||Math.abs(groundY(u,v)-h)>2.25)continue;
      used.add(cell(u,v));count++;
      const roll=rnd(),y=groundY(u,v);
      if(roll<0.22)rocks.push([u,y,v,0.21+rnd()*0.76,rnd()*6,1]);
      else{
        const kind=roll<0.30?'youngCactus':roll<0.47?'pear':roll<0.62?'agave':roll<0.74?'barrel':roll<0.87?'sage':'bunch';
        P[kind].push([u,y,v,(kind==='youngCactus'?0.49:0.76)+rnd()*0.63,rnd()]);
      }
    }
    if(!close||!adult||dist<8||dist>22||BR[idxOf(along)]>0.1||TUL[idxOf(along)]>0)return;
    const f=frameAt(along,0),side=Math.sign((x-f.x)*f.sx+(z-f.z)*f.sz);
    const score=count+2*scale-Math.abs(f.y-h)*2-Math.abs(dist-13)*0.33;
    if(!canyonView||score>canyonView.score)canyonView={score,along,side,x,z,h,dist};
  }
  const sites=P.cactus;P.cactus=[];
  P.sage=P.sage.filter(([x,,z])=>suitable(x,z));
  for(const [x,,z] of P.sage)used.add(cell(x,z));
  for(const side of [-1,1])for(let s=0;s<L;s+=6+10*rnd()){
    const i=idxOf(s);
    if(zoneArr[i]!==4||BR[i]>0.15||TUL[i]>0)continue;
    const f=frameAt(s,side*(7+41*rnd()**1.4));
    cluster(f.x,f.z,true);
  }
  for(const [x,,z] of sites)cluster(x,z,false);
  // 乾草與鼠尾草順著淺溝長成一片片，草叢之間露出沙地。
  for(const side of [-1,1])for(let s=0;s<L;s+=1.1+1.8*rnd()){
    const i=idxOf(s);if(zoneArr[i]!==4||BR[i]>0.15||TUL[i]>0)continue;
    const f=frameAt(s,side*(5.6+30*rnd()**1.7)),{x,z}=f,q=groundCell(x,z);
    if(q<0||GROUND.bio[q]<0.5||GROUND.riv[q]>0.2||GROUND.town[q]>0.05||noise(x/17,z/17,3)<0.44||groundSteep(x,z)>0.16||used.has(cell(x,z)))continue;
    nearest(x,z);if(NT_d<4.6||onPaving(x,z,1)||townSpot(x,z)||!clear(x,z)||inField(x,z))continue;
    P[rnd()<0.86?'bunch':'sage'].push([x,groundY(x,z),z,0.7+0.7*rnd(),rnd()]);
  }
}

function growWoodland(P,inField,houses,rocks) {
  nearFoliage.length=0;
  growUnderstory(inField);
  growMeadow();
  growScree(inField);
  growOutcrops();
  const rnd=mulberry32(seed^5478), fence=[], homes=houses.flat(), taken=new Set(), lot=(x,z)=>Math.floor(x/8)*4096+Math.floor(z/8);
  for(const p of homes)for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)taken.add(lot(p[0]+i*8,p[2]+j*8));
  const clear=(x,z)=>!taken.has(lot(x,z))&&!crossings.some(c=>onCrossingRoad(c,x,z,1.8));
  growDesert(P,rocks,inField,clear);
  growForest(P,inField,clear);

  // 後院外的果樹和防風林斷續分布，保留屋後空地與通往田野的視線。
  const edge=makeNoise(mulberry32(seed^0x6423)),fruit=mulberry32(seed^7081);
  for(const side of [-1,1])for(let i=0;i<350;i++){
    const f=frameAt(stations[0].sc+(fruit()-0.5)*375,side*(76+fruit()*67));
    const {x,z}=f,y=groundY(x,z),q=groundCell(x,z);
    const shelter=edge(x/46,z/49,3);
    if(q<0||shelter<0.43||GROUND.town[q]<0.45||GROUND.riv[q]>0.16||groundSteep(x,z)>0.12||
       y<waterY+2||trackDist(x,z)<74||!clear(x,z)||inField(x,z)||townSpot(x,z))continue;
    const kind=fruit()<0.22?'bush':fruit()<0.15?'autumn':shelter>0.63?'birch':'broad';
    P[kind].push([x,y,z,kind==='bush'?1.5:0.68+fruit()*0.65,fruit()]);
  }

  // 近景混合灌木、白樺與雲杉，不把樹種在站房和道路上。
  for(let i=0;i<2600;i++){
    const s=rnd()*L,f=frameAt(s,(rnd()<0.5?-1:1)*(10+45*rnd()));
    const {x,z}=f,h=terrainH(x,z);
    if(NT_d<9||TOWN>0.1||BIO>0.3||h>132||h<waterY+1||RIV>0.5||!clear(x,z)||inField(x,z))continue;
    if(homes.some(p=>(x-p[0])**2+(z-p[2])**2<100))continue;
    const kind=rnd()<0.33?'bush':rnd()<0.28?'birch':NORD>0.35?'spruce':'broad';
    P[kind].push([x,h,z,0.8+0.85*rnd(),rnd()]);
  }
  // 小鎮後院與路基之間的矮籬、木欄和行道樹。
  for(const side of [-1,1]){
    let prev=null;
    for(let q=-178;q<=178;q+=2.5){
      const s=stations[0].sc+q, f=frameAt(s,side*11.8);
      const {x,z}=f,y=terrainH(x,z);
      if((side>0&&Math.abs(q)<48)||!clear(x,z)||NT_d<10||y<waterY+1||Math.abs(y-f.y)>2||
         BR[idxOf(s)]>0.2||TUL[idxOf(s)]>0.1){prev=null;continue;}
      boxAt(fence,x,y+0.42,z,0.13,1.18,0.13,f.hd,0x65503b);
      if(prev)for(const h of [0.37,0.81])beam(fence,[prev.x,prev.y+h,prev.z],[x,y+h,z],0.075,0.115,0x79634e);
      prev={x,y,z};
      if(rnd()<0.18)P[rnd()<0.67?'broad':'birch'].push([x,y,z,0.88+rnd()*0.43,rnd()]);
      if(rnd()<0.68)for(let j=0;j<3;j++){
        const b=frameAt(s+j*0.8,side*(10.4+rnd()*0.6));
        P.bush.push([b.x,terrainH(b.x,b.z),b.z,1.1+0.85*rnd(),rnd()]);
      }
    }
  }
  flushIM(fence,unitBox,whiteMat,true);
}

/* 岩塊：從球體切下許多斜面，留下平整的斷面與稜角 */
function brokenRock(detail,key,flat){
  const g=new THREE.IcosahedronGeometry(1,detail),v=g.attributes.position,r=mulberry32(key),p=new THREE.Vector3(),cuts=[];
  for(let i=0;i<15;i++){const y=1-2*(i+0.5)/15,a=i*2.4+r()*0.9,k=Math.sqrt(1-y*y);cuts.push([new THREE.Vector3(Math.cos(a)*k,y+(r()-0.5)*0.3,Math.sin(a)*k).normalize(),0.60+0.32*r()]);}
  for(let i=0;i<v.count;i++){
    p.fromBufferAttribute(v,i).normalize();let far=1.08;
    for(const [n,d] of cuts){const c=n.dot(p);if(c>0.05)far=Math.min(far,d/c);}
    far+=0.018*Math.sin(9*p.x+5*p.z)*Math.cos(7*p.y+3*p.x);
    v.setXYZ(i,p.x*far,p.y*far*flat,p.z*far);
  }
  g.computeVertexNormals();
  // 保留斷面與稜角，只把小三角形間生硬的法線落差柔化。
  const normals=g.attributes.normal,avg=new Map(),q=new THREE.Vector3(),keys=[];
  for(let i=0;i<v.count;i++){
    const key=q.fromBufferAttribute(v,i).toArray().map(x=>Math.round(x*10000)).join(',');
    if(!avg.has(key))avg.set(key,new THREE.Vector3());
    avg.get(key).add(q.fromBufferAttribute(normals,i));keys.push(key);
  }
  keys.forEach((key,i)=>{
    q.fromBufferAttribute(normals,i).lerp(avg.get(key).normalize(),0.45).normalize();
    normals.setXYZ(i,q.x,q.y,q.z);
  });
  return g;
}
const cragGeometry=brokenRock(3,77,1);
const screeGeometry=brokenRock(4,2041,0.86);

// 崖面岩階沿等高線排列。同一組共用節理方向，岩塊嵌入坡面以免懸空。
const slabGeometry=brokenRock(1,237,1);
const slabMat=stoneMaterial(0.082);
{
  const rock=slabMat.onBeforeCompile;
  slabMat.onBeforeCompile=sh=>{rock(sh);alpineLight.apply(sh,'stoneP');};
  slabMat.customProgramCacheKey=()=>'ridge-slab';
}
function growOutcrops(){
  const rnd=mulberry32(seed^533),veins=makeNoise(mulberry32(seed^9008));
  const slabs=[],g=GROUND,n=new THREE.Vector3();
  for(let i=0;i<g.y.length;i+=3){
    const x=g.y[i],h=g.y[i+1],z=g.y[i+2],q=i/3,steep=1-g.n[i+1];
    if(steep<0.20||h<waterY+4||h>142-42*g.mtn[q]||g.town[q]>0.1||g.bio[q]>0.35)continue;
    const distance=trackDist(x,z);
    if(distance<35||distance>510)continue;
    const seam=veins((x+z*0.33)/58,(h+z*0.18)/28,3);
    if(rnd()>0.30*smooth(0.39,0.63,seam))continue;
    const yaw=Math.atan2(g.n[i],g.n[i+2]),dx=Math.cos(yaw),dz=-Math.sin(yaw);
    const span=5+6*rnd(),dip=0.16+0.72*(seam-0.5),tilt=-Math.asin(g.n[i+1]);
    for(let j=-2;j<=2;j++){
      const offset=j*span*0.61,px=x+dx*offset,pz=z+dz*offset,py=groundY(px,pz);
      if(py<waterY+1||groundSteep(px,pz)<0.15||Math.abs(py-h)>11||trackDist(px,pz)<32)continue;
      groundNormal(px,pz,n);
      const width=span*(1-0.19*Math.abs(j)),depth=width*(0.28+0.27*rnd());
      dummy.position.set(px,py,pz).addScaledVector(n,-depth*0.47);
      dummy.rotation.set(tilt+0.12*rnd(),yaw+0.18*(rnd()-0.5),dip+0.13*rnd(),'YXZ');
      dummy.scale.set(width,width*(0.75+1.12*rnd()),depth);
      dummy.updateMatrix();
      slabs.push([dummy.matrix.clone(),new THREE.Color(0x827e79).multiplyScalar(0.92+0.14*rnd())]);
    }
  }
  dummy.rotation.set(0,0,0,'XYZ');
  flushIM(slabs,slabGeometry,slabMat,true,null,170);
}

function growScree(inField){
  const rnd=mulberry32(seed^7261),clusters=[];
  for(const side of [-1,1])for(let s=0;s<L;s+=4.5+9*rnd()){
    const band=5.2+rnd()*3.9,base=0.73+rnd()*0.79;
    const yaw=rnd()*Math.PI;
    for(let i=0;i<9;i++){
      const offset=side*(band+(rnd()-0.5)*2.5),q=s+(rnd()-0.5)*4.7;
      const f=frameAt(q,offset),{x,z}=f,h=terrainH(x,z);
      const size=base*(i<2?1:0.17+0.39*rnd());
      if(TOWN>0.2||BR[idxOf(q)]>0.12||TUL[idxOf(q)]>0.1||NT_d<3.65+1.35*size||
        h<waterY+0.3||RIV>0.43||inField(x,z)||!grassOk(x,z,h))continue;
      const tint=new THREE.Color(BIO>0.35?0xb7805a:0x888682).multiplyScalar(0.68+rnd()*0.39);
      dummy.position.set(x,h+0.16*size,z);
      dummy.rotation.set(rnd()*0.36-0.18,yaw+0.7*rnd(),rnd()*0.5-0.25,'YXZ');
      dummy.scale.set(size,size*(0.55+0.36*rnd()),size*(0.61+0.46*rnd()));dummy.updateMatrix();
      clusters.push([dummy.matrix.clone(),tint]);
    }
  }
  dummy.rotation.set(0,0,0,'XYZ');
  flushIM(clusters,screeGeometry,boulderMat,true,null,130);
}

