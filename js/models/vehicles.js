/* 汽車、貨車與公車的模型。車頭朝 +z，輪子貼地在 y=0，左側是 +x（駕駛座）。
   車殼是一整張連續的曲面：平面上的輪廓線 u 從車頭中央（0）繞到車尾中央（5），
   0–1 車頭、1–2 前角、2–3 側面、3–4 後角、4–5 車尾，左右對稱。輪圈、貨廂、巴士車門這些零件在 car-parts.js */
'use strict';

/* 通過各點的平滑曲線；K 依 x 由小到大 */
function curveAt(K, x) {
  const n = K.length; if (x <= K[0][0]) return K[0][1]; if (x >= K[n - 1][0]) return K[n - 1][1];
  let i = 0; while (x > K[i + 1][0]) i++; const slope = j => { const a = K[Math.max(0, j - 1)], b = K[Math.min(n - 1, j + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [x0, y0] = K[i], [x1, y1] = K[i + 1], h = x1 - x0, t = (x - x0) / h, a = slope(i) * h, b = slope(i + 1) * h; return y0 + t * (a + t * (3 * (y1 - y0) - 2 * a - b + t * (a + b - 2 * (y1 - y0))));
}
/* 車子的平面輪廓 */
function carPlan(u, q) {
  const xi = q.w - q.rx, zf = q.f - q.bf * (xi / q.w) ** 2, xr = q.w - q.tx, zr = q.r + q.br * (xr / q.w) ** 2, H = Math.PI / 2;
  if (u <= 1) return [xi * u, q.f - q.bf * (xi * u / q.w) ** 2];
  if (u <= 2) { const a = (u - 1) * H; return [xi + q.rx * Math.sin(a), zf - q.rz * (1 - Math.cos(a))]; }
  if (u <= 3) { const t = u - 2; return [q.w + q.sb * 4 * t * (1 - t), lerp(zf - q.rz, zr + q.tz, t)]; }
  if (u <= 4) { const a = (4 - u) * H; return [xr + q.tx * Math.sin(a), zr + q.tz * (1 - Math.cos(a))]; }
  return [xr * (5 - u), q.r + q.br * (xr * (5 - u) / q.w) ** 2];
}
const carPlanAt = (u, q, d) => { const [x, z] = carPlan(u, q), a = carPlan(u - 0.004, q), b = carPlan(u + 0.004, q), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [x - dz / l * d, z + dx / l * d]; };
/* 側面上 z 對應的 u */
const carSide = (z, q) => { const a = q.f - q.bf * ((q.w - q.rx) / q.w) ** 2 - q.rz, b = q.r + q.br * ((q.w - q.tx) / q.w) ** 2 + q.tz; return 2 + clamp((a - z) / (a - b), 0, 1); };
/* 曲面 base 在 (a, b) 的位置與朝外的法線 */
function skinAt(base, a, b, face) {
  const e = 0.002, p = base(a, b), B = base(a + e, b), D = base(a, b + e), s = [0, 1, 2].map(i => B[i] - p[i]), t = [0, 1, 2].map(i => D[i] - p[i]), v = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], l = Math.hypot(...v); if (l < 1e-9) return [p, [0, 1, 0]];
  const k = face === 'up' ? v[1] : v[0] * p[0] * 5 + v[2] * p[2] + (v[1] > 0 ? 1e-6 : -1e-6); return [p, v.map(c => c / l * (k < 0 ? -1 : 1))];
}
/* 把曲面上的格點 rows 接成一片，法線由曲面本身算出，反光才會平滑 */
function sheet(base, rows, m, face) {
  const P = [], N = [], I = [], n = rows[0].length; for (const r of rows) for (const [a, b] of r) { const [p, v] = skinAt(base, a, b, face); P.push(p[0] * m, p[1], p[2]); N.push(v[0] * m, v[1], v[2]); }
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; for (const t of [[a, b, c], [b, d, c]]) {
    const [p, q, r] = t.map(k => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]), s = q.map((v, k) => v - p[k]), w = r.map((v, k) => v - p[k]), x = [s[1] * w[2] - s[2] * w[1], s[2] * w[0] - s[0] * w[2], s[0] * w[1] - s[1] * w[0]]; if (Math.hypot(...x) < 1e-9) continue; /* 擠成一線的格子不用畫 */
    x[0] * N[a * 3] + x[1] * N[a * 3 + 1] + x[2] * N[a * 3 + 2] < 0 ? I.push(t[0], t[2], t[1]) : I.push(...t); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g.toNonIndexed();
}
/* 貼在曲面上的細帶：門縫、飾條。pts 是曲面上的折線，w 是寬度 */
function inlay(base, pts, w, m, lift, face) {
  const L = pts.flatMap((p, i) => { if (!i) return [p]; const q = pts[i - 1], A = base(...q), B = base(...p), n = Math.max(1, Math.ceil(Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) / 0.06)); return steps(0, 1, n).slice(1).map(t => [lerp(q[0], p[0], t), lerp(q[1], p[1], t)]); }), S = L.map(([a, b]) => skinAt(base, a, b, face)), P = [], N = [], edge = S.map(([p, n], i) => {
    const a = S[Math.max(0, i - 1)][0], b = S[Math.min(S.length - 1, i + 1)][0], t = [0, 1, 2].map(k => b[k] - a[k]), c = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], l = Math.hypot(...c) || 1; return [1, -1].map(s => [0, 1, 2].map(k => p[k] + n[k] * lift + c[k] / l * s * w / 2)); });
  for (let i = 0; i + 1 < S.length; i++) { const [a, b] = edge[i], [c, d] = edge[i + 1], n = S[i][1], o = S[i + 1][1], T = [[a, n], [b, n], [d, o], [a, n], [d, o], [c, o]]; for (const k of m > 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4]) { P.push(T[k][0][0] * m, T[k][0][1], T[k][0][2]); N.push(T[k][1][0] * m, T[k][1][1], T[k][1][2]); } }
  return rawGeo(P, N);
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));

/* 尺寸單位都是公尺。z 車頭車尾、w 半寬、plan [轉角寬, 轉角深, 車頭弧度, 車尾弧度, 車尾轉角寬, 車尾轉角深]、top 車身上緣的高度線、arc 車頂往前後彎下去多少；
   A、D 是擋風玻璃與後窗的下緣和上緣位置；posts 是窗柱；form 是側面凹凸的程度；rim 是輪圈樣式；
   lamp [式樣, 中心高度, 內側 u, 外側 u]；grille [半寬 u, 下緣, 上緣, 切角, 幾條]；gate 是車尾的開法 */
