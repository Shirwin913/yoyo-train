/* 城堡的零件：尖拱花窗、圓塔、方塔、城牆、樓房、陡屋頂、扶壁、台階、木骨架的民房。
   組合在 castle.js；水力發電站也借用其中幾樣 */
'use strict';

const KEEP_TONE = { wall: 0x968b78, light: 0xa59a86, base: 0x7c7365, band: 0xb4aa95, slate: 0x4b4a47, moss: 0x4c514b, rust: 0x5c463c, copper: 0x4a675c, lead: 0x55595b, iron: 0x2c3134, wood: 0x5a3d29, gold: 0xc79a42, dark: 0x14120f };

/* 入夜後從牆腳往上打的燈光：越靠近地面越亮。floor 是牆腳的高度 */
const floodSkin = () => {
  const m = keep(TM({ vertexColors: true })), floor = m.userData.floor = { value: 0 };
  m.onBeforeCompile = sh => {
    vcMat.onBeforeCompile(sh); SITE_LIGHT.apply(sh, 'vTpP', 'vTpN'); sh.uniforms.floodLit = FLOOD; sh.uniforms.floodY = floor;
    sh.fragmentShader = 'uniform float floodLit, floodY;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float lampY = vTpP.y - floodY; totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.70, 0.40) * floodLit * (0.10 + 0.90 * exp(-max(lampY, 0.0) / 24.0)) * (1.0 - 0.85 * abs(vTpN.y)) * smoothstep(-14.0, 1.0, lampY);`);
  };
  m.customProgramCacheKey = () => 'skinflood'; return m;
};
const castleMat = floodSkin();

/* ---------- 小工具 ---------- */
/* 替旋轉成形的零件標上表面：石塊和瓦片沿著圓周展開。r 是量長度用的半徑，0 就用每一圈自己的半徑（尖屋頂）。頂點的 y 要是離地的高度 */
function roundSkin(g, k, r) {
  const p = g.attributes.position, o = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i += 3) {
    const R = [0, 1, 2].map(j => Math.hypot(p.getX(i + j), p.getZ(i + j))), Y = [0, 1, 2].map(j => p.getY(i + j)), hi = Math.max(...R), lo = Math.min(...R), dy = Math.max(...Y) - Math.min(...Y), flat = dy < 0.02, q = r || (hi + lo) / 2, s = flat ? 1 : Math.hypot(dy, hi - lo) / dy;
    let a0; const A = R.map((v, j) => { if (v < 1e-3) return; let a = Math.atan2(p.getX(i + j), p.getZ(i + j)); if (a0 === undefined) a0 = a; else if (a - a0 > Math.PI) a -= Math.PI * 2; else if (a0 - a > Math.PI) a += Math.PI * 2; return a; }), got = A.filter(a => a !== undefined), mid = got.reduce((t, a) => t + a, 0) / got.length;
    for (let j = 0; j < 3; j++) o.set(flat ? [p.getX(i + j), p.getZ(i + j), k, 9] : [(A[j] === undefined ? mid : A[j]) * q, Y[j] * s, k, Y[j]], (i + j) * 4);
  }
  g.setAttribute('surf', new THREE.BufferAttribute(o, 4)); return g;
}
/* 尖拱：兩段圓弧在頂端相交。w、h 是寬高，inset 是往內縮多少 */
function lancet(w, h, inset) {
  const i = inset || 0, R = w - i, s = h - w * 0.866, top = Math.acos(w / 2 / R), o = [[-w / 2 + i, i], [w / 2 - i, i]];
  for (let k = 0; k <= 6; k++) o.push([R * Math.cos(top * k / 6) - w / 2, s + R * Math.sin(top * k / 6)]); for (let k = 5; k >= 0; k--) o.push([w / 2 - R * Math.cos(top * k / 6), s + R * Math.sin(top * k / 6)]); return o;
}
const oval = (r, x, y, n) => arcPts(r, 0, Math.PI * 2, n || 14, x, y).slice(1);
const boxPts = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/* 任意形狀的平台，pts 是 [x, z] */
const deckOf = (pts, y0, y1) => plate(pts.map(([x, z]) => [x, -z]), [], y1 - y0).rotateX(-Math.PI / 2).translate(0, (y0 + y1) / 2, 0);
const around = (n, f) => { for (let i = 0; i < n; i++) f(i / n * Math.PI * 2, i); };

