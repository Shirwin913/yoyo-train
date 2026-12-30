/* 後院：每棟房子後面量出可以用的空地，三面用圍籬圍起來，相鄰兩家共用中間那一道。
   院子裡有露臺、菜圃、工具間、曬衣架和果樹。房子全部蓋好之後才跑，用自己的亂數 */
'use strict';

/* 圍籬。已經有一道平行的就不再蓋第二道 */
class Fences {
  constructor(bag) { this.bag = bag; this.m = new Map(); }
  covered(x, z, ux, uz) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [ax, az, bx, bz] of this.m.get((Math.floor(x / 4) + i) + ',' + (Math.floor(z / 4) + j)) || []) {
      const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1; if (Math.abs(dx * ux + dz * uz) / l < 0.86) continue; const t = ((x - ax) * dx + (z - az) * dz) / l; if (t < -0.3 || t > l + 0.3) continue; if (Math.abs((x - ax) * dz - (z - az) * dx) / l < 0.95) return true;
    }
    return false;
  }
  add(kind, p, q, col) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.25) return; const ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, n = Math.ceil(l / 0.25), at = t => [p[0] + ux * l * t, 0, p[1] + uz * l * t]; let from = null;
    for (let i = 0; i <= n; i++) { const t = i / n, a = at(t), open = !this.covered(a[0], a[2], ux, uz); if (open && from === null) from = t; if (from !== null && (!open || i === n)) { if ((t - from) * l > 0.45) this.bag.span(kind, at(from), a, col); from = null; } }
    for (let s = 0; s <= l; s += 3) { const a = at(s / l), k = Math.floor(a[0] / 4) + ',' + Math.floor(a[2] / 4); (this.m.get(k) || this.m.set(k, []).get(k)).push([p[0], p[1], q[0], q[1]]); }
  }
}
const YARD_PICKET = [0xe0dccf, 0xe0dccf, 0x8fa08a, 0x7a5a3c, 0xb4c4c6], YARD_BOARD = [0x8a6a48, 0x6b5138, 0x9a8468, 0x66735f, 0x7a4a36];

