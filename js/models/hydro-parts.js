/* 水力發電站的零件：圓拱大窗、石造的樓房、銅皮屋頂、變壓器、碍子、水輪、閘門絞盤。組合在 hydro.js */
'use strict';

const HYDRO_TONE = { stone: 0x87827a, base: 0x66625b, dress: 0xaca595, slate: 0x43474a, copper: 0x565f59, iron: 0x2b3436, frame: 0x2f3b38, pipe: 0x6f7a78, conc: 0x8f8a80, dark: 0x0c0c0b, tank: 0x5d6b68, clay: 0x5d3524, bronze: 0x8a6a3a, wet: 0x57554e };
const hydroMat = floodSkin();

/* ---------- 石工 ---------- */
/* 一圈楔形石：半圓拱，內緣半徑 r，每隔一塊特別長，拱心石最大。(x, y) 是圓心 */
function voussoirs(K, x, y, r, long, t, col) {
  const n = Math.round(Math.PI * r / 0.62) | 1; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + Math.PI * i / n + 0.006, b = -Math.PI / 2 + Math.PI * (i + 1) / n - 0.006, key = i === n >> 1, R = r + long * (key ? 1.35 : i % 2 ? 1 : 0.72); K.S(as(SK.plaster, plate([[Math.sin(b) * r, Math.cos(b) * r], [Math.sin(b) * R, Math.cos(b) * R], [Math.sin(a) * R, Math.cos(a) * R], [Math.sin(a) * r, Math.cos(a) * r]], [], t * (key ? 1.7 : i % 2 ? 1.15 : 1))), new THREE.Color(col).multiplyScalar(0.86 + ((i * 7) % 5) * 0.05), x, y, 0.04); }
}
/* 圓拱的鋼框大窗，退在厚厚的牆裡。K 的 z=0 是牆面 */
function archWindow(K, q) {
  const { x, y, w, h } = q, T = HYDRO_TONE, r = w / 2, cols = Math.max(2, Math.round(w / 0.95)), rows = Math.max(2, Math.round((h - r) / 1.3)), big = w > 2, z = -0.56, full = X => h - r + Math.sqrt(Math.max(0, r * r - X * X));
  if (big) { voussoirs(K, x, y + h - r, r, 0.95, 0.34, T.dress); for (const s of [-1, 1]) for (let i = 0; i * 0.9 < h - r - 0.4; i++) K.S(as(SK.plaster, RB(i % 2 ? 0.55 : 0.85, 0.84, 0.36, 0.04)), T.dress, x + s * (r + (i % 2 ? 0.275 : 0.425)), y + 0.45 + i * 0.9, 0.03); }
  else K.S(as(SK.plaster, plate(openingPts(w + 0.8, h + 0.4, r + 0.4), [shifted(openingPts(w, h, r), 0, 0.02)], 0.36)), T.dress, x, y - 0.02, 0.05);
  K.S(as(SK.plaster, RB(w + 1.3, 0.3, 0.8, 0.05)), T.dress, x, y - 0.14, 0.14); K.W(pane(openingPts(w, h, r, 0.03)), 0, x, y, z); K.S(as(SK.paint, plate(openingPts(w, h, r, 0.01), [openingPts(w, h, r, 0.14)], 0.16)), T.frame, x, y, z + 0.04);
  for (let i = 1; i < cols; i++) { const X = (i / cols - 0.5) * w; K.S(as(SK.paint, Bx(0.1, full(X), 0.14)), T.frame, x + X, y + full(X) / 2, z + 0.06); } for (let i = 1; i <= rows; i++) K.S(as(SK.paint, Bx(w - 0.1, i === rows ? 0.2 : 0.09, i === rows ? 0.2 : 0.12)), T.frame, x, y + (h - r) * i / rows, z + 0.06);
  for (let i = 0; i < cols; i++) { const X = ((i + 0.5) / cols - 0.5) * w; K.D(as(SK.paint, Bx(0.035, full(X), 0.05)), T.frame, x + X, y + full(X) / 2, z + 0.04); } for (let i = 0; i < rows; i++) K.D(as(SK.paint, Bx(w - 0.1, 0.035, 0.05)), T.frame, x, y + (h - r) * (i + 0.5) / rows, z + 0.04);
}
/* 石造的樓房：打毛的勒腳、圓拱窗、扶壁、牆頂一排小拱和層層挑出的簷口。
   o：{w, d, foot 牆腳, top 簷口, rows: [{y, w, h, n: [前後幾扇, 兩側幾扇], gap}], s 簷口的比例, piers(第幾面) 傳回扶壁的位置, wide 扶壁的寬, plinth 勒腳高, bands, hide(第幾面, 窗)}。傳回四面的座標系 */
