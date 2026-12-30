/* 汽車、貨車與公車的模型。車頭朝 +z，輪子貼地在 y=0，左側是 +x（駕駛座）。
   車殼是一整張連續的曲面：平面上的輪廓線 u 從車頭中央（0）繞到車尾中央（5），
   0–1 車頭、1–2 前角、2–3 側面、3–4 後角、4–5 車尾，左右對稱 */
'use strict';

/* 通過各點的平滑曲線；K 依 x 由小到大 */
function curveAt(K, x) {
  const n = K.length; if (x <= K[0][0]) return K[0][1]; if (x >= K[n - 1][0]) return K[n - 1][1];
  let i = 0; while (x > K[i + 1][0]) i++; const slope = j => { const a = K[Math.max(0, j - 1)], b = K[Math.min(n - 1, j + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [x0, y0] = K[i], [x1, y1] = K[i + 1], h = x1 - x0, t = (x - x0) / h, a = slope(i) * h, b = slope(i + 1) * h; return y0 + t * (a + t * (3 * (y1 - y0) - 2 * a - b + t * (a + b - 2 * (y1 - y0))));
}
/* 車子的平面輪廓 */
function carPlan(u, q) {
  const xi = q.w - q.rx, zf = q.f - q.bf * (xi / q.w) ** 2, zr = q.r + q.br * (xi / q.w) ** 2, H = Math.PI / 2;
  if (u <= 1) return [xi * u, q.f - q.bf * (xi * u / q.w) ** 2];
  if (u <= 2) { const a = (u - 1) * H; return [xi + q.rx * Math.sin(a), zf - q.rz * (1 - Math.cos(a))]; }
  if (u <= 3) { const t = u - 2; return [q.w + q.sb * 4 * t * (1 - t), lerp(zf - q.rz, zr + q.rz, t)]; }
  if (u <= 4) { const a = (4 - u) * H; return [xi + q.rx * Math.sin(a), zr + q.rz * (1 - Math.cos(a))]; }
  return [xi * (5 - u), q.r + q.br * (xi * (5 - u) / q.w) ** 2];
}
const carPlanAt = (u, q, d) => { const [x, z] = carPlan(u, q), a = carPlan(u - 0.004, q), b = carPlan(u + 0.004, q), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [x - dz / l * d, z + dx / l * d]; };
/* 側面上 z 對應的 u */
const carSide = (z, q) => { const k = ((q.w - q.rx) / q.w) ** 2, a = q.f - q.bf * k - q.rz, b = q.r + q.br * k + q.rz; return 2 + clamp((a - z) / (a - b), 0, 1); };
/* 把曲面 base(a, b) 上的格點 rows 接成一片，法線由曲面本身算出，反光才會平滑 */
function sheet(base, rows, m, face) {
  const P = [], N = [], I = [], n = rows[0].length, e = 0.003;
  for (const r of rows) for (const [a, b] of r) {
    const p = base(a, b), A = base(a - e, b), B = base(a + e, b), C = base(a, b - e), D = base(a, b + e), s = [0, 1, 2].map(i => B[i] - A[i]), t = [0, 1, 2].map(i => D[i] - C[i]);
    let v = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]; const l = Math.hypot(...v); if (l < 1e-9) v = [0, 1, 0]; else { const k = face === 'up' ? v[1] : v[0] * p[0] * 5 + v[2] * p[2] + (v[1] > 0 ? 1e-6 : -1e-6); v = v.map(c => c / l * (k < 0 ? -1 : 1)); }
    P.push(p[0] * m, p[1], p[2]); N.push(v[0] * m, v[1], v[2]);
  }
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; for (const t of [[a, b, c], [b, d, c]]) {
    const [p, q, r] = t.map(k => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]), s = q.map((v, k) => v - p[k]), w = r.map((v, k) => v - p[k]), f = (s[1] * w[2] - s[2] * w[1]) * N[a * 3] + (s[2] * w[0] - s[0] * w[2]) * N[a * 3 + 1] + (s[0] * w[1] - s[1] * w[0]) * N[a * 3 + 2]; f < 0 ? I.push(t[0], t[2], t[1]) : I.push(...t); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g.toNonIndexed();
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));

/* 尺寸單位都是公尺。top 是車身上緣的高度線；A、D 是擋風玻璃與後窗的下緣和上緣位置；posts 是窗柱 */
const CAR_SPEC = {
  sedan: { z: [2.28, -2.32], w: 0.9, wheel: 0.325, axle: [1.42, -1.36], sill: 0.20, top: [[-2.32, 0.90], [-2.15, 0.965], [-1.6, 0.97], [0.9, 0.935], [1.4, 0.89], [2.0, 0.79], [2.28, 0.69]], base: 0.962, roof: 1.40, A: [1.08, 0.24], D: [-1.78, -0.98], wins: [0.80, 0.60], posts: [[-0.14, 0.05]], back: -1.12, lamp: 0.63 },
  hatch: { z: [2.0, -2.0], w: 0.88, wheel: 0.315, axle: [1.24, -1.24], sill: 0.21, rz: 0.27, top: [[-2.0, 0.98], [-1.7, 0.985], [0.9, 0.95], [1.4, 0.90], [1.78, 0.81], [2.0, 0.70]], base: 0.978, roof: 1.44, A: [1.06, 0.28], D: [-1.93, -1.50], wins: [0.785, 0.61], posts: [[-0.16, 0.05]], back: -1.20, lamp: 0.66 },
  wagon: { z: [2.32, -2.42], w: 0.905, wheel: 0.33, axle: [1.44, -1.38], sill: 0.21, top: [[-2.42, 0.97], [-2.1, 0.975], [0.9, 0.94], [1.4, 0.895], [2.05, 0.80], [2.32, 0.70]], base: 0.968, roof: 1.44, A: [1.08, 0.24], D: [-2.32, -1.92], wins: [0.80, 0.62], posts: [[-0.14, 0.05], [-1.16, 0.05]], back: -1.95, lamp: 0.64, rails: true },
  suv: { z: [2.24, -2.28], w: 0.945, wheel: 0.375, axle: [1.38, -1.38], sill: 0.30, top: [[-2.28, 1.08], [-2.0, 1.09], [0.85, 1.07], [1.35, 1.03], [1.95, 0.95], [2.24, 0.83]], base: 1.086, roof: 1.62, A: [1.0, 0.34], D: [-2.18, -1.84], wins: [0.84, 0.67], posts: [[-0.14, 0.05], [-1.14, 0.05]], back: -1.82, lamp: 0.80, rails: true, clad: true },
  van: { z: [2.52, -2.58], w: 0.985, wheel: 0.345, axle: [1.66, -1.60], sill: 0.26, top: [[-2.58, 1.17], [-2.3, 1.18], [1.55, 1.18], [1.95, 1.13], [2.3, 1.02], [2.52, 0.86]], base: 1.178, roof: 2.02, A: [1.92, 1.16], D: [-2.54, -2.47], wins: [0.915, 0.80], posts: [], back: 0.36, solid: true, lamp: 0.78, clad: true },
  truck: { z: [2.86, 0.86], w: 1.02, wheel: 0.385, axle: [2.05, -1.62], sill: 0.36, top: [[0.86, 1.30], [2.3, 1.30], [2.6, 1.24], [2.86, 1.04]], base: 1.28, roof: 2.06, A: [2.52, 2.06], D: [0.90, 0.94], wins: [0.945, 0.86], posts: [], back: 1.08, lamp: 0.80, clad: true, cargo: true },
  bus: { z: [3.76, -3.76], w: 1.15, wheel: 0.44, axle: [2.30, -2.15], sill: 0.30, top: [[-3.76, 1.30], [3.76, 1.30]], base: 1.27, roof: 2.62, A: [3.72, 3.56], D: [-3.72, -3.60], wins: [1.11, 1.04], posts: [[2.42, 0.05], [1.32, 0.05], [0.22, 0.05], [-0.88, 0.05], [-1.98, 0.05]], back: -3.1, lamp: 0.74, bus: true }
};
CAR_SPEC.taxi = Object.assign({}, CAR_SPEC.sedan, { sign: true });
const CAR_IN = { /* 車身各高度往內縮多少：側面、車頭、車尾；高度從底邊到窗下緣算 0–1 */
  side: [[0, 0.075], [0.08, 0.02], [0.24, 0.004], [0.5, -0.004], [0.60, -0.008], [0.66, 0.006], [0.82, 0.012], [1, 0.03]],
  front: [[0, 0.13], [0.1, 0.03], [0.22, 0], [0.38, 0], [0.44, 0.03], [0.5, 0.055], [0.72, 0.07], [1, 0.15]],
  rear: [[0, 0.11], [0.1, 0.025], [0.24, 0], [0.42, 0], [0.47, 0.03], [0.54, 0.05], [0.8, 0.05], [1, 0.07]],
  flat: [[0, 0.07], [0.12, 0.012], [0.3, 0], [0.7, 0.004], [1, 0.012]]
};

/* 每種車分成幾個零件：車漆（顏色由每輛車決定）、黑色塑膠與內裝、金屬、玻璃、頭燈、尾燈 */
function buildCar(kind, fine) {
  const S = CAR_SPEC[kind], L = { paint: [], dull: [], chrome: [], glass: [], head: [], tail: [] }, { paint: P, dull: D, chrome: C, glass: G, head: H, tail: T } = Object.fromEntries(Object.keys(L).map(k => [k, grp(L[k], 0, 0, 0, 0)]));
  const white = 0xffffff, black = 0x101112, trim = 0x1b1d1e, silver = 0xc3c7c9, [z0, z1] = S.z, flat = S.bus || S.solid || S.cargo, both = f => { f(1); f(-1); };
  const Q = { f: z0, r: z1, w: S.w, rx: S.bus ? 0.16 : 0.30, rz: S.rz || (S.bus ? 0.14 : flat ? 0.26 : 0.36), bf: S.bus ? 0.05 : 0.13, br: flat ? 0.02 : 0.09, sb: 0.012 };
  /* 車身：sk(u, 高度, 往外多少) */
  const topOf = u => curveAt(S.top, carPlan(u, Q)[1]), turn = 0.055;
  const inset = (u, y) => { const s = (y - S.sill) / (S.base - S.sill), a = smooth(2.2, 1.05, u), b = smooth(2.8, 3.95, u); return curveAt(CAR_IN.side, s) * (1 - a) * (1 - b) + curveAt(S.bus ? CAR_IN.flat : CAR_IN.front, s) * a + curveAt(flat ? CAR_IN.flat : CAR_IN.rear, s) * b; };
  const sk = (u, y, off) => { const t = topOf(u), k = clamp((y - t + turn) / turn, 0, 1), [x, z] = carPlanAt(u, Q, (off || 0) - inset(u, Math.min(y, t)) - turn * (1 - Math.sqrt(1 - k * k * 0.999))); return [x, y, z]; };
  const R = S.wheel + 0.055, arches = S.axle.filter(z => z < z0 && z > z1), low = u => { let y = S.sill; if (u > 2 && u < 3) { const z = carPlan(u, Q)[1]; for (const a of arches) { const d = Math.abs(z - a); if (d < R) y = Math.max(y, S.wheel + Math.sqrt(R * R - d * d)); } } return y; };
  const zs = fine ? steps(carPlan(2, Q)[1], carPlan(3, Q)[1], S.bus ? 30 : 22) : steps(carPlan(2, Q)[1], carPlan(3, Q)[1], 5); for (const a of arches) for (const k of steps(0, Math.PI, fine ? 18 : 8)) zs.push(a + Math.cos(k) * R * 1.0005); zs.sort((a, b) => b - a);
  const U = [...steps(0, 1, fine ? 6 : 2), ...steps(1, 2, fine ? 9 : 3), ...zs.map(z => carSide(z, Q)), ...steps(3, 4, fine ? 9 : 3), ...steps(4, 5, fine ? 6 : 2)].filter((u, i, a) => !i || u - a[i - 1] > 1e-4), vs = fine ? [0, 0.05, 0.12, 0.22, 0.34, 0.45, 0.55, 0.62, 0.68, 0.8, 0.92, 1] : [0, 0.12, 0.5, 1];
  const yMin = Math.min(...S.top.map(p => p[1])), body = U.map(u => { const a = low(u), t = topOf(u), b = t - turn; /* 下半部每一排的高度固定，輪拱旁的曲面才不會皺 */ return [...vs.map(v => [u, Math.min(b, Math.max(a, v < 0.6 ? lerp(S.sill, yMin - turn, v) : lerp(lerp(S.sill, yMin - turn, v), lerp(S.sill, b, v), (v - 0.6) / 0.4)))]), ...(fine ? [0.35, 0.62, 0.82, 0.95, 1] : [0.7, 1]).map(k => [u, lerp(b, t, k)])]; });
  both(m => P(sheet(sk, body, m), white));
  /* 引擎蓋與行李廂蓋：把左右上緣連起來 */
  const deck = (u, c) => { const [x, y, z] = sk(u, topOf(u)), a = Math.abs(c); return [x * c, y + ((S.bus ? 0.02 : 0.035) * (1 - a * a) + (fine && !flat && u < 2.6 ? 0.008 * Math.exp(-(((a - 0.7) / 0.11) ** 2)) : 0)) * (x / S.w) ** 2, z]; }, cs = fine ? steps(-1, 1, 22) : [-1, -0.6, 0, 0.6, 1];
  const lid = list => P(sheet(deck, list.map(u => cs.map(c => [u, c])), 1, 'up'), white), uA = carSide(S.A[0] - 0.16, Q), uD = carSide(S.D[0] + 0.14, Q);
  lid([0.02, ...U.filter(u => u > 0.02 && u < uA), uA]); lid([uD, ...U.filter(u => u > uD && u < 4.98), 4.98]);
  /* 車艙：gh(u, 高度比例, 往外多少)。比例 1 是車頂邊緣，1–2 是往車頂轉過去的圓角 */
  const gq = t => { const k = Math.min(t, 1); return { f: lerp(S.A[0], S.A[1], k) + 0.03 * Math.sin(k * 3.14), r: lerp(S.D[0], S.D[1], k) - (flat ? 0 : 0.03 * Math.sin(k * 3.14)), w: lerp(S.wins[0], S.wins[1], k) + (S.bus ? 0.008 : 0.022) * Math.sin(k * 3.14), rx: 0.09, rz: 0.12, bf: S.bus ? 0.06 : 0.13, br: 0.05, sb: 0.012 }; };
  const gh = (u, t, off) => { const k = clamp(t - 1, 0, 1) * Math.PI / 2, [x, z] = carPlanAt(u, gq(t), (off || 0) - 0.085 * (1 - Math.cos(k))); return [x, lerp(S.base, S.roof, Math.min(t, 1)) + 0.055 * Math.sin(k), z]; }, gz = (z, t) => carSide(z, gq(t));
  const mid = (S.A[1] + S.D[1]) / 2, half = (S.A[1] - S.D[1]) / 2 + 0.1, roof = (u, c) => { const [x, y, z] = gh(u, 2); return [x * c, y + (S.bus ? 0.05 : 0.035) * (1 - c * c) * (1 - clamp(Math.abs((z - mid) / half), 0, 1) ** 3) * Math.min(1, (x / S.wins[1]) ** 2 * 1.5), z]; };
  const GU = fine ? [...steps(0, 1, 6), ...steps(1, 2, 6), ...steps(2, 3, 14), ...steps(3, 4, 6), ...steps(4, 5, 5)].filter((u, i, a) => !i || u - a[i - 1] > 1e-4) : [0, 1, 1.5, 2, 3, 3.5, 4, 5];
  const strip = (A, us, t0, t1, off, col, n) => both(m => A(sheet((u, t) => gh(u, t, off), us.map(u => steps(t0, t1, n || 2).map(t => [u, t])), m), col));
  strip(P, GU, 0.94, 1, 0.006, white, 1); strip(P, GU, 1, 2, 0.006, white, fine ? 5 : 2); P(sheet(roof, [0.02, ...GU.slice(1, -1), 4.98].map(u => cs.map(c => [u, c])), 1, 'up'), white);
  if (S.solid) { const u = gz(S.back, 0.5); strip(G, GU.filter(v => v < u).concat(u), 0, 0.95, 0, white, 4); strip(P, [u, ...GU.filter(v => v > u)], -0.04, 0.95, 0.007, white, 4); }
  else strip(G, GU, 0, 0.95, 0, white, fine ? 5 : 2);
  /* 窗柱：zAt 是上下兩端的位置 */
  const post = (A, z, wide, off, col) => both(m => A(sheet((a, t) => gh(gz(z + a, t), t, off), steps(-wide, wide, 2).map(a => steps(0, 0.95, fine ? 5 : 2).map(t => [a, t])), m), col));
  const corner = (A, u0, u1, off, col, z0_, z1_) => both(m => A(sheet((a, t) => { const lo = z0_ === undefined ? u0 : gz(z0_, t), hi = z1_ === undefined ? u1 : gz(z1_(t), t); return gh(lerp(lo, hi, a), t, off); }, steps(0, 1, fine ? 9 : 3).map(a => steps(-0.02, 0.96, fine ? 5 : 2).map(t => [a, t])), m), col));
  const aEnd = t => gq(t).f - 0.13 - (S.bus ? 0.06 : 0.055); corner(D, S.bus ? 0.9 : 1.02, 0, 0.004, black, undefined, t => aEnd(t) - 0.02); corner(P, S.bus ? 0.96 : 1.16, 0, 0.009, white, undefined, aEnd);
  if (!S.solid) { const e = flat ? 0.88 : 1.1; corner(D, 0, 5 - e, 0.004, black, S.back + 0.022); corner(P, 0, 5 - e - 0.05, 0.009, white, S.back); }
  for (const [z, w] of S.posts) { post(D, z, w, 0.005, black); if (fine && !S.bus) post(D, z, 0.006, 0.0075, 0x000000); }
  if (fine) { strip(D, GU, -0.02, 0.05, 0.005, black, 1); strip(S.clad ? D : C, GU.filter(u => u >= 1.9 && u <= 3.1), -0.005, 0.028, 0.012, S.clad ? trim : silver, 1); if (S.bus) strip(D, GU, 0.86, 0.95, 0.005, black, 1); }
  /* 內裝：門板、地板、座椅、儀表板與方向盤 */
  const seatY = S.base - 0.52, inW = S.w - 0.09, zf = S.A[0] - 0.12, zb = S.D[0] + 0.12, cloth = 0x2c2d30;
  { const zc = S.bus ? zb : zb + 0.24; both(m => D(Bx(0.02, S.base - 0.32, zf - zc), 0x1c1d1f, m * inW, (S.base + 0.30) / 2, (zf + zc) / 2)); } D(Bx(inW * 2, 0.04, zf - zb), 0x141516, 0, 0.33, (zf + zb) / 2); for (const z of [zf, zb]) D(Bx(inW * (z === zb && !S.bus ? 1.56 : 2), S.base - 0.36, 0.04), 0x17181a, 0, (S.base + 0.30) / 2, z); D(RB(inW * 1.9, 0.16, 0.34, 0.04), 0x1a1b1d, 0, S.base - 0.045, zf - 0.12);
  const chair = (x, z, w) => { D(RB(w, 0.15, 0.48, fine ? 0.05 : 0), cloth, x, seatY, z); D(RB(w, 0.62, 0.13, fine ? 0.05 : 0), cloth, x, seatY + 0.33, z - 0.27, -0.2); if (fine) D(RB(w * 0.55, 0.16, 0.09, 0.035), cloth, x, seatY + 0.74, z - 0.36, -0.15); };
  const zd = S.bus ? 2.75 : S.solid ? 1.0 : S.cargo ? 1.55 : 0.05; if (S.bus) { chair(0.55, zd, 0.5); for (let z = 1.5; z > -3.2; z -= fine ? 0.82 : 1.64) for (const x of [-0.72, 0.72]) chair(x, z, 0.8); } else { for (const x of [-1, 1]) chair(x * S.w * 0.43, zd, 0.52); if (!S.solid && !S.cargo) chair(0, zd - 0.98, S.w * 1.5); }
  if (fine) { D(new THREE.TorusGeometry(0.18, 0.014, 8, 28), 0x0c0c0d, S.w * 0.43, S.base - 0.03, zd + 0.52, -1.15); D(limb([S.w * 0.43, S.base - 0.03, zd + 0.52], [S.w * 0.43, S.base - 0.1, zd + 0.78], 0.025), 0x0c0c0d); if (!S.bus) D(RB(0.22, 0.07, 0.03, 0.01), 0x0c0c0d, 0, S.roof - 0.09, S.A[1] - 0.02); }
  S.seat = [S.w * (S.bus ? 0.478 : 0.43), seatY + 0.08, zd - 0.12];
  /* 輪拱的翻邊、內襯與底盤 */
  for (const a of arches) both(m => {
    const n = fine ? 22 : 10, pt = (k, d) => { const an = lerp(Math.asin(clamp((S.sill - S.wheel) / R, -1, 1)), Math.PI - Math.asin(clamp((S.sill - S.wheel) / R, -1, 1)), k), z = a + Math.cos(an) * R, y = S.wheel + Math.sin(an) * R, p = sk(carSide(z, Q), y); return [p[0] - d, y, z, an]; }, A = [], N = [];
    for (let i = 0; i < n; i++) { const [p, q, r, s] = [pt(i / n, -0.004), pt((i + 1) / n, -0.004), pt((i + 1) / n, 0.3), pt(i / n, 0.3)]; for (const v of m > 0 ? [p, r, q, p, s, r] : [p, q, r, p, r, s]) { A.push(v[0] * m, v[1], v[2]); N.push(0, -Math.sin(v[3]), -Math.cos(v[3])); } }
    const X = sk(carSide(a, Q), S.wheel + R)[0] - 0.3; D(rawGeo(A, N), 0x0a0a0b); { const F = [], M = []; for (let i = 0; i < n; i++) { const [p, q] = [pt(i / n, 0), pt((i + 1) / n, 0)], o = [m * X, S.sill, a], b = [m * X, p[1], p[2]], c = [m * X, q[1], q[2]]; F.push(...o, ...(m > 0 ? [...c, ...b] : [...b, ...c])); for (let k = 0; k < 3; k++) M.push(m, 0, 0); } D(rawGeo(F, M), 0x08080a); }
    if (S.clad && fine) { const B = [], M = []; for (let i = 0; i < n; i++) { const ring = (k, r) => { const [, , , an] = pt(k, 0), z = a + Math.cos(an) * r, y = S.wheel + Math.sin(an) * r, p = sk(carSide(z, Q), Math.max(y, S.sill), 0.012); return [p[0] * m, y, z]; }; const [p, q, r, s] = [ring(i / n, R - 0.002), ring((i + 1) / n, R - 0.002), ring((i + 1) / n, R + 0.055), ring(i / n, R + 0.055)]; for (const v of m > 0 ? [p, q, r, p, r, s] : [p, r, q, p, s, r]) { B.push(...v); M.push(m, 0, 0); } } D(rawGeo(B, M), trim); }
  });
  S.track = S.axle.map(z => (z > z1 ? sk(carSide(z, Q), S.wheel + R)[0] : S.w - 0.02) - 0.40 * S.wheel); D(Bx(S.w * 1.5, 0.1, z0 - z1 - 0.5), 0x0b0b0c, 0, S.sill + 0.07, (z0 + z1) / 2); if (S.clad && fine) both(m => D(sheet((z, y) => sk(carSide(z, Q), y, 0.008), steps(arches[0] - R - 0.05, (arches[1] === undefined ? z1 + 0.3 : arches[1]) + (arches[1] === undefined ? 0 : R + 0.05), 12).map(z => [S.sill, S.sill + 0.06, S.sill + 0.14].map(y => [z, y])), m), trim));
  /* 車頭：水箱罩、下進氣口、車燈、車牌 */
  const pane = (A, u0, u1, y0, y1, off, col, n, k) => both(m => A(sheet((u, y) => sk(u, y, off), steps(u0, u1, n || 6).map(u => steps(typeof y0 === 'function' ? y0(u) : y0, typeof y1 === 'function' ? y1(u) : y1, k || 2).map(y => [u, y])), m), col)), ly = S.lamp, h = S.base - S.sill, yAt = s => S.sill + s * h, front = y => sk(0, y)[2], rear = y => sk(5, y)[2];
  const nose = topOf(0.3); if (!S.bus) { pane(D, 0, 0.50, ly - 0.055, Math.min(ly + 0.065, nose - 0.05), 0.004, black, 5); if (fine) for (let i = 0; i < 4; i++) pane(C, 0, 0.48, ly - 0.045 + i * 0.028, ly - 0.037 + i * 0.028, 0.014, 0x8d9194, 4, 1); C(CyZ(0.045, 0.045, 0.02, 24), silver, 0, ly + 0.005, front(ly) + 0.02); }
  pane(D, 0, 0.82, yAt(0.08), yAt(0.21), 0.004, black, 6); const lampU = S.bus ? [0.62, 1.1] : [0.56, 1.62], up = u => ly + 0.075 - 0.02 * smooth(1.0, 1.6, u), dn = u => ly - 0.062 + 0.055 * smooth(1.0, 1.62, u);
  pane(D, lampU[0] - 0.03, lampU[1] + 0.03, u => dn(u) - 0.012, u => up(u) + 0.012, 0.001, black, 18); pane(C, lampU[0], lampU[1], dn, up, 0.007, 0x6f7578, 18);
  both(m => { for (const [u, r] of fine ? [[lampU[0] + 0.13, 0.05], [lampU[0] + 0.42, 0.054]] : [[lampU[0] + 0.25, 0.065]]) { const p = sk(u, ly + 0.006, 0.004); H(new THREE.SphereGeometry(r, fine ? 14 : 8, fine ? 8 : 4).scale(1, 1, 0.28), white, p[0] * m, p[1], p[2]); if (fine) C(new THREE.TorusGeometry(r * 1.06, 0.007, 6, 24), silver, p[0] * m, p[1], p[2] + 0.004); } }); if (fine) pane(G, lampU[0], lampU[1], dn, up, 0.02, white, 10); pane(D, lampU[1] - 0.24, lampU[1] - 0.02, u => dn(u) + 0.008, u => up(u) - 0.012, 0.011, 0xb8640f, 4);
  /* 車尾：尾燈、倒車燈、保險桿下緣、排氣管 */
  const tu = S.bus ? [3.9, 4.25] : flat ? [3.45, 4.02] : [3.35, 4.42], ta = S.cargo ? 0.55 : flat ? ly - 0.02 : ly + 0.02, tb = S.cargo ? 0.66 : flat ? ly + 0.32 : ly + 0.17; pane(D, tu[0] - 0.02, tu[1] + 0.02, ta - 0.01, tb + 0.01, 0.001, black, 18);
  if (!S.cargo) { pane(T, tu[0], tu[1], flat ? ta : u => ta + 0.045 * smooth(3.9, 3.35, u), tb, 0.009, white, 18); if (fine) { pane(C, tu[1] - (flat ? 0.4 : 0.36), tu[1] - 0.04, ta + 0.012, ta + 0.045, 0.012, 0xe8eaea, 3, 1); pane(D, tu[0] + 0.05, tu[1] - 0.4 > tu[0] + 0.06 ? tu[1] - 0.4 : tu[1] - 0.04, ta + 0.05, ta + 0.075, 0.012, 0x9c4a10, 4, 1); } }
  pane(D, 4.0, 5, yAt(0), yAt(0.12), 0.005, trim, 6); if (S.clad) { pane(D, 0, 2.0, S.sill, yAt(S.solid ? 0.26 : 0.16), 0.007, trim, 14, 4); if (!S.cargo) pane(D, 3.0, 5, S.sill, yAt(S.solid ? 0.24 : 0.2), 0.007, trim, 14, 4); }
  const tag = (y, z, s) => { D(RB(0.40, 0.125, 0.014, 0.004), 0xeeebe0, 0, y, z); for (let i = 0; i < 6; i++) D(Bx(0.03, 0.062, 0.004), 0x1b2a3a, -0.145 + i * 0.05 + (i > 2 ? 0.035 : 0), y, z + s * 0.009); D(RB(0.43, 0.15, 0.01, 0.004), 0x25282a, 0, y, z - s * 0.004); }; tag(yAt(0.32), front(yAt(0.32)) + 0.012, 1); if (!S.cargo) tag(flat ? yAt(0.33) : ly + 0.05, rear(flat ? yAt(0.33) : ly + 0.05) - 0.012, -1);
  const lineOn = (pts, r, col) => both(m => D(tube(pts.flatMap((p, i) => i ? steps(0, 1, Math.max(1, Math.ceil(Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) / 0.07))).slice(1).map(t => [lerp(pts[i - 1][0], p[0], t), lerp(pts[i - 1][1], p[1], t)]) : [p]).map(([z, y]) => { const p = sk(carSide(z, Q), y, 0.0045); return [p[0] * m, p[1], p[2]]; }), r || 0.0048, 5), col || 0x050506));
  /* 後照鏡、把手、門縫、雨刷、天線 */
  const mz = S.A[0] - (S.bus ? -0.05 : 0.30), mirror = fine ? 0.03 : 0; both(m => { const x = m * ((S.bus ? S.w : S.w - 0.02) + 0.14), y = S.base + (S.bus ? 0.72 : S.solid || S.cargo ? 0.2 : 0.075), hi = S.bus || S.solid || S.cargo ? 0.3 : 0.145; (S.clad || S.bus ? D : P)(RB(0.19, hi, 0.10, mirror), S.clad || S.bus ? trim : white, x, y, mz); C(Bx(0.155, hi - 0.035, 0.006), 0x9fb0b8, x, y, mz - 0.053); D(limb([m * (S.w - 0.12), S.base - 0.01, mz + 0.02], [x, y - hi * 0.32, mz], 0.018), trim); });
  if (fine) {
    const B = S.posts.length ? S.posts[0][0] : S.back + 0.02, sy = S.sill + 0.045, ty = S.base - 0.02, af = arches[0] - R - 0.08, line = lineOn;
    if (!S.bus) { line([[S.A[0] - 0.12, ty], [S.A[0] - 0.15, 0.7 * ty], [Math.min(af, S.A[0] - 0.1), 0.42 * ty], [Math.min(af, S.A[0] - 0.12), sy]]); line([[B, ty], [B, sy]]); line([[Math.min(af, S.A[0] - 0.12), sy], [B, sy]]);
      const grip = z => both(m => { const p = sk(carSide(z, Q), S.base - 0.10, 0.018); (S.clad ? D : C)(RB(0.024, 0.026, 0.17, 0.01), S.clad ? trim : silver, p[0] * m, p[1], p[2]); D(Bx(0.004, 0.045, 0.13), 0x08080a, (p[0] - 0.014) * m, p[1], p[2]); }); grip(B + 0.16);
      if (!S.solid && !S.cargo) { const e = S.back - 0.02, ar = arches[1]; line([[e, ty], [e - 0.02, 0.86 * ty], [Math.max(ar + R + 0.03, e - 0.05), 0.62 * ty], [Math.max(ar + R + 0.03, e), sy]]); line([[B, sy], [Math.max(ar + R + 0.03, e), sy]]); grip(e + 0.18 > ar + R ? e + 0.18 : e + 0.22); }
      if (S.solid) { for (const z of [-0.62, -2.42]) line([[z, ty], [z, z < -2 ? 0.9 : sy]]); both(m => D(Bx(0.012, 0.02, 1.9), 0x08080a, m * (S.w - 0.012), S.base - 0.02, -1.5)); }
      both(m => D(tube(steps(0.06, 1, 10).map(k => { const u = lerp(0.75, uA, k), p = deck(u, 0.93); return [p[0] * m, p[1] + 0.003, p[2]]; }), 0.004, 5), 0x050506));
      const cut = u => D(tube(steps(-0.93, 0.93, 12).map(c => { const p = deck(u, c); return [p[0], p[1] + 0.003, p[2]]; }), 0.004, 5), 0x050506); if (!flat && S.D[0] - z1 > 0.3) cut(3.9); }
    else { for (const z of [2.42, -0.88]) { both(m => { if (m > 0) return; }); D(Bx(0.012, 2.0, 0.92), 0x121617, -S.w - 0.008, 1.38, z + (z > 0 ? 0.52 : 0.55)); D(Bx(0.014, 2.0, 0.025), 0x8d9292, -S.w - 0.012, 1.38, z + (z > 0 ? 0.52 : 0.55)); } both(m => { D(Bx(0.012, 0.10, 6.5), 0xe9e2cf, m * (S.w + 0.012), 1.02, 0); }); D(RB(1.3, 0.24, 0.04, 0.01), 0x0a0c0d, 0, 2.52, 3.60); H(Bx(1.0, 0.13, 0.012), 0xffc870, 0, 2.52, 3.625); D(RB(1.3, 0.16, 2.0, 0.05), 0xc9ccc8, 0, 2.78, -1.6); }
    if (!S.solid && !S.cargo && !S.bus) { both(m => D(tube([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = i * 0.785, p = sk(carSide(S.D[0] + 0.1 + Math.cos(a) * 0.075, Q), S.base - 0.16 + Math.sin(a) * 0.075, 0.0045); return [p[0] * m, p[1], p[2]]; }).filter(() => m < 0).concat(m < 0 ? [] : [[0, 0.4, 0], [0, 0.41, 0]]), 0.0035, 4), 0x050506)); D(limb([0, S.roof + 0.09, S.D[1] + 0.25], [0, S.roof + 0.22, S.D[1] + 0.1], 0.006, 0.003, 5), black); }
    const wz = t => gh(0.45, t, 0.012); for (const x of [-0.42, 0.30]) { const a = gh(Math.abs(x) * 0.6, 0.0, 0.03), b = gh(Math.min(0.95, Math.abs(x + 0.44)), 0.10, 0.018); D(limb([x, a[1] + 0.01, a[2]], [x + 0.44, b[1], b[2]], 0.007, 0.005, 5), black); } void wz;
    for (const x of S.bus || S.cargo ? [-0.6] : [-0.52]) C(CyZ(0.026, 0.026, 0.18, 16, true), 0x8d9193, x, S.sill + 0.02, z1 + (S.cargo ? -3.6 : 0.12));
    if (S.rails) both(m => C(tube(steps(0.06, 0.94, 8).map(k => { const z = lerp(S.A[1] - 0.12, S.D[1] + 0.12, k), p = gh(gz(z, 1), 1.55, 0); return [p[0] * m, p[1] + (k > 0.1 && k < 0.9 ? 0.05 : 0.02), z]; }), 0.013, 6), 0x9a9ea0));
  } else if (!flat) lineOn([[S.posts[0][0], S.base], [S.posts[0][0], S.sill + 0.05]], 0.006);
  if (S.sign) { D(RB(0.34, 0.03, 0.16, 0.01), black, 0, S.roof + 0.10, -0.1); H(RB(0.42, 0.13, 0.13, 0.03), 0xffe9a0, 0, S.roof + 0.17, -0.1); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) D(Bx(0.045, 0.07, 0.004), 0x26282a, -0.12 + i * 0.08, S.roof + 0.17, -0.1 + s * 0.067); both(m => { for (let i = 0; i < (fine ? 22 : 0); i++) for (const j of [0, 1]) if ((i + j) % 2) { const z = 0.95 - i * 0.09, p = sk(carSide(z, Q), 0.70 + j * 0.045, 0.004); D(Bx(0.003, 0.045, 0.09), 0x17181a, p[0] * m, p[1], p[2]); } }); }
  if (S.cargo) {
    const body_ = 0xe4e4de, bw = 2.16, bh = 2.08, z = -1.22, len = 3.75; D(RB(bw, bh, len, 0.03), body_, 0, 0.80 + bh / 2, z); for (const y of [0.80, 0.80 + bh]) for (const s of [-1, 1]) { C(RB(0.05, 0.06, len + 0.02, 0.01), 0xa9adad, s * bw / 2, y, z); C(RB(bw, 0.06, 0.05, 0.01), 0xa9adad, 0, y, z + s * len / 2); } for (const s of [-1, 1]) for (const e of [-1, 1]) C(RB(0.06, bh, 0.06, 0.01), 0xa9adad, s * bw / 2, 0.8 + bh / 2, z + e * len / 2);
    both(m => { P(Bx(0.012, 0.36, len - 0.2), white, m * (bw / 2 + 0.004), 1.35, z); D(RB(0.34, 0.03, 0.95, 0.01), trim, m * 0.86, 0.80, -1.62); D(RB(0.32, 0.36, 0.02, 0.005), trim, m * 0.86, 0.56, -2.16); D(RB(0.06, 0.3, 1.6, 0.01), 0x55595b, m * 1.0, 0.55, 0.0); T(RB(0.16, 0.12, 0.03, 0.01), white, m * 0.88, 0.62, -3.10); }); for (const x of [-0.36, 0.36]) D(RB(0.09, 0.2, 4.2, 0.01), 0x26282a, x, 0.62, -1.0); D(Bx(0.02, bh - 0.1, 0.012), 0x55595b, 0, 0.8 + bh / 2, z - len / 2 - 0.004); D(RB(1.9, 0.1, 0.08, 0.02), 0x33373a, 0, 0.46, -3.08); if (fine) for (const x of [-0.12, 0.12]) { C(Cy(0.014, 0.014, bh - 0.1, 8), 0x9a9ea0, x, 0.8 + bh / 2, z - len / 2 - 0.03); C(RB(0.16, 0.04, 0.03, 0.01), 0x9a9ea0, x, 1.5, z - len / 2 - 0.045); } tag(0.62, -3.13, -1); D(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 6).rotateX(0), 0x111, 0, 0.62, -1.62);
  }
  const out = {}; for (const k in L) if (L[k].length) { out[k] = mergeGeos(L[k]); out[k].userData.keep = true; } return Object.assign(out, { spec: S, length: S.cargo ? 5.98 : z0 - z1 });
}
const CARS = {}, CARS_FAR = {}; for (const k in CAR_SPEC) { FINE = false; CARS_FAR[k] = buildCar(k, false); FINE = true; CARS[k] = buildCar(k, true); }
/* 輪子：半徑 1，放大到各車的尺寸。胎與圈分開，圈是金屬的 */
const WHEELS = (() => {
  const done = l => { const g = mergeGeos(l); g.userData.keep = true; return g; }, make = n => {
    const a = [], A = grp(a, 0, 0, 0, 0), b = [], B = grp(b, 0, 0, 0, 0), rubber = 0x1c1d1e;
    const side = [[0.70, 0.27], [0.76, 0.315], [0.86, 0.325], [0.95, 0.30], [0.99, 0.255]], tread = n > 20 ? [[1.0, 0.24], [1.0, 0.15], [0.97, 0.145], [0.97, 0.115], [1.0, 0.11], [1.0, 0.02], [0.97, 0.015]] : [[1.0, 0.22]], half = [...side, ...tread]; A(latheX([...half, ...half.slice().reverse().map(([r, x]) => [r, -x])].reverse(), n), rubber);
    A(latheX([[0.70, -0.27], [0.66, -0.25], [0.60, -0.12], [0, -0.12]], n), 0x232527); B(latheX([[0.70, 0.27], [0.725, 0.285], [0.70, 0.30], [0.67, 0.28], [0.645, 0.20], [0.63, 0.02], [0.63, -0.1]], n), 0xc6cacb);
    if (n > 20) { B(latheX([[0.43, -0.06], [0.42, -0.04], [0, -0.04]], n), 0x8b8f92); A(RB(0.12, 0.34, 0.22, 0.04), 0x3a3d40, 0.0, 0.2, 0.36);
      for (let i = 0; i < 5; i++) { const w = i * 1.2566; for (const e of [-0.13, 0.13]) { const p = r => [Math.cos(w + e * (1.35 - r)) * r, Math.sin(w + e * (1.35 - r)) * r], [y0, q0] = p(0.13), [y1, q1] = p(0.66); B(limb([0.20, y0, q0], [0.225, y1, q1], 0.062, 0.042, 7), 0xc6cacb); } A(CyX(0.03, 0.03, 0.03, 6), 0x55595b, 0.245, Math.cos(w + 0.6) * 0.12, Math.sin(w + 0.6) * 0.12); }
      B(latheX([[0.20, 0.12], [0.20, 0.22], [0.17, 0.245], [0.09, 0.25], [0.085, 0.262], [0, 0.264]], 24), 0xc6cacb); }
    else B(latheX([[0.64, 0.2], [0.5, 0.18], [0.2, 0.22], [0, 0.22]], n), 0x8e9294); return [done(a), done(b)]; };
  return { near: make(36), far: make(12) };
})();
/* 開車的人：只畫上半身，坐在 spec.seat */
const DRIVER_GEO = (() => { const l = [], A = grp(l, 0, 0, 0, 0); A(lathe([[0, 0], [0.17, 0.02], [0.19, 0.2], [0.22, 0.42], [0.17, 0.52], [0.06, 0.56], [0.055, 0.62], [0, 0.62]], 16).scale(1, 1, 0.66), 0x3f4f63); A(Sp(0.105, 16, 12).scale(0.9, 1.15, 1), 0xb98a6c, 0, 0.72, 0.01); A(Sp(0.112, 16, 12).scale(0.94, 1.08, 1), 0x2a1d15, 0, 0.752, -0.022); for (const s of [-1, 1]) { A(limb([s * 0.2, 0.44, 0], [s * 0.24, 0.2, 0.2], 0.05, 0.042, 8), 0x3f4f63); A(limb([s * 0.24, 0.2, 0.2], [s * 0.13, 0.33, 0.44], 0.04, 0.03, 8), 0xb98a6c); } const g = mergeGeos(l); g.userData.keep = true; return g; })();
const TAXI_YELLOW = 0xd99a14;
const CAR_COLORS = [0xcfcfc9, 0xcfcfc9, 0x7f8588, 0x7f8588, 0x3f4346, 0x1c1e21, 0x1c1e21, 0x23395c, 0x3d6286, 0x8c1f1c, 0x31473c, 0xb9ad94, 0x5c2a2e, 0x7b9296];
/* 車漆：亮光漆底下有細小的金屬片，車身下緣帶一點灰塵 */
const carPaint = (() => {
  const m = keep(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.32, envMapIntensity: 0.85, clearcoat: 1, clearcoatRoughness: 0.03 }));
  m.onBeforeCompile = sh => {
    sh.uniforms.dustTex = { value: OBJ_TEX }; sh.vertexShader = 'varying vec3 vCarP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCarP = position;');
    sh.fragmentShader = 'uniform sampler2D dustTex; varying vec3 vCarP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float grime = texture2D(dustTex, vec2(vCarP.z * 0.35 + vCarP.x, vCarP.y * 0.8)).g; float dust = smoothstep(0.62, 0.18, vCarP.y + (grime - 0.5) * 0.35) * 0.55;
      float tilt = abs(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.rgb *= mix(0.62, 1.12, tilt * tilt);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.27, 0.22), dust);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, dust);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - dust;');
  }; m.customProgramCacheKey = () => 'carpaint'; return mirrors(m, 0.7);
})();
const carDull = keep(new STD({ vertexColors: true, roughness: 0.7, metalness: 0.0, envMapIntensity: 0.5 }));
const carChrome = mirrors(keep(new STD({ vertexColors: true, roughness: 0.16, metalness: 0.95, envMapIntensity: 1.2 })), 0.8);
const carHead = keep(TM({ vertexColors: true, emissive: 0xffe6b8, emissiveIntensity: 0.1, roughness: 0.08, envMapIntensity: 1.4 }));
/* 玻璃：透明，但反光的地方不透明 */
const carGlass = (() => {
  const m = keep(new STD({ color: 0x0a0f10, transparent: true, opacity: 0.5, depthWrite: false, roughness: 0.04, metalness: 0, envMapIntensity: 1.0 }));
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
const CAR_MIX = ['sedan', 'hatch', 'suv', 'wagon', 'sedan', 'hatch', 'suv', 'van', 'taxi', 'truck'];
function pickCar(rnd, small) { const n = small ? 7 : CAR_MIX.length, kind = CAR_MIX[Math.floor(rnd() * n)], c = CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)]; return { kind, color: kind === 'taxi' ? TAXI_YELLOW : (kind === 'van' || kind === 'truck') && c === 0x1c1e21 ? 0xcfcfc9 : c }; }
