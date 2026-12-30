/* 流線特急：四節一組的油電混合列車，兩端都有駕駛室，不需要架空線 */
'use strict';

const EX = { white: 0xe9ebe8, teal: 0x0b4f5c, line: 0xe0591f, band: 0x07090b, roof: 0xb9bfc1, wall: 0xdedcd3, seat: 0x1d5a66, head: 0xd96a35 };
/* 半邊車身的剖面 [x, y]：0–12 是側面，13–25 是車頂；9–12 是黑色窗帶 */
const EX_HALF = (() => { const p = [[1.18, 0.46], [1.31, 0.5], [1.4, 0.62], [1.45, 0.82], [1.48, 1.02], [1.505, 1.22], [1.52, 1.42], [1.52, 1.56], [1.52, 1.65], [1.52, 1.92], [1.52, 2.24], [1.52, 2.56], [1.52, 2.88]]; for (let i = 1; i <= 13; i++) { const a = i / 13 * Math.PI / 2; p.push([Math.cos(a) * 1.52, 2.88 + Math.sin(a) * 0.84]); } return p; })();
const EX_N = EX_HALF.length - 1;
/* 一整圈剖面：w 半寬、lo 底、hi 頂 */
const exRing = (z, w, lo, hi) => { const o = []; for (let i = 0; i <= EX_N * 2; i++) { const [x, y] = EX_HALF[i <= EX_N ? i : EX_N * 2 - i]; o.push([(i <= EX_N ? 1 : -1) * x / 1.52 * w, lo + (y - 0.46) / 3.26 * (hi - lo), z]); } return o; };
/* 把一圈圈剖面接成外殼。key(圈, 格) 回傳 [材質, 顏色]，或 null 留空；inward 做成朝內的內襯 */
function shell(k, rows, core, key, inward) {
  const R = rows.length, C = rows[0].length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], bag = new Map();
  const nor = rows.map((row, j) => row.map((p, i) => {
    const u = sub(rows[Math.min(R - 1, j + 1)][i], rows[Math.max(0, j - 1)][i]), v = sub(row[Math.min(C - 1, i + 1)], row[Math.max(0, i - 1)]);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, o = core ? sub(p, core) : [p[0], p[1] - 1.9, 0], s = (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? -1 : 1) / l;
    return n.map(q => q * s);
  }));
  const P = inward ? rows.map((row, j) => row.map((p, i) => p.map((q, a) => q - nor[j][i][a] * inward))) : rows;
  for (let j = 0; j + 1 < R; j++) for (let i = 0; i + 1 < C; i++) {
    const c = key(j, i < EX_N ? i : 2 * EX_N - 1 - i); if (!c) continue;
    const id = c.join(); if (!bag.has(id)) bag.set(id, { c, pos: [], nor: [] }); const b = bag.get(id), q = [[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]], sg = inward ? -1 : 1;
    const mean = [0, 1, 2].map(a => q.reduce((t, [r, e]) => t + nor[r][e][a] * sg, 0)), pts = q.map(([r, e]) => P[r][e]);
    /* 鼻端收成一條線，四邊形會退化；用對角線判斷朝向 */
    const d1 = sub(pts[2], pts[0]), d2 = sub(pts[3], pts[1]), f = (d1[1] * d2[2] - d1[2] * d2[1]) * mean[0] + (d1[2] * d2[0] - d1[0] * d2[2]) * mean[1] + (d1[0] * d2[1] - d1[1] * d2[0]) * mean[2];
    for (const m of f > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { b.pos.push(...pts[m]); b.nor.push(...nor[q[m][0]][q[m][1]].map(v => v * sg)); }
  }
  for (const { c, pos, nor } of bag.values()) k[c[0]](rawGeo(pos, nor), c[1]);
}
/* 塗裝：下半青綠、橘線、黑色窗帶、灰車頂 */
const exPaint = i => i < 6 ? ['P', EX.teal] : i === 7 ? ['P', EX.line] : i > 18 ? ['P', EX.roof] : ['P', EX.white];

