/* 路網：圓環、野外道路與車流。
   大街、城區街道、平交道和野外道路都登記在 NET；地圖蓋好後一起算出車子繞行的路線，路就不會斷在半路 */
'use strict';

/* discs 是圓環（把幾條路接在一起的地方），edges 是兩個路口之間的一段路 */
const NET = { discs: [], edges: [], express: [] }; /* express 是大道內側的直行車道 */
/* 野外道路的橫斷面，都是離路中央多遠：柏油、路肩的石子、路堤、車道中央、白邊線 */
const ROAD = { tar: 4.9, rim: 5.6, edge: 6.3, lane: 1.85, line: 3.65 };
/* 野外道路的平面圖：2 公尺一格，記錄離路中央多遠（單位 0.1 公尺） */
const ROAD_MAP = { n: 2100, cell: 2, d: null };
function resetNet() { NET.discs.length = NET.edges.length = NET.express.length = 0; ROAD_MAP.d = null; }
/* 這一點是不是在野外道路上；m 是路肩外再多留的寬度 */
function onRoad(x, z, m) {
  const M = ROAD_MAP; if (!M.d) return false; const i = Math.floor(x / M.cell) + M.n / 2, j = Math.floor(z / M.cell) + M.n / 2;
  return i >= 0 && j >= 0 && i < M.n && j < M.n && M.d[j * M.n + i] < (ROAD.rim + 0.4 + m) * 10;
}
/* 任何要避開的地方：野外道路、平交道、車站，以及西部小鎮的場地 */
const onAnyRoad = (x, z, m) => onRoad(x, z, m) || onStation(x, z, m) || crossings.some(c => onCrossingRoad(c, x, z, m)) || onWest(x, z, m);

/* 圓環。r 是路面半徑，lane 是車子繞行的半徑，out 是往外的方向 */
function addDisc(x, z, r, more) { const n = Object.assign({ x, z, r, disc: true, lane: r * 0.675, arms: [] }, more); NET.discs.push(n); return n; }
/* 圓環的邊緣是弧形的：寬 w 的路要伸進去多少，兩側才不會露出縫隙 */
const lip = (n, w) => Math.sqrt(n.r ** 2 - w ** 2) - 0.1;
/* 把野外的圓環也記到平面圖上 */
function stampDisc(n) { const M = ROAD_MAP, ci = Math.floor(n.x / M.cell) + M.n / 2, cj = Math.floor(n.z / M.cell) + M.n / 2; if (M.d && !n.town) for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const k = (cj + j) * M.n + ci + i; M.d[k] = Math.min(M.d[k], Math.max(0, Math.hypot(i, j) * 20 - 30)); } }
/* 登記一段路。at(s, o) 是路面上的一點，o 往右為正；s0 在 A 這一端，s1 在 B 這一端 */
function addEdge(e) {
  e.len = Math.abs(e.s1 - e.s0); NET.edges.push(e);
  [[e.A, e.s0 + 4], [e.B, e.s1 - 4]].forEach(([n, s], i) => { if (!n.disc) return; stampDisc(n); const p = e.at(s, 0); n.arms.push(Object.assign({ a: Math.atan2(p[2] - n.z, p[0] - n.x), wide: [-4.92, 4.92], e }, e.ends && e.ends[i])); });
  return e;
}

/* ---------- 鎮上的圓環：柏油、中央花圃、外圍的人行道 ---------- */
/* 圓環邊緣，兩條路之間的每一段：缺口剛好是車道的寬度。rows 是 [[離圓心多遠, 高度(x, z)], …]，step 是每一格多長 */
function rimParts({ x, z, r, arms }, rows, step) {
  const by = arms.slice().sort((p, q) => p.a - q.a), edge = (v, R) => Math.asin(clamp(v / R, -0.95, 0.95));
  return by.map((A, i) => {
    const B = by[(i + 1) % by.length], turn = by.length === 1 ? Math.PI * 2 : ((B.a - A.a) % 6.28319 + 6.28319) % 6.28319, T = range(0, 1, step / (turn * r));
    return { P: T.map(t => rows.map(([R, h]) => { const a = lerp(A.a + edge(A.wide[1], R), A.a + turn + edge(B.wide[0], R), t), X = x + Math.cos(a) * R, Z = z + Math.sin(a) * R; return [X, h(X, Z), Z]; })), U: T.map(t => rows.map(([R]) => [t * turn * r, R])) };
  });
}
function finishDiscs() {
  const list = [], lamps = [], pools = [], plates = new Plates(), own = mulberry32(seed ^ 0x2f1d);
  for (const n of NET.discs) {
    if (!n.town) continue; const { x, z, r } = n, Y = (X, Z) => Math.max(terrainH(X, Z), groundY(X, Z)) + 0.15, y = Y(x, z);
    plantedDisc(list, n, Y, own);
    lampPostHQ(grp(list, x, y + 0.2, z, 0), grp(lamps, x, y + 0.2, z, 0)); const g = new THREE.Sprite(glowMat); g.position.set(x, y + 4.4, z); g.scale.set(4.5, 4.5, 1); world.add(g); pools.push({ x, z, r: 9, y: (X, Z) => Y(X, Z) + 0.05 });
    /* 兩條路之間的人行道 */
    for (const { P, U } of rimParts(n, [[r - 0.02, 0.0], [r - 0.02, 0.085], [r + 0.24, 0.09], [r + 1.25, 0.095], [r + 2.35, 0.08], [r + 2.35, -0.45]].map(([R, h]) => [R, (X, Z) => Y(X, Z) + h]), 0.75)) {
      const part = (a, b, c, k, hint) => quilt(list, P.map(p => p.slice(a, b + 1)), U.map(p => p.slice(a, b + 1)), c, k, hint);
      part(0, 1, KERB, SK.plaster, [x, z, 1]); part(1, 2, KERB, SK.plaster); part(2, 4, WALK, SK.flag); part(4, 5, KERB, SK.stone, [x, z, -1]);
      for (const p of P) blockGround(p[3][0], p[3][2], 0, 1.5, 1.5);
    }
    /* 每個入口右側的圓環標誌 */
    for (const A of n.arms) { const a = A.a + Math.asin(clamp((A.wide[0] - 0.7) / (r + 0.9), -0.9, 0.9)), X = x + Math.cos(a) * (r + 0.9), Z = z + Math.sin(a) * (r + 0.9); signPost(list, plates, [X, Y(X, Z) + 0.09, Z], Math.atan2(Math.cos(A.a), Math.sin(A.a)), [[SIGN.round, 0.62]], 2.5); }
  }
  meshOf(list, vcMat); meshOf(lamps, lampMat, null, false); lightPools(pools); plates.flush();
}

