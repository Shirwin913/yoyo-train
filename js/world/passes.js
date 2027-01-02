/* 山路：城堡、山城和西部小鎮到市區的路。會挖開山壁、砌石牆、繞髮夾彎，再高的山也爬得上去。
   先規劃路線（findPass、planPass），全部規劃好再一次挖開山壁（carvePasses），最後鋪路面、砌石牆、立路燈（pavePasses） */
'use strict';

/* half 是路面的一半寬；near 是依位置分格的取樣點 [x, z, 山壁能到的高度, 半寬, …]；forks 是接在別條路中間的圓環 */
const PASS = { half: 4.7, cell: 16, reach: 22, list: [], forks: [], homes: [], near: new Map() };
/* homes 是城外的房子 [x, y, z]，路要繞開它們 */
const byHome = (x, z, m) => PASS.homes.some(p => Math.abs(p[0] - x) < m && Math.hypot(p[0] - x, p[2] - z) < m);
function resetPasses() { PASS.list.length = PASS.forks.length = PASS.homes.length = 0; PASS.near.clear(); }
const passKey = (i, j) => (i + 500) * 1000 + j + 500, passNear = (x, z) => PASS.near.get(passKey(Math.floor(x / PASS.cell), Math.floor(z / PASS.cell)));
/* 山壁挖開以後，地面最高能到哪裡：路面旁邊一小段平的，再往兩旁以陡坡升上去 */
function passCut(x, z) {
  const l = passNear(x, z); let y = 1e9; if (l) for (let i = 0; i < l.length; i += 4) y = Math.min(y, l[i + 2] + Math.max(0, Math.hypot(l[i] - x, l[i + 1] - z) - l[i + 3]) * 1.5); return y;
}
function passGap(x, z) { const l = passNear(x, z); let d = 1e9; if (l) for (let i = 0; i < l.length; i += 4) d = Math.min(d, Math.hypot(l[i] - x, l[i + 1] - z) - l[i + 3]); return d; }
function markCut(x, z, y, w) { const C = PASS.cell, R = PASS.reach + 2; for (let i = Math.floor((x - R) / C); i <= Math.floor((x + R) / C); i++) for (let j = Math.floor((z - R) / C); j <= Math.floor((z + R) / C); j++) { const k = passKey(i, j); (PASS.near.get(k) || PASS.near.set(k, []).get(k)).push(x, z, y - 0.4, w); } }

/* ---------- 找路線 ---------- */
/* 走到每一格時記住方向和路面的高度，所以會自己繞出髮夾彎，也知道哪裡要挖、哪裡要墊高。
   starts、goals 是 [{p: [x, z], d: 前進的方向, y: 路面高度, c: 額外的代價}]，steep 是能爬的坡度，
   sore 是上次兩段路擠在一起的地方，memo 記住同一段路上次看過的地面，換個坡度再找就不必重看 */
