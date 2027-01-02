/* 世界狀態、地形高度、軌道取樣、地表顏色 */
'use strict';

/* ================= world state ================= */
let world=null,seed=0,Ns=0,L=1,TP=null,TT=null,BR=null,TU=null,TUL=null,buckets=null,baseH=null,baseNR=null,waterY=-12;
let stations=[],crossings=[],bridges=[],tunnels=[],flocks=[],balloons=[],boats=[],mills=[],fields=[];
let NT_d=1e9,NT_i=0,TW=0,BIO=0,RIV=0,RD=1e9,RW=0,FOR=0,MTN=0,TOWN=0,NORD=0;let falls=[],flies=null,zoneArr=null,townC=null,rainbowT=0;const CELL=40,RC=80;let rbuckets=null,rivX=null,rivZ=null,rivW=null;
const bkey=(ix,iz)=>(ix+500)*1000+(iz+500);
/* 把許多點依位置放進 size 公尺見方的格子；at(x, z) 傳回四周 reach 格以內的點，同一格只找一次 */
class Nearby {
  constructor(size,reach){this.size=size;this.reach=reach;this.cells=new Map();this.found=new Map();}
  add(x,z,i){const k=bkey(Math.floor(x/this.size),Math.floor(z/this.size));let a=this.cells.get(k);if(!a)this.cells.set(k,a=[]);a.push(i);}
  at(x,z){
    const ix=Math.floor(x/this.size),iz=Math.floor(z/this.size),key=bkey(ix,iz);let l=this.found.get(key);if(l)return l;
    l=[];for(let dx=-this.reach;dx<=this.reach;dx++)for(let dz=-this.reach;dz<=this.reach;dz++)for(const i of this.cells.get(bkey(ix+dx,iz+dz))||[])l.push(i);
    this.found.set(key,l=Int32Array.from(l));return l;
  }
}
function nearest(x,z){const l=buckets.at(x,z);let bd=1e18,bi=-1;
  for(let k=0;k<l.length;k++){const i=l[k],ax=TP[i*3]-x,az=TP[i*3+2]-z,d=ax*ax+az*az;if(d<bd){bd=d;bi=i;}}
  NT_d=bi<0?1e9:Math.sqrt(bd);NT_i=bi<0?0:bi;}
function riverQuery(x,z){RD=1e9;RW=0;if(!rbuckets)return;const l=rbuckets.at(x,z);let bd=1e18,bi=-1;
  for(let k=0;k<l.length;k++){const i=l[k],ax=rivX[i]-x,az=rivZ[i]-z,d=Math.sqrt(ax*ax+az*az)-rivW[i];if(d<bd){bd=d;bi=i;}}
  if(bi>=0){RW=rivW[bi];RD=bd+RW;}}/* 比的是離岸邊的距離，兩河交會處的地面才會連續 */
function terrainH(x,z){let h=baseH(x,z);nearest(x,z);TW=0;
  if(NT_d<45){const i=NT_i,ty=TP[i*3+1],target=ty-0.75,d=NT_d,u=TUD?TUD[i]:-999;let W=1-smooth(10,45,d);TW=W;
    if(target>h){W*=1-BR[i];TW=W;h+=(target-h)*W;if(u>=0)h=Math.max(h,ty+8.7-Math.max(0,d-8)*0.85);}
    else{const c=h+(target-h)*W;if(u<-20)h=c;else{h=portalLand(h,c,ty,u,d);if(u>=0)TW=0;}}}return h;}
function sampleTrack(s,out){s=((s%L)+L)%L;const f=s/L*Ns;const fi=Math.floor(f);const i=fi%Ns,j=(i+1)%Ns,t=f-fi;
  out.p.set(lerp(TP[i*3],TP[j*3],t),lerp(TP[i*3+1],TP[j*3+1],t),lerp(TP[i*3+2],TP[j*3+2],t));
  out.t.set(lerp(TT[i*3],TT[j*3],t),lerp(TT[i*3+1],TT[j*3+1],t),lerp(TT[i*3+2],TT[j*3+2],t)).normalize();return out;}
const mkS=()=>({p:new THREE.Vector3(),t:new THREE.Vector3()});
/* 剛查過 nearest(x, z) 之後呼叫：在鐵道的哪一側。1 是蓋站房的那一側 */
const trackSide=(x,z)=>(x-TP[NT_i*3])*-TT[NT_i*3+2]+(z-TP[NT_i*3+2])*TT[NT_i*3]>0?1:-1;
const idxOf=s=>((Math.floor((((s%L)+L)%L)/L*Ns))%Ns+Ns)%Ns;
const SF=mkS();
function frameAt(s,off){sampleTrack(s,SF);const hl=Math.hypot(SF.t.x,SF.t.z)||1;const tx=SF.t.x/hl,tz=SF.t.z/hl;const sx=-tz,sz=tx;
  return {x:SF.p.x+sx*off,y:SF.p.y,z:SF.p.z+sz*off,hd:Math.atan2(tx,tz),sx,sz,tx,tz};}
