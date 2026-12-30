/* 平交道：柏油路、標線、遮斷機、警示牌，兩端各有一個迴轉道讓車子來回 */
'use strict';

const LOOP_R = 6.2; /* 迴轉道的半徑 */
/* 這一點是不是在平交道的馬路上；m 是另外多留的寬度 */
function onCrossingRoad(cr, x, z, m) {
  const dx = x - cr.x, dz = z - cr.z, w = dx * cr.tx + dz * cr.tz, o = dx * cr.sx + dz * cr.sz; if (Math.abs(w) > LOOP_R + m || o < -cr.e[0] - LOOP_R - m || o > cr.e[1] + LOOP_R + m) return false;
  return (Math.abs(w) < 3.75 + m && o > -cr.e[0] && o < cr.e[1]) || Math.hypot(w, o + cr.e[0]) < LOOP_R + m || Math.hypot(w, o - cr.e[1]) < LOOP_R + m;
}
/* 圓形的路面，中央有一座小圓環。height(x,z) 是路面高度 */
function roadDisc(list, x, z, r, height, island) {
  const n = 40, ring = (r0, r1, col, kind, lift) => { const P = [], U = [], m = Math.max(1, Math.ceil((r1 - r0) / 1.6)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, u = lerp(r0, r1, j / m), v = lerp(r0, r1, (j + 1) / m); for (const [t, k] of [[a, u], [b, v], [a, v], [a, u], [b, u], [b, v]]) { const X = x + Math.cos(t) * k, Z = z + Math.sin(t) * k; P.push(X, height(X, Z) + lift, Z); U.push(X, Z, kind, 9); } } for (let i = 0; i < P.length; i += 9) { const c = (P[i + 5] - P[i + 2]) * (P[i + 6] - P[i]) - (P[i + 3] - P[i]) * (P[i + 8] - P[i + 2]); if (c < 0) for (const [A, k] of [[P, 3], [U, 4]]) { const o = A === P ? i : i / 3 * 4; for (let q = 0; q < k; q++) { const t = A[o + k + q]; A[o + k + q] = A[o + 2 * k + q]; A[o + 2 * k + q] = t; } } } const g = rawGeo(P); g.setAttribute('surf', new THREE.Float32BufferAttribute(U, 4)); list.push([g, col]); };
  ring(0, r, 0x5c5d5e, SK.road, 0.012); if (!island) return; const y = height(x, z), F = grp(list, x, y, z, 0); F(as(SK.plaster, lathe([[island, -0.1], [island, 0.16], [island - 0.05, 0.2], [island - 0.2, 0.2], [island - 0.24, 0.12]], 40)), 0xb4aa98); F(as(SK.leaf, lathe([[island - 0.22, 0.12], [island * 0.5, 0.26], [0, 0.3]], 32)), 0x4c7434);
}
class CrossRoad extends Street {
  constructor(f, a, b, height, rows) { super(0, 1, a, b, rows, (o, w) => { const x = f.x + f.sx * o + f.tx * w, z = f.z + f.sz * o + f.tz * w; return [x, height(o, w, x, z), z]; }); }
}
function buildCrossing(sc, rand) {
  const f = frameAt(sc, 0), cr = { s: sc, arms: [], down: 0, active: false, lamps: [], x: f.x, z: f.z, sx: f.sx, sz: f.sz, tx: f.tx, tz: f.tz, e: [0, 0] }, own = mulberry32(seed ^ Math.round(sc * 7)); rand(); rand();
  /* 馬路往兩邊延伸，遇到水邊或陡坡就在那之前迴轉 */
  [-1, 1].forEach((s, i) => { let o = 26, h = baseH(f.x + f.sx * s * 20, f.z + f.sz * s * 20); for (let q = 26; q <= 84; q += 4) { const x = f.x + f.sx * s * q, z = f.z + f.sz * s * q, k = baseH(x, z); nearest(x, z); if (k < waterY + 1.6 || Math.abs(k - h) > 1.5 || NT_d < Math.min(q, 60) * 0.7 || townSpot(x, z)) break; h = k; o = q; } cr.e[i] = Math.max(26, o - LOOP_R); });
  const land = (x, z) => Math.max(terrainH(x, z), groundY(x, z)) + 0.10, level = f.y + 0.195;
  const height = (o, w, x, z) => { const a = Math.abs(o), y = land(x, z); return a < 4.2 ? level : a < 15 ? Math.max(lerp(level, y, smooth(4.2, 15, a)), a > 9 ? y : -1e9) : y; };
  const road = 0x5c5d5e, dirt = 0x8a7d68, rows = [{ o: -3.95, y: 0, c: dirt, k: SK.gravel }, { o: -3.2, y: 0, c: road, k: SK.road }, { o: -1.6, y: 0, c: road, k: SK.road }, { o: 0, y: 0, c: road, k: SK.road }, { o: 1.6, y: 0, c: road, k: SK.road }, { o: 3.2, y: 0, c: dirt, k: SK.gravel }, { o: 3.95, y: 0 }];
  const st = new CrossRoad(f, -cr.e[0], cr.e[1], height, rows), list = [], paint = [], plates = new Plates(), bag = new PropBag(); st.build(list);
  for (const s of [-1, 1]) { const o = s < 0 ? -cr.e[0] : cr.e[1]; roadDisc(list, f.x + f.sx * o, f.z + f.sz * o, LOOP_R, (x, z) => land(x, z), 1.9); const p = [f.x + f.sx * o, land(f.x + f.sx * o, f.z + f.sz * o), f.z + f.sz * o]; blooms(grp(list, p[0], p[1] + 0.25, p[2], 0), 0, 0, 0, 2.4, 2.4, own, [0xc93f56, 0xd9a63a, 0xf0e2d0], 130); signPost(list, plates, p, Math.atan2(f.sx * -s, f.sz * -s), [[SIGN.round, 0.6]], 2.1); }
  /* 標線：黃虛線、白邊線、停止線、「慢」 */
  for (const [a, b] of [[-cr.e[0] + 6, -9], [9, cr.e[1] - 6]]) { for (let q = a; q < b - 0.5; q += 5) { const near = Math.min(Math.abs(q), Math.abs(q + 5)) < 26; mark(paint, st, q, Math.min(b, q + (near ? 5 : 2.6)), -0.06, 0.06, LINE_Y); } for (const w of [-3.02, 3.02]) mark(paint, st, a, b, w - 0.05, w + 0.05, LINE_W); }
  for (const s of [-1, 1]) { mark(paint, st, s * 8.4, s * 8.85, s > 0 ? 0.1 : -2.95, s > 0 ? 2.95 : -0.1, LINE_W); if (cr.e[s > 0 ? 1 : 0] > 24) { const p = st.at(s * 19, s * 1.55); plates.add(plateGeo(SIGN.slow, 1.5, 3.0), p[0], p[1] + 0.03, p[2], Math.atan2(-f.sx * s, -f.sz * s) + Math.PI, -Math.PI / 2 - Math.asin(clamp((st.at(s * 20, s * 1.55)[1] - st.at(s * 18, s * 1.55)[1]) / 2, -0.5, 0.5)) * 1); } for (let k = 0; k < 3; k++) mark(paint, st, s * (12 + k * 1.1), s * (12.4 + k * 1.1), s > 0 ? 0.1 : -2.95, s > 0 ? 2.95 : -0.1, LINE_W); }
  /* 鋼軌之間的橡膠板與輪緣槽。模型的 x 軸朝 -o */
  const C = grp(list, f.x, f.y, f.z, f.hd); for (let i = 0; i < 4; i++) { const z = -2.7 + i * 1.8; C(as(SK.road, RB(1.18, 0.1, 1.76, 0.015)), 0x4a4a4a, 0, 0.158, z); for (const s of [-1, 1]) C(as(SK.road, RB(0.62, 0.1, 1.76, 0.015)), 0x4a4a4a, s * 1.17, 0.158, z); } for (const s of [-1, 1]) { C(as(SK.iron, Bx(0.1, 0.02, 7.2)), 0x0c0c0c, s * 0.64, 0.196, 0); C(as(SK.iron, Bx(0.05, 0.02, 7.2)), 0x26282a, s * 1.52, 0.2, 0); }
  for (const s of [1, -1]) {
    const px = -s * 6.2, pz = s * 4.35, P = (g, c, ...a) => C(as(SK.paint, g), c, ...a), out = s > 0 ? -Math.PI / 2 : Math.PI / 2, base = land(f.x + f.sx * s * 6.2 + f.tx * pz, f.z + f.sz * s * 6.2 + f.tz * pz) - 0.1 - f.y, Y = Math.min(0.1, base);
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
    const arm = new THREE.Group(), am = new THREE.Mesh(limb([0, 0, s * 0.3], [0, 0, -s * 7.1], 0.075, 0.04, 10), armMat), al = [], L = grp(al, 0, 0, 0, 0); { const g = am.geometry, p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(p.getZ(i)) / 3.2, 0.5); armMat.map.wrapS = THREE.RepeatWrapping; }
    am.castShadow = true; arm.add(am); L(RB(0.16, 0.34, 0.72, 0.03), 0x2a2c2d, 0, 0, s * 0.62); L(CyX(0.11, 0.11, 0.3, 16), 0x6d7274, 0, 0, 0); for (let i = 0; i < 9; i++) L(Bx(0.012, 0.42, 0.012), 0xb8b4a8, 0, -0.22, -s * (1.0 + i * 0.7)); L(Bx(0.012, 0.012, 5.7), 0xb8b4a8, 0, -0.43, -s * 3.8); const am2 = new THREE.Mesh(mergeGeos(al), vcFlat); am2.castShadow = true; arm.add(am2);
    for (const k of [2.4, 4.6, 6.9]) { const b = new THREE.Mesh(Sp(0.05, 10, 8), ms[0]); b.position.set(0, 0.1, -s * k); arm.add(b); }
    piv.add(arm); world.add(piv); cr.arms.push({ arm, s });
    /* 路旁：護欄、反光柱、預告標誌、控制箱、電線 */
    for (const w of [-4.5, 4.5]) { for (let k = 0; k < 3; k++) { const p = st.at(s * (4.2 + k * 1.5), w * 0.87), F = grp(list, p[0] + f.tx * (w - w * 0.87), Math.min(p[1], land(p[0] + f.tx * (w * 0.13), p[2] + f.tz * (w * 0.13)) + 0.3), p[2] + f.tz * (w - w * 0.87), f.hd); if (w * s > 0 && k > 0) continue; F(as(SK.paint, RB(0.11, 0.95, 0.11, 0.015)), 0xd9d4c4, 0, 0.42, 0); F(as(SK.paint, RB(0.115, 0.13, 0.115, 0.01)), 0xb23a2c, 0, 0.74, 0); } }
    for (let o = 20; o < cr.e[s > 0 ? 1 : 0] - 4; o += 9) for (const w of [-3.7, 3.7]) { const p = st.at(s * o, w), F = grp(list, p[0], p[1] - 0.05, p[2], 0); F(as(SK.paint, RB(0.09, 0.78, 0.09, 0.02)), 0xe0dccf, 0, 0.36, 0); F(as(SK.paint, RB(0.095, 0.09, 0.095, 0.01)), w * s > 0 ? 0xc9622a : 0xb23a2c, 0, 0.62, 0); }
    const far = cr.e[s > 0 ? 1 : 0]; { const o = Math.min(34, far - 5), p = st.at(s * o, s * 3.8); signPost(list, plates, p, face, [[SIGN.rail, 0.82], [SIGN.limit, 0.56]], 3.05); } { const p = st.at(s * 13.5, -s * 3.85); signPost(list, plates, p, face + Math.PI, [[SIGN.limit, 0.56]], 2.5); }
    if (s > 0) { const p = [f.x + f.sx * 4.6 + f.tx * -6.2, 0, f.z + f.sz * 4.6 + f.tz * -6.2]; p[1] = land(p[0], p[2]) - 0.14; bag.put('cabinet', p, face, 1.1); }
  }
  meshOf(list, vcMat); meshOf(paint, paintMat, null, false); plates.flush(); bag.flush(); crossings.push(cr);
  /* 車道：靠右行駛，兩端繞圓環回頭 */
  const path = [], a = -cr.e[0], b = cr.e[1], R = 3.95; for (let o = a + 7; o <= b - 7; o += 2) path.push([o, -1.55]);
  for (const t of [-2.35, -1.7, -1, -0.35, 0.35, 1, 1.7, 2.35]) path.push([b + Math.cos(t) * R, Math.sin(t) * R]); for (let o = b - 7; o >= a + 7; o -= 2) path.push([o, 1.55]); for (const t of [-2.35, -1.7, -1, -0.35, 0.35, 1, 1.7, 2.35]) path.push([a - Math.cos(t) * R, -Math.sin(t) * R]);
  const loop = new Loop(path.map(([o, w]) => { const p = o > a && o < b ? st.at(o, w) : null, x = f.x + f.sx * o + f.tx * w, z = f.z + f.sz * o + f.tz * w; return p || [x, land(x, z) + 0.012, z]; }));
  const shut = () => cr.active || cr.down > 0.02; loop.stop(st.at(-9.3, -1.55), shut); loop.stop(st.at(9.3, 1.55), shut);
  const n = 2 + Math.floor(own() * 2); for (let i = 0; i < n; i++) loop.add(['sedan', 'hatch', 'van', 'hatch', 'sedan'][Math.floor(own() * 5)], (i + own() * 0.5) / n, own); ROADS.push(loop);
}