/* ---------- 野外道路：在格子上找平緩的路線，避開水面、鐵道、城區和房屋 ---------- */
const WAY = { cell: 12, n: 324 };
const wayAt = (x, z) => { const i = Math.floor(x / WAY.cell) + WAY.n / 2, j = Math.floor(z / WAY.cell) + WAY.n / 2; return i < 1 || j < 1 || i >= WAY.n - 1 || j >= WAY.n - 1 ? -1 : j * WAY.n + i; };
const wayXZ = k => [((k % WAY.n) - WAY.n / 2 + 0.5) * WAY.cell, (Math.floor(k / WAY.n) - WAY.n / 2 + 0.5) * WAY.cell];
/* 從隧道上方越過鐵道是可以的 */
const overTunnel = (x, z, y) => { nearest(x, z); return TUL[NT_i] > 0 && y > TP[NT_i * 3 + 1] + 11; };
const crowded = (x, z, m) => [[0, 0], [m, m], [-m, m], [m, -m], [-m, -m]].some(([a, b]) => townSpot(x + a, z + b));
function wayGrid() {
  const N = WAY.n, h = new Float32Array(N * N), cost = new Float32Array(N * N), sway = makeNoise(mulberry32(seed ^ 0x4c1b)); /* 空曠的地方也要有緩緩的彎 */
  for (let k = 0; k < N * N; k++) {
    const [x, z] = wayXZ(k); if (Math.hypot(x, z) > 1720) continue; const y = h[k] = groundY(x, z), q = groundCell(x, z), steep = groundSteep(x, z);
    if (q < 0 || y < waterY + 2.2 || GROUND.riv[q] > 0.35 || steep > 0.1 || crowded(x, z, 7) || onRoad(x, z, 8) || onWest(x, z, 7.5) || onStation(x, z, 6.5)) continue;
    const d = trackDist(x, z); if (d < 26 && !overTunnel(x, z, y)) continue; cost[k] = 1 + steep * 65 + (crowded(x, z, 24) ? 1.3 : 0) + 1.6 * Math.max(0, sway(x / 190, z / 190, 2) - 0.35); /* 離房子遠一點，中間留給田野 */
  }
  for (const p of PASS.homes) for (const [a, b] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]]) { const k = wayAt(p[0] + a, p[2] + b); if (k >= 0) cost[k] = 0; }
  return { h, cost };
}
const WAY_STEP = [[1, 0], [0, 1], [1, 1], [1, -1], [2, 1], [1, 2], [2, -1], [1, -2]].flatMap(([a, b]) => [[a, b], [-a, -b]]);
/* 從 starts 出發，找到最便宜的 goals。兩者都是 [{k: 格子, c: 起步的代價, ...}]；steep 是能爬的最大坡度 */
function findWay({ h, cost }, starts, goals, most, steep = 0.15) {
  const N = WAY.n, best = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), aim = new Map(), heap = [], first = new Map();
  const push = (k, d) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
  for (const s of starts) if (cost[s.k] && s.c < best[s.k]) { best[s.k] = s.c; first.set(s.k, s); push(s.k, s.c); }
  for (const g of goals) if (cost[g.k] && (!aim.has(g.k) || aim.get(g.k).c > g.c)) aim.set(g.k, g);
  let win = null, limit = most || 2200; if (!aim.size) return null;
  while (heap.length) {
    const [d, k] = pop(); if (d > best[k] + 1e-3) continue; if (d >= limit) break;
    const g = aim.get(k); if (g && d + g.c < limit) { limit = d + g.c; win = g; }
    const x = k % N, z = Math.floor(k / N);
    for (const [a, b] of WAY_STEP) {
      const i = x + a, j = z + b; if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue; const m = j * N + i; if (!cost[m]) continue;
      if (Math.abs(a) + Math.abs(b) > 1 && (!cost[(z + Math.sign(b)) * N + x + (Math.abs(b) > Math.abs(a) ? 0 : Math.sign(a))] || !cost[(z + (Math.abs(a) > Math.abs(b) ? 0 : Math.sign(b))) * N + x + Math.sign(a)])) continue;
      const len = Math.hypot(a, b) * WAY.cell, up = Math.abs(h[m] - h[k]) / len; if (up > steep) continue;
      const v = d + len * (cost[m] + cost[k]) / 2 * (1 + (2 * up / steep) ** 2); if (v < best[m]) { best[m] = v; from[m] = k; push(m, v); }
    }
  }
  if (!win) return null; const cells = []; let k = win.k; while (k >= 0) { cells.push(k); if (first.has(k) && from[k] < 0) break; k = from[k]; }
  return { start: first.get(cells[cells.length - 1]), goal: win, cells: cells.reverse(), cost: limit };
}
/* 圓環還有哪些方向可以接路 */
function exitsOf(n) {
  const out = []; if (n.shut) return out;
  for (const v of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8]) {
    const a = n.out + v, c = Math.cos(a), s = Math.sin(a), R = n.r + 15; if (n.arms.some(q => Math.abs(Math.atan2(Math.sin(q.a - a), Math.cos(q.a - a))) < (n.town ? 0.95 : 0.8))) continue;
    let ok = true; for (let r = n.r + (n.town ? 4 : 2); r <= R && ok; r += 3) for (const e of [-ROAD.edge, 0, ROAD.edge]) { const x = n.x + c * r - s * e, z = n.z + s * r + c * e, y = groundY(x, z); if (y < waterY + 1.8 || townSpot(x, z) || trackDist(x, z) < 16 && !overTunnel(x, z, y) || groundSteep(x, z) > 0.11 || onStation(x, z, 1) || onWest(x, z, 4)) ok = false; }
    const k = wayAt(n.x + c * R, n.z + s * R); if (ok && k >= 0) out.push({ k, c: Math.abs(v) * 26, n, p: [n.x + c * R, n.z + s * R] });
  }
  return out;
}
/* 兩個圓環之間鋪一條雙線道。沙漠裡是壓實的土路 */
function layRoad(way, list, paint, plates, weeds, posts) {
  const A = way.start.n, B = way.goal.n, raw = new Path([[A.x, A.z], way.start.p, ...way.cells.slice(1, -1).map(wayXZ), way.goal.p, [B.x, B.z]]), P = []; for (let s = 0; s < raw.len; s += 6) P.push(raw.dot(s)); P.push([B.x, B.z]);
  const ends = [A, B], free = (x, z) => { const y = groundY(x, z); return y > waterY + 1.7 && (!crowded(x, z, 6.5) || ends.some(n => { const d = Math.hypot(x - n.x, z - n.z), a = Math.atan2(z - n.z, x - n.x); return d < n.r + 26 && d > n.r + 5 && n.arms.every(q => Math.abs(Math.atan2(Math.sin(q.a - a), Math.cos(q.a - a))) > 0.75); })) && (trackDist(x, z) > 20 || overTunnel(x, z, y)) && groundSteep(x, z) < 0.11 && !onStation(x, z, 6) && !onWest(x, z, 6.5); }, hold = [Math.ceil((A.r + 4) / 6), Math.ceil((B.r + 4) / 6)];
  for (let t = 0; t < 90; t++) for (let i = hold[0]; i < P.length - hold[1]; i++) { const x = lerp(P[i][0], (P[i - 1][0] + P[i + 1][0]) / 2, 0.55), z = lerp(P[i][1], (P[i - 1][1] + P[i + 1][1]) / 2, 0.55); if (free(x, z)) P[i] = [x, z]; }
  const path = new Path(P), s0 = lip(A, ROAD.rim), s1 = path.len - lip(B, ROAD.rim);
  /* 路面取橫斷面最高的地方，再前後磨平，低的一側是路堤 */
  const n = Math.ceil(path.len / 2), top = range(0, n, 1).map(i => Math.max(...[-5.7, -2.9, 0, 2.9, 5.7].map(o => { const p = path.at(Math.min(i * 2, path.len), o); return landY(p.x, p.z); }))), pick = (v, i) => v[clamp(i, 0, n)], near = [-3, -2, -1, 0, 1, 2, 3], wide = top.map((_, i) => Math.max(...near.map(k => pick(top, i + k)))), flat = wide.map((_, i) => near.reduce((s, k) => s + pick(wide, i + k), 0) / 7);
  const level = s => { const u = clamp(s / 2, 0, n - 1e-6), i = Math.floor(u); return lerp(flat[i], flat[i + 1], u - i); };
  const at = (s, o) => { const p = path.at(s, o), land = landY(p.x, p.z), k = smooth(17, 5, Math.min(s - s0, s1 - s)), c = 0.09 * (1 - Math.min(1, Math.abs(o) / ROAD.tar) ** 2) * (1 - k), tip = land + ((s - s0 < s1 - s ? A : B).town ? 0.095 : 0.045); return [p.x, Math.max(lerp(level(s) + 0.02, tip, k), land + 0.03) + c, p.z]; };
  const place = (s, o) => { if (Math.abs(o) < ROAD.rim + 0.05) return at(s, o); const g = Math.sign(o), e = at(s, g * ROAD.rim), q = path.at(s, g * ROAD.rim), drop = e[1] - Math.max(terrainH(q.x, q.z), groundY(q.x, q.z)), p = path.at(s, g * (ROAD.rim + clamp(drop * 1.5, 0.3, 7))); return [p.x, Math.min(e[1] - 0.04, Math.min(terrainH(p.x, p.z), groundY(p.x, p.z)) - 0.15), p.z]; };
  const dry = s => { const p = path.at(s, 0); terrainH(p.x, p.z); return BIO > 0.5; }, rows = sand => { const [bank, turf, side, mid, k] = sand ? [0xb08a62, SK.gravel, 0xb4926a, 0xa07a54, SK.gravel] : [0x7f964c, SK.gravel, 0x8a7d68, TAR, SK.road]; const { tar, rim, edge } = ROAD; return [[-edge, bank, turf], [-rim, side, SK.gravel], [-tar, mid, k], [-tar / 2, mid, k], [0, mid, k], [tar / 2, mid, k], [tar, side, SK.gravel], [rim, bank, turf], [edge]].map(([o, c, q]) => ({ o, y: 0, c, k: q })); };
  for (let s = s0; s < s1 - 0.5;) {
    const sand = dry(s); let e = s; while (e < s1 && dry(e) === sand) e = Math.min(s1, e + 4); if (s1 - e < 6) e = s1; const st = new Street(0, 1, s, e, rows(sand), place, 2.6); st.build(list);
    if (!sand) { for (let q = Math.max(s, s0 + 9); q < Math.min(e, s1 - 9) - 2.6; q += 7.5) mark(paint, st, q, q + 3, -0.07, 0.07, LINE_Y); for (let q = Math.max(s, s0 + 4); q < Math.min(e, s1 - 4) - 1; q += 8) for (const w of [-ROAD.line, ROAD.line]) mark(paint, st, q, Math.min(q + 8, e, s1 - 4), w - 0.06, w + 0.06, LINE_W); }
    s = e;
  }
  for (let s = s0 + 2; s < s1 - 2; s += 0.55) for (const w of [-ROAD.edge, ROAD.edge]) { if (dry(s)) continue; const a = at(s, Math.sign(w) * ROAD.rim), b = place(s, w), t = Math.random(); if (a[1] - b[1] > 0.3) weeds.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 0.04, lerp(a[2], b[2], t), Math.random()]); }
  /* 反光柱、限速牌 */
  for (let s = s0 + 14; s < s1 - 12; s += 15) for (const w of [-5.3, 5.3]) posts.push([...at(s, w), path.at(s, 0).hd, dry(s) ? 0x7a5a3c : 0xe0dccf]);
  for (const [s, d] of [[s0 + 22, 1], [s1 - 22, -1]]) if (s1 - s0 > 90) signPost(list, plates, at(s, d * 5.4), path.at(s, 0).hd + (d > 0 ? Math.PI : 0), [[SIGN.limit, 0.58]], 2.5);
  const M = ROAD_MAP; for (let s = 0; s <= path.len; s++) { const [x, z] = path.dot(s), ci = Math.floor(x / M.cell) + M.n / 2, cj = Math.floor(z / M.cell) + M.n / 2; blockGround(x, z, path.at(s, 0).hd, 6.4, 0.9); for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const k = (cj + j) * M.n + ci + i, d = Math.hypot((ci + i - M.n / 2 + 0.5) * M.cell - x, (cj + j - M.n / 2 + 0.5) * M.cell - z) * 10; if (d < M.d[k]) M.d[k] = d; } }
  addEdge({ A, B, at, path, s0, s1, lane: ROAD.lane, gap: 150, country: true });
}
/* 把平交道、其他車站都接到城裡；接不到的平交道盡頭蓋一座農舍 */
function buildRoads(houses, place) {
  PASS.homes.push(...houses.filter(p => !townSpot(p[0], p[2]))); const addHouse = (type, x, z, ...more) => place(type, x, z, ...more) && PASS.homes.push([x, 0, z]) > 0;
  ROAD_MAP.d = new Uint8Array(ROAD_MAP.n ** 2).fill(255); GROUND.taken = new Uint8Array((GROUND.seg + 1) ** 2); const list = [], paint = [], plates = new Plates(), bag = new PropBag(), own = mulberry32(seed ^ 0x61b5), weeds = [], posts = [], clear = p => !PASS.forks.some(f => Math.hypot(f.x - p[0], f.z - p[2]) < f.r + 1);
  const joined = new Set(NET.discs.filter(n => n.town)), rest = new Set(NET.discs.filter(n => !n.town)), link = n => { joined.add(n); rest.delete(n); if (n.twin && rest.has(n.twin)) link(n.twin); };
  for (const st of stations.slice(1)) { const n = forecourt(st, houses); if (n) rest.add(n); }
  let grid = wayGrid(); const lay = way => { layRoad(way, list, paint, plates, weeds, posts); for (const n of [way.start.n, way.goal.n]) if (n.station) stationYard(n, list, bag, plates, own); link(way.goal.n); grid = wayGrid(); };
  for (let t = 0; t < 8 && rest.size; t++) { const way = findWay(grid, [...joined].flatMap(exitsOf), [...rest].filter(n => !n.top).flatMap(exitsOf)); if (!way) break; lay(way); }
  /* 環城道路：從街尾的圓環出城，在城外繞半圈，從另一頭的圓環回來 */
  const gates = NET.discs.filter(n => n.town); for (const side of [1, -1]) { const [a, b] = [-1, 1].map(e => { const f = frameAt(stations[0].sc + e * TOWN_END, side * ROUND_O); return gates.find(n => Math.hypot(n.x - f.x, n.z - f.z) < 1); }); if (!a || !b) continue; const way = findWay(grid, exitsOf(a), exitsOf(b), 7000); if (way) lay(way); }
  /* 平緩的路走不到的地方改鋪山路：先接城堡，再接其他車站和西部小鎮。可以接到圓環，也可以接在別條路的中間 */
  const climb = (n, starts) => {
    const goals = [], sore = []; const tilt = m => m.top ? 0 : Math.hypot(landY(m.x + 5, m.z) - landY(m.x - 5, m.z), landY(m.x, m.z + 5) - landY(m.x, m.z - 5)) / 10; /* 不接到立在斜坡上的圓環 */
    for (const m of joined) for (const q of m === n || tilt(m) > 0.17 ? [] : exitsOf(m)) { const l = Math.hypot(m.x - q.p[0], m.z - q.p[1]); goals.push({ n: m, p: q.p, d: [(m.x - q.p[0]) / l, (m.z - q.p[1]) / l], y: discTop(m)(m.x, m.z), c: q.c }); }
    for (const e of NET.edges) if (e.country && joined.has(e.A) && e.A !== n && e.B !== n) for (let s = e.s0 + 28; s < e.s1 - 28; s += 12) for (const w of [-1, 1]) { const q = e.at(s, 0), [x, , z] = e.at(s, w * 20); if (groundSteep(x, z) < 0.13 && Math.abs(groundY(x, z) - q[1]) < 2.4 && !NET.discs.some(m => Math.hypot(m.x - q[0], m.z - q[2]) < 40)) goals.push({ e, s, n: { x: q[0], z: q[2], r: LOOP_R, top: () => q[1] + 0.05 }, p: [x, z], d: [(q[0] - x) / 20, (q[2] - z) / 20], y: q[1], c: 40 }); }
    const gap = q => starts.length ? Math.hypot(q.p[0] - starts[0].p[0], q.p[1] - starts[0].p[1]) : 0, close = Math.min(...goals.map(gap)) + 1100, aims = goals.filter(q => gap(q) < close), memo = {}; /* 太遠的不必找 */
    for (const steep of [0.1, 0.13, 0.17, 0.17, 0.2]) { const way = findPass(starts, aims, steep, 4200, sore, memo), pass = way && tracePass(way, steep, sore); if (!way && steep === 0.1 && !findPass(starts, aims, 0.2, 4200, sore, memo)) return; /* 再陡也走不到 */ if (!pass) continue; if (way.goal.e) joined.add(pass.B = forkRoad(way.goal.e, way.goal.s, paint)); if (n.station) stationYard(n, list, bag, plates, own); link(n); return openPass(pass); }
  };
  /* 明明很近卻要繞一大圈的地方，補一條近路 */
  const shortcuts = () => {
    grid = wayGrid(); const tried = new Set(), N = NET.discs.length, no = new Map(NET.discs.map((n, i) => [n, i])), D = NET.discs.slice();
    for (let t = 0, done = 0; t < 9 && done < 6; t++) {
      const far = D.map(a => D.map(b => a === b ? 0 : a.town && b.town ? Math.hypot(a.x - b.x, a.z - b.z) * 1.3 : 9000)); for (const e of NET.edges) { const i = no.get(e.A), j = no.get(e.B); if (i !== undefined && j !== undefined) far[i][j] = far[j][i] = Math.min(far[i][j], e.len + 12); }
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) far[i][j] = Math.min(far[i][j], far[i][k] + far[k][j]);
      let best = null; for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) { const a = D[i], b = D[j], d = Math.hypot(a.x - b.x, a.z - b.z), save = far[i][j] - d * 1.5; if (a.top || b.top || a.town && b.town || d < 170 || d > 1500 || save < 450 || tried.has(i * N + j)) continue; if (!best || save / d > best.v) best = { v: save / d, a, b, most: far[i][j] > 8000 ? 6000 : d * 4 + 500, k: i * N + j }; }
      if (!best) break; tried.add(best.k); const way = findWay(grid, exitsOf(best.a), exitsOf(best.b), best.most); if (way) { lay(way); done++; }
    }
  };
  { const C = KEEP.view, f = C && C.at(0, KEEP.fore), t = C && C.at(0, KEEP.fore + 21); if (C) { const n = addDisc(f[0], f[1], LOOP_R, { castle: true, out: 0, top: () => C.land + 0.05 }), way = climb(n, [{ n, p: t, d: [(t[0] - f[0]) / 21, (t[1] - f[1]) / 21], y: C.land - 0.6, c: 0 }]); if (way) way.castleRoad = true; } }
  const doors = n => range(0, 5.76, 0.5236).flatMap(a => { const d = [Math.cos(a), Math.sin(a)], y = groundY(n.x, n.z), at = r => [n.x + d[0] * r, n.z + d[1] * r]; return [5, 9, 13].every(r => { const [x, z] = at(n.r + r); return Math.abs(groundY(x, z) - y) < 1 + r * 0.25 && groundY(x, z) > waterY + 1.8 && trackDist(x, z) > 19 && !onStation(x, z, 4) && !onWest(x, z, 4) && !crowded(x, z, 4) && !onRoad(x, z, 1); }) ? [{ n, p: at(n.r + 14), d, y: groundY(...at(n.r + 14)) + 0.1, c: 0 }] : []; });
  for (const n of [...rest]) if (!n.twin && !climb(n, doors(n)) && n.station && n.station.hill) villageGate(n.station.hill, m => climb(m, doors(m)), list, bag);
  if (WEST.plan) for (const g of WEST.plan.gates) {
    const y = WEST.plan.y; levelGround({ x: g.x, z: g.z, ry: 0, hw: 13.4, hd: 13.4, round: 13.4, y, flat: 1, drop: [0.45, 6, 0.3], rise: 2.6 });
    const n = addDisc(g.x, g.z, LOOP_R, { west: true, out: 0, top: () => y + 0.14 }); if (climb(n, doors(n))) { WEST.plan.gate = g; break; }
  }
  for (const n of [...rest]) if (n.twin && rest.has(n)) climb(n, doors(n)); /* 鐵道對面的平交道 */
  buildHamlets(addHouse, bag); shortcuts();
  /* 平交道的兩端各要有去處，不要只通一邊 */
  for (const n of NET.discs) { if (n.town || n.castle || n.west || n.gate || n.arms.length !== 1) continue; const way = findWay(grid, exitsOf(n), NET.discs.filter(m => m !== n && (m !== n.twin || m.arms.length < 2) && (m.arms.length || m.town)).flatMap(exitsOf)); if (way && way.cost < 1400) lay(way); else homestead(n, list, bag, addHouse, own); }
  NET.discs = NET.discs.filter(n => n.arms.length);
  for (const [x, y, z, hd, col] of posts.filter(clear)) { const F = grp(list, x, y - 0.06, z, hd); F(as(SK.paint, RB(0.09, 0.78, 0.09, 0.02)), col, 0, 0.36, 0); F(as(SK.paint, Bx(0.095, 0.09, 0.095)), 0xc9622a, 0, 0.62, 0); }
  meshOf(list, vcMat); meshOf(paint, paintMat, null, false); plates.flush(); bag.flush(170);
  flushIM(weeds.filter(clear).map(p => { dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, p[3] * 6.28, 0); dummy.scale.setScalar(0.8 + p[3] * 0.7); dummy.updateMatrix(); return [dummy.matrix.clone(), new THREE.Color().setScalar(0.85 + p[3] * 0.25)]; }), TALL_GEO, tuftMat, false, null, 120);
}
/* 站前的小圓環：先找平坦的空地，沒有就整出一塊 */
function forecourt(st, houses) {
  for (const q of [0, 14, -14, 28, -28, 45, -45]) {
    const f = frameAt(st.sc + q, 37.5), pts = range(0, 7, 1).map(i => [f.x + Math.cos(i * 0.785) * 10.4, f.z + Math.sin(i * 0.785) * 10.4]), h = pts.map(([x, z]) => groundY(x, z));
    if (Math.min(...h) < waterY + 2 || Math.max(...h) - Math.min(...h) > 3.4 || trackDist(f.x, f.z) < 29 || pts.some(([x, z]) => groundSteep(x, z) > 0.1) || houses.some(p => Math.hypot(p[0] - f.x, p[2] - f.z) < 16.4)) continue;
    return addDisc(f.x, f.z, LOOP_R, { out: Math.atan2(f.sz, f.sx), station: st, q });
  }
  for (const q of [0, 20, -20, 40, -40]) {
    const f = frameAt(st.sc + q, 38.5), h = range(0, 7, 1).map(i => groundY(f.x + Math.cos(i * 0.785) * 11, f.z + Math.sin(i * 0.785) * 11)).sort((a, b) => a - b), y = clamp(h[3], f.y - 4, f.y + 5); if (h[0] < waterY + 2.4 || h[7] - h[0] > 11 || Math.abs(y - h[3]) > 4 || trackDist(f.x, f.z) < 30 || GROUND.riv[groundCell(f.x, f.z)] > 0.3 || onAnyRoad(f.x, f.z, 9) || byHome(f.x, f.z, 17)) continue;
    levelGround({ x: f.x, z: f.z, ry: 0, hw: 11.4, hd: 11.4, round: 11.4, y, flat: 1, drop: [0.6, 6, 0.4], rise: 0.8, near: [14, 27] }); return addDisc(f.x, f.z, LOOP_R, { out: 0, station: st, q, top: () => y + 0.12 });
  }
  return null;
}
/* 站前被鐵道和河圍住的山城，改從村子的一頭進出：整一塊平地蓋圓環，石板路接到山腳的小路 */
function villageGate(H, climb, list, bag) {
  for (const e of [1, -1]) {
    const X = e * (H.half[e < 0 ? 0 : 1] + 19.4), [x, z] = hillAt(H, X, 31), y = baseH(x, z); if (y < waterY + 2.5 || trackDist(x, z) < 24 || onAnyRoad(x, z, 9) || byHome(x, z, 14) || GROUND.riv[groundCell(x, z)] > 0.3) continue;
    levelGround({ x, z, ry: H.ry, hw: 11.4, hd: 11.4, round: 11.4, y, flat: 1, drop: [0.6, 6, 0.4], rise: 0.8, near: [12, 26] }); const n = addDisc(x, z, LOOP_R, { gate: true, out: 0, top: () => y + 0.12 }); if (!climb(n)) continue;
    const a = hillAt(H, X - e * 7, 26.4), b = hillAt(H, e * (H.half[e < 0 ? 0 : 1] - 1), H.foot - 1.1), p = flagPath(list, [b[0], b[1]], a); for (const t of [0.3, 0.75]) { const q = p.at(p.len * t, 2), c = [q.x, landY(q.x, q.z), q.z]; bag.put('lamp', c, 0); } return;
  }
}
const discY = (x, z) => Math.max(terrainH(x, z), groundY(x, z)) + 0.10;
function stationYard(n, list, bag, plates, own) {
  if (n.built) return; n.built = true; const f = frameAt(n.station.sc + n.q, 0), st = n.station; if (!n.top) plantedDisc(list, n, discY, own);
  /* 石板路接到站前廣場，從兩棵樹中間走出來 */
  const q0 = Math.abs(n.q) < 2 ? 0 : Math.abs(n.q) > 20 && st.half[n.q < 0 ? 0 : 1] > 20 ? 21 : 9, p = flagPath(list, squareEdge(st, Math.sign(n.q) * q0), [n.x - f.sx * (n.r - 0.3), n.z - f.sz * (n.r - 0.3)]);
  if (p.len > 9) for (const e of [-1, 1]) { const q = p.at(p.len * 0.5, e * 2.3), c = [q.x, landY(q.x, q.z), q.z]; bag.put('seat', c, q.hd - e * Math.PI / 2); const v = p.at(p.len * 0.82, e * 2.2); bag.put('lamp', [v.x, landY(v.x, v.z), v.z], 0); }
}
/* 路的盡頭是一戶農家：房子、穀倉、圍起來的院子 */
function homestead(n, list, bag, addHouse, own) {
  let done = 0; for (const v of [0, 0.75, -0.75, 1.4, -1.4]) {
    if (done > 1) break; const a = n.out + v, d = n.r + (done ? 13 : 10.5), x = n.x + Math.cos(a) * d, z = n.z + Math.sin(a) * d, h = [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].map(([i, k]) => groundY(x + i, z + k)); if (Math.min(...h) < waterY + 1.8 || Math.max(...h) - Math.min(...h) > 2.6 || trackDist(x, z) < 20) continue;
    terrainH(x, z); const sand = BIO > 0.4, ry = Math.atan2(n.x - x, n.z - z), type = done ? 6 : sand ? westHome(x, z) : Math.floor(own() * 4); if (!addHouse(type, x, z, ry, done ? 0.85 : 1)) continue; done++; const back = done === 1 ? 9 : 0;
    if (back) { const L = (X, Z) => { const px = x + X * Math.cos(ry) + Z * Math.sin(ry), pz = z - X * Math.sin(ry) + Z * Math.cos(ry); return [px, groundY(px, pz), pz]; }; for (const [p, q] of [[[-4.4, -1], [-4.4, -3 - back]], [[-4.4, -3 - back], [4.4, -3 - back]], [[4.4, -3 - back], [4.4, -1]]]) bag.span('rail', L(...p), L(...q), 0xffffff); }
  }
  if (!done) for (const v of [-0.5, 0.5]) { const a = n.out + v, x = n.x + Math.cos(a) * (n.r + 1.3), z = n.z + Math.sin(a) * (n.r + 1.3); bag.put('seat', [x, groundY(x, z), z], Math.atan2(Math.cos(n.out), Math.sin(n.out))); }
}

