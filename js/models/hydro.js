/* 水力發電站：挑一段又深又窄的峽谷，築一座高壩把河攔成水庫（壩在 dam.js）。壩腳的一邊是溢洪道，另一邊是臨水的石造廠房，
   水從五條壓力鋼管衝下來發電，再從廠房底下的拱洞流回河裡，電則由高壓電塔送進城。
   零件在 hydro-parts.js。用自己的亂數，不影響其他東西 */
'use strict';

/* 座標：原點是壩頂弧線的中點在河面上的位置，+z 是下游，y=0 是河面。side 是廠房在哪一邊；廠房那塊地另有自己的 u、v（u 往外、v 往下游）。
   x、hw 是那塊地的位置和半寬，floor 地坪的高度，hall 廠房的中心，yard 變電場的中心。lake 是水庫淹到的範圍 */
const HYDRO = { view: null, lake: null, x: 29, hw: 38, floor: 5.6, hall: -9, yard: 29 };
function resetHydro() { HYDRO.view = HYDRO.lake = null; }

/* ---------- 選地點 ---------- */
/* 沿著大河找：兩岸要夠高、夾得夠緊，下游開闊而且火車上看得到，壩後的水不能淹到鐵道或從別的山谷漏掉。傳回溢洪道的水流經過的點 */
function planHydro() {
  const H = HYDRO, rows = [], free = (q, m) => trackDist(...q) > m && !townSpot(...q) && !onStation(...q, 20) && !onWest(...q, 4), eyes = range(0, Ns - 1, 24).map(Math.floor).filter(i => TUL[i] < 0.1);
  let n = 1; while (n < rivX.length && Math.hypot(rivX[n] - rivX[n - 1], rivZ[n] - rivZ[n - 1]) < 12) n++; /* 第一條河比較寬 */
  for (let i = 8; i < n - 8; i += 4) {
    const x = rivX[i], z = rivZ[i], far = trackDist(x, z); if (Math.max(Math.abs(x), Math.abs(z)) > 2100 || far < 120 || far > 760 || !free([x, z], 120)) continue;
    for (const d of [-1, 1]) {
      const ry = Math.atan2((rivX[i + 5] - rivX[i - 5]) * d, (rivZ[i + 5] - rivZ[i - 5]) * d), c = Math.cos(ry), s = Math.sin(ry), at = (X, Z) => [x + X * c + Z * s, z - X * s + Z * c], ground = (X, Z) => coarseY(...at(X, Z)) - waterY;
      let open = 0; for (const Z of [70, 110, 150, 190, 230]) if (ground(0, Z) < 3) open++; if (open < 2) continue; let seen = -1;
      for (const P of [70, 64, 58, 52, 46]) {
        const ends = [-1, 1].map(e => { for (let u = 51; u < 168; u += 3) if (Math.min(ground(...damAt(e * u, -2)), ground(...damAt(e * u, 9))) > P + DAM.deck + 1) return u + 9; return 0; }); if (!ends[0] || !ends[1] || ends[0] + ends[1] > 275) continue;
        if (![[-ends[0], 20], [-ends[0] / 2, 60], [0, 120], [ends[1] / 2, 60], [ends[1], 20], [50, 110], [-50, 110]].every(q => free(at(...q), 46))) continue;
        if (seen < 0) { seen = 0; for (const k of eyes) { const ex = TP[k * 3], ez = TP[k * 3 + 2]; if ((ex - x) * s + (ez - z) * c < 30 || Math.hypot(ex - x, ez - z) > 1100) continue; for (const [X, h] of [[-42, 50], [0, 30], [42, 50]]) { const q = at(X, 10); let clear = true; for (let u = 0.05; u < 0.96 && clear; u += 0.06) clear = coarseY(lerp(ex, q[0], u), lerp(ez, q[1], u)) < lerp(TP[k * 3 + 1] + 3.5, waterY + h, u); if (clear) seen++; } } }
        const zc = damFront(41, P + DAM.deck - H.floor) + 18.5, digs = [-1, 1].map(e => { let m = 0; for (const u of [-34, -12, 10, 34]) for (const v of [-22, -6, 10]) m += Math.max(0, ground(e * (H.x + u), zc + v) - H.floor) / 12; return m; }), side = digs[0] < digs[1] ? -1 : 1;
        rows.push({ x, z, y: waterY, ry, at, to: (X, Z) => [(X - x) * c - (Z - z) * s, (X - x) * s + (Z - z) * c], side, zc, P, ends, hall: side * (H.x + H.hall), score: 0.55 * Math.min(seen, 90) + 1.0 * P + 5 * open - 0.12 * (ends[0] + ends[1]) - 0.9 * digs[side > 0 ? 1 : 0] - 0.04 * Math.abs(far - 330) + 9 * (0.6 * Math.abs(s) + 0.35 * c) }); /* 最後一項：朝南或朝東西的壩面曬得到太陽 */
      }
    }
  }
  const C = rows.sort((a, b) => b.score - a.score).slice(0, 40).find(q => H.lake = floodValley(q, q.P, free)); if (!C) return null; H.view = C;
  /* 替廠房挖出平地，再把溢洪道和尾水前面的河床挖深 */
  const e = C.side, X0 = -e * DAM.gate, W = spillway(C.P), Z0 = damAt(Math.asin(X0 / DAM.bend) * DAM.bend, 0)[1], pad = (X, Z, hw, hd, o) => { const q = C.at(X, Z); levelGround(Object.assign({ x: q[0], z: q[1], ry: C.ry, hw, hd, flat: 0 }, o)); westLot(q[0], q[1], C.ry, hw + 5, hd + 5, true); };
  pad(e * H.x, C.zc - 5.5, H.hw + 1.5, 19, { y: waterY - 0.7, drop: [1.5, 10, 0.5], rise: 2.0 }); pad(e * 7, C.zc + 34, 52, 24, { y: waterY - 4, cut: true, drop: [1, 1, 1], rise: 1.5 }); pad(X0, (Z0 + W.end + C.zc + 20) / 2, 16, 22, { y: waterY - 4, cut: true, drop: [1, 1, 1], rise: 1.5 });
  C.ends.forEach((s, i) => { const k = (i ? 1 : -1) * (s - 11), q = C.at(...damAt(k, 3)); levelGround({ x: q[0], z: q[1], ry: C.ry - k / DAM.bend, hw: 9, hd: 8.5, flat: 0, cut: true, y: waterY + C.P + DAM.deck - 0.3, drop: [1, 1, 1], rise: 1.6 }); }); /* 壩頂兩端的門樓，不要被山埋住 */
  { const q = C.at((C.ends[1] - C.ends[0]) / 2, 20); westLot(q[0], q[1], C.ry, (C.ends[0] + C.ends[1]) / 2 + 4, 30, true); }
  /* 水流貼著溢洪道：face 是水道表面的高度，pier 是閘墩擋住水的地方 */
  const inChute = (x, z, f, no) => { const [X, Z] = C.to(x, z), t = Z - Z0; return Math.abs(X - X0) < DAM.spill + 0.6 && t > -3 && t < W.end + 5 ? f(Math.abs(X - X0), t) : no; };
  C.face = (x, z) => inChute(x, z, (X, t) => waterY + W.y(t), -1e3); C.pier = (x, z) => inChute(x, z, (X, t) => t < 11 && Math.abs(X - 4.9) < 1.5 ? 1 : 0, 0);
  hydroModel(C); return range(-1.4, W.end + 2, 2.4).map(t => { const q = C.at(X0, Z0 + t); return [q[0], waterY + W.y(t), q[1]]; });
}

