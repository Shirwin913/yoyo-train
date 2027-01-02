/* 建築表面：磚、石、灰泥、木板、瓦、鐵件、鋪石，以及看得到室內的窗戶。只在寫實畫質使用 */
'use strict';

/* 每個零件可以標上一種表面。合併成一個模型後，著色器依標記決定畫法，不必拆成很多材質 */
const SK = { plaster: 1, brick: 2, stone: 3, wood: 4, tile: 5, iron: 6, flag: 7, sett: 8, lap: 9, board: 10, tactile: 11, match: 12, paint: 14, leaf: 15, road: 16, gravel: 17, rubble: 18, ashlar: 19, glass: 20, slate: 21 };
/* 這幾種沿著零件本身的長邊取樣；其他的沿著整棟建築取樣，相鄰的牆面才接得起來 */
const OWN_GRAIN = new Set([SK.wood, SK.iron, SK.paint, SK.leaf, SK.glass]);

/* 依顏色替零件標上表面。map 是 {顏色: 表面}，def 是沒列到的顏色 */
function skinOf(A, map, def) {
  
  return (g, c, ...at) => {
    if (g.userData.skin === undefined) { const k = map[c]; g.userData.skin = k === undefined ? def : k; }
    return A(g, c, ...at);
  };
}
const as = (k, g) => { g.userData.skin = k; return g; };

/* surf = (沿牆的公尺數, 高度的公尺數, 表面種類, 離地高度)；窗戶則是 (左右, 上下, 半寬, 半高 + 16 × 編號) */
let pieceNo = 0;
function bakeSkin(g, k) {
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count, p = g.attributes.position.array, n = g.attributes.normal.array, o = new Float32Array(count * 4), no = ++pieceNo;
  if (OWN_GRAIN.has(k)) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < count * 3; i++) { const v = p[i], e = i % 3; if (v < lo[e]) lo[e] = v; if (v > hi[e]) hi[e] = v; } const s = lo.map((v, i) => hi[i] - v);
    if (k === SK.glass) {
      const h = s[0] < s[2] ? 2 : 0, ch = (lo[h] + hi[h]) / 2, cy = (lo[1] + hi[1]) / 2, half = s[h] / 2, tall = s[1] / 2 + 16 * (no % 900), flat = s[h] < 0.2;
      for (let i = 0, a = 0, q = 0; i < count; i++, a += 3, q += 4) { o[q] = p[a + h] - ch; o[q + 1] = p[a + 1] - cy; o[q + 2] = flat || Math.abs(n[a + 2 - h]) > 0.5 ? half : 0; o[q + 3] = tall; }
    } else {
      const l = s.indexOf(Math.max(...s)), a = (l + 1) % 3, b = (l + 2) % 3, shift = (no * 0.618) % 1;
      for (let i = 0, v = 0, q = 0; i < count; i++, v += 3, q += 4) { o[q] = p[v + a] + p[v + b] + shift * 3; o[q + 1] = p[v + l] + shift * 7; o[q + 2] = k; o[q + 3] = 9; }
    }
  } else {
    const round = g.type === 'CylinderGeometry' && g.parameters.radialSegments >= 8 && g.attributes.uv, uv = round && round.array;
    const girth = round ? Math.PI * (g.parameters.radiusTop + g.parameters.radiusBottom) : 0;
    for (let i = 0, v = 0, q = 0; i < count; i++, v += 3, q += 4) {
      const x = p[v], y = p[v + 1], z = p[v + 2], nx = n[v], nz = n[v + 2], f = Math.sqrt(nx * nx + nz * nz); o[q + 2] = k;
      if (f < 0.5) { o[q] = x; o[q + 1] = z; o[q + 3] = 9; continue; } o[q + 3] = y;
      if (round) { o[q] = uv[i * 2] * girth; o[q + 1] = y; } else { o[q] = (x * nz - z * nx) / f; o[q + 1] = y / f; }
    }
  }
  g.setAttribute('surf', new THREE.BufferAttribute(o, 4));
}

/* 六層貼圖：0 灰泥 1 磚 2 砌石 3 木紋 4 石板 5 小方石。R 高低、G 深淺、B 細顆粒、A 接縫 */
const SKIN_TEX = (() => {
  const S = 512, data = new Uint8Array(S * S * 4 * 6), rnd = mulberry32(7741);
  const wide = tileNoise(S, 6, 5, 811), mid = tileNoise(S, 28, 4, 457), fine = tileNoise(S, 96, 2, 139);
  const at = (n, x, y) => n[((y % S + S) % S) * S + (x % S + S) % S];
  const put = (l, x, y, r, g, b, a) => { const i = (l * S * S + y * S + x) * 4; data[i] = clamp(r, 0, 1) * 255; data[i + 1] = clamp(g, 0, 1) * 255; data[i + 2] = clamp(b, 0, 1) * 255; data[i + 3] = clamp(a, 0, 1) * 255; };
  /* 一排排長短不一的石塊；回傳每一排的高度與切點（公尺），整張貼圖寬 size 公尺 */
  const courses = (heights, lo, hi, size) => { let y = 0; return heights.map(h => { const cut = []; let x = rnd() * lo; while (x < size - lo * 0.6) { cut.push(x); x += lo + rnd() * (hi - lo); } const r = { y, h, cut, tone: cut.map(() => rnd()) }; y += h; return r; }); };
  const block = (rows, size, X, Y) => {
    const r = rows.find(q => Y < q.y + q.h) || rows[rows.length - 1], n = r.cut.length;
    let i = n - 1; for (let k = 0; k < n; k++) if (X >= r.cut[k]) i = k;
    if (X < r.cut[0]) i = n - 1;
    const x0 = r.cut[i] - (X < r.cut[0] ? size : 0), x1 = (i === n - 1 ? r.cut[0] + size : r.cut[i + 1]) - (X < r.cut[0] ? size : 0);
    return [Math.min(X - x0, x1 - X, Y - r.y, r.y + r.h - Y), r.tone[i]];
  };
  const ash = courses([0.34, 0.26, 0.32, 0.28], 0.38, 0.78, 2.4).concat([]), ash2 = courses([0.3, 0.34, 0.27, 0.29], 0.38, 0.78, 2.4).map(r => ({ ...r, y: r.y + 1.2 }));
  const wall = ash.concat(ash2), flags = courses([0.45, 0.6, 0.4, 0.55, 0.4], 0.5, 0.95, 2.4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const w = at(wide, x, y), m = at(mid, x, y), f = at(fine, x, y);
    /* 灰泥：抹刀的起伏與細裂紋 */
    const crack = 1 - smooth(0, 0.011, Math.abs(at(wide, x + 131, y + 57) + 0.13 * (m - 0.5) - 0.5));
    put(0, x, y, 0.5 + 0.7 * (m - 0.5) + 0.35 * (f - 0.5) - 0.25 * crack, w, f, crack * smooth(0.5, 0.62, at(wide, x + 300, y + 211)));
    /* 磚：四塊一排、八排，交錯半塊 */
    { const row = y >> 6, lx = (x + (row & 1) * 64) & 127, ly = y & 63;
      const d = Math.min(Math.min(lx, 127 - lx) * 1.76, Math.min(ly, 63 - ly) * 1.17) - 5 + 5 * (m - 0.5) + 3 * (f - 0.5);
      put(1, x, y, 0.8 * smooth(-1, 6, d) + 0.35 * (m - 0.5) + 0.25 * (f - 0.5) + 0.1, m, f, 1 - smooth(-0.8, 1.6, d)); }
    /* 砌石與石板 */
    for (const [l, rows, joint] of [[2, wall, 0.010], [4, flags, 0.006]]) {
      const [e, tone] = block(rows, 2.4, x / S * 2.4, y / S * 2.4), d = e - joint + 0.012 * (m - 0.5);
      put(l, x, y, (l === 2 ? 0.7 : 0.8) * smooth(-0.004, l === 2 ? 0.035 : 0.014, d) + (l === 2 ? 0.55 : 0.2) * (m - 0.5) + 0.15 * (f - 0.5) + 0.12, tone, 0.5 * f + 0.5 * m, 1 - smooth(-0.004, 0.005, d));
    }
    /* 木紋：y 是木頭的長邊 */
    { const bend = at(wide, x, y >> 2) * 46 + at(mid, x >> 2, y >> 3) * 9, ring = 0.5 + 0.5 * Math.sin((x + bend) * Math.PI * 2 / 32);
      const fibre = at(fine, x * 2, y >> 4) * 0.6 + at(mid, x * 3, y >> 3) * 0.4, split = smooth(0.70, 0.80, at(mid, x * 2 + 71, y >> 4));
      put(3, x, y, 0.35 + 0.35 * ring + 0.5 * (fibre - 0.5) - 0.5 * split, 0.5 * ring + 0.5 * fibre, fibre, split); }
    /* 小方石：八塊一排、十排，表面微凸 */
    { const row = Math.floor(y * 10 / S), lx = (x + (row & 1) * 32) & 63, ly = y - row * S / 10, H = S / 10;
      const ex = Math.min(lx, 63 - lx) * 1.87, ey = Math.min(ly, H - ly) * 1.95, d = Math.min(ex, ey) - 4 + 5 * (m - 0.5);
      put(5, x, y, 0.75 * Math.sqrt(smooth(-1, 34, d)) + 0.22 * (m - 0.5) + 0.1 * (f - 0.5), m, f, 1 - smooth(-1, 5, d)); }
  }
  const t = new THREE.DataTexture2DArray(data, S, S, 6);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
})();

