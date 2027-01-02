/* 車站、教堂、棧橋 */
'use strict';

/* ================= stations ================= */
function buildStation(st,rand,addHouse,slopeOk,steel){
  const sc=st.sc,list=[];stationSize(st);
  /* people */
  const np=3+Math.floor(rand()*5);for(let k=0;k<np;k++){const [E0,E1]=st.roof,q=(rand()-0.5)*(E0+E1-4)+(E1-E0)/2,o=3.4+rand()*2.4;const f=frameAt(sc+q,o);const ry=f.hd+Math.PI/2+(rand()-0.5)*1.2;standFolk(f.x,f.y+1.07,f.z,ry,rand,{roof:true,uniform:k===0});}

  /* 站房前的平台比較寬，多一些等車的人 */
  {const r=mulberry32(Math.round(sc*7)^seed^0x3a1),n=3+Math.round((st.half[0]+st.half[1])/8);for(let k=0;k<n;k++){const f=frameAt(sc+lerp(-st.half[0]+2,st.half[1]-2,r()),3.5+r()*5.6);standFolk(f.x,f.y+1.07,f.z,f.hd+Math.PI/2+(r()-0.5)*2.4,r);}}
  /* signal */
  {const f=frameAt(sc+46,-3.4);const F=skinOf(grp(list,f.x,f.y-0.3,f.z,f.hd),{},SK.iron);F(Cy(0.09,0.12,5.2,8),0x555a60,0,2.6,0);F(Bx(0.9,1.5,0.08),0x111111,0,5.0,0.06);F(Bx(0.5,1.15,0.35),0x222222,0,5.0,0.25);
    for(const y of [5.3,4.75])F(Cy(0.2,0.2,0.25,8,true,0,Math.PI),0x111111,0,y+0.12,-0.02,Math.PI/2);
    st.red=TM({color:0x550000,emissive:0xff2a1a,emissiveIntensity:0});st.green=TM({color:0x003300,emissive:0x2aff6a,emissiveIntensity:1});
    for(const [y,m] of [[5.3,st.red],[4.75,st.green]]){const s=new THREE.Mesh(Sp(0.15,8,6),m);s.position.set(f.x,f.y-0.3+y,f.z);s.rotation.y=f.hd;s.translateZ(-0.05);world.add(s);}}
  /* station building */
  {const f=frameAt(sc,15);baseNR(f.x,f.z);const nord=NORD>0.5&&BIO<0.3,west=BIO>0.4;const wall=nord||west?0:Math.floor(rand()*4),roof=nord||west?0:Math.floor(rand()*3);
    if(west){const g=frameAt(sc-40,-11);waterTower(list,g.x,terrainH(g.x,g.z),g.z);}
    stationHQ(st,stationLook(nord,west,wall,roof));
    {const r=mulberry32(Math.round(sc*11)^seed),c=Math.cos(f.hd),s=Math.sin(f.hd);for(let k=0;k<5;k++){const x=lerp(-3.2,1.4,r()),z=(r()-0.5)*4.6;standFolk(f.x+x*c+z*s,f.y+1.1,f.z-x*s+z*c,f.hd+r()*6.28,r,{roof:true});}} /* 大廳裡的旅客 */
    for(let k=0;k<3;k++){const x=f.x-f.sx*(5+rand()*3),z=f.z+(rand()-0.5)*3,ry=f.hd+rand()*6;standFolk(x,f.y+1.07,z,ry,rand,{roof:true});}}
  meshOf(list,vcMat);
  /* village */
  for(let q=0;q<12;q++){const so=sc+(rand()-0.5)*220,off=(rand()<0.5?1:-1)*(24+rand()*55);if(off>0&&off<34&&Math.abs(so-sc)<36)continue; /* 站房後面留給站前廣場 */
    const f=frameAt(so,off);nearest(f.x,f.z);const h=baseH(f.x,f.z);if(NT_d<16||h<waterY+2||RD<RW+8||TOWN>0.3||BIO>0.4&&Math.abs(so-sc)<62&&(so*7%2<1.3||off<0)||!slopeOk(f.x,f.z,6))continue; /* 沙漠車站對面留給店面街 */
    addHouse(st.hill?(NORD>0.5||rand(),[24,26,28,24][q%4]):NORD>0.5&&BIO<0.3?12:BIO>0.4?(rand(),westHome(f.x,f.z)):Math.floor(rand()*6),f.x,f.z,f.hd+(rand()<0.5?Math.PI/2:-Math.PI/2)+(rand()-0.5)*0.4,0.85+rand()*0.35);}
}

