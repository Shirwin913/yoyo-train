/* 小鎮的配置：車站前的大街（跑車）、另一側的市集步道（行人徒步）、店面、後巷與菜園 */
'use strict';

/* 街道的橫剖面。o 是離軌道的距離，y 是離地高度 */
const WALK_ROWS = (() => {
  const walk = 0xa59c8b, curb = 0xb4aa98, { flag, stone, plaster } = SK;
  return {
    inner: [{ o: 23.6, y: -0.3, c: curb, k: stone }, { o: 23.6, y: 0.23, c: walk, k: flag }, { o: 24.9, y: 0.235, c: walk, k: flag }, { o: 26.1, y: 0.24, c: walk, k: flag }, { o: 27.2, y: 0.245, c: curb, k: plaster }, { o: 27.45, y: 0.235, c: curb, k: plaster }],
    outer: [{ o: 36.55, y: 0.235, c: curb, k: plaster }, { o: 36.8, y: 0.245, c: walk, k: flag }, { o: 38, y: 0.24, c: walk, k: flag }, { o: 39.2, y: 0.235, c: walk, k: flag }, { o: 40.4, y: 0.23, c: walk, k: flag }, { o: 41.4, y: 0.225, c: curb, k: stone }, { o: 41.4, y: -0.3 }]
  };
})();
const ROAD_ROWS = (() => { const g = 0x7d786e, r = 0x5c5d5e, k = SK.road; return [...WALK_ROWS.inner, { o: 27.49, y: 0.11, c: g, k: SK.sett }, { o: 27.95, y: 0.12, c: r, k }, { o: 29.6, y: 0.17, c: r, k }, { o: 31.2, y: 0.2, c: r, k }, { o: 32.8, y: 0.2, c: r, k }, { o: 34.4, y: 0.17, c: r, k }, { o: 36.05, y: 0.12, c: g, k: SK.sett }, { o: 36.51, y: 0.11, c: 0xb4aa98, k: SK.plaster }, ...WALK_ROWS.outer]; })();
/* 步道：暖色小方石，兩道石板帶把路面分成三份 */
const PLAZA_ROWS = (() => { const s = 0xa08a72, b = 0xb3a994, k = SK.sett; return [...WALK_ROWS.inner, { o: 27.47, y: 0.18, c: s, k }, { o: 28.7, y: 0.185, c: s, k }, { o: 29.7, y: 0.17, c: b, k: SK.flag }, { o: 30.3, y: 0.17, c: s, k }, { o: 32, y: 0.19, c: s, k }, { o: 33.7, y: 0.17, c: b, k: SK.flag }, { o: 34.3, y: 0.17, c: s, k }, { o: 35.4, y: 0.185, c: s, k }, { o: 36.53, y: 0.18, c: 0xb4aa98, k: SK.plaster }, ...WALK_ROWS.outer]; })();
const LANE_ROWS = [55.7, 56.3, 57.4, 58.5, 59.1].map((o, i) => ({ o, y: [0.0, 0.05, 0.08, 0.05, 0.0][i], c: i < 4 ? 0x8a7d68 : undefined, k: SK.gravel }));
const ZEBRA = [-12, 100], TOWN_END = 186, ROUND_O = 33.1; /* 斑馬線的位置、街尾圓環的圓心 */
/* 靠街兩排輪流出現的房型，與後排的小屋 */
const STATION_TYPES = [18, 16, 20, 10, 15, 14, 18, 20, 9];
const MARKET_TYPES = [19, 14, 16, 8, 15, 19, 18, 7];
const EDGE_TYPES = [8, 1, 4, 9, 7, 11, 19, 5], YARD_TYPES = [0, 2, 4, 5, 1, 3, 7, 9, 11];
const TOWN_LINKS = {1: [-110,...ZEBRA], '-1':[-122,-6,114]};
/* 正門離房屋中心多遠 */
const DOOR_X = { 15: -1.55, 16: -1.55, 17: 0.9 };

