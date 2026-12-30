/* 貨運列車：現代柴電機車、貨櫃車、罐車、穀物斗車、原木車，最後掛一節守車 */
'use strict';

const FR = { blue: 0x14385f, gold: 0xe0a21b, grey: 0x5b6165, dark: 0x25292c, rail: 0xd8dcdd };
/* 扶手：一排立柱加一條橫桿。side 固定在 x，沿 z 走 */
function handrail(k, x, y, z0, z1, h, n, col) {
  for (let i = 0; i <= n; i++) { const z = lerp(z0, z1, i / n); k.M(Cy(0.017, 0.02, h, 8), col, x, y + h / 2, z); k.M(Sp(0.028, 8, 6), col, x, y + h, z); }
  k.M(CyZ(0.018, 0.018, Math.abs(z1 - z0), 8), col, x, y + h, (z0 + z1) / 2);
}
function rungs(k, x, z, y0, y1, w, col, face) { const n = Math.round((y1 - y0) / 0.32); for (let i = 0; i <= n; i++) { const y = lerp(y0, y1, i / n), s = Math.sign(face === 'z' ? z : x); k.M(face === 'z' ? tube([[x - w / 2, y, z], [x - w / 2, y, z + s * 0.07], [x + w / 2, y, z + s * 0.07], [x + w / 2, y, z]], 0.012, 5) : tube([[x, y, z - w / 2], [x + s * 0.07, y, z - w / 2], [x + s * 0.07, y, z + w / 2], [x, y, z + w / 2]], 0.012, 5), col); } }
/* 警示斜紋：由中線往兩側對稱，w 是半寬 */
function stripes(add, w, y0, y1, z, n, a, b) {
  const step = w / n, lean = (y1 - y0) * 0.6;
  for (const s of [-1, 1]) for (let i = 0; i * step < w + lean; i++) {
    let o = [[i * step, y0], [(i + 1) * step, y0], [(i + 1) * step - lean, y1], [i * step - lean, y1]];
    for (const [c, d] of [[0, 1], [w, -1]]) { const r = []; for (let q = 0; q < o.length; q++) { const p = o[q], e = o[(q + 1) % o.length], u = (p[0] - c) * d, v = (e[0] - c) * d; if (u >= 0) r.push(p); if (u * v < 0) r.push([c, lerp(p[1], e[1], u / (u - v))]); } o = r; }
    if (o.length > 2) add(plate(o.map(p => [p[0] * s, p[1]]), [], 0.012), i % 2 ? a : b, 0, 0, z);
  }
}

