/* 人體雕塑：用距離場描述骨架、五官、頭髮和衣服，再轉成連續的曲面。people.js 只負責穿搭和動作 */
'use strict';

const ANATOMY = (() => {
  const { min, max, abs, sqrt, sin, atan2, exp } = Math;
  /* ---------- 距離場的積木。負的在裡面、正的在外面，單位公尺 ---------- */
  const smin = (a, b, k) => { const h = k - abs(a - b); return h > 0 ? min(a, b) - h * h / (4 * k) : min(a, b); };
  const smax = (a, b, k) => -smin(-a, -b, k), scut = (a, b, k) => smax(a, -b, k);
  const egg = (x, y, z, a, b, c) => { const X = x / a, Y = y / b, Z = z / c, k = sqrt(X * X + Y * Y + Z * Z); if (k < 1e-4) return -min(a, b, c); const U = X / a, V = Y / b, W = Z / c; return k * (k - 1) / sqrt(U * U + V * V + W * W); };
  const rod = (x, y, z, a, b, r0, r1) => {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h; return sqrt(dx * dx + dy * dy + dz * dz) - (r0 + (r1 - r0) * h);
  };
  /* 一圈圈橢圓疊成的軀幹與裙子。rows 由下往上：[高度, 半寬, 半深, 前後位置] */
  function loft(rows) {
    const y0 = rows[0][0], y1 = rows[rows.length - 1][0], N = 128, T = new Float32Array((N + 2) * 3);
    for (let i = 0; i <= N + 1; i++) {
      const y = lerp(y0, y1, min(1, i / N)); let j = 0; while (j < rows.length - 2 && y > rows[j + 1][0]) j++; const a = rows[max(0, j - 1)], b = rows[j], c = rows[j + 1], d = rows[min(rows.length - 1, j + 2)], t = (y - b[0]) / (c[0] - b[0]);
      for (let k = 1; k < 4; k++) { const m = (c[k] - a[k]) * (c[0] - b[0]) / (c[0] - a[0]), n = (d[k] - b[k]) * (c[0] - b[0]) / (d[0] - b[0]); T[i * 3 + k - 1] = b[k] * (1 + 2 * t) * (1 - t) ** 2 + m * t * (1 - t) ** 2 + c[k] * t * t * (3 - 2 * t) + n * t * t * (t - 1); }
    }
    return (x, y, z) => {
      let t = (y - y0) / (y1 - y0) * N; t = t < 0 ? 0 : t > N ? N : t; const i = t | 0, f = t - i, q = i * 3, a = T[q] + (T[q + 3] - T[q]) * f, b = T[q + 1] + (T[q + 4] - T[q + 1]) * f, Z = z - T[q + 2] - (T[q + 5] - T[q + 2]) * f;
      const u = x / a, v = Z / b, k = sqrt(u * u + v * v), d = k < 1e-4 ? -min(a, b) : k * (k - 1) / sqrt(u * u / a / a + v * v / b / b), over = max(y0 - y, y - y1); return over > 0 && d > 0 ? sqrt(d * d + over * over) : max(d, over);
    };
  }

  /* ---------- 把距離場變成曲面 ----------
     先看大格，離表面遠的整塊跳過；再在每個穿過表面的小格放一個頂點，最後貼回真正的表面。
     more(x,y,z,nx,ny,nz) 傳回 [明暗, 部位, 左右, 滯後]，給 people.js 的動作用 */
  function sculpt(field, lo, hi, h, more) {
    const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, sx = 1, sy = nx, sz = nx * ny, V = new Float32Array(sz * nz).fill(1), B = 4, reach = h * (B * 0.87 * 1.5 + 1), close = h * (2 * 0.87 * 1.5 + 1);
    for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
      const k1 = min(nz, K + B), j1 = min(ny, J + B), i1 = min(nx, I + B), d = field(lo[0] + (I + 1.5) * h, lo[1] + (J + 1.5) * h, lo[2] + (K + 1.5) * h); if (d > reach) continue;
      for (let k2 = K; k2 < k1; k2 += 2) for (let j2 = J; j2 < j1; j2 += 2) for (let i2 = I; i2 < i1; i2 += 2) { /* 再切成八小塊看一次 */
        const e = d < -reach ? d : field(lo[0] + (i2 + 0.5) * h, lo[1] + (j2 + 0.5) * h, lo[2] + (k2 + 0.5) * h); if (e > close) continue;
        for (let k = k2; k < min(k1, k2 + 2); k++) for (let j = j2; j < min(j1, j2 + 2); j++) for (let i = i2; i < min(i1, i2 + 2); i++) V[k * sz + j * sy + i] = e < -close ? -1 : field(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
      }
    }
    const id = new Int32Array(V.length).fill(-1), P = [], Q = [], lean = [], corner = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy], edge = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = k * sz + j * sy + i; let neg = 0; for (let c = 0; c < 8; c++) if (V[o + corner[c]] < 0) neg++; if (!neg || neg === 8) continue;
      const at = c => clamp(V[o + c], -2 * h, 2 * h), q0 = at(0), q1 = at(sx), q2 = at(sy), q3 = at(sx + sy), q4 = at(sz), q5 = at(sz + sx), q6 = at(sz + sy), q7 = at(sz + sx + sy); lean.push(q1 + q3 + q5 + q7 - q0 - q2 - q4 - q6, q2 + q3 + q6 + q7 - q0 - q1 - q4 - q5, q4 + q5 + q6 + q7 - q0 - q1 - q2 - q3);
      let X = 0, Y = 0, Z = 0, n = 0; for (const [a, b] of edge) { const p = V[o + corner[a]], q = V[o + corner[b]]; if (p < 0 === q < 0) continue; const t = p / (p - q); X += (a & 1) + ((b & 1) - (a & 1)) * t; Y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; Z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
      id[o] = P.length / 3; P.push(lo[0] + (i + X / n) * h, lo[1] + (j + Y / n) * h, lo[2] + (k + Z / n) * h);
    }
    const count = P.length / 3, N = new Float32Array(count * 3), S = new Float32Array(count), R = new Float32Array(count * 3), e = h * 0.27;
    for (let v = 0; v < count; v++) {
      /* 先順著格子的斜率貼回表面，再用四個點量出法線 */
      let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], a = lean[v * 3], b = lean[v * 3 + 1], c = lean[v * 3 + 2], l = sqrt(a * a + b * b + c * c) || 1; const d = clamp(field(x, y, z), -h * 0.6, h * 0.6) / l; x -= a * d; y -= b * d; z -= c * d;
      const f1 = field(x + e, y - e, z - e), f2 = field(x - e, y - e, z + e), f3 = field(x - e, y + e, z - e), f4 = field(x + e, y + e, z + e); a = f1 - f2 - f3 + f4; b = f3 + f4 - f1 - f2; c = f2 + f4 - f1 - f3; l = sqrt(a * a + b * b + c * c) || 1; a /= l; b /= l; c /= l;
      P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; N[v * 3] = a; N[v * 3 + 1] = b; N[v * 3 + 2] = c; const m = more(x, y, z, a, b, c); S[v] = m[0]; R[v * 3] = m[1]; R[v * 3 + 1] = m[2]; R[v * 3 + 2] = m[3];
    }
    const quad = (a, b, c, d, out) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; out ? Q.push(a, b, c, a, c, d) : Q.push(a, c, b, a, d, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const o = k * sz + j * sy + i, s = V[o] < 0;
      if (s !== V[o + sx] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], s);
      if (s !== V[o + sy] < 0) quad(id[o - sx - sz], id[o - sx], id[o], id[o - sz], s);
      if (s !== V[o + sz] < 0) quad(id[o - sx - sy], id[o - sy], id[o], id[o - sx], s);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('shade', new THREE.BufferAttribute(S, 1)); g.setAttribute('bend', new THREE.BufferAttribute(R, 3)); g.setIndex(Q); return g;
  }
  /* 從正面（dir=1）或背面往表面投影，得到貼著身體的一點 */
  const onto = (field, x, y, off, dir) => { dir = dir || 1; let z = 0.3 * dir; for (let i = 0; i < 40; i++) { const d = field(x, y, z) - off; z -= dir * d * 0.8; if (abs(d) < 2e-4 || z * dir < -0.05) break; } return z; };
  /* 貼在身上的布片：領子、口袋、圍裙。四個角依序是左上、右上、右下、左下 */
  function patch(field, c, off, nu, nv, dir) {
    const P = [], Q = [], S = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, x = lerp(lerp(c[0][0], c[1][0], u), lerp(c[3][0], c[2][0], u), v), y = lerp(lerp(c[0][1], c[1][1], u), lerp(c[3][1], c[2][1], u), v), rim = i === 0 || j === 0 || i === nu || j === nv; P.push(x, y, onto(field, x, y, rim ? off * 0.35 : off, dir)); S.push(rim ? 0.8 : 1); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; Q.push(a, b, d, b, e, d); Q.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(Q.filter((_, i) => i % 12 < 6)); g.computeVertexNormals();
    if (g.attributes.normal.getZ(0) * (dir || 1) < 0) { g.setIndex(Q.filter((_, i) => i % 12 >= 6)); g.computeVertexNormals(); } g.setAttribute('shade', new THREE.Float32BufferAttribute(S, 1)); return g;
  }

  /* ---------- 臉。原點在兩眼中間，+z 朝前 ---------- */
  const skull = (X, y, z) => smin(egg(X, y - 0.044, z + 0.020, 0.0755, 0.086, 0.0965), egg(X, y + 0.030, z - 0.016, 0.0600, 0.088, 0.0720), 0.035);
  const face = she => {
    const n = she ? 0.84 : 0.95, w = she ? 0.89 : 0.97, lip = she ? 1.22 : 1.05;
    return (x, y, z) => {
      const X = abs(x); let d = skull(X, y, z);
      if (z > -0.05 && y < 0.05) {
        d = smin(d, rod(X, y, z, [0.054 * w, -0.045, 0], [0.018 * w, -0.101, 0.052], 0.013, 0.013), 0.034); d = smin(d, egg(X, y + 0.102, z - 0.064, 0.021 * w, 0.017, 0.018), 0.030); /* 下頷與下巴 */
        d = smin(d, egg(X - 0.042, y + 0.024, z - 0.052, 0.020, 0.015, 0.020), 0.028); d = smin(d, egg(X - 0.036, y + 0.056, z - 0.046, 0.024, 0.026, 0.024), 0.030); /* 顴骨與臉頰 */
        d = smin(d, rod(X, y, z, [0.004, 0.016, 0.0775], [0.045, 0.019, 0.064], she ? 0.0045 : 0.0075, she ? 0.005 : 0.0065), 0.018); /* 眉骨 */
        d = scut(d, egg(X - 0.0315, y + 0.001, z - 0.0905, 0.0190, 0.0120, 0.0150), 0.016); /* 眼窩 */
        d = smin(d, rod(X, y, z, [0, 0.006, 0.081], [0, -0.034, 0.097 * (she ? 0.985 : 1)], 0.0068 * n, 0.0092 * n), 0.011); d = smin(d, egg(X, y + 0.037, z - 0.0985, 0.0098 * n, 0.0082 * n, 0.0092), 0.006); d = smin(d, egg(X - 0.0118 * n, y + 0.040, z - 0.0875, 0.0066, 0.0066, 0.0085), 0.006); /* 鼻樑、鼻頭、鼻翼 */
        d = scut(d, egg(X - 0.0058, y + 0.0465, z - 0.0935, 0.0032, 0.0032, 0.0050), 0.003);
        if (!she) d = scut(d, rod(X, y, z, [0.018, -0.046, 0.094], [0.028, -0.062, 0.087], 0.0004, 0.0004), 0.006); /* 法令紋 */
        d = smin(d, egg(X - 0.006, y + 0.0665, z - 0.0815, 0.0165, 0.0050 * lip, 0.0080), 0.009); d = smin(d, egg(X, y + 0.0768, z - 0.0800, 0.0165, 0.0062 * lip, 0.0085), 0.008); d = scut(d, rod(X, y, z, [0, -0.0722, 0.0925], [0.0240, -0.0680, 0.0830], 0.0012, 0.0010), 0.004); /* 嘴唇 */
      }
      if (X > 0.055 && abs(y + 0.012) < 0.05) { const a = z + 0.012 + (y + 0.012) * 0.22, e = egg(X - 0.0755 + a * 0.26, y + 0.010, a, 0.0080, 0.0295, 0.0178), q = egg(X - 0.0835 + a * 0.26, y + 0.008, a - 0.003, 0.0056, 0.0200, 0.0102); d = smin(d, scut(e, q, 0.004), 0.007); } /* 耳朵 */
      return smin(d, rod(X, y, z, [0, -0.215, -0.030], [0, -0.070, -0.014], she ? 0.047 : 0.054, she ? 0.042 : 0.050), 0.026);
    };
  };
  /* 頭髮：貼著頭皮長出來的一層，各處厚薄不同；長髮、馬尾再接上垂下來的部分。細的髮絲由材質畫 */
  const isShe = o => !!(o.skirt || ['long', 'bun', 'tails', 'bob', 'pony'].includes(o.hair)), bell = (v, c, w) => exp(-(((v - c) / w) ** 2));
  function hairField(o) {
    const kind = o.hair || 'short', she = isShe(o), lid = o.hat || o.cap || o.stetson || o.sunhat, back = kind === 'bun' || kind === 'pony';
    return (x, y, z) => {
      const X = abs(x), a = atan2(x, z + 0.02), px = abs(x - 0.020), wave = 0.0011 * sin(a * 31 + 2.4 * sin(y * 37 + a * 3)) + 0.0007 * sin(a * 67 + y * 45), up = smooth(0.035, 0.105, y); let t, edge;
      if (she) { /* 旁分，往兩側梳；盤髮和馬尾往後梳 */
        t = lerp(0.009, back ? 0.013 : 0.018, up) + wave; t -= 0.006 * bell(x, 0.020, 0.006) * smooth(0.07, 0.11, y) * smooth(-0.07, -0.01, z);
        edge = back ? 0.056 - 0.006 * smooth(0.02, 0.05, X) - 0.010 * smooth(0.055, 0.072, X) : 0.064 - 1.25 * max(0, px - 0.022) - 2.2 * max(0, px - 0.052);
      } else if (kind === 'curly') { t = lerp(0.010, 0.024, up) + 0.0045 * sin(x * 118 + 1) * sin(y * 126) * sin(z * 121 + 2); edge = 0.048 + 0.006 * smooth(0.02, 0.045, X); }
      else if (kind === 'buzz') { t = 0.0042; edge = 0.050 + 0.010 * smooth(0.022, 0.045, X) - 0.012 * smooth(0.055, 0.072, X); }
      else { /* 短髮：兩側推短，上面留長往旁邊梳 */
        t = lerp(0.0050, 0.0175, up) + 0.011 * exp(-(((x + 0.016) / 0.048) ** 2 + ((y - 0.098) / 0.034) ** 2 + ((z - 0.058) / 0.040) ** 2)) + lerp(wave * 0.5, 0.0017 * sin((x * 0.85 + z * 0.55) * 150 + 2.6 * sin(z * 46 - x * 20)), up);
        t -= 0.0055 * bell(x, 0.040, 0.005) * smooth(0.075, 0.100, y) * smooth(-0.05, 0, z); edge = 0.049 + 0.011 * smooth(0.024, 0.046, X) - 0.014 * smooth(0.055, 0.072, X);
      }
      if (lid) t = min(t, lerp(0.008, 0.002, smooth(0.035, 0.07, y)));
      const line = 0.80 * (y - edge) - 0.60 * (z - 0.045) + 0.0016 * sin(a * 33) + 0.0014 * sin(a * 71 + 3 * sin(a * 9)); t *= 0.06 + 0.94 * smooth(-0.002, 0.030, line); let d = smax(skull(X, y, z) - t, -line, 0.006); d = max(d, -0.070 - y);
      const strand = 0.0026 * sin(a * 21 + y * 11) + 0.0013 * sin(a * 49 - y * 19);
      if (kind === 'long') { const s = egg(x, y + 0.082, z + 0.050, 0.087 + 0.012 * smooth(-0.05, -0.18, y), 0.165, 0.060) - strand; d = smin(d, max(s, z - 0.012 - X * 0.12), 0.022); d = smin(d, rod(X, y, z, [0.077, 0.030, 0.022], [0.083, -0.150, 0.036], 0.0155, 0.0110) - strand * 0.8, 0.016); } /* 臉旁垂下來的髮束 */
      if (kind === 'bob') { const s = egg(x, y + 0.018, z + 0.030, 0.100 + 0.004 * smooth(0, -0.07, y), 0.118, 0.083) - strand; d = smin(d, max(s, z - 0.030 - 0.25 * (X - 0.07), -0.096 - y + 0.05 * (z + 0.02)), 0.014); d = smin(d, rod(X, y, z, [0.079, 0.030, 0.030], [0.079, -0.078, 0.048], 0.0165, 0.0120) - strand * 0.7, 0.014); }
      if (back && !lid) d = smin(d, rod(X, y, z, [0.0715, 0.030, 0.032], [0.0790, -0.052, 0.036], 0.0070, 0.0030) - strand * 0.5, 0.010);
      if (kind === 'bun') { const r = egg(x, y - 0.088, z + 0.110, 0.040, 0.037, 0.035), b = atan2(y - 0.088, x); d = smin(d, r - 0.0022 * sin(b * 7 + z * 160), 0.012); }
      if (kind === 'pony') { const s = 0.0024 * sin(x * 190 + y * 20) + 0.0012 * sin(x * 410 - z * 90); d = smin(d, smin(rod(x, y, z, [0, 0.062, -0.112], [0, 0.030, -0.158], 0.018, 0.026), rod(x, y, z, [0, 0.030, -0.158], [0.006, -0.150, -0.150], 0.027, 0.011), 0.016) - s, 0.010); }
      if (kind === 'tails') { const T = rod(X, y, z, [0.083, 0.030, -0.045], [0.128, -0.105, -0.055], 0.027, 0.010) - 0.0022 * sin(y * 90 + z * 70); d = smin(d, T, 0.008); }
      return d;
    };
  }
  const beardField = (x, y, z) => { const X = abs(x), a = atan2(x, z), d = skull(X, y, z) - 0.009 - 0.0018 * sin(a * 31 + 2 * sin(y * 60)) - 0.012 * smooth(-0.06, -0.12, y); return max(scut(smax(d, y + 0.050 - 0.62 * max(0, X - 0.030), 0.006), egg(x, y + 0.0722, z - 0.088, 0.024, 0.0095, 0.022), 0.004), 0.004 - z); };

  /* ---------- 整個人 ---------- */
  const MALE = [[0.80, 0.150, 0.105, -0.010], [0.90, 0.164, 0.115, -0.012], [0.98, 0.161, 0.109, -0.004], [1.06, 0.157, 0.104, 0.002], [1.16, 0.163, 0.109, 0.004], [1.26, 0.172, 0.115, 0.003], [1.33, 0.165, 0.106, -0.003], [1.38, 0.136, 0.089, -0.010], [1.42, 0.101, 0.073, -0.014], [1.455, 0.076, 0.064, -0.016], [1.48, 0.063, 0.058, -0.016]];
  const FEMALE = [[0.80, 0.148, 0.104, -0.012], [0.90, 0.162, 0.113, -0.014], [0.98, 0.143, 0.098, -0.006], [1.07, 0.122, 0.085, 0.002], [1.16, 0.133, 0.092, 0.004], [1.26, 0.146, 0.099, 0.002], [1.33, 0.138, 0.090, -0.004], [1.38, 0.114, 0.076, -0.010], [1.42, 0.087, 0.063, -0.014], [1.455, 0.067, 0.056, -0.016], [1.48, 0.056, 0.052, -0.016]];
  const COAT = [[0.55, 0.216, 0.156, -0.004], [0.70, 0.202, 0.146, -0.006], [0.85, 0.189, 0.134, -0.008], [0.95, 0.176, 0.122, -0.006], [1.06, 0.166, 0.112, 0], [1.16, 0.172, 0.116, 0.003], [1.26, 0.182, 0.124, 0.003], [1.33, 0.176, 0.115, -0.002], [1.38, 0.148, 0.097, -0.010], [1.42, 0.114, 0.081, -0.014], [1.455, 0.088, 0.073, -0.016], [1.48, 0.075, 0.068, -0.016]];
  /* 穿在外面的衣服：比身體寬一點，下襬直直垂下來 */
  const outer = (rows, g) => [[0.74, rows[1][1] + 0.014 + g, rows[1][2] + 0.012 + g, -0.008], ...rows.slice(1).map(([y, a, b, z]) => { const k = g * smooth(1.48, 1.40, y); return [y, max(a, y < 1.2 ? 0.148 : 0) + k, max(b, y < 1.2 ? 0.100 : 0) + k, z]; })];
  const mold = {}, once = (key, make) => (mold[key] || (mold[key] = make())).clone(); /* 同樣的零件只雕一次 */
  const HEAD_Y = 1.625, SIT_Y = -0.33; /* 站著時頭的高度；坐下來上半身低多少 */

  /* put(幾何, 顏色, 部位, 左右)；fine 是近看的版本，另一種給遠處的人和車裡的乘客 */
  function human(put, o, fine) {
    const she = isShe(o), sit = o.sit, oy = sit ? SIT_Y : 0, coat = o.coat && !sit, jacket = o.jacket, over = jacket || o.loose, outerC = coat || jacket ? 'coat' : 'top', tag = (fine ? 'f' : 'c') + (she ? 'w' : 'm') + (sit ? 's' : '') + '|', { body, leg, arm, skirt, head } = LIMB, D = (a, b) => fine ? a : b;
    const S = [she ? 0.143 : 0.166, 1.362 + oy, -0.010], E = sit ? [she ? 0.216 : 0.238, 0.93, 0.05] : [she ? 0.198 : 0.226, 1.11, -0.024], W = sit ? [she ? 0.150 : 0.165, 0.735, 0.27] : [(she ? 0.208 : 0.232) + (coat ? 0.012 : over ? 0.006 : 0), 0.868, 0.052], w = she ? 0.82 : 0.96;
    const bodyRows = she ? FEMALE : MALE, trunk = loft(coat ? COAT : over ? outer(bodyRows, jacket ? 0.013 : 0.005) : bodyRows), skinny = loft(bodyRows), puff = coat || jacket ? 0.007 : 0, reach = Math.hypot(W[0] - E[0], W[1] - E[1], W[2] - E[2]), along = (X, y, z, a, b, l) => ((X - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2])) / l, upper = Math.hypot(E[0] - S[0], E[1] - S[1], E[2] - S[2]);
    const armAt = (X, y, z) => { const a = rod(X, y, z, S, E, 0.053 * w + puff, 0.044 * w + puff); if (o.short) return max(rod(X, y, z, S, E, 0.055 * w, 0.056 * w), along(X, y, z, S, E, upper) - upper * 0.80); const l = along(X, y, z, E, W, reach) / reach; return max(smin(a, rod(X, y, z, E, W, 0.044 * w + puff, 0.034 * w + puff * 0.7), 0.02) - 0.0022 * smooth(0.79, 0.81, l), (l - 1.01) * reach); }; /* 最後一小段是袖口 */
    const chest = (X, Y, z) => { let d = trunk(X, Y, z) - 0.004; if (she) d = smin(d, egg(X - 0.058, Y - 1.243, z - 0.064, 0.056, 0.056, 0.042), 0.05); return smin(d, egg(X - 0.075, Y - 1.29, z + 0.083, 0.070, 0.085, 0.026), 0.05); };
    /* 外套前面敞開多寬；inner 是裡面那件 */
    const gap = Y => jacket === 'suit' ? 0.060 * clamp((Y - 1.10) / 0.35, 0, 1) + 0.055 * clamp((1.04 - Y) / 0.26, 0, 1) : jacket === 'open' ? 0.040 + 0.022 * smooth(1.10, 1.44, Y) + 0.016 * smooth(1.05, 0.86, Y) : 0, inner = (X, Y, z) => { const d = skinny(X, Y, z) - 0.003; return she ? smin(d, egg(X - 0.058, Y - 1.243, z - 0.064, 0.056, 0.056, 0.042), 0.05) : d; };
    const crease = (x, y, z) => { const a = sin(y * 41 + 2.9 * sin(x * 15 + z * 11) + 2.1 * sin(z * 24 - y * 11 + x * 7)), b = sin(y * 67 - x * 33 + z * 21 + 2.3 * sin(x * 21 - y * 13)); return (1.5 * sqrt(a * a + 0.02) - 0.95) * (0.55 + 0.45 * sin(x * 17 + y * 9 - z * 14)) + (sqrt(b * b + 0.03) - 0.65) * 0.45; }, hem = coat ? 0.55 : max(sit ? 0.91 : 0, jacket === 'suit' ? 0.79 : over ? 0.865 : o.apron ? 0.90 : 0.934); /* 上衣塞進褲腰，下緣藏在皮帶裡 */
    const top = (x, y, z) => {
      const X = abs(x), Y = y - oy, a = armAt(X, y, z); let d = smin(chest(X, Y, z), a, 0.003 + 0.050 * smooth(1.24, 1.35, Y));
      if (d < 0.03) {
        const bent = sit ? exp(-(((y - E[1]) / 0.06) ** 2)) : exp(-(((Y - 1.11) / 0.07) ** 2)), loose = X > (she ? 0.165 : 0.19) ? bent * 0.0050 + 0.0014 : 0.0052 * exp(-(((Y - (coat ? 1.02 : 0.985)) / 0.07) ** 2)) + 0.0030 * exp(-(((Y - 1.28) / 0.06) ** 2)) * smooth(0.09, 0.15, X) + 0.0010; d -= loose * crease(x, y, z);
        if (jacket && jacket !== 'hood' && z > 0 && X < 0.12) d = max(d, min(gap(Y) - X, inner(X, Y, z) + 0.014, z));
          if (coat) { d -= 0.010 * smooth(0.95, 0.60, Y) * sin(atan2(x, z) * 9 + 1.3) * smooth(0, 0.05, X); if (z > 0) d += 0.004 * exp(-(((x - 0.012) / 0.0045) ** 2)) - 0.002 * smooth(0.012, 0.018, x) * smooth(0.05, 0.03, x); }
        else if (z > 0 && !o.short && !jacket) d -= 0.0016 * smooth(0.018, 0.014, X); /* 門襟 */ if (jacket === 'hood') d -= 0.004 * smooth(0.915, 0.905, Y);
      }
      return max(d, hem - Y);
    };
    const Hs = sit ? [0.088, 0.578, -0.03] : [0.086, 0.875, -0.008], K = sit ? [0.100, 0.560, 0.385] : [0.093, 0.5, 0.012], A = sit ? [0.100, 0.075, 0.395] : [0.098, 0.07, -0.014], slim = she ? 0.92 : 1;
    const legAt = (X, y, z, r) => { let d = smin(rod(X, y, z, Hs, K, 0.088 * r[0], 0.061 * r[1]), rod(X, y, z, K, A, 0.060 * r[1], 0.054 * r[2]), 0.03); d = smin(d, sit ? egg(X - 0.1, y - 0.36, z - 0.375, 0.051 * r[1], 0.12, 0.054 * r[1]) : egg(X - 0.096, y - 0.355, z + 0.024, 0.052 * r[1], 0.12, 0.054 * r[1]), 0.04); return d; };
    const hips = loft((she ? [[0.76, 0.146, 0.098, -0.012], [0.84, 0.160, 0.110, -0.014], [0.90, 0.166, 0.117, -0.014], [0.96, 0.151, 0.105, -0.008]] : [[0.76, 0.148, 0.100, -0.012], [0.84, 0.160, 0.111, -0.014], [0.90, 0.168, 0.119, -0.014], [0.955, 0.166, 0.113, -0.008]]));
    const low = (x, y, z) => { const X = abs(x), Y = y - oy; let d = smin(hips(X, Y, z) - 0.003, legAt(X, y, z, [slim, slim, o.boots ? 0.90 : 1.02]), 0.035); d = smin(d, egg(X - 0.066, Y - 0.862, z + 0.066, 0.070, 0.074, 0.048), 0.05); if (sit) d = max(d, 0.475 - y - smooth(0.2, 0.34, z)); if (d < 0.03) d -= (sit ? 0.0022 : 0.0042 * exp(-(((y - 0.51) / 0.07) ** 2)) + 0.0045 * exp(-(((y - 0.12) / 0.05) ** 2)) + 0.0030 * exp(-(((y - 0.80) / 0.05) ** 2)) + 0.0010) * crease(x, y, z); if ((coat || over) && Y > hem - 0.03) d = max(d, trunk(X, Y, z) + 0.010 + 0.035 * smooth(hem, hem + 0.13, Y)); return max(d, (o.boots ? 0.270 : 0.050) - y); };
    const tucked = !coat && !o.apron && !over, waist = (x, y, z) => { const X = abs(x), Y = y - oy; return min(chest(X, Y, z) - 0.004, o.skirt ? gown(x, y, z) - 0.008 : hips(X, Y, z) - 0.003); }, belt = (x, y, z) => { const d = waist(x, y, z); return max(smax(d - 0.0055, abs(y - oy - 0.938) - (o.dress ? 0.022 : 0.0185), 0.008), -0.006 - d); };
    const gownRows = o.long ? [[0.10, 0.315, 0.285, 0], [0.35, 0.275, 0.240, -0.002], [0.62, 0.226, 0.185, -0.006], [0.80, 0.188, 0.145, -0.010], [0.90, 0.166, 0.118, -0.010], [0.975, 0.138, 0.096, -0.004]] : [[0.50, 0.250, 0.215, 0], [0.62, 0.230, 0.192, -0.004], [0.75, 0.202, 0.162, -0.008], [0.86, 0.176, 0.131, -0.012], [0.93, 0.156, 0.110, -0.010], [0.975, 0.138, 0.096, -0.004]], gown = loft(gownRows), y0 = gownRows[0][0];
    const skirtAt = sit ? (x, y, z) => { const X = abs(x); return max(smin(smin(rod(X, y, z, Hs, K, 0.092, 0.070), rod(X, y, z, [0, 0.572, -0.03], [0, 0.560, 0.36], 0.082, 0.064), 0.06), hips(X, y - oy, z) - 0.004, 0.04) - 0.0025 * crease(x, y, z), z - 0.385, 0.470 - y); } : (x, y, z) => { const t = clamp((0.95 - y) / (0.95 - y0), 0, 1), a = atan2(x, z); return gown(x, y, z) - 0.004 - (0.013 * sin(a * 11 + 0.9 * sin(a * 3)) + 0.004 * sin(a * 27)) * t * (0.35 + 0.65 * t); };
    const footZ = sit ? 0.41 : 0, shoes = (x, y, z) => { const U = abs(x) - 0.099, V = z - footZ, X = 0.099 + U * 0.989 - V * 0.147, Z = V * 0.989 + U * 0.147, n = she ? 0.88 : 1; let d = smin(rod(X, y, Z, [0.099, 0.044, -0.038], [0.103, 0.036, 0.078], 0.040 * n, 0.042 * n), rod(X, y, Z, [0.103, 0.036, 0.078], [0.101, 0.029, 0.138], 0.042 * n, 0.029 * n), 0.03); d = smin(d, egg(X - 0.099, y - 0.075, Z + 0.022, 0.040 * n, 0.040, 0.050), 0.03); if (y < 0.017) d -= 0.0035; if (o.boots) d = smin(d, rod(X, y, Z, [0.097, 0.30, -0.026], [0.099, 0.08, -0.016], 0.074, 0.051), 0.03); return max(d, -y, y - (o.boots ? 0.325 + 0.02 * smooth(0, 0.05, Z) : 0.098), y < 0.022 && Z < 0.034 && Z > 0.018 ? 0.020 - y : -1); };
    /* 手：a 是手心的方向，b 是手指的方向，c 是拇指那一側 */
    const v = sit ? [-0.25, -0.20, 0.947] : [0, -0.9987, 0.05], u = sit ? [0, -1, 0] : [-1, 0, 0], q = sit ? [-1, 0, 0] : [0, 0, 1], hz = she ? 0.88 : 1;
    const hand = (x, y, z) => { const px = (abs(x) - W[0]) / hz, py = (y - W[1]) / hz, pz = (z - W[2]) / hz, a = px * u[0] + py * u[1] + pz * u[2], b = px * v[0] + py * v[1] + pz * v[2], c = px * q[0] + py * q[1] + pz * q[2]; let d = smin(egg(a, b - 0.050, c - 0.002, 0.0150, 0.047, 0.0390), rod(a, b, c, [0, -0.05, 0], [0, 0.03, 0], 0.0270, 0.0235), 0.022);
      for (let i = 0; i < 4; i++) { const k = -0.027 + i * 0.0178, l = [0.148, 0.166, 0.172, 0.160][i]; d = smin(d, smin(rod(a, b, c, [0.001, 0.080, k], [0.007, (0.080 + l) / 2 + 0.006, k * 1.04], 0.0094, 0.0084), rod(a, b, c, [0.007, (0.080 + l) / 2 + 0.006, k * 1.04], [0.024, l, k * 1.0], 0.0084, 0.0068), 0.004), 0.005); }
      return smin(d, smin(rod(a, b, c, [0.004, 0.022, 0.028], [0.012, 0.060, 0.050], 0.0125, 0.0100), rod(a, b, c, [0.012, 0.060, 0.050], [0.018, 0.090, 0.053], 0.0100, 0.0078), 0.004), 0.010) * hz; };
    const bareArm = (x, y, z) => { const X = abs(x); return smin(smin(rod(X, y, z, S, E, 0.046 * w, 0.040 * w), rod(X, y, z, E, W, 0.040 * w, 0.0255 * w), 0.02), rod(X, y, z, E, [lerp(E[0], W[0], 0.45), lerp(E[1], W[1], 0.45), lerp(E[2], W[2], 0.45)], 0.041 * w, 0.037 * w), 0.02); };
    const bareLeg = (x, y, z) => legAt(abs(x), y, z, [0.80, 0.80, 0.66]);

    /* 明暗：衣褶、腋下、褲襠和下巴底下自然較暗。整個人一起算，才有手臂落在身側的陰影 */
    const whole = (x, y, z) => { let d = min(top(x, y, z), o.skirt ? min(skirtAt(x, y, z), bareLeg(x, y, z)) : low(x, y, z)); return d; };
    const dim = (x, y, z, a, b, c) => { const n = 0.035, m = 0.012; return clamp(0.42 + 0.40 * whole(x + a * n, y + b * n, z + c * n) / n + 0.20 * whole(x + a * m, y + b * m, z + c * m) / m, 0.45, 1) * (0.90 + 0.10 * smooth(-0.6, 0.4, b)); }, side = x => x < 0 ? -1 : 1;
    const H = 0.021, bx = W[0] + 0.12, cloth = D(0.0155, 0.030);
    const topMore = (x, y, z, a, b, c) => { const X = abs(x), Y = y - oy, da = armAt(X, y, z), dt = chest(X, Y, z), k = dim(x, y, z, a, b, c); if (da < dt + 0.02 && Y > 0.8) { const h = max(smooth(-0.02, 0.02, dt - da), da < dt ? smooth(1.32, 1.22, Y) : 0); if (h > 0.02) return [k, arm, side(x), 1 - h]; } return coat && Y < 0.93 ? [k, skirt, 0, 0] : [k, body, 0, 0]; };
    const legMore = (x, y, z, a, b, c) => { const h = smooth(0.95, 0.80, y) * (y > 0.70 ? max(smooth(0, 0.045, abs(x)), smooth(0.80, 0.70, y)) : 1); return [dim(x, y, z, a, b, c), sit ? body : leg, side(x), 1 - h]; };
    const style = JSON.stringify([!!o.short, !!coat, !!o.boots, !!o.long, !!o.skirt, over]), low_ = o.low || 'low';
    put(once(tag + 'top' + style, () => sculpt(top, [-bx, hem + oy - H, -0.21], [bx, 1.50 + oy, sit ? 0.36 : 0.21], cloth, topMore)), outerC, body);
    if (gap(1.3)) { const y0 = max(hem, 0.90), vest = (x, y, z) => { const X = abs(x), Y = y - oy; return max(inner(X, Y, z), X - 0.115, 0.015 - z, y0 - Y, Y - (jacket === 'suit' ? 1.485 : 1.470 - 0.24 * z)); }; put(once(tag + 'vest' + style, () => sculpt(vest, [-0.13, y0 + oy - H, 0], [0.13, 1.50 + oy, 0.20], cloth, (x, y, z) => [0.72 + 0.28 * smooth(0.4, 1, 1 - abs(x) / (gap(y - oy) + 0.02)), body, 0, 0])), o.inner || 'extra', body); }
    if (o.skirt) { put(once(tag + 'skirt' + style, () => sculpt(skirtAt, sit ? [-0.24, 0.44, -0.18] : [-0.36, y0 - H, -0.34], sit ? [0.24, 0.66, 0.42] : [0.36, 1.0, 0.34], D(0.017, 0.032), (x, y, z, a, b, c) => [clamp(0.62 + 0.38 * skirtAt(x + a * 0.03, y + b * 0.03, z + c * 0.03) / 0.03, 0.5, 1) * (b < -0.8 ? 0.4 : 1), sit ? body : skirt, 0, 0])), o.dress ? 'top' : low_, body); if (!o.long || sit) put(once(tag + 'leg' + style, () => sculpt(bareLeg, [-0.20, 0.04, -0.12], [0.20, sit ? 0.66 : 0.62, sit ? 0.48 : 0.10], D(0.011, 0.024), legMore)), 'skin', body); }
    else put(once(tag + 'low' + style, () => sculpt(low, [-0.24, 0.03, -0.20], [0.24, sit ? 0.66 : 0.99, sit ? 0.49 : 0.20], cloth, legMore)), low_, body);
    put(once(tag + 'shoe' + style, () => sculpt(shoes, [-0.20, -0.02, -0.12 + footZ], [0.20, o.boots ? 0.37 : 0.12, 0.20 + footZ], D(0.0095, 0.018), (x, y, z, a, b) => [(y < 0.017 ? 0.45 : 1) * (0.8 + 0.2 * smooth(-0.3, 0.5, b)), sit ? body : leg, side(x), 0])), o.shoe || 0x2a1d16, body);
    if (o.short) put(once(tag + 'arm', () => sculpt(bareArm, [-bx, min(E[1], W[1]) - 0.08, -0.10], [bx, S[1] - 0.05, sit ? 0.34 : 0.12], D(0.010, 0.022), (x, y, z, a, b, c) => [clamp(0.7 + 0.3 * whole(x + a * 0.03, y + b * 0.03, z + c * 0.03) / 0.03, 0.6, 1), arm, side(x), 0])), 'skin', body);
    put(once(tag + 'hand', () => sculpt(hand, sit ? [-0.26, 0.60, 0.21] : [-bx, 0.64, -0.06], sit ? [0.26, 0.80, 0.49] : [bx, 0.89, 0.14], D(0.0058, 0.013), (x, y, z, a, b, c) => [clamp(0.62 + 0.38 * hand(x + a * 0.012, y + b * 0.012, z + c * 0.012) / 0.012, 0.6, 1), arm, side(x), 0])), 'skin', body);

    /* 頭：小孩的頭比例較大 */
    const big = o.kid ? 1.2 : 1, up = g => g.scale(big, big, big).translate(0, HEAD_Y + oy + (o.kid ? 0.035 : 0), 0), F = face(she || o.kid), P = (g, c) => put(up(g), c, head), skinTone = (x, y, z, a, b, c) => { const n = 0.012, k = clamp(0.55 + 0.45 * F(x + a * n, y + b * n, z + c * n) / n, 0.5, 1); return [k * (1 - 0.22 * smooth(-0.095, -0.135, y) * smooth(0.08, 0.03, z)), head, 0, 0]; };
    P(once((fine ? 'f' : 'c') + (she || o.kid ? 'w' : 'm') + 'face', () => sculpt(F, [-0.10, -0.205, -0.13], [0.10, 0.145, 0.12], D(0.0046, 0.012), skinTone)), 'skin');
    const hf = hairField(o); P(once((fine ? 'f' : 'c') + 'hair' + (o.hair || '') + she + !!(o.hat || o.cap || o.stetson || o.sunhat), () => sculpt(hf, [-0.155, -0.250, -0.165], [0.155, 0.165, 0.11], D(0.0060, 0.013), (x, y, z, a, b, c) => [clamp(0.45 + 0.55 * hf(x + a * 0.008, y + b * 0.008, z + c * 0.008) / 0.008, 0.45, 1), head, 0, 0])), 'hair');
    if (o.beard) P(once((fine ? 'f' : 'c') + 'beard', () => sculpt(beardField, [-0.09, -0.16, -0.01], [0.09, 0.03, 0.12], D(0.0045, 0.011), (x, y, z, a, b, c) => [clamp(0.5 + 0.5 * beardField(x + a * 0.007, y + b * 0.007, z + c * 0.007) / 0.007, 0.5, 1), head, 0, 0])), 'hair');
    /* 眼睛、眼皮、眉毛、嘴唇 */
    for (const s of [-1, 1]) {
      const ex = s * 0.0315, r = 0.0126, ez = onto(F, 0.0315, -0.001, 0) - 0.0083, at = g => g.rotateZ(s * (she ? 0.085 : 0.045)).rotateY(s * 0.10).translate(ex, -0.001, ez), n = D(20, 8), cap = (k, grow) => new THREE.SphereGeometry(r + grow, D(20, 8), D(4, 2), 0, 6.2832, 0, k).rotateX(1.571), open = she || o.kid ? 0.40 : 0.33;
      P(at(new THREE.SphereGeometry(r, n, D(12, 6))), 0xd6d0c7); P(at(cap(0.50, 0.0003)), 0x17100b); if (fine) P(at(cap(0.44, 0.0005)), o.eye || 0x4a3320); P(at(cap(0.21, 0.0007)), 0x050404);
      if (fine) { const g = new THREE.SphereGeometry(0.0012, 8, 6).translate(0.0026, 0.0030, r + 0.0001); g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(3), 1)); P(at(g), 0xffffff); } /* 眼神光 */
      const rim = r + 0.0013; P(at(new THREE.SphereGeometry(rim, n, D(8, 4), 0, 6.2832, 0, 1.5708).rotateX(-open)), 'skin'); P(at(new THREE.SphereGeometry(rim - 0.0002, n, D(6, 3), 0, 6.2832, 1.5708, 1.5708).rotateX(0.31)), 'skin');
      if (fine) P(at(new THREE.TorusGeometry(rim + 0.0001, she ? 0.0011 : 0.0007, 5, 26, Math.PI).rotateX(Math.PI / 2).rotateX(-open)), 0x120c09);
      if (fine) for (const c of she ? [[0.0130, 0.0200, 0.0320, 0.0238, 0.0320, 0.0204, 0.0132, 0.0166], [0.0320, 0.0238, 0.0490, 0.0172, 0.0487, 0.0164, 0.0320, 0.0204]] : [[0.0120, 0.0205, 0.0330, 0.0225, 0.0330, 0.0172, 0.0120, 0.0146], [0.0330, 0.0225, 0.0495, 0.0160, 0.0490, 0.0146, 0.0330, 0.0172]]) P(patch(F, [0, 2, 4, 6].map(i => [s * c[i], c[i + 1]]), 0.0010, 8, 3), 'hair'); else P(tube([[0.0135, 0.0175], [0.026, 0.0215], [0.038, 0.0215], [0.0475, 0.0165]].map(([x, y]) => [s * x, y, onto(F, x, y, 0.0004)]), she ? 0.0017 : 0.0024, 4, false, 4), 'hair');
      if (she && fine && !o.kid) P(new THREE.SphereGeometry(0.0034, 10, 8).translate(s * 0.0775, -0.040, -0.004), 0xd9b25a); /* 耳環 */
      if (o.glasses) { P(new THREE.TorusGeometry(0.0205, 0.0013, 6, D(28, 12)).scale(1, 0.86, 1).rotateY(s * 0.12).translate(s * 0.0325, -0.003, ez + 0.0245), 0x26201c); P(limb([s * 0.053, 0, ez + 0.022], [s * 0.081, 0.004, -0.01], 0.0013, 0.0013, 5), 0x26201c); if (s > 0) P(limb([-0.013, 0.001, ez + 0.026], [0.013, 0.001, ez + 0.026], 0.0012, 0.0012, 5), 0x26201c); }
    }
    if (!o.beard) { let lip = (y0, y1, half) => { const c = [[-half, y0], [half, y0], [half, y1], [-half, y1]], g = patch(F, c, 0.0007, D(14, 6), D(4, 2)); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), k = 1 - (x / half) ** 2, m = -0.0718, y = m + (a.getY(i) - m) * sqrt(max(0.02, k)) + 0.0036 * (x / 0.024) ** 2; a.setY(i, y); a.setZ(i, onto(F, x, y, 0.0006)); } g.computeVertexNormals(); return g; }; if (!she) { const put0 = lip; lip = (a, b, c) => { const g = put0(a, b, c), s = g.attributes.shade; for (let i = 0; i < s.count; i++) s.setX(i, 1.12); return g; }; } P(lip(-0.0612, -0.0708, 0.0215), 'lip'); P(lip(-0.0724, -0.0838, 0.0195), 'lip'); }

    /* 領子、釦子、口袋 */
    const wear = (g, c, part) => { const a = g.attributes.shade; if (!a) g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); put(g.translate(0, oy, 0), c, part || body); }, T = (x, y, z) => gap(1.3) ? min(top(x, y + oy, z), max(inner(abs(x), y, z), abs(x) - 0.115)) : top(x, y + oy, z), nape = (x, y, z) => min(T(x, y, z), rod(abs(x), y, z, [0, 1.40, -0.030], [0, 1.60, -0.016], she ? 0.054 : 0.062, she ? 0.049 : 0.057));
    if (fine && gap(1.3)) for (const s of [-1, 1]) for (const [a, b] of jacket === 'suit' ? [[1.05, hem]] : [[1.455, hem]]) wear(tube([...Array(15)].map((_, i) => { const y = lerp(a, b + 0.004, i / 14), x = gap(y) + 0.003; return [s * x, y, onto((X, Y, Z) => min(chest(abs(X), Y, Z), inner(abs(X), Y, Z)), x, y, 0.001)]; }), 0.0062, 7, false, 42), 'coat');
    const quads = (list, c, off) => { for (const s of [-1, 1]) for (const q of list) wear(patch(nape, [0, 2, 4, 6].map(i => [s * q[i], q[i + 1]]), off, D(8, 3), D(10, 3)), c); }, R = she ? 0.053 : 0.061, band = (r, c) => wear(lathe([[r + 0.004, 1.448], [r + 0.010, 1.452], [r + 0.004, 1.490], [r - 0.002, 1.494], [r - 0.004, 1.482]], D(28, 12)).translate(0, 0, -0.021), c), ring = (r, c) => wear(tube([...Array(D(16, 8))].map((_, i, a) => { const t = i / a.length * 6.2832; return [Math.sin(t) * r, 1.462 - 0.012 * Math.cos(t), -0.016 + Math.cos(t) * r * 0.94]; }), 0.0052, D(6, 4), true, D(40, 12)), c);
    if (jacket === 'suit') { band(R, o.inner); quads([[0.006, 1.470, 0.046, 1.486, 0.056, 1.448, 0.026, 1.428]], o.inner, 0.0085); wear(patch(nape, [[-0.013, 1.452], [0.013, 1.452], [0.010, 1.422], [-0.010, 1.422]], 0.014, D(6, 3), D(4, 2)), 'extra'); wear(patch(nape, [[-0.011, 1.424], [0.011, 1.424], [0.027, 1.100], [-0.027, 1.100]], 0.0095, D(6, 3), D(16, 5)), 'extra'); quads([[0.056, 1.466, 0.080, 1.478, 0.102, 1.404, 0.050, 1.404], [0.047, 1.390, 0.112, 1.400, 0.112, 1.345, 0.040, 1.345], [0.040, 1.345, 0.112, 1.345, 0.016, 1.095, 0.004, 1.095]], 'coat', 0.0075); }
    else if (jacket === 'open') { ring(she ? 0.058 : 0.066, o.inner || 'extra'); quads([[0.050, 1.474, 0.072, 1.488, 0.094, 1.420, 0.056, 1.406]], 'coat', 0.0105); }
    else if (jacket === 'hood') { put(once('hood' + !!fine, () => plain(hoodField, [-0.16, 1.27, -0.20], [0.16, 1.54, 0.12], D(0.0085, 0.020))).translate(0, oy, 0), 'coat', body); for (const s of [-1, 1]) wear(tube([[s * 0.030, 1.425, 0.082], [s * 0.034, 1.36, onto(T, 0.034, 1.36, 0.004)], [s * 0.036, 1.28, onto(T, 0.036, 1.28, 0.004)]], 0.0028, 5), 0xd9d6ce); if (!sit) wear(patch(T, [[-0.085, 1.055], [0.085, 1.055], [0.125, 0.925], [-0.125, 0.925]], 0.009, D(12, 4), D(6, 3)), 'coat'); }
    else if (!o.short) { const c = coat ? 'coat' : o.collar || 'top'; band(R, c); quads(coat ? [[0.010, 1.475, 0.066, 1.488, 0.098, 1.360, 0.016, 1.235]] : [[0.006, 1.472, 0.048, 1.488, 0.060, 1.446, 0.030, 1.424]], c, coat ? 0.010 : 0.0085); if (coat) wear(patch(nape, [[-0.030, 1.480], [0.030, 1.480], [0.012, 1.260], [-0.012, 1.260]], 0.0045, D(6, 2), D(10, 3)), o.scarf ? 'extra' : 0xd9d2c2); }
    else if (o.polo) { band(R, 'top'); quads([[0.006, 1.472, 0.048, 1.488, 0.060, 1.446, 0.030, 1.424]], 'top', 0.0085); } else ring(she ? 0.058 : 0.066, 'top');
    if (fine && (!o.short || o.polo) && jacket !== 'hood' && jacket !== 'open') for (let i = 0; i < (o.polo || jacket ? 2 : coat ? 4 : 5); i++) { const x = coat ? 0.030 : 0, y = coat ? 1.20 - i * 0.115 : jacket ? 1.075 - i * 0.10 : o.polo ? 1.405 - i * 0.05 : 1.385 - i * 0.090; wear(new THREE.CylinderGeometry(coat || jacket ? 0.0105 : 0.0048, coat || jacket ? 0.0105 : 0.0048, 0.004, 12).rotateX(Math.PI / 2).translate(x, y, onto(T, x, y, 0.002)), coat || jacket ? 0x1d1713 : 0xe8e2d0, body); }
    if (fine && !o.short && !over && !coat && !she) wear(patch(T, [[0.055, 1.300], [0.118, 1.300], [0.114, 1.222], [0.060, 1.222]], 0.0045, 6, 6), 'top'); if (fine && jacket && jacket !== 'hood') for (const s of [-1, 1]) wear(patch(T, [[s * 0.085, 0.985], [s * 0.152, 0.975], [s * 0.152, 0.945], [s * 0.085, 0.955]], 0.006, 6, 3), 'coat');
    if (fine && coat) for (const s of [-1, 1]) wear(patch(T, [[s * 0.075, 0.965], [s * 0.155, 0.985], [s * 0.153, 0.945], [s * 0.074, 0.925]], 0.006, 6, 3), 'coat');
    if (o.apron && !sit) { const f = (x, y, z) => min(T(x, y, z), low(x, y, z)); put(patch(f, [[-0.095, 1.31], [0.095, 1.31], [0.150, 0.96], [-0.150, 0.96]], 0.012, D(12, 5), D(14, 5)), 'extra', body); put(patch((x, y, z) => smin(f(x, y, z), egg(x, y - 0.75, z, 0.16, 0.26, 0.125), 0.06), [[-0.150, 0.96], [0.150, 0.96], [0.165, 0.56], [-0.165, 0.56]], 0.018, D(12, 5), D(12, 5)), 'extra', skirt); for (const s of [-1, 1]) wear(limb([s * 0.090, 1.31, onto(T, 0.09, 1.31, 0.006)], [s * 0.066, 1.462, 0.018], 0.006), 'extra'); wear(lathe([[0.166, 0.955], [0.172, 0.957], [0.172, 0.978], [0.166, 0.980]], 24).scale(1, 1, 0.70), 'extra'); }
    if (tucked) { put(once(tag + 'belt' + style + !!o.dress, () => sculpt(belt, [-0.21, 0.905 + oy, -0.17], [0.21, 0.972 + oy, 0.15], D(0.0062, 0.016), (x, y, z, a, b) => [b < -0.5 ? 0.6 : 1, body, 0, 0])), o.dress ? 'extra' : 0x2a2018, body); if (!o.dress && fine) wear(RB(0.036, 0.029, 0.006, 0.002).translate(0, 0.938, onto((x, y, z) => belt(x, y + oy, z), 0, 0.938, 0.001)), 0x8f8060); }
  }
  /* 圍巾與領巾：繞在脖子上的布，前面垂下來 */
  const drape = (x, y, z) => sin(atan2(x, z) * 5 + y * 70 + 2 * sin(x * 40)) * 0.0028 + sin(y * 150 + x * 60) * 0.0012;
  const scarfField = (x, y, z) => { const a = atan2(x, z + 0.012), r = sqrt(x * x + (z + 0.012) ** 2), q = y - 1.468 + 0.014 * z / 0.07 + 0.006 * sin(a * 2 + 1), ring = sqrt(((r - 0.074) / 0.75) ** 2 + (q / 1.25) ** 2) - 0.026 + drape(x, y, z) * 1.5; const tail = (cx, y1, y0, dz) => { const cz = 0.112 + 0.026 * smooth(1.44, 1.32, y) - 0.008 * smooth(1.2, 1.05, y) + dz; return max(sqrt(max(0, abs(x - cx - 0.05 * (1.45 - y) * (cx > 0 ? 1 : -1)) - 0.030) ** 2 + (z - cz + 0.003 * sin(x * 160 + y * 14)) ** 2) - 0.0085, y - y1, y0 - y); }; return smin(ring, min(tail(0.022, 1.46, 1.13, 0.006), tail(-0.016, 1.45, 1.20, -0.006)), 0.012); };
  const bandanaField = (x, y, z) => { const r = sqrt(x * x + (z + 0.012) ** 2), a = atan2(x, z), q = y - 1.462 + 0.02 * z / 0.07, ring = sqrt(((r - 0.069) / 0.7) ** 2 + (q / 1.1) ** 2) - 0.020 + drape(x, y, z) * 1.3, w = 0.078 * (y - 1.335) / 0.12, cz = 0.094 + 0.018 * smooth(1.45, 1.36, y) - x * x * 3.2 + 0.0035 * sin(x * 95 + y * 40); return smin(ring, max(abs(z - cz) - 0.0065, abs(x) - w, y - 1.462, 1.335 - y), 0.012); };
  /* 連帽衣的帽子：攤在背後，前面繞過脖子 */
  const hoodField = (x, y, z) => { const a = atan2(x, z + 0.016), r = sqrt(x * x + (z + 0.016) ** 2), b = 0.5 - 0.5 * Math.cos(a), q = y - 1.442 - 0.022 * b; return smin(sqrt(((r - 0.078 - 0.012 * b) / 0.95) ** 2 + (q / 1.25) ** 2) - 0.018 - 0.012 * b, egg(x, y - 1.392, z + 0.118, 0.098, 0.088, 0.036), 0.03) - 0.0012 * sin(a * 7 + y * 60); };
  const plain = (f, lo, hi, h) => sculpt(f, lo, hi, h, (x, y, z, a, b, c) => [clamp(0.45 + 0.55 * f(x + a * 0.012, y + b * 0.012, z + c * 0.012) / 0.012, 0.5, 1), 0, 0, 0]);
  const scarf = fine => once('scarf' + fine, () => plain(scarfField, [-0.13, 1.10, -0.13], [0.13, 1.53, 0.17], fine ? 0.0068 : 0.018)), bandana = fine => once('bandana' + fine, () => plain(bandanaField, [-0.11, 1.32, -0.12], [0.11, 1.50, 0.14], fine ? 0.0058 : 0.015));
  return { human, isShe, scarf, bandana, HEAD_Y, SIT_Y };
})();