/* ================= church, trestle ================= */
function church(list,wins,x,y,z,ry){const wl=0xe3d8c3,rf=0x74443a,tr=0xb8ac96;const A=skinOf(grp(list,x,y,z,ry),{[wl]:SK.plaster,[rf]:SK.tile,[tr]:SK.stone,0x8a8378:SK.stone,0x2b2b2b:SK.iron},SK.paint),W=glazed(grp(wins,x,y,z,ry));
  A(Bx(9.6,1.2,19),0x8a8378,0,-0.1,0);A(Bx(8.5,8,16),wl,0,4.4,-1);const rr=10/1.732;roofOn(A,'z',rr,17,0.95,rf,0,8.4,-1,wl,0.5);for(const s of [-1,1]){for(const zz of [-8.4,-4,0,4]){A(Bx(1.0,5.6,0.8),tr,s*4.6,3.0,zz);A(Bx(1.1,0.5,0.9),tr,s*4.5,5.9,zz,0,0,-s*0.5);}for(const y of [6,11,14])A(Bx(5.25,0.25,5.25),tr,0,y,8.5);for(const z of [6.05,10.95])for(let q=0;q<21;q++)A(Bx(q%2?0.5:0.8,0.7,0.35),tr,s*2.4,0.8+q*0.8,z);}
  A(Bx(5,17,5),wl,0,8.9,8.5);A(Bx(5.3,0.4,5.3),tr,0,17.5,8.5);A(Co(3.7,13,4),rf,0,24.2,8.5,0,Math.PI/4);A(Bx(0.18,2.6,0.18),0xd4a73a,0,32,8.5);A(Bx(1.4,0.18,0.18),0xd4a73a,0,32.4,8.5);
  churchHQ(A,W,x,y,z,ry,wl,tr);
  {const m=new THREE.Mesh(new THREE.CircleGeometry(1.2,24),clockMat);m.position.set(x,y+15.3,z);m.rotation.y=ry;m.translateZ(11.04);world.add(m);A(CyZ(1.35,1.35,0.12,24),0x2b2b2b,0,15.3,10.98);}}
function buildTrestle(a,b,L2){const wd=0x8a6a48,wd2=0x6e5236;for(let i=a-2;i<=b+2;i+=5){const top=Pt(i,0,-1.9);const g=terrainH(top[0],top[2]);if(g>top[1]-1)continue;const k=((i%Ns)+Ns)%Ns;const tx=TT[k*3],tz=TT[k*3+2],hl=Math.hypot(tx,tz);const sx=-tz/hl,sz=tx/hl;const H=top[1]-g;const spread=1.8+H*0.12;
  const P=(off,y)=>[top[0]+sx*off,y,top[2]+sz*off];for(const s of [-1,1]){beam(L2,P(s*1.2,top[1]),P(s*1.2,g-1),0.35,0.35,wd);beam(L2,P(s*1.8,top[1]),P(s*spread,g-1),0.35,0.35,wd);}
  for(let y=top[1]-0.3;y>g;y-=6){const t=(top[1]-y)/H;const ww=1.8+(spread-1.8)*t;beam(L2,P(-ww-0.3,y),P(ww+0.3,y),0.25,0.3,wd2);const y2=y-6;if(y2>g){const w2=1.8+(spread-1.8)*((top[1]-y2)/H);beam(L2,P(-ww,y),P(w2,y2),0.16,0.16,wd2);beam(L2,P(ww,y),P(-w2,y2),0.16,0.16,wd2);}}
  const i2=i+5;if(i2<=b+2){const k2=((i2%Ns)+Ns)%Ns;const tx2=TT[k2*3],tz2=TT[k2*3+2],h2=Math.hypot(tx2,tz2);const t2=Pt(i2,0,-1.9);for(let y=0;y<Math.min(H,48);y+=6)for(const s of [-1,1])beam(L2,P(s*1.2,top[1]-y-0.3),[t2[0]-tz2/h2*s*1.2,t2[1]-y-0.3,t2[2]+tx2/h2*s*1.2],0.16,0.2,wd2);}}}
function waterTower(list,x,y,z){const A=skinOf(grp(list,x,y,z,0),{0x6e5236:SK.wood,0x8a6a48:SK.board,0x333333:SK.iron});for(const [dx,dz] of [[-1.6,-1.6],[1.6,-1.6],[-1.6,1.6],[1.6,1.6]])A(Cy(0.15,0.2,7,6),0x6e5236,dx,3.5,dz);A(Bx(3.6,0.2,3.6),0x6e5236,0,6.9,0);A(Cy(2.6,2.6,3.8,16),0x8a6a48,0,8.9,0);for(const yy of [7.4,8.9,10.4])A(Cy(2.66,2.66,0.12,16),0x333333,0,yy,0);A(Co(2.9,1.4,16),0x6e5236,0,11.5,0);A(Cy(0.15,0.15,2.2,6),0x333333,2.4,7.6,0,0,0,0.6);}
function windpump(x,y,z,ry){const list=[];const A=skinOf(grp(list,x,y,z,ry),{},SK.iron);for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]])A(Cy(0.07,0.07,11,4),0x8a8a8a,dx*0.6,5.5,dz*0.6,dz*0.09,0,-dx*0.09);for(let yy=2;yy<11;yy+=3)A(Bx(1.6-yy*0.08,0.06,1.6-yy*0.08),0x8a8a8a,0,yy,0);A(Bx(0.4,0.4,1.4),0x777777,0,11.2,-0.2);A(Bx(0.05,1.4,2.2),0xb03028,0,11.4,-1.6);meshOf(list,vcMat);
  const bl=[];const B=grp(bl,0,0,0,0);B(new THREE.TorusGeometry(1.9,0.05,4,24),0x8a8a8a,0,0,0);for(let q=0;q<14;q++)B(Bx(0.32,1.6,0.03),0xdedede,Math.cos(q/14*6.28)*1.15,Math.sin(q/14*6.28)*1.15,0,0,0.5,q/14*6.28-Math.PI/2);B(CyZ(0.18,0.18,0.4,8),0x555555,0,0,0);
  const wheel=new THREE.Mesh(mergeGeos(bl),vcMatDS);const hold=new THREE.Group();hold.position.set(x,y+11.2,z);hold.rotation.y=ry;const hub=new THREE.Group();hub.position.set(0,0,0.7);hub.add(wheel);hold.add(hub);world.add(hold);mills.push(wheel);}