function dieselHQ(g) {
  const k = modernKit(g), { W, M, D } = k, hood = 1.84;
  for (const z of [-4.1, 4.1]) { truck(k, z, 1.3, 0.5, 'loco'); for (const d of [-1.3, 0, 1.3]) for (const x of [-0.85, 0.85]) addWheel(0.5, x, z + d, g, 'disc'); }
  /* 底架、走道、油箱、儲氣筒 */
  W(RB(2.5, 0.34, 12.5, 0.04), FR.dark, 0, 1.17, 0); W(RB(2.98, 0.07, 12.5, 0.02), 0x3b4144, 0, 1.39, 0);
  for (const s of [-1, 1]) { W(RB(0.05, 0.24, 12.5, 0.015), FR.gold, s * 1.47, 1.25, 0); for (let z = -6; z <= 6; z += 0.5) M(RB(0.02, 0.2, 0.03, 0.006), 0x9a761c, s * 1.5, 1.25, z); }
  W(RB(2.55, 0.66, 2.5, 0.2), FR.dark, 0, 0.72, 0); for (const s of [-1, 1]) { M(latheZ([[0, -1.15], [0.13, -1.1], [0.17, -1.0], [0.17, 1.0], [0.13, 1.1], [0, 1.15]], 22), 0x4e5458, s * 1.32, 1.0, 0); M(CyX(0.05, 0.05, 0.08, 12), 0xc23b2c, s * 1.3, 0.72, 0.6); M(RB(0.02, 0.24, 0.05, 0.005), 0xe8e4d8, s * 1.285, 0.72, -0.7); }
  /* 長引擎蓋 */
  const top = [[0.92, 1.42], [0.92, 3.34], [0.78, 3.6], [-0.78, 3.6], [-0.92, 3.34], [-0.92, 1.42]];
  W(plate(top, [], 8.1), FR.blue, 0, 0, -1.98); W(RB(1.4, 0.05, 7.9, 0.02), FR.dark, 0, 3.61, -1.98);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) { const z = 1.7 - i * 0.44; if (z < -3.4) break; W(RB(0.03, 1.36, 0.405, 0.012), FR.blue, s * 0.93, 2.16, z); M(RB(0.035, 0.12, 0.03, 0.008), STEEL, s * 0.955, 2.16, z + 0.14); for (const y of [1.66, 2.66]) M(RB(0.02, 0.08, 0.05, 0.006), 0x3a4f69, s * 0.955, y, z - 0.18); if (i % 3 === 1) for (let q = 0; q < 7; q++) D(Bx(0.012, 0.022, 0.28), 0x0c2038, s * 0.95, 2.36 + q * 0.045, z, 0, 0, s * 0.5); }
    W(RB(0.02, 0.13, 7.9, 0.006), FR.gold, s * 0.94, 1.52, -1.98);
    /* 散熱段往外張開，外面是百葉 */
    W(plate([[0.9, 2.5], [1.3, 3.02], [1.3, 3.5], [1.02, 3.74], [0, 3.74], [0, 2.5]].map(p => [p[0] * s, p[1]]), [], 2.5), FR.blue, 0, 0, -4.72);
    for (let q = 0; q < 16; q++) D(RB(0.03, 0.42, 0.11, 0.008), q % 2 ? 0x16191b : 0x2a2f32, s * 1.302, 3.26, -5.88 + q * 0.155);
    for (let q = 0; q < 9; q++) D(RB(0.02, 0.05, 1.1, 0.006), 0x1a1d1f, s * 0.955, 2.86 + q * 0.055, 0.45);
    k.text(s, '悠悠貨運', 3.1, 0.62, 0.985, 2.42, -1.55, '#f0c24a'); k.text(s, '5207', 0.86, 0.32, 1.482, 1.98, 3.7, '#f0c24a');
  }
  /* 車頂：散熱風扇、動力煞車、排氣管 */
  for (const z of [-5.4, -4.72, -4.04, 0.45]) { const y = z > 0 ? 3.62 : 3.74, r = 0.33; M(lathe([[r + 0.05, 0], [r + 0.05, 0.1], [r, 0.12], [r, 0.02]], 32), 0x4a5054, 0, y, z); D(Cy(r, r, 0.02, 28), 0x101213, 0, y + 0.03, z); for (let i = 0; i < 8; i++) M(RB(0.06, 0.012, r - 0.03, 0.004).translate(0, 0, r / 2).rotateY(i * Math.PI / 4), 0x6f777b, 0, y + 0.07, z, 0, 0, 0); for (let i = 1; i < 5; i++) M(new THREE.TorusGeometry(i * r / 4.6, 0.006, 5, 24).rotateX(Math.PI / 2), 0x8b9296, 0, y + 0.115, z); }
  W(RB(1.3, 0.2, 1.4, 0.06), FR.blue, 0, 3.64, 0.45); W(RB(0.62, 0.34, 1.0, 0.05), 0x2c2622, 0, 3.72, -1.6); D(RB(0.42, 0.02, 0.8, 0.005), 0x060606, 0, 3.895, -1.6);
  for (const x of [-0.5, 0.5]) for (let z = -3.2; z < 0; z += 0.8) M(tube([[x - 0.08, 3.63, z], [x - 0.08, 3.72, z], [x + 0.08, 3.72, z], [x + 0.08, 3.63, z]], 0.012, 5), STEEL);
  /* 駕駛室 */
  const x0 = 1.43, side = [[2.05, 1.42], [4.5, 1.42], [4.32, 3.66], [2.05, 3.66]], pane = [rrect(0.86, 0.72, 0.1, 2.72, 3.1, 5), rrect(0.72, 0.72, 0.1, 3.72, 3.1, 5)], roof = x => 3.66 + 0.3 * Math.sqrt(Math.max(0, 1 - (x / 1.5) ** 2));
  for (const s of [-1, 1]) {
    W(sidePlate(side, pane, 0.06), FR.blue, s * x0, 0, 0); D(sidePlate(side, pane, 0.02), 0x8b9490, s * (x0 - 0.045), 0, 0); W(RB(0.012, 0.13, 2.4, 0.004), FR.gold, s * 1.465, 1.52, 3.28);
    for (const h of pane) M(bead(h.map(p => [s * 1.465, p[1], p[0]]), 0.02, [1, 0, 0]), 0x2b3033); k.G(new THREE.PlaneGeometry(0.72, 0.72).rotateY(s * Math.PI / 2), 0, s * 1.44, 3.1, 3.72); k.G(new THREE.PlaneGeometry(0.42, 0.72).rotateY(s * Math.PI / 2), 0, s * 1.44, 3.1, 2.5);
    M(tube([[s * 1.46, 1.6, 2.2], [s * 1.55, 1.62, 2.2], [s * 1.55, 2.5, 2.2], [s * 1.46, 2.52, 2.2]], 0.018, 8), FR.rail); D(RB(0.14, 0.06, 0.92, 0.025), 0x24282a, s * 1.45, 2.7, 2.72); W(RB(0.34, 0.03, 1.0, 0.01), FR.blue, s * 1.6, 3.6, 2.75, 0, 0, -s * 0.3);
    M(limb([s * 1.46, 3.0, 4.28], [s * 1.78, 3.05, 4.3], 0.012), FR.dark); D(RB(0.05, 0.34, 0.2, 0.02), 0x24282a, s * 1.8, 3.08, 4.26); D(Bx(0.012, 0.28, 0.15), 0x9fb0ba, s * 1.796, 3.08, 4.158);
  }
  { /* 前後牆、車頂。前窗微微後傾 */
    const arch = []; for (let i = 0; i <= 14; i++) { const x = 1.43 - 2.86 * i / 14; arch.push([x, roof(x) - 0.03]); }
    const glass = [-1, 1].map(s => rrect(1.22, 0.86, 0.1, s * 0.67, 3.17, 5)), wall = plate([[-1.43, 2.5], [1.43, 2.5], ...arch], glass, 0.07);
    W(wall, FR.blue, 0, 0, 4.36); D(plate([[-1.39, 2.4], [1.39, 2.4], ...arch.map(p => [p[0] * 0.96, p[1] - 0.02])], glass, 0.02), 0x98a19c, 0, 0, 4.312); for (const s of [-1, 1]) { M(bead(glass[s > 0 ? 1 : 0].map(p => [p[0], p[1], 4.4]), 0.022, [0, 0, 1]), 0x2b3033); k.G(new THREE.PlaneGeometry(1.22, 0.86), 0, s * 0.67, 3.17, 4.385); M(limb([s * 1.2, 2.72, 4.42], [s * 1.12, 3.06, 4.42], 0.009), 0x101314); M(limb([s * 1.16, 2.82, 4.43], [s * 1.1, 3.42, 4.43], 0.012), 0x101314); }
    W(plate([[-1.43, 1.42], [1.43, 1.42], ...arch], [rrect(0.6, 0.6, 0.08, 1.05, 3.3, 4)], 0.06), FR.blue, 0, 0, 2.06); D(plate([[-1.38, 1.5], [1.38, 1.5], ...arch.map(p => [p[0] * 0.96, p[1] - 0.03])], [], 0.02), 0x7d8682, 0, 0, 2.11);
    const o = [], inn = []; for (let i = 0; i <= 18; i++) { const x = 1.52 - 3.04 * i / 18; o.push([x, roof(x * 0.985) + 0.03]); inn.unshift([x * 0.985, roof(x * 0.985) - 0.04]); } W(plate([...o, ...inn], [], 2.75), 0x39424a, 0, 0, 3.24); D(plate(inn.map(p => [p[0] * 0.95, p[1] - 0.012]).concat(o.map(p => [p[0] * 0.93, p[1] - 0.075])), [], 2.3), 0xb8beba, 0, 0, 3.2);
    W(RB(1.0, 0.26, 0.9, 0.06), 0x9ea5a8, 0, 4.08, 2.95); for (let q = 0; q < 7; q++) D(Bx(0.8, 0.02, 0.02), 0x2a2e30, 0, 4.0 + q * 0.028, 3.41); for (const x of [-0.9, 0.9]) { M(lathe([[0.09, 0], [0.09, 0.05], [0.05, 0.09], [0, 0.1]], 16), 0xe8eaea, x, 3.88, 2.5); }
    for (const [x, l, r] of [[-0.62, 0.5, 0.07], [-0.44, 0.42, 0.06], [-0.27, 0.34, 0.055]]) M(latheZ([[0, -0.1], [0.05, -0.1], [0.05, 0], [0.022, 0.03], [0.03, l * 0.6], [r * 0.8, l * 0.9], [r * 1.35, l], [r * 1.2, l], [0.02, l * 0.7]], 20), 0xc9ced0, x, 4.06, 3.75);
  }
  /* 短鼻：前緣削斜，正面是黃藍斜紋與門 */
  W(sidePlate([[4.36, 1.42], [5.78, 1.42], [5.78, 2.02], [5.5, 2.52], [4.36, 2.66]], [], 1.9), FR.blue, 0, 0, 0); for (const s of [-1, 1]) W(sidePlate([[4.36, 1.42], [5.6, 1.42], [5.6, 1.96], [5.36, 2.36], [4.36, 2.5]], [], 0.32), FR.blue, s * 1.08, 0, 0);
  stripes(W, 0.94, 1.44, 2.0, 5.786, 5, FR.gold, FR.blue);
  for (const x of [-0.13, 0.13]) { M(latheZ([[0.13, 0], [0.13, 0.12], [0.1, 0.13], [0.09, 0.04]], 24), 0x9fa6a9, x, 3.82, 4.38); k.H(latheZ([[0.1, 0.08], [0.06, 0.1], [0, 0.105]], 20), 0, x, 3.82, 4.38); }
  for (const s of [-1, 1]) {
    const t = textPlane('5207', 0.42, 0.17, '#16181a', '#f6f3e6', 0.8); t.position.set(s * 0.5, 3.82, 4.435); g.add(t); M(RB(0.46, 0.21, 0.05, 0.015), 0x2b3033, s * 0.5, 3.82, 4.4);
    M(latheZ([[0.14, 0], [0.14, 0.1], [0.1, 0.11]], 22), 0x2b3033, s * 0.98, 1.68, 6.18); k.H(latheZ([[0.11, 0.08], [0.06, 0.1], [0, 0.105]], 20), 0, s * 0.98, 1.68, 6.18); M(Cy(0.03, 0.03, 0.2, 8), 0x2b3033, s * 0.98, 1.5, 6.2);
    const h = new THREE.Sprite(glowMat); h.position.set(s * 0.98, 1.68, 6.4); h.scale.setScalar(1.2); g.add(h);
  }
  { const h = new THREE.Sprite(glowMat); h.position.set(0, 3.82, 4.6); h.scale.setScalar(2.2); g.add(h); }
  /* 前後端：排障板、階梯、扶手、連結器、軟管 */
  for (const e of [-1, 1]) {
    W(RB(2.8, 0.62, 0.1, 0.02), FR.dark, 0, 1.08, e * 6.24); const Z = e * 6.3; stripes(W, 1.4, 0.86, 1.36, Z, 7, FR.gold, FR.dark);
    for (const s of [-1, 1]) { W(plate([[0, 0.24], [s * 1.3, 0.34], [s * 1.3, 0.8], [0, 0.8]], [], 0.05).rotateY(-s * e * 0.12), FR.dark, 0, 0, e * 6.32); for (const [y, z] of [[0.42, 6.02], [0.74, 5.96], [1.06, 5.9]]) M(RB(0.34, 0.035, 0.46, 0.01), 0x565d61, s * 1.32, y, e * z); W(RB(0.04, 1.06, 0.05, 0.01), FR.gold, s * 1.47, 0.92, e * 6.2); }
    M(RB(0.34, 0.3, 0.34, 0.05), 0x5a514a, 0, 0.92, e * 6.52); M(RB(0.14, 0.28, 0.22, 0.05), 0x6a6058, e * 0.13, 0.92, e * 6.66); M(RB(0.18, 0.2, 0.3, 0.03), 0x4a4440, 0, 0.92, e * 6.34); M(tube([[-1.36, 0.98, e * 6.36], [-1.2, 1.12, e * 6.42], [-0.2, 1.12, e * 6.42], [0, 1.1, e * 6.5]], 0.014, 6), 0xc9ced0);
    for (const x of [-0.62, -0.5, 0.5, 0.62]) D(tube([[x, 1.02, e * 6.3], [x, 0.98, e * 6.42], [x * 0.96, 0.66, e * 6.46], [x * 0.9, 0.52, e * 6.38]], 0.022, 8), 0x141618);
    for (const s of [-1, 1]) { for (const x of [1.36, 0.42]) M(Cy(0.017, 0.02, 1.0, 8), FR.rail, s * x, 1.92, e * 6.16); M(CyX(0.018, 0.018, 0.94, 8), FR.rail, s * 0.89, 2.42, e * 6.16); }
  }
  for (const s of [-1, 1]) { handrail(k, s * 1.38, 1.42, -6.16, 1.9, 1.0, 7, FR.rail); handrail(k, s * 1.38, 1.42, 4.6, 6.16, 1.0, 2, FR.rail); }
  /* 駕駛室內部 */
  D(Bx(2.76, 0.06, 2.3), 0x34393b, 0, 1.72, 3.2); D(RB(2.3, 0.78, 0.44, 0.06), 0x6d7674, 0, 2.1, 4.08); D(RB(2.3, 0.05, 0.6, 0.02), 0x3a4144, 0, 2.5, 4.0);
  for (const [x, yaw] of [[0.2, 0.2], [0.8, -0.2], [-0.72, 0]]) { screen(g, x, 2.69, 4.02, 0.36, 0.5, yaw); D(RB(0.41, 0.26, 0.05, 0.02).rotateX(0.5).rotateY(yaw), 0x15191b, x, 2.685, 4.052); D(Cy(0.03, 0.05, 0.12, 10), 0x15191b, x, 2.55, 4.08); }
  k.D(RB(0.34, 0.5, 0.7, 0.05), 0x3d4446, -0.08, 2.1, 3.3); for (const [z, c] of [[3.14, 0x1b1d1e], [3.3, 0xb5332a], [3.46, 0x1b1d1e]]) { M(limb([-0.08, 2.35, z], [-0.02, 2.56, z], 0.011), STEEL); D(Sp(0.03, 12, 9), c, -0.02, 2.58, z); }
  for (const x of [-0.72, 0.55]) { D(RB(0.5, 0.13, 0.5, 0.05), 0x5a3226, x, 2.18, 2.9); D(RB(0.48, 0.7, 0.13, 0.05), 0x5a3226, x, 2.58, 2.62, -0.1); M(Cy(0.05, 0.08, 0.44, 14), STEEL, x, 1.93, 2.9); }
  person(k.lists.D, -0.72, 1.76, 2.92, 0, mulberry32(33), true); k.L(RB(0.5, 0.03, 0.12, 0.01), 0, 0, 3.8, 3.1);
  k.done();
}

