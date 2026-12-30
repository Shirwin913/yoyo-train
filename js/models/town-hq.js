/* 小鎮的大型物件：路燈、行道樹、市集攤位、噴泉、教堂、城堡岩盤 */
'use strict';

/* 鑄鐵路燈 */
function lampPostHQ(F, Lm) {
  const ir = 0x24332d;
  F(as(SK.iron, lathe([[0.23, 0], [0.23, 0.1], [0.19, 0.14], [0.17, 0.46], [0.19, 0.5], [0.11, 0.6], [0.075, 0.72], [0.06, 1.05], [0.082, 1.08], [0.082, 1.14], [0.056, 1.18], [0.042, 3.36], [0.075, 3.41], [0.075, 3.46], [0.036, 3.52], [0.036, 3.72], [0.1, 3.8], [0.13, 3.84], [0.13, 3.88], [0, 3.88]], 16)), ir);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; F(as(SK.iron, Bx(0.018, 2.05, 0.018)), ir, Math.sin(a) * 0.052, 2.24, Math.cos(a) * 0.052, 0, a, 0); }
  F(as(SK.iron, CyZ(0.014, 0.014, 0.74, 8)), ir, 0, 3.56, 0); for (const s of [-1, 1]) F(as(SK.iron, Sp(0.03, 10, 8)), ir, 0, 3.56, s * 0.38);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); F(as(SK.iron, limb([s * 0.12, 3.88, c * 0.12], [s * 0.2, 4.4, c * 0.2], 0.012, 0.012, 6)), ir); }
  F(as(SK.iron, lathe([[0.2, 4.38], [0.25, 4.4], [0.24, 4.44], [0.12, 4.6], [0.07, 4.63], [0.07, 4.7], [0.1, 4.72], [0.03, 4.8], [0, 4.81]], 4)), ir); F(as(SK.iron, Sp(0.032, 10, 8)), 0xb08a3e, 0, 4.85, 0);
  Lm(lathe([[0, 3.9], [0.108, 3.9], [0.186, 4.38], [0, 4.38]], 4), 0);
}
/* 行道樹的樹穴：石框、泥土與一圈花 */
function treePit(F, rnd) {
  for (const s of [-1, 1]) { F(as(SK.plaster, RB(1.3, 0.16, 0.14, 0.025)), 0xaaa08e, 0, 0.26, s * 0.58); F(as(SK.plaster, RB(0.14, 0.16, 1.02, 0.025)), 0xaaa08e, s * 0.58, 0.26, 0); }
  F(as(SK.leaf, Bx(1.04, 0.1, 1.04)), 0x3a2c20, 0, 0.26, 0);
  for (const s of [-1, 1]) blooms(F, 0, 0.32, s * 0.34, 0.95, 0.3, rnd, s > 0 ? [0xb8405a, 0xe4ddcf] : [0xd9a63a, 0x7d6bb0], 34);
}
/* 木桶與木箱 */
function barrelHQ(F, x) {
  F(as(SK.wood, lathe([[0, 0], [0.245, 0], [0.285, 0.2], [0.3, 0.4], [0.285, 0.6], [0.245, 0.8], [0.222, 0.8], [0.222, 0.75], [0, 0.75]], 20)), 0x7a5234, x, 0, 0);
  for (const [y, r] of [[0.07, 0.262], [0.22, 0.29], [0.58, 0.29], [0.73, 0.262]]) F(as(SK.iron, lathe([[r - 0.004, -0.02], [r + 0.005, -0.018], [r + 0.005, 0.018], [r - 0.004, 0.02]], 20)), 0x4a4742, x, y, 0);
}
function crateHQ(F, x, y, z, ry, w, h, d) {
  const T = turned(F, x, y, z, ry), c = 0x957048;
  T(as(SK.wood, Bx(w - 0.05, h - 0.05, d - 0.05)), 0x5f4429, 0, h / 2, 0);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const b = h / 4; T(as(SK.wood, RB(w, b - 0.02, 0.025, 0.005)), c, 0, b * (i + 0.5), s * d / 2); T(as(SK.wood, RB(0.025, b - 0.02, d, 0.005)), c, s * w / 2, b * (i + 0.5), 0); }
  for (const s of [-1, 1]) for (const u of [-1, 1]) T(as(SK.wood, RB(0.07, h, 0.05, 0.008)), 0x86633e, s * (w / 2 - 0.03), h / 2, u * (d / 2 + 0.015));
  for (let i = 0; i < 4; i++) T(as(SK.wood, RB(w, 0.022, d / 4 - 0.02, 0.005)), c, 0, h, -d / 2 + d / 4 * (i + 0.5));
}

