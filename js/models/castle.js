/* 山上的城堡：整座山頭整平後，一層層往上蓋。外圈是城牆和角塔，裡面分成三階：
   下庭有民房和水井；中庭有禮拜堂和騎士館；最高的上庭是主堡，旁邊立著方形的大塔。正面的門樓外是一座石拱橋。
   零件在 castle-parts.js。用自己的亂數，不影響其他東西 */
'use strict';

/* 座標：+z 是正面，朝著市區；y=0 是下庭的地面。hw、hd 是整平範圍的一半，fore 是橋頭離中心多遠，mid、up 是中庭和上庭的高度 */
const KEEP = { hw: 57, hd: 47, fore: 96, mid: 9, up: 18, view: null };
/* 城牆的轉角，從門樓左邊起繞一圈回到右邊；H 是從這個角到下一個角的牆有多高，t 是角落的塔 */
const KEEP_RING = [{ x: -9, z: 46, H: 9 }, { x: -34, z: 43, H: 9, t: { r: 5, top: 14 } }, { x: -54, z: 25, H: 14, t: { r: 6, top: 18, cap: 15, eyes: 4 } }, { x: -57, z: -7, H: 19, t: { r: 5.2, top: 22, cap: 13, hat: true, tone: KEEP_TONE.moss } }, { x: -46, z: -36, H: 21, t: { r: 6, top: 29, cap: 17, eyes: 4 } }, { x: -14, z: -47, H: 21, t: { r: 4.6, top: 25 } },
  { x: 22, z: -47, H: 21, t: { r: 4.6, top: 25 } }, { x: 48, z: -34, H: 19, t: { r: 6, top: 28, cap: 17, eyes: 4 } }, { x: 57, z: -6, H: 14, t: { r: 5.2, top: 20, cap: 14, hat: true } }, { x: 54, z: 25, H: 9, t: { r: 6, top: 17, cap: 15, eyes: 4, flag: 0x2f4f7a } }, { x: 34, z: 43, H: 9, t: { r: 5, top: 14 } }, { x: 9, z: 46 }];

/* ---------- 選地點 ---------- */
/* spots 是候選的 [x, z]。要地勢高、不必大動土、旁邊沒有更高的山擋著，而且從市區的火車上看得到 */
function planCastle(spots) {
  const st = stations[0], eyes = range(-5, 5, 1).map(k => frameAt(st.sc + k * 44, 0)), rows = [];
  for (const [x, z] of spots) { const h = baseH(x, z); if (h > waterY + 12 && trackDist(x, z) > 112 && RD > RW + 56) rows.push([x, z, h]); }
  let best = null; for (const [x, z, h] of rows.sort((a, b) => b[2] - a[2]).slice(0, 90)) {
    const ry = Math.atan2(townC[0] - x, townC[1] - z), c = Math.cos(ry), s = Math.sin(ry), at = (X, Z) => [x + X * c + Z * s, z - X * s + Z * c], hs = []; let bad = false;
    for (let X = -57; X <= 57; X += 19) for (let Z = -46; Z <= 104; Z += 15) { if (Z > 50 && Math.abs(X) > 20) continue; const p = at(X, Z), y = baseH(...p); if (trackDist(...p) < 58 || RD < RW + 14 || y < waterY + 3 || onAnyRoad(...p, 4) || townSpot(...p)) bad = true; if (Z < 50) hs.push(y); }
    if (bad) continue; hs.sort((a, b) => a - b); const y = hs[Math.floor(hs.length * 0.66)], work = hs.reduce((a, v) => a + Math.abs(v - y), 0) / hs.length, land = clamp(baseH(...at(0, KEEP.fore)), y - 7, y - 2);
    let tall = 0; for (let k = 0; k < 12; k++) tall = Math.max(tall, baseH(x + Math.cos(k * 0.524) * 110, z + Math.sin(k * 0.524) * 110) - y - 30);
    let seen = 0; for (const e of eyes) { let ok = true; for (let t = 0.1; t < 0.9 && ok; t += 0.05) ok = baseH(lerp(e.x, x, t), lerp(e.z, z, t)) < lerp(e.y + 3.5, y + 30, t); if (ok) seen++; }
    const score = 0.6 * Math.min(110, y - townC[2]) + 6 * seen - 1.7 * work - 0.6 * tall - 0.05 * Math.abs(Math.hypot(x - townC[0], z - townC[1]) - 465); if (!best || score > best.score) best = { x, z, ry, y, land, score, at, seen, work, tall };
  }
  return best;
}
/* 整地、保留土地、蓋城堡。傳回占地的長方形，城區的街道要避開 */
function buildCastle(spots) {
  const C = KEEP.view = planCastle(spots); if (!C) return null; const { x, z, ry, y } = C;
  levelGround({ x, z, ry, hw: KEEP.hw, hd: KEEP.hd, y: y - 0.6, round: 26, flat: 0, drop: [2.1, 30, 0.5], rise: 0.8 });
  { const m = C.at(0, 69); levelGround({ x: m[0], z: m[1], ry, hw: 11, hd: 17, y: C.land - 6, cut: true, flat: 0, drop: [1, 1, 1], rise: 1.7 }); } /* 橋下的深谷：門前的地比橋面高時才會挖到 */
  { const m = C.at(0, KEEP.fore + 9); levelGround({ x: m[0], z: m[1], ry, hw: 6, hd: 15, y: C.land - 0.6, flat: 1, drop: [0.9, 7, 0.4], rise: 0.7 }); } /* 橋頭往外留一段平地，山路才接得出去 */
  const lot = (Z, hw, hd) => { const p = C.at(0, Z); westLot(p[0], p[1], ry, hw, hd, true); blockGround(p[0], p[1], ry, hw - 4, hd - 4); }; lot(0, 65, 55); lot(76, 9, 29);
  castleModel(C); const m = C.at(0, 26); return { x: m[0], z: m[1], ry, hw: 68, hd: 84 };
}

