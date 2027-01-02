/* 車輛的零件：點陣字、輪圈、駕駛，以及貨車的貨廂、皮卡的貨斗、巴士的車門與車廂。
   車身由 vehicles.js 的 buildCar 做好之後，把工具箱 K 交給這裡加裝 */
'use strict';

/* 把幾圈點依序接成實心的長條；每圈的點數要一樣 */
function hull(rings) {
  const P = [], n = rings[0].length, tri = (a, b, c) => P.push(...a, ...b, ...c);
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n, A = rings[i], B = rings[i + 1]; tri(A[k], A[j], B[j]); tri(A[k], B[j], B[k]); }
  for (const [R, flip] of [[rings[0], 1], [rings[rings.length - 1], 0]]) for (let k = 1; k + 1 < n; k++) flip ? tri(R[0], R[k + 1], R[k]) : tri(R[0], R[k], R[k + 1]);
  let vol = 0; for (let i = 0; i < P.length; i += 9) vol += P[i] * (P[i + 4] * P[i + 8] - P[i + 5] * P[i + 7]) + P[i + 1] * (P[i + 5] * P[i + 6] - P[i + 3] * P[i + 8]) + P[i + 2] * (P[i + 3] * P[i + 7] - P[i + 4] * P[i + 6]);
  if (vol < 0) for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; }
  return rawGeo(P);
}

/* 3×5 的點陣字，用在車牌、計程車燈箱和巴士的路線牌。字面朝 +z，中心在原點 */
const DOTS = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', A: '010101111101101', E: '111100110100111', I: '111010010010111', N: '110101101101101', O: '111101101101111', P: '111101111100100', R: '110101110101101', S: '111100111001111', T: '111010010010010', W: '101101101111101', X: '101101010101101', Y: '101101010010010', '-': '000000111000000', ' ': '000000000000000' };
function lettering(text, dot, fill) {
  const P = [], N = [], e = dot * (fill || 1) / 2, wide = text.length * 4 - 1;
  [...text].forEach((ch, c) => [...DOTS[ch]].forEach((v, i) => {
    if (v === '0') return; const x = (c * 4 + i % 3 - (wide - 1) / 2) * dot, y = (2 - Math.floor(i / 3)) * dot;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { P.push(x + a * e, y + b * e, 0); N.push(0, 0, 1); }
  })); return rawGeo(P, N);
}

/* 輪子：半徑 1，放大到各車的尺寸，外側朝 +x。每組是 [輪胎, 金屬輪圈]。
   near 依 spec.rim 選：0 雙肢五幅、1 黑底細幅、2 商用車的鋼圈；far 是遠處共用的 */