function archBlock(K, X, Z, o) {
  const { w, d, foot, top, rows = [], bands = [], s = 1, wide = 1.3, plinth = 3.2 } = o, T = HYDRO_TONE, sides = [], y = top - 1.15 * s, out = 0.95 * s;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, m = i % 2, len = m ? d : w, off = (m ? w : d) / 2, k = turnKit(K, X + Math.sin(a) * off, 0, Z + Math.cos(a) * off, a), wins = rows.flatMap(q => Array.from({ length: q.n[m] }, (_, j) => Object.assign({}, q, { x: (j + 0.5 - q.n[m] / 2) * (q.gap || len / q.n[m]) }))).filter(q => !(o.hide && o.hide(i, q)));
    k.S(as(SK.ashlar, plate(boxPts(-len / 2, foot, len / 2, top), wins.map(q => shifted(openingPts(q.w, q.h, q.w / 2), q.x, q.y)), 0.8)), T.stone, 0, 0, -0.4); for (const q of wins) archWindow(k, q);
    if (plinth) { k.S(as(SK.ashlar, sidePlate([[0, foot], [1.1, foot], [0.75, 0.2], [0.55, plinth], [0.3, plinth + 0.3], [0, plinth + 0.45]], [], len + 1.1)), T.base); k.S(as(SK.plaster, RB(len + 1.3, 0.26, 0.8, 0.05)), T.dress, 0, plinth, 0.26); }
    for (const Y of bands) k.S(as(SK.plaster, RB(len + 0.5, 0.36, 0.5, 0.05)), T.dress, 0, Y, 0.1);
    for (const x of o.piers ? o.piers(i, len) : []) { const h = y - 2.3 * s; k.S(as(SK.ashlar, sidePlate([[0, foot], [1.5, foot], [1.25, plinth], [0.9, plinth + 0.8], [0.8, h - 1.4], [0.3, h], [0, h + 0.3]], [], wide)), T.stone, x); k.S(as(SK.plaster, sidePlate([[0, h + 0.36], [0.44, h + 0.02], [0.96, h - 1.42], [0.8, h - 1.42], [0.3, h], [0, h + 0.26]], [], wide + 0.16)), T.dress, x); }
    machicoulis(k, len + out, y, s, T.stone); k.S(as(SK.ashlar, RB(len + out * 2, top - y, out + 0.1, 0.04)), T.stone, 0, (top + y) / 2, out / 2); for (const [h, p] of [[0.02, 0.34], [0.32, 0.72], [0.6, 1.0]]) k.S(as(SK.plaster, RB(len + out * 2 + p * 2 * s, 0.31, out + p * s, 0.05)), T.dress, 0, top + h * s, (out + p * s) / 2);
    const n = Math.round(len / 0.7); for (let j = 0; j < n; j++) k.D(as(SK.plaster, Bx(0.32, 0.3, 0.3)), T.dress, (j + 0.5 - n / 2) * len / n, top - 0.26, out + 0.14); sides.push(k);
  }
  K.S(as(SK.flag, Bx(w + out, 0.3, d + out)), T.base, X, top + 0.5 * s, Z); return sides;
}
/* 四角錐的銅皮屋頂，屋簷微微外翹，頂端是金屬的尖飾 */
function pyramidRoof(K, X, Z, b, y, h, tone) {
  K.S(as(SK.slate, lathe([[b * 1.414, y], [b * 1.12, y + h * 0.13], [b * 0.62, y + h * 0.48], [0, y + h]], 4).rotateY(Math.PI / 4)), tone, X, 0, Z); K.S(as(SK.plaster, RB(b * 2 + 0.3, 0.34, b * 2 + 0.3, 0.05)), KEEP_TONE.lead, X, y - 0.05, Z); spireTip(K, X, y + h - 0.35, Z, clamp(b / 5, 0.5, 1));
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.S(as(SK.plaster, tube([[X + i * b, y + 0.05, Z + j * b], [X + i * b * 0.79, y + h * 0.13, Z + j * b * 0.79], [X + i * b * 0.44, y + h * 0.48, Z + j * b * 0.44], [X, y + h, Z]], 0.13, 8)), KEEP_TONE.lead);
}
/* 斜屋頂和兩端的三角山牆，山牆上有一扇圓窗 */
function gableRoof(K, X, Z, w, d, y, rise, tone) {
  const T = HYDRO_TONE, k = turnKit(K, X, 0, Z, 0), hw = d / 2; steepRoof(k, w - 1, hw + 0.4, rise, y, tone); for (const e of [-1, 1]) { const g = turnKit(k, e * w / 2, 0, 0, e * Math.PI / 2), r = clamp(rise * 0.17, 0.5, 1.4); g.S(as(SK.ashlar, plate([[-hw - 0.6, y - 0.4], [hw + 0.6, y - 0.4], [hw + 0.6, y + 0.5], [0, y + rise + 1.3], [-hw - 0.6, y + 0.5]], [oval(r, 0, y + rise * 0.42, 20)], 0.9)), T.stone, 0, 0, -0.4);
    g.S(as(SK.plaster, latheZ([[r, -0.1], [r + 0.4, -0.1], [r + 0.42, 0.14], [r + 0.1, 0.22]], 28)), T.dress, 0, y + rise * 0.42, 0.05); g.W(new THREE.CircleGeometry(r + 0.02, 24), 0, 0, y + rise * 0.42, -0.3); const a = Math.atan2(rise + 0.8, hw + 0.6), l = Math.hypot(rise + 0.8, hw + 0.6); for (const s of [-1, 1]) g.S(as(SK.plaster, RB(l + 0.2, 0.28, 1.2, 0.05)), T.dress, s * (hw + 0.6) / 2, y + 0.95 + rise / 2, -0.4, 0, 0, -s * a); pinnacle(g, 0, y + rise + 1.2, -0.4, 0.8); }
}