const PASS_TURN = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], PASS_BINS = 19;
/* 代價最小的先拿出來。pop() 之後 cost 和 item 是剛拿出來的那一個 */
class Queue {
  constructor() { this.n = 0; this.cost = 0; this.item = 0; this.F = new Float64Array(4096); this.S = new Int32Array(4096); }
  push(f, s) {
    if (this.n === this.F.length) { const F = new Float64Array(this.n * 2), S = new Int32Array(this.n * 2); F.set(this.F); S.set(this.S); this.F = F; this.S = S; }
    const { F, S } = this; let i = this.n++; while (i > 0) { const p = (i - 1) >> 1; if (F[p] <= f) break; F[i] = F[p]; S[i] = S[p]; i = p; } F[i] = f; S[i] = s;
  }
  pop() {
    const { F, S } = this, n = --this.n, f = F[n], s = S[n]; this.cost = F[0]; this.item = S[0]; if (!n) return;
    let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i, v = f; if (a < n && F[a] < v) { m = a; v = F[a]; } if (b < n && F[b] < v) m = b; if (m === i) break; F[i] = F[m]; S[i] = S[m]; i = m; } F[i] = f; S[i] = s;
  }
}
function findPass(starts, goals, steep, most, sore, memo) {
  if (!starts.length || !goals.length) return null; const C = WAY.cell, side = (e, f) => [...starts, ...goals].reduce((a, s) => f(a, s.p[e]), starts[0].p[e]), x0 = side(0, Math.min) - 230, z0 = side(1, Math.min) - 230, W = Math.ceil((side(0, Math.max) + 230 - x0) / C), H = Math.ceil((side(1, Math.max) + 230 - z0) / C), S = W * H * 8 * PASS_BINS;
  const best = new Float32Array(S).fill(1e9), from = new Int32Array(S), lift = new Float32Array(S), heap = new Queue(), aim = new Map(), seen = memo.sore === sore.length;
  if (!seen) { Object.assign(memo, { sore: sore.length, g: new Float32Array(W * H), c: new Float32Array(W * H).fill(-1), left: new Float64Array(W * H).fill(Infinity), home: new Uint8Array(W * H) }); for (const p of PASS.homes) { const i = (p[0] - x0) / C - 0.5, j = (p[2] - z0) / C - 0.5, r = 13 / C; for (let v = Math.max(0, Math.ceil(j - r)); v <= Math.min(H - 1, j + r); v++) for (let u = Math.max(0, Math.ceil(i - r)); u <= Math.min(W - 1, i + r); u++) if (Math.hypot(u - i, v - j) < r) memo.home[v * W + u] = 1; } }
  const { g, c, left, home } = memo;
  const xz = k => [x0 + (k % W + 0.5) * C, z0 + (Math.floor(k / W) + 0.5) * C], cellAt = ([x, z]) => Math.floor((z - z0) / C) * W + Math.floor((x - x0) / C);
  const look = k => { if (c[k] >= 0) return c[k]; if (home[k]) return c[k] = 0; const [x, z] = xz(k), y = g[k] = groundY(x, z), q = groundCell(x, z), s = groundSteep(x, z); return c[k] = q >= 0 && Math.hypot(x, z) < 1870 && !GROUND.cut[q] && GROUND.riv[q] < 0.5 && y > waterY + 2 && s < 0.85 && (trackDist(x, z) > 28 || overTunnel(x, z, y)) && !onRoad(x, z, 9) && !onWest(x, z, 7) && !onStation(x, z, 8) && !crowded(x, z, 8) ? 1 + s * 3 + Math.max(0, s - 0.4) * 9 + sore.reduce((a, p) => a + 2.5 * smooth(42, 14, Math.hypot(p[0] - x, p[1] - z)), 0) : 0; };
  const enter = (k, dir, y, v, prev) => { const gap = y - g[k]; if (Math.abs(gap) > 13.4) return; const s = (k * 8 + dir) * PASS_BINS + Math.round(gap / 1.5) + 9; if (v < best[s] - 1e-3) { best[s] = v; from[s] = prev; lift[s] = y; heap.push(v + left[k], s); } };
  const along = (dir, d) => (PASS_TURN[dir][0] * d[0] + PASS_TURN[dir][1] * d[1]) / Math.hypot(...PASS_TURN[dir]), first = new Map();
  for (const s of [...starts, ...goals]) { const k = cellAt(s.p); if (!look(k)) { c[k] = 1.5; g[k] = groundY(...xz(k)); } } /* 兩端的位置已經檢查過 */
  for (const s of goals) { const k = cellAt(s.p); (aim.get(k) || aim.set(k, []).get(k)).push(s); }
  /* 先不管方向和高低，從終點往回算每一格至少還要多少代價；真正找的時候照著它走，走不通也馬上知道 */
  if (!seen) for (const [k, l] of aim) heap.push(left[k] = Math.min(...l.map(q => q.c)), k);
  while (heap.n) {
    heap.pop(); const d = heap.cost, k = heap.item; if (d > left[k]) continue; const i = k % W, j = Math.floor(k / W);
    for (const [a, e] of PASS_TURN) { const u = i + a, v = j + e, m = v * W + u; if (u < 0 || v < 0 || u >= W || v >= H || !look(m) || a && e && (!look(j * W + u) || !look(v * W + i))) continue; const n = d + C * (a && e ? Math.SQRT2 : 1) * (c[k] + c[m]) / 2; if (n < left[m] && n < most) heap.push(left[m] = n, m); }
  }
  for (const s of starts) { const k = cellAt(s.p); if (left[k] === Infinity) continue; first.set(k, s); for (let dir = 0; dir < 8; dir++) if (along(dir, s.d) > 0.75) enter(k, dir, s.y, s.c || 0, -1); }
  let win = null, end = -1, limit = most;
  while (heap.n) {
    heap.pop(); const f = heap.cost, s = heap.item; if (f >= limit) break; const b = Math.floor(s / PASS_BINS), k = b >> 3, dir = b & 7, y = lift[s], d = best[s]; if (f > d + left[k] + 2e-3) continue;
    const here = aim.get(k); if (here) for (const q of here) if (Math.abs(y - q.y) < 2.2 && along(dir, q.d) > 0.6 && d + q.c < limit) { limit = d + q.c; win = q; end = s; }
    const i = k % W, j = Math.floor(k / W);
    for (let t = -1; t < 2; t++) {
      const n = (dir + t) & 7, a = PASS_TURN[n][0], e = PASS_TURN[n][1], u = i + a, v = j + e, m = v * W + u; if (u < 1 || v < 1 || u >= W - 1 || v >= H - 1 || !look(m) || a && e && (!look(j * W + u) || !look(v * W + i))) continue;
      const len = C * (a && e ? Math.SQRT2 : 1), rough = (c[k] + c[m]) / 2; for (let r = -1; r <= 1; r += 0.5) { const Y = y + r * steep * len, gap = Y - g[m], dig = gap / (gap > 0 ? 4.5 : 3.2); enter(m, n, Y, d + len * (rough + 0.7 * (dig * dig) + 0.35 * r * r) + (t ? 6 : 0), s); }
    }
  }
  if (!win) return null; const pts = []; for (let s = end; s >= 0; s = from[s]) pts.push([...xz(Math.floor(s / PASS_BINS) >> 3), lift[s]]);
  pts.reverse(); return { start: first.get(cellAt(pts[0])), goal: win, pts, cost: limit };
}
/* 圓環邊緣的路面高度 */
const discTop = n => n.top || ((x, z) => landY(x, z) + (n.town ? 0.095 : 0.045));