const WHEELS = (() => {
  const rubber = 0x17181a, silver = 0xc9cdcf, done = l => { const g = mergeGeos(l); g.userData.keep = true; return g; };
  /* 輪幅：T 是 [半徑, 寬, 外面的位置, 往旁邊偏多少] */
  const blade = (w, T, deep) => hull(T.map(([r, wide, x, off]) => { const a = wide / 2, b = Math.min(0.018, a * 0.5); return [[-a, x - deep], [-a, x - b], [-a + b, x], [a - b, x], [a, x - b], [a, x - deep]].map(([t, px]) => { const q = t + (off || 0); return [px, Math.cos(w) * r - Math.sin(w) * q, Math.sin(w) * r + Math.cos(w) * q]; }); }));
  const make = (n, style) => {
    const a = [], A = grp(a, 0, 0, 0, 0), b = [], B = grp(b, 0, 0, 0, 0), e = style === 2 ? 0.68 : 0.765, near = n > 20;
    const side = [[e, 0.27], [e + 0.03, 0.31], [e + 0.09, 0.325], [0.955, 0.305], [0.988, 0.265]], tread = near ? [[1, 0.235], [1, 0.155], [0.975, 0.15], [0.975, 0.125], [1, 0.12], [1, 0.02], [0.975, 0.015]] : [[1, 0.22]], half = [...side, ...tread];
    A(latheX([...half, ...half.slice().reverse().map(([r, x]) => [r, -x])].reverse(), n), rubber); A(latheX([[e, -0.27], [e - 0.05, -0.24], [e - 0.08, -0.14], [0, -0.14]], n), 0x141516);
    const rim = style === 1 ? 0x2a2d30 : silver; B(latheX([[e, 0.265], [e + 0.018, 0.285], [e - 0.004, 0.298], [e - 0.03, 0.27], [e - 0.05, 0.19], [e - 0.065, 0], [e - 0.065, -0.12]], n), rim);
    if (!near) { B(latheX([[e - 0.05, 0.2], [0.5, 0.185], [0.2, 0.22], [0, 0.22]], n), 0x8e9294); return [done(a), done(b)]; }
    if (style === 2) {
      B(latheX([[e - 0.04, 0.05], [0.52, 0.16], [0.40, 0.17], [0.34, 0.10], [0.24, 0.10], [0.23, 0.24], [0.19, 0.27], [0, 0.275]], n), 0xa9aeb0);
      for (let i = 0; i < 8; i++) { const w = i * Math.PI / 4; A(CyX(0.062, 0.062, 0.02, 12), 0x0c0d0e, 0.152, Math.cos(w) * 0.535, Math.sin(w) * 0.535); B(CyX(0.03, 0.03, 0.05, 6), silver, 0.118, Math.cos(w + 0.39) * 0.30, Math.sin(w + 0.39) * 0.30); }
      return [done(a), done(b)];
    }
    B(latheX([[0.55, -0.05], [0.54, -0.03], [0.30, -0.03], [0.28, 0.02], [0, 0.02]], n), 0x787d80); /* 煞車碟盤 */
    if (style === 0) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) B(blade(i * 1.2566, [[0.13, 0.085, 0.215, s * 0.045], [0.42, 0.072, 0.235, s * 0.075], [0.735, 0.085, 0.262, s * 0.155]], 0.11), silver);
    else for (let i = 0; i < 10; i++) { const w = i * 0.6283; B(blade(w, [[0.13, 0.07, 0.205, 0], [0.45, 0.05, 0.23, 0.02], [0.735, 0.062, 0.262, 0.05]], 0.10), 0x24272a); B(blade(w, [[0.17, 0.026, 0.214, 0.012], [0.45, 0.022, 0.237, 0.026], [0.72, 0.030, 0.268, 0.056]], 0.02), silver); }
    B(latheX([[0.20, 0.10], [0.20, 0.205], [0.175, 0.225], [0.10, 0.228], [0.092, 0.24], [0, 0.242]], 20), rim); for (let i = 0; i < 5; i++) { const w = i * 1.2566 + 0.63; A(CyX(0.024, 0.024, 0.02, 6), 0x3a3d40, 0.222, Math.cos(w) * 0.145, Math.sin(w) * 0.145); }
    return [done(a), done(b)];
  };
  return { near: [0, 1, 2].map(s => make(40, s)), far: make(14, 0) };
})();

/* 開車的人：只畫上半身，坐在 spec.seat */
const DRIVER_GEO = (() => {
  const l = [], A = grp(l, 0, 0, 0, 0), coat = 0x3f4f63, skin = 0xb98a6c; A(lathe([[0, 0], [0.17, 0.02], [0.185, 0.18], [0.215, 0.38], [0.19, 0.47], [0.10, 0.535], [0.06, 0.56], [0.054, 0.64], [0, 0.64]], 18).scale(1, 1, 0.64), coat); A(lathe([[0.075, 0.53], [0.07, 0.585], [0.056, 0.59]], 16), 0xd9d6cd);
  A(Sp(0.098, 18, 12).scale(0.84, 1.18, 1), skin, 0, 0.735, 0.01); A(Sp(0.104, 18, 12).scale(0.9, 1.06, 1), 0x2a1d15, 0, 0.768, -0.02); A(Sp(0.016, 8, 6).scale(0.8, 1.1, 1.2), skin, 0, 0.722, 0.108);
  for (const s of [-1, 1]) { A(limb([s * 0.195, 0.44, 0], [s * 0.235, 0.2, 0.18], 0.052, 0.043, 10), coat); A(Sp(0.056, 10, 8), coat, s * 0.19, 0.445, 0); A(limb([s * 0.235, 0.2, 0.18], [s * 0.15, 0.31, 0.42], 0.043, 0.033, 10), coat); A(Sp(0.04, 10, 8).scale(0.8, 1, 1.1), skin, s * 0.14, 0.325, 0.45); }
  const g = mergeGeos(l); g.userData.keep = true; return g;
})();