/* 貨車底架：中梁、側梁、轉向架、腳踏、手煞車、車號。half 是車身半長 */
function wagonBase(car, half, col, id) {
  const k = modernKit(car), { W, M, D } = k, bz = half - 1.42;
  for (const z of [-bz, bz]) { truck(k, z, 0.9, 0.46, 'freight'); for (const d of [-0.9, 0.9]) for (const x of [-0.85, 0.85]) addWheel(0.46, x, z + d, car, 'disc'); }
  W(RB(0.62, 0.36, half * 2, 0.03), FR.dark, 0, 0.98, 0);
  for (const e of [-1, 1]) {
    W(RB(2.7, 0.32, 0.12, 0.02), col, 0, 1.02, e * half);
    for (const s of [-1, 1]) if (s === e) { M(tube([[s * 1.3, 1.0, e * (half - 0.05)], [s * 1.36, 0.5, e * (half - 0.05)], [s * 1.36, 0.5, e * (half - 0.45)], [s * 1.3, 1.0, e * (half - 0.45)]], 0.016, 6), 0x8a8f92); D(RB(0.03, 0.14, 0.09, 0.01), 0xf4f1e4, s * 1.36, 1.02, e * (half - 0.7)); D(RB(0.032, 0.14, 0.09, 0.01), 0xc4342a, s * 1.36, 1.02, e * (half - 0.61)); }
  }
  M(latheZ([[0, -0.45], [0.13, -0.42], [0.17, -0.34], [0.17, 0.34], [0.13, 0.42], [0, 0.45]], 20), 0x55504a, 0.62, 0.76, 0.4); M(CyX(0.11, 0.11, 0.3, 16), 0x55504a, -0.62, 0.78, -0.3); M(limb([-0.62, 0.78, -0.2], [-0.2, 0.74, bz - 1.1], 0.022, 0.022, 8), 0x6a645c); M(limb([0.3, 0.74, -bz + 1.1], [-0.4, 0.78, -0.3], 0.022, 0.022, 8), 0x6a645c);
  M(new THREE.TorusGeometry(0.22, 0.016, 8, 26), 0xd9dcdc, 0.72, 2.0, half + 0.07); for (let i = 0; i < 3; i++) M(Bx(0.42, 0.018, 0.014), 0xd9dcdc, 0.72, 2.0, half + 0.07, 0, 0, i * Math.PI / 3);
  k.id = (x, y, z, c) => { for (const s of [-1, 1]) k.text(s, 'YY ' + id, 0.86, 0.17, x, y, z === undefined ? -half + 0.9 : z, c || '#f0ece0'); }; k.half = half; k.bz = bz;
  return k;
}
/* 貨櫃：波浪鋼板、角柱、角件、門與鎖桿 */
function container(k, z, len, col, name) {
  const { W, M } = k, y0 = 1.24, h = 2.55, w = 2.42, base = new THREE.Color(col), dk = base.clone().multiplyScalar(0.72).getHex();
  W(Bx(w - 0.08, h - 0.1, len - 0.08), dk, 0, y0 + h / 2, z);
  for (const s of [-1, 1]) {
    for (let q = -len / 2 + 0.3; q < len / 2 - 0.2; q += 0.25) W(RB(0.045, h - 0.3, 0.135, 0.02), col, s * (w / 2 - 0.02), y0 + h / 2, z + q);
    for (const y of [0.07, h - 0.07]) W(RB(0.09, 0.14, len, 0.02), col, s * (w / 2 - 0.04), y0 + y, z);
    for (const e of [-1, 1]) { W(RB(0.13, h, 0.13, 0.02), col, s * (w / 2 - 0.055), y0 + h / 2, z + e * (len / 2 - 0.06)); for (const y of [0.05, h - 0.05]) M(RB(0.18, 0.13, 0.19, 0.02), 0x6d6a64, s * (w / 2 - 0.06), y0 + y, z + e * (len / 2 - 0.07)); }
    k.text(s, name, Math.min(2.9, len * 0.62), Math.min(2.9, len * 0.62) * 0.2, w / 2 + 0.03, y0 + h * 0.66, z, '#f6f4ec');
    k.text(s, 'YOYU ' + (410000 + Math.round(len * 937 + z * 53 + col % 977)), 0.9, 0.13, w / 2 + 0.03, y0 + h - 0.36, z + s * (-len / 2 + 0.72), '#f6f4ec');
  }
  for (let q = -len / 2 + 0.3; q < len / 2 - 0.2; q += 0.5) W(RB(w - 0.3, 0.03, 0.24, 0.012), col, 0, y0 + h - 0.045, z + q);
  for (const e of [-1, 1]) for (const y of [0.07, h - 0.07]) W(RB(w, 0.14, 0.1, 0.02), col, 0, y0 + y, z + e * (len / 2 - 0.05));
  for (let x = -0.9; x <= 0.91; x += 0.225) W(RB(0.12, h - 0.32, 0.04, 0.015), col, x, y0 + h / 2, z + len / 2 - 0.03);
  for (const s of [-1, 1]) { W(RB(1.1, h - 0.3, 0.04, 0.015), col, s * 0.565, y0 + h / 2, z - len / 2 + 0.02); for (const x of [0.3, 0.82]) { M(Cy(0.02, 0.02, h - 0.25, 8), 0xb9bdbd, s * x, y0 + h / 2, z - len / 2 - 0.03); M(RB(0.24, 0.03, 0.03, 0.008), 0xb9bdbd, s * (x - 0.1), y0 + 1.05, z - len / 2 - 0.05); for (const y of [0.3, 0.95, 1.65, 2.25]) M(RB(0.09, 0.06, 0.05, 0.01), 0x8c9090, s * x, y0 + y, z - len / 2 - 0.02); } }
}
function boxWagon(car, id, boxes) {
  const k = wagonBase(car, 4.72, 0x6d5a34, id), { W } = k;
  for (const s of [-1, 1]) { W(RB(0.12, 0.3, 9.4, 0.02), 0x6d5a34, s * 1.24, 1.05, 0); for (let z = -4; z <= 4; z += 1) W(RB(1.2, 0.12, 0.12, 0.015), 0x5a4a2c, s * 0.62, 1.04, z); }
  for (const [z, len, c, n] of boxes) { container(k, z, len, c, n); for (const s of [-1, 1]) for (const e of [-1, 1]) k.M(RB(0.2, 0.09, 0.2, 0.02), 0x3a3c3c, s * 1.12, 1.2, z + e * (len / 2 - 0.1)); }
  k.id(1.305, 1.05); k.done();
}
/* 罐車：不鏽鋼罐身、環帶、人孔、走道、爬梯 */
function tankWagon(car, id) {
  const k = wagonBase(car, 4.72, 0x2c3336, id), { W, M } = k, r = 1.24, y = 2.42, e = 4.28, head = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; head.push([Math.sin(a) * r, -e - 0.12 - Math.cos(a) * 0.36]); }
  W(latheZ([...head, [r, -e], [r, e], ...head.map(p => [p[0], -p[1]]).reverse()], 64), 0xdfe3e2, 0, y, 0);
  for (const z of [-3.3, -1.65, 0, 1.65, 3.3]) M(latheZ([[r, -0.05], [r + 0.018, -0.04], [r + 0.018, 0.04], [r, 0.05]], 64), 0xb9bfc0, 0, y, z);
  W(latheZ([[r + 0.004, -0.5], [r + 0.008, -0.49], [r + 0.008, 0.49], [r + 0.004, 0.5]], 64), 0x2f6fa8, 0, y, 0);
  for (const z of [-k.bz, k.bz]) { W(plate([[-1.2, 1.12], [1.2, 1.12], [1.16, 1.95], ...[...Array(9)].map((_, i) => { const a = 0.98 - 1.96 * i / 8; return [Math.sin(a) * (r + 0.01), y - Math.cos(a) * (r + 0.01)]; }), [-1.16, 1.95]], [], 0.5), 0x2c3336, 0, 0, z); }
  W(lathe([[0.46, 3.55], [0.46, 3.82], [0.42, 3.86], [0.42, 3.9], [0.1, 3.93], [0, 3.93]], 32), 0xdfe3e2, 0, 0, 0); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; M(CyZ(0.025, 0.025, 0.12, 8), 0x8f9698, Math.sin(a) * 0.45, 3.85, Math.cos(a) * 0.45); }
  for (const s of [-1, 1]) {
    M(RB(0.42, 0.03, 2.6, 0.01), 0x868d90, s * 0.74, 3.64, 0); for (let q = -1.2; q <= 1.2; q += 0.2) M(RB(0.4, 0.012, 0.02, 0.003), 0x5e6467, s * 0.74, 3.66, q); handrail(k, s * 0.95, 3.64, -1.28, 1.28, 0.5, 3, FR.rail); for (const q of [-1.1, 1.1]) M(limb([s * 0.92, 3.62, q], [s * 0.98, 3.2, q], 0.02), 0x868d90);
    for (const q of [-0.2, 0.2]) M(tube([[s * 1.36, 1.1, q], [s * 1.38, 2.4, q], [s * 1.24, 3.1, q], [s * 0.96, 3.62, q]], 0.017, 7, false, 24), FR.rail); for (let i = 0; i < 8; i++) { const v = i / 7, a = tubeAt([[1.36, 1.2], [1.38, 2.4], [1.24, 3.1], [1.0, 3.55]], v); M(CyZ(0.013, 0.013, 0.4, 6), FR.rail, s * a[0], a[1], 0); }
    k.text(s, '悠悠牧場', 2.3, 0.52, r + 0.018, y + 0.02, -2.45, '#1d4f7d'); k.text(s, '鮮 乳', 1.5, 0.5, r + 0.018, y + 0.02, 2.45, '#1d4f7d'); W(RB(0.1, 0.22, 9.4, 0.02), 0x2c3336, s * 1.28, 1.05, 0);
  }
  M(Cy(0.09, 0.09, 0.4, 14), 0x868d90, 0, 1.0, 0); M(new THREE.TorusGeometry(0.13, 0.014, 6, 18), 0xb5332a, 0.4, 0.95, 0); k.id(1.335, 1.05); k.done();
}
const tubeAt = (p, v) => { const x = v * (p.length - 1), i = Math.min(p.length - 2, Math.floor(x)); return [lerp(p[i][0], p[i + 1][0], x - i), lerp(p[i][1], p[i + 1][1], x - i)]; };
/* 穀物斗車：弧形側牆、豎筋、斜端板、三個卸料斗 */
function hopperWagon(car, id) {
  const k = wagonBase(car, 4.72, 0xb99b55, id), { W, M } = k, c = 0xd3b978, d = 0xb99b55, L_ = 3.55;
  const half = [[1.22, 1.32], [1.36, 1.6], [1.42, 2.0], [1.42, 3.0], [1.34, 3.34], [1.12, 3.6], [0.78, 3.74], [0.4, 3.79]], o = [...half, ...half.slice().reverse().map(p => [-p[0], p[1]])];
  W(plate(o, [], L_ * 2), c, 0, 0, 0);
  for (const s of [-1, 1]) { for (let z = -L_ + 0.1; z <= L_; z += 0.62) W(sweepRib(half.map(p => [s * p[0], p[1]]), s), d, 0, 0, z); W(RB(0.12, 0.3, 9.4, 0.02), d, s * 1.3, 1.2, 0); W(RB(0.03, 0.78, 2.9, 0.012), 0xe2cc92, s * 1.485, 2.5, 0); k.text(s, '悠悠穀倉', 2.6, 0.6, 1.506, 2.5, 0, '#6b4a1c'); }
  for (const e of [-1, 1]) { /* 斜端板與支撐 */
    const p = sidePlate([[e * (L_ - 0.02), 3.7], [e * (L_ - 0.02), 1.3], [e * (L_ - 0.5), 1.3], [e * (L_ - 0.5), 3.7]], [], 2.5); W(p, d, 0, 0, 0); W(sidePlate([[e * L_, 3.45], [e * 4.62, 1.24], [e * 4.5, 1.2], [e * L_, 3.2]], [], 2.1), c, 0, 0, 0);
    for (const x of [-1.2, 1.2]) W(RB(0.1, 2.3, 0.1, 0.015), d, x, 2.28, e * 4.55); W(RB(2.5, 0.1, 0.1, 0.015), d, 0, 3.42, e * 4.55); for (const x of [-1.2, 1.2]) W(limb([x, 3.42, e * 4.55], [x, 3.6, e * L_], 0.04, 0.04, 6), d); rungs(k, e * 0.92, e * 4.6, 1.4, 3.3, 0.42, 0xe6dfc8, 'z');
  }
  for (const z of [-2.0, 0, 2.0]) { W(new THREE.CylinderGeometry(1.18, 0.42, 0.86, 4, 1).rotateY(Math.PI / 4).scale(1.12, 1, 0.92), d, 0, 0.98, z); M(RB(0.9, 0.12, 0.66, 0.02), 0x5a554c, 0, 0.5, z); M(CyX(0.05, 0.05, 1.2, 10), 0x8a857c, 0, 0.55, z + 0.4); }
  for (const z of [-2.55, -0.85, 0.85, 2.55]) { M(lathe([[0.36, 3.76], [0.36, 3.86], [0.3, 3.89], [0, 3.92]], 26), 0xc9c4b4, 0, 0, z); M(RB(0.8, 0.03, 0.06, 0.01), 0x8a857c, 0, 3.93, z); } M(RB(0.42, 0.03, 7.2, 0.01), 0x8f8a7e, 0.78, 3.8, 0); M(RB(0.42, 0.03, 7.2, 0.01), 0x8f8a7e, -0.78, 3.8, 0);
  k.id(1.365, 1.2); k.done();
}
/* 沿側牆剖面走的豎筋 */
function sweepRib(p, s) { const w = 0.05, pos = [], nor = []; for (let i = 0; i + 1 < p.length - 2; i++) { const [a, b] = [p[i], p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [s * Math.abs(b[1] - a[1]) / l, Math.max(0, (Math.abs(a[0]) - Math.abs(b[0])) / l) - Math.max(0, (Math.abs(b[0]) - Math.abs(a[0])) / l)], t = 0.055, A = [a[0] + n[0] * t, a[1] + n[1] * t], B = [b[0] + n[0] * t, b[1] + n[1] * t]; const f = (q, m) => { for (const j of facing(q, m)) { pos.push(...q[j]); nor.push(...m); } }; f([[A[0], A[1], -w], [B[0], B[1], -w], [B[0], B[1], w], [A[0], A[1], w]], [n[0], n[1], 0]); for (const e of [-1, 1]) f([[a[0], a[1], e * w], [b[0], b[1], e * w], [B[0], B[1], e * w], [A[0], A[1], e * w]], [0, 0, e]); } return rawGeo(pos, nor); }
/* 原木車：兩端擋板、立柱、綁帶與堆起來的原木 */
function logWagon(car, id) {
  const k = wagonBase(car, 4.72, 0x4b5a3c, id), { W, M, D } = k, rnd = mulberry32(id), col = 0x4b5a3c;
  for (const s of [-1, 1]) { W(RB(0.12, 0.28, 9.4, 0.02), col, s * 1.26, 1.05, 0); for (let z = -4.2; z <= 4.21; z += 0.7) W(RB(1.2, 0.1, 0.1, 0.012), 0x3c4831, s * 0.62, 1.1, z); for (const z of [-3.7, -2.4, -0.9, 0.9, 2.4, 3.7]) { W(RB(0.1, 2.0, 0.13, 0.02), col, s * 1.3, 2.1, z); M(RB(0.2, 0.16, 0.2, 0.02), 0x3c4831, s * 1.27, 1.16, z); } }
  for (const e of [-1, 1]) { for (const x of [-1.2, -0.4, 0.4, 1.2]) W(RB(0.12, 2.2, 0.1, 0.015), col, x, 2.2, e * 4.5); for (const y of [1.6, 2.4, 3.2]) W(RB(2.6, 0.12, 0.08, 0.015), col, 0, y, e * 4.5); }
  D(Bx(2.4, 0.08, 9.0), 0x4a3b2b, 0, 1.16, 0);
  const bark = [0x5a4431, 0x6b5139, 0x4d3a2b, 0x755b40];
  for (const zc of [-2.18, 2.18]) { const put = (x, y, r) => { const z = zc + (rnd() - 0.5) * 0.24, len = 4.02, g = latheZ([[0, -len / 2], [r * 0.93, -len / 2], [r, -len / 2 + 0.03], [r * 0.97, 0], [r * (0.94 + rnd() * 0.04), len / 2 - 0.03], [r * 0.9, len / 2], [0, len / 2]], 14); D(g, bark[Math.floor(rnd() * 4)], x, y, z, 0, 0, rnd() * 6); for (const e of [-1, 1]) for (const [q, c] of [[0.9, 0xc79a62], [0.6, 0xd6ae76], [0.24, 0xb0804a]]) D(new THREE.CircleGeometry(r * q, 16).rotateY(e < 0 ? Math.PI : 0), c, x, y, z + e * (len / 2 + 0.004 + (1 - q) * 0.004)); };
    let y = 1.2; for (const n of [5, 4, 5, 4, 3]) { const r = n === 5 ? 0.235 : 0.265; y += r; for (let i = 0; i < n; i++) put((i - (n - 1) / 2) * (n === 3 ? 0.56 : r * 2.06), y + (rnd() - 0.5) * 0.03, r * (0.92 + rnd() * 0.1)); y += r * 0.8; }
    for (const q of [-1.1, 1.1]) M(tube([[-1.26, 1.2, zc + q], [-1.24, 2.7, zc + q], [-0.86, 3.4, zc + q], [0, 3.52, zc + q], [0.86, 3.4, zc + q], [1.24, 2.7, zc + q], [1.26, 1.2, zc + q]], 0.016, 6, false, 40), 0xd7902c); }
  k.id(1.33, 1.05); k.done();
}

/* 守車：車長坐的小車廂，兩側有凸窗 */
function cabooseHQ(car) {
  const k = modernKit(car), { W, M, I } = k, red = 0x8b2a20, cream = 0xe6dcc2, B = 3.1, E = 4.1;
  for (const z of [-2.6, 2.6]) { truck(k, z, 0.9, 0.46, 'freight'); for (const d of [-0.9, 0.9]) for (const x of [-0.85, 0.85]) addWheel(0.46, x, z + d, car, 'disc'); }
  W(RB(2.5, 0.3, E * 2, 0.03), FR.dark, 0, 1.02, 0); W(RB(2.72, 0.08, E * 2, 0.02), 0x5a4532, 0, 1.2, 0);
  const wins = [-2.1, 2.1], y0 = 1.24, y1 = 3.42, holes = wins.map(z => rrect(0.72, 0.78, 0.08, z, 2.5, 4)), bay = 0.95, open = [[-bay, y0], [bay, y0], [bay, y1 - 0.12], [-bay, y1 - 0.12]];
  for (const s of [-1, 1]) {
    for (const [a, b, q] of [[-B, -bay, 0], [bay, B, 1]]) { const o = [[a, y0], [b, y0], [b, y1], [a, y1]]; W(sidePlate(o, [holes[q]], 0.06), red, s * 1.34, 0, 0); I(sidePlate(o, [holes[q]], 0.03), 0xa67c4e, s * 1.295, 0, 0); }
    W(sidePlate([[-bay, y1 - 0.14], [bay, y1 - 0.14], [bay, y1], [-bay, y1]], [], 0.06), red, s * 1.34, 0, 0); W(RB(0.07, 0.2, B * 2, 0.015), red, s * 1.34, y1 + 0.06, 0);
    for (let z = -B + 0.2; z < B; z += 0.2) if (Math.abs(z) > bay + 0.05 && wins.every(q => Math.abs(q - z) > 0.4)) W(Bx(0.008, y1 - y0 - 0.1, 0.012), 0x5f1a13, s * 1.373, (y0 + y1) / 2, z);
    for (const z of wins) { k.G(new THREE.PlaneGeometry(0.72, 0.78).rotateY(s * Math.PI / 2), 0, s * 1.35, 2.5, z); W(bead(rrect(0.78, 0.84, 0.09, z, 2.5, 4).map(p => [s * 1.38, p[1], p[0]]), 0.03, [1, 0, 0]), cream); W(RB(0.05, 0.03, 0.74, 0.008), cream, s * 1.36, 2.5, z); }
    /* 凸窗 */
    const X = 1.62; W(sidePlate([[-bay + 0.18, y0], [bay - 0.18, y0], [bay - 0.18, y1 - 0.14], [-bay + 0.18, y1 - 0.14]], [rrect(1.26, 0.92, 0.1, 0, 2.52, 5)], 0.05), red, s * X, 0, 0); W(bead(rrect(1.3, 0.96, 0.11, 0, 2.52, 5).map(p => [s * (X + 0.03), p[1], p[0]]), 0.03, [1, 0, 0]), cream); k.G(new THREE.PlaneGeometry(1.26, 0.92).rotateY(s * Math.PI / 2), 0, s * (X + 0.01), 2.52, 0);
    for (const e of [-1, 1]) { const a = [s * 1.34, e * bay], b = [s * X, e * (bay - 0.18)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); W(RB(l + 0.05, 0.84, 0.05, 0.01).rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])), red, (a[0] + b[0]) / 2, y0 + 0.4, (a[1] + b[1]) / 2); W(RB(l + 0.05, 0.36, 0.05, 0.01).rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])), red, (a[0] + b[0]) / 2, y1 - 0.3, (a[1] + b[1]) / 2);
      const yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]); k.G(new THREE.PlaneGeometry(l, 0.9).rotateY(Math.cos(yaw) * e < 0 ? yaw + Math.PI : yaw), 0, (a[0] + b[0]) / 2, 2.5, (a[1] + b[1]) / 2); for (const q of [a, b]) W(Cy(0.032, 0.032, 0.94, 8), cream, q[0], 2.5, q[1]); for (const y of [2.06, 2.95]) W(limb([a[0], y, a[1]], [b[0], y, b[1]], 0.03, 0.03, 6), cream); }
    I(sidePlate([[-bay + 0.2, y0], [bay - 0.2, y0], [bay - 0.2, y1 - 0.14], [-bay + 0.2, y1 - 0.14]], [rrect(1.26, 0.92, 0.1, 0, 2.52, 5)], 0.02), 0xa67c4e, s * (X - 0.045), 0, 0); I(bead(rrect(1.28, 0.94, 0.1, 0, 2.52, 5).map(p => [s * (X - 0.06), p[1], p[0]]), 0.024, [1, 0, 0]), 0x7a5633);
    W(RB(0.42, 0.06, bay * 2 + 0.1, 0.02), 0x3a3d3f, s * 1.5, y1 - 0.1, 0, 0, 0, -s * 0.12); W(RB(0.34, 0.06, bay * 2 - 0.1, 0.02), FR.dark, s * 1.48, y0, 0);
    k.text(s, '悠悠貨運 · 守車', 1.5, 0.2, 1.655, 1.72, 0, '#efe2b8');
  }
  /* 車頂、煙囪、車端平台 */
  const arc = x => 3.42 + 0.32 * Math.sqrt(Math.max(0, 1 - (x / 1.52) ** 2)), o = [], inn = []; for (let i = 0; i <= 20; i++) { const x = 1.5 - 3.0 * i / 20; o.push([x, arc(x) + 0.03]); inn.unshift([x, arc(x) - 0.03]); }
  W(plate([...o, ...inn], [], E * 2 + 0.1), 0x3a3d3f, 0, 0, 0); I(plate(inn.map(p => [p[0] * 0.86, p[1] - 0.01]).concat(o.map(p => [p[0] * 0.86, p[1] - 0.075])), [], B * 2 - 0.1), 0xd9c9a3, 0, 0, 0);
  M(RB(0.5, 0.03, 7.6, 0.01), 0x6c6f6f, 0, 3.8, 0); M(lathe([[0.11, 3.7], [0.11, 4.12], [0.2, 4.16], [0.2, 4.2], [0.05, 4.28], [0, 4.28]], 20), 0x232527, 0.72, 0, 1.6);
  for (const e of [-1, 1]) {
    const ends = []; for (let i = 0; i <= 12; i++) { const x = 1.34 - 2.68 * i / 12; ends.push([x, arc(x) - 0.04]); }
    W(plate([[-1.34, y0], [1.34, y0], ...ends], [rrect(0.42, 0.6, 0.06, 0, 2.6, 4), rrect(0.46, 0.6, 0.06, -0.86, 2.6, 4)], 0.06), red, 0, 0, e * B); I(plate([[-1.3, y0], [1.3, y0], ...ends.map(p => [p[0] * 0.96, p[1]])], [rrect(0.42, 0.6, 0.06, 0, 2.6, 4), rrect(0.46, 0.6, 0.06, -0.86, 2.6, 4)], 0.02), 0xa67c4e, 0, 0, e * (B - 0.045));
    for (const x of [0, -0.86]) k.G(new THREE.PlaneGeometry(0.46, 0.6).rotateY(e < 0 ? Math.PI : 0), 0, x, 2.6, e * (B + 0.01)); W(bead(rrect(0.78, 1.98, 0.05, 0, 2.27, 3).map(p => [p[0], p[1], e * (B + 0.035)]), 0.022, [0, 0, 1]), cream); M(Sp(0.03, 10, 8), K.gold, 0.28, 2.2, e * (B + 0.07));
    for (const s of [-1, 1]) { for (const x of [1.3, 0.5]) M(Cy(0.02, 0.022, 0.95, 8), 0xe0c13f, s * x, 1.72, e * (E - 0.06)); for (const y of [1.7, 2.18]) M(CyX(0.018, 0.018, 0.8, 8), 0xe0c13f, s * 0.9, y, e * (E - 0.06)); M(tube([[s * 1.3, 2.18, e * (E - 0.06)], [s * 1.33, 3.0, e * (E - 0.08)], [s * 1.32, 3.42, e * (E - 0.2)]], 0.018, 7), 0xe0c13f); for (const [y, z] of [[0.5, 3.82], [0.86, 3.78]]) M(RB(0.3, 0.04, 0.44, 0.01), 0x565d61, s * 1.28, y, e * z); M(RB(0.03, 0.8, 0.05, 0.008), 0x565d61, s * 1.42, 0.84, e * 3.58); }
    M(new THREE.TorusGeometry(0.2, 0.016, 8, 24).rotateX(Math.PI / 2), 0xd9dcdc, -0.74, 2.3, e * (E - 0.1)); M(Cy(0.02, 0.02, 1.0, 8), 0xd9dcdc, -0.74, 1.8, e * (E - 0.1));
    for (const s of [-1, 1]) { M(lathe([[0.07, -0.11], [0.09, -0.1], [0.09, 0.08], [0.05, 0.13], [0, 0.14]], 16), 0x2a2d2e, s * 1.2, 3.2, e * (B + 0.14)); if (e < 0) k.R(CyZ(0.06, 0.06, 0.03, 14), 0, s * 1.2, 3.19, e * (B + 0.235)); }
  }
  /* 內部：車長桌、窗邊座椅、暖爐、油燈 */
  I(Bx(2.6, 0.05, B * 2), 0x6d4f34, 0, 1.27, 0); for (let x = -1.2; x <= 1.21; x += 0.2) I(Bx(0.008, 0.004, B * 2), 0x3e2b1c, x, 1.298, 0);
  for (const s of [-1, 1]) for (const e of [-1, 1]) { if (s > 0 && e < 0) continue; I(RB(0.5, 0.12, 0.56, 0.05), 0x3f5a46, s * 1.12, 1.74, e * 0.52); I(RB(0.5, 0.8, 0.12, 0.05), 0x3f5a46, s * 1.12, 2.12, e * 0.84, e * 0.08); I(RB(0.46, 0.42, 0.5, 0.02), 0x5a3e28, s * 1.12, 1.5, e * 0.54); }
  I(RB(0.46, 0.05, 0.62, 0.015), 0x7a5633, 1.3, 2.0, 0.02); I(RB(0.24, 0.02, 0.3, 0.004), 0xf2ead6, 1.26, 2.036, 0.08, 0, 0.2); I(CyZ(0.008, 0.008, 0.16, 6), 0x2a4d7a, 1.36, 2.036, 0.02, 0, 0.7); I(lathe([[0.034, 0], [0.04, 0.09], [0.036, 0.09], [0.03, 0.01], [0, 0.01]], 20), 0x35506e, 1.38, 2.025, -0.2);
  I(RB(0.9, 0.06, 1.7, 0.02), 0x7a5633, -0.8, 2.02, -2.0); for (const z of [-2.7, -1.3]) I(RB(0.06, 0.75, 0.06, 0.01), 0x5a3e28, -0.42, 1.64, z); I(RB(0.34, 0.04, 0.46, 0.005), 0x9a3b2c, -0.9, 2.07, -2.0, 0, 0.3); I(RB(0.42, 0.46, 0.4, 0.02), 0x5a3e28, -0.2, 1.52, -2.0);
  M(lathe([[0.2, 1.3], [0.26, 1.36], [0.28, 1.7], [0.22, 2.0], [0.24, 2.04], [0.08, 2.1], [0.075, 3.5]], 24), 0x232527, 0.72, 0, 1.6); k.R(RB(0.02, 0.16, 0.18, 0.01), 0, 0.45, 1.62, 1.6);
  M(lathe([[0.02, 0.24], [0.14, 0.1], [0.15, 0.08]].reverse(), 18), K.gold, 0, 3.22, 0); M(Cy(0.01, 0.01, 0.24, 6), K.gold, 0, 3.56, 0); k.L(lathe([[0, 0], [0.06, 0.02], [0.075, 0.09], [0.05, 0.15], [0, 0.16]], 18), 0, 0, 3.2, 0);
  person(k.lists.I, -1.08, 1.3, 0.5, Math.PI, mulberry32(44), true);
  k.done();
}