/* ---------- 把路線變成一條平順的路 ---------- */
/* 只算出樣子；兩段路靠得太近就把那個位置記在 sore，傳回 null，避開那裡重找 */
function tracePass(way, steep, sore) {
  const A = way.start.n, B = way.goal.n, ta = discTop(A), tb = discTop(B), raw = [[A.x, A.z, ta(A.x, A.z)], [...way.start.p, way.pts[0][2]], ...way.pts.slice(1, -1), [...way.goal.p, way.pts[way.pts.length - 1][2]], [B.x, B.z, tb(B.x, B.z)]], P = [raw[0].slice()];
  for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)); for (let k = 1; k <= n; k++) P.push(a.map((v, e) => lerp(v, b[e], k / n))); }
  const free = (x, z) => groundY(x, z) > waterY + 1.6 && !crowded(x, z, 5) && !byHome(x, z, 10.5) && !onRoad(x, z, 2) && !onWest(x, z, 4) && (trackDist(x, z) > 20 || overTunnel(x, z, groundY(x, z))), N = P.length - 1, h0 = Math.ceil((A.r + 7) / 5), h1 = Math.ceil((B.r + 7) / 5);
  for (let t = 0; t < 70; t++) { const k = t % 2 ? -0.51 : 0.5; for (let i = h0; i <= N - h1; i++) { const p = P[i], a = P[i - 1], b = P[i + 1], x = lerp(p[0], (a[0] + b[0]) / 2, k), z = lerp(p[1], (a[1] + b[1]) / 2, k); if (free(x, z)) { p[0] = x; p[1] = z; } } } /* 一縮一放，轉角變圓但是整條路不會變短 */
  const path = new Path(P.map(p => [p[0], p[1]])), L_ = path.len, ys = [], apart = (i, j) => Math.hypot(path.P[i][0] - path.P[j][0], path.P[i][1] - path.P[j][1]); for (let i = 0; i <= L_; i += 4) for (let j = i + 48; j <= L_; j += 4) if (apart(i, j) < 13.6) { sore.push(path.dot(i)); return null; }
  for (let s = 0, i = 1; s <= L_; s++) { while (i < N && path.cum[i] < s) i++; ys.push(lerp(P[i - 1][2], P[i][2], clamp((s - path.cum[i - 1]) / (path.cum[i] - path.cum[i - 1] || 1), 0, 1))); }
  /* 圓環旁邊是平的，其他地方坡度不超過 most：取貼著目標高度的上下兩條包絡線，走在中間，再磨平 */
  { const a0 = Math.round(A.r + 5), a1 = L_ - Math.round(B.r + 5); for (let i = 0; i <= L_; i++) if (i <= a0) ys[i] = ta(A.x, A.z); else if (i >= a1) ys[i] = tb(B.x, B.z);
    const most = Math.max(steep * 1.1, Math.abs(ys[0] - ys[L_]) / (a1 - a0) * 1.06), ya = ys[0], yb = ys[L_]; for (let i = a0; i <= a1; i++) ys[i] = clamp(ys[i], Math.max(ya - most * (i - a0), yb - most * (a1 - i)), Math.min(ya + most * (i - a0), yb + most * (a1 - i)));
    const hi = ys.slice(), lo = ys.slice(); for (const [i0, i1, d] of [[a0 + 1, a1 + 1, 1], [a1 - 1, a0 - 1, -1]]) for (let i = i0; i !== i1; i += d) { hi[i] = Math.min(hi[i], hi[i - d] + most); lo[i] = Math.max(lo[i], lo[i - d] - most); } const mid = hi.map((v, i) => (v + lo[i]) / 2); for (let t = 0; t < 3; t++) { const was = mid.slice(); for (let i = a0; i < a1; i++) { const r = Math.min(9, i, L_ - i); let a = 0; for (let k = -r; k <= r; k++) a += was[i + k]; mid[i] = a / (2 * r + 1); } } for (let i = 0; i <= L_; i++) ys[i] = mid[i]; }
  const level = s => { const u = clamp(s, 0, L_ - 1e-6), i = Math.floor(u); return lerp(ys[i], ys[i + 1], u - i); };
  const pass = { A, B, path, level, s0: lip(A, PASS.half), s1: L_ - lip(B, PASS.half), bays: [] };
  pass.at = (s, o) => { const p = path.at(s, o), y = lerp(lerp(level(s), ta(p.x, p.z), smooth(A.r + 12, A.r + 1, s)), tb(p.x, p.z), smooth(B.r + 12, B.r + 1, L_ - s)); const d = Math.min(s - pass.s0, pass.s1 - s); return [p.x, y + 0.07 * Math.max(0, 1 - (o / PASS.half) ** 2) * smooth(1, 8, d) - 0.015 * smooth(1.6, 0.9, d), p.z]; };
  /* 觀景台：選外側最空曠、離別段路最遠的地方，把路肩加寬 */
  for (let n = 0; n < Math.min(3, Math.floor(L_ / 260)); n++) {
    let best = null; for (let s = 46; s < L_ - 46; s += 5) for (const e of [-1, 1]) {
      const a = path.at(s - 13, 0).hd, b = path.at(s + 13, 0).hd, turn = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))), q = path.at(s, e * 11), drop = level(s) - groundY(q.x, q.z); if (turn > 0.5 || drop < 2 || drop > 13 || pass.bays.some(v => Math.abs(v.s - s) < 170) || path.P.some((p, i) => Math.abs(i - s) > 26 && Math.hypot(p[0] - q.x, p[1] - q.z) < 15) || onRoad(q.x, q.z, 8) || onWest(q.x, q.z, 8) || trackDist(q.x, q.z) < 26) continue;
      const f = path.at(s, 0), out = (-f.tz * (townC[0] - f.x) + f.tx * (townC[1] - f.z)) * e / Math.hypot(townC[0] - f.x, townC[1] - f.z), score = Math.min(drop, 8) + out * 5 - turn * 6; if (!best || score > best.score) best = { s, e, score };
    }
    if (best) pass.bays.push(best);
  }
  return pass;
}
/* 確定要走這條路：登記到地圖和路網 */
function openPass(pass) {
  const { A, B, path } = pass, L_ = path.len; pass.wide = (s, e) => pass.bays.reduce((w, v) => v.e === e ? w + 4.6 * smooth(12, 7, Math.abs(s - v.s)) : w, PASS.half);
  const M = ROAD_MAP, stamp = (x, z, more) => { const ci = Math.floor(x / M.cell) + M.n / 2, cj = Math.floor(z / M.cell) + M.n / 2; for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const k = (cj + j) * M.n + ci + i, d = Math.max(0, Math.hypot((ci + i - M.n / 2 + 0.5) * M.cell - x, (cj + j - M.n / 2 + 0.5) * M.cell - z) - more) * 10; if (d < M.d[k]) M.d[k] = d; } };
  /* 高度先全部算好再挖，才不會一邊挖、旁邊的圓環一邊往下掉；立在原本地面上的圓環旁邊不挖低 */
  const calm = s => Math.max(A.top ? 0 : smooth(A.r + 10, A.r + 1, s), B.top ? 0 : smooth(B.r + 10, B.r + 1, L_ - s)), Y = range(0, Math.floor(L_ / 1.5), 1).map(i => pass.at(i * 1.5, 0)[1]);
  for (let i = 0; i < Y.length; i++) { const s = i * 1.5, p = path.at(s, 0), y = Y[i], k = calm(s); if (k < 1) markCut(p.x, p.z, y + 0.4 * k, lerp(PASS.half + 1.1, 1, k)); stamp(p.x, p.z, 0); blockGround(p.x, p.z, p.hd, 6, 1.2); for (const e of [-1, 1]) { const w = pass.wide(s, e) - PASS.half; if (w > 0.5) { const q = path.at(s, e * (w + 1)); markCut(q.x, q.z, y, PASS.half); stamp(q.x, q.z, 0); } } }
  PASS.list.push(pass); addEdge({ A, B, at: pass.at, path, s0: pass.s0, s1: pass.s1, lane: 1.95, gap: 190, country: true }); return pass;
}
/* 擦掉圓環範圍裡原本的標線 */
function wipePaint(paint, { x, z, r }) {
  for (const [g] of paint) { const P = g.attributes.position.array; for (let i = 0; i < P.length; i += 9) if (Math.hypot((P[i] + P[i + 3] + P[i + 6]) / 3 - x, (P[i + 2] + P[i + 5] + P[i + 8]) / 3 - z) < r + 0.3) for (let k = 3; k < 9; k++) P[i + k] = P[i + k % 3]; }
}
/* 在別條路的中間加一座圓環，把路分成兩段 */
function forkRoad(e, s, paint) {
  const p = e.at(s, 0), top = (x, z) => e.at(clamp(e.path.near(x, z), e.s0, e.s1), 0)[1] + 0.05, n = addDisc(p[0], p[2], LOOP_R, { out: 0, top }); PASS.forks.push(n); wipePaint(paint, n); markCut(p[0], p[2], p[1], LOOP_R + 1.4);
  NET.edges.splice(NET.edges.indexOf(e), 1); for (const q of [e.A, e.B]) q.arms = q.arms.filter(a => a.e !== e); const cut = LOOP_R - 0.7;
  addEdge(Object.assign({}, e, { B: n, s1: s - cut })); addEdge(Object.assign({}, e, { A: n, s0: s + cut })); return n;
}

