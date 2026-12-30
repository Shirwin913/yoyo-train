/* 沙漠植物：柱狀仙人掌、叢生的管風琴仙人掌、金鯱、仙人掌果、龍舌蘭、鼠尾草與乾草叢。
   近看有真的稜溝和一根根的刺，拉遠換成簡單的模型 */
'use strict';

/* 每個頂點除了位置和顏色，另外記 grow = (稜頂 0–1 或掌片的左右, 沿著莖的公尺數, 離地高度, 種類)。
   種類：0 只用顏色、1 有稜的莖、2 掌片、3 龍舌蘭的葉子、4 刺 */
const DK = { plain: 0, rib: 1, pad: 2, blade: 3, spine: 4 };
class Growth {
  constructor() { this.P = []; this.N = []; this.C = []; this.G = []; }
  v(p, n, c, g) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(c.r, c.g, c.b); this.G.push(g[0], g[1], g[2], g[3]); }
  tri(a, b, c) { this.v(...a); this.v(...b); this.v(...c); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  done() { const g = rawGeo(this.P, this.N); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('grow', new THREE.Float32BufferAttribute(this.G, 4)); g.userData.keep = true; return g; }
}
const dCol = h => new THREE.Color(h);
/* 一根刺：從 p 往 d 方向的細三角形，兩個方向各一片才不會從側面消失 */
function spine(B, p, d, l, w, col, high) {
  const k = Math.hypot(...d) || 1, u = d.map(x => x / k), a = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]], m = Math.hypot(...s) || 1;
  const t = p.map((x, i) => x + u[i] * l), g = [0, 0, high, DK.spine], n = [u[0] * 0.4, 0.9, u[2] * 0.4]; B.tri([p.map((x, i) => x - s[i] / m * w), n, col, g], [p.map((x, i) => x + s[i] / m * w), n, col, g], [t, n, col, g]);
}
/* 有稜的莖。path 是中心線，radius(t) 是粗細；ribs 是稜的數目，fine 是細緻程度（0 是遠景） */
function ribbedStem(B, thorns, path, radius, ribs, o) {
  const c = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5), len = c.getLength(), rnd = mulberry32(o.key || 1), fine = o.fine, per = fine ? 5 : 2, around = ribs * per, rings = Math.max(3, Math.round(len / (fine ? 0.085 : 0.4))), dome = fine ? 7 : 3, rows = [];
  let U = new THREE.Vector3(1, 0, 0); const T = new THREE.Vector3(), V = new THREE.Vector3(), pos = new THREE.Vector3(); const depth = o.depth || 0.2;
  for (let i = 0; i <= rings + dome; i++) {
    const t = Math.min(1, i / rings), q = i <= rings ? 0 : (i - rings) / dome * Math.PI / 2; c.getPointAt(t, pos); c.getTangentAt(t, T); U.addScaledVector(T, -U.dot(T)).normalize(); V.crossVectors(T, U);
    const s = t * len, R0 = radius(t) * (1 + (o.bumps || 0) * (0.5 * Math.sin(s * 5.1 + o.key) + 0.5 * Math.sin(s * 2.3 + o.key * 2))), R = R0 * Math.cos(q), up = R0 * 0.85 * Math.sin(q), row = [];
    for (let j = 0; j <= around; j++) {
      const a = j / around * Math.PI * 2 + s * (o.twist || 0) * 0.1, f = (j % per) / per, crest = 0.5 + 0.5 * Math.cos(f * Math.PI * 2), k = Math.pow(crest, 0.75), d = depth * (1 - 0.75 * Math.sin(q) ** 2) * (o.wither ? 1 - 0.8 * smooth(0.5, 0.02, s) : 1), r = R * (1 - d + d * k) * (1 + 0.02 * Math.sin(j / per * 12.9 + o.key)), ca = Math.cos(a), sa = Math.sin(a);
      row.push({ p: [pos.x + (U.x * ca + V.x * sa) * r + T.x * up, pos.y + (U.y * ca + V.y * sa) * r + T.y * up, pos.z + (U.z * ca + V.z * sa) * r + T.z * up], k, s: s + up, a });
    }
    rows.push(row);
    /* 稜頂每隔幾公分一個刺座，刺往四周張開 */
    if (thorns && i > 0 && i <= rings + dome - 2) for (let j = 0; j < ribs; j++) {
      if (o.sparse && (i + j) % o.sparse) continue; const e = row[j * per], a = e.a, out = [U.x * Math.cos(a) + V.x * Math.sin(a), U.y * Math.cos(a) + V.y * Math.sin(a), U.z * Math.cos(a) + V.z * Math.sin(a)], side = [-U.x * Math.sin(a) + V.x * Math.cos(a), -U.y * Math.sin(a) + V.y * Math.cos(a), -U.z * Math.sin(a) + V.z * Math.cos(a)], n = o.spines || 6, z = Math.sin(q);
      const base = e.p.map((x, m) => x + [U, V, T][0].getComponent(m) * 0), O = out.map((x, m) => x * (1 - z) + T.getComponent(m) * z);
      for (let m = 0; m < n; m++) { const b = m / n * 6.283 + rnd() * 0.8, l = (o.long || 0.05) * (0.6 + 0.7 * rnd()) * (m ? 1 : 1.35), w = m ? 1 : 0.25, x = Math.cos(b) * w, y = Math.sin(b) * w; spine(thorns, base, O.map((v, h) => v * 0.75 + side[h] * x + T.getComponent(h) * y), l, o.thick || 0.0022, dCol(o.tones[Math.floor(rnd() * o.tones.length)]), e.p[1]); }
    }
  }
  const normal = (i, j) => { const A = rows[Math.min(rows.length - 1, i + 1)][j].p, D = rows[Math.max(0, i - 1)][j].p, E = rows[i][(j + 1) % around].p, F = rows[i][(j + around - 1) % around].p, u = A.map((x, k) => x - D[k]), v = E.map((x, k) => x - F[k]), n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n); return l < 1e-7 ? T.toArray() : n.map(x => x / l); };
  const N = rows.map((r, i) => r.map((_, j) => normal(i, j % around))), tone = dCol(o.color), old = o.old || 0;
  const V_ = (i, j) => { const e = rows[i][j], u = i / rows.length, col = tone.clone().multiplyScalar(0.92 + 0.16 * u); return [e.p, N[i][j], col, [e.k, e.s, old ? e.p[1] + 9 * (1 - old) : 9, DK.rib]]; };
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < around; j++) B.quad(V_(i, j), V_(i, j + 1), V_(i + 1, j + 1), V_(i + 1, j));
}
/* 掌片：倒卵形的厚片，at 是接點，ax 是往上的方向，n 是面的方向 */
function cactusPad(B, thorns, at, ax, n, h, w, o) {
  const X = new THREE.Vector3().crossVectors(ax, n).normalize(), rnd = mulberry32(o.key), rings = o.fine ? 6 : 2, seg = o.fine ? 26 : 10, thick = o.thick || 0.022, bend = (rnd() - 0.5) * 0.22, col = dCol(o.color);
  const pt = (r, a, s) => { const v = Math.sin(a), y = h * (0.5 + 0.5 * v * r), wide = w / 2 * r * Math.cos(a) * (0.80 + 0.20 * smooth(0, 0.65, y / h)) * smooth(-0.06, 0.24, y / h), z = s * thick * Math.sqrt(Math.max(0, 1 - r ** 3.4)) * (1.25 - 0.5 * y / h) + bend * (y * y / h - y * 0.4) + 0.012 * Math.sin(wide * 30 + o.key); return { x: wide, y, p: [at[0] + X.x * wide + ax.x * y + n.x * z, at[1] + X.y * wide + ax.y * y + n.y * z, at[2] + X.z * wide + ax.z * y + n.z * z] }; };
  for (const s of [-1, 1]) {
    const nor = (r, a) => { const e = 0.02, q = pt(Math.min(0.995, r + e), a, s).p, u = pt(Math.max(0.0, r - e), a, s).p, c = pt(r, a + e, s).p, d = pt(r, a - e, s).p, i = q.map((x, k) => x - u[k]), j = c.map((x, k) => x - d[k]), m = [i[1] * j[2] - i[2] * j[1], i[2] * j[0] - i[0] * j[2], i[0] * j[1] - i[1] * j[0]], l = Math.hypot(...m), g = (m[0] * n.x + m[1] * n.y + m[2] * n.z) * s; return l < 1e-9 ? [n.x * s, n.y * s, n.z * s] : m.map(x => x / l * (g < 0 ? -1 : 1)); };
    const R = [...Array(rings + 1)].map((_, i) => Math.sin(i / rings * Math.PI / 2)), at_ = (i, j) => { const a = j / seg * 6.2832, e = pt(R[i], a, s); return [e.p, i ? nor(R[i], a) : [n.x * s, n.y * s, n.z * s], col, [e.x * 10, e.y, R[i], DK.pad]]; };
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = at_(i, j), b = at_(i + 1, j), c = at_(i + 1, j + 1), d = at_(i, j + 1); if (s > 0) B.quad(a, b, c, d); else B.quad(a, d, c, b); }
    if (thorns) for (let i = 0; i < Math.round(w * h * 950); i++) { /* 刺座排成斜格子，和著色器裡的點對齊 */
      const gx = Math.round((rnd() - 0.5) * w / 0.038), gy = Math.round(rnd() * h / 0.044), x = (gx + (gy & 1) * 0.5) * 0.038, y = gy * 0.044 + 0.011, v = 2 * y / h - 1, half = w / 2 * (0.80 + 0.20 * smooth(0, 0.65, y / h)) * smooth(-0.06, 0.24, y / h), u = x / half, r = Math.hypot(u, v); if (r > 0.95) continue; const e = pt(r, Math.atan2(v, u), s), f = nor(r, Math.atan2(v, u));
      for (let q = 0; q < 3; q++) spine(thorns, e.p, [f[0] + (rnd() - 0.5) * 1.5, f[1] + (rnd() - 0.6) * 1.3, f[2] + (rnd() - 0.5) * 1.5], 0.022 + 0.026 * rnd(), 0.0014, dCol(0xd8cbaa), 9);
    }
  }
  return a => { const e = pt(0.97, a, 0); return e.p; };
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const SAGUARO = 0x6f8060, SPINE_GREY = [0xcbbfa4, 0xa89878, 0x8b7a60, 0xddd3bb];
/* 四種樣子的成株：手臂的數目與高低不同 */
const ARMS = [
  [[1.25, 0.5, 0.62, 2.95], [1.7, 3.6, 0.55, 3.15]], [[1.5, 1.9, 0.6, 3.3], [1.15, 5.0, 0.7, 2.45], [2.0, 0.1, 0.5, 3.2]],
  [], [[1.4, 0.9, 0.66, 2.7], [1.85, 4.0, 0.56, 3.4], [1.1, 2.6, 0.6, 1.9], [2.2, 5.6, 0.46, 3.1]]
];
function growPlant(kind, no, fine) {
  const B = new Growth(), T = fine ? new Growth() : null, r = mulberry32(991 + no * 37);
  if (kind === 'cactus') {
    const top = [3.9, 4.15, 3.0, 4.4][no], lean = [0.05, -0.06, 0.1, 0.03][no], girth = t => 0.215 * (0.80 + 0.24 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.72 + 0.35)) * (1 - 0.13 * smooth(0.8, 1, t));
    ribbedStem(B, T, [[0, -0.15, 0], [lean * 0.4, top * 0.35, 0.02], [lean, top * 0.7, 0], [lean * 0.8, top, 0.02]], girth, 19, { key: 3 + no, fine, color: SAGUARO, tones: SPINE_GREY, bumps: 0.035, depth: 0.2, old: 1, wither: true, spines: 6, long: 0.045 });
    ARMS[no].forEach(([y, a, out, tip], i) => { const s = Math.sin(a), c = Math.cos(a), R = 0.13 + 0.02 * r(), low = y - 0.05 - 0.12 * r(); /* 手臂先往外、往下垂一點，再彎上去 */
      ribbedStem(B, T, [[s * 0.1 + lean * y / top, y, c * 0.1], [s * out * 0.62, low, c * out * 0.62], [s * out * 1.02, y + 0.22, c * out * 1.02], [s * (out * 1.06), lerp(y, tip, 0.55), c * out * 1.06], [s * out, tip, c * out + 0.02]], t => R * (0.72 + 0.36 * smooth(0, 0.22, t)) * (1 - 0.1 * smooth(0.8, 1, t)), 14, { key: 20 + i + no * 7, fine, color: 0x74875f, tones: SPINE_GREY, bumps: 0.03, depth: 0.19, spines: 5, long: 0.04 }); });
    if (no !== 2) for (let i = 0; i < 9; i++) { /* 頂端的花苞與白花 */ const a = i * 0.72, R = 0.1 + 0.05 * r(), p = [lean * 0.8 + Math.sin(a) * R, top + 0.13 - R * 0.55, Math.cos(a) * R], open = i % 3 === 0, g = [0, 0, 9, 0], n = 7;
      for (let k = 0; k < n; k++) { const u = k / n * 6.283, w = (k + 1) / n * 6.283, q = open ? 0.055 : 0.018, h = open ? 0.09 : 0.075, A = [p[0] + Math.sin(u) * 0.016, p[1], p[2] + Math.cos(u) * 0.016], D = [p[0] + Math.sin(w) * 0.016, p[1], p[2] + Math.cos(w) * 0.016], E = [p[0] + Math.sin((u + w) / 2) * q, p[1] + h, p[2] + Math.cos((u + w) / 2) * q], m = [Math.sin(u) * 0.6, 0.8, Math.cos(u) * 0.6]; B.tri([A, m, dCol(0x7d8a5a), g], [D, m, dCol(0x7d8a5a), g], [E, m, dCol(open ? 0xf0ead6 : 0x9a8f62), g]); if (open) B.tri([[p[0], p[1] + 0.05, p[2]], [0, 1, 0], dCol(0xd9b545), g], [E, m, dCol(0xf0ead6), g], [[p[0] + Math.sin(w + 0.4) * q, p[1] + h, p[2] + Math.cos(w + 0.4) * q], m, dCol(0xf0ead6), g]); } }
  } else if (kind === 'youngCactus') { /* 管風琴仙人掌：從根部分出一叢細莖 */
    const n = no ? 6 : 9; for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.5, d = i ? 0.13 + 0.05 * i * (0.6 + 0.4 * r()) : 0, h = (i ? 0.7 + 1.35 * r() : 2.2) * (no ? 0.8 : 1), s = Math.sin(a), c = Math.cos(a), R = 0.062 + 0.018 * r();
      ribbedStem(B, T, [[s * d * 0.45, -0.1, c * d * 0.45], [s * d * 1.15, h * 0.22, c * d * 1.15], [s * d * 1.45, h * 0.6, c * d * 1.45], [s * d * 1.6, h, c * d * 1.6]], t => R * (0.85 + 0.2 * Math.sin(t * 2.6)), 12, { key: 60 + i + no * 11, fine, color: i % 3 ? 0x6f8055 : 0x7c8a5e, tones: [0x8d7a5c, 0xb9a988, 0x5f5140], bumps: 0.05, depth: 0.22, old: 1, spines: 4, long: 0.024, thick: 0.0016, sparse: 2 }); }
  } else if (kind === 'barrel') { /* 金鯱：壓扁的球，密密的黃刺 */
    const n = no ? 3 : 1; for (let i = 0; i < n; i++) { const R = [0.3, 0.2, 0.15][i], a = i * 2.2, x = i ? Math.sin(a) * 0.4 : 0, z = i ? Math.cos(a) * 0.4 : 0, H = R * 1.15;
      ribbedStem(B, T, [[x, -0.06, z], [x, H * 0.4, z], [x, H, z]], t => R * Math.sin(0.5 + t * 1.25), 22, { key: 90 + i, fine, color: 0x6b7f4c, tones: [0xd9b85c, 0xc79a3e, 0xe6d08a, 0xb5702f], depth: 0.17, spines: 8, long: 0.05, thick: 0.0024 }); }
  } else if (kind === 'pear') {
    let live = []; const tones = [0x7d8f63, 0x72865a, 0x889a6b, 0x6c7f5c]; let k = 0; const add = (p, ax, n, h, lv) => { const w = h * (0.70 + 0.14 * r()), rim = cactusPad(B, T, p, ax, n, h, w, { key: 100 + k + no * 50, fine, color: tones[k++ % 4], thick: 0.024 - lv * 0.003 }); live.push({ rim, ax, n, h, lv }); };
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + no, ax = V3(Math.sin(a) * 0.55, 1, Math.cos(a) * 0.55).normalize(), n = V3(Math.cos(a + 0.5 * r()), 0.1, -Math.sin(a)).cross(ax).cross(ax).normalize(); add([Math.sin(a) * 0.09, -0.03, Math.cos(a) * 0.09], ax, n, 0.27 + 0.06 * r(), 0); }
    while (live.length && k < (no ? 17 : 26)) { const b = live.shift(), many = b.lv < 2 ? 2 + Math.round(r()) : r() < 0.6 ? 1 : 0, side = V3().crossVectors(b.ax, b.n).normalize(); if (!many) continue;
      for (let i = 0; i < many; i++) { const a = Math.PI / 2 + (many > 1 ? i / (many - 1) - 0.5 : 0) * 1.7 + (r() - 0.5) * 0.4, p = b.rim(a), ax = b.ax.clone().multiplyScalar(Math.sin(a)).addScaledVector(side, Math.cos(a) * 0.9).addScaledVector(b.n, (r() - 0.5) * 0.7).add(V3(0, 0.22, 0)).normalize(), n = b.n.clone().applyAxisAngle(ax, (r() - 0.5) * 1.6); n.addScaledVector(ax, -n.dot(ax)).normalize(); add(p, ax, n, b.h * (0.76 + 0.2 * r()), b.lv + 1); } }
    /* 果實長在外側掌片的上緣 */
    for (const b of live.slice(-9)) for (let i = 0; i < 4; i++) { if (r() < 0.42) continue; const a = Math.PI / 2 + (i - 1.5) * 0.34 + (r() - 0.5) * 0.2, p = b.rim(a), d = b.ax.clone().multiplyScalar(Math.sin(a)).addScaledVector(V3().crossVectors(b.ax, b.n).normalize(), Math.cos(a)).normalize(), c = dCol([0x7a2f3a, 0x8c3b34, 0x9a5a34, 0x6b2a3c][Math.floor(r() * 4)]), l = 0.034 + 0.016 * r(), s = V3().crossVectors(d, b.n).normalize(), m = fine ? 8 : 4, rows = [[0, 0.007], [0.35, 0.0125], [0.75, 0.015], [0.97, 0.011], [0.9, 0.003]];
      for (let q = 0; q < rows.length - 1; q++) for (let j = 0; j < m; j++) { const f = (u, e) => { const g = e / m * 6.283, o = s.clone().multiplyScalar(Math.cos(g)).addScaledVector(b.n, Math.sin(g)); return [[0, 1, 2].map(h => p[h] + d.getComponent(h) * rows[u][0] * l + o.getComponent(h) * rows[u][1]), o.toArray(), c, [0, 0, 9, 0]]; }; B.quad(f(q, j), f(q + 1, j), f(q + 1, j + 1), f(q, j + 1)); } }
  } else if (kind === 'agave') { /* 一輪輪的厚葉，中間凹、兩緣有鋸齒、尖端是黑刺 */
    const n = fine ? 38 : 20, seg = fine ? 8 : 3, tone = no ? 0x8a9b7f : 0x7f9490;
    for (let i = 0; i < n; i++) {
      const t = i / n, a = i * 2.39996 + r() * 0.12, l = lerp(0.86, 0.36, t * t) * (0.86 + 0.24 * r()), lift = lerp(0.16, 1.42, Math.pow(t, 0.8)), w = l * 0.105, dead = t < 0.13 ? 1 : 0, s = Math.sin(a), c = Math.cos(a), col = dCol(dead ? 0x9a8462 : tone).multiplyScalar(0.86 + 0.26 * r()), rows = [];
      for (let j = 0; j <= seg; j++) { const u = j / seg, e = lift + (dead ? -0.5 * u : 0.42 * u * (1 - t)) , d = l * u, y = 0.03 + 0.05 * t + Math.sin(e) * d, o = 0.03 + Math.cos(e) * d, W = w * (0.62 + 1.25 * u * (1 - u) * 1.3) * (1 - Math.pow(u, 5)) * (u === 1 ? 0 : 1); rows.push({ u, y, o, W, e }); }
      const P = (j, k) => { const q = rows[j], x = [-1, -0.45, 0.45, 1][k] * q.W, dip = [0.42, -0.02, -0.02, 0.42][k] * q.W, R = q.o - Math.sin(q.e) * dip; return [[s * R + c * x, q.y + Math.cos(q.e) * dip, c * R - s * x], (() => { const m = [-0.75, -0.2, 0.2, 0.75][k]; const nx = -Math.sin(q.e), ny = Math.cos(q.e); const v = [s * nx - c * m * 0.8, ny, c * nx + s * m * 0.8], L = Math.hypot(...v); return v.map(z => z / L); })(), col, [[-1, -0.45, 0.45, 1][k], q.u * l, q.u + dead * 2, DK.blade]]; };
      for (let j = 0; j < seg; j++) for (let k = 0; k < 3; k++) B.quad(P(j, k), P(j + 1, k), P(j + 1, k + 1), P(j, k + 1));
      if (!fine) continue; const tip = rows[seg]; spine(T, [s * tip.o, tip.y - 0.004, c * tip.o], [s * Math.cos(tip.e), Math.sin(tip.e), c * Math.cos(tip.e)], 0.045, 0.004, dCol(0x2b1d16), 9);
      for (let j = 1; j < seg * 2; j++) for (const k of [0, 3]) { const A = P(Math.floor(j / 2), k)[0], D = P(Math.min(seg, Math.floor(j / 2) + 1), k)[0], f = (j % 2) / 2, p = A.map((x, h) => lerp(x, D[h], f)), m = k ? 1 : -1; spine(T, p, [c * m + s * 0.3, 0.15, -s * m + c * 0.3], 0.013, 0.003, dCol(0x4a3020), 9); }
    }
  } else if (kind === 'sage') { /* 鼠尾草：糾結的細枝上是灰綠的小葉 */
    const n = fine ? 22 : 9, ends = [];
    const twig = (p, q, w, col) => { const g = limb(p, q, w, w * 0.55, fine ? 5 : 3).toNonIndexed(), a = g.attributes.position, b = g.attributes.normal; for (let i = 0; i < a.count; i++) B.v([a.getX(i), a.getY(i), a.getZ(i)], [b.getX(i), b.getY(i), b.getZ(i)], col, [0, 0, 9, 0]); };
    for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), d = 0.1 + 0.34 * Math.sqrt(i / n), h = (0.52 - 0.3 * i / n) * (0.8 + 0.4 * r()), m = [Math.sin(a) * d * 0.45, h * 0.5, Math.cos(a) * d * 0.45], q = [Math.sin(a) * d, h, Math.cos(a) * d], c = dCol(0x6b5a48).multiplyScalar(0.8 + 0.4 * r()); twig([0, -0.03, 0], m, 0.013, c); twig(m, q, 0.008, c); ends.push(q);
      for (let j = 0; j < (fine ? 4 : 1); j++) { const b = r() * 6.283, e = [q[0] + Math.sin(b) * 0.12 * r(), q[1] + 0.03 + 0.12 * r(), q[2] + Math.cos(b) * 0.12 * r()]; if (fine) twig(m.map((x, k) => lerp(x, q[k], 0.4 + 0.5 * r())), e, 0.004, c); ends.push(e); } }
    const cols = [0x8b9680, 0x9da58c, 0x76826a, 0xb0b199].map(dCol); for (let i = 0; i < (fine ? 1500 : 260); i++) { const e = ends[Math.floor(r() * ends.length)], k = fine ? 1 : 2.3, a = r() * 6.283, R = 0.10 * Math.sqrt(r()), p = [e[0] + Math.sin(a) * R, Math.max(0.02, e[1] - 0.10 + 0.17 * r()), e[2] + Math.cos(a) * R], b = r() * 6.283, up = 0.3 + r(), l = (0.022 + 0.02 * r()) * k, d = [Math.sin(b), up, Math.cos(b)], L = Math.hypot(...d), t = p.map((x, h) => x + d[h] / L * l), s = [Math.cos(b) * l * 0.2, 0, -Math.sin(b) * l * 0.2], m = p.map((x, h) => (x + t[h]) / 2), n = [p[0] * 2 + d[0] * 0.3, 0.8, p[2] * 2 + d[2] * 0.3], c = cols[Math.floor(r() * 4)], g = [0, 0, 9, 0]; B.tri([p, n, c, g], [m.map((x, h) => x + s[h]), n, c, g], [t, n, c, g]); B.tri([p, n, c, g], [t, n, c, g], [m.map((x, h) => x - s[h]), n, c, g]); }
  } else { /* 乾草叢：曬成淡黃的細葉，往外披散 */
    const n = fine ? 150 : 34, cols = [0xb9a06a, 0xa58d5a, 0xcab684, 0x8f8455].map(dCol); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = 0.05 * Math.sqrt(r()), h = 0.2 + 0.26 * r(), o = h * (0.35 + 0.7 * r()), w = (0.0028 + 0.002 * r()) * (fine ? 1 : 2.6), s = Math.sin(a), c = Math.cos(a), col = cols[Math.floor(r() * 4)], q = [[d, 0], [d + o * 0.35, h * 0.62], [d + o * 0.8, h * 0.94], [d + o * 1.15, h * 0.9]], P = (j, e) => { const W = w * [1, 0.9, 0.6, 0][j] * e; return [[s * q[j][0] + c * W, q[j][1], c * q[j][0] - s * W], [s * 0.4, 0.85, c * 0.4], col.clone().multiplyScalar([0.55, 0.85, 1, 1.1][j]), [0, 0, 9, 0]]; }; for (let j = 0; j < 3; j++) B.quad(P(j, -1), P(j, 1), P(j + 1, 1), P(j + 1, -1)); }
  }
  return [B.done(), T && T.P.length ? T.done() : null];
}
/* 稜頂泛白、溝裡深綠，基部木質化，曬傷與疤痕；掌片上是一排排斜斜的刺座 */
const desertMat = (() => {
  const m = keep(new STD({ vertexColors: true, roughness: 0.62, envMapIntensity: 0.5, side: THREE.DoubleSide }));
  m.onBeforeCompile = sh => {
    sh.uniforms.tpTex = { value: OBJ_TEX };
    sh.vertexShader = 'attribute vec4 grow;varying vec4 vGrow;varying vec3 vAt;varying vec3 vOut;varying float vOwn;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vGrow = grow; vAt = position; vOut = normal; vOwn = 0.0;
      #ifdef USE_INSTANCING
        vOwn = fract(sin(dot(instanceMatrix[3].xz, vec2(12.99, 78.23))) * 4375.85);
      #endif`);
    sh.fragmentShader = 'uniform sampler2D tpTex;varying vec4 vGrow;varying vec3 vAt;varying vec3 vOut;varying float vOwn;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      int plant = int(vGrow.w + 0.5); float gloss = 0.85, tpV = 0.0;
      float turn_ = smoothstep(0.35, 0.65, abs(vOut.x) / (abs(vOut.x) + abs(vOut.z) + 1e-4));
      vec4 skin_ = vec4(vAt.xy, vAt.zy) + vOwn;
      float rough_ = (mix(texture2D(tpTex, skin_.xy * 0.9).g, texture2D(tpTex, skin_.zw * 0.9).g, turn_) - 0.64) * 2.6, grain_ = (mix(texture2D(tpTex, skin_.xy * 4.3).g, texture2D(tpTex, skin_.zw * 4.3).g, turn_) - 0.64) * 2.6, close_ = 1.0 - smoothstep(0.004, 0.016, fwidth(vGrow.y));
      if (plant == 1) {
        float crest = clamp(vGrow.x, 0.0, 1.0), along = vGrow.y;
        diffuseColor.rgb *= mix(0.40, 1.0, smoothstep(0.0, 0.62, crest)); /* 溝裡照不到光 */
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.32, 1.24, 1.12) + 0.012, smoothstep(0.78, 0.98, crest) * 0.75);
        float row = abs(fract(along / 0.085) - 0.5) * 0.085, eye_ = smoothstep(0.90, 0.97, crest) * (1.0 - smoothstep(0.008, 0.013, row)) * close_;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.30, 0.20), eye_ * 0.85);
        diffuseColor.rgb *= (1.0 + 0.16 * rough_ + 0.10 * grain_) * (0.96 + 0.05 * sin(along * 9.0 + rough_ * 3.0));
        float scar = smoothstep(0.42, 0.62, rough_ + 0.35 * grain_), cork = 1.0 - smoothstep(0.15, 1.35, vGrow.z + 0.5 * rough_ + 0.3 * grain_);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.255, 0.205, 0.140) * (0.85 + 0.3 * grain_), max(scar * 0.55, cork * 0.88));
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.10, 1.02, 0.86), vec3(0.90, 0.98, 1.0), vOwn), 0.8);
        gloss = mix(0.52, 0.92, max(scar, cork)); tpV = 0.003 * grain_ + 0.005 * max(scar, cork) * grain_;
      } else if (plant == 2) {
        vec2 q = vec2(vGrow.x * 0.1, vGrow.y); float gy_ = floor((q.y - 0.011) / 0.044 + 0.5), off = mod(gy_, 2.0) * 0.5;
        vec2 d = vec2((fract(q.x / 0.038 - off + 0.5) - 0.5) * 0.038, q.y - 0.011 - gy_ * 0.044); float dot_ = 1.0 - smoothstep(0.0028, 0.0052, length(d)), halo = 1.0 - smoothstep(0.004, 0.015, length(d));
        diffuseColor.rgb *= (1.0 + 0.17 * rough_ + 0.07 * grain_) * mix(vec3(1.0), vec3(1.10, 1.03, 0.90), smoothstep(0.75, 1.0, vGrow.z));
        diffuseColor.rgb *= 1.0 + 0.10 * halo * close_; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.17, 0.09), dot_ * close_ * 0.9);
        float scar = smoothstep(0.45, 0.60, rough_ + 0.3 * grain_); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.245, 0.165), scar * 0.7);
        gloss = mix(0.50, 0.9, scar); tpV = 0.0035 * dot_ + 0.002 * grain_;
      } else if (plant == 3) {
        float dead = step(1.5, vGrow.z), u = vGrow.z - 2.0 * dead;
        diffuseColor.rgb *= (0.80 + 0.26 * smoothstep(0.0, 0.5, u)) * (1.0 + 0.10 * rough_) * (0.95 + 0.07 * sin(vGrow.x * 26.0)); /* 葉面的縱紋 */
        float mark = smoothstep(0.02, 0.0, abs(abs(vGrow.x) - 0.55 - 0.12 * sin(u * 9.0))) * close_; diffuseColor.rgb *= 1.0 + 0.22 * mark; /* 長在芽裡時壓出的印子 */
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.19, 0.10), smoothstep(0.86, 1.0, abs(vGrow.x)) * 0.55 + smoothstep(0.93, 1.0, u) * 0.6);
        gloss = mix(0.46, 0.95, dead); tpV = 0.002 * sin(vGrow.x * 26.0);
      } else if (plant == 4) { gloss = 0.5; }
      /* 沙漠植物表皮有一層蠟粉，顏色灰而不豔 */
      if (plant > 0 && plant < 4) { float lum_ = dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, lum_ * vec3(1.06, 1.02, 0.86), plant == 3 ? 0.18 : 0.42) * 0.86; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gloss;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (plant == 0 || plant == 4) normal = normalize(vNormal);') /* 薄葉和刺兩面同一個法線 */
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + bumpCode(1))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (plant == 1 || plant == 2) reflectedLight.indirectDiffuse *= plant == 1 ? 0.55 + 0.45 * vGrow.x : 1.0;`);
  };
  m.customProgramCacheKey = () => 'desert'; return m;
})();
const DESERT_KINDS = { cactus: 4, youngCactus: 2, barrel: 2, pear: 2, agave: 2, sage: 1, bunch: 1 };
const DESERT_PROTO = {}; for (const k in DESERT_KINDS) DESERT_PROTO[k] = [...Array(DESERT_KINDS[k])].map((_, i) => { const [near, spines] = growPlant(k, i, true); return { near, spines, far: growPlant(k, i, false)[0] }; });
/* 近的用細緻的模型，遠的換簡單的；刺只畫鏡頭旁邊的 */
const PLANT_LOD = [], PLANT_CELL = 36, PLANT_NEAR = 46;
function plantDesert(kind, list) {
  const sets = DESERT_PROTO[kind], low = kind === 'bunch' || kind === 'sage' || kind === 'barrel' || kind === 'agave';
  sets.forEach((s, i) => {
    const part = list.filter(([m]) => Math.floor(Math.abs(m.elements[12] * 7.3 + m.elements[14] * 3.1)) % sets.length === i); if (!part.length) return;
    const near = [], far = [], thorn = []; flushIM(part, s.near, desertMat, true, null, PLANT_CELL, near); flushIM(part, s.far, desertMat, true, null, PLANT_CELL, far); if (s.spines) flushIM(part, s.spines, desertMat, false, null, PLANT_CELL, thorn);
    near.forEach((m, k) => PLANT_LOD.push([m.geometry.boundingSphere, m, far[k], thorn[k], low ? 210 : 900]));
  });
}
function updDesert() {
  for (const [b, near, far, thorn, end] of PLANT_LOD) { const d = b.center.distanceTo(camera.position) - b.radius; near.visible = d < PLANT_NEAR - 18; far.visible = !near.visible && d < end; if (thorn) thorn.visible = d < 13; }
}
