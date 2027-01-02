/* 高壩與水庫：弧形的石砌重力壩橫跨整個峽谷，壩頂是一排拱撐著的道路。中間三孔溢洪道，水從閘門下面翻出去，沿著壩面滑進河裡；
   旁邊五支壓力鋼管從壩腰的閥室通到廠房。壩後的河谷淹成水庫，水裡立著取水塔。選地點和廠房在 hydro.js */
'use strict';

/* bend 是壩頂弧線的半徑，deck 是路面比水庫的水面高多少，gate 是溢洪道的中心離河道中線多遠，spill 是它的半寬 */
const DAM = { bend: 230, deck: 4.2, gate: 29, spill: 13.5 };
/* 沿著壩頂弧線走 s 公尺、往下游 o 公尺的地方，傳回 [X, Z] */
const damAt = (s, o) => { const a = s / DAM.bend, r = DAM.bend - o; return [r * Math.sin(a), DAM.bend - r * Math.cos(a)]; };
/* 下游的壩面：離壩頂 t 公尺深的地方往外斜出多少 */
const damFace = t => { const q = Math.max(0, t - 5); return 7.5 + 0.52 * q * q / (q + 5); };
const damFront = (X, t) => DAM.bend - Math.sqrt((DAM.bend - damFace(t)) ** 2 - X * X);

/* 溢洪道的水面：離壩頂 t 公尺遠的地方，比河面高多少。先順著圓滑的頂端翻下去，再沿著斜坡，到底下彎平。P 是水庫比河面高多少 */
function spillway(P) {
  const a = 5.2, h = P - 1.1 - 0.2 * a ** 1.9, b = a + (h - 7) * 0.56, end = b + 7.4;
  return { end, y: t => t < a ? P - 1.1 - 0.2 * Math.max(0, t) ** 1.9 : t < b ? h - (t - a) / 0.56 : t < end ? 0.4 + 6.6 * ((end - t) / 7.4) ** 2 : 0.4 };
}

/* ---------- 水庫 ---------- */
/* 這裡是不是水庫的水面 */
function drowned(x, z) { const A = HYDRO.lake, q = A ? groundCell(x, z) : -1; return q >= 0 && A.mask[q] === 1; }
/* 從壩的上游開始淹水，淹到 P 公尺高。水會從別的山谷漏出去、或淹到鐵道和房子，就傳回 null */
function floodValley(C, P, free) {
  const G = GROUND, w = G.seg + 1, top = waterY + P, mask = new Uint8Array(w * w), list = [groundCell(...C.at(0, -30))], R = DAM.bend; mask[list[0]] = 1;
  for (let n = 0; n < list.length; n++) {
    const q = list[n], i = q % w, j = (q - i) / w; if (n > 9000) return null; if (i < 1 || j < 1 || i > w - 2 || j > w - 2) continue;
    for (const k of [q - 1, q + 1, q - w, q + w]) {
      if (mask[k] || G.y[k * 3 + 1] > top) continue; const x = G.y[k * 3], z = G.y[k * 3 + 2], [X, Z] = C.to(x, z); if (Math.abs(X) < 185 && Z > -40 && R - Math.hypot(X, Z - R) > -2.5) { if (Z > 60) return null; continue; } /* 被壩擋住 */
      if (Z > 90 || trackDist(x, z) < 45 || n % 5 === 0 && !free([x, z], 45)) return null; mask[k] = 1; list.push(k);
    }
  }
  /* 岸邊多留一格，樹和房子不要貼著水 */
  for (const q of list.slice()) for (const k of [q - 1, q + 1, q - w, q + w]) if (k >= 0 && k < mask.length) mask[k] = 1;
  return { mask, top };
}
/* 鋪上水庫的水面。山壁的細節做好以後才量水深，岸邊才接得起來。倒影是替河面算的，水庫不能用：畫倒影的時候水庫也在畫面裡，會變成自己讀自己 */
const lakeMat = keep(new THREE.ShaderMaterial({ transparent: true, vertexShader: WATER.mat.vertexShader, fragmentShader: WATER.mat.fragmentShader, uniforms: Object.assign({}, WATER.mat.uniforms, { useRef: { value: 0 }, tRef: { value: null } }) }));
function fillLake() {
  const C = HYDRO.view, A = HYDRO.lake; if (!C) return; const G = GROUND, w = G.seg + 1, R = DAM.bend, pos = [], deep = [], idx = [], at = new Map();
  const point = q => { let n = at.get(q); if (n !== undefined) return n; let x = G.y[q * 3], z = G.y[q * 3 + 2]; const [X, Z] = C.to(x, z), d = Math.hypot(X, Z - R), dry = Math.abs(X) < 200 && Z > -40 && d < R - 1; deep.push(dry ? 9 : A.top - groundY(x, z)); if (dry) [x, z] = C.at(X * (R - 1) / d, R + (Z - R) * (R - 1) / d); /* 壩裡面的點拉回上游那一面 */ n = pos.length / 3; pos.push(x, A.top, z); at.set(q, n); return n; };
  const inside = q => { const [X, Z] = C.to(G.y[q * 3], G.y[q * 3 + 2]); return Math.abs(X) < 200 && Z > -40 && Math.hypot(X, Z - R) < R - 1; };
  for (let q = 0; q < w * (w - 1); q++) { if (q % w === w - 1) continue; const c = [q, q + w, q + 1, q + w + 1]; if (!c.some(k => A.mask[k]) || c.every(inside)) continue; const [a, b, d, e] = c.map(point); idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(deep, 1)); g.setIndex(idx); world.add(new THREE.Mesh(g, lakeMat));
}