function buildTown(st, rand, addHouse, steel) {
  const sc = st.sc, list = [], paint = [], lamps = [], wins = [], pools = [], lit = [[], [], [], []], own = mulberry32(seed ^ 40961), plates = new Plates(), bag = new PropBag(), homes = [];
  const dirTo = (f, sg) => Math.atan2(f.sx * sg, f.sz * sg), okAt = (x, z) => { const h = baseH(x, z); return h > waterY + 1.5 && RD > RW + 5; };
  const spot = (q, o) => { const f = frameAt(sc + q, o); f.ok = okAt(f.x, f.z); f.at = [f.x, terrainH(f.x, f.z), f.z]; return f; };
  resetTownMap(townC[0], townC[1]); writeRoadNames(st.name + '大街', '市集步道');
  const streets = { 1: new Street(sc, 1, -177.6, 177.6, ROAD_ROWS), '-1': new Street(sc, -1, -190, 190, PLAZA_ROWS) };
  for (const side of [1, -1]) {
    const S = streets[side]; S.build(list); S.walk = [-170, 170]; S.blocks = []; S.lanes = side > 0 ? [26.2, 39.05] : [26.1, 29.2, 32, 34.6, 39.05]; if (side > 0) { S.cross = ZEBRA; S.curb = [26.95, 37.0]; }
    const pave = (q, o) => S.at(q, o);
    const links=TOWN_LINKS[side], nearLink=(q,r)=>links.some(v=>Math.abs(q-v)<r);
    /* 大街兩側在路口讓出通道。以實際世界距離檢查彎道內側，避免屋簷穿插。 */
    for (const [off, face, skipSt] of [[21, 1, side > 0], [44, -1, false], [66, -1, false]]) {
      let s = sc - 180, last = -1; while (s < sc + 180) {
        s += 7.5 + rand() * 3; if (skipSt && Math.abs(s - sc) < 42) continue; if (side < 0 && off === 44 && (Math.abs(s - (sc + 70)) < 16 || Math.abs(s - (sc - 60)) < 14)) continue;
        if (off === 66 && rand() < 0.35) continue; const j = rand() - 0.5, f0 = frameAt(s, side * (off + j * 2)); if (!okAt(f0.x, f0.z)) continue; nearest(f0.x, f0.z); if (NT_d < 12) continue;
        const q=s-sc,row=off===66,outer=Math.abs(q)>126;
        const o=off===21?20.45+j*0.6:off===44?45.05+j*0.8:66+j*2.4;
        const f=frameAt(s,side*o),types=row?YARD_TYPES:outer?EDGE_TYPES:side>0?STATION_TYPES:MARKET_TYPES;
        let i=Math.floor(rand()*types.length);
        if(types[i]===last)i=(i+1)%types.length;
        const turn=rand()-0.5,scale=rand();
        if(off===44&&nearLink(q,7.6)||row&&nearLink(q,10.4))continue; /* 後排讓出橫街 */
        const corner=off===44&&nearLink(q,15)&&last!==17;
        const type=corner?17:types[i];
        const h={type,x:f.x,z:f.z,q,o,side,row:off,rot:dirTo(f,side*face)+turn*(row?0.10:0.023),
          s:row?0.88+scale*0.23:0.93+scale*0.12};
        const span=((SHOP_SPEC[type]?.w||6)/2+(corner?0.98:0.43))*h.s;
        if(homes.some(p=>Math.hypot(p.x-h.x,p.z-h.z)<span+p.span+0.28))continue;
        if(!addHouse(type,h.x,h.z,h.rot,h.s))continue;
        last=type;h.span=span;homes.push(h);blockGround(h.x,h.z,h.rot,span,3.6*h.s);
      }
    }
    /* 路燈、行道樹、彩旗 */
    const lampAt = (q, o) => { const f = spot(q, side * o); if (!f.ok) return null; const [x, y, z] = pave(q, o); lampPostHQ(grp(list, x, y - 0.02, z, f.hd), grp(lamps, x, y - 0.02, z, f.hd)); pools.push({ x, z, r: 4.2, y: (X, Z) => terrainH(X, Z) + 0.25 }); const g = new THREE.Sprite(glowMat); g.position.set(x, y + 4.15, z); g.scale.set(4.5, 4.5, 1); world.add(g); return [x, y + 4.4, z]; };
    for (let q = -180; q <= 180; q += 16) {
      const a = Math.abs(q) < 177 ? lampAt(q, 27.05) : null, b = Math.abs(q) < 177 ? lampAt(q, 36.95) : null; if (a && b && (side < 0 || q % 32 === 12)) bunting(a, b, steel);
      const f1 = frameAt(sc + q, side * 27.2), f = spot(q + 8, side * 37.7); if (!okAt(f1.x, f1.z) || !f.ok) continue; const leaf = Math.floor(rand() * 4), Q = q + 8; if (Q > 174 || side > 0 && ZEBRA.some(z => Math.abs(z - Q) < 3.5)) continue;
      const p = pave(Q, 37.55); treePit(grp(list, p[0], p[1] - 0.24, p[2], f.hd), own); S.blocks.push({ q: Q, o: 37.55, r: 0.7, lean: 1 }); townTrees.push({ kind: leaf === 3 ? 'autumn' : 'broad', at: [p[0], p[1] + 0.2, p[2], 0.5 + own() * 0.16, own()] });
    }
    /* 街上的行人：位置照舊由地圖的亂數決定，長相與走路的習慣用自己的亂數 */
    for (let k = 0; k < 7; k++) { const q = (rand() - 0.5) * 300, po = side * (29 + rand() * 7), f = frameAt(sc + q, po); if (okAt(f.x, f.z)) { rand(); dress(rand, false); } for (let i = 0; i < 4; i++) addWalker(S, own, clamp(q + (own() - 0.5) * 90, -165, 165)); }
  }
  for (const h of homes) h.row === 66 ? yard(h) : front(h);
  for (const side of [1, -1]) {
    const S = streets[side];
    const blocked=q=>TOWN_LINKS[side].some(v=>Math.abs(v-q)<3.6);
    for (let q = -176; q <= 176; q += 36) for (const [o, fc] of [[25.3, side], [40.55, -side]]) { const Q = q + (o > 30 ? 18 : 0), f = spot(Q, side * o); if (!f.ok || blocked(Q) || Math.abs(Q) > 172 || side > 0 && o < 30 && Math.abs(Q) < 42 && Math.abs(Q) > 10) continue; const p = S.at(Q, o), ry = dirTo(f, fc); benchHQ(turned(grp(list, ...p, ry), 0, 0, 0, -Math.PI / 2)); if (own() < 0.45) person(list, p[0] - Math.sin(ry) * 0.02 + Math.cos(ry) * 0.4, p[1] - 0.02, p[2] - Math.cos(ry) * 0.02 - Math.sin(ry) * 0.4, ry, own, true); }
    for (let k = 0; k < 10; k++) { /* 店門口的木桶與木箱 */
      const q = (rand() - 0.5) * 340, o = 40.5 + rand() * 0.4, f = spot(q, side * o); if (!f.ok) continue;
      const Q=blocked(q)?q+7.6:q;
      const F = grp(list, ...S.at(Q, o), rand() * 6);
      if (rand() < 0.6) for (let i = 0; i < 1 + Math.floor(rand() * 3); i++) barrelHQ(F, (i - 1) * 0.7); else { crateHQ(F, 0, 0, 0, 0, 0.72, 0.56, 0.62); crateHQ(F, 0.1, 0.58, 0.04, 0.35, 0.56, 0.42, 0.48); }
    }
    backLane(side);
    for(const q of TOWN_LINKS[side])passage(q,side);
  }
  function passage(q,side){
    // 石板巷從人行道接到後巷，兩側留出樹穴、花台和小型休息區。
    const pos=(o,dx)=>spot(q+dx,side*o);
    if([41.4,46,51,55.8,57.4].some(o=>!pos(o,0).ok||NT_d<o-6))return;
    const profile=[-2.15,-1.88,-1.55,1.55,1.88,2.15].map((o,i)=>({
      o,y:i===0||i===5?0:0.035,c:i===2?0xb9ac93:0x938876,k:i===2?SK.flag:SK.sett
    }));
    new Street(sc,side,41.35,56.35,profile,(o,dx)=>{
      const f=pos(o,dx),y=Math.max(f.at[1],groundY(f.x,f.z));
      return [f.x,y+lerp(0.192,0.052,smooth(41.35,46,o)),f.z];
    }).build(list);
    for(let o=42;o<=56;o+=1.5){
      const f=pos(o,0);blockGround(f.x,f.z,f.hd,1.1,2.25);
    }
    for(const e of [-1,1]){
      const f=pos(47.2,e*3.38),b=pos(50.5,e*3.3);
      if(!f.ok||!b.ok||townSpot(f.x,f.z)||townSpot(b.x,b.z))continue;
      townTrees.push({kind:e===side?'birch':'autumn',at:[f.x,groundY(f.x,f.z),f.z,0.57,own()]});
      const ry=b.hd+(e>0?Math.PI:0);
      benchHQ(turned(grp(list,...b.at,ry),0,0,0,-Math.PI/2));
      bag.put('planter',pos(43,e*3.05).at,ry,0.91);
      for(let i=0;i<3;i++){
        const bed=pos(45+i*1.62,e*4.66);
        if(townSpot(bed.x,bed.z))continue;
        bag.put('hedge',bed.at,bed.hd,0.83);
        blockGround(bed.x,bed.z,bed.hd,0.9,0.55);
      }
      blockGround(b.x,b.z,ry,1.12,0.55);
    }
  }
  mainStreet(); stationGarden(); marketStreet();
  let keepAt = null; { let best = null, bh = -1e9; for (let q = 0; q < 260; q++) { const a = rand() * 6.28, r = 170 + rand() * 260, x = townC[0] + Math.cos(a) * r, z = townC[1] + Math.sin(a) * r, h = baseH(x, z); if (RD < RW + 30) continue; nearest(x, z); if (NT_d < 55) continue; let low = h; for (let k = 0; k < 8; k++) low = Math.min(low, baseH(x + Math.cos(k * 0.785) * 30, z + Math.sin(k * 0.785) * 30)); const mark = h - 3 * Math.max(0, h - low - 13); /* 太陡的地方地基會懸空 */ if (mark > bh) { bh = mark; best = [x, z, h]; } }
    if (best) { keepAt = [best[0], best[1], Math.atan2(townC[0] - best[0], townC[1] - best[1])]; castle(list, wins, best[0], best[2], best[1], keepAt[2], 1.25); } }
  buildDistrict(st, addHouse, okAt, homes, keepAt);
  meshOf(list, vcMat); meshOf(paint, paintMat, null, false); meshOf(lamps, lampMat, null, false); meshOf(wins, windowMat, null, false); lightPools(pools); plates.flush(); bag.flush();
  ['red', 'amber', 'green'].forEach((k, i) => meshOf(lit[i], TRAFFIC[k], null, false)); for (const g of lit[3]) world.add(new THREE.Mesh(g, walkFace));

  /* 房子附近的一點：X 往右、Z 往前（以房子為準） */
  function near(h, X, Z) { const c = Math.cos(h.rot), s = Math.sin(h.rot), x = h.x + X * c + Z * s, z = h.z - X * s + Z * c; return [x, terrainH(x, z), z]; }
  /* 店門口：招牌、盆栽、腳踏車、花台 */
  function front(h) {
    const S = streets[h.side], P = SHOP_SPEC[h.type], half = (P ? P.d / 2 : 3.3) * h.s, edge = h.row === 21 ? 24.95 : 40.75, door = (DOOR_X[h.type] || 0) * h.s, f = frameAt(sc + h.q, 0), y0 = terrainH(h.x, h.z);
    // 玄關鋪石隨街道的彎度和高低銜接到人行道。
    const inner=h.row===21, curb=inner?23.6:41.4, end=h.o+(inner?1:-1)*(half-0.55);
    const width=(P?P.w:5.8)*h.s*0.5;
    if((inner?1:-1)*(curb-end)>0.03){
      const rows=[-width,width].map(o=>({o,y:0,c:0xaaa08b,k:SK.flag}));
      new Street(sc,h.side,0,1,rows,(t,dx)=>{
        const p=frameAt(sc+h.q+dx,h.side*lerp(curb,end,t));
        return [p.x,lerp(S.at(h.q+dx,curb)[1],y0+0.25*h.s,t),p.z];
      }).build(list);
      const c=frameAt(sc+h.q,h.side*(curb+end)/2);
      blockGround(c.x,c.z,h.rot,width,Math.abs(curb-end)/2+0.35);
    }
    const at = (X, more) => { const p = near(h, X, half + 0.35), q = h.q + (p[0] - h.x) * f.tx + (p[2] - h.z) * f.tz; return S.at(q, h.row === 21 ? edge + (more || 0) : edge - (more || 0)); };
    if (P && P.sign) { const [y, z, w, ht] = P.sign, X = P.signX || 0, name = { board: Math.floor(own() * 12) }, p = near(h, X * h.s, (z + 0.03) * h.s); plates.add(plateGeo(name, w * h.s, ht * h.s), p[0], y0 + y * h.s, p[2], h.rot);
      if (own() < 0.6) { const u = h.type === 17 ? 1 : own() < 0.5 ? -1 : 1, b = near(h, u * 2.75 * h.s, half + 0.62), F = grp(list, b[0], y0 + 3.95 * h.s, b[2], h.rot); F(as(SK.wood, RB(0.05, 0.34, 1.08, 0.012)), 0x4a3222); F(as(SK.iron, limb([0, 0.3, -0.72], [0, 0.3, 0.56], 0.016)), 0x24282a); F(as(SK.iron, tube([[0, -0.1, -0.72], [0, 0.12, -0.45], [0, 0.29, 0.1]], 0.012, 6)), 0x24282a); for (const e of [-0.4, 0.4]) F(as(SK.iron, Bx(0.012, 0.14, 0.012)), 0x24282a, 0, 0.23, e); for (const e of [-1, 1]) plates.add(plateGeo(name, 1.0, 0.27), b[0] + Math.cos(h.rot) * e * 0.029, y0 + 3.95 * h.s, b[2] - Math.sin(h.rot) * e * 0.029, h.rot + e * Math.PI / 2); } }
    if (Math.abs(h.q) > 172) return; const pot = () => own() < 0.5 ? 'potA' : 'potB'; if (own() < 0.7) for (const e of [-1, 1]) bag.put(pot(), at(door + e * 0.95), own() * 6, 0.9 + own() * 0.5);
    const free = [-2.3, 2.3].filter(x => Math.abs(x - door) > 1.6), X = free[Math.floor(own() * free.length)], k = own(), side = h.rot;
    if (k < 0.24) for (let i = 0; i < 1 + own() * 2; i++) bag.put('bike', at(X + i * 0.18, i * 0.32), side + (own() - 0.5) * 0.12, 1, [0x9c2f28, 0x2f5c86, 0x3f6d55, 0x24303a, 0xc9b48a][Math.floor(own() * 5)]); else if (k < 0.46) bag.put('planter', at(X), side); else if (k < 0.56) bag.put('bin', at(X), side, 1, 0x34503f); else if (k < 0.7) for (let i = 0; i < 3; i++) bag.put(pot(), at(X - 0.6 + i * 0.55), own() * 6, 0.7 + own() * 0.7);
  }
  /* 一排籬笆：從 q0 到 q1，每片 2 公尺，gap 是門口 */
  function fence(kind, side, q0, q1, o, gap, col) { const a = frameAt(sc + (q0 + q1) / 2 - 2, side * o), b = frameAt(sc + (q0 + q1) / 2 + 2, side * o), step = 7.9 / Math.hypot(a.x - b.x, a.z - b.z); /* 彎道外側比較長，間距跟著縮放 */
    for (let q = q0 + step / 2; q <= q1 - step * 0.45; q += step) { if (gap !== undefined && Math.abs(q - gap) < 1.1) continue; const f = spot(q, side * o); if (f.ok) bag.put(kind, f.at, f.hd - Math.PI / 2, 1, col); } }
  function backLane(side) {
    const good = q => { const f = spot(q, side * 57.4); return f.ok && NT_d > 50 && !(side < 0 && Math.abs(q - 70) < 13); }; let a = null;
    for (let q = -172; q <= 180; q += 8) { if (q <= 172 && good(q)) { if (a === null) a = q; continue; } if (a !== null && q - 8 - a >= 16) { new Street(sc, side, a, q - 8, LANE_ROWS, (Q, o) => { const f = frameAt(sc + Q, side * o); return [f.x, Math.max(terrainH(f.x, f.z), groundY(f.x, f.z)) + 0.02, f.z]; }).build(list); for (let u = a; u <= q - 8; u += 3) { const f = frameAt(sc + u, side * 57.4); blockGround(f.x, f.z, f.hd, 1.5, 1.8); } } a = null; }
  }
  /* 後排小屋的前院：石板小徑、籬笆、果樹 */
  function yard(h) {
    const { q, side } = h, kind = own() < 0.55 ? 'picket' : 'hedge', col = kind === 'picket' ? [0xe0dccf, 0xe0dccf, 0x8fa08a, 0x7a5a3c][Math.floor(own() * 4)] : 0xffffff; fence(kind, side, q - 4, q + 4, 60.1, q, col);
    for (let i = 0; i < 6; i++) { const p = near(h, (own() - 0.5) * 0.3, 3.5 * h.s + 0.35 + i * 0.62), o = Math.abs((p[0] - h.x) * Math.sin(h.rot) + (p[2] - h.z) * Math.cos(h.rot)); if (h.o - o < 59.3) break; grp(list, p[0], Math.max(p[1], groundY(p[0], p[2])), p[2], h.rot + (own() - 0.5) * 0.3)(as(SK.flag, RB(0.85, 0.1, 0.5, 0.02)), 0xa59c8b, 0, 0.02, 0); blockGround(p[0], p[2], h.rot, 0.6, 0.5); }
    for (const e of [-1, 1]) { if (own() < 0.7) bag.put(own() < 0.5 ? 'potA' : 'potB', near(h, e * 1.15, 3.35 * h.s), own() * 6, 1 + own() * 0.5); const p = near(h, e * (2.7 + own()), 4.6 + own()), k = own(); if (k < 0.4) { townTrees.push({ kind: own() < 0.3 ? 'autumn' : 'broad', at: [p[0], p[1] - 0.05, p[2], 0.26 + own() * 0.16, own()] }); } else if (k < 0.62) { bag.put('veg' + Math.floor(own() * 3), near(h, e * 2.6, 4.7), h.rot); blockGround(p[0], p[2], h.rot, 0.7, 1.2); } }
  }
  /* 街屋後面的院子：菜園、工具間、曬衣架、鞦韆 */
  function garden(h) {
    const { q, side } = h, k = own(), put = (n, X, Z, ry, hw, hd) => { const p = near(h, X, Z); if (!okAt(p[0], p[2])) return; bag.put(n, p, h.rot + (ry || 0)); if (hw) blockGround(p[0], p[2], h.rot + (ry || 0), hw, hd); };
    fence(own() < 0.6 ? 'picket' : 'hedge', side, q - 4, q + 4, 55.1, q + 1, own() < 0.6 ? 0xe0dccf : 0x7a5a3c);
    if (k < 0.3) { put('veg' + Math.floor(own() * 3), -2.2, -6.6, 0, 0.7, 1.3); put('veg' + Math.floor(own() * 3), -0.6, -6.6, 0, 0.7, 1.3); put('shed', 2.3, -7.6, Math.PI, 1.2, 1); } else if (k < 0.55) put('laundry', 0, -6.4, 0.1); else if (k < 0.7) { put('swing', 0.6, -6.8, 0.3); } else if (k < 0.85) { put('shed', -2.2, -7.5, Math.PI, 1.2, 1); put('veg1', 1.6, -6.4, 0, 0.7, 1.3); }
    if (own() < 0.5) { const p = near(h, 3.2, -6 - own() * 2); townTrees.push({ kind: own() < 0.35 ? 'autumn' : 'broad', at: [p[0], p[1] - 0.05, p[2], 0.28 + own() * 0.18, own()] }); }
  }
  /* ---------- 車站前的大街 ---------- */
  function mainStreet() {
    const S = streets[1], hd = q => frameAt(sc + q, 0).hd, line = (q0, q1, o0, o1, c) => mark(paint, S, q0, q1, o0, o1, c || LINE_W), clear = (q, m) => ZEBRA.every(z => Math.abs(q - z) > m), BUS = 24;
    for (const h of homes) if (h.row === 44 && !(h.side < 0 && Math.abs(h.q - 70) < 24)) garden(h);
    /* 標線：雙黃線、車道邊線、斑馬線、停止線 */
    for (let q = -176; q < 176; q += 4.4) if (clear(q + 2.2, 7.4)) for (const e of [-0.12, 0.12]) line(q, q + 4.4, ROUND_O + e - 0.045, ROUND_O + e + 0.045, LINE_Y);
    for (const z of ZEBRA) {
      for (let o = 28.25; o < 35.8; o += 0.95) line(z - 1.9, z + 1.9, o, o + 0.5); line(z + 3.1, z + 3.5, 30.2, 32.9); line(z - 3.5, z - 3.1, 33.3, 35.9); for (const o of [26.45, 36.7]) line(z - 1.9, z + 1.9, o, o + 0.72, 0xc79a2c);
      const arm = dirTo(frameAt(sc + z, 0), 1); trafficPole(list, lit, S.at(z - 2.7, 26.9), hd(z), arm, 5.7, arm); trafficPole(list, lit, S.at(z + 2.7, 37.0), hd(z) + Math.PI, arm + Math.PI, 3.6, arm + Math.PI);
      for (const [q, o, ry] of [[z + 5.2, 26.9, hd(z)], [z - 5.2, 37.0, hd(z) + Math.PI]]) signPost(list, plates, S.at(q, o), ry, [[SIGN.cross, 0.62]], 2.7);
      for (const e of [-1, 1]) for (const o of [26.95, 36.95]) bag.put('bollard', S.at(z + e * 2.15, o), 0);
    }
    /* 路面大字與限速 */
    for (const [q, o, d] of [[62, 31.55, -1], [-70, 34.55, 1], [18, 34.55, 1], [150, 31.55, -1]]) { const a = S.at(q - d, o), b = S.at(q + d, o), p = S.at(q, o); plates.add(plateGeo(SIGN.slow, 1.5, 3.0), p[0], p[1] + 0.025, p[2], hd(q) + (d > 0 ? Math.PI : 0), -Math.PI / 2 + (b[1] - a[1]) / 2); }
    /* 停車格：靠車站這一側 */
    for (let q = -168; q < 166; q += 5.8) {
      if (!clear(q + 2.9, 9.5) || q > BUS - 17 && q < BUS + 14) continue; line(q, q + 5.8, 30.02, 30.12); for (const e of [q, q + 5.8]) line(e - 0.05, e + 0.05, 28.05, 30.1);
      if (own() < 0.4) continue; const { kind, color } = pickCar(own, true), [za, zb] = CARS[kind].spec.axle, c = q + 2.9 + (own() - 0.5) * 0.6, a = S.at(c - za, 28.98), b = S.at(c - zb, 28.98), m = S.at(c, 28.98);
      if (!okAt(m[0], m[2])) continue; PARKED.push({ kind, x: m[0], y: lerp(b[1], a[1], -zb / (za - zb)), z: m[2], hd: Math.atan2(a[0] - b[0], a[2] - b[2]), pitch: -Math.atan2(a[1] - b[1], za - zb), color, spin: own() * 6, steer: (own() - 0.5) * 0.4, brake: 0, parked: true });
    }
    line(BUS - 9, BUS + 9, 30.0, 30.12, LINE_Y); for (const e of [-9, 9]) line(BUS + e - 0.06, BUS + e + 0.06, 28.05, 30.1, LINE_Y); { const p = S.at(BUS, 29.0); plates.add(plateGeo(SIGN.bus, 1.5, 1.5), p[0], p[1] + 0.025, p[2], hd(BUS), -Math.PI / 2 - (S.at(BUS + 1, 29)[1] - S.at(BUS - 1, 29)[1]) / 2); }
    const face = dirTo(frameAt(sc + BUS, 0), 1); busShelter(list, plates, S.at(BUS + 2, 24.95), face); for (const e of [-1.3, 0, 1.3]) S.blocks.push({ q: BUS + 2 + e, o: 24.7, r: 1.0, lean: 1 });
    for (let i = 0; i < 3; i++) { const p = S.at(BUS - 0.5 - i * 1.0, 26.3 - (i % 2) * 0.35); standFolk(p[0], p[1], p[2], face + (own() - 0.5) * 0.9, own); S.blocks.push({ q: BUS - 0.5 - i, o: 26.4, r: 0.45, lean: -1 }); }
    /* 街尾的圓環 */
    const loop = []; const R = 5.9, turn = [2.35, 1.7, 1, 0.35, -0.35, -1, -1.7, -2.35];
    for (const e of [-1, 1]) {
      const c = frameAt(sc + e * TOWN_END, ROUND_O), Y = (x, z) => terrainH(x, z) + 0.15; roadDisc(list, c.x, c.z, 9.4, Y, 2.6); blooms(grp(list, c.x, Y(c.x, c.z) + 0.26, c.z, 0), 0, 0, 0, 3.4, 3.4, own, [0xc93f56, 0xd9a63a, 0xf0e2d0], 240); blockGround(c.x, c.z, 0, 8.6, 8.6);
      lampPostHQ(grp(list, c.x, Y(c.x, c.z) + 0.2, c.z, 0), grp(lamps, c.x, Y(c.x, c.z) + 0.2, c.z, 0)); const g = new THREE.Sprite(glowMat); g.position.set(c.x, c.y > 0 ? Y(c.x, c.z) + 4.4 : 0, c.z); g.scale.set(4.5, 4.5, 1); world.add(g); pools.push({ x: c.x, z: c.z, r: 6, y: (X, Z) => Y(X, Z) + 0.05 });
      const s = frameAt(sc + e * (TOWN_END - 2.2), ROUND_O); signPost(list, plates, [s.x, Y(s.x, s.z) + 0.15, s.z], hd(e * TOWN_END) + (e > 0 ? Math.PI : 0), [[SIGN.round, 0.62]], 2.2); for (let i = -2; i <= 2; i++) { const a = i * 0.42, p = frameAt(sc + e * (TOWN_END + Math.cos(a) * 9.9), ROUND_O + Math.sin(a) * 9.9); bag.put('bollard', [p.x, terrainH(p.x, p.z) + 0.02, p.z], 0); }
    }
    for (let q = -170; q <= 170; q += 6) loop.push(S.at(q, 34.6)); for (const e of [1, -1]) { for (const t of turn) { const f = frameAt(sc + e * (TOWN_END + Math.cos(t) * R), ROUND_O + e * Math.sin(t) * R); loop.push([f.x, terrainH(f.x, f.z) + 0.165, f.z]); } if (e > 0) for (let q = 170; q >= -170; q -= 6) loop.push(S.at(q, 31.55)); }
    const road = new Loop(loop), shut = () => LIGHTS.car !== 'green', amber = () => LIGHTS.car === 'amber'; for (const z of ZEBRA) { road.stop(S.at(z + 3.6, 31.55), shut, amber); road.stop(S.at(z - 3.6, 34.6), shut, amber); }
    const n = 8; for (let i = 0; i < n; i++) road.add(i === 2 ? 'bus' : pickCar(own).kind, (i + own() * 0.5) / n, own, i === 2 ? { halt: road.where(S.at(BUS, 31.55)), wait: 0, rest: 0, color: 0x2f6b4a } : {}); ROADS.push(road);
    /* 標誌與街道家具 */
    signPost(list, plates, S.at(-33, 26.95), hd(0), [[SIGN.park, 0.6]], 2.6); signPost(list, plates, S.at(68, 26.95), hd(68), [[SIGN.park, 0.6]], 2.6); signPost(list, plates, S.at(163, 26.95), hd(163), [[SIGN.limit, 0.62], [SIGN.kids, 0.66]], 3.1); signPost(list, plates, S.at(-163, 36.95), hd(-163) + Math.PI, [[SIGN.limit, 0.62], [SIGN.kids, 0.66]], 3.1); signPost(list, plates, S.at(40, 36.95), hd(40) + Math.PI, [[SIGN.tow, 0.6]], 2.6);
    for (const [q, o, a] of [[-26, 26.9, 0], [70, 37.0, Math.PI]]) signPost(list, plates, S.at(q, o), dirTo(frameAt(sc + q, 0), 1) + a, [[{ board: 12 }, 1.7, 0.42], [{ board: 14 }, 1.9, 0.48]], 3.2);
    for (const q of [-150, -96, -48, 4, 56, 118, 158]) bag.put('manhole', S.at(q, 31.6 + (q % 4 ? 3 : 0)), 0); for (let q = -164; q < 170; q += 24) for (const o of [27.72, 36.28]) { const p = S.at(q, o); p[1] += 0.005; bag.put('drain', p, hd(q) - Math.PI / 2); }
    for (const [k, q, o, a, c] of [['postbox', -30, 26.75, 0], ['booth', 36.5, 25.1, 0], ['hydrant', 50, 26.9, 0], ['hydrant', -85, 37.0, Math.PI], ['cabinet', -36.5, 24.6, 0], ['cabinet', 86, 40.9, Math.PI], ['bin', 19, 24.9, 0, 0x34503f], ['bin', -22, 26.8, 0, 0x34503f], ['bin', 58, 36.95, Math.PI, 0x34503f], ['bin', -118, 36.95, Math.PI, 0x34503f], ['planter', -7, 25, 0], ['planter', 7, 25, 0], ['planter', -28, 24.6, 0], ['advert', 13.5, 25.2, 0], ['bike', -38, 26.0, 0, 0x2f5c86], ['bike', -38.6, 26.1, 0.1, 0x9c2f28]]) { bag.put(k, S.at(q, o), dirTo(frameAt(sc + q, 0), 1) + a, 1, c); if (['booth', 'advert', 'bike'].includes(k)) S.blocks.push({ q, o, r: 0.6, lean: 1 }); }
  }
  /* 站前的小花園：石板廣場、樹籬、花圃與幾棵樹 */
  function stationGarden() {
    const rows=[19.3,20.8,22.35,23.6].map((o,i)=>({o,y:[0.055,0.12,0.21,0.23][i],c:i===2?0xb3aa96:0xa59c8b,k:SK.flag}));
    new Street(sc,1,-7.5,7.5,rows).build(list);
    for(let q=-7;q<=7;q++){
      const f=frameAt(sc+q,21.5);
      blockGround(f.x,f.z,f.hd,2.25,0.6);
    }
    fence('hedge', 1, -42, -8, 22.9); fence('hedge', 1, 8, 42, 22.9);
    for (const [q, o] of [[-14, 18.5], [-25, 20], [-35, 17.5], [15, 18.5], [27, 19.5], [37, 17.5]]) { const f = spot(q, o); if (f.ok) townTrees.push({ kind: own() < 0.4 ? 'autumn' : 'broad', at: [f.x, f.at[1] - 0.05, f.z, 0.5 + own() * 0.2, own()] }); }
    for (const [q, o] of [[-19.5, 20.2], [-30.5, 20.2], [21, 20.2], [32.5, 20.2]]) { const f = spot(q, o); if (!f.ok) continue; const F = grp(list, ...f.at, f.hd); F(as(SK.plaster, new THREE.TorusGeometry(1.35, 0.09, 6, 36).rotateX(Math.PI / 2)), 0xb4aa98, 0, 0.06, 0); F(as(SK.leaf, Cy(1.33, 1.33, 0.1, 32)), 0x3a2c20, 0, 0.04, 0); blooms(F, 0, 0.12, 0, 1.7, 1.7, own, [[0xc93f56, 0xf0e2d0], [0xd9a63a, 0x8a6bb0], [0xc2517a, 0xf0e2d0]][Math.floor(own() * 3)], 420); blockGround(f.x, f.z, 0, 1.2, 1.2); }
  }
  /* ---------- 市集步道：噴泉、攤位、教堂、露天咖啡座 ---------- */
  function marketStreet() {
    const S = streets[-1], dir = q => dirTo(frameAt(sc + q, 0), -1), hd = q => frameAt(sc + q, 0).hd;
    { const f = spot(70, -50); if (f.ok) { church(list, wins, ...f.at, dirTo(f, 1)); blockGround(f.x, f.z, dirTo(f, 1), 5.4, 12.6); for (const e of [-1, 1]) { const p = S.at(70 + e * 3.2, 40.6); bag.put('planter', p, dir(70)); } } }
    { const f = spot(-60, -32); if (f.ok) { fountainHQ(list, ...f.at); S.blocks.push({ q: -60, o: 32, r: 5.5, lean: -0.1 }); for (let i = 0; i < 5; i++) { const a = i * 1.3 + own(), p = S.at(-60 + Math.cos(a) * 6.1, 32 + Math.sin(a) * 4.9 * (Math.sin(a) > 0 ? 0.98 : 1)); standFolk(p[0], p[1] + 0.02, p[2], Math.atan2(f.x - p[0], f.z - p[2]) + (own() - 0.5) * 1.4, own); } } }
    for (let k = 0; k < 4; k++) { /* 攤位朝向步道中間，老闆站在後面 */
      const q = 12 + k * 7, f = spot(q, -35.2); if (!f.ok) continue; const p = S.at(q, 35.2); stallHQ(grp(list, p[0], p[1] - 0.02, p[2], f.hd + Math.PI), [0xa23b30, 0x2f5c80, 0xbd8b30, 0x3f6d49][k], own); S.blocks.push({ q, o: 35.3, r: 1.8, lean: -1 });
      const v = S.at(q + own() - 0.5, 36.3); FOLK.push(newFolk(7, own, { x: v[0], y: v[1], z: v[2], ry: dir(q) + Math.PI, pose: 0.4, roof: true })); for (let i = 0; i < 1 + own() * 2; i++) { const c = S.at(q - 0.9 + i * 1.1 + own() * 0.3, 33.6 - own() * 0.3); standFolk(c[0], c[1], c[2], dir(q) + (own() - 0.5) * 0.7, own); }
    }
    fence('hedge', -1, -73, -47, 42.3); fence('hedge', -1, 54, 64, 42.3); fence('hedge', -1, 76, 86, 42.3); /* 空地的邊緣種樹籬 */
    let n = 0; const tones = [0xa8432f, 0x3f6d55, 0xc9a352, 0x31506e, 0xd9d0ba];
    for (const h of homes) { if (h.side > 0 || h.row !== 44 || ![16, 14, 17].includes(h.type) || h.q > 4 && h.q < 42 || Math.abs(h.q) > 160 || !okAt(h.x, h.z)) continue; const t = tones[n++ % 5];
      for (const e of [-1.6, 1.6]) { const p = S.at(h.q + e, 35.0); bag.put('cafe', p, dir(h.q) + Math.PI / 2 + (own() - 0.5) * 0.5, 1, t); if (own() < 0.7) { const u = own() < 0.5 ? 1 : -1, ry = dir(h.q) + (u > 0 ? -Math.PI / 2 : Math.PI / 2); person(list, p[0] - Math.sin(ry) * 0.82, p[1] - 0.02, p[2] - Math.cos(ry) * 0.82, ry, own, true); } } for (const e of [-3.1, 3.1]) bag.put('planter', S.at(h.q + e, 35.1), hd(h.q), 0.9); S.blocks.push({ q: h.q - 1.6, o: 35, r: 1.5, lean: -1 }, { q: h.q + 1.6, o: 35, r: 1.5, lean: -1 }); }
    for (const e of [-1, 1]) { for (let i = 0; i < 5; i++) bag.put('bollard', S.at(e * 187, 28.4 + i * 1.8), 0); for (const [o, i] of [[27.1, SIGN.walkers], [36.9, SIGN.noEntry]]) signPost(list, plates, S.at(e * 185.5, o), hd(e * 185) + (e > 0 ? 0 : Math.PI), [[i, 0.62]], 2.7); }
    for (const q of [-44, 48]) signPost(list, plates, S.at(q, 27.0), dir(q), [[{ board: 13 }, 1.7, 0.42], [{ board: 15 }, 1.9, 0.48]], 3.2);
    for (const [k, q, o] of [['advert', -38, 33], ['postbox', 47, 27.0], ['booth', -76, 25.1], ['bin', 8, 34.9], ['bin', -50, 27], ['bin', 56, 36.9], ['bin', -110, 27], ['bin', 122, 27]]) { bag.put(k, S.at(q, o), dir(q) + (o > 34 ? Math.PI : 0), 1, k === 'bin' ? 0x34503f : undefined); if (o > 27.1 || k === 'booth') S.blocks.push({ q, o, r: 0.8, lean: 1 }); }
    for (let q = -160; q <= 160; q += 32) { if (q === -64 || q === 0 || q === 32) continue; bag.put('planter', S.at(q, 31.95), hd(q) - Math.PI / 2, 1.15); S.blocks.push({ q, o: 31.95, r: 0.9, lean: own() - 0.5 }); }
  }
}

/* 路燈之間的三角彩旗 */
const BUNT_TONES = [0xb8453a, 0xd9b03c, 0x3f78a8, 0x4f9560, 0xd98a96, 0xe9e2d0].map(c => new THREE.Color(c));
function bunting(a, b, steel) {
  const P = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 2.4 * t * (1 - t), lerp(a[2], b[2], t)], pos = [], col = []; let last = P(0);
  for (let k = 0; k < 14; k++) { const t = (k + 0.5) / 14, p = P(t - 0.027), q = P(t + 0.027), m = P(t), c = BUNT_TONES[k % 6]; pos.push(...p, ...q, m[0], m[1] - 0.46, m[2]); for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b); }
  for (let q = 1; q <= 10; q++) { const p = P(q / 10); beam(steel, last, p, 0.02, 0.02, 0x333333); last = p; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); world.add(new THREE.Mesh(g, bunMat));
}
