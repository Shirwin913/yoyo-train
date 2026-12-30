/* 車站四周的鋪面：站房前的廣場、月台後面的走道、鐵道對側的步道，以及上面的樹、長椅、路燈和腳踏車架。
   一格約 1.6 公尺，地面太斜、有水或有房子的格子不鋪 */
'use strict';

/* 離軌道的距離（公尺）：月台後緣、走道外緣、城市和郊外廣場的外緣、對側步道 */
const SQUARE = { near: 6.7, apron: 12.3, city: 23.6, country: 27, across: [7.15, 12] };

/* 算出哪些格子要鋪。結果記在 st.square，草、樹、道路和田地都照它讓位；st.walk 是平面行人道在鐵道上的位置 */
function planSquare(st, houses, city) {
  const Q = st.plat.map(p => p + 3), nq = Math.round((Q[0] + Q[1]) / 1.6), dq = (Q[0] + Q[1]) / nq, c = frameAt(st.sc, 0); baseNR(c.x, c.z); const west = BIO > 0.4;
  const fit = (q, o) => {
    const f = frameAt(st.sc + q, o), i = idxOf(st.sc + q), h = terrainH(f.x, f.z), a = Math.abs(o); if (BR[i] > 0.03 || TUL[i] > 0.03 || h < waterY + 1.2 || RIV > 0.4 || trackDist(f.x, f.z) < a - 4) return false;
    if (a < 13 ? Math.abs(h - f.y + 0.75) > 0.9 : h < f.y - 4 || h > f.y + 1.6 || groundSteep(f.x, f.z) > 0.17) return false; if (west && o < 0 && Math.abs(q + 40) < 3.8) return false; /* 沙漠車站的水塔 */
    return city ? [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].every(([u, v]) => townSpot(f.x + u, f.z + v) !== 3) : houses.every(p => Math.hypot(p[0] - f.x, p[2] - f.z) > 5.4 * p[4]);
  };
  st.square = [[1, SQUARE.near, city ? SQUARE.city : SQUARE.country], [-1, SQUARE.across[0], SQUARE.across[1] + (st.hill && st.hill.side < 0 ? 1.4 : 0)]].map(([side, o0, o1]) => {
    const n = Math.round((o1 - o0) / 1.6), step = (o1 - o0) / n, on = new Uint8Array(nq * n), reach = [];
    for (let i = 0; i < nq; i++) { const q = (i + 0.5) * dq - Q[0], wide = side < 0 || Math.abs(q) < (city ? 41.5 : st.half[q < 0 ? 0 : 1] + 6), most = wide ? n : Math.round((SQUARE.apron - o0) / step); let k = 0; while (k < most && fit(q, side * (o0 + (k + 0.5) * step))) k++; reach.push(k); }
    /* 只凸出一格的地方削平 */
    reach.forEach((k, i) => { const m = Math.max(Math.min(k, i ? reach[i - 1] : 0), Math.min(k, i + 1 < nq ? reach[i + 1] : 0)); on.fill(1, i * n, i * n + m); });
    return { side, q0: -Q[0], dq, nq, o0, step, n, on };
  });
  const over = st.square[1], end = [0, 1].find(i => st.plat[i] % 1 === 0 && over.on[(i ? nq - 1 : 0) * over.n]); if (!city && end !== undefined) st.walk = (end ? 1 : -1) * (st.plat[end] + 1.5);
}
/* 這一格有沒有鋪。q 沿著鐵道，o 往站房那一側為正 */
function squareAt(st, q, o) { const P = st.square[o > 0 ? 0 : 1], i = Math.floor((q - P.q0) / P.dq), j = Math.floor((Math.abs(o) - P.o0) / P.step); return i >= 0 && j >= 0 && i < P.nq && j < P.n && P.on[i * P.n + j] > 0; }
/* 剛查過 nearest(x, z) 之後呼叫：是不是這一站的鋪面；m 是另外多留的寬度 */
function onSquare(st, x, z, m) {
  if (!st.square) return false; const k = NT_i * 3, q = ((NT_i / Ns * L - st.sc) % L + 1.5 * L) % L - L / 2 + (x - TP[k]) * TT[k] + (z - TP[k + 2]) * TT[k + 2], o = NT_d * trackSide(x, z); if (Math.abs(q) > 64 + m || NT_d > 28 + m) return false;
  return squareAt(st, q, o) || m > 0 && [[m, 0], [-m, 0], [0, m], [0, -m]].some(([a, b]) => squareAt(st, q + a, o + b));
}
/* 一條三公尺寬的石板路，從 a 走到 b */
function flagPath(list, a, b) {
  const p = new Path([a, b]); new Street(0, 1, 0, p.len, [[-1.5, WALK], [0, WALK], [1.5]].map(([o, c]) => ({ o, y: 0.03, c, k: SK.flag })), (s, o) => { const e = p.at(s, o); return [e.x, landY(e.x, e.z), e.z]; }).build(list); return p;
}
/* 廣場外緣在哪裡：從 q 這個位置往外走，最後一格鋪面的邊 */
function squareEdge(st, q) { let o = SQUARE.country; while (o > 19.5 && !squareAt(st, q, o - 0.1)) o -= 0.4; const f = frameAt(st.sc + q, o - 0.1); return [f.x, f.z]; }

