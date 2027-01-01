/* 山區的聚落：在山路旁整出一小塊平地蓋幾戶人家，附近的山坡沿著等高線種一排排的茶樹。
   山路規劃好之後選地（buildHamlets），山壁挖開之後才種茶（plantTea） */
'use strict';

/* list 是聚落 [x, z]，fields 是茶園 {x, z, ry, hw, hd, up: 上坡的方向} */
const HAMLET = { list: [], fields: [] };
function resetHamlets() { HAMLET.list.length = HAMLET.fields.length = 0; }
/* 離鐵道、水邊、沙漠和其他場地都夠遠的山坡 */
function hillFree(x, z, m) { const q = groundCell(x, z), y = groundY(x, z); return q >= 0 && GROUND.bio[q] < 0.35 && GROUND.riv[q] < 0.3 && y > waterY + 3 && trackDist(x, z) > 24 && !townSpot(x, z) && !crowded(x, z, 4) && !onRoad(x, z, m) && !onStation(x, z, 8) && !onWest(x, z, 3); }

function buildHamlets(addHouse, bag) {
  const own = mulberry32(seed ^ 0x51d7), pick = v => v[Math.floor(own() * v.length)], HW = 16, HD = 9, OUT = PASS.half + 1.2 + HD;
  for (const p of PASS.list) for (let n = 0; n < Math.min(3, Math.floor(p.path.len / 300)) && HAMLET.list.length < 6; n++) {
    let best = null; for (let s = p.s0 + 40; s < p.s1 - 40; s += 6) for (const e of [-1, 1]) {
      const c = p.path.at(s, e * OUT); if (HAMLET.list.some(h => Math.hypot(h[0] - c.x, h[1] - c.z) < 150) || p.bays.some(b => Math.abs(b.s - s) < 36)) continue; const y = p.level(s), ry = Math.atan2(-c.tz * -e, c.tx * -e), dx = Math.cos(ry), dz = -Math.sin(ry), nx = Math.sin(ry), nz = Math.cos(ry), at = (u, v) => [c.x + dx * u + nx * v, c.z + dz * u + nz * v];
      let ok = true, cost = 0, m = 0; for (let u = -HW; u <= HW && ok; u += 5.3) for (let v = -HD; v <= HD - 2 && ok; v += 5.3) { const q = at(u, v), d = groundY(...q) - y; ok = hillFree(...q, 0.8) && d < 11 && d > -7; cost += Math.abs(d); m++; }
      /* 整地會影響到周圍，附近不能有別條路 */
      for (const [u, v] of ok ? [[-HW - 14, 0], [HW + 14, 0], [-HW, -HD - 16], [0, -HD - 16], [HW, -HD - 16], [0, -HD - 8]] : []) if (onRoad(...at(u, v), 0) && Math.hypot(...(([x, z]) => { const f = p.path.dot(p.path.near(x, z)); return [f[0] - x, f[1] - z]; })(at(u, v))) > 6) ok = false; if (!ok) continue;
      const a = p.path.at(s - 15, 0).hd, b = p.path.at(s + 15, 0).hd, bend = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))), score = cost / m + bend * 6 + Math.abs(p.level(s + 14) - p.level(s - 14)) * 0.5; if (score < 7 && (!best || score < best.score)) best = { score, s, e, x: c.x, z: c.z, y, ry, at };
    }
    if (!best) break; const { x, z, y, ry, at } = best; levelGround({ x, z, ry, hw: HW, hd: HD, y: y - 0.08, flat: 0.5, round: 5, drop: [0.8, 9, 0.5], rise: 1.1 }); HAMLET.list.push([x, z]);
    /* 兩、三戶人家和一座穀倉，前院圍籬朝馬路 */
    const Y = ([X, Z]) => [X, landY(X, Z) - 0.03, Z], barn = own() < 0.5 ? -1 : 1, spots = own() < 0.55 ? [[-barn * 7.6, -0.6, 0], [barn * 7.8, -1.2, 1]] : [[-10.4, -0.8, 0], [0, -1.4, 0], [10.6, -1.2, 1]]; let built = 0;
    for (const [u, v, shed] of spots) {
      const q = at(u, v); if (!addHouse(shed ? 6 : Math.floor(own() * 4), q[0], q[1], ry + (own() - 0.5) * 0.12, shed ? 0.78 : 0.86)) continue; built++;
      if (shed) { bag.put('logs', Y(at(u - 4.4, v + 1.5)), ry + Math.PI / 2); continue; } bag.put('laundry', Y(at(u + 3.4, v - 6.2)), ry + 0.1); bag.put('veg' + Math.floor(own() * 3), Y(at(u - 2.6, v - 6.4)), ry); const g = Y(at(u + 2.2, v + 6.4)); standFolk(g[0], g[1] + 0.03, g[2], ry + own() * 2 - 1, own);
    }
    if (!built) { HAMLET.list.pop(); continue; }
    for (const [a, b] of [[-HW + 0.6, -3], [3, HW - 0.6]]) { const f = Y(at(a, HD - 1.1)), g = Y(at(b, HD - 1.1)); bag.span('rail', f, g); } bag.put('lamp', Y(at(1.9, HD - 0.9)), 0); bag.put('seat', Y(at(-5.5, HD - 2.4)), ry); bag.put(pick(['bike', 'planter']), Y(at(4.4, HD - 2.2)), ry + 0.4);
    pickTea(best, p, own);
  }
}
/* 在聚落附近找一、兩片向陽、不太陡的山坡 */
function pickTea(home, p, own) {
  const good = []; for (let s = Math.max(p.s0 + 30, home.s - 130); s < Math.min(p.s1 - 30, home.s + 130); s += 9) for (const e of [-1, 1]) for (const o of [26, 36, 48]) {
    const c = p.path.at(s, e * o), g = [groundY(c.x + 9, c.z) - groundY(c.x - 9, c.z), groundY(c.x, c.z + 9) - groundY(c.x, c.z - 9)], slope = Math.hypot(...g) / 18; if (slope < 0.1 || slope > 0.62 || !hillFree(c.x, c.z, 6)) continue;
    const up = Math.atan2(g[1], g[0]), ry = Math.PI / 2 - up, ux = Math.cos(up), uz = Math.sin(up); let n = 0; for (const [u, v] of [[-20, -13], [0, -13], [20, -13], [-20, 0], [20, 0], [-20, 13], [0, 13], [20, 13]]) { const x = c.x + u * uz + v * ux, z = c.z - u * ux + v * uz; if (hillFree(x, z, 1) && Math.abs(groundY(x, z) - groundY(c.x, c.z) - v * slope) < 5) n++; } if (n < 7) continue;
    good.push({ x: c.x, z: c.z, ry, hw: 24, hd: 17, up, score: n - Math.abs(slope - 0.3) * 6 - Math.hypot(c.x - home.x, c.z - home.z) * 0.012 + own() });
  }
  good.sort((a, b) => b.score - a.score); let n = 0; for (const f of good) { if (n > 1) break; if (HAMLET.fields.some(q => Math.hypot(q.x - f.x, q.z - f.z) < 52) || Math.hypot(home.x - f.x, home.z - f.z) < 36) continue; HAMLET.fields.push(f); westLot(f.x, f.z, f.ry, f.hw, f.hd); n++; }
}