/* ---------- 窗 ---------- */
/* 尖拱窗。kind：one 單扇、two 兩扇加圓窗花、three 三扇（大廳用）。out 是玻璃離牆面多遠（圓塔的牆沒有挖洞，玻璃貼在石框裡） */
function keepWindow(K, o) {
  const { x, y, w, h, kind = 'one', out } = o, T = KEEP_TONE, S = (g, c, a, b, d) => K.S(as(SK.plaster, g), c, x + a, y + b, d), z = out || -0.34, s = h - w * 0.866, m = 0.12;
  S(plate(lancet(w + 0.62, h + 0.42), [shifted(lancet(w, h), 0, 0.03)], 0.42), T.band, 0, -0.03, 0.05); S(RB(w + 1.0, 0.24, 0.62, 0.03), T.band, 0, -0.14, 0.14); K.W(pane(lancet(w, h, 0.02)), 0, x, y, z);
  if (kind === 'two') { const l = (w - 3 * m) / 2; S(plate(lancet(w, h, 0.01), [...[-1, 1].map(e => shifted(lancet(l, s + 0.13 * w - m), e * (l + m) / 2, m)), oval(0.2 * w, 0, s + 0.41 * w)], 0.2), T.band, 0, 0, z + 0.14); }
  if (kind === 'three') { const l = (w - 4 * m) / 3; S(plate(lancet(w, h, 0.01), [...[-1, 0, 1].map(e => shifted(lancet(l, s + (e ? -0.02 : 0.2) * w - m), e * (l + m), m)), ...[-1, 1].map(e => oval(0.1 * w, e * 0.21 * w, s + 0.17 * w, 10)), oval(0.115 * w, 0, s + 0.46 * w)], 0.24), T.band, 0, 0, z + 0.16); }
  for (let q = 0.8; q < s; q += 0.8) K.D(as(SK.iron, Bx(w - 0.03, 0.04, 0.04)), T.iron, x, y + q, z + 0.05);
}
/* 窄窄的箭孔 */
function arrowSlit(K, x, y, z) { K.S(as(SK.paint, Bx(0.24, 1.8, 0.08)), KEEP_TONE.dark, x, y, z); K.S(as(SK.paint, Bx(0.7, 0.22, 0.08)), KEEP_TONE.dark, x, y + 0.2, z); K.D(as(SK.plaster, plate(boxPts(-0.36, 0, 0.36, 2.4), [boxPts(-0.14, 0.24, 0.14, 2.16)], 0.12)), KEEP_TONE.band, x, y - 1.2, z + 0.01); }
/* 圓形花窗，g 朝 +z：外圈石框、一圈花瓣和放射狀的石條 */
function roseWindow(k, x, y, r) {
  const T = KEEP_TONE, S = (g, z) => k.S(as(SK.plaster, g), T.band, x, y, z); S(latheZ([[r, -0.2], [r + 0.5, -0.2], [r + 0.56, 0.16], [r + 0.28, 0.32], [r + 0.02, 0.2]], 44), 0.05); k.W(new THREE.CircleGeometry(r + 0.05, 36), 0, x, y, 0.02);
  const holes = []; around(12, a => { const c = Math.sin(a), s = Math.cos(a), p = (u, v) => [u * c + v * s, u * s - v * c], w = R => R * 0.262 - 0.07; holes.push([p(r * 0.34, -w(r * 0.34)), p(r * 0.68, -w(r * 0.68)), p(r * 0.74, 0), p(r * 0.68, w(r * 0.68)), p(r * 0.34, w(r * 0.34))]); holes.push(oval(r * 0.105, Math.sin(a + 0.262) * r * 0.86, Math.cos(a + 0.262) * r * 0.86, 9)); }); S(plate(oval(r + 0.04, 0, 0, 36), [...holes, oval(r * 0.2, 0, 0, 14)], 0.2), 0.12);
}

/* ---------- 牆頂 ---------- */
/* 一排托石，中間是小拱；上面挑出來的走道離牆面 0.95 × s。K 的 z=0 是牆面，y 是走道的高度 */
function machicoulis(K, len, y, s, col) {
  const n = Math.max(1, Math.round(len / (1.25 * s))), w = len / n, T = KEEP_TONE, e = 0.21 * s; s = s || 1;
  for (let i = 0; i <= n; i++) K.S(as(SK.plaster, sidePlate([[-0.05, 0], [-0.05, -1.75], [0.26, -1.7], [0.32, -1.2], [0.62, -1.1], [0.68, -0.6], [0.95, -0.5], [0.95, 0]].map(p => [p[0] * s, p[1] * s]), [], e * 2)), T.band, (i - n / 2) * w, y - 0.3 * s, 0);
  for (let i = 0; i < n; i++) K.S(as(SK.ashlar, plate([[-w / 2, 0], [-w / 2, -1.0 * s], [-w / 2 + e, -1.0 * s], ...arcPts(w / 2 - e, -Math.PI / 2, Math.PI / 2, 6, 0, -0.85 * s), [w / 2 - e, -1.0 * s], [w / 2, -1.0 * s], [w / 2, 0]], [], 0.4 * s)), col || T.wall, (i + 0.5 - n / 2) * w, y - 0.02, 0.76 * s);
}
/* 直的雉堞：矮牆上一個個垛口。z 是外側牆面 */
function crenels(K, len, y, z, col) {
  const T = KEEP_TONE, n = Math.max(2, Math.round(len / 2.4)), c = new THREE.Color(col || T.wall); K.S(as(SK.ashlar, Bx(len, 1.15, 0.55)), c, 0, y + 0.57, z - 0.28); K.S(as(SK.plaster, RB(len, 0.26, 0.78, 0.05)), T.band, 0, y - 0.02, z - 0.28);
  for (let i = 0; i < n; i++) { const x = (i + 0.5 - n / 2) * len / n; K.S(as(SK.ashlar, RB(1.4, 1.2, 0.55, 0.04)), c, x, y + 1.72, z - 0.28); K.S(as(SK.plaster, RB(1.6, 0.2, 0.82, 0.05)), T.band, x, y + 2.4, z - 0.28); if (i % 2) K.D(as(SK.paint, Bx(0.13, 0.7, 0.04)), T.dark, x, y + 1.72, z + 0.005); }
}
/* 石欄杆，從 (a, y) 到 (b, y1) */
function balustrade(K, a, b, y, z, y1) {
  const T = KEEP_TONE, up = (y1 === undefined ? y : y1) - y, len = b - a, sl = Math.atan2(up, len), l = Math.hypot(len, up), n = Math.round(Math.abs(len) / 0.48), m = Math.max(1, Math.round(Math.abs(len) / 5));
  for (const [h, t, e] of [[0.12, 0.24, 0.52], [1.02, 0.2, 0.46]]) K.S(as(SK.plaster, RB(l, t, e, 0.04)), T.band, (a + b) / 2, y + up / 2 + h, z, 0, 0, sl);
  for (let i = 0; i < n; i++) K.D(as(SK.plaster, lathe([[0.1, 0], [0.05, 0.14], [0.115, 0.32], [0.05, 0.62], [0.1, 0.74]], 6)), T.band, lerp(a, b, (i + 0.5) / n), y + up * (i + 0.5) / n + 0.22, z);
  for (let i = 0; i <= m; i++) { const x = lerp(a, b, i / m), Y = y + up * i / m; K.S(as(SK.plaster, RB(0.62, 1.25, 0.62, 0.04)), T.light, x, Y + 0.6, z); K.S(as(SK.plaster, RB(0.8, 0.16, 0.8, 0.04)), T.band, x, Y + 1.3, z); }
}

