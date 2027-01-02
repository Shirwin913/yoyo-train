/* 隧道：洞口的地形、石砌洞門與翼牆、內壁與燈、洞裡的明暗 */
'use strict';

/* 洞身的尺寸（公尺，從軌面算起）：半寬、拱腳高、拱頂高；wall 是洞門邊緣到軌道中心的距離，top 是洞門後方的地面高度 */
const BORE = { hw: 3.9, spring: 3.3, crown: 7.2, wall: 8.3, top: 9.4, lamp: 12 };
/* TUD：沿軌道每公尺一格，離最近的洞口幾公尺；洞裡是正的，洞外是負的 */
let TUD = null;
function measureTunnels(segs) {
  TUD = new Float32Array(Ns).fill(-999);
  for (const [a, b] of segs) for (let i = a - 170; i <= b + 170; i++) { const k = ((i % Ns) + Ns) % Ns; TUD[k] = Math.max(TUD[k], Math.min(i - a - 2, b - 2 - i)); }
}
const tunnelAt = s => TUD ? TUD[idxOf(s)] : -999;

/* 洞口附近的地面。nat 原本的山，c 挖出來的路塹，ty 軌道高度，u 進洞幾公尺，d 離軌道中心多遠 */
function portalLand(nat, c, ty, u, d) {
  const lip = Math.min(nat, ty + BORE.top + Math.max(0, u) * 0.85 - Math.max(0, d - 9) * 0.72 - Math.max(0, -u) * 0.85);
  if (u < 0) return d < BORE.wall ? c : Math.max(c, lip);
  const reach = clamp((nat - ty) * 0.8, 22, 60);
  return Math.max(lerp(Math.max(c, lip), nat, smooth(2, reach, u)), ty + 8.7 - Math.max(0, d - 8) * 0.85);
}
/* 地形網格一格 6 公尺，接不準洞口的邊緣，所以這一塊改用細網格重鋪。回傳這一點離重鋪範圍的邊界多遠 */
const cutMargin = () => { const u = TUD[NT_i]; return NT_d > 25 || u < -20 || u > 19 ? -1 : Math.min(25 - NT_d, u + 20, 19 - u); };
/* 粗網格上的 (x, z) 是不是已經挖掉、改由細網格畫 */
function recut(x, z) {
  const G = GROUND, w = G.seg + 1, X = clamp((x / G.size + 0.5) * G.seg, 0, G.seg - 0.001), Z = clamp((z / G.size + 0.5) * G.seg, 0, G.seg - 0.001);
  const i = Math.floor(X), j = Math.floor(Z), q = j * w + i;
  return X - i + Z - j <= 1 ? G.cut[q] && G.cut[q + w] && G.cut[q + 1] : G.cut[q + w + 1] && G.cut[q + w] && G.cut[q + 1];
}
/* 洞門與翼牆的牆身；剛查過 nearest 之後呼叫 */
function onPortal(m) {
  const u = TUD[NT_i]; m = m || 0; if (u < -17 - m || u > 1.4 + m || NT_d > 9.3 + m) return false;
  return u > -1.2 - m || NT_d > 7.3 - m;
}

