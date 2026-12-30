/* 山城的山坡：山區的車站旁邊堆起一面緩坡，梯田式的老街（models/hilltown.js）才有地方往上蓋。
   車站的位置決定之後才堆，軌道、橋梁和隧道都不受影響 */
'use strict';

/* list 是每座山城：x、z 是車站中心的軌道，ry 是面向鐵道的方向，foot 是山腳離鐵道的距離，
   half 是左右各延伸多遠，rows 是幾層梯田。座標都用 (X 沿著鐵道, V 往山上) */
const HILL = { list: [], towns: [], wheels: [], sky: [], lanterns: null, view: null };
const HILL_PITCH = 13.2, HILL_SLOPE = 0.34, HILL_COURT = 19; /* 每層的深度、坡度、山頂廟埕的深度 */
function resetHills() { HILL.list.length = HILL.towns.length = HILL.wheels.length = HILL.sky.length = 0; HILL.lanterns = HILL.view = null; }
const hillTop = H => H.foot + 5 + H.rows * HILL_PITCH; /* 最上面一層深 3 公尺，石階才爬得到廟埕 */
const hillAt = (H, X, V) => [H.x + H.ax * X - H.nx * V, H.z + H.az * X - H.nz * V];

/* 賞景鏡頭的位置、看的地方和高度：試幾個位置，選沒有被山擋住、看得到最多房子的 */
function hillEye(H) {
  if (H.eye) return H.eye; const near = H.side < 0, rail = frameAt(H.st.sc, 0).y, goal = near ? [5 * H.dir, H.foot + 34] : [0, H.foot + 26]; let best = -1;
  const seen = (x, y, z, X, V, Y) => { const [u, v] = hillAt(H, X, V); for (let t = 0.04; t < 0.94; t += 0.045) if (groundY(lerp(x, u, t), lerp(z, v, t)) > lerp(y, Y, t) - 0.8) return false; return true; };
  for (const up of near ? [8.5] : [25, 32, 40]) for (const X of near ? [-26, 26] : [-58, 58, -36, 36, -12, 12]) for (const V of near ? [1.5] : [14, 4]) {
    const [x, z] = hillAt(H, X * H.dir, V), y = rail + up; if (groundY(x, z) > y - 4) continue; let n = 0; for (const r of H.rows_) for (const k of [-0.85, -0.45, 0, 0.45, 0.85]) if (seen(x, y, z, k < 0 ? k * r.a : k * r.b, r.v0 + 5, r.y + 6)) n++;
    if (n > best + 1) { best = n; H.eye = [X * H.dir, V, ...goal, y]; }
  }
  return H.eye = H.eye || [(near ? -26 : -58) * H.dir, near ? 1.5 : 14, ...goal, rail + (near ? 8.5 : 25)];
}
/* 鏡頭前面不種樹，才看得到整座山城 */
function hillSight(x, z) {
  const H = HILL.view; if (!H) return false; const [X0, V0, X1, V1] = hillEye(H), dx = x - H.x, dz = z - H.z, X = dx * H.ax + dz * H.az - X0, V = -(dx * H.nx + dz * H.nz) - V0, l = Math.hypot(X1 - X0, V1 - V0), ux = (X1 - X0) / l, uv = (V1 - V0) / l, far = X * ux + V * uv;
  return far > -5 && far < l && Math.abs(X * uv - V * ux) < 5 + Math.max(0, far) * 0.62;
}