/* ---------- 挖開山壁：沿路改鋪一公尺半的細網格（crags.js），每 44 格一塊 ---------- */
function carvePasses() {
  const G = GROUND, w = G.seg + 1, step = G.size / G.seg, R = Math.ceil((PASS.reach + 2) / step), all = new Set(), tiles = new Map(), col = v => Math.floor((v / G.size + 0.5) * G.seg);
  for (const { path } of PASS.list) for (let s = 0; s <= path.len; s += 4) { const [x, z] = path.dot(s), ci = col(x), cj = col(z); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (Math.hypot(i, j) * step <= PASS.reach + 2) all.add((cj + j) * w + ci + i); }
  for (const q of all) { const k = Math.floor(q % w / 44) * 100 + Math.floor(q / w / 44); (tiles.get(k) || tiles.set(k, new Set()).get(k)).add(q); }
  for (const cells of tiles.values()) { const I = [...cells].map(q => q % w), J = [...cells].map(q => Math.floor(q / w)), lo = v => v.reduce((a, b) => Math.min(a, b)), hi = v => v.reduce((a, b) => Math.max(a, b)); cragPatch(0, 0, 0, 4, (x, z) => smooth(3, 13, passGap(x, z)), null, { cells, all, box: [lo(I) - 2, hi(I) + 3, lo(J) - 2, hi(J) + 3] }); }
}

