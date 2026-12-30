/* 寫實畫質的車站：磚砌月台、木造雨棚、月台設施與站房 */
'use strict';

const IRON = 0x24343c, STONE = 0xb9ad98, BRICK = 0x9c5b45, CREAM = 0xe6dcc4;
/* 棚頂垂板的一片：尖底、帶一個小圓孔。整排共用同一個模型 */
const DAGGER = (() => {
  const ring = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ring.push([Math.cos(a) * 0.027, -0.235 + Math.sin(a) * 0.027]); }
  const g = mergeGeos([[(() => { const p = as(SK.paint, sidePlate([[-0.072, 0], [-0.072, -0.27], [-0.045, -0.31], [0, -0.37], [0.045, -0.31], [0.072, -0.27], [0.072, 0]], [ring], 0.026)); bakeSkin(p, SK.paint); return p; })(), 0xffffff]]);
  g.userData.keep = true; return g;
})();
const canopyGlass = keep(TM({ color: 0xb9cfcb, transparent: true, opacity: 0.30, depthWrite: false, roughness: 0.12, envMapIntensity: 1.1, side: THREE.DoubleSide }));

/* 站牌：琺瑯牌面，上中文下羅馬字，底線指出兩個方向 */
function signTexHQ(name, sub) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 300; const g = c.getContext('2d');
  g.fillStyle = '#f1ead9'; g.fillRect(0, 0, 1024, 300); g.strokeStyle = '#1f3f63'; g.lineWidth = 16; g.strokeRect(16, 16, 992, 268); g.lineWidth = 3; g.strokeRect(34, 34, 956, 232);
  g.fillStyle = '#1b2733'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 128px "Noto Serif TC","PMingLiU","Microsoft JhengHei",serif'; g.fillText([...(name + '站')].join('\u2009'), 512, 122);
  g.font = '600 40px Georgia,serif'; g.fillStyle = '#43535f'; g.fillText([...(sub || 'STATION')].join('\u200a'), 512, 222);
  g.fillStyle = '#1f3f63'; for (const s of [-1, 1]) { g.fillRect(512 + s * 330 - 70, 219, 140, 6); g.beginPath(); g.moveTo(512 + s * 425, 222); g.lineTo(512 + s * 395, 206); g.lineTo(512 + s * 395, 238); g.fill(); }
  /* 邊緣的掉漆與水痕 */
  const r = mulberry32(name.charCodeAt(0)); for (let i = 0; i < 90; i++) { const e = r() < 0.5; g.fillStyle = 'rgba(96,62,36,' + (0.1 + r() * 0.35) + ')'; g.beginPath(); g.arc(e ? r() * 1024 : r() < 0.5 ? r() * 20 : 1004 + r() * 20, e ? (r() < 0.5 ? r() * 14 : 286 + r() * 14) : r() * 300, 1 + r() * 4, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(110,92,66,0.05)'; g.fillRect(r() * 1024, 0, 2 + r() * 9, 60 + r() * 240); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
/* 海報與時刻表：四格並排的一張圖 */
const POSTERS = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g = c.getContext('2d'), r = mulberry32(90);
  const art = [['#e9b872', '#c8573a', '#5a2f2c', '山 岳 之 旅'], ['#a9cfd6', '#3f7f86', '#1f4650', '湖 畔 夏 日'], ['#e6d9b6', '#7c9a5a', '#39512f', '森 林 列 車']];
  art.forEach(([sky, mid, dark, title], k) => {
    g.save(); g.translate(k * 256, 0); g.beginPath(); g.rect(0, 0, 256, 384); g.clip();
    g.fillStyle = sky; g.fillRect(0, 0, 256, 384); g.fillStyle = '#fbf1d8'; g.beginPath(); g.arc(178, 92, 34, 0, 7); g.fill();
    for (const [col, base, h] of [[mid, 190, 90], [dark, 240, 60]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 384); for (let i = 0; i <= 8; i++) g.lineTo(i * 32, base - (i % 2 ? h : h * 0.25) * (0.6 + r() * 0.5)); g.lineTo(256, 384); g.fill(); }
    g.fillStyle = '#2a1c18'; g.fillRect(40, 262, 60, 24); g.fillRect(88, 250, 16, 14); g.fillRect(106, 262, 50, 24); g.fillRect(162, 262, 50, 24); for (let x = 48; x < 210; x += 16) { g.beginPath(); g.arc(x, 288, 6, 0, 7); g.fill(); }
    g.fillStyle = '#f3e6c6'; g.fillRect(0, 312, 256, 72); g.fillStyle = dark; g.font = 'bold 34px "Microsoft JhengHei",serif'; g.textAlign = 'center'; g.fillText(title, 128, 358); g.strokeStyle = '#f3e6c6'; g.lineWidth = 12; g.strokeRect(0, 0, 256, 384); g.restore();
  });
  g.save(); g.translate(768, 0); g.fillStyle = '#eee7d4'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#1f3f63'; g.fillRect(0, 0, 256, 48); g.fillStyle = '#fff'; g.font = 'bold 28px "Microsoft JhengHei",serif'; g.textAlign = 'center'; g.fillText('時 刻 表', 128, 34);
  g.fillStyle = '#2c3338'; g.font = '17px Georgia'; for (let i = 0; i < 15; i++) { g.textAlign = 'left'; g.fillText((6 + i) + ':' + (10 + Math.floor(r() * 49)), 16, 76 + i * 20); g.fillRect(84, 71 + i * 20, 60 + r() * 60, 4); g.textAlign = 'right'; g.fillText((6 + i) + ':' + (10 + Math.floor(r() * 49)), 242, 76 + i * 20); } g.restore();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return keep(TM({ map: t, roughness: 0.5 }));
})();
function poster(F, x, y, z, ry, k, at) { /* F 是木框的清單，at 是世界座標的外框 */
  const w = 0.82, h = 1.2, G = turned(F, x, y, z, ry);
  for (const s of [-1, 1]) { G(as(SK.paint, Bx(0.07, h + 0.14, 0.06)), 0x4a2f20, s * (w / 2 + 0.03), 0, 0.02); G(as(SK.paint, Bx(w, 0.07, 0.06)), 0x4a2f20, 0, s * (h / 2 + 0.03), 0.02); }
  const g = new THREE.PlaneGeometry(w, h); for (let i = 0; i < 4; i++) g.attributes.uv.setX(i, (k + g.attributes.uv.getX(i)) / 4);
  g.rotateY(ry).translate(x, y, z); const m = new THREE.Mesh(g, POSTERS); m.position.set(at.x, at.y, at.z); m.rotation.y = at.ry; const n = [Math.sin(ry) * 0.02, Math.cos(ry) * 0.02]; g.translate(n[0], 0, n[1]); m.receiveShadow = true; world.add(m);
}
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
/* 牆上的瓦斯燈 */
function wallLamp(G, Lm, x, y) {
  G(as(SK.iron, tube([[x, y, 0], [x, y + 0.05, 0.18], [x, y + 0.24, 0.34], [x, y + 0.2, 0.42]], 0.016, 6)), IRON); G(as(SK.iron, RB(0.1, 0.26, 0.03, 0.01)), IRON, x, y, 0.015);
  G(as(SK.iron, lathe([[0.14, 0.03], [0.13, 0.05], [0.03, 0.15], [0, 0.17]], 14)), IRON, x, y + 0.02, 0.42); Lm(lathe([[0, -0.17], [0.05, -0.16], [0.075, -0.08], [0.09, 0.03], [0, 0.04]], 14), 0, x, y + 0.02, 0.42);
}