/* ---------- 壩體 ---------- */
/* 一段壩面：切成細格，染上水從石縫滲出來留下的黑痕、石灰結成的白痕，以及水邊的青苔。s 是這一段在壩頂的哪裡 */
function damSkin(w, foot, Y, s, N) {
  const cols = 14, rows = range(0, Y - foot, 2.4), pos = [], nor = [], shade = [], idx = [];
  rows.forEach((t, j) => { for (let i = 0; i <= cols; i++) {
    const x = (i / cols - 0.5) * w, u = s + x, lean = (damFace(t + 0.5) - damFace(t - 0.5)), l = Math.hypot(1, lean), leak = [14.5, 36].reduce((a, c) => t > c ? Math.max(a, Math.exp((c - t) / 15)) : a, 0);
    pos.push(x, Y - t, damFace(t)); nor.push(0, lean / l, 1 / l);
    shade.push((0.80 + 0.36 * N(u / 21, t / 15 + 7, 2)) * (1 - 0.55 * leak * smooth(0.46, 0.74, N(u * 0.52, t * 0.018 + 3, 2))) * (1 + 0.30 * leak * smooth(0.60, 0.80, N(u * 0.66 + 90, t * 0.015, 1))) * lerp(0.5, 1, smooth(0.5, 7, Y - t - 3 * N(u / 5, 2, 1))));
    if (i && j) { const q = j * (cols + 1) + i, p = q - cols - 1; idx.push(p - 1, q - 1, p, q - 1, q, p); }
  } });
  const g = rawGeo(pos, nor); g.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1)); g.setIndex(idx); return g;
}
function damModel(C, K, glow) {
  const T = HYDRO_TONE, { side: e, P, ends, y: base } = C, Y = P + DAM.deck, hw = DAM.spill, X0 = -e * DAM.gate, out = hw + 6.6, arc = X => Math.asin(X / DAM.bend) * DAM.bend, water = spillway(P), N = makeNoise(mulberry32(seed ^ 0x6b3d)), put = (k, s, g, c, ...a) => k.S(as(s, g), c, ...a);
  /* 壩面用一公尺多高的大石塊；shift 讓每一段的石縫錯開 */
  const big = (g, shift) => { bakeSkin(g, SK.ashlar); const o = g.attributes.surf; for (let i = 0; i < o.count; i++) o.setXY(i, o.getX(i) / 2.4 + shift, o.getY(i) / 2.4); return as(SK.ashlar, g); };
  const low = s => Math.min(...[-3, 8, 20, 32, 44].map(o => { const p = C.at(...damAt(s, o)); return coarseY(p[0], p[1]); })) - base - 12; /* 插進岩盤多深 */
  const kitAt = s => { const [X, Z] = damAt(s, 0); return turnKit(K, X, 0, Z, -s / DAM.bend); };
  const slope = (t0, t1, more) => range(t0, Math.max(t0 + 1, t1), 3).map(t => [damFace(t) + more, Y - t]);

  for (const [a, b] of [[-ends[0], arc(X0 - out)], [arc(X0 + out), ends[1]]]) {
    const n = Math.max(1, Math.round((b - a) / 13)), w = (b - a) / n, span = w / 3 - 1.25, r = span / 2, back = w * 1.018, half = z => w / 2 * (1 - z / DAM.bend); /* 靠水庫那一側的弧比較長 */
    for (let i = 0; i < n; i++) {
      const s = a + (i + 0.5) * w, k = kitAt(s), foot = low(s), shift = (i * 7.3 + a) % 90;
      k.S(big(sidePlate([[-3.5, foot], ...slope(0, Y - foot, -1).reverse(), [-3.5, Y]], [], back), shift), T.dam); k.S(big(damSkin(w + 0.06, foot, Y, s, N), shift), T.dam);
      /* 壩頂：一排拱撐著往外挑的道路 */
      const arches = [-1, 0, 1].map(j => j * w / 3); k.S(big(plate(boxPts(-w / 2, Y - 13.5, w / 2, Y - 0.3), arches.map(x => shifted(openingPts(span, 9.6, r), x, Y - 12)), 2.6), shift), T.stone, 0, 0, 8.7);
      for (const x of arches) { put(k, SK.plaster, arcBand(r, r + 0.5, -Math.PI / 2, Math.PI / 2, 0.3, 10), T.dress, x, Y - 2.4 - r, 10.05); k.L(Sp(0.17, 6, 5), 0, x, Y - 3.2, 8.4); }
      put(k, SK.flag, deckOf([[-half(-3.65), -3.65], [half(-3.65), -3.65], [half(10.25), 10.25], [-half(10.25), 10.25]], Y - 0.33, Y + 0.01), T.dress); put(k, SK.plaster, RB(w, 0.55, 0.9, 0.06), T.dress, 0, Y - 0.5, 10.2); balustrade(turnKit(k, 0, 0, 10, 0), -w / 2, w / 2, Y, 0);
      put(k, SK.ashlar, Bx(back, 1.1, 0.5), T.stone, 0, Y + 0.5, -3.3); put(k, SK.plaster, RB(back, 0.2, 0.74, 0.05), T.dress, 0, Y + 1.12, -3.3);
      for (const t of [14.5, 36]) if (Y - t > foot + 8) put(k, SK.plaster, RB(w, 0.7, 1.1, 0.08), T.dress, 0, Y - t, damFace(t) + 0.2);
      if (i % 2) { lampPostHQ(turned(k.S, 0, Y, -2.5, Math.PI), turned(k.L, 0, Y, -2.5, Math.PI)); glow(C.at(...damAt(s, -2.5)), Y + 4.2, 5); }
    }
    /* 直立的扶壁，把壩面分成一段一段 */
    for (let i = 0; i <= n; i++) { const s = a + i * w, foot = low(s); if (Y - foot < 20) continue; kitAt(s).S(big(sidePlate([[-1, foot], ...slope(17, Y - foot, 1.7).reverse(), [damFace(15), Y - 15], [-1, Y - 15]], [], 2.6), i * 5.1), T.stone); }
  }
  gates(); ends.forEach((s, i) => gatehouse((i ? 1 : -1) * (s - 7), i ? -1 : 1)); intake(); pipes();

  /* 溢洪道：三孔閘門，上面是啟閉機房，兩旁是方塔 */
  function gates() {
    const Z0 = damAt(arc(X0), 0)[1], g = turnKit(K, X0, 0, Z0, 0), up = turnKit(g, 0, Y, 0, 0), deep = -14, bays = [-9.8, 0, 9.8];
    g.S(big(sidePlate([[-3.5, deep], [water.end + 5, deep], ...range(0, water.end + 5, 1.2).map(t => [t, water.y(t) - 0.1]).reverse(), [-3.5, P - 1.2]], [], hw * 2), 3), T.wet);
    for (const s of [-1, 1]) put(g, SK.ashlar, sidePlate([[-5.6, Y - 0.3], [7, Y - 0.3], [7.4, P - 2], [10.6, P - 9], [11, P - 15], [-5.6, P - 15]], [], 2.4), T.stone, s * 4.9);
    put(g, SK.ashlar, plate(boxPts(-hw, P - 3, hw, Y - 0.3), bays.map(x => shifted(openingPts(7.4, 6.2, 2.2), x, P - 3)), 6.4), T.stone, 0, 0, 6.8); for (const x of bays) { archStones(turned(g.S, 0, 0, 10, 0), x, P - 3, 7.4, 6.2, 2.2, T.dress); for (let i = 0; i < 4; i++) put(g, SK.paint, RB(7.3, 0.96, 0.3 + (i % 2) * 0.16, 0.04), T.gate, x, P - 0.1 + i, 2.5); for (const o of [-2.4, 2.4]) put(g, SK.iron, Bx(0.4, 5, 0.4), T.iron, x + o, P + 1.9, 2.9); }
    put(up, SK.flag, Bx(hw * 2, 0.34, 13.9), T.dress, 0, -0.16, 3.3); put(up, SK.plaster, RB(hw * 2, 0.55, 0.9, 0.06), T.dress, 0, -0.5, 10.2); balustrade(turnKit(up, 0, 0, 10, 0), -hw, hw, 0, 0);
    archBlock(up, 0, -1.3, { w: 25.4, d: 5, foot: -1, top: 8.2, s: 0.6, plinth: 1.1, wide: 0.9, piers: (i, len) => i % 2 ? [] : range(-3, 3, 1).map(j => j * 4.05), rows: [{ y: 1.7, w: 2.0, h: 4.7, n: [6, 1], gap: 4.05 }] }); gableRoof(up, 0, -1.3, 26.4, 6.6, 8.9, 4.2, T.slate);
    for (const s of [-1, 1]) {
      const X = s * (hw + 3.3), t = range(14, Y + 12, 3); g.S(big(sidePlate([[-4.4, -12], ...t.map(q => [damFace(q) + 3.4, Y - q]).reverse(), [11, Y - 12], [11, Y], [-4.4, Y]], [], 6.6), s * 9), T.stone, X);
      archBlock(up, X, 0.1, { w: 6.8, d: 8.6, foot: -1, top: 16, s: 0.7, plinth: 1.4, bands: [6.4, 11.4], wide: 1, piers: (i, len) => [-len / 2 + 0.5, len / 2 - 0.5], rows: [{ y: 1.9, w: 1.5, h: 3.9, n: [1, 1] }, { y: 7.2, w: 1.5, h: 3.3, n: [1, 1] }, { y: 12, w: 0.95, h: 2.4, n: [2, 2], gap: 1.9 }] }); pyramidRoof(up, X, 0.1, 5.3, 17, 10.5, T.copper); glow(C.at(X0 + X, Z0 + 6), Y + 6, 6);
      put(up, SK.flag, Bx(6.8, 0.34, 13.9), T.dress, X, -0.16, 3.3); put(up, SK.plaster, RB(6.8, 0.55, 0.9, 0.06), T.dress, X, -0.5, 11.1); put(up, SK.ashlar, Bx(6.6, 1.1, 0.5), T.stone, X, 0.5, 10.7);
      /* 導水牆：擋住水，不讓它濺到兩旁 */
      put(g, SK.ashlar, sidePlate([[6, deep], [water.end + 16, deep], [water.end + 16, 3.4], ...range(6, water.end, 2).map(q => [q, water.y(q) + 3.2]).reverse()], [], 1.6), T.stone, s * (hw + 0.8)); g.S(roundSkin(lathe([[1.9, deep], [1.6, 3.8], [1.95, 4.1], [1.95, 4.7], [0, 6.4]], 22), SK.ashlar, 1.8), T.base, s * (hw + 0.8), 0, water.end + 16);
    }
  }
  /* 壩的兩端：道路穿過一座石造的門樓，進到山裡 */
  function gatehouse(s, inward) {
    const k = turnKit(kitAt(s), 0, Y, 0, 0); archBlock(k, 0, 3.3, { w: 9.6, d: 14.6, foot: -16, top: 11.4, s: 0.8, plinth: 1.6, bands: [7.2], wide: 1.1, piers: (i, len) => [-len / 2 + 0.6, len / 2 - 0.6], hide: (i, q) => i === (inward > 0 ? 1 : 3), rows: [{ y: 2.4, w: 1.7, h: 4.3, n: [1, 3], gap: 3.6 }, { y: 8, w: 1.0, h: 2.1, n: [3, 4], gap: 2.3 }] }); gableRoof(k, 0, 3.3, 11, 16.4, 12.2, 7, T.copper);
    const d = turnKit(k, inward * 4.8, 0, 3.3, inward * Math.PI / 2); put(d, SK.paint, pane(openingPts(5.2, 6.2, 2.6)), T.dark, 0, 0.02, 0.05); voussoirs(d, 0, 3.6, 2.6, 0.8, 0.5, T.dress);
  }
  /* 取水塔：立在水庫裡的圓塔，和壩頂之間有一座石橋 */
  function intake() {
    const X = e * 21, k = turnKit(K, X, Y, damAt(arc(X), 0)[1], 0), Z = -26; roundTower(k, 0, Z, { r: 5.2, foot: -18, top: 8.4, cap: 15, hat: true, rows: [1.6], face: [0.7, -0.7, 1.9, -1.9, Math.PI], bands: [6], w: 1.5, h: 4, kind: 'two', tone: T.copper, col: T.stone }); glow(C.at(X, Z + 8), Y + 5, 6);
    put(k, SK.ashlar, sidePlate([[Z + 4.4, -12], [-3, -12], [-3, -0.3], [Z + 4.4, -0.3]], [-16.4, -7.8].map(z => shifted(openingPts(7, 10.4, 3.5), z, -12)), 4.4), T.stone); put(k, SK.flag, Bx(4.9, 0.34, -3 - Z - 4.4), T.dress, 0, -0.16, (Z + 1.4) / 2); for (const s of [-1, 1]) { put(k, SK.ashlar, Bx(0.4, 1.0, -3 - Z - 4.4), T.stone, s * 2.2, 0.45, (Z + 1.4) / 2); put(k, SK.plaster, RB(0.6, 0.18, -3 - Z - 4.4, 0.05), T.dress, s * 2.2, 1.02, (Z + 1.4) / 2); }
  }
  /* 壓力鋼管：從壩腰的閥室出來，貼著壩面下到廠房。底下每隔一段有鞍座，管子上箍著一圈圈的鋼環 */
  function pipes() {
    const mid = C.hall, F = HYDRO.floor, at = F + 0.60 * (Y - F), back = C.zc - 13.7, far = 22, Z = damFront(far, Y - at) - 0.6, k = turnKit(K, mid, at, Z, 0); archBlock(k, 0, 0, { w: 37, d: 9, foot: -9.5, top: 6.6, s: 0.7, plinth: 1, wide: 1, piers: (i, len) => i % 2 ? [len / 2 - 0.5] : range(-2.5, 2.5, 1).map(j => j * 6.8 * 1.06), rows: [{ y: 1.5, w: 1.6, h: 3.6, n: [10, 0], gap: 3.6 }] }); gableRoof(k, 0, 0, 38, 10.6, 7.3, 4.4, T.slate);
    for (let i = -2; i <= 2; i++) {
      const X = mid + i * 6.8, skin = h => damFront(X, Y - h) + 4, line = [[X, at - 5.4, Z + 2], [X, at - 5.5, Z + 5.4], ...range(at - 10, F + 11, 5).map(h => [X, h, skin(h)]), [X, F + 5.2, Math.max(skin(F + 7), back - 6.5)], [X, F + 3.6, back - 1.5], [X, F + 3.6, back + 3]]; K.S(as(SK.paint, tube(line, 2.0, 26, false, line.length * 5)), T.pipe);
      put(K, SK.plaster, latheZ([[2, -1], [2.9, -1], [2.9, 0.4], [2.5, 0.7], [2, 0.5]], 28), T.dress, X, at - 5.5, Z + 4.6);
      for (let j = 2; j < line.length - 2; j++) { const p = line[j], q = line[j + 1], l = Math.hypot(q[1] - p[1], q[2] - p[2]), a = Math.atan2(p[1] - q[1], q[2] - p[2]); for (const u of [0, 0.5]) { const m = [X, lerp(p[1], q[1], u), lerp(p[2], q[2], u)]; K.S(as(SK.paint, limb(m, [X, m[1] + (q[1] - p[1]) / l * 0.24, m[2] + (q[2] - p[2]) / l * 0.24], 2.2, 2.2, 26)), T.tank); } if (j < line.length - 3) put(K, SK.ashlar, Bx(5, 3.4, 1.3), T.stone, X, p[1] - Math.cos(a) * 1.5, p[2] - Math.sin(a) * 1.5, a); }
    }
  }
}