/* ---------- 鋪路 ---------- */
/* 沿著路掃出一個斷面。rows 是 [{s, pts: [[離路中央多遠, 高度], …]}]，由外側往上、往內繞；e 是左邊或右邊 */
function sweep(list, path, rows, e, col, k) {
  const P = [], N = [], U = [], ring = rows.map(({ s, pts }) => pts.map(([o, y]) => { const p = path.at(s, e * o); return [p.x, y, p.z]; }));
  for (let i = 0; i + 1 < rows.length; i++) { const f = path.at((rows[i].s + rows[i + 1].s) / 2, 0), A = rows[i].pts; let v = 0; for (let j = 0; j + 1 < A.length; j++) {
    const p = [ring[i][j], ring[i][j + 1], ring[i + 1][j + 1], ring[i + 1][j]], dy = A[j + 1][1] - A[j][1], dO = A[j + 1][0] - A[j][0], out = [-f.tz * e * dy, -dO, f.tx * e * dy], l = Math.hypot(dy, dO), u = [[rows[i].s, v], [rows[i].s, v + l], [rows[i + 1].s, v + l], [rows[i + 1].s, v]]; v += l;
    for (const t of [[0, 1, 2], [0, 2, 3]]) { const [a, b, c] = t.map(q => p[q]), d = b.map((q, r) => q - a[r]), g = c.map((q, r) => q - a[r]); let m = [d[1] * g[2] - d[2] * g[1], d[2] * g[0] - d[0] * g[2], d[0] * g[1] - d[1] * g[0]]; const h = Math.hypot(...m); if (h < 1e-6) continue; const up = m[0] * out[0] + m[1] * out[1] + m[2] * out[2] < 0 ? -1 : 1; m = m.map(q => q / h * up); for (const q of up > 0 ? t : [t[0], t[2], t[1]]) { P.push(...p[q]); N.push(...m); U.push(u[q][0], u[q][1], k, 9); } }
  } }
  if (!P.length) return; const g = rawGeo(P, N); g.setAttribute('surf', new THREE.Float32BufferAttribute(U, 4)); list.push([g, col]);
}
function pavePasses() {
  const own = mulberry32(seed ^ 0x2b7d), bag = new PropBag(), plates = new Plates(), lampsAt = [], list = [], paint = [], low = (X, Z) => Math.min(terrainH(X, Z), groundY(X, Z)) - 0.25;
  for (const n of NET.discs) n.wall = !!n.top && !n.castle && range(0, 6, 0.4).some(a => { const c = Math.cos(a), k = Math.sin(a), d = r => n.top(n.x, n.z) - low(n.x + c * r, n.z + k * r); return d(n.r + 1.2) > 1.3 || d(n.r + 2.4) > 1.9; });
  for (const p of PASS.list) pavePass(p, own, bag, plates, lampsAt, paint);
  for (const n of PASS.forks) wipePaint(paint, n);
  for (const n of NET.discs) if (n.top) { /* 橋頭、岔路和村口的圓環 */
    const { x, z, r, top } = n; plantedDisc(list, n, top, own); if (n.castle) continue; if (n.wall) { discWall(n, list, low); continue; }
    const rim = (X, Z) => top(X, Z) - 0.03, under = Object.assign({}, n, { arms: n.arms.map(a => Object.assign({}, a, { wide: a.wide.map(w => w * 0.75) })) }); /* 邊緣伸到路面底下，接縫才不會露出來 */
    for (const { P, U } of rimParts(under, [[r - 0.04, rim], [r + 0.42, rim], [r + 1.7, low]], 0.8)) quilt(list, P, U, n.west ? 0x9a7a55 : 0x7f8a55, SK.gravel, [x, z, -1]);
  }
  standLamps(lampsAt, own, bag, [], 0); meshOf(list, vcMat); meshOf(paint, paintMat, null, false); plates.flush(); bag.flush(170);
}
/* 圓環在斜坡上：兩條路之間砌石牆和護欄 */
const PASS_WALL = 0x8f8877, PASS_CAP = 0xb4aa98;
function passPier(list, x, y, z, hd, big) { const w = big ? 0.86 : 0.7, F = grp(list, x, y, z, hd); F(as(SK.ashlar, RB(w, 1.5, w, 0.03)), PASS_WALL, 0, 0.45, 0); F(as(SK.plaster, RB(w + 0.15, 0.16, w + 0.15, 0.03)), PASS_CAP, 0, 1.25, 0); }
function discWall(n, list, low) {
  const { x, z, r, top } = n, up = h => (X, Z) => top(X, Z) + h, strip = (a, b, col, k, face) => { for (const { P, U } of rimParts(n, [a, b], 0.8)) quilt(list, P, k === SK.ashlar ? U.map((row, i) => row.map((u, j) => [u[0], P[i][j][1]])) : U, col, k, face && [x, z, face]); };
  strip([r - 0.04, up(0.012)], [r + 0.14, up(0.012)], 0x7a7466, SK.sett); strip([r + 0.1, up(-0.1)], [r + 0.1, up(0.86)], PASS_WALL, SK.ashlar, 1); strip([r + 0.5, up(0.86)], [r + 0.85, (X, Z) => Math.min(low(X, Z), top(X, Z)) - 0.4], PASS_WALL, SK.ashlar, -1);
  strip([r + 0.01, up(0.84)], [r + 0.01, up(1)], PASS_CAP, SK.plaster, 1); strip([r + 0.01, up(1)], [r + 0.59, up(1)], PASS_CAP, SK.plaster); strip([r + 0.59, up(1)], [r + 0.59, up(0.84)], PASS_CAP, SK.plaster, -1);
  for (const A of n.arms) for (const e of [0, 1]) { const a = A.a + Math.asin((A.wide[e] + (e ? 0.2 : -0.2)) / (r + 0.3)), X = x + Math.cos(a) * (r + 0.3), Z = z + Math.sin(a) * (r + 0.3); passPier(list, X, top(X, Z) + 0.03, Z, -A.a, true); }
}
function pavePass(p, own, bag, plates, lampsAt, paint) {
  const { path, at, s0, s1 } = p, W = PASS.half, list = [], n = Math.ceil((s1 - s0) / 2), S = range(0, n, 1).map(i => lerp(s0, s1, i / n)), WALL = PASS_WALL, CAP = PASS_CAP;
  const st = new Street(0, 1, s0, s1, [[-W, GUTTER, SK.sett], [0.55 - W, TAR, SK.road], [-W / 2, TAR, SK.road], [0, TAR, SK.road], [W / 2, TAR, SK.road], [W - 0.55, GUTTER, SK.sett], [W]].map(([o, c, k]) => ({ o, y: 0, c, k })), at, 2); st.build(list);
  for (let q = s0 + 8; q < s1 - 10; q += 6) mark(paint, st, q, q + 2.8, -0.06, 0.06, LINE_Y); for (let q = s0 + 3; q < s1 - 4; q += 8) for (const w of [0.75 - W, W - 0.75]) mark(paint, st, q, Math.min(q + 8, s1 - 3), w - 0.05, w + 0.05, LINE_W);
  const shut = s => { const [x, , z] = at(s, 0), end = n => n.wall || n.castle ? 0 : 3.1; return s < s0 + end(p.A) || s > s1 - end(p.B) || PASS.forks.some(f => Math.hypot(f.x - x, f.z - z) < LOOP_R + (f.wall ? -0.6 : 2.5)); }, sides = {};
  for (const e of [-1, 1]) {
    /* 每兩公尺看一次外側：路比地面高就砌牆，山壁比路高就砌擋土牆，差不多高就是草坡 */
    const side = sides[e] = S.map(s => { const w = p.wide(s, e), y = at(s, e * W)[1], ground = o => { const q = path.at(s, e * o); return groundY(q.x, q.z); }, lo = Math.min(ground(w), ground(w + 0.7), ground(w + 1.6)), hi = ground(w + 2.4); return { s, w, y, lo, hi, k: shut(s) ? 0 : y - lo > 0.95 || w > W + 0.1 ? 2 : hi - y > 0.9 ? 1 : 0 }; });
    for (let i = 0; i < side.length;) { let j = i; while (j < side.length && side[j].k === side[i].k) j++; if (j - i < 4 && i && j < side.length && !shut(side[i].s)) for (let q = i; q < j; q++) side[q].k = side[i - 1].k; i = j; }
    const put = (rows, f, col, k) => sweep(list, path, rows.map(r => ({ s: r.s, pts: f(r).map(([o, y]) => [r.w + o, r.y + y]) })), e, col, k), pier = (r, big) => { const q = path.at(r.s, e * (r.w + 0.3)); passPier(list, q.x, r.y, q.z, q.hd, big); };
    for (let i = 0; i < side.length - 1;) {
      let j = i; while (j < side.length - 1 && side[j].k === side[i].k) j++; const rows = side.slice(i, j + 1), k = side[i].k; i = j;
      if (k === 2) {
        const deep = r => Math.max(0.6, r.y - r.lo + 1); put(rows, r => [[0.55 + deep(r) * 0.07, -deep(r)], [0.55, -0.12]], WALL, SK.ashlar); put(rows, () => [[0.55, -0.12], [0.67, -0.12], [0.67, 0.1], [0.5, 0.1]], CAP, SK.plaster); put(rows, () => [[0.5, 0.1], [0.5, 0.84]], WALL, SK.ashlar); put(rows, () => [[0.5, 0.84], [0.59, 0.84], [0.59, 1], [0.01, 1], [0.01, 0.84], [0.1, 0.84]], CAP, SK.plaster); put(rows, () => [[0.1, 0.84], [0.1, -0.1]], WALL, SK.ashlar);
        if (rows.some(r => r.w > W + 0.1)) put(rows, r => [[0.15, 0.03], [W - r.w, 0.012]], 0xa59c8b, SK.flag); /* 觀景台的石板 */
        rows.forEach((r, q) => { const end = !q || q === rows.length - 1; if (end || q % 6 === 0) pier(r, end); if (q % 4 === 2 && deep(r) > 3.6) { const h = deep(r), d = 0.5 + h * 0.07, c = path.at(r.s, e * (r.w + 0.5 + d / 2)); grp(list, c.x, r.y, c.z, c.hd)(as(SK.ashlar, RB(d, h, 0.8, 0.03)), WALL, 0, -h / 2 - 0.12, 0); } });
      } else if (k === 1) { const h = r => clamp(r.hi - r.y + 0.25, 0.75, 2.3); const b = r => 0.14 + h(r) * 0.1; put(rows, r => [[b(r), h(r)], [0.14, -0.3]], WALL, SK.ashlar); put(rows, r => [[b(r) + 0.62, h(r) - 0.1], [b(r) + 0.62, h(r) + 0.13], [b(r) - 0.08, h(r) + 0.13], [b(r) - 0.08, h(r) - 0.02], [b(r), h(r) - 0.02]], CAP, SK.plaster); put(rows, r => [[1.5 + h(r) / 1.5 + 0.2, h(r) + 0.12], [b(r) + 0.6, h(r) + 0.02]], 0x6f7a4a, SK.gravel); }
      else put(rows, r => [[1.5, Math.min(-0.3, r.lo - r.y - 0.3)], [0.4, -0.05], [-0.02, 0]], 0x7f8a55, SK.gravel);
    }
  }
  /* 路燈立在外側的石牆上；急彎的外側有箭頭牌 */
  const top = r => r.k === 2 ? 1.0 : r.k ? clamp(r.hi - r.y + 0.25, 0.75, 2.3) : -0.05, bend = s => { const a = path.at(s - 9, 0).hd, b = path.at(s + 9, 0).hd; return Math.atan2(Math.sin(b - a), Math.cos(b - a)); };
  for (let i = 8; i < S.length - 5; i += 14) { const e = sides[1][i].k === 2 || sides[-1][i].k !== 2 ? 1 : -1, r = sides[e][i]; if (shut(r.s)) continue; const q = path.at(r.s, e * (r.w + 0.3)); lampsAt.push([q.x, r.y + top(r), q.z, (x, z) => at(r.s + (x - q.x) * q.tx + (z - q.z) * q.tz, 0)[1] + 0.03]); }
  for (let i = 8; i < S.length - 8; i++) { const b = bend(S[i]); if (Math.abs(b) < 0.85 || Math.abs(bend(S[i - 1])) > Math.abs(b) || Math.abs(bend(S[i + 1])) >= Math.abs(b)) continue; const e = b > 0 ? 1 : -1; for (const d of [-3, 0, 3]) { const r = sides[e][i + d], q = path.at(r.s, e * (r.w + 0.3)); signPost(list, plates, [q.x, r.y + top(r), q.z], q.hd - e * Math.PI / 2, [[SIGN.chevron, 0.62]], 1.25); } i += 6; }
  /* 觀景台：長凳、望遠鏡和盆花 */
  for (const { s, e } of p.bays) {
    const spot = (d, o) => { const q = path.at(s + d, e * o), y = at(s + d, e * W)[1]; return [[q.x, y + 0.03, q.z], q.hd + e * Math.PI / 2]; }; for (const d of [-4, 4]) bag.put('seat', ...spot(d, W + 2.4)); for (const d of [-6.4, 6.4]) bag.put('planter', ...spot(d, W + 1.5));
    const [c, ry] = spot(0, W + 3.9), F = grp(list, ...c, ry); F(as(SK.iron, lathe([[0.2, 0], [0.2, 0.05], [0.06, 0.1], [0.05, 1.15], [0, 1.16]], 14)), 0x35504a); F(as(SK.iron, CyZ(0.075, 0.11, 0.62, 14)), 0x35504a, 0, 1.32, 0.05, -0.12); F(as(SK.iron, CyZ(0.12, 0.12, 0.1, 14)), 0xb98f3c, 0, 1.36, 0.36, -0.12);
    const [v, a] = spot(1.4, W + 3.2); standFolk(...v, a + 0.3, own); if (own() < 0.6) { const [u, b] = spot(2.2, W + 3.3); standFolk(...u, b - 0.4, own); }
  }
  for (const [s, d] of [[s0 + 16, 1], [s1 - 16, -1]]) { const e = d, r = sides[e][clamp(Math.round((s - s0) / 2), 0, S.length - 1)], q = path.at(r.s, e * (r.w + 0.3)); signPost(list, plates, [q.x, r.y + top(r), q.z], q.hd + (d > 0 ? Math.PI : 0), p.castleRoad && d < 0 ? [[{ board: 14 }, 1.9, 0.48], [SIGN.limit, 0.58]] : [[SIGN.limit, 0.58]], 2.6); }
  meshOf(list, vcMat);
}