/* 這一站適不適合蓋山城。選比較不必動土的那一側；對街那一側從月台和車上看得最清楚，條件差不多就選它 */
function planHill(st) {
  const f = frameAt(st.sc, 0); baseNR(f.x, f.z); if (TOWN > 0.1 || BIO > 0.25 || Math.max(NORD, MTN * 1.2, FOR) < 0.5) return null;
  let best = null; const holes = tunnels.flatMap(t => t.ends.map(e => e.p)).filter(p => Math.hypot(p.x - f.x, p.z - f.z) < 420);
  for (const side of [-1, 1]) {
    const nx = -side * f.sx, nz = -side * f.sz, ry = Math.atan2(nx, nz), ax = Math.cos(ry), az = -Math.sin(ry), dir = Math.sign(ax * f.tx + az * f.tz);
    const H = { st, side, x: f.x, z: f.z, y: f.y, nx, nz, ax, az, ry, dir, foot: side < 0 ? 14 : 47, ph: st.sc % 6.28, rows: 6, half: [0, 0], holes };
    /* 兩頭遇到橋、隧道或太彎的軌道就停 */
    const open = X => { const q = st.sc + X * dir, i = idxOf(q), p = frameAt(q, 0); return BR[i] < 0.04 && TUL[i] < 0.04 && Math.abs((p.x - f.x) * nx + (p.z - f.z) * nz) < 8; };
    H.half = [-1, 1].map(e => { let q = 24; while (q < 100 && open(e * (q + 4))) q += 4; return Math.min(66, q - 20); }); if (H.half[0] < 18 || H.half[1] < 18 || H.half[0] + H.half[1] < 56) continue;
    { let g = 0, n = 0; for (let X = -H.half[0] * 0.8; X <= H.half[1] * 0.8; X += 8) { g += baseH(...hillAt(H, X, H.foot - (side < 0 ? 3 : 9))); n++; } H.y = clamp(g / n + 0.8, f.y - (side < 0 ? 1.6 : 9), f.y + (side < 0 ? 1.2 : 4)); }
    for (H.rows = 6; H.rows >= 3; H.rows--) {
      let bad = 0, n = 0, work = 0; for (let V = H.foot + 6; V < hillTop(H) + HILL_COURT; V += 9) for (let X = -H.half[0]; X <= H.half[1]; X += 11) {
        const [x, z] = hillAt(H, X, V), h = baseH(x, z); n++; if (RD < RW + 16 || h < waterY + 2.6 || TOWN > 0.1 || trackDist(x, z) < 0.72 * Math.min(V, 62)) bad++; work += Math.abs(hillY(H, X, V) - h); }
      if (bad > n * 0.02) continue; const cost = work / n - H.rows * 5 + (side > 0 ? 9 : 0); if (work / n < 34 && (!best || cost < best.cost)) best = Object.assign({}, H, { cost }); break;
    }
  }
  return best;
}
/* 山坡的高度：等斜率往上，左右略有起伏，山頂是一塊平的廟埕，後面再慢慢高上去 */
function hillY(H, X, V) {
  const top = hillTop(H), v = Math.min(V, top) - H.foot - 11, wave = Math.sin(X * 0.047 + H.ph) * 0.9 * smooth(H.foot + 14, H.foot + 40, V) * smooth(top - 4, top - 16, V);
  return H.y + (v > 0 ? v : v * 0.12) * HILL_SLOPE + wave + 0.24 * Math.max(0, V - top - HILL_COURT);
}
function hillLift(x, z, h) {
  for (const H of HILL.list) {
    const dx = x - H.x, dz = z - H.z; if (dx * dx + dz * dz > 9e4) continue; const X = dx * H.ax + dz * H.az, V = -(dx * H.nx + dz * H.nz); if (V < 4) continue;
    const top = hillTop(H) + HILL_COURT, out = X < 0 ? -X - H.half[0] : X - H.half[1], fade = lerp(20, 62, smooth(H.foot + 6, H.foot + 60, V));
    const w = smooth(fade, 3, out) * smooth(top + 125, top + 22, V) * smooth(H.foot - 10, H.foot, V) * smooth(0.3, 0.7, trackDist(x, z) / clamp(V, 1, 60)) * smooth(3, 15, RD - RW) * smooth(waterY + 0.3, waterY + 2.5, h) * H.holes.reduce((a, p) => a * smooth(62, 100, Math.hypot(p.x - x, p.z - z)), 1); if (w <= 0) continue; /* 水邊和隧道口維持原樣 */
    const Y = hillY(H, X, V), wild = Math.max(smooth(top - 3, top + 14, V), smooth(4, 20, out)); h = lerp(h, lerp(Y, Math.max(Y, h), wild), w);
  }
  return h;
}
/* 把這面山坡加到已經畫好的地形網格上 */
function raiseHill(H) {
  const G = GROUND, w = G.seg + 1, step = G.size / G.seg, r = 305, col = v => clamp(Math.round((v / G.size + 0.5) * G.seg), 1, G.seg - 1), i0 = col(H.x - r), i1 = col(H.x + r), j0 = col(H.z - r), j1 = col(H.z + r), was = new Map();
  const near = (x, z) => -((x - H.x) * H.nx + (z - H.z) * H.nz) > 3;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * w + i, x = G.y[q * 3], z = G.y[q * 3 + 2]; if (near(x, z)) was.set(q, terrainH(x, z)); }
  HILL.list.push(H);
  for (const [q, old] of was) G.y[q * 3 + 1] += terrainH(G.y[q * 3], G.y[q * 3 + 2]) - old;
  const at = q => G.y[q * 3 + 1]; for (const q of was.keys()) { if (G.cut && G.cut[q]) continue; const a = at(q - 1) - at(q + 1), b = at(q - w) - at(q + w), l = Math.hypot(a, 2 * step, b); G.n[q * 3] = a / l; G.n[q * 3 + 1] = 2 * step / l; G.n[q * 3 + 2] = b / l; }
  /* 樹、田地、道路都要讓開 */
  const lot = (X, V, hw, hd) => { const [x, z] = hillAt(H, X, V); westLot(x, z, H.ry, hw, hd); };
  H.wide = i => [-1, 1].map((e, k) => H.half[k] * lerp(1, 0.56, i / Math.max(1, H.rows - 1))); /* 越往上越窄 */
  for (let i = 0; i < H.rows; i++) { const [a, b] = H.wide(i); lot((b - a) / 2, H.foot + 2 + (i + 0.5) * HILL_PITCH, (a + b) / 2 + 1.5, HILL_PITCH / 2 + 0.6); }
  lot(0, hillTop(H) - 1.5, 24, 2.2); lot(0, H.foot - 1.1, Math.max(...H.half), 1.9); /* 山腳的小路 */
  lot(0, hillTop(H) + HILL_COURT / 2, 17, HILL_COURT / 2 + 1); lot(0, H.foot - 2.5, 6.4, 4); /* 牌樓 */
}