const SKIN_HQ = `
int kind = int(vSurf.z + 0.5);
vec2 sp = vSurf.xy; float high = vSurf.w;
vec2 gx = dFdx(sp), gy = dFdy(sp);
float foot = max(length(gx), length(gy));
float blot = (texture2D(tpTex, sp * 0.061 + 0.13).g - 0.64) * 2.6;
float spot = (texture2D(tpTex, sp * 0.37).g - 0.64) * 2.6;
float streak = texture2D(tpTex, vec2(sp.x * 0.83, sp.y * 0.045)).g;
float tpV = 0.0, gloss = 0.9, steel = 0.0, wall = 0.0, pool = 0.0, still = 0.0;
Photo f; vec2 pn = vec2(0.0); /* 照片和它的法線 */
if (vTone.w > 0.5) { /* 同一款房子，牆、屋瓦、門窗板各有自己的顏色 */
  float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
  if (kind == 1 && lum > 0.3) diffuseColor.rgb = WALL_TONE[int(vTone.x * 9.99)] * min(lum / 0.62, 1.12);
  else if (kind == 5) diffuseColor.rgb = ROOF_TONE[int(vTone.y * 7.99)] * clamp(lum / 0.085, 0.72, 1.35);
  else if (kind == 2) diffuseColor.rgb *= mix(vec3(0.86, 0.80, 0.84), vec3(1.22, 1.16, 1.02), vTone.x);
  else if (kind == 10) diffuseColor.rgb = vTone.x < 0.5 ? diffuseColor.rgb : BOARD_TONE[int((vTone.x - 0.5) * 7.99)];
  else if (kind == 14 && lum < 0.24 && lum > 0.012) diffuseColor.rgb = PAINT_TONE[int(vTone.z * 7.99)] * clamp(lum / 0.07, 0.75, 1.3);
}
if (kind == 0) {
  ${WALL_HQ}
  tpV = v * 0.035; gloss = 0.88;
} else if (kind == 1) { /* 灰泥 */
  vec4 t = SKIN(sp / 1.9, 0.0, 1.0 / 1.9);
  diffuseColor.rgb *= (0.90 + 0.17 * blot + 0.10 * spot) * (0.9 + 0.2 * t.r) * (1.0 - 0.42 * t.a);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.05, 0.99, 0.88), clamp(blot, 0.0, 1.0));
  f = ONWALL(P_PLASTER, 0.43); diffuseColor.rgb = photoTint(f, P_PLASTER, diffuseColor.rgb, 0.0) * (0.86 + 0.28 * f.h); pn = f.n * 1.1;
  tpV = t.r * 0.0025; wall = 1.0;
  float mend = smoothstep(0.02, 0.05, texture2D(tpTex, sp * vec2(0.043, 0.071) + vTone.xy * 7.0).g - 0.735);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.90, 0.92, 0.93), mend); /* 後來補的灰泥，顏色略冷 */
  if (vTone.w > 0.5) {
    float hollow = 0.55 * blot + 0.30 * spot + 0.16 * (t.b - 0.5) + 0.24 * smoothstep(1.9, 0.2, high) - mix(0.60, 0.25, vTone.y);
    float bare = smoothstep(0.0, 0.018 + foot * 0.4, hollow), lip = smoothstep(-0.035, 0.0, hollow) * (1.0 - bare);
    vec4 b = textureGrad(skinTex, vec3(sp / vec2(0.9, 0.6), 1.0), gx / vec2(0.9, 0.6), gy / vec2(0.9, 0.6));
    vec3 under = mix(vec3(0.235, 0.112, 0.075) * (0.62 + 0.75 * b.g), vec3(0.33, 0.30, 0.25), b.a * 0.85);
    diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 + 0.10 * lip), under, bare);
    tpV += bare * (b.r * 0.009 - 0.016);
  }
} else if (kind == 2) { /* 磚 */
  f = ONWALL(P_BRICK, 0.3175); pn = f.n * 1.2;
  vec3 brick = photoTint(f, P_BRICK, mix(vec3(lumOf(diffuseColor.rgb)), diffuseColor.rgb, 0.62) * (0.82 + 0.12 * blot), 0.14) * (0.80 + 0.34 * f.h);
  brick *= 1.0 - 0.30 * smoothstep(0.10, 0.60, blot + 0.4 * spot); /* 煤煙燻黑的一片片 */
  diffuseColor.rgb = brick;
  float salt = smoothstep(0.30, 0.75, -blot + 0.5 * spot + 0.35 * (f.h - 0.5)); /* 返鹼的白霜 */
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.46, 0.41), salt * 0.30);
  wall = 1.0;
} else if (kind == 3) { /* 砌石 */
  f = ONWALL(P_ASHLAR, 0.46); pn = f.n * 1.3;
  diffuseColor.rgb = photoTint(f, P_ASHLAR, diffuseColor.rgb * 0.86 * (0.92 + 0.15 * blot), 0.25) * (0.74 + 0.50 * f.h);
  wall = 1.0;
} else if (kind == 4) { /* 木頭 */
  vec4 t = textureGrad(skinTex, vec3(sp / vec2(0.42, 1.9), 3.0), gx / vec2(0.42, 1.9), gy / vec2(0.42, 1.9));
  f = ONPLANK(floor(sp.x / 0.24), fract(sp.x / 0.24), sp.y, gx.x / 0.24, gy.x / 0.24, gx.y, gy.y); pn = f.n * 0.9;
  diffuseColor.rgb = photoTint(f, P_PLANK, diffuseColor.rgb, 0.15) * (0.80 + 0.28 * t.g) * (0.95 + 0.14 * blot) * (1.0 - 0.30 * t.a);
  tpV = t.r * 0.0022; gloss = 0.78;
} else if (kind == 5) { /* 屋瓦：瓦片本身是立體的，這裡只加石質紋理、苔與水痕 */
  vec4 t = SKIN(sp / 1.3, 0.0, 1.0 / 1.3);
  float moss = smoothstep(0.28, 0.85, blot + 0.55 * spot + 0.3 * (t.b - 0.5));
  f = ONWALL(P_RUBBLE, 0.83); diffuseColor.rgb = mix(vec3(lumOf(diffuseColor.rgb)), diffuseColor.rgb, 0.80) * mix(vec3(1.0), f.c / PHOTO_AVG[P_RUBBLE], 0.42); pn = f.n * 0.5;
  diffuseColor.rgb *= (0.78 + 0.42 * t.r) * (0.95 + 0.17 * spot);
  diffuseColor.rgb *= 1.0 - 0.24 * smoothstep(0.62, 0.80, streak);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.118, 0.045) * (0.6 + 0.8 * t.b), moss * 0.55);
  float lichen = smoothstep(0.655, 0.70, SKIN(sp / 0.83 + 0.37, 0.0, 1.0 / 0.83).b) * smoothstep(-0.5, 0.4, spot) * (1.0 - smoothstep(0.02, 0.08, foot));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.36, 0.35, 0.29), vec3(0.42, 0.27, 0.07), step(0.5, vTone.z)), lichen * 0.55);
  tpV = t.r * 0.007; gloss = 0.82;
} else if (kind == 6) { /* 上漆的鐵件 */
  vec4 t = SKIN(sp / 0.7, 0.0, 1.0 / 0.7);
  float rust = smoothstep(0.62, 1.05, blot * 0.7 + spot * 0.7 + t.b * 0.5);
  diffuseColor.rgb *= 0.92 + 0.12 * spot;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.135, 0.052, 0.022) * (0.6 + 0.8 * t.b), rust * 0.62);
  tpV = t.r * 0.0014 + rust * 0.0010; gloss = mix(0.42, 0.9, rust); steel = 0.25 * (1.0 - rust);
} else if (kind == 7) { /* 石板鋪面 */
  vec4 t = SKIN(sp / 2.4, 4.0, 1.0 / 2.4);
  f = ONWALL(P_ASPHALT, 0.61); Photo grime = ONWALL(P_PLASTER, 0.19); pn = f.n * 0.55;
  diffuseColor.rgb *= (0.74 + 0.36 * t.g) * (0.94 + 0.14 * blot) * mix(vec3(1.0), f.c / PHOTO_AVG[P_ASPHALT], 0.65) * mix(vec3(1.0), grime.c / PHOTO_AVG[P_PLASTER], 0.8) * (0.9 + 0.2 * grime.h);
  diffuseColor.rgb *= mix(vec3(0.97, 0.99, 1.02), vec3(1.05, 0.99, 0.89), t.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.068, 0.052), t.a * 0.82);
  float soil = smoothstep(-0.10, 0.75, blot + 0.45 * spot);
  diffuseColor.rgb *= mix(vec3(1.04), vec3(0.70, 0.67, 0.61), soil * 0.75);
  float gum = step(0.90, cellHash(floor(sp / 0.31) + 11.0)) * (1.0 - smoothstep(0.022, 0.034, length(fract(sp / 0.31) - 0.5) * 0.31));
  diffuseColor.rgb *= 1.0 - 0.32 * gum * (1.0 - smoothstep(0.008, 0.03, foot));
  tpV = t.r * 0.0062; gloss = 0.84 - 0.1 * t.g;
} else if (kind == 8) { /* 小方石路面 */
  f = ONWALL(P_SETT, 0.66); pn = f.n * 1.5;
  diffuseColor.rgb = photoTint(f, P_SETT, diffuseColor.rgb * 0.95 * (0.93 + 0.17 * blot), 0.25) * (0.66 + 0.62 * f.h);
  gloss = 0.80;
} else if (kind == 9 || kind == 10 || kind == 12) { /* 橫板、直板、企口天花板 */
  float pitch = kind == 9 ? 0.17 : kind == 10 ? 0.20 : 0.11;
  vec2 q = kind == 9 || kind == 12 ? sp.yx : sp;
  float a = q.x / pitch, id = floor(a), e = a - id, seen = 1.0 - smoothstep(0.03, 0.09, foot);
  bool up = kind == 10; float along = up ? sp.y : sp.x;
  f = ONPLANK(id, e, along, (up ? gx.x : gx.y) / pitch, (up ? gy.x : gy.y) / pitch, up ? gx.y : gx.x, up ? gy.y : gy.x); pn = (up ? f.n : f.n.yx) * 0.9;
  float gap = 1.0 - smoothstep(0.0, 0.035 + foot / pitch * 0.6, min(e, 1.0 - e));
  float under = kind == 9 ? smoothstep(0.80, 1.0, e) : 0.0; /* 上一塊板子壓著的陰影 */
  diffuseColor.rgb *= mix(1.0, 0.86 + 0.28 * cellHash(vec2(id, 3.0)), seen) * (0.95 + 0.12 * blot); diffuseColor.rgb = photoTint(f, P_PLANK, diffuseColor.rgb, 0.10);
  diffuseColor.rgb *= 1.0 - seen * max(gap * 0.62, under * 0.45);
  float close = 1.0 - smoothstep(0.0025, 0.010, foot); /* 遠看時一個像素就跨過板縫，不能再算高低 */
  tpV = -gap * 0.007 * close + (kind == 9 ? (1.0 - e) * 0.018 * close : 0.0);
  gloss = 0.74; wall = kind == 12 ? 0.0 : 1.0;
} else if (kind == 11) { /* 月台警示磚：一顆顆的圓點 */
  vec2 d = fract(sp / 0.0667) - 0.5; float seen = 1.0 - smoothstep(0.012, 0.04, foot);
  float dome = 1.0 - smoothstep(0.17, 0.33, length(d));
  vec2 j = abs(fract(sp / 0.4) - 0.5); float joint = smoothstep(0.485, 0.497, max(j.x, j.y)) * seen;
  float worn = smoothstep(0.15, 0.9, spot + 0.5 * blot);
  diffuseColor.rgb *= (0.86 + 0.10 * spot) * mix(1.0, 0.86 + 0.24 * dome, seen);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.18, 0.135), max(joint * 0.8, worn * 0.42));
  tpV = dome * 0.0045 * seen; gloss = 0.72;
} else if (kind == 16) { /* 柏油：粗細不一的石粒、裂縫、補過的方塊 */
  vec4 t = SKIN(sp / 1.7, 0.0, 1.0 / 1.7); vec4 c = SKIN(sp / 6.3 + 0.2, 0.0, 1.0 / 6.3);
  float grit = textureGrad(skinTex, vec3(sp / 0.42, 0.0), gx / 0.42, gy / 0.42).b, seen = 1.0 - smoothstep(0.02, 0.09, foot);
  vec2 q = sp / vec2(3.1, 1.9), id = floor(q), e = abs(fract(q) - 0.5); float mend = step(0.965, cellHash(id + 5.0)) * step(max(e.x, e.y), 0.40);
  float seam = mend * smoothstep(0.375, 0.392, max(e.x, e.y));
  f = ONWALL(P_ASPHALT, 0.42); Photo worn = ONWALL(P_ASPHALT, 0.083); pn = f.n * 1.1;
  diffuseColor.rgb *= mix(vec3(1.0), f.c / PHOTO_AVG[P_ASPHALT], 0.75) * mix(1.0, lumOf(worn.c) / lumOf(PHOTO_AVG[P_ASPHALT]), 0.20) * (0.82 + 0.36 * f.h);
  diffuseColor.rgb *= (0.92 + 0.13 * blot + 0.07 * spot) * (0.78 + 0.40 * grit) * mix(1.0, 0.84, mend) * (1.0 - 0.35 * max(seam, c.a * seen));
  diffuseColor.rgb *= 1.0 - 0.26 * smoothstep(0.15, 0.75, blot + 0.5 * spot);
  diffuseColor.rgb += 0.055 * smoothstep(0.66, 0.85, grit) * seen;
  tpV = grit * 0.0036 - c.a * 0.004; gloss = 0.86 - 0.14 * mend;
} else if (kind == 17) { /* 碎石路 */
  f = ONWALL(P_SAND, 0.52); Photo big = ONWALL(P_RUBBLE, 0.37); pn = f.n * 1.2 + big.n * 0.5;
  diffuseColor.rgb = photoTint(f, P_SAND, diffuseColor.rgb, 0.1) * mix(1.0, lumOf(big.c) / lumOf(PHOTO_AVG[P_RUBBLE]), 0.45) * (0.86 + 0.22 * blot) * (0.75 + 0.5 * f.h);
  gloss = 0.94;
} else if (kind == 18) { /* 鋪滿碎石塊的地面：每一塊深淺不同，石縫是暗的；遠看合成一片灰 */
  vec2 q = sp / 0.058, id = floor(q), f = fract(q), lean = vec2(0.0); float d1 = 9.0, d2 = 9.0, tone = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); float a = cellHash(id + g), b = cellHash(id + g + 17.3); vec2 r = g + 0.05 + 0.9 * vec2(a, b) - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; tone = fract(a * 7.0 + b); lean = r * (vec2(b, a) * 2.0 - 1.0); } else if (d < d2) d2 = d; }
  float top = smoothstep(-0.05, 0.22, sqrt(d2) - sqrt(d1)), seen = 1.0 - smoothstep(0.006, 0.026, foot), grit = SKIN(sp / 0.9, 0.0, 1.0 / 0.9).b, heap = SKIN(sp.yx / 3.7, 0.0, 1.0 / 3.7).b;
  diffuseColor.rgb *= (0.62 + 0.30 * blot + 0.42 * heap) * mix(0.42 + 0.72 * grit, (0.45 + 0.55 * top) * (0.52 + 0.70 * tone + 1.1 * (lean.x + lean.y)), seen);
  tpV = (top * 0.010 + (lean.x + lean.y) * 0.022) * seen + heap * 0.012; gloss = 0.93;
} else if (kind == 19) { /* 大塊方石砌的城牆：每塊深淺不同，有補過的地方、雨水沖出的黑痕和牆腳的青苔。離得遠也看得出一塊塊石頭 */
  float row = floor(sp.y / 0.45), len = 0.70 + 0.74 * cellHash(vec2(row, 5.0)), u = sp.x / len + 3.7 * cellHash(vec2(row, 9.0)); vec2 id = vec2(floor(u), row), q = vec2(fract(u) * len, sp.y - row * 0.45);
  float h1 = cellHash(id), h2 = cellHash(id + 41.0), edge = min(min(q.x, len - q.x), min(q.y, 0.45 - q.y)), seen = 1.0 - smoothstep(0.16, 0.60, foot), near = 1.0 - smoothstep(0.03, 0.15, foot);
  float joint = (1.0 - smoothstep(0.006, 0.026 + foot * 0.8, edge + 0.010 * spot)) * near; vec4 t = SKIN(sp / 1.9, 0.0, 1.0 / 1.9);
  float big = (BLOB(sp * 0.0127 + 0.41, 0.0127) - 0.64) * 2.6, run = textureGrad(tpTex, vec2(sp.x * 0.17 + 0.2, sp.y * 0.0105), gx * vec2(0.17, 0.0105), gy * vec2(0.17, 0.0105)).g, thin = textureGrad(tpTex, vec2(sp.x * 0.61, sp.y * 0.024), gx * vec2(0.61, 0.024), gy * vec2(0.61, 0.024)).g;
  f = ONWALL(P_ROCK, 0.37); pn = f.n * 0.9 * near;
  vec3 c = diffuseColor.rgb * (0.80 + 0.34 * t.r) * mix(1.0, 0.80 + 0.40 * h1, seen) * mix(1.0, lumOf(f.c) / lumOf(PHOTO_AVG[P_ROCK]), 0.75);
  c *= mix(vec3(1.0), mix(vec3(0.94, 0.98, 1.03), vec3(1.08, 0.99, 0.87), h2), seen) * mix(vec3(1.0), vec3(0.72, 0.69, 0.67), seen * step(0.95, h2));
  c *= mix(vec3(0.70, 0.71, 0.72), vec3(1.10, 1.06, 0.99), smoothstep(-0.75, 0.70, big + 0.55 * blot)); /* 大片大片的深淺：受潮發黑和曬得發白的地方 */
  c *= 1.0 - 0.42 * smoothstep(0.63, 0.80, run) - 0.24 * smoothstep(0.62, 0.80, thin);
  c = mix(c, c * vec3(1.04, 0.90, 0.64), smoothstep(0.25, 0.85, spot * 0.6 + blot * 0.7) * 0.45); /* 地衣 */
  float low = smoothstep(2.5, -15.0, high + 5.0 * blot); c *= mix(vec3(1.0), vec3(0.62, 0.66, 0.54), low); c *= 1.0 - 0.46 * joint;
  diffuseColor.rgb = c; tpV = ((1.0 - joint) * 0.013 + h1 * 0.012) * near + t.r * 0.008; wall = 1.0;
} else if (kind == 21) { /* 石板瓦：一片壓一片，下緣有影子；雨水帶下一道道淺痕 */
  float row = floor(sp.y / 0.27), u = sp.x / 0.31 + 0.5 * mod(row, 2.0) + 0.16 * cellHash(vec2(row, 3.0)), fu = fract(u), fy = sp.y / 0.27 - row; vec2 id = vec2(floor(u), row);
  float h1 = cellHash(id), h2 = cellHash(id + 23.0), seen = 1.0 - smoothstep(0.10, 0.36, foot), near = 1.0 - smoothstep(0.03, 0.13, foot), gap = 1.0 - smoothstep(0.0, 0.05 + foot, min(fu, 1.0 - fu)); vec4 t = SKIN(sp / 1.3, 0.0, 1.0 / 1.3);
  float big = (BLOB(sp * 0.021 + 0.17, 0.021) - 0.64) * 2.6, run = textureGrad(tpTex, vec2(sp.x * 0.31, sp.y * 0.017), gx * vec2(0.31, 0.017), gy * vec2(0.31, 0.017)).g;
  vec3 c = diffuseColor.rgb * mix(1.0, 0.62 + 0.72 * h1, seen) * mix(vec3(1.0), mix(vec3(0.90, 1.0, 1.12), vec3(1.14, 1.0, 0.90), h2), seen) * (0.94 + 0.16 * big + 0.12 * blot) * (0.84 + 0.32 * t.r);
  f = photoAt(P_SLATE, vec2(sp.x * 0.128, (75.0 + (26.0 - mod(sp.y / 0.27, 26.0)) * 35.24) / 1024.0), vec2(gx.x * 0.128, -gx.y * 0.1275), vec2(gy.x * 0.128, -gy.y * 0.1275)); pn = f.n * 1.2; c = mix(c, photoTint(f, P_SLATE, diffuseColor.rgb * (0.94 + 0.16 * big + 0.12 * blot), 0.35) * (0.75 + 0.5 * f.h), near); c *= 1.0 + 0.34 * smoothstep(0.66, 0.82, run) - 0.24 * smoothstep(0.62, 0.50, run);
  c = mix(c, vec3(0.13, 0.135, 0.062) * (0.6 + 0.8 * t.b), 0.6 * smoothstep(0.42, 0.95, blot + 0.5 * spot + 0.3 * (t.b - 0.5)));
  diffuseColor.rgb = c; tpV = ((1.0 - fy) * 0.017 + h1 * 0.007 - gap * 0.008) * near + t.r * 0.003; gloss = 0.66 + 0.18 * h2;
} else if (kind == 15) {
  diffuseColor.rgb *= 0.9 + 0.2 * spot; gloss = 0.7;
} else { /* 上漆的木作：窗框、門框 */
  vec4 t = textureGrad(skinTex, vec3(sp / vec2(0.42, 1.9), 3.0), gx / vec2(0.42, 1.9), gy / vec2(0.42, 1.9));
  f = ONPLANK(floor(sp.x / 0.3), fract(sp.x / 0.3), sp.y, gx.x / 0.3, gy.x / 0.3, gx.y, gy.y); pn = f.n * 0.35;
  diffuseColor.rgb *= (0.88 + 0.16 * t.g) * (0.95 + 0.08 * blot) * mix(1.0, lumOf(f.c) / lumOf(PHOTO_AVG[P_PLANK]), 0.25);
  float chip = smoothstep(0.50, 0.60, spot * 0.8 + 0.55 * (t.b - 0.5) + 0.3 * blot); /* 曬久了起皮的漆 */
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.235, 0.190, 0.140) * (0.6 + 0.7 * t.g), chip * 0.7);
  tpV = t.r * 0.0012 - chip * 0.0010; gloss = mix(0.52, 0.88, chip);
}
if (kind > 0) {
  /* 牆腳返潮與雨水往下流的痕跡 */
  float damp = kind == 19 ? 0.0 : wall * (1.0 - smoothstep(0.15, 1.5, high - 0.5 * blot));
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.60, 0.59, 0.47), damp * 0.62);
  float drip = texture2D(tpTex, vec2(sp.x * 2.7 + 0.31, sp.y * 0.085)).g;
  diffuseColor.rgb *= 1.0 - wall * (0.20 * smoothstep(0.62, 0.80, streak) + 0.10 * smoothstep(0.66, 0.82, drip));
  if (vTone.w > 0.5) { /* 屋簷下的陰影與積塵，雨水從簷口沖出一道道深淺。遠看時細邊的高度會被推算到很離譜，below 要先設下限，不然 exp 會溢位變成白點 */
    float below = vTone.w - high; float soot = wall * step(0.0, below) * exp(-max(below, 0.0) * 1.7);
    diffuseColor.rgb *= 1.0 - soot * (0.30 + 0.35 * smoothstep(0.58, 0.76, drip));
  }
  /* 線腳、窗台朝上的面積了灰塵和青苔 */
  float ledge = kind == 1 || kind == 3 || kind == 19 ? smoothstep(0.55, 0.92, vTpN.y) * step(high, 8.9) : 0.0;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.58, 0.57, 0.47), ledge * clamp(0.62 + 0.9 * spot, 0.0, 1.0));
  float flat_ = smoothstep(0.35, 0.9, vTpN.y) * rainWet;
  diffuseColor.rgb *= 1.0 - 0.36 * max(flat_, rainWet * wall * 0.45);
  gloss = mix(gloss, 0.16 + 0.28 * clamp(0.5 - 0.6 * spot, 0.0, 1.0), flat_ * 0.85);
  if (flat_ > 0.05 && (kind == 16 || kind == 7 || kind == 8 || kind == 11)) {
    float hollow = 0.75 * blot + 0.35 * spot; pool = smoothstep(0.34, 0.52, hollow + 0.55 * flat_) * smoothstep(0.92, 0.99, vTpN.y); still = pool;
    gloss = mix(gloss, 0.03, pool); tpV *= 1.0 - pool; diffuseColor.rgb *= 1.0 - 0.42 * pool; pool = max(pool, 0.45 * flat_);
  }
}
`;

