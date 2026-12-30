/* 山城老街：一層層石砌的梯田、從山腳爬到山頂廟埕的石階、依山而建的房屋，掛滿紅燈籠。
   山坡本身在 world/hillside.js，房屋在 hillhouses.js，老物件在 hill-relics.js。用自己的亂數，不影響其他東西 */
'use strict';

const HILL_TEMPLES = ['慈雲宮', '福安宮', '清水巖', '天后宮'];
/* 天燈：入夜後從廟埕慢慢升空 */
const skyLanternMat = keep(TM({ color: 0xe8b070, emissive: 0xff8a2a, emissiveIntensity: 0, roughness: 0.8 }));
const SKY_LANTERN = (() => { const g = lathe([[0.34, 0], [0.4, 0.3], [0.52, 0.75], [0.5, 1.0], [0.3, 1.2], [0, 1.26]], 14); g.userData.keep = true; return g; })();

/* H 是 planHill 找到的山坡；placements 是各款房屋的清單 */
function buildHillTown(H, placements) {
  const own = mulberry32(seed ^ Math.round(H.st.sc * 5) ^ 0x2b6d), pick = v => v[Math.floor(own() * v.length)], P = HILL_PITCH, LANE = 3.6, HALF = 1.75;
  const body = [], small = [], glass = [], lamps = [], pools = [], hung = [], bag = new PropBag(), W = (X, V) => hillAt(H, X, V), gy = (X, V) => landY(...W(X, V));
  /* 在 (X, V) 放一個自己的座標系，正面朝鐵道；r 是再轉的角度 */
  const at = (list, X, y, V, r, s) => { const p = W(X, V); return grp(list, p[0], y, p[1], H.ry + (r || 0), s); }, tool = (list, X, y, V, r, s) => { const A = at(list, X, y, V, r, s); return (k, g, c, ...a) => A(as(k, g), c, ...a); }, light = (X, y, V, r, s) => at(lamps, X, y, V, r, s);
  const S = tool(body, 0, 0, 0), D = tool(small, 0, 0, 0), hang = (X, y, V, s) => { const p = W(X, V); hung.push([p[0], y, p[1], s || 1]); }, sign = (text, w, h, fg, X, y, V, r) => { const p = W(X, V); westSign(text, w, h, fg, null, [p[0], y, p[1]], H.ry + (r || 0)); };
  const STONES = [0x8d8677, 0x857e6f, 0x958e7e, 0x8a8472], put = (kind, X, y, V, r, s, c) => { const p = W(X, V); bag.put(kind, [p[0], y, p[1]], H.ry + (r || 0), s, c); };

  /* ---- 梯田的高度：比底下的地形高一點，前緣就是擋土牆 ---- */
  const level = (a, b, v0, v1) => { let hi = -1e9; for (const X of range(-a, b, 3)) for (const V of range(v0, v1, 2.6)) hi = Math.max(hi, gy(X, V)); return hi + 0.1; };
  const rows = []; for (let i = 0; i < H.rows; i++) { const v0 = H.foot + 2 + i * P, v1 = v0 + P + (i === H.rows - 1 ? 3 : 0), [a, b] = H.wide(i); rows.push({ i, v0, v1, a, b, y: Math.max(level(a, b, v0, v1), i ? rows[i - 1].y + 2.2 : -1e9) }); }
  const last = rows[H.rows - 1], C = { v0: last.v1, v1: last.v1 + HILL_COURT, a: 15.5, b: 15.5 }; C.y = Math.max(level(15.5, 15.5, C.v0, C.v1) + 1.2, last.y + 6.2);
  /* 石階：每一段的起點、終點與高度 */
  const flights = []; { const vB = rows[0].v0, n = Math.max(3, Math.ceil((rows[0].y - gy(0, vB - 2.5)) / 0.165)), vA = vB - (n - 1) * 0.36; flights.push({ vA, vB, yA: gy(0, vA), yB: rows[0].y }); }
  rows.forEach((r, i) => { const up = rows[i + 1] || C, n = Math.round((up.y - r.y) / 0.165), len = Math.min(up.v0 - r.v0 - LANE, (n - 1) * 0.42); flights.push({ vA: up.v0 - len, vB: up.v0, yA: r.y, yB: up.y }); });
  const floor = H.floor = (X, V) => { if (Math.abs(X) < HALF + 0.3) for (const f of flights) if (V >= f.vA && V < f.vB) return lerp(f.yA, f.yB, (V - f.vA) / (f.vB - f.vA)) + 0.06; if (V >= C.v0) return C.y; for (let i = rows.length - 1; i >= 0; i--) if (V >= rows[i].v0) return rows[i].y; return gy(X, V); };
  const pool = (X, V, r) => { const p = W(X, V); pools.push({ x: p[0], z: p[1], r, y: (x, z) => { const dx = x - H.x, dz = z - H.z; return floor(dx * H.ax + dz * H.az, -(dx * H.nx + dz * H.nz)) + 0.02; } }); };

  /* 一段梯田：石牆、石板地面、壓頂石與欄杆 */
  const terrace = (X0, X1, v0, v1, y, low, rail) => {
    const w = X1 - X0, X = (X0 + X1) / 2, d = v1 - v0, c = pick(STONES); S(SK.stone, Bx(w, y - low, d), c, X, (y + low) / 2 - 0.05, -(v0 + v1) / 2); S(SK.flag, Bx(w, 0.1, d), pick([0x877f70, 0x7f7869, 0x8e8675]), X, y - 0.05, -(v0 + v1) / 2);
    S(SK.stone, RB(w + 0.02, 0.2, 0.46, 0.04), 0xa39b8a, X, y - 0.06, -v0 + 0.02); if (y - low < 2) return; /* 牆面上的排水孔與水痕 */
    for (let q = X0 + 1.6 + own() * 2; q < X1 - 0.6; q += 3.4 + own() * 2) { S(SK.plaster, CyZ(0.07, 0.07, 0.24, 10), 0x6a665c, q, low + 1.0 + own() * 0.5, -v0 + 0.04); }
    if (rail) { S(SK.stone, RB(w, 0.42, 0.26, 0.03), c, X, y + 0.21, -v0 - 0.12); for (const h of [0.72, 1.02]) D(SK.iron, Bx(w, 0.045, 0.045), 0x3c4a44, X, y + h, -v0 - 0.12); const n = Math.max(1, Math.round(w / 1.5)); for (let i = 0; i <= n; i++) D(SK.iron, RB(0.06, 0.66, 0.06, 0.01), 0x3c4a44, lerp(X0 + 0.04, X1 - 0.04, i / n), y + 0.74, -v0 - 0.12); }
    /* 從牆頭垂下來的花草、爬牆的藤 */
    const k = own(); if (k < 0.45) blooms(tool(small, X, y + 0.12, v0 - 0.08).bind(null, SK.leaf), (own() - 0.5) * w * 0.4, 0, 0, w * 0.5, 0.34, own, pick([[0xc2517a, 0xe4dccb], [0xd9a63a, 0xe4dccb], [0xb83a4e, 0xd9a63a]]), Math.round(w * 26)); else if (k < 0.75) ivy(at(small, X, low, v0), (own() - 0.5) * w * 0.4, 2.2, (y - low) * 0.95, Math.floor(own() * 1e5), 300, []);
  };

  /* ---- 房屋：靠後排成一列，偶爾留一條小巷；空地放老物件 ---- */
  const calm = r => r.i < 2 || r.i === H.rows - 1, LOW = [24, 26, 24, 23, 26], HIGH = [23, 27, 28, 26, 23, 27], shows = [['mill', 'well'], ['shrine', 'cart'], ['tablet', 'buddhas'], ['pavilion', 'stall'], ['stall', 'tree'], ['tree', 'stall']], ROOM = { mill: 7.6, well: 4.2, shrine: 3.8, cart: 5.6, tablet: 3.6, buddhas: 4.6, pavilion: 6.6, stall: 3.4, tree: 3 };
  const teaAt = [Math.min(2, H.rows - 2), Math.min(3, H.rows - 1)];
  for (const r of rows) for (const e of [-1, 1]) {
    const show = shows[r.i][e < 0 ? 0 : 1], end = (e < 0 ? r.a : r.b), room = end - ROOM[show] > 9 ? ROOM[show] : 0, stop = end - room - 0.4, cuts = [HALF + 0.42]; let x = HALF + 0.85, before = 0, n = 0;
    while (true) {
      let type = !n && (e > 0 ? r.i === teaAt[0] : r.i === teaAt[1]) ? 25 : pick(calm(r) ? LOW : HIGH); if (type === before) type = pick(calm(r) ? [23, 26, 24, 28].filter(t => t !== before) : HIGH.filter(t => t !== before)); let s = 0.94 + own() * 0.1;
      if (x + HILL_SPEC[type].w * s > stop) { type = [27, 28, 23].find(t => t !== before && x + HILL_SPEC[t].w * 0.94 <= stop); if (!type) break; s = 0.94; }
      const T = HILL_SPEC[type], w = T.w * s, d = T.d * s, X = e * (x + w / 2), V = r.v1 - 0.55 - d / 2 - own() * 0.5, y = r.y - 0.03 + own() * 0.16, p = W(X, V); placements[type].push([p[0], y, p[1], H.ry, s, true]); before = type; n++;
      const c = Math.cos(H.ry), k = Math.sin(H.ry); for (const [a, h, b] of T.hang) hung.push([p[0] + (a * c + b * k) * s, y + h * s + 0.32, p[1] + (-a * k + b * c) * s, 1]);
      /* 門口的盆栽、柴堆、腳踏車、攤子 */
      const f = V - d / 2 - 0.75, side = own() < 0.5 ? -1 : 1; put(pick(['potA', 'potB']), X + side * w * 0.36, r.y, f, own() * 6, 1 + own() * 0.5); if (own() < 0.6) put(pick(['potA', 'potB']), X + side * (w * 0.36 - 0.55), r.y, f + 0.05, own() * 6, 0.9 + own() * 0.3); const q = own();
      if (q < 0.2) put('logs', X - side * w * 0.3, r.y, f - 0.1, 0, 0.9); else if (q < 0.34) put('bike', X - side * w * 0.28, r.y, f - 0.15, 0.1, 1, pick([0x2f4f3f, 0x7a2e22, 0x31506e])); else if (q < 0.5) put('planter', X - side * w * 0.28, r.y, f, 0, 0.9); else if (q < 0.68 && T.kind === 'shop' && r.i) { const A = X - side * w * 0.2; RELIC.stall(tool(small, A, r.y, f - 0.9), light(A, r.y, f - 0.9), pick([0xa8322a, 0x2f5a5e, 0xb9782a])); const m = W(A + (own() - 0.5), f - 2.6); standFolk(m[0], r.y, m[1], H.ry + Math.PI + (own() - 0.5) * 0.7, own); }
      const gap = own() < 0.2 ? 1.7 + own() * 0.8 : 0.38 + own() * 0.5; if (gap > 1.5 && own() < 0.7) { const t = W(e * (x + w + gap / 2), r.v1 - 1.6); townTrees.push({ kind: pick(['autumn', 'bush', 'autumn']), at: [t[0], r.y - 0.1, t[1], 0.22 + own() * 0.12, own()] }); }
      cuts.push(x + w + gap / 2); x += w + gap;
    }
    if (room) { relic(show, r, e, end - room / 2 - 0.2); garden(r, e, x + 0.3, end); }
    S(SK.stone, Bx(0.3, 0.6, r.v1 - r.v0 - 0.6), 0x8b8475, e * (end + 0.42), r.y + 0.28, -(r.v0 + r.v1) / 2 - 0.3); S(SK.stone, RB(0.4, 0.09, r.v1 - r.v0 - 0.6, 0.02), 0xa39b8a, e * (end + 0.42), r.y + 0.62, -(r.v0 + r.v1) / 2 - 0.3);
    /* 前緣一段段錯開，看起來像不同年代砌的 */
    cuts.push(end + 0.6); for (let i = 0; i + 1 < cuts.length; i++) { const a = e * cuts[i], b = e * cuts[i + 1], off = i ? own() * 1.1 : 0, v0 = r.v0 + off, low = r.i ? rows[r.i - 1].y - 0.3 : Math.min(gy(a, v0 - 0.4), gy(b, v0 - 0.4), gy((a + b) / 2, v0 - 0.4)) - 1.2; terrace(Math.min(a, b), Math.max(a, b), v0, r.v1 + 0.3, r.y, low, true); }
    /* 巷口的燈桿：一盞紅燈籠 */
    for (let q = 6.5 + own() * 2; q < end - 1; q += 7.5 + own() * 2.5) { const X = e * q, V = r.v0 + 1.62; D(SK.wood, limb([X, r.y - 0.1, -V], [X, r.y + 2.9, -V], 0.055, 0.045, 7), 0x4a2f22); D(SK.wood, RB(0.06, 0.06, 0.8, 0.01), 0x4a2f22, X, r.y + 2.78, -V - 0.3); hang(X, r.y + 2.78, V + 0.6, 1.1); if (r.i < 4) pool(X, V + 0.6, 3.1); }
  }

  /* ---- 石階 ---- */
  for (const r of rows) terrace(-HALF - 0.42, HALF + 0.42, r.v0, r.v1 + 0.3, r.y, r.i ? rows[r.i - 1].y - 0.3 : gy(0, r.v0) - 1.2, false);
  flights.forEach((f, i) => {
    const n = Math.max(2, Math.round((f.yB - f.yA) / 0.165)), rise = (f.yB - f.yA) / n, tread = (f.vB - f.vA) / (n - 1), base = i ? f.yA - 0.05 : f.yA - 1; for (let k = 1; k < n; k++) { const y = f.yA + k * rise, V = f.vA + (k - 0.5) * tread; S(SK.stone, Bx(HALF * 2, y - base - 0.05, tread + 0.01), 0x857e70, 0, (y + base) / 2 - 0.03, -V); S(SK.flag, RB(HALF * 2, 0.07, tread + 0.05, 0.015), [0x9f9787, 0x979081, 0xa79f8e][(k * 5) % 3], 0, y - 0.03, -V + 0.02); }
    /* 兩旁的矮牆一階一階往上 */
    const m = Math.max(1, Math.round((f.vB - f.vA) / 1.25)); for (let k = 0; k < m; k++) { const V = lerp(f.vA, f.vB, (k + 0.5) / m), y = lerp(f.yA, f.yB, (k + 0.5) / m), l = (f.vB - f.vA) / m; for (const s of [-1, 1]) { S(SK.stone, Bx(0.32, y - base + 0.5, l), 0x8b8475, s * (HALF + 0.17), (y + 0.5 + base) / 2, -V); S(SK.stone, RB(0.4, 0.1, l + 0.04, 0.02), 0xa39b8a, s * (HALF + 0.17), y + 0.54, -V); } }
    if (i) D(SK.iron, limb([0, f.yA + 1.0, -f.vA], [0, f.yB + 0.95, -f.vB + 0.3], 0.028, 0.028, 7), 0x5a625e); if (i) for (let k = 0; k <= 5; k++) { const V = lerp(f.vA, f.vB - 0.3, k / 5), y = lerp(f.yA, f.yB, k / 5); D(SK.iron, limb([0, y - 0.05, -V], [0, y + 0.98, -V], 0.024, 0.024, 6), 0x5a625e); }
    /* 橫跨石階的燈籠串 */
    if (!i) return; const strings = Math.max(2, Math.round((f.vB - f.vA + 1.5) / 2.3)); for (let k = 0; k < strings; k++) {
      const V = lerp(f.vA - 0.6, f.vB - 0.5, k / (strings - 1)), y = lerp(f.yA, f.yB, clamp((V - f.vA) / (f.vB - f.vA), 0, 1)), top = y + 3.55, sag = u => top - 0.42 * (1 - (u * 2 - 1) ** 2); for (const s of [-1, 1]) D(SK.wood, limb([s * 2.12, y - 0.1, -V], [s * 2.12, top + 0.12, -V], 0.05, 0.042, 7), 0x6a2a20);
      D(SK.iron, tube(range(0, 1, 0.125).map(u => [lerp(-2.12, 2.12, u), sag(u), -V]), 0.011, 4, false, 10), 0x2a2522); for (const u of [0.14, 0.38, 0.62, 0.86]) hang(lerp(-2.12, 2.12, u), sag(u) + 0.02, V, 1.05); if (k % 2) pool(0, V, 2.6); }
    for (const s of [-1, 1]) RELIC.lantern(tool(body, s * 2.95, f.yA, f.vA - 1.15), light(s * 2.95, f.yA, f.vA - 1.15), 0, 0, 0);
  });
  /* 山腳的牌樓與石獅 */
  { const f = flights[0], V = H.gate = f.vA - 1.0, y = gy(0, V) - 0.04, G = RELIC.gate(tool(body, 0, y, V), 7.6); for (const [X, h, z] of G.hang) hang(X, y + h, V - z, 1.25); sign(H.st.name + '老街', 2.5, 0.52, '#e8c46a', 0, y + G.y, V - G.z); sign('平安', 1.5, 0.52, '#e8c46a', 0, y + G.y, V + G.z, Math.PI); for (const s of [-1, 1]) RELIC.lion(tool(body, 0, 0, 0), s * 5.0, gy(s * 5.0, V - 0.4) - 0.02, -(V - 0.4), 0, s); S(SK.flag, Bx(6.4, 0.5, 4.6), 0x9c9484, 0, y - 0.2, -V + 0.5); pool(0, V, 4.5); }

  { const a = rows[0].a, b = rows[0].b, V = H.foot - 1.1; for (let X = -a; X < b; X += 1.4) S(SK.gravel, Bx(1.46, 0.4, 1.75), 0x8d8371, X, (gy(X, V) + gy(X + 0.7, V)) / 2 - 0.16, -V); for (let X = -a + 3; X < b - 2; X += 9.5) if (Math.abs(X) > 7) { const y = gy(X, V + 1.5) - 0.05; RELIC.lantern(tool(small, X, y, V + 1.5), light(X, y, V + 1.5), 0, 0, 0); pool(X, V + 0.8, 2.6); const t = W(X + 4.6, V + 1.7); if (own() < 0.55) townTrees.push({ kind: pick(['autumn', 'bush', 'autumn']), at: [t[0], gy(X + 4.6, V + 1.7) - 0.12, t[1], 0.26 + own() * 0.12, own()] }); } }

  /* ---- 山頂的廟埕 ---- */
  {
    terrace(-C.a, -HALF - 0.42, C.v0, C.v1, C.y, last.y - 0.3, true); terrace(HALF + 0.42, C.b, C.v0, C.v1, C.y, last.y - 0.3, true); terrace(-HALF - 0.42, HALF + 0.42, C.v0, C.v1, C.y, last.y - 0.3, false);
    const V = C.v0 + 12.6, k = 1.18, T = RELIC.temple(tool(body, 0, C.y, V, 0, k), glazed(at(glass, 0, C.y, V, 0, k)), light(0, C.y, V, 0, k)); for (const [X, h, z] of T.hang) hang(X * k, C.y + h * k, V - z * k, 1.4); T.y *= k; T.z *= k; D(SK.board, RB(2.3, 0.74, 0.1, 0.02), 0x1f3a34, 0, C.y + T.y - 0.1, -V + T.z + 0.02); sign(pick(HILL_TEMPLES), 2.0, 0.56, '#e8c46a', 0, C.y + T.y - 0.1, V - T.z - 0.08);
    RELIC.burner(D, 0, C.y, -(C.v0 + 3.6)); for (const s of [-1, 1]) { RELIC.lion(tool(body, 0, 0, 0), s * 3.1, C.y, -(C.v0 + 2.1), 0, s); RELIC.lantern(tool(body, s * 4.9, C.y, C.v0 + 3.4), light(s * 4.9, C.y, C.v0 + 3.4), 0, 0, 0); const t = W(s * 12, C.v0 + 14); townTrees.push({ kind: s > 0 ? 'autumn' : 'broad', at: [t[0], C.y - 0.1, t[1], 0.62 + own() * 0.14, own()] }); }
    RELIC.pavilion(tool(body, 10.2, C.y, C.v0 + 5.2)); pool(0, C.v0 + 5, 6); pool(10.2, C.v0 + 5.2, 3); { const p = W(-9.5, C.v0 + 5.5); S(SK.stone, RB(2.2, 0.14, 1.0, 0.03), 0xa39b8a, -9.5, C.y + 0.74, -(C.v0 + 5.5)); for (const s of [-0.75, 0.75]) S(SK.stone, RB(0.4, 0.7, 0.7, 0.03), 0x8f8879, -9.5 + s, C.y + 0.33, -(C.v0 + 5.5)); standFolk(p[0] + H.nx * 1.3, C.y, p[1] + H.nz * 1.3, H.ry + 0.4, own); }
    for (const [X, v, r] of [[-0.7, 2.6, Math.PI], [1.0, 5.4, Math.PI + 0.2], [8.6, 4.4, 0.3], [-3.2, 7.2, 2.4]]) { const p = W(X, C.v0 + v); standFolk(p[0], C.y, p[1], H.ry + r + (own() - 0.5) * 0.4, own); }
  }

  /* 空地四周：碎石鋪面、灌木、長凳與盆栽 */
  function garden(r, e, x0, x1) {
    const w = x1 - x0, X = e * (x0 + x1) / 2, back = r.v1 - 0.9; S(SK.gravel, Bx(w - 0.5, 0.06, r.v1 - r.v0 - 4.4), 0x8d8473, X, r.y + 0.01, -(r.v0 + r.v1 + 3.6) / 2); S(SK.stone, RB(w - 0.4, 0.14, 0.2, 0.03), 0xa39b8a, X, r.y + 0.04, -r.v0 - 4.0);
    for (let q = 0.8; q < w - 0.5; q += 1.1 + own() * 0.7) { const t = W(e * (x0 + q), back + own() * 0.3); townTrees.push({ kind: 'bush', at: [t[0], r.y - 0.12, t[1], 0.42 + own() * 0.26, own()] }); }
    wst.bench(at(small, e * (x0 + 1.3), r.y, r.v0 + 4.6), 0, 0, 0, 0); put('potA', e * (x0 + 0.4), r.y, r.v0 + 4.5, 0, 1.3); put('planter', e * (x1 - 1.1), r.y, r.v0 + 4.4, 0, 1);
  }
  /* 空地上的老物件。X 是中心，V 是前後位置 */
  function relic(kind, r, e, q) {
    const X = e * q, V = r.v0 + 6.8, y = r.y, T = (v, a) => tool(body, X, y, v || V, a), L = light(X, y, V), text = (t, w, h, dy, dz, fg) => { const p = W(X, V - dz), m = carved(t, w, h, fg || '#3a2f26'); m.position.set(p[0], y + dy, p[1]); m.rotation.y = H.ry; world.add(m); TOWN_LOD.push([m.position, m, 90]); };
    if (kind === 'well') { RELIC.well(T(0, 0.3)); put('potA', X + 1.7, y, V - 0.6, 0, 1.2); put('logs', X - 0.4, y, r.v1 - 1.2, 0, 1); }
    else if (kind === 'shrine') { RELIC.shrine(T(), L); pool(X, V - 1, 2.4); const t = W(X + 0.4, r.v1 - 1.9); townTrees.push({ kind: 'broad', at: [t[0], y - 0.1, t[1], 0.46, own()] }); const p = W(X - 0.2, V - 2.3); standFolk(p[0], y, p[1], H.ry + Math.PI, own); }
    else if (kind === 'tablet') { const p = RELIC.tablet(T()); text('開山紀念碑', 0.34, 1.35, p.y, p.z); }
    else if (kind === 'buddhas') { RELIC.buddhas(T(r.v1 - 1.6), 5); const t = W(X + 1.6, r.v1 - 3.4); townTrees.push({ kind: 'autumn', at: [t[0], y - 0.1, t[1], 0.34, own()] }); RELIC.milestone(tool(body, X - 1.7, y, r.v0 + 5)); }
    else if (kind === 'pavilion') RELIC.pavilion(T(V - 0.6));
    else if (kind === 'stall') { RELIC.stall(tool(small, X, y, V), L, pick([0xa8322a, 0x2f5a5e, 0xb9782a])); const p = W(X + 0.3, V - 1.9); standFolk(p[0], y, p[1], H.ry + Math.PI - 0.3, own); }
    else if (kind === 'tree') { const t = W(X, V + 1); townTrees.push({ kind: 'autumn', at: [t[0], y - 0.1, t[1], 0.5, own()] }); S(SK.stone, lathe([[1.15, 0], [1.15, 0.42], [0.9, 0.42], [0.9, 0.3], [0, 0.3]], 20), 0x958e7e, X, y, -V - 1); }
    else if (kind === 'cart') { /* 運礦的小台車，鋪著一小段軌道 */
      const A = tool(small, X, y, V), l = 4.6; S(SK.gravel, Bx(l + 0.2, 0.08, 1.7), 0x6f685c, X, y + 0.03, -V); for (let i = 0; i < 7; i++) A(SK.wood, RB(0.2, 0.12, 1.4, 0.015), 0x55422f, lerp(-l / 2 + 0.2, l / 2 - 0.2, i / 6), 0.1, 0); for (const s of [-1, 1]) A(SK.iron, RB(l, 0.1, 0.06, 0.01), 0x6e655c, 0, 0.2, s * 0.38); wst.cart(at(small, X, y, V), 0.5, 0.22, 0, Math.PI / 2, own); wst.cart(at(small, X, y, V), -1.1, 0.22, 0, Math.PI / 2, own);
      for (const s of [-1, 1]) A(SK.wood, RB(0.09, 1.7, 0.09, 0.01), 0x5a4030, 1.9 + s * 0.45, 0.8, 1.2); A(SK.board, RB(1.15, 0.7, 0.05, 0.01), 0x8a6a48, 1.9, 1.3, 1.22); sign('礦坑遺跡', 1.02, 0.34, '#f0e4c8', X + 1.9, y + 1.36, V - 1.255);
    } else if (kind === 'mill') { /* 水車：水從上一層的牆頭沿木槽流下來 */
      const R = 2.0, h = RELIC.wheelFrame(T(), R), p = W(X, V), hold = new THREE.Group(), m = new THREE.Mesh(RELIC.wheel(R), vcMat); m.castShadow = m.receiveShadow = true; hold.position.set(p[0], y + h, p[1]); hold.rotation.y = H.ry; hold.add(m); world.add(hold); HILL.wheels.push(m);
      const up = rows[r.i + 1] || C, top = y + h + R + 0.3, B = tool(body, 0, 0, 0), x1 = X + e * (R + 2.2), t0 = Math.max(top + 0.25, Math.min(up.y - 0.4, top + 1.2)); B(SK.wood, limb([x1, t0 - 0.25, -V], [X + e * 0.35, top, -V], 0.05, 0.05, 6), 0x5e4836); const a = Math.atan2(t0 - top, x1 - X - e * 0.35), l = Math.hypot(t0 - top, x1 - X - e * 0.35), mx = (x1 + X + e * 0.35) / 2, my = (t0 + top) / 2; B(SK.board, Bx(l, 0.05, 0.5), 0x6e543e, mx, my, -V, 0, 0, a); for (const s of [-1, 1]) B(SK.board, Bx(l, 0.26, 0.05), 0x6e543e, mx, my + 0.1, -V + s * 0.25, 0, 0, a); B(SK.glass, Bx(l, 0.02, 0.44), 0x7fa0a4, mx, my + 0.12, -V, 0, 0, a); for (const s of [-1, 1]) B(SK.wood, limb([x1 - e * 0.3, y - 0.2, -V + s * 0.5], [x1 - e * 0.3, t0 - 0.1, -V + s * 0.22], 0.07, 0.06, 7), 0x5e4836);
      B(SK.board, Bx(0.5, 0.06, r.v1 - V), 0x6e543e, x1, t0 + 0.02, -(r.v1 + V) / 2); for (const s of [-1, 1]) B(SK.board, Bx(0.05, 0.26, r.v1 - V + 0.5), 0x6e543e, x1 + s * 0.25, t0 + 0.12, -(r.v1 + V) / 2 + 0.2); B(SK.glass, Bx(0.44, 0.02, r.v1 - V + 0.4), 0x7fa0a4, x1, t0 + 0.14, -(r.v1 + V) / 2 + 0.2);
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.0), fallMat), c = W(X + e * 0.3, V); w.position.set(c[0], top - 0.42, c[1]); w.rotation.y = H.ry; world.add(w);
    }
  }

  /* ---- 街上的人 ---- */
  for (const r of rows) { const ST = { at: (q, o) => { const p = W(q, r.v0 + o); return [p[0], r.y, p[1]]; }, across: () => H.ry, walk: [-r.a + 1.5, r.b - 1.5], lanes: [2.35, 3.15], blocks: [{ q: 0, o: 4.2, r: 0.6 }] }; for (let i = 0, n = Math.round((r.a + r.b) / (r.i ? 24 : 18)); i < n; i++) addWalker(ST, own, lerp(ST.walk[0], ST.walk[1], (i + own()) / n), { home: false }); }
  { const ST = { at: (q, o) => { const p = W(o, q); return [p[0], floor(o, q), p[1]]; }, across: () => H.ry + Math.PI / 2, walk: [flights[0].vA - 3, C.v0 + 2], lanes: [-0.95, 0.95], blocks: [] }; for (let i = 0; i < 7; i++) addWalker(ST, own, lerp(ST.walk[0], ST.walk[1], (i + own()) / 7), { home: false, alone: i % 2 > 0 }); }

  /* ---- 畫出來 ---- */
  meshOf(body, vcMat); { const cells = new Map(); for (const it of small) { it[0].computeBoundingSphere(); const c = it[0].boundingSphere.center, k = Math.floor(c.x / 46) + ',' + Math.floor(c.z / 46); (cells.get(k) || cells.set(k, []).get(k)).push(it); } for (const l of cells.values()) { const m = meshOf(l, vcMat); TOWN_LOD.push([m.geometry.boundingSphere.center, m, 130 + m.geometry.boundingSphere.radius]); } }
  meshOf(glass, windowMat, null, false); meshOf(lamps, lampMat, null, false); lightPools(pools); bag.flush(120);
  const spots = hung.map(([x, y, z, s], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, i * 1.7, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); return [dummy.matrix.clone(), 0xffffff]; }), near = [], trim = [], far = []; flushIM(spots, LANTERN.body, lanternMat, false, null, 40, near); flushIM(spots, LANTERN.trim, vcMat, false, null, 40, trim); flushIM(spots, LANTERN.far, lanternMat, false, null, 40, far);
  near.forEach((m, i) => { const b = m.geometry.boundingSphere; for (const o of [m, trim[i], far[i]]) { const k = SMALL_LOD.findIndex(e => e[1] === o); if (k >= 0) SMALL_LOD.splice(k, 1); } TOWN_LOD.push([b.center, m, 34 + b.radius, far[i]], [b.center, trim[i], 34 + b.radius]); }); /* 遠看也要看得到燈籠 */
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([].concat(...hung.map(([x, y, z, s]) => [x, y - 0.3 * s, z])), 3)); world.add(new THREE.Points(g, lanternHalo)); }
  H.rows_ = rows; H.court = C; if (!HILL.view) HILL.view = H; HILL.towns.push(H);
}
/* 天燈：每張地圖一組，放在離起點最近的山城 */
function releaseLanterns() {
  const H = HILL.view; if (!H) return; const own = mulberry32(seed ^ 0x7c1), n = 26, g = new THREE.BufferGeometry(); g.attributes = SKY_LANTERN.attributes; g.userData.shared = true; const m = HILL.lanterns = new THREE.InstancedMesh(g, skyLanternMat, n); m.frustumCulled = false; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); world.add(m);
  HILL.sky = Array.from({ length: n }, (_, i) => { const p = hillAt(H, (own() - 0.5) * 22, H.court.v0 + 2 + own() * 6); return { x: p[0], z: p[1], y: H.court.y + 1.6, t: (i + own()) / n * 95, v: 0.85 + own() * 0.45, a: own() * 6.28, s: 0.8 + own() * 0.4 }; });
}
function updHill(dt) {
  for (const w of HILL.wheels) w.rotation.z -= dt * 0.5; const m = HILL.lanterns; if (!m) return; m.visible = skyLanternMat.emissiveIntensity > 0.05; if (!m.visible) return;
  HILL.sky.forEach((l, i) => { l.t = (l.t + dt) % 95; const t = l.t, k = l.s * smooth(0, 2.5, t) * smooth(95, 80, t); dummy.position.set(l.x + Math.sin(l.a) * t * 0.35 + Math.sin(t * 0.21 + l.a) * 2.2 + t * 0.22, l.y + t * l.v, l.z + Math.cos(l.a) * t * 0.3 + Math.cos(t * 0.17 + l.a) * 2.2); dummy.rotation.set(Math.sin(t * 0.6 + l.a) * 0.06, l.a, Math.cos(t * 0.5) * 0.06); dummy.scale.setScalar(Math.max(k, 0.001)); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); dummy.rotation.set(0, 0, 0); m.instanceMatrix.needsUpdate = true;
}
/* 山城和西部街屋的屋頂高度：環繞視角轉到這裡時，鏡頭要抬到屋頂上面 */
function roofsAt(x, z) {
  let y = -1e9; const over = (h, k) => { if (k > 0) y = Math.max(y, lerp(groundY(x, z) + 2.2, h, k)); };
  for (const H of HILL.towns) { const dx = x - H.x, dz = z - H.z, X = dx * H.ax + dz * H.az, V = -(dx * H.nx + dz * H.nz); if (V < H.foot - 3 || V > H.court.v1 + 4) continue; const c = V >= H.court.v0, r = !c && H.rows_.find(q => V < q.v1) || H.rows_[H.rows_.length - 1], a = c ? 16 : r.a, b = c ? 16 : r.b; over(H.floor(X, V) + 9.5, smooth(H.foot - 3, H.foot + 4, V) * smooth(-a - 4, -a, X) * smooth(b + 4, b, X)); }
  for (const r of WEST.roofs) { const dx = x - r.x, dz = z - r.z, c = Math.cos(r.ry), s = Math.sin(r.ry); over(landY(x, z) + r.h, smooth(r.hw + 3, r.hw, Math.abs(dx * c - dz * s)) * smooth(r.hd + 4, r.hd, Math.abs(dx * s + dz * c))); }
  return y;
}
