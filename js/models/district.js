/* 大街後面的城區。鐵道兩側各有四條平行的街道和一排橫街，織成街道網：
   路口有圓弧路緣，街廓四面圍合、中間是中庭；另有林蔭大道、市政廳廣場、公園、球場、停車場。
   用自己的亂數，不影響地圖其他部分 */
'use strict';

const TOWN_LOD = []; /* 城區的路燈、樹籬等小東西：[中心, 模型, 距離] */
/* 平面上的一條路。給折線的點，每公尺取樣；at(s, o) 的 o 往右為正 */
class Path {
  constructor(pts) {
    const P = this.P = [pts[0].slice()], cum = this.cum = [0]; let rest = 1;
    for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(cum[i - 1] + l); if (l < 1e-6) continue; let d = rest; for (; d <= l; d++) P.push([lerp(a[0], b[0], d / l), lerp(a[1], b[1], d / l)]); rest = d - l; }
    this.len = P.length - 1;
  }
  dot(s) { const n = this.len, i = clamp(Math.floor(s), 0, n - 1), t = s - i, [a, b] = [this.P[i], this.P[i + 1]]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }
  at(s, o) {
    const a = this.dot(Math.max(0, s - 3)), b = this.dot(Math.min(this.len, s + 3)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, c = this.dot(s);
    return { x: c[0] - tz * (o || 0), z: c[1] + tx * (o || 0), tx, tz, hd: Math.atan2(tx, tz) };
  }
  /* 離這一點最近的位置 */
  near(x, z) { let k = 0, d = 1e18; this.P.forEach((p, i) => { const e = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (e < d) { d = e; k = i; } }); const f = this.at(k, 0), p = this.P[k]; return clamp(k + (x - p[0]) * f.tx + (z - p[1]) * f.tz, 0, this.len); }
}
/* 路面的高度：地形和畫出來的三角面取高的那個 */
const landY = (x, z) => Math.max(terrainH(x, z), groundY(x, z)) + 0.055;
/* 車道的橫向坡度：中央高、兩側低。半寬 half、離中央 o */
function roadY(half, o) { const K = [[0, 0.125], [half * 0.5, 0.1], [half - 0.42, 0.055], [half + 0.02, 0.05]]; o = Math.abs(o); for (let i = 1; i < 4; i++) if (o <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (o - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return 0.05; }
const TAR = 0x5c5d5e, GUTTER = 0x7d786e, WALK = 0xa59c8b, KERB = 0xb4aa98;
/* 街道的剖面，中心在 0。half 是車道的一半，walk 是人行道外緣 */
function roadRows(half) { return [[-half - 0.02, GUTTER, SK.sett], [-half + 0.42, TAR, SK.road], [-half * 0.5, TAR, SK.road], [0, TAR, SK.road], [half * 0.5, TAR, SK.road], [half - 0.42, GUTTER, SK.sett], [half + 0.02]].map(([o, c, k]) => ({ o, y: roadY(half, o), c, k })); }
function walkRows(half, walk, sg) { const a = [[half, 0.04, KERB, SK.plaster], [half, 0.19, KERB, SK.plaster], [half + 0.24, 0.2, WALK, SK.flag], [(half + walk) / 2 + 0.1, 0.205, WALK, SK.flag], [walk, 0.2, KERB, SK.stone], [walk, -0.35]], o = a.map(([x, y, c, k]) => ({ o: x, y, c, k })); return sg > 0 ? o : o.map((r, i) => ({ o: -r.o, y: r.y, c: i ? o[i - 1].c : undefined, k: i ? o[i - 1].k : 0 })).reverse(); /* 左邊的人行道左右相反 */ }
const pathStreet = (path, s0, s1, rows) => new Street(0, 1, s0, s1, rows, (s, o) => { const p = path.at(s, o); return [p.x, landY(p.x, p.z), p.z]; });
/* 一片鋪面。P[i][j] 是格點位置，U[i][j] 是以公尺計的貼圖座標 */
function quilt(list, P, U, col, k, hint) {
  const A = [], N = [], S = [];
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < P[0].length; j++) {
    const p = [P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]], u = [U[i][j], U[i][j + 1], U[i + 1][j + 1], U[i + 1][j]];
    for (const t of [[0, 1, 2], [0, 2, 3]]) { const [a, b, c] = t.map(e => p[e]), d = b.map((v, e) => v - a[e]), f = c.map((v, e) => v - a[e]); let m = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]]; const l = Math.hypot(...m); if (l < 1e-7) continue; const up = (hint && Math.abs(m[1]) < l * 0.5 ? (m[0] * (hint[0] - a[0]) + m[2] * (hint[1] - a[2])) * hint[2] : m[1]) < 0 ? -1 : 1; m = m.map(v => v / l * up); for (const e of up > 0 ? t : [t[0], t[2], t[1]]) { A.push(...p[e]); N.push(...m); S.push(u[e][0], u[e][1] + (Math.abs(m[1]) < 0.7 ? p[e][1] - p[0][1] : 0), k, 9); } }
  }
  if (!A.length) return; const g = rawGeo(A, N); g.setAttribute('surf', new THREE.Float32BufferAttribute(S, 4)); list.push([g, col]);
}
const range = (a, b, step) => { const n = Math.max(1, Math.round(Math.abs(b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); };

/* 兩個轉過角度的長方形有沒有重疊；{x, z, ry, hw, hd} */
function rectsMeet(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z; if (Math.hypot(dx, dz) > Math.hypot(a.hw, a.hd) + Math.hypot(b.hw, b.hd)) return false;
  for (const e of [a, b]) for (const [ux, uz] of [[Math.cos(e.ry), -Math.sin(e.ry)], [Math.sin(e.ry), Math.cos(e.ry)]]) {
    const span = r => Math.abs(Math.cos(r.ry) * ux - Math.sin(r.ry) * uz) * r.hw + Math.abs(Math.sin(r.ry) * ux + Math.cos(r.ry) * uz) * r.hd; if (Math.abs(dx * ux + dz * uz) >= span(a) + span(b)) return false;
  }
  return true;
}
/* 障礙物：依位置分格存放，只和附近的比 */
class Lots {
  constructor() { this.m = new Map(); }
  add(...rs) { for (const r of rs) { const k = Math.floor(r.x / 40) + ',' + Math.floor(r.z / 40); (this.m.get(k) || this.m.set(k, []).get(k)).push(r); } }
  hits(r) { const i = Math.floor(r.x / 40), j = Math.floor(r.z / 40); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of this.m.get((i + a) + ',' + (j + b)) || []) if (rectsMeet(r, o)) return true; return false; }
}

/* 夜裡遠處一盞盞路燈的光暈，全部畫在一次 */
const haloMat = keep(new THREE.PointsMaterial({ map: lampHalo, color: 0xffd08a, size: 7, sizeAttenuation: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
const LAMP_BULB = lathe([[0, 3.9], [0.108, 3.9], [0.186, 4.38], [0, 4.38]], 4); LAMP_BULB.userData.keep = true;
{ const make = (f, dy) => { const l = [], A = grp(l, 0, dy || 0, 0, 0); f(A); const g = mergeGeos(l); g.userData.keep = true; return g; };
  PROPS.lamp = make(A => lampPostHQ(A, () => {}));
  /* 遠處的路燈 */
  PROPS.lampFar = make(A => { const c = 0x24382f, T = (r0, r1, h, y, n) => A(as(SK.iron, new THREE.CylinderGeometry(r0, r1, h, n || 5, 1, true)), c, 0, y, 0); T(0.12, 0.2, 0.9, 0.45, 6); T(0.05, 0.07, 3.0, 2.35); T(0.03, 0.26, 0.26, 4.5, 4); A(as(SK.iron, new THREE.BoxGeometry(0.5, 0.03, 0.03)), c, 0, 3.55, 0); }); PROPS.pit = make(A => treePit(A, mulberry32(404)), -0.24);
  PROPS.seat = make(A => benchHQ(turned(A, 0, 0, 0, -Math.PI / 2)));
  /* 球場的鐵絲網，一片 3 公尺 */
  PROPS.mesh = make(A => { const c = 0x3d4a45; for (const x of [-1.5]) A(as(SK.iron, Cy(0.035, 0.035, 3.1, 8)), c, x, 1.55, 0); for (const y of [0.08, 1.5, 3.05]) A(as(SK.iron, Bx(3, 0.035, 0.035)), c, 0, y, 0); for (let i = -9; i < 20; i++) for (const s of [-1, 1]) { const x0 = Math.max(-1.5, -1.5 + i * 0.3), y0 = 0.08 + (x0 + 1.5 - i * 0.3), k = Math.min(1.5 - x0, 3.05 - y0); if (k > 0.05) A(as(SK.iron, limb([s * x0, y0, 0], [s * (x0 + k), y0 + k, 0], 0.006, 0.006, 3)), c); } });
  PROPS.goal = make(A => { const c = 0x5a6468; A(as(SK.iron, limb([0, 0, 0], [0, 3.1, 0.25], 0.07, 0.06, 10)), c); A(as(SK.iron, limb([0, 2.9, 0.2], [0, 3.2, 1.0], 0.04, 0.04, 8)), c); A(as(SK.paint, RB(1.8, 1.05, 0.04, 0.01)), 0xe9e6dc, 0, 3.4, 1.05); for (const [w, h, x, y] of [[0.6, 0.03, 0, 3.52], [0.6, 0.03, 0, 3.08], [0.03, 0.45, -0.3, 3.3], [0.03, 0.45, 0.3, 3.3]]) A(as(SK.paint, Bx(w, h, 0.01)), 0xb23a2c, x, y, 1.075); A(as(SK.iron, new THREE.TorusGeometry(0.225, 0.012, 8, 24).rotateX(Math.PI / 2)), 0xc8571e, 0, 3.05, 1.32); for (let i = 0; i < 12; i++) { const a = i * 0.5236; A(as(SK.iron, limb([Math.cos(a) * 0.22, 3.04, 1.32 + Math.sin(a) * 0.22], [Math.cos(a + 0.4) * 0.12, 2.6, 1.32 + Math.sin(a + 0.4) * 0.12], 0.006, 0.006, 3)), 0xe4e0d4); } });
  PROPS.slide = make(A => { const c = 0x3f78a8; for (const s of [-1, 1]) { for (const z of [0, -0.9]) A(as(SK.iron, Cy(0.04, 0.04, 2.5, 10)), 0xc9a22c, s * 0.42, 1.25, z); A(as(SK.paint, RB(0.04, 0.55, 0.9, 0.01)), c, s * 0.42, 1.85, -0.45); A(as(SK.paint, limb([s * 0.27, 1.62, 0.02], [s * 0.27, 0.36, 2.2], 0.035)), 0xb23a2c); A(as(SK.iron, limb([s * 0.25, 0, -1.55], [s * 0.25, 1.5, -0.92], 0.025)), 0xc9a22c); } A(as(SK.wood, RB(0.88, 0.05, 0.92, 0.01)), 0x9a7048, 0, 1.52, -0.45); A(as(SK.paint, RB(0.54, 0.03, 2.55, 0.01)), 0xd9502c, 0, 0.94, 1.1, 0.521); for (let i = 0; i < 5; i++) A(as(SK.iron, limb([-0.25, 0.25 + i * 0.28, -1.45 + i * 0.12], [0.25, 0.25 + i * 0.28, -1.45 + i * 0.12], 0.02)), 0xc9a22c); A(as(SK.paint, Co(0.72, 0.6, 4).rotateY(Math.PI / 4)), 0xb23a2c, 0, 2.78, -0.45); });
  /* 圍牆：補在兩棟房子的空隙 */
  PROPS.wall = make(A => { A(as(SK.brick, Bx(1, 1.9, 0.24)), 0x8a5a48, 0, 0.95, 0); A(as(SK.plaster, RB(1.02, 0.09, 0.34, 0.02)), KERB, 0, 1.93, 0); }); }

/* 四條平行的街道：離鐵道的距離、車道半寬、人行道外緣。第二條是中央有綠帶的林蔭大道 */
const CITY = { rows: [{ w: 92, half: 5.2, walk: 8.2, shops: true }, { w: 148, half: 8.7, walk: 12.4, avenue: true }, { w: 204, half: 5.0, walk: 7.8 }, { w: 252, half: 5.0, walk: 7.6 }], cross: { half: 3.7, walk: 6.0 }, start: 58.4, min: [74, 100, 100, 100] };
/* 每側橫街的位置；TOWN_LINKS 裡的幾條接到大街後面的小路 */
const CITY_X = { 1: [-300, -238, -174, -61, 160, 222, 286], '-1': [-306, -246, -184, -64, 174, 234, 294] };
let cityView = null; /* 賞景的取景點：林蔭大道，盡量靠近市政廳 */
const TERRACE = [21, 18, 22, 16, 20, 15, 21, 14, 22, 19, 18, 20], TALL = [22, 21, 20, 22, 21, 15, 18], MIDDLE = [18, 20, 15, 16, 14, 19, 21], VILLAS = [8, 10, 9, 7, 4, 10, 5, 1];

function buildDistrict(st, addHouse, okAt, homes, castleAt) {
  const own = mulberry32(seed ^ 0x51d7), sc = st.sc, C = frameAt(sc, 0), a_ = frameAt(sc - 150, 0), b_ = frameAt(sc + 150, 0), l_ = Math.hypot(b_.x - a_.x, b_.z - a_.z), U = [(b_.x - a_.x) / l_, (b_.z - a_.z) / l_];
  cityView = null; const plates = new Plates(), bag = new PropBag(), paint = [], lampsAt = [], pools = [], trees = [], pick = v => v[Math.floor(own() * v.length)], X = CITY.cross, ROW = CITY.rows;
  for (const side of [1, -1]) {
    const V = [-U[1] * side, U[0] * side], track = []; for (let q = -340; q <= 340; q += 2) { const f = frameAt(sc + q, 0), x = f.x - C.x, z = f.z - C.z; track.push([x * U[0] + z * U[1], x * V[0] + z * V[1]]); }
    /* 街道跟著鐵道彎，越遠越直 */
    const raw = u => { if (u <= track[0][0]) return track[0][1]; let i = 0; while (i < track.length - 2 && track[i + 1][0] < u) i++; const [p, q] = [track[i], track[i + 1]]; return lerp(p[1], q[1], clamp((u - p[0]) / (q[0] - p[0] || 1), 0, 1)); }, soft = []; for (let u = -360; u <= 360; u += 4) { let s = 0; for (let k = -5; k <= 5; k++) s += raw(clamp(u + k * 4, -250, 250)); soft.push(s / 11); }
    const bend = u => { const i = clamp((u + 360) / 4, 0, 179.99), k = Math.floor(i); return lerp(soft[k], soft[k + 1], i - k); }, keepK = w => lerp(0.92, 0.4, smooth(92, 260, w)), at_ = (u, w) => { const v = w + keepK(w) * bend(u); return [C.x + U[0] * u + V[0] * v, C.z + U[1] * u + V[1] * v]; };
    let LANDMARK; const lots = new Lots(), hits = r => lots.hits(r), firm = (x, z, m) => okAt(x, z) && trackDist(x, z) >= m && Math.hypot(x - townC[0], z - townC[1]) < 372, layers = {}, wins = [], lamps = [];
    /* 依位置分塊，鏡頭外的就不必畫 */
    const listAt = (x, z) => { const k = Math.floor(x / 90) + ',' + Math.floor(z / 90); return layers[k] = layers[k] || { pave: [], solid: [] }; };
    for (const h of homes) if (h.side === side) lots.add({ x: h.x - Math.sin(h.rot) * 0.8 * h.s, z: h.z - Math.cos(h.rot) * 0.8 * h.s, ry: h.rot, hw: h.span, hd: 4.4 * h.s });
    if (castleAt) lots.add({ x: castleAt[0], z: castleAt[1], ry: castleAt[2], hw: 19, hd: 29 });

    /* ---------- 街道網 ---------- */
    const rows = ROW.map((r, i) => Object.assign({ i, row: true, path: new Path(range(-330, 330, 3).map(u => at_(u, r.w))) }, r));
    const links = TOWN_LINKS[side].map(q => { const f = frameAt(sc + q, side * CITY.start); return { u: (f.x - C.x) * U[0] + (f.z - C.z) * U[1], from: [f.x, f.z], q }; });
    const crossAt = (c, j) => {
      /* 橫街垂直穿過每一條街道 */
      let u = c.u, w = c.from ? CITY.start : ROW[0].w; const pts = [c.from || at_(u, w)], stops = []; if (!c.from) stops.push(0);
      for (let i = c.from ? 0 : 1; i < ROW.length; i++) { const n = Math.ceil((ROW[i].w - w) / 3), d = (ROW[i].w - w) / n; for (let k = 0; k < n; k++) { const m = keepK(w) * (bend(u + 2) - bend(u - 2)) / 4, dk = (keepK(w + 1) - keepK(w - 1)) / 2; u -= m * d * (1 + dk * bend(u)) / (1 + m * m); w += d; pts.push(at_(u, w)); } stops.push(pts.length - 1); }
      const path = new Path(pts); return { j, q: c.q, path, half: X.half, walk: X.walk, link: !!c.from, sX: stops.map(k => Math.min(path.len, path.cum[k])) };
    };
    const cross = []; for (const c of [...links, ...CITY_X[side].map(u => ({ u }))].sort((p, q) => p.u - q.u).map(crossAt)) { const near = (a, b) => ROW.some((_, i) => { const p = a.path.dot(a.sX[i]), q = b.path.dot(b.sX[i]); return Math.hypot(p[0] - q[0], p[1] - q[1]) < 40; }), last = cross[cross.length - 1]; if (last && near(last, c)) { if (c.link && !last.link) cross.pop(); else continue; } cross.push(c); }
    cross.forEach((c, j) => { c.j = j; });
    const nodes = rows.map(r => cross.map(c => { const s = c.sX[r.i], p = c.path.dot(s), t = r.path.near(p[0], p[1]), h = [[9, 0], [-9, 0], [0, 9], [0, -9]].map(([i, k]) => terrainH(p[0] + i, p[1] + k)); return { r, c, i: r.i, j: c.j, x: p[0], z: p[1], sX: s, sR: t, ok: firm(p[0], p[1], CITY.min[r.i]) && Math.max(...h) - Math.min(...h) < 3.2 && !hits({ x: p[0], z: p[1], ry: r.path.at(t, 0).hd, hw: r.walk, hd: c.walk }) }; }));
    const clearRoad = (path, s0, s1, hw, min) => { let y = null; for (let s = s0; s <= s1; s += 4) { const p = path.at(s, 0), h = terrainH(p.x, p.z); if (!firm(p.x, p.z, min) || y !== null && Math.abs(h - y) > 0.75 || hits({ x: p.x, z: p.z, ry: p.hd, hw, hd: 2 })) return false; y = h; } return true; };
    const edges = [], join = (path, A, B, s0, s1, o, more) => { const e = Object.assign({ path, A, B, s0, s1 }, o, more); edges.push(e); if (A) (A.arms = A.arms || {})[more.outA] = e; if (B) (B.arms = B.arms || {})[more.outB] = e; return e; };
    for (const r of rows) for (let j = 0; j + 1 < cross.length; j++) { const A = nodes[r.i][j], B = nodes[r.i][j + 1]; if (A.ok && B.ok && B.sR - A.sR > 34 && clearRoad(r.path, A.sR, B.sR, r.walk, CITY.min[r.i])) join(r.path, A, B, A.sR + X.walk, B.sR - X.walk, r, { outA: 'E', outB: 'W', main: true, j }); }
    for (const c of cross) { for (let i = 0; i + 1 < rows.length; i++) { const A = nodes[i][c.j], B = nodes[i + 1][c.j]; if (A.ok && B.ok && clearRoad(c.path, A.sX, B.sX, X.walk, CITY.min[i])) join(c.path, A, B, A.sX + rows[i].walk, B.sX - rows[i + 1].walk, X, { outA: 'N', outB: 'S', main: false, i, j: c.j }); }
      if (c.link && nodes[0][c.j].ok && clearRoad(c.path, 2, nodes[0][c.j].sX, 5.0, 50)) join(c.path, null, nodes[0][c.j], 0.5, nodes[0][c.j].sX - rows[0].walk, X, { outB: 'S', main: false, i: -1, j: c.j, stub: true }); }
    /* 剪掉死路，只留和車站連得到的部分 */
    const drop = e => { e.gone = true; if (e.A) delete e.A.arms[e.outA]; if (e.B) delete e.B.arms[e.outB]; }; let again = true; while (again) { again = false; for (const e of edges) if (!e.gone && [e.A, e.B].some(n => n && Object.keys(n.arms).length < 2)) { drop(e); again = true; } }
    const seen = new Set(), queue = edges.filter(e => e.stub && !e.gone).map(e => e.B); if (!queue.length) { const first = nodes.flat().find(n => n.arms && Object.keys(n.arms).length > 1); if (!first) continue; queue.push(first); } while (queue.length) { const n = queue.pop(); if (seen.has(n)) continue; seen.add(n); for (const k in n.arms) { const e = n.arms[k]; for (const m of [e.A, e.B]) if (m) queue.push(m); } } for (const e of edges) if (!e.gone && !seen.has(e.B)) drop(e);
    const live = edges.filter(e => !e.gone), knots = [...seen]; if (live.length < 4) continue; const edge = (main, i, j) => live.find(e => e.main === main && e.i === i && e.j === j && !e.stub);
    const cells = []; for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < cross.length; j++) { const [s, n, w, e] = [edge(true, i, j), edge(true, i + 1, j), edge(false, i, j), edge(false, i, j + 1)]; if (s && n && w && e) cells.push(makeCell(i, j, s, n, w, e)); }
    /* 路口與街道上每一點的高度，給標線、行人和車子用 */
    const armsAlong = p => knots.filter(n => n.r.path === p || n.c.path === p).map(n => n.r.path === p ? { s: n.sR, half: X.half, reach: X.walk } : { s: n.sX, half: n.r.half, reach: n.r.walk });
    const facade = o => { const P = o.path, K = armsAlong(P); return { at: (s, x) => { const p = P.at(s, x), d = Math.abs(x); let y = d <= o.half ? roadY(o.half, d) : 0.205; if (d > o.half) for (const k of K) { const v = Math.abs(s - k.s); if (v < k.reach) y = lerp(0.075, y, smooth(k.half - 0.1, k.half + 0.9, v)); } return [p.x, landY(p.x, p.z) + y, p.z]; }, across: s => P.at(s, 0).hd - Math.PI / 2 }; };
    for (const r of rows) r.full = facade(r); for (const c of cross) c.full = facade(c); for (const e of live) { e.full = (e.main ? rows[e.i] : cross[e.j]).full; e.len = e.s1 - e.s0; }

    /* 先把路和路口記成障礙，房子才不會蓋在路上 */
    for (const e of live) for (const s of range(e.s0, e.s1, 4)) { const p = e.path.at(s, 0); lots.add({ x: p.x, z: p.z, ry: p.hd, hw: e.walk - 0.05, hd: 2.1 }); blockGround(p.x, p.z, p.hd, e.walk + 0.3, 2.6); }
    for (const n of knots) { const p = n.r.path.at(n.sR, 0); lots.add({ x: n.x, z: n.z, ry: p.hd, hw: n.r.walk - 0.1, hd: X.walk - 0.1 }); blockGround(n.x, n.z, p.hd, n.r.walk + 0.3, X.walk + 0.3); }
    setLandmarks();
    knots.forEach(junction); live.forEach(roadway); zoning(); cells.forEach(c => c.kind && LANDMARK[c.kind](c));
    for (const e of live) if (e.avenue && e.len > 50) { const hall = cells.find(c => c.kind === 'hall' && c.s === e), p = e.path.at((e.s0 + e.s1) / 2, 0), score = (hall ? 500 : 0) - Math.hypot(p.x - townC[0], p.z - townC[1]); if (!cityView || score > cityView.score) cityView = { score, x: p.x, z: p.z, hd: p.hd, side, len: e.len }; } cells.forEach(gates); live.forEach(build); cells.forEach(c => !c.kind && court(c)); live.forEach(furnish); walkers(); traffic();
    for (const k in layers) { meshOf(layers[k].pave, vcMat, null, false); meshOf(layers[k].solid, vcMat); } meshOf(wins, windowMat, null, false); meshOf(lamps, lampMat, null, false);

    /* 街廓：M(x, d) 是裡面的一點，x 沿街道、d 從近鐵道那側的建築線往外，單位是公尺 */
    function makeCell(i, j, s, n, w, e) {
      const K = (a, b) => { const p = s.path.at(lerp(s.s0, s.s1, a), side * s.walk), q = n.path.at(lerp(n.s0, n.s1, a), -side * n.walk); return [lerp(p.x, q.x, b), lerp(p.z, q.z, b)]; }, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), W = (dist(K(0, 0.5), K(1, 0.5))), D = dist(K(0.5, 0), K(0.5, 1));
      const c = { i, j, s, n, w, e, W, D, M: (x, d, y) => { const p = K(x / W + 0.5, d / D); return [p[0], landY(p[0], p[1]) + (y || 0), p[1]]; } }; c.face = (x, d) => { const p = c.M(x, d - 1), q = c.M(x, d + 1); return Math.atan2(p[0] - q[0], p[2] - q[2]); }; const m = K(0.5, 0.5); c.u = (m[0] - C.x) * U[0] + (m[1] - C.z) * U[1]; c.x = m[0]; c.z = m[1]; return c;
    }

    /* ---------- 路口：弧形路緣的柏油面，四角是人行道 ---------- */
    function junction(n) {
      const H = n.r.half, h = X.half, aq = X.walk, bo = n.r.walk, r = Math.min(bo - H, aq - h, 3.2), L = listAt(n.x, n.z).pave, rowP = n.r.path, crP = n.c.path, arm = n.arms;
      const F = (q, o, y) => { const a = Math.abs(q) / aq, b = Math.abs(o) / bo, m = clamp((1 - b) / (2 - a - b + 1e-6), 0, 1), p = rowP.at(n.sR + q, side * o), c = crP.at(n.sX + o, -side * q), x = lerp(c.x, p.x, m), z = lerp(c.z, p.z, m); return [x, landY(x, z) + y, z]; };
      const tar = (q, o) => { const a = Math.min(1, Math.abs(q) / aq), b = Math.min(1, Math.abs(o) / bo), m = clamp((1 - b) / (2 - a - b + 1e-6), 0, 1); return lerp(roadY(h, q), roadY(H, o), m); };
      n.F = F; n.tar = tar; const loop = [], arc = (cq, co, ro, a0, a1) => range(a0, a1, 0.2).map(t => [cq + Math.cos(t) * ro, co + Math.sin(t) * ro]);
      const cut = (a, b) => range(0, 1, 1 / Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.8))).map(t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
      const corner = (sq, so) => {
        const Q = arm[sq > 0 ? 'E' : 'W'], O = arm[so > 0 ? 'N' : 'S'], f = Math.PI / 2; let line, outer;
        if (Q && O) { line = [[aq, H], ...arc(h + r, H + r, r, -f, -2 * f), [h, bo]]; outer = () => [aq, bo]; }
        else if (Q) { line = cut([aq, H], [0, H]); outer = p => [p[0], bo]; }
        else if (O) { line = cut([h, 0], [h, bo]); outer = p => [aq, p[1]]; }
        else { const k = 3.4; line = [...cut([h, 0], [h, H - k]), ...arc(h - k, H - k, k, 0, f), ...cut([h - k, H], [0, H])]; outer = p => p[1] <= H - k ? [aq, p[1]] : p[0] <= h - k ? [p[0], bo] : [h - k + (p[0] - h + k) / k * (k + aq - h), H - k + (p[1] - H + k) / k * (k + bo - H)]; }
        line = line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 0.02); const G = (p, y) => F(p[0] * sq, p[1] * so, y), rim = line.map(p => { const o = outer(p), d = Math.hypot(o[0] - p[0], o[1] - p[1]) || 1, at = t => [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t], k = Math.min(1, 0.24 / d); return [p, at(k), at(k + (1 - k) * 0.5), o]; }), uv = rim.map(R => R.map(p => [p[0] * sq, p[1] * so]));
        quilt(L, rim.map(R => [G(R[0], 0.04), G(R[0], 0.19)]), uv.map(R => [R[0], R[0]]), KERB, SK.plaster, [n.x, n.z, 1]); quilt(L, rim.map(R => [G(R[0], 0.19), G(R[1], 0.2)]), uv.map(R => [R[0], R[1]]), KERB, SK.plaster); quilt(L, rim.map(R => [G(R[1], 0.2), G(R[2], 0.205), G(R[3], 0.2)]), uv.map(R => R.slice(1)), WALK, SK.flag); if (!(Q && O)) quilt(L, rim.map(R => [G(R[3], 0.2), G(R[3], -0.35)]), uv.map(R => [R[3], R[3]]), KERB, SK.stone, [n.x, n.z, -1]);
        const pts = line.map(p => [p[0] * sq, p[1] * so]); return sq * so > 0 ? pts : pts.reverse();
      };
      for (const [sq, so] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const c = corner(sq, so); if (loop.length) loop.push(...cut(loop[loop.length - 1], c[0]).slice(1, -1)); loop.push(...c); } loop.push(...cut(loop[loop.length - 1], loop[0]).slice(1));
      const T = [0, 0.15, 0.3, 0.45, 0.6, 0.74, 0.88, 1], P = loop.map(p => T.map(t => F(p[0] * t, p[1] * t, tar(p[0] * t, p[1] * t)))); quilt(L, P, loop.map(p => T.map(t => [p[0] * t, p[1] * t])), TAR, SK.road);
      bag.put('manhole', F(1.2, -0.9, 0.125), own() * 3);
    }
    /* ---------- 兩個路口之間的街道 ---------- */
    function roadway(e) {
      const { path, s0, s1, half, walk } = e, m = path.at((s0 + s1) / 2, 0), L = listAt(m.x, m.z).pave, z0 = e.stub ? s0 : s0 - 0.03, z1 = s1 + 0.03;
      if (e.avenue) {
        /* 林蔭大道：中央綠帶 3.6 公尺寬，兩端收成圓頭。綠帶裡是原來的草地 */
        const nose = (s, inset) => { const d = Math.min(s - s0 - 6.2, s1 - 6.2 - s) - (inset || 0); return d <= 0 ? 0 : Math.sqrt(1 - (1 - Math.min(1, d / (1.9 - (inset || 0)))) ** 2); }, R = [[1.7, KERB, SK.plaster], [1.7, KERB, SK.plaster], [1.94, KERB, SK.plaster], [1.94, TAR, SK.road], [5.2, TAR, SK.road], [half - 0.42, GUTTER, SK.sett], [half + 0.02]].map(([o, c, k], i) => ({ o: o + i * 1e-4, y: 0, c, k })), H = (i, k) => i > 2 ? [0, 0, 0, lerp(0.125, 0.09, k), 0.105, 0.055, 0.05][i] : lerp(0.125, [-0.12, 0.2, 0.2][i], Math.min(1, k * 4));
        const make = sg => { const rs = sg > 0 ? R : R.map((r, i) => ({ o: -r.o, y: 0, c: i ? R[i - 1].c : undefined, k: i ? R[i - 1].k : 0 })).reverse(); return new Street(0, 1, z0, z1, rs, (s, o) => { const i = R.findIndex(r => Math.abs(r.o - Math.abs(o)) < 1e-5), k = nose(s), p = path.at(s, i < 2 ? o * nose(s, 0.24) : i < 4 ? o * k : o); return [p.x, landY(p.x, p.z) + H(i, k), p.z]; }, 0.32); }, right = make(1), left = make(-1); right.build(L); left.build(L);
        e.mk = { at: (s, o) => { const d = Math.abs(o), inr = 1.94 * nose(s), k = d < 5.2 ? 1.94 + clamp((d - inr) / (5.2 - inr), 0, 1) * 3.26 : d; return (o >= 0 ? right : left).at(s, (o < 0 ? -1 : 1) * k); } }; e.nose = nose;
      } else { e.mk = pathStreet(path, z0, z1, roadRows(half)); e.mk.build(L); }
      e.pave = {}; for (const sg of [-1, 1]) { const w = e.pave[sg] = pathStreet(path, z0, z1, walkRows(half, walk, sg)); w.build(L); }
      /* 標線：斑馬線、停止線、車道線 */
      const ends = [[e.A, s0, 1], [e.B, s1, -1]].filter(t => t[0]);
      for (const [n, s, d] of ends) { const open = Object.keys(n.arms).length > 2; if (!open) continue; for (let o = -half + 0.7; o < half - 0.8; o += 0.95) mark(paint, e.mk, s + d * 0.7, s + d * 3.5, o, o + 0.48, LINE_W); const u = d > 0 ? -1 : 1, g = e.avenue ? 0.4 : 0.15; mark(paint, e.mk, s + d * 4.3, s + d * 4.7, u > 0 ? g : -half + 0.5, u > 0 ? half - 0.5 : -g, LINE_W); /* 靠右行駛：停止線在往路口的那一半 */
        for (const sg of [-1, 1]) { const w = e.pave[sg], o = [half + 0.27, half + 0.95].map(v => v * sg); quilt(L, range(s + d * 0.7, s + d * 3.5, 0.95).map(q => o.map(v => { const p = w.at(q, v); p[1] += 0.012; return p; })), range(0, 2.8, 0.95).map(q => o.map(v => [q, v])), 0xc09a34, SK.tactile); } }
      const c0 = s0 + (e.A && !e.stub ? 7 : 2), c1 = s1 - 7;
      if (e.avenue) { for (let s = c0; s < c1 - 2.5; s += 6) for (const sg of [-1, 1]) mark(paint, e.mk, s, s + 2.5, sg * 5.35 - 0.055, sg * 5.35 + 0.055, LINE_W); }
      else if (e.main) for (let s = c0; s < c1 - 2; s += 4.4) for (const o of [-0.12, 0.12]) mark(paint, e.mk, s, Math.min(c1, s + 4.4), o - 0.045, o + 0.045, LINE_Y); else for (let s = c0; s < c1 - 2.8; s += 6) mark(paint, e.mk, s, s + 2.8, -0.055, 0.055, LINE_W);
      /* 停車格 */
      e.bays = []; if (e.main) for (const sg of [-1, 1]) { const o = sg * (half - 2.2); for (let s = s0 + 9; s + 6 < s1 - 9; s += 6) { e.bays.push([s + 3, sg]); mark(paint, e.mk, s, s + 6, o - 0.05, o + 0.05, LINE_W); for (const q of [s, s + 6]) mark(paint, e.mk, q - 0.05, q + 0.05, Math.min(o, sg * (half - 0.5)), Math.max(o, sg * (half - 0.5)), LINE_W); } }
      if (e.stub) for (const sg of [-1, 1]) { const p = path.at(s0, sg * (half + walk) / 2); bag.put('bollard', [p.x, landY(p.x, p.z), p.z], 0); }
    }
    function level(x, z, r) { const h = [[r, 0], [-r, 0], [0, r], [0, -r], [0, 0]].map(([i, k]) => terrainH(x + i, z + k)); return [Math.max(...h), Math.min(...h)]; }

    /* 決定哪些街廓不是住宅 */
    function zoning() {
      const by = (f, need) => cells.filter(c => !c.kind && f(c)).sort((p, q) => Math.abs(p.u - 50) - Math.abs(q.u - 50)).find(need || (() => true)), set = (c, k) => { if (c) c.kind = k; return c; };
      if (side > 0) set(by(c => c.i === 1 && c.W > 50) || by(c => c.W > 50), 'hall'); else set(by(c => c.i === 0 && c.W > 54) || by(c => c.W > 50), 'park');
      const free = cells.filter(c => !c.kind && Math.abs(c.u - 50) > 60).map(c => [own(), c]).sort((p, q) => p[0] - q[0]).map(p => p[1]), take = (k, f) => { const i = free.findIndex(f); if (i >= 0) free.splice(i, 1)[0].kind = k; }; if (cells.length > 5) take('lot', c => c.i < 2 && c.W > 40); if (cells.length > 7) take('sport', c => c.i > 0 && c.W > 44); if (cells.length > 9) take('green', c => c.W > 38); if (cells.length > 15) take('green', c => c.i === 2);
    }

    /* 鋪面：x0–x1、d0–d1 的長方形 */
    function slab(c, x0, x1, d0, d1, col, k, y, border) { const L = listAt(c.x, c.z).pave, xs = range(x0, x1, 2.6), ds = range(d0, d1, 2.6); quilt(L, xs.map(x => ds.map(d => c.M(x, d, y))), xs.map(x => ds.map(d => [x, d])), col, k); if (border !== false) for (const [A, B] of [[xs.map(x => [x, d0]), [0, -1]], [xs.map(x => [x, d1]), [0, 1]], [ds.map(d => [x0, d]), [-1, 0]], [ds.map(d => [x1, d]), [1, 0]]]) quilt(L, A.map(([x, d]) => [c.M(x, d, y), c.M(x + B[0] * 0.16, d + B[1] * 0.16, y + 0.03), c.M(x + B[0] * 0.18, d + B[1] * 0.18, -0.25)]), A.map(([x, d]) => [0, 0.16, 0.4].map(v => [x + d, v])), KERB, SK.plaster, [c.M((x0 + x1) / 2, (d0 + d1) / 2)[0], c.M((x0 + x1) / 2, (d0 + d1) / 2)[2], -1]); for (const x of range(x0, x1, 2)) for (const d of range(d0, d1, 2)) { const p = c.M(x, d); blockGround(p[0], p[2], c.face(x, d), 1.2, 1.2); } }
    function flat(c, y) { return { at: (x, d) => c.M(x, d, y) }; } /* 給 mark() 用 */
    function reserve(c, x0, x1, d0, d1) { for (const x of range(x0, x1, 4)) for (const d of range(d0, d1, 4)) { const p = c.M(x, d); lots.add({ x: p[0], z: p[2], ry: c.face(x, d), hw: 2.1, hd: 2.1 }); } }
    function free(c, x, d) { const p = c.M(x, d); return !townSpot(p[0], p[2]) && okAt(p[0], p[2]); }
    function tree(c, x, d, kinds, s) { const p = c.M(x, d, -0.09); trees.push([pick(kinds), ...p, s + own() * s * 0.45]); }
    /* 從街上開進街廓的車道 */
    function drive(c, x, wide, to) { const e = c.s, L = listAt(c.x, c.z).pave, s = lerp(e.s0, e.s1, x / c.W + 0.5), rowsO = [e.half - 0.03, e.half + 0.5, e.walk + 0.02], ys = [0.06, 0.21, 0.215], qs = range(-wide, wide, 1.2); quilt(L, qs.map(q => rowsO.map((o, i) => { const p = e.path.at(s + q, side * o); return [p.x, landY(p.x, p.z) + ys[i], p.z]; })), qs.map(q => rowsO.map(o => [q, o])), 0x8f8878, SK.sett); if (to > 0) slab(c, x - wide, x + wide, 0, to, 0x8f8878, SK.sett, 0.1); e.gate = [s, wide]; }

    /* ---------- 建築 ---------- */
    function gates(c) { if (c.kind || c.W < 46 || own() < 0.25) return; c.gate = (own() - 0.5) * c.W * 0.3; }
    /* 沿一段街道蓋房子。g 是街道的哪一邊，back 是前院的深度 */
    function terrace(e, g, types, back, skip) {
      let s = e.s0 + 0.15, last = -1, corner = !e.stub, was = null; const p = e.path, cottage = back > 1, end = e.s1 - 0.1;
      while (s < end - 4) {
        if (skip && skip(s)) { s += 1; corner = false; was = null; continue; } let type = corner && !cottage && own() < 0.45 ? 17 : pick(types); if (type === last) type = types[(types.indexOf(type) + 1) % types.length]; let P = SHOP_SPEC[type]; const wide = t => { const q = SHOP_SPEC[t]; return (q ? q.w : 6) / 2 + (q ? 0.2 : 0.62); };
        const left = end - s; if (wide(type) * 1.9 > left) { const fit = types.filter(t => wide(t) * 1.88 <= left); if (!fit.length) break; type = pick(fit); P = SHOP_SPEC[type]; } if (skip && [0.35, 0.7, 1].some(t => skip(s + wide(type) * 1.9 * t))) { const fit = types.filter(t => ![0.35, 0.7, 1].some(k => skip(s + wide(t) * 1.9 * k))); if (!fit.length) { s += 1; continue; } type = pick(fit); P = SHOP_SPEC[type]; }
        const k = Math.min(0.94 + own() * 0.12, left / (2 * wide(type))), half = wide(type) * k, d = (P ? P.d : 5.6) * k, c = p.at(s + half, g * (e.walk + 0.1 + back + d / 2 + (cottage ? own() * 0.9 : own() * 0.1))), f = p.at(s + half, 0), ry = Math.atan2(g * f.tz, -g * f.tx) + (own() - 0.5) * (cottage ? 0.07 : 0.005);
        const rect = { x: c.x - Math.sin(ry) * 0.8, z: c.z - Math.cos(ry) * 0.8, ry, hw: half - 0.12, hd: d / 2 + 0.85 }, [hi, lo] = level(c.x, c.z, 3.4);
        if (!firm(c.x, c.z, 70) || hi - lo > 1.2 || hits(rect) || !addHouse(type, c.x, c.z, ry, k, true)) { s += 0.9; was = null; continue; }
        lots.add(rect); blockGround(rect.x, rect.z, ry, half, d / 2 + 0.8); const y = terrainH(c.x, c.z), local = (x_, z_) => { const x = c.x + x_ * Math.cos(ry) + z_ * Math.sin(ry), z = c.z - x_ * Math.sin(ry) + z_ * Math.cos(ry); return [x, landY(x, z) - 0.03, z]; };
        if (P && P.sign) { const [sy, sz, w, h] = P.sign, q = local((P.signX || 0) * k, (sz + 0.03) * k); plates.add(plateGeo({ board: Math.floor(own() * 12) }, w * k, h * k), q[0], y + sy * k, q[2], ry); }
        const door = (DOOR_X[type] || 0) * k; if (!cottage) { if (own() < 0.5) for (const x of [-1, 1]) bag.put(own() < 0.5 ? 'potA' : 'potB', e.full.at(s + half - g * (door + x), g * (e.walk - 0.42)), own() * 6, 0.9 + own() * 0.5); if (own() < 0.28) bag.put('planter', e.full.at(s + half - g * 2.2, g * (e.walk - 0.35)), ry); if (P && P.sign && e.main && own() < 0.16 && e.walk - e.half > 2.8) bag.put('cafe', e.full.at(s + half + g * 1.9, g * (e.walk - 1.0)), ry + Math.PI / 2, 0.9, pick([0xa8432f, 0x3f6d55, 0xc9a352, 0x31506e])); }
        else { const kind = own() < 0.55 ? 'hedge' : 'picket', col = kind === 'hedge' ? 0xffffff : pick([0xe0dccf, 0x8fa08a, 0x7a5a3c]); for (const x of [-3, -1.9, 1.9, 3]) bag.put(kind, local(x, d / 2 + back - 0.35), ry, 1, col); for (const x of [-1, 1]) bag.put(kind, local(x * (half - 0.1), d / 2 + back - 1.4), ry + Math.PI / 2, 1, col); const F = listAt(c.x, c.z).pave; for (let i = 0; i < 4; i++) { const q = local(0, d / 2 + 0.4 + i * (back - 0.3) / 4); grp(F, ...q, ry)(as(SK.flag, RB(1.0, 0.1, (back - 0.3) / 4 - 0.06, 0.02)), WALK, 0, 0.03, 0); } if (own() < 0.6) trees.push([pick(['broad', 'autumn', 'birch']), ...local(own() < 0.5 ? -2.6 : 2.6, d / 2 + 1.4), 0.24 + own() * 0.14]); if (own() < 0.5) { const q = local(pick([-1, 1]) * 2.2, d / 2 + 1.1), B = grp(listAt(c.x, c.z).solid, ...q, ry); blooms(B, 0, 0.1, 0, 1.5, 1.0, own, [[0xc93f56, 0xf0e2d0], [0xd9a63a, 0x8a6bb0], [0xc2517a, 0xf0e2d0]][Math.floor(own() * 3)], 90); } }
        /* 房子之間的縫隙用磚牆補起來 */
        if (!cottage && was !== null) { const w = s - was; if (w > 0.35 && w < 3) { const q = p.at(was + w / 2, g * (e.walk + 0.45)); dummy.position.set(q.x, landY(q.x, q.z) - 0.05, q.z); dummy.rotation.set(0, ry, 0); dummy.scale.set(w + 0.1, 1, 1); dummy.updateMatrix(); (bag.m.wall = bag.m.wall || []).push([dummy.matrix.clone(), 0xffffff]); } }
        /* 後院 */
        if (cottage || own() < 0.4) { const z = -d / 2 - 4.2, r_ = own(), q = local(own() * 2 - 1, z - own()), n = r_ < 0.3 ? 'shed' : r_ < 0.55 ? 'laundry' : r_ < 0.68 ? 'swing' : null, r = { x: q[0], z: q[2], ry, hw: 1.9, hd: 1.2 }; if (!hits(r) && okAt(q[0], q[2])) { lots.add(r); if (n) bag.put(n, q, ry + (n === 'shed' ? Math.PI : 0)); else trees.push([pick(['broad', 'broad', 'autumn', 'birch']), q[0], q[1] - 0.05, q[2], 0.34 + own() * 0.3]); } }
        last = type; corner = false; s += half * 2; was = s; if (cottage) { s += 1.2 + own() * 2.6; } else s += 0.03;
      }
    }
    function build(e) {
      const p = e.path.at((e.s0 + e.s1) / 2, 0), u = Math.abs((p.x - C.x) * U[0] + (p.z - C.z) * U[1]);
      if (e.main) for (const g of [-side, side]) { /* g = side 是離鐵道較遠的那邊 */
        const c = cells.find(k => g === side ? k.s === e : k.n === e); if (c && c.kind) { if (c.kind === 'hall') terrace(e, g, TALL, 0, s => g === side && Math.abs(s - lerp(e.s0, e.s1, 0.5)) < 26.5); continue; }
        const edgeOfTown = !c && (e.i === 3 || u > 150), types = edgeOfTown ? VILLAS : e.avenue ? TALL : e.shops ? TERRACE : u < 170 ? MIDDLE : e.i === 3 ? VILLAS : MIDDLE; let skip = null; if (c && g === side && c.gate !== undefined) { const m = lerp(e.s0, e.s1, c.gate / c.W + 0.5); skip = s => Math.abs(s - m) < 2.5; } terrace(e, g, types, types === VILLAS ? 3.2 : 0, skip); }
      else for (const g of [-1, 1]) { const c = cells.find(k => k.w === e || k.e === e), mine = cells.find(k => g === -side ? k.w === e : k.e === e); void c; if (mine && mine.kind && mine.kind !== 'hall') continue; terrace(e, g, mine ? MIDDLE : e.stub ? [19, 14, 18, 20] : VILLAS, mine || e.stub ? 0 : 3.2, e.stub ? s => s < 9 : null); }
    }
    /* 街廓中庭：停車、綠地或菜園 */
    function court(c) {
      const x1 = c.W / 2 - 13.5, d0 = 12.2, d1 = c.D - 12.2; if (x1 < 5 || d1 - d0 < 6) return; const mid = (d0 + d1) / 2, k = own();
      if (c.gate !== undefined) {
        drive(c, c.gate, 1.9, d0 + 0.1); slab(c, -x1, x1, d0, d1, 0x7f7b72, SK.gravel, 0.07); const G = c.gate;
        for (let x = -x1 + 1.8; x < x1 - 1.2; x += 2.75) if (own() < 0.62) { const q = c.M(x, d1 - 2.7, 0.08), kc = pickCar(own, true), ry = c.face(x, d1 - 2.7) + (own() < 0.5 ? Math.PI : 0); PARKED.push({ kind: kc.kind, color: kc.color, x: q[0], y: q[1], z: q[2], hd: ry, pitch: 0, spin: own() * 6, steer: 0, brake: 0, parked: true, far: 240 }); }
        for (const x of [-x1 + 0.6, x1 - 0.6]) if (Math.abs(x - G) > 4) { tree(c, x, d0 + 1, ['broad', 'birch', 'autumn'], 0.4); bag.put('hedge', c.M(x, d0 + 2.6), c.face(x, d0) + Math.PI / 2); } lampsAt.push(c.M(G + 3.2, d0 + 0.6, 0.02)); if (own() < 0.7) bag.put('shed', c.M(-x1 + 2, d1 + 0.2), c.face(0, mid)); return;
      }
      /* 住戶共用的花園 */
      slab(c, -x1, x1, mid - 0.7, mid + 0.7, 0xa8977a, SK.gravel, 0.05); for (let i = 0; i < 5; i++) { const x = (own() * 2 - 1) * (x1 - 1), d = pick([mid - 3.2, mid + 3.2]) + (own() - 0.5) * 1.6; if (free(c, x, d)) tree(c, x, d, ['broad', 'broad', 'birch', 'autumn'], 0.46); }
      for (const x of [-x1 * 0.55, x1 * 0.5]) bag.put('seat', c.M(x, mid + 1.3), c.face(x, mid)); for (let i = 0; i < 4; i++) { const x = -x1 + 1.4 + i * 1.5; if (k < 0.6 && free(c, x, mid - 3.4)) { bag.put('veg' + i % 3, c.M(x, mid - 3.4), c.face(x, mid)); const p = c.M(x, mid - 3.4); blockGround(p[0], p[2], c.face(x, mid), 0.7, 1.2); } } if (k > 0.5) { bag.put('swing', c.M(x1 - 2.5, mid - 3), c.face(0, mid)); if (x1 > 9) bag.put('slide', c.M(x1 - 6.4, mid - 3.6), c.face(0, mid)); }
      for (let x = -x1 + 1; x < x1 - 1; x += 1.94) if (own() < 0.8) for (const d of [d0 - 0.4, d1 + 0.4]) if (free(c, x, d)) bag.put('hedge', c.M(x, d), c.face(x, d)); lampsAt.push(c.M(0, mid + 1.2, -0.04));
    }

    /* ---------- 路燈、行道樹與街道家具 ---------- */
    function furnish(e) {
      let n = 0; const o = e.half + 0.72, gate = s => e.gate && Math.abs(s - e.gate[0]) < e.gate[1] + 1.2; if (e.stub) { lampsAt.push(e.full.at((e.s0 + e.s1) / 2, o - 0.05)); return; }
      for (let s = e.s0 + 5.2; s < e.s1 - 4.6; s += 7.6) { n++; for (const g of [-1, 1]) { if (g === side && gate(s)) continue; const q = e.full.at(s, g * o); if ((n + (g > 0 ? 1 : 0)) % (e.main ? 2 : 3) === 0) { lampsAt.push(q); continue; } if (!e.main && n % 2) continue; bag.put('pit', q, e.path.at(s, 0).hd); trees.push([own() < (e.avenue ? 0.05 : 0.2) ? 'autumn' : 'broad', q[0], q[1] - 0.02, q[2], (e.avenue ? 0.66 : 0.52) + own() * 0.18]); } }
      if (e.avenue) { const h = s => e.path.at(s, 0); let k = 0; for (let s = e.s0 + 11; s < e.s1 - 10; s += 8.2) { const p = h(s), y = landY(p.x, p.z) - 0.05; if (k++ % 3 === 2) lampsAt.push([p.x, y, p.z]); else trees.push(['broad', p.x, y - 0.03, p.z, 0.86 + own() * 0.2]); } for (let s = e.s0 + 9.5; s < e.s1 - 9; s += 8.2) { const p = h(s + 4.4 - 1.5), B = grp(listAt(p.x, p.z).solid, p.x, landY(p.x, p.z), p.z, p.hd); B(as(SK.leaf, RB(2.2, 0.14, 2.6, 0.05)), 0x3a2c20); blooms(B, 0, 0.12, 0, 2.0, 2.4, own, k++ % 2 ? [0xc93f56, 0xf0e2d0] : [0xd9a63a, 0x8a6bb0], 150); } }
      for (let i = 0; i < e.len / 26; i++) { const s = lerp(e.s0 + 7, e.s1 - 7, own()), g = pick([-1, 1]), v = ((s - e.s0 - 5.2) % 7.6 + 7.6) % 7.6; if (v < 1.5 || v > 6.1 || g === side && gate(s)) continue; const f = e.path.at(s, 0), k = pick(['bin', 'seat', 'seat', 'bike', 'bike', 'postbox', 'hydrant', 'cabinet', 'advert']); if (k === 'advert' && !e.avenue) continue; bag.put(k, e.full.at(s, g * (e.half + (k === 'cabinet' ? 0.65 : 0.8))), Math.atan2(g * f.tz, -g * f.tx) + Math.PI, 1, k === 'bin' ? 0x34503f : k === 'bike' ? pick([0x9c2f28, 0x2f5c86, 0x3f6d55, 0x24303a]) : undefined); }
      for (let s = e.s0 + 12; s < e.s1 - 8; s += 24) for (const g of [-1, 1]) { const p = e.path.at(s, g * (e.half - 0.2)); bag.put('drain', [p.x, landY(p.x, p.z) + 0.058, p.z], p.hd - Math.PI / 2); }
      /* 橫街口的停車再開、大道的行人標誌 */
      for (const [nd, s, d] of [[e.A, e.s0, 1], [e.B, e.s1, -1]]) { if (!nd || Object.keys(nd.arms).length < 3) continue; const f = e.path.at(s, 0), q = e.full.at(s + d * 4.8, -d * (e.half + 0.42)), ry = f.hd + (d > 0 ? 0 : Math.PI); if (!e.main) signPost(listAt(q[0], q[2]).solid, plates, q, ry, [[SIGN.stop, 0.64]], 2.6); else if (e.avenue || own() < 0.4) signPost(listAt(q[0], q[2]).solid, plates, q, ry, [[SIGN.cross, 0.62]], 2.7); }
      if (e.main && own() < 0.5) signPost(listAt(e.path.at(e.s0, 0).x, e.path.at(e.s0, 0).z).solid, plates, e.full.at(e.s0 + 9.2, e.half + 0.42), e.path.at(e.s0 + 9, 0).hd + Math.PI, [[pick([SIGN.park, SIGN.limit]), 0.6]], 2.6);
      /* 路邊停的車，車頭朝行進方向 */
      for (const [s, g] of e.bays) { if (own() < 0.42 || g === side && gate(s)) continue; const { kind, color } = pickCar(own, own() < 0.86), [za, zb] = CARS[kind].spec.axle, o_ = g * (e.half - 1.18), m = s + (own() - 0.5) * 0.5, Y = q => e.mk.at(m + q * g, o_), F = Y(za), R = Y(zb), M = Y(0); PARKED.push({ kind, color, x: M[0], y: lerp(R[1], F[1], -zb / (za - zb)), z: M[2], hd: Math.atan2(F[0] - R[0], F[2] - R[2]) + (own() - 0.5) * 0.02, pitch: -Math.atan2(F[1] - R[1], za - zb), spin: own() * 6, steer: 0, brake: 0, parked: true, far: 300 }); }
    }
    function walkers() {
      for (const w of [...rows, ...cross]) { const mine = live.filter(e => e.path === w.path && !e.stub).sort((p, q) => p.s0 - q.s0); let i = 0; while (i < mine.length) { let k = i; while (k + 1 < mine.length && mine[k + 1].A === mine[k].B) k++; const a = mine[i].s0 - 1.5, b = mine[k].s1 + 1.5, o = (w.half + w.walk) / 2 + 0.25, S = { at: w.full.at, across: w.full.across, lanes: [-o, o], walk: [a, b], blocks: [], mid: 0 }; for (let q = 0; q < (b - a) / (w.row ? w.i < 2 ? 20 : 34 : 48); q++) addWalker(S, own, lerp(a, b, own())); i = k + 1; } }
    }
    /* ---------- 車流：把街廓分成幾塊，每一塊有一圈車順時針繞，全部靠右，路線不會互相交叉 ---------- */
    function traffic() {
      const grid = new Map(cells.map(c => [c.i + ',' + c.j, c])), used = new Set(), blocks = []; for (const c of cells) { if (used.has(c)) continue; const wide = 1 + Math.floor(own() * 3), tall = 1 + Math.floor(own() * 2); let w = 1, t = 1; const ok = (i, j) => { const k = grid.get(i + ',' + j); return k && !used.has(k); }; while (w < wide && ok(c.i, c.j + w)) w++; if (tall > 1 && Array.from({ length: w }, (_, x) => ok(c.i + 1, c.j + x)).every(Boolean)) t = 2; for (let y = 0; y < t; y++) for (let x = 0; x < w; x++) used.add(grid.get((c.i + y) + ',' + (c.j + x))); blocks.push([c.i, c.i + t, c.j, c.j + w]); }
      const lane = o => o.avenue ? 3.75 : o.row ? 1.55 : 1.8, drive_ = (legs, right) => { /* legs：[街道, 起點路口, 終點路口] */
        const pts = [], n = legs.length; legs.forEach(([o, A, B], k) => { const s = m => o.row ? m.sR : m.sX, w = Math.sign(s(B) - s(A)), reach = m => o.row ? X.walk : m.r.walk, u = s(A) + w * (reach(A) + 0.6), v = s(B) - w * (reach(B) + 0.6), c = Math.max(1, Math.round(Math.abs(v - u) / 6)), l = w * lane(o); for (let i = 0; i <= c; i++) pts.push(o.full.at(lerp(u, v, i / c), l)); const [p, , ] = legs[(k + 1) % n], P0 = o.path.at(v, l), t = p.row ? B.sR : B.sX, w2 = Math.sign((p.row ? legs[(k + 1) % n][2].sR : legs[(k + 1) % n][2].sX) - t), P1 = p.path.at(t + w2 * (p.row ? X.walk + 0.6 : B.r.walk + 0.6), w2 * lane(p)), a1 = o.path.at(v, 0), a2 = p.path.at(t + w2 * 6, 0), d = a1.tx * a2.tz - a1.tz * a2.tx || 1, h = ((P1.x - P0.x) * a2.tz - (P1.z - P0.z) * a2.tx) / d, Q = [P0.x + a1.tx * h, P0.z + a1.tz * h]; for (const e of [0.2, 0.4, 0.6, 0.8]) { const x = (1 - e) ** 2 * P0.x + 2 * e * (1 - e) * Q[0] + e * e * P1.x, z = (1 - e) ** 2 * P0.z + 2 * e * (1 - e) * Q[1] + e * e * P1.z; pts.push([x, landY(x, z) + 0.09, z]); } });
        const road = new Loop(pts), m = Math.max(2, Math.round(road.len / (right ? 58 : 85))); for (let i = 0; i < m; i++) { const { kind, color } = pickCar(own); road.add(kind, (i + own() * 0.6) / m, own, { far: 320, color }); } ROADS.push(road); };
      const ring = ([i0, i1, j0, j1]) => [[rows[i0], nodes[i0][j0], nodes[i0][j1]], [cross[j1], nodes[i0][j1], nodes[i1][j1]], [rows[i1], nodes[i1][j1], nodes[i1][j0]], [cross[j0], nodes[i1][j0], nodes[i0][j0]]], back = legs => legs.map(([o, a, b]) => [o, b, a]).reverse();
      for (const b of blocks) drive_(side > 0 ? ring(b) : back(ring(b)), true);
      /* 外環：反方向繞整個城區 */
      const js = cells.map(c => c.j), j0 = Math.min(...js), j1 = Math.max(...js) + 1, i1 = Math.max(...cells.map(c => c.i)) + 1; if (cells.length && cells.length === (j1 - j0) * i1) drive_(side > 0 ? back(ring([0, i1, j0, j1])) : ring([0, i1, j0, j1]), false);
    }
    /* ---------- 市政廳、公園、停車場、球場、小綠地 ---------- */
    function setLandmarks() {
      LANDMARK = {
        hall(c) {
          const w = 25, y = Math.max(...[-13, 0, 13].map(x => c.M(x, 19.6)[1])), m = c.M(0, 19.6), ry = c.face(0, 19.6), S = listAt(m[0], m[2]).solid; reserve(c, -w, w, 1, 28); townHall(S, wins, lamps, m[0], y + 0.02, m[2], ry); blockGround(m[0], m[2], ry, 14.5, 9); slab(c, -w, w, 0, 11.2, WALK, SK.flag, 0.15, false); for (const s of [-1, 1]) slab(c, s > 0 ? 14.4 : -w, s > 0 ? w : -14.4, 11.2, 28, WALK, SK.flag, 0.12);
          const A = (x, d, h) => c.M(x, d, h || 0.16); for (const e of [-1, 1]) { fountainBasin(S, A(e * 19, 6.2)); bag.put('planter', A(e * 5.4, 1.6), ry); bag.put('planter', A(e * 11.5, 1.6), ry); for (const d of [15, 20.5, 26]) { tree(c, e * 19.6, d, ['broad'], 0.5); bag.put('pit', A(e * 19.6, d), ry); bag.put('seat', A(e * 17.2, d + 2.6), ry + e * -Math.PI / 2); } lampsAt.push(A(e * 4.6, 6.4), A(e * 14, 3.2), A(e * 23.4, 9)); flagPole(S, A(e * 8.4, 5.2), e > 0 ? 0x2f5c86 : 0xa23b30); }
          for (let k = 0; k < 14; k++) standFolk(...A((own() * 2 - 1) * 22, 1.5 + own() * 7), own() * 6.28, own);
        },
        park(c) {
          const x1 = c.W / 2 - 1.2, deep = c.D - 1.2, mid = c.D / 2, L = listAt(c.x, c.z).pave, S = listAt(c.x, c.z).solid; reserve(c, -x1, x1, 1, deep); const Y = (x, d, y) => c.M(x, d, y), O = Y(0, mid), gravel = (f, len, w) => { const qs = range(0, len, 1.8), os = [-w, -w + 0.14, 0, w - 0.14, w], ys = [-0.02, 0.06, 0.08, 0.06, -0.02], P = qs.map(q => os.map((o, i) => { const [x, d] = f(q, o); return c.M(x, d, ys[i]); })), T = qs.map(q => os.map(o => [q, o])); quilt(L, P, T, 0xa8977a, SK.gravel); for (const q of qs) { const [x, d] = f(q, 0), p = c.M(x, d); blockGround(p[0], p[2], c.face(x, d), w, w); } };
          gravel((q, o) => [-c.W / 2 + q, mid + o], c.W, 1.7); gravel((q, o) => [o, q], c.D, 1.7); for (const e of [-1, 1]) for (const v of [-1, 1]) { const len = x1 - 7; gravel((q, o) => { const t = q / len; return [e * (7 + q), mid + v * (mid - 6) * Math.sin(t * Math.PI) + o]; }, len, 1.0); }
          const n = 40, rs = [[5, 0.09, WALK, SK.flag], [6.4, 0.1, 0x938876, SK.sett], [7.8, 0.1, WALK, SK.flag], [8.6, 0.12, KERB, SK.plaster], [8.62, -0.1]], ringP = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 6.28319; return rs.map(([r, y]) => { const x = O[0] + Math.sin(a) * r, z = O[2] + Math.cos(a) * r; return [x, landY(x, z) + y, z]; }); }); rs.slice(0, -1).forEach((r, k) => quilt(L, ringP.map(p => p.slice(k, k + 2)), ringP.map((_, i) => [[i * 1.05, rs[k][0]], [i * 1.05, rs[k + 1][0]]]), r[2], r[3])); fountainHQ(S, O[0], O[1], O[2]); blockGround(O[0], O[2], 0, 8.2, 8.2);
          const bs = Y(-x1 * 0.55, mid - 8.6); bandstand(S, ...bs, c.face(0, mid) + Math.PI); blockGround(bs[0], bs[2], 0, 3.6, 3.6);
          { const px = x1 * 0.55, p = Y(px, mid - 8.4); slab(c, px - 6, px + 6, mid - 12, mid - 5, 0xc2a878, SK.gravel, 0.05); bag.put('swing', Y(px - 3.6, mid - 8.6, 0.05), c.face(px, mid)); bag.put('slide', Y(px + 2.2, mid - 9, 0.05), c.face(px, mid) + 0.4); void p; }
          for (const e of [-1, 1]) for (const t of [0.3, 0.55, 0.82]) { const x = e * x1 * t, d = mid + (t === 0.55 ? -1 : 1) * 2.6, ry = c.face(x, d) + (d < mid ? Math.PI : 0); bag.put('seat', Y(x, d), ry); if (own() < 0.6) person(S, ...Y(x + 0.4, d), ry, own, true); lampsAt.push(Y(x + 2.4, d)); }
          for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.785, x = O[0] + Math.cos(a) * 10.4, z = O[2] + Math.sin(a) * 10.4, F = grp(S, x, landY(x, z), z, 0); F(as(SK.plaster, new THREE.TorusGeometry(1.5, 0.09, 6, 32).rotateX(Math.PI / 2)), KERB, 0, 0.05, 0); F(as(SK.leaf, Cy(1.46, 1.46, 0.1, 28)), 0x3a2c20, 0, 0.03, 0); blooms(F, 0, 0.12, 0, 1.9, 1.9, own, [[0xc93f56, 0xf0e2d0], [0xd9a63a, 0x8a6bb0]][k % 2], 320); blockGround(x, z, 0, 1.4, 1.4); }
          for (let x = -x1; x <= x1; x += 1.94) { if (Math.abs(x) < 3) continue; for (const d of [0.5, c.D - 0.5]) bag.put('hedge', Y(x, d), c.face(x, d)); } for (let d = 1.6; d < deep; d += 1.94) if (Math.abs(d - mid) > 2.8) for (const e of [-1, 1]) bag.put('hedge', Y(e * (x1 + 0.6), d), c.face(0, d) + Math.PI / 2);
          const spots = []; for (let k = 0; k < 400 && spots.length < c.W * 0.42; k++) { const x = (own() * 2 - 1) * (x1 - 2), d = lerp(2.6, deep - 1.4, own()), p = Y(x, d); if (Math.hypot(p[0] - O[0], p[2] - O[2]) < 13 || [[1.7, 0], [-1.7, 0], [0, 1.7], [0, -1.7]].some(([a, b]) => townSpot(p[0] + a, p[2] + b)) || Math.hypot(p[0] - bs[0], p[2] - bs[2]) < 7 || spots.some(q => Math.hypot(q[0] - p[0], q[1] - p[2]) < 6.2)) continue; spots.push([p[0], p[2]]); trees.push([pick(['broad', 'broad', 'broad', 'autumn', 'birch']), p[0], groundY(p[0], p[2]) - 0.05, p[2], 0.6 + own() * 0.42]); }
          for (let k = 0; k < 14; k++) standFolk(...Y((own() * 2 - 1) * (x1 - 3), mid + (own() - 0.5) * 2.4, 0.08), own() * 6.28, own);
        },
        lot(c) {
          const x1 = c.W / 2 - 2.4, d1 = c.D - 2.4; reserve(c, -x1, x1, 1, d1); drive(c, 0, 3.0, 2.4); slab(c, -x1, x1, 2.4, d1, TAR, SK.road, 0.06); const F = flat(c, 0.075), half = (d1 + 2.4) / 2, rows_ = [2.7, half - 5.1, half + 0.1, d1 - 5.3];
          rows_.forEach((d, r) => { for (let x = -x1 + 1.6; x + 2.6 < x1 - 1; x += 2.6) { if (r === 0 && x > -5.6 && x < 3.4) continue; mark(paint, F, x - 0.05, x + 0.05, d, d + 5, LINE_W); mark(paint, F, x + 2.55, x + 2.65, d, d + 5, LINE_W); if (own() < 0.36) continue; const p = c.M(x + 1.3, d + 2.5 + (own() - 0.5) * 0.4, 0.065), k = pickCar(own, true); PARKED.push({ kind: k.kind, color: k.color, x: p[0], y: p[1], z: p[2], hd: c.face(x, d) + (own() < 0.7 === r % 2 > 0 ? 0 : Math.PI), pitch: 0, spin: own() * 6, steer: 0, brake: 0, parked: true, far: 300 }); } });
          for (let x = -x1; x <= x1; x += 1.94) for (const d of [1.3, c.D - 1.2]) if (d > 2 || Math.abs(x) > 4.4) bag.put('hedge', c.M(x, d), c.face(x, d)); for (let d = 3; d < d1; d += 1.94) for (const e of [-1, 1]) bag.put('hedge', c.M(e * (x1 + 1.2), d), c.face(0, d) + Math.PI / 2);
          for (const e of [-1, 1]) for (const d of [4, 12, 21, 30]) if (d < d1 - 1) tree(c, e * (x1 + 1.2), d, ['broad', 'broad', 'birch'], 0.46); for (const x of [-x1 * 0.5, x1 * 0.5]) lampsAt.push(c.M(x, half - 0.05, 0.06)); signPost(listAt(c.x, c.z).solid, plates, c.M(4.2, 1.6, 0.05), c.face(4, 1), [[SIGN.park, 0.72]], 3.0);
        },
        sport(c) {
          const x1 = c.W / 2 - 2, mid = c.D / 2, S = listAt(c.x, c.z).solid, h = Math.min(9.2, mid - 4.5); reserve(c, -x1, x1, 1, c.D - 1); const n = Math.max(1, Math.floor(2 * x1 / 21)), F = flat(c, 0.09);
          for (let k = 0; k < n; k++) { const X0 = (k - (n - 1) / 2) * 20.5, ball = k % 2 === 1, d0 = mid - h, d1 = mid + h, w = 8.6; slab(c, X0 - w, X0 + w, d0, d1, ball ? 0x8a4a3a : 0x3f6f58, SK.paint, 0.07); if (ball) slab(c, X0 - 5.4, X0 + 5.4, d0 + 1.2, d1 - 1.2, 0x3b5f86, SK.paint, 0.08, false);
            const u = ball ? 5.4 : 4.6, v = h - 1.2, ln = (a, b, e, f) => mark(paint, F, X0 + a, X0 + b, mid + e, mid + f, LINE_W); for (const s of [-1, 1]) { ln(s * u - 0.04, s * u + 0.04, -v, v); ln(-u, u, s * v - 0.04, s * v + 0.04); if (ball) { for (const q of [-1.8, 1.8]) ln(q - 0.04, q + 0.04, s > 0 ? v - 4.6 : -v, s > 0 ? v : -v + 4.6); ln(-1.8, 1.8, s * (v - 4.6) - 0.04, s * (v - 4.6) + 0.04); bag.put('goal', c.M(X0, mid + s * (v + 0.35), 0.07), c.face(X0, mid) + (s > 0 ? 0 : Math.PI)); } else { ln(-u, u, s * v * 0.54 - 0.04, s * v * 0.54 + 0.04); ln(s * 3.6 - 0.04, s * 3.6 + 0.04, -v, v); } } ln(ball ? -u : -0.04, ball ? u : 0.04, ball ? -0.04 : -v * 0.54, ball ? 0.04 : v * 0.54);
            if (!ball) { const p = c.M(X0, mid, 0.07), N = grp(S, ...p, c.face(X0, mid)); for (const s of [-1, 1]) N(as(SK.iron, Cy(0.05, 0.05, 1.1, 10)), 0x2f4a3f, s * 5.3, 0.55, 0); N(as(SK.paint, Bx(10.6, 0.07, 0.03)), 0xe9e6dc, 0, 1.0, 0); for (let i = 0; i < 9; i++) N(as(SK.iron, Bx(10.6, 0.008, 0.008)), 0x2a2f2c, 0, 0.1 + i * 0.1, 0); for (let i = 0; i < 52; i++) N(as(SK.iron, Bx(0.008, 0.9, 0.008)), 0x2a2f2c, -5.2 + i * 0.204, 0.5, 0); }
            for (let x = -w + 1.5; x < w; x += 3) for (const d of [d0 - 0.4, d1 + 0.4]) if (Math.abs(x) > 1.6 || d > mid) bag.put('mesh', c.M(X0 + x, d, 0.02), c.face(X0 + x, d)); for (let d = d0 + 1.1; d < d1; d += 3) for (const s of [-1, 1]) bag.put('mesh', c.M(X0 + s * (w + 0.4), d, 0.02), c.face(X0, d) + Math.PI / 2); for (let i = 0; i < 4; i++) standFolk(...c.M(X0 + (own() * 2 - 1) * 5, mid + (own() * 2 - 1) * v * 0.8, 0.08), own() * 6.28, own); lampsAt.push(c.M(X0 + w + 1.6, d0 - 1.6)); bag.put('seat', c.M(X0, d0 - 1.6), c.face(X0, d0)); }
          for (let x = -x1; x < x1; x += 7) for (const d of [1.6, c.D - 1.6]) if (free(c, x, d)) tree(c, x, d, ['broad', 'birch', 'broad', 'autumn'], 0.5); for (let x = -x1; x <= x1; x += 1.94) if (Math.abs(x) > 3) bag.put('hedge', c.M(x, 0.5), c.face(x, 0.5));
        },
        green(c) {
          const x1 = c.W / 2 - 1, D = c.D; reserve(c, -x1, x1, 1, D - 1); for (const e of [-1, 1]) { const n = range(0, 1, 0.06), L = listAt(c.x, c.z).pave, P = n.map(t => [-1.2, 1.2].map(o => { const x = e * lerp(-x1 - 1, x1 + 1, t) + o * 0.55, d = lerp(0, D, t) + o * -e * 0.8; return c.M(x, clamp(d, 0, D), 0.05); })); quilt(L, P, n.map(t => [-1.2, 1.2].map(o => [t * c.W, o])), 0xa8977a, SK.gravel); for (const t of range(0, 1, 0.03)) { const p = c.M(e * lerp(-x1, x1, t), lerp(0, D, t)); blockGround(p[0], p[2], 0, 1.4, 1.4); } }
          slab(c, -4.5, 4.5, D / 2 - 4.5, D / 2 + 4.5, WALK, SK.flag, 0.07); const S = listAt(c.x, c.z).solid; monument(S, c.M(0, D / 2, 0.08), c.face(0, D / 2)); for (const e of [-1, 1]) { bag.put('seat', c.M(e * 3.7, D / 2, 0.08), c.face(0, D / 2) - e * Math.PI / 2 + Math.PI * 0); lampsAt.push(c.M(e * 3.9, D / 2 - 3.9, 0.05)); }
          bag.put('swing', c.M(-x1 * 0.05, D - 6), c.face(0, D)); bag.put('slide', c.M(5.6, D - 6), c.face(0, D)); for (let k = 0, m = 0; k < 200 && m < 20; k++) { const x = (own() * 2 - 1) * (x1 - 1.5), d = lerp(2, D - 2, own()), p = c.M(x, d); if (townSpot(p[0], p[2]) || townSpot(p[0] + 1.6, p[2]) || townSpot(p[0], p[2] + 1.6) || Math.hypot(x, d - D + 6) < 5) continue; blockGround(p[0], p[2], 0, 2.4, 2.4); m++; tree(c, x, d, ['broad', 'broad', 'autumn', 'birch'], 0.6); }
          for (let x = -x1; x <= x1; x += 1.94) for (const d of [0.5, D - 0.5]) if (Math.abs(Math.abs(x) - x1) > 3) bag.put('hedge', c.M(x, d), c.face(x, d)); for (let k = 0; k < 5; k++) standFolk(...c.M((own() * 2 - 1) * 4, D / 2 + (own() * 2 - 1) * 4, 0.08), own() * 6.28, own);
        }
      };
    }
  }
  /* 路燈：柱子、燈泡與光暈 */
  const bulbs = lampsAt.map(p => { bag.put('lamp', [p[0], p[1] - 0.03, p[2]], own() * 6); pools.push({ x: p[0], z: p[2], r: 4.6, y: (x, z) => landY(x, z) + 0.235 }); dummy.position.set(p[0], p[1] - 0.03, p[2]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); return [dummy.matrix.clone(), 0xffffff]; });
  flushIM(bulbs, LAMP_BULB, lampMat, false); lightPools(pools);
  if (lampsAt.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([].concat(...lampsAt.map(p => [p[0], p[1] + 4.12, p[2]])), 3)); world.add(new THREE.Points(g, haloMat)); }
  for (const [kind, x, y, z, s] of trees) townTrees.push({ kind, at: [x, y, z, s, own()] });
  meshOf(paint, paintMat, null, false); plates.flush(); bag.flush(170);
}

