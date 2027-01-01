/* 水力發電站：挑一座合適的瀑布，崖頂築一道石砌的水壩，多出來的水從溢洪道翻過壩頂變成瀑布；
   五條壓力鋼管沿著山壁下到水邊的石造廠房，發完電的水從廠房底下的拱洞流回湖裡，電則由高壓電塔送進城。
   零件在 hydro-parts.js。用自己的亂數，不影響其他東西 */
'use strict';

/* 座標：原點是瀑布落水的地方，+z 是水流出去的方向，y=0 是水面。side 是廠房在瀑布的哪一邊；廠房那塊地另有自己的 u、v（u 往外、v 往湖）。
   x、hw、hd 是那塊地的位置和半寬半深，floor 地坪的高度，hall 廠房的中心，yard 變電場的中心，top 鋼管的進水口離瀑布多遠，spill 溢洪道的半寬 */
const HYDRO = { view: null, x: 58, hw: 38, hd: 13, floor: 5.6, hall: -9, yard: 29, top: 18.6, spill: 7.4 };

/* ---------- 選地點 ---------- */
/* 廠房那一側要有靠水的平地、前面是水，火車上看得到；崖頂要放得下水壩和蓄水池 */
function planHydro(all) {
  HYDRO.view = null; const H = HYDRO; let best = null;
  for (const p of all) {
    const a = p[0], b = p[p.length - 1], run = Math.hypot(b[0] - a[0], b[2] - a[2]), drop = a[1] - waterY; if (run < 10 || drop < 26 || drop > 125) continue;
    const ry = Math.atan2(b[0] - a[0], b[2] - a[2]), c = Math.cos(ry), s = Math.sin(ry), at = (X, Z) => [b[0] + X * c + Z * s, b[2] - X * s + Z * c], free = (q, m) => trackDist(...q) > m && !townSpot(...q) && !onStation(...q, 20) && !onWest(...q, 4);
    let far = 1e9, s0 = 0; for (let i = 0; i < Ns; i += 8) { const d = Math.hypot(TP[i * 3] - b[0], TP[i * 3 + 2] - b[2]); if (d < far) { far = d; s0 = i / Ns * L; } } const eyes = range(-9, 9, 1).filter(k => TUL[idxOf(s0 + k * 34)] < 0.1).map(k => frameAt(s0 + k * 34, 0));
    for (const e of [-1, 1]) {
      let top = 0, ok = true; for (const X of [-14, 7, 28]) for (const Z of [-6, -16, -27]) { const q = at(e * X, Z - run); if (!free(q, 46)) ok = false; top += Math.abs(baseH(...q) - a[1]) / 9; } if (!ok || top > 19) continue;
      for (const zc of [-13, -9, -5, -1, 3, 7, 11, 15]) {
        let work = 0, wet = 0, n = 0, bad = false; for (let u = -36; u <= 36 && !bad; u += 12) { for (const v of [-14, -6, 2, 10]) { const q = at(e * (H.x + u), zc + v), h = baseH(...q); n++; work += Math.abs(h - waterY - 1); if (h < waterY - 13 || h > waterY + 46 || !free(q, 44)) bad = true; } for (const v of [19, 28]) if (baseH(...at(e * (H.x + u), zc + v)) < waterY - 0.7) wet++; } if (bad || wet < 9) continue;
        let seen = 0, wide = 0; for (const v of [44, 62, 82]) for (const u of [-32, -12, 8]) { const q = at(e * (H.x + u), zc + v); if (baseH(...q) < waterY + 5 && trackDist(...q) > 12) wide++; } /* 前方的水面越開闊越好看 */
        const hall = at(e * 46, zc + 2); for (const f of eyes) { let clear = true; for (let t = 0.1; t < 0.92 && clear; t += 0.07) clear = baseH(lerp(f.x, hall[0], t), lerp(f.z, hall[1], t)) < lerp(f.y + 3, waterY + 16, t); if (clear) seen++; }
        const score = 2.2 * wet + 2.6 * wide + 3 * Math.min(seen, 9) - 1.3 * work / n - 0.7 * top - 0.3 * Math.abs(drop - 62) - 0.05 * far; if (!best || score > best.score) best = { x: b[0], z: b[2], y: waterY, ry, at, side: e, zc, run, drop, path: p, score, seen, wet, work: work / n, far };
      }
    }
  }
  if (!best) return null; const C = HYDRO.view = best, p = C.path, a = p[0], w = C.at(C.side * H.x, C.zc), D = C.dam = -C.run - 5.5, q = C.at(C.side * 7, D - 10.5), c = Math.cos(C.ry), s = Math.sin(C.ry);
  levelGround({ x: w[0], z: w[1], ry: C.ry, hw: H.hw, hd: H.hd, flat: 0, y: waterY - 0.7, drop: [1.5, 10, 0.5], rise: 2.0 }); levelGround({ x: q[0], z: q[1], ry: C.ry, hw: 23, hd: 12.5, round: 8, flat: 1, y: a[1] - 1.8, drop: [3.2, 300, 1], rise: 1.0 });
  /* 整地以後瀑布要重新貼著山壁流，並且從溢洪道的頂端開始。face 是水壩背水面的高度，pier 是閘墩擋住水的地方 */
  C.pool = a[1] + 6; for (let i = 1; i < p.length; i++) p[i][1] = Math.min(p[i - 1][1], Math.max(waterY, baseH(p[i][0], p[i][2]))); const lip = C.at(0, D - 1.6); p.unshift([lip[0], C.pool, lip[1]]);
  const back = (x, z) => [(x - C.x) * c - (z - C.z) * s, (x - C.x) * s + (z - C.z) * c - D]; C.face = (x, z) => { const [X, t] = back(x, z); return Math.abs(X) < H.spill + 0.6 && t > -3 && t < 7 ? C.pool - ogee(t) : -1e3; }; C.pier = (x, z) => { const [X, t] = back(x, z); return t < 3.6 && (Math.abs(Math.abs(X) - 2.7) < 0.75 || Math.abs(X) > H.spill - 0.1) ? 1 : 0; };
  westLot(w[0], w[1], C.ry, H.hw + 5, H.hd + 7, true); westLot(q[0], q[1], C.ry, 25, 14, true); hydroModel(C); return p;
}
/* 溢洪道的曲線：離壩頂 t 公尺的地方，比水面低多少 */
const ogee = t => 0.55 + 0.22 * Math.max(0, t) ** 1.9;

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

  damModel(C, K, glow); C.body = [meshOf(lists.S, hydroMat)]; meshOf(lists.W, windowMat, null, false); meshOf(lists.L, lampMat, null, false); lightPools(pools); const small = meshOf(lists.D, hydroMat); C.fine = [small]; TOWN_LOD.push([small.geometry.boundingSphere.center, small, 300]);
}

