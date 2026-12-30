/* 石造建築共用的零件：退進牆裡的門窗、拱圈、有開口的牆和鑄鐵長椅。車站、街屋、教堂都用這一套 */
'use strict';

const IRON = 0x24343c, STONE = 0xb9ad98;
/* 在既有座標系裡再轉一個面：用「正面朝 +z」的方式描述每一面牆 */
function turned(F, X, Y, Z, ry) {
  const e = new THREE.Euler(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  return (g, c, x, y, z, a, b, d) => {
    const k = g.userData.skin; if (k && OWN_GRAIN.has(k) && !g.attributes.surf) bakeSkin(g, k);
    g.applyMatrix4(m.compose(p.set(x || 0, y || 0, z || 0), q.setFromEuler(e.set(a || 0, b || 0, d || 0)), one));
    return F(g, c, X, Y, Z, 0, ry, 0);
  };
}

/* ---------- 門窗 ---------- */
/* 開口的輪廓，原點在底邊中點；rise 是拱高，0 是平頂 */
function openingPts(w, h, rise, inset) {
  inset = inset || 0; const a = w / 2 - inset, b = inset, t = h - inset, o = [[-a, b], [a, b]];
  if (!rise) return o.concat([[a, t], [-a, t]]);
  const r = rise * a / (w / 2), y0 = t - r, R = (r * r + a * a) / (2 * r), cy = t - R, a0 = Math.asin(Math.min(1, a / R)) * (r > a ? -1 : 1), top = r > a - 1e-6 ? Math.PI / 2 : a0;
  for (let i = 0; i <= 10; i++) { const u = top - 2 * top * i / 10; o.push([Math.sin(u) * R, cy + Math.cos(u) * R]); }
  o[2][1] = Math.max(o[2][1], y0); return o;
}
const shifted = (pts, x, y) => pts.map(p => [p[0] + x, p[1] + y]);
function pane(pts) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); return new THREE.ShapeGeometry(s); }
/* 推拉窗：外框、上下兩扇、窗櫺、窗台、楣石。o = {x, y, w, h, rise, cols, rows} */
function sash(G, W, o, trim, dress, stone) {
  const { x, y, w, h, rise = 0, cols = 2, rows = 4 } = o, P = (g, c, a, b, d) => G(as(SK.paint, g), c, x + a, y + b, d);
  P(plate(openingPts(w, h, rise), [openingPts(w, h, rise, 0.075)], 0.10), trim, 0, 0, -0.17);
  P(plate(openingPts(w, h, rise, 0.075), [openingPts(w, h, rise, 0.125)], 0.05), trim, 0, 0, -0.205);
  W(pane(openingPts(w, h, rise, 0.1)), 0, x, y, -0.215);
  for (let i = 1; i < cols; i++) P(Bx(0.032, h - 0.2, 0.036), trim, -w / 2 + i * w / cols, h / 2, -0.205);
  for (let i = 1; i < rows; i++) P(Bx(w - 0.2, i * 2 === rows ? 0.062 : 0.032, i * 2 === rows ? 0.055 : 0.036), trim, 0, (h - rise) * i / rows + (rise ? 0.02 : 0), -0.2);
  G(as(SK.plaster, RB(w + 0.34, 0.13, 0.32, 0.025)), dress, x, y - 0.055, 0.0);
  for (const s of [-1, 1]) G(as(SK.plaster, RB(0.13, 0.16, 0.16, 0.02)), dress, x + s * (w / 2 + 0.05), y - 0.19, 0.05);
  if (rise) archStones(G, x, y, w, h, rise, dress);
  else if (stone) { G(as(SK.plaster, RB(w + 0.44, 0.28, 0.12, 0.02)), dress, x, y + h + 0.14, 0.02); G(as(SK.plaster, RB(0.24, 0.36, 0.17, 0.025)), dress, x, y + h + 0.16, 0.03); }
  else { P(Bx(w + 0.26, 0.15, 0.09), trim, 0, h + 0.07, 0.04); P(Bx(w + 0.36, 0.05, 0.16), trim, 0, h + 0.17, 0.06); for (const s of [-1, 1]) P(Bx(0.12, h, 0.07), trim, s * (w / 2 + 0.06), h / 2, 0.035); }
}
/* 拱圈：一塊塊楔形石，中間是拱心石 */
function archStones(G, x, y, w, h, rise, col) {
  const a = w / 2, R = (rise * rise + a * a) / (2 * rise), cy = y + h - R, half = rise > a - 1e-6 ? Math.PI / 2 : Math.asin(a / R), n = Math.max(5, Math.round(half * 2 * R / 0.27) | 1);
  for (let i = 0; i < n; i++) {
    const u0 = -half + 2 * half * i / n + 0.008, u1 = -half + 2 * half * (i + 1) / n - 0.008, key = i === (n - 1) / 2, r1 = R + (key ? 0.36 : 0.26);
    G(as(SK.plaster, plate([[Math.sin(u0) * R, Math.cos(u0) * R], [Math.sin(u0) * r1, Math.cos(u0) * r1], [Math.sin(u1) * r1, Math.cos(u1) * r1], [Math.sin(u1) * R, Math.cos(u1) * R]].reverse(), [], key ? 0.16 : 0.10)), new THREE.Color(col).multiplyScalar(0.88 + ((i * 7) % 5) * 0.045), x, cy, 0.01);
  }
}
/* 有開口的一面牆，厚 0.34 公尺，窗戶是真的退進去的 */
function wallWith(G, W, w, y0, y1, holes, col, k) {
  G(as(k, plate([[-w / 2, y0], [w / 2, y0], [w / 2, y1], [-w / 2, y1]], holes.map(o => shifted(openingPts(o.w, o.h, o.rise || 0), o.x, o.y)), 0.34)), col, 0, 0, -0.17);
}
/* 對開的鑲板門，上方有扇形氣窗 */
function doubleDoor(G, W, o, trim, leaf, dress) {
  const { x, y, w, h, rise = 0 } = o, fan = rise ? rise + 0.12 : 0.55, dh = h - fan - 0.08, P = (g, c, a, b, d) => G(as(SK.paint, g), c, x + a, y + b, d);
  P(plate(openingPts(w, h, rise), [openingPts(w, h, rise, 0.09)], 0.12), trim, 0, 0, -0.16);
  P(Bx(w - 0.16, 0.1, 0.12), trim, 0, dh + 0.04, -0.16);
  W(pane(openingPts(w - 0.14, fan, rise ? rise * 0.92 : 0)), 0, x, y + dh + 0.07, -0.22);
  for (let i = 1; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 6; if (rise) P(Bx(0.03, fan * 0.95, 0.035), trim, Math.sin(a) * fan * 0.47, dh + 0.08 + Math.cos(a) * fan * 0.47, -0.2); }
  for (const s of [-1, 1]) {
    const lw = w / 2 - 0.1, cx = s * (lw / 2 + 0.008);
    P(plate(openingPts(lw, dh, 0), [shifted(openingPts(lw - 0.26, dh * 0.42, 0), 0, dh * 0.5)], 0.06), leaf, cx, 0, -0.2);
    W(pane(openingPts(lw - 0.24, dh * 0.44, 0)), 0, x + cx, y + dh * 0.49, -0.21); P(Bx(0.028, dh * 0.42, 0.03), leaf, cx, dh * 0.71, -0.19); P(Bx(lw - 0.26, 0.028, 0.03), leaf, cx, dh * 0.71, -0.19);
    P(RB(lw - 0.26, dh * 0.32, 0.05, 0.02), leaf, cx, dh * 0.26, -0.175); P(RB(lw - 0.38, dh * 0.24, 0.05, 0.02), leaf, cx, dh * 0.26, -0.155);
    G(as(SK.iron, tube([[x + s * 0.09, y + 0.92, -0.17], [x + s * 0.09, y + 0.95, -0.11], [x + s * 0.09, y + 1.25, -0.11], [x + s * 0.09, y + 1.28, -0.17]], 0.014, 6)), 0xb98f3c);
  }
  G(as(SK.stone, RB(w + 0.3, 0.09, 0.5, 0.02)), STONE, x, y - 0.03, 0.02); if (rise) archStones(G, x, y, w, h, rise, dress);
}
/* ---------- 長椅 ---------- */
function benchHQ(F) {
  for (let i = 0; i < 6; i++) F(as(SK.wood, RB(0.066, 0.03, 1.9, 0.01)), 0x8a5a36, -0.2 + i * 0.077, 0.455 + (i === 5 ? -0.012 : 0), 0);
  for (let i = 0; i < 5; i++) F(as(SK.wood, RB(0.028, 0.072, 1.9, 0.01)), 0x8a5a36, -0.245 - i * 0.022, 0.57 + i * 0.092, 0, 0, 0, 0.2);
  for (const z of [-0.78, 0, 0.78]) { const I = g => F(as(SK.iron, g), IRON, 0, 0, z); I(tube([[0.24, 0, 0], [0.18, 0.13, 0], [0.24, 0.3, 0], [0.22, 0.43, 0], [-0.2, 0.43, 0], [-0.27, 0.6, 0], [-0.36, 1.0, 0]], 0.022, 8)); I(tube([[-0.28, 0, 0], [-0.17, 0.16, 0], [-0.24, 0.3, 0], [-0.2, 0.43, 0]], 0.022, 8)); if (z) { I(tube([[-0.29, 0.7, 0], [0.02, 0.7, 0], [0.24, 0.68, 0], [0.27, 0.6, 0], [0.2, 0.56, 0], [0.21, 0.44, 0]], 0.018, 8)); I(new THREE.TorusGeometry(0.07, 0.012, 6, 14).translate(0.04, 0.27, 0)); } }
}