/* ---------- 機具 ---------- */
/* 一串瓷碍子 */
function insulator(h, k) {
  const n = Math.round(h / 0.17), p = [[0.05, 0]]; k = k || 1; for (let i = 0; i < n; i++) { const y = i * h / n; p.push([0.06 * k, y + 0.01], [0.17 * k, y + 0.035], [0.18 * k, y + 0.055], [0.065 * k, y + 0.1]); } p.push([0.05, h], [0, h]); return as(SK.paint, lathe(p, 12));
}
/* 格子鋼構的柱子或橫梁：a 到 b，w 是半寬 */
function trussBar(F, a, b, w, col) {
  const d = b.map((v, i) => v - a[i]), len = Math.hypot(...d), up = Math.abs(d[1]) > len * 0.7, n = Math.max(2, Math.round(len / (w * 2.6))), at = (t, i, j) => { const c = a.map((v, k) => v + d[k] * t); return up ? [c[0] + i * w, c[1], c[2] + j * w] : [c[0], c[1] + i * w, c[2] + j * w]; }, bar = (p, q, r) => F(as(SK.iron, limb(p, q, r, r, 5)), col);
  for (const i of [-1, 1]) for (const j of [-1, 1]) bar(at(0, i, j), at(1, i, j), 0.055);
  for (let k = 0; k < n; k++) for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { const f = k % 2; bar(at(k / n, ...(f ? p : q)), at((k + 1) / n, ...(f ? q : p)), 0.03); bar(at(k / n, ...p), at(k / n, ...q), 0.03); }
}
/* 變壓器：油箱、散熱片、油枕和三支套管 */
function transformer(K, X, Z) {
  const T = HYDRO_TONE, k = turnKit(K, X, 0, Z, 0), S = (s, g, c, ...a) => k.S(as(s, g), c, ...a);
  S(SK.plaster, RB(3.8, 0.4, 3.0, 0.04), T.conc, 0, 0.2, 0); S(SK.paint, RB(2.5, 2.2, 1.5, 0.05), T.tank, 0, 1.55, 0); S(SK.paint, RB(2.7, 0.14, 1.7, 0.03), T.tank, 0, 2.7, 0); for (const z of [-1, 1]) for (let i = 0; i < 9; i++) k.D(as(SK.paint, RB(0.07, 1.7, 0.42, 0.02)), T.tank, (i - 4) * 0.27, 1.5, z * 0.96);
  S(SK.paint, CyX(0.36, 0.36, 2.0, 18), T.tank, 0, 3.4, -0.75); for (const x of [-0.7, 0.7]) S(SK.iron, Bx(0.1, 0.5, 0.1), T.iron, x, 2.95, -0.75); for (const x of [-0.8, 0, 0.8]) { k.S(insulator(1.3, 1.1), T.clay, x, 2.76, 0.25); S(SK.iron, Sp(0.09, 8, 6), 0xb0a070, x, 4.1, 0.25); }
}
/* 退役的水輪轉輪，放在廠房前面當紀念 */
function peltonWheel(K, X, Z) {
  const k = turnKit(K, X, 0, Z, 0), T = HYDRO_TONE, S = (g, c, ...a) => k.S(as(SK.iron, g), c, ...a); k.S(as(SK.ashlar, RB(3.2, 0.9, 1.7, 0.05)), T.base, 0, 0.45, 0); for (const z of [-0.45, 0.45]) k.S(as(SK.iron, plate([[-0.7, 0], [0.7, 0], [0.22, 1.75], [-0.22, 1.75]], [], 0.14)), T.iron, 0, 0.9, z);
  S(latheZ([[0, -0.16], [0.3, -0.16], [0.36, -0.1], [1.2, -0.07], [1.2, 0.07], [0.36, 0.1], [0.3, 0.16], [0, 0.16]], 36), T.bronze, 0, 2.55, 0); S(CyZ(0.13, 0.13, 1.3, 14), 0x5c6262, 0, 2.55, 0);
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; for (const z of [-0.14, 0.14]) S(new THREE.SphereGeometry(0.17, 10, 7).scale(0.72, 1.15, 0.95), T.bronze, Math.sin(a) * 1.34, 2.55 + Math.cos(a) * 1.34, z, 0, 0, -a); }
}
/* 手輪升降的閘門絞盤：門形的鐵架、螺桿和紅色的手輪 */
function sluice(K, X, Y, Z, w) { const T = HYDRO_TONE, S = (g, c, x, y, z) => K.S(as(SK.iron, g), c, X + x, Y + y, Z + z); for (const s of [-1, 1]) S(Bx(0.2, 2.6, 0.26), T.iron, s * w / 2, 1.3, 0); S(Bx(w + 0.5, 0.28, 0.36), T.iron, 0, 2.6, 0); S(Cy(0.06, 0.06, 2.6, 8), 0x7f8583, 0, 1.9, 0); S(RB(0.7, 0.6, 0.6, 0.05), T.tank, 0, 2.95, 0); K.S(as(SK.iron, new THREE.TorusGeometry(0.46, 0.045, 8, 24)), 0x8a3527, X, Y + 3.0, Z + 0.42); }