{ const make = f => { const l = [], A = grp(l, 0, 0, 0, 0); f((k, g, c, ...a) => A(as(k, g), c, ...a)); const g = mergeGeos(l); g.userData.keep = true; return g; };
  /* 腳踏車架：五個倒 U 形鋼管 */
  PROPS.rack = make(S => { for (let i = 0; i < 5; i++) S(SK.iron, tube([[0, -0.05, -0.36], [0, 0.62, -0.36], [0, 0.78, -0.2], [0, 0.78, 0.2], [0, 0.62, 0.36], [0, -0.05, 0.36]], 0.024, 8), 0x9aa0a2, (i - 2) * 0.8, 0, 0); }); }

/* 圓形的石砌花壇，邊緣可以坐人 */
function roundBed(list, p, r, rnd, cols) {
  const F = grp(list, p[0], p[1], p[2], 0); F(as(SK.stone, lathe([[r, -0.1], [r, 0.38], [r + 0.05, 0.4], [r + 0.05, 0.48], [r - 0.36, 0.48], [r - 0.38, 0.34]], 40)), 0xb0a794); F(as(SK.leaf, Cy(r - 0.36, r - 0.36, 0.1, 32)), 0x3a2c20, 0, 0.33, 0);
  for (let i = 0; i < 6; i++) { const a = i * 1.047; blooms(F, Math.cos(a) * (r - 0.9), 0.42, Math.sin(a) * (r - 0.9), 0.95, 0.95, rnd, cols, 110); }
}