const CAR_SPEC = {
  sedan: { z: [2.36, -2.38], w: 0.92, plan: [0.42, 0.45, 0.17, 0.10], wheel: 0.338, axle: [1.44, -1.43], sill: 0.19, top: [[-2.38, 0.98], [-2.22, 1.03], [-1.7, 1.03], [0.9, 0.965], [1.5, 0.925], [2.05, 0.85], [2.36, 0.745]], base: 0.98, roof: 1.415, arc: 0.05, A: [1.20, 0.24], D: [-2.0, -1.00], wins: [0.815, 0.60], posts: [[-0.13, 0.045]], back: -1.42, rim: 0, lamp: ['slim', 0.655, 0.98, 1.84], grille: [0.84, 0.465, 0.665, 0.10, 4], gate: 'trunk', trim: 'chrome' },
  hatch: { z: [2.04, -2.02], w: 0.895, plan: [0.42, 0.36, 0.17, 0.10], wheel: 0.33, axle: [1.28, -1.26], sill: 0.20, top: [[-2.02, 1.02], [-1.7, 1.03], [0.85, 0.975], [1.35, 0.935], [1.78, 0.855], [2.04, 0.745]], base: 0.99, roof: 1.455, arc: 0.05, A: [1.12, 0.28], D: [-1.95, -1.52], wins: [0.795, 0.615], posts: [[-0.16, 0.045]], back: -1.24, rim: 1, lamp: ['slim', 0.665, 0.80, 1.80], grille: [0.70, 0.60, 0.675, 0.03, 1], gate: 'hatch', trim: 'black', black: true },
  wagon: { z: [2.38, -2.46], w: 0.925, plan: [0.42, 0.45, 0.17, 0.09], wheel: 0.34, axle: [1.46, -1.42], sill: 0.20, top: [[-2.46, 1.0], [-2.2, 1.03], [-1.7, 1.03], [0.9, 0.97], [1.5, 0.93], [2.08, 0.855], [2.38, 0.75]], base: 0.985, roof: 1.455, arc: 0.045, A: [1.20, 0.24], D: [-2.38, -1.88], wins: [0.82, 0.62], posts: [[-0.13, 0.045], [-1.16, 0.045]], back: -1.99, rim: 0, lamp: ['slim', 0.66, 0.98, 1.84], grille: [0.84, 0.46, 0.67, 0.10, 4], gate: 'hatch', trim: 'chrome', rails: true },
  suv: { z: [2.30, -2.30], w: 0.96, plan: [0.40, 0.38, 0.14, 0.08], wheel: 0.39, axle: [1.40, -1.40], sill: 0.30, top: [[-2.30, 1.10], [-2.0, 1.13], [0.85, 1.09], [1.4, 1.06], [1.98, 1.0], [2.30, 0.88]], base: 1.10, roof: 1.68, arc: 0.045, A: [1.08, 0.36], D: [-2.22, -1.86], wins: [0.855, 0.68], posts: [[-0.14, 0.045], [-1.14, 0.045]], back: -1.86, rim: 1, lamp: ['block', 0.80, 0.90, 1.62], grille: [0.84, 0.58, 0.86, 0.14, 5], gate: 'hatch', trim: 'chrome', rails: true, clad: true, black: true },
  coupe: { z: [2.28, -2.22], w: 0.945, plan: [0.46, 0.42, 0.22, 0.12], wheel: 0.352, axle: [1.36, -1.30], sill: 0.16, top: [[-2.22, 0.90], [-2.1, 0.955], [-1.5, 0.945], [-0.6, 0.90], [0.8, 0.865], [1.4, 0.845], [1.95, 0.765], [2.28, 0.635]], base: 0.89, roof: 1.235, arc: 0.045, A: [0.92, 0.00], D: [-1.84, -0.72], wins: [0.80, 0.57], posts: [], back: -1.02, rim: 1, lamp: ['slim', 0.60, 1.05, 1.86], grille: [0.78, 0.25, 0.41, 0.08, 0], gate: 'trunk', trim: 'black', black: true, sport: true },
  mini: { z: [1.84, -1.82], w: 0.85, plan: [0.44, 0.34, 0.13, 0.10], wheel: 0.315, axle: [1.16, -1.14], sill: 0.20, top: [[-1.82, 0.99], [-1.55, 1.0], [0.9, 0.96], [1.25, 0.935], [1.62, 0.87], [1.84, 0.745]], base: 0.975, roof: 1.445, arc: 0.03, A: [0.98, 0.42], D: [-1.76, -1.46], wins: [0.765, 0.63], posts: [], back: -0.98, rim: 0, lamp: ['round', 0.70, 1.28, 1.28], grille: [0.74, 0.44, 0.60, 0.10, 3], gate: 'hatch', trim: 'chrome', black: true },
  pickup: { z: [2.62, -2.66], w: 0.975, plan: [0.34, 0.34, 0.11, 0.02, 0.09, 0.08], wheel: 0.40, axle: [1.72, -1.62], sill: 0.36, top: [[-2.66, 1.18], [0.95, 1.16], [1.6, 1.13], [2.25, 1.07], [2.62, 0.96]], base: 1.17, roof: 1.77, arc: 0.03, A: [1.36, 0.72], D: [-0.90, -0.82], wins: [0.865, 0.715], posts: [[0.22, 0.045]], back: -0.70, rim: 1, lamp: ['block', 0.90, 0.94, 1.60], grille: [0.88, 0.64, 0.98, 0.10, 4], gate: 'bed', trim: 'black', clad: true },
  van: { z: [2.62, -2.68], w: 1.0, plan: [0.34, 0.36, 0.12, 0.02, 0.16, 0.16], wheel: 0.355, axle: [1.74, -1.66], sill: 0.25, top: [[-2.68, 1.18], [1.5, 1.18], [1.95, 1.13], [2.35, 1.04], [2.62, 0.88]], base: 1.18, roof: 2.10, arc: 0.02, A: [2.06, 1.24], D: [-2.64, -2.57], wins: [0.94, 0.82], posts: [], back: 0.42, form: 0.5, flat: true, rim: 2, lamp: ['stack', 0.83, 0.98, 1.66], grille: [0.90, 0.66, 0.80, 0.03, 2], gate: 'doors', trim: 'black', clad: true },
  truck: { z: [3.30, 1.30], w: 1.06, plan: [0.24, 0.24, 0.10, 0.02], wheel: 0.42, axle: [2.34, -2.00], sill: 0.40, top: [[1.30, 1.40], [2.9, 1.40], [3.12, 1.38], [3.30, 1.26]], base: 1.40, roof: 2.26, arc: 0.01, A: [3.12, 2.78], D: [1.34, 1.38], wins: [1.0, 0.93], posts: [], back: 1.56, form: 0.4, flat: true, rim: 2, lamp: ['stack', 0.72, 1.02, 1.62], grille: [1.0, 0.92, 1.14, 0.02, 3], trim: 'black', clad: true, box: [-3.48, 1.12, 0.94, 2.16] },
  bus: { z: [4.30, -4.30], w: 1.20, plan: [0.22, 0.20, 0.08, 0.05], wheel: 0.47, axle: [2.62, -2.30], sill: 0.28, top: [[-4.30, 1.06], [4.30, 1.06]], base: 1.06, roof: 2.72, arc: 0, A: [4.28, 4.10], D: [-4.27, -4.19], wins: [1.172, 1.12], posts: [[2.05, 0.04], [0.85, 0.04], [-0.35, 0.04], [-1.55, 0.04], [-2.75, 0.04]], back: -3.7, form: 0.2, flat: true, bus: true, rim: 2, lamp: ['slim', 0.62, 0.78, 1.60], grille: null, trim: 'black', doors: [3.50, -0.95] }
};
CAR_SPEC.taxi = Object.assign({}, CAR_SPEC.sedan, { sign: true });
/* 車身各高度往內縮多少；高度從底邊到窗下緣算 0–1。側面在 0.73 有一道腰線，車頭車尾在一半的地方是保險桿的上緣 */
const CAR_IN = {
  side: [[0, 0.085], [0.04, 0.035], [0.09, 0.006], [0.15, 0.004], [0.24, 0.024], [0.36, 0.030], [0.50, 0.018], [0.64, 0.002], [0.715, -0.008], [0.745, -0.004], [0.80, 0.010], [0.90, 0.020], [1, 0.034]],
  front: [[0, 0.13], [0.05, 0.05], [0.11, 0.012], [0.18, 0], [0.44, -0.004], [0.50, 0.004], [0.56, 0.022], [0.75, 0.036], [1, 0.11]],
  rear: [[0, 0.12], [0.06, 0.045], [0.14, 0.008], [0.24, 0], [0.47, -0.004], [0.53, 0.008], [0.58, 0.034], [0.80, 0.040], [1, 0.05]],
  flat: [[0, 0.07], [0.10, 0.012], [0.25, 0], [0.7, 0.004], [1, 0.012]]
};

