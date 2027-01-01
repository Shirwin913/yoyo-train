/* 山崖：城堡山和瀑布的崖壁，改鋪一公尺見方的細網格，長出一層層岩階、直立的岩肋和裂縫。
   其他地方的地形一格是六公尺，看得出一片片的大三角形。每一塊的邊緣都接回原本的地形，沒有縫隙 */
'use strict';

const CRAGS = [];
/* 細網格上這一點的高度；不在任何一塊裡面就傳回 null */
function cragY(x, z) {
  for (const P of CRAGS) {
    const u = (x - P.x) / P.d, v = (z - P.z) / P.d; if (u < 0 || v < 0 || u >= P.n - 1 || v >= P.m - 1) continue;
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * P.n + i, y = P.y; if (P.gap[Math.floor(j / P.k) * P.nx + Math.floor(i / P.k)]) continue;
    return lerp(lerp(y[q], y[q + 1], a), lerp(y[q + P.n], y[q + P.n + 1], a), b);
  }
  return null;
}
/* 中心 (x, z)、半徑 r 的一塊；k 是原本的一格切成幾份。calm(x, z) 是 0 的地方保持原樣，dig(x, z) 傳回 [往下挖多深（瀑布的水道）, 被水花打得多濕]。
   road 是山路旁的一塊：只做 cells 裡的格子（all 是所有山路的格子），山壁照 passCut 挖開 */