/* ---------- 屋頂 ---------- */
/* 塔尖的金球、風向桿與旗子 */
function spireTip(K, x, y, z, k, flag) {
  K.S(as(SK.iron, lathe([[0.26, -0.3], [0.2, 0.1], [0.1, 0.2], [0.24, 0.42], [0.27, 0.62], [0.16, 0.82], [0.05, 0.95], [0.035, 3.2], [0, 3.3]].map(([a, b]) => [a * k, b * k]), 14)), KEEP_TONE.gold, x, y, z);
  if (!flag) return; const P = [], w = i => Math.sin(i * 1.15) * 0.13 * Math.min(1, i / 3), l = 2.6 * k, n = 9;
  for (let i = 0; i < n; i++) { const X = q => 0.05 + q / n * l, h = q => (0.62 - 0.36 * q / n) * k, a = [X(i), -h(i), w(i)], b = [X(i + 1), -h(i + 1), w(i + 1)], c = [X(i + 1), h(i + 1) * 0.5, w(i + 1)], d = [X(i), h(i) * 0.5, w(i)]; P.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c); }
  K.S(as(SK.paint, rawGeo(P)), flag, x, y + 2.7 * k, z, 0, 0.7);
}
/* 尖錐屋頂：屋簷微微外翹，貼滿石板瓦，中間箍著鉛皮。底在 y。eyes 是屋頂上的小天窗有幾扇 */
function witchHat(K, x, y, z, r, h, o) {
  const { tone, seg = 40, eyes = 0, flag, tip } = o || {}, T = KEEP_TONE, R = t => r * ((1 - t) * 0.82 + 0.18 * (1 - t) ** 5), n = Math.max(7, Math.round(h / 1.3)), p = [[0, y - 0.14], [r, y - 0.14], [r + 0.04, y]], S = (g, c) => K.S(g, c, x, 0, z);
  for (let k = 1; k <= n; k++) p.push([R(k / n) * (k < n ? 1 : 0), y + h * k / n]); S(roundSkin(lathe(p, seg), SK.slate, 0), tone || T.slate);
  for (const t of [0.42, 0.72]) { const q = R(t), l = R(t + 0.3 / h); S(as(SK.plaster, lathe([[q - 0.02, y + h * t], [q + 0.05, y + h * t + 0.04], [l + 0.05, y + h * t + 0.26], [l - 0.02, y + h * t + 0.3]], seg)), T.lead); } S(as(SK.plaster, lathe([[R(0.9) + 0.05, y + h * 0.9], [0.03, y + h * 1.005]], 16)), T.lead);
  spireTip(K, x, y + h - 0.3, z, tip || clamp(r / 5, 0.5, 1.3), flag);
  around(eyes, a => { const u = h * 0.17, q = R(0.17) - 0.1, w = clamp(r * 0.22, 0.7, 1.4), k = turnKit(K, x + Math.sin(a + 0.4) * q, y + u, z + Math.cos(a + 0.4) * q, a + 0.4); k.S(as(SK.plaster, plate([[-w / 2, -0.5], [w / 2, -0.5], [w / 2, w * 1.2], [0, w * 1.9], [-w / 2, w * 1.2]], [], w * 1.7)), T.light, 0, 0, -w * 0.45); for (const e of [-1, 1]) k.S(as(SK.slate, Bx(w * 0.98, 0.1, w * 2)), tone || T.slate, e * w * 0.29, w * 1.6, -w * 0.5, 0, 0, -e * 0.95); k.W(pane(lancet(w * 0.56, w * 1.2)), 0, 0, 0.1, w * 0.41); });
}
/* 陡屋頂：屋脊沿著 x。hw 是半寬（含屋簷），y 是屋簷的高度 */
function steepRoof(K, len, hw, rise, y, tone, crest) {
  const T = KEEP_TONE, a = Math.atan2(rise, hw), s = Math.hypot(rise, hw); for (const e of [-1, 1]) { K.S(as(SK.slate, Bx(len, 0.3, s + 0.1)), tone, 0, y + rise / 2, e * hw / 2, e * a); K.S(as(SK.plaster, RB(len, 0.26, 0.34, 0.05)), T.lead, 0, y - 0.05, e * (hw + 0.1)); }
  K.S(as(SK.plaster, RB(len, 0.34, 0.62, 0.08)), T.lead, 0, y + rise + 0.14, 0); if (crest === false) return; const n = Math.round(len / 1.1); for (let i = 0; i < n; i++) K.D(as(SK.iron, lathe([[0.05, 0], [0.04, 0.3], [0.13, 0.46], [0.04, 0.62], [0, 0.9]], 6)), T.lead, (i + 0.5 - n / 2) * len / n, y + rise + 0.28, 0);
}
/* 老虎窗：小小的石造山牆立在斜屋頂上 */
function gauble(K, x, y, z, w, h, slope, tone) {
  const T = KEEP_TONE, l = (h + w * 1.05) / slope + 0.3; K.S(as(SK.ashlar, plate([[-w / 2, -0.8], [w / 2, -0.8], [w / 2, h], [0, h + w], [-w / 2, h]], [shifted(lancet(w * 0.54, h * 0.92), 0, 0.25)], 0.3)), T.light, x, y, z); K.S(as(SK.ashlar, Bx(w - 0.1, h + 0.7, l)), T.wall, x, y + h / 2 - 0.4, z - l / 2 - 0.2);
  keepWindow(K, { x, y: y + 0.25, w: w * 0.54, h: h * 0.92, out: z - 0.05 }); const a = Math.atan2(w, w / 2), s = Math.hypot(w, w / 2) + 0.4; for (const e of [-1, 1]) K.S(as(SK.slate, Bx(s, 0.14, l + 0.6)), tone, x + e * w / 4, y + h + w * 0.5 + 0.04, z - l / 2 + 0.18, 0, 0, -e * a); K.S(as(SK.iron, lathe([[0.1, 0], [0.05, 0.3], [0.12, 0.46], [0, 1.1]], 10)), T.gold, x, y + h + w + 0.05, z + 0.1);
}
/* 階梯形的山牆，一階階往上收。K 已轉到那一面，w 是半寬 */
function crowGable(K, w, rise, eave, holes) {
  const T = KEEP_TONE, n = Math.max(5, Math.round(rise / 1.7)), o = [[-w - 0.3, eave - 0.6]], s = (w + 0.3) / n, h = rise / n; for (let i = 0; i < n; i++) o.push([-w - 0.3 + i * s, eave + 0.8 + i * h], [-w - 0.3 + (i + 1) * s, eave + 0.8 + i * h]); const right = o.map(([x, y]) => [-x, y]).reverse().slice(1);
  K.S(as(SK.ashlar, plate([...o, ...right], holes.map(q => shifted(lancet(q.w, q.h), q.x, q.y)), 0.95)), T.light, 0, 0, -0.3); for (const q of holes) keepWindow(K, Object.assign({}, q, { out: -0.05 }));
  for (let i = 0; i < n; i++) for (const e of i === n - 1 ? [0] : [-1, 1]) K.S(as(SK.plaster, RB((e ? s : s * 2) + 0.26, 0.24, 1.3, 0.05)), T.band, e * (w + 0.3 - (i + 0.5) * s), eave + 0.9 + i * h, -0.3); pinnacle(K, 0, eave + 0.9 + (n - 1) * h, -0.3, 0.7); for (const e of [-1, 1]) pinnacle(K, e * (w - 0.1), eave + 1, -0.2, 1);
}
/* 小尖塔：扶壁和山牆的頂端 */
function pinnacle(K, x, y, z, s) { const T = KEEP_TONE; K.S(as(SK.plaster, RB(0.8 * s, 1.5 * s, 0.8 * s, 0.05)), T.light, x, y + 0.7 * s, z); K.S(as(SK.plaster, RB(1.02 * s, 0.18 * s, 1.02 * s, 0.04)), T.band, x, y + 1.5 * s, z); K.S(as(SK.plaster, lathe([[0.44, 0], [0.3, 0.9], [0.13, 2.1], [0.1, 2.15], [0.2, 2.35], [0.06, 2.55], [0, 2.8]].map(p => [p[0] * s * 1.2, p[1] * s]), 4).rotateY(Math.PI / 4)), T.band, x, y + 1.58 * s, z); }
function chimney(K, x, y, z, h) { const T = KEEP_TONE; K.S(as(SK.ashlar, RB(1.7, h, 1.15, 0.05)), T.wall, x, y + h / 2, z); for (const [q, w] of [[h - 1.1, 0.24], [h, 0.36]]) K.S(as(SK.plaster, RB(1.7 + w, 0.26, 1.15 + w, 0.05)), T.band, x, y + q, z); for (const e of [-0.45, 0.45]) K.S(as(SK.tile, Cy(0.2, 0.25, 1.0, 10)), 0x7a4a38, x + e, y + h + 0.6, z); }