/* 廣場上的小水池 */
function fountainBasin(list, p) {
  const F = grp(list, p[0], p[1], p[2], 0); F(as(SK.stone, lathe([[2.3, 0], [2.3, 0.42], [2.36, 0.46], [2.36, 0.54], [2.0, 0.54], [2.0, 0.1], [0, 0.1]], 36)), 0xb0a898); F(as(SK.stone, lathe([[0.5, 0.1], [0.5, 0.4], [0.24, 0.55], [0.2, 1.3], [0.7, 1.5], [0.74, 1.58], [0.62, 1.58], [0.1, 1.5], [0.09, 1.9], [0.16, 2.0], [0, 2.12]], 24)), 0xc2b9a6); const m = new THREE.Mesh(new THREE.CircleGeometry(2.02, 32).rotateX(-Math.PI / 2), pondMat); m.position.set(p[0], p[1] + 0.4, p[2]); m.receiveShadow = true; world.add(m);
}
/* 小綠地中央的紀念柱 */
function monument(list, p, ry) {
  const F = grp(list, p[0], p[1], p[2], ry); for (const [w, h, y, c] of [[2.6, 0.24, 0.12, 0xa8a094], [2.0, 0.24, 0.36, 0xa8a094], [1.3, 1.3, 1.13, 0xc2b9a6], [1.5, 0.16, 1.84, 0xd3c8b0]]) F(as(SK.stone, RB(w, h, w, 0.03)), c, 0, y, 0); F(as(SK.stone, lathe([[0.42, 0], [0.42, 0.12], [0.33, 0.2], [0.29, 3.6], [0.38, 3.72], [0.46, 3.9], [0.46, 4.0], [0, 4.0]], 24)), 0xd3c8b0, 0, 1.92, 0); F(as(SK.iron, Sp(0.34, 24, 16)), 0x66807a, 0, 6.24, 0); F(as(SK.iron, limb([0, 6.5, 0], [0, 7.2, 0], 0.05, 0.01, 8)), 0xb98f3c); F(as(SK.paint, RB(0.8, 0.5, 0.02, 0.005)), 0x8a6a34, 0, 1.2, 0.66);
}