/* 每種車分成幾個零件：車漆（顏色由每輛車決定）、黑色塑膠與內裝、金屬、玻璃、頭燈、尾燈。遠處的金屬併進塑膠裡，少畫一次 */
function buildCar(kind, fine) {
  const S = CAR_SPEC[kind], L = { paint: [], dull: [], chrome: [], glass: [], head: [], tail: [] }; if (!fine) L.chrome = L.dull; const [P, D, C, G, H, T] = Object.values(L).map(l => grp(l, 0, 0, 0, 0));
  const white = 0xffffff, black = 0x0b0c0d, trim = 0x1b1d1e, silver = 0xc9cdcf, gloss = 0x17191b, [z0, z1] = S.z, flat = !!S.flat, both = f => { f(1); f(-1); }, [rx, rz, bf, br, tx, tz] = S.plan;
  const Q = { f: z0, r: z1, w: S.w, rx, rz, bf, br, tx: tx || rx, tz: tz || rz, sb: S.bus ? 0.002 : 0.016 }, bright = S.trim === 'chrome' ? silver : gloss;
  /* ---- 車身：sk(u, 高度, 往外多少) ---- */
  const h = S.base - S.sill, yAt = s => S.sill + s * h, topOf = u => curveAt(S.top, carPlan(u, Q)[1]), R = archR(S), arches = S.axle.filter(z => z < z0 && z > z1), round = u => (flat ? 0.05 : lerp(lerp(0.055, 0.10, smooth(2.1, 1.1, u)), 0.075, smooth(2.9, 3.9, u)));
  const flare = (u, y) => { if (u < 1.9 || u > 3.1) return 0; const z = carPlan(u, Q)[1]; let f = 0; for (const a of arches) f = Math.max(f, Math.exp(-(((Math.hypot(z - a, y - S.wheel) - R) / 0.10) ** 2))); return f; };
  const inset = (u, y) => { const s = (y - S.sill) / h, a = smooth(2.25, 1.05, u), b = smooth(2.75, 3.95, u), side = lerp(curveAt(CAR_IN.side, s) * (S.form || 1), flat ? 0 : -0.012, flare(u, y)); return side * (1 - a) * (1 - b) + curveAt(S.bus || S.box ? CAR_IN.flat : CAR_IN.front, s) * a + curveAt(flat ? CAR_IN.flat : CAR_IN.rear, s) * b; };
  const sk = (u, y, off) => { const t = topOf(u), e = round(u), k = clamp((y - t + e) / e, 0, 1), [x, z] = carPlanAt(u, Q, (off || 0) - inset(u, Math.min(y, t)) - e * (1 - Math.sqrt(1 - k * k * 0.999))); return [x, y, z]; };
  const low = u => { let y = S.sill; if (u > 2 && u < 3) { const z = carPlan(u, Q)[1]; for (const a of arches) { const d = Math.abs(z - a); if (d < R) y = Math.max(y, S.wheel + Math.sqrt(R * R - d * d)); } } return y; }, uniq = A => A.filter((u, i, a) => !i || u - a[i - 1] > 1e-4);
  const ze = [carPlan(2, Q)[1], carPlan(3, Q)[1]], zs = steps(...ze, fine ? (S.bus ? 30 : 24) : 5); for (const a of arches) for (const k of steps(0, Math.PI, fine ? 20 : 8)) zs.push(clamp(a + Math.cos(k) * R * 1.0005, ze[1], ze[0])); zs.sort((a, b) => b - a);
  const U = uniq([...steps(0, 1, fine ? 7 : 2), ...steps(1, 2, fine ? 11 : 3), ...zs.map(z => carSide(z, Q)), ...steps(3, 4, fine ? 11 : 3), ...steps(4, 5, fine ? 7 : 2)]), rows = fine ? [0, 0.04, 0.09, 0.15, 0.24, 0.36, 0.44, 0.50, 0.56, 0.64, 0.715, 0.745, 0.80, 0.90, 1] : [0, 0.12, 0.5, 0.73, 1];
  const body = U.map(u => { const a = low(u), t = topOf(u), e = round(u), b = t - e; return [...rows.map(s => [u, Math.min(b, Math.max(a, yAt(s)))]), [u, b], ...(fine ? [0.35, 0.62, 0.82, 0.95, 1] : [0.7, 1]).map(k => [u, lerp(b, t, k)])]; }); both(m => P(sheet(sk, body, m), white));
  /* 引擎蓋與行李廂蓋：把左右上緣連起來，引擎蓋中央隆起、兩側各有一道摺線 */
  const deck = (u, c) => { const [x, y, z] = sk(u, topOf(u)), a = Math.abs(c), k = (x / S.w) ** 2; return [x * c, y + ((S.bus ? 0.02 : 0.034) * (1 - a * a) + (fine && !flat && u < 2.6 ? 0.013 * smooth(0.66, 0.56, a) : 0)) * k, z]; }, cs = fine ? steps(-1, 1, 30) : [-1, -0.6, 0, 0.6, 1];
  const lid = list => P(sheet(deck, list.map(u => cs.map(c => [u, c])), 1, 'up'), white), uA = carSide(S.A[0] - 0.16, Q), uD = carSide(S.D[0] + (S.gate === 'bed' ? 0 : 0.14), Q); lid([0.02, ...U.filter(u => u > 0.02 && u < uA), uA]); if (S.gate !== 'bed') lid([uD, ...U.filter(u => u > uD && u < 4.98), 4.98]);
  /* ---- 車艙：gh(u, 高度比例, 往外多少)。比例 1 是車頂邊緣，1–2 是往車頂轉過去的圓角 ---- */
  const mid = (S.A[1] + S.D[1]) / 2, half = (S.A[1] - S.D[1]) / 2 + 0.1, belt = z => curveAt(S.top, z) + 0.01, eave = z => S.roof - S.arc * clamp((z - mid) / half, -1.3, 1.3) ** 2, cab = S.bus ? [0.10, 0.12, 0.06] : flat ? [0.12, 0.16, 0.12] : [0.16, 0.22, 0.14];
  const gq = t => { const k = Math.min(t, 1), s = Math.sin(k * 3.14); return { f: lerp(S.A[0], S.A[1], k) + 0.035 * s, r: lerp(S.D[0], S.D[1], k) - (flat || S.gate === 'bed' ? 0 : 0.035 * s), w: lerp(S.wins[0], S.wins[1], k) + (S.bus ? 0.006 : 0.024) * s, rx: cab[0], rz: cab[1], tx: cab[0], tz: cab[1], bf: cab[2], br: 0.05, sb: 0.012 }; };
  const gh = (u, t, off) => { const k = clamp(t - 1, 0, 1) * Math.PI / 2, [x, z] = carPlanAt(u, gq(t), (off || 0) - 0.09 * (1 - Math.cos(k))); return [x, lerp(belt(z), eave(z), Math.min(t, 1)) + 0.055 * Math.sin(k), z]; }, gz = (z, t) => carSide(z, gq(t));
  const roof = (u, c) => { const [x, y, z] = gh(u, 2); return [x * c, y + (S.bus ? 0.05 : 0.035) * (1 - c * c) * (1 - clamp(Math.abs((z - mid) / half), 0, 1) ** 3) * Math.min(1, (x / S.wins[1]) ** 2 * 1.5), z]; }, GU = fine ? uniq([...steps(0, 1, 6), ...steps(1, 2, 8), ...steps(2, 3, 18), ...steps(3, 4, 8), ...steps(4, 5, 6)]) : [0, 1, 1.5, 2, 3, 3.5, 4, 5];
  const strip = (A, us, t0, t1, off, col, n) => both(m => A(sheet((u, t) => gh(u, t, off), us.map(u => steps(t0, t1, n || 2).map(t => [u, t])), m), col)), side = GU.filter(u => u >= 1.9 && u <= 3.1);
  strip(P, GU, 0.94, 1, 0.006, white, 1); strip(P, GU, 1, 2, 0.006, white, fine ? 5 : 2); P(sheet(roof, [0.02, ...GU.slice(1, -1), 4.98].map(u => cs.map(c => [u, c])), 1, 'up'), white);
  if (S.black) { const over = (u, c) => { const p = roof(u, c); p[1] += 0.004; return p; }; C(sheet(over, GU.filter(u => u > 0.5 && u < 4.5).map(u => cs.map(c => [u, c * 0.94])), 1, 'up'), gloss); }
  if (S.back > 0 && !S.box) { const u = gz(S.back, 0.5); strip(G, GU.filter(v => v < u).concat(u), 0, 0.95, 0, white, 4); strip(P, [u, ...GU.filter(v => v > u)], -0.04, 0.95, 0.007, white, 4); } else strip(G, GU, 0, 0.95, 0, white, fine ? 5 : 2);
  /* 車身上緣到窗戶之間的窄台 */
  both(m => D(sheet((z, k) => { const a = sk(carSide(z, Q), topOf(carSide(z, Q))), b = gh(gz(z, 0), 0); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }, steps(S.A[0] - 0.05, S.D[0] + 0.05, fine ? 24 : 4).map(z => [[z, 0], [z, 1]]), m, 'up'), black));
  /* 窗柱 */
  const post = (A, z, wide, off, col) => both(m => A(sheet((a, t) => gh(gz(z + a, t), t, off), steps(-wide, wide, 2).map(a => steps(0, 0.95, fine ? 5 : 2).map(t => [a, t])), m), col)), corner = (A, u0, u1, off, col, from, to) => both(m => A(sheet((a, t) => gh(lerp(from === undefined ? u0 : gz(from, t), to ? gz(to(t), t) : u1, a), t, off), steps(0, 1, fine ? 9 : 3).map(a => steps(-0.02, 0.96, fine ? 5 : 2).map(t => [a, t])), m), col));
  const aEnd = t => gq(t).f - cab[1] - 0.07; corner(C, S.bus ? 0.9 : 1.02, 0, 0.004, black, undefined, t => aEnd(t) - 0.02); corner(P, S.bus ? 0.96 : 1.2, 0, 0.009, white, undefined, aEnd);
  if (!(S.back > 0) || S.box) { const e = flat ? 0.88 : 1.1; corner(C, 0, 5 - e, 0.004, black, S.back + 0.022); corner(P, 0, 5 - e - 0.06, 0.009, white, S.back); } for (const [z, w] of S.posts) post(C, z, w, 0.005, gloss);
  if (fine) { strip(C, GU, -0.02, 0.045, 0.005, black, 1); strip(S.trim === 'chrome' ? C : D, side, -0.01, 0.026, 0.012, S.trim === 'chrome' ? silver : trim, 1); if (S.trim === 'chrome') strip(C, side, 0.925, 0.948, 0.011, silver, 1); if (S.bus) strip(C, GU, 0.86, 0.95, 0.005, black, 1); }
  /* ---- 內裝：門板、地板、座椅、儀表板與方向盤 ---- */
  const seatY = S.base - 0.52, inW = S.w - 0.11, zf = S.A[0] - 0.12, zb = S.D[0] + 0.12, cloth = 0x2f2b28, zc = S.bus || S.gate === 'bed' ? zb : zb + 0.24, lowest = S.sill + 0.12, doorH = S.base - lowest - 0.05;
  both(m => D(Bx(0.02, doorH, zf - zc), 0x1c1d1f, m * inW, lowest + doorH / 2, (zf + zc) / 2)); D(Bx(inW * 2, 0.04, zf - zb), 0x141516, 0, lowest, (zf + zb) / 2); for (const z of [zf, zb]) D(Bx(inW * (z === zb && !S.bus ? 1.56 : 2), doorH, 0.04), 0x17181a, 0, lowest + doorH / 2, z); D(RB(inW * 1.9, 0.16, 0.34, 0.05), 0x1a1b1d, 0, S.base - 0.05, zf - 0.12);
  D(RB(S.wins[1] * 1.8, 0.025, S.A[1] - S.D[1] - 0.04, 0.01), 0xa39d92, 0, eave(S.D[1]) - (S.bus ? 0.005 : 0.012), mid);
  const chair = (x, z, w) => { D(RB(w, 0.15, 0.48, fine ? 0.05 : 0), cloth, x, seatY, z); D(RB(w, 0.60, 0.13, fine ? 0.05 : 0), cloth, x, seatY + 0.33, z - 0.27, -0.2); if (!fine) return; for (const s of w > 1 ? [-0.34, 0.34] : [0]) { D(RB(0.26, 0.16, 0.09, 0.035), cloth, x + s * w, seatY + 0.73, z - 0.36, -0.15); for (const e of [-0.05, 0.05]) C(Cy(0.007, 0.007, 0.10, 6), silver, x + s * w + e, seatY + 0.64, z - 0.345); } };
  const zd = S.bus ? 3.3 : S.box ? 2.15 : S.back > 0 ? 1.06 : S.gate === 'bed' ? 0.42 : S.sport ? -0.22 : 0.06; if (S.bus) { chair(0.58, zd, 0.5); for (let z = 2.3; z > -3.8; z -= fine ? 0.82 : 1.64) for (const x of [-0.74, 0.74]) if (x > 0 || S.doors.every(d => Math.abs(d - z) > 0.9)) chair(x, z, 0.8); } else { for (const x of [-1, 1]) chair(x * S.w * 0.43, zd, 0.52); if (!(S.back > 0) && !S.sport) chair(0, zd - 0.96, S.w * 1.5); }
  if (fine) { D(new THREE.TorusGeometry(0.18, 0.015, 8, 28), 0x0c0c0d, S.w * 0.43, S.base - 0.03, zd + 0.52, -1.15); D(limb([S.w * 0.43, S.base - 0.03, zd + 0.52], [S.w * 0.43, S.base - 0.1, zd + 0.78], 0.025), 0x0c0c0d); if (!S.bus) { D(RB(0.22, 0.07, 0.03, 0.01), 0x0c0c0d, 0, S.roof - 0.10, S.A[1] - 0.02); C(RB(0.30, 0.15, 0.012, 0.004), 0x0d1014, 0, S.base + 0.02, zf - 0.28, -0.2); } }
  S.seat = [S.w * (S.bus ? 0.483 : 0.43), seatY + 0.08, zd - 0.12];
  /* ---- 輪拱的內襯、翻邊、煞車卡鉗與底盤 ---- */
  for (const a of arches) both(m => {
    const n = fine ? 24 : 10, e0 = Math.asin(clamp((S.sill - S.wheel) / R, -1, 1)), pt = (k, d) => { const an = lerp(e0, Math.PI - e0, k), z = a + Math.cos(an) * R, y = S.wheel + Math.sin(an) * R; return [sk(carSide(z, Q), y)[0] - d, y, z, an]; }, A = [], N = [], F = [], M = [], X = sk(carSide(a, Q), S.wheel + R)[0] - 0.3;
    for (let i = 0; i < n; i++) { const [p, q, r, s] = [pt(i / n, -0.004), pt((i + 1) / n, -0.004), pt((i + 1) / n, 0.3), pt(i / n, 0.3)]; for (const v of m > 0 ? [p, r, q, p, s, r] : [p, q, r, p, r, s]) { A.push(v[0] * m, v[1], v[2]); N.push(0, -Math.sin(v[3]), -Math.cos(v[3])); } const o = [m * X, S.sill, a], b = [m * X, p[1], p[2]], c = [m * X, q[1], q[2]]; F.push(...o, ...(m > 0 ? [...c, ...b] : [...b, ...c])); for (let k = 0; k < 3; k++) M.push(m, 0, 0); }
    D(rawGeo(A, N), 0x0a0a0b); D(rawGeo(F, M), 0x08080a); if (!fine) return;
    if (S.clad) { const B = [], V = [], ring = (k, r) => { const an = pt(k, 0)[3], z = a + Math.cos(an) * r, y = S.wheel + Math.sin(an) * r, p = sk(carSide(z, Q), Math.max(y, S.sill), 0.014); return [p[0] * m, y, z]; }; for (let i = 0; i < n; i++) { const [p, q, r, s] = [ring(i / n, R - 0.002), ring((i + 1) / n, R - 0.002), ring((i + 1) / n, R + 0.06), ring(i / n, R + 0.06)]; for (const v of m > 0 ? [p, q, r, p, r, s] : [p, r, q, p, s, r]) { B.push(...v); V.push(m, 0, 0); } } D(rawGeo(B, V), trim); }
    else P(tube(steps(0, 1, 16).map(k => { const p = pt(k, 0.005); return [p[0] * m, p[1], p[2]]; }), 0.009, 6, false, 22), white);
  });
  S.track = S.axle.map(z => (z > z1 ? sk(carSide(z, Q), S.wheel + R)[0] : S.w) - 0.36 * S.wheel); D(Bx(S.w * 1.5, 0.1, z0 - z1 - 0.5), 0x0b0b0c, 0, S.sill + 0.07, (z0 + z1) / 2); if (fine && S.rim < 2) S.axle.forEach((z, i) => both(m => C(RB(0.05, 0.17, 0.085, 0.02), S.sport ? 0xa5201b : 0x6d7275, m * (S.track[i] + 0.022), S.wheel + 0.04, z - S.wheel * 0.50)));
  /* ---- 貼在車身上的零件 ---- */
  const val = (f, u) => (typeof f === 'function' ? f(u) : f), pane = (A, u0, u1, y0, y1, off, col, n, k) => both(m => A(sheet((u, y) => sk(u, y, off), steps(u0, u1, fine ? n || 6 : Math.ceil((n || 6) / 3)).map(u => steps(val(y0, u), val(y1, u), k || 2).map(y => [u, y])), m), col));
  const line = (pts, m, w, col, A) => (A || D)(inlay(sk, pts, w || 0.006, m || 1, 0.0022), col === undefined ? 0x060607 : col), lines = (pts, w, col, A) => both(m => line(pts, m, w, col, A)), sideU = pts => pts.map(([z, y]) => [carSide(z, Q), y]), front = y => sk(0, y)[2], rear = y => sk(5, y)[2];
  const [style, ly, l0, l1] = S.lamp, hoodY = u => topOf(u) - 0.032;
  /* 裙邊與前後下擾流 */
  if (S.clad) { pane(D, 0, 2, S.sill, yAt(flat ? 0.24 : 0.17), 0.007, trim, 14, 4); if (!S.box) pane(D, 3, 5, S.sill, yAt(flat ? 0.24 : 0.20), 0.007, trim, 14, 4); if (arches[1] !== undefined) both(m => D(sheet((z, y) => sk(carSide(z, Q), y, 0.008), steps(arches[0] - R - 0.05, arches[1] + R + 0.05, fine ? 12 : 3).map(z => [S.sill, S.sill + 0.06, S.sill + 0.14].map(y => [z, y])), m), trim)); }
  else { pane(D, 0, 1.7, S.sill, yAt(0.055), 0.012, trim, 12, 1); pane(D, 3.7, 5, S.sill, yAt(0.16), 0.006, trim, 10, 2); if (fine) { const a = arches[0] - R - 0.03, b = arches[1] + R + 0.03; both(m => D(sheet((z, y) => sk(carSide(z, Q), y, 0.008), steps(a, b, 10).map(z => [S.sill, yAt(0.06)].map(y => [z, y])), m), trim)); for (const x of [-0.30, -0.10, 0.10, 0.30]) D(RB(0.014, 0.08, 0.10, 0.004), trim, x, yAt(0.08), rear(yAt(0.08)) + 0.02); } }
  /* 水箱罩、下進氣口與側導流口 */
  if (S.grille) {
    const [gu, a, b, cut, bars] = S.grille, k = u => clamp((u - gu * 0.62) / (gu * 0.38), 0, 1), y0 = u => a + cut * k(u), y1 = u => Math.min(b - cut * 0.25 * k(u), hoodY(u) - 0.012), rim = [[0, y0(0)], ...steps(gu * 0.62, gu, 4).map(u => [u, y0(u)]), ...steps(gu, 0, 8).map(u => [u, y1(u)])]; pane(C, 0, gu, y0, y1, 0.003, 0x08090a, 10);
    if (fine) { if (bars) for (let i = 1; i <= bars; i++) { const t = i / (bars + 1); pane(C, 0, gu - 0.02, u => lerp(y0(u), y1(u), t) - 0.005, u => lerp(y0(u), y1(u), t) + 0.005, 0.013, S.trim === 'chrome' ? 0xa9aeb0 : 0x34383b, 10, 1); } else for (let i = 1; i < 5; i++) pane(D, 0, gu - 0.02, u => lerp(y0(u), y1(u), i / 5) - 0.003, u => lerp(y0(u), y1(u), i / 5) + 0.003, 0.009, 0x2a2d2f, 10, 1); both(m => C(tube(rim.map(([u, y]) => { const p = sk(u, y, 0.006); return [p[0] * m, p[1], p[2]]; }), S.trim === 'chrome' ? 0.0085 : 0.007, 6, false, 34), bright)); }
  }
  if (!S.sport && !S.bus) { const a = yAt(S.clad ? 0.19 : 0.075), b = yAt(S.clad ? 0.29 : 0.20); pane(D, 0, 0.98, u => a + 0.03 * smooth(0.7, 0.98, u), b, 0.009, 0x0a0b0c, 8); if (fine) for (const t of [0.33, 0.66]) pane(D, 0, 0.9, lerp(a, b, t) - 0.004, lerp(a, b, t) + 0.004, 0.013, 0x2a2d2f, 8, 1); }
  if (!flat) { pane(D, 1.20, 1.54, u => yAt(0.10) + 0.05 * smooth(1.35, 1.54, u), u => yAt(0.27) + 0.035 * smooth(1.2, 1.54, u), 0.006, 0x0a0b0c, 8); if (fine) { lines([[1.20, yAt(0.27)], [1.20, yAt(0.105)], [1.38, yAt(0.11)]], 0.012, S.trim === 'chrome' ? silver : 0x2c2f32, C); both(m => { const p = sk(1.38, yAt(0.195), 0.004); H(Sp(0.026, 12, 8).scale(1, 1, 0.35), white, p[0] * m, p[1], p[2]); C(new THREE.TorusGeometry(0.030, 0.005, 6, 20).rotateY(m * 0.5), silver, p[0] * m, p[1], p[2] + 0.004); }); } }
  if (!S.bus) { const ey = S.grille[4] === 1 || !S.grille[4] ? ly + 0.03 : S.grille[2] - 0.055, z = front(ey) + 0.016; C(new THREE.TorusGeometry(0.042, 0.007, 8, 28), silver, 0, ey, z); C(CyZ(0.036, 0.036, 0.008, 20), gloss, 0, ey, z - 0.004); C(RB(0.05, 0.012, 0.008, 0.003), silver, 0, ey, z + 0.002, 0, 0, 0.6); }
  /* 頭燈：深色燈殼、兩顆魚眼、一道日行燈，外面罩一層透明 */
  if (style === 'round') both(m => { const p = sk(l0, ly, 0), q = [p[0] * m, p[1], p[2] - 0.012], ry = m * 0.42; C(new THREE.TorusGeometry(0.112, 0.013, 8, fine ? 36 : 14), silver, ...q, 0, ry); C(CyZ(0.108, 0.108, 0.02, 24), 0x1c1f21, ...q, 0, ry); H(Sp(0.064, 18, 10).scale(1, 1, 0.5), white, q[0], q[1], q[2] + 0.012, 0, ry); H(new THREE.TorusGeometry(0.090, 0.008, 6, fine ? 32 : 12), white, q[0] + m * 0.006, q[1], q[2] + 0.016, 0, ry); });
  else {
    const slim = style === 'slim', up = slim ? u => ly + 0.040 + 0.022 * smooth(l0, l1, u) : style === 'stack' ? u => ly + 0.11 : () => ly + 0.062, dn = slim ? u => ly - 0.045 + 0.070 * smooth(lerp(l0, l1, 0.45), l1, u) : style === 'stack' ? u => ly - 0.10 + 0.05 * smooth(l0, l1, u) : u => ly - 0.062 + 0.035 * smooth(1.2, l1, u), top = u => Math.min(up(u), hoodY(u) - 0.014), at = t => lerp(l0, l1, t);
    pane(C, l0 - 0.015, l1 + 0.015, u => dn(u) - 0.009, u => top(u) + 0.009, 0.002, 0x0c0d0f, 18); pane(C, at(0.10), at(0.86), u => dn(u) + 0.024, u => top(u) - 0.014, 0.005, 0x3b4043, 14); pane(H, at(0.015), at(0.96), u => dn(u) + 0.004, u => dn(u) + (fine ? 0.018 : 0.03), 0.019, white, 18, 1); pane(H, at(0.015), at(0.065), u => dn(u) + 0.004, u => top(u) - 0.006, 0.019, white, 2, 1);
    both(m => { for (const t of fine ? [0.24, 0.47] : [0.35]) { const u = at(t), r = Math.min(0.036, (top(u) - dn(u)) * 0.36), p = sk(u, (top(u) + dn(u)) / 2 + 0.008, 0.006); H(new THREE.SphereGeometry(fine ? r : r * 1.5, fine ? 16 : 8, fine ? 10 : 4).scale(1, 1, 0.45), white, p[0] * m, p[1], p[2]); if (fine) C(new THREE.TorusGeometry(r * 1.12, 0.006, 6, 24), silver, p[0] * m, p[1], p[2] + 0.004, 0, m * 0.25); } }); if (fine) { pane(G, l0, l1, dn, top, 0.0165, white, 14); pane(D, at(0.80), at(0.94), u => dn(u) + 0.026, u => top(u) - 0.014, 0.011, 0xb8640f, 4, 1); }
  }
  /* 尾燈：一般轎車是橫的並用一條光帶相連，掀背和廂型是直立的 */
  const tall = S.gate === 'hatch' || S.gate === 'doors' || S.gate === 'bed', tb = S.gate === 'trunk' ? topOf(4.2) - 0.10 : S.gate === 'bed' ? 1.09 : S.gate === 'doors' ? 1.16 : S.bus ? 1.0 : topOf(4.0) - 0.07, ta = S.gate === 'trunk' ? tb - 0.10 : S.gate === 'doors' ? 0.76 : S.gate === 'bed' ? 0.78 : S.bus ? 0.70 : tb - 0.23, tu = S.gate === 'trunk' ? [3.28, 4.46] : S.bus ? [3.9, 4.2] : flat || S.gate === 'bed' ? [3.5, 4.0] : [3.30, 4.24];
  if (!S.box) {
    const a = u => ta + (tall ? 0.10 : 0.05) * smooth(3.85, tu[0], u), at = t => lerp(tu[0], tu[1], t); pane(C, tu[0] - 0.015, tu[1] + 0.015, u => a(u) - 0.009, tb + 0.009, 0.002, 0x0c0d0f, 18); pane(T, tu[0], tu[1], a, tb, 0.008, 0x8c8c8c, 18);
    if (fine) { pane(T, at(0.04), at(0.95), tb - 0.026, tb - 0.010, 0.014, white, 18, 1); pane(T, at(0.90), at(0.95), u => a(u) + 0.012, tb - 0.010, 0.014, white, 2, 1); pane(D, at(0.42), at(0.86), ta + 0.014, ta + 0.040, 0.013, 0xe8eaea, 6, 1); pane(D, at(0.22), at(0.40), u => a(u) + 0.014, ta + 0.046, 0.013, 0x9c4a10, 4, 1); pane(T, 4.05, 4.3, yAt(0.20), yAt(0.235), 0.008, 0x9a9a9a, 4, 1); }
    if (S.gate === 'trunk') { pane(C, tu[1], 5, tb - 0.052, tb - 0.004, 0.003, 0x0c0d0f, 6, 1); pane(T, tu[1], 5, tb - 0.030, tb - 0.014, 0.008, white, 6, 1); }
  }
  /* 車牌 */
  const tag = (y, z, s) => { D(RB(0.44, 0.13, 0.010, 0.004), 0x1f2224, 0, y, z - s * 0.004); D(RB(0.41, 0.108, 0.014, 0.004), 0xeeebe0, 0, y, z); if (fine) D(lettering('YO-427', 0.0145, 0.96).rotateY(s > 0 ? 0 : Math.PI), 0x1b2a3a, 0, y, z + s * 0.0085); }, py = S.bus ? 0.44 : S.clad ? yAt(flat ? 0.34 : 0.255) : S.sport ? 0.475 : yAt(0.285); tag(py, front(py) + 0.016, 1); if (!S.box) { const y = S.gate === 'trunk' ? ta - 0.02 : S.gate === 'hatch' ? ta - 0.03 : S.gate === 'bed' ? 0.60 : yAt(0.33); tag(y, rear(y) - 0.012, -1); if (fine && !flat) C(RB(0.46, 0.016, 0.03, 0.006), bright, 0, y + 0.082, rear(y + 0.082) - 0.006); }
  /* ---- 後照鏡、把手、門縫、雨刷、天線 ---- */
  const mz = S.A[0] - (flat ? 0.22 : 0.34); if (!S.bus) both(m => { const big = flat, x = m * (S.w + (big ? 0.11 : 0.045)), y = S.base + (big ? 0.26 : 0.095), w = big ? 0.095 : 0.115, t = big ? 0.17 : 0.075; (S.clad ? D : P)(new THREE.SphereGeometry(1, fine ? 20 : 8, fine ? 10 : 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(w, t, 0.10), S.clad ? trim : white, x, y, mz); D(CyZ(1, 1, 0.02, 20).scale(w, t, 1), trim, x, y, mz - 0.008); C(CyZ(1, 1, 0.006, 20).scale(w * 0.9, t * 0.9, 1), 0x9fb0b8, x, y, mz - 0.02); D(limb([m * (S.wins[0] + 0.01), S.base + 0.02, mz - 0.01], [x - m * w * 0.5, y - t * 0.55, mz + 0.02], 0.022, 0.018), trim); if (fine && !big) H(RB(w * 0.9, 0.009, 0.012, 0.003), 0xd98a30, x, y - 0.004, mz + 0.096); });
  if (fine) {
    const B = S.posts.length ? S.posts[0][0] : S.back + 0.03, dF = Math.min(arches[0] - R - 0.05, S.A[0] - 0.10), y0 = yAt(0.10), y1 = S.top && topOf(carSide(B, Q)) - 0.02, grip = (z, m) => { const y = yAt(flat ? 0.80 : 0.815), p = sk(carSide(z, Q), y, 0.012); line(sideU([[z - 0.095, y], [z + 0.095, y]]), m, 0.042, 0x0a0a0b); (S.trim === 'chrome' ? C : S.clad ? D : P)(RB(0.020, 0.022, 0.19, 0.008), S.trim === 'chrome' ? silver : S.clad ? trim : white, p[0] * m, p[1], p[2]); };
    if (!S.bus) {
      lines(sideU([[dF + 0.05, topOf(carSide(dF, Q)) - 0.02], [dF, yAt(0.74)], [dF - 0.01, yAt(0.4)], [dF - 0.05, y0]])); lines(sideU([[B, y1], [B, y0], [dF - 0.05, y0]])); both(m => grip(B + 0.17, m));
      lines([[0, hoodY(0)], ...steps(0.3, uA, 14).map(u => [u, hoodY(u)])], 0.007); /* 引擎蓋 */
      if (S.posts.length) { const e = S.gate === 'bed' ? S.back + 0.03 : S.back + 0.02, a = arches[1], r = R + 0.055, arc = S.gate === 'bed' ? [[e, y0]] : steps(1.25, 0.1, 8).map(k => [a + Math.cos(k) * r, S.wheel + Math.sin(k) * r]).filter(([z, y]) => y < yAt(0.80) && z > e - 0.12).concat([[a + r, y0]]); lines(sideU([[e, topOf(carSide(e, Q)) - 0.02], [e - 0.01, yAt(0.84)], ...arc, [B, y0]])); both(m => grip(e + 0.24, m)); }
      if (S.gate === 'doors') { for (const z of [-0.64, -2.34]) line(sideU([[z, 1.15], [z, y0]]), -1); lines(sideU([[0.40, 1.02], [-2.30, 1.02]]), 0.03, 0x101112); line(sideU([[-0.64, y0], [0.40, y0]]), -1); grip(-0.50, -1); }
      if (S.gate === 'trunk') lines([[3.06, topOf(3.06) - 0.03], [3.5, topOf(3.5) - 0.03], [tu[1] + 0.05, tb + 0.02], [tu[1] + 0.06, yAt(0.52)], [5, yAt(0.52)]]); if (S.gate === 'hatch') lines([[tu[1] + 0.03, topOf(4.2) - 0.01], [tu[1] + 0.03, yAt(0.50)], [4.5, yAt(0.46)], [5, yAt(0.46)]]); if (S.gate === 'bed') lines([[4.1, 1.16], [4.1, 0.70], [5, 0.70]]); if (S.gate === 'doors') { both(m => C(sheet((u, t) => gh(u, t, 0.012), steps(4.14, 4.90, 6).map(u => [0.18, 0.5, 0.82].map(t => [u, t])), m), gloss)); lines([[5, 1.17], [5, S.sill + 0.2]], 0.010); both(m => D(inlay(gh, [[4.98, 0.02], [4.98, 0.97]], 0.014, m, 0.011), 0x060607)); for (const y of [0.6, 1.05]) both(m => { const p = sk(4.02, y, 0.006); D(RB(0.05, 0.09, 0.02, 0.006), trim, p[0] * m, p[1], p[2]); }); }
      if (!S.box) line(steps(0, Math.PI * 2, 16).map(a => [carSide((S.gate === 'bed' ? -1.05 : S.axle[1] - 0.02) + Math.cos(a) * 0.075, Q), (S.gate === 'bed' ? 0.95 : S.base - 0.15) + Math.sin(a) * 0.07]), -1, 0.005); if (!flat) { const q = gh(4.9, 1.9); P(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.022, 0.055, 0.085), white, 0, eave(S.D[1]) + 0.065, q[2] + 0.16); }
      if (S.gate === 'hatch' || S.sport) { const w = S.wins[1] * 0.86, z = S.sport ? z1 + 0.12 : S.D[1] - 0.05, y = S.sport ? topOf(4.6) + 0.045 : eave(S.D[1]) + 0.050, sag = k => (S.sport ? 0.01 * k * k : 0.045 * k ** 4); P(hull(steps(-1, 1, 8).map(k => { const x = k * w * (S.sport ? 1.15 : 1), q = z + 0.05 * k * k, d = S.sport ? 0.10 : 0.15; return [[x, y - 0.012 - sag(k), q + d], [x, y + 0.006 - sag(k), q + d], [x, y + (S.sport ? 0.035 : -0.004) - sag(k), q - d * 0.55], [x, y - 0.03 - sag(k), q - d * 0.55]]; })), white); T(RB(0.30, 0.014, 0.01, 0.004), 0xb0b0b0, 0, y - 0.004, z - (S.sport ? 0.062 : 0.086)); }
      const tips = S.box ? [] : S.sport ? [-0.52, -0.42, 0.42, 0.52] : S.clad || flat ? [-0.58] : [-0.50, 0.50]; for (const x of tips) { const z = rear(yAt(0.10)); C(CyZ(0.042, 0.042, 0.12, 20).scale(S.sport ? 1 : 1.35, 1, 1), silver, x, yAt(0.07), z + 0.045); D(CyZ(0.034, 0.034, 0.004, 20).scale(S.sport ? 1 : 1.35, 1, 1), 0x050506, x, yAt(0.07), z - 0.017); }
    }
    for (const x of [-0.42, 0.30]) { const a = gh(Math.abs(x) * 0.6, 0, 0.03), b = gh(Math.min(0.95, Math.abs(x + 0.44)), 0.10, 0.018); D(limb([x, a[1] + 0.012, a[2]], [x + 0.44, b[1], b[2]], 0.007, 0.005, 5), black); D(Cy(0.014, 0.016, 0.02, 8), black, x, a[1] + 0.014, a[2]); }
    if (S.rails) both(m => { const pts = steps(0.05, 0.95, 9).map(k => { const z = lerp(S.A[1] - 0.14, S.D[1] + 0.12, k), p = gh(gz(z, 1), 1.55, 0); return [p[0] * m, p[1] + (k > 0.1 && k < 0.9 ? 0.05 : 0.01), z]; }); C(tube(pts, 0.014, 8), S.trim === 'chrome' ? 0xa9aeb0 : gloss); });
  } else if (S.posts.length && !S.bus) lines(sideU([[S.posts[0][0], S.base - 0.03], [S.posts[0][0], S.sill + 0.06]]), 0.012);
  if (S.sign) { D(RB(0.40, 0.03, 0.18, 0.01), black, 0, S.roof + 0.09, -0.14); H(RB(0.50, 0.15, 0.14, 0.035), 0xffe9a0, 0, S.roof + 0.18, -0.14); if (fine) for (const s of [0, Math.PI]) D(lettering('TAXI', 0.022).rotateY(s), 0x1b1d1e, 0, S.roof + 0.18, -0.14 + (s ? -0.0715 : 0.0715)); if (fine) both(m => { for (let i = 0; i < 26; i++) for (const j of [0, 1]) if ((i + j) % 2) { const z = 1.0 - i * 0.075, y = 0.645 + j * 0.036; D(inlay(sk, sideU([[z, y], [z - 0.075, y]]), 0.036, m, 0.004), 0x17181a); } }); }
  const kit = { S, P, D, C, H, T, both, fine, sk, gh, pane, topOf, uD }; if (S.box) truckKit(kit); if (S.gate === 'bed') pickupKit(kit); if (S.bus) busKit(kit);
  if (!fine) delete L.chrome; const out = {}; for (const k in L) if (L[k].length) { out[k] = mergeGeos(L[k]); out[k].userData.keep = true; } return Object.assign(out, { spec: S, length: z0 - (S.box ? S.box[0] : z1) });
}
const CARS = {}, CARS_FAR = {}; for (const k in CAR_SPEC) { FINE = false; CARS_FAR[k] = buildCar(k, false); FINE = true; CARS[k] = buildCar(k, true); }
const TAXI_YELLOW = 0xe0a012;
const CAR_COLORS = [0xe4e3de, 0xe4e3de, 0x8f9598, 0x8f9598, 0x3f4549, 0x15171a, 0x15171a, 0x1b3a6b, 0x2f6fa3, 0x9c1713, 0x1f4a38, 0xc4b394, 0x6b1f2a, 0x5f8a8c, 0xb84a12];
/* 車漆：亮光漆底下有細小的金屬片，車身下緣帶一點灰塵 */
const carPaint = (() => {
  const m = keep(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.42, envMapIntensity: 1.0, clearcoat: 1, clearcoatRoughness: 0.02 }));
  m.onBeforeCompile = sh => {
    sh.uniforms.dustTex = { value: OBJ_TEX }; sh.vertexShader = 'varying vec3 vCarP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCarP = position;');
    sh.fragmentShader = 'uniform sampler2D dustTex; varying vec3 vCarP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float grime = texture2D(dustTex, vec2(vCarP.z * 0.35 + vCarP.x, vCarP.y * 0.8)).g; float dust = smoothstep(0.50, 0.14, vCarP.y + (grime - 0.5) * 0.30) * 0.34;
      float tilt = abs(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.rgb *= mix(0.62, 1.12, tilt * tilt);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.27, 0.22), dust);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, dust);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - dust;');
  }; m.customProgramCacheKey = () => 'carpaint'; return mirrors(m, 0.7);
})();
const carDull = keep(new STD({ vertexColors: true, roughness: 0.7, metalness: 0.0, envMapIntensity: 0.5 }));
const carChrome = mirrors(keep(new STD({ vertexColors: true, roughness: 0.16, metalness: 0.95, envMapIntensity: 1.2 })), 0.8);
const carHead = keep(TM({ vertexColors: true, emissive: 0xffe6b8, emissiveIntensity: 0.1, roughness: 0.08, envMapIntensity: 1.4 }));
/* 玻璃：透明，但反光的地方不透明 */
const carGlass = (() => {
  const m = keep(new STD({ color: 0x0a0f10, transparent: true, opacity: 0.6, depthWrite: false, roughness: 0.04, metalness: 0, envMapIntensity: 1.0 }));
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 shine = reflectedLight.directSpecular + reflectedLight.indirectSpecular; float solid = mix(diffuseColor.a, 1.0, clamp(max(shine.r, max(shine.g, shine.b)), 0.0, 1.0)); gl_FragColor = vec4((shine + (outgoingLight - shine) * diffuseColor.a) / max(solid, 0.01), solid);'); };
  m.customProgramCacheKey = () => 'carglass'; return mirrors(m, 1);
})();
const carTail = (() => {
  const m = keep(new STD({ vertexColors: true, roughness: 0.12, envMapIntensity: 1.0 })); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor * (0.10 + max(vColor.r - 0.45, 0.0) * 1.3);'); };
  m.customProgramCacheKey = () => 'cartail'; return m;
})();
/* 夜裡車頭燈照在路上的光 */
const beamMat = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); for (const x of [22, 42]) { const r = g.createRadialGradient(x, 100, 2, x, 78, 62); r.addColorStop(0, 'rgba(255,240,205,0.75)'); r.addColorStop(0.4, 'rgba(255,232,185,0.26)'); r.addColorStop(1, 'rgba(255,225,170,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 128); }
  g.globalCompositeOperation = 'destination-in'; const e = g.createLinearGradient(0, 0, 0, 128); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.25, 'rgba(0,0,0,0.5)'); e.addColorStop(0.85, 'rgba(0,0,0,1)'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(0, 0, 64, 128); g.globalCompositeOperation = 'destination-in'; const h = g.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.3, 'rgba(0,0,0,1)'); h.addColorStop(0.7, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(0, 0, 64, 128);
  return keep(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
})();
/* 街上隨機抽一輛：車種與顏色 */
const CAR_MIX = ['sedan', 'hatch', 'suv', 'wagon', 'mini', 'coupe', 'sedan', 'hatch', 'suv', 'pickup', 'van', 'taxi', 'truck'], CAR_SMALL = 9; /* 前面 9 種停得進一般的車格 */
function pickCar(rnd, small) { const n = small ? CAR_SMALL : CAR_MIX.length, kind = CAR_MIX[Math.floor(rnd() * n)], c = CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)]; return { kind, color: kind === 'taxi' ? TAXI_YELLOW : (kind === 'van' || kind === 'truck') && c === 0x15171a ? 0xe4e3de : c }; }