/* ---------- 塔 ---------- */
/* 圓塔。o：{r 半徑, foot 塔腳, top 走道的高度, cap 尖頂高（0 是開放的雉堞）, hat 尖頂直接蓋住走道, dh 走道上那一截小塔的高度, rows 每層窗的高度, face 窗朝哪些角度, w、h、slit, bands, tone, col, flag, eyes} */
function roundTower(K, x, z, o) {
  const { r, foot, top, cap = 0, rows = [], face = [], seg = 40 } = o, T = KEEP_TONE, col = o.col || T.wall, q = r + 0.95, S = (g, c, k) => K.S(k === undefined ? g : as(k, g), c, x, 0, z), deep = foot < -1, polar = (a, d) => turnKit(K, x + Math.sin(a) * d, 0, z + Math.cos(a) * d, a), n = Math.round(r * 5);
  S(roundSkin(lathe([...(deep ? [[r + 3, foot], [r + 0.7, -1.6], [r + 0.5, 0.5], [r, 1.0]] : [[r, foot]]), [r, top - 0.2]], seg), SK.ashlar, r), col); for (const y of o.bands || []) S(lathe([[r, y - 0.24], [r + 0.2, y - 0.14], [r + 0.2, y + 0.1], [r, y + 0.24]], seg), T.band, SK.plaster);
  /* 托石、小拱與挑出來的走道 */
  { const w = Math.PI * 2 * (q - 0.1) / n; around(n, a => { polar(a, r - 0.06).S(as(SK.plaster, sidePlate([[0, 0], [0, -1.75], [0.26, -1.7], [0.32, -1.2], [0.62, -1.1], [0.68, -0.6], [0.95, -0.5], [0.95, 0]], [], 0.4)), T.band, 0, top - 0.3, 0); polar(a + Math.PI / n, q - 0.2).S(as(SK.ashlar, plate([[-w / 2, 0], [-w / 2, -1], [-w / 2 + 0.2, -1], ...arcPts(w / 2 - 0.2, -Math.PI / 2, Math.PI / 2, 6, 0, -0.85), [w / 2 - 0.2, -1], [w / 2, -1], [w / 2, 0]], [], 0.38)), col, 0, top, 0); }); }
  S(lathe([[r, top - 0.2], [q, top - 0.14], [q + 0.14, top - 0.02], [q + 0.14, top + 0.2], [q, top + 0.26]], seg), T.band, SK.plaster);
  if (o.hat) { /* 尖頂直接蓋住走道，矮牆上開一圈小窗 */
    S(roundSkin(lathe([[q, top + 0.2], [q, top + 2.3], [q + 0.24, top + 2.45], [q + 0.24, top + 2.7]], seg), SK.ashlar, r), col); around(Math.round(r * 2.2), a => polar(a, q + 0.02).W(pane(lancet(0.5, 1.15)), 0, 0, top + 0.75, 0)); witchHat(K, x, top + 2.75, z, q + 0.75, cap, o); }
  else {
    S(roundSkin(lathe([[q, top + 0.2], [q, top + 1.15], [q - 0.5, top + 1.15], [q - 0.5, top + 0.1], [0, top + 0.12]], seg), SK.ashlar, r), col); around(Math.round(r * 2.7), (a, i) => { const k = polar(a, q - 0.26); k.S(as(SK.ashlar, RB(1.25, 1.2, 0.54, 0.04)), col, 0, top + 1.72, 0); k.S(as(SK.plaster, RB(1.44, 0.2, 0.8, 0.05)), T.band, 0, top + 2.4, 0); if (i % 2) k.D(as(SK.paint, Bx(0.13, 0.7, 0.04)), T.dark, 0, top + 1.72, 0.28); });
    if (cap) { const u = r - 0.7, dh = o.dh || 3.6, e = top + dh; S(roundSkin(lathe([[u, top], [u, e - 0.4], [u + 0.3, e - 0.15], [u + 0.3, e + 0.1]], seg), SK.ashlar, r), col); around(8, a => { const k = polar(a + 0.2, u); k.W(pane(lancet(0.6, 1.5)), 0, 0, e - 2.2, 0.03); k.D(as(SK.plaster, plate(lancet(0.95, 1.8), [shifted(lancet(0.6, 1.5), 0, 0.12)], 0.14)), T.band, 0, e - 2.32, 0.03); }); witchHat(K, x, e + 0.12, z, u + 0.85, cap, o); }
  }
  for (const y of rows) for (const a of face) { const k = polar(a, r); if (o.slit) arrowSlit(k, 0, y, 0.03); else keepWindow(k, { x: 0, y, w: o.w || 1.1, h: o.h || 2.8, out: 0.06, kind: o.kind }); }
}
/* 掛在牆角的小圓塔：下面收成一個尖托。y 是地板的高度，h 是牆高 */
function bartizan(K, x, z, r, y, h, cap, o) {
  const T = KEEP_TONE, S = (g, c, k) => K.S(k === undefined ? g : as(k, g), c, x, 0, z), { col = T.light, face = [] } = o || {};
  S(lathe([[0.1, y - r * 2.5], [r * 0.3, y - r * 2.2], [r * 0.34, y - r * 1.7], [r * 0.62, y - r * 1.4], [r * 0.66, y - r * 0.9], [r * 0.95, y - r * 0.55], [r + 0.14, y - 0.25], [r + 0.14, y], [r, y + 0.12]], 28), T.band, SK.plaster); S(roundSkin(lathe([[r, y], [r, y + h - 0.5], [r + 0.26, y + h - 0.2], [r + 0.26, y + h]], 28), SK.ashlar, r), col);
  for (const a of face) for (let q = y + 0.8; q < y + h - 2; q += 3.4) keepWindow(turnKit(K, x + Math.sin(a) * r, 0, z + Math.cos(a) * r, a), { x: 0, y: q, w: Math.min(0.8, r * 0.5), h: 1.9, out: 0.06 }); witchHat(K, x, y + h, z, r + 0.6, cap, Object.assign({ seg: 28 }, o));
}
/* 方塔。b 是半寬；rows 每層的窗 {y, w, h, kind, n 一面幾扇}；back 是不開窗的那一面。塔頂是托石和雉堞 */
function squareTower(K, x, z, o) {
  const { b, foot, top, rows, bands = [], col = KEEP_TONE.light, pier = 1.5 } = o, T = KEEP_TONE;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, k = turnKit(K, x + Math.sin(a) * b, 0, z + Math.cos(a) * b, a), wins = (o.skip || []).includes(i) ? [] : rows.flatMap(q => range(0, q.n || 1, 1).slice(1).map((_, j) => Object.assign({}, q, { x: (j + 0.5 - (q.n || 1) / 2) * (q.gap || 3.6) }))).filter(q => !(o.hide && o.hide(i, q)));
    k.S(as(SK.ashlar, plate(boxPts(-b, foot, b, top), wins.map(q => shifted(lancet(q.w, q.h), q.x, q.y)), 0.6)), col, 0, 0, -0.3); for (const q of wins) keepWindow(k, q); for (const y of bands) k.S(as(SK.plaster, RB(b * 2 + 0.5, 0.36, 0.5, 0.05)), T.band, 0, y, 0.1);
    /* 牆角的扶壁，一級級往上收 */
    if (pier) for (const e of [-1, 1]) k.S(as(SK.ashlar, sidePlate([[-0.2, foot], [pier + 0.5, foot], [pier + 0.3, lerp(foot, top, 0.24)], [pier - 0.1, lerp(foot, top, 0.26)], [pier - 0.2, lerp(foot, top, 0.55)], [pier - 0.65, lerp(foot, top, 0.57)], [pier - 0.7, top - 3.4], [-0.2, top - 2.2]], [], 2.8)), T.wall, e * (b - 0.6), 0, 0);
    machicoulis(k, b * 2 + 1.0, top, 1, col); crenels(k, b * 2 + 1.9, top, 0.95, col);
  }
  K.S(as(SK.flag, Bx(b * 2 + 1.6, 0.3, b * 2 + 1.6)), T.base, x, top - 0.1, z);
}

