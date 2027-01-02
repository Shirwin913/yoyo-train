/* 西部小鎮：正街面向鐵道，中間一條大街往裡面通到廣場和教堂，後面是橫街、住家和馬欄。
   道路動工之前先選地、整平（planWest），聯外道路才接得到；其他景點都避開它。店面的模型在 western.js */
'use strict';

/* 每一種店：w 寬、d 深、h 牆高、up 假立面高出屋頂多少，cap 是假立面的形狀，two 是兩層樓 */
const WEST_SHOP = {
  LIVERY: { w: 9, d: 11, h: 4.5, up: 1.8, cap: 'peak', skin: SK.board, col: 0x8a4a34, trim: 0xcfc4ac, door: 'barn', sign: 'LIVERY STABLE' }, SMITH: { w: 7.6, d: 7.5, h: 4.1, up: 1.4, cap: 'flat', skin: SK.board, col: 0x6e5844, trim: 0xb9a888, door: 'barn', sign: 'BLACKSMITH', leaf: 0x5a4636 },
  STORE: { w: 8.6, d: 9.5, h: 3.7, up: 2.3, cap: 'step', skin: SK.lap, col: 0xb09a68, trim: 0xd6cab0, door: 'double', sign: 'GENERAL STORE', leaf: 0x3f5a46, bg: '#2f4f3f' }, SHERIFF: { w: 6.8, d: 7.5, h: 3.6, up: 1.6, cap: 'flat', skin: SK.stone, side: 0xb39878, col: 0xb39878, trim: 0x8a6a48, door: 'double', sign: 'SHERIFF', bars: true, leaf: 0x6a4630, bg: '#1f1a16', fg: '#e6c25a' },
  SALOON: { w: 11, d: 11.5, h: 6.6, up: 2.2, cap: 'arch', two: true, skin: SK.lap, col: 0x8f5040, trim: 0xd2c3a0, door: 'batwing', sign: 'SALOON', bg: '#5a1f18', fg: '#f0d890' }, BARBER: { w: 5, d: 7, h: 3.6, up: 2.0, cap: 'peak', skin: SK.lap, col: 0xc6bca4, trim: 0x64797a, door: 'double', sign: 'BARBER', leaf: 0x31506e, bg: '#e9e0c8', fg: '#8c2f26' },
  HOTEL: { w: 9.8, d: 10.5, h: 6.6, up: 1.5, cap: 'flat', two: true, skin: SK.lap, col: 0x9aa390, trim: 0xd6cdb4, door: 'double', sign: 'GRAND HOTEL', leaf: 0x7a3a2a, bg: '#24404a' }, BANK: { w: 7.6, d: 8.5, h: 4.5, up: 1.9, cap: 'step', skin: SK.brick, col: 0x9a5a42, trim: 0xd9ceb4, door: 'double', sign: 'BANK', bars: true, leaf: 0x2f4f3f, bg: '#2a2622', fg: '#e6c25a' },
  ASSAY: { w: 6.2, d: 7.5, h: 3.6, up: 1.5, cap: 'flat', skin: SK.board, col: 0x9a8468, trim: 0xcbb896, door: 'double', sign: 'ASSAY OFFICE', leaf: 0x6a4630 }, GAZETTE: { w: 6.8, d: 8.5, h: 4.2, up: 1.7, cap: 'step', skin: SK.brick, col: 0x8a5644, trim: 0xd2c6a8, door: 'double', sign: 'DAILY GAZETTE', leaf: 0x3a3a36, bg: '#efe6cf', fg: '#231d18' },
  CAFE: { w: 6.4, d: 8, h: 3.7, up: 1.8, cap: 'arch', skin: SK.lap, col: 0xb9a27e, trim: 0x7a4a34, door: 'double', sign: "ROSE'S CAFE", leaf: 0x7a3a2a, bg: '#7a2f28', shade: 0x8c4a3a }, DRUG: { w: 7, d: 9, h: 6.4, up: 1.7, cap: 'step', two: true, skin: SK.lap, col: 0x7f9088, trim: 0xe0d8c2, door: 'double', sign: 'DRUG STORE', leaf: 0x2f4f5a, bg: '#e6e0cc', fg: '#2f4a3a' },
  GUNS: { w: 6, d: 7.5, h: 3.7, up: 1.9, cap: 'flat', skin: SK.board, col: 0x6f6252, trim: 0xb8a684, door: 'double', sign: 'GUNSMITH', bars: true, leaf: 0x4a3626, bg: '#23201c', fg: '#d8c08a' }, WIRE: { w: 5.4, d: 7, h: 3.6, up: 1.4, cap: 'flat', skin: SK.lap, col: 0xa8a48c, trim: 0x4f6a5a, door: 'double', sign: 'TELEGRAPH', leaf: 0x3f5a46, bg: '#2f4f3f' },
  TAILOR: { w: 5.8, d: 7.5, h: 3.7, up: 2.0, cap: 'arch', skin: SK.lap, col: 0x9c7f74, trim: 0xddd2ba, door: 'double', sign: 'TAILOR', leaf: 0x4f3a52, bg: '#3f3046' }, GOODS: { w: 8.4, d: 10, h: 6.5, up: 1.8, cap: 'arch', two: true, skin: SK.lap, col: 0xb7a98a, trim: 0x6a4a36, door: 'double', sign: 'DRY GOODS', leaf: 0x5a3426, bg: '#4a2f22' },
  OPERA: { w: 12, d: 13.5, h: 7.0, up: 2.8, cap: 'arch', two: true, skin: SK.brick, col: 0x94503e, trim: 0xe0d2ac, door: 'double', sign: 'OPERA HOUSE', leaf: 0x7a2a24, bg: '#241c30', fg: '#f0d890' }, COURT: { w: 11, d: 11, h: 6.8, up: 2.2, cap: 'peak', two: true, skin: SK.lap, col: 0xd2cab6, trim: 0xf0eadb, door: 'double', sign: 'COURT HOUSE', leaf: 0x4a3626, bg: '#2a3a4a', shade: 0x6a6a64 },
  BAKERY: { w: 5.6, d: 7.5, h: 3.7, up: 1.7, cap: 'peak', skin: SK.lap, col: 0xc9a878, trim: 0xe9dfc6, door: 'double', sign: 'BAKERY', leaf: 0x8a5a34, bg: '#8a5a34' }, LAND: { w: 5.8, d: 7.5, h: 3.8, up: 1.6, cap: 'step', skin: SK.board, col: 0x8d8468, trim: 0xd0c4a4, door: 'double', sign: 'LAND OFFICE', leaf: 0x4d5a48, bg: '#33402f' },
  CANTINA: { w: 9, d: 9, h: 4.2, up: 1.1, cap: 'flat', skin: SK.plaster, col: 0xc99b6e, trim: 0x6a4630, door: 'batwing', sign: 'CANTINA', bg: '#2f5a6a', fg: '#f3d38a', shade: 0x9a6a44 }, BOARD: { w: 9, d: 10, h: 6.4, up: 1.2, cap: 'flat', two: true, skin: SK.lap, col: 0xa99478, trim: 0xe0d5bd, door: 'double', sign: 'BOARDING HOUSE', leaf: 0x5f4a34, bg: '#5a4028' },
  SADDLE: { w: 6.2, d: 8, h: 3.8, up: 1.7, cap: 'peak', skin: SK.board, col: 0x7f5a40, trim: 0xc9b48e, door: 'double', sign: 'SADDLERY', leaf: 0x4a2a1a, bg: '#e2d3ae', fg: '#5a2f1a' }, TOMB: { w: 6, d: 8, h: 3.8, up: 1.8, cap: 'step', skin: SK.board, col: 0x57504a, trim: 0x9a9284, door: 'double', sign: 'UNDERTAKER', leaf: 0x26221f, bg: '#17130f', fg: '#c9c0ac' },
  FEED: { w: 9.4, d: 11, h: 4.8, up: 1.9, cap: 'step', skin: SK.board, col: 0x7a6e54, trim: 0xc4b795, door: 'barn', sign: 'FEED & GRAIN', leaf: 0x6a5a3c, bg: '#3f3a24' }, CHAIRS: { w: 7.4, d: 9, h: 4.0, up: 1.9, cap: 'arch', skin: SK.lap, col: 0x9d8c6e, trim: 0x5a6a5e, door: 'double', sign: 'FURNITURE', leaf: 0x3f4f46, bg: '#2f3f38' }
};
/* 由大到小試：[正街的一半長, 往裡面多深, 等級]。0 是只有一排店；1 有大街和廣場；2 再加橫街；3 再加一排住家 */
const WEST_PLANS = [[80, 92, 3], [68, 92, 3], [68, 70, 2], [56, 70, 2], [50, 50, 1], [43, 13, 0], [33, 12, 0], [24, 12, 0], [17, 12, 0], [13, 12, 0]], WEST_MAIN = 8.4;
/* 正街和大街的店，由路口往外排，排到沒有空間為止 */
const WEST_ROWS = { left: ['SALOON', 'STORE', 'BARBER', 'SHERIFF', 'GAZETTE', 'CANTINA', 'GUNS', 'SMITH', 'LIVERY'], right: ['HOTEL', 'BANK', 'CAFE', 'DRUG', 'ASSAY', 'GOODS', 'WIRE', 'TAILOR', 'FEED'], in0: ['BAKERY'], in1: ['LAND'], deep0: ['OPERA', 'SADDLE', 'COURT', 'TOMB'], deep1: ['BOARD', 'CHAIRS', 'TOMB', 'TAILOR'], one: ['SALOON', 'SHERIFF', 'STORE', 'HOTEL', 'BANK', 'BARBER', 'LIVERY', 'SMITH', 'ASSAY'] };

