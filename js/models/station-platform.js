/* 現代化的月台：樹狀鋼柱撐起的玻璃大雨棚、玻璃欄杆、電子時刻表、站名牌與月台設備 */
'use strict';

/* 站名牌，顏色跟著各地的配色。由上到下三排：月台用、大門用、大廳裡四間店的招牌；NAME_UV 是它們在貼圖上的範圍 */
const NAME_UV = { board: [0, 0.4406, 1, 1], gate: [0, 0.2, 1, 0.4406], shop: i => [i / 4, 0, (i + 1) / 4, 0.2] }, SHOP_TINT = ['#173a63', '#7a3328', '#2f5a4a', '#8a6430'];
function nameTex(name, sub, color) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const g = c.getContext('2d'), sans = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif', hex = '#' + new THREE.Color(color).getHexString();
  g.fillStyle = hex; g.fillRect(0, 0, 1024, 358); g.fillStyle = '#f4f6f6'; g.fillRect(0, 300, 1024, 10);
  g.beginPath(); g.arc(150, 152, 92, 0, 7); g.fill(); g.fillStyle = hex; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 138px ' + sans; g.fillText('1', 150, 160);
  g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.font = 'bold 136px ' + sans; g.fillText(name + '站', 292, 116, 560); g.font = '600 56px "Segoe UI",Helvetica,Arial,sans-serif'; g.fillText([...(sub || 'STATION')].join('\u200a'), 298, 232, 560);
  g.lineWidth = 16; g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(868, 152); g.lineTo(964, 152); g.moveTo(924, 108); g.lineTo(968, 152); g.lineTo(924, 196); g.stroke();
  g.fillStyle = '#1d2327'; g.fillRect(0, 358, 1024, 154); g.fillStyle = '#f7f1e2'; g.textAlign = 'center'; g.font = 'bold 92px ' + sans; g.fillText([...(name + '車站')].join('\u2006'), 268, 438, 420); g.font = '600 40px "Segoe UI",Helvetica,Arial,sans-serif'; g.fillText([...((sub || '') + ' STATION').trim()].join('\u200a'), 748, 442, 440);
  ['咖啡 Café', '旅人書店', '花與伴手禮', '便當・麵包'].forEach((s, i) => { g.fillStyle = SHOP_TINT[i]; g.fillRect(i * 256, 512, 256, 128); g.fillStyle = '#fbf5e6'; g.font = 'bold 40px ' + sans; g.fillText(s, i * 256 + 128, 578, 236); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
/* 電子時刻表：開往這條線上的其他車站 */
function departureTex(st) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 336; const g = c.getContext('2d'), sans = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif', r = mulberry32(Math.round(st.sc) ^ seed), names = [...stations.map(t => t.name), ...NAMES].filter((n, i, a) => n !== st.name && a.indexOf(n) === i);
  g.fillStyle = '#0c1013'; g.fillRect(0, 0, 1024, 336); g.fillStyle = '#e9b13a'; g.fillRect(0, 0, 1024, 50); g.textBaseline = 'middle'; g.fillStyle = '#14181b'; g.font = 'bold 30px ' + sans; [['時間 Time', 24], ['開往 To', 230], ['車種 Train', 560], ['月台', 780], ['備註', 890]].forEach(([t, x]) => g.fillText(t, x, 27));
  let m = 9 * 60 + Math.floor(r() * 40); for (let i = 0; i < 6; i++) {
    const y = 75 + i * 47; g.fillStyle = i % 2 ? '#12181c' : '#0c1013'; g.fillRect(0, y - 23, 1024, 47); m += 9 + Math.floor(r() * 24); g.font = 'bold 34px "Consolas",monospace'; g.fillStyle = '#ffc64a'; g.fillText(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), 24, y);
    g.font = 'bold 32px ' + sans; g.fillStyle = '#f2f4f2'; g.fillText(names[i % names.length], 230, y); g.font = '26px ' + sans; g.fillStyle = '#c9d2d4'; g.fillText(['區間車', '觀景列車', '蒸汽專車', '夜行列車'][Math.floor(r() * 4)], 560, y); g.fillText('1', 800, y); const late = i && r() < 0.2; g.fillStyle = late ? '#ff8a5c' : '#7fd694'; g.fillText(i ? late ? '晚5分' : '準點' : '進站中', 890, y);
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

/* ---------- 月台本體 ---------- */
/* 玻璃欄杆：pts 是一串地面上的點，每兩點之間一片玻璃 */
function glassRail(lists, pts, look) {
  const up = (p, h) => [p[0], p[1] + h, p[2]]; pts.forEach((p, i) => {
    stick(lists.S, up(p, 0), up(p, 1.06), 0.05, 0.05, look.frame, CLEAN); if (!i) return; const a = pts[i - 1], mix = (k, h) => [lerp(a[0], p[0], k), lerp(a[1], p[1], k) + h, lerp(a[2], p[2], k)];
    stick(lists.S, up(a, 1.08), up(p, 1.08), 0.065, 0.045, 0xa87848, SK.wood); stick(lists.S, up(a, 0.1), up(p, 0.1), 0.03, 0.04, look.frame, CLEAN);
    const [q, s, t, u] = [mix(0.05, 0.16), mix(0.95, 0.16), mix(0.95, 0.98), mix(0.05, 0.98)]; lists.G.push([rawGeo([...q, ...s, ...t, ...q, ...t, ...u]), 0]);
  });
}
function platformHQ(st, lists, look) {
  const sc = st.sc, end = st.plat, ramp = end.map(e => e % 1 === 0), base = -0.95, list = lists.S, edge = 0xc2bdb1; /* 遇到橋或隧道的那一端沒有斜坡，直接收成一面牆 */
  const fall = q => { const i = q < 0 ? 0 : 1, a = Math.abs(q) - end[i] + 7; return !ramp[i] || a < 0 ? 1 : lerp(1, 0.13, clamp(a / 7, 0, 1)); }; /* 兩端斜坡 */
  ribbon(list, [
    { o: 2.07, y: -0.95, c: look.base, k: SK.stone }, { o: 2.07, y: 0.83, c: edge, k: SK.plaster }, { o: 1.95, y: 0.83, c: edge, k: SK.stone, h: 9 },
    { o: 1.95, y: 1.03, c: 0xc9c4b8, k: SK.stone, h: 9 }, { o: 1.99, y: 1.07, c: 0xc9c4b8, k: SK.flag }, { o: 2.52, y: 1.07, c: 0xd6a22c, k: SK.tactile },
    { o: 2.92, y: 1.071, c: 0xa8a193, k: SK.flag }, { o: 5.3, y: 1.071, c: 0x807b73, k: SK.flag }, { o: 5.5, y: 1.071, c: 0xa8a193, k: SK.flag }, { o: 6.34, y: 1.071, c: edge, k: SK.flag }, { o: 6.66, y: 1.071, c: edge, k: SK.stone, h: 9 },
    { o: 6.66, y: 0.88, c: edge, k: SK.plaster }, { o: 6.58, y: 0.88, c: look.base, k: SK.stone }, { o: 6.58, y: -2.2 }
  ], sc, -end[0], end[1], 1, { fall, base });
  end.forEach((e, i) => { if (ramp[i]) return; const f = frameAt(sc + (i ? e : -e), 4.32); grp(list, f.x, f.y, f.z, f.hd)(as(SK.stone, Bx(4.5, 2.8, 0.3)), look.base, 0, -0.35, 0); });
  /* 月台後緣的玻璃欄杆：站房前面是整片平台，欄杆從平台的兩側開始 */
  [-1, 1].forEach((e, i) => { const from = st.half[i] + 0.6, to = end[i] - (ramp[i] ? 8 : 1.5), n = Math.max(1, Math.round((to - from) / 1.6)); glassRail(lists, range(0, n, 1).map(k => { const f = frameAt(sc + e * lerp(from, to, k / n), 6.52); return [f.x, f.y + 1.07, f.z]; }), look); });
}
/* 站房與月台之間的鋪石平台，跟著軌道的坡度走 */
function terraceHQ(st, lists, look) {
  const sc = st.sc, A = st.half.map(h => h + 0.6);
  /* 大門前只鋪到門口，軌道有坡度時地磚才不會穿進大廳 */
  for (const [a, b, inner] of [[-A[0], -4.2, 12.4], [-4.2, 4.2, 10.2], [4.2, A[1], 12.4]]) ribbon(lists.S, [{ o: 6.4, y: 1.066, c: 0xaea697, k: SK.flag }, { o: 8.2, y: 1.066, c: 0x807b73, k: SK.flag }, { o: 8.45, y: 1.066, c: 0xa8a193, k: SK.flag }, { o: inner, y: 1.066 }], sc, a, b, 0.9);
  for (const s of [-1, 1]) {
    const g = frameAt(sc + s * A[s < 0 ? 0 : 1], 9.1), G = grp(lists.S, g.x, g.y, g.z, g.hd); G(as(SK.stone, Bx(5.3, 3.4, 0.3)), look.base, 0, -0.82, -s * 0.1); G(as(SK.plaster, RB(5.3, 0.17, 0.42, 0.03)), look.dress, 0, 0.985, -s * 0.06);
    glassRail(lists, [6.62, 7.85, 9.1, 10.35, 11.6].map(o => { const f = frameAt(sc + s * (A[s < 0 ? 0 : 1] - 0.06), o); return [f.x, f.y + 1.07, f.z]; }), look);
  }
}

/* 燈帶照在月台上的光：長長一片，往兩側和兩頭漸漸變暗 */
const awningPool = keep(poolMat.clone()); awningPool.color.set(0xffd3a0);
function lightStrip(sc, q0, q1, o0, o1, mid) {
  const P = [], U = [], at = (q, o) => { const f = frameAt(sc + q, o), u = Math.max(0, q0 + 6 - q, q - q1 + 6) / 6, v = (o - mid) / Math.max(mid - o0, o1 - mid) * 0.8; return [[f.x, f.y + 1.095, f.z], [0.5 + u * 0.5, 0.5 + v * 0.5]]; }, qs = range(q0, q1, 1.5), os = range(o0, o1, 0.8);
  for (let i = 0; i + 1 < qs.length; i++) for (let j = 0; j + 1 < os.length; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { const [p, u] = at(qs[i + a], os[j + b]); P.push(...p); U.push(...u); }
  const g = rawGeo(P); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); world.add(new THREE.Mesh(g, awningPool));
}

/* ---------- 雨棚 ---------- */
/* 像展開的翅膀：立柱在月台後緣，長的一翼往軌道上方揚起，短的一翼蓋住平台前緣。o 是離軌道的距離，高度從軌面算 */
const CANOPY = { post: 6.2, front: 1.55, back: 8.0, glass: 4.9 };
const canopyTop = o => o < CANOPY.post ? 5.2 + 1.05 * Math.pow((CANOPY.post - o) / 4.65, 1.25) : 5.2 + 0.5 * Math.pow((o - CANOPY.post) / 1.8, 1.2);
const canopyDeep = o => o < CANOPY.post ? lerp(0.44, 0.12, (CANOPY.post - o) / 4.65) : lerp(0.44, 0.14, (o - CANOPY.post) / 1.8);
function canopyHQ(st, lists, look) {
  const sc = st.sc, [E0, E1] = st.roof, { post, front, back, glass } = CANOPY, at = (q, o, y) => { const f = frameAt(sc + q, o); return [f.x, f.y + y, f.z]; }, top = canopyTop, low = o => top(o) - 0.12 - canopyDeep(o), M = grp(lists.A, 0, 0, 0, 0), S = grp(lists.S, 0, 0, 0, 0);
  const line = (a, b, n) => range(0, n, 1).map(i => lerp(a, b, i / n)), steel = look.steel;
  /* 後半是鋅板屋面配木條天花，前半是玻璃；石拱門正前方整片都用玻璃，抬頭就看得到大鐘 */
  const solid = line(back, glass, 7), GAP = 6; for (const [a, b] of [[-E0, -GAP], [GAP, E1]]) {
    ribbon(lists.S, solid.slice().reverse().map((o, i) => ({ o, y: top(o) + 0.02, c: i < 7 ? 0x8d9698 : undefined, k: CLEAN })), sc, a, b, 1);
    ribbon(lists.A, solid.map((o, i) => ({ o, y: top(o) - 0.11, c: i < 7 ? look.soffit : undefined, k: SK.match })), sc, a, b, 1);
  }
  for (const [from, a, b, n] of [[front, -E0, E1, 8], [glass, -GAP, GAP, 6]]) ribbon(lists.G, line(from, from === front ? glass : back, n).map((o, i) => ({ o, y: top(o), c: i < n ? 0 : undefined, k: 0 })), sc, a, b, 1);
  for (let q = -E0; q < E1; q += 2) { /* 沿著月台的橫桿：前後緣是粗一點的邊樑 */
    for (const [o, w, h, d, c] of [[front, 0.1, 0.17, 0.02, steel], [back, 0.1, 0.17, 0.02, steel], [glass, 0.09, 0.16, 0.05, steel], [2.35, 0.05, 0.08, 0.05, steel], [3.2, 0.05, 0.08, 0.05, steel], [4.05, 0.05, 0.08, 0.05, steel]]) stick(lists.A, at(q, o, top(o) - d), at(q + 2, o, top(o) - d), w, h, c, CLEAN);
    stick(lists.S, at(q, post, 5.235), at(q + 2, post, 5.235), 0.24, 0.05, 0x6d7678, CLEAN); /* 天溝 */
    stick(lists.L, at(q + 0.12, 5.05, low(5.05) + 0.24), at(q + 1.88, 5.05, low(5.05) + 0.24), 0.06, 0.03, 0); /* 燈帶 */
  }
  for (let q = -E0; q <= E1 + 0.01; q += 1) { const p = line(front, glass, 5); for (let i = 0; i < 5; i++) stick(lists.A, at(q, p[i], top(p[i]) - 0.015), at(q, p[i + 1], top(p[i + 1]) - 0.015), 0.035, 0.05, steel, CLEAN); if (q % 2 === 0) for (const [a, b] of [[glass, post], [post, back]]) stick(Math.abs(q) < GAP ? lists.A : lists.S, at(q, a, top(a) + 0.04), at(q, b, top(b) + 0.04), 0.035, 0.05, Math.abs(q) < GAP ? steel : 0x7f888a, CLEAN); }
  /* 肋樑：越往外越薄，腹板上開減重孔 */
  const under = line(back - 0.02, front + 0.02, 22), web = [...under.map(o => [post - o, top(o) - 0.12]), ...under.slice().reverse().map(o => [post - o, low(o)])], holes = [5.35, 4.65, 3.98, 3.38, 2.85, 7.0].map(o => { const y = top(o) - 0.12 - canopyDeep(o) / 2, R = canopyDeep(o) * 0.29, dy = (top(o + 0.1) - top(o - 0.1)) / 0.2; return range(0, 13, 1).map(i => { const a = i / 14 * 6.2832, u = Math.cos(a) * R * 1.7; return [post - o + u, y - u * dy + Math.sin(a) * R]; }); });
  for (let q = 2 - E0; q <= E1 - 1.9; q += 4) { const f = frameAt(sc + q, post), A = grp(lists.A, f.x, f.y, f.z, f.hd); A(as(CLEAN, plate(web, holes, 0.07)), steel, 0, 0, 0); for (const [o, h] of [[0, 0.03]]) A(as(CLEAN, Bx(0.3, 0.5, 0.18)), steel, o, 4.86 + h, 0); }
  lightStrip(sc, -E0 - 1.5, E1 + 1.5, 2.0, 8.6, 4.9);
  /* 樹狀柱：一根主幹分出四根斜撐，各托住一根肋樑 */
  for (let q = 4 - E0; q <= E1 - 3.9; q += 8) {
    const f = frameAt(sc + q, post), A = grp(lists.A, f.x, f.y + 1.07, f.z, f.hd), knot = at(q, post, 3.75), limb_ = (a, b, r0, r1) => M(as(CLEAN, limb(a, b, r0, r1, 14)), steel, 0, 0, 0);
    A(as(CLEAN, lathe([[0.3, 0], [0.3, 0.03], [0.17, 0.05], [0.165, 0.3], [0.13, 2.55], [0.125, 2.6]], 24)), steel); A(as(CLEAN, Sp(0.155, 20, 12)), steel, 0, 2.68, 0); A(as(CLEAN, lathe([[0.18, 0.9], [0.18, 1.02]], 24)), 0xe0b13a);
    for (const e of [-2, 2]) for (const o of [4.3, 7.35]) { const b = at(q + e, o, low(o) + 0.05); limb_(knot, b, 0.082, 0.05); }
    S(as(CLEAN, limb(at(q + 0.24, post, 1.1), at(q + 0.24, post, 3.5), 0.04, 0.04, 10)), look.frame, 0, 0, 0);
  }
}

/* ---------- 月台設備 ---------- */
function platformThings(st, kit, look) {
  const sc = st.sc, r = mulberry32(Math.round(sc * 13) ^ seed), F_ = (q, o) => { const f = frameAt(sc + q, o); return kit.at(f, f.y + 1.07); }, { steel, frame, sign } = look, reach = q => st.roof[q < 0 ? 0 : 1], done = (F, g, c, ...a) => F(as(CLEAN, g), c, ...a);
  for (const q of [-34, -31.4, -24, -16.6, -15.4, -8, 8, 15.4, 16.6, 24, 31.4, 34]) if (Math.abs(q) < reach(q) - 2) benchModern(F_(q, 5.85).S, steel);
  /* 長方形花槽 */
  for (const q of [-38.4, -20, 20, 38.4]) if (Math.abs(q) < st.plat[q < 0 ? 0 : 1] - 8) { const { S } = F_(q, 5.95); S(as(CLEAN, RB(0.62, 0.52, 2.2, 0.03)), frame, 0, 0.27, 0); S(as(SK.gravel, Bx(0.54, 0.04, 2.1)), 0x3a2c20, 0, 0.52, 0); blooms(S, 0, 0.58, 0, 0.56, 2.1, r, [0xe9e4d6, 0xc93f56, 0x8a6bb0], 260); for (let i = 0; i < 4; i++) blooms(S, 0, 0.78, -0.75 + i * 0.5, 0.36, 0.36, r, [0x6f9a48], 60); }
  /* 站名牌與電子時刻表，吊在肋樑下 */
  const hang = (K, y, w, h, deep) => { done(K.S, RB(deep, h, w, 0.03), 0x1d2327, 0, y, 0); for (const s of [-1, 1]) done(K.S, limb([0, y + h / 2, s * w * 0.36], [0, 4.42, s * w * 0.36], 0.02, 0.02, 8), steel, 0, 0, 0); };
  for (const q of [-30, -14, 14, 30]) if (Math.abs(q) < reach(q)) { const K = F_(q, 4.1); hang(K, 3.05, 2.9, 0.98, 0.1); for (const s of [1, -1]) K.T(new THREE.PlaneGeometry(2.82, 0.93).rotateY(s * Math.PI / 2), NAME_UV.board, s * 0.053, 3.05, 0); }
  for (const q of [-22, -6, 6, 22]) if (Math.abs(q) < reach(q)) { const K = F_(q, 4.1); hang(K, 3.1, 2.7, 0.9, 0.16); for (const s of [1, -1]) K.D(new THREE.PlaneGeometry(2.6, 0.82).rotateY(s * Math.PI / 2), null, s * 0.083, 3.1, 0); }
  /* 雙面鐘 */
  { const K = F_(0, 4.1); done(K.S, limb([0, 3.7, 0], [0, 4.6, 0], 0.03, 0.03, 10), steel, 0, 0, 0); done(K.S, latheX([[0.5, -0.09], [0.56, -0.09], [0.57, 0], [0.56, 0.09], [0.5, 0.09]], 44), frame, 0, 3.15, 0); done(K.S, CyX(0.5, 0.5, 0.12, 40), 0xf4f2ea, 0, 3.15, 0); for (const s of [1, -1]) K.C(new THREE.CircleGeometry(0.52, 44).rotateY(s * Math.PI / 2), 0, s * 0.08, 3.15, 0); }
  /* 月台兩端的立牌 */
  for (const e of [-1, 1]) { const q = e * (reach(e) + 4.5); if (Math.abs(q) > st.plat[e < 0 ? 0 : 1] - 7) continue; const K = F_(q, 4.2); for (const s of [-1, 1]) done(K.S, RB(0.09, 2.75, 0.09, 0.02), frame, 0, 1.37, s * 1.62); done(K.S, RB(0.08, 1.05, 3.16, 0.02), 0x1d2327, 0, 2.15, 0); for (const s of [1, -1]) K.T(new THREE.PlaneGeometry(3.08, 1.0).rotateY(s * Math.PI / 2), NAME_UV.board, s * 0.043, 2.15, 0); }
  /* 自動販賣機：玻璃櫃裡一排排的瓶子 */
  for (const [q, c] of [[11.2, 0xe9ecec], [12.35, sign]]) { const K = F_(q, 6.0), P = (g, col, ...a) => done(K.S, g, col, ...a);
    P(RB(0.7, 1.9, 1.05, 0.05), c, 0, 1.0, 0); P(RB(0.05, 1.05, 0.86, 0.02), 0x15191b, 0.335, 1.32, 0); K.L(Bx(0.015, 0.1, 0.8), 0, 0.366, 1.8, 0); P(RB(0.05, 0.22, 0.6, 0.02), 0x15191b, 0.335, 0.4, 0); P(RB(0.04, 0.24, 0.14, 0.015), 0xc4c9cc, 0.345, 0.68, 0.38);
    for (let j = 0; j < 3; j++) { P(Bx(0.07, 0.02, 0.82), 0xc9c2b2, 0.36, 0.87 + j * 0.3, 0); for (let i = 0; i < 8; i++) P(lathe([[0, 0], [0.033, 0], [0.033, 0.13], [0.013, 0.18], [0.013, 0.22], [0, 0.22]], 10), [0x3f8b4a, 0xd5742c, 0xb02a22, 0xe9d27a, 0x3a78b0][(i + j * 2) % 5], 0.375, 0.88 + j * 0.3, -0.35 + i * 0.1); } }
  /* 售票機 */
  for (const q of [-10.6, -11.7]) { const K = F_(q, 6.05), P = (g, col, ...a) => done(K.S, g, col, ...a); P(RB(0.55, 1.75, 0.85, 0.04), 0xc4c9cc, 0, 0.92, 0); P(RB(0.56, 0.26, 0.86, 0.03), sign, 0, 1.68, 0); P(RB(0.04, 0.42, 0.6, 0.015), 0x15191b, 0.27, 1.26, 0, 0, 0, 0.12); K.L(Bx(0.012, 0.32, 0.48), 0, 0.294, 1.26, 0, 0, 0, 0.12); P(RB(0.05, 0.16, 0.3, 0.015), 0x15191b, 0.27, 0.72, -0.12); P(RB(0.05, 0.26, 0.12, 0.015), 0x2a3034, 0.27, 0.86, 0.27); }
  /* 分類回收桶 */
  for (const q of [-18, 10, 18]) { if (Math.abs(q) > reach(q)) continue; const { S } = F_(q, 6.0); [0x2f6fa8, 0x3f8b4a, 0x555c60].forEach((c, i) => { const z = (i - 1) * 0.46; done(S, RB(0.42, 0.92, 0.42, 0.04), 0xc4c9cc, 0, 0.5, z); done(S, RB(0.43, 0.16, 0.43, 0.03), c, 0, 0.93, z); done(S, Bx(0.02, 0.08, 0.24), 0x15191b, 0.215, 0.93, z); }); }
  /* 旅客的行李箱 */
  for (const [q, o, a, c] of [[-14.1, 5.4, 0.3, 0x2f5c86], [-13.7, 5.55, 0.6, 0xd9d4c8], [9.3, 5.4, -0.4, 0xa23b30], [25.4, 5.5, 0.2, 0x3a3f44], [-25.3, 5.4, 1.2, 0x3f6d55]]) { if (Math.abs(q) > reach(q)) continue; const G = turned(F_(q, o).S, 0, 0, 0, a), P = (g, col, ...p) => done(G, g, col, ...p); P(RB(0.42, 0.6, 0.25, 0.05), c, 0, 0.36, 0); for (const x of [-0.12, 0, 0.12]) P(RB(0.02, 0.5, 0.262, 0.008), new THREE.Color(c).multiplyScalar(0.75), x, 0.36, 0); for (const s of [-1, 1]) { P(limb([s * 0.1, 0.65, -0.07], [s * 0.1, 1.02, -0.07], 0.009, 0.009, 6), 0xb9bdbf, 0, 0, 0); for (const z of [-0.08, 0.08]) P(CyX(0.03, 0.03, 0.03, 10), 0x15191b, s * 0.16, 0.03, z); } P(RB(0.24, 0.03, 0.04, 0.01), 0x15191b, 0, 1.03, -0.07); }
}

/* ---------- 整座車站 ---------- */
function stationHQ(st, look) {
  const kit = stationKit(), { lists } = kit, pools = [], r = mulberry32(Math.round(st.sc * 7) ^ seed), f = frameAt(st.sc, 15);
  platformHQ(st, lists, look); terraceHQ(st, lists, look); canopyHQ(st, lists, look); platformThings(st, kit, look); mainHall(kit, f, look, st, r);
  [-1, 1].forEach((e, i) => {
    if (st.wing[i]) { const spot = q => { const g = frameAt(st.sc + e * q, 15); return kit.at(g, g.y + 1.07); }; glassWing(spot(HALL.half + WING.len / 2), look, r, i); endHouse(spot(HALL.half + WING.len + PAVILION.len / 2), look, e, r); }
    for (const q of st.wing[i] ? [3, HALL.half + 2.6, HALL.half + 7.95, HALL.half + WING.len + 4] : [3]) { const p = frameAt(st.sc + e * q, 9.4), slope = SF.t.y; pools.push({ x: p.x, z: p.z, r: 2.9, y: (X, Z) => p.y + 1.075 + ((X - p.x) * p.tx + (Z - p.z) * p.tz) * slope }); }
  });
  meshOf(lists.S, vcMat); meshOf(lists.M, hallMat); meshOf(lists.A, awningMat); meshOf(lists.L, lampMat, null, false); meshOf(lists.W, windowMat, null, false);
  const inside = meshOf(lists.N, hallMat); if (inside) TOWN_LOD.push([inside.geometry.boundingSphere.center, inside, 190]);
  const glass = meshOf(lists.G, hallGlass, null, false); if (glass) { glass.receiveShadow = false; glass.renderOrder = 1; }
  flatMesh(lists.C, clockMat); flatMesh(lists.T, signMat(nameTex(st.name, ROMA[st.name], look.sign))); flatMesh(lists.D, signMat(departureTex(st)));
  lightPools(pools);
}
