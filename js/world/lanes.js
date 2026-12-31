/* 山路：從城堡的橋頭或發電站接到最近的野外道路。順著山坡繞，路窄、可以比較陡，低的一側砌石牆 */
'use strict';

const LANE = { half: 2.05, steep: 0.27 };
function buildLanes() {
  const C = KEEP.view, P = HYDRO.view, u = HYDRO.x + HYDRO.hw;
  if (C) mountainLane([-14, 0, 14].map(X => ({ p: C.at(X, KEEP.fore + 19) })), C.at(0, KEEP.fore + 6), C.land + 0.05);
  if (P) mountainLane([[17, -8], [17, 4], [28, -4], [28, 8]].map(([a, v]) => ({ p: P.at(P.side * (u + a), P.zc + v) })), P.at(P.side * (u + 1.2), P.zc + 7), P.y + HYDRO.floor + 0.04);
}
/* starts 是可以出發的地方 [{p: [x, z]}]，home 是場地的門口，y0 是門口的高度 */
function mountainLane(starts, home, y0) {
  const N = WAY.n, h = new Float32Array(N * N), cost = new Float32Array(N * N), open = (x, z) => groundY(x, z) > waterY + 1.6 && !crowded(x, z, 3.5) && !onRoad(x, z, 3) && !onWest(x, z, 3) && !onStation(x, z, 4) && trackDist(x, z) > 17;
  const mid = starts[0].p; for (let k = 0; k < N * N; k++) { const [x, z] = wayXZ(k); if (Math.hypot(x - mid[0], z - mid[1]) > 620) continue; h[k] = groundY(x, z); const s = groundSteep(x, z); if (s < 0.3 && open(x, z)) cost[k] = 1 + s * 9; }
  const from = starts.map(s => ({ k: wayAt(...s.p), c: 0, p: s.p })).filter(s => s.k >= 0 && cost[s.k]), goals = [];
  for (const e of NET.edges) { if (!e.country) continue; for (let s = e.s0 + 16; s < e.s1 - 16; s += 10) for (const w of [-1, 1]) { const p = e.at(s, w * 15), q = e.at(s, w * 3.9), k = wayAt(p[0], p[2]); if (k >= 0 && cost[k]) goals.push({ k, c: 0, p: [p[0], p[2]], q }); } }
  const way = from.length && goals.length ? findWay({ h, cost }, from, goals, 2600, LANE.steep) : null; if (!way) return;
  layLane([home, way.start.p, ...way.cells.slice(1, -1).map(wayXZ), way.goal.p, [way.goal.q[0], way.goal.q[2]]], y0, way.goal.q[1]);
}
function layLane(pts, y0, y1) {
  const list = [], raw = new Path(pts), P = []; for (let s = 0; s < raw.len; s += 4) P.push(raw.dot(s)); P.push(pts[pts.length - 1]);
  const free = (x, z) => groundY(x, z) > waterY + 1.4 && !crowded(x, z, 3) && !onRoad(x, z, 1.5) && !onWest(x, z, 1.5) && trackDist(x, z) > 14;
  for (let t = 0; t < 26; t++) for (let i = 3; i < P.length - 3; i++) { const x = lerp(P[i][0], (P[i - 1][0] + P[i + 1][0]) / 2, 0.55), z = lerp(P[i][1], (P[i - 1][1] + P[i + 1][1]) / 2, 0.55); if (free(x, z)) P[i] = [x, z]; }
  const path = new Path(P), W = LANE.half, n = Math.ceil(path.len / 2), top = range(0, n, 1).map(i => Math.max(...[-W, 0, W].map(o => { const p = path.at(Math.min(i * 2, path.len), o); return landY(p.x, p.z); }))), pick = (v, i) => v[clamp(i, 0, n)], near = [-3, -2, -1, 0, 1, 2, 3], wide = top.map((_, i) => Math.max(...near.map(k => pick(top, i + k)))), flat = wide.map((_, i) => near.reduce((s, k) => s + pick(wide, i + k), 0) / 7);
  const level = s => { const u = clamp(s / 2, 0, n - 1e-6), i = Math.floor(u), v = lerp(flat[i], flat[i + 1], u - i); return lerp(lerp(v, y0, smooth(9, 1, s)), y1 + 0.02, smooth(12, 2, path.len - s)); }, land = p => Math.min(terrainH(p.x, p.z), groundY(p.x, p.z));
  const place = (s, o) => { const p = path.at(s, clamp(o, -W, W)); if (Math.abs(o) <= W) return [p.x, level(s) + 0.04, p.z]; const q = path.at(s, o); return [q.x, Math.min(land(q) - 0.6, level(s) - 0.2), q.z]; };
  new Street(0, 1, 0, path.len, [[-W - 0.1, 0x8d8573, SK.stone], [-W, 0x8f8672, SK.gravel], [-1.25, 0x7e7462, SK.gravel], [-0.45, 0x847d62, SK.gravel], [0.45, 0x7e7462, SK.gravel], [1.25, 0x8f8672, SK.gravel], [W, 0x8d8573, SK.stone], [W + 0.1]].map(([o, c, k]) => ({ o, y: 0, c, k })), place, 2).build(list);
  /* 落差大的地方加矮石牆 */
  for (let s = 6; s < path.len - 14; s += 2.6) for (const e of [-1, 1]) { const q = path.at(s + 1.3, e * (W + 1.4)); if (level(s) - land(q) < 1.0) continue; const a = place(s, e * (W - 0.12)), b = place(s + 2.62, e * (W - 0.12)); stick(list, [a[0], a[1] + 0.28, a[2]], [b[0], b[1] + 0.28, b[2]], 0.36, 0.72, 0x979080, SK.stone); }
  const M = ROAD_MAP; for (let s = 0; s <= path.len; s++) { const [x, z] = path.dot(s), i0 = Math.floor(x / M.cell) + M.n / 2, j0 = Math.floor(z / M.cell) + M.n / 2; blockGround(x, z, path.at(s, 0).hd, W + 0.4, 0.9); for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const k = (j0 + j) * M.n + i0 + i, d = Math.hypot((i0 + i - M.n / 2 + 0.5) * M.cell - x, (j0 + j - M.n / 2 + 0.5) * M.cell - z) * 10 + 20; if (d < M.d[k]) M.d[k] = d; } } /* 比野外道路窄，所以記遠一點 */
  meshOf(list, vcMat); NET.lanes.push(path);
}