/* ---------- 月台 ---------- */
function platformHQ(st, list) {
  const sc = st.sc, open = q => { const i = idxOf(sc + q); return BR[i] < 0.02 && TUL[i] < 0.02; };
  const end = [-1, 1].map(s => open(s * 41) && open(s * 38) ? 41 : 34.5), base = -0.95;
  const fall = q => { const e = q < 0 ? end[0] : end[1], a = Math.abs(q); return e < 36 || a < 34 ? 1 : lerp(1, 0.13, clamp((a - 34) / 7, 0, 1)); }; /* 兩端斜坡 */
  ribbon(list, [
    { o: 2.07, y: -0.95, c: BRICK, k: SK.brick }, { o: 2.07, y: 0.83, c: STONE, k: SK.plaster }, { o: 1.95, y: 0.83, c: STONE, k: SK.stone, h: 9 },
    { o: 1.95, y: 1.03, c: 0xc6bca8, k: SK.stone, h: 9 }, { o: 1.99, y: 1.07, c: 0xc6bca8, k: SK.flag }, { o: 2.52, y: 1.07, c: 0xc99a2e, k: SK.tactile },
    { o: 2.92, y: 1.071, c: 0x9d9382, k: SK.flag }, { o: 6.34, y: 1.071, c: STONE, k: SK.flag }, { o: 6.66, y: 1.071, c: STONE, k: SK.stone, h: 9 },
    { o: 6.66, y: 0.88, c: STONE, k: SK.plaster }, { o: 6.58, y: 0.88, c: BRICK, k: SK.brick }, { o: 6.58, y: -2.2 }
  ], sc, -end[0], end[1], 1, { fall, base });
  end.forEach((e, i) => { if (e > 36) return; const f = frameAt(sc + (i ? e : -e), 4.32); grp(list, f.x, f.y, f.z, f.hd)(as(SK.brick, Bx(4.5, 2.8, 0.3)), BRICK, 0, -0.35, 0); });
  /* 鐵柵欄：柱頭有圓球，兩道橫桿之間是細直條 */
  const P = (q, dy) => { const f = frameAt(sc + q, 6.5); return [f.x, f.y + 1.07 + dy, f.z]; };
  for (let q = -33; q <= 33; q += 3) {
    if (q > -9 && q < 9) continue;
    const f = frameAt(sc + q, 6.5), F = grp(list, f.x, f.y + 1.07, f.z, f.hd);
    F(as(SK.iron, lathe([[0.07, 0], [0.07, 0.05], [0.036, 0.09], [0.034, 1.06], [0.055, 1.09], [0.055, 1.12], [0.02, 1.14], [0.045, 1.19], [0.03, 1.235], [0, 1.245]], 10)), IRON);
    if (q >= 33 || (q > -12 && q < 9)) continue;
    stick(list, P(q, 1.0), P(q + 3, 1.0), 0.045, 0.03, IRON); stick(list, P(q, 0.14), P(q + 3, 0.14), 0.04, 0.025, IRON);
    for (let k = 1; k < 20; k++) { const p = P(q + k * 0.15, 0); grp(list, p[0], p[1], p[2], f.hd)(as(SK.iron, Bx(0.016, 0.9, 0.016)), IRON, 0, 0.57, 0); }
  }
}
/* 站房與月台之間的鋪石平台，跟著軌道的坡度走 */
function terraceHQ(st, list) {
  const sc = st.sc, a = 8.1;
  ribbon(list, [{ o: 6.4, y: 1.066, c: 0xa39884, k: SK.flag }, { o: 11.7, y: 1.066 }], sc, -a, a, 0.9);
  for (const s of [-1, 1]) {
    const F0 = [6.6, 7.85, 9.1, 10.35, 11.6].map(o => { const f = frameAt(sc + s * a, o); return [f.x, f.y, f.z, f]; });
    const g0 = F0[2][3], G = grp(list, g0.x, g0.y, g0.z, g0.hd);
    G(as(SK.brick, Bx(5.3, 3.4, 0.3)), BRICK, 0, -0.82, -s * 0.1); G(as(SK.plaster, RB(5.3, 0.17, 0.42, 0.03)), STONE, 0, 0.985, -s * 0.06);
    for (const o of [-2.4, -0.8, 0.8, 2.4]) G(as(SK.iron, lathe([[0.07, 0], [0.07, 0.05], [0.036, 0.09], [0.034, 1.0], [0.055, 1.03], [0.02, 1.07], [0.045, 1.12], [0, 1.17]], 10)), IRON, o, 1.07, -s * 0.06);
    for (const y of [0.14, 0.95]) G(as(SK.iron, Bx(4.9, 0.03, 0.04)), IRON, 0, 1.07 + y, -s * 0.06); for (let k = 1; k < 32; k++) G(as(SK.iron, Bx(0.016, 0.82, 0.016)), IRON, -2.4 + k * 0.15, 1.61, -s * 0.06);
  }
}

