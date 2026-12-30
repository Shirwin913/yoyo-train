/* 車站、瀑布、城堡、教堂、棧橋 */
'use strict';

/* 雙面站牌：兩面的字都是正的 */
function signGeo(w,h){const g=new THREE.BufferGeometry(),a=w/2,b=h/2,p=[],u=[];for(const s of [1,-1])for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){p.push(s*0.012,y*b,-s*x*a);u.push((x+1)/2,(y+1)/2);}
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.computeVertexNormals();return g;}
/* ================= stations ================= */
function buildStation(st,rand,addHouse,slopeOk,steel){
  const sc=st.sc,ic=idxOf(sc);const list=[],lamps=[],wins=[];
  const pools=[],tone=mulberry32(Math.round(sc*3)^seed)();
  platformHQ(st,list);terraceHQ(st,list);canopyHQ(st,list,lamps,pools,[0x6d3530,0x3d564d,0x46525e][Math.floor(tone*3)]);platformThings(st,list,lamps,wins);
  /* people */
  const np=3+Math.floor(rand()*5);for(let k=0;k<np;k++){const q=(rand()-0.5)*48,o=3.4+rand()*2.4;const f=frameAt(sc+q,o);const ry=f.hd+Math.PI/2+(rand()-0.5)*1.2;standFolk(f.x,f.y+1.07,f.z,ry,rand,{roof:Math.abs(q)<25});}
  /* signal */
  {const f=frameAt(sc+46,-3.4);const F=skinOf(grp(list,f.x,f.y-0.3,f.z,f.hd),{},SK.iron);F(Cy(0.09,0.12,5.2,8),0x555a60,0,2.6,0);F(Bx(0.9,1.5,0.08),0x111111,0,5.0,0.06);F(Bx(0.5,1.15,0.35),0x222222,0,5.0,0.25);
    for(const y of [5.3,4.75])F(Cy(0.2,0.2,0.25,8,true,0,Math.PI),0x111111,0,y+0.12,-0.02,Math.PI/2);
    st.red=TM({color:0x550000,emissive:0xff2a1a,emissiveIntensity:0});st.green=TM({color:0x003300,emissive:0x2aff6a,emissiveIntensity:1});
    for(const [y,m] of [[5.3,st.red],[4.75,st.green]]){const s=new THREE.Mesh(Sp(0.15,8,6),m);s.position.set(f.x,f.y-0.3+y,f.z);s.rotation.y=f.hd;s.translateZ(-0.05);world.add(s);}}
  /* station building */
  {const f=frameAt(sc,15);const y0=f.y+0.46;const F=grp(list,f.x,y0,f.z,f.hd);const W=grp(wins,f.x,y0,f.z,f.hd);baseNR(f.x,f.z);const nord=NORD>0.5&&BIO<0.3,west=BIO>0.4;const wall=nord?0xa8322d:west?0xc49a6c:[0xf0e2c8,0xe6d3c0,0xdde6e8,0xf3e7d3][Math.floor(rand()*4)],trim=nord?0xffffff:west?0x7a5a3c:0xfaf6ec,roof=nord?0x3a3f45:west?0x6e5236:[0x4a5a6a,0x8c3b3b,0x3d5a4a][Math.floor(rand()*3)];
    if(west){const g=frameAt(sc-40,-11);waterTower(list,g.x,terrainH(g.x,g.z),g.z);}
    stationHouseHQ(st,f,y0,list,lamps,wins,{wall,trim,roof,timber:nord||west,town:st===stations[0]});
    for(let k=0;k<3;k++){const x=f.x-f.sx*(5+rand()*3),z=f.z+(rand()-0.5)*3,ry=f.hd+rand()*6;standFolk(x,f.y+1.07,z,ry,rand,{roof:true});}}
  meshOf(list,vcMat);meshOf(lamps,lampMat,null,false);meshOf(wins,windowMat,null,false);
  lightPools(pools);
  for(let q=-24;q<=24;q+=12){const f=frameAt(sc+q,4.6);const gl=new THREE.Sprite(glowMat);gl.position.set(f.x-f.sx*1.3,f.y+1.06+2.72,f.z-f.sz*1.3);gl.scale.set(4,4,1);world.add(gl);}
  /* village */
  for(let q=0;q<12;q++){const so=sc+(rand()-0.5)*220;const f=frameAt(so,(rand()<0.5?1:-1)*(24+rand()*55));nearest(f.x,f.z);const h=baseH(f.x,f.z);if(NT_d<16||h<waterY+2||RD<RW+8||TOWN>0.3||!slopeOk(f.x,f.z,6))continue;
    addHouse(NORD>0.5&&BIO<0.3?12:Math.floor(rand()*6),f.x,f.z,f.hd+(rand()<0.5?Math.PI/2:-Math.PI/2)+(rand()-0.5)*0.4,0.85+rand()*0.35);}
}