function buildYards(placements) {
  const own = mulberry32(seed ^ 0x7a2d), pick = v => v[Math.floor(own() * v.length)], bag = new PropBag(), fences = new Fences(bag), far = new Map(), M = TOWN_MAP, houses = [];
  /* 鎮上記在小鎮地圖；野外的房子另外記 */
  const claim = (x, z, ry, hw, hd, as) => { const c = Math.cos(ry), s = Math.sin(ry), r = Math.ceil(Math.hypot(hw, hd)); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.floor(x + i), Z = Math.floor(z + j), dx = X + 0.5 - x, dz = Z + 0.5 - z; if (Math.abs(dx * c - dz * s) > hw || Math.abs(dx * s + dz * c) > hd) continue; const a = Math.floor(X + 0.5 - M.x), b = Math.floor(Z + 0.5 - M.z); if (M.c && a >= 0 && b >= 0 && a < M.n && b < M.n) { if (!M.c[b * M.n + a]) M.c[b * M.n + a] = as; } else if (!far.has(X + ',' + Z)) far.set(X + ',' + Z, as); } };
  /* 1 是路、水、田、陡坡；2 是別家的院子；3 是房子 */
  const state = (x, z) => { const t = townSpot(x, z) || far.get(Math.floor(x) + ',' + Math.floor(z)); if (t) return t; if (trackDist(x, z) < 12.7 || onAnyRoad(x, z, 0.4) || groundY(x, z) < waterY + 0.9 || groundSteep(x, z) > 0.17) return 1; return fields.some(f => { const dx = x - f.cx, dz = z - f.cz; if (dx * dx + dz * dz > f.r * f.r * 1.3) return false; const c = Math.cos(f.ang), s = Math.sin(f.ang); return Math.abs(dx * c + dz * s) < f.hw + 1.6 && Math.abs(-dx * s + dz * c) < f.hd + 1.6; }) ? 1 : 0; };
  placements.forEach((list, type) => { if (HILL_SPEC[type]) return; /* 山城的房子蓋在梯田上，沒有後院 */ const g = HOUSE_PROTO[type].body, P = SHOP_SPEC[type]; if (!g.boundingBox) g.computeBoundingBox(); const B = g.boundingBox; if (!list.length) return;
    /* 屋後加蓋小屋的左右邊 */
    const shed = [9, -9], p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < B.min.z + 0.7 && p.getY(i) > 0.4 && p.getY(i) < 1.8) { shed[0] = Math.min(shed[0], p.getX(i)); shed[1] = Math.max(shed[1], p.getX(i)); } for (const [x, , z, ry, s, city] of list) { const h = { type, x, z, ry, s, city, shed: shed.map(v => v * s), half: (P ? P.w : 6) / 2 * s, wall: (P ? P.d : 5.6) / 2 * s, back: Math.max(-B.min.z - 0.25, (P ? P.d : 5.6) / 2) * s }; claim(x, z, ry, h.half, h.wall, 3); houses.push(h); } });
  for (const h of houses) if (h.type !== 13) yard(h);
  bag.flush(170);

  function yard(h) {
    const c = Math.cos(h.ry), s = Math.sin(h.ry), W = (X, Z) => [h.x + X * c + Z * s, h.z - X * s + Z * c], see = (X, Z) => state(...W(X, Z)), y0 = groundY(h.x, h.z), town = townSpot(h.x, h.z) > 0, most = h.type === 6 ? 11 : h.city ? 9 : town ? 8 : 10; baseNR(h.x, h.z); const sand = BIO > 0.45;
    /* 往後量，碰到東西為止。背對背的兩家各分一半 */
    let depth = most, hit = 0; scan: for (let t = 0.9; t < most * 2; t += 0.5) for (const X of range(-h.half + 0.5, h.half - 0.5, 1)) { let v = see(X, -h.back - t); if (v === 3 && t < 2.3) v = 0; const [x, z] = W(X, -h.back - t); if (!v && Math.abs(groundY(x, z) - y0) > (town ? 2.4 : 4)) v = 1; if (v) { hit = v; depth = Math.min(most, v === 3 ? (t + 1.4) / 2 : t - (v === 2 ? 0.1 : 0.55)); break scan; } }
    /* 屋後就是路：圍到加蓋小屋的後牆為止，小屋的門直接通外面 */
    const tight = hit === 1 && depth < 1.1; if (tight) { if (h.back - h.wall < 1 || h.shed[1] < h.shed[0]) return; depth = -0.3; for (let Z = -h.wall - 0.4; Z > -h.back + 0.2; Z -= 0.3) if (range(-h.half, h.half, 1).some(X => see(X, Z) === 1)) { depth = -Z - h.back - 0.5; break; } if (depth + h.back < h.wall + 0.7) return; } else depth = Math.max(1.4, depth);
    /* 往兩旁量：和鄰居之間的空隙各分一半 */
    const side = e => { let m = town ? 1.3 : 2.4; for (const Z of [...range(-h.wall + 0.9, -h.back - depth + 0.6, 1.5)]) for (let t = 0.55; t < 4.6; t += 0.4) { const v = see(e * (h.half + t), Z); if (v === 3 && Z < -h.back - 0.3) break; if (v === 1 || v === 3) { m = Math.min(m, v === 3 ? t / 2 : Math.max(0.1, t - 0.5)); break; } } return h.half + m; };
    const L = side(-1), R = side(1), z0 = -h.wall + 0.5, z1 = -h.back - depth, r = own(), kind = sand || h.type === 6 ? 'rail' : r < (h.city ? 0.72 : 0.42) ? 'board' : r < (h.city ? 0.86 : 0.8) ? 'picket' : 'hedge', col = kind === 'board' ? pick(YARD_BOARD) : kind === 'picket' ? pick(YARD_PICKET) : 0xffffff, run = (a, b) => fences.add(kind, W(...a), W(...b), col);
    const G = pick([-1, 1]) * Math.min(L, R) * 0.45, opens = kind !== 'rail' && (hit === 1 || !hit && own() < 0.5) && !fences.covered(...W(G, z1), c, -s);
    run([-L, z0], [-L, z1]); run([R, z0], [R, z1]); if (L > h.half + 0.3) run([-h.half + 0.1, z0], [-L, z0]); if (R > h.half + 0.3) run([h.half - 0.1, z0], [R, z0]);
    if (tight) { run([-L, z1], [h.shed[0], z1]); run([h.shed[1], z1], [R, z1]); return; }
    if (opens) { run([-L, z1], [G - 0.62, z1]); run([G + 0.62, z1], [R, z1]); const p = W(G, z1); bag.put('gate', [p[0], groundY(...p), p[1]], h.ry + Math.PI, 1, kind === 'hedge' ? 0x7a5a3c : col); } else run([-L, z1], [R, z1]);
    const m = W((R - L) / 2, (z0 + z1) / 2); claim(m[0], m[1], h.ry, (L + R) / 2 - 0.2, (z0 - z1) / 2 - 0.2, 2);
    /* 院子裡的東西 */
    const used = [], top = -h.back - 0.35, put = (name, X, Z, ry, hw, hd, col_, size) => { if (X - hw < -L + 0.25 || X + hw > R - 0.25 || Z + hd > top + 0.1 || Z - hd < z1 + 0.25 || used.some(u => Math.abs(X - u[0]) < hw + u[2] + 0.15 && Math.abs(Z - u[1]) < hd + u[3] + 0.15)) return null; used.push([X, Z, hw, hd]); const p = W(X, Z), q = [p[0], Math.max(terrainH(...p), groundY(...p)), p[1]]; if (name) bag.put(name, q, h.ry + ry, size || 1, col_); return q; };
    const plant = (kinds, X, Z, size) => { const q = put(null, X, Z, 0, 0.6, 0.6); if (q) townTrees.push({ kind: pick(kinds), at: [q[0], q[1] - 0.05, q[2], size + own() * size * 0.5, own()] }); };
    if (h.type === 6) { const n = 2 + Math.floor(own() * 3); for (let i = 0; i < n; i++) { const X = lerp(-L + 1.6, R - 1.6, own()), Z = lerp(top - 1.5, z1 + 1.5, own()), q = depth > 5 && put(null, X, Z, 0, 0.8, 1.3); if (q) yardStock.push([q[0], q[1] + 0.02, q[2], own() * 6.28, 0.9 + own() * 0.2]); } return; }
    if (sand) { if (depth > 3) { put('logs', -L + 1.6, top - 0.8, 0, 1.15, 0.45); plant(['pear', 'agave', 'youngCactus'], R - 1, z1 + 1, 0.9); plant(['agave', 'barrel'], -L + 1, z1 + 1, 0.9); if (own() < 0.5) put('laundry', 0, (top + z1) / 2, 0.05, 2.1, 0.5); } return; }
    if (opens && z1 < top - 1.4) used.push([G, z1 + 0.8, 0.6, 0.75]);
    const e = pick([-1, 1]), px = e * (h.half - 2.0); if (depth > 2.9 && own() < 0.72) { const q = put('patio', px * 0.7, top - 1.3, 0, 1.85, 1.25); if (q) { const k = own(), at = (X, Z) => { const p = W(px * 0.7 + X, top - 1.3 + Z); return [p[0], q[1] + 0.07, p[1]]; }; if (k < 0.5) bag.put('cafe', at(0, 0), h.ry + own() * 3, 1, pick([0xa8432f, 0x3f6d55, 0xc9a352, 0x31506e, 0xd9d0ba])); else if (k < 0.78) for (const u of [-0.6, 0.6]) bag.put('lounger', at(u, 0), h.ry + Math.PI + u * 0.2); else bag.put('grill', at(-1.1, 0.4), own() * 6); if (own() < 0.35) bag.put('grill', at(1.4, 0.7), own() * 6); if (own() < 0.09) standFolk(...at(0.9, -0.4), h.ry + Math.PI * own() * 2, own); } }
    if (depth > 4.2) { const k = own(), Z = z1 + 1.3; if (k < 0.34) put('shed', -e * (Math.min(L, R) - 1.6), Z, 0, 1.3, 1.0); else if (k < 0.5) put('logs', -e * (Math.min(L, R) - 1.6), z1 + 0.85, 0, 1.15, 0.45); else if (k < 0.7) { for (const u of [0, 1.45]) put('veg' + Math.floor(own() * 3), -e * (Math.min(L, R) - 1.1 - u), z1 + 1.6, 0, 0.62, 1.2); } const j = own(); if (j < 0.3) put('laundry', 0, lerp(top, z1, 0.62), 0.08, 2.05, 0.45); else if (j < 0.44) put('swing', e * 0.6, lerp(top, z1, 0.62), 0.2, 1.45, 0.9); }
    if (depth > 2.4) { if (own() < 0.62) plant(['broad', 'broad', 'autumn', 'birch'], e * (Math.min(L, R) - 1.0), z1 + 1.0, depth > 5 ? 0.27 : 0.2); for (const X of [-L + 0.85, R - 0.85]) for (const Z of [lerp(top, z1, 0.4), lerp(top, z1, 0.75)]) if (own() < 0.3) plant(['bush'], X, Z, 0.55); }
    if (own() < 0.4) put(pick(['potA', 'potB']), -e * (h.half - 0.7), top - 0.1, 0, 0.25, 0.2, undefined, 1.1);
  }
}
const yardStock = []; /* 農家圍欄裡的牛 */