/* ---------- 雨棚 ---------- */
function canopyHQ(st, list, lamps, pools, col) {
  const sc = st.sc, E = 26, glass = [], teeth = [], at = (q, o, y) => { const f = frameAt(sc + q, o); return [f.x, f.y + y, f.z]; };
  const top = o => 5.02 - Math.abs(o - 4.6) * 0.235, L0 = 2.32, L1 = 3.55, R1 = 5.65, R0 = 6.88, soffit = 0xcfc3a6;
  ribbon(list, [{ o: L0, y: top(L0) - 0.07, c: col, k: SK.iron, h: 9 }, { o: L0, y: top(L0), c: col, k: SK.iron }, { o: L1, y: top(L1), c: col, k: SK.iron, h: 9 }, { o: L1, y: top(L1) - 0.07 }], sc, -E, E, 1);
  ribbon(list, [{ o: R1, y: top(R1) - 0.07, c: col, k: SK.iron, h: 9 }, { o: R1, y: top(R1), c: col, k: SK.iron }, { o: R0, y: top(R0), c: col, k: SK.iron, h: 9 }, { o: R0, y: top(R0) - 0.07 }], sc, -E, E, 1);
  ribbon(list, [{ o: L1, y: top(L1) - 0.07, c: soffit, k: SK.match }, { o: L0, y: top(L0) - 0.07 }], sc, -E, E, 1);
  ribbon(list, [{ o: R0, y: top(R0) - 0.07, c: soffit, k: SK.match }, { o: R1, y: top(R1) - 0.07 }], sc, -E, E, 1);
  ribbon(glass, [{ o: L1, y: top(L1) - 0.03, c: 0, k: 0 }, { o: 4.6, y: 4.99, c: 0, k: 0 }, { o: R1, y: top(R1) - 0.03 }], sc, -E, E, 1);
  for (let q = -E; q <= E + 0.01; q += 0.65) { /* 鐵皮的立邊與玻璃的窗條 */
    for (const [a, b] of [[L0, L1], [R0, R1]]) stick(list, at(q, a, top(a) + 0.015), at(q, b, top(b) + 0.015), 0.028, 0.035, col);
    for (const b of [L1, R1]) stick(list, at(q, b, top(b) - 0.01), at(q, 4.6, 5.01), 0.034, 0.05, soffit, SK.paint);
  }
  for (let q = -E; q < E; q += 2) {
    stick(list, at(q, 4.6, 5.04), at(q + 2, 4.6, 5.04), 0.17, 0.09, col); /* 屋脊 */
    for (const o of [L1, R1]) stick(list, at(q, o, top(o) - 0.1), at(q + 2, o, top(o) - 0.1), 0.09, 0.14, soffit, SK.paint);
    for (const o of [L0 + 0.06, R0 - 0.06]) stick(list, at(q, o, top(o) - 0.14), at(q + 2, o, top(o) - 0.14), 0.05, 0.17, CREAM, SK.paint);
  }
  for (let q = -24; q <= 24; q += 2) for (const o of [L0 + 0.08, R0 - 0.08]) stick(list, at(q, o, top(o) - 0.12), at(q, 4.6, 4.9), 0.06, 0.11, soffit, SK.paint); /* 椽子 */
  /* 簷溝 */
  for (const [o, s] of [[L0 - 0.07, 1], [R0 + 0.07, -1]]) {
    const cup = []; for (let i = 0; i <= 6; i++) { const a = Math.PI * i / 6; cup.push({ o: o - s * Math.cos(a) * 0.065 * -1, y: top(L0) - 0.035 - Math.sin(a) * 0.065, c: IRON, k: SK.iron, h: 9 }); }
    if (s > 0) cup.reverse(); const out = cup.map(r => ({ ...r })), back = cup.slice().reverse().map(r => ({ ...r })); delete out[6].c; delete back[6].c;
    ribbon(list, out, sc, -E, E, 1); ribbon(list, back, sc, -E, E, 1);
  }
  /* 垂板 */
  const tooth = (x, y, z, ry, v) => { dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); teeth.push([dummy.matrix.clone(), new THREE.Color(CREAM).multiplyScalar(0.92 + v * 0.1)]); };
  for (let q = -E + 0.075, i = 0; q < E; q += 0.15, i++) for (const o of [L0 + 0.03, R0 - 0.03]) { const f = frameAt(sc + q, o); tooth(f.x, f.y + top(o) - 0.12, f.z, f.hd, (i * 7 % 5) / 5); }
  for (const e of [-E, E]) {
    for (let o = L0 + 0.1, i = 0; o < R0; o += 0.15, i++) { const f = frameAt(sc + e, o); tooth(f.x, f.y + top(o) - 0.12, f.z, f.hd + Math.PI / 2, (i * 3 % 5) / 5); }
    for (const o of [L0, R0]) stick(list, at(e, o, top(o) - 0.06), at(e, 4.6, 4.97), 0.07, 0.2, CREAM, SK.paint);
    const f = frameAt(sc + e, 4.6); grp(list, f.x, f.y, f.z, f.hd)(as(SK.iron, lathe([[0.07, 0], [0.07, 0.06], [0.025, 0.12], [0.06, 0.22], [0.02, 0.32], [0.012, 0.5], [0, 0.52]], 12)), IRON, 0, 5.04, 0);
  }
  flushIM(teeth, DAGGER, vcMat, true);
  const pane_ = meshOf(glass, canopyGlass, null, false); if (pane_) pane_.renderOrder = 1;
  /* 鑄鐵柱：柱座、束腰、柱頭與兩側托架 */
  for (let q = -24; q <= 24; q += 6) {
    const f = frameAt(sc + q, 4.6), F0 = grp(list, f.x, f.y + 1.07, f.z, f.hd), F = (g, ...a) => F0(as(SK.iron, g), ...a), Lm = grp(lamps, f.x, f.y + 1.07, f.z, f.hd);
    F(lathe([[0.21, 0], [0.21, 0.14], [0.165, 0.18], [0.155, 0.58], [0.175, 0.62], [0.12, 0.7], [0.088, 0.88]], 8), IRON);
    F(lathe([[0.086, 0.86], [0.072, 2.62], [0.11, 2.66], [0.11, 2.70], [0.078, 2.74], [0.085, 2.84], [0.15, 2.98], [0.17, 3.0], [0.17, 3.08], [0, 3.08]], 20), IRON);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; F(limb([Math.sin(a) * 0.083, 0.92, Math.cos(a) * 0.083], [Math.sin(a) * 0.071, 2.58, Math.cos(a) * 0.071], 0.012, 0.010, 5), IRON); }
    F(RB(0.13, 0.66, 0.13, 0.02), IRON, 0, 3.38, 0); F(RB(4.3, 0.13, 0.11, 0.02), IRON, 0, 3.2, 0);
    for (const s of [-1, 1]) {
      F(tube([[s * 0.08, 2.5, 0], [s * 0.42, 2.6, 0], [s * 0.86, 2.86, 0], [s * 1.14, 3.16, 0]], 0.032, 8), IRON); F(new THREE.TorusGeometry(0.17, 0.02, 6, 20), IRON, s * 0.33, 2.93, 0); F(new THREE.TorusGeometry(0.085, 0.017, 6, 16), IRON, s * 0.66, 3.04, 0);
      F(tube([[s * 0.2, 2.93, 0], [s * 0.3, 2.87, 0], [s * 0.38, 2.94, 0], [s * 0.32, 3.0, 0], [s * 0.28, 2.95, 0]], 0.012, 5), IRON); F(limb([0, 3.66, 0], [s * 2.15, 3.24, 0], 0.045, 0.045, 6), IRON);
    }
    if (q % 12) { F(limb([-2.32, 3.0, 0.07], [-0.1, 2.75, 0.07], 0.035, 0.035, 8), 0x5b6064); F(limb([-0.1, 2.75, 0.07], [-0.1, 0.15, 0.11], 0.035, 0.035, 8), 0x5b6064); continue; }
    /* 琺瑯燈罩 */
    F(Cy(0.012, 0.012, 0.42, 6), IRON, 1.3, 2.98, 0); F(lathe([[0.27, 0], [0.275, 0.015], [0.2, 0.07], [0.09, 0.13], [0.055, 0.2], [0.045, 0.24], [0, 0.25]], 24), 0x2f4a40, 1.3, 2.62, 0);
    F0(as(SK.paint, lathe([[0, 0.12], [0.085, 0.115], [0.19, 0.062], [0.268, 0.002]], 24)), 0xece6d6, 1.3, 2.61, 0); Lm(Sp(0.075, 12, 8), 0, 1.3, 2.64, 0);
    const p = frameAt(sc + q, 3.3), slope = SF.t.y; pools.push({ x: p.x, z: p.z, r: 3.1, y: (X, Z) => p.y + 1.075 + ((X - p.x) * p.tx + (Z - p.z) * p.tz) * slope });
  }
}

