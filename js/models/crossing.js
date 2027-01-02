/* 平交道：柏油路、標線、遮斷機、警示牌。兩端各有一個圓環，野外道路從那裡接出去；鎮上的平交道直接接在街尾的圓環 */
'use strict';

const LOOP_R = 8.6; /* 野外平交道兩端圓環的半徑 */
/* 這一段鐵道前後 r 公尺都在平地上，不是橋也不是隧道 */
const openTrack = (s, r) => range(-r, r, 2).every(d => { const i = idxOf(s + d); return BR[i] <= 0.05 && TUL[i] <= 0.05; });
/* 沿著鐵道，兩個位置相隔多遠；附近是不是已經有平交道 */
const railGap = (a, b) => Math.abs(((a - b) % L + 1.5 * L) % L - L / 2), nearCrossing = (s, r) => crossings.some(c => railGap(s, c.s) < r);
/* 這一點是不是在平交道的馬路上；m 是另外多留的寬度 */
function onCrossingRoad(cr, x, z, m) {
  const dx = x - cr.x, dz = z - cr.z, w = dx * cr.tx + dz * cr.tz, o = dx * cr.sx + dz * cr.sz; if (Math.abs(w) > LOOP_R + m || o < -cr.e[0] - LOOP_R - m || o > cr.e[1] + LOOP_R + m) return false;
  return (Math.abs(w) < ROAD.rim + m && o > -cr.e[0] && o < cr.e[1]) || Math.hypot(w, o + cr.e[0]) < LOOP_R + m || Math.hypot(w, o - cr.e[1]) < LOOP_R + m;
}
/* 圓形的路面，中央有一座小圓環。height(x,z) 是路面高度 */
function roadDisc(list, x, z, r, height, island) {
  const n = 40, ring = (r0, r1, col, kind, lift) => { const P = [], U = [], m = Math.max(1, Math.ceil((r1 - r0) / 1.6)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, u = lerp(r0, r1, j / m), v = lerp(r0, r1, (j + 1) / m); for (const [t, k] of [[a, u], [b, v], [a, v], [a, u], [b, u], [b, v]]) { const X = x + Math.cos(t) * k, Z = z + Math.sin(t) * k; P.push(X, height(X, Z) + lift, Z); U.push(X, Z, kind, 9); } } for (let i = 0; i < P.length; i += 9) { const c = (P[i + 5] - P[i + 2]) * (P[i + 6] - P[i]) - (P[i + 3] - P[i]) * (P[i + 8] - P[i + 2]); if (c < 0) for (const [A, k] of [[P, 3], [U, 4]]) { const o = A === P ? i : i / 3 * 4; for (let q = 0; q < k; q++) { const t = A[o + k + q]; A[o + k + q] = A[o + 2 * k + q]; A[o + 2 * k + q] = t; } } } const g = rawGeo(P); g.setAttribute('surf', new THREE.Float32BufferAttribute(U, 4)); list.push([g, col]); };
  ring(0, r, 0x5c5d5e, SK.road, 0.012); if (!island) return; const y = height(x, z), F = grp(list, x, y, z, 0); F(as(SK.plaster, lathe([[island, -0.1], [island, 0.16], [island - 0.05, 0.2], [island - 0.2, 0.2], [island - 0.24, 0.12]], 40)), 0xb4aa98); F(as(SK.leaf, lathe([[island - 0.22, 0.12], [island * 0.5, 0.26], [0, 0.3]], 32)), 0x4c7434);
}
/* 中央種花的圓環；n 是 {x, z, r} */
function plantedDisc(list, { x, z, r }, height, own) { roadDisc(list, x, z, r, height, r * 0.36); blooms(grp(list, x, height(x, z) + 0.25, z, 0), 0, 0, 0, r * 0.45, r * 0.45, own, [0xc93f56, 0xd9a63a, 0xf0e2d0], Math.round(r * r * 2.6)); }
class CrossRoad extends Street {
  constructor(f, a, b, height, rows) { super(0, 1, a, b, rows, (o, w) => { const x = f.x + f.sx * o + f.tx * w, z = f.z + f.sz * o + f.tz * w; return [x, height(o, w, x, z), z]; }); }
}
/* town 是鎮上的平交道兩邊的圓環 [-o 那側, +o 那側]；不給就自己在兩端蓋圓環 */
function buildCrossing(sc, town) {
  const f = frameAt(sc, 0), cr = { town: !!town, reach: town ? 95 : 150, s: sc, arms: [], down: 0, active: false, lamps: [], x: f.x, z: f.z, sx: f.sx, sz: f.sz, tx: f.tx, tz: f.tz, e: [0, 0] }, own = mulberry32(seed ^ Math.round(sc * 7));
  /* 馬路往兩邊延伸，遇到水邊或陡坡就在那之前迴轉 */
  if (town) cr.e = town.map(n => ROUND_O - n.r + 0.6); else [-1, 1].forEach((s, i) => { let o = 26, h = baseH(f.x + f.sx * s * 20, f.z + f.sz * s * 20); for (let q = 26; q <= 84; q += 4) { const x = f.x + f.sx * s * q, z = f.z + f.sz * s * q, k = baseH(x, z); nearest(x, z); if (k < waterY + 1.6 || Math.abs(k - h) > 1.5 || NT_d < Math.min(q, 60) * 0.7 || townSpot(x, z)) break; h = k; o = q; } cr.e[i] = Math.max(26, o - LOOP_R); });
  const land = (x, z) => Math.max(terrainH(x, z), groundY(x, z)) + 0.10, level = f.y + 0.195;
  const height = (o, w, x, z) => { const a = Math.abs(o), y = land(x, z); return a < 4.2 ? level : a < 15 ? Math.max(lerp(level, y, smooth(4.2, 15, a)), a > 9 ? y : -1e9) : y + (town ? 0.05 * smooth(15, 23, a) : 0); };
  const road = 0x5c5d5e, dirt = 0x8a7d68, { tar, rim, line } = ROAD, rows = [[-rim, dirt, SK.gravel], [-tar, road, SK.road], [-tar / 2, road, SK.road], [0, road, SK.road], [tar / 2, road, SK.road], [tar, dirt, SK.gravel], [rim]].map(([o, c, k]) => ({ o, y: 0, c, k }));
  const end = town ? 0 : lip({ r: LOOP_R }, rim), st = new CrossRoad(f, end - cr.e[0], cr.e[1] - end, height, rows), list = [], paint = [], plates = new Plates(), bag = new PropBag(); st.build(list);
  const ends = town || [-1, 1].map(s => { const o = s < 0 ? -cr.e[0] : cr.e[1]; return addDisc(f.x + f.sx * o, f.z + f.sz * o, LOOP_R, { out: Math.atan2(f.sz * s, f.sx * s) }); }); if (!town) { ends[0].twin = ends[1]; ends[1].twin = ends[0]; }
  if (!town) for (const s of [-1, 1]) { const o = s < 0 ? -cr.e[0] : cr.e[1]; const p = [f.x + f.sx * o, land(f.x + f.sx * o, f.z + f.sz * o), f.z + f.sz * o]; plantedDisc(list, { x: p[0], z: p[2], r: LOOP_R }, land, own); signPost(list, plates, p, Math.atan2(f.sx * -s, f.sz * -s), [[SIGN.round, 0.6]], 2.1); }
  /* 標線：黃虛線、白邊線、停止線、「慢」 */
  for (const [a, b] of [[-cr.e[0] + 8.5, -9], [9, cr.e[1] - 8.5]]) { for (let q = a; q < b - 0.5; q += 5) { const near = Math.min(Math.abs(q), Math.abs(q + 5)) < 26; mark(paint, st, q, Math.min(b, q + (near ? 5 : 2.6)), -0.06, 0.06, LINE_Y); } for (const w of [-line, line]) mark(paint, st, a, b, w - 0.05, w + 0.05, LINE_W); }
  for (const s of [-1, 1]) { mark(paint, st, s * 8.4, s * 8.85, s > 0 ? 0.1 : 0.08 - line, s > 0 ? line - 0.08 : -0.1, LINE_W); if (cr.e[s > 0 ? 1 : 0] > 24) { const p = st.at(s * 19, s * ROAD.lane); plates.add(plateGeo(SIGN.slow, 1.5, 3.0), p[0], p[1] + 0.03, p[2], Math.atan2(-f.sx * s, -f.sz * s) + Math.PI, -Math.PI / 2 - Math.asin(clamp((st.at(s * 20, s * ROAD.lane)[1] - st.at(s * 18, s * ROAD.lane)[1]) / 2, -0.5, 0.5)) * 1); } for (let k = 0; k < 3; k++) mark(paint, st, s * (12 + k * 1.1), s * (12.4 + k * 1.1), s > 0 ? 0.1 : 0.08 - line, s > 0 ? line - 0.08 : -0.1, LINE_W); }
  /* 鋼軌之間的橡膠板與輪緣槽。模型的 x 軸朝 -o */
  const C = grp(list, f.x, f.y, f.z, f.hd); for (let i = 0; i < 6; i++) { const z = -4.5 + i * 1.8; C(as(SK.road, RB(1.18, 0.1, 1.76, 0.015)), 0x4a4a4a, 0, 0.158, z); for (const s of [-1, 1]) C(as(SK.road, RB(0.62, 0.1, 1.76, 0.015)), 0x4a4a4a, s * 1.17, 0.158, z); } for (const s of [-1, 1]) { C(as(SK.iron, Bx(0.1, 0.02, 10.8)), 0x0c0c0c, s * 0.64, 0.196, 0); C(as(SK.iron, Bx(0.05, 0.02, 10.8)), 0x26282a, s * 1.52, 0.2, 0); }
  for (const s of [1, -1]) {
    const px = -s * 6.2, pz = s * 6.05, P = (g, c, ...a) => C(as(SK.paint, g), c, ...a), out = s > 0 ? -Math.PI / 2 : Math.PI / 2, base = land(f.x + f.sx * s * 6.2 + f.tx * pz, f.z + f.sz * s * 6.2 + f.tz * pz) - 0.1 - f.y, Y = Math.min(0.1, base);
    /* 警報機：黃黑相間的桿子、交叉牌、兩顆紅燈、警鈴 */
    C(as(SK.stone, RB(0.62, 0.9, 0.62, 0.03)), 0x9a948a, px, Y - 0.28, pz); for (let i = 0; i < 9; i++) P(Cy(0.062, 0.062, 0.42, 14), i % 2 ? 0x1a1a1a : 0xc79a24, px, Y + 0.38 + i * 0.42, pz);
    const top = Y + 3.95, T = turned(C, px, 0, pz, out); T(as(SK.paint, lathe([[0, 0.24], [0.05, 0.22], [0.15, 0.1], [0.17, 0], [0, 0]], 20)), 0x8d9294, 0, top + 0.02, 0);
    for (const e of [-1, 1]) for (let i = -2; i <= 2; i++) T(as(SK.paint, RB(0.29, 0.2, 0.025, 0.006)), i % 2 ? 0x1a1a1a : 0xd0a127, Math.cos(e * 0.62) * i * 0.29, top - 0.55 + Math.sin(e * 0.62) * i * 0.29, 0.085 + e * 0.013, 0, 0, e * 0.62);
    T(as(SK.paint, RB(1.16, 0.09, 0.09, 0.02)), 0x1d2021, 0, top - 1.32, 0.05); for (const e of [-1, 1]) { T(as(SK.paint, CyZ(0.26, 0.26, 0.03, 28)), 0x111213, e * 0.42, top - 1.32, 0.12); T(as(SK.paint, CyZ(0.15, 0.17, 0.12, 24)), 0x1d2021, e * 0.42, top - 1.32, 0.06); T(as(SK.paint, Cy(0.17, 0.17, 0.22, 20, true, Math.PI * 0.42, Math.PI * 1.16).rotateX(Math.PI / 2)), 0x111213, e * 0.42, top - 1.32, 0.23); }
    const q = [f.x + f.sx * s * 6.2 + f.tx * pz, f.z + f.sz * s * 6.2 + f.tz * pz], face = Math.atan2(f.sx * s, f.sz * s); plates.add(plateGeo(SIGN.look, 0.86, 0.86), q[0] + Math.sin(face) * 0.09, f.y + top - 2.12, q[1] + Math.cos(face) * 0.09, face);
    const ms = [0, 1].map(() => TM({ color: 0x3a0806, emissive: 0xff2010, emissiveIntensity: 0, roughness: 0.25 }));
    ms.forEach((m, i) => { const b = new THREE.Mesh(Sp(0.14, 18, 12).scale(1, 1, 0.45), m); b.position.set(q[0], f.y + top - 1.32, q[1]); b.rotation.y = face; b.translateX(i ? 0.42 : -0.42); b.translateZ(0.14); world.add(b); cr.lamps.push(m); });
    /* 遮斷機：機箱、配重與往上收的橫桿 */
    const mz = pz - s * 0.1, mx = px - s * -0.62; C(as(SK.stone, RB(0.7, 0.5, 0.6, 0.03)), 0x9a948a, mx, Y - 0.12, mz); P(RB(0.46, 0.92, 0.42, 0.04), 0xc79a24, mx, Y + 0.58, mz); P(RB(0.5, 0.06, 0.46, 0.02), 0x1a1a1a, mx, Y + 1.06, mz); P(RB(0.3, 0.4, 0.02, 0.01), 0xa98320, mx, Y + 0.62, mz + s * 0.215);
    const piv = new THREE.Group(); piv.position.set(f.x, f.y + Y + 0.98, f.z); piv.rotation.y = f.hd; piv.translateX(mx + s * -0.3); piv.translateZ(mz);
    const arm = new THREE.Group(), am = new THREE.Mesh(limb([0, 0, s * 0.3], [0, 0, -s * 8.2], 0.08, 0.04, 10), armMat), al = [], L = grp(al, 0, 0, 0, 0); { const g = am.geometry, p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(p.getZ(i)) / 3.2, 0.5); armMat.map.wrapS = THREE.RepeatWrapping; }
    am.castShadow = true; arm.add(am); L(RB(0.16, 0.34, 0.72, 0.03), 0x2a2c2d, 0, 0, s * 0.62); L(CyX(0.11, 0.11, 0.3, 16), 0x6d7274, 0, 0, 0); for (let i = 0; i < 11; i++) L(Bx(0.012, 0.42, 0.012), 0xb8b4a8, 0, -0.22, -s * (1.0 + i * 0.66)); L(Bx(0.012, 0.012, 6.7), 0xb8b4a8, 0, -0.43, -s * 4.3); const am2 = new THREE.Mesh(mergeGeos(al), vcFlat); am2.castShadow = true; arm.add(am2);
    for (const k of [2.6, 5.3, 8.0]) { const b = new THREE.Mesh(Sp(0.05, 10, 8), ms[0]); b.position.set(0, 0.1, -s * k); arm.add(b); }
    piv.add(arm); world.add(piv); cr.arms.push({ arm, s });
    /* 路旁：護欄、反光柱、預告標誌、控制箱、電線 */
    for (const w of [-1, 1]) { for (let k = 0; k < 3; k++) { const p = st.at(s * (4.2 + k * 1.5), w * 5.5), x = p[0] + f.tx * w * 0.6, z = p[2] + f.tz * w * 0.6, F = grp(list, x, Math.min(p[1], land(x, z) + 0.3), z, f.hd); if (w * s > 0 && k > 0) continue; F(as(SK.paint, RB(0.11, 0.95, 0.11, 0.015)), 0xd9d4c4, 0, 0.42, 0); F(as(SK.paint, RB(0.115, 0.13, 0.115, 0.01)), 0xb23a2c, 0, 0.74, 0); } }
    for (let o = 20; o < cr.e[s > 0 ? 1 : 0] - 4; o += 9) for (const w of [-5.3, 5.3]) { const p = st.at(s * o, w), F = grp(list, p[0], p[1] - 0.05, p[2], 0); F(as(SK.paint, RB(0.09, 0.78, 0.09, 0.02)), 0xe0dccf, 0, 0.36, 0); F(as(SK.paint, RB(0.095, 0.09, 0.095, 0.01)), w * s > 0 ? 0xc9622a : 0xb23a2c, 0, 0.62, 0); }
    const far = cr.e[s > 0 ? 1 : 0]; { const o = Math.min(34, far - (town ? 3.5 : 5)), p = st.at(s * o, s * 5.4); signPost(list, plates, p, face, [[SIGN.rail, 0.82], [SIGN.limit, 0.56]], 3.05); } { const p = st.at(s * 13.5, -s * 5.4); signPost(list, plates, p, face + Math.PI, [[SIGN.limit, 0.56]], 2.5); }
    if (s > 0) { const p = [f.x + f.sx * 4.6 + f.tx * -7.9, 0, f.z + f.sz * 4.6 + f.tz * -7.9]; p[1] = land(p[0], p[2]) - 0.14; bag.put('cabinet', p, face, 1.1); }
  }
  meshOf(list, vcMat); meshOf(paint, paintMat, null, false); plates.flush(); bag.flush(); crossings.push(cr);
  const shut = () => cr.active || cr.down > 0.02, tip = town ? 0 : LOOP_R - 0.7;
  addEdge({ A: ends[0], B: ends[1], at: (s, o) => st.at(s, -o), s0: -cr.e[0] + tip, s1: cr.e[1] - tip, lane: ROAD.lane, gap: 60, stops: [{ s: -9.3, d: 1, shut }, { s: 9.3, d: -1, shut }] });
}