/* ---------- 廠房 ---------- */
function hydroModel(C) {
  const H = HYDRO, T = HYDRO_TONE, { x, y, z, ry, side: e, zc } = C, r = mulberry32(seed ^ 0x4d71), lists = { S: [], D: [], W: [], L: [] }, K = {}, pools = [], F = H.floor; for (const n in lists) K[n] = grp(lists[n], x, y, z, ry); K.W = litGlass(K.W); hydroMat.userData.floor.value = y + F;
  const G = turnKit(K, e * H.x, F, zc, 0), S = (k, g, c, ...a) => G.S(as(k, g), c, ...a), at = (u, v) => C.at(e * (H.x + u), zc + v), glow = (p, Y, s) => { const g = new THREE.Sprite(glowMat); g.position.set(p[0], y + Y, p[1]); g.scale.set(s, s, 1); world.add(g); };
  const lamp = (u, v) => { const p = at(u, v); lampPostHQ(turned(G.S, e * u, 0, v, 0), turned(G.L, e * u, 0, v, 0)); glow(p, F + 4.2, 4.5); pools.push({ x: p[0], z: p[1], r: 6, y: () => y + F + 0.06 }); };

  /* 臨水的平台：底下是一排放水的拱洞，拱洞之間有圓頭的墩子，上緣挑出一條有石欄杆的步道 */
  const W = H.hw + 1.5, front = 13.4, tail = [-2, -1, 0, 1, 2].map(i => H.hall + i * 6.8), arch = openingPts(4.8, F + 1.3, 2.4), q = turnKit(G, 0, 0, front, 0), steps = 26;
  q.S(as(SK.ashlar, plate(boxPts(-W, -15, W, 0), tail.map(u => shifted(arch, e * u, -F - 3.2)), 1.6)), T.stone, 0, 0, -0.8); S(SK.ashlar, Bx(W * 2, 15, 22), T.stone, 0, -7.6, front - 15.6); S(SK.flag, Bx(W * 2, 0.3, 27), T.dress, 0, -0.12, front - 13.4); S(SK.paint, Bx(36, 9, 0.2), T.dark, e * H.hall, -7.5, front - 4.5);
  for (const u of tail) voussoirs(q, e * u, -4.3, 2.4, 0.85, 0.5, T.dress); for (let i = -2.5; i <= 2.5; i++) { const u = e * (H.hall + i * 6.8); q.S(roundSkin(lathe([[1.25, -15], [1.0, -3.4], [1.12, -3.3], [1.12, -3.0], [0, -1.9]], 20), SK.ashlar, 1.1), T.base, u, 0, 0.1); }
  for (let u = -36; u <= 36; u += 6.8) if (!tail.some(t => Math.abs(t - u) < 4.4)) q.S(as(SK.ashlar, sidePlate([[0, -1.6], [0.5, -2.1], [1.7, -15], [0, -15]], [], 1.5)), T.base, e * u); machicoulis(q, W * 2, 0, 0.72, T.stone); q.S(as(SK.flag, Bx(W * 2, 0.22, 1.1)), T.dress, 0, 0.02, 0.4);
  for (const [a, b] of [[-W + 0.3, steps - 2], [steps + 2, W - 0.3]]) balustrade(q, e * a, e * b, 0.1, 0.55); balustrade(turnKit(G, -e * (W - 0.4), 0, 0, Math.PI / 2), -front, -4, 0.1, 0);
  for (let i = 0; i < 18; i++) S(SK.flag, Bx(3.6, 1.4, 0.4), T.dress, e * steps, -0.7 - i * 0.3, front + 0.6 + i * 0.36); for (const s of [-1, 1]) S(SK.ashlar, sidePlate([[0, 0.9], [0.6, 0.9], [7, -4.4], [7, -12], [0, -12]], [], 0.6), T.stone, e * steps + s * 2.1, 0, front + 0.3); S(SK.board, Bx(3.2, 0.18, 9), 0x6a5642, e * steps, -4.95, front + 11.4); for (const s of [-1.45, 1.45]) for (const v of [8, 11.6, 15.2]) S(SK.wood, Cy(0.16, 0.18, 8, 10), 0x4d3f31, e * steps + s, -7.6, front + v);

  /* 廠房：九開間的花崗岩大廳，兩端是方塔，中間是山牆式的正門 */
  const W0 = 42, D0 = 15, eave = 21, pitch = 4.6, h = turnKit(G, e * H.hall, 0, -5.5, 0), posts = (i, len) => i % 2 ? [-len / 2 + 0.7, 0, len / 2 - 0.7] : range(-4.5, 4.5, 1).map(j => j * pitch), mid = (i, w) => !i && Math.abs(w.x) < 6.4;
  archBlock(h, 0, 0, { w: W0, d: D0, foot: -1, top: eave, s: 0.95, plinth: 3.4, bands: [16.9], piers: (i, len) => posts(i, len).filter(X => i || Math.abs(X) > 5.6), hide: mid, rows: [{ y: 4.3, w: 2.6, h: 11.4, n: [9, 0], gap: pitch }, { y: 17.3, w: 0.8, h: 1.75, n: [18, 0], gap: pitch / 2 }] });
  gableRoof(h, 0, 0, W0 - 1, D0 + 1.4, eave + 0.8, 7.2, T.slate);
  { const hw = (D0 + 1.4) / 2 + 0.4, a = Math.atan2(7.2, hw); for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) { const g = turnKit(h, i * 5.2, eave + 4.6, 0, s > 0 ? 0 : Math.PI), sk = (geo, X) => g.S(as(SK.paint, geo), T.frame, X, 0.24, hw / 2, a); sk(Bx(3.4, 0.16, 4.2), 0); g.W(new THREE.PlaneGeometry(3.1, 3.9).rotateX(a - Math.PI / 2), 0, 0, 0.34, hw / 2 + 0.05); for (const X of [-0.78, 0, 0.78]) sk(Bx(0.08, 0.26, 3.9), X); } } /* 屋頂的採光窗 */
  /* 正門 */
  { const k = turnKit(h, 0, 0, D0 / 2 + 2.2, 0), g = [[5.3, -1], [5.3, 22.4], [4.1, 22.4], [4.1, 24.2], [2.9, 24.2], [2.9, 26], [1.7, 26], [1.7, 27.4]]; k.S(as(SK.ashlar, plate([...g, ...g.map(([a, b]) => [-a, b]).reverse()], [shifted(openingPts(4.6, 7.6, 2.3), 0, 0.6), shifted(openingPts(5.4, 9.2, 2.7), 0, 11.4)], 2.4)), T.stone, 0, 0, -1.2);
    for (const [w, Y] of [[10.6, 22.4], [8.2, 24.2], [5.8, 26], [3.4, 27.4]]) for (const s of w > 3.4 ? [-1, 1] : [0]) k.S(as(SK.plaster, RB(s ? 1.5 : 3.8, 0.34, 2.9, 0.06)), T.dress, s * (w / 2 - 0.55), Y + 0.1, -1.15); for (const s of [-1, 1]) { k.S(as(SK.ashlar, sidePlate([[0, -1], [1.7, -1], [1.4, 3.4], [1.0, 4.2], [0.9, 14.5], [0.4, 16], [0.4, 20.6], [0, 21.4]], [], 1.5)), T.stone, s * 4.6); pinnacle(k, s * 4.7, 22.5, -0.6, 1.25); } pinnacle(k, 0, 27.5, -0.8, 1.3);
    archWindow(k, { x: 0, y: 11.4, w: 5.4, h: 9.2 }); k.S(as(SK.plaster, RB(11, 0.4, 0.9, 0.06)), T.dress, 0, 10.7, 0.1); voussoirs(k, 0, 5.9, 2.3, 1.05, 0.5, T.dress);
    /* 一層層往內縮的門拱，每一層有一對細柱 */
    for (const [R, Z] of [[2.3, -0.5], [2.02, -1.0], [1.74, -1.5]]) { k.S(as(SK.plaster, plate(openingPts(R * 2, 5.3 + R, R), [openingPts(R * 2 - 0.5, 5.05 + R, R - 0.25).map(([a, b]) => [a, Math.max(b, 0.02)])], 0.36)), T.dress, 0, 0.6, Z); for (const s of [-1, 1]) k.S(as(SK.plaster, lathe([[0.2, 0], [0.2, 0.3], [0.13, 0.4], [0.12, 4.7], [0.2, 4.85], [0.26, 5.2], [0, 5.2]], 14)), T.dress, s * (R - 0.1), 0.6, Z + 0.28); }
    { const d = turnKit(k, 0, 0, -1.7, 0); doubleDoor(d.S, d.W, { x: 0, y: 0.6, w: 3.2, h: 6.8, rise: 1.6 }, T.frame, 0x3a4a41, T.dress); } for (let i = 0; i < 3; i++) k.S(as(SK.flag, Bx(7.6 - i * 0.8, 0.2, 2.6 - i * 0.5)), T.dress, 0, 0.1 + i * 0.2, 1.2 - i * 0.25);
    /* 山牆上的水輪徽章 */
    k.S(as(SK.iron, latheZ([[1.25, -0.1], [1.5, -0.1], [1.54, 0.16], [1.36, 0.24], [1.2, 0.12]], 40)), T.bronze, 0, 23.6, 0.06); around(10, a => k.S(as(SK.iron, RB(0.34, 0.95, 0.16, 0.05)), T.bronze, Math.sin(a) * 0.72, 23.6 + Math.cos(a) * 0.72, 0.12, 0.35, 0, -a - 0.35)); k.S(as(SK.iron, latheZ([[0, 0.2], [0.26, 0.18], [0.3, 0], [0, 0]], 20)), T.bronze, 0, 23.6, 0.14);
    const s = at(H.hall, D0 / 2 - 5.5 + 2.28); westSign('水力發電所', 7.2, 1.15, '#e4d6ae', '#26302e', [s[0], y + F + 9.75, s[1]], ry); k.S(as(SK.plaster, RB(7.7, 1.5, 0.24, 0.05)), T.dress, 0, 9.75, -0.06); glow(at(H.hall, 5.2), F + 7.2, 7); }
  /* 兩端的方塔，頂樓是三連拱窗 */
  for (const s of [-1, 1]) {
    const X = s * (W0 / 2 + 3.6), Z = 3.9, b = 4.4, t = 28.4; archBlock(h, X, Z, { w: b * 2, d: b * 2, foot: -1, top: t, s: 0.95, plinth: 3.4, bands: [13.0, 20.2], wide: 1.6, piers: (i, len) => [-len / 2 + 0.7, len / 2 - 0.7], hide: (i, w) => i === (s > 0 ? 3 : 1) && w.y < 20 || i === 2 && w.y < 20, rows: [{ y: 4.6, w: 1.8, h: 7.2, n: [1, 1] }, { y: 14.2, w: 1.8, h: 4.9, n: [1, 1] }, { y: 21.3, w: 1.15, h: 4.2, n: [3, 3], gap: 1.95 }] });
    pyramidRoof(h, X, Z, b + 1.3, t + 1.0, 10.5, T.copper);
  }

  /* 變電場：碎石地、三台變壓器、龍門架與鐵網圍籬，靠山的一面是擋土牆 */
  const U0 = H.yard, gantry = 12.6; S(SK.gravel, Bx(16.4, 0.1, 15), 0x77736a, e * U0, 0.05, -3.4); for (const u of [-5, 0, 5]) transformer(G, e * (U0 + u), -1.4); retaining(turnKit(G, e * U0, 0, -11.8, 0), -9.6, 9.6, 0, 10);
  for (const u of [-7, 7]) { trussBar(G.S, [e * (U0 + u), 0, -6.6], [e * (U0 + u), gantry + 1.4, -6.6], 0.34, 0x6a7371); S(SK.plaster, RB(1.4, 0.5, 1.4, 0.04), T.conc, e * (U0 + u), 0.2, -6.6); } trussBar(G.S, [e * (U0 - 7), gantry, -6.6], [e * (U0 + 7), gantry, -6.6], 0.32, 0x6a7371);
  C.pins = range(-5, 5, 2).map(u => { const X = e * (U0 + u); G.S(insulator(1.2), T.clay, X, gantry - 1.6, -6.6); const p = at(U0 + u, -6.6); return [p[0], y + F + gantry - 1.65, p[1]]; }); C.taps = [-5, 0, 5].flatMap(u => [-0.8, 0, 0.8].map((o, i) => { const p = C.at(e * (H.x + U0 + u) + o, zc - 1.15); return [[p[0], y + F + 4.15, p[1]], C.pins[clamp(Math.round((u + 5) / 2 + i - 0.6), 0, C.pins.length - 1)]]; }));
  { const X0 = U0 - 8.4, X1 = U0 + 8.4, Z0 = -11, Z1 = 4.4; for (const [a, b] of [[[X0, Z1], [X1, Z1]], [[X1, Z1], [X1, Z0]], [[X0, 0], [X0, Z1]]]) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 2.4), A = Math.atan2(-(b[1] - a[1]), e * (b[0] - a[0])); for (let i = 0; i <= n; i++) S(SK.iron, Cy(0.045, 0.045, 2.4, 8), 0x4b5452, e * lerp(a[0], b[0], i / n), 1.2, lerp(a[1], b[1], i / n)); const k = turnKit(G, e * (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, A); for (const Y of [0.15, 1.2, 2.25]) k.S(as(SK.iron, CyX(0.03, 0.03, len, 6)), 0x4b5452, 0, Y, 0); for (let o = -len / 2; o < len / 2; o += 0.24) k.D(as(SK.iron, Bx(0.018, 2.1, 0.018)), 0x656e6c, o, 1.2, 0); }
    const s = at(U0 - 1, Z1 + 0.09); westSign('高壓危險', 1.7, 0.62, '#1c1a14', '#e2b52c', [s[0], y + F + 1.5, s[1]], ry); }
  peltonWheel(G, e * 14.6, 9.4); for (const u of [-36, -25, -15.8, -2.2, 9.6, 21, 34]) lamp(u, 10.8); for (const [u, v] of [[-8, 9.6], [-9.2, 10.3], [12.2, 9.2], [-28, 10], [23, 9.6], [-13, 7.4], [31, 9]]) { const p = at(u, v); standFolk(p[0], y + F + 0.04, p[1], r() * 6.28, r); }
  for (const u of [-20.5, 2.6, 18.4]) { const p = at(u, 8.8); S(SK.plaster, lathe([[1.5, 0], [1.5, 0.5], [1.2, 0.5], [1.2, 0.36], [0, 0.36]], 20), T.base, e * u, 0, 8.8); townTrees.push({ kind: 'broad', at: [p[0], y + F + 0.25, p[1], 0.4, r()] }); }

  /* 尾水：拱洞裡沖出來的白水，越遠越散開、越淡 */
  for (const u of tail) foamPatch(range(0, 16, 1).map(j => range(-4, 4, 1).map(i => { const t = j / 16, w = 2.3 + 4.6 * t, v = front - 1.4 + 26 * t, o = i / 4, p = at(u + o * w, v), a = at(u + o * w + o * 0.5, v + 1), k = lerp(7, 1.4, t); return [...p, (a[0] - p[0]) * k, (a[1] - p[1]) * k, (1.0 - 0.95 * t ** 0.8) * (1 - o * o * 0.85), 0.35 * (1 - t) ** 3 * (1 - o * o)]; })));

  S(SK.flag, Bx(W * 2, 8, 17), T.dress, 0, -4.06, -20.5); /* 廠房和壩腳之間的空地 */
  damModel(C, K, glow); C.body = [meshOf(lists.S, hydroMat)]; meshOf(lists.W, windowMat, null, false); meshOf(lists.L, lampMat, null, false); lightPools(pools); const small = meshOf(lists.D, hydroMat); C.fine = [small]; TOWN_LOD.push([small.geometry.boundingSphere.center, small, 300]);
}