/* 沙漠裡乾燥、沒有被佔用的地方；built 是已經蓋好的房子 */
const westLand = (x, z) => { const q = groundCell(x, z); return q >= 0 && GROUND.bio[q] > 0.5 && GROUND.riv[q] < 0.2; };
function westDry(built) {
  const S = 24, lots = new Map(), key = (i, j) => i * 4096 + j; for (const h of built) { const k = key(Math.floor(h[0] / S), Math.floor(h[2] / S)); (lots.get(k) || lots.set(k, []).get(k)).push(h); }
  const free = (x, z, r) => { for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) for (const h of lots.get(key(i, j)) || []) if ((h[0] - x) ** 2 + (h[2] - z) ** 2 < r * r) return false; return true; };
  return (x, z, m) => westLand(x, z) && groundY(x, z) > waterY + 4 && !townSpot(x, z) && !onAnyRoad(x, z, m) && free(x, z, 8 + m);
}
/* 選一塊夠大、整地最少的平地；背後的岩台可以削成峭壁。鎮的座標：X 沿著鐵道，+Z 朝鐵道，正街的店面在 Z = 0 */
function planWest(built, addHouse) {
  const dry = westDry(built);
  for (const [half, back, size] of WEST_PLANS) {
    let best = null; const Xs = range(-half - 3, half + 3, size ? 11 : 6);
    for (const side of [-1, 1]) for (let s = 0; s < L; s += 10) {
      const i = idxOf(s); if (zoneArr[i] !== 4 || TUL[i] > 0 || stations.some(t => Math.abs(((s - t.sc) % L + 1.5 * L) % L - L / 2) < half + (side > 0 ? 64 : 52))) continue; const f = frameAt(s, 0), ry = Math.atan2(-side * f.sx, -side * f.sz), c = Math.cos(ry), k = Math.sin(ry);
      for (const v of size ? [42, 50, 60, 72] : [30, 36, 43, 52]) {
        const x0 = f.x + f.sx * side * v, z0 = f.z + f.sz * side * v, H = []; let ok = true;
        /* 先看只要查表的條件，都合格才一點一點量高度 */
        const spots = range(-back, size ? v - 18 : 13, size ? 9 : 5).flatMap(Z => Xs.map(X => [x0 + X * c + Z * k, z0 - X * k + Z * c, Z < 0 && size ? 24 : 13])); if (!spots.every(([x, z, d]) => westLand(x, z) && trackDist(x, z) >= d)) continue;
        for (const [x, z] of spots) { const h = groundY(x, z); if (h - f.y > (size ? 48 : 9) || f.y - h > (size ? 24 : 9) || !dry(x, z, 3)) { ok = false; break; } H.push(h); } if (!ok) continue;
        const Y = clamp(H.slice().sort((a, b) => a - b)[H.length >> 1], f.y - 3, f.y + 4), cost = H.reduce((a, h) => a + Math.max(Y - h, (h - Y) * 0.55), 0) / H.length; if (Y - Math.min(...H) > (size ? 20 : 4) || cost > (size ? 16 : 1.8)) continue;
        let hidden = 0; for (const X of [-half * 0.6, 0, half * 0.6]) for (const o of [9, 14, 20]) if (groundY(x0 + X * c + (v - o) * k, z0 - X * k + (v - o) * c) > f.y + 3.2) hidden += 2; const score = cost * 2 + Math.abs(Y - f.y) * 0.4 + hidden + v * 0.16; if (!best || score < best.score) best = { score, s, side, v, x: x0, z: z0, ry, y: Y, c, k };
      }
    }
    if (!best) continue;
    const T = WEST.plan = Object.assign(best, { half, back, size, len: half * 2, homes: [], gate: null }), W = T.W = (X, Z) => [T.x + X * T.c + Z * T.k, T.z - X * T.k + Z * T.c], pad = (X, Z, hw, hd, round) => { const [x, z] = W(X, Z); levelGround({ x, z, ry: T.ry, hw, hd, y: T.y, flat: 1, round, drop: [0.45, 6, 0.3], rise: 2.6, near: [13, 30] }); };
    { const front = size ? T.v - 18 : 13; pad(0, (front - back) / 2, half + 3, (front + back) / 2, 12); } /* 鎮前到鐵道的空地也整平，從火車上才看得到 */
    /* 住家要在登記場地以前蓋：橫街旁一排，更裡面再一排。左邊最外面留給馬欄 */
    if (size > 1) for (const [Z, rows] of size > 2 ? [[-41, 0], [-69, 1]] : [[-41, 0]]) for (const e of [-1, 1]) for (let X = 29; X < half - 8; X += 17) { if (!rows && e < 0 && X + 17 >= half - 8) { T.corral = [-X, Z]; continue; } const [x, z] = W(e * X, Z); if (addHouse(westHome(x, z), x, z, T.ry + (gh(Math.round(x), Math.round(z), 7) - 0.5) * 0.16, 1)) T.homes.push([e * X, Z]); }
    /* 聯外道路的圓環：正街或橫街的盡頭，最空曠的排前面；鋪路的時候一個個試（roads.js），接得通的才用 */
    T.gates = (size ? [[half + 17, 7.5], [-half - 17, 7.5], [half + 17, -25.5], [-half - 17, -25.5], [half * 0.5, -back - 20], [-half * 0.5, -back - 20], [half + 20, 32], [-half - 20, 32]] : [[half + 15, 7.5], [-half - 15, 7.5], [half * 0.5, -32], [-half * 0.5, -32]]).map(([X, Z]) => { const [x, z] = W(X, Z), pts = range(0, 5.8, 0.785).flatMap(a => [8, 17, 26].map(r => [x + Math.cos(a) * r, z + Math.sin(a) * r])); return { X, Z, x, z, far: !dry(x, z, LOOP_R + 2) || trackDist(x, z) < 26 || Math.abs(groundY(x, z) - T.y) > 12 ? 0 : pts.filter(p => dry(p[0], p[1], 2) && trackDist(...p) > 19 && Math.abs(groundY(...p) - T.y) < 12).length }; }).filter(g => g.far > 8).sort((a, b) => b.far - a.far);
    westLot(...W(0, (13 - back) / 2), T.ry, half + 3, (13 + back) / 2);
    /* 小鎮旁邊要有平交道，從鐵道的另一側才到得了 */
    for (let d = 45; d < 430; d += 12) for (const e of [-1, 1]) { const s = T.s + e * (half + d), F = frameAt(s, 0); if (openTrack(s, 24) && !nearCrossing(s, 130) && !stations.some(t => railGap(s, t.sc) < 130) && [-44, -32, -20, 20, 32, 44].every(o => { const h = baseH(F.x + F.sx * o, F.z + F.sz * o); return Math.abs(h - F.y) < 5 && h > waterY + 1.6; })) { buildCrossing(s); return; } } return;
  }
}

