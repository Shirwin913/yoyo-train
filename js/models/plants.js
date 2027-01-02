/* 樹木、花草、岩石模型 */
'use strict';

/* ================= prototypes ================= */
const TREE_PROTO={},TREE_LEAF={};
/* 樹葉和針葉的貼圖要等照片解開才畫得出來，先放一張空的，由 paintLeaves() 補上 */
const LEAF_TEX=crispTexture({width:1,height:1,data:new Uint8Array(4)},0.45);
const fillTexture=(tex,made)=>{tex.image=made.image;tex.mipmaps=made.mipmaps;tex.needsUpdate=true;};
/* 去背小圖裡的位置：枝條 [左, 上, 寬, 高, 枝條根部的橫向位置]，朝上長；葉子十片排成一直排，葉柄在左 */
const SPRIG=[[3,8,239,279,120],[363,61,49,138,19],[472,1,298,342,166],[313,225,139,147,51],[126,371,342,391,178],[458,425,334,390,160]];
/* 小圖先做成七種亮度；一片片調亮度會慢上幾百倍 */
let leafSheets=null;
const DIM=[0.54,0.68,0.82,0.96,1.10,1.24,1.38],sheetOf=dim=>leafSheets[clamp(Math.round((dim-DIM[0])/0.14),0,DIM.length-1)];
function makeSheets(){leafSheets=DIM.map(v=>{const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.filter='brightness('+v+')';g.drawImage(PHOTO.leaves,0,0);return c;});}
function broadleafTexture(){
  const c=document.createElement('canvas'),r=mulberry32(310);
  c.width=c.height=2048;
  const g=c.getContext('2d');
  g.translate(1024,1024);
  /* 一根根短枝從枝條末端往外散開，枝與枝之間留下空隙 */
  for(let i=0;i<74;i++){
    const from=i<8?40:150+640*Math.sqrt(r()),face=i*2.4+r()*0.9;
    g.save();g.rotate(face);g.translate(from,0);g.rotate((r()-0.5)*2.0);
    const span=Math.min(150+190*r(),1010-from);if(span<70){g.restore();continue;}
    g.lineWidth=5;g.strokeStyle='#8d745a';
    g.beginPath();g.moveTo(-60,-6);g.quadraticCurveTo(0.44*span,17,span,0);g.stroke();
    const n=Math.round(span/24);
    for(let j=0;j<n;j++){
      const u=(j+1)/n,side=j===n-1?0:(j%2)*2-1,l=(70+r()*44)*(1-0.22*u),w=l*(0.46+0.10*r()),dim=0.84+0.52*r();
      g.save();g.translate(u*span,34*u*(1-u));g.rotate(side*(0.55+0.55*r())+(r()-0.5)*0.3);
      g.drawImage(sheetOf(dim),815,Math.floor(r()*10)*102+1,200,100,-l*0.05,-w/2*(r()<0.5?-1:1),l,w*(r()<0.5?-1:1));
      g.restore();
    }
    g.restore();
  }
  return crispTexture(c,0.45);
}
const leafMat=keep(new STD({map:LEAF_TEX,alphaTest:0.45,side:THREE.DoubleSide,vertexColors:true,roughness:0.9,envMapIntensity:0.2}));
const leafDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:LEAF_TEX,alphaTest:0.45,side:THREE.DoubleSide});
/* 一叢叢的葉片。lobes 是 [x, y, z, 半徑, 片數]；crown 是整棵樹冠的中心與半徑，越靠裡面、越靠下面越暗 */
function leafCards(lobes,col,seed,o){
  o=Object.assign({lo:0.66,hi:1.08,droop:0},o||{});let s=seed;const r=()=>{s=(s*16807)%2147483647;return s/2147483647;},P=[],N=[],U=[],Cc=[],cc=new THREE.Color(),q=new THREE.Quaternion(),eu=new THREE.Euler(),v3=new THREE.Vector3();
  for(const [cx,cy,cz,Rr,n] of lobes){const tone=0.90+0.20*r();for(let k=0;k<n;k++){
    const u=r()*6.28,v=Math.acos(2*r()-1),rr=Math.cbrt(r())*Rr*0.92,px=cx+Math.sin(v)*Math.cos(u)*rr,py=cy+Math.cos(v)*rr*0.78-o.droop*r()*Rr,pz=cz+Math.sin(v)*Math.sin(u)*rr;
    /* 法線：這一叢的方向混上整棵樹冠的方向，受光面才會連成一片 */
    let nx=(px-cx)/Rr,ny=(py-cy)/Rr+0.28,nz=(pz-cz)/Rr,deep=1;if(o.crown){const [ax,ay,az,R]=o.crown,dx=(px-ax)/R,dy=(py-ay)/R,dz=(pz-az)/R;nx=nx*0.5+dx*0.45+(r()-0.5)*0.7;ny=ny*0.5+dy*0.45+0.34+(r()-0.5)*0.5;nz=nz*0.5+dz*0.45+(r()-0.5)*0.7;deep=0.80+0.30*smooth(0.30,1.0,Math.hypot(dx,dy,dz))+0.08*dy;}
    const nl=Math.hypot(nx,ny,nz)||1;eu.set(r()*6.28,r()*6.28,r()*6.28);q.setFromEuler(eu);if(o.droop){eu.set((r()-0.5)*0.7,r()*6.28,(r()-0.5)*0.7);q.setFromEuler(eu);}
    const sz=Rr*(o.lo+r()*(o.hi-o.lo)),cs=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>v3.set(a*sz*0.5,b*sz*0.5,0).applyQuaternion(q).toArray());cc.set(col[Math.floor(r()*col.length)]);const j=(0.88+r()*0.24)*tone*deep;v3.set(0,0,0.17*sz).applyQuaternion(q);for(const i of [1,3])cs[i]=cs[i].map((c,k)=>c+v3.getComponent(k)); /* 沿對角線微微折起 */
    for(const id of [0,1,2,0,2,3]){const cv=cs[id],curve=0.75/sz;P.push(px+cv[0],py+cv[1],pz+cv[2]);N.push(nx/nl+curve*cv[0],ny/nl+curve*cv[1],nz/nl+curve*cv[2]);U.push(id===1||id===2?1:0,id>=2?1:0);const b=j*(0.90+0.16*(py+cv[1]-cy)/Rr);Cc.push(cc.r*b,cc.g*b,cc.b*b);}
  }}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.computeBoundingSphere();g.userData.keep=true;return g;}