/* 市集攤位：條紋布棚、木箱裡的蔬果 */
function stallHQ(A, tone, rnd) {
  const cream = 0xe2d8c2, wood = 0x7a5636, tilt = 0.2, c = Math.cos(tilt), s = Math.sin(tilt), n = 10, sw = 3.04 / n;
  for (const z of [-1.3, 1.3]) for (const x of [-0.6, 1.1]) A(as(SK.wood, RB(0.07, 2.42 + (x > 0 ? 0.14 : -0.2), 0.07, 0.01)), wood, x, (2.42 + (x > 0 ? 0.14 : -0.2)) / 2, z);
  for (let i = 0; i < n; i++) {
    const z = -1.52 + sw * (i + 0.5), k = i % 2 ? cream : tone;
    A(as(SK.paint, Bx(2.1, 0.018, sw)), k, 0.3, 2.45, z, 0, 0, tilt);
    for (const e of [-1, 1]) { const o = []; for (let q = 0; q <= 6; q++) { const a = Math.PI * q / 6; o.push([-Math.cos(a) * sw / 2, -0.12 - Math.sin(a) * 0.09]); } o.push([sw / 2, 0], [-sw / 2, 0]); A(as(SK.paint, sidePlate(o, [], 0.014)), k, 0.3 + e * 1.05 * c, 2.45 + e * 1.05 * s, z); }
  }
  A(as(SK.wood, RB(1.3, 0.05, 2.7, 0.01)), wood, 0.1, 0.78, 0); for (const z of [-1.2, 1.2]) for (const x of [-0.42, 0.62]) A(as(SK.wood, RB(0.07, 0.78, 0.07, 0.01)), wood, x, 0.39, z);
  for (let i = 0; i < 9; i++) A(as(SK.paint, Bx(0.012, 0.6, 0.29)), i % 2 ? cream : tone, 0.76, 0.46, -1.2 + i * 0.3);
  const goods = [[0xa8322a, 0.052], [0xc9772a, 0.055], [0x6f8f3a, 0.06], [0xd0ab3c, 0.05], [0x5a2f4a, 0.042], [0x9a6b3a, 0.06]];
  for (let r = 0; r < 2; r++) for (let q = 0; q < 4; q++) {
    const B = turned(A, -0.17 + r * 0.56, 0.9 + (1 - r) * 0.12, -0.99 + q * 0.66, 0), [col, size] = goods[Math.floor(rnd() * goods.length)];
    for (const e of [-1, 1]) { B(as(SK.wood, Bx(0.5, 0.13, 0.018)), 0x9c7850, 0, 0, e * 0.29); B(as(SK.wood, Bx(0.018, 0.13, 0.58)), 0x9c7850, e * 0.25, 0, 0); } B(as(SK.wood, Bx(0.5, 0.02, 0.58)), 0x6d4f31, 0, -0.03, 0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) B(as(SK.paint, new THREE.IcosahedronGeometry(size * (0.9 + rnd() * 0.25), 1)), new THREE.Color(col).multiplyScalar(0.8 + rnd() * 0.4), -0.17 + i * 0.113 + rnd() * 0.02, 0.045 + rnd() * 0.035, -0.22 + j * 0.11 + rnd() * 0.02);
  }
}