function buildSquare(st, houses, city) {
  planSquare(st, houses, city); const sc = st.sc, own = mulberry32(seed ^ Math.round(sc * 13) ^ 0x51a7), pick = v => v[Math.floor(own() * v.length)], pave = [], list = [], plates = new Plates(), bag = new PropBag(), lamps = [], pools = [];
  const c = frameAt(sc, 0); baseNR(c.x, c.z); const west = BIO > 0.4, nord = NORD > 0.5 && !west, lift = o => city && o > 0 ? lerp(0.06, 0.215, smooth(19.3, 23.6, o)) : 0.06;
  const at = (q, o, h) => { const f = frameAt(sc + q, o); return [f.x, landY(f.x, f.z) + (h === undefined ? lift(o) : h), f.z]; }, face = (q, sg) => { const f = frameAt(sc + q, 0); return Math.atan2(f.sx * sg, f.sz * sg); }, half = q => st.half[q < 0 ? 0 : 1];
  /* 各地的石材：城鎮是暖灰色，北方是花崗岩，沙漠是砂岩 */
  const [flag, band, sett, kerb] = west ? [0xc2a07a, 0xcfae86, 0xae8a64, 0xbf9c74] : nord ? [0x97958d, 0xa6a49b, 0x807e78, 0xa3a198] : [WALK, 0xb3aa96, 0x968a76, KERB];

  /* ---- 鋪面 ---- */
  for (const P of st.square) {
    const pts = new Map(), pt = (i, j) => { const k = i * 64 + j; return pts.get(k) || pts.set(k, at(P.q0 + i * P.dq, P.side * (P.o0 + j * P.step))).get(k); }, on = (i, j) => i >= 0 && j >= 0 && i < P.nq && j < P.n && P.on[i * P.n + j] > 0;
    /* 站房和平台底下看不到，不必畫 */
    const seen = (i, j) => { const q = P.q0 + (i + 0.5) * P.dq; return on(i, j) && !(P.side > 0 && Math.abs(q) < half(q) - 1 && P.o0 + (j + 1) * P.step < 18.8); };
    /* 廣場是小方石，每隔幾格一道石板帶，正中央一條寬石板路；走道整片是石板 */
    const tone = (i, j) => { const q = P.q0 + (i + 0.5) * P.dq, o = P.o0 + (j + 0.5) * P.step; if (P.side < 0) return j === 1 ? 1 : 0; if (o < SQUARE.apron && Math.abs(q) > half(q) + 6) return j === 2 ? 1 : 0; return Math.abs(q) < 3.3 ? 1 : Math.round(Math.abs(q) / P.dq) % 5 === 0 ? 0 : 2; }, STONE = [[flag, SK.flag], [band, SK.flag], [sett, SK.sett]];
    for (let j = 0; j < P.n; j++) for (let i = 0; i < P.nq;) { if (!seen(i, j)) { i++; continue; } const t = tone(i, j), a = i; while (i < P.nq && seen(i, j) && tone(i, j) === t) i++; const r = range(a, i, 1); quilt(pave, r.map(k => [pt(k, j), pt(k, j + 1)]), r.map(k => [[k * P.dq, j * P.step], [k * P.dq, (j + 1) * P.step]]), ...STONE[t]); }
    /* 邊緣的路緣石；靠月台、圍籬和人行道的那一邊不用 */
    for (let i = 0; i < P.nq; i++) for (let j = 0; j < P.n; j++) if (seen(i, j)) for (const [a, b, di, dj] of [[[i, j], [i, j + 1], -1, 0], [[i + 1, j], [i + 1, j + 1], 1, 0], [[i, j + 1], [i + 1, j + 1], 0, 1]]) {
      if (on(i + di, j + dj) || dj && city && P.side > 0 && j === P.n - 1) continue; const f = frameAt(sc + P.q0 + (i + 0.5) * P.dq, 0), w = [f.tx * di + f.sx * P.side * dj, f.tz * di + f.sz * P.side * dj], m = pt(i, j);
      quilt(pave, [a, b].map(([u, v]) => { const p = pt(u, v); return [p, [p[0] + w[0] * 0.2, p[1] + 0.03, p[2] + w[1] * 0.2], [p[0] + w[0] * 0.22, p[1] - 0.4, p[2] + w[1] * 0.22]]; }), [0, 1].map(u => [0, 0.2, 0.6].map(v => [u * 1.6 + i * 1.6, v])), kerb, SK.plaster, [m[0] - w[0] * 2, m[2] - w[1] * 2, -1]);
    }
    if (city) for (let i = 0; i < P.nq; i++) for (let j = 0; j < P.n; j++) if (on(i, j)) { const f = frameAt(sc + P.q0 + (i + 0.5) * P.dq, P.side * (P.o0 + (j + 0.5) * P.step)); blockGround(f.x, f.z, f.hd, P.step / 2 + 0.25, P.dq / 2 + 0.25); }
  }
  /* 月台斜坡走下來的地方 */
  st.plat.forEach((p, i) => { if (p % 1 || !squareAt(st, (i ? 1 : -1) * (p + 1.5), SQUARE.near + 0.5)) return; const qs = range(p - 0.1, p + 3, 1.6).map(q => i ? q : -q), os = [3.15, 4.9, SQUARE.near]; quilt(pave, qs.map(q => os.map(o => at(q, o))), qs.map(q => os.map(o => [q, o])), flag, SK.flag); });

  /* ---- 平面行人道：月台尾端走到鐵道對側 ---- */
  if (st.walk !== undefined) {
    const f = frameAt(sc + st.walk, 0), os = [-7.15, -6.2, -5, -4, -3.1, -1.7, 1.7, 3.1, 4, 5, 6.2, 6.7], ws = [-1.62, -1.3, 1.3, 1.62], rise = (q, o) => { const g = at(q, o), k = smooth(6.6, 3.1, Math.abs(o)); return [g[0], lerp(g[1] + 0.02, f.y + 0.18, k), g[2]]; }, grid = a => a.map(o => ws.map((w, i) => { const p = rise(st.walk + w, o); if (i % 3 === 0) p[1] -= 0.34; return p; })), uv = a => a.map(o => ws.map(w => [o, w]));
    for (const [a, b, col, k] of [[0, 4, flag, SK.flag], [4, 7, 0x4a4a4a, SK.road], [7, 11, flag, SK.flag]]) quilt(pave, grid(os.slice(a, b + 1)), uv(os.slice(a, b + 1)), col, k);
    const C = grp(list, f.x, f.y, f.z, f.hd); for (const s of [-1, 1]) { C(as(SK.iron, Bx(0.1, 0.02, 2.6)), 0x0c0c0c, s * 0.64, 0.176, 0); const y = rise(st.walk, s * 3.7)[1] - f.y; C(as(SK.tactile, Bx(0.6, 0.02, 2.5)), 0xd6a22c, -s * 3.5, y + 0.03, 0, 0, 0, s * 0.1); const p = at(st.walk + 1.95, s * 7.7); signPost(list, plates, p, face(st.walk, s), [[SIGN.rail, 0.62]], 2.5); }
  }

  /* ---- 樹、長椅、花台、路燈 ---- */
  const used = [], free = (q, o, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => squareAt(st, q + a, o + b)) && !(o > 0 && Math.abs(q) < half(q) + 1.2 && o - r < 19.5) && used.every(u => Math.hypot(u[0] - q, u[1] - o) > r + u[2]) && !(st.walk !== undefined && Math.abs(q - st.walk) < 1.6 + r), place = (q, o, r, f) => { if (free(q, o, r)) { used.push([q, o, r]); f(at(q, o)); } };
  const KIND = west ? ['agave', 'youngCactus', 'pear'] : nord ? ['birch', 'birch', 'autumn'] : ['broad', 'broad', 'autumn'], tree = (q, o, size) => place(q, o, 0.75, p => { bag.put('pit', p, face(q, 1)); townTrees.push({ kind: pick(KIND), at: [p[0], p[1] + 0.28, p[2], west ? 0.9 + own() * 0.4 : size + own() * 0.1, own()] }); });
  const seat = (q, o, sg) => place(q, o, 0.9, p => { bag.put('seat', p, face(q, sg)); if (own() < 0.35) { const r = face(q, sg); person(list, p[0] - Math.sin(r) * 0.02 + Math.cos(r) * 0.4, p[1] - 0.02, p[2] - Math.cos(r) * 0.02 - Math.sin(r) * 0.4, r, own, true); } }), lamp = (q, o) => place(q, o, 0.35, p => lamps.push(p)), box = (kind, q, o, sg, col) => place(q, o, 0.55, p => bag.put(kind, p, face(q, sg), 1, col));
  const bed = (q, o, r) => place(q, o, r + 0.1, p => { roundBed(list, p, r, own, pick([[0xc93f56, 0xf0e2d0], [0xd9a63a, 0x8a6bb0], [0xc2517a, 0xf0e2d0]])); townTrees.push({ kind: pick(KIND), at: [p[0], p[1] + 0.32, p[2], west ? 1.3 : 0.56 + own() * 0.12, own()] }); });
  const racks = (q, o) => place(q, o, 1.9, p => { const r = face(q, 1); bag.put('rack', p, r); for (let i = 0; i < 5; i++) if (own() < 0.72) { const u = (i - 2) * 0.8 + 0.3; bag.put('bike', [p[0] + Math.cos(r) * u, p[1], p[2] - Math.sin(r) * u], r + (own() - 0.5) * 0.08, 1, pick([0x9c2f28, 0x2f5c86, 0x3f6d55, 0x24303a, 0xc9b48a])); } });
  /* 站房正面：石階兩旁的花台、長椅與垃圾桶 */
  const front = city ? 22.2 : 25.3; for (const e of [-1, 1]) {
    const wide = half(e) + (city ? 13 : 5); if (city) place(e * 5.4, 22.9, 0.4, p => flagPole(list, p, e > 0 ? 0x2f5c86 : 0xa23b30)); lamp(e * (city ? 8 : 5), front + 0.3); box('planter', e * 5.6, 20.3, 1); box('bin', e * 9.9, 20.3, 1, 0x34503f);
    for (let q = 12; q < wide; q += 6) tree(e * q, front, city ? 0.34 : 0.4); for (let q = 7.8; q < wide; q += 6) seat(e * q, 20.6, 1); for (let q = 15; q < wide; q += 12) { lamp(e * q, front + 0.3); box('planter', e * (q - 4.2), 20.3, 1); }
    /* 站房側面的空地：花壇、腳踏車架 */
    const s = half(e); racks(e * (s + 3.6), city ? 9.4 : 21.6); for (let q = s + (city ? 6.8 : 3.4); q < s + (city ? 34 : 5); q += 8.6) { bed(e * q, city ? 16 : 15.2, city ? 2.0 : 1.5); if (city) { seat(e * (q - 3.4), 16, 1); lamp(e * (q + 3.8), 13.2); } }
    /* 月台後面的走道和對側步道 */
    for (let q = s + 9; q < st.plat[e < 0 ? 0 : 1] + 2; q += 8) { tree(e * q, 11.1, 0.4); seat(e * (q + 4), 11.2, -1); } lamp(e * (st.plat[e < 0 ? 0 : 1] - 3), 11.3); racks(e * (st.plat[e < 0 ? 0 : 1] - 6), 8.4);
    for (let q = 7.5; q < st.plat[e < 0 ? 0 : 1] + 2; q += 9) { tree(e * q, -10.9, 0.42); seat(e * (q + 4.5), -10.8, 1); if (Math.round(q / 9) % 2) lamp(e * (q + 2.2), -10.9); }
  }
  for (let k = 0, n = city ? 9 : 4; k < n; k++) { const q = (own() * 2 - 1) * (half(1) + 3), o = 20.6 + own() * (front - 20.4); if (free(q, o, 0.4)) standFolk(...at(q, o), own() * 6.28, own); }
  /* 山城在站房後面時，鋪一條石板路過去 */
  if (st.hill && st.hill.side > 0) flagPath(pave, squareEdge(st, 0), hillAt(st.hill, 0, st.hill.gate - 2.2));

  meshOf(pave, vcMat, null, false); standLamps(lamps, own, bag, pools, 0.1); meshOf(list, vcMat); plates.flush(); bag.flush(150);
}