/* ---------- 組合 ---------- */
function castleModel(C) {
  const { x, z, ry, y } = C, T = KEEP_TONE, r = mulberry32(seed ^ 0x9c3), lists = { S: [], D: [], W: [], L: [] }, K = {}, pools = [], M = KEEP.mid, U = KEEP.up; for (const n in lists) K[n] = grp(lists[n], x, y, z, ry); K.W = glazed(K.W); castleMat.userData.floor.value = y;
  const S = (k, g, c, ...a) => K.S(as(k, g), c, ...a), at = (X, Z, a) => turnKit(K, X, 0, Z, a || 0);
  const lamp = (X, Y, Z, glow, pool) => { K.L(Sp(0.17, 8, 6), 0, X, Y, Z); const p = C.at(X, Z); if (glow) { const g = new THREE.Sprite(glowMat); g.position.set(p[0], y + Y, p[1]); g.scale.set(glow, glow, 1); world.add(g); } if (pool !== undefined) pools.push({ x: p[0], z: p[1], r: 6, y: () => y + pool + 0.03 }); };
  const post = (X, Y, Z, pool) => { courtLamp(K, X, Y, Z); lamp(X, Y + 2.35, Z, 3.6, pool ? Y : undefined); };

  /* 城牆與角塔 */
  const P = KEEP_RING, low = -26; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; curtain(at((a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(-(b.z - a.z), b.x - a.x) + Math.PI), Math.hypot(b.x - a.x, b.z - a.z), a.H, low); }
  for (const p of P) if (p.t) { const a = Math.atan2(p.x, p.z); roundTower(K, p.x, p.z, Object.assign({ foot: low, slit: true, rows: range(3.2, p.t.top - 4.5, 5.2), face: [a, a + 0.8, a - 0.8], bands: [p.t.top * 0.5], col: T.wall }, p.t)); }
  /* 三階的地坪，前緣是一整排盲拱撐著的擋土牆 */
  S(SK.stone, deckOf(P.map(p => [p.x, p.z]), -2, -0.06), T.base); S(SK.sett, deckOf(P.map(p => [p.x, p.z]), -0.06, 0), 0x958c7a);
  const mid = [[-54.4, 14.8], [54.4, 14.8], [55.8, -6], [47, -33], [22, -45.8], [-14, -45.8], [-45, -35], [-55.8, -7]], top = [[-54, -13.2], [54, -13.2], [47, -33], [22, -45.8], [-14, -45.8], [-45, -35]]; S(SK.ashlar, deckOf(mid, -1, M - 0.08), T.base); S(SK.sett, deckOf(mid, M - 0.08, M), 0x958c7a); S(SK.ashlar, deckOf(top, M - 1, U - 0.08), T.base); S(SK.flag, deckOf(top, U - 0.08, U), 0xaba18d);
  { const f = at(0, 16), g = at(0, -12); for (const [a, b] of [[-54.2, 1.6], [14.4, 54.2]]) { retaining(f, a, b, 0, M); balustrade(f, a + 0.4, b - 0.4, M, -0.35); } retaining(g, -54.6, 54.6, M, U); for (const [a, b] of [[-54, -9.4], [-2.6, 54]]) balustrade(g, a, b, U, -0.35); }

  /* 中庭到上庭：從主堡門前往兩邊下來的石階 */
  { const X = -6, w = 3.6, n = 30, run = 17; S(SK.ashlar, Bx(6.8, U - M + 0.6, w + 0.4), T.wall, X, (U + M) / 2 - 0.3, -10.2); S(SK.flag, Bx(7, 0.16, w + 0.6), 0xb3aa97, X, U, -10.2); balustrade(at(X, -8.4), -3.1, 3.1, U, 0); for (const s of [-1, 1]) { for (let i = 0; i < n; i++) S(SK.flag, Bx(run / n + 0.02, (U - M) * (1 - i / n), w), 0xb3aa97, X + s * (3.4 + (i + 0.5) * run / n), M + (U - M) * (1 - i / n) / 2, -10.2); const k = at(X, -8.2); k.S(as(SK.ashlar, plate([[s * 3.4, M - 0.5], [s * (3.4 + run), M - 0.5], [s * (3.4 + run), M + 0.1], [s * 3.4, U + 0.1]], [], 0.6)), T.wall); balustrade(at(X, -8.2), s * 3.6, s * (3.2 + run), U, 0, M); post(X + s * (4.2 + run), M, -8.2, true); } }

  /* 主堡：四層樓，中間往前凸出一塊，二樓是挑高的大廳 */
  const hall = at(-6, -27), W = 56, D = 17, y1 = U + 28;
  keepHall(hall, { w: W, d: D, y0: U, foot: M - 1, y1, rise: 17, rows: [{ y: U + 1.8, w: 1.5, h: 3.3 }, { y: U + 7.2, w: 2.5, h: 6.3, kind: 'two' }, { y: U + 15.6, w: 2.1, h: 4.7, kind: 'two' }, { y: U + 22, w: 1.3, h: 2.9 }], bands: [U + 6.3, U + 14.7, U + 21.2], dorm: 9, chim: [[-22, -2], [-13, 3.4], [13, 3.4], [22, -2]], skip: (X, Y, id) => id === 0 && Math.abs(X) < 7.6 });
  { const h = 7.4, k = turnKit(hall, 0, 0, D / 2 + 2.6, 0), big = [-4.3, 0, 4.3].map(X => ({ x: X, y: U + 8.2, w: 3.1, h: 10, kind: 'three' })), small = [-4.3, 0, 4.3].map(X => ({ x: X, y: U + 20.8, w: 1.9, h: 4.4, kind: 'two' })), door = { x: 0, y: U + 0.1, w: 3.6, h: 5.6, rise: 1.8 };
    k.S(as(SK.ashlar, plate(boxPts(-h, M - 1, h, y1), [...big, ...small].map(q => shifted(lancet(q.w, q.h), q.x, q.y)).concat([shifted(openingPts(3.6, 5.6, 1.8), 0, U + 0.1)]), 0.8)), T.light, 0, 0, -0.4); for (const q of [...big, ...small]) keepWindow(k, q); for (const e of [-1, 1]) k.S(as(SK.ashlar, Bx(0.8, y1 - M + 1, 3)), T.light, e * (h - 0.4), (y1 + M - 1) / 2, -2);
    for (const Y of [U + 6.6, U + 19.4]) k.S(as(SK.plaster, RB(h * 2 + 0.6, 0.4, 0.6, 0.05)), T.band, 0, Y, 0.14); for (const e of [-2.15, 2.15]) k.S(as(SK.ashlar, sidePlate([[0, U], [1.0, U], [0.9, U + 6], [0.6, U + 7], [0.55, U + 17.6], [0, U + 19]], [], 0.8)), T.wall, e);
    k.S(as(SK.plaster, plate(openingPts(5.4, 7, 2.7), [shifted(openingPts(3.6, 5.6, 1.8), 0, 0.05)], 1.1)), T.band, 0, U + 0.05, 0.4); doubleDoor(turned(k.S, 0, 0, 0.42, 0), turned(k.W, 0, 0, 0.42, 0), door, T.wood, 0x6b4629, T.band);
    /* 大廳外的石造陽台 */
    k.S(as(SK.plaster, RB(12.6, 0.4, 2.6, 0.06)), T.band, 0, U + 7.7, 1.3); for (const e of [-5.4, -2.7, 2.7, 5.4]) k.S(as(SK.plaster, sidePlate([[0, 0], [0, -2.4], [0.4, -2.3], [1.2, -1.2], [2.3, -0.4], [2.3, 0]], [], 0.6)), T.band, e, U + 7.5, 0); balustrade(turnKit(k, 0, 0, 2.3, 0), -6.1, 6.1, U + 7.9, 0);
    machicoulis(k, h * 2, y1 - 0.2, 0.62, T.light); crowGable(k, h, 15, y1, [{ x: 0, y: y1 + 2.4, w: 2.2, h: 5.2, kind: 'two' }, { x: 0, y: y1 + 9.4, w: 0.9, h: 2.2 }]); steepRoof(turnKit(hall, 0, 0, 4.8, Math.PI / 2), 11, h + 0.4, 15, y1 + 0.1, T.slate);
    for (const e of [-1, 1]) { bartizan(hall, e * (h + 0.2), D / 2 + 2.6, 1.75, U + 15, y1 - U - 11, 12, { face: [0, e * 1.2] }); bartizan(hall, e * (W / 2 + 0.1), D / 2 + 0.1, 2.1, U + 17, 15, 13, { face: [0, e * 1.3], tone: e > 0 ? T.slate : T.copper }); bartizan(hall, e * (W / 2 + 0.1), -D / 2 - 0.1, 2.1, U + 17, 15, 13, { face: [Math.PI] }); post(-6 + e * 4.4, U, -14.6, true); } }

  /* 大塔：全城最高的地方。方形的塔身，塔頂再立一座八角的燈塔 */
  { const X = 30, Z = -28, b = 7, t = U + 58, two = (Y, n) => ({ y: U + Y, w: 1.9, h: 4.8, kind: 'two', n, gap: 4.6 }), one = Y => ({ y: U + Y, w: 1.1, h: 2.8, n: 2, gap: 5 });
    squareTower(K, X, Z, { b, foot: M - 1, top: t, rows: [one(3), two(10.4, 2), one(20), two(27.4, 2), one(37), two(44.4, 2)], bands: [U + 9, U + 18, U + 26, U + 35, U + 43, U + 52], pier: 2 });
    for (const a of [-1, 1]) for (const c of [-1, 1]) bartizan(K, X + a * (b + 0.7), Z + c * (b + 0.7), 1.9, t - 5, 10.5, 9.5, { face: [c > 0 ? 0 : Math.PI] });
    const R = 4.9, w = R * Math.tan(Math.PI / 8), e = t + 15; around(8, a => { const k = at(X + Math.sin(a) * R, Z + Math.cos(a) * R, a), q = { x: 0, y: t + 3, w: 2.0, h: 8.6, kind: 'two' }; k.S(as(SK.ashlar, plate(boxPts(-w - 0.1, t, w + 0.1, e), [shifted(lancet(q.w, q.h), q.x, q.y)], 0.5)), T.light, 0, 0, -0.25); keepWindow(k, q); machicoulis(k, w * 2, e, 0.6, T.light); const o = a + Math.PI / 8, u = R / Math.cos(Math.PI / 8); at(X + Math.sin(o) * u, Z + Math.cos(o) * u, o).S(as(SK.ashlar, RB(0.9, 15, 0.9, 0.05)), T.wall, 0, t + 7.5, 0); });
    witchHat(K, X, e + 0.1, Z, R + 1.7, 27, { eyes: 8, flag: 0x8e2f2c, tip: 1.5 });
    /* 貼著大塔的樓梯塔 */
    const u = X - b - 0.8, v = Z + b + 0.8; S(SK.plaster, lathe([[0.1, U + 22], [0.9, U + 23], [1.0, U + 24.5], [1.9, U + 26], [2.0, U + 27.4], [2.7, U + 29]], 28), T.band, u, 0, v); roundTower(K, u, v, { r: 2.5, foot: U + 28.6, top: t + 6, cap: 13, hat: true, rows: range(U + 31, U + 58, 6.2), face: [-0.8, 0.5], bands: range(U + 36, U + 56, 10), w: 0.8, h: 2, col: T.light, seg: 32 }); }
  /* 左邊細長的圓塔，和大塔一高一低 */
  roundTower(K, -41, -24, { r: 4.5, foot: M - 1, top: U + 44, cap: 20, dh: 4.6, rows: range(U + 4, U + 37, 7), face: [0, -1.2, 1.1], bands: range(U + 10, U + 38, 9), kind: 'two', w: 1.4, h: 3.4, eyes: 5, flag: 0x2f4f7a, col: T.light });

  /* 騎士館：山牆朝著市區 */
  { const X = -38, len = 21, k = at(X, 1.5, Math.PI / 2); keepHall(k, { w: len, d: 13.4, y0: M, foot: -1, y1: M + 17, rise: 13, bay: 4.4, rows: [{ y: M + 1.8, w: 1.4, h: 3.2 }, { y: M + 6.6, w: 2.2, h: 5, kind: 'two' }, { y: M + 13, w: 1.1, h: 2.4 }], bands: [M + 6, M + 12.4], dorm: 4, tone: T.rust, chim: [[-5, -2], [5, 2]] }); for (const e of [-1, 1]) bartizan(K, X + e * 6.8, 12.1, 1.5, M + 11, 9.5, 8.5, { face: [0], tone: T.rust }); }

  /* 禮拜堂：玫瑰窗朝外，兩側是扶壁和小尖塔，後面是圓形的後殿 */
  { const X = 37, Z = 1, k = at(X, Z), hw = 5.8, hl = 11, H = M + 15, bays = [-8.4, -4.2, 0, 4.2, 8.4];
    for (const s of [-1, 1]) { const w = turnKit(k, s * hw, 0, 0, s * Math.PI / 2), holes = bays.map(q => ({ x: q, y: M + 3.4, w: 2.1, h: 9, kind: 'two' })); w.S(as(SK.ashlar, plate(boxPts(-hl, -1, hl, H), holes.map(q => shifted(lancet(q.w, q.h), q.x, q.y)), 0.6)), T.light, 0, 0, -0.3); holes.forEach(q => keepWindow(w, q)); for (const q of [-10.5, -6.3, -2.1, 2.1, 6.3, 10.5]) { w.S(as(SK.ashlar, sidePlate([[0, M - 2], [3, M - 2], [2.8, M + 5], [2.2, M + 6], [2.0, M + 10.6], [0, M + 13.4]], [], 1.0)), T.wall, q); pinnacle(w, q, M + 10.4, 1.6, 0.8); } for (const Y of [M + 2.6, H - 0.3]) w.S(as(SK.plaster, RB(hl * 2, 0.36, 0.6, 0.05)), T.band, 0, Y, 0.15); }
    const g = turnKit(k, 0, 0, hl, 0); g.S(as(SK.ashlar, plate(boxPts(-hw, -1, hw, H), [shifted(lancet(3.0, 5.2), 0, M + 0.05)], 0.7)), T.light, 0, 0, -0.35); crowGable(g, hw, 12, H, [{ x: 0, y: H + 4.2, w: 1.1, h: 3.2 }]); for (const [w, h, d] of [[5.6, 7.6, 0.5], [4.3, 6.4, 0.9]]) g.S(as(SK.plaster, plate(lancet(w, h), [shifted(lancet(w - 1.2, h - 1.15), 0, 0.05)], d)), T.band, 0, M, 0.25); g.S(as(SK.wood, plate(lancet(3, 5.2), [], 0.16)), T.wood, 0, M + 0.05, -0.2); g.S(as(SK.iron, Bx(0.08, 4.8, 0.1)), T.iron, 0, M + 2.5, -0.08); roseWindow(g, 0, M + 11.4, 2.7);
    for (const e of [-1, 1]) { const tw = e * (hw + 0.5); g.S(as(SK.ashlar, RB(2.6, 21, 2.6, 0.08)), T.light, tw, M + 9.5, -0.6); for (const Y of [M + 8, M + 14, M + 20]) g.S(as(SK.plaster, RB(3, 0.34, 3, 0.05)), T.band, tw, Y, -0.6); for (const q of [M + 9.6, M + 15.4]) keepWindow(turnKit(g, tw, 0, 0.72, 0), { x: 0, y: q, w: 0.8, h: 3, out: 0.05 }); g.S(as(SK.slate, lathe([[2.05, M + 20.1], [1.5, M + 22], [0, M + 30]], 4).rotateY(Math.PI / 4)), T.copper, tw, 0, -0.6); spireTip(g, tw, M + 29.7, -0.6, 0.55); }
    steepRoof(turnKit(k, 0, 0, -0.4, Math.PI / 2), hl * 2 - 0.8, hw + 0.5, 12, H + 0.05, T.slate); roundTower(k, 0, -hl, { r: 5.2, foot: M - 1, top: M + 11.6, cap: 7, hat: true, rows: [M + 3], face: [Math.PI, 2.3, -2.3], w: 1.6, h: 6, kind: 'two', col: T.light });
    /* 屋脊上的小尖塔 */
    around(4, a => { const w = turnKit(k, Math.sin(a) * 1.05, 0, 1 + Math.cos(a) * 1.05, a); w.S(as(SK.plaster, plate(boxPts(-1.1, H + 10, 1.1, H + 15), [shifted(lancet(1.2, 3), 0, H + 11.6)], 0.2)), T.lead); }); k.S(as(SK.plaster, RB(2.7, 0.3, 2.7, 0.05)), T.copper, 0, H + 15, 1); k.S(as(SK.slate, lathe([[2.0, H + 15.1], [1.0, H + 17], [0.45, H + 20.5], [0, H + 26]], 4).rotateY(Math.PI / 4)), T.copper, 0, 0, 1); spireTip(k, 0, H + 25.8, 1, 0.7); }

  /* 中間的門塔：從下庭爬一段石階穿過去，塔上有鐘 */
  { const X = 8, Z = 10.2, b = 5.8, t = M + 21, f = at(X, Z + b), arch = openingPts(4.4, 6.6, 2.2); stairs(K, X, 8, 0, M, 33, 17); for (const e of [-5.2, 5.2]) post(X + e, 1.2, 33.4, false);
    squareTower(K, X, Z, { b, foot: -1, top: t, rows: [{ y: M + 9, w: 1.7, h: 4, kind: 'two', n: 2 }, { y: M + 14.6, w: 0.9, h: 2.2, n: 2, gap: 7.4 }], bands: [M + 8, M + 13.8], pier: 1.3, hide: (i, q) => i === 2 && q.y < M + 5 });
    f.S(as(SK.paint, pane(arch)), T.dark, 0, M + 0.05, 0.06); f.S(as(SK.plaster, plate(openingPts(6, 7.8, 3), [shifted(arch, 0, 0.03)], 1.3)), T.band, 0, M + 0.02, 0.4); for (let i = 0; i < 6; i++) f.S(as(SK.iron, Bx(0.13, 5.8, 0.13)), T.iron, (i - 2.5) * 0.7, M + 3.2, 0.16); for (let i = 0; i < 6; i++) f.S(as(SK.iron, Bx(4.2, 0.13, 0.11)), T.iron, 0, M + 0.9 + i * 0.95, 0.16);
    for (const a of [0, Math.PI / 2, -Math.PI / 2]) { const k = at(X + Math.sin(a) * b, Z + Math.cos(a) * b, a), p = C.at(X + Math.sin(a) * (b + 0.12), Z + Math.cos(a) * (b + 0.12)); k.S(as(SK.plaster, latheZ([[1.6, 0], [2.1, 0], [2.18, 0.18], [1.95, 0.36], [1.66, 0.36], [1.6, 0.16]], 40)), T.band, 0, M + 16.4, 0); const c = new THREE.Mesh(new THREE.CircleGeometry(1.64, 36), clockMat); c.position.set(p[0], y + M + 16.4, p[1]); c.rotation.y = ry + a; world.add(c); }
    S(SK.ashlar, Bx(b * 2 - 1.4, 3.4, b * 2 - 1.4), T.light, X, t + 1.7, Z); S(SK.slate, lathe([[b * 1.41, t + 3.3], [b * 1.08, t + 5.6], [0, t + 18]], 4).rotateY(Math.PI / 4), T.slate, X, 0, Z); spireTip(K, X, t + 17.6, Z, 1.1, 0x8e2f2c); lamp(X, M + 5.4, Z + b + 1, 5); }

  /* 下庭的民房 */
  for (const [X, Z, a, w, d, floors, wall, roof] of [[-37, 28.5, 0.85, 7.6, 10, 3, 0xd9cdb4, 0x7a4b3a], [-24.5, 34.5, 0.2, 7.2, 9.4, 3, 0xcfae83, 0x6d4336], [-45.4, 20.4, 1.35, 6.4, 7.6, 2, 0xd6d0c2, 0x5a4a40], [26, 34, -0.25, 7.4, 9.6, 3, 0xd6d0c2, 0x7a4b3a], [38.5, 28, -0.9, 7.8, 9.8, 2, 0xd9b98a, 0x6d4336], [-14, 35.8, 0, 6.6, 8.4, 2, 0xb9bfa8, 0x7a4b3a]]) timberHouse(K, X, Z, a, { w, d, floors, wall, roof });

  /* 門樓：兩座大圓塔夾著拱門，拱門裡吊著鐵柵 */
  { const k = at(0, 50), o = shifted(openingPts(5.4, 7.8, 2.7), 0, 0.01), H = 18; k.S(as(SK.ashlar, plate(boxPts(-6.6, low, 6.6, H), [o], 11)), T.wall, 0, 0, -5.5); S(SK.sett, Bx(5.5, 0.2, 11.4), 0x958c7a, 0, -0.05, 44.6);
    for (const s of [-1, 1]) roundTower(K, s * 9.6, 47, { r: 6, foot: low, top: 24, cap: 17, dh: 4, rows: [4, 10, 16], face: [0, s * 0.8], slit: true, bands: [9, 17], eyes: 5, flag: 0x8e2f2c, col: T.wall });
    for (const [w, h, d] of [[7.6, 9.6, 0.7], [6.6, 8.6, 1.2]]) k.S(as(SK.plaster, plate(openingPts(w, h, w / 2), [shifted(openingPts(w - 1.1, h - 0.7, (w - 1.1) / 2), 0, 0.02)], d)), T.band, 0, 0, 0.2); machicoulis(k, 8.6, H, 1, T.wall); crenels(k, 9, H, 0.95, T.wall); for (const X of [-2.7, 2.7]) keepWindow(k, { x: X, y: 11, w: 1.2, h: 3, out: 0.06 });
    /* 城徽 */
    k.S(as(SK.plaster, plate([[-1.2, 1.5], [-1.2, 0], [0, -1.7], [1.2, 0], [1.2, 1.5]], [], 0.24)), T.band, 0, 12.6, 0.12); for (const [X, c] of [[-0.51, 0x8e2f2c], [0.51, 0x2f4f7a]]) k.S(as(SK.paint, plate(X < 0 ? [[-0.5, 1.2], [-0.5, 0.1], [0.5, -1.25], [0.5, 1.2]] : [[-0.5, 1.2], [-0.5, -1.25], [0.5, 0.1], [0.5, 1.2]], [], 0.07)), c, X, 12.6, 0.27);
    for (let i = 0; i < 9; i++) k.S(as(SK.iron, Bx(0.13, 4, 0.13)), T.iron, (i - 4) * 0.62, 6.2, -1.6); for (let i = 0; i < 6; i++) k.S(as(SK.iron, Bx(5.4, 0.13, 0.11)), T.iron, 0, 4.4 + i * 0.7, -1.6); S(SK.ashlar, Bx(12, 7, 8), T.light, 0, H + 3.4, 43.6); const v = at(0, 47.6); for (const X of [-2.6, 0, 2.6]) keepWindow(v, { x: X, y: H + 2.4, w: 1.1, h: 3, out: 0.06 }); steepRoof(at(0, 43.6), 12, 4.6, 9, H + 6.9, T.slate); for (const s of [-1, 1]) { lamp(s * 3.9, 5, 50.6, 5); chimney(K, s * 4.2, H + 11, 41.6, 6); } lamp(0, 6.4, 44, 5, 0); }

  /* 石拱橋，一路下到橋頭的外門和小廣場 */
  { const e1 = C.land - y, a = 49.8, b = KEEP.fore - 5, top = v => lerp(0, e1, smooth(0, 1, (v - a) / (b - a))), line = range(a, b, 2).map(v => [v, top(v)]), piers = [50.4, 60.2, 70, 79.8, 89.6], w = 7.6, arch = piers.slice(1).map(v => openingPts(w, top(v - 4.9) + 28.2, w / 2).map(([p, q]) => [p + v - 4.9, q - 30]));
    S(SK.ashlar, sidePlate([[a, -32], [b, -32], ...line.slice().reverse()], arch, 6), T.wall); for (const v of piers.slice(1).map(p => p - 4.9)) for (const s of [-1, 1]) at(s * 3.02, v, s * Math.PI / 2).S(as(SK.plaster, arcBand(w / 2, w / 2 + 0.6, -Math.PI / 2, Math.PI / 2, 0.24, 12)), T.band, 0, top(v) - 1.8 - w / 2, 0);
    for (const s of [-1, 1]) { S(SK.ashlar, sidePlate([...line.map(([v, h]) => [v, h - 0.4]), ...line.map(([v, h]) => [v, h + 1.05]).reverse()], [], 0.5), T.wall, s * 3.0); for (const [o, t, d] of [[1.05, 0.22, 0.76], [-0.5, 0.26, 0.86]]) S(SK.plaster, sidePlate([...line.map(([v, h]) => [v, h + o]), ...line.map(([v, h]) => [v, h + o + t]).reverse()], [], d), T.band, s * 3.0);
      for (const v of piers) { const h = top(v); S(SK.ashlar, sidePlate([[-1.1, 0], [1.1, 0], [1.9, -31], [-1.9, -31]], [], 2.4), T.base, s * 3.5, h - 1.2, v); S(SK.plaster, sidePlate([[-1.3, 0], [1.3, 0], [0.8, 0.9], [-0.8, 0.9]], [], 2.6), T.band, s * 3.4, h - 1.2, v); S(SK.ashlar, RB(1.3, 2.4, 1.6, 0.05), T.wall, s * 3.3, h + 0.6, v); S(SK.plaster, RB(1.6, 0.24, 1.9, 0.05), T.band, s * 3.3, h + 1.9, v); post(s * 3.3, h + 2.0, v, false); } }
    S(SK.sett, plate([...line, ...line.map(([v, h]) => [v, h + 0.05]).reverse()], [], 5.6).rotateY(-Math.PI / 2), 0x958c7a);
    { const Z = 86, h = top(Z), k = at(0, Z); for (const s of [-1, 1]) roundTower(K, s * 5.4, Z, { r: 2.5, foot: h - 24, top: h + 10.5, cap: 9, hat: true, rows: [h + 3, h + 6.8], face: [0, s * 1.3], slit: true, bands: [h + 1.5], seg: 30 }); k.S(as(SK.ashlar, plate(boxPts(-3.6, h - 1, 3.6, h + 9.5), [shifted(openingPts(4.6, 5.8, 2.3), 0, h + 0.02)], 2.4)), T.wall); k.S(as(SK.plaster, plate(openingPts(5.8, 6.5, 2.9), [shifted(openingPts(4.6, 5.8, 2.3), 0, 0.02)], 3)), T.band, 0, h, 0); for (const q of [0, Math.PI]) { const u = at(0, Z + Math.cos(q) * 1.2, q); machicoulis(u, 6, h + 9.4, 0.8, T.wall); crenels(u, 6, h + 9.4, 0.76, T.wall); } lamp(0, h + 5, Z, 4.5); }
    S(SK.ashlar, Cy(6.8, 8.4, 11, 40), T.base, 0, e1 - 5.56, KEEP.fore); S(SK.sett, Cy(6.8, 6.8, 0.1, 40), 0x958c7a, 0, e1 - 0.03, KEEP.fore); for (let i = 0; i < 26; i++) { const q = i / 26 * Math.PI * 2; if (Math.abs(Math.cos(q)) > 0.82) continue; const u = at(Math.sin(q) * 6.6, KEEP.fore + Math.cos(q) * 6.6, q); u.S(as(SK.ashlar, RB(1.74, 1.2, 0.5, 0.05)), T.wall, 0, e1 + 0.5, 0); u.S(as(SK.plaster, RB(1.8, 0.2, 0.7, 0.05)), T.band, 0, e1 + 1.16, 0); } }

  /* 庭院裡：水井、噴泉、樹、燈和走動的人 */
  { const X = -9, Z = 27; S(SK.stone, lathe([[1.5, 0], [1.5, 0.95], [1.62, 1.0], [1.62, 1.14], [1.15, 1.14], [1.15, 0.3], [0, 0.3]], 28), T.base, X, 0, Z); for (const s of [-1, 1]) S(SK.wood, RB(0.2, 3.0, 0.2, 0.03), T.wood, X + s * 1.35, 1.6, Z); S(SK.wood, CyX(0.13, 0.13, 2.6, 10), T.wood, X, 2.4, Z); S(SK.slate, lathe([[2.4, 3.0], [0, 4.6]], 4).rotateY(Math.PI / 4), T.slate, X, 0, Z); }
  { const X = -12, Z = 4; S(SK.plaster, lathe([[3.6, 0], [3.6, 0.3], [3.2, 0.4], [3.2, 0.9], [3.45, 1.0], [3.45, 1.16], [2.9, 1.16], [2.9, 0.5], [0, 0.5]], 36), T.band, X, M, Z); S(SK.plaster, lathe([[0.7, 0.4], [0.4, 0.8], [0.34, 1.9], [0.6, 2.1], [1.7, 2.5], [1.8, 2.7], [1.5, 2.66], [0.3, 2.5], [0.24, 3.4], [0.8, 3.7], [0.86, 3.86], [0.2, 3.8], [0.12, 4.4], [0, 4.7]], 28), T.light, X, M, Z); S(SK.paint, Cy(2.9, 2.9, 0.06, 32), 0x31464c, X, M + 0.92, Z); }
  for (const [X, Z, k, h, Y] of [[-4, 38, 'broad', 0.5, 0], [17, 37, 'autumn', 0.5, 0], [-30, 22, 'autumn', 0.44, 0], [19, 24, 'broad', 0.55, 0], [32, 21, 'bush', 0.9, 0], [-18, 21, 'bush', 0.8, 0], [47, 21, 'broad', 0.42, 0], [-24, 9, 'broad', 0.55, M], [22, 9, 'autumn', 0.5, M], [23, -5, 'broad', 0.5, M], [-3, 11, 'bush', 0.8, M], [-24, -5, 'autumn', 0.42, M], [14, -15, 'bush', 0.7, U], [-28, -15, 'bush', 0.7, U]]) { const p = C.at(X, Z); S(SK.plaster, lathe([[1.4, 0], [1.4, 0.5], [1.05, 0.5], [1.05, 0.34], [0, 0.34]], 20), T.base, X, Y, Z); townTrees.push({ kind: k, at: [p[0], y + Y + 0.25, p[1], h, r()] }); }
  for (const [X, Y, Z] of [[-2, 0, 24], [18, 0, 30], [-20, 0, 26], [33, 0, 37], [-20, M, 12], [18, M, 1], [-20, M, -4], [24, M, 12], [-26, U, -14.6], [16, U, -14.6]]) post(X, Y, Z, true);
  for (const [X, Y, Z] of [[-7, 0, 25], [-10.4, 0, 29], [2, 0, 40], [5, 0, 36], [19, 0, 21], [-30, 0, 27], [0, 0, 47], [11, 1.5, 28.7], [-14, M, 8.4], [-8, M, 1.6], [2, M, -3], [16, M, 5], [28, M, 14], [-5, U, -14], [-8.4, U, -13.6], [12, U, -14], [-22, U, -13.4]]) { const p = C.at(X, Z); standFolk(p[0], y + Y, p[1], r() * 6.28, r); }

  C.body = [meshOf(lists.S, castleMat)]; meshOf(lists.W, windowMat, null, false); meshOf(lists.L, lampMat, null, false); lightPools(pools); const small = meshOf(lists.D, castleMat); C.fine = [small]; TOWN_LOD.push([small.geometry.boundingSphere.center, small, 340]);
}
/* 交給 core/sitelight.js 算光影 */
function lightSites() {
  const C = KEEP.view, P = HYDRO.view; if (C) SITE_LIGHT.add(C, [78, 82, -34, 156, 20], [...C.body, C.crag], C.fine); if (P) SITE_LIGHT.add(P, [Math.max(...P.ends) + 4, 72, -6, P.P + 44, 34], [...P.body, P.crag], P.fine);
  SITE_LIGHT.bake();
}