/* 廣場噴泉 */
const pondMat = keep(new THREE.MeshStandardMaterial({ color: 0x2f4a48, roughness: 0.05, metalness: 0, envMapIntensity: 0.8 }));
/* 水幕：一道道粗細不同的水線，往下流動 */
const veilMat = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), r = mulberry32(19);
  for (let i = 0; i < 150; i++) { const x = r() * 512, w = 0.6 + r() * 2.2, a = 0.12 + r() * 0.5; for (let y = 0; y < 256; y += 8) { g.fillStyle = 'rgba(255,255,255,' + (a * (0.45 + 0.55 * Math.sin((y / 256 + r() * 0.06) * 6.283 * (1 + i % 3) + i))).toFixed(3) + ')'; g.fillRect(x + Math.sin(y / 256 * 6.283) * 0.8, y, w, 9); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1);
  return keep(TM({ map: t, color: 0xe6f0f0, transparent: true, opacity: 0.8, depthWrite: false, roughness: 0.25, side: THREE.DoubleSide }));
})();
function fountainHQ(list, x, y, z) {
  const A = grp(list, x, y, z, 0), s1 = 0xb7ab96, s2 = 0xa69a86, G = (p, c, n) => A(as(SK.plaster, lathe(p, n || 40)), c);
  A(as(SK.flag, Cy(5.4, 5.5, 0.4, 40)), 0xa59c8b, 0, 0.12, 0);
  G([[4.3, 0.2], [4.35, 0.42], [4.16, 0.48], [4.13, 0.9], [4.17, 0.93], [4.2, 1.0], [4.17, 1.06], [3.78, 1.06], [3.72, 1.0], [3.7, 0.5]], s1);
  G([[0.95, 0.4], [0.95, 0.95], [0.7, 1.05], [0.42, 1.25], [0.34, 1.6], [0.46, 1.95], [0.36, 2.2], [0.5, 2.3], [1.2, 2.44], [1.62, 2.66], [1.68, 2.76], [1.56, 2.78], [1.1, 2.62], [0.3, 2.58]], s2);
  G([[0.24, 2.55], [0.2, 2.9], [0.27, 3.05], [0.17, 3.2], [0.44, 3.32], [0.66, 3.44], [0.62, 3.48], [0.2, 3.42], [0.13, 3.55], [0.17, 3.72], [0.1, 3.86], [0, 3.92]], s1, 28);
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; world.add(o); return o; };
  add(new THREE.CircleGeometry(3.72, 40).rotateX(-Math.PI / 2).translate(0, 0.88, 0), pondMat); add(new THREE.CircleGeometry(1.5, 32).rotateX(-Math.PI / 2).translate(0, 2.7, 0), pondMat);
  const veil = (r0, r1, y0, y1) => add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 40, 1, true).translate(0, (y0 + y1) / 2, 0), veilMat);
  veil(1.86, 1.68, 0.88, 2.76).onBeforeRender = () => { veilMat.map.offset.y = (performance.now() * 0.0011) % 1; }; veil(0.8, 0.66, 2.7, 3.47);
}