/* 客室：座椅、桌子、行李架、燈帶、乘客。facing 是椅子朝向 */
function exSaloon(k, z0, z1, rnd, free) {
  const D = k.I, mid = (z0 + z1) / 2, len = z1 - z0;
  D(Bx(2.86, 0.06, len), 0x4a4f52, 0, 1.24, mid); D(Bx(0.62, 0.012, len), 0x2f6a72, 0, 1.276, mid);
  D(Bx(2.5, 0.03, len), 0xeceae4, 0, 3.24, mid);
  for (const s of [-1, 1]) {
    k.L(RB(0.1, 0.025, len - 0.4, 0.01), 0, s * 0.52, 3.22, mid); D(RB(0.36, 0.05, len - 0.6, 0.02), 0xcfd2d0, s * 1.26, 2.98, mid); k.M(CyZ(0.012, 0.012, len - 0.6, 8), STEEL, s * 1.07, 3.02, mid);
    D(RB(0.1, 0.16, len - 0.2, 0.03), 0xbfc2c0, s * 1.42, 1.38, mid);
  }
  for (let z = z0 + 0.72, r = 0; z < z1 - 0.4; z += 0.96, r++) for (const s of [-1, 1]) {
    const skip = free && s > 0 && Math.abs(z - free) < 1.0; if (skip) continue;
    for (const x of [0.58, 1.08]) {
      const q = (g, c, X, y, dz, ...a) => D(g, c, s * X, y, z + dz, ...a);
      q(RB(0.45, 0.13, 0.48, 0.05), EX.seat, x, 1.7, 0.04); q(RB(0.44, 0.74, 0.12, 0.05), EX.seat, x, 2.07, -0.24, -0.16); q(RB(0.3, 0.2, 0.09, 0.04), EX.head, x, 2.47, -0.29, -0.16);
      q(RB(0.05, 0.05, 0.4, 0.02), 0x25292b, x + 0.24, 1.94, -0.02); q(RB(0.36, 0.26, 0.03, 0.01), 0xc4c7c5, x, 2.05, -0.32, -0.16);
      if (rnd() < 0.32) person(k.lists.I, s * x, 1.28, z + 0.02, 0, rnd, true);
    }
    D(RB(0.5, 0.36, 0.08, 0.02), 0x3a3f42, s * 0.83, 1.46, z);
  }
}
/* 車門：外推式，上半有窗 */
function exDoor(k, s, z) {
  const hole = [rrect(0.62, 0.8, 0.1, z, 2.4, 5)];
  k.D(sidePlate(rrect(1.3, 2.08, 0.1, z, 2.02, 5), hole, 0.03), 0x15181a, s * 1.518, 0, 0); k.P(sidePlate(rrect(1.22, 2.0, 0.08, z, 2.02, 5), hole, 0.05), EX.white, s * 1.522, 0, 0);
  k.P(RB(0.012, 0.09, 1.2, 0.004), EX.line, s * 1.549, 1.605, z); k.P(RB(0.012, 0.34, 1.2, 0.004), EX.teal, s * 1.549, 1.24, z); k.D(Bx(0.006, 1.98, 0.012), 0x15181a, s * 1.549, 2.02, z);
  k.G(new THREE.PlaneGeometry(0.62, 0.8).rotateY(s * Math.PI / 2), 0, s * 1.535, 2.4, z); k.M(RB(0.03, 0.04, 1.1, 0.01), STEEL, s * 1.5, 0.98, z); k.L(RB(0.01, 0.05, 0.09, 0.004), 0, s * 1.55, 2.02, z + 0.46);
}
/* 平直的車身：z0 到 z1，wins 是窗、doors 是門、trucks 是轉向架位置 */
function exBody(k, z0, z1, wins, doors, trucks) {
  shell(k, [exRing(z0, 1.52, 0.46, 3.72), exRing(z1, 1.52, 0.46, 3.72)], null, (j, i) => i < 4 || (i >= 9 && i < 12) ? null : exPaint(i));
  const mid = (z0 + z1) / 2, len = z1 - z0, holes = [...wins.map(z => rrect(1.4, 0.7, 0.12, z, 2.42, 6)), ...doors.map(z => rrect(0.62, 0.8, 0.1, z, 2.4, 5))], box = [[z0, 1.92], [z1, 1.92], [z1, 2.88], [z0, 2.88]];
  for (const s of [-1, 1]) {
    k.P(sidePlate(box, holes, 0.05), EX.band, s * 1.496, 0, 0);
    k.I(sidePlate([[z0, 1.28], [z1, 1.28], [z1, 3.02], [z0, 3.02]], holes, 0.02), EX.wall, s * 1.452, 0, 0);
    for (const z of wins) { k.G(new THREE.PlaneGeometry(1.4, 0.7).rotateY(s * Math.PI / 2), 0, s * 1.514, 2.42, z); k.D(bead(rrect(1.42, 0.72, 0.13, z, 2.42, 5).map(p => [s * 1.44, p[1], p[0]]), 0.018, [1, 0, 0]), 0xb9bcb8); }
    for (const z of doors) exDoor(k, s, z);
    /* 裙板在轉向架的位置開口 */
    const o = [[z0, 0.47]]; for (const t of trucks) o.push([t - 1.62, 0.47], [t - 1.54, 0.72], [t - 1.34, 0.93], [t + 1.34, 0.93], [t + 1.54, 0.72], [t + 1.62, 0.47]); o.push([z1, 0.47], [z1, 1.04], [z0, 1.04]);
    k.P(sidePlate(o.filter(p => p[0] >= z0 - 1e-3 && p[0] <= z1 + 1e-3), [], 0.04), EX.teal, s * 1.462, 0, 0);
    for (let z = z0 + 1.1; z < z1; z += 1.1) if (trucks.every(t => Math.abs(z - t) > 1.8)) k.D(Bx(0.008, 0.5, 0.012), 0x062a31, s * 1.485, 0.74, z);
  }
  k.D(RB(2.7, 0.34, len, 0.04), 0x25282a, 0, 1.06, mid);
  for (let z = z0 + 0.5; z < z1 - 0.3; z += 0.62) if (trucks.every(t => Math.abs(z - t) > 1.7)) k.D(RB(2.3, 0.4, 0.5, 0.05), 0x1c1f21, 0, 0.72, z);
}
/* 車頂設備：冷氣與電池箱 */
function exRoof(k, z, len) {
  k.P(RB(1.86, 0.26, len, 0.1), EX.roof, 0, 3.72, z);
  for (const s of [-1, 1]) for (let q = -len / 2 + 0.25; q < len / 2 - 0.2; q += 0.09) k.D(Bx(0.02, 0.12, 0.05), 0x3d4244, s * 0.935, 3.73, z + q);
  for (const q of [-len / 4, len / 4]) { k.D(Cy(0.36, 0.36, 0.02, 28), 0x272b2d, 0, 3.856, z + q); for (let i = 1; i < 5; i++) k.M(new THREE.TorusGeometry(i * 0.08, 0.007, 5, 28).rotateX(Math.PI / 2), 0x777e82, 0, 3.872, z + q); for (let i = 0; i < 4; i++) k.M(Bx(0.72, 0.012, 0.012), 0x777e82, 0, 3.872, z + q, 0, i * Math.PI / 4); }
}
/* 車端：通道門與橡膠框，e 是朝向 */
function exEnd(k, z, e) {
  const o = EX_HALF.slice(4).map(p => [p[0], p[1]]), full = [...o, ...o.slice(0, -1).reverse().map(p => [-p[0], p[1]])];
  k.P(plate(full, [rrect(0.9, 1.9, 0.08, 0, 2.22, 4)], 0.05), EX.white, 0, 0, z); k.D(RB(0.9, 1.9, 0.03, 0.01), 0x9fa5a6, 0, 2.22, z); k.C(Bx(0.5, 0.7, 0.04), 0, 0, 2.6, z);
  for (let q = 0; q < 3; q++) k.D(plate(rrect(1.62 + (q % 2) * 0.1, 2.06 + (q % 2) * 0.1, 0.18, 0, 2.2, 5), [rrect(1.2, 1.8, 0.1, 0, 2.18, 4)], 0.045), q % 2 ? 0x2b2e30 : 0x1a1c1e, 0, 0, z + e * (0.05 + q * 0.04));
}