/* ---------- 車流 ---------- */
/* 每個路口都右轉（圓環走第一個出口），就會得到一圈圈互不交叉的路線：全部靠右，不同路線不會共用車道 */
function buildTraffic() {
  const own = mulberry32(seed ^ 0x3a7f), used = new Set(), nodes = new Set(NET.edges.flatMap(e => [e.A, e.B])); for (const n of nodes) n.ways = [];
  for (const e of NET.edges) for (const d of [1, -1]) { const n = d > 0 ? e.A : e.B, p = e.at(d > 0 ? e.s0 + 4 : e.s1 - 4, 0); n.ways.push({ e, d, a: Math.atan2(p[2] - n.z, p[0] - n.x) }); }
  for (const n of nodes) n.ways.sort((p, q) => p.a - q.a);
  for (const n of nodes) for (const first of n.ways) {
    if (used.has(first)) continue; const legs = []; let w = first;
    do { used.add(w); const to = w.d > 0 ? w.e.B : w.e.A, i = to.ways.findIndex(k => k.e === w.e && k.d === -w.d); legs.push({ w, to, back: to.ways[i].a }); w = to.ways[(i + to.ways.length - 1) % to.ways.length]; } while (w !== first);
    circuit(legs, own);
  }
  /* 大道內側的車道：直行穿過每個路口，到了盡頭繞過中央的綠帶迴轉 */
  for (const { at, a, b, lane } of NET.express) {
    const pts = [], n = Math.round((b - a) / 7), turn = (s, d) => { for (const [q, o] of [[1, 1.1], [5, 0.85], [6.6, 0], [5, -0.85], [1, -1.1]]) pts.push(at(s + d * q, d * o * lane)); };
    for (let i = 0; i <= n; i++) pts.push(at(lerp(a, b - 4, i / n), lane)); turn(b, 1); for (let i = 0; i <= n; i++) pts.push(at(lerp(b, a + 4, i / n), -lane)); turn(a, -1);
    const road = new Loop(pts), m = Math.round(road.len / 42); for (let i = 0; i < m; i++) { const { kind, color } = pickCar(own, true); road.add(kind, (i + own() * 0.5) / m, own, { far: 320, color, top: 9 + own() * 2.5 }); }
    /* 迴轉前先看看盡頭的路口有沒有別的車；要穿過路口的車也等迴轉的車先走 */
    for (const [s, d] of [[b, 1], [a, -1]]) {
      const [x, , z] = at(s + d * 3, 0), near = (p, r) => Math.hypot(p.x - x, p.z - z) < r, over = ROADS.filter(r => r.p.some(p => near(p, 5.5))); road.stop(at(s - d * 5, d * lane), () => over.some(r => r.cars.some(c => near(c, 15))));
      for (const r of over) r.p.forEach((p, i) => { if (near(p, 5.5) && !near(r.p[(i + r.n - 1) % r.n], 5.5)) { const q = r.p[(i + r.n - 6) % r.n]; r.stop([q.x, q.y, q.z], () => road.cars.some(c => near(c, 7.5))); } });
    }
    ROADS.push(road);
  }
}
function circuit(legs, own) {
  const pts = [], ends = legs.map(({ w }) => { const { e, d } = w, A = d > 0 ? e.A : e.B, B = d > 0 ? e.B : e.A, pad = n => n.disc ? 2.6 : 0.6; return [(d > 0 ? e.s0 : e.s1) + d * pad(A), (d > 0 ? e.s1 : e.s0) - d * pad(B)]; }), spot = (k, i) => { const { e, d } = legs[k].w; return e.at(ends[k][i], d * e.lane); };
  legs.forEach(({ w, to, back }, k) => {
    const { e, d } = w, [u, v] = ends[k], c = Math.max(1, Math.round(Math.abs(v - u) / 6)); for (let i = 0; i <= c; i++) pts.push(e.at(lerp(u, v, i / c), d * e.lane));
    const j = (k + 1) % legs.length, next = legs[j].w, P = spot(k, 1), Q = spot(j, 0);
    if (to.disc) { /* 逆時針繞圓環 */
      let turn = ((back - next.a) % 6.28319 + 6.28319) % 6.28319; if (turn < 0.05) turn = 6.28319; const arc = Math.max(0, turn - 1.58), m = Math.max(1, Math.ceil(arc / 0.65)), R = to.lane + Math.max(0, 1.5 - turn) * 3; for (let i = 0; i <= m; i++) { const a = arc ? back - 0.79 - arc * i / m : back - turn / 2; if (!arc && i) break; const x = to.x + Math.cos(a) * R, z = to.z + Math.sin(a) * R; pts.push([x, to.top ? to.top(x, z) + 0.012 : Math.max(terrainH(x, z), groundY(x, z)) + (to.town ? 0.162 : 0.112), z]); }
      return;
    }
    const a1 = e.at(v - d * 2, d * e.lane), a2 = next.e.at(ends[j][0] + next.d * 2, next.d * next.e.lane), t = [P[0] - a1[0], P[2] - a1[2]], q = [a2[0] - Q[0], a2[2] - Q[2]], det = t[0] * q[1] - t[1] * q[0], big = Math.hypot(...t) * Math.hypot(...q) * 0.2; let M = [(P[0] + Q[0]) / 2, (P[2] + Q[2]) / 2];
    if (Math.abs(det) > big) { const g = ((Q[0] - P[0]) * q[1] - (Q[2] - P[2]) * q[0]) / det; M = [P[0] + t[0] * g, P[2] + t[1] * g]; }
    for (const b of [0.2, 0.4, 0.6, 0.8]) { const x = (1 - b) ** 2 * P[0] + 2 * b * (1 - b) * M[0] + b * b * Q[0], z = (1 - b) ** 2 * P[2] + 2 * b * (1 - b) * M[1] + b * b * Q[2]; pts.push([x, landY(x, z) + 0.09, z]); }
  });
  const road = new Loop(pts); let many = 0, bus = null;
  for (const { w } of legs) { const { e, d } = w; many += e.len / (e.gap || 75); for (const s of e.stops || []) if (s.d === d) road.stop(e.at(s.s, d * e.lane), s.shut, s.amber); if (e.halt && e.halt.d === d) bus = e.at(e.halt.s, d * e.lane); }
  legs.forEach(({ w: { e, d } }, k) => { const [u, v] = ends[k], spot = s => e.at(s, d * e.lane); if (e.country) road.span(spot(u), spot(v), 'pace', 1.75); if (e.twin) road.span(spot(u + d * 10), spot(v - d * 12), 'left', e.twin); }); road.settle();
  const n = clamp(Math.round(many), 2, 110), far = legs.some(({ w }) => w.e.city) ? 320 : 300;
  for (let i = 0; i < n; i++) { const { kind, color } = pickCar(own), part = (i + own() * 0.55) / n; if (bus && i === 1) road.add('bus', part, own, { halt: road.where(bus), wait: 0, rest: 0, color: 0x2f6b4a, far }); else road.add(kind, part, own, { far, color }); }
  ROADS.push(road);
}
