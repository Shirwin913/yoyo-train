/* 瀑布：從崖頂流到河面或湖面。發電站的溢洪道（models/dam.js）也當成一座瀑布來畫。
   水的材質在 scenery/cascade.js */
'use strict';

/* 每一座是由上到下的一串點 [x, y, z]，而且從火車上看得到。用自己的亂數，不影響地圖其他部分 */
function findFalls() {
  const own = mulberry32(seed ^ 0x5fa1), out = [], slope = (x, z) => { const a = (baseH(x + 2, z) - baseH(x - 2, z)) / 4, b = (baseH(x, z + 2) - baseH(x, z - 2)) / 4; return [a, b, Math.hypot(a, b) || 1e-6]; };
  const seen = (s, p) => { for (const o of [-90, -50, -20, 20, 50, 90]) { if (TU[idxOf(s + o)] > 0.5) continue; const f = frameAt(s + o, 0); let ok = true; for (let k = 0.12; k < 0.93 && ok; k += 0.08) ok = lerp(f.y + 4, p[1] + 1, k) > baseH(lerp(f.x, p[0], k), lerp(f.z, p[2], k)); if (ok) return true; } return false; };
  for (let t = 0; t < 2600 && out.length < 40; t++) {
    const s = own() * L, f = frameAt(s, (own() < 0.5 ? -1 : 1) * (40 + own() * 230)); let x = f.x, z = f.z, h = baseH(x, z); if (MTN < 0.45 && FOR < 0.45 || h < waterY + 10) continue;
    let g = slope(x, z); if (g[2] < 0.7) continue; for (let k = 0; k < 40 && g[2] > 0.5; k++) { x += g[0] / g[2] * 2.5; z += g[1] / g[2] * 2.5; g = slope(x, z); } h = baseH(x, z);
    const path = [[x, h, z]]; let run = 0; for (let k = 0; k < 70 && h > waterY; k++) { g = slope(x, z); if (g[2] < 0.05) break; x -= g[0] / g[2] * 2.5; z -= g[1] / g[2] * 2.5; run += 2.5; const n = baseH(x, z); if (n > h) break; h = n; path.push([x, h, z]); }
    const drop = path[0][1] - h; if (h > waterY || drop < 22 || drop / run < 0.55 || path.length < 6 || out.some(o => Math.hypot(o[0][0] - path[0][0], o[0][2] - path[0][2]) < 45)) continue;
    if (path.some(p => trackDist(p[0], p[2]) < 24 || onWest(p[0], p[2], 6)) || !seen(s, path[path.length >> 1])) continue; out.push(path);
  }
  return out;
}
/* 挑出要畫的瀑布：水庫的溢洪道，加上彼此離得夠遠的四座。half 是頂端和底部的半寬 */
function buildFalls() {
  falls = []; const used = planHydro(), list = used ? [used] : []; for (const p of findFalls()) if (list.length < 5 && !list.some(o => Math.hypot(o[0][0] - p[0][0], o[0][2] - p[0][2]) < 160)) list.push(p);
  for (const p of list) { const a = p[0], b = p[p.length - 1], big = p === used, run = Math.hypot(b[0] - a[0], b[2] - a[2]), k = 0.75 + (a[1] - b[1]) / 70, half = big ? [DAM.spill - 0.2, DAM.spill] : [2.3 * k, 5.0 * k]; falls.push({ x: b[0], z: b[2], path: p, big, half }); westLot((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, Math.atan2(b[0] - a[0], b[2] - a[2]), big ? DAM.spill + 3 : 6, run / 2, true); } /* 水流過的地方不長樹 */
}
/* 山崖鋪好以後才放水 */
function pourFalls() { for (const f of falls) buildFall(f); }

/* 水從崖頂往下流：碰到岩階就濺開，遇到凸出的岩石會被頂薄，岩壁往內縮的地方就凌空落下。一共四層，越外層越稀疏 */
function buildFall(f) {
  const { path, big, half } = f, own = mulberry32(Math.round(path[0][0] * 7 + path[0][2])), dam = big ? HYDRO.view : null, line = new Path(path.map(p => [p[0], p[2]])), step = 0.7, n = Math.ceil(line.len / step), NC = big ? 27 : 15, N = makeNoise(own), mid = NC >> 1;
  const heading = range(0, n, 1).map(i => { const a = line.dot(Math.max(0, i * step - 4)), b = line.dot(Math.min(line.len, i * step + 4)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const wide = (i, u) => { const t = i / n, w = lerp(half[0], half[1], t ** 0.8); return u * w * (1 + (N(t * 7 + (u > 0 ? 5 : 0), 0.5, 2) - 0.5) * (big ? 0 : 0.55) * smooth(0, 0.15, t)); };
  const spot = (i, c, k) => { const u = (c / (NC - 1) * 2 - 1) * (k || 1), p = line.dot(Math.min(line.len, i * step)), w = wide(i, u), [dx, dz] = heading[i]; return [p[0] - dz * w, p[1] + dx * w, u]; };
  const G = [], H = []; /* 岩面和水面的高度 */
  for (let i = 0; i <= n; i++) { G.push([]); H.push([]); for (let c = 0; c < NC; c++) { const [x, z] = spot(i, c), [dx, dz] = heading[i]; let g = waterY - 0.6; for (const a of [-0.5, 0, 0.45]) for (const b of [-0.4, 0, 0.4]) { const X = x + dx * a - dz * b, Z = z + dz * a + dx * b; g = Math.max(g, groundY(X, Z), dam ? dam.face(X, Z) : -1e3); } G[i][c] = g; } }
  const bulge = (i, c) => { let s = 0, k = 0; for (let b = -4; b <= 4; b++) if (G[i][c + b] !== undefined) { s += G[i][c + b]; k++; } return G[i][c] - s / k; }; /* 岩石比左右凸出多少 */
  for (let c = 0; c < NC; c++) { let h = G[0][c] + 0.3, v = 0; const go = 3.0; for (let i = 0; i <= n; i++) { if (i) { v = Math.min(v + 9.8 * step / go, 24); h -= v * step / go; const g = G[i][c] + 0.22; if (h < g) { v = Math.max(0, (G[i - 1][c] - G[i][c]) / step * go); h = g; } } H[i][c] = h; } }
  const sec = [0]; for (let i = 1; i <= n; i++) { const a = H[i - 1][mid], b = H[i][mid]; sec.push(sec[i - 1] + Math.hypot(step, a - b) / (3.2 + 2.3 * Math.sqrt(Math.max(0, H[0][mid] - a)))); }

  const pos = [], flow = [], water = [], idx = [];
  /* 一層是 [寬度的比例, 離水面多遠, 透明度] */
  [[1, 0, 0.96], [1.04, 0.45, 0.88], [0.98, 1.0, 0.66], [1.16, 1.7, 0.34]].forEach(([k, out, alpha], ly) => {
    const first = pos.length / 3; for (let i = 0; i <= n; i++) for (let c = 0; c < NC; c++) {
      const [x, z, u] = spot(i, c, k), [dx, dz] = heading[i], air = clamp((H[i][c] - G[i][c]) / 3, 0, 1), q = out * (0.35 + 0.65 * air) * smooth(0, 6, i), nice = (H[Math.max(0, i - 1)][c] + H[i][c] * 2 + H[Math.min(n, i + 1)][c]) / 4;
      pos.push(x + dx * q, Math.max(nice, G[i][c] + 0.2) + q * 0.35, z + dz * q); flow.push(u * lerp(half[0], half[1], (i / n) ** 0.8), sec[i]);
      water.push(u / k, clamp(0.8 * smooth(0.9, 2.6, bulge(i, c)) * (1 - air) + (dam ? dam.pier(x, z) * 3 : 0), 0, 3), ly + (big ? 8 : 0), alpha * (big ? 1 : smooth(0, 4, i)));
    }
    for (let i = 0; i < n; i++) for (let c = 0; c < NC - 1; c++) { const a = first + i * NC + c; idx.push(a, a + NC, a + 1, a + 1, a + NC, a + NC + 1); }
  });
  const g = new THREE.BufferGeometry(); for (const [name, list, k] of [['position', pos, 3], ['flow', flow, 2], ['aWater', water, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, k)); g.setIndex(idx); g.computeVertexNormals();
  { const N3 = g.attributes.normal; if (N3.getY(NC * (n >> 1) + mid) < 0) for (let i = 0; i < N3.array.length; i++) N3.array[i] *= -1; } const m = new THREE.Mesh(g, flowMat); m.renderOrder = 2; world.add(m);

  /* 落水處：白沫從撞擊的那一線往外推，水霧往上湧 */
  const [dx, dz] = heading[n], e = path[path.length - 1], w1 = half[1], R = big ? 34 : w1 * 3.2, at = (u, v) => [e[0] - dz * u + dx * v, e[2] + dx * u + dz * v];
  foamPatch(range(0, 9, 1).map(j => range(0, 28, 1).map(i => {
    const a = i / 28 * Math.PI * 2, r = (j / 9) ** 1.4 * R, side = Math.cos(a), ahead = Math.sin(a) + 0.4 / (r + 0.4), l = Math.hypot(side, ahead) || 1, s = lerp(5, 1.2, j / 9) / l;
    return [...at(side * (w1 * 0.75 + r), Math.sin(a) * r + 1.5), (-dz * side + dx * ahead) * s, (dx * side + dz * ahead) * s, smooth(1, 0.12, j / 9) * 1.05, 0.55 * Math.exp(-r / 3)];
  })));
  const mist = [], add = (x, y, z, k, up, s) => mist.push([x, y, z, dx * (2 + own() * 9) * k + (own() - 0.5) * 9 * k, up * (0.5 + own()), dz * (2 + own() * 9) * k + (own() - 0.5) * 9 * k, s * (0.6 + 0.8 * own())]);
  for (let k = 0; k < (big ? 46 : 20); k++) { const p = at((own() * 2 - 1) * w1, own() * 5); add(p[0], waterY + 0.5, p[1], big ? 1.2 : 0.7, big ? 13 : 7, big ? 9 : 5.5); }
  for (let k = 0; k < (big ? 34 : 14); k++) { const i = Math.floor(n * (big ? 0.72 + 0.26 * own() : 0.15 + 0.8 * own())), c = Math.round(mid + (own() - 0.5) * NC * 0.55), p = spot(i, c); add(p[0] + dx * 1.2, H[i][c], p[1] + dz * 1.2, 0.2, -4, big ? 3.2 : 1.9); }
  sprayCloud(mist, own);

  if (big) { /* 壩腳翻滾的白水順著河道往下游散開 */
    foamPatch(range(0, 24, 1).map(j => range(-6, 6, 1).map(i => { const t = j / 24, o = i / 6, w = w1 * (1 + 0.5 * t), p = at(o * w, 2 + 88 * t), k = lerp(9, 1.6, t); return [...p, dx * k - dz * o * k * 0.25, dz * k + dx * o * k * 0.25, (1.15 - 1.05 * t ** 0.7) * (1 - 0.8 * o * o), 0.5 * (1 - t) ** 4 * (1 - o * o)]; }))); return;
  }
  /* 水潭邊被沖刷的大石頭 */
  const rock = []; for (let k = 0; k < 13; k++) { const a = own() * 6.28, r = w1 * (0.7 + own() * 0.9), X = e[0] + Math.cos(a) * r, Z = e[2] + Math.sin(a) * r, w = 1.0 + own() * 2.2; if (trackDist(X, Z) < 12 || onWest(X, Z, 1) || groundY(X, Z) > waterY + 3) continue; dummy.position.set(X, Math.max(groundY(X, Z), waterY - 0.5) - w * 0.1, Z); dummy.rotation.set(own() * 0.6 - 0.3, own() * 6.28, own() * 0.6 - 0.3); dummy.scale.set(w, w * 0.75, w * 0.9); dummy.updateMatrix(); rock.push([dummy.matrix.clone(), new THREE.Color(0x4f4d49).multiplyScalar(0.6 + own() * 0.3)]); }
  dummy.rotation.set(0, 0, 0); flushIM(rock, cragGeometry, cliffMat, true, null, 0);
}
/* 水面上的一片白沫。rows 是一排排的格點 [x, z, 漂的方向 x, z, 濃度, 隆起多高] */
function foamPatch(rows) {
  const P = [], F = [], I = [], w = rows[0].length; rows.forEach((row, j) => row.forEach(([x, z, a, b, k, up], i) => { P.push(x, waterY + 0.08 + (up || 0), z); F.push(a, b, k); if (j && i) { const q = j * w + i; I.push(q, q - 1, q - w, q - 1, q - w - 1, q - w); } }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aFoam', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I); const m = new THREE.Mesh(g, foamMat); m.renderOrder = 1; world.add(m);
}