/* 中間車 */
function exMiddle(car, n) {
  const k = modernKit(car), rnd = mulberry32(700 + n), wins = [-3.4, -1.7, 0, 1.7, 3.4];
  exBody(k, -5.95, 5.95, wins, [-5.0, 5.0], [-3.9, 3.9]); for (const e of [-1, 1]) exEnd(k, e * 5.97, e);
  exSaloon(k, -4.3, 4.3, rnd, n === 0 ? 1.55 : 0); exRoof(k, -2.6, 2.6); exRoof(k, 2.6, 2.6);
  for (const z of [-3.9, 3.9]) { truck(k, z, 1.05, 0.44, 'air'); for (const d of [-1.05, 1.05]) for (const x of [-0.85, 0.85]) addWheel(0.44, x, z + d, car, 'disc'); }
  for (const s of [-1, 1]) { k.text(s, '悠悠特急', 1.5, 0.24, 1.527, 1.78, 0, '#0b4f5c'); k.text(s, 'E50' + (n + 2), 0.5, 0.13, 1.527, 1.77, s * 4.15, '#4b5357'); }
  if (n === 0) { /* 窗邊的小桌與咖啡 */
    const T = k.I; T(RB(0.44, 0.03, 0.52, 0.012), 0xb98a58, 1.2, 1.98, 1.72); k.M(limb([1.4, 1.7, 1.72], [1.24, 1.97, 1.72], 0.016), STEEL);
    T(lathe([[0.03, 0], [0.036, 0.1], [0.04, 0.12], [0.034, 0.125], [0, 0.125]], 24), 0xf3efe6, 1.18, 1.996, 1.62); T(Cy(0.041, 0.041, 0.022, 24), 0x3b2a20, 1.18, 2.128, 1.62); T(RB(0.13, 0.008, 0.2, 0.003), 0xd96a35, 1.14, 2.0, 1.86, 0, 0.35);
  }
  k.done();
}

