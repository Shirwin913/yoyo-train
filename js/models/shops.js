/* 鎮上的店面與街屋：木作店面、階梯山牆、曼薩德屋頂、轉角塔樓。正面朝 +z，地面在 y=0 */
'use strict';

/* 每一型的尺寸；sign 是店招掛的位置（高度、離中心的深度、寬、高） */
const SHOP_SPEC = {
  14: { w: 6.2, d: 6.2, floors: [3.45, 2.75], sign: [3.29, 3.225, 3.6, 0.42] },
  15: { w: 5.7, d: 6.4, floors: [3.2, 2.7, 2.5] },
  16: { w: 6.4, d: 6.4, floors: [3.45, 2.95], sign: [3.29, 3.325, 3.6, 0.42] },
  17: { w: 6.2, d: 6.2, floors: [3.45, 2.85], sign: [3.29, 3.225, 2.9, 0.42], signX: 0.95 },
  18: { w: 6.5, d: 6.4, floors: [3.45, 2.92, 2.92], sign: [3.29, 3.325, 3.6, 0.42],
    wall: 0x92afa8, wood: 0x25444c },
  19: { w: 6.0, d: 6.0, floors: [3.45, 2.8], sign: [3.29, 3.125, 3.6, 0.42],
    wall: 0xe6cf9d, wood: 0x64412e },
  20: { w: 6.6, d: 6.4, floors: [3.45, 2.85, 2.85, 2.8], sign: [3.29, 3.325, 3.6, 0.42],
    wall: 0x975440, wood: 0x402d26 },
  /* 石造的公寓大樓：五開間、曼薩德屋頂 */
  21: { w: 11.4, d: 7.4, floors: [3.7, 3.05, 3.05, 2.8], sign: [3.29, 3.825, 3.6, 0.42], cols: [-4.3, -2.15, 0, 2.15, 4.3],
    wall: 0xc9bb9f, skin: SK.stone, wood: 0x2c3a35 },
  /* 有凸窗的磚造公寓，五層樓 */
  22: { w: 8.4, d: 7.0, floors: [3.5, 2.85, 2.85, 2.85, 2.7], sign: [3.29, 3.625, 3.6, 0.42], cols: [0],
    wall: 0x9c6a50, skin: SK.brick, wood: 0x3a2b3c }
};
/* 凸窗：三面玻璃，一路往上到簷口 */
function bayWindow(A, W, x, z, y0, levels, trim, wall, wk) {
  const w = 2.0, d = 0.72, cut = 0.42, o = [[-w / 2, 0], [-w / 2 + cut, d], [w / 2 - cut, d], [w / 2, 0]], h = levels.reduce((a, b) => a + b, 0);
  const slab = (e, t, col, k, Y) => A(as(k, plate([[-w / 2 - e, -0.05], [-w / 2 + cut - e * 0.4, d + e], [w / 2 - cut + e * 0.4, d + e], [w / 2 + e, -0.05]].reverse(), [], t).rotateX(Math.PI / 2)), col, x, Y, z);
  slab(-0.02, h, wall, wk, y0 + h / 2); slab(0.1, 0.16, trim, SK.plaster, y0 + 0.02); slab(0.14, 0.2, trim, SK.plaster, y0 + h);
  if (FINE) slab(-0.22, 0.24, trim, SK.plaster, y0 - 0.14); slab(0.1, 0.07, 0x4a5052, SK.iron, y0 + h + 0.13);
  let Y = y0; levels.forEach((lh, k) => {
    if (k) slab(0.06, 0.12, trim, SK.plaster, Y);
    for (let i = 0; i < 3; i++) {
      const [a, b] = [o[i], o[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, ww = L - 0.2, hh = 1.6, G = turned(A, x + cx, Y + 0.72, z + cz, ry), g = turned(W, x + cx, Y + 0.72, z + cz, ry);
      g(Bx(ww - 0.06, hh, 0.04), 0, 0, hh / 2, 0.012); if (!FINE) continue; const P = (q, ...m) => G(as(SK.paint, q), trim, ...m);
      for (const s of [-1, 1]) P(RB(0.07, hh + 0.1, 0.09, 0.012), s * ww / 2, hh / 2, 0.03); for (const v of [0, hh]) P(RB(ww + 0.12, 0.08, 0.12, 0.012), 0, v, 0.035); P(Bx(ww, 0.05, 0.05), 0, hh * 0.52, 0.04); if (i === 1) P(Bx(0.035, hh, 0.045), 0, hh / 2, 0.035);
      G(as(SK.paint, RB(ww - 0.06, 0.36, 0.05, 0.02)), 0x8f8674, 0, -0.33, 0.012);
    }
    Y += lh;
  });
}
/* 條紋布棚：從牆面往外斜下來，前緣是一排波浪 */
function awning(G, x, y, z, w, reach, tone) {
  const cream = 0xe2d8c2, tilt = 0.42, c = Math.cos(tilt), s = Math.sin(tilt); if (!FINE) { G(as(SK.paint, Bx(w, 0.05, reach)), tone, x, y - s * reach / 2, z + c * reach / 2, tilt); return; }
  const n = Math.max(4, Math.round(w / 0.32) | 1), sw = w / n;
  for (let i = 0; i < n; i++) {
    const X = x - w / 2 + sw * (i + 0.5), k = i % 2 ? cream : tone, o = []; G(as(SK.paint, Bx(sw, 0.016, reach)), k, X, y - s * reach / 2, z + c * reach / 2, tilt);
    for (let q = 0; q <= 6; q++) { const a = Math.PI * q / 6; o.push([-Math.cos(a) * sw / 2, -0.13 - Math.sin(a) * 0.08]); } o.push([sw / 2, 0], [-sw / 2, 0]); G(as(SK.paint, plate(o, [], 0.014)), k, X, y - s * reach, z + c * reach);
  }
  for (const e of [-1, 1]) G(as(SK.iron, limb([x + e * (w / 2 - 0.06), y - 0.62, z], [x + e * (w / 2 - 0.06), y - s * reach + 0.02, z + c * reach - 0.05], 0.013)), 0x2a2a2a);
}
/* 木作店面，填滿一樓的大開口。door 是門的中心 */
function shopfront(G, g, w, y0, h, door, wood, z) {
  const P = (geo, c, x, y, d) => G(as(SK.paint, geo), c, x, y0 + y, z + d), gold = 0xb98f3c, a = -w / 2 + 0.1, b = w / 2 - 0.1, dl = door - 0.56, dr = door + 0.56;
  P(RB(w + 0.16, 0.52, 0.2, 0.02), wood, 0, h + 0.26, 0.03); P(RB(w + 0.36, 0.09, 0.4, 0.025), 0xd9d1bf, 0, h + 0.56, 0.1);
  if (!FINE) { P(Bx(w, 0.55, 0.14), wood, 0, 0.28, 0); g(Bx(w - 0.3, h - 0.75, 0.05), 0, 0, y0 + 0.6 + (h - 0.65) / 2, z - 0.02); P(Bx(0.96, 2.2, 0.1), wood, door, 1.1, 0.02); return; }
  P(RB(w + 0.26, 0.05, 0.28, 0.015), wood, 0, h + 0.47, 0.06);
  for (const s of [-1, 1]) { P(RB(0.22, 0.44, 0.3, 0.03), wood, s * (w / 2 - 0.05), h + 0.24, 0.07); P(RB(0.14, 0.2, 0.34, 0.03), 0xd9d1bf, s * (w / 2 - 0.05), h + 0.3, 0.07); }
  for (const x of [a, dl, dr, b]) if (x > a - 0.01 && x < b + 0.01) { P(RB(0.17, h, 0.15, 0.015), wood, x, h / 2, 0); P(RB(0.21, 0.24, 0.19, 0.015), wood, x, 0.12, 0); P(RB(0.21, 0.1, 0.19, 0.015), wood, x, h - 0.05, 0); P(RB(0.07, h - 0.7, 0.03, 0.01), 0xd9d1bf, x, h / 2 + 0.02, 0.075); }
  for (const [p, q] of [[a, dl], [dr, b]]) { const ww = q - p - 0.17, x = (p + q) / 2; if (ww < 0.3) continue;
    P(RB(ww, 0.58, 0.08, 0.01), wood, x, 0.29, -0.02); const n = Math.max(1, Math.round(ww / 0.8)); for (let i = 0; i < n; i++) P(RB(ww / n - 0.14, 0.36, 0.04, 0.015), wood, x - ww / 2 + ww / n * (i + 0.5), 0.3, 0.03);
    P(RB(ww + 0.04, 0.06, 0.2, 0.012), 0xd9d1bf, x, 0.61, 0.03); g(new THREE.PlaneGeometry(ww, h - 0.64), 0, x, y0 + 0.64 + (h - 0.64) / 2, z - 0.045);
    P(Bx(ww, 0.05, 0.07), wood, x, h - 0.56, -0.02); const m = Math.max(1, Math.round(ww / 1.0)); for (let i = 1; i < m; i++) P(Bx(0.045, h - 0.64, 0.07), wood, x - ww / 2 + ww * i / m, 0.64 + (h - 0.64) / 2, -0.02); const t = m * 3; for (let i = 1; i < t; i++) P(Bx(0.022, 0.5, 0.05), wood, x - ww / 2 + ww * i / t, h - 0.29, -0.02);
    /* 窗台上陳列的東西 */
    const r = mulberry32(Math.round((x + 9) * 91)); for (let i = 0; i < Math.round(ww / 0.21); i++) { const k = r(), X = x - ww / 2 + 0.12 + i * 0.21, col = [0xb98a45, 0xc9b48a, 0x7a4a2c, 0x9c3f38, 0x45688f, 0x6f8f4a][Math.floor(r() * 6)]; if (X > x + ww / 2 - 0.08) break; P(k < 0.4 ? lathe([[0, 0], [0.05, 0], [0.065, 0.08], [0.04, 0.17], [0.035, 0.21], [0, 0.21]], 12) : k < 0.7 ? RB(0.13, 0.11 + r() * 0.12, 0.05, 0.012).translate(0, 0.08, 0) : B_(0.06), col, X, 0.65, -0.005); } }
  /* 門：上半是玻璃，下半是鑲板 */
  P(RB(0.94, 0.05, 0.1, 0.01), wood, door, 2.24, -0.03); g(new THREE.PlaneGeometry(0.94, h - 2.28), 0, door, y0 + 2.28 + (h - 2.28) / 2, z - 0.06);
  for (const s of [-1, 1]) P(RB(0.13, 2.18, 0.055, 0.012), wood, door + s * 0.4, 1.1, -0.06); for (const [y, t] of [[0.42, 0.72], [2.12, 0.14], [1.02, 0.12]]) P(RB(0.7, t, 0.05, 0.012), wood, door, y, -0.06); P(RB(0.5, 0.42, 0.03, 0.015), wood, door, 0.44, -0.035);
  g(new THREE.PlaneGeometry(0.68, 1.0), 0, door, y0 + 1.57, z - 0.055); P(RB(0.03, 0.34, 0.04, 0.01), gold, door + 0.36, 1.12, -0.01); P(RB(0.22, 0.14, 0.01, 0.004), 0xe9e2cc, door - 0.08, 1.72, -0.045); G(as(SK.stone, RB(1.3, 0.16, 0.55, 0.03)), 0x9a948a, door, y0 - 0.08, z + 0.2);
}
const B_ = r => new THREE.SphereGeometry(r, 12, 8).translate(0, r, 0);
/* 鑄鐵欄杆的小陽台 */
function balcony(G, x, y, z, w, reach) {
  const ir = 0x22282a; G(as(SK.plaster, RB(w, 0.14, reach, 0.03)), 0xb7ac98, x, y, z + reach / 2); if (!FINE) { G(as(SK.iron, Bx(w, 0.06, 0.05)), ir, x, y + 0.95, z + reach - 0.05); return; }
  for (const s of [-1, 1]) G(as(SK.plaster, sidePlate([[0, 0], [reach * 0.8, 0], [reach * 0.72, -0.1], [0.12, -0.42], [0, -0.42]], [], 0.14)), 0xb7ac98, x + s * (w / 2 - 0.25), y - 0.06, z);
  for (const h of [0.12, 0.95]) { G(as(SK.iron, Bx(w - 0.06, 0.035, 0.04)), ir, x, y + h, z + reach - 0.05); for (const s of [-1, 1]) G(as(SK.iron, Bx(0.04, 0.035, reach - 0.06)), ir, x + s * (w / 2 - 0.04), y + h, z + reach / 2); }
  const n = Math.round(w / 0.13); for (let i = 0; i <= n; i++) { G(as(SK.iron, Bx(0.015, 0.84, 0.015)), ir, x - w / 2 + 0.04 + (w - 0.08) * i / n, y + 0.53, z + reach - 0.05); if (i % 4 === 2) G(as(SK.iron, new THREE.TorusGeometry(0.1, 0.009, 5, 18)), ir, x - w / 2 + 0.04 + (w - 0.08) * i / n, y + 0.6, z + reach - 0.05); }
  for (const s of [-1, 1]) for (let i = 1; i < 6; i++) G(as(SK.iron, Bx(0.015, 0.84, 0.015)), ir, x + s * (w / 2 - 0.04), y + 0.53, z + (reach - 0.05) * i / 6);
}
function shopHouse(type) {
  const S = SHOP_SPEC[type], { w, d, floors } = S, l = [], win = [], y0 = 0.3, trim = 0xd9d1bf, stone = 0x9a9284, r = mulberry32(type * 31), brick = type === 15, wall = S.wall || (brick ? 0x98593f : 0xd8c9ae), wk = S.skin || (brick || type === 20 ? SK.brick : SK.plaster), cols = S.cols || [-1.95, 0, 1.95], mansion = type === 21, wood = S.wood || 0x37503f, roof = type === 16 ? 0x4a5058 : 0x7a3f30;
  const A = skinOf(grp(l, 0, 0, 0, 0), { [wall]: wk }, SK.paint), fronts = [], W = glazed(grp(win, 0, 0, 0, 0)), D = (k, g, c, ...a) => A(as(k, g), c, ...a), eave = y0 + floors.reduce((a, b) => a + b, 0);
  D(SK.stone, RB(w + 0.24, 0.62, d + 0.24, 0.04), 0x8a8378, 0, 0, 0);
  /* 一面牆：洞口清單、窗框，粗略版只貼窗 */
  const side = (X, Z, ry, ww, a, b, holes, skip) => {
    const G = turned(A, X, 0, Z, ry), g = turned(W, X, 0, Z, ry); if (FINE) wallWith(G, g, ww, a, b, holes.concat(skip || []), wall, wk); else if (!ry) G(as(wk, Bx(w, b - a, d)), wall, 0, (a + b) / 2, -d / 2);
    for (const o of holes) if (FINE) sash(G, g, o, trim, brick ? 0xc9bca2 : 0xcfc2a8); else { G(as(SK.paint, Bx(o.w + 0.1, o.h + 0.1, 0.05)), trim, o.x, o.y + o.h / 2, 0.02); g(Bx(o.w - 0.14, o.h - 0.14, 0.05), 0, o.x, o.y + o.h / 2, 0.035); }
    return [G, g];
  };
  let y = y0;
  floors.forEach((h, k) => {
    const top = y + h, W_ = (x, ww, hh, rise) => ({ x, y: y + (k ? 0.72 : 0.95), w: ww, h: hh, rise: rise || 0, cols: 2, rows: 4 }), rear = [-w * 0.27, w * 0.27].map(x => W_(x, 1.0, 1.5));
    let front, gap; const door = type === 17 ? 0.9 : type === 14 || type >= 18 ? 0 : -1.55;
    if (k === 0 && !brick) { front = []; gap = { x: type === 17 ? 0.75 : 0, y: y0 + 0.02, w: type === 17 ? w - 1.9 : w - 0.42, h: 2.72 }; }
    else if (k === 0) { front = [W_(0.35, 0.95, 1.65, 0.3), W_(1.75, 0.95, 1.65, 0.3)]; gap = { x: -1.55, y: y0 + 0.02, w: 1.3, h: 2.6, rise: 0.4 }; }
    else if (type === 16 || type === 18 || mansion) front = (mansion ? cols : [-2, 0, 2]).map(x => ({ x, y: y + 0.12, w: 1.0, h: 2.25, rise: type===18?0.32:0, cols: 2, rows: 5 }));
    else front = (type === 17 ? [0.1, 1.9] : cols.map(x => x * (brick ? 0.86 : 1))).map(x => W_(x, brick ? 0.88 : 1.0, 1.55, brick ? 0.28 : 0));
    if (k) fronts.push(...front);
    const [G, g] = side(0, d / 2, 0, w, y, top, front, gap ? [gap] : []); side(0, -d / 2, Math.PI, w, y, top, rear); side(w / 2, 0, Math.PI / 2, d - 0.68, y, top, rear); side(-w / 2, 0, -Math.PI / 2, d - 0.68, y, top, rear);
    if (gap && !brick) { const GG = turned(A, gap.x, 0, d / 2, 0), gg = turned(W, gap.x, 0, d / 2, 0); shopfront(GG, gg, gap.w, y0, 2.72, door - (type === 17 ? gap.x : 0), wood, -0.1); }
    else if (gap) { if (FINE) doubleDoor(G, g, gap, trim, 0x5a2e22, 0xc9bca2); else G(as(SK.paint, Bx(1.3, 2.6, 0.06)), 0x5a2e22, gap.x, gap.y + 1.3, 0.02); }
    if (k) { D(SK.plaster, RB(w + 0.16, 0.16, d + 0.16, 0.03), trim, 0, y - 0.02, 0);
      if(type===18) balcony(A,0,y+0.06,d/2,w-0.48,k===1?0.88:0.42);
      if(mansion&&k!==2) balcony(A,0,y+0.06,d/2,w-0.6,k===1?0.8:0.5);
      if(mansion&&k===2) for(const x of cols) balcony(A,x,y+0.06,d/2,1.4,0.3);
      if (FINE && type !== 16 && type !== 18 && !mansion) for (const o of front) { if (brick && k === 1) continue; G(as(SK.wood, RB(1.05, 0.18, 0.24, 0.02)), 0x6a4a32, o.x, o.y - 0.12, 0.2); blooms(G, o.x, o.y - 0.02, 0.22, 1.0, 0.22, r, [[0xb83a4e, 0xe4dccb], [0xc2517a, 0xd9a63a], [0x8a6bb0, 0xe4dccb]][k % 3], 40); } }
    if (FINE && k === 0) for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) for (let q = 0; q < h / 0.4 - 0.5; q++) D(SK.plaster, RB(q % 2 ? 0.34 : 0.54, 0.37, q % 2 ? 0.54 : 0.34, 0.02), 0xb7ac98, x, y0 + 0.2 + q * 0.4, z);
    y = top;
  });
  let stack = null; const chimney = (x, Y, z) => { stack = [x, Y + 1.2, z]; D(SK.brick, Bx(0.8, 2.3, 0.6), 0x8a5a48, x, Y, z); D(SK.stone, RB(0.94, 0.14, 0.74, 0.03), 0x6f6a62, x, Y + 1.18, z); if (FINE) for (const e of [-0.2, 0.2]) D(SK.plaster, lathe([[0.1, 0], [0.11, 0.04], [0.085, 0.36], [0.1, 0.4], [0.07, 0.4]], 12), 0xa8603f, x + e, Y + 1.25, z); };
  const dormer = (x, Y, z, dep) => { D(wk, Bx(1.2, 1.25, dep), wall, x, Y + 0.62, z - dep / 2); roofOn(A, 'z', 0.82, dep + 0.3, 1.0, roof, x, Y + 1.24, z - dep / 2, wall, 0.12); if (FINE) winTrim(A, 'z', x, Y + 0.66, z, 1, 0.76, 0.92, trim, 0.06); W(Bx(0.7, 0.86, 0.04), 0, x, Y + 0.66, z + 0.005); if (FINE) { D(SK.paint, Bx(0.035, 0.86, 0.03), trim, x, Y + 0.66, z + 0.035); D(SK.paint, Bx(0.7, 0.035, 0.03), trim, x, Y + 0.7, z + 0.035); } };
  if (FINE) for (let x = -w / 2 + 0.2; x <= w / 2; x += 0.42) if (type === 14 || type === 17) D(SK.paint, RB(0.1, 0.17, 0.3, 0.02), trim, x, eave - 0.1, d / 2 + 0.13);
  if (type === 14 || type === 17) {
    const R = (d + 1.0) / 1.732, s = 0.95; roofOn(A, 'x', R, w + 0.7, s, roof, 0, eave, 0, wall, 0.35);
    if (type === 14) for (const x of [-1.45, 1.45]) dormer(x, eave + 0.35, d / 2 - 0.05, 2.2); else dormer(1.5, eave + 0.35, d / 2 - 0.05, 2.2);
    chimney(type === 14 ? 2.2 : 1.9, eave + 3.6, -1.3);
  }
  if(type===19){ // 木骨街屋，外露山牆和挑簷
    roofOn(A,'z',(w+0.76)/1.732,d+0.96,0.82,0x544237,0,eave,0,wall,0.48);
    for(const side of [-1,1]){
      const G=turned(A,0,0,side*d/2,side>0?0:Math.PI);
      const timber=(ax,ay,bx,by)=>G(as(SK.wood,Bx(0.14,Math.hypot(bx-ax,by-ay),0.16)),wood,(ax+bx)/2,(ay+by)/2,0.045,0,0,-Math.atan2(bx-ax,by-ay));
      for(const x of [-2.88,-1,1,2.88])timber(x,3.76,x,eave);
      for(const y of [3.82,eave,eave+1.45]){const half=y>eave?2.04:3;timber(-half,y,half,y);}
      for(const s of [-1,1]){timber(s*2.82,eave,s*0.08,eave+3.45);timber(s*1.15,eave,s*1.15,eave+2.38);}
      timber(0,eave,0,eave+3.8);
    }
    chimney(1.32,eave+3.04,-1.7);
    awning(A,0,3.14,d/2+0.06,w-0.42,1.1,0x5f7446);
  }
  if(type===18||type===20||type===22){ // 拱窗陽台街屋和帶石柱、頂樓退台的紅磚公寓
    const tall=type!==18;
    if(type===22)for(const x of [-2.75,2.75])bayWindow(A,W,x,d/2,y0+floors[0],floors.slice(1),trim,wall,wk);
    for(const [y,pad,ht] of [[0,0.27,0.21],[0.2,0.55,0.16],[0.34,0.73,0.12]])
      D(SK.stone,RB(w+pad,ht,d+pad,0.024),trim,0,eave+y,0);
    D(SK.iron,Bx(w,0.12,d),0x444542,0,eave+0.43,0);
    for(const e of [-1,1]){
      D(wk,Bx(w,0.58,0.22),wall,0,eave+0.68,e*(d/2-0.11));
      D(wk,Bx(0.22,0.58,d-0.44),wall,e*(w/2-0.11),eave+0.68,0);
      D(SK.stone,Bx(w+0.14,0.11,0.34),trim,0,eave+1,e*(d/2-0.11));
      D(SK.stone,Bx(0.34,0.11,d-0.42),trim,e*(w/2-0.11),eave+1,0);
      for(const x of type===22?[w/2-0.15]:[1,w/2-0.15])D(SK.stone,Bx(0.19,eave-3.8,0.2),trim,e*x,(3.8+eave)/2,d/2);
    }
    if(tall){
      D(SK.brick,Bx(3.4,1.74,2.58),wall,0.7,eave+1.3,-1.32);
      D(SK.iron,Bx(3.68,0.15,2.84),0x41474b,0.7,eave+2.2,-1.32);
      for(const x of [-0.2,0.7,1.6])W(Bx(0.63,0.86,0.07),0,x,eave+1.46,0);
      chimney(-1.93,eave+1.18,-1.62);
    }else{
      D(SK.plaster,plate([[-1.7,0],[1.7,0],[1.7,0.42],[0,1.22],[-1.7,0.42]],[],0.26),trim,0,eave+0.85,d/2-0.08);
      D(SK.iron,CyZ(0.27,0.27,0.08,20),0xb18b4d,0,eave+1.38,d/2+0.07);
    }
    awning(A,0,3.14,d/2+0.06,w-0.5,1.15,type===22?0x4a4a34:tall?0x74302c:0x245a60);
  }
  if (type === 14) awning(A, 0, y0 + 2.86, d / 2 + 0.06, w - 0.5, 1.25, 0x8a3428);
  if (brick) { /* 階梯山牆：前後各一面，屋脊往裡走 */
    const R = (w - 0.2) / 1.732, sl = 1.15, H = 1.5 * R * sl, n = 5; roofOn(A, 'z', R, d - 0.5, sl, roof, 0, eave, 0, wall, 0);
    for (const z of [d / 2 - 0.18, -d / 2 + 0.18]) { const o = [[-w / 2, 0], [w / 2, 0]], st = []; for (let i = 0; i < n; i++) { const a = w / 2 * (1 - i / n) , b = H * (i + 1) / n + 0.45; o.push([a, b]); if (i < n - 1) o.push([w / 2 * (1 - (i + 1) / n), b]); st.push([a, b]); } st.slice().reverse().forEach(([a, b], j) => { const i = n - 1 - j; if (i < n - 1) o.push([-w / 2 * (1 - (i + 1) / n), b]); o.push([-a, b]); });
      const hole = z > 0 && FINE ? [shifted(openingPts(1.0, 1.5, 0.35), 0, 0.75)] : []; D(SK.brick, plate(o, hole, 0.36), wall, 0, eave, z);
      if (FINE) st.forEach(([a, b], i) => { const ww = w / 2 / n; for (const s of i < n - 1 ? [-1, 1] : [0]) D(SK.plaster, RB(s ? ww + 0.12 : ww * 2 + 0.16, 0.12, 0.5, 0.02), 0xc9bca2, s * (a - ww / 2), eave + b + 0.05, z); });
      if (z > 0 && FINE) sash(turned(A, 0, eave, d / 2, 0), turned(W, 0, eave, d / 2, 0), { x: 0, y: 0.75, w: 1.0, h: 1.5, rise: 0.35, cols: 2, rows: 4 }, trim, 0xc9bca2); }
    if (FINE) { D(SK.iron, limb([0, eave + H - 0.2, d / 2], [0, eave + H - 0.1, d / 2 + 0.75], 0.03), 0x2a2a2a); for (const x of [-1.6, 1.6]) for (const Y of [y0 + 3.2, y0 + 5.9]) { D(SK.iron, Bx(0.05, 0.5, 0.04), 0x2a2a2a, x * 0.48, Y + 0.25, d / 2 + 0.02, 0, 0, 0.6); D(SK.iron, Bx(0.05, 0.5, 0.04), 0x2a2a2a, x * 0.48, Y + 0.25, d / 2 + 0.02, 0, 0, -0.6); } }
    chimney(1.5, eave + 2.6, -1.6);
  }
  if (type === 16 || mansion) { /* 曼薩德屋頂：下段很陡、一排排石板瓦，上段幾乎是平的 */
    const n = FINE ? 9 : 1, H = 2.5, inset = 0.85, ring = (t, out) => [w / 2 + 0.12 - inset * t + out, d / 2 + 0.12 - inset * t + out], P = [[], []]; D(SK.plaster, RB(w + 0.5, 0.2, d + 0.5, 0.04), trim, 0, eave + 0.02, 0);
    for (let k = 0; k < n; k++) { const [a0, b0] = ring(k / n, 0.035), [a1, b1] = ring((k + 1) / n, 0), Y0 = k / n * H - 0.03, Y1 = (k + 1) / n * H; const c0 = [[-a0, b0], [a0, b0], [a0, -b0], [-a0, -b0]], c1 = [[-a1, b1], [a1, b1], [a1, -b1], [-a1, -b1]];
      for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, len = Math.hypot(c0[f][0] - c0[e][0], c0[f][1] - c0[e][1]), m = FINE ? Math.round(len / 0.36) : 1; for (let i = 0; i < m; i++) { const at = (A0, B0, t) => [lerp(A0[0], B0[0], t), lerp(A0[1], B0[1], t)], u0 = i / m, u1 = (i + 1) / m, p = at(c0[e], c0[f], u0), q = at(c0[e], c0[f], u1), s = at(c1[e], c1[f], u1), t = at(c1[e], c1[f], u0); P[(i + k * 3) % 5 % 2].push(p[0], Y0, p[1], q[0], Y0, q[1], s[0], Y1, s[1], p[0], Y0, p[1], s[0], Y1, s[1], t[0], Y1, t[1]); } } }
    P.forEach((p, i) => { if (p.length) D(SK.tile, rawGeo(p), i ? 0x535a62 : roof, 0, eave + 0.12, 0); }); D(SK.plaster, RB(w - 1.3, 0.16, d - 1.3, 0.04), trim, 0, eave + H + 0.16, 0); D(SK.tile, Bx(w - 1.6, 0.14, d - 1.6), roof, 0, eave + H + 0.28, 0);
    for (const x of cols) dormer(x, eave + 0.32, d / 2 + 0.06, 1.0); chimney(w / 2 - 1.2, eave + H + 0.9, -1.2); chimney(1.2 - w / 2, eave + H + 0.9, -1.2);
    if (!mansion) balcony(A, 0, y0 + floors[0] + 0.1, d / 2, w - 0.5, 0.85);
    if (!mansion) awning(A, 1.1, y0 + 2.86, d / 2 + 0.06, 3.4, 1.35, 0x37503f);
  }
  if (type === 17) { /* 轉角的圓塔樓 */
    const X = -w / 2 + 0.55, Z = d / 2 - 0.35, R = 1.28, b = 3.1, t = eave + 1.1; D(SK.plaster, Cy(R, R, t - b, 20), wall, X, (t + b) / 2, Z); D(SK.plaster, lathe([[0, -1.25], [0.16, -1.2], [0.3, -0.85], [0.75, -0.4], [R - 0.05, -0.12], [R + 0.08, -0.08], [R + 0.08, 0.06], [R, 0.1]], 28), 0xb7ac98, X, b, Z);
    for (const Y of [eave - 0.05, t - 0.1]) D(SK.plaster, lathe([[R, -0.08], [R + 0.1, -0.04], [R + 0.13, 0.06], [R, 0.1]], 28), trim, X, Y, Z); D(SK.tile, Co(R + 0.35, 3.3, 14), roof, X, t + 1.65, Z); D(SK.iron, Cy(0.02, 0.03, 0.9, 6), 0xb08a3e, X, t + 3.6, Z); D(SK.iron, Sp(0.09, 12, 8), 0xb08a3e, X, t + 3.35, Z);
    for (const a of [-1.45, -0.72, 0, 0.72]) for (const [Y, h] of [[4.35, 1.5], [t - 1.05, 0.66]]) { const G = turned(A, X + Math.sin(a) * (R - 0.02), Y, Z + Math.cos(a) * (R - 0.02), a), g = turned(W, X + Math.sin(a) * (R - 0.02), Y, Z + Math.cos(a) * (R - 0.02), a); g(Bx(0.62, h, 0.06), 0, 0, h / 2, 0.02); if (!FINE) continue; for (const s of [-1, 1]) { G(as(SK.paint, RB(0.08, h + 0.1, 0.13, 0.01)), trim, s * 0.35, h / 2, 0.03); G(as(SK.paint, RB(0.8, 0.09, 0.16, 0.015)), trim, 0, h / 2 + s * (h / 2 + 0.03), 0.04); } G(as(SK.paint, Bx(0.035, h, 0.04)), trim, 0, h / 2, 0.05); G(as(SK.paint, Bx(0.62, 0.035, 0.04)), trim, 0, h * 0.6, 0.05); }
    awning(A, 0.95, y0 + 2.86, d / 2 + 0.06, 3.6, 1.15, 0x31506e);
  }
  if (type === 14 || type === 17) skylight(A, W, 'x', (d + 1.0) / 1.732, 0.95, eave, -1, -1.3, 0.5, 0.8, 1.2);
  if (type === 15) for (const e of [-1, 1]) skylight(A, W, 'z', (w - 0.2) / 1.732, 1.15, eave, e, e * 0.6, 0.55, 0.8, 1.2);
  if (type === 19) for (const e of [-1, 1]) skylight(A, W, 'z', (w + 0.76) / 1.732, 0.82, eave, e, -0.4, 0.5, 0.8, 1.1);
  fitOutShop(type, S, A, W, { eave, floors, fronts, roof, wall, wk, chimney: stack });
  return { eave, body: mergeGeos(l), win: mergeGeos(win) };
}