/* ---------- 月台設施 ---------- */
function suitcase(F, x, y, z, ry, w, h, d, col) {
  const G = turned(F, x, y, z, ry), strap = 0x3a2416; G(as(SK.paint, RB(w, h, d, 0.035)), col, 0, h / 2, 0);
  for (const s of [-1, 1]) { G(as(SK.paint, RB(0.045, h + 0.012, d + 0.014, 0.01)), strap, s * w * 0.28, h / 2, 0); G(as(SK.iron, Bx(0.05, 0.05, 0.012)), 0xb98f3c, s * w * 0.28, h * 0.62, d / 2 + 0.012); for (const t of [-1, 1]) G(as(SK.paint, RB(0.07, 0.07, 0.07, 0.02)), strap, s * (w / 2 - 0.03), h / 2 + t * (h / 2 - 0.03), d / 2 - 0.03); }
  G(as(SK.paint, tube([[-0.07, h, 0], [-0.06, h + 0.05, 0], [0.06, h + 0.05, 0], [0.07, h, 0]], 0.012, 6)), strap);
}
function churn(F, x, y, z) { F(as(SK.iron, lathe([[0, 0], [0.17, 0], [0.18, 0.02], [0.18, 0.06], [0.168, 0.08], [0.165, 0.42], [0.175, 0.44], [0.165, 0.47], [0.1, 0.6], [0.095, 0.68], [0.12, 0.7], [0.12, 0.73], [0.05, 0.76], [0, 0.765]], 24)), 0x9a9c9a, x, y, z); for (const s of [-1, 1]) F(as(SK.iron, tube([[s * 0.15, 0.5, 0], [s * 0.21, 0.56, 0], [s * 0.18, 0.63, 0], [s * 0.1, 0.62, 0]], 0.012, 5)), 0x8c8e8c, x, y, z); }
function benchHQ(F) {
  for (let i = 0; i < 6; i++) F(as(SK.wood, RB(0.066, 0.03, 1.9, 0.01)), 0x8a5a36, -0.2 + i * 0.077, 0.455 + (i === 5 ? -0.012 : 0), 0);
  for (let i = 0; i < 5; i++) F(as(SK.wood, RB(0.028, 0.072, 1.9, 0.01)), 0x8a5a36, -0.245 - i * 0.022, 0.57 + i * 0.092, 0, 0, 0, 0.2);
  for (const z of [-0.78, 0, 0.78]) { const I = g => F(as(SK.iron, g), IRON, 0, 0, z); I(tube([[0.24, 0, 0], [0.18, 0.13, 0], [0.24, 0.3, 0], [0.22, 0.43, 0], [-0.2, 0.43, 0], [-0.27, 0.6, 0], [-0.36, 1.0, 0]], 0.022, 8)); I(tube([[-0.28, 0, 0], [-0.17, 0.16, 0], [-0.24, 0.3, 0], [-0.2, 0.43, 0]], 0.022, 8)); if (z) { I(tube([[-0.29, 0.7, 0], [0.02, 0.7, 0], [0.24, 0.68, 0], [0.27, 0.6, 0], [0.2, 0.56, 0], [0.21, 0.44, 0]], 0.018, 8)); I(new THREE.TorusGeometry(0.07, 0.012, 6, 14).translate(0.04, 0.27, 0)); } }
}
function platformThings(st, list, lamps, wins) {
  const sc = st.sc, r = mulberry32(Math.round(sc * 13) ^ seed), F_ = (q, o) => { const f = frameAt(sc + q, o); return [grp(list, f.x, f.y + 1.07, f.z, f.hd), f]; };
  for (const q of [-15, -3, 9, 21]) benchHQ(F_(q, 5.7)[0]);
  /* 石花槽 */
  for (const q of [-30.4, 30.4, -27.6, 27.6]) { const [F] = F_(q, 5.85); F(as(SK.plaster, lathe([[0.29, 0], [0.31, 0.05], [0.27, 0.1], [0.33, 0.34], [0.4, 0.42], [0.4, 0.48], [0.34, 0.48], [0.33, 0.42], [0, 0.42]], 28)), 0xb6a98f); blooms(F, 0, 0.5, 0, 0.62, 0.62, r, [0xc93f56, 0xf0e2d0, 0xe59a3a], 90); }
  /* 自動販賣機：玻璃櫃裡一排排的瓶子 */
  { const [F, f] = F_(12, 6.15), Lm = grp(lamps, f.x, f.y + 1.07, f.z, f.hd), red = 0x8f2a22, P = (g, ...a) => F(as(SK.paint, g), ...a);
    P(RB(0.62, 1.8, 0.95, 0.05), red, 0, 0.96, 0); P(RB(0.56, 0.12, 0.9, 0.02), 0x2a2a2a, 0, 0.06, 0); P(RB(0.05, 0.98, 0.78, 0.02), 0x1b1512, 0.30, 1.28, 0); Lm(Bx(0.02, 0.13, 0.72), 0, 0.33, 1.70, 0);
    for (let j = 0; j < 3; j++) { P(Bx(0.07, 0.02, 0.74), 0xc9c2b2, 0.33, 0.86 + j * 0.27, 0); for (let i = 0; i < 7; i++) P(lathe([[0, 0], [0.032, 0], [0.032, 0.11], [0.013, 0.16], [0.013, 0.2], [0, 0.2]], 10), [0x3f6b3a, 0xb5642c, 0x6d2a22, 0xd9c27a][(i + j * 2) % 4], 0.345, 0.87 + j * 0.27, -0.31 + i * 0.103); }
    P(RB(0.06, 0.2, 0.5, 0.02), 0x15100e, 0.30, 0.42, 0); P(RB(0.05, 0.22, 0.14, 0.015), 0xb9b2a2, 0.305, 0.66, 0.34); }
  /* 垃圾桶：木條圍成的鐵框桶 */
  for (const q of [-9, 15]) { const [F] = F_(q, 6.0); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; F(as(SK.wood, RB(0.085, 0.72, 0.022, 0.008)), 0x5f4028, Math.sin(a) * 0.235, 0.44, Math.cos(a) * 0.235, 0, a, 0); } for (const y of [0.18, 0.7]) F(as(SK.iron, new THREE.TorusGeometry(0.25, 0.012, 6, 28).rotateX(Math.PI / 2)), IRON, 0, y, 0); F(as(SK.iron, lathe([[0.27, 0.8], [0.27, 0.84], [0.2, 0.9], [0.14, 0.92], [0.14, 0.8]], 28)), IRON); F(Cy(0.21, 0.2, 0.7, 14), 0x14110f, 0, 0.44, 0); }
  /* 雙面鐘 */
  { const [F, f] = F_(0, 3.6); F(as(SK.iron, tube([[0.0, 3.5, 0], [0, 3.35, 0], [0, 3.2, 0]], 0.022, 6)), IRON); F(as(SK.iron, latheX([[0.44, -0.1], [0.53, -0.1], [0.55, -0.07], [0.55, 0.07], [0.53, 0.1], [0.44, 0.1]], 40)), IRON, 0, 2.66, 0); for (const s of [-1, 1]) F(as(SK.iron, tube([[0, 3.2, s * 0.05], [0, 3.3, s * 0.24], [0, 3.2, s * 0.33], [0, 3.13, s * 0.24], [0, 3.17, s * 0.18]], 0.014, 6)), IRON);
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.46, 40).rotateY(s * Math.PI / 2), clockMat); m.position.set(f.x, f.y + 1.07 + 2.66, f.z); m.rotation.y = f.hd; m.translateX(s * 0.085); world.add(m); } }
  /* 站牌：棚下吊掛的與兩端立柱的 */
  const face = signMat(signTexHQ(st.name, ROMA[st.name]));
  const board = (F, f, y, w, h) => { const m = new THREE.Mesh(signGeo(w, h).scale(3.2, 1, 1), face); m.position.set(f.x, f.y + 1.07 + y, f.z); m.rotation.y = f.hd; m.receiveShadow = true; world.add(m); F(as(SK.paint, Bx(0.05, h - 0.02, w - 0.02)), 0x30383c, 0, y, 0); for (const s of [-1, 1]) { F(as(SK.paint, RB(0.1, 0.08, w + 0.16, 0.02)), 0x4b2f20, 0, y + s * (h / 2 + 0.03), 0); F(as(SK.paint, RB(0.1, h + 0.14, 0.08, 0.02)), 0x4b2f20, 0, y, s * (w / 2 + 0.03)); } };
  for (const q of [-12, 12]) { const [F, f] = F_(q, 4.0); for (const s of [-1, 1]) F(as(SK.iron, Cy(0.016, 0.016, 0.42, 6)), IRON, 0, 3.4, s * 1.1); board(F, f, 2.78, 2.7, 0.79); }
  for (const q of [-32, 32]) { const [F, f] = F_(q, 3.5); for (const s of [-1, 1]) { F(as(SK.paint, RB(0.14, 2.75, 0.14, 0.02)), 0x4b2f20, 0, 1.37, s * 1.68); F(as(SK.paint, lathe([[0.1, 0], [0.1, 0.05], [0.04, 0.09], [0.08, 0.17], [0, 0.24]], 14)), 0x4b2f20, 0, 2.74, s * 1.68); F(as(SK.stone, RB(0.26, 0.2, 0.26, 0.03)), STONE, 0, 0.08, s * 1.68); } board(F, f, 1.95, 3.1, 0.91); }
  /* 行李推車、散置的皮箱與牛奶罐 */
  { const [F] = F_(16.4, 5.4), w = 0x7d5434; for (let i = 0; i < 5; i++) F(as(SK.wood, RB(0.15, 0.035, 1.7, 0.01)), w, -0.34 + i * 0.17, 0.5, 0); for (const z of [-0.7, 0.7]) F(as(SK.wood, RB(0.86, 0.07, 0.08, 0.015)), w, 0, 0.445, z);
    for (const x of [-0.46, 0.46]) for (const z of [-0.48, 0.48]) { F(as(SK.iron, new THREE.TorusGeometry(0.21, 0.022, 8, 28).rotateY(Math.PI / 2)), IRON, x, 0.235, z); F(as(SK.iron, CyX(0.04, 0.04, 0.07, 10)), IRON, x, 0.235, z); for (let k = 0; k < 4; k++) F(as(SK.iron, Bx(0.018, 0.4, 0.022)), IRON, x, 0.235, z, k * Math.PI / 4); }
    F(as(SK.iron, tube([[-0.34, 0.5, -0.85], [-0.34, 1.05, -0.98], [0, 1.1, -1.0], [0.34, 1.05, -0.98], [0.34, 0.5, -0.85]], 0.02, 8)), IRON);
    suitcase(F, 0, 0.52, -0.42, 0.1, 0.72, 0.24, 0.46, 0x6a3f24); suitcase(F, 0.04, 0.77, -0.42, -0.15, 0.6, 0.2, 0.4, 0x8a6a42); suitcase(F, -0.02, 0.52, 0.38, 1.5, 0.66, 0.42, 0.22, 0x3b4a3c); suitcase(F, 0.22, 0.52, 0.42, 1.62, 0.5, 0.34, 0.18, 0x7a2f26); }
  { const [F] = F_(-20, 5.9); churn(F, 0, 0, 0); churn(F, 0.08, 0, 0.42); churn(F, -0.12, 0, -0.41); }
  { const [F] = F_(-13.2, 5.55); suitcase(F, 0, 0, 0, 1.3, 0.62, 0.42, 0.2, 0x8a5a32); suitcase(F, -0.26, 0, 0.2, 1.75, 0.46, 0.32, 0.17, 0x32404a); }
  /* 公布欄 */
  for (const [q, k] of [[-24, 3], [24, 0]]) { const [F, f] = F_(q, 6.25); for (const z of [-1.02, 1.02]) F(as(SK.paint, RB(0.09, 2.1, 0.09, 0.015)), 0x4a2f20, 0, 1.05, z); F(as(SK.paint, RB(0.05, 1.42, 1.96, 0.015)), 0x2f3d35, 0, 1.38, 0); F(as(SK.paint, Bx(0.34, 0.05, 2.3)), 0x4a2f20, 0.05, 2.16, 0, 0, 0, -0.16); for (const s of [-1, 1]) poster(F, 0.035, 1.38, s * 0.47, Math.PI / 2, s < 0 ? k : 1 + (k % 2), { x: f.x, y: f.y + 1.07, z: f.z, ry: f.hd }); }
}