function buildFreight() {
  dieselHQ(loco); vehicles.push({ g: loco, len: 13.3, inset: 2.55, gap: 0.3 });
  const add = (build, len, inset, gap) => { const g = new THREE.Group(); build(g); vehicles.push({ g, len, inset, gap }); };
  add(g => boxWagon(g, 40217, [[0, 8.9, 0x1f5f8f, '悠悠物流']]), 9.7, 1.55, 0.3);
  add(g => tankWagon(g, 73058), 9.7, 1.55, 0.3);
  add(g => logWagon(g, 26491), 9.7, 1.55, 0.3);
  add(g => hopperWagon(g, 58826), 9.7, 1.55, 0.3);
  add(g => boxWagon(g, 40233, [[-2.26, 4.36, 0xa8402c, '青松鐵道'], [2.26, 4.36, 0x2f6b4a, '晨光行']]), 9.7, 1.55, 0.3);
  add(cabooseHQ, 8.4, 1.6, 0);
  for (let i = 0; i + 1 < vehicles.length; i++) { const back = i ? 4.79 : 6.3, front = i + 2 === vehicles.length ? 4.12 : 4.79, h = vehicles[i].len / 2 - back + vehicles[i].gap + vehicles[i + 1].len / 2 - front; addCoupling(vehicles[i], vehicles[i + 1], -back, front, h, (k, half) => knuckles(k, half, 0.92)); }
}