function cragPatch(x, z, r, k, calm, dig, road) {
  const G = GROUND, w = G.seg + 1, step = G.size / G.seg, col = v => clamp(Math.round((v / G.size + 0.5) * G.seg), 3, G.seg - 4), [i0, i1, j0, j1] = road ? road.box.map(v => clamp(v, 3, G.seg - 4)) : [col(x - r), col(x + r), col(z - r), col(z + r)], nx = i1 - i0, nz = j1 - j0; if (nx < 6 || nz < 6) return null;
  const at = (i, j) => (j0 + j) * w + i0 + i, gap = new Uint8Array(nx * nz), free = new Float32Array((nx + 1) * (nz + 1)).fill(1), hem = road && free.slice(), taken = G.taken;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = at(i, j); if (taken[q] || G.cut[q] || G.cut[q + 1] || G.cut[q + w] || G.cut[q + w + 1] || road && !road.cells.has(q)) { gap[j * nx + i] = 1; for (const o of [0, 1, nx + 1, nx + 2]) { free[j * (nx + 1) + i + o] = 0; if (road && !road.all.has(q)) hem[j * (nx + 1) + i + o] = 0; } } } /* hem 是 0 的地方接著原本的地形，高度不能動 */
  for (let j = 0, f = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, f++) {
    if (!free[f]) continue; const q = at(i, j) * 3, X = G.y[q], Z = G.y[q + 2], rim = smooth(0, 5, Math.min(i, j, nx - i, nz - j));
    free[f] = !rim || trackDist(X, Z) < 26 || onRoad(X, Z, 5) || onStation(X, Z, 8) || WEST.lots.some(o => !o.rock && Math.hypot(X - o.x, Z - o.z) < o.r + 7) ? 0 : rim * PADS.reduce((a, P) => Math.min(a, smooth(0.5, 8, padGap(P, X, Z))), 1) * calm(X, Z);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (!gap[j * nx + i]) taken[at(i, j)] = 1;

  /* 原本的地形用平滑曲面重新取樣，先沿 x 再沿 z */
  const n = nx * k + 1, m = nz * k + 1, d = step / k, spline = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], rows = [];
  for (let j = -1; j <= nz + 2; j++) { const o = new Float32Array(n); for (let u = 0; u < n; u++) { const i = Math.floor(u / k), c = spline(u / k - i); for (let e = 0; e < 4; e++) o[u] += c[e] * G.y[at(i - 1 + e, j) * 3 + 1]; } rows.push(o); }
  const mix4 = (A, s, i, j, a, b, e, wide) => { const q = j * wide + i, L = v => A[v * s + e]; return lerp(lerp(L(q), L(q + 1), a), lerp(L(q + wide), L(q + wide + 1), a), b); };
  const N = makeNoise(mulberry32(seed ^ 0x3c71)), rib = (a, b) => 1 - Math.abs(2 * N(a, b, 1) - 1), dice = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + 17.3) * 43758.5453; return v - Math.floor(v); }, block = (u, v) => { const i = Math.floor(u), b = v * (0.6 + 0.7 * dice(i, 4)) + 9 * dice(i, 9), j = Math.floor(b), f = u - i, g = b - j, /* 每一直行的高低各自錯開，橫的裂縫才不會連成一整排 */ e = smooth(0.0, 0.16, Math.min(f, 1 - f)) * smooth(0.0, 0.14, Math.min(g, 1 - g)); return (dice(i, j) - 0.35) * e - 0.35 * (1 - e); }, y = new Float32Array(n * m), soft = new Float32Array(n * m), W = new Float32Array(n * m), wet = new Float32Array(n * m), P = new Float32Array(n * m * 3), x0 = G.y[at(0, 0) * 3], z0 = G.y[at(0, 0) * 3 + 2];
  for (let v = 0, q = 0; v < m; v++) { const j = Math.min(nz - 1, Math.floor(v / k)), b = v / k - j, c = spline(v / k - Math.floor(v / k)), R = Math.floor(v / k); for (let u = 0; u < n; u++, q++) { let h = 0; for (let e = 0; e < 4; e++) h += c[e] * rows[Math.min(R + e, rows.length - 1)][u]; soft[q] = h; const i = Math.min(nx - 1, Math.floor(u / k)); W[q] = mix4(free, 1, i, j, u / k - i, b, 0, nx + 1); } }
  for (let v = 0, q = 0; v < m; v++) for (let u = 0; u < n; u++, q++) {
    const X = x0 + u * d, Z = z0 + v * d, f = W[q], line = coarseY(X, Z); let h = line;
    if (f > 0) {
      const a = u ? 1 : 0, b = u < n - 1 ? 1 : 0, c = v ? n : 0, e = v < m - 1 ? n : 0, gx = (soft[q + b] - soft[q - a]) / ((a + b) * d), gz = (soft[q + e] - soft[q - c]) / ((c + e) / n * d), steep = 1 - 1 / Math.sqrt(1 + gx * gx + gz * gz), hard = smooth(0.08, 0.30, steep) * f; h = lerp(line, soft[q], f);
      if (hard > 0) {
        const warp = (N(X / 37, Z / 37, 2) - 0.5) * 18, A = X + warp, B = Z - warp * 0.7, s = h * 0.15 + A * 0.011 - B * 0.007 + N(X / 58, Z / 58, 2) * 2.6, t = s - Math.floor(s), own = 0.10 + 0.75 * smooth(0.46, 0.72, N(A / 47 + 9, B / 47, 2)), along = Math.abs(gx) > Math.abs(gz) ? Z : X, wob = (N(X / 9, Z / 9, 1) - 0.5) * 0.7, rough = 0.18 + 0.92 * smooth(0.36, 0.64, N(X / 44 + 3, Z / 44, 2)); /* 有些地方是平整的岩板，有些碎成一塊塊 */
        h += hard * ((smooth(0.05, 0.46, t) - t) / 0.15 * own + (rib(A / 63 + 2, B / 63) - 0.55) * 8.0 + (rib(A / 27, B / 27) - 0.55) * 6.5 + (rib(A / 11.5 + 4, B / 11.5) - 0.55) * 3.0 + (rib(A / 4.6, B / 4.6 + 7) - 0.5) * 1.2 + rough * (block(along / 9.5 + wob, s * 1.0) * 4.6 + block(along / 4.3 + wob * 2 + 5, s * 2.3 + 0.4) * 1.9));
      }
      if (dig) { const [deep, damp] = dig(X, Z); h -= f * deep; wet[q] = f * damp; }
      if (line > waterY + 0.6) h = Math.max(h, waterY + 0.5);
    }
    if (road) { const i = Math.min(nx - 1, Math.floor(u / k)), j = Math.min(nz - 1, Math.floor(v / k)); h = lerp(line, Math.min(h, passCut(X, Z)), Math.min(1, 3 * mix4(hem, 1, i, j, u / k - i, v / k - j, 0, nx + 1))); }
    y[q] = h; P.set([X, h, Z], q * 3);
  }
  const blur = (A, s, len, step) => { const o = new Float32Array(A.length); for (let r = 0; r < A.length / len; r++) { const at = step === 1 ? r * len : r; let t = 0; for (let i = -s; i <= s; i++) t += A[at + clamp(i, 0, len - 1) * step]; for (let i = 0; i < len; i++) { o[at + i * step] = t / (2 * s + 1); t += A[at + Math.min(len - 1, i + s + 1) * step] - A[at + Math.max(0, i - s) * step]; } } return o; }, near = blur(blur(y, 2, n, 1), 2, m, n), far = blur(blur(y, 6, n, 1), 6, m, n);
  const NOR = new Float32Array(n * m * 3), C = new Float32Array(n * m * 3), LAND = new Float32Array(n * m * 4), I = [];
  for (let v = 0, q = 0; v < m; v++) for (let u = 0; u < n; u++, q++) {
    const i = Math.min(nx - 1, Math.floor(u / k)), j = Math.min(nz - 1, Math.floor(v / k)), a = u / k - i, b = v / k - j, l = u ? 1 : 0, r2 = u < n - 1 ? 1 : 0, t = v ? n : 0, s = v < m - 1 ? n : 0, g = [-(y[q + r2] - y[q - l]) / ((l + r2) * d), 1, -(y[q + s] - y[q - t]) / ((t + s) / n * d)], len = Math.hypot(...g), f = smooth(0, 0.3, W[q]);
    const o = g.map((c, e) => lerp(mix4(G.n, 3, i0 + i, j0 + j, a, b, e, w), c / len, f)), ol = Math.hypot(...o); const nook = clamp(1 + (0.50 * (y[q] - near[q]) + 0.07 * (y[q] - far[q])) * o[1] / ol * f, 0.36, 1.4); for (let e = 0; e < 3; e++) { NOR[q * 3 + e] = o[e] / ol * 4 * nook; C[q * 3 + e] = mix4(G.col, 3, i0 + i, j0 + j, a, b, e, w); } for (let e = 0; e < 4; e++) LAND[q * 4 + e] = mix4(G.land, 4, i0 + i, j0 + j, a, b, e, w); if (wet[q] > 0) LAND[q * 4 + 2] = Math.max(LAND[q * 4 + 2], 1 + wet[q]);
    const lum = C[q * 3] * 0.35 + C[q * 3 + 1] * 0.5 + C[q * 3 + 2] * 0.15; for (const [e, c] of [[0, 1.02], [1, 0.92], [2, 0.62]]) C[q * 3 + e] = lerp(C[q * 3 + e], lum * c * 0.82, 0.55 * f * (1 - LAND[q * 4])); /* 岩縫裡的草比較乾、比較暗 */
    if (u < n - 1 && v < m - 1 && !gap[j * nx + i]) { const A = q, B = q + n, D = q + n + 1, E = q + 1; if (f === 0 || Math.abs(y[B] - y[E]) < Math.abs(y[A] - y[D])) I.push(A, B, E, B, D, E); else I.push(A, B, D, A, D, E); }
  }
  const g = new THREE.BufferGeometry(), kept = road && [...new Set(I)], slim = (A, s) => { if (!road) return A; const o = new Float32Array(kept.length * s); kept.forEach((q, i) => { for (let e = 0; e < s; e++) o[i * s + e] = A[q * s + e]; }); return o; }; /* 山路只佔一小條，沒用到的點不要送給顯示卡 */
  if (road) { const to = new Map(kept.map((q, i) => [q, i])); for (let i = 0; i < I.length; i++) I[i] = to.get(I[i]); }
  for (const [name, A, s] of [['position', P, 3], ['normal', NOR, 3], ['color', C, 3], ['aLand', LAND, 4]]) g.setAttribute(name, new THREE.BufferAttribute(slim(A, s), s)); g.setIndex(I);
  const mesh = new THREE.Mesh(g, terrMatRef); mesh.receiveShadow = true; world.add(mesh); CRAGS.push({ x: x0, z: z0, d, n, m, k, nx, y, gap }); return mesh;
}
/* 到一串點的水平距離；t 是在全長的哪裡（0~1） */
function pathGap(pts, x, z) {
  let best = 1e9, t = 0; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], u = clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - a[0] - dx * u, z - a[2] - dz * u); if (d < best) { best = d; t = (i + u) / (pts.length - 1); } }
  return { d: best, t };
}
/* 道路都鋪好以後動工：先城堡山，再一座座瀑布（山路旁的在 passes.js 已經做好）。被細網格取代的地方，從原本的地形拿掉 */
function buildCrags() {
  const G = GROUND, C = KEEP.view, w = G.seg + 1; if (C) C.crag = cragPatch(C.x, C.z, 175, 5, () => 1);
  for (const f of falls) {
    const a = f.path[0], b = f.path[f.path.length - 1], run = Math.hypot(b[0] - a[0], b[2] - a[2]), P = f.big ? HYDRO.view : null, wide = f.big ? 11 : 4;
    f.crag = cragPatch((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, run / 2 + (P ? 92 : 46), P ? 6 : 5, (x, z) => P && P.pipes ? smooth(10, 18, pathGap(P.pipes, x, z).d) : 1, (x, z) => { const { d, t } = pathGap(f.path, x, z); return [(P ? 3.4 : 2.2) * Math.exp(-((d / wide) ** 2)) * smooth(0, 0.12, t), smooth(wide * 2.6, wide * 0.8, d)]; }); if (P) P.crag = f.crag;
  }
  const idx = G.mesh.geometry.index.array, keep = []; for (let t = 0; t < idx.length; t += 3) { const q = Math.min(idx[t], idx[t + 1], idx[t + 2]), corner = q % w > Math.min(idx[t] % w, idx[t + 1] % w, idx[t + 2] % w) ? q - 1 : q; if (!G.taken[corner]) keep.push(idx[t], idx[t + 1], idx[t + 2]); } G.mesh.geometry.setIndex(keep); G.taken = null;
}
