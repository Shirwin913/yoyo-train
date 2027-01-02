/* 高壓線：從發電站的變電場一座座鐵塔拉到城邊的變電塔 */
'use strict';

/* 電塔的橫擔：[高度, 半長]。六條導線掛在底下，頂端是避雷線。每座塔的 k 是高度的倍率 */
const PYLON = { h: 25, arms: [[15.6, 3.5], [18.8, 4.4], [22, 3.1]], drop: 1.35 };
const pylonPins = (p, a) => [...PYLON.arms.map(([h, w]) => [-w, h - PYLON.drop]), ...PYLON.arms.map(([h, w]) => [w, h - PYLON.drop]), [0, PYLON.h]].map(([o, h]) => [p.x + Math.cos(a) * o, p.y + h * p.k, p.z - Math.sin(a) * o]);
function pylon(steel, p, a) {
  const c = Math.cos(a), s = Math.sin(a), at = (X, Y, Z) => [p.x + X * c + Z * s, p.y + Y * p.k, p.z - X * s + Z * c], col = 0x8a9391, W = Y => Y < 14 ? lerp(2.5 * p.k, 0.85, Y / 14) : lerp(0.85, 0.3, (Y - 14) / (PYLON.h - 14)), lv = [0, 4.6, 8.6, 11.6, 14, 15.6, 17.2, 18.8, 20.4, 22, PYLON.h - 0.6];
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (const [u, v] of [[-1.2, 14], [14, PYLON.h]]) beam(steel, at(i * W(Math.max(u, 0)), u, j * W(Math.max(u, 0))), at(i * W(v), v, j * W(v)), 0.15, 0.15, col); beam(steel, at(i * W(0), -1.4, j * W(0)), at(i * W(0), 0.25, j * W(0)), 0.8, 0.8, 0xa9a499); }
  for (let q = 0; q + 1 < lv.length; q++) for (const [i, j, k, l] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const a0 = W(lv[q]), a1 = W(lv[q + 1]); beam(steel, at(i * a0, lv[q], j * a0), at(k * a1, lv[q + 1], l * a1), 0.075, 0.075, col); beam(steel, at(k * a0, lv[q], l * a0), at(i * a1, lv[q + 1], j * a1), 0.075, 0.075, col); beam(steel, at(i * a1, lv[q + 1], j * a1), at(k * a1, lv[q + 1], l * a1), 0.07, 0.07, col); }
  for (const [h, w] of PYLON.arms) for (const e of [-1, 1]) { for (const j of [-1, 1]) { beam(steel, at(e * W(h), h, j * W(h)), at(e * w, h, 0), 0.1, 0.1, col); beam(steel, at(e * W(h + 1.6), h + 1.5, j * W(h + 1.6)), at(e * w, h, 0), 0.08, 0.08, col); } beam(steel, at(e * w, h, 0), at(e * w, h - PYLON.drop, 0), 0.17, 0.17, 0x5d3524); }
}
/* 從變電場一座座拉到城邊的變電塔。每一座挑左右不同的位置，電線不能碰到山、鐵道和城堡 */
function buildPowerLine() {
  const C = HYDRO.view; if (!C) return; const G = C.pins.reduce((a, p) => a.map((v, i) => v + p[i] / C.pins.length), [0, 0, 0]), start = { x: G[0], z: G[2], y: G[1] - PYLON.arms[0][0] + PYLON.drop, k: 1, o: 0, cost: 0 };
  const bad = (x, z) => groundY(x, z) < waterY + 0.6 || trackDist(x, z) < 14 || crowded(x, z, 7) || onAnyRoad(x, z, 4) || groundSteep(x, z) > 0.42, hang = PYLON.arms[0][0] - PYLON.drop, sag = d => d * d * 0.0003;
  const span = (p, q) => { const d = Math.hypot(q.x - p.x, q.z - p.z); let cost = 0; for (let t = 0.08; t < 0.95; t += 0.09) { const x = lerp(p.x, q.x, t), z = lerp(p.z, q.z, t), w = lerp(p.y + hang * p.k, q.y + hang * q.k, t) - 4 * t * (1 - t) * sag(d), up = w - Math.max(waterY, groundY(x, z), drowned(x, z) ? HYDRO.lake.top : waterY), [X, Z] = C.to(x, z), o = DAM.bend - Math.hypot(X, Z - DAM.bend), top = C.y + C.P + DAM.deck, wall = Math.abs(X) < 130 && Z < 90; if (up < 1.5 || wall && o > -6 && w < top + 22 && o < damFace(top - w) + 4 || trackDist(x, z) < 8 && TUL[NT_i] < 0.1 && w < TP[NT_i * 3 + 1] + 9 || KEEP.view && Math.hypot(x - KEEP.view.x, z - KEEP.view.z) < 100) return 1e6; cost += Math.max(0, 6 - up) * 2 + (X * C.side < 0 && Math.abs(X) < 120 && Z > -20 && Z < 190 ? 5 : 0); } return cost; }; /* 盡量不要橫過水壩的正前方 */
  const route = end => {
    const dx = end.x - start.x, dz = end.z - start.z, d = Math.hypot(dx, dz), n = Math.max(2, Math.round(d / 105)); let row = [start];
    for (let i = 1; i <= n; i++) {
      const spots = [], next = []; if (i === n) spots.push(end); else for (const o of [0, 14, -14, 32, -32, 54, -54, 80, -80, 110, -110]) for (const v of [0, 0.25, -0.25]) { const x = start.x + dx * (i + v) / n - dz / d * o, z = start.z + dz * (i + v) / n + dx / d * o; if (!bad(x, z)) for (const k of [1, 1.45]) spots.push({ x, z, y: groundY(x, z), k, o }); }
      for (const q of spots) { let best = null; for (const p of row) { const c = p.cost + Math.abs(q.o) * 0.02 + Math.abs(q.o - p.o) * 0.05 + (q.k - 1) * 4 + span(p, q); if (c < 1e5 && (!best || c < best.cost)) best = Object.assign({}, q, { cost: c, prev: p }); } if (best) next.push(best); }
      if (!next.length) return null; row = next.sort((a, b) => a.cost - b.cost).slice(0, 16);
    }
    const out = []; for (let p = row[0]; p; p = p.prev) out.unshift(p); return out;
  };
  const a0 = Math.atan2(start.z - townC[1], start.x - townC[0]); let line = null; for (const da of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7]) { let end = null; for (let r = 485; r > 120; r -= 6) { const x = townC[0] + Math.cos(a0 + da) * r, z = townC[1] + Math.sin(a0 + da) * r; if (crowded(x, z, 10)) break; end = !bad(x, z) && groundSteep(x, z) < 0.06 ? { x, z, y: groundY(x, z) - 6.6, k: 1, o: 0 } : end; } line = end && route(end); if (line) break; }
  const wires = [], hangWire = (a, b, s) => { for (let j = 0; j < 14; j++) for (const t of [j / 14, (j + 1) / 14]) wires.push(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 4 * t * (1 - t) * s, lerp(a[2], b[2], t)); }; for (const [a, b] of C.taps) hangWire(a, b, 0.3); C.line = line ? line.length : 0;
  if (line) { const steel = []; let from = null; line.forEach((p, i) => { const q = line[Math.min(i + 1, line.length - 1)], o = line[Math.max(i - 1, 0)], a = Math.atan2(q.x - o.x, q.z - o.z); let pins; if (!i) pins = C.pins.slice(); else if (i === line.length - 1) pins = townSubstation(p, a + Math.PI); else { pylon(steel, p, a); westLot(p.x, p.z, a, 3.4, 3.4); pins = pylonPins(p, a); } if (from) { const flip = i === 1 && (pins[0][0] - from[0][0]) ** 2 + (pins[0][2] - from[0][2]) ** 2 > (pins[0][0] - from[5][0]) ** 2 + (pins[0][2] - from[5][2]) ** 2; for (let k = 0; k < Math.min(from.length, pins.length); k++) hangWire(from[flip ? 5 - k : k], pins[k], sag(Math.hypot(p.x - o.x, p.z - o.z))); } from = pins; }); flushIM(steel, unitBox, whiteMat, true); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); world.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x2f3335, transparent: true, opacity: 0.7 })));
}
/* 城邊的變電塔：又高又窄的小屋，電線接在牆上 */
function townSubstation(p, a) {
  const y = groundY(p.x, p.z), list = [], wins = [], lamps = [], K = { S: grp(list, p.x, y, p.z, a), W: glazed(grp(wins, p.x, y, p.z, a)) }, T = HYDRO_TONE, w = 4.4, S = (k, g, c, ...q) => K.S(as(k, g), c, ...q); westLot(p.x, p.z, a, 4, 4); blockGround(p.x, p.z, a, 3.2, 3.2);
  S(SK.stone, Bx(w + 0.5, 3, w + 0.5), T.stone, 0, -0.6, 0); S(SK.plaster, Bx(w, 9.4, w), 0xd9ccb0, 0, 5.4, 0); for (const s of [-1, 1]) for (const t of [-1, 1]) for (let q = 0; q < 12; q++) S(SK.brick, RB(q % 2 ? 0.9 : 0.55, 0.7, q % 2 ? 0.55 : 0.9, 0.03), T.brick, s * (w / 2 - (q % 2 ? 0.4 : 0.22)), 1.3 + q * 0.75, t * (w / 2 - (q % 2 ? 0.22 : 0.4)));
  S(SK.plaster, RB(w + 0.5, 0.3, w + 0.5, 0.05), T.dress, 0, 7.3, 0); S(SK.wood, Bx(w + 1.3, 0.24, w + 1.3), 0x4a3a2c, 0, 10.2, 0); K.S(shingleCone(4.2, 3.6, 4).rotateY(Math.PI / 4), 0x7c4636, 0, 12.1, 0); S(SK.paint, RB(1.3, 2.4, 0.14, 0.03), 0x3f5148, 0, 2.1, w / 2 + 0.03); const f = turnKit(K, 0, 0, w / 2, 0); f.W(pane(openingPts(1.0, 1.5, 0.5)), 0, 0, 4.4, 0.02); f.S(as(SK.plaster, plate(openingPts(1.4, 1.75, 0.7), [shifted(openingPts(1.0, 1.5, 0.5), 0, 0.04)], 0.16)), T.dress, 0, 4.36, 0.04);
  const c = Math.cos(a), s = Math.sin(a), pins = []; for (const [Y, q] of [[8.2, 1], [9.4, 1]]) for (const X of [-1.5, 0, 1.5]) { K.S(insulator(0.6).rotateX(Math.PI / 2), T.clay, X, Y, w / 2); const Z = w / 2 + 0.62 * q; pins.push([p.x + X * c + Z * s, y + Y, p.z - X * s + Z * c]); }
  meshOf(list, vcMat); meshOf(wins, windowMat, null, false); return pins;
}