/* 駕駛車。tail 為真時亮紅色尾燈 */
function exCab(g, tail) {
  const k = modernKit(g), rnd = mulberry32(tail ? 731 : 720), zJ = 2.5, long = 4.12, rows = [], n = 40;
  const shape = t => [1.52 * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.6))), 0.46 - 0.14 * Math.sin(Math.min(1, t * 1.5) * Math.PI / 2) + 0.2 * Math.pow(t, 6), 1.22 + 2.5 * Math.pow(Math.max(0, 1 - t * t), 0.72)];
  for (let j = 0; j <= n; j++) { const t = Math.sin(j / n * Math.PI / 2); rows.push(exRing(zJ + t * long, ...shape(t))); }
  /* 黑色面罩裡是擋風玻璃與側窗；燈條在鼻子兩側 */
  const lampA = 23, lampB = 31, wheelZ = j => Math.abs(rows[j][0][2] - 3.75) < 1.3;
  const key = (j, i) => {
    if (i < 4 && wheelZ(j) && wheelZ(j + 1)) return null;
    if (i >= 14 && j >= 8 && j < 26) return ['G', 0]; if (i >= 9 && i < 12 && j >= 2 && j < 9) return ['G', 0];
    if (i >= 9 && j < 28 && (i < 12 || j >= 6)) return ['P', EX.band];
    if (j >= lampA && j < lampB && (i === 7 || i === 8)) return tail ? ['R', 0] : ['H', 0]; if (j >= lampA - 1 && j < lampB + 1 && i >= 6 && i < 9) return ['P', EX.band];
    return i === 7 ? ['P', EX.line] : i < 6 ? ['P', EX.teal] : i > 18 && j < 6 ? ['P', EX.roof] : ['P', EX.white];
  };
  shell(k, rows, [0, 1.75, zJ - 1.5], key);
  shell(k, rows, [0, 1.75, zJ - 1.5], (j, i) => { const c = key(j, i); return i < 5 || !c || c[0] === 'G' ? null : ['D', i >= 12 ? 0x2a2e31 : 0x4a5054]; }, 0.03);
  /* 鼻端的連結器蓋接縫與雨刷 */
  const seam = j => { const o = rows[j].slice(3, -3).map(([x, y, z]) => [x * 1.004, y + 0.002, z + 0.004]); k.D(tube(o, 0.007, 5, false, 90), 0x3b4145); };
  seam(33); k.D(tube(rows.slice(33).map(r => { const p = r[EX_N]; return [0, p[1] + 0.004, p[2] + 0.004]; }), 0.007, 5), 0x3b4145);
  for (const s of [-1, 1]) { const a = rows[25][EX_N - s * 4], b = rows[15][EX_N - s * 7]; k.D(limb([a[0], a[1] + 0.03, a[2] + 0.03], [b[0], b[1] + 0.05, b[2] + 0.03], 0.014, 0.01), 0x111314); }
  exBody(k, -6.35, zJ, [-3.55, -1.925, -0.3], [-5.05, 1.2], [-3.75]); exEnd(k, -6.37, -1);
  exSaloon(k, -4.4, 0.55, rnd, 0); exRoof(k, -2.2, 2.8); k.D(sidePlate([[-0.22, 3.68], [0.24, 3.68], [-0.1, 3.95], [-0.2, 3.95]], [], 0.05), 0x2a2e31, 0, 0, 0.9);
  for (const z of [-3.75, 3.75]) { truck(k, z, 1.05, 0.44, 'air'); for (const d of [-1.05, 1.05]) for (const x of [-0.85, 0.85]) addWheel(0.44, x, z + d, g, 'disc'); }
  k.D(RB(2.5, 0.3, 3.0, 0.05), 0x1c1f21, 0, 1.12, 3.9);
  /* 駕駛室：隔間、地板、弧形駕駛台、座椅 */
  k.D(plate([[1.44, 1.28], [1.44, 2.95], [1.1, 3.42], [0, 3.66], [-1.1, 3.42], [-1.44, 2.95], [-1.44, 1.28]], [], 0.05), 0x59605f, 0, 0, 1.95); k.D(RB(0.72, 1.85, 0.03, 0.02), 0x767d7b, 0, 2.24, 1.985); k.M(CyZ(0.02, 0.02, 0.07, 10), STEEL, 0.28, 2.2, 2.02);
  k.D(Bx(2.7, 0.06, 3.6), 0x33383a, 0, 1.4, 3.7);
  const desk = []; for (let i = 0; i <= 12; i++) { const a = -1.15 + 2.3 * i / 12; desk.push([Math.sin(a) * 1.18, Math.cos(a) * 0.62]); } for (let i = 12; i >= 0; i--) { const a = -1.15 + 2.3 * i / 12; desk.push([Math.sin(a) * 1.22, Math.cos(a) * 0.62 + 0.5]); }
  k.D(plate(desk, [], 0.06).rotateX(Math.PI / 2), 0x24292c, 0, 2.02, 4.3); k.D(RB(2.0, 0.6, 0.5, 0.08), 0x4a5153, 0, 1.7, 5.05);
  for (const [x, yaw] of [[-0.62, -0.32], [0, 0], [0.62, 0.32]]) { const z = 5.12 - Math.abs(x) * 0.26; screen(g, x, 2.23, z, 0.5, 0.5, -yaw); k.D(RB(0.56, 0.36, 0.05, 0.02).rotateX(0.5).rotateY(yaw * -1), 0x101315, x, 2.225, z + 0.036); }
  for (const [x, c] of [[-0.24, 0x2e3437], [0.24, 0x2e3437]]) { k.D(RB(0.1, 0.05, 0.2, 0.02), 0x15181a, x, 2.07, 4.83); k.M(limb([x, 2.08, 4.83], [x, 2.2, 4.79], 0.012), STEEL); k.D(Sp(0.03, 14, 10), c, x, 2.215, 4.785); }
  for (let i = 0; i < 8; i++) k.D(Cy(0.016, 0.018, 0.02, 12), [0xc23b2c, 0x3f9d55, 0xd9a52b, 0xd8dcdc][i % 4], -0.52 + (i % 4) * 0.07 + (i > 3 ? 0.82 : 0), 2.06, 4.93);
  for (const x of [-0.55, 0.55]) { k.D(RB(0.5, 0.14, 0.5, 0.06), 0x202427, x, 1.86, 3.72); k.D(RB(0.48, 0.84, 0.14, 0.06), 0x202427, x, 2.3, 3.42, -0.12); k.D(RB(0.28, 0.2, 0.1, 0.04), 0x202427, x, 2.78, 3.37, -0.12); k.M(Cy(0.05, 0.08, 0.4, 14), STEEL, x, 1.6, 3.7); }
  if (!tail) person(k.lists.D, -0.55, 1.42, 3.7, 0, mulberry32(21), true);
  k.L(RB(0.7, 0.03, 0.12, 0.01), 0, 0, 3.42, 3.1);
  for (const s of [-1, 1]) { k.text(s, '悠悠特急', 1.5, 0.24, 1.527, 1.78, -1.925, '#0b4f5c'); k.text(s, tail ? 'E504' : 'E501', 0.5, 0.13, 1.527, 1.77, -4.02, '#4b5357'); }
  k.done();
  for (const s of [-1, 1]) if (!tail) { const p = rows[27][s > 0 ? 8 : 2 * EX_N - 8], m = new THREE.Sprite(glowMat); m.position.set(p[0] * 1.03, p[1], p[2] + 0.12); m.scale.setScalar(1.5); g.add(m); }
}