const archR = S => S.wheel + 0.05; /* 輪拱的半徑 */
/* 貨車：貨廂、導流罩、側護欄、擋泥板與車尾的燈組 */
function truckKit(K) {
  const { S, P, D, C, H, T, both, fine } = K, [z1, z0, y0, hi] = S.box, zc = (z0 + z1) / 2, len = z0 - z1, w = 2.24, yc = y0 + hi / 2, rail = 0xb4b9ba, trim = 0x1b1d1e;
  D(RB(w, hi, len, 0.025), 0xeceae4, 0, yc, zc); for (const y of [y0 + 0.03, y0 + hi - 0.03]) { both(m => C(RB(0.05, 0.085, len + 0.03, 0.012), rail, m * w / 2, y, zc)); for (const z of [z0, z1]) C(RB(w + 0.03, 0.085, 0.05, 0.012), rail, 0, y, z); } both(m => { for (const z of [z0, z1]) C(RB(0.07, hi, 0.07, 0.014), rail, m * w / 2, yc, z); });
  /* 車廂兩側的色帶與店名 */
  both(m => { P(Bx(0.008, 0.30, len - 0.16), 0xffffff, m * (w / 2 + 0.003), y0 + 0.36, zc); P(Bx(0.008, 0.07, len - 0.16), 0xffffff, m * (w / 2 + 0.003), y0 + 0.62, zc); if (fine) { D(lettering('YOYO EXPRESS', 0.062).rotateY(m * Math.PI / 2), 0x2b3238, m * (w / 2 + 0.006), yc + 0.28, zc); for (let i = 1; i < 6; i++) D(Bx(0.006, hi - 0.2, 0.012), 0xc9c8c2, m * (w / 2 + 0.002), yc, z1 + len * i / 6); } });
  /* 車頂導流罩：把車頭頂和貨廂接起來 */
  const top = S.roof + 0.08, peak = y0 + hi - 0.06, a = S.A[1] - 0.16, b = z0 + 0.10; P(hull([0, 0.25, 0.5, 0.75, 1].map(t => { const z = lerp(a, b, t), y = lerp(top + 0.03, peak, Math.sin(t * 1.45) / Math.sin(1.45)), h = lerp(0.72, 0.95, t); return [[-h - 0.03, top - 0.04, z], [-h, lerp(top, y, 0.8), z], [-h + 0.09, y, z], [h - 0.09, y, z], [h, lerp(top, y, 0.8), z], [h + 0.03, top - 0.04, z]]; })), 0xffffff);
  /* 底盤 */
  for (const x of [-0.40, 0.40]) D(RB(0.09, 0.2, z0 - z1 + 0.3, 0.01), 0x26282a, x, y0 - 0.15, zc - 0.05); const ax = S.axle[1]; D(CyX(0.07, 0.07, 1.5, 12), 0x1a1b1d, 0, S.wheel, ax); D(Sp(0.17, 12, 8), 0x1a1b1d, 0, S.wheel, ax);
  both(m => {
    for (const z of [ax + S.wheel + 0.16, ax - S.wheel - 0.16]) D(RB(0.42, 0.34, 0.025, 0.006), trim, m * 0.86, y0 - 0.30, z); D(RB(0.44, 0.03, S.wheel * 2 + 0.34, 0.01), trim, m * 0.86, y0 - 0.13, ax); const g0 = ax + S.wheel + 0.30, g1 = S.z[1] - 0.16;
    for (const y of [0.47, 0.66]) C(RB(0.03, 0.10, g1 - g0, 0.01), rail, m * 1.06, y, (g0 + g1) / 2); for (const z of [g0 + 0.15, g1 - 0.15]) D(RB(0.04, 0.42, 0.06, 0.01), trim, m * 1.03, 0.66, z);
    if (fine) for (let i = 0; i < 3; i++) H(RB(0.014, 0.035, 0.075, 0.005), 0xc86a10, m * (w / 2 + 0.008), y0 - 0.03, lerp(z1 + 0.3, z0 - 0.3, i / 2));
    D(RB(0.42, 0.17, 0.05, 0.012), trim, m * 0.80, y0 - 0.13, z1 - 0.01); for (const [x, col] of [[0.90, 0xffffff], [0.77, 0x8a5a10]]) T(CyZ(0.055, 0.055, 0.02, 16), col, m * x, y0 - 0.13, z1 - 0.042); D(CyZ(0.05, 0.05, 0.02, 16), 0xd8dada, m * 0.66, y0 - 0.13, z1 - 0.042);
  });
  /* 後門：兩扇對開，四支鎖桿 */
  D(Bx(0.018, hi - 0.16, 0.012), 0x55595b, 0, yc, z1 - 0.026); D(RB(1.9, 0.12, 0.10, 0.02), 0x2c3033, 0, 0.44, z1 + 0.02); for (const x of [-0.5, 0.5]) D(RB(0.07, 0.34, 0.09, 0.01), 0x26282a, x, 0.60, z1 + 0.04); if (fine) for (const x of [-0.72, -0.16, 0.16, 0.72]) { C(Cy(0.015, 0.015, hi - 0.14, 10), rail, x, yc, z1 - 0.045); for (const y of [y0 + 0.12, yc, y0 + hi - 0.12]) C(RB(0.07, 0.05, 0.03, 0.008), rail, x, y, z1 - 0.04); C(RB(0.20, 0.03, 0.02, 0.006), rail, x + (x < 0 ? 0.09 : -0.09), yc - 0.30, z1 - 0.06); }
  /* 遮陽板、踏板、油箱 */
  const g = K.gh(0, 0.94, 0.05); D(RB(1.5, 0.05, 0.20, 0.016), trim, 0, g[1] + 0.02, g[2] + 0.02, 0.35); both(m => D(RB(0.16, 0.045, 0.42, 0.012), trim, m * 0.94, 0.50, S.axle[0] - archR(S) - 0.24)); C(CyZ(0.20, 0.20, 0.72, 20), 0x9a9fa1, 0.80, 0.58, S.z[1] - 0.64);
}