/* ================= waterfall, castle, church ================= */
function buildFall(pts){const n=pts.length;const pos=[],uv=[],idx=[];let acc=0;
  for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];let dx=b[0]-a[0],dz=b[2]-a[2];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const w=(1.7+i/n*2.6)*(0.8+0.4*gh(i>>2,n,3))*(0.75+(pts[0][1]-pts[n-1][1])/70);if(i>0)acc+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1],pts[i][2]-pts[i-1][2]);
    for(const s of [-1,1]){const x=pts[i][0]-dz*w*s,z=pts[i][2]+dx*w*s;pos.push(x,Math.max(pts[i][1],groundY(x,z),waterY-0.4)+0.45,z);uv.push(s>0?1:0,acc/12);}}
  for(let i=0;i<n-1;i++){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);world.add(new THREE.Mesh(g,fallMat));
  const bt=pts[n-1];const by=Math.max(bt[1],waterY);const pool=new THREE.Mesh(new THREE.PlaneGeometry(20,20).rotateX(-Math.PI/2),foamMat);pool.position.set(bt[0],by+0.35,bt[2]);world.add(pool);
  const mist=[];for(let k=0;k<5;k++){const sp=new THREE.Sprite(mistMat);sp.position.set(bt[0]+(Math.random()-0.5)*8,by+2+Math.random()*4,bt[2]+(Math.random()-0.5)*8);sp.scale.setScalar(10);world.add(sp);mist.push(sp);}
  falls.push({x:pts[0][0],z:pts[0][2],mist});}
function castle(list,wins,x,y,z,ry,s){const c1=0xc4b8a2,c2=0xaea28d,r1=0x434c58,r2=0x5a5560;
  const A=skinOf(grp(list,x,y,z,ry,s),{[c1]:SK.stone,[c2]:SK.stone,[r1]:SK.tile,[r2]:SK.tile,0x5a3a28:SK.wood,0x444444:SK.iron},SK.paint),W=glazed(grp(wins,x,y,z,ry,s));
  castleRock(x,y,z,s);A(Bx(37,19,37),c2,0,-8.5,0);
  for(const [px,pz,w,d] of [[0,-16,32,2.2],[0,16,32,2.2],[-16,0,2.2,32],[16,0,2.2,32]]){A(Bx(w,9,d),c2,px,4.5,pz);for(let k=-7;k<=7;k+=2)A(Bx(w>d?1.2:2.4,1.2,w>d?2.4:1.2),c2,px+(w>d?k*2:0),9.6,pz+(w>d?0:k*2));}
  for(const cx of [-16,16])for(const cz of [-16,16]){A(Cy(3.4,3.8,15,14),c1,cx,7.5,cz);A(Cy(3.8,3.8,0.6,14),c2,cx,15.2,cz);A(Co(4.2,8,14),r1,cx,19.5,cz);W(Bx(0.7,1.3,0.3),0,cx,11,cz+Math.sign(cz)*3.5);}
  A(Bx(15,21,13),c1,0,10.5,0);const rk=8.6/1.732*1.15;roofOn(A,'x',rk,16,0.95,r2,0,21,0,c1,0.5);
  for(const yy of [6,14,20.6])A(Bx(15.3,0.35,13.3),c2,0,yy,0);for(const [tx,tz,R,h0,h1] of [[5.5,3.5,3.95,22,33.6],[-5.5,-3.5,2.8,18,26.6]]){for(let q=0;q<14;q++){const a=q/14*6.2832;A(Bx(0.55,0.9,0.7).rotateY(a),c2,tx+Math.sin(a)*(R+0.12),h1-0.2,tz+Math.cos(a)*(R+0.12));}A(lathe([[R,0],[R+0.2,0.15],[R,0.4]],28),c2,tx,h0,tz);}
    for(const cx of [-16,16])for(const cz of [-16,16]){A(lathe([[3.6,0],[3.85,0.2],[3.6,0.5]],28),c2,cx,8.5,cz);for(let q=0;q<12;q++){const a=q/12*6.2832;A(Bx(0.6,0.7,0.6).rotateY(a),c2,cx+Math.sin(a)*3.75,14.5,cz+Math.cos(a)*3.75);}}
    for(let fx=-5;fx<=5;fx+=2.5)for(const fy of [7,12,16.5])winTrim(A,'z',fx,fy,6.5,1,1.1,1.8,c2,0.25);
  for(let fx=-5;fx<=5;fx+=2.5)for(const fy of [7,12,16.5])W(Bx(0.9,1.6,0.2),0,fx,fy,6.55);
  A(Cy(3.8,4.1,34,14),c1,5.5,17,3.5);A(Cy(4.2,4.2,0.6,14),c2,5.5,34.2,3.5);A(Co(4.9,12,14),r1,5.5,40.5,3.5);A(Cy(0.07,0.07,4,4),0x444444,5.5,48.2,3.5);A(Bx(0.06,1.3,2.4),0xe74c3c,5.5,49.4,4.7);
  for(const fy of [22,27,31])W(Bx(0.8,1.5,0.3),0,5.5,fy,7.55);
  A(Cy(2.7,2.9,27,12),c1,-5.5,13.5,-3.5);A(Co(3.5,9,12),r2,-5.5,31.5,-3.5);A(Cy(0.06,0.06,3,4),0x444444,-5.5,37.4,-3.5);A(Bx(0.05,1,1.8),0xf1c40f,-5.5,38.3,-2.6);
  A(Bx(7,10,4),c2,0,5,17.5);A(Bx(3.2,5,0.3),0x5a3a28,0,2.5,19.6);for(const gx of [-3,3]){A(Cy(1.6,1.8,13,12),c1,gx,6.5,18);A(Co(2,5,12),r1,gx,15.5,18);}}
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