/* 彩繪玻璃：鉛條分隔的彩色小片 */
const STAINED = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), r = mulberry32(33), tones = ['#2b4f8a', '#8c2f35', '#c0862f', '#3b6b4b', '#5b3f78', '#a9b7b0'];
  for (let y = -1; y < 17; y++) for (let x = -1; x < 9; x++) { const X = x * 32 + (y & 1) * 16, Y = y * 32; g.fillStyle = tones[Math.floor(r() * 6)]; g.beginPath(); g.moveTo(X + 16, Y - 16); g.lineTo(X + 32, Y + 16); g.lineTo(X + 16, Y + 48); g.lineTo(X, Y + 16); g.fill(); g.strokeStyle = '#15130f'; g.lineWidth = 3; g.stroke(); }
  g.strokeStyle = '#15130f'; g.lineWidth = 7; for (const y of [128, 256, 384]) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 512); g.stroke();
  for (const [y, k] of [[96, 0], [256, 1], [416, 2]]) { g.fillStyle = tones[k + 1]; g.beginPath(); g.arc(128, y, 46, 0, 7); g.fill(); g.lineWidth = 8; g.stroke(); g.fillStyle = '#d9c27a'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(128 + Math.cos(i * 1.047) * 24, y + Math.sin(i * 1.047) * 24, 15, 7, i * 1.047, 0, 7); g.fill(); g.lineWidth = 2; g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
})();
function churchHQ(A, W, x, y, z, ry, wl, tr) {
  const glass = signMat(STAINED); glass.roughness = 0.18;
  const hold = new THREE.Group(); hold.position.set(x, y, z); hold.rotation.y = ry; world.add(hold);
  const lancet = (X, Y, Z, a, w, h) => {
    const G = turned(A, X, Y, Z, a), rise = w * 0.72, o = openingPts(w, h, Math.min(rise, w / 2));
    G(as(SK.plaster, plate(openingPts(w + 0.5, h + 0.3, (w + 0.5) / 2), [shifted(o, 0, 0.04)], 0.3)), tr, 0, -0.04, 0.08); G(as(SK.plaster, RB(w + 0.8, 0.16, 0.42, 0.03)), tr, 0, -0.06, 0.16);
    const g = pane(o), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
    const m = new THREE.Mesh(g, glass); m.position.set(X + Math.sin(a) * 0.05, Y, Z + Math.cos(a) * 0.05); m.rotation.y = a; hold.add(m);
    G(as(SK.iron, Bx(0.05, h - 0.1, 0.05)), 0x2a2a28, 0, h / 2, 0.07); for (const q of [0.25, 0.5, 0.75]) G(as(SK.iron, Bx(w - 0.04, 0.035, 0.04)), 0x2a2a28, 0, h * q, 0.07);
  };
  for (const zz of [-6.1, -2, 2]) for (const s of [-1, 1]) lancet(s * 4.25, 2.7, zz, s * Math.PI / 2, 1.3, 3.9);
  for (const s of [-1, 1]) lancet(s * 2.5, 7.2, 8.5, s * Math.PI / 2, 0.9, 2.8);
  lancet(0, 6.7, 11, 0, 1.0, 2.8);
  /* 玫瑰窗 */
  { const g = new THREE.CircleGeometry(1.1, 40), m = new THREE.Mesh(g, glass), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 0.25 + uv.getY(i) * 0.5); m.position.set(0, 12.6, 11.05); hold.add(m);
    A(as(SK.plaster, new THREE.TorusGeometry(1.2, 0.17, 10, 40)), tr, 0, 12.6, 11.04); A(as(SK.plaster, new THREE.TorusGeometry(0.4, 0.05, 8, 24)), tr, 0, 12.6, 11.08); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; A(as(SK.plaster, Bx(0.06, 0.72, 0.07)), tr, Math.sin(a) * 0.76, 12.6 + Math.cos(a) * 0.76, 11.08, 0, 0, -a); } }
  /* 鐘樓的百葉 */
  for (const [X, Z, a] of [[2.5, 8.5, Math.PI / 2], [-2.5, 8.5, -Math.PI / 2], [0, 6, Math.PI]]) { const G = turned(A, X, 14.2, Z, a); G(as(SK.plaster, plate(openingPts(1.9, 2.7, 0.95), [shifted(openingPts(1.4, 2.35, 0.7), 0, 0.08)], 0.26)), tr, 0, -0.08, 0.06); G(as(SK.paint, pane(openingPts(1.45, 2.4, 0.7))), 0x14120f, 0, 0, 0.02); for (let i = 0; i < 9; i++) G(as(SK.wood, Bx(1.36 - (i > 6 ? (i - 6) * 0.3 : 0), 0.03, 0.2)), 0x6b5a45, 0, 0.12 + i * 0.25, 0.07, 0.7); }
  /* 大門與台階 */
  { const G = turned(A, 0, 0.75, 11.27, 0), g = turned(W, 0, 0.75, 11.27, 0), D = { x: 0, y: 0, w: 2.1, h: 3.4, rise: 1.05 };
    G(as(SK.plaster, plate(openingPts(3.1, 4.0, 1.55), [openingPts(2.1, 3.4, 1.05)], 0.34)), tr, 0, 0, -0.12); doubleDoor(G, g, D, 0x5a3f2a, 0x4f3220, tr);
    for (let i = 0; i < 4; i++) A(as(SK.stone, RB(4.2 + i * 0.5, 0.2, 0.42 + i * 0.36, 0.03)), 0xaaa08e, 0, 0.62 - i * 0.18, 11.5 + i * 0.18); }
}

/* 城堡腳下的岩盤 */
function castleRock(x, y, z, s) {
  const rnd = mulberry32(seed ^ 5113), rock = [];
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4, r = (i < 20 ? 20.5 : 26) * s * (0.92 + rnd() * 0.2), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, w = (5 + rnd() * 6) * s, top = Math.min(y - 1.5 * s, terrainH(X, Z) + w * 0.3);
    dummy.position.set(X, top - w * 0.35, Z); dummy.rotation.set(rnd() * 0.4 - 0.2, rnd() * 6.28, rnd() * 0.4 - 0.2); dummy.scale.set(w, w * (0.9 + rnd() * 0.5), w * (0.7 + rnd() * 0.4)); dummy.updateMatrix();
    rock.push([dummy.matrix.clone(), new THREE.Color(0x8b8780).multiplyScalar(0.78 + rnd() * 0.34)]);
  }
  dummy.rotation.set(0, 0, 0); flushIM(rock, cragGeometry, cliffMat, true, null, 0);
}