/* 皮卡：貨斗的內壁、地板、尾門與防滾架 */
function pickupKit(K) {
  const { S, P, D, C, both, fine, topOf, uD } = K, z1 = S.z[1], a = S.D[0] + 0.02, zc = (a + z1) / 2 + 0.02, len = a - z1 - 0.06, y = topOf(uD), wall = 0x1e2022, in_ = S.w - 0.115;
  D(Bx(in_ * 2, 0.03, len), 0x26282a, 0, 0.66, zc); both(m => { D(Bx(0.02, y - 0.66, len - 0.06), wall, m * in_, (y + 0.66) / 2, zc); D(RB(0.095, 0.03, len - 0.10, 0.01), 0x141517, m * (S.w - 0.085), y + 0.012, zc); D(RB(0.18, 0.20, S.wheel * 2 + 0.16, 0.03), wall, m * (in_ - 0.09), 0.76, S.axle[1]); });
  P(Bx(in_ * 2, y - 0.5, 0.04), 0xffffff, 0, (y + 0.5) / 2 + 0.02, a); D(Bx(in_ * 2, y - 0.66, 0.02), wall, 0, (y + 0.66) / 2, z1 + 0.11); D(RB(in_ * 2 + 0.05, 0.03, 0.10, 0.01), 0x141517, 0, y + 0.01, z1 + 0.09); if (fine) for (let i = -5; i <= 5; i++) D(Bx(0.05, 0.014, len - 0.2), 0x313437, i * 0.13, 0.68, zc);
  const bar = [[S.w - 0.12, y, a - 0.42], [S.w - 0.17, y + 0.40, a - 0.20], [S.w - 0.30, S.roof + 0.04, a - 0.12]]; both(m => C(tube(bar.map(([x, q, z]) => [m * x, q, z]), 0.03, fine ? 10 : 6), 0x24272a)); C(CyX(0.03, 0.03, (S.w - 0.30) * 2, 10), 0x24272a, 0, S.roof + 0.04, a - 0.12);
}