function buildExpress() {
  exCab(loco, false); vehicles.push({ g: loco, len: 13.4, inset: 2.95, gap: 0.1 });
  for (let n = 0; n < 2; n++) { const car = new THREE.Group(); exMiddle(car, n); vehicles.push({ g: car, len: 12.6, inset: 2.4, gap: 0.1 }); }
  /* 車尾是轉了半圈的駕駛車，車輪要反著轉 */
  const rear = new THREE.Group(), turnedCab = new THREE.Group(), from = wheels.length; turnedCab.rotation.y = Math.PI; rear.add(turnedCab); exCab(turnedCab, true); for (let i = from; i < wheels.length; i++) wheels[i].dir = -1;
  vehicles.push({ g: rear, len: 13.4, inset: 2.95, gap: 0 });
  for (let i = 0; i < 3; i++) {
    const c = addCoupling(vehicles[i], vehicles[i + 1], i === 0 ? -6.4 : -6.0, i === 2 ? 6.4 : 6.0, 0.7, (k, h) => { k.M(RB(0.18, 0.18, h * 2, 0.03), 0x4a4e51, 0, 0.86, 0); k.M(RB(0.32, 0.3, 0.2, 0.04), 0x5f6467, 0, 0.86, 0); for (const x of [-0.5, 0.5, 0.66]) k.D(tube([[x, 1.0, -h], [x, 0.84, -h * 0.4], [x, 0.8, 0], [x, 0.84, h * 0.4], [x, 1.0, h]], 0.024, 8), 0x141618); });
    c.bellows = bellowsMesh(); c.lip = 0.1;
  }
}