/* 修剪得圓圓的茶樹：裡面深、頂上是嫩綠的新葉。近的有一片片葉子，遠的只剩輪廓 */
const TEA = [1, 0].map(near => {
  const g = new THREE.SphereGeometry(1, near ? 12 : 8, near ? 7 : 4, 0, Math.PI * 2, 0, Math.PI * 0.62), p = g.attributes.position, N = makeNoise(mulberry32(31)), f = v => Math.sign(v) * Math.abs(v) ** 0.68;
  const at = (x, y, z) => { const k = 1 + (N(x * 3.1 + 5, z * 3.1 + y * 2.3, 3) - 0.5) * 0.34; return [f(x) * 0.8 * k, (y + 0.36) * 0.6 * k, f(z) * 0.55 * k]; }; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals();
  /* 葉子是小小的菱形，貼著樹面往外、往上翹，兩面都看得到 */
  const r = mulberry32(77), P = [], N3 = [], body = g.index.count; for (let i = 0; i < (near ? 150 : 0); i++) {
    const u = r() * 6.28, v = Math.acos(1 - r() * 1.2), d = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)], c = at(...d), h = 0.075 + r() * 0.045, w = h * 0.24, a = r() * 6.28, s = [Math.cos(a) * w, 0, Math.sin(a) * w], go = [-Math.sin(a) * 0.8 + d[0] * 0.5, 0.35 + d[1] * 0.4, Math.cos(a) * 0.8 + d[2] * 0.5];
    const on = (k, side) => c.map((e, j) => e + go[j] * h * k + s[j] * side), A = on(-0.1, 0), B = on(0.5, 1), C = on(1, 0), D = on(0.5, -1), n = [d[0] * 0.8, d[1] * 0.8 + 0.5, d[2] * 0.8], l = Math.hypot(...n); P.push(...A, ...B, ...C, ...A, ...C, ...D, ...C, ...B, ...A, ...D, ...C, ...A); for (let k = 0; k < 12; k++) N3.push(...n.map(e => e / l));
  }
  const l = [[as(SK.leaf, g), 0xffffff]]; if (near) l.push([as(SK.leaf, rawGeo(P, N3)), 0xffffff]);
  const o = mergeGeos(l), q = o.attributes.position, C = o.attributes.color, dark = new THREE.Color(0x1f3316), lit = new THREE.Color(0x587530), c = new THREE.Color(); for (let i = 0; i < q.count; i++) { const y = q.getY(i), leaf = i < body ? 0 : 0.7 + Math.floor((i - body) / 12) * 0.618 % 1 * 0.9; c.copy(dark).lerp(lit, smooth(0.1, 0.95, y) * (0.45 + 0.9 * N(q.getX(i) * 6, q.getZ(i) * 6 + y * 3, 2))); if (leaf) c.multiplyScalar(leaf); else if (near) c.multiplyScalar(0.8); c.toArray(C.array, i * 3); } o.userData.keep = true; return o;
});
function plantTea() {
  const own = mulberry32(seed ^ 0x6e21), list = [];
  for (const F of HAMLET.fields) {
    const c = Math.cos(F.ry), k = Math.sin(F.ry), used = new Map(), key = (x, z) => Math.floor(x / 1.6) * 4096 + Math.floor(z / 1.6), clash = (x, z, row) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of used.get(key(x + i * 1.6, z + j * 1.6)) || []) if (q[2] !== row && Math.hypot(q[0] - x, q[1] - z) < 1.55) return true; return false; };
    const grad = (x, z) => { const a = groundY(x + 2.5, z) - groundY(x - 2.5, z), b = groundY(x, z + 2.5) - groundY(x, z - 2.5), l = Math.hypot(a, b); return l < 0.12 ? null : [a / l, b / l, l / 5]; }, inside = (x, z) => { const dx = x - F.x, dz = z - F.z; return Math.hypot((dx * c - dz * k) / F.hw, (dx * k + dz * c) / F.hd) < 1; };
    for (let row = -9; row <= 9; row++) for (const dir of [-1, 1]) {
      let x = F.x + Math.cos(F.up) * row * 1.85, z = F.z + Math.sin(F.up) * row * 1.85; if (dir > 0) { const g = grad(x, z); if (!g) continue; x -= g[1] * 1.05; z += g[0] * 1.05; }
      for (let i = 0; i < 34; i++) {
        const g = grad(x, z); if (!g || g[2] > 0.8 || !inside(x, z) || onRoad(x, z, 0.6) || passGap(x, z) < 1.6 || clash(x, z, row)) break; const q = key(x, z); (used.get(q) || used.set(q, []).get(q)).push([x, z, row]);
        if (own() > 0.03) { dummy.position.set(x, landY(x, z) - 0.1, z); dummy.rotation.set(0, Math.atan2(-g[0] * dir, -g[1] * dir), 0); dummy.scale.set(1.05, 0.9 + own() * 0.22, 1); dummy.updateMatrix(); list.push([dummy.matrix.clone(), new THREE.Color().setScalar(0.86 + own() * 0.26)]); }
        x += -g[1] * dir * 1.05; z += g[0] * dir * 1.05;
      }
    }
    for (let i = 0; i < 2; i++) { const a = own() * 6.28, x = F.x + Math.cos(a) * 9, z = F.z + Math.sin(a) * 6; if (!onRoad(x, z, 0.5)) standFolk(x, landY(x, z) - 0.03, z, own() * 6.28, own); }
  }
  const near = [], far = []; flushIM(list, TEA[0], vcMat, true, null, 30, near); flushIM(list, TEA[1], vcMat, true, null, 30, far); near.forEach((m, i) => { const b = m.geometry.boundingSphere; TOWN_LOD.push([b.center, m, 45 + b.radius, far[i]]); });
}