/* 巴士：右側兩個車門、車廂裡的座椅和扶手、路線牌、車頂的空調 */
function busKit(K) {
  const { S, D, C, H, both, fine, pane } = K, [z0, z1] = S.z, w = S.w, trim = 0x1b1d1e, top = S.roof - 0.16, foot = 0.40;
  /* 側面的飾帶從車頭一路往後升高；裙板是深色的 */
  const wave = (u, a, b) => lerp(a, b, smooth(2.05, 3.0, u)); pane(D, 1.55, 5, u => wave(u, 0.66, 0.90), u => wave(u, 0.72, 1.06), 0.004, 0xf0ece0, 40, 1); pane(D, 1.55, 5, u => wave(u, 0.60, 0.80), u => wave(u, 0.625, 0.855), 0.004, 0xd9a13a, 40, 1); pane(D, 0, 5, S.sill, S.sill + 0.09, 0.005, trim, 60, 1);
  for (const z of S.doors) { const W = 1.16, x = -w - 0.006, hi = top - foot; C(Bx(0.03, hi, W), 0x0d0f11, x, foot + hi / 2, z); for (const e of [-1, 0, 1]) C(RB(0.05, hi, e ? 0.05 : 0.035, 0.01), 0x2b2e31, x - 0.004, foot + hi / 2, z + e * (W / 2 - 0.02)); for (const y of [foot + 0.02, top - 0.02]) C(RB(0.05, 0.05, W, 0.01), 0x2b2e31, x - 0.004, y, z); D(RB(0.02, 0.10, W - 0.1, 0.008), trim, x - 0.016, foot + 0.10, z); if (fine) for (const e of [-1, 1]) D(limb([x - 0.045, 1.0, z + e * 0.10], [x - 0.045, 1.55, z + e * 0.10], 0.013, 0.013, 8), 0xe2b23a); }
  /* 路線牌 */
  const f = K.gh(0, 0.93, 0.03), by = S.roof - 0.13; D(RB(1.72, 0.27, 0.05, 0.015), 0x08090a, 0, by, f[2] - 0.03); H(lettering('12 TOWN', 0.034, 0.78), 0xffb648, 0, by, f[2] + 0.0); D(RB(0.03, 0.22, 0.9, 0.01), 0x08090a, -w + 0.02, by, 1.75); if (fine) H(lettering('12', 0.034, 0.78).rotateY(-Math.PI / 2), 0xffb648, -w, by, 1.75);
  /* 車頂：空調和天窗 */
  const ry = S.roof + 0.10; D(RB(1.5, 0.20, 2.1, 0.06), 0xe4e5e1, 0, ry + 0.07, -1.5); D(RB(1.36, 0.16, 1.1, 0.05), 0xe4e5e1, 0, ry + 0.05, 1.7); if (fine) { for (const x of [-0.36, 0.36]) for (const z of [-2.0, -1.0]) { D(Cy(0.25, 0.25, 0.02, 20), 0x2a2d2f, x, ry + 0.175, z); D(new THREE.TorusGeometry(0.25, 0.018, 6, 28).rotateX(Math.PI / 2), 0xb9bcb9, x, ry + 0.18, z); } for (let i = 0; i < 12; i++) both(m => D(Bx(0.012, 0.09, 0.05), 0x55595b, m * 0.752, ry + 0.07, -2.35 + i * 0.155)); }
  /* 車廂：天花板的燈、扶手桿 */
  both(m => H(Bx(0.10, 0.02, z0 - z1 - 1.6), 0xfff4dc, m * 0.52, S.roof - 0.02, -0.2)); if (fine) { const pole = 0xe2b23a; both(m => D(limb([m * 0.42, S.roof - 0.16, z0 - 1.4], [m * 0.42, S.roof - 0.16, z1 + 0.6], 0.015, 0.015, 8), pole)); for (const z of [2.0, 0.6, -0.8, -2.2]) D(limb([z > 1 ? -0.42 : 0.42, 0.45, z], [z > 1 ? -0.42 : 0.42, S.roof - 0.02, z], 0.016, 0.016, 8), pole); }
  /* 後照鏡：從車頂往前伸的長臂 */
  both(m => { const a = [m * (w - 0.12), S.roof - 0.10, z0 - 0.16], b = [m * (w + 0.16), S.roof - 0.16, z0 + 0.16], c = [m * (w + 0.19), S.roof - 0.42, z0 + 0.14]; D(tube([a, b, c], 0.022, fine ? 8 : 5), trim); D(RB(0.20, 0.38, 0.13, 0.04), trim, c[0], c[1] - 0.14, c[2]); C(Bx(0.155, 0.31, 0.006), 0x9fb0b8, c[0], c[1] - 0.14, c[2] - 0.067); });
  /* 車尾的引擎蓋柵欄 */
  const rz = K.sk(5, 0.8)[2]; for (let i = 0; i < (fine ? 7 : 3); i++) D(RB(1.1, 0.022, 0.02, 0.006), trim, 0, 0.60 + i * 0.05 * (fine ? 1 : 2), rz - 0.006);
}
