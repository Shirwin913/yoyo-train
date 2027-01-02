/* 小地圖 */
'use strict';

/* ================= minimap ================= */
const mm=$('minimap'),mctx=mm.getContext('2d');let mmBg=null;const MR=1400;
const w2m=(v)=>(v/(2*MR)+0.5)*300;
function buildMinimap(){const S=150;const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');const img=g.createImageData(S,S);const cc=[0,0,0];
  for(let py=0;py<S;py++)for(let px=0;px<S;px++){const x=(px/S-0.5)*2*MR,z=(py/S-0.5)*2*MR;const h=baseH(x,z);const o=(py*S+px)*4;
    if(h<waterY||drowned(x,z)){img.data[o]=70;img.data[o+1]=140;img.data[o+2]=190;}else{terrColor(h,1,0,0.4,BIO,RIV,cc,MTN,FOR,TOWN);img.data[o]=cc[0]*255;img.data[o+1]=cc[1]*255;img.data[o+2]=cc[2]*255;}img.data[o+3]=255;}
  g.putImageData(img,0,0);mmBg=document.createElement('canvas');mmBg.width=mmBg.height=300;const b=mmBg.getContext('2d');b.imageSmoothingEnabled=true;b.drawImage(c,0,0,300,300);
  /* 道路 */
  for(const [w,c] of [[3,'rgba(70,64,56,.55)'],[1.7,'#e9dfc4']]){b.strokeStyle=c;b.lineWidth=w;b.lineCap='round';for(const e of NET.edges){b.beginPath();for(let s=0;s<=1;s+=1/Math.max(1,Math.ceil(e.len/14))){const p=e.at(lerp(e.s0,e.s1,Math.min(1,s)),0);s?b.lineTo(w2m(p[0]),w2m(p[2])):b.moveTo(w2m(p[0]),w2m(p[2]));}const z=e.at(e.s1,0);b.lineTo(w2m(z[0]),w2m(z[2]));b.stroke();}}
  const path=(i0,i1)=>{b.beginPath();for(let i=i0;i<=i1;i+=3){const k=((i%Ns)+Ns)%Ns;const x=w2m(TP[k*3]),y=w2m(TP[k*3+2]);i===i0?b.moveTo(x,y):b.lineTo(x,y);}};
  path(0,Ns);b.strokeStyle='rgba(60,40,30,.9)';b.lineWidth=5;b.stroke();b.strokeStyle='#fff';b.lineWidth=2;b.stroke();
  for(const t of tunnels){path(Math.floor(t.s0/L*Ns),Math.ceil(t.s1/L*Ns));b.strokeStyle='#555';b.lineWidth=4;b.setLineDash([4,3]);b.stroke();b.setLineDash([]);}
  for(const br of bridges){path(Math.floor(br.s0/L*Ns),Math.ceil(br.s1/L*Ns));b.strokeStyle='#c0703a';b.lineWidth=4;b.stroke();}
  if(HYDRO.view){const C=HYDRO.view;b.beginPath();for(let s=-C.ends[0];s<=C.ends[1];s+=6){const p=C.at(...damAt(s,3));b.lineTo(w2m(p[0]),w2m(p[1]));}b.strokeStyle='rgba(50,46,40,.8)';b.lineWidth=7;b.stroke();b.strokeStyle='#e8e0cf';b.lineWidth=4;b.stroke();} /* 水壩 */
  for(const st of stations){const f=frameAt(st.sc,0);b.fillStyle='#ffd54f';b.strokeStyle='#333';b.lineWidth=2;b.beginPath();b.arc(w2m(f.x),w2m(f.z),7,0,7);b.fill();b.stroke();}
  for(const c of crossings){b.fillStyle='#e74c3c';b.fillRect(w2m(c.x)-3,w2m(c.z)-3,6,6);}}
function drawMinimap(){if(!mmBg)return;mctx.clearRect(0,0,300,300);mctx.drawImage(mmBg,0,0);const p=loco.position;const x=w2m(p.x),y=w2m(p.z);const a=Math.atan2(_dir.z,_dir.x);
  mctx.save();mctx.translate(x,y);mctx.rotate(a);mctx.fillStyle='#ff6b4a';mctx.strokeStyle='#fff';mctx.lineWidth=3;mctx.beginPath();mctx.moveTo(14,0);mctx.lineTo(-9,-9);mctx.lineTo(-4,0);mctx.lineTo(-9,9);mctx.closePath();mctx.fill();mctx.stroke();mctx.restore();}