/* ---------- 樓房與城牆 ---------- */
/* 長方形的樓房，屋脊沿著 x。o：{w, d, y0 地面, y1 屋簷, foot 牆腳, rise, bay 每一間的寬, rows: [{y, w, h, kind}], dorm 前後各幾扇老虎窗, bands, tone, chim, skip(x, y, side, 是不是扶壁)} */
function keepHall(K, o) {
  const { w, d, y0, y1, rise, rows, bay = 4.6, dorm = 0, foot = y0 - 1, col = KEEP_TONE.light } = o, T = KEEP_TONE, skip = o.skip || (() => false), hw = d / 2, H = y1 - y0, tone = o.tone || T.slate;
  const side = (X, Z, ry, len, id) => {
    const k = turnKit(K, X, 0, Z, ry), n = Math.max(1, Math.floor((len - 1.6) / bay)), holes = []; for (const q of rows) for (let i = 0; i < n; i++) { const x = (i + 0.5 - n / 2) * bay; if (!skip(x, q.y, id)) holes.push(Object.assign({}, q, { x })); }
    k.S(as(SK.ashlar, plate(boxPts(-len / 2, foot, len / 2, y1), holes.map(q => shifted(lancet(q.w, q.h), q.x, q.y)), 0.6)), col, 0, 0, -0.3); for (const q of holes) keepWindow(k, q); for (const y of o.bands || []) k.S(as(SK.plaster, RB(len + 0.4, 0.34, 0.36, 0.05)), T.band, 0, y, 0.1);
    k.S(as(SK.ashlar, sidePlate([[0, foot], [0.7, foot], [0.55, y0 + 1.6], [0, y0 + 2]], [], len + 0.8)), T.base);
    for (let i = 0; i <= n; i++) { const x = (i - n / 2) * bay; if (skip(x, y0 + 2, id, true)) continue; k.S(as(SK.ashlar, sidePlate([[0, foot], [1.5, foot], [1.35, y0 + H * 0.34], [0.95, y0 + H * 0.38], [0.86, y0 + H * 0.70], [0.5, y0 + H * 0.74], [0.46, y1 - 2.2], [0, y1 - 1.5]], [], 0.95)), T.wall, x); }
    if (id < 2) { machicoulis(k, len, y1 - 0.2, 0.62, col); k.S(as(SK.plaster, RB(len + 0.6, 0.4, 0.95, 0.06)), T.band, 0, y1, 0.3); }
    return k;
  };
  const f = [side(0, hw, 0, w, 0), side(0, -hw, Math.PI, w, 1)], e = [side(w / 2, 0, Math.PI / 2, d, 2), side(-w / 2, 0, -Math.PI / 2, d, 3)], low = Math.min(1.1, hw * 0.2);
  for (const k of e) crowGable(k, hw, rise, y1, [{ x: -hw * 0.36, y: y1 + 1.6, w: low, h: 2.9 }, { x: hw * 0.36, y: y1 + 1.6, w: low, h: 2.9 }, { x: 0, y: y1 + rise * 0.45, w: low, h: 2.7 }]);
  steepRoof(K, w - 1.1, hw + 0.55, rise, y1 + 0.1, tone); const slope = rise / (hw + 0.55);
  for (const k of f) for (let i = 0; i < dorm; i++) { const x = (i + 0.5 - dorm / 2) * w / (dorm + 0.3); if (!skip(x, y1 + 1, k === f[0] ? 0 : 1)) { gauble(k, x, y1 + 0.2 + 1.5 * slope, -1.0, 2.0, 2.6, slope, tone); if (dorm > 4 && i % 2) gauble(k, x - w / (dorm + 0.3), y1 + 0.2 + (hw * 0.62) * slope, -hw * 0.62 + 0.5, 1.2, 1.5, slope, tone); } }
  for (const [x, z] of o.chim || []) chimney(K, x, y1 + rise - Math.abs(z) * slope - 1.5, z, 6.5 + Math.abs(z) * slope); return f;
}
/* 一段城牆。K 已轉到牆面：z=0 是牆的中線，外側是 +z；len 是長度，H 是走道的高度，low 是牆腳 */
function curtain(K, len, H, low) {
  const T = KEEP_TONE, S = (k, g, c, ...a) => K.S(as(k, g), c, ...a); S(SK.ashlar, sidePlate([[1.3, H - 0.1], [1.3, 1.0], [1.8, 0.5], [5, low], [-1.3, low], [-1.3, H - 0.1]], [], len), T.wall); S(SK.flag, Bx(len, 0.14, 3.5), T.band, 0, H - 0.02, 0.4); S(SK.ashlar, Bx(len, 1.0, 0.4), T.wall, 0, H + 0.45, -1.1);
  const f = turnKit(K, 0, 0, 1.3, 0); machicoulis(f, len, H, 1); crenels(f, len, H, 0.95); S(SK.plaster, RB(len, 0.34, 0.5, 0.05), T.band, 0, 1.0, 1.42);
  for (let y = 3.2; y < H - 2.4; y += 5) for (let x = -len / 2 + 4; x < len / 2 - 3; x += 7) arrowSlit(f, x, y, 0.02); const n = Math.round(len / 9); for (let i = 1; i < n; i++) S(SK.ashlar, sidePlate([[1.1, H * 0.72], [1.9, H * 0.6], [2.5, 1.0], [6, low], [1.1, low]], [], 2.0), T.base, (i - n / 2) * len / n);
}
/* 擋土牆：一排深深的盲拱和扶壁撐著上面的庭院。K 的 z=0 是牆面，a、b 是左右，y0、y1 是上下 */
function retaining(K, a, b, y0, y1) {
  const T = KEEP_TONE, len = b - a, n = Math.max(1, Math.round(len / 6.4)), w = len / n, h = y1 - y0, mid = (a + b) / 2, arch = lancet(w * 0.62, h * 0.8);
  K.S(as(SK.ashlar, plate(boxPts(-len / 2, y0, len / 2, y1), range(0, n, 1).slice(1).map((_, i) => shifted(arch, (i + 0.5 - n / 2) * w, y0 + 0.1)), 1.3)), T.wall, mid, 0, -0.65); K.S(as(SK.ashlar, Bx(len, h, 0.5)), new THREE.Color(T.base).multiplyScalar(0.72), mid, (y0 + y1) / 2, -1.4);
  for (let i = 0; i < n; i++) K.S(as(SK.plaster, plate(shifted(lancet(w * 0.62 + 0.8, h * 0.8 + 0.5), 0, 0), [shifted(arch, 0, 0.02)], 0.3)), T.band, a + (i + 0.5) * w, y0 + 0.08, 0.05); for (let i = 0; i <= n; i++) K.S(as(SK.ashlar, sidePlate([[-0.2, y0], [2.4, y0], [2.1, y0 + h * 0.4], [1.5, y0 + h * 0.46], [1.3, y0 + h * 0.78], [0, y1 - 0.5]], [], 1.5)), T.wall, a + i * w);
  K.S(as(SK.plaster, RB(len, 0.4, 0.9, 0.06)), T.band, mid, y1 - 0.1, 0.1);
}
/* 石階：從 z0 的 y0 高度往 -z 方向爬到 y1，每一級 0.3 公尺高 */
function stairs(K, x, w, y0, y1, z0, run) {
  const T = KEEP_TONE, n = Math.round((y1 - y0) / 0.3), d = run / n; for (let i = 0; i < n; i++) K.S(as(SK.flag, Bx(w, (i + 1) * (y1 - y0) / n + 0.6, d + 0.02)), 0xb3aa97, x, y0 - 0.6 + ((i + 1) * (y1 - y0) / n + 0.6) / 2, z0 - (i + 0.5) * d);
  for (const s of [-1, 1]) { K.S(as(SK.ashlar, sidePlate([[0, y0 - 0.6], [1.2, y0 - 0.6], [1.2, y0 + 1.1], [0, y0 + 1.1], [-run, y1 + 1.1], [-run, y0 - 0.6]], [], 0.8)), T.wall, x + s * (w / 2 + 0.4), 0, z0); K.S(as(SK.plaster, sidePlate([[1.3, y0 + 1.1], [1.3, y0 + 1.34], [0, y0 + 1.34], [-run, y1 + 1.34], [-run, y1 + 1.1], [0, y0 + 1.1]], [], 1.1)), T.band, x + s * (w / 2 + 0.4), 0, z0); }
}
/* 木骨架的民房：石砌的一樓，樓上一層層往外挑。o：{w, d, floors, wall, roof} */
function timberHouse(K, x, z, ry, o) {
  const T = KEEP_TONE, { w, d, floors = 2, wall = 0xd9cdb4, roof = 0x7a4b3a } = o, k = turnKit(K, x, 0, z, ry), oak = 0x4a3325, P = (g, c, ...a) => k.S(as(SK.wood, g), c, ...a); k.S(as(SK.ashlar, Bx(w, 3.6, d)), T.base, 0, 1.8, 0);
  let W = w, D = d, y = 3.6; for (let f = 1; f < floors; f++, y += 3.1) {
    W += 0.8; D += 0.8; k.S(as(SK.plaster, Bx(W, 3.1, D)), wall, 0, y + 1.55, 0);
    for (const [a, len, off] of [[0, W, D / 2], [Math.PI, W, D / 2], [Math.PI / 2, D, W / 2], [-Math.PI / 2, D, W / 2]]) {
      const q = turnKit(k, Math.sin(a) * off, 0, Math.cos(a) * off, a), n = Math.max(3, Math.round(len / 1.7)), F = (g, ...b) => q.S(as(SK.wood, g), oak, ...b); for (const Y of [0.08, 1.2, 2.95]) F(RB(len + 0.16, 0.24, 0.18, 0.02), 0, y + Y, 0.04); for (let i = 0; i <= n; i++) { F(RB(0.24, 3.0, 0.16, 0.02), (i / n - 0.5) * (len - 0.2), y + 1.5, 0.03); if (f === 1) F(Bx(0.2, 0.5, 0.5), (i / n - 0.5) * (len - 0.2), y - 0.15, -0.1, 0.6); }
      for (let i = 0; i < n; i++) { const X = ((i + 0.5) / n - 0.5) * (len - 0.2); if ((i + f) % 2) { q.W(Bx(0.9, 1.25, 0.05), 0, X, y + 2.05, 0.06); for (const s of [-0.5, 0.5]) F(Bx(0.1, 1.35, 0.12), X + s, y + 2.05, 0.07); F(Bx(0.05, 1.25, 0.08), X, y + 2.05, 0.08); } else for (const s of i % 4 ? [-1, 1] : [1]) F(Bx(0.17, 2.0, 0.12), X, y + 2.05, 0.03, 0, 0, s * 0.66); }
      if (f === 1) for (let i = 0; i < n; i += 2) q.W(pane(openingPts(0.9, 1.5, 0.45)), 0, ((i + 0.5) / n - 0.5) * len, 1.0, -0.38);
    } }
  const R = (W / 2 + 0.55) / 0.866; roofOn(skinOf(k.S, { [wall]: SK.plaster }), 'z', R, D + 1.4, W * 0.62 / (1.5 * R), roof, 0, y + 0.05, 0, wall, 0.5); P(RB(1.5, 2.5, 0.2, 0.03), 0x6b4629, 0, 1.25, d / 2 + 0.03); k.S(as(SK.brick, RB(1.0, 4.4, 1.0, 0.04)), 0x86685a, W * 0.2, y + W * 0.5, -D * 0.2); k.S(as(SK.plaster, RB(1.25, 0.2, 1.25, 0.04)), T.band, W * 0.2, y + W * 0.5 + 2.2, -D * 0.2);
}
/* 有燈罩的鐵柱燈 */
function courtLamp(K, x, y, z) { const T = KEEP_TONE; K.D(as(SK.iron, lathe([[0.2, 0], [0.2, 0.08], [0.06, 0.16], [0.05, 1.9], [0.2, 2.0], [0.22, 2.06], [0, 2.06]], 12)), T.iron, x, y, z); K.L(lathe([[0, 0], [0.15, 0.02], [0.24, 0.5], [0, 0.52]], 6), 0, x, y + 2.06, z); K.D(as(SK.iron, lathe([[0.3, 0], [0.1, 0.24], [0.04, 0.4], [0, 0.5]], 6)), T.iron, x, y + 2.57, z); }