/* ---------- 水壩與鋼管 ---------- */
function damModel(C, K, glow) {
  const H = HYDRO, T = HYDRO_TONE, { side: e, zc, y, dam: D } = C, Y = C.pool - y, k = turnKit(K, 0, Y, D, 0), S = (s, g, c, ...a) => k.S(as(s, g), c, ...a), gx = e * H.top, hw = H.spill, off = range(-2, 2, 1).map(i => i * 3.1);
  /* 壩體：兩側是有扶壁的石牆，頂上挑出一條步道。中間三孔溢洪道，水從曲面上翻下去 */
  const wall = [[-2.2, 1.2], [1.2, 1.2], [1.2, -0.8], [2.0, -3], [6.2, -12], [7.4, -24], [-2.2, -24]]; for (const [a, b] of [[-14.4, -hw - 0.6], [hw + 0.6, 28.4]]) { const len = b - a, X = e * (a + b) / 2, f = turnKit(k, X, 0, 1.2, 0); S(SK.ashlar, sidePlate(wall, [], len), T.stone, X); machicoulis(f, len, 1.2, 0.8, T.stone); S(SK.flag, Bx(len, 0.24, 4.4), T.dress, X, 1.3, -0.1); }
  for (const X of [-13.6, 10.9, 13.85, 16.95, 20.05, 23.15, 26.5]) S(SK.ashlar, sidePlate([[1.0, 0], [2.0, -0.6], [3.2, -3.4], [7.6, -12.4], [9, -24], [1.0, -24]], [], 1.3), T.base, e * X);
  S(SK.ashlar, sidePlate([[-3, -0.6], ...range(0, 7, 0.5).map(t => [t, -ogee(t) - 0.06]), [7.4, -24], [-3, -24]], [], hw * 2), T.wet); for (const s of [-1, 1]) S(SK.ashlar, sidePlate([[-3.4, 3], [0.7, 3], [0.9, 0.6], [3.4, -2.2], [3.7, -6], [-3.4, -6]], [], 1.35), T.stone, s * 2.7);
  S(SK.ashlar, plate(boxPts(-hw, -1.3, hw, 3.2), [-1, 0, 1].map(i => shifted(openingPts(4.02, 3.2, 1.5), i * 5.4, -1.2)), 3.4), T.stone, 0, 0, -1.2); for (const i of [-1, 0, 1]) voussoirs(turnKit(k, 0, 0, 0.5, 0), i * 5.4, 0.5, 2.01, 0.6, 0.3, T.dress); S(SK.plaster, RB(hw * 2, 0.34, 4.0, 0.05), T.dress, 0, 3.3, -1.2); balustrade(k, -hw, hw, 3.45, 0.5); for (const i of [-1, 0, 1]) sluice(k, i * 5.4, 3.45, -2.4, 2.8);
  /* 溢洪道兩旁的塔樓 */
  for (const s of [-1, 1]) { const X = s * (hw + 2.0); S(SK.ashlar, sidePlate([[-3, 1], [2.7, 1], [2.9, -2], [7.6, -11], [8.4, -24], [-3, -24]], [], 4.2), T.stone, X); archBlock(k, X, -0.4, { w: 4.2, d: 5.0, foot: 0.4, top: 10.2, s: 0.55, plinth: 0, bands: [2.2, 6.0], wide: 0.7, piers: (i, len) => [-len / 2 + 0.3, len / 2 - 0.3], rows: [{ y: 2.7, w: 0.95, h: 2.8, n: [1, 1] }, { y: 6.5, w: 0.7, h: 1.7, n: [2, 2], gap: 1.25 }] }); pyramidRoof(k, X, -0.4, 2.8, 10.9, 6.4, T.copper); glow(C.at(X, D + 3), Y + 5, 5); }
  /* 進水口的閘門房，鋼管從壩腳的拱洞穿出來 */
  archBlock(k, gx, -1.6, { w: 15.6, d: 7, foot: 0.4, top: 8.4, s: 0.7, plinth: 1.2, wide: 0.9, piers: (i, len) => i % 2 ? [-len / 2 + 0.4, len / 2 - 0.4] : range(-2.5, 2.5, 1).map(j => j * 3), rows: [{ y: 2.5, w: 1.5, h: 3.9, n: [5, 2], gap: 3 }] }); gableRoof(k, gx, -1.6, 16.4, 8.6, 9.0, 4.8, T.slate); for (const o of off) k.S(as(SK.plaster, latheZ([[1.2, -2], [1.75, -2], [1.75, 0.5], [1.5, 0.7], [1.2, 0.5]], 28)), T.dress, gx + o, -5.0, 4.4);
  /* 蓄水池的另外三面 */
  for (const [X, Z, w, d] of [[-13.7, -12, 1.4, 20], [27.7, -12, 1.4, 20], [7, -21.6, 42.8, 1.4]]) { S(SK.ashlar, Bx(w, 14, d), T.stone, e * X, -6, Z); S(SK.plaster, RB(w + 0.5, 0.3, d + 0.5, 0.06), T.dress, e * X, 1.1, Z); } { const m = new THREE.Mesh(new THREE.PlaneGeometry(41, 19.4).rotateX(-Math.PI / 2), pondMat), p = C.at(e * 7, D - 11.6); m.position.set(p[0], y + Y - 0.28, p[1]); m.rotation.y = C.ry; world.add(m); }

  /* 壓力鋼管：貼著山壁往下，每隔一段有鞍座，坡度變化的地方是大塊的鎮墩，旁邊是檢修用的階梯 */
  const A = [gx, D + 6.4], B = [e * (H.x + H.hall), zc - 15.6], len = Math.hypot(B[0] - A[0], B[1] - A[1]), a = Math.atan2(B[0] - A[0], B[1] - A[1]), c = Math.cos(a), s = Math.sin(a), n = Math.max(5, Math.ceil(len / 2.4)), spot = (t, o) => [lerp(A[0], B[0], t) + o * c, lerp(A[1], B[1], t) - o * s], land = (t, o) => { const p = C.at(...spot(t, o)); return groundY(p[0], p[1]) - y; };
  const low = range(0, n, 1).map(i => Math.max(...[-7, -3.5, 0, 3.5, 7].map(o => land(i / n, o))) + 1.7), v = low.slice(); v[0] = Math.max(v[0], Y - 5.4); v[n] = H.floor + 2.6; for (let q = 0; q < 7; q++) for (let i = 1; i < n; i++) v[i] = Math.max(low[i], (v[i - 1] + v[i + 1]) / 2); const lane = (o, up) => v.map((h, i) => { const p = spot(i / n, o); return [p[0], h + (up || 0), p[1]]; });
  for (const o of off) { const P = lane(o), end = B[0] + o; K.S(as(SK.paint, tube([[gx + o, Y - 5, D + 1.5], [gx + o, Y - 5, D + 4.4], ...P.slice(1, -1), [end, v[n], B[1]], [end, v[n], B[1] + 4.6]], 1.12, 22, false, (n + 3) * 3)), T.pipe); for (let i = 1; i < n; i++) { const p = P[i], q = P[i + 1], l = Math.hypot(...q.map((w, j) => w - p[j])) || 1; for (const t of [0, 0.5]) { const m = p.map((w, j) => lerp(w, q[j], t)); K.S(as(SK.paint, limb(m, m.map((w, j) => w + (q[j] - p[j]) / l * 0.16), 1.25, 1.25, 22)), 0x596361); } } }
  for (let i = 2; i < n; i += 2) { const block = i % 8 === 0, p = spot(i / n, 0), g = Math.min(...[-8.4, -4, 0, 4, 8.4].map(o => land(i / n, o))) - 1.6, top = v[i] + (block ? 2.0 : -0.5), b = turnKit(K, p[0], 0, p[1], a); if (block) b.S(as(SK.ashlar, Bx(17.6, top - g, 3.0)), T.stone, 0, (top + g) / 2, 0); else for (const o of off) b.S(as(SK.ashlar, Bx(2.0, top - g, 1.0)), T.stone, o, (top + g) / 2, 0); b.S(as(SK.plaster, RB(block ? 18.2 : 16.4, block ? 0.4 : 0.2, block ? 3.6 : 1.2, 0.05)), T.dress, 0, top, 0); if (block) for (const X of [-8.4, 8.4]) b.S(as(SK.ashlar, sidePlate([[0, top - 0.6], [2.6, g], [0, g]], [], 1.2)), T.base, X, 0, 1.4); }
  archBlock(K, B[0], B[1] + 0.4, { w: 18, d: 4.4, foot: H.floor - 6, top: H.floor + 7.4, s: 0.6, plinth: 0 });
  const rail = lane(9.6, 0.1); for (const o of [9.0, 10.2]) for (const up of [-0.45, 0.6]) K.S(as(SK.iron, tube(lane(o, up), 0.04, 6, false, n * 2)), T.iron); for (let i = 0; i < n; i++) { const p = rail[i], q = rail[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), m = Math.max(1, Math.round(l / 0.36)); for (let j = 0; j < m; j++) { const t = j / m; turned(K.D, lerp(p[0], q[0], t), lerp(p[1], q[1], t) - 0.6, lerp(p[2], q[2], t), a)(as(SK.iron, Bx(1.1, 0.05, 0.3)), 0x5d6664); } for (const o of [9.0, 10.2]) { const g = spot(i / n, o), f = land(i / n, o) - 0.4; K.S(as(SK.iron, Bx(0.09, v[i] + 0.6 - f, 0.09)), T.iron, g[0], (v[i] + 0.6 + f) / 2, g[1]); } }
  const mid = C.at((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); westLot(mid[0], mid[1], C.ry + a, 11, len / 2, true); C.pipes = [0, 0.25, 0.5, 0.75, 1].map(t => { const q = C.at(...spot(t, 0)); return [q[0], 0, q[1]]; });
}
