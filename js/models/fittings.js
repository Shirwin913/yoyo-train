/* 房子上的小東西：落水管、天窗、天線、壁燈、門牌、百葉窗、常春藤、後院的小披屋。
   座標與房屋模型相同：正面朝 +z，地面在 y=0。只放進近景的模型 */
'use strict';

/* 落水管：沿著牆面往下，頂端用彎管接到簷溝，每隔一段有管箍。out 是離牆的距離 */
function downpipe(G, x, top, out, reach, col) {
  const c = col || 0x4c5250, z = out + 0.055, S = (g, ...a) => G(as(SK.iron, g), c, ...a);
  S(limb([x, 0.24, z], [x, top - 0.42, z], 0.045, 0.045, 10));
  S(tube([[x, top - 0.44, z], [x, top - 0.28, z], [x, top - 0.12, z + reach * 0.75], [x, top, z + reach]], 0.043, 8, false, 12));
  S(tube([[x, 0.27, z], [x, 0.16, z + 0.01], [x, 0.08, z + 0.13]], 0.047, 8, false, 7));
  S(lathe([[0.05, -0.05], [0.085, 0.0], [0.09, 0.1], [0.07, 0.1]], 12), x, top - 0.5, z);
  for (let y = 0.7; y < top - 0.6; y += 1.75) { S(Cy(0.056, 0.056, 0.05, 10), x, y, z); S(Bx(0.13, 0.03, out < 0.02 ? 0.05 : out), x, y, z - 0.05); }
}
/* 斜屋頂上的天窗；at 是沿斜面往下的比例 */
function skylight(A, W, axis, R, s, eave, side, along, at, w, h) {
  const hw = R * 0.866, H = 1.5 * R * s, a = Math.atan2(H, hw), y = eave + H * (1 - at) + 0.13 * Math.cos(a), o = side * (hw * at + 0.13 * Math.sin(a));
  const put = (F, g, c, up) => { g.translate(0, up, 0).rotateX(side * a); if (axis === 'z') g.rotateY(Math.PI / 2); F(g, c, axis === 'x' ? along : o, y, axis === 'x' ? o : along); };
  put((g, c, ...p) => A(as(SK.iron, g), c, ...p), RB(w + 0.14, 0.12, h + 0.14, 0.02), 0x3b4144, 0);
  put(W, Bx(w, 0.02, h), 0, 0.066);
  put((g, c, ...p) => A(as(SK.iron, g), c, ...p), Bx(0.035, 0.03, h), 0x3b4144, 0.075);
}
/* 煙囪旁的魚骨天線與避雷針 */
function antenna(A, x, y, z, ry) {
  const S = (g, ...a) => A(as(SK.iron, g), 0x7c8080, ...a), c = Math.cos(ry), s = Math.sin(ry);
  S(limb([x, y - 1.1, z], [x, y + 1.35, z], 0.017, 0.013, 6)); S(limb([x - c * 0.55, y + 1.15, z + s * 0.55], [x + c * 0.6, y + 1.15, z - s * 0.6], 0.011, 0.011, 5));
  for (let i = 0; i < 7; i++) { const t = -0.5 + i * 0.17, l = 0.36 - i * 0.028; S(limb([x + c * t - s * l, y + 1.16, z - s * t - c * l], [x + c * t + s * l, y + 1.16, z - s * t + c * l], 0.006, 0.006, 4)); }
}
/* 壁燈：鑄鐵的彎臂與方燈籠 */
function lantern(G, g, x, y, z) {
  const c = 0x1f2624, S = (o, ...a) => G(as(SK.iron, o), c, ...a);
  S(RB(0.09, 0.24, 0.025, 0.008), x, y + 0.12, z + 0.012); S(tube([[x, y + 0.05, z], [x, y + 0.02, z + 0.12], [x, y + 0.13, z + 0.22], [x, y + 0.31, z + 0.22]], 0.011, 6, false, 14));
  S(lathe([[0.115, 0], [0.12, 0.02], [0.03, 0.1], [0.02, 0.13], [0, 0.14]], 4), x, y + 0.26, z + 0.22, 0, Math.PI / 4, 0); S(Bx(0.13, 0.018, 0.13), x, y - 0.02, z + 0.22);
  for (const i of [-1, 1]) for (const k of [-1, 1]) S(Bx(0.012, 0.28, 0.012), x + i * 0.062, y + 0.12, z + 0.22 + k * 0.062);
  g(Bx(0.105, 0.25, 0.105), 0, x, y + 0.12, z + 0.22);
}
/* 店招上方的鵝頸燈 */
function gooseneck(G, x, y, z) {
  G(as(SK.iron, tube([[x, y, z], [x, y + 0.16, z + 0.05], [x, y + 0.2, z + 0.28], [x, y + 0.09, z + 0.40]], 0.011, 6, false, 14)), 0x23292a);
  G(as(SK.iron, lathe([[0.115, 0], [0.105, 0.03], [0.04, 0.085], [0.025, 0.12], [0, 0.13]], 16)), 0x2c4a40, x, y + 0.0, z + 0.42, 0.42);
}
/* 木百葉窗，左右各一片 */
function shutters(G, o, z, col) {
  const w = o.w * 0.46, h = o.h - (o.rise || 0) * 0.4;
  for (const s of [-1, 1]) {
    const x = o.x + s * (o.w / 2 + w / 2 + 0.13), P = (g, ...a) => G(as(SK.paint, g), col, ...a);
    for (const e of [-1, 1]) P(RB(0.065, h, 0.04, 0.008), x + e * (w / 2 - 0.032), o.y + h / 2, z + 0.04);
    for (const v of [0.04, 0.52, 0.96]) P(RB(w - 0.1, 0.075, 0.036, 0.008), x, o.y + h * v, z + 0.04);
    const n = Math.round(h / 0.085); for (let i = 1; i < n; i++) { const v = i / n; if (Math.abs(v - 0.52) < 0.04 || v < 0.07 || v > 0.93) continue; P(Bx(w - 0.12, 0.055, 0.012), x, o.y + h * v, z + 0.038, 0.62); }
    for (const v of [0.14, 0.86]) G(as(SK.iron, Bx(0.17, 0.028, 0.012)), 0x24282a, x - s * (w / 2 - 0.05), o.y + h * v, z + 0.066);
    G(as(SK.iron, Bx(0.03, 0.12, 0.03)), 0x24282a, x + s * (w / 2 + 0.02), o.y - 0.02, z + 0.05);
  }
}
/* 常春藤：從牆腳往上爬的幾條莖，葉子避開窗洞。G 是面向 +z 的牆面 */
function ivy(G, x, w, h, key, n, holes) {
  const r = mulberry32(key), leaf = [[], [], [], []], nor = [[], [], [], []], stem = [];
  const open = (X, Y) => (holes || []).some(o => Math.abs(X - o.x) < o.w / 2 + 0.16 && Y > o.y - 0.16 && Y < o.y + o.h + 0.1);
  const roots = 4 + Math.round(w * 1.6), each = Math.round(n / roots);
  for (let k = 0; k < roots; k++) {
    let X = x + (r() - 0.5) * w * 0.8, Y = 0.05, a = (r() - 0.5) * 0.7; const goal = h * (0.45 + 0.6 * r()), pts = [[X, Y, 0.02]];
    while (Y < goal && pts.length < 60) { a = clamp(a + (r() - 0.5) * 0.9, -1.0, 1.0) * 0.94; const l = 0.12 + 0.1 * r(), u = X + Math.sin(a) * l, v = Y + Math.cos(a) * l; if (open(u, v)) { a = -a + (r() - 0.5) * 2; X += (r() < 0.5 ? -1 : 1) * 0.1; if (open(X, Y + 0.1)) break; Y += 0.04; continue; } X = u; Y = v; pts.push([X, Y, 0.015 + 0.02 * r()]); }
    for (let i = 1; i < pts.length; i += 1) if (!(i % 2)) stem.push([pts[i - 2] || pts[i - 1], pts[i], 0.014 * (1 - i / pts.length) + 0.004]);
    for (let i = 0; i < each; i++) {
      const t = Math.pow(r(), 0.8), p = pts[Math.floor(t * (pts.length - 1))], sp = 0.05 + 0.17 * (1 - t * 0.5) * r(), b = r() * 6.283, cx = p[0] + Math.cos(b) * sp, cy = Math.max(0.03, p[1] + Math.sin(b) * sp); if (open(cx, cy)) continue;
      const u = 0.042 + 0.042 * r(), d = -Math.PI / 2 + (r() - 0.5) * 1.7, c = Math.cos(d) * u, s = Math.sin(d) * u, z = 0.03 + 0.09 * r(), up = 0.35 * r(), side = (r() - 0.5) * 0.7, q = Math.floor(r() * 3.25);
      /* 葉尖朝下，兩側葉瓣沿中脈微微對折 */
      const O = [cx, cy, z], T = [cx + c, cy + s, z + 0.035 * up], A = [cx + c * 0.35 - s * 0.62, cy + s * 0.35 + c * 0.62, z + 0.02], B = [cx + c * 0.35 + s * 0.62, cy + s * 0.35 - c * 0.62, z + 0.02];
      leaf[q].push(...O, ...B, ...T, ...O, ...T, ...A); for (let j = 0; j < 6; j++) nor[q].push(side + (j < 3 ? 0.2 : -0.2), 0.25 + up, 0.85);
    }
  }
  for (const [a, b, t] of stem) G(as(SK.wood, limb(a, b, t, t * 0.8, 4)), 0x5b4a38);
  leaf.forEach((p, i) => { if (!p.length) return; for (let k = 0; k < p.length; k += 9) { const ax = p[k + 3] - p[k], ay = p[k + 4] - p[k + 1], bx = p[k + 6] - p[k], by = p[k + 7] - p[k + 1]; if (ax * by - ay * bx < 0) for (let j = 0; j < 3; j++) { const v = p[k + 3 + j]; p[k + 3 + j] = p[k + 6 + j]; p[k + 6 + j] = v; } } G(as(SK.leaf, rawGeo(p, nor[i])), [0x2f4a24, 0x3e5a2c, 0x567038, 0x7d4a2c][i]); });
}
/* 屋後的小披屋：廚房或洗衣間，單斜屋頂，側面有門 */
function leanTo(A, W, x, z, w, d, wall, wk, roof) {
  const h = 2.35, rise = 0.75, a = Math.atan2(rise, d + 0.3), l = Math.hypot(rise, d + 0.3);
  A(as(wk, Bx(w, h, d)), wall, x, 0.2 + h / 2, z - d / 2); A(as(SK.stone, Bx(w + 0.12, 0.36, d + 0.06)), 0x8a8378, x, 0.12, z - d / 2);
  const tri = (s) => { const p = [[0, 0], [-d, 0], [0, rise * d / (d + 0.3)]]; return (s > 0 ? sidePlate(p, [], 0.12) : sidePlate(p, [], 0.12)); };
  for (const s of [-1, 1]) A(as(wk, tri(s)), wall, x + s * (w / 2 - 0.06), 0.2 + h, z);
  A(as(SK.wood, Bx(w + 0.3, 0.07, l)), 0x4a372a, x, 0.2 + h + rise / 2 + 0.02, z - (d + 0.3) / 2, -a);
  if (!FINE) { A(as(SK.tile, Bx(w + 0.34, 0.1, l + 0.04)), roof, x, 0.2 + h + rise / 2 + 0.09, z - (d + 0.3) / 2, -a); return; }
  const n = 6, m = Math.round((w + 0.34) / 0.3), base = new THREE.Color(roof), r = mulberry32(Math.round(w * 100)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const t = (i + 0.5) / n, k = 0.86 + 0.3 * r(); A(as(SK.tile, Bx((w + 0.34) / m - 0.008, 0.035, l / n + 0.06)), base.clone().multiplyScalar(k), x - (w + 0.34) / 2 + (j + 0.5) * (w + 0.34) / m, 0.2 + h + rise * (1 - t) + 0.105 + r() * 0.008, z - (d + 0.3) * t, -a - 0.05); }
  const B = turned(A, x, 0, z - d, Math.PI), g = turned(W, x, 0, z - d, Math.PI), t = 0xd9d1bf;
  B(as(SK.paint, RB(0.9, 1.0, 0.07, 0.015)), t, w * 0.2, 1.5, 0.01); g(Bx(0.74, 0.84, 0.03), 0, w * 0.2, 1.5, 0.04); B(as(SK.paint, Bx(0.035, 0.84, 0.03)), t, w * 0.2, 1.5, 0.06); B(as(SK.stone, RB(1.05, 0.08, 0.2, 0.02)), 0x9a948a, w * 0.2, 0.97, 0.05);
  B(as(SK.paint, RB(0.92, 2.05, 0.07, 0.012)), t, -w * 0.24, 1.2, 0.0); for (let i = 0; i < 5; i++) B(as(SK.paint, RB(0.15, 1.92, 0.04, 0.006)), 0x4a5a48, -w * 0.24 - 0.32 + i * 0.16, 1.17, 0.045); for (const y of [0.5, 1.75]) B(as(SK.paint, RB(0.76, 0.12, 0.03, 0.006)), 0x3c4a3c, -w * 0.24, y, 0.075);
  B(as(SK.iron, Bx(0.03, 0.14, 0.04)), 0x24282a, -w * 0.24 + 0.3, 1.15, 0.08); B(as(SK.stone, RB(1.1, 0.16, 0.5, 0.03)), 0x9a948a, -w * 0.24, 0.08, 0.24);
  downpipe(B, w / 2 - 0.12, 0.2 + h - 0.02, 0, 0.12); B(as(SK.iron, Cy(0.055, 0.055, w + 0.3, 8).rotateZ(Math.PI / 2)), 0x4c5250, 0, 0.2 + h - 0.03, 0.3);
}
/* 牆腳的通風口、水龍頭與電表箱 */
function wallBits(G, w, z, key) {
  const r = mulberry32(key);
  for (const x of [-w * 0.36, w * 0.36]) { G(as(SK.iron, RB(0.3, 0.17, 0.03, 0.006)), 0x3a3f40, x, 0.52, z + 0.01); for (let i = 0; i < 4; i++) G(as(SK.iron, Bx(0.24, 0.012, 0.02)), 0x15181a, x, 0.47 + i * 0.033, z + 0.026); }
  const x = (r() < 0.5 ? -1 : 1) * w * 0.44; G(as(SK.paint, RB(0.34, 0.5, 0.14, 0.02)), 0x8b9088, x, 1.35, z + 0.07); G(as(SK.iron, limb([x, 0.1, z + 0.05], [x, 1.1, z + 0.05], 0.016)), 0x6b7074);
}
/* 街屋（shops.js 的房型）。fronts 是每層正面的窗，roofAt 是煙囪頂的位置 */
function fitOutShop(type, S, A, W, info) {
  const { w, d } = S, { eave, floors, fronts, roof, wall, wk, chimney } = info, key = type * 977, F = turned(A, 0, 0, d / 2, 0), f = turned(W, 0, 0, d / 2, 0), B = turned(A, 0, 0, -d / 2, Math.PI);
  leanTo(A, W, w * 0.2, -d / 2, w * 0.5, 1.55, wall, wk, roof); if (!FINE) return;
  const lip = type === 14 || type === 17 ? 0.42 : 0.2;
  downpipe(F, w / 2 - 0.16, eave - 0.02, type >= 18 ? 0.18 : 0.16, lip); downpipe(B, -w / 2 + 0.3, eave - 0.02, 0.0, lip); downpipe(B, w / 2 - 0.18, eave - 0.02, 0.0, lip);
  B(as(SK.iron, limb([-0.35, 0.2, 0.07], [-0.35, eave + 1.1, 0.07], 0.055, 0.055, 10)), 0x5a605e); for (let y = 4.4; y < eave; y += 2.85) B(as(SK.iron, limb([-0.35, y - 0.25, 0.07], [-w * 0.27 + 0.62, y, 0.05], 0.035, 0.035, 8)), 0x5a605e); /* 廚浴的排水立管 */
  wallBits(B, w, 0, key); lantern(F, f, (type === 17 ? 0.9 : type === 15 || type === 16 ? -1.55 : 0) + (type === 15 ? 1.05 : 0.72), type === 15 ? 2.0 : 2.05, type === 15 ? 0.0 : 0.02);
  F(as(SK.paint, RB(0.24, 0.17, 0.02, 0.006)), 0x2a4a72, (type === 17 ? 0.9 : type === 15 || type === 16 ? -1.55 : 0) - (type === 15 ? 0.95 : 0.72), 1.95, type === 15 ? 0.01 : 0.02);
  if (S.sign) for (const x of [-1.25, 0, 1.25]) gooseneck(F, (S.signX || 0) + x * (S.sign[2] / 3.6), S.sign[0] + 0.32, 0.2);
  if (type === 14 || type === 17 || type === 19) for (const o of fronts) shutters(F, o, 0.02, type === 14 ? 0x3f5a52 : type === 17 ? 0x5a4434 : 0x6a7a5c);
  if (chimney) antenna(A, chimney[0] - 0.3, chimney[1] + 0.6, chimney[2] + 0.2, type * 1.3);
}
/* 小屋（houses.js 的房型 0–5 與 7–10）。top 是屋簷高度，r、s 是屋頂的尺寸 */
function fitOutCottage(type, A, W, o) {
  const { w, d, top, r, s, wall, wk, roof } = o; leanTo(A, W, -w * 0.16, -d / 2, w * 0.52, 1.6, wall, wk, roof); if (!FINE) return;
  const F = turned(A, 0, 0, d / 2, 0), f = turned(W, 0, 0, d / 2, 0), B = turned(A, 0, 0, -d / 2, Math.PI), key = type * 531 + 7;
  downpipe(B, w / 2 - 0.2, top - 0.05, 0, 0.36); downpipe(B, -w / 2 + 0.2, top - 0.05, 0, 0.36); wallBits(B, w, 0, key); skylight(A, W, 'x', r, s, top, -1, -w * 0.22, 0.56, 0.78, 1.1); if (type % 2) skylight(A, W, 'x', r, s, top, 1, w * 0.26, 0.52, 0.72, 1.0);
  if (type < 6) { lantern(F, f, 0.86, 2.02, 0.0); F(as(SK.paint, RB(0.22, 0.16, 0.02, 0.006)), 0x2a4a72, -0.86, 1.95, 0.02); antenna(A, 1.55, top + 2.7, -0.7, type); }
  /* 側牆上窗戶兩旁的空牆面，長滿常春藤 */
  if (type < 6 && type !== 3) { const E = turned(A, (type % 2 ? -1 : 1) * w / 2, 0, 0, (type % 2 ? -1 : 1) * Math.PI / 2), holes = [2.05, 4.55].map(y => ({ x: 0, y: y - 0.7, w: 1.5, h: 1.5 })); ivy(E, 1.65, 1.9, top * 1.05, key + 9, 2600, holes); if (type === 2 || type === 4) ivy(E, -1.7, 1.5, top * 0.6, key + 5, 1300, holes); }
  if (type === 7) { const E = turned(A, w / 2, 0, 0, Math.PI / 2); ivy(E, 0.9, 3.0, 3.8, key + 21, 1600, [{ x: 0, y: 1.5, w: 1.5, h: 1.2 }]); }
}
