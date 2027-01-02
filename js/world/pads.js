/* 整地：替城堡和發電站這種大建築，在山上或水邊墊出一塊平地。
   車站的位置決定之後才動工，所以要改地形的公式，再把差值補到已經畫好的地形網格上 */
'use strict';

/* 每塊平地：x、z 是中心，ry 是正面的方向，hw、hd 是半寬與半深，round 是圓角的半徑，y 是高度，flat 是四周多留的平地。
   drop 是 [陡坡的斜率, 陡坡的深度, 再往外的斜率]，rise 是往高處削出來的坡度；
   cut 的只往下挖，不填高；near 是離鐵道多近開始收、多遠才完全整平 */
const PADS = [];
/* 離平地邊緣多遠；0 是在平地上 */
function padGap(P, x, z) {
  const dx = x - P.x, dz = z - P.z, e = P.round || 0, X = Math.abs(dx * P.c - dz * P.s) - P.hw + e, Z = Math.abs(dx * P.s + dz * P.c) - P.hd + e;
  return Math.max(0, Math.hypot(Math.max(X, 0), Math.max(Z, 0)) - e - P.flat);
}
function padLift(x, z, h) {
  for (const P of PADS) {
    if ((x - P.x) ** 2 + (z - P.z) ** 2 > P.far * P.far) continue;
    const d = padGap(P, x, z) * (1 + 0.24 * Math.sin(x * 0.093 + P.ph) * Math.cos(z * 0.107 - P.ph)), [a, deep, b] = P.drop, low = P.cut ? -1e9 : P.y - Math.min(d * a, deep) - Math.max(0, d - deep / a) * b;
    h = lerp(h, clamp(h, low, P.y + d * P.rise), smooth(...P.near, trackDist(x, z)) * smooth(P.far, P.far - 25, Math.hypot(x - P.x, z - P.z)));
  }
  return h;
}
function levelGround(P) {
  P.c = Math.cos(P.ry); P.s = Math.sin(P.ry); P.ph = (P.x * 0.37 + P.z * 0.19) % 6.28; P.far = Math.hypot(P.hw, P.hd) + P.flat + 120; P.near = P.near || [20, 50];
  reshape(P.x, P.z, P.far, () => PADS.push(P), (x, z) => smooth(12, 0, padGap(P, x, z)) * smooth(...P.near, trackDist(x, z))); return P;
}

/* change() 會改變地形的公式；把它造成的差值加到半徑 r 以內的網格。exact(x, z) 是 1 的地方完全照新的公式，蓋掉原本的溝紋 */
function reshape(cx, cz, r, change, exact) {
  const G = GROUND, w = G.seg + 1, step = G.size / G.seg, col = v => clamp(Math.round((v / G.size + 0.5) * G.seg), 1, G.seg - 1), was = new Map(), i1 = col(cx + r), j1 = col(cz + r), Y = q => G.y[q * 3 + 1];
  for (let j = col(cz - r); j <= j1; j++) for (let i = col(cx - r); i <= i1; i++) { const q = j * w + i; was.set(q, terrainH(G.y[q * 3], G.y[q * 3 + 2])); }
  change(); const moved = new Set();
  for (const [q, old] of was) { const x = G.y[q * 3], z = G.y[q * 3 + 2], now = terrainH(x, z), y = lerp(Y(q) + now - old, now, exact ? exact(x, z) : 0); if (Math.abs(y - Y(q)) < 1e-4) continue; G.y[q * 3 + 1] = y; for (const k of [q, q - 1, q + 1, q - w, q + w]) moved.add(k); }
  for (const q of moved) {
    if (G.cut && G.cut[q]) continue; const i = q % w, j = Math.floor(q / w); if (i < 1 || j < 1 || i >= w - 1 || j >= w - 1) continue;
    const a = Y(q - 1) - Y(q + 1), b = Y(q - w) - Y(q + w), l = Math.hypot(a, 2 * step, b); G.n[q * 3] = a / l; G.n[q * 3 + 1] = 2 * step / l; G.n[q * 3 + 2] = b / l;
  }
  WATER.sound(moved); const A = G.mesh.geometry.attributes; A.position.needsUpdate = A.normal.needsUpdate = true;
}