const toneList = (name, a) => { const v = a.map(h => { const c = new THREE.Color(h).convertSRGBToLinear(); return 'vec3(' + [c.r, c.g, c.b].map(x => x.toFixed(4)).join(',') + ')'; }); return 'const vec3 ' + name + '[' + a.length + '] = vec3[' + a.length + '](' + v.join(',') + ');\n'; };
const HOUSE_TONES = toneList('WALL_TONE', [0xdccfb4, 0xd9b98a, 0xcfa58c, 0xbfc5b0, 0xc3c8c6, 0xe0dccf, 0xd3a878, 0xc9b9a0, 0xd8c48f, 0xc4aaa6])
  + toneList('ROOF_TONE', [0x8c4a34, 0x7a3b30, 0x4e5660, 0x6a4a3a, 0x9c5a38, 0x565048, 0x5a4440, 0x47524c])
  + toneList('BOARD_TONE', [0xb98a3c, 0xd2ccbc, 0x6d7f74, 0x9c342b]) + toneList('PAINT_TONE', [0x2f4f3f, 0x7a2e22, 0x31506e, 0x6b4f3a, 0x55662f, 0x4a3a58, 0x8a5a24, 0x2f5a5e]);
vcMat.onBeforeCompile = sh => {
  sh.uniforms.tpTex = { value: OBJ_TEX }; sh.uniforms.tpS = { value: 0.5 };
  sh.uniforms.skinTex = { value: SKIN_TEX }; PHOTO.bind(sh); sh.uniforms.rainWet = wetSteel; sh.uniforms.mirror = MIRROR; sh.uniforms.mirrorSun = MIRROR_SUN;
  sh.vertexShader = 'attribute vec4 surf;attribute float house;attribute vec2 lot;varying vec4 vTone;varying vec4 vSurf;varying vec3 vTpP;varying vec3 vTpN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vSurf = surf; vTone = vec4(0.0);
    vec2 lotAt = lot;
    #ifdef USE_INSTANCING
      lotAt = instanceMatrix[3].xz;
    #endif
      if (house > 0.5) { vec2 at = floor(lotAt * 4.0) * 0.25; vTone = vec4(fract(sin(vec3(dot(at, vec2(12.99, 78.23)), dot(at, vec2(39.35, 11.14)), dot(at, vec2(73.16, 52.24)))) * 4375.85), house); } /* house 是屋簷的高度 */
    vec4 tpW = vec4(transformed, 1.0); vec3 tpN = objectNormal;
    #ifdef USE_INSTANCING
      tpW.xyz *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    #endif
    vTpP = (modelMatrix * tpW).xyz; vTpN = normalize(mat3(modelMatrix) * tpN);`);
  sh.fragmentShader = `uniform sampler2D tpTex; uniform float tpS, rainWet; uniform highp sampler2DArray skinTex;
    varying vec4 vTone; varying vec4 vSurf; varying vec3 vTpP; varying vec3 vTpN;
    ${HOUSE_TONES}${MIRROR_GLSL}
    float cellHash(vec2 c) { vec3 p = fract(vec3(c.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    #define SKIN(uv, layer, k) textureGrad(skinTex, vec3(uv, layer), gx * (k), gy * (k))
    #define BLOB(uv, k) textureGrad(tpTex, uv, gx * (k), gy * (k)).g
    ${PHOTO.GLSL}
    /* 照片的上方朝牆的上方；k 是一公尺占幾張 */
    #define ONWALL(layer, k) photoAt(layer, vec2(sp.x, -sp.y) * (k), vec2(gx.x, -gx.y) * (k), vec2(gy.x, -gy.y) * (k))
    /* 一塊木板：id 第幾塊、e 板子的哪一邊（0 到 1）、along 沿著木紋的公尺數，後面是它們的變化量。照片裡有九塊 */
    Photo onPlank(float id, float e, float along, vec2 dx, vec2 dy) { float no = floor(cellHash(vec2(id, 7.0)) * 9.0); return photoAt(P_PLANK, vec2((66.0 + 113.8 * no + 106.0 * clamp(e, 0.0, 1.0)) / 1024.0, along * 0.47 + cellHash(vec2(id, 19.0)) * 5.0), vec2(dx.x * 0.1035, dx.y * 0.47), vec2(dy.x * 0.1035, dy.y * 0.47)); }
    #define ONPLANK(id, e, along, ax, bx, ay, by) onPlank(id, e, along, vec2(ax, ay), vec2(bx, by))
  ` + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + SKIN_HQ)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gloss;')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = steel;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${bumpCode(1)}
    normal = photoNormal(normal, -vViewPosition, gx, gy, pn * (1.0 - 0.9 * pool));`)
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
    #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    if (pool > 0.02) { vec4 around = seenAround(inverseTransformDirection(reflect(-geometry.viewDir, normalize(vNormal + still * 0.045 * (vec3(texture2D(tpTex, sp * 0.9).g, 0.64, texture2D(tpTex, sp.yx * 1.1 + 0.3).g) - 0.64))), viewMatrix), mix(1.0, 0.34, still)); radiance = mix(radiance, around.rgb, around.a * min(pool * 1.6, 1.0)); }
    #endif`);
};
vcMat.customProgramCacheKey = () => 'skin';
vcMat.needsUpdate = true;

/* 窗戶：玻璃映著天空，往裡看得到牆、地板、櫃子和窗簾；入夜後有的亮燈，有的沒人在家 */
const glassDay = { value: 0.3 };
{
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xffb865, emissiveIntensity: 0, roughness: 0.07, metalness: 0, reflectivity: 1, envMapIntensity: 1.35 });
  m.userData.keep = true;
  m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -4; /* 遠處深度不夠精細時，固定讓玻璃在牆面前面，不會一閃一閃 */
  m.onBeforeCompile = sh => {
    sh.uniforms.glassDay = glassDay;
    sh.vertexShader = 'attribute vec4 surf;attribute vec2 lot;varying vec4 vSurf;varying float vHouseAt;varying float vPlain;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSurf = surf; vPlain = abs(lot.x) + abs(lot.y) > 0.0 ? 1.0 : 0.0; /* 遠景的簡單模型沒有窗櫺 */ vHouseAt = floor(fract(dot(lot, vec2(0.137, 0.271))) * 97.0);
      #ifdef USE_INSTANCING
        vHouseAt = floor(fract(dot(instanceMatrix[3].xz, vec2(0.137, 0.271))) * 97.0);
      #endif`);
    sh.fragmentShader = `uniform float glassDay; varying vec4 vSurf; varying float vHouseAt; varying float vPlain;
      float roomHash(float a) { return fract(sin(a * 12.9898 + 4.1) * 43758.5453); }
    ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float vHouse = floor(vHouseAt + 0.5); /* 內插後會差一點點，不取整數的話亂數會變成雜訊 */
      float no = floor((vSurf.w + 0.01) / 16.0), hh = vSurf.w - 16.0 * no, hw = vSurf.z; vec2 w = vSurf.xy;
      float luck1 = roomHash(no + vHouse * 3.7), luck2 = roomHash(no * 1.7 + vHouse + 31.0), luck3 = roomHash(no * 0.7 + vHouse * 2.3 + 77.0);
      vec3 dayGlow, nightGlow;
      {
        vec3 N = normalize(vNormal), V = normalize(vViewPosition);
        vec3 ax = dFdx(-vViewPosition), ay = dFdy(-vViewPosition);
        vec2 wx = dFdx(w), wy = dFdy(w);
        vec3 c1 = cross(ay, N), c2 = cross(N, ax); float det = dot(ax, c1); det = abs(det) < 1e-9 ? 1e-9 : det;
        vec3 d = vec3(dot(-V, c1 * wx.x + c2 * wy.x) / det, dot(-V, c1 * wx.y + c2 * wy.y) / det, max(dot(V, N), 0.02));
        float side = hw + 0.6 + 0.7 * luck1, top = hh + 0.45, low = -hh - 0.85, deep = 2.3 + 1.6 * luck2;
        float tx = ((d.x > 0.0 ? side : -side) - w.x) / (d.x > 0.0 ? max(d.x, 1e-4) : min(d.x, -1e-4)), ty = ((d.y > 0.0 ? top : low) - w.y) / (d.y > 0.0 ? max(d.y, 1e-4) : min(d.y, -1e-4)), tz = deep / d.z; /* 視線剛好水平時也要保留方向，否則會算到窗外去，亮成一條白線 */
        float t = min(tz, min(tx, ty)); vec3 p = vec3(w, 0.0) + d * t;
        vec3 paper = mix(mix(vec3(0.50, 0.37, 0.24), vec3(0.27, 0.35, 0.33), step(0.5, luck3)), vec3(0.52, 0.47, 0.38), step(0.75, luck1));
        vec3 room = paper * (0.93 + 0.07 * sin(p.x * 28.0));
        if (t == ty) room = d.y > 0.0 ? vec3(0.62, 0.58, 0.50) : vec3(0.20, 0.11, 0.055);
        if (t == tz) {
          vec2 f = p.xy - vec2((luck2 - 0.5) * side, 0.12);
          if (max(abs(f.x) / 0.34, abs(f.y) / 0.25) < 1.0) room = mix(vec3(0.16, 0.085, 0.035), vec3(0.20, 0.26, 0.24), step(max(abs(f.x) / 0.28, abs(f.y) / 0.19), 1.0));
          if (abs(p.x - (luck3 - 0.5) * side * 1.3) < 0.55 && p.y < -0.25 * hh - 0.1) room = vec3(0.115, 0.058, 0.028);
        }
        float lamp = 1.0 / (1.0 + 0.9 * dot(p - vec3(0.0, top - 0.45, deep * 0.5), p - vec3(0.0, top - 0.45, deep * 0.5)));
        /* 窗簾：往兩側收攏，少數整片拉上；有的下半截掛蕾絲 */
        float px = fwidth(w.x), fold = mix(0.5 + 0.5 * sin(w.x * 62.0 + 2.0 * sin(w.x * 19.0 + luck1 * 6.0)), 0.5, clamp(px * 14.0, 0.0, 1.0));
        float open = luck2 > 0.86 ? 0.03 : 0.50 + 0.34 * luck1 - 0.14 * smoothstep(-hh, hh, w.y);
        float drape = smoothstep(open - 0.02 - px / hw, open + 0.02 + px / hw, abs(w.x) / hw);
        drape = max(drape, smoothstep(hh * 0.80, hh * 0.82 + px, w.y));
        float office = step(899.5, no); drape *= 1.0 - office; /* 編號 900 以上是車站：沒有窗簾，燈都亮著 */
        vec3 cloth = mix(mix(vec3(0.62, 0.56, 0.45), vec3(0.42, 0.13, 0.085), step(0.62, luck3)), vec3(0.18, 0.24, 0.29), step(0.84, luck3)) * (0.55 + 0.6 * fold);
        float lace = step(luck1, 0.38) * step(w.y, -0.02) * 0.62 * (1.0 - office);
        float home = max(office, step(fract(luck1 * 7.3 + luck3), 0.66));
        dayGlow = mix(room * (0.62 * exp(-p.z * 0.75) + 0.035), cloth * 0.55, drape);
        dayGlow = mix(dayGlow, vec3(0.42, 0.41, 0.37), lace * (1.0 - drape));
        nightGlow = mix(room * lamp * 3.4, cloth * 0.75, drape);
        nightGlow = mix(nightGlow, vec3(0.52, 0.46, 0.36), lace * (1.0 - drape) * 0.7) * mix(0.016, 0.75 + 0.55 * luck2, home);
        /* 遠處：一個像素蓋住的範圍越大，越往整片窗的平均色靠 */
        float blur = smoothstep(0.05, 0.22, max(length(wx), length(wy))), shut = (luck2 > 0.86 ? 0.95 : 0.52 - 0.34 * luck1) * (1.0 - office);
        vec3 clothFar = cloth / (0.55 + 0.6 * fold) * 0.85, laceFar = vec3(office < 0.5 && (lace > 0.0 || luck1 <= 0.38) ? 0.31 * (1.0 - shut) : 0.0);
        dayGlow = mix(dayGlow, mix(mix(paper * 0.09, clothFar * 0.55, shut), vec3(0.42, 0.41, 0.37), laceFar), blur);
        nightGlow = mix(nightGlow, mix(mix(paper * 1.05, clothFar * 0.75, shut), vec3(0.52, 0.46, 0.36), laceFar * 0.7) * mix(0.016, 0.75 + 0.55 * luck2, home), blur);
        nightGlow *= 1.0 - 0.2 * vPlain; dayGlow *= (1.0 - 0.2 * vPlain) * (1.0 + 1.3 * office);
        if (hw < 0.001) { dayGlow = vec3(0.0); nightGlow = vec3(0.0); } /* 玻璃的側邊 */
        else if (hw < 0.1) { dayGlow = vec3(0.20, 0.17, 0.11); nightGlow = vec3(1.5 * (1.0 - smoothstep(26.0, 46.0, vViewPosition.z))); } /* 門邊的小燈 */
      }
      diffuseColor.rgb = vec3(0.012);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 pane = floor(w / vec2(max(hw, 0.05), max(hh * 0.67, 0.05)) + 0.5); /* 老玻璃不完全平整，每一格的倒影略有不同 */
        normal = normalize(normal + 0.030 * (vec3(roomHash(no + pane.x * 3.0 + pane.y), roomHash(no * 2.0 + pane.y * 5.0 + pane.x), 0.5) - 0.5)); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 R = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        float el = R.y / max(length(R.xz), 0.05), az = atan(R.z, R.x) * 7.0 + vHouse * 0.37, id = floor(az), fr = az - id;
        float ridge = 0.16 + 0.26 * roomHash(id + vHouse) + 0.12 * (1.0 - abs(fr * 2.0 - 1.0)), eaves = ridge - 0.13;
        vec3 across = mix(vec3(0.40, 0.34, 0.26), vec3(0.27, 0.17, 0.12), step(0.5, roomHash(id + 9.0)));
        across *= 1.0 - 0.45 * step(0.5, fract(fr * 5.0)) * step(0.45, fract(el * 11.0)); /* 對街的窗 */
        across = mix(across, vec3(0.19, 0.13, 0.11), step(eaves, el)); across = mix(across, vec3(0.27, 0.25, 0.22), step(el, 0.0));
        float skim = 0.10 + 0.90 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 5.0);
        reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, across * skim * glassDay * 1.3, 1.0 - smoothstep(ridge - 0.02, ridge + 0.02, el)); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = totalEmissiveRadiance * nightGlow + dayGlow * glassDay;');
  };
  m.customProgramCacheKey = () => 'pane';
  windowMat = m;
}
/* 替窗戶清單裡的每一片標上玻璃 */
const glazed = W => (g, ...a) => W(g.userData.skin === undefined ? as(SK.glass, g) : g, ...a);
/* 車站和廠房的窗：編號加 900，沒有窗簾，燈都亮著 */
const litGlass = W => (g, ...a) => { const r = glazed(W)(g, ...a), s = r.attributes.surf; for (let i = 0; i < s.count; i++) s.setW(i, s.getW(i) + 14400); return r; };

/* 沿著軌道延伸的長條：月台、棚頂、街道。rows 由左到右描述剖面，每一列到下一列是一條帶子：
   {o 離軌道的距離, y 高度, c 顏色, k 表面, h 離地高度}；c 沒填就留空 */
function ribbon(list, rows, sc, q0, q1, step, opt) {
  opt = opt || {};
  const n = Math.max(1, Math.round((q1 - q0) / step)), side = opt.side || 1, F = [];
  for (let i = 0; i <= n; i++) { const q = q0 + (q1 - q0) * i / n; F.push([q, frameAt(sc + q, 0)]); }
  const seen = new Map(), at = (i, r) => { let row = seen.get(r); if (!row) seen.set(r, row = []); return row[i] || (row[i] = place(i, r)); };
  const place = (i, r) => {
    const [q, f] = F[i], x = f.x + f.sx * r.o * side, z = f.z + f.sz * r.o * side;
    return [x, opt.ground ? terrainH(x, z) + r.y : f.y + (opt.fall ? opt.base + (r.y - opt.base) * opt.fall(q) : r.y), z];
  };
  let run = 0;
  for (let j = 0; j + 1 < rows.length; j++) {
    const a = rows[j], b = rows[j + 1], upright = Math.abs(b.y - a.y) > Math.abs(b.o - a.o), len = Math.hypot(b.o - a.o, b.y - a.y);
    if (a.c !== undefined && len > 0) {
      const P = [], N = [], U = [];
      for (let i = 0; i < n; i++) {
        const p = [at(i, a), at(i, b), at(i + 1, b), at(i + 1, a)];
        const d = p[1].map((v, k) => v - p[0][k]), t = p[3].map((v, k) => v - p[0][k]);
        let m = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]];
        const l = Math.hypot(...m) || 1; m = m.map(v => v / l * side);
        const uv = [[F[i][0], a, 0], [F[i][0], b, len], [F[i + 1][0], b, len], [F[i + 1][0], a, 0]];
        for (const e of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
          const [u, r, v] = uv[e]; P.push(...p[e]); N.push(...m);
          U.push(u, upright ? r.y : opt.ground ? r.o : run + v, a.k || 0, a.h !== undefined ? a.h : upright ? r.y + 0.8 : 9);
        }
      }
      const g = rawGeo(P, N); g.setAttribute('surf', new THREE.Float32BufferAttribute(U, 4)); list.push([g, a.c]);
    }
    run += len;
  }
}
/* 兩點之間的方形木條或鐵條 */
function stick(list, a, b, w, h, col, k) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz); if (len < 1e-4) return;
  const g = as(k || SK.iron, Bx(w, h, len)); bakeSkin(g, g.userData.skin);
  dummy.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0);
  if (Math.abs(dy) / len > 0.999) dummy.rotation.set(Math.PI / 2, 0, 0); else dummy.lookAt(b[0], b[1], b[2]);
  dummy.updateMatrix(); g.applyMatrix4(dummy.matrix); list.push([g, col]);
}
/* 掛著的一排花：細小的葉片與五瓣花 */
function blooms(A, x, y, z, w, d, rnd, cols, n) {
  const green = [[], []], red = cols.map(() => []);
  const tri = (o, a, b, c) => { o.push(...a, ...b, ...c, ...a, ...c, ...b); };
  n = n || Math.round(w * 60);
  for (let i = 0; i < n; i++) {
    const cx = (rnd() - 0.5) * w, cz = (rnd() - 0.5) * d, cy = rnd() * 0.16 - 0.03 + (Math.abs(cz) > d * 0.3 ? -0.07 : 0.03), a = rnd() * 6.28, l = 0.05 + rnd() * 0.05, up = 0.2 + rnd() * 0.8;
    const c = Math.cos(a) * l, s = Math.sin(a) * l, tip = [cx + c, cy + l * up, cz + s], mid = [cx + c * 0.5, cy + l * up * 0.8, cz + s * 0.5];
    tri(green[i & 1], [cx, cy, cz], [mid[0] - s * 0.35, mid[1], mid[2] + c * 0.35], tip); tri(green[i & 1], [cx, cy, cz], tip, [mid[0] + s * 0.35, mid[1], mid[2] - c * 0.35]);
    if (i % 3) continue;
    const r = 0.032 + rnd() * 0.02, fx = cx, fy = cy + 0.07 + rnd() * 0.05, fz = cz + (cz > 0 ? 0.03 : -0.02), tilt = (rnd() - 0.2) * 1.2, k = Math.floor(rnd() * cols.length);
    for (let q = 0; q < 5; q++) { const p = t => [fx + Math.cos(t) * r, fy + Math.sin(t) * r * Math.cos(tilt), fz + Math.sin(t) * r * Math.sin(tilt) + 0.012]; tri(red[k], [fx, fy, fz], p(q * 1.257), p(q * 1.257 + 1.0)); }
  }
  green.forEach((g, i) => { if (g.length) A(as(SK.leaf, rawGeo(g)), i ? 0x4f7a35 : 0x35592a, x, y, z); });
  red.forEach((g, i) => { if (g.length) A(as(SK.leaf, rawGeo(g)), cols[i], x, y, z); });
}
/* 夜裡燈下的一圈光：貼著地面的柔和光斑 */
const poolMat = keep(new THREE.MeshBasicMaterial({ map: lampHalo, color: 0xffa552, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
function lightPools(spots) {
  if (!spots.length) return;
  const P = [], U = [], n = 6;
  for (const { x, z, r, y } of spots) {
    const dots = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = i / n, v = j / n, X = x + (u - 0.5) * 2 * r, Z = z + (v - 0.5) * 2 * r; dots.push([X, y(X, Z) + 0.03, Z, u, v]); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; for (const k of [a, a + 1, b + 1, a, b + 1, b]) { const d = dots[k]; P.push(d[0], d[1], d[2]); U.push(d[3], d[4]); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  world.add(new THREE.Mesh(g, poolMat));
}
/* 站牌：白天受光照，入夜後微微發亮。每張地圖重建 */
const SIGNS = [];
function signMat(tex) { const m = TM({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.42 }); SIGNS.push(m); return m; }
/* 鎮上的行道樹，種樹時一併長出來 */
const townTrees = [];
/* 剛查過 nearest(x, z) 之後呼叫：這裡是不是鋪面或站房，不該長草 */
function paved(x, z) { return onPaving(x, z, 0); }
/* 站房四周再多留 m 公尺，樹和大石頭不要貼著牆長 */
function onPaving(x, z, m) {
  for (let k = 0; k < stations.length; k++) {
    const t = stations[k], u = ((NT_i / Ns * L - t.sc) % L + 1.5 * L) % L - L / 2, q = Math.abs(u), e = u < 0 ? 0 : 1, half = t.half ? t.half[e] : 9.4, plat = t.plat ? t.plat[e] : 41;
    if (k === 0 && q < 193 && NT_d > 23.2 && NT_d < 41.7) return true;
    if ((q < half + 0.6 + m ? NT_d < (q < 10 ? 23 : 19.8) + m * 1.6 : q < plat + 3.2 && NT_d < 7.6) && trackSide(x, z) > 0 || onSquare(t, x, z, clamp(m, 0.4, 1.5))) return true;
  }
  return false;
}