/* ---------- 洞裡的明暗：離洞口越遠，天光越少；只留下燈與車頭燈 ---------- */
const TUN_U = { tunAt: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -1e6, 0, 0)) }, tunP: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()) }, tunD: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3(0, 1, 0)) } };
const TUN_GLSL = `uniform vec4 tunAt[3]; uniform vec3 tunP[6], tunD[6];
/* x 有多暗（0 洞外，1 洞的深處）；y 頭頂的燈掃過的亮度 */
vec2 tunnelShade(vec3 w) {
  vec2 s = vec2(0.0);
  for (int i = 0; i < 3; i++) {
    if (distance(w, tunAt[i].xyz) > tunAt[i].w) continue;
    float a = dot(w - tunP[2 * i], tunD[2 * i]), b = dot(w - tunP[2 * i + 1], tunD[2 * i + 1]), k = smoothstep(-2.0, 17.0, min(a, b));
    s = max(s, vec2(k, k * pow(0.5 + 0.5 * cos((a - 6.0) * ${(Math.PI * 2 / BORE.lamp).toFixed(5)}), 3.0)));
  }
  return s;
}
`;
const TUN_LIGHTS = 'vec2 tunS = tunnelShade(cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz);\n' + THREE.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );', '$&\n directLight.color *= 1.0 - tunS.x;');
/* 讓材質在洞裡變暗。glow 是燈光照到它的程度 */
function shadeInTunnel(mat, glow) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = sh => {
    before.call(mat, sh); Object.assign(sh.uniforms, TUN_U);
    sh.fragmentShader = TUN_GLSL + sh.fragmentShader.replace('#include <lights_fragment_begin>', TUN_LIGHTS)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= mix(1.0, 0.03, tunS.x); reflectedLight.indirectSpecular *= mix(1.0, 0.05, tunS.x);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.68, 0.38) * ${glow.toFixed(3)} * (0.45 * tunS.x + tunS.y);`);
  };
  mat.customProgramCacheKey = () => key + '_tun' + glow; mat.needsUpdate = true; return mat;
}
/* 只需要離鏡頭最近的三座 */
function updTunnels() {
  const c = camera.position, near = tunnels.map(t => [t, Math.hypot(t.at.x - c.x, t.at.z - c.z) - t.at.w]).sort((a, b) => a[1] - b[1]);
  for (let i = 0; i < 3; i++) {
    const t = near[i] && near[i][0]; if (!t) { TUN_U.tunAt.value[i].set(0, -1e6, 0, 0); continue; }
    TUN_U.tunAt.value[i].copy(t.at); t.ends.forEach((e, k) => { TUN_U.tunP.value[i * 2 + k].copy(e.p); TUN_U.tunD.value[i * 2 + k].copy(e.d); });
  }
}
/* 內壁：磚石紋路與建築共用；aGlow 是事先算好的燈光 */
const boreMat = (() => {
  const m = keep(TM({ vertexColors: true, roughness: 0.9 }));
  m.onBeforeCompile = sh => {
    vcMat.onBeforeCompile(sh);
    sh.vertexShader = 'attribute float aGlow; varying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.34) * vGlow;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.25;'); /* 燻黑的牆不會反光 */
  };
  m.customProgramCacheKey = () => 'bore'; return shadeInTunnel(m, 0);
})();
const boreHalo = keep(new THREE.PointsMaterial({ map: lampHalo, color: 0xffb765, size: 1.5, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));

/* ---------- 形狀 ---------- */
/* 洞身的剖面：右牆腳 → 拱頂 → 左牆腳；牆腳往內收 */
function boreLine(off, n, foot) {
  const R = BORE.hw + off, P = [[R - 0.28, foot === undefined ? -0.75 : foot], [R - 0.12, 1.0], [R, 2.5]]; n = n || 16;
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; P.push([Math.cos(a) * R, BORE.spring + Math.sin(a) * R]); }
  P.push([-R, 2.5], [-R + 0.12, 1.0], [-R + 0.28, foot === undefined ? -0.75 : foot]); return P;
}
/* 掛在洞口上的牌子。每張地圖重做，換地圖時跟著釋放 */
function portalSign(t, f, hd, y, z) {
  t.position.set(f.x + z * Math.sin(hd), f.y + y, f.z + z * Math.cos(hd)); t.rotation.y = hd; t.material.userData.keep = false; world.add(t);
}
const TUNNEL_NAMES = ['白雲', '長嶺', '鹿角', '回聲', '松風', '石門', '星見', '青嵐', '月影', '龍背', '赤壁', '雪谷', '鷹嘴', '響泉', '北斗', '晴空'];

/* 洞門。g：+1 是里程小的那一端；style：0 花崗岩、1 紅磚、2 砂岩加木造棚架 */
function portalHouse(s0, g, style, zone, title, rnd) {
  const f = frameAt(s0, 0), hd = f.hd + (g > 0 ? Math.PI : 0), list = [], A = grp(list, f.x, f.y, f.z, hd);
  const P = (k, geo, ...a) => A(as(k, geo), ...a), T = 1.3;
  const [body, trim, dark, bk] = [[0x8d877c, 0xb9b1a2, 0x6f6a62, SK.stone], [0x9a5140, 0xc4b79e, 0x8a7f70, SK.brick], [0xb0835f, 0xcaa27a, 0x8f6547, SK.stone]][style], cut = SK.plaster;
  /* 牆腳要伸進土裡 */
  let low = -2.4; for (const x of [-8.6, -5, 5, 8.6]) { const p = frameAt(s0, g * x), q = frameAt(s0 - g * 1.5, g * x); low = Math.min(low, terrainH(p.x, p.z) - f.y - 1, terrainH(q.x, q.z) - f.y - 1); }
  low = Math.max(low, -9);
  const hole = boreLine(0.14, 22, low), W = 8.7;
  P(bk, plate([[-W, low], [-W, 9.0], [W, 9.0], [W, low], ...hole], [], T), body, 0, 0, 0);
  /* 壁柱、線腳、女兒牆 */
  for (const s of [-1, 1]) {
    P(bk, RB(1.35, 10.4 - low, T + 0.5, 0.04), style === 1 ? body : dark, s * 6.0, (10.4 + low) / 2, 0);
    P(cut, RB(1.65, 0.9, T + 0.8, 0.06), trim, s * 6.0, -0.15, 0); P(cut, RB(1.6, 0.32, T + 0.72, 0.05), trim, s * 6.0, 10.5, 0); P(cut, RB(1.8, 0.2, T + 0.9, 0.05), trim, s * 6.0, 10.76, 0);
    P(cut, Co(1.0, 0.55, 4).rotateY(Math.PI / 4), trim, s * 6.0, 11.13, 0);
    P(cut, RB(2.2, 0.34, T + 0.42, 0.05), trim, s * 7.75, 9.17, 0);
  }
  P(cut, RB(10.7, 0.36, T + 0.5, 0.05), trim, 0, 9.16, 0); P(cut, RB(10.7, 0.14, T + 0.32, 0.03), trim, 0, 8.9, 0);
  P(bk, RB(10.7, 1.0, T - 0.3, 0.02), body, 0, 9.84, 0); P(cut, RB(10.72, 0.24, T + 0.1, 0.05), trim, 0, 10.45, 0);
  P(bk, RB(4.5, 1.9, T - 0.06, 0.03), style === 1 ? body : dark, 0, 10.2, 0); P(cut, RB(4.9, 0.28, T + 0.3, 0.05), trim, 0, 11.25, 0); P(cut, RB(3.7, 1.02, 0.2, 0.04), trim, 0, 10.22, T / 2 + 0.02);
  portalSign(textPlane(title, 3.4, 0.78, '#3a342b', '#c9c0ac', 0.6), f, hd, 10.22, T / 2 + 0.125);
  /* 拱石：一塊塊楔形，長短相間；正中央是拱心石 */
  const n = 21, R0 = BORE.hw - 0.06;
  for (let i = 0; i < n; i++) {
    const key = i === (n - 1) / 2, a0 = i / n * Math.PI + 0.0035, a1 = (i + 1) / n * Math.PI - 0.0035, R1 = BORE.hw + (key ? 1.5 : i % 2 ? 1.06 : 0.84), o = [], c = (a, r) => [Math.cos(a) * r, BORE.spring + Math.sin(a) * r];
    const w = key ? 0.035 : 0; for (let k = 0; k <= 3; k++) o.push(c(lerp(a0, a1, k / 3), R0 - w * 2)); for (let k = 3; k >= 0; k--) o.push(c(lerp(a0 - w, a1 + w, k / 3), R1));
    const shade = new THREE.Color(trim).multiplyScalar(0.86 + 0.22 * rnd());
    P(cut, plate(o, [], T + (key ? 0.62 : i % 2 ? 0.36 : 0.28)), shade, 0, 0, 0);
  }
  for (const s of [-1, 1]) for (let y = low, i = 0; y < BORE.spring - 0.1; i++) {
    const h = Math.min(0.62, BORE.spring - y), inn = y < 1 ? BORE.hw - 0.3 + 0.1 * clamp(y, 0, 1) : BORE.hw - 0.16, w = i % 2 ? 1.15 : 0.8;
    P(cut, RB(w, h - 0.012, T + (i % 2 ? 0.36 : 0.28), 0.03), new THREE.Color(trim).multiplyScalar(0.84 + 0.24 * rnd()), s * (inn + w / 2), y + h / 2, 0); y += h;
  }
  /* 洞門上的燈，朝外照 */
  P(SK.iron, tube([[0, 8.75, T / 2 + 0.05], [0, 8.95, T / 2 + 0.55], [0, 8.6, T / 2 + 0.95]], 0.035, 8), 0x2a2d2e); P(SK.iron, lathe([[0.05, 0.2], [0.09, 0.12], [0.34, -0.03], [0.34, -0.06]].reverse(), 20), 0x2f4a3c, 0, 8.45, T / 2 + 0.95);
  const lamp = []; grp(lamp, f.x, f.y, f.z, hd)(Sp(0.12, 12, 8), 0, 0, 8.36, T / 2 + 0.95);
  /* 爬藤與牆頭的草 */
  if (style !== 2) { const V = (geo, c, x, y, z) => A(geo, c, x, y, z + T / 2 + 0.02); for (const [x, w, h, k] of [[-7.6, 1.6, 7.5, 2600], [7.7, 1.5, 6.0, 1900], [-4.9, 0.9, 4.2, 900]]) if (rnd() < 0.8) ivy((geo, c) => V(geo, c, 0, 0, 0), x, w, h, seed + Math.round(s0) + k, k, []); }
  if (style === 2) timberShed(P, T, low, rnd, lamp, f, hd);
  meshOf(list, vcMat); meshOf(lamp, tunLampMat, null, false);
  wingWalls(s0, g, body, trim, bk);
}

/* 峽谷的洞口前面加一段防落石的木棚 */
function timberShed(P, T, low, rnd, lamp, f, hd) {
  const wood = [0x7a5a3e, 0x866546, 0x6d4f36], c = () => wood[Math.floor(rnd() * 3)], z0 = T / 2;
  for (let i = 0; i < 4; i++) {
    const z = z0 + 0.35 + i * 1.75;
    for (const s of [-1, 1]) { P(SK.wood, RB(0.42, 7.0 - low, 0.42, 0.04), c(), s * 4.45, (7.0 + low) / 2, z); P(SK.wood, limb([s * 4.3, 5.2, z], [s * 2.9, 6.95, z], 0.15, 0.15, 6), c()); P(SK.iron, RB(0.5, 0.34, 0.5, 0.02), 0x3b3734, s * 4.45, 6.75, z); }
    P(SK.wood, RB(9.9, 0.46, 0.46, 0.04), c(), 0, 7.22, z);
  }
  for (let x = -4.7; x <= 4.71; x += 0.47) P(SK.wood, RB(0.43, 0.13, 6.5 + rnd() * 0.5, 0.02), c(), x, 7.52 + rnd() * 0.03, z0 + 3.0);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P(SK.wood, limb([s * 4.45, i % 2 ? 1.0 : 5.8, z0 + 0.4 + i * 1.75], [s * 4.45, i % 2 ? 5.8 : 1.0, z0 + 2.1 + i * 1.75], 0.09, 0.09, 6), c());
  P(SK.board, RB(3.3, 0.62, 0.09, 0.02), 0x8d6b48, 0, 7.18, z0 + 5.9);
  portalSign(textPlane('慢行 · 注意落石', 3.1, 0.54, '#f1e2bf', '#6b4a30', 0.52), f, hd, 7.18, z0 + 5.955);
  const B = grp(lamp, f.x, f.y, f.z, hd);
  for (const s of [-1, 1]) { P(SK.iron, lathe([[0, -0.2], [0.13, -0.2], [0.13, -0.16], [0.1, -0.15], [0.1, 0.12], [0.16, 0.14], [0.05, 0.26], [0, 0.26]], 14), 0x33302c, s * 3.9, 6.45, z0 + 5.6); P(SK.iron, Cy(0.012, 0.012, 0.35, 6), 0x33302c, s * 3.9, 6.85, z0 + 5.6); B(Cy(0.085, 0.085, 0.24, 12), 0, s * 3.9, 6.43, z0 + 5.6); }
}

/* 翼牆：從洞門兩側往外，跟著邊坡往下降，擋住旁邊的土 */
function wingWalls(s0, g, body, trim, k) {
  for (const s of [-1, 1]) {
    const at = (u, x) => frameAt(s0 + g * u, g * s * x), row = [], list = [];
    for (let u = 0; u > -17.5; u -= 1.75) {
      const o = at(u, 9.7), i = at(u, 7.0), top = terrainH(o.x, o.z) - o.y + 0.5, base = Math.min(terrainH(i.x, i.z) - i.y, top) - 1.6;
      if (top < 0.75 && row.length) break; if (top < 0.75) return;
      row.push([u, Math.min(top, 9.5), base]);
    }
    if (row.length < 2) return;
    const pos = [], nor = [], srf = [], W0 = 7.72, W1 = 8.75, quad = (p, n, uv) => { for (const q of facing(p, n)) { pos.push(...p[q]); nor.push(...n); srf.push(uv[q][0], uv[q][1], k, uv[q][1] + 0.7); } };
    for (let j = 0; j + 1 < row.length; j++) {
      const [u0, t0, b0] = row[j], [u1, t1, b1] = row[j + 1];
      for (const [x, dir] of [[W0, -1], [W1, 1]]) {
        const a = at(u0, x), b = at(u1, x), n = [a.sx * g * s * dir, 0, a.sz * g * s * dir];
        quad([[a.x, a.y + b0, a.z], [b.x, b.y + b1, b.z], [b.x, b.y + t1, b.z], [a.x, a.y + t0, a.z]], n, [[u0, b0], [u1, b1], [u1, t1], [u0, t0]]);
      }
      const m0 = at(u0 - (j ? 0.02 : 0), (W0 + W1) / 2), m1 = at(u1 + 0.02, (W0 + W1) / 2); stick(list, [m0.x, m0.y + t0 + 0.09, m0.z], [m1.x, m1.y + t1 + 0.09, m1.z], W1 - W0 + 0.26, 0.24, trim, SK.plaster);
    }
    const G = rawGeo(pos, nor); G.setAttribute('surf', new THREE.Float32BufferAttribute(srf, 4)); list.push([G, body]);
    const [u, t, b] = row[row.length - 1], e = at(u, (W0 + W1) / 2), Q = grp(list, e.x, e.y, e.z, e.hd);
    Q(as(k, RB(1.5, t - b + 0.5, 1.5, 0.05)), body, 0, (t + b) / 2 + 0.25, 0); Q(as(SK.plaster, RB(1.8, 0.26, 1.8, 0.05)), trim, 0, t + 0.6, 0); Q(as(SK.plaster, Co(1.1, 0.5, 4).rotateY(Math.PI / 4)), trim, 0, t + 0.95, 0);
    meshOf(list, vcMat);
  }
}

/* 四邊形拆成兩個三角形，正面朝 n 那一側 */
function facing(p, n) {
  const e = [0, 1, 2].map(q => p[1][q] - p[0][q]), h = [0, 1, 2].map(q => p[2][q] - p[0][q]);
  return (e[1] * h[2] - e[2] * h[1]) * n[0] + (e[2] * h[0] - e[0] * h[2]) * n[1] + (e[0] * h[1] - e[1] * h[0]) * n[2] > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
}
/* 內壁：沿著軌道掃出來的長筒。燈光直接算在頂點上 */
function boreLining(a, b, style, rnd) {
  const i0 = a + 2, i1 = b - 2, len = i1 - i0, step = 1.5, n = Math.max(8, Math.round(len / step)), noise = makeNoise(mulberry32(seed + a)), sOf = i => i / Ns * L;
  const lamps = []; for (let u = 6, k = 0; u < len - 3; u += BORE.lamp, k++) lamps.push([u, k % 2 ? 1 : -1]);
  const F = []; for (let r = 0; r <= n; r++) { const u = 0.35 + (len - 0.7) * r / n; F.push([u, frameAt(sOf(i0 + u), 0)]); }
  const LP = lamps.map(([u, s]) => { const f = frameAt(sOf(i0 + u), s * 3.35); return [f.x, f.y + 4.35, f.z, u]; });
  const pos = [], nor = [], col = [], srf = [], glo = [], wall = [0x837c70, 0x8a5442, 0xa07a5a][style], c0 = new THREE.Color(), kind = style === 1 ? SK.brick : SK.stone;
  const glow = (x, y, z, nx, ny, nz, u) => { let e = 0.05; for (const p of LP) { if (Math.abs(p[3] - u) > 15) continue; const dx = p[0] - x, dy = p[1] - y, dz = p[2] - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2); e += 6.5 * Math.max(0.05, (dx * nx + dy * ny + dz * nz) / d) / (d2 + 2.4); } return e; };
  /* pts：剖面上的點 [x, y, nx, ny]；tone(u, y, 弧長) 給顏色 */
  const strip = (pts, k, tone, from, to) => {
    let run = 0; const arc = pts.map((p, j) => { if (j) run += Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]); return run; });
    const V = F.map(([u, f]) => pts.map((p, j) => { const x = f.x + f.sx * p[0], y = f.y + p[1], z = f.z + f.sz * p[0], nx = f.sx * p[2], nz = f.sz * p[2]; const c = tone(u, p[1], arc[j]); return [x, y, z, nx, p[3], nz, c.r, c.g, c.b, u, arc[j], p[1] + 0.9, glow(x, y, z, nx, p[3], nz, u)]; }));
    for (let r = 0; r < n; r++) { if (from !== undefined && (F[r][0] < from || F[r + 1][0] > to)) continue; for (let j = 0; j + 1 < pts.length; j++) for (const v of facing([V[r][j], V[r + 1][j], V[r + 1][j + 1], V[r][j + 1]], V[r][j].slice(3, 6)).map(m => [V[r][j], V[r + 1][j], V[r + 1][j + 1], V[r][j + 1]][m])) { pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); col.push(v[6], v[7], v[8]); srf.push(v[9], v[10], k, v[11]); glo.push(v[12]); } }
  };
  /* 內壁的法線朝內；煤煙燻黑拱頂，水從接縫滲下來留下白色與深色的痕跡 */
  const line = boreLine(0, 18, -0.75).map(([x, y]) => { if (y > BORE.spring) { const l = Math.hypot(x, y - BORE.spring); return [x, y, -x / l, -(y - BORE.spring) / l]; } return [x, y, -Math.sign(x), 0]; });
  const grime = (u, y, q) => { const soot = smooth(3.8, 7.0, y) * 0.5, wet = smooth(0.56, 0.72, noise(u / 3.1, q / 22 + 7, 3)), lime = smooth(0.66, 0.80, noise(u / 1.7 + 40, q / 17, 2)) * smooth(6.6, 3.0, y); c0.set(wall).multiplyScalar((1 - soot) * (1 - 0.42 * wet) * (0.86 + 0.28 * noise(u / 9, q / 5 + 31, 2))); return lime > 0 ? c0.lerp(_limeC, lime * 0.5) : c0; };
  strip(line, kind, grime);
  /* 地面：一側是人走的石板，一側是碎石和排水溝 */
  const plain = (h, k) => { const c = new THREE.Color(h); return () => _toneC.copy(c).multiplyScalar(k || 1); };
  strip([[-2.62, -0.75, 1, 0], [-2.62, 0.1, 1, 0]], SK.plaster, plain(0x8d877a, 0.7)); strip([[-3.95, 0.1, 0, 1], [-2.62, 0.1, 0, 1]], SK.flag, plain(0x8d877a));
  strip([[2.5, -0.5, 0, 1], [3.05, -0.5, 0, 1]], SK.gravel, plain(0x5d564c)); strip([[3.05, -0.72, 0, 1], [3.5, -0.72, 0, 1]], SK.plaster, plain(0x2e3130)); strip([[3.05, -0.5, 1, 0], [3.05, -0.72, 1, 0]], SK.plaster, plain(0x77716a)); strip([[3.5, -0.72, 0, 1], [3.95, -0.5, -0.4, 0.9]], SK.plaster, plain(0x77716a));
  /* 每隔一段有一圈加強的石拱 */
  const rib = boreLine(-0.15, 18, -0.7).map(([x, y]) => { if (y > BORE.spring) { const l = Math.hypot(x, y - BORE.spring); return [x, y, -x / l, -(y - BORE.spring) / l]; } return [x, y, -Math.sign(x), 0]; });
  const ringAt = (u, w, tone) => {
    const f0 = frameAt(sOf(i0 + u - w / 2), 0), f1 = frameAt(sOf(i0 + u + w / 2), 0), c = new THREE.Color(tone); let q = 0;
    for (let j = 0; j + 1 < rib.length; j++) {
      const p = rib[j], o = rib[j + 1], l = Math.hypot(o[0] - p[0], o[1] - p[1]), P = (f, v, e) => [f.x + f.sx * v[0] * (1 + e), f.y + v[1] + e * 4 * (v[1] > BORE.spring ? v[3] * -1 : 0), f.z + f.sz * v[0] * (1 + e)];
      const put = (v, n, uv) => { for (const m of facing(v, n[0])) { const y = v[m][1] - f0.y, k = 1 - smooth(3.6, 7.0, y) * 0.55; pos.push(...v[m]); nor.push(...n[m]); col.push(c.r * k, c.g * k, c.b * k); srf.push(uv[m][0], uv[m][1], SK.plaster, y + 0.9); glo.push(glow(...v[m], ...n[m], u)); } };
      const na = [f0.sx * p[2], p[3], f0.sz * p[2]], nb = [f0.sx * o[2], o[3], f0.sz * o[2]];
      put([P(f0, p, 0), P(f1, p, 0), P(f1, o, 0), P(f0, o, 0)], [na, na, nb, nb], [[u - w / 2, q], [u + w / 2, q], [u + w / 2, q + l], [u - w / 2, q + l]]);
      const back = [-f0.tx, 0, -f0.tz], fore = [f0.tx, 0, f0.tz], E = 0.045;
      put([P(f0, p, E), P(f0, p, 0), P(f0, o, 0), P(f0, o, E)], [back, back, back, back], [[0, q], [0.2, q], [0.2, q + l], [0, q + l]]);
      put([P(f1, p, 0), P(f1, p, E), P(f1, o, E), P(f1, o, 0)], [fore, fore, fore, fore], [[0, q], [0.2, q], [0.2, q + l], [0, q + l]]); q += l;
    }
  };
  const ribC = [0x9d9586, 0xa89b86, 0xb08a66][style]; for (let u = BORE.lamp; u < len - 4; u += BORE.lamp) ringAt(u, 0.55, ribC);
  const g = new THREE.BufferGeometry(); for (const [name, d, m] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['surf', srf, 4], ['aGlow', glo, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(d, m));
  g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, boreMat); mesh.castShadow = mesh.receiveShadow = true; world.add(mesh);
  boreFixtures(i0, len, lamps, sOf, rnd);
}
const _limeC = new THREE.Color(0xb9b2a2), _toneC = new THREE.Color();

/* 燈具、電纜與托架、扶手、避車洞、里程牌 */
function boreFixtures(i0, len, lamps, sOf, rnd) {
  const iron = [], bulbs = [], halo = [];
  for (const [u, s] of lamps) {
    const f = frameAt(sOf(i0 + u), 0), A = grp(iron, f.x, f.y, f.z, f.hd), B = grp(bulbs, f.x, f.y, f.z, f.hd), x = -s * 3.62; /* grp 的 +x 是列車的左側 */
    A(RB(0.12, 0.3, 0.46, 0.03), 0x3f4543, x - s * 0.02, 4.42, 0); A(RB(0.2, 0.05, 0.5, 0.015), 0x2d3231, x + s * 0.07, 4.6, 0);
    for (const z of [-0.14, 0, 0.14]) A(tube([[x, 4.5, z], [x + s * 0.17, 4.44, z], [x + s * 0.17, 4.3, z], [x, 4.24, z]], 0.009, 5), 0x2d3231);
    B(Sp(0.1, 10, 8).scale(1, 0.95, 1.7), 0, x + s * 0.06, 4.37, 0); const p = frameAt(sOf(i0 + u), s * 3.48); halo.push(p.x, p.y + 4.37, p.z);
  }
  for (let u = 1.5; u < len - 1; u += 3) { const f = frameAt(sOf(i0 + u), 0), A = grp(iron, f.x, f.y, f.z, f.hd); A(RB(0.26, 0.05, 0.05, 0.01), 0x4a4d4a, -3.7, 2.02, 0); A(RB(0.04, 0.42, 0.05, 0.01), 0x4a4d4a, -3.8, 2.2, 0); A(RB(0.26, 0.04, 0.05, 0.01), 0x4a4d4a, -3.7, 2.36, 0); if (!((u / 3) % 2 > 0.9)) A(limb([3.86, 1.12, 0], [3.7, 1.12, 0], 0.014), 0x6b6f6c); }
  /* 電纜在托架之間微微下垂；另一側是扶手 */
  const run = (x, y, r, sag, c) => { const p = []; for (let u = 0.5; u < len - 0.4; u += 1.5) { const f = frameAt(sOf(i0 + u), x), k = Math.abs((u - 1.5) / 3 - Math.round((u - 1.5) / 3)) * 2; p.push([f.x, f.y + y - sag * k, f.z]); } if (p.length > 2) iron.push([tube(p, r, 5, false, p.length * 2), c]); };
  run(3.72, 2.08, 0.035, 0.05, 0x1d1e20); run(3.63, 2.07, 0.024, 0.07, 0x26221f); run(3.72, 2.41, 0.028, 0.06, 0x2b3330); run(-3.69, 1.12, 0.021, 0, 0x7d817d);
  /* 避車洞：讓巡道工人閃避列車的凹洞 */
  for (let u = 18, k = 0; u < len - 8; u += 24, k++) {
    const s = k % 2 ? 1 : -1, f = frameAt(sOf(i0 + u), 0), A = grp(iron, f.x, f.y, f.z, f.hd), x = s * 3.83, base = s > 0 ? 0.1 : -0.6, o = [], h = []; /* s>0 是有石板步道的左側 */
    for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI; o.push([Math.cos(t) * 0.86, 1.75 + Math.sin(t) * 0.86]); h.push([Math.cos(t) * 0.62, 1.75 + Math.sin(t) * 0.62]); }
    A(sidePlate([[0.86, 0], ...o, [-0.86, 0], [-0.62, 0], ...h.slice().reverse(), [0.62, 0]], [], 0.26), 0xa79f8f, x, base, 0); A(sidePlate([[0.63, 0], ...h, [-0.63, 0]], [], 0.05), 0x050506, x - s * 0.05, base, 0);
    A(RB(0.03, 0.34, 0.5, 0.01), 0xe8e4d8, x - s * 0.16, base + 3.0, 0); A(RB(0.036, 0.07, 0.4, 0.004), 0xb03a2c, x - s * 0.162, base + 3.0, 0);
  }
  const m = meshOf(iron, boreIron, null, false); if (m) m.receiveShadow = true; meshOf(bulbs, tunLampMat, null, false);
  if (halo.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(halo, 3)); world.add(new THREE.Points(g, boreHalo)); }
}
const boreIron = shadeInTunnel(keep(TM({ vertexColors: true, roughness: 0.6, metalness: 0.2 })), 0.16);

/* 洞口一帶的細網格，邊緣貼著原本的地形 */
function portalGround(p, g, reach) {
  const xs = [0, 1.6, 3.2, 4.8, 6.4, 7.55, 8.15, 8.45, 9.1, 10.2, 11.5, 12.9, 14.4, 16, 17.7, 19.5, 21.4, 23.4, 25.4, 27.5, 30], X = [...xs.slice(1).reverse().map(v => -v), ...xs];
  const us = [-27, -24.8, -22.6, -20.4, -18.2, -16.2, -14.4, -12.6, -10.9, -9.2, -7.6, -6, -4.5, -3.1, -1.8, -0.75, -0.3, 0.3, 0.9, 2, 3.4, 5, 6.7, 8.5, 10.4, 12.4, 14.5, 16.7, 19, 22, 25], U = us.filter(u => u < reach - 0.6); if (U.length < us.length) U.push(reach);
  const w = X.length, pos = [], col = [], land = [], gone = [], keepN = [], cc = [0, 0, 0], jn = makeNoise(mulberry32(seed + p)), G = GROUND;
  for (const u of U) for (const o of X) {
    const i = p + g * u, f = frameAt(i / Ns * L, o), x = f.x, z = f.z, out = !recut(x, z), k = Math.abs(o), nat = baseH(x, z), bio = BIO, riv = RIV, mtn = MTN, fr = FOR, tn = TOWN;
    let W = 1 - smooth(10, 45, k), h = nat; const target = f.y - 0.75; if (target > nat) { W *= 1 - BR[((Math.round(i) % Ns) + Ns) % Ns]; h = nat + (target - nat) * W; } else h = portalLand(nat, nat + (target - nat) * W, f.y, u, k);
    if (u >= 0) h = Math.max(h, f.y + 8.7 - Math.max(0, k - 8) * 0.85);
    const m = Math.min(25 - k, u + 20, 19 - Math.min(u, 19)), rough = coarseY(x, z), e = out ? 0 : smooth(0, 9, u > 0 && reach < 25 ? Math.min(25 - k, 9) : m), y = out ? rough - 0.03 : lerp(rough, h, e);
    const q = Math.max(0, groundCell(x, z)); gone.push(out); keepN.push(out ? 1 : 1 - e, G.n[q * 3], G.n[q * 3 + 1], G.n[q * 3 + 2]); pos.push(x, y, z);
    land.push(bio, mtn, G.flow[q], u > 0 ? 0 : W); col.push(tn, riv, fr, u > -0.5 ? 0 : W * (k < 8.2 ? 1 : 0.5));
  }
  /* 四個角都在外面的格子，中間可能還是有一角伸進挖掉的範圍，漏掉就會在陡坡上露出破洞 */
  const inside = (a, b, d, e) => { for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const s = i / 4, t = j / 4, at = k => lerp(lerp(pos[a * 3 + k], pos[b * 3 + k], s), lerp(pos[d * 3 + k], pos[e * 3 + k], s), t); if (recut(at(0), at(2))) return true; } return false; };
  const idx = []; for (let r = 0; r + 1 < U.length; r++) for (let c = 0; c + 1 < w; c++) { const a = r * w + c, b = a + 1, d = a + w, e = d + 1; if (gone[a] && gone[b] && gone[d] && gone[e] && !inside(a, b, d, e)) continue; if (U[r] < 0 && U[r + 1] > 0 && Math.max(Math.abs(X[c]), Math.abs(X[c + 1])) < 8.3) continue; if (g > 0) idx.push(a, b, d, b, e, d); else idx.push(a, d, b, b, d, e); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const n = geo.attributes.normal, C = new Float32Array(pos.length);
  for (let i = 0; i < n.count; i++) {
    const k = keepN[i * 4]; _v3g.set(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(1 - k); _v3g.x += keepN[i * 4 + 1] * k; _v3g.y += keepN[i * 4 + 2] * k; _v3g.z += keepN[i * 4 + 3] * k; _v3g.normalize(); n.setXYZ(i, _v3g.x, _v3g.y, _v3g.z);
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], bio = land[i * 4], t = jn(x / 60, z / 60, 2);
    terrColor(bio > 0.02 ? y : Math.min(y, 62), bio > 0.02 ? _v3g.y : 1, col[i * 4 + 3], clamp((t - 0.3) * 2.2, 0, 1), bio, col[i * 4 + 1], cc, land[i * 4 + 1], col[i * 4 + 2], col[i * 4]); C.set(cc.map(v => v * 0.98), i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.setAttribute('aLand', new THREE.Float32BufferAttribute(land, 4)); geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, terrMatRef); mesh.receiveShadow = true; world.add(mesh); return [pos, idx];
}
/* 粗網格和細網格在陡坡上高低差很多，接縫會露出天空；沿著挖掉的邊界補一圈岩面 */
function sealCut(sheets) {
  const G = GROUND, w = G.seg + 1, cell = 4, near = new Map(), P = [], N = [], C = [], A = [], key = (i, j) => i * 4096 + j;
  for (const [p, idx] of sheets) for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, lo = k => Math.floor(Math.min(p[a + k], p[b + k], p[c + k]) / cell), hi = k => Math.floor(Math.max(p[a + k], p[b + k], p[c + k]) / cell);
    for (let i = lo(0); i <= hi(0); i++) for (let j = lo(2); j <= hi(2); j++) { const k = key(i, j); if (!near.has(k)) near.set(k, []); near.get(k).push([p, a, b, c]); }
  }
  const sheetY = (x, z) => { let best = null; for (const [p, a, b, c] of near.get(key(Math.floor(x / cell), Math.floor(z / cell))) || []) { const ex = p[a] - p[c], ez = p[a + 2] - p[c + 2], fx = p[b] - p[c], fz = p[b + 2] - p[c + 2], d = fz * ex - fx * ez; if (Math.abs(d) < 1e-9) continue; const u = (fz * (x - p[c]) - fx * (z - p[c + 2])) / d, v = (ex * (z - p[c + 2]) - ez * (x - p[c])) / d; if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue; const y = u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1]; if (best === null || y > best) best = y; } return best; };
  /* a、b 是邊的兩端，o 是挖掉那一側的另一個角 */
  const wall = (a, b, o) => {
    const v = (q, k) => G.y[q * 3 + k], dx = v(b, 0) - v(a, 0), dz = v(b, 2) - v(a, 2), l = Math.hypot(dx, dz), side = Math.sign(-dz * (v(o, 0) - v(a, 0)) + dx * (v(o, 2) - v(a, 2))), at = [0, 1, 2, 3, 4].map(i => { const x = v(a, 0) + dx * i / 4, z = v(a, 2) + dz * i / 4, y = lerp(v(a, 1), v(b, 1), i / 4), s = sheetY(x, z); return [x, y, z, s === null ? y : s]; });
    for (let i = 0; i < 4; i++) {
      const p = at[i], q = at[i + 1], drop = p[1] - p[3] + q[1] - q[3]; if (Math.max(Math.abs(p[1] - p[3]), Math.abs(q[1] - q[3])) < 0.05) continue; const s = side * Math.sign(drop), nx = -dz / l * s, nz = dx / l * s, K = [[p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], q[3], q[2]], [p[0], p[3], p[2]]];
      for (const k of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { const m = k === 0 || k === 3 ? a : b; P.push(...K[k]); N.push(nx, 0.25, nz); for (let c = 0; c < 3; c++) C.push(G.col[m * 3 + c]); for (let c = 0; c < 4; c++) A.push(G.land[m * 4 + c]); }
    }
  };
  for (let j = 1; j < G.seg; j++) for (let i = 1; i < G.seg; i++) {
    const q = j * w + i, c = G.cut; if (!(c[q] || c[q + 1] || c[q + w])) continue; const low = c[q] && c[q + 1] && c[q + w], up = k => c[k + w + 1] && c[k + w] && c[k + 1];
    for (const [a, b, mine, his, o, p] of [[q + w, q + 1, low, up(q), q, q + w + 1], [q, q + 1, low, up(q - w), q + w, q - w + 1], [q, q + w, low, up(q - 1), q + 1, q - 1 + w]]) if (!mine !== !his) wall(a, b, mine ? o : p);
  }
  if (!P.length) return; const g = rawGeo(P, N); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aLand', new THREE.Float32BufferAttribute(A, 4)); const m = new THREE.Mesh(g, terrMatRef); m.receiveShadow = true; world.add(m);
}
/* 鋪洞口的地面。要等小鎮、圓環和山路都整好地再鋪，邊緣才接得上 */
function layPortals(segs) {
  const sheets = []; for (const [a, b] of segs) { const pa = a + 2, pb = b - 2, half = Math.min(25, (pb - pa) / 2); sheets.push(portalGround(pa, 1, half), portalGround(pb, -1, half)); }
  sealCut(sheets);
}
/* 重鋪範圍裡的坡度改用真正的地面重算，草和樹才知道哪裡能長 */
function refreshCutNormals(list) {
  for (const i of list) { const x = GROUND.y[i * 3], z = GROUND.y[i * 3 + 2], e = 1.6, a = terrainH(x - e, z) - terrainH(x + e, z), b = terrainH(x, z - e) - terrainH(x, z + e); _v3g.set(a, 2 * e, b).normalize(); GROUND.n[i * 3] = _v3g.x; GROUND.n[i * 3 + 1] = _v3g.y; GROUND.n[i * 3 + 2] = _v3g.z; } GROUND.mesh.geometry.attributes.normal.needsUpdate = true;
}

function buildTunnels(segs) {
  const rnd = mulberry32(seed ^ 0x51a7), names = TUNNEL_NAMES.slice().sort(() => rnd() - 0.5);
  segs.forEach(([a, b], k) => {
    const pa = a + 2, pb = b - 2, sa = pa / Ns * L, sb = pb / Ns * L, zone = zoneArr[((Math.round((pa + pb) / 2) % Ns) + Ns) % Ns], style = zone === 4 ? 2 : rnd() < 0.36 ? 1 : 0, name = names[k % names.length] + '隧道';
    const p = frameAt(sa, 0), q = frameAt(sb, 0), P = new THREE.Vector3(p.x, p.y + 3, p.z), Q = new THREE.Vector3(q.x, q.y + 3, q.z), mid = P.clone().add(Q).multiplyScalar(0.5);
    tunnels.push({ s0: sa, s1: sb, name, ends: [{ p: P, d: new THREE.Vector3(p.tx, 0, p.tz) }, { p: Q, d: new THREE.Vector3(-q.tx, 0, -q.tz) }], at: new THREE.Vector4(mid.x, mid.y, mid.z, P.distanceTo(Q) / 2 + 12) });
    portalHouse(sa, 1, style, zone, name, rnd); portalHouse(sb, -1, style, zone, name, rnd); boreLining(a, b, style, rnd);
  });
  updTunnels();
}
/* 列車進洞後跟著變暗，頭頂的燈一盞盞掃過車身 */
for (const [m, k] of [[trainPaint, 0.1], [trainMetal, 0.06], [trainMatte, 0.24], [enginePaint, 0.1], [engineMetal, 0.06], [coachPaint, 0.1], [coachMetal, 0.06], [glassMat, 0]]) shadeInTunnel(m, k);