/* ---------- 站房 ---------- */
/* 座標：+x 朝月台，地板在 y=0.6。兩層樓，門窗退進牆裡 */
function stationHouseHQ(st, f, y0, list, lamps, wins, style) {
  const F = grp(list, f.x, y0, f.z, f.hd), W = glazed(grp(wins, f.x, y0, f.z, f.hd)), Lm = grp(lamps, f.x, y0, f.z, f.hd), { wall, trim, roof, timber, town } = style, r = mulberry32(Math.round(st.sc * 7) ^ seed);
  const brick = !timber && r() < 0.5, wc = brick ? [0x9c5a45, 0xa4684c, 0x8a5040][Math.floor(r() * 3)] : wall, wk = timber ? SK.lap : brick ? SK.brick : SK.plaster, dress = timber ? trim : brick ? 0xd2c4a6 : 0xcfc2a8, frame = timber ? trim : 0xe9e1cf, door = timber ? 0x34503f : 0x2f4a3f, rise = timber ? 0 : 0.575;
  const at = { x: f.x, y: y0, z: f.z, ry: f.hd }, sides = [[3.5, 0, Math.PI / 2, 15], [-3.5, 0, -Math.PI / 2, 15], [0, 7.5, 0, 6.32], [0, -7.5, Math.PI, 6.32]];
  F(as(SK.stone, Bx(7.36, 5.2, 15.36)), 0x958a78, 0, -2.13, 0); F(as(SK.plaster, RB(7.5, 0.16, 15.5, 0.04)), dress, 0, 0.52, 0); F(as(SK.match, Bx(6.3, 0.05, 14.3)), 0x5a4030, 0, 7.36, 0);
  sides.forEach(([X, Z, ry, w], k) => {
    const G = turned(F, X, 0, Z, ry), g = turned(W, X, 0, Z, ry), L_ = turned(Lm, X, 0, Z, ry), long = k < 2, xs = long ? [-5.75, -3.2, 3.2, 5.75] : [-1.75, 1.75], up = long ? [-5.75, -2.9, 0, 2.9, 5.75] : [-1.75, 1.75], holes = [], D = { x: 0, y: 0.6, w: 1.9, h: 2.95, rise: timber ? 0 : 0.95 };
    for (const x of xs) holes.push({ x, y: 1.5, w: 1.15, h: 2.05, rise, cols: 2, rows: 4 }); for (const x of up) holes.push({ x, y: 4.85, w: 1.05, h: 1.7, rise: 0, cols: 2, rows: 4 });
    wallWith(G, g, w, 0.45, 7.42, long ? holes.concat([D]) : holes, wc, wk); for (const o of holes) sash(G, g, o, frame, dress, !timber);
    if (long) { doubleDoor(G, g, D, frame, door, dress); for (const s of [-1, 1]) wallLamp(G, L_, s * 1.55, 2.75); }
    /* 腰線與簷下的托石 */
    const span = w + (long ? 0.14 : 0.82); G(as(SK.plaster, RB(span, 0.2, 0.14, 0.03)), dress, 0, 4.3, 0.05); G(as(SK.plaster, RB(span, 0.09, 0.22, 0.03)), dress, 0, 4.42, 0.07);
    if (long) { G(as(SK.plaster, RB(span + 0.2, 0.17, 0.3, 0.04)), dress, 0, 7.36, 0.1); for (let q = -7.2; q <= 7.21; q += 0.6) { G(as(SK.paint, RB(0.13, 0.2, 0.42, 0.03)), trim, q, 7.17, 0.2); G(as(SK.paint, RB(0.13, 0.14, 0.2, 0.03)), trim, q, 7.02, 0.1); } }
    else { const n = turned(F, X, 0, Z, ry); n(as(SK.plaster, latheZ([[0.5, 0], [0.74, 0], [0.76, 0.05], [0.7, 0.1], [0.52, 0.08]], 32)), dress, 0, 8.95, 0.15); g(new THREE.CircleGeometry(0.54, 28), 0, 0, 8.95, 0.17); G(as(SK.plaster, RB(8.3, 0.16, 0.4, 0.04)), dress, 0, 7.36, 0.1); for (const a of [0, Math.PI / 2]) n(as(SK.paint, Bx(0.045, 1.05, 0.05)), frame, 0, 8.95, 0.19, 0, 0, a);
      /* 山牆的雕花封簷 */
      for (const s of [-1, 1]) { const a = Math.atan2(4.0, 4.2) * -s; for (let q = 0; q < 13; q++) { const t = (q + 0.5) / 13; n(as(SK.paint, RB(0.3, 0.2, 0.05, 0.02)), trim, s * (4.42 - t * 4.3), 7.33 + t * 4.02 - 0.12, 0.74, 0, 0, a); } }
      n(as(SK.paint, RB(0.13, 1.25, 0.13, 0.02)), trim, 0, 10.95, 0.74); n(as(SK.paint, lathe([[0.1, 0], [0.04, 0.08], [0.09, 0.2], [0, 0.42]], 12)), trim, 0, 11.55, 0.74); n(as(SK.paint, RB(2.0, 0.11, 0.1, 0.02)), trim, 0, 10.5, 0.74); }
  });
  /* 轉角：石造用隅石，木造用角板 */
  for (const cx of [-1, 1]) for (const cz of [-1, 1]) {
    if (timber) { F(as(SK.paint, RB(0.3, 6.7, 0.3, 0.02)), trim, cx * 3.42, 4.05, cz * 7.42); continue; }
    for (let j = 0; j < 19; j++) { const a = j % 2 ? 0.62 : 0.38, b = j % 2 ? 0.38 : 0.62, y = 0.92 + j * 0.345; if (y > 4.1 && y < 4.5) continue; F(as(SK.plaster, RB(a, 0.325, b, 0.02)), new THREE.Color(dress).multiplyScalar(0.86 + r() * 0.16), cx * (3.55 - a / 2), y, cz * (7.55 - b / 2)); }
  }
  /* 屋頂、脊飾、煙囪 */
  const rr = 8.4 / 1.732; roofOn(skinOf(F, { [wc]: wk }), 'z', rr, 16.4, 0.55, roof, 0, 7.45, 0, wc, 0.55);
  const ridge = 7.45 + 1.5 * rr * 0.55 + 0.17; for (let q = -7.9; q <= 7.91; q += 0.316) { if (Math.abs(q) < 1.35) continue; F(as(SK.iron, Bx(0.02, 0.2, 0.02)), IRON, 0, ridge + 0.08, q); F(as(SK.iron, new THREE.TorusGeometry(0.075, 0.012, 5, 10).rotateY(Math.PI / 2)), IRON, 0, ridge + 0.13, q + 0.158); F(as(SK.iron, Co(0.03, 0.11, 6)), IRON, 0, ridge + 0.23, q); } for (const s of [-1, 1]) F(as(SK.iron, Bx(0.025, 0.02, 6.6)), IRON, 0, ridge + 0.04, s * 4.62);
  for (const z of [-5, 5]) { F(as(SK.brick, Bx(0.62, 3.3, 1.02)), 0x8f523e, -1.4, 9.7, z); for (const [w, d, y, h] of [[0.74, 1.14, 11.2, 0.15], [0.86, 1.26, 11.35, 0.15], [0.74, 1.14, 11.5, 0.15]]) F(as(SK.brick, Bx(w, h, d)), 0x86503e, -1.4, y, z); F(as(SK.plaster, RB(0.8, 0.09, 1.2, 0.03)), 0x8d8577, -1.4, 11.62, z); for (const d of [-0.3, 0, 0.3]) F(as(SK.plaster, lathe([[0.12, 0], [0.13, 0.05], [0.095, 0.1], [0.085, 0.42], [0.11, 0.46], [0.11, 0.5], [0.07, 0.5]], 16)), 0xa1593b, -1.4, 11.66, z + d); F(as(SK.iron, Bx(0.72, 0.05, 1.12)), 0x6a6d6e, -1.4, 9.36, z, 0, 0, -0.75); }
  for (const x of [-3.72, 3.72]) for (const z of [-7.15, 7.15]) { F(as(SK.iron, limb([x, 0.1, z], [x, 7.0, z], 0.05, 0.05, 10)), 0x50585c); F(as(SK.iron, limb([x, 7.0, z], [Math.sign(x) * 4.22, 7.38, z], 0.05, 0.05, 10)), 0x50585c); for (const y of [1.2, 3.2, 5.2, 6.9]) F(as(SK.iron, RB(0.14, 0.05, 0.16, 0.01)), 0x50585c, x - Math.sign(x) * 0.02, y, z); }
  /* 鐘塔 */
  F(as(wk, Bx(2.2, 3.6, 2.2)), wc, 0, 10.9, 0); F(as(SK.plaster, RB(2.5, 0.16, 2.5, 0.04)), dress, 0, 12.7, 0); F(as(SK.plaster, RB(2.7, 0.12, 2.7, 0.04)), dress, 0, 12.83, 0); for (const cx of [-1, 1]) for (const cz of [-1, 1]) F(as(SK.plaster, RB(0.3, 3.6, 0.3, 0.03)), dress, cx * 1.0, 10.9, cz * 1.0);
  F(as(SK.tile, Co(2.05, 2.3, 4)), roof, 0, 14.03, 0, 0, Math.PI / 4); F(as(SK.iron, Cy(0.022, 0.03, 1.5, 8)), IRON, 0, 15.8, 0); F(as(SK.iron, Sp(0.09, 12, 8)), 0xb98f3c, 0, 15.3, 0); F(as(SK.iron, Bx(0.9, 0.02, 0.02)), IRON, 0, 16.0, 0); F(as(SK.iron, Bx(0.02, 0.02, 0.9)), IRON, 0, 16.0, 0); F(as(SK.iron, plate([[-0.5, 0], [0.32, 0.03], [0.3, 0.12], [0.6, 0], [0.3, -0.12], [0.32, -0.03]], [], 0.02)), 0xb98f3c, 0, 16.42, 0, 0, 0.7, 0);
  for (const ry of [Math.PI / 2, -Math.PI / 2]) { const G = turned(F, Math.sin(ry) * 1.1, 0, Math.cos(ry) * 1.1, ry); G(as(SK.iron, latheZ([[0.74, 0], [0.86, 0], [0.88, 0.05], [0.84, 0.11], [0.76, 0.12], [0.74, 0.06]], 40)), 0x3a3f40, 0, 11.68, 0.02); const m = new THREE.Mesh(new THREE.CircleGeometry(0.76, 40).rotateY(ry).translate(Math.sin(ry) * 1.17, 0, Math.cos(ry) * 1.17), clockMat); m.position.set(f.x, y0 + 11.68, f.z); m.rotation.y = f.hd; world.add(m); }
  /* 門前雨庇 */
  { const G = turned(F, 3.5, 0, 0, Math.PI / 2), w = 6.4; for (const s of [-1, 1]) { G(as(SK.iron, tube([[s * 2.6, 2.95, 0.02], [s * 2.6, 3.0, 0.5], [s * 2.6, 3.3, 1.2], [s * 2.6, 3.62, 1.75]], 0.032, 8)), IRON); G(as(SK.iron, new THREE.TorusGeometry(0.2, 0.02, 6, 20).rotateY(Math.PI / 2)), IRON, s * 2.6, 3.52, 0.38); G(as(SK.iron, new THREE.TorusGeometry(0.11, 0.016, 6, 16).rotateY(Math.PI / 2)), IRON, s * 2.6, 3.55, 0.76); G(as(SK.iron, RB(0.06, 0.06, 1.9, 0.01)), IRON, s * 2.6, 3.75, 0.95, 0.06); }
    G(as(SK.iron, Bx(w, 0.05, 2.1)), roof, 0, 3.98, 1.02, 0.14); G(as(SK.match, Bx(w - 0.1, 0.03, 2.0)), 0xcfc3a6, 0, 3.94, 1.02, 0.14); for (let q = -w / 2; q <= w / 2 + 0.01; q += 0.53) G(as(SK.iron, Bx(0.03, 0.05, 2.1)), roof, q, 4.02, 1.02, 0.14); G(as(SK.paint, Bx(w, 0.16, 0.05)), CREAM, 0, 3.8, 2.06);
    const teeth = []; for (let q = -w / 2 + 0.075, i = 0; q < w / 2; q += 0.15, i++) { const c = Math.cos(f.hd), s = Math.sin(f.hd), X = 3.5 + 2.06, Z = -q; dummy.position.set(f.x + X * c + Z * s, y0 + 3.78, f.z - X * s + Z * c); dummy.rotation.set(0, f.hd, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); teeth.push([dummy.matrix.clone(), new THREE.Color(CREAM).multiplyScalar(0.92 + (i * 7 % 5) / 50)]); } flushIM(teeth, DAGGER, vcMat, true);
    /* 大站名牌 */
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.0).rotateY(Math.PI / 2), signMat(signTexHQ(st.name, ROMA[st.name]))); m.position.set(f.x, y0 + 4.5, f.z); m.rotation.y = f.hd; m.translateX(5.0); m.receiveShadow = true; world.add(m);
    G(as(SK.paint, RB(3.52, 1.12, 0.08, 0.03)), 0x4b2f20, 0, 4.5, 1.45); for (const s of [-1, 1]) G(as(SK.iron, limb([s * 1.5, 4.95, 1.42], [s * 1.5, 5.3, 0.05], 0.018, 0.018, 6)), IRON);
    /* 牆邊的長椅、海報、吊籃 */
    for (const s of [-1, 1]) { const B = turned(F, 3.95, 0.61, s * 6.95 - s * 2.5, 0); benchHQ(B); poster(F, 3.53, 2.55, s * 2.2, Math.PI / 2, s < 0 ? 3 : 2, at); G(as(SK.iron, lathe([[0, 0], [0.12, 0.03], [0.19, 0.13], [0.2, 0.18]], 18)), 0x4a3a2a, s * 1.9, 3.0, 1.75); for (let q = 0; q < 3; q++) G(as(SK.iron, limb([s * 1.9 + Math.sin(q * 2.09) * 0.19, 3.18, 1.75 + Math.cos(q * 2.09) * 0.19], [s * 1.9, 3.85, 1.75], 0.006, 0.006, 4)), IRON); blooms(G, s * 1.9, 3.2, 1.75, 0.5, 0.5, r, [0xc8405e, 0xf3e6ef, 0x8a5bb0], 70); } }
  /* 面向市街的石階 */
  { const G = turned(F, -3.5, 0, 0, -Math.PI / 2); let n = 4; /* 一階一階往下，直到碰到地面 */
    while (n < 24) { const e = frameAt(st.sc, 18.5 + 0.62 + (n - 1) * 0.3); if (y0 + 0.595 - (n - 1) * 0.2 < terrainH(e.x, e.z) + 0.1) break; n++; }
    const X1 = 0.65 + 0.3 * n, y1 = 0.72 - (X1 - 0.55) * 2 / 3, low = y1 - 1.5; for (let i = 0; i < n; i++) G(as(SK.flag, RB(3.0, 0.42, 0.34, 0.02)), 0xaaa08d, 0, 0.385 - i * 0.2, 0.62 + i * 0.3); G(as(SK.flag, RB(3.0, 1.2, 0.7, 0.02)), 0xaaa08d, 0, -0.005, 0.2); for (const s of [-1, 1]) { G(as(SK.stone, sidePlate([[0, 0.72], [0.55, 0.72], [X1, y1], [X1, low], [0, low]], [], 0.32)), 0x958a78, s * 1.68, 0, 0); G(as(SK.plaster, RB(0.44, 0.13, Math.hypot(X1 - 0.55, 0.72 - y1) + 0.12, 0.03)), dress, s * 1.68, (0.72 + y1) / 2 + 0.07, (0.55 + X1) / 2, 0.588); G(as(SK.plaster, lathe([[0.2, 0], [0.24, 0.05], [0.18, 0.12], [0.26, 0.38], [0.32, 0.44], [0.27, 0.46], [0, 0.42]], 24)), dress, s * 1.68, 0.76, 0.28); blooms(G, s * 1.68, 1.24, 0.28, 0.5, 0.5, r, [0xc93f56, 0xf2dcc0], 60); }
    // 站前廣場與人行道由 stationGarden 一起鋪設。
  }
}
