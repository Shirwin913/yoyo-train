/* 山城的房子：石砌的店屋、礦工的石頭厝、三層茶樓、紅磚厝、有屋頂平台的水泥樓、雨淋板木屋。
   正面朝 +z，地面在 y=0。遠處會自動換成簡單模型（FINE 為 false 時做的那一份） */
'use strict';

/* side 是牆的 [顏色, 表面]，roof 是 [屋脊方向, 斜度, 顏色]，skirt 是哪幾層有腰簷，deck 是哪幾層有陽台。
   hang 是可以掛燈籠的位置，建模時填入 */
const HILL_SPEC = {
  23: { w: 6.4, d: 6.8, floors: [2.95, 2.7], kind: 'shop', side: [0x8f8676, SK.stone], wood: 0x5a3826, roof: ['x', 0.44, 0x3c3f43], skirt: [1] },
  24: { w: 7.2, d: 6.2, floors: [2.85], kind: 'stone', side: [0x9c917d, SK.stone], wood: 0x4a5f58, roof: ['x', 0.5, 0x43423f] },
  25: { w: 9.6, d: 7.2, floors: [3.1, 2.85, 2.75], kind: 'tea', side: [0x81786a, SK.stone], wood: 0x4a2c1e, roof: ['x', 0.5, 0x34383c], skirt: [1, 2], deck: [1, 2] },
  26: { w: 7.8, d: 6.4, floors: [3.15], kind: 'brick', side: [0xa3563c, SK.brick], wood: 0x3f6355, roof: ['x', 0.54, 0x74402f] },
  27: { w: 5.4, d: 7.0, floors: [2.95, 2.8, 2.8], kind: 'flat', side: [0xa3aa99, SK.plaster], wood: 0x4a6a62, deck: [1, 2] },
  28: { w: 6.2, d: 6.8, floors: [2.85, 2.65], kind: 'lap', side: [0x7a5840, SK.lap], wood: 0x3a2c24, roof: ['z', 0.62, 0x45423f], deck: [1] }
};
/* 格子窗：木框、玻璃、細窗櫺，下面一條石窗台 */
function lattice(G, g, o, wood) {
  const { x, y, w, h } = o, P = (q, a, b, z) => G(as(SK.paint, q), wood, x + a, y + b, z), n = Math.max(2, Math.round(w / 0.3)), m = Math.max(3, Math.round(h / 0.33));
  for (const s of [-1, 1]) P(Bx(0.08, h, 0.14), s * (w / 2 - 0.04), h / 2, -0.12); for (const v of [0.04, h - 0.04]) P(Bx(w, 0.08, 0.14), 0, v, -0.12); g(new THREE.PlaneGeometry(w - 0.1, h - 0.1), 0, x, y + h / 2, -0.17);
  for (let i = 1; i < n; i++) P(Bx(0.026, h - 0.1, 0.035), -w / 2 + w * i / n, h / 2, -0.145); for (let j = 1; j < m; j++) P(Bx(w - 0.1, 0.026, 0.035), 0, h * j / m, -0.145);
  G(as(SK.stone, RB(w + 0.26, 0.1, 0.28, 0.02)), 0x9a9182, x, y - 0.05, 0.02);
}
/* 整面的木作門面：柱子之間下半是木板、上半是格子窗，door 是哪幾格做成門 */
function timberFront(G, g, w, y, h, bays, wood, door) {
  const P = (q, ...a) => G(as(SK.wood, q), wood, ...a), bw = w / bays, tr = 0.42; P(Bx(w, 0.18, 0.24), 0, y + h - 0.09, -0.12); P(Bx(w, 0.12, 0.22), 0, y + 0.06, -0.12);
  for (let i = 0; i <= bays; i++) P(Bx(0.13, h - 0.2, 0.2), clamp(-w / 2 + i * bw, -w / 2 + 0.065, w / 2 - 0.065), y + h / 2, -0.11);
  for (let i = 0; i < bays; i++) {
    const x = -w / 2 + (i + 0.5) * bw, low = door.includes(i) ? 0.42 : 0.78, a = y + 0.12 + low, b = y + h - 0.18 - tr, ww = bw - 0.13; G(as(SK.board, Bx(ww, low, 0.06)), wood, x, y + 0.12 + low / 2, -0.13);
    g(new THREE.PlaneGeometry(ww, b - a), 0, x, (a + b) / 2, -0.155); g(new THREE.PlaneGeometry(ww, tr - 0.08), 0, x, b + 0.08 + (tr - 0.08) / 2, -0.155); P(Bx(ww, 0.08, 0.14), x, b + 0.04, -0.12);
    const n = Math.max(2, Math.round(ww / 0.3)), m = Math.max(3, Math.round((b - a) / 0.3)); for (let k = 1; k < n; k++) { P(Bx(0.026, b - a, 0.035), x - ww / 2 + ww * k / n, (a + b) / 2, -0.13); P(Bx(0.022, tr - 0.08, 0.03), x - ww / 2 + ww * k / n, b + 0.08 + (tr - 0.08) / 2, -0.13); } for (let k = 1; k < m; k++) P(Bx(ww, 0.026, 0.035), x, lerp(a, b, k / m), -0.13);
    if (door.includes(i)) P(RB(0.05, 0.2, 0.05, 0.01), x + ww * 0.36, y + 1.1, -0.08);
  }
}
/* 腰簷與雨庇：斜斜的一片瓦，底下有椽子，前緣一根橫木 */
function skirtRoof(A, w, y, z, reach, col, wood) {
  const t = 0.36, c = Math.cos(t), s = Math.sin(t); A(SK.tile, Bx(w, 0.07, reach), col, 0, y - s * reach / 2, z + c * reach / 2, t); if (!FINE) return;
  for (let x = -w / 2 + 0.12; x < w / 2; x += 0.29) { A(SK.tile, Cy(0.055, 0.055, reach, 6).rotateX(Math.PI / 2), col, x, y - s * reach / 2 + 0.05, z + c * reach / 2, t); A(SK.tile, CyZ(0.062, 0.062, 0.04, 8), col, x, y - s * reach + 0.045, z + c * reach + 0.01); }
  for (let x = -w / 2 + 0.2; x < w / 2; x += 0.6) A(SK.wood, Bx(0.07, 0.09, reach - 0.06), wood, x, y - s * reach / 2 - 0.08, z + c * reach / 2, t); A(SK.wood, Bx(w, 0.09, 0.08), wood, 0, y - s * reach - 0.07, z + c * reach - 0.06);
}
/* 木陽台：地板、斜撐、細欄杆 */
function timberDeck(A, w, y, z, reach, wood, iron) {
  const k = iron ? SK.iron : SK.wood; A(iron ? SK.plaster : SK.board, Bx(w, 0.12, reach), iron ? 0xa9a698 : wood, 0, y, z + reach / 2); for (const h of [0.5, 0.98]) A(k, Bx(w, 0.06, 0.06), wood, 0, y + h, z + reach - 0.06); if (!FINE) return;
  for (const s of [-1, 1]) { for (const h of [0.5, 0.98]) A(k, Bx(0.05, 0.06, reach), wood, s * (w / 2 - 0.04), y + h, z + reach / 2); if (!iron) A(k, limb([s * (w / 2 - 0.3), y - 0.75, z], [s * (w / 2 - 0.3), y - 0.05, z + reach - 0.1], 0.05, 0.05, 6), wood); }
  const n = Math.round(w / (iron ? 0.12 : 0.17)), t = iron ? 0.018 : 0.036; for (let i = 0; i <= n; i++) A(k, Bx(t, 0.94, t), wood, -w / 2 + 0.04 + (w - 0.08) * i / n, y + 0.5, z + reach - 0.06); for (const s of [-1, 1]) for (let q = 0.17; q < reach - 0.1; q += 0.17) A(k, Bx(t, 0.94, t), wood, s * (w / 2 - 0.04), y + 0.5, z + q);
}
function hillHouse(type) {
  const S = HILL_SPEC[type], { w, d, floors, kind, wood } = S, [wall, wk] = S.side, l = [], win = [], y0 = 0.22, base = skinOf(grp(l, 0, 0, 0, 0), { [wall]: wk }, SK.paint), A = (k, g, c, ...a) => base(as(k, g), c, ...a), W = glazed(grp(win, 0, 0, 0, 0)), eave = y0 + floors.reduce((a, b) => a + b, 0), hang = [], r = mulberry32(type * 53), green = [0x6a8a4a, 0xc9a352];
  const face = (x, z, ry) => [turned(base, x, 0, z, ry), turned(W, x, 0, z, ry)], FR = face(0, d / 2, 0), BK = face(0, -d / 2, Math.PI), RT = face(w / 2, 0, Math.PI / 2), LT = face(-w / 2, 0, -Math.PI / 2), pierced = ([G, g], ww, a, b, holes) => { wallWith(G, g, ww, a, b, holes, wall, wk); for (const o of holes) if (!o.bare) lattice(G, g, o, wood); };
  A(SK.stone, Bx(w + 0.18, 1.3, d + 0.18), 0x7d7567, 0, y0 - 0.65, 0); A(SK.stone, RB(1.7, 0.22, 0.6, 0.03), 0x8f8778, 0, 0.0, d / 2 + 0.3);
  if (!FINE) { A(wk, Bx(w, eave - y0, d), wall, 0, (y0 + eave) / 2, 0); if (kind === 'shop' || kind === 'tea') A(SK.wood, Bx(w - 0.6, eave - y0 - 0.1, 0.08), wood, 0, (y0 + eave) / 2, d / 2); }
  let y = y0; floors.forEach((h, k) => {
    const top = y + h, small = (x, ww, hh) => ({ x, y: y + 0.95, w: ww || 0.95, h: hh || 1.15 }), deck = S.deck && S.deck.includes(k);
    if (FINE) {
      pierced(BK, w, y, top, [small(-w * 0.24), small(w * 0.24)]); pierced(RT, d - 0.68, y, top, [small(0.9, 0.8, 1.0)]); pierced(LT, d - 0.68, y, top, [small(-0.9, 0.8, 1.0), small(1.1, 0.8, 1.0)]);
      if (kind === 'shop' || kind === 'tea') { /* 兩根石柱夾著整面木門窗 */
        for (const s of [-1, 1]) A(wk, Bx(0.34, h, 0.34), wall, s * (w / 2 - 0.17), y + h / 2, d / 2 - 0.17); const G = turned(base, 0, 0, d / 2, 0), g = turned(W, 0, 0, d / 2, 0), n = kind === 'tea' ? 6 : 4; timberFront(G, g, w - 0.68, y, h, n, wood, k ? (deck ? [2, 3] : []) : kind === 'tea' ? [2, 3] : [1]);
      } else {
        const door = k ? deck && { x: 0, y: y + 0.03, w: 1.5, h: 2.05, bare: true } : { x: kind === 'flat' ? -0.9 : 0, y: y + 0.02, w: kind === 'flat' ? 1.0 : 1.35, h: 2.15, bare: true }, wx = kind === 'flat' ? (k ? [] : [1.05]) : [-w * 0.32, w * 0.32], holes = wx.map(x => small(x, kind === 'flat' ? 1.5 : 1.15, 1.25)); if (door) holes.push(door); if (kind === 'lap' && k) holes.splice(0, 2, small(-2.05, 0.95, 1.2), small(2.05, 0.95, 1.2)); if (kind === 'flat' && k) holes.push(small(-1.75, 0.95, 1.2), small(1.75, 0.95, 1.2)); pierced(FR, w, y, top, holes);
        if (door) { const [G, g] = FR; for (const s of [-1, 1]) { const lw = door.w / 2 - 0.05, x = door.x + s * (lw / 2 + 0.01); G(as(SK.board, Bx(lw, door.h * (k ? 0.34 : 0.55), 0.06)), wood, x, door.y + door.h * (k ? 0.17 : 0.275), -0.16); const a = door.y + door.h * (k ? 0.36 : 0.57), b = door.y + door.h - 0.06; g(new THREE.PlaneGeometry(lw - 0.1, b - a), 0, x, (a + b) / 2, -0.17); for (const e of [-1, 1]) G(as(SK.paint, Bx(0.06, b - a, 0.06)), wood, x + e * (lw / 2 - 0.03), (a + b) / 2, -0.15); for (const v of [a, (a + b) / 2, b]) G(as(SK.paint, Bx(lw, 0.05, 0.05)), wood, x, v, -0.15); } for (const s of [-1, 1]) G(as(SK.wood, Bx(0.1, door.h, 0.3)), wood, door.x + s * (door.w / 2 - 0.02), door.y + door.h / 2, -0.12); G(as(wk === SK.brick ? SK.plaster : SK.stone, RB(door.w + 0.5, 0.24, 0.42, 0.02)), wk === SK.brick ? 0xd2c7b0 : 0xa59b89, door.x, door.y + door.h + 0.1, -0.12); }
        if (wk === SK.brick || wk === SK.stone) for (const o of holes) if (!o.bare) FR[0](as(SK.plaster, RB(o.w + 0.4, 0.2, 0.1, 0.02)), wk === SK.brick ? 0xd2c7b0 : 0xa59b89, o.x, o.y + o.h + 0.1, 0.02);
      }
      if (kind === 'flat') { const [G] = FR; for (const X of k ? [-1.75, 1.75] : [1.05]) { const ww = k ? 1.0 : 1.55; for (let i = 0; i <= 8; i++) G(as(SK.iron, Bx(0.018, 1.3, 0.018)), 0x5d6f68, X - ww / 2 + ww * i / 8, y + 1.55, 0.09); for (const v of [0.95, 1.3, 1.8, 2.18]) G(as(SK.iron, Bx(ww + 0.04, 0.022, 0.022)), 0x5d6f68, X, y + v, 0.09); G(as(SK.iron, new THREE.TorusGeometry(0.17, 0.011, 5, 20)), 0x5d6f68, X, y + 1.55, 0.1); } } /* 鐵窗花 */
    }
    if (S.skirt && S.skirt.includes(k)) { skirtRoof(A, w + 0.5, y + 0.06, d / 2 - 0.05, deck ? 1.35 : 1.0, S.roof[2], wood); for (let i = 0, n = kind === 'tea' ? 6 : 3; i < n; i++) hang.push([lerp(-w / 2 + 0.5, w / 2 - 0.5, i / (n - 1)), y - (deck ? 0.95 : 0.8), d / 2 + (deck ? 1.12 : 0.8)]); }
    if (deck) timberDeck(A, kind === 'flat' ? w - 0.2 : w - 0.1, y + (S.skirt ? 0.12 : 0.0), d / 2, kind === 'tea' ? 1.05 : 0.95, kind === 'flat' ? 0x4c5f5a : wood, kind === 'flat');
    if (deck && FINE) for (const X of [-w * 0.3, w * 0.12, w * 0.34]) blooms((g, c, ...a) => base(g, c, ...a), X, y + (S.skirt ? 1.08 : 0.96), d / 2 + 0.95, 0.8, 0.24, r, r() < 0.5 ? [0xb83a4e, 0xe4dccb] : [0xc2517a, 0xd9a63a], 42);
    y = top;
  });
  if (kind === 'flat') { /* 屋頂平台：女兒牆、水塔、鐵皮小間、曬衣繩 */
    for (const s of [-1, 1]) { A(wk, Bx(w, 0.85, 0.16), wall, 0, eave + 0.42, s * (d / 2 - 0.08)); A(wk, Bx(0.16, 0.85, d - 0.3), wall, s * (w / 2 - 0.08), eave + 0.42, 0); } A(SK.plaster, Bx(w, 0.1, d), 0x8f8c80, 0, eave + 0.05, 0); A(SK.lap, Bx(2.4, 1.95, 2.2), 0x8a9a92, -1.2, eave + 1.0, -2.1); A(SK.iron, Bx(2.8, 0.07, 2.7), 0x7a5a48, -1.2, eave + 2.05, -2.0, 0.1); A(SK.iron, Cy(0.52, 0.52, 1.15, 14), 0xb4bab8, 1.5, eave + 1.5, -2.2); for (const s of [-1, 1]) for (const q of [-1, 1]) A(SK.iron, Bx(0.05, 0.95, 0.05), 0x5a6462, 1.5 + s * 0.38, eave + 0.5, -2.2 + q * 0.38);
    if (FINE) { for (const v of [1.05, 1.95]) A(SK.iron, Cy(0.54, 0.54, 0.04, 14), 0x9aa2a0, 1.5, eave + v, -2.2); A(SK.iron, lathe([[0.52, 0], [0.4, 0.14], [0.12, 0.2], [0.12, 0.26], [0, 0.26]], 18), 0xaab0ae, 1.5, eave + 2.07, -2.2); A(SK.plaster, RB(w + 0.14, 0.1, 0.28, 0.02), 0xcfcabb, 0, eave + 0.88, d / 2 - 0.08); for (const s of [-1, 1]) A(SK.iron, Cy(0.02, 0.02, 1.9, 6), 0x7c8080, s * 2.1, eave + 0.95, 1.2); for (const q of [1.86]) A(SK.iron, Bx(4.2, 0.01, 0.01), 0xd9d4c4, 0, eave + q, 1.2); [0xe0dccf, 0x7f9ab0, 0xb4584a, 0xe0dccf, 0x9aa27a].forEach((c, i) => A(SK.leaf, Bx(0.55, 0.72, 0.012), c, -1.5 + i * 0.75, eave + 1.48, 1.2, 0.05)); for (const x of [-2, -1.2, 0.4]) { A(SK.plaster, Cy(0.16, 0.12, 0.26, 12), 0xa8603f, x, eave + 0.23, 2.9); blooms((g, c, ...a) => base(g, c, ...a), x, eave + 0.4, 2.9, 0.42, 0.42, r, green, 40); } }
    hang.push([-1.9, eave - 5.7 + 2.35, d / 2 + 0.25]);
  } else {
    const [axis, s, col] = S.roof, over = 1.3, span = (axis === 'x' ? d : w) + over, R = span / 1.732, len = (axis === 'x' ? w : d) + 0.9, H = 1.5 * R * s; roofOn(base, axis, R, len, s, col, 0, eave, 0, wall, 0.42);
    /* 紅磚厝的馬背山牆、石頭厝壓屋瓦的石塊、煙囪 */
    if (kind === 'brick') for (const e of [-1, 1]) { const o = [[-d / 2, 0], [d / 2, 0]]; for (let i = 0; i <= 14; i++) { const t = Math.PI * i / 14, q = Math.cos(t); o.push([q * d / 2, Math.min(H * (1 - Math.abs(q)) * 1.02 + 0.34, H * 0.8 + 0.1) + 0.5 * Math.max(0, 1 - (q / 0.42) ** 2)]); } A(SK.brick, plate(o, [], 0.3).rotateY(Math.PI / 2), wall, e * (w / 2 + 0.2), eave - 0.1, 0); if (FINE) { const p = o.slice(2).map(([z, v]) => [0, v + 0.03, -z]); A(SK.plaster, tube(p, 0.075, 6, false, 40), 0xd6cbb4, e * (w / 2 + 0.2), eave - 0.1, 0); } }
    if (kind === 'stone' && FINE) for (let i = 0; i < 16; i++) { const e = i % 2 ? 1 : -1, t = 0.35 + 0.55 * r(), a = Math.atan2(H, span / 2); A(SK.stone, RB(0.26 + r() * 0.12, 0.13, 0.2, 0.05), 0x8f8879, -w / 2 + 0.4 + (w - 0.8) * r(), eave + H * (1 - t) + 0.17, e * t * span / 2, e * a, r() * 3); }
    if (kind !== 'tea') { A(SK.brick, Bx(0.5, 1.5, 0.5), 0x8a5a48, w * 0.28, eave + H * 0.7, -d * 0.2); A(SK.stone, Bx(0.62, 0.1, 0.62), 0x6f6a62, w * 0.28, eave + H * 0.7 + 0.78, -d * 0.2); }
    if (axis === 'x') { if (kind !== 'tea') { skirtRoof(A, 2.3, y0 + 2.62, d / 2 - 0.02, 0.85, col, wood); for (const e of kind === 'shop' ? [] : [-0.8, 0.8]) hang.push([e, y0 + 1.95, d / 2 + 0.7]); } if (kind === 'tea') for (let i = 0; i < 6; i++) hang.push([lerp(-w / 2 + 0.5, w / 2 - 0.5, i / 5), eave - 0.75, d / 2 + 0.42]); }
    else { hang.push([-0.8, y0 + 1.9, d / 2 + 0.5], [0.8, y0 + 1.9, d / 2 + 0.5]); if (FINE) { for (const v of [0.35, 0.68]) A(SK.wood, Bx(w * (1 - v) * 0.98, 0.12, 0.1), wood, 0, eave + H * v, d / 2 + 0.05); A(SK.wood, Bx(0.13, H * 0.9, 0.1), wood, 0, eave + H * 0.45, d / 2 + 0.05); } }
    if (kind === 'tea' && FINE) for (const e of [-1, 1]) { A(SK.tile, limb([e * (len / 2 - 0.3), eave + H + 0.08, 0], [e * (len / 2 + 0.34), eave + H + 0.5, 0], 0.13, 0.05, 8), col); for (const z of [-1, 1]) A(SK.tile, limb([e * (len / 2 - 0.4), eave + 0.12, z * (span / 2 - 0.2)], [e * (len / 2 + 0.16), eave + 0.42, z * (span / 2 + 0.24)], 0.09, 0.03, 7), col); }
  }
  if (FINE) { S.hang = hang; const [G] = LT; downpipe(G, d / 2 - 0.75, eave - 0.05, 0, 0.4); if (kind !== 'tea') ivy(kind === 'flat' ? RT[0] : LT[0], -d * 0.18, 1.5, eave * 0.62, type * 7, 260, []); }
  if (!win.length) W(Bx(0.2, 0.2, 0.05), 0, 0, 1, d / 2);
  return { eave: 0.4, body: mergeGeos(l), win: mergeGeos(win) }; /* eave 小於 0.5：不套用城裡房子的換色 */
}