/* 掛在街道兩側之間的一串燈籠：a、b 是兩端 */
function lanternString(E, a, b) {
  const n = 9, sag = Math.hypot(a[0] - b[0], a[2] - b[2]) * 0.07, at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]; for (let i = 0; i < n; i++) stick(E.small, at(i / n), at((i + 1) / n), 0.02, 0.02, 0x2e2a26);
  for (let i = 1; i < n; i++) { const [x, y, z] = at(i / n); grp(E.small, x, y, z, 0)(as(SK.iron, new THREE.ConeGeometry(0.1, 0.07, 8)), 0x35312e, 0, -0.08, 0); grp(E.lamps, x, y, z, 0)(Cy(0.065, 0.055, 0.17, 8), 0xffffff, 0, -0.2, 0); } const m = at(0.5); E.pools.push({ x: m[0], z: m[2], r: 5, y: landY });
}

function buildWestTown({ own, pick, cowboy, dyed, add, trail, bag, dry, seated, sheet, draw, COAT }) {
  const T = WEST.plan; if (!T) return; const { W, half, back, size, ry } = T, G = WEST_MAIN, gy = (X, Z) => landY(...W(X, Z)), local = (list, X, Z, r) => { const [x, z] = W(X, Z); return grp(list, x, landY(x, z) - 0.05, z, ry + (r || 0)); }, horse = (x, z, r, tack) => { const y = landY(x, z) - 0.05; add('horse', x, y, z, r, 1, pick(COAT)); if (tack) add('tack', x, y, z, r); };
  /* 每一排店：起點、沿街的方向、正面的朝向 */
  const L1 = Math.PI / 2, rows = size ? [[-G, 0, -1, 0, 0, half - G, 'left'], [G, 0, 1, 0, 0, half - G, 'right'], [-G, -13.2, 0, -1, L1, size > 1 ? 7 : back - 34, size > 1 ? 'in0' : 'deep0'], [G, -13.2, 0, -1, -L1, size > 1 ? 7 : back - 34, size > 1 ? 'in1' : 'deep1']] : [[-half, 0, 1, 0, 0, half * 2, 'one']]; if (size > 1) rows.push([-G, -31, 0, -1, L1, back - 52, 'deep0'], [G, -31, 0, -1, -L1, back - 52, 'deep1']);
  for (const [X0, Z0, dx, dz, r, len, key] of rows) {
    const E = sheet(), nx = Math.sin(r), nz = Math.cos(r), R = ry + r, at = (q, o) => W(X0 + dx * q + nx * o, Z0 + dz * q + nz * o); let room = len; const names = []; for (const n of WEST_ROWS[key]) { const w = WEST_SHOP[n].w; if (w <= room) { names.push(n); room -= w + 1.5; } } if (!names.length) continue; const gap = 1.5 + Math.min(3, Math.max(0, room) / names.length), porch = [], blocks = []; let q0 = 0;
    for (const n of names) {
      const k = WEST_SHOP[n], q = q0 + k.w / 2; q0 += k.w + gap; let hi = -1e9, lo = 1e9; for (const u of range(-k.w / 2, k.w / 2, k.w / 4)) for (const v of [2.7, 1.3, 0, -k.d / 2, -k.d]) { const y = landY(...at(q + u, v)); hi = Math.max(hi, v < 0 ? y - 0.9 : y); lo = Math.min(lo, y); } const fy = hi + 0.2, p = at(q, 0), B = frontier(E, p[0], fy, p[1], R, k, fy - lo), A = B.A; porch.push([q - k.w / 2, q + k.w / 2, fy]); blocks.push({ q, o: 0.4, r: 0.8 });
      /* 門廊上的東西與人 */
      const e = pick([-1, 1]), end = k.w / 2 - 0.55, on = (X, Z, a, more) => { const s = B.spot(X, 0, Z); cowboy(s[0], fy, s[2], R + a, more); };
      if (k.door !== 'barn') {
        if (n === 'SHERIFF' || own() < 0.6) { wst.bench(A, e * (end - 0.5), 0, 0.62, 0); if (own() < 0.6) { const s = B.spot(e * (end - 0.8), 0, 0.62); seated(s[0], fy, s[2], R); } } for (let i = 0, m = 1 + Math.floor(own() * 3); i < m; i++) wst.barrel(A, -e * (end - i * 0.68), 0, 0.62 + (i === 1 ? 0.12 : 0));
        if (n === 'STORE' || n === 'GOODS') { wst.crate(A, -e * (end - 0.1), 0, 1.5, 0.2); wst.crate(A, -e * (end - 0.1), 0.58, 1.5, -0.1, 0.8); wst.crate(A, -e * (end - 0.95), 0, 1.45, 0.4, 0.9); } if (own() < 0.55) on(e * (0.9 + own()), 1.9, own() * 1.6 - 0.8); if (n === 'SALOON') { on(-e * 1.6, 1.5, 0.9); on(-e * 2.35, 1.6, -1.3, { pose: 1 }); }
        if (n === 'BARBER') { A(as(SK.paint, Cy(0.1, 0.1, 1.2, 12)), 0xe9e4d8, 1.35, 1.55, 0.34); for (let i = 0; i < 5; i++) A(as(SK.paint, Cy(0.105, 0.105, 0.09, 12)), i % 2 ? 0x31506e : 0xa8322a, 1.35, 1.1 + i * 0.22, 0.34, 0.35); }
      } else if (n === 'SMITH') { A(as(SK.iron, RB(0.6, 0.18, 0.2, 0.04)), 0x3a3735, 1.4, 0.72, 1.8); A(as(SK.iron, RB(0.26, 0.2, 0.16, 0.03)), 0x3a3735, 1.4, 0.54, 1.8); A(as(SK.wood, Cy(0.26, 0.3, 0.46, 12)), 0x7a5a3c, 1.4, 0.23, 1.8); on(1.4, 1.1, 0); wst.barrel(A, -3, 0, 0.7); const s = B.spot(2.9, 0.62, 0.75); add('wheel', ...s, R + 1.4, 0.62); }
      else { wst.crate(A, 3.6, 0, 0.7, 0.2); for (let i = 0; i < 3; i++) wst.hay(A, -3.4 + (i % 2) * 0.2, 0.23 + Math.floor(i / 2) * 0.46, 0.8 + (i % 2) * 0.58); }
      /* 門前的拴馬樁、馬和水槽 */
      const S = grp(E.small, p[0], 0, p[1], R), F = (X, Z) => { const s = B.spot(X, 0, Z); return landY(s[0], s[2]) - 0.04; };
      if (own() < (n === 'SALOON' ? 1 : 0.38)) { const x0 = own() < 0.5 ? -k.w / 2 + 0.4 : 1.3, x1 = x0 + Math.min(3.4, k.w / 2 - 1.4), m = n === 'SALOON' ? 2 : own() < 0.7 ? 1 : 0; wst.hitch(S, x0, x1, 4.4, F); for (let j = 0; j < m; j++) { const s = B.spot(lerp(x0, x1, (j + 0.5) / m), 0, 5.85); horse(s[0], s[2], R + Math.PI + (own() - 0.5) * 0.3, true); } } else if (own() < 0.3) wst.trough(S, 1.6, F(1.6, 4.4), 4.4, 0);
      /* 店的後面堆著木桶、木箱和乾草 */
      if (size && own() < 0.7) { const a = B.spot(-e * (k.w / 2 - 1.2), 0, -k.d - 1), Q = grp(E.small, a[0], landY(a[0], a[2]) - 0.04, a[2], R + 0.2); if (own() < 0.5) { wst.barrel(Q, 0, 0, 0); wst.barrel(Q, 0.7, 0, 0.1); } else { wst.crate(Q, 0, 0, 0, 0.2); wst.crate(Q, 0.9, 0, 0.1, -0.2, 0.9); } }
    }
    { const [x, z] = at(q0 / 2, -4.5); WEST.roofs.push({ x, z, ry: R, hw: q0 / 2, hd: 7.5, h: 9.5 }); }
    /* 在走道和街上走動的人 */
    const ST = { at: (q, o) => { const p = at(q, o); let y = landY(...p); if (o < 2.6) for (const [a, b, h] of porch) if (q > a - 0.2 && q < b + 0.2) y = h; return [p[0], y, p[1]]; }, across: () => R, walk: [1.5, q0 - gap - 1.5], mid: 99, lanes: dz ? [1.75, 3.5, 6.6] : [1.75, 3.5, 7.4, 8.6], blocks }; for (let i = 0, n = Math.round(q0 / 12); i < n; i++) dyed(addWalker(ST, own, lerp(ST.walk[0], ST.walk[1], (i + own()) / n), { kind: own() < 0.7 ? 8 : 9, alone: true }).f);
    draw(E);
  }

  const E = sheet(), f0 = frameAt(T.s, 0), up = Math.cos(ry) * f0.tx - Math.sin(ry) * f0.tz > 0 ? -1 : 1, team = (X, Z, r, cover) => { wst.wagon(local(E.small, X, Z, r), cover); for (const s of [-0.55, 0.55]) { const [x, z] = W(X + Math.sin(r) * 4.4 + Math.cos(r) * s, Z + Math.cos(r) * 4.4 - Math.sin(r) * s); horse(x, z, ry + r); } };
  /* 街上：馬車、水塔、歡迎牌 */
  team(-half * 0.55, 10.4, L1 + 0.04, true); if (half > 20) { const A = local(E.small, half * 0.5, 11.2, -L1 - 0.12); wst.wagon(A, false); wst.barrel(A, 0.2, 1.4, -0.9); wst.barrel(A, -0.25, 1.4, -0.2); wst.crate(A, 0.1, 1.4, 0.5, 0.3); } for (const [X, Z, r] of [[half * 0.5 - 1.4, 9.4, 1.2], [-half * 0.55 - 1.2, 9.1, 2.4]]) { const [x, z] = W(X, Z); cowboy(x, landY(x, z), z, ry + r); }
  { const [x, z] = W(up * (half - 2.5), 12.2); waterTower(E.body, x, landY(x, z) - 0.1, z); } const face = (text, w, h, X, y, Z, bg) => { const [x, z] = W(X, Z); westSign(text, w, h, '#3a2418', bg || null, [x, y, z], ry); };
  if (size) { /* 橫跨在大街入口的木牌樓 */
    const y = gy(0, 3.4), A = local(E.body, 0, 3.4), w = SK.wood; for (const s of [-1, 1]) { A(as(w, limb([s * 5.9, -0.5, 0], [s * 5.9, 6.4, 0], 0.17, 0.14, 8)), 0x7a5f44); A(as(w, limb([s * 5.9, 4.4, 0], [s * 4.7, 5.6, 0], 0.08, 0.08, 6)), 0x7a5f44); A(as(SK.stone, Bx(0.8, 0.5, 0.8)), 0x9a8468, s * 5.9, 0.15, 0); } for (const h of [5.6, 6.9]) A(as(w, limb([-6.7, h, 0], [6.7, h, 0], 0.13, 0.13, 8)), 0x86694a); A(as(SK.board, RB(8.6, 1.16, 0.1, 0.02)), 0xa8875a, 0, 6.24, 0.06); { const [x, z] = W(0, 3.5); add('hung', x, y + 7.15, z, ry, 1.8); } face('悠悠鎮', 3.0, 0.78, -2.2, y + 6.2, 3.53); face('YOYO GULCH', 4.3, 0.56, 1.75, y + 6.2, 3.53);
  } else { const X = -up * (half + 1), y = gy(X, 12.4), A = local(E.body, X, 12.4); for (const s of [-1, 1]) A(as(SK.wood, limb([s * 1.5, -0.4, 0], [s * 1.5, 2.6, 0], 0.09, 0.08, 7)), 0x7a5f44); A(as(SK.board, RB(3.5, 1.3, 0.08, 0.02)), 0xa8875a, 0, 1.75, 0.05); face('悠悠鎮', 2.4, 0.62, X, y + 1.98, 12.51); face('YOYO GULCH', 2.4, 0.34, X, y + 1.46, 12.51); }
  /* 教堂：大街的盡頭；小鎮太小就放在旁邊 */
  const pray = (X, Z) => { const h = [[-3, 2.5], [3, 2.5], [-3, -11], [3, -11]].map(([a, b]) => gy(X + a, Z + b)), y = Math.max(...h) + 0.15, p = W(X, Z); chapel(E, p[0], y, p[1], ry, y - Math.min(...h)); };
  if (size) pray(0, -back + 13); else for (const e of [1, -1]) { const X = e * (half + 9); if ([[-4, 3], [4, 3], [-4, -12], [4, -12], [0, -5]].every(([a, b]) => { const p = W(X + a, b - 1); return dry(...p, 1) && trackDist(...p) > 13 && Math.abs(landY(...p) - gy(X, -1)) < 2.2; }) && !(T.gate && T.gate.X * e > 0)) { pray(X, -1); westLot(...W(X, -5), ry, 4.4, 8.5); break; } }
  if (size) {
    const Z = -back + 27; { const [x, z] = W(0, Z); bandstand(E.body, x, landY(x, z) - 0.05, z, ry); } for (const e of [-1, 1]) { const A = local(E.small, 0, Z); for (const z of [-4.5, 4.5]) wst.bench(A, e * 5.4, 0, z, -e * L1); const [x, z] = W(e * 6, Z + 7.5); bag.put('lamp', [x, landY(x, z) - 0.03, z], 0); wst.trough(A, e * 6.4, 0, 0, L1); } for (let i = 0; i < 6; i++) { const a = own() * 6.28, r = 4.2 + own() * 3, [x, z] = W(Math.cos(a) * r, Z + Math.sin(a) * r); cowboy(x, landY(x, z), z, Math.atan2(T.x - x, T.z - z) + own() * 5); }
    for (const z of size > 1 ? [-10, -20.5, -36, -48].filter(v => v > -back + 34) : [-10, -20]) { const a = W(-G, z), b = W(G, z); lanternString(E, [a[0], T.y + 6, a[1]], [b[0], T.y + 6, b[1]]); } if (size > 1) team(2.4, -40, 0.05, false);
    for (const [X, z] of [[-3.5, -8], [3, -17], [-1.5, -28], [half * 0.4, -25], [-half * 0.45, -26]]) { const [x, w] = W(X, z); if (z > -back + 30) cowboy(x, landY(x, w), w, own() * 6.28); }
  }
  /* 住家的院子：圍欄、柴堆、曬衣繩；馬欄 */
  const rail = (a, b) => { const p = W(...a), q = W(...b); bag.span('rail', [p[0], 0, p[1]], [q[0], 0, q[1]]); };
  for (const [X, Z] of T.homes) { const x0 = X - 7.4, x1 = X + 7.4, z0 = Z - 10.5, z1 = Z + 6.4; rail([x0, z0], [x1, z0]); rail([x0, z0], [x0, z1]); rail([x1, z0], [x1, z1]); rail([x0, z1], [X - 1.6, z1]); rail([X + 1.6, z1], [x1, z1]); const S = local(E.small, X, Z), e = own() < 0.5 ? -1 : 1; if (own() < 0.7) bag.put('logs', [...W(X + e * 6.3, Z - 3)].reduce((a, v, i) => i ? [a, landY(a, v) - 0.03, v] : v, 0), ry + L1); wst.barrel(S, -e * 6.4, 0, 4.6); if (own() < 0.5) wst.crate(S, -e * 5.6, 0, 4.9, 0.3); if (own() < 0.6) { const [x, z] = W(X - e * 4, Z + 4.6); cowboy(x, landY(x, z), z, ry + own() * 2 - 1, null, 9); } }
  if (T.corral) { const [X, Z] = T.corral, w = Math.min(8, half + 2 + X), a = [X - w, Z - 9], b = [X + 7.5, Z + 7]; rail(a, [b[0], a[1]]); rail(a, [a[0], b[1]]); rail([b[0], a[1]], b); rail([a[0], b[1]], [X - 2, b[1]]); rail([X + 1.6, b[1]], b); for (let i = 0; i < 6; i++) { const [x, z] = W(lerp(a[0] + 1.5, b[0] - 1.5, own()), lerp(a[1] + 1.8, b[1] - 1.8, (i + own() * 0.7) / 6)), y = landY(x, z) - 0.05; add(own() < 0.5 ? 'graze' : 'horse', x, y, z, own() * 6.28, 1, pick(COAT)); } const A = local(E.small, X, Z - 7.6); wst.trough(A, 0, 0, 0, 0); for (let i = 0; i < 5; i++) wst.hay(A, 3 + (i % 3) * 1.1, 0.23 + (i > 2 ? 0.46 : 0), 0); }
  if (size > 2) { const [x, z] = W(half - 5, -back + 8); windpump(x, landY(x, z) - 0.2, z, own() * 6.28); }
  /* 被車輪壓出來的泥土路 */
  const wet = p => trackDist(...p) > 9, line = (a, b, w, wob) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 6), u = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; trail(range(0, n, 1).map(i => { const o = wob * Math.sin(i * 0.8); return W(lerp(a[0], b[0], i / n) + u[0] * o, lerp(a[1], b[1], i / n) + u[1] * o); }).filter(wet), w); };
  line([-half - 26, 7.2], [half + 26, 7.2], 6.5, 0.8); if (size) line([0, 8], [0, -back + 18], 6.5, 0.4); if (size > 1) line([-half, -25.5], [half, -25.5], 6, 0.5); if (size > 2) line([-half + 6, -56], [half - 6, -56], 5, 0.5); if (T.gate) line([Math.sign(T.gate.X) * (half - 4), T.gate.Z], [T.gate.X, T.gate.Z], 6, 0);
  /* 同一側的車站：一條馬車路沿著鐵道通到正街 */
  for (const st of stations.slice(1)) { const d = ((T.s - st.sc) % L + 1.5 * L) % L - L / 2, to = d - Math.sign(d) * half; if (T.side > 0 && Math.abs(d) < half + 190) trail(range(0, 1, 6 / Math.abs(to)).map(t => { const f = frameAt(st.sc + to * t, lerp(25, T.v - 7, smooth(0, 1, t))); return [f.x, f.z]; }).filter(p => wet(p) && dry(p[0], p[1], -12)), 5); }
  draw(E); const [x, z] = W(0, 4); WEST.view = { along: T.s, side: T.side, x, z, h: landY(x, z), dist: T.v, town: T.len }; WEST.sites.push(['town', T.s, T.x, T.z, ry]);
}