function Pt(i,off,dy){const k=((i%Ns)+Ns)%Ns;const tx=TT[k*3],tz=TT[k*3+2];const hl=Math.hypot(tx,tz)||1;return [TP[k*3]-tz/hl*off,TP[k*3+1]+dy,TP[k*3+2]+tx/hl*off];}
function terrColor(h,ny,w,t,bio,riv,o,mtn,fr,tn){mtn=mtn||0;fr=fr||0;tn=tn||0;const sn=170-60*mtn;let r,g,b;
  if(h<waterY+2.5){r=.60;g=.56;b=.45;}
  else if(h<60){r=lerp(.34,.25,t);g=lerp(.45,.36,t);b=lerp(.20,.16,t);}
  else if(h<120){const k=smooth(60,120,h);r=lerp(.27,.30,k);g=lerp(.37,.34,k);b=lerp(.17,.20,k);}
  else if(h<sn){const k=smooth(sn-55,sn,h);r=lerp(.30,.45,k);g=lerp(.34,.42,k);b=lerp(.20,.38,k);}
  else{const k=smooth(sn,sn+25,h);r=lerp(.45,.92,k);g=lerp(.42,.94,k);b=lerp(.38,.97,k);}
  if(ny<0.82&&h>waterY+2.5){const k=smooth(0.82,0.6,ny);r=lerp(r,.44,k);g=lerp(g,.41,k);b=lerp(b,.37,k);}
  if(bio>0.02&&h<190){let cr,cg,cb;const SB=[[.78,.62,.46],[.70,.42,.27],[.58,.30,.20],[.74,.55,.38],[.52,.38,.34],[.66,.38,.24]];
    if(ny>0.9){cr=lerp(.72,.64,t);cg=lerp(.60,.53,t);cb=lerp(.44,.39,t);}else{const v=(h+60)/7;const i=Math.floor(v);const f2=smooth(0.75,1,v-i);const A1=SB[((i%6)+6)%6],B1=SB[(((i+1)%6)+6)%6];cr=lerp(A1[0],B1[0],f2);cg=lerp(A1[1],B1[1],f2);cb=lerp(A1[2],B1[2],f2);}
    if(h<waterY+2.5){cr=.70;cg=.60;cb=.46;}r=lerp(r,cr,bio);g=lerp(g,cg,bio);b=lerp(b,cb,bio);}
  if(riv>0.05&&h>waterY-2&&h<waterY+5){const k=riv*0.6;r=lerp(r,.42,k);g=lerp(g,.40,k);b=lerp(b,.34,k);}
  if(fr>0.3&&h>waterY+2.5&&ny>0.75&&h<sn-40){const k=(fr-0.3)*0.9;r=lerp(r,.21,k);g=lerp(g,.28,k);b=lerp(b,.14,k);}
  if(tn>0.5&&ny>0.8){const k=(tn-0.5)*1.4;r=lerp(r,.36,k);g=lerp(g,.46,k);b=lerp(b,.24,k);}
  if(w>0.55){const k=Math.min(1,(w-0.55)*1.6)*0.8;r=lerp(r,.45,k);g=lerp(g,.40,k);b=lerp(b,.33,k);}
  o[0]=r;o[1]=g;o[2]=b;}
function disposeObj(obj){obj.traverse(o=>{if(o.geometry&&o.geometry.userData.shared){o.geometry.attributes={};o.geometry.index=null;}if(o.isInstancedMesh)o.dispose();if(o.geometry&&!o.geometry.userData.keep)o.geometry.dispose();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(m.userData.keep)return;if(m.map)m.map.dispose();m.dispose();});}});}
const NAMES=['青松','白鷺','月見','晴川','小溪','楓林','雲台','星野','海音','花見','鹿鳴','竹里','霧谷','桃源','暖泉','風鈴','螢火','蘆葦','初雪','南風','山茶','若葉','赤岩','銀河'];
const ROMA={'青松':'AOMATSU','白鷺':'SHIRASAGI','月見':'TSUKIMI','晴川':'HAREKAWA','小溪':'OGAWA','楓林':'KAEDE','雲台':'UNDAI','星野':'HOSHINO','海音':'UMINE','花見':'HANAMI','鹿鳴':'ROKUMEI','竹里':'TAKESATO','霧谷':'KIRIDANI','桃源':'TOGEN','暖泉':'NUKUI','風鈴':'FURIN','螢火':'HOTARU','蘆葦':'ASHI','初雪':'HATSUYUKI','南風':'MINAMI','山茶':'SAZANKA','若葉':'WAKABA','赤岩':'AKAIWA','銀河':'GINGA'};

const LMds=c=>TM({color:c,side:THREE.DoubleSide});
