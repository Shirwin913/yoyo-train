/* 房屋與動物模型 */
'use strict';

const buildHouses=()=>{const out=[];const make=(type,wall,roof,shutter,kind,ground)=>{if(type>=14)return type>=29?westHouse(type):type>=23?hillHouse(type):shopHouse(type);const l=[],w=[];
  /* 各顏色對應的表面：牆依房型，木構架、石腳、煙囪、鐵件各自標上 */
  const {plaster,brick,stone,wood,tile,iron,board}=SK,skin={0x8a8378:stone,0x9c9486:stone,0x8a8276:stone,0xa39b8c:stone,0x91897b:stone,0x9a9284:stone,0x9a948a:stone,0x8d877c:stone,0x6a6a6a:stone,0x6f6f6f:stone,0x8a8a8a:stone,
    0x5a3a28:wood,0x6a3a2a:wood,0x5e3225:wood,0x4e3122:wood,0x6a4a32:wood,0x5a4030:wood,0x8a6a48:wood,0x2a1e18:wood,0x93332a:wood,0x97302a:wood,0x8a5a48:brick,0x7a4e3e:brick,0x555555:stone,0xa8603f:plaster,
    0x5b5f63:iron,0x2a2a2a:iron,0x444444:iron,0x8a8a92:iron,0x9a9a94:iron,0xc9c9c2:plaster,0xa33a2e:board,0x7a2a22:board,0x93332a:board,[roof]:tile,[wall]:kind};
  if(ground)skin[ground[0]]=ground[1];
  const lime={0xfaf6ec:0xd9d1bf,0xf5f5f0:0xd9d1bf,0xffffff:0xdcd8cd},base=grp(l,0,0,0,0); /* 白漆壓低一點，才不會曝白 */
  const A=skinOf((g,c,...at)=>base(g,lime[c]||c,...at),skin,SK.paint),W=glazed(grp(w,0,0,0,0)),br=mulberry32(type*31+5);
  const flowers=(x,y,z,w,cols,plain)=>{if(FINE)blooms(A,x,y,z,w,0.25,br,cols,Math.round(w*44));else plain();};
  if(type===6){A(Bx(8.4,0.6,12.4),0x8a8378,0,0,0);A(Bx(8,5,12),0xa33a2e,0,2.8,0);for(const x of [-4.02,4.02])for(const z of [-6.02,6.02])A(Bx(0.25,5,0.25),0xf5f5f0,x,2.8,z);
    roofOn(A,'z',5.2,13,0.62,0x5a4a40,0,5.3,0,0xa33a2e,0.4);if(FINE){for(let x=-3.7;x<=3.71;x+=0.53)for(const z of [-6.02,6.02])if(z<0||Math.abs(x)>1.75)A(Bx(0.06,5,0.05),0x93332a,x,2.8,z);for(let z=-5.7;z<=5.71;z+=0.54)for(const x of [-4.02,4.02])A(Bx(0.05,5,0.06),0x93332a,x,2.8,z);winTrim(A,'z',0,6.2,6.05,1,1.4,1.0,0xf5f5f0);for(const x of [-0.8,0.8])A(RB(0.12,0.4,0.1,0.02),0x2a2a2a,x*0.2,2.1,6.18);}A(Bx(3.2,3.6,0.12),0x7a2a22,0,2.1,6.04);A(Bx(3.4,0.2,0.14),0xf5f5f0,0,3.95,6.05);
    A(Bx(0.18,4.6,0.1),0xf5f5f0,0,2.1,6.1,0,0,0.72);A(Bx(0.18,4.6,0.1),0xf5f5f0,0,2.1,6.1,0,0,-0.72);W(Bx(1.4,1.0,0.08),0,0,6.2,6.05);
    A(Cy(1.7,1.7,10,14),0xc9c9c2,6.4,5,-3);A(Sp(1.7,14,8,true),0x8a8a92,6.4,10,-3);for(const y of [2,4,6,8])A(Cy(1.75,1.75,0.12,14),0x9a9a94,6.4,y,-3);
    return {body:mergeGeos(l),win:mergeGeos(w)};}
  if(type>=7&&type<=10){const fl=type===10?3:2;const fh=2.9,bw=5.2,bd=6.2;const top=0.3+fl*fh;const tim=0x5a3a28,trim=0xfaf6ec;
    A(Bx(bw+0.3,0.6,bd+0.3),0x8a8378,0,0,0);A(Bx(bw,fh,bd),ground?ground[0]:type===8?0xe8dcc8:wall,0,0.3+fh/2,0);A(Bx(bw+0.4,(fl-1)*fh,bd+0.4),wall,0,0.3+fh+(fl-1)*fh/2,0);
    for(let k=1;k<fl;k++)for(const z of [bd/2+0.22,-bd/2-0.22])A(Bx(bw+0.42,0.16,0.08),tim,0,0.3+k*fh,z);
    for(const z of [bd/2+0.22,-bd/2-0.22]){for(const x of [-bw/2-0.12,bw/2+0.12])A(Bx(0.16,(fl-1)*fh,0.08),tim,x,0.3+fh+(fl-1)*fh/2,z);for(let k=1;k<fl;k++){const yc=0.3+k*fh+fh/2;A(Bx(0.12,fh*1.1,0.07),tim,-2.0,yc,z,0,0,0.45);A(Bx(0.12,fh*1.1,0.07),tim,2.0,yc,z,0,0,-0.45);}}
    const r=(bd+1.6)/1.732;roofOn(A,'x',r,bw+1.0,0.85,roof,0,top,0,wall,0.35);if(!FINE)A(Bx(bw+1.1,0.18,0.24),0x6a3a2a,0,top+1.5*r*0.85,0);
    if(FINE){for(const s of [-1,1]){const gx=s*(bw/2+0.17);for(const y of [0.05,1.7,3.3])A(Bx(0.08,0.16,(bd+1.2)*(1-y/(1.5*r*0.85))),tim,gx,top+y,0);A(Bx(0.08,1.5*r*0.85-0.3,0.16),tim,gx,top+0.75*r*0.85-0.15,0);for(const z of [-1.3,1.3])A(Bx(0.08,1.9,0.12),tim,gx,top+0.85,z,z>0?-0.5:0.5);
        for(let k=0;k<fl;k++){const wx=s*(bw/2+(k?0.2:0)),y=0.3+k*fh+fh*0.55;for(const z of [-1.5,1.5]){A(Bx(0.06,1.15,0.95),trim,wx+s*0.02,y,z);W(Bx(0.05,0.95,0.75),0,wx+s*0.05,y,z);A(Bx(0.03,0.95,0.05),trim,wx+s*0.08,y,z);A(Bx(0.03,0.05,0.75),trim,wx+s*0.08,y+0.08,z);winTrim(A,'x',wx,y,z,s,0.95,1.15,trim);}
          if(k){A(Bx(0.08,0.16,bd+0.42),tim,wx+s*0.02,0.3+k*fh,0);for(const z of [-bd/2-0.1,-0.62,0.62,bd/2+0.1])A(Bx(0.08,fh,0.14),tim,wx+s*0.02,0.3+k*fh+fh/2,z);}}}
      for(let x=-bw/2+0.1;x<=bw/2;x+=0.5)for(const s of [-1,1])A(Bx(0.15,0.17,0.34),tim,x,0.3+fh-0.09,s*(bd/2+0.12));
      for(const x of [-bw/2,bw/2])for(const z of [-bd/2,bd/2])for(let q=0;q<7;q++)A(Bx(q%2?0.34:0.56,0.38,q%2?0.56:0.34),q%3?0x9c9486:0x8a8276,x,0.52+q*0.39,z);
      A(limb([bw/2+0.1,0.1,bd/2+0.26],[bw/2+0.1,top-0.1,bd/2+0.26],0.045),0x5b5f63);A(RB(1.5,0.16,0.7,0.03),0x9a948a,0,0.28,bd/2+0.35);A(RB(1.9,0.14,1.1,0.03),0x8d877c,0,0.1,bd/2+0.5);
      for(const y of [0.85,1.75])for(const x of [-0.25,0.25])A(RB(0.38,0.68,0.05,0.02),0x5e3225,x,y,bd/2+0.11);A(Sp(0.04,8,6),0xd4a73a,0.42,1.3,bd/2+0.16);
      for(const x of [-1.75,-1.45])A(lathe([[0.1,0],[0.11,0.04],[0.085,0.3],[0.1,0.34],[0.07,0.34]],12),0xa8603f,x,top+3.52,-1);A(RB(0.72,0.14,0.72,0.02),0x7a4e3e,-1.6,top+3.1,-1);}for(const ex of [-1,1])A(Sp(0.14,8,6),0xd4a73a,ex*(bw/2+0.5),top+1.5*r*0.85+0.15,0);
    A(Bx(1.6,1.6,1.4),wall,0,top+1.0,bd/2-0.2);roofOn(A,'z',1.05,1.9,1.1,roof,0,top+1.78,bd/2-0.2,wall,0.15);winTrim(A,'z',0,top+1.0,bd/2+0.5,1,0.8,0.8,trim);W(Bx(0.7,0.7,0.06),0,0,top+1.0,bd/2+0.52);
    A(Bx(0.6,2.4,0.6),0x8a5a48,-1.6,top+2.2,-1);A(Bx(0.75,0.15,0.75),0x555555,-1.6,top+3.45,-1);
    for(let k=0;k<fl;k++){const y=0.3+k*fh+fh*0.55;for(const x of (k===0?[-1.6,1.6]:[-1.3,0,1.3])){for(const zz of [1,-1]){const z=zz*(bd/2+(k?0.22:0))+zz*0.04;A(Bx(0.95,1.15,0.06),trim,x,y,z);winTrim(A,'z',x,y,z,zz,0.95,1.15,trim);if(FINE&&zz>0&&(fl===2||k===0)){for(const sx of [-0.7,0.7])if(Math.abs(x+sx)>0.68||k){A(Bx(0.34,1.15,0.05),shutter,x+sx*(k?0.92:1),y,z+0.02);for(let q=0;q<7;q++)A(Bx(0.27,0.05,0.04),shutter,x+sx*(k?0.92:1),y-0.45+q*0.15,z+0.055,0.5);}}W(Bx(0.75,0.95,0.06),0,x,y,z+zz*0.03);A(Bx(0.05,0.95,0.03),trim,x,y,z+zz*0.065);A(Bx(0.75,0.05,0.03),trim,x,y+0.08,z+zz*0.065);
      if(zz>0&&k>0){A(Bx(0.95,0.18,0.3),0x6a4a32,x,y-0.65,z+0.15);flowers(x,y-0.54,z+0.17,0.9,[[0xb83a4e,0xe4dccb],[0xc2517a,0xd9a63a],[0xb83a4e,0xd9a63a]][k%3],()=>{A(Ic(0.13),0xff7aa2,x-0.25,y-0.5,z+0.2);A(Ic(0.13),0xffd54f,x+0.2,y-0.5,z+0.2);});}}}}
    A(Bx(1.1,2.1,0.1),0x6a3a2a,0,1.35,bd/2+0.05);A(Bx(1.3,0.15,0.12),trim,0,2.45,bd/2+0.06);W(Bx(0.16,0.26,0.16),0,0.85,2.2,bd/2+0.16);A(Bx(0.05,0.05,0.2),0x2a2a2a,0.85,2.4,bd/2+0.1);
    fitOutCottage(type,A,W,{w:bw,d:bd,top,r,s:0.85,wall:ground?ground[0]:type===8?0xe8dcc8:wall,wk:ground?ground[1]:kind,roof});
    if(type===10&&FINE)balcony(A,0,0.36+2*fh,bd/2+0.2,2.6,0.85);else if(type===10){const yb=0.3+2*fh;A(Bx(2.6,0.12,0.9),0x6a4a32,0,yb,bd/2+0.65);for(let k=0;k<7;k++)A(Bx(0.05,0.8,0.05),0x2a2a2a,-1.2+k*0.4,yb+0.45,bd/2+1.05);A(Bx(2.6,0.06,0.06),0x2a2a2a,0,yb+0.85,bd/2+1.05);for(const sx of [-1.3,1.3])A(Bx(0.05,0.8,0.86),0x2a2a2a,sx,yb+0.45,bd/2+0.65);}
    if(type===8){A(Bx(bw,0.08,1.3),shutter,0,2.75,bd/2+0.6,0.4);A(Bx(0.06,0.06,0.9),0x2a2a2a,bw/2-0.3,3.2,bd/2+0.45);A(Bx(0.06,0.6,0.8),shutter,bw/2-0.3,2.85,bd/2+0.62);}
    return {body:mergeGeos(l),win:mergeGeos(w)};}
  if(type===12){A(Bx(6.3,0.6,5.3),0x6a6a6a,0,0,0);A(Bx(6,3.4,5),wall,0,2.0,0);for(const x of [-3.02,3.02])for(const z of [-2.52,2.52])A(Bx(0.22,3.4,0.22),0xffffff,x,2.0,z);
    const r=6/1.732;if(!FINE)A(prismX(r,6.8).scale(1,0.62,1),0x3a3a3a,0,3.7+0.5*r*0.62,0);roofOn(A,'x',FINE?r:r*0.97,FINE?6.8:6.6,0.62,roof,0,FINE?3.72:3.9,0,wall,0.38);if(FINE){for(let x=-2.8;x<=2.81;x+=0.4)for(const z of [-2.52,2.52])if(z<0||Math.abs(x)>0.65)A(Bx(0.05,3.4,0.05),0x97302a,x,2,z);for(let z=-2.3;z<=2.31;z+=0.4)for(const x of [-3.02,3.02])A(Bx(0.05,3.4,0.05),0x97302a,x,2,z);A(RB(0.78,0.14,0.78,0.02),0x6f6f6f,-1.8,6.3,0);for(const x of [-0.7,0.7])A(Bx(0.09,1.0,0.09),0xffffff,x*1.2,0.95,3.5);}A(Bx(0.6,1.8,0.6),0x8a8a8a,-1.8,5.4,0);
    for(const x of [-1.7,1.7])for(const z of [2.52,-2.52]){const s=Math.sign(z);A(Bx(1.1,1.2,0.08),0xffffff,x,2.2,z+s*0.02);winTrim(A,'z',x,2.2,z,s,1.1,1.2,0xffffff,0.12);if(FINE){A(Bx(0.05,0.95,0.03),0xffffff,x,2.2,z+s*0.09);A(Bx(0.85,0.05,0.03),0xffffff,x,2.3,z+s*0.09);}W(Bx(0.85,0.95,0.06),0,x,2.2,z+s*0.05);}
    A(Bx(1.1,2.2,0.1),0xffffff,0,1.35,2.53);A(Bx(0.85,2.0,0.1),0x2f5d8c,0,1.3,2.57);A(Bx(1.8,0.25,1.1),0x8a6a48,0,0.45,3.05);return {body:mergeGeos(l),win:mergeGeos(w)};}
  if(type===13){A(Bx(7,0.6,9.5),0x6a6a6a,0,0,0);A(Bx(5.5,5,7.5),wall,0,2.8,0);roofOn(A,'z',4.3,8.6,0.9,roof,0,5.3,0,wall,0.45);A(Bx(3.6,3,3.6),wall,0,10,0);A(Co(2.9,3,4),roof,0,13.0,0,0,Math.PI/4);
    A(Bx(2.2,2.4,2.2),wall,0,14.6,0);A(Co(1.8,6,4),roof,0,18.6,0,0,Math.PI/4);A(Bx(0.12,1.4,0.12),shutter,0,22.2,0);A(Bx(0.7,0.12,0.12),shutter,0,22.4,0);
    for(const s of [1,-1]){A(Bx(0.18,0.18,1.3),shutter,0,10.9,s*4.5,s*0.7);A(Bx(3,2.6,2),wall,0,1.9,s*4.7);roofOn(A,'z',2,2.4,0.8,roof,0,3.2,s*4.7,wall,0.2);}
    for(const z of [-2.5,0,2.5])for(const x of [-2.77,2.77])W(Bx(0.06,0.9,0.35),0,x,3.2,z);A(Bx(1.2,2,0.1),0x2a1e18,0,1.4,5.72);return {body:mergeGeos(l),win:mergeGeos(w)};}
  if(type===11){A(Bx(6.6,0.6,6.6),0x8a8378,0,0,0);A(Cy(3,3.2,9,14),wall,0,4.8,0);A(Cy(3.35,3.35,0.3,14),0xfaf6ec,0,9.35,0);A(Co(3.7,6,14),roof,0,12.5,0);A(Cy(0.05,0.05,2,4),0x444444,0,16.3,0);A(Bx(0.04,0.6,1),shutter,0,16.8,0.5);
    for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4;for(const y of [3.2,6.6]){const wx=Math.sin(a)*3.1,wz=Math.cos(a)*3.1;W(Bx(0.7,1.0,0.12),0,wx,y,wz,0,a);
      {const G=turned(A,Math.sin(a)*3.17,y,Math.cos(a)*3.17,a);for(const s of [-1,1]){G(Bx(0.13,1.14,0.16),0x9a948a,s*0.41,0,0);G(Bx(0.98,0.15,0.2),0x9a948a,0,s*0.56,0.02);}G(Bx(0.04,1,0.04),0xfaf6ec,0,0,0.02);G(Bx(0.7,0.04,0.04),0xfaf6ec,0,0.1,0.02);}}}A(Bx(1.1,2.1,0.2),0x6a3a2a,0,1.35,3.12);return {body:mergeGeos(l),win:mergeGeos(w)};}
  const two=type>=4;const bh=two?6.2:3.6,bw=6,bd=two?5.6:5;
  A(Bx(bw+0.3,0.6,bd+0.3),0x8a8378,0,0,0);A(Bx(bw,bh,bd),wall,0,0.3+bh/2,0);
  const top=0.3+bh;const r=(bd+1.1)/1.732;roofOn(A,'x',r,bw+0.8,0.62,roof,0,top,0,wall,0.38);
  if(FINE){for(const x of [-bw/2,bw/2])for(const z of [-bd/2,bd/2])for(let q=0;q<bh/0.4;q++)A(Bx(q%2?0.32:0.52,0.38,q%2?0.52:0.32),q%3?0xa39b8c:0x91897b,x,0.5+q*0.4,z);A(Bx(bw+0.12,0.34,bd+0.12),0x9a9284,0,0.45,0);A(limb([bw/2+0.15,0.1,bd/2+0.42],[bw/2+0.15,top-0.05,bd/2+0.42],0.05),0x5b5f63);
    for(const y of [0.85,1.75])for(const x of [-0.24,0.24])A(RB(0.36,0.66,0.05,0.02),0x4e3122,x,y,bd/2+0.1);A(Sp(0.04,8,6),0xd4a73a,0.38,1.3,bd/2+0.15);for(const x of [1.68,1.95])A(lathe([[0.1,0],[0.11,0.04],[0.085,0.3],[0.1,0.34],[0.07,0.34]],12),0xa8603f,x,top+2.55,-0.9);A(RB(0.82,0.14,0.82,0.02),0x7a4e3e,1.8,top+2.15,-0.9);
    for(const s of [-1,1]){A(CyX(0.32,0.32,0.06,16),0xf5f5f0,s*(bw/2+0.02),top+0.8,0);W(CyX(0.24,0.24,0.06,16),0,s*(bw/2+0.05),top+0.8,0);A(limb([s*0.7,1.9,bd/2+0.05],[s*0.7,2.62,bd/2+0.85],0.05,0.05,6),0x5a4030);}}
  A(Bx(0.7,2.2,0.7),0x8a5a48,1.8,top+1.4,-0.9);A(Bx(0.85,0.15,0.85),0x555555,1.8,top+2.5,-0.9);
  fitOutCottage(type,A,W,{w:bw,d:bd,top,r,s:0.62,wall,wk:kind,roof});
  A(Bx(1.2,2.2,0.08),0xf5f5f0,0,1.4,bd/2+0.02);A(Bx(1.0,2.0,0.1),0x5a3a28,0,1.35,bd/2+0.04);A(Bx(1.5,0.2,0.7),0x9a948a,0,0.2,bd/2+0.35);
  A(Bx(1.6,0.1,1.0),roof,0,2.75,bd/2+0.5,0.25);
  const rows=two?[2.0,4.6]:[2.1];
  for(const y of rows)for(const x of [-1.9,1.9]){for(const z of [bd/2,-bd/2]){const s=z>0?1:-1;A(Bx(1.2,1.1,0.08),0xf5f5f0,x,y,z+s*0.03);winTrim(A,'z',x,y,z,s,1.2,1.1,0xf5f5f0,0.12);W(Bx(0.95,0.85,0.06),0,x,y,z+s*0.06);A(Bx(0.05,0.85,0.03),0xf5f5f0,x,y,z+s*0.095);A(Bx(0.95,0.05,0.03),0xf5f5f0,x,y,z+s*0.095);
      if(z>0){for(const sx of [-0.8,0.8])A(Bx(0.32,1.1,0.06),shutter,x+sx,y,z+0.06);if(FINE&&z>0)for(const sx of [-0.8,0.8])for(let q=0;q<7;q++)A(Bx(0.25,0.05,0.04),shutter,x+sx,y-0.43+q*0.143,z+0.1,0.5);if(y<3){A(Bx(1.1,0.2,0.28),0x6a4a32,x,y-0.68,z+0.18);flowers(x,y-0.56,z+0.19,1.05,[0xb83a4e,0xd9a63a,0xe4dccb],()=>{for(const fx of [-0.35,0,0.35])A(Ic(0.16),[0xff7aa2,0xffd54f,0xff8a65][Math.floor((fx+0.5)*3)],x+fx,y-0.5,z+0.2);});}}}}
  for(const y of rows)for(const x of [bw/2,-bw/2]){const s=x>0?1:-1;A(Bx(0.08,1.1,1.2),0xf5f5f0,x+s*0.03,y,0);winTrim(A,'x',x,y,0,s,1.2,1.1,0xf5f5f0,0.12);W(Bx(0.06,0.85,0.95),0,x+s*0.06,y,0);}
  return {body:mergeGeos(l),win:mergeGeos(w)};};
  const combos=[[7,0xe9dcc6,0x8a4a32,0x7a2e22],[8,0xd8c4a2,0x5b4a42,0x2f4f3f],[9,0xcfae8c,0x7a3a2a,0x6b4f3a],[10,0xc4ccc8,0x4a5058,0x3d5a80],[11,0xddd3c0,0x4a5058,0x7a2e22],[0,0xe8dcc4,0x8a4a32,0x3f5a46],[1,0xd0d4cc,0x4a5058,0x4a5058],[2,0xe6d6b0,0x5a4436,0x6a3a2a],[3,0xd9bfa8,0x6a3a2a,0x3f5a46],[4,0xcfc0a4,0x5b4a42,0x4a3426],[5,0xc8a47c,0x8a5a3a,0x5a4436],[6,0,0,0]];
  combos.push([12,0xa8322d,0x6a9a48,0xffffff],[13,0x4a3426,0x2e221a,0xd4a73a],...Object.keys(SHOP_SPEC).map(k=>[Number(k)]),...Object.keys(HILL_SPEC).map(k=>[Number(k)]),...Object.keys(WEST_SPEC).map(k=>[Number(k)]));combos.sort((a,b)=>a[0]-b[0]);
  {const {plaster,brick,stone,board}=SK,look={0:[0xe2d5bb,plaster],1:[0x9a5743,brick],2:[0xdcc79a,plaster],3:[0xaa9d87,stone],4:[0xcfc0a4,plaster],5:[0xa56a4a,brick],6:[0,plaster],7:[0xe4d6bd,plaster,[0xa99c86,stone]],8:[0xd8c4a2,plaster,[0xe0d3bb,plaster]],9:[0xcfae8c,plaster,[0x98593f,brick]],10:[0xc9c8bc,plaster,[0x9d968b,stone]],11:[0xb3a792,stone],12:[0x9c342b,board],13:[0x4a3426,board]};
    for(const c of combos){if(!look[c[0]])continue;const [w,k,g]=look[c[0]];c[1]=w;c[4]=k;c[5]=g;}}
  const EAVE={0:3.9,1:3.9,2:3.9,3:3.9,4:6.5,5:6.5,6:5.3,7:6.1,8:6.1,9:6.1,10:9,11:9.3,12:3.7};
  for(const c of combos)out.push(Object.assign({eave:EAVE[c[0]]},make(...c)));out.forEach(o=>{o.body.setAttribute('house',new THREE.BufferAttribute(new Float32Array(o.body.attributes.position.count).fill(o.eave||99),1));o.body.userData.keep=true;o.win.userData.keep=true;});return out;};