/* 旗桿 */
function flagPole(list, p, col) {
  const F = grp(list, p[0], p[1], p[2], own_(p)); F(as(SK.stone, lathe([[0.42, 0], [0.42, 0.18], [0.3, 0.3], [0.12, 0.34], [0, 0.34]], 20)), 0x9a948a); F(as(SK.iron, limb([0, 0.3, 0], [0, 8.2, 0], 0.055, 0.03, 10)), 0xd9d5c8); F(as(SK.iron, Sp(0.085, 12, 8)), 0xb98f3c, 0, 8.26, 0);
  const g = new THREE.PlaneGeometry(1.7, 1.05, 14, 5), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) + 0.85; q.setXYZ(i, u * 0.95 + 0.03, q.getY(i) - u * 0.1, Math.sin(u * 4.6 + q.getY(i)) * 0.12 * u); } g.computeVertexNormals(); const b = g.clone(); b.index = b.index.clone(); b.index.array.reverse(); b.computeVertexNormals(); for (const f of [g, b]) F(as(SK.paint, f), col, 0, 7.5, 0);
}
const own_ = p => (p[0] * 0.37 + p[2] * 0.21) % 0.6;

/* 市政廳：石造的兩層樓，中間凸出、上面有鐘樓。正面朝 +z，寬 26、深 12 公尺 */
function townHall(list, wins, lamps, x, y, z, ry) {
  const st = 0xd3c8b0, dr = 0xb9ad96, trim = 0xe6e0d2, slate = 0x47565a, copper = 0x66807a, A = skinOf(grp(list, x, y, z, ry), { [st]: SK.stone, [dr]: SK.plaster, [slate]: SK.tile, [copper]: SK.iron }, SK.paint), W = glazed(grp(wins, x, y, z, ry)), D = (k, g, c, ...a) => A(as(k, g), c, ...a), y0 = 0.7, y1 = 9.9;
  D(SK.stone, RB(26.5, 1.9, 12.5, 0.05), 0x8d877b, 0, -0.2, 0); D(SK.stone, RB(8.5, 1.9, 2.4, 0.05), 0x8d877b, 0, -0.2, 6.4);
  const wall = (X, Z, a, w, xs) => { const G = turned(A, X, 0, Z, a), g = turned(W, X, 0, Z, a), low = xs.map(u => ({ x: u, y: 1.55, w: 1.45, h: 2.75, rise: 0.72, rows: 3 })), up = xs.map(u => ({ x: u, y: 5.95, w: 1.35, h: 2.7, rows: 4 }));
    wallWith(G, g, w, y0, y1, [...low, ...up], st, SK.stone); for (const o of low) sash(G, g, o, trim, dr); for (const o of up) { sash(G, g, o, trim, dr, true); D_(G, SK.plaster, RB(1.0, 0.5, 0.06, 0.015), dr, o.x, 5.35, 0.02); } return G; };
  const D_ = (G, k, g, c, ...a) => G(as(k, g), c, ...a);
  for (const s of [-1, 1]) { wall(s * 8.45, 6, 0, 9.1, [-2.95, 0, 2.95]); wall(s * 13, 0, s * Math.PI / 2, 12, [-3.8, 0, 3.8]); }
  wall(0, -6, Math.PI, 26, [-10.6, -7.6, -4.6, -1.5, 1.5, 4.6, 7.6, 10.6]);
  /* 中央：拱門、二樓的長窗與山花 */
  { const G = turned(A, 0, 0, 7.2, 0), g = turned(W, 0, 0, 7.2, 0), door = { x: 0, y: 0.75, w: 2.3, h: 3.9, rise: 1.15 }, low = [-2.65, 2.65].map(u => ({ x: u, y: 1.55, w: 1.2, h: 2.65, rise: 0.6, rows: 3 })), up = [-2.4, 0, 2.4].map(u => ({ x: u, y: 5.9, w: 1.45, h: 3.6, rise: 0.72, rows: 4 }));
    wallWith(G, g, 8, y0, 11.4, [door, ...low, ...up], st, SK.stone); doubleDoor(G, g, door, trim, 0x2f4a3f, dr); for (const o of [...low, ...up]) sash(G, g, o, trim, dr); for (const s of [-1, 1]) lantern(G, g, s * 1.62, 2.7, 0.02);
    for (const s of [-1, 1]) D(SK.stone, Bx(0.34, 10.7, 1.3), st, s * 3.83, 6.05, 6.5); D(SK.stone, Bx(7.98, 1.6, 5), st, 0, 10.6, 4.5); balcony(A, 0, 5.4, 7.2, 7.2, 0.95);
    D(SK.plaster, RB(8.6, 0.34, 1.0, 0.04), trim, 0, 11.5, 7.0); D(SK.stone, plate([[-4.1, 0], [4.1, 0], [0, 1.95]], [], 4.9), st, 0, 11.62, 4.72); const a = Math.atan2(1.95, 4.1), L = Math.hypot(4.1, 1.95) + 0.35; for (const s of [-1, 1]) { D(SK.plaster, RB(L, 0.26, 0.5, 0.04), trim, s * 2.05, 12.72, 7.2, 0, 0, -s * a); D(SK.tile, Bx(L, 0.12, 5.1), slate, s * 2.05, 12.86, 4.7, 0, 0, -s * a); }
    D(SK.plaster, lathe([[0.62, -0.05], [0.68, 0.02], [0.6, 0.09], [0.5, 0.05], [0, 0.03]], 28).rotateX(Math.PI / 2), trim, 0, 12.3, 7.2); }
  for (let i = 0; i < 5; i++) D(SK.stone, RB(5.2 + (4 - i) * 0.34, 0.17, 0.42, 0.02), 0xa8a094, 0, 0.67 - (4 - i) * 0.165 + 0.0, 7.75 + (4 - i) * 0.36); for (const s of [-1, 1]) D(SK.stone, RB(0.5, 0.95, 2.2, 0.04), 0xb0a898, s * 3.75, 0.35, 8.3);
  /* 壁柱、腰線、簷口 */
  for (const X of [-12.8, -4.15, 4.15, 12.8]) for (const [w, h, Y] of [[0.72, 9.2, 5.3], [0.92, 0.3, 9.7], [0.92, 0.4, 0.95]]) D(SK.plaster, RB(w, h, 0.26, 0.03), dr, X, Y, 6.08);
  for (const [w, h, d, Y] of [[26.35, 0.3, 12.35, 5.15], [26.4, 0.36, 12.4, 9.95], [27.1, 0.24, 13.1, 10.25]]) { for (const s of [-1, 1]) { D(SK.plaster, RB(w, h, 0.5, 0.03), trim, 0, Y, s * (d / 2 - 0.2)); D(SK.plaster, RB(0.5, h, d - 0.9, 0.03), trim, s * (w / 2 - 0.2), Y, 0); } } for (let i = 0; i < 44; i++) if (Math.abs(-12.7 + i * 0.59) > 4.3) D(SK.plaster, RB(0.24, 0.24, 0.34, 0.02), trim, -12.7 + i * 0.59, 10.02, 6.42);
  roofOn(A, 'x', 7.55, 26.8, 0.36, slate, 0, 10.35, 0, st, 0.3); for (const [X, Z] of [[-9, 2.4], [9, 2.4], [-9, -2.4], [9, -2.4]]) { D(SK.brick, RB(1.3, 3.4, 0.8, 0.03), 0x8a5a48, X, 13.1, Z); D(SK.plaster, RB(1.5, 0.2, 1.0, 0.03), dr, X, 14.8, Z); for (const e of [-0.36, 0, 0.36]) D(SK.plaster, lathe([[0.13, 0], [0.14, 0.05], [0.1, 0.42], [0.12, 0.46], [0.08, 0.46]], 12), 0xa8603f, X + e, 14.9, Z); }
  /* 鐘樓 */
  const tz = 1.2, face = k => { const a = k * Math.PI / 2; return [turned(A, Math.sin(a) * 2.8, 0, tz + Math.cos(a) * 2.8, a), turned(W, Math.sin(a) * 2.8, 0, tz + Math.cos(a) * 2.8, a), a]; }; D(SK.stone, Bx(5.59, 9.6, 5.59), st, 0, 15.6, tz);
  for (const s of [-1, 1]) for (const e of [-1, 1]) { D(SK.plaster, RB(0.7, 9.6, 0.7, 0.04), dr, s * 2.62, 15.6, tz + e * 2.62); D(SK.plaster, lathe([[0.42, 0], [0.42, 0.2], [0.2, 0.3], [0.26, 0.55], [0.06, 1.3], [0, 1.35]], 4), dr, s * 2.75, 25.5, tz + e * 2.75, 0, Math.PI / 4, 0); }
  for (let k = 0; k < 4; k++) {
    const [G, g, a] = face(k); g(Bx(0.9, 2.0, 0.05), 0, 0, 14.6, 0.05); for (const s of [-1, 1]) D_(G, SK.plaster, RB(0.16, 2.2, 0.16, 0.02), trim, s * 0.52, 14.6, 0.05); for (const v of [13.5, 15.7]) D_(G, SK.plaster, RB(1.3, 0.16, 0.24, 0.02), trim, 0, v, 0.07);
    D_(G, SK.plaster, lathe([[1.36, -0.06], [1.62, -0.02], [1.66, 0.12], [1.5, 0.22], [1.38, 0.16], [1.36, 0.02]], 48).rotateX(Math.PI / 2), trim, 0, 18.1, 0.02); const m = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48), clockMat); m.position.set(x, y + 18.1, z); m.rotation.y = ry; m.translateZ(tz); m.rotateY(a); m.translateZ(2.88); world.add(m);
    D_(G, SK.plaster, RB(6.3, 0.3, 0.6, 0.04), trim, 0, 20.35, 0.06); D_(G, SK.plaster, RB(6.6, 0.18, 0.8, 0.03), trim, 0, 20.6, 0.06);
    wallWith(G, g, 5.6, 20.7, 25.2, [{ x: 0, y: 21.3, w: 2.3, h: 3.2, rise: 1.15 }], st, SK.stone); archStones(G, 0, 21.3, 2.3, 3.2, 1.15, dr); for (let i = 0; i < 9; i++) D_(G, SK.wood, RB(2.2, 0.2, 0.04, 0.01), 0x5a5248, 0, 21.55 + i * 0.32, -0.24, 0.6);
    D_(G, SK.plaster, RB(6.2, 0.26, 0.6, 0.04), trim, 0, 25.32, 0.04);
  }
  D(SK.plaster, RB(6.0, 0.16, 6.0, 0.03), trim, 0, 25.5, tz); D(SK.tile, Co(3.75, 2.6, 4), copper, 0, 26.85, tz, 0, Math.PI / 4, 0); D(SK.tile, Co(1.95, 7.2, 4), copper, 0, 31.2, tz, 0, Math.PI / 4, 0); D(SK.iron, limb([0, 34.4, tz], [0, 37.0, tz], 0.07, 0.03, 8), 0xb98f3c); D(SK.iron, Sp(0.24, 16, 10), 0xb98f3c, 0, 35.2, tz); D(SK.iron, plate([[-0.7, -0.05], [0.4, -0.05], [0.4, -0.2], [0.8, 0], [0.4, 0.2], [0.4, 0.05], [-0.7, 0.05]], [], 0.03), 0xb98f3c, 0, 36.3, tz);
}
/* 公園的音樂亭 */
function bandstand(list, x, y, z, ry) {
  const A = grp(list, x, y, z, ry), D = (k, g, c, ...a) => A(as(k, g), c, ...a), n = 8, R = 2.75, at = (i, r) => [Math.sin(i / n * 6.2832) * r, Math.cos(i / n * 6.2832) * r], ir = 0x2f4f45, white = 0xe2ddcf;
  D(SK.stone, Cy(3.1, 3.2, 0.8, n), 0x9a948a, 0, 0.3, 0, 0, Math.PI / n, 0); D(SK.wood, Cy(3.0, 3.0, 0.08, n), 0x8a6a48, 0, 0.73, 0, 0, Math.PI / n, 0); for (let i = 0; i < 3; i++) D(SK.stone, RB(1.7, 0.22, 0.34, 0.02), 0xa8a094, 0, 0.6 - i * 0.24, 3.1 + i * 0.32);
  for (let i = 0; i < n; i++) { const [a, b] = at(i + 0.5, R), [c, d] = at(i + 1.5, R); D(SK.iron, lathe([[0.11, 0], [0.11, 0.1], [0.055, 0.2], [0.045, 2.5], [0.09, 2.62], [0.05, 2.7], [0.05, 2.8]], 14), ir, a, 0.75, b); D(SK.paint, limb([a, 3.5, b], [c, 3.5, d], 0.07, 0.07, 6), white);
    for (let k = 1; k < 6; k++) { const t = k / 6, u = lerp(a, c, t), v = lerp(b, d, t); D(SK.iron, limb([u, 3.45, v], [u, 3.45 - 0.42 * Math.abs(t - 0.5) * 2 - 0.05, v], 0.012, 0.012, 5), ir); } for (const [p, q] of [[[a, 3.0, b], [lerp(a, c, 0.2), 3.44, lerp(b, d, 0.2)]], [[c, 3.0, d], [lerp(c, a, 0.2), 3.44, lerp(d, b, 0.2)]]]) D(SK.iron, limb(p, q, 0.018, 0.018, 6), ir);
    if (i === n - 1) continue; for (const h of [0.9, 1.6]) D(SK.iron, limb([a, h, b], [c, h, d], 0.022, 0.022, 6), ir); for (let k = 1; k < 12; k++) { const t = k / 12; D(SK.iron, limb([lerp(a, c, t), 0.9, lerp(b, d, t)], [lerp(a, c, t), 1.6, lerp(b, d, t)], 0.009, 0.009, 4), ir); } }
  D(SK.paint, Cy(3.35, 3.35, 0.16, n), white, 0, 3.62, 0, 0, Math.PI / n, 0); D(SK.tile, lathe([[3.42, 0], [3.4, 0.08], [2.5, 0.5], [1.5, 0.95], [0.8, 1.5], [0.7, 1.55]], n), 0x5e7f72, 0, 3.7, 0, 0, Math.PI / n, 0); D(SK.paint, Cy(0.66, 0.66, 0.5, n), white, 0, 5.4, 0, 0, Math.PI / n, 0); D(SK.tile, lathe([[0.86, 0], [0.84, 0.05], [0.4, 0.5], [0.08, 0.95], [0, 1.0]], n), 0x5e7f72, 0, 5.65, 0, 0, Math.PI / n, 0); D(SK.iron, limb([0, 6.6, 0], [0, 7.3, 0], 0.03, 0.012, 8), 0xb98f3c); D(SK.iron, Sp(0.09, 12, 8), 0xb98f3c, 0, 6.8, 0);
}