/* 樹冠：沿著六根主枝往外長，外緣一叢叢凸出來，叢與叢之間看得到空隙 */
function crownLobes(seed){const r=mulberry32(seed),out=[[0.02,2.95,0,0.44,9],[-0.12,2.55,0.05,0.50,8]];
  for(let i=0;i<6;i++){const a=i*2.4,y=1.62+0.15*i,R=0.60+0.10*Math.sin(i*2.1);out.push([Math.cos(a)*R,y,Math.sin(a)*R,0.42+0.06*r(),9]);}
  for(let i=0;i<9;i++){const a=i*2.4+0.7,k=i/8,y=1.42+1.35*k,R=(1.02-0.55*k*k)*(0.88+0.2*r());out.push([Math.cos(a)*R,y+0.12*(r()-0.5),Math.sin(a)*R,0.33+0.09*r(),7]);}
  return out;}
function birchLobes(seed){const r=mulberry32(seed),out=[[-0.17,3.18,0,0.24,5]];for(let i=0;i<13;i++){const a=i*2.4,k=i/12,y=1.36+1.72*k,R=(0.60-0.44*k)*(0.75+0.4*r());out.push([Math.cos(a)*R-0.12*k,y,Math.sin(a)*R,0.25+0.07*r(),6]);}return out;}
{let rs=5;const rr=()=>{rs=(rs*16807)%2147483647;return rs/2147483647;};
 let l=[],A=grp(l,0,0,0,0);A(Cy(0.08,0.15,1.8,6),0x4a3626,0,0.9,0);const pc=[0x1d3522,0x213b26,0x25422a,0x29482e,0x2d4f32,0x315636];for(let k=0;k<6;k++)A(Co(1.0-k*0.15,1.15,9),pc[k],(rr()-0.5)*0.06,1.25+k*0.52,(rr()-0.5)*0.06,0,rr()*6,0);TREE_PROTO.pine=mergeGeos(l);
 const trunk=(w)=>{const l2=[],B=grp(l2,0,0,0,0);B(Cy(0.1,0.17,1.9,7),w,0,0.95,0);B(Cy(0.035,0.07,1.0,5),w,0.28,1.75,0.1,0,0,-0.75);B(Cy(0.035,0.07,1.0,5),w,-0.28,1.8,-0.1,0,0,0.75);B(Cy(0.03,0.06,0.9,5),w,0,1.85,0.3,0.75,0,0);return mergeGeos(l2);};
 TREE_PROTO.broad=trunk(0x4d3a2a);TREE_PROTO.autumn=trunk(0x4d3a2a);
 TREE_LEAF.broad=leafCards(crownLobes(3),[0x4a6a2c,0x557634,0x415f26,0x638441],11,{lo:1.0,hi:1.5,crown:[0,2.15,0,1.25]});TREE_LEAF.autumn=leafCards(crownLobes(8),[0xb0602a,0xbd7a33,0x964222,0xc6943f],13,{lo:1.0,hi:1.5,crown:[0,2.15,0,1.25]});
 l=[];A=grp(l,0,0,0,0);A(Cy(0.06,0.09,2.6,6),0xe4e2da,0,1.3,0);for(const y of [0.5,0.9,1.4,1.8,2.2])A(Bx(0.12,0.04,0.12),0x2a2a2a,0,y,0,0,y*3,0);A(Cy(0.025,0.045,0.8,5),0xd8d6ce,0.2,2.1,0.05,0,0,-0.7);TREE_PROTO.birch=mergeGeos(l);
 TREE_LEAF.birch=leafCards(birchLobes(5),[0x78963f,0x86a34b,0x688736],17,{lo:1.05,hi:1.6,droop:0.8,crown:[-0.05,2.2,0,1.0]});
 TREE_PROTO.bush=null;TREE_LEAF.bush=leafCards([[0,0.35,0,0.6,19],[0.45,0.3,0.15,0.45,13],[-0.4,0.28,-0.2,0.4,13]],[0x3d5a26,0x47662c,0x334d20],19);
}
const SHROOM_PROTO=(()=>{const l=[],A=grp(l,0,0,0,0);A(Cy(0.12,0.16,0.5,8),0xf5efe0,0,0.25,0);A(Sp(0.38,10,6,true).scale(1,0.75,1),0xd93a2b,0,0.48,0);for(let k=0;k<5;k++){const a=k*1.3;A(Ic(0.05),0xffffff,Math.cos(a)*0.22,0.7,Math.sin(a)*0.22);}A(Cy(0.08,0.1,0.3,8),0xf5efe0,0.4,0.15,0.2);A(Sp(0.22,10,6,true).scale(1,0.7,1),0xe8a33d,0.4,0.29,0.2);const g=mergeGeos(l);g.userData.keep=true;return g;})();
{let l=[],A=grp(l,0,0,0,0);A(Cy(0.08,0.12,1.2,5),0x5a3e2a,0,0.6,0);const sc=[0x16291c,0x1a2f20,0x1e3524,0x223b28,0x26422c,0x2a4830,0x2e4e34,0x325438];for(let k=0;k<8;k++)A(Co(0.82-k*0.09,0.95,9),sc[k],0,1.2+k*0.5,0,0,k*0.7,0);TREE_PROTO.spruce=mergeGeos(l);
 TREE_PROTO.spruce.userData.keep=true;}