/* 近景用細緻模型，遠處換成簡單模型 */
const HOUSE_PROTO=buildHouses();let HOUSE_LOW=null;FINE=false;HOUSE_LOW=buildHouses();FINE=true;
/* 遠景模型的窗戶照著近景的抄：位置、大小、編號都一樣，火車經過時亮燈的窗才不會換一批。
   每片只留一個面，貼在簡單模型的牆外；牆不在那裡的（例如近景才有的老虎窗）就不放 */
function farPanes(near,low){
  const s=near.win.attributes.surf,p=near.win.attributes.position,n=near.win.attributes.normal,m=new Map(),ray=new THREE.Raycaster(),wall=new THREE.Mesh(low.body,new THREE.MeshBasicMaterial({side:THREE.DoubleSide})),out=new THREE.Vector3(),v=new THREE.Vector3(),at=new THREE.Vector3(),spin=new THREE.Matrix4(),right=new THREE.Vector3(),up=new THREE.Vector3(),list=[];
  for(let i=0;i<p.count;i++){const k=Math.floor((s.getW(i)+0.01)/16);let a=m.get(k);if(!a)m.set(k,a={box:new THREE.Box3(),hw:0,hh:0,no:k,n:new THREE.Vector3()});v.fromBufferAttribute(p,i);a.box.expandByPoint(v);
    if(s.getZ(i)>0.001){a.hw=s.getZ(i);a.hh=s.getW(i)-16*k;v.fromBufferAttribute(n,i);if(Math.abs(v.y)<0.9&&v.x*p.getX(i)+v.z*p.getZ(i)>0&&(!a.n.lengthSq()||v.y>a.n.y))a.n.copy(v); /* 天窗的薄邊也朝外，取最朝上的那一面 */}}
  for(const {box,hw,hh,no,n} of m.values()){
    if(hw<0.1||n.lengthSq()<0.5)continue; /* 門邊的小燈在這個距離不到一個像素 */
    box.getCenter(at);out.copy(n).normalize();ray.set(v.copy(at).addScaledVector(out,0.3),out.clone().negate());ray.far=0.75;
    const hit=ray.intersectObject(wall)[0];if(!hit)continue;
    const lean=Math.sqrt(1-out.y*out.y),g=new THREE.PlaneGeometry(hw*2,hh*2/lean),q=new Float32Array(16);for(let i=0;i<4;i++)q.set([g.attributes.position.getX(i),g.attributes.position.getY(i)*lean,hw,hh+16*no],i*4);
    g.setAttribute('surf',new THREE.BufferAttribute(q,4));g.userData.skin=SK.glass;
    right.set(out.z,0,-out.x).normalize();up.crossVectors(out,right);g.applyMatrix4(spin.makeBasis(right,up,out));at.copy(hit.point).addScaledVector(out,0.03);g.translate(at.x,at.y,at.z);list.push([g,0]);
  }
  wall.material.dispose();const w=mergeGeos(list);w.setAttribute('house',new THREE.BufferAttribute(new Float32Array(w.attributes.position.count),1));w.userData.keep=true;return w;
}
HOUSE_PROTO.forEach((h,t)=>{const low=HOUSE_LOW[t],own=low.win;low.win=farPanes(h,low);own.dispose();});
/* 換成簡單模型的距離。後面的城區離鐵道遠，切得較小、較早換 */
const HOUSE_FAR=130,CITY_NEAR=86;
/* 稍遠的房子用簡單模型投影：這份材質不上色，只讓模型出現在陰影裡 */
const SHADOW_NEAR=42,shadowOnly=keep(new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
/* 把一個區塊裡的簡單模型合成一個，遠處的整片房子只要畫一次。lot 是每棟的位置，讓牆面的深淺和窗簾與近景一致 */
function mergeHouses(items,part){
  let n=0;for(const [t] of items)n+=HOUSE_LOW[t][part].attributes.position.count;
  const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),S=new Float32Array(n*4),E=new Float32Array(n),O=new Float32Array(n*2);let k=0;
  const turn=new THREE.Matrix3();
  for(const [t,m,col] of items){const g=HOUSE_LOW[t][part].attributes,e=m.elements,f=turn.getNormalMatrix(m).elements,p=g.position.array,r=g.normal.array,c=g.color.array,lit=g.house&&g.house.array,count=g.position.count;if(g.surf)S.set(g.surf.array,k*4);
    for(let i=0;i<count;i++,k++){const a=i*3,b=k*3,x=p[a],y=p[a+1],z=p[a+2],u=r[a],v=r[a+1],w=r[a+2],X=f[0]*u+f[3]*v+f[6]*w,Y=f[1]*u+f[4]*v+f[7]*w,Z=f[2]*u+f[5]*v+f[8]*w,s=1/(Math.sqrt(X*X+Y*Y+Z*Z)||1);
      P[b]=e[0]*x+e[4]*y+e[8]*z+e[12];P[b+1]=e[1]*x+e[5]*y+e[9]*z+e[13];P[b+2]=e[2]*x+e[6]*y+e[10]*z+e[14];N[b]=X*s;N[b+1]=Y*s;N[b+2]=Z*s;
      C[b]=c[a]*col.r;C[b+1]=c[a+1]*col.g;C[b+2]=c[a+2]*col.b;if(lit)E[k]=lit[i];O[k*2]=e[12];O[k*2+1]=e[14];}}
  const q=new THREE.BufferGeometry();for(const [name,a,w] of [['position',P,3],['normal',N,3],['color',C,3],['surf',S,4],['house',E,1],['lot',O,2]])q.setAttribute(name,new THREE.BufferAttribute(a,w));
  q.computeBoundingSphere();const o=new THREE.Mesh(q,part==='win'?windowMat:vcMat);o.castShadow=part!=='win';o.receiveShadow=true;world.add(o);return o;
}
function flushHouses(pl){
  const cells=new Map(),plain=new THREE.Color(1,1,1);
  pl.forEach((all,t)=>{const tone=mulberry32(seed^t^0x5731);for(const [x,y,z,r,s,city] of all){
    dummy.position.set(x,y,z);dummy.rotation.set(0,r,0);dummy.scale.setScalar(s);dummy.updateMatrix();
    const v=0.9+tone()*0.14,col=new THREE.Color(v,v*(0.97+tone()*0.05),v*(0.95+tone()*0.07)),size=city?52:80,key=(city?'c':'')+Math.floor(x/size)+','+Math.floor(z/size);
    let c=cells.get(key);if(!c)cells.set(key,c={city,items:[]});c.items.push([t,dummy.matrix.clone(),col]);}});
  for(const {city,items} of cells.values()){
    const near=[],far=[mergeHouses(items,'body'),mergeHouses(items,'win')];
    for(const t of new Set(items.map(e=>e[0]))){const own=items.filter(e=>e[0]===t);
      flushIM(own.map(e=>[e[1],e[2]]),HOUSE_PROTO[t].body,vcMat,true,null,1e6,near);flushIM(own.map(e=>[e[1],plain]),HOUSE_PROTO[t].win,windowMat,false,null,1e6,near);}
    const ghost=new THREE.Mesh(far[0].geometry,shadowOnly);ghost.castShadow=true;world.add(ghost);
    HOUSE_LOD.push([far[0].geometry.boundingSphere,near,far,city?CITY_NEAR:HOUSE_FAR,ghost]);}
}
const ANIMAL_PROTO=(()=>{let l=[],A=grp(l,0,0,0,0);A(Bx(0.75,0.75,1.6),0xf5f5f0,0,1.05,0);A(Bx(0.77,0.5,0.5),0x222222,0,1.15,0.2);A(Bx(0.5,0.4,0.6),0x222222,0.15,1.2,-0.5);A(Bx(0.42,0.45,0.55),0xf5f5f0,0,1.3,1.0);A(Bx(0.32,0.2,0.12),0xf0b0b0,0,1.15,1.3);
  for(const x of [-0.25,0.25])for(const z of [-0.6,0.6])A(Bx(0.16,0.7,0.16),0xf5f5f0,x,0.35,z);for(const x of [-0.18,0.18])A(Bx(0.06,0.15,0.06),0xe8e0c8,x,1.6,1.0);let cow=mergeGeos(l);
  l=[];A=grp(l,0,0,0,0);A(Ic(0.6,1),0xf2efe6,0,0.8,0).scale(1,0.85,1.3);A(Bx(0.3,0.35,0.4),0x2a2a2a,0,0.95,0.75);for(const x of [-0.2,0.2])for(const z of [-0.4,0.4])A(Bx(0.1,0.5,0.1),0x2a2a2a,x,0.25,z);let sheep=mergeGeos(l);
  {const B=(r,a,b,c)=>new THREE.SphereGeometry(r,16,12).scale(a,b,c);l=[];A=grp(l,0,0,0,0);A(B(0.44,0.88,0.95,1.85),0xf2efe8,0,1.08,0);A(B(0.4,0.92,0.95,0.8),0x26211e,0.03,1.12,0.42);A(B(0.36,1,0.9,1),0x26211e,-0.06,1.18,-0.42);A(limb([0,1.2,0.65],[0,1.45,1.02],0.26,0.17,12),0xf2efe8);A(B(0.19,0.85,0.95,1.25),0x26211e,0,1.5,1.12);A(B(0.12,1,0.8,1),0xe0a8a0,0,1.42,1.34);
    for(const s of [-1,1]){A(B(0.1,1.3,0.45,0.7),0x26211e,s*0.24,1.56,1.02);A(limb([s*0.1,1.64,1.05],[s*0.2,1.78,1.08],0.03,0.012,6),0xe0d6b8);for(const z of [-0.55,0.52]){A(limb([s*0.22,0.95,z],[s*0.22,0.45,z+0.03],0.12,0.065,8),0xf2efe8);A(limb([s*0.22,0.45,z+0.03],[s*0.22,0.08,z],0.06,0.05,8),0xf2efe8);A(Cy(0.055,0.07,0.1,8),0x2a2420,s*0.22,0.05,z);}}
    A(B(0.16,1,0.7,1.1),0xe6b0a4,0,0.72,-0.35);A(limb([0,1.3,-0.8],[0,0.65,-0.92],0.025,0.02,6),0xf2efe8);A(B(0.05,1,1.6,1),0x26211e,0,0.6,-0.92);cow=mergeGeos(l);
    l=[];A=grp(l,0,0,0,0);const rs=mulberry32(5);for(let i=0;i<46;i++){const a=i*2.4,v=1-2*(i+0.5)/46,q=Math.sqrt(1-v*v);A(Ic(0.17+rs()*0.05,1),i%3?0xece6d8:0xf5f0e4,Math.cos(a)*q*0.36,0.78+v*0.32,Math.sin(a)*q*0.56);}A(B(0.36,1,0.9,1.5),0xe9e3d4,0,0.78,0);A(B(0.13,0.85,1,1.35),0x2b2725,0,0.98,0.76);A(Ic(0.13,1),0xf0eadc,0,1.1,0.64);
    for(const s of [-1,1]){A(B(0.06,1.4,0.5,0.8),0x2b2725,s*0.15,1.04,0.68);for(const z of [-0.33,0.33])A(limb([s*0.17,0.55,z],[s*0.17,0.02,z],0.05,0.035,8),0x2b2725);}sheep=mergeGeos(l);}
  cow.userData.keep=sheep.userData.keep=true;return {cow,sheep};})();
function flushAnimals(an){for(const k of ['cow','sheep']){const arr=an[k];if(!arr.length)continue;flushIM(arr.map(([x,y,z,r,s])=>{dummy.position.set(x,y,z);dummy.rotation.set(0,r,0);dummy.scale.setScalar(s);dummy.updateMatrix();return [dummy.matrix.clone(),0xffffff];}),ANIMAL_PROTO[k],vcMat,true);}}