const ROCK_PROTO=new THREE.DodecahedronGeometry(1,0);
const FLOWER_PROTO=(()=>{const l=[],A=grp(l,0,0,0,0);A(Ic(0.3),0xffffff,0,0,0);A(Cy(0.03,0.03,0.4,4),0x4a8a3a,0,-0.2,0);return mergeGeos(l);})();
[TREE_PROTO.pine,TREE_PROTO.broad,TREE_PROTO.birch,TREE_PROTO.autumn,TREE_PROTO.bush,ROCK_PROTO,FLOWER_PROTO].filter(Boolean).forEach(g=>g.userData.keep=true);

/* 寫實畫質：用一片片帶針葉的枝條組成松樹與雲杉，取代圓錐 */
const NEEDLE=new Set(['pine','spruce']);
// 四種枝條共用一張貼圖：上排是雲杉（側枝密、短），下排是松樹（側枝疏、長）。用照片裡的冷杉小枝拼成。
const NEEDLE_TEX=crispTexture({width:1,height:1,data:new Uint8Array(4)},0.35);
function needleTexture(){
  const S=1024,c=document.createElement('canvas'),r=mulberry32(773);
  c.width=c.height=S*2;
  const g=c.getContext('2d');g.lineCap='round';
  /* 在 (x, y) 朝 a 的方向放一枝，size 是長度 */
  const sprig=(x,y,a,size,no,dim)=>{const [sx,sy,w,h,root]=SPRIG[no],k=size/h;g.save();g.translate(x,y);g.rotate(a+Math.PI/2);if(r()<0.5)g.scale(-1,1);g.drawImage(sheetOf(dim),sx,sy,w,h,-root*k,-h*k,w*k,h*k);g.restore();};
  const wood=(x,y,a,len,w)=>{g.strokeStyle='#6b5340';g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len);g.stroke();};
  for(let i=0;i<4;i++){
    const pine=i>1,rows=pine?15:22;
    g.save();g.beginPath();g.rect((i%2)*S+4,(i>>1)*S+4,S-8,S-8);g.clip();
    g.translate((i%2)*S,(i>>1)*S);const bend=(r()-0.5)*70,axis=u=>[5+(S-60)*u,S/2+bend*u*u];
    for(let k=0;k<10;k++){const a=axis(k/10),b=axis((k+1)/10);wood(a[0],a[1],Math.atan2(b[1]-a[1],b[0]-a[0]),Math.hypot(b[0]-a[0],b[1]-a[1]),9*(1-0.07*k));}
    for(let pass=0;pass<2;pass++)for(let k=0;k<rows;k++){ /* 下層的先畫、比較暗 */
      const u=0.04+0.92*(k+0.7*r())/rows,p=axis(u),s=(k+pass)%2?1:-1,len=(445*Math.pow(1-u,0.72)*(0.62+0.42*r())+40)*Math.min(1,0.55+u*2.2),a=s*((pine?0.80:0.92)+(r()-0.5)*0.34-0.25*u),dim=(pass?1:0.66)*(0.88+0.24*r()),gap=pine?74:60;
      wood(p[0],p[1],a,len*0.9,4.5);
      for(let t=gap*0.5;t<len-20;t+=gap*(0.8+0.4*r())){const size=Math.min(210,(len-t)*0.9+70)*(0.72+0.3*r());sprig(p[0]+Math.cos(a)*t,p[1]+Math.sin(a)*t,a+(r()-0.5)*1.5,size*(pine?1.05:0.85),[0,2,3,5][Math.floor(r()*4)],dim*(0.80+0.28*t/len));}
      sprig(p[0]+Math.cos(a)*Math.max(0,len-130),p[1]+Math.sin(a)*Math.max(0,len-130),a,Math.min(190,len+40),[2,4,5][Math.floor(r()*3)],dim*1.1);
    }
    const tip=axis(0.86);sprig(tip[0],tip[1],bend/S*1.7,150,4,1.1);
    g.restore();
  }
  return crispTexture(c,0.35);
}
function paintLeaves(){makeSheets();fillTexture(LEAF_TEX,broadleafTexture());fillTexture(NEEDLE_TEX,needleTexture());leafSheets=null;}
const needleMat=keep(new STD({map:NEEDLE_TEX,alphaTest:0.35,side:THREE.DoubleSide,vertexColors:true,roughness:0.92,envMapIntensity:0.22}));
const needleDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:NEEDLE_TEX,alphaTest:0.35,side:THREE.DoubleSide});
const shoots={},shootFinish={mat:needleMat,depth:needleDepth};
/* 枝條：沿主軸折成兩半，兩側略為下垂，所以從任何角度看都不會是一張平面 */
function sprayMesh(){
  const P=[],N=[],U=[],Q=[],lift=new THREE.Vector3(),v=new THREE.Vector3();
  function add(root,dir,side,o){
    lift.crossVectors(side,dir).normalize();if(lift.y<0)lift.negate();
    const at=(u,e)=>{
      const t=o.roll+(u-0.5)*o.twist,w=o.width*e;
      v.copy(root).addScaledVector(dir,o.len*u).addScaledVector(side,w*Math.cos(t)).addScaledVector(lift,w*Math.sin(t)-Math.abs(w)*o.fold);
      v.y-=o.len*(o.sag*u*(1-u)+o.drop*u);
      P.push(v.x,v.y,v.z);
      U.push((o.tile%2+0.004+0.992*u)*0.5,((o.tile>>1)+0.5+0.496*e)*0.5);
      const out=Math.hypot(v.x,v.z)||1,k=e*0.5+Math.sin(t)*0.3;
      N.push(v.x/out*0.72+side.x*k,0.62+0.42*u,v.z/out*0.72+side.z*k);
      const b=o.shade*(o.inner+(1-o.inner)*u);Q.push(o.col.r*b,o.col.g*b,o.col.b*b);
    };
    for(const s of [-1,1])for(let j=0;j<o.parts;j++){
      const a=j/o.parts,b=(j+1)/o.parts;
      at(a,0);at(b,0);at(b,s);at(a,0);at(b,s);at(a,s);
    }
  }
  function geometry(){
    const g=new THREE.BufferGeometry();
    for(const [name,data,n] of [['position',P,3],['normal',N,3],['uv',U,2],['color',Q,3]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(data,n));
    g.userData.keep=true;return g;
  }
  return {add,geometry};
}
function conifer(o){let s=o.seed;const r=()=>{s=(s*16807)%2147483647;return s/2147483647;};
  const tree=sprayMesh(),near=sprayMesh(),detail=mulberry32(o.seed+738),V=(x,y,z)=>new THREE.Vector3(x,y,z);
  // 枝條沿著樹幹錯開，梢頭往上長，低處老枝下垂。
  const step=(o.y1-o.y0)/(o.layers-1),base=o.kind==='pine'?2:0;
  for(let k=0;k<o.layers;k++){const f=k/(o.layers-1),R=(o.r0*Math.pow(1-f,0.78)+0.19)*(0.90+r()*0.22),n=Math.round(o.n*(1-f*0.45)),off=r()*6.28;
    for(let i=0;i<n;i++){
      const a=off+i/n*6.283+(r()-0.5)*0.44,ca=Math.cos(a),sa=Math.sin(a);
      const y=o.y0+step*(k+(r()-0.5)*1.38),len=R*(0.71+r()*0.58);
      const drop=o.droop*(1-f)+(r()-0.5)*0.36-0.95*f**6,sag=0.30+0.16*Math.cos(k*3+i);
      const col=new THREE.Color(o.col[Math.floor(r()*o.col.length)]),shade=0.86+r()*0.32;
      const root=V(0,y,0),dir=V(ca,0,sa),side=V(-sa,0,ca),tile=base+(k+i)%2;
      tree.add(root,dir,side,{len,width:len*0.50+0.05,roll:(r()-0.5)*(i%3===0?1.9:0.9),twist:0.5*Math.sin(3*k+i),
        fold:0.24+0.22*r(),sag,drop,parts:len>0.62?2:1,tile,col,shade:shade*(0.98+0.10*f),inner:0.55});
      // 近看時，長枝上再長出往上下左右伸展的小枝，補出厚度。
      if(len<0.55)continue;
      for(let j=0;j<9;j++){
        const u=0.22+j*0.085,turn=(j%2?1:-1)*(0.35+0.75*detail()),rise=(detail()-0.36)*0.95;
        const p=V(ca*len*u,y-len*(sag*u*(1-u)+drop*u),sa*len*u);
        const d=V(Math.cos(a+turn),rise-drop*0.5,Math.sin(a+turn)).normalize();
        const l=len*(1.18-u)*(0.40+0.16*detail());
        near.add(p,d,V(-Math.sin(a+turn),0,Math.cos(a+turn)),{len:l,width:l*0.44,roll:(detail()-0.5)*1.5,twist:0,
          fold:0.35,sag:0.1,drop:0,parts:1,tile:base+j%2,col,shade:shade*(0.60+0.52*u),inner:0.72});
      }
    }
  }
  shoots[o.kind]=near.geometry();
  return tree.geometry();}
// 樹根加寬，樹幹逐段收細，讓白樺和松樹從側面看也有自然的分叉。
function treeSkeleton(h,w,col,birch,rise=birch?0.46:0.08){
  const pieces=[],r=mulberry32(col);
  const add=(a,b,w0,w1,n)=>pieces.push([limb(a,b,w0,w1,n),col]);
  const trunk=[[0,-w,0],[0.016,0.34,-0.012],[0.047,h*0.41,0.016],
    [birch?-0.066:0.014,h*0.70,0.042],[birch?-0.19:0,h,0]];
  const radii=[1.59,1.05,0.79,0.52,0.09];
  for(let j=0;j<4;j++)add(trunk[j],trunk[j+1],w*radii[j],w*radii[j+1],8);
  for(let i=0;i<6;i++){
    const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a);
    const reach=w*(2.2+0.44*Math.sin(7.4*i));
    const knee=[dx*reach,0.08+w*0.24,dz*reach];
    add([dx*w*0.45,0.21+0.14*r(),dz*w*0.45],knee,w*0.72,w*0.46,6);
    add(knee,[dx*reach*1.39+dz*w*0.51,-reach*1.28,dz*reach*1.39-dx*w*0.51],w*0.47,w*0.12,5);
    const y=h*(0.37+0.067*i),len=birch?0.26+0.23*r():0.38+0.28*r();
    const tip=[dx*len,y+rise,dz*len];
    add([birch?0:0.024,y,0.02],tip,w*0.36,w*0.108,5);
    if(birch)add(tip,[tip[0]*1.28,tip[1]+0.33,tip[2]*1.17],w*0.14,0.004,4);
  }
  const g=mergeGeos(pieces);g.userData.keep=true;return g;
}
const barkMat=keep(TM({vertexColors:true,roughness:0.92,envMapIntensity:0.38}));
barkMat.onBeforeCompile=sh=>{
  sh.uniforms.barkMap={value:FINISH_TEX};PHOTO.bind(sh);
  sh.vertexShader='varying vec4 barkP;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    barkP=vec4(position+vec3(0.,fract(instanceMatrix[3].x*0.32),0.),position.y);`);
  sh.fragmentShader='varying vec4 barkP;uniform sampler2D barkMap;\n'+PHOTO.GLSL+sh.fragmentShader.replace(
    '#include <color_fragment>',`#include <color_fragment>
    vec2 wrap=vec2(atan(barkP.z,barkP.x)*0.159155,barkP.y);
    float flake=texture2D(barkMap,wrap*vec2(2.,0.43)).r;
    float ridge=texture2D(barkMap,wrap*vec2(3.,0.18)+flake*0.061).g;
    float scar=texture2D(barkMap,wrap*vec2(1.,3.3)+flake*0.06).g;
    float whiteBark=smoothstep(0.21,0.44,diffuseColor.r);
    float tpV=(mix(ridge,scar,whiteBark)*0.48+flake*0.52)*whiteBark;
    /* 繞樹幹一圈剛好兩張照片；接縫的地方角度會跳，變化量要取小的那個 */
    vec2 around=vec2(wrap.x,fract(wrap.x+0.5)),ax=dFdx(around),ay=dFdy(around);
    vec2 bx=vec2((abs(ax.x)<abs(ax.y)?ax.x:ax.y)*2.,dFdx(barkP.y)*0.95),by=vec2((abs(ay.x)<abs(ay.y)?ay.x:ay.y)*2.,dFdy(barkP.y)*0.95);
    int skin=diffuseColor.r<0.13?P_PINE:P_BARK;Photo f=photoAt(skin,vec2(wrap.x*2.,-barkP.y*0.95),vec2(bx.x,-bx.y),vec2(by.x,-by.y));
    vec3 rough=photoTint(f,skin,mix(vec3(lumOf(diffuseColor.rgb)),diffuseColor.rgb,0.62)*1.15,0.55)*(0.62+0.76*f.h);
    diffuseColor.rgb=mix(rough,diffuseColor.rgb*clamp(0.92+1.7*(tpV-0.5),0.17,1.4),whiteBark);
    // 白樺：橫向的細長皮孔，加上枝節附近較大塊的黑色疤痕，越靠近根部越粗糙。
    float up=barkP.y*31.+flake*0.9,row=floor(up),turn=floor(fract(sin(row*12.99)*437.58)*7.);
    float cell=wrap.x*7.+turn,seedL=fract(sin(mod(floor(cell),7.)*127.1+row*311.7)*437.58);
    float dash=step(0.38,seedL)*(1.-smoothstep(0.30*seedL,0.50*seedL,abs(fract(cell)-0.5)))
      *(1.-smoothstep(0.10,0.26,abs(fract(up)-0.5)))*clamp(1.4-2.*fwidth(barkP.y*31.),0.,1.);
    float up2=barkP.y*2.1+0.4,row2=floor(up2),spot=fract(sin(row2*78.2)*437.58);
    vec2 blot=vec2(abs(fract(wrap.x+0.5-spot)-0.5)*2.6,(fract(up2)-0.3-0.4*spot)*1.9);
    float scarred=(1.-smoothstep(0.30,0.44,length(blot)+0.75*(flake-0.5)))*step(0.35,fract(spot*7.3));
    float baseShade=1.-smoothstep(0.04,0.46,barkP.w+0.56*(ridge-0.5));
    float dark=max(max(0.95*dash,scarred),0.8*baseShade);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.13,0.115,0.10)*(0.7+0.6*flake),whiteBark*dark*0.9);
    float moss=baseShade*smoothstep(0.46,0.63,ridge*0.65+flake*0.35);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.084,0.112,0.038)*(0.36+flake),moss*0.83);
    diffuseColor.rgb*=1.-baseShade*0.32;
    `).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>'+bumpCode(0.018)+'\nnormal=photoNormal(normal,-vViewPosition,bx,by,f.n*1.25*(1.-whiteBark));');
};
TREE_PROTO.pine=treeSkeleton(4.5,0.13,0x5a4634,false);
TREE_PROTO.spruce=treeSkeleton(5.3,0.11,0x503b28,false);
TREE_PROTO.broad=TREE_PROTO.autumn=treeSkeleton(2.75,0.082,0x6a5846,false,0.42);
TREE_PROTO.birch=treeSkeleton(2.93,0.058,0xc4bfb2,true);
TREE_LEAF.pine=conifer({kind:'pine',seed:41,layers:18,n:10,y0:0.95,y1:4.55,r0:1.2,droop:0.30,col:[0x6f8a4a,0x7b9552,0x62804a]});
TREE_LEAF.spruce=conifer({kind:'spruce',seed:43,layers:22,n:10,y0:0.6,y1:5.35,r0:1.08,droop:0.46,col:[0x587546,0x64804d,0x4d6a42]});
for(const m of [leafMat,needleMat])foliage(m,true).alphaToCoverage=true;
const barkDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
windInBranches(leafMat,leafDepth);
windInBranches(needleMat,needleDepth);
windInBranches(barkMat,barkDepth,'trunk');